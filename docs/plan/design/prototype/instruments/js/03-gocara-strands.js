//# allFunctionsCalledOnLoad
/* =============================================================================================
   03 · Gocara Strands (T1-03, I05). A graphic ephemeris on F5 (time × longitude): x is time (F4), y is sidereal
   longitude wrapped around a reference (the natal Candra by default), increasing upward, with 15° ghost margins
   beyond each seam. Each slow graha is a strand; its width is its own aṣṭakavarga in the sign it transits, its
   retrograde stretches are dashed, its stations are open circles, and each of its passes over the natal Candra and
   the natal Lagna is a mark at its own instant, numbered by pass. Below the plot: Śani's Moon-counted zones (Sāḍe Sātī,
   Aṣṭama, Kaṇṭaka) and the time axis.
   Companions (first-class, linked by selection and by the view instant): the transit wheel (natal ring inside,
   transit ring outside) and the classical gocara table, or the transit ledger.

   Data (D24: the page maps engine / oracle values to geometry and looks facts up by time; it computes no astrology),
   per gate state (?chart= ref | c2 | polar | unknown, K.state):
     K.state.slow           Ma Ju Sa Ra Ke series + stations / sign crossings (tools/gen.py)
     K.state.page('gocara') Su Mo Me Ve series + events, contacts (GO5), Saturn cycle, sign / motion / combustion
                            spans, the gocara-row spans and kakṣyā spans with their row tables, oracle sample rows
                            (tools/gen_03-gocara-strands.py: INST.gocara, INST.gocaraC2 / Polar / Unknown)
     K.state.natal          natal positions (cross-checked against the state's engine chart)
   Unknown birth time: no Lagna (no Lagna staff, contacts, reference or house column), the natal Candra is its range
   over the birth date (two edge lines and the band between, contacts with both edges), and the aṣṭakavarga is
   undetermined (it counts from the Lagna): one strand width, no BAV chips, no SAV, no kakṣyā bindus.
   Strand paths come from K.series (cubic Hermite on samples with value, derivative and maxErrorDeg), subdivided until
   no chord leaves the curve by more than 0.003 px. At a ledger instant (a sign crossing, a station, a contact) every
   longitude is the ledger's own value, never the Hermite value (≤ 3e-4° apart).
   R-F, the cold first paint: the script's first line is V8's explicit compile hint (//# allFunctionsCalledOnLoad, as
   02-bhava-river): the first mount calls nearly every function here, and lazily each was compiled on the main thread
   inside the timed mount; with the hint they compile with the script, off the main thread while it streams (cold
   loads, strands view at 1440: the mount from 31.8 to 25.6 ms median, the page script ("pre") unchanged at 3.8 ms: the
   work left the main thread, it did not move to an untimed part of it). The rule line's ladder measures its options
   once (ruleWidths) instead of drawing and measuring the line per option. A load that shows the Traditional view
   does not draw the strands in its hidden Strands view before its first paint (K.MOUNTS[ID]): they are drawn when
   that view is first shown, or by any later mount. So in the Traditional view the kit's cold mount of the strands
   card is a mount that draws nothing, and its firstPaintMs there is the page's script and HTML only; the strands'
   own first paint is timed in the Strands view's loads (view=strands, where the boot mount draws them).
   ============================================================================================= */
(function () {
'use strict';
const { J, K, INST } = window;
const { esc, sa, SIGNS, GR, PLANETS } = J; const NAKS = J.NAK.map((n) => n.iast);
const { sdiff, mod360, qs, grow, r3, clipT } = K.util;
const c = K.state.c; const N = K.state.natal; const SL = K.state.slow; const G = K.state.page('gocara');
const TK = G.natal.timeKnown; // false: the birth time is unknown (no Lagna, the Candra a range, no aṣṭakavarga)
const AV = !!G.bav; // the aṣṭakavarga is determined (it counts from the Lagna)
const UND = K.state.undetermined(); // per graha, what the unknown birth time leaves undetermined (sign / nakṣatra / pāda)
const MRANGE = G.natal.moonRange; // [lo, hi]: the natal Candra over the birth date (unknown time), else null
/** Unknown birth time: every natal graha whose longitude moves 1′ or more over the birth date (the engine's
    unknownTime.arcs; Ketu's is Rāhu's + 180°, as the engine defines Ketu and the rule line checks), with the facts the
    engine marks undetermined (UND: sign, nakṣatra, pāda). Such a graha is drawn as its day range, never at the noon
    working λ (the wheel's natal ring), and cannot be pinned as a staff line. Empty for a known time. */
const ARCS = (() => { const out = {}; const U = K.state.raw(c).unknownTime; if (TK || !U || !U.arcs) return out;
  for (const id of PLANETS) { let a = U.arcs[id]; let derived = false; if (!a && id === 'Ke' && U.arcs.Ra) { a = { lo: mod360(U.arcs.Ra.lo + 180), hi: mod360(U.arcs.Ra.hi + 180) }; derived = true; }
    if (!a) continue; const span = mod360(a.hi - a.lo); if (span * 60 < 1) continue;
    out[id] = { sign: false, nak: false, pada: false, ...(UND[id] || {}), lo: a.lo, hi: a.hi, span, mid: mod360(a.lo + span / 2), lonKey: `${a.lo}..${a.hi}`, derived }; }
  return out; })();
const fixedPin = (g) => !ARCS[g] && !UND[g]; // a natal λ the birth date does not move by 1′ or more
// the gocara rules as generated (the oracle's tables, the engine's gochara.ts, the spec's open question): never typed here
const RU = G.gocaraRules; const PD = RU.source; const PDCH = PD.favourable.split('.')[0]; // "Phaladīpikā", "26"
const NR = RU.nodes; // the node rule in force: setting, role (Su | Sa), houses, the disputed alternative and its note
const MOON_C = MRANGE ? mod360(MRANGE[0] + mod360(MRANGE[1] - MRANGE[0]) / 2) : G.natal.moonLon; // the Candra reference: its λ, or its range's middle
const LBL = K.label; const LANG = LBL.hi ? LBL.lang : undefined; // ?labels=hi: graha and sign tokens in Devanagari (lang sa-Deva)
// the R and C state markers in the label script, as the shipped app writes them (labels.ts markerText, read by the
// generator: R / C, under hi व / अ)
const MKR = { R: G.markers.retro[LBL.hi ? 'hi' : 'en'], C: G.markers.combust[LBL.hi ? 'hi' : 'en'] };
const ID = 'gocara', CID = 'cakra';
const OFFM = J.APP.now.offsetMinutes; const NOW = J.NOW;
const NINE = PLANETS.slice(); const SEVEN = NINE.slice(0, 7);
const isNode = (g) => g === 'Ra' || g === 'Ke';
const MEAN = c.settings.core.nodes.type === 'mean';
const MONTH = 365.25 / 12;
const LAYERS = ['back', 'fill', 'line', 'ink', 'text', 'top', 'hit'];
// F5 geometry (INSTRUMENTS T1-03): plot 0–552, gap 4, Śani lane 556–572, gap 4, axis 576–600 in the 607 px body.
// A shorter body (the D22 banners of a polar or unknown-time chart, the segment bar of a narrow row) shortens the plot
// alone: the lane and the axis keep their heights, k = HP / 390 follows (the rule line and the scale key print it)
const GUT = 56, LANE_H = 16, HP0 = 552;
let HP = HP0, KPX = HP / 390, MID = HP / 2, GH = 15 * KPX, YTOP = GH, YBOT = HP - GH, LANE_Y = HP + 4, AX_Y = HP + 24;
function setGeom(H) { HP = Math.min(HP0, Math.max(300, Math.floor(H) - 48)); KPX = HP / 390; MID = HP / 2; GH = 15 * KPX; YTOP = GH; YBOT = HP - GH; LANE_Y = HP + 4; AX_Y = HP + 24; }
const TOPOFF = 7; // the scene starts 7 px below the title row (body 607 = 7 + 600): the top ghost margin never meets the header
let X_HOUSE = 31; const X_SAV = 53, X_DOT = GUT + 3; // gutter columns (right edges; the house column's moves right under ?labels=hi to clear the widest Devanagari sign, gutX); the kakṣyā dot column at the plot's left edge (GUT + 3): the
// dots continue the kakṣyā hairlines, clear of the gutter's numerals (between them a dot read as a decimal point)
/** A station circle (r 2.5, its stroke 1) touches a staff line when their inks meet: |Δy| ≤ 2.5 + ½ + the line's half
    stroke (the Candra's 1.5, every other staff 1, the Candra range's edges 1) */
const STN_R = 2.5; const staffTouch = (sf) => STN_R + 0.5 + (sf.cls === 'sf-mo' && !sf.range ? 0.75 : 0.5);
const EMH = 0.6055; // half the Inter em box (ascent .969 + descent .242) / 2, in em
const TOL = 0.003; // chord tolerance, px
const STUB = 6; // a stroke piece the text breaking creates is dropped when shorter than this (it reads as a glitch)
const STUB_ISO = 12; // an isolated piece (cut at both ends, or cut at one and ending on the plot edge) needs this much
const KH = 13; // BAV chip box height: the numeral's cap height + about 3 px above and below (rx 3, 3 px either side)
const CAP = 8; // a BAV chip sits within 8 px (x) of its own entry; further, an elbow leader ties it back (§1.10)
const SR = G.saturnRules; // the Śani zone rules in force (generated from transits.py and the settings)
const REFN = { moon: 'Candra', lagna: 'Lagna' };
const ord = (h) => `${h}${h === 1 ? 'st' : h === 2 ? 'nd' : h === 3 ? 'rd' : 'th'}`;
const ordList = (hs) => { const o = hs.map(ord); return o.length > 1 ? `${o.slice(0, -1).join(', ')} and ${o[o.length - 1]}` : o[0]; };
/** The zone rules in words (titles, the spoken list): houses as ordinals, reference and its sign from the data. */
const zoneRule = (key) => { const r = SR[key]; return `Śani in the ${ordList(r.houses)} sign from the natal ${REFN[r.reference]} sign (${SIGNS[r.referenceSign].iast})`; };
/** The other readings of Kaṇṭaka (generated from transits §11.3 open question 4; the one in force left out). */
const kantDisputed = () => { const K4 = G.gocaraRules.kantaka; const o = K4.readings.filter((r) => r.houses.join() !== K4.inForce.join());
  return `other readings of Kaṇṭaka: ${o.map((r) => (r.houses.length === 1 ? `the ${ord(r.houses[0])} only` : `the ${ordList(r.houses)}`)).join('; ')} (${K4.where})`; };
const CLR = 2 + 3.5 / 2; // a label beside a strand clears it by the strand's text-break pad (2 + w/2, widest w), so no strand is cut by a label not on it
const SCLR = 2; // staff lines break 1.5 px around text: a label clears them by 2
const GAP = 5; // two different labels keep this much apart, so they never read as one phrase ("R 5", "Ju 5 D")
const CO_PX = 2.5; // two strands this close read as one ink (the staff lines' rule: under 2.5 px apart they chain into one label)
const ASSOC = 2; // a mark label sits at least this much nearer its own mark / strand than any other (px)
// a station letter tied to its circle by a leader keeps at least a letter's height clear of every other mark (a station
// circle, a contact ring): it never sits beside another circle, where it would read as that circle's letter (its own
// circle is at the leader's far end)
const LEAD_CLR = 8;
const STRAND_ORDER = ['Sa', 'Ju', 'Ra', 'Ke', 'Ma', 'Su', 'Mo', 'Me', 'Ve'];
const LIMIT = { Sa: Infinity, Ju: Infinity, Ra: Infinity, Ke: Infinity, Ma: 36, Su: 36, Mo: 3, Me: 3, Ve: 3 }; // months (§2 T1-03)
const CHIP_ALWAYS = ['Sa', 'Ju']; // BAV chips at every entry; other strands show them while selected (width carries BAV)
const CHIP_PITCH = 24; // …but only where its entries average at least 24 px apart (the Candra over 3 months: 11 px; it keeps them in the Ledger, the gocara row and its strand title, and no count of misses)
const PINNABLE = ['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'];
const ZOOMS = [1, 3, 6, 12, 24, 36, 60, 120];
const REF = { candra: MOON_C, lagna: G.natal.lagnaLon, mesa: 0 };
const REF_NAME = { candra: MRANGE ? 'Candra range' : 'Candra', lagna: 'Lagna', mesa: 'Meṣa 0°' };
const REF_KEY = { candra: LBL.graha('Mo'), lagna: LBL.graha('As'), mesa: LBL.sign(0) }; // the gutter's house-column key, as the gocara table names it
const REF_ORDER = TK ? ['candra', 'lagna', 'mesa'] : ['candra', 'mesa']; // no Lagna reference without a birth time
// the Śani zones the lane draws, named as the shipped Transit view names them (generated from saturnCycle.ts ZONES):
// IAST in titles and spoken text; on screen in the label mode (?labels=hi: Devanagari, its own lang)
const ZN = G.zoneNames; const ZONES = ['sadeSati', 'ashtama', 'kantaka'].map((k) => [k, ZN[k].iast]);
const ZK4 = Object.keys(ZN); // the Śani panel's zones, all four in the shipped order (Ḍhaiyā too), as generated
const PW = G.phaseWords; // Sāḍe Sātī's phases in words (rising, peak, setting), as the shipped Śani list writes them
const zText = (k) => (LBL.hi ? ZN[k].deva : ZN[k].iast); const zLang = (k) => (LBL.hi ? ZN[k].langDeva : ZN[k].langLatn);
/** A zone's reference graha as the lane writes it (Mo, or As for a Kaṇṭaka counted from the Lagna). */
const zRefTok = (k) => GL(SR[k].reference === 'lagna' ? 'As' : 'Mo');
const F = { sl: '600 11px Inter', na: '400 10px Inter', chip: '600 10px Inter', stn: '600 10px Inter', ct: '400 10px Inter', stf: '600 10px Inter',
  g: '500 10px Inter', glg: '600 10px Inter', gh: '400 10px Inter', gh1: '600 10px Inter', gs: '400 10px Inter', gk: '400 10px Inter', gkb: '500 10px Inter',
  ax: '400 10px Inter', axy: '500 10px Inter', axs: '400 10px Inter', zn: '600 10.5px Inter', znd: '400 10px Inter', zh: '400 10px Inter', now: '600 10px Inter', nowd: '400 10px Inter', end: '400 10px Inter' };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ---------------------------------------------------------------------------------------------
   Data access (lookups by time only)
   --------------------------------------------------------------------------------------------- */
const SER = (g) => G.series[g] || SL.series[g];
const serEnd = (S) => S.t0 + (S.n - 1) * S.stepDays;
const lonAt = (g, t) => K.series.atUniform(SER(g), t);
const EV = G.events.concat(SL.events.filter((e) => e.jdUt > G.coverage.start && e.jdUt < G.coverage.end)).sort((a, b) => a.jdUt - b.jdUt);
/** The ledger's own longitude at its instants: a sign crossing's boundary, a station's λ, a contact's natal λ. */
const EXACT = new Map();
const evLon = (e) => (e.kind === 'sign' ? mod360(30 * (e.motion === 'direct' ? e.to : e.from)) : e.lon);
for (const e of EV) EXACT.set(`${e.body}|${e.jdUt}`, evLon(e));
for (const ct of G.contacts) EXACT.set(`${ct.body}|${ct.jdUt}`, ct.lon); // the natal λ it crosses (an edge of the Candra's range, unknown time)
const lonExact = (g, t) => { const v = EXACT.get(`${g}|${t}`); return v !== undefined ? v : lonAt(g, t); };
function spanAt(sp, t) { let lo = 0, hi = sp.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (sp[m][0] <= t) lo = m; else hi = m - 1; } return sp[lo][1]; }
function parAt(sp, t) { const T = sp.t; let lo = 0, hi = T.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (T[m] <= t) lo = m; else hi = m - 1; } return lo; }
const signAt = (g, t) => spanAt(G.spans[g].sign, t);
const retroAt = (g, t) => !!spanAt(G.spans[g].retro, t);
const combustAt = (g, t) => (G.combust[g] || []).some(([a, b]) => a <= t && t < b);
/** Degrees inside the given sign (formatting): the span's sign is the fact; λ only places the minutes. */
const degIn = (lam, s) => Math.min(Math.max(sdiff(lam, 30 * s), 0), 30 - 1e-9);
/** The nine gocara rows at t, every field looked up by time: the oracle's gocara row (its transits module) from the row
    spans, the kakṣyā cell from the kakṣyā spans (index, lord, bindu from transits.kakshya_row), R and C from the
    motion and combustion spans. */
function rowsAt(t) {
  return NINE.map((g) => { const row = G.rows[G.rowSpans[g].r[parAt(G.rowSpans[g], t)]]; const kr = G.kakRows[g][G.kak[g].c[parAt(G.kak[g], t)]]; const lam = lonExact(g, t);
    return { body: g, q: G.pada[g].c[parAt(G.pada[g], t)], sign: row.sign, hM: row.hM, hL: row.hL, fav: row.fav, vh: row.vh, by: row.by, k: kr[0], lord: kr[1], bindu: kr[2], bav: row.bav, sav: row.sav,
      R: retroAt(g, t), C: combustAt(g, t), lon: lam, deg: degIn(lam, row.sign) }; });
}
const bavOf = (g, s) => (AV && SEVEN.includes(g) ? G.bav[g][s] : null);
/** Contacts in a multi-pass loop (a pass ≥ 2, or the next contact of the same graha and natal point is one): only these
    carry a pass numeral; a single pass is a bare ring (its title says pass 1). */
const MULTI = new Set(); { const by = new Map(); for (const ct of G.contacts) { const k = `${ct.body}|${ct.point}|${ct.edge || ''}`; if (!by.has(k)) by.set(k, []); by.get(k).push(ct); }
  for (const L of by.values()) { L.sort((a, b) => a.jdUt - b.jdUt); L.forEach((ct, i) => { if (ct.pass > 1 || (L[i + 1] && L[i + 1].pass > 1)) MULTI.add(ct); }); } }
/** The natal point a contact crosses, in words: the natal Candra or Lagna, or an edge of the Candra's range (unknown time). */
const ctWhat = (ct, en) => (ct.edge ? `the ${ct.edge === 'lo' ? 'lower' : 'upper'} edge of the natal ${en ? 'Moon' : GR.Mo.iast}'s range (${SIGNS[G.natal.moonSign][en ? 'en' : 'abbr']} ${en ? spDeg(degIn(ct.lon, G.natal.moonSign)) : J.dmIn(degIn(ct.lon, G.natal.moonSign))})`
  : `the natal ${en ? (ct.point === 'Mo' ? 'Moon' : 'Lagna') : GR[ct.point].iast}`);
const wclass = (g, s) => { if (isNode(g)) return 'nd'; if (!AV) return 'w0'; const b = G.bav[g][s]; return b < 4 ? 'w1' : b === 4 ? 'w2' : 'w3'; }; // w0: one width, the BAV undetermined
const SW = { w0: 1.75, w1: 1.25, w2: 2.25, w3: 3.5, nd: 2.5 };
const SWC = { w0: 4.75, w1: 4.25, w2: 5.25, w3: 6.5, nd: 5.5 }; // the casing widths (the stroke + 1.5 px either side; the CSS .sd-cs)
/** The x-runs (≥ 6 px) where a casing of half-width cw along pl would cover the ink of a strand drawn below it
    (lowers: [{pl, sw}]); sampled per px along their common x-range (both polylines ascend in x). */
function coverRuns(pl, cw, lowers) {
  const out = []; const ax0 = pl[0][0], ax1 = pl[pl.length - 1][0]; let ay0 = Infinity, ay1 = -Infinity; for (const p of pl) { if (p[1] < ay0) ay0 = p[1]; if (p[1] > ay1) ay1 = p[1]; }
  for (const { pl: q, sw } of lowers) { const lim = cw + sw / 2 + 0.25; const bx0 = q[0][0], bx1 = q[q.length - 1][0]; if (bx1 < ax0 || bx0 > ax1) continue;
    let by0 = Infinity, by1 = -Infinity; for (const p of q) { if (p[1] < by0) by0 = p[1]; if (p[1] > by1) by1 = p[1]; } if (by1 < ay0 - lim || by0 > ay1 + lim) continue;
    const xa = Math.max(ax0, bx0), xb = Math.min(ax1, bx1); let i = 0, j = 0, run0 = null; const n = Math.max(1, Math.ceil(xb - xa));
    for (let k = 0; k <= n; k++) { const x = xa + ((xb - xa) * k) / n; while (i + 2 < pl.length && pl[i + 1][0] < x) i++; while (j + 2 < q.length && q[j + 1][0] < x) j++;
      const p0 = pl[i], p1 = pl[i + 1], q0 = q[j], q1 = q[j + 1]; const ya = p1[0] === p0[0] ? p0[1] : p0[1] + ((p1[1] - p0[1]) * (x - p0[0])) / (p1[0] - p0[0]); const yb = q1[0] === q0[0] ? q0[1] : q0[1] + ((q1[1] - q0[1]) * (x - q0[0])) / (q1[0] - q0[0]);
      if (Math.abs(ya - yb) < lim) { if (run0 === null) run0 = x; } else if (run0 !== null) { if (x - run0 >= 6) out.push([run0 - 1, x + 1]); run0 = null; } }
    if (run0 !== null && xb - run0 >= 6) out.push([run0 - 1, xb + 1]); }
  out.sort((a, b) => a[0] - b[0]); const m = []; for (const r of out) { const l = m[m.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else m.push(r.slice()); } return m;
}
/** The parts of an x-ascending polyline outside the x-intervals (sorted, disjoint). */
function clipOutX(pl, ivs) {
  const out = []; let cur = null; const yAt = (a, b, x) => (b[0] === a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
  const inside = (x) => ivs.some(([a, b]) => x > a && x < b);
  for (let i = 0; i + 1 < pl.length; i++) { const p = pl[i], q = pl[i + 1]; const xs = [p[0]]; for (const [a, b] of ivs) for (const v of [a, b]) if (v > p[0] && v < q[0]) xs.push(v); xs.push(q[0]); xs.sort((u, v) => u - v);
    for (let k = 0; k + 1 < xs.length; k++) { const x0 = xs[k], x1 = xs[k + 1]; if (x1 - x0 < 1e-9) continue; const mid = (x0 + x1) / 2; const a = [x0, yAt(p, q, x0)], b = [x1, yAt(p, q, x1)];
      if (inside(mid)) { cur = null; continue; } if (cur) cur.push(b); else { cur = [a, b]; out.push(cur); } } }
  return out.filter((c) => plLen(c) >= 0.5);
}
const fD = (t) => J.fDate(t, OFFM);
const fDT = (t) => J.fDT(t, OFFM);
const fSign = (s, lam) => `${SIGNS[s].abbr} ${J.dmIn(degIn(lam, s))}`;
const fx = (v) => { const r = Math.round(v * 1e7) / 1e7; return Math.abs(r) >= 1e-6 ? String(r) : r === 0 ? '0' : r.toFixed(7).replace(/\.?0+$/, ''); }; // time-carrying x: 1e-7 px (≤ 0.06 s at the widest window); String of the rounded value = toFixed(7) less its trailing zeros (shortest round-trip), 2.4× faster in the scrub's path strings
const plain = (h) => h.replace(/<[^>]+>/g, '');
/** A width under tabular figures (J.tw measures with tnum, so every digit has one advance): a date is measured as its
    digit-normalised form, cached after its first use. A scrub meets a new date each frame, and a first-time measure
    forces a layout of the whole page inside the frame. Exact: over every date form the page draws, 1990–2075, in its
    five fonts, the two widths are equal (r4/tnum.js). */
const twN = (s, f) => J.tw(s.replace(/[0-9]/g, '0'), f);
const GL = (g) => LBL.graha(g); // a graha token as drawn (Devanagari under ?labels=hi)
const DEVA = /[\u0900-\u097F]/;
/** A Devanagari run's box as it is drawn (?labels=hi: set in the --font-ui fallback, Noto Sans Devanagari, whose box
    follows the glyphs), measured as the kit's Scene measures the text it sets (a hidden probe at the run's size and
    weight, cached per text and font): [x0, y0, x1, y1] about the run's origin on the baseline. The placement boxes use
    it, so a label never lands where its drawn box would cut a strand or touch a sign rule. */
const INKP = new Map(); let inkProbeP = null;
function inkRunP(t, font) {
  const k = `${font}|${t}`; if (INKP.has(k)) return INKP.get(k);
  if (!inkProbeP) { const ns = 'http://www.w3.org/2000/svg'; const sv = document.createElementNS(ns, 'svg'); sv.setAttribute('width', '10'); sv.setAttribute('height', '10'); sv.setAttribute('aria-hidden', 'true');
    sv.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;font-family:var(--font-ui);font-variant-numeric:tabular-nums'; inkProbeP = document.createElementNS(ns, 'text'); inkProbeP.setAttribute('x', '0'); inkProbeP.setAttribute('y', '0'); inkProbeP.setAttribute('lang', 'sa-Deva'); sv.appendChild(inkProbeP); document.body.appendChild(sv); }
  const [w, z] = font.split(' '); inkProbeP.style.fontWeight = w; inkProbeP.style.fontSize = z; inkProbeP.textContent = t.replace(/ /g, '\u00a0'); const b = inkProbeP.getBBox();
  const r = [b.x, b.y, b.x + b.width, b.y + b.height]; INKP.set(k, r); return r;
}
document.fonts.addEventListener('loadingdone', () => INKP.clear()); // a face that loads late re-measures
/** The house column's right edge: 31, or under ?labels=hi 2 px clear of the widest Devanagari sign (as drawn, either
    weight) plus a two-digit house; its key stays at 31 (clear of SAV). */
function gutHouseX() { if (!LANG) return 31; let w = 0; for (let s = 0; s < 12; s++) for (const f of [F.g, F.glg]) w = Math.max(w, inkRunP(LBL.sign(s), f)[2]);
  return Math.max(31, Math.ceil(2 + w + 2 + J.tw('12', F.gh))); }
/* spoken forms (screen readers): dates in words, degrees and minutes in words */
const spDate = (t) => { const w = J.wall(t, OFFM); return `${w.d} ${MONTHS[w.m - 1]} ${w.y}`; };
const spDT = (t) => { const w = J.wall(t, OFFM); return `${spDate(t)}, ${String(w.hh).padStart(2, '0')}:${String(w.mi).padStart(2, '0')} IST`; };
/** A Śani zone as the spoken list names it (the drawn zone label carries it as data-name). */
const zoneSpoken = (name, m) => `Saturn's ${name} from ${spDate(m.start)}`;
/** What a passage is, spoken after its dates (as the Śani list's Detail): Sāḍe Sātī's phases with their dates and
    houses, else the houses Saturn holds; each counted from the zone's reference sign (generated). */
const zoneDetail = (key, m) => { const raw = G.saturn[key].raw.filter((q) => q.start >= m.start - 1e-9 && q.end <= m.end + 1e-9); const from = `from the natal ${SR[key].reference === 'lagna' ? 'Lagna' : 'Moon'} sign`;
  if (key === 'sadeSati' && m.phases && m.phases.length) return `: ${m.phases.map((q) => { const r = raw.find((x) => x.phase === q.phase); return `${PW[q.phase]} from ${spDate(q.start)}${r ? ` (the ${ord(r.house)} sign ${from})` : ''}`; }).join(', ')}`;
  const hs = [...new Set(raw.map((q) => q.house).filter((h) => h !== null))]; return hs.length ? `, Saturn in the ${ordList(hs)} sign ${from}` : ''; };
/** A sign entry and a window-start sign as the spoken list names them (the drawn BAV chips carry them as data-name). */
const entrySpoken = (g, e) => `${GR[g].en} enters ${SIGNS[e.to].en} on ${spDate(e.jdUt)}`;
const startSpoken = (g, s0) => `${GR[g].en} in ${SIGNS[s0].en} at the window start`;
const spDeg = (d) => { const a = Math.trunc(d); const m = Math.trunc((d - a) * 60); return `${a} degree${a === 1 ? '' : 's'} ${m} minute${m === 1 ? '' : 's'}`; };
function addMonths(jd, n) { const w = J.wall(jd, OFFM); const ms = Date.UTC(w.y, w.m - 1 + n, w.d, w.hh, w.mi, w.ss) - OFFM * 60000; return 2440587.5 + ms / 86400000; }
function monthStart(y, m) { return 2440587.5 + (Date.UTC(y, m - 1, 1) - OFFM * 60000) / 86400000; }

/* ---------------------------------------------------------------------------------------------
   State (title-row controls, window, reference); query: ref, zoom, at, bodies, pins, bg, table, focus, menu, fault
   --------------------------------------------------------------------------------------------- */
const C0 = G.coverage.start, C1 = G.coverage.end;
const st = { t0: addMonths(NOW, -12), t1: addMonths(NOW, 24), ref: 'candra', lref: REF.candra, bodies: new Set(['Sa', 'Ju', 'Ra', 'Ke']), pins: [], bg: 'none', view: 'trad', menu: false, seek: null,
  S: null, B: null, geo: new Map(), hoverX: null, drag: null, auditTimer: 0, place: new Map(), shift: null, dirty: new Set(), raf: 0, ruleKey: '', lastStep: null, liveTimer: 0 };
const FAULT = qs.get('fault');
(function query() {
  const r = qs.get('ref'); if (REF_ORDER.includes(r)) { st.ref = r; st.lref = REF[r]; }
  // ?at= (a Julian day, or YYYY-MM-DD at noon IST): an instant outside the generated coverage is clamped to it (R-G:
  // the page never draws transits it does not have) and the page says so in words (atNote); one it cannot read is
  // named, and the view stays at now
  const at = qs.get('at'); if (at) { let jd = at.trim() === '' ? NaN : +at; if (!isFinite(jd)) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(at); if (m) jd = 2440587.5 + (Date.UTC(+m[1], +m[2] - 1, +m[3], 12) - OFFM * 60000) / 86400000; }
    if (!isFinite(jd)) st.atAsked = { bad: at };
    else { const c = Math.min(C1 - 1e-6, Math.max(C0 + 1e-6, jd)); if (c !== jd) st.atAsked = { jd, shown: c, after: jd > C1 }; K.bus.state.instant = c; } }
  const z = +qs.get('zoom'); if (ZOOMS.includes(z)) { const a = K.bus.instantJd(); const D = z * MONTH; st.t0 = a - D / 3; st.t1 = st.t0 + D; }
  else { const a = K.bus.instantJd(); if (a <= st.t0 || a >= st.t1) { const D = st.t1 - st.t0; st.t0 = a - D / 3; st.t1 = st.t0 + D; } } // ?at= outside the default window: the window follows it
  const b = qs.get('bodies'); if (b) st.bodies = new Set(b.split(',').filter((g) => STRAND_ORDER.includes(g)));
  const p = qs.get('pins'); if (p) st.pins = p.split(',').filter((g) => PINNABLE.includes(g) && fixedPin(g)).slice(0, 3);
  if (qs.get('bg') === 'kakshya') st.bg = 'kakshya';
  if (qs.get('view') === 'strands' || document.documentElement.dataset.bare === '1') st.view = 'strands'; // ?bare=1: the blind read is of the instrument
  if (qs.get('menu') === 'bodies') st.menu = true;
  const f = qs.get('focus'); K.bus.state.focus = { kind: 'graha', id: f && (NINE.includes(f) || (f === 'As' && TK)) ? f : 'Sa' };
})();
clampWindow();
function clampWindow() { const D = Math.min(st.t1 - st.t0, C1 - C0); if (st.t0 < C0) { st.t0 = C0; st.t1 = C0 + D; } if (st.t1 > C1) { st.t1 = C1; st.t0 = C1 - D; } }
const months = () => (st.t1 - st.t0) / MONTH;
const offered = (g) => months() <= LIMIT[g] + 0.05;
const shown = () => STRAND_ORDER.filter((g) => st.bodies.has(g) && offered(g));
const focusId = () => { const f = K.bus.state.focus; return f && f.kind === 'graha' ? f.id : null; };

/* ---------------------------------------------------------------------------------------------
   Strand geometry: (t, unwrapped λ) vertices per graha for the window, independent of the reference (so a reference
   SHIFT only re-projects). Breakpoints: every series sample, every station and sign crossing, now, the window ends;
   between them the Hermite curve is subdivided until the chord error is ≤ 0.003 px at ¼, ½ and ¾.
   --------------------------------------------------------------------------------------------- */
const SUBC = new Map(); let BUILD_UID = 0;
function geomOf(g, P) {
  const key = `${g}|${st.t0}|${st.t1}|${P}`; const hit = st.geo.get(key); if (hit) return hit;
  const S = SER(g); const a = Math.max(st.t0, C0, S.t0), b = Math.min(st.t1, C1, serEnd(S)); if (!(b > a)) return null;
  const pxd = P / (st.t1 - st.t0);
  const bp = [a, b];
  for (let i = Math.ceil((a - S.t0) / S.stepDays); ; i++) { const t = S.t0 + i * S.stepDays; if (t >= b) break; if (t > a) bp.push(t); }
  const evs = EV.filter((e) => e.body === g && e.jdUt > a && e.jdUt < b); for (const e of evs) bp.push(e.jdUt);
  if (NOW > a && NOW < b) bp.push(NOW);
  bp.sort((p, q) => p - q); const ts = bp.filter((t, i) => i === 0 || t - bp[i - 1] > 1e-9);
  const lonOf = (t) => lonExact(g, t);
  const T = [ts[0]], L = [lonOf(ts[0])]; const runs = [];
  const sub = (ta, la, tb, lb, d) => {
    const q = [0.25, 0.5, 0.75].map((f) => { const t = ta + (tb - ta) * f; const l = la + sdiff(lonAt(g, t), la); return { t, l, dev: Math.abs(l - (la + (lb - la) * f)) * KPX }; });
    if (d < 18 && (tb - ta) * pxd > 0.01 && q.some((x) => x.dev > TOL)) { sub(ta, la, q[1].t, q[1].l, d + 1); sub(q[1].t, q[1].l, tb, lb, d + 1); }
    else { T.push(tb); L.push(lb); } };
  for (let j = 0; j + 1 < ts.length; j++) {
    const i0 = T.length - 1; const ta = ts[j], tb = ts[j + 1]; const la = L[i0]; const lb = la + sdiff(lonOf(tb), la);
    // an interval's subdivision depends only on its ends and the scale: cached across pans (relative to its start λ)
    const ck = `${g}|${ta}|${tb}|${pxd}`; const hitI = SUBC.get(ck);
    if (hitI) { for (let k = 0; k < hitI.length; k += 2) { T.push(hitI[k]); L.push(la + hitI[k + 1]); } }
    else { const n0 = T.length; sub(ta, la, tb, lb, 0); const rec = []; for (let k = n0; k < T.length; k++) rec.push(T[k], L[k] - la); if (SUBC.size > 20000) SUBC.clear(); SUBC.set(ck, rec); }
    const tm = (ta + tb) / 2; const state = { sign: signAt(g, tm), retro: retroAt(g, tm), past: tm < NOW };
    const prev = runs[runs.length - 1];
    if (prev && prev.sign === state.sign && prev.retro === state.retro && prev.past === state.past) prev.i1 = T.length - 1; else runs.push({ i0, i1: T.length - 1, ...state });
  }
  const geo = { g, a, b, T, L, runs, evs };
  if (st.geo.size > 64) st.geo.clear(); st.geo.set(key, geo); return geo;
}
/** Project a strand on the current frame: main pieces split at the seam (±180° from the reference), seam re-entries,
    the crossing vertices (x, y) of its sign entries. */
function project(geo, X, ref) {
  const pieces = [], reentries = [];
  for (const run of geo.runs) {
    let cur = []; let nPrev = null;
    for (let i = run.i0; i <= run.i1; i++) {
      const x = X(geo.T[i]); const w = geo.L[i] - ref; const n = Math.floor((w + 180) / 360);
      if (nPrev !== null && n !== nPrev) {
        const up = n > nPrev; const B = ref - 180 + 360 * Math.max(n, nPrev); const la = geo.L[i - 1], lb = geo.L[i]; const xa = X(geo.T[i - 1]);
        const xs = xa + ((x - xa) * (B - la)) / (lb - la);
        cur.push([xs, up ? YTOP : YBOT]); if (cur.length > 1 && plLenOver(cur, 1e-9)) pieces.push({ pts: cur, run });
        cur = [[xs, up ? YBOT : YTOP]]; reentries.push({ x: xs, side: up ? 'bot' : 'top', run });
      }
      const p = [x, MID - KPX * (w - 360 * n)]; const lp = cur[cur.length - 1]; if (!lp || Math.abs(lp[0] - p[0]) > 1e-9 || Math.abs(lp[1] - p[1]) > 1e-9) cur.push(p); nPrev = n; // a vertex on the seam itself: no zero-length step
    }
    if (cur.length > 1 && plLenOver(cur, 1e-9)) pieces.push({ pts: cur, run }); // a run that only touches the seam leaves no zero-length piece
  }
  // ghost copies: the 15° beyond each seam repeats the opposite edge
  const ghosts = [];
  for (const pc of pieces) {
    for (const pl of clipY(pc.pts, YBOT - GH, YBOT)) ghosts.push({ pts: pl.map(([x, y]) => [x, y - 360 * KPX]), run: pc.run });
    for (const pl of clipY(pc.pts, YTOP, YTOP + GH)) ghosts.push({ pts: pl.map(([x, y]) => [x, y + 360 * KPX]), run: pc.run });
  }
  const chains = [];
  for (const pc of pieces) { const last = chains[chains.length - 1]; const lp = last && last[last.length - 1]; if (lp && Math.abs(lp[0] - pc.pts[0][0]) < 1e-9 && Math.abs(lp[1] - pc.pts[0][1]) < 1e-9) last.push(...pc.pts.slice(1)); else chains.push(pc.pts.slice()); }
  return { pieces, ghosts, reentries, chains };
}
function clipY(pts, y0, y1) {
  const out = []; let cur = null;
  const band = [-1e9, y0, 1e9, y1];
  for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1]; const ct = clipQ(p, q, band); if (!ct) { cur = null; continue; }
    const A = lerp(p, q, ct[0]), B = lerp(p, q, ct[1]); if (cur && ct[0] === 0) cur.push(B); else { cur = [A, B]; out.push(cur); } if (ct[1] < 1) cur = null; }
  return out.filter((pl) => plLenAtLeast(pl, 8)); // a ghost scrap under 8 px is context no one can read: dropped
}
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const plLen = (pl) => { let s = 0; for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); return s; };
/** plLen(pl) >= L and plLen(pl) > L, summed in the same order, stopping once decided (a sum of non-negative terms never
    falls back): the drop tests on long strand pieces. */
const plLenAtLeast = (pl, L) => { let s = 0; for (let i = 1; i < pl.length; i++) { s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); if (s >= L) return true; } return s >= L; };
const plLenOver = (pl, L) => { let s = 0; for (let i = 1; i < pl.length; i++) { s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); if (s > L) return true; } return false; };
/** clipT, with the segments whose bounding box lies wholly outside the box (by more than 1e-6 px) answered null first:
    the same answer (clipT's interval there is empty), without its work (most strand segments lie far from a label box). */
const clipQ = (p, q, b) => ((p[0] < b[0] - 1e-6 && q[0] < b[0] - 1e-6) || (p[0] > b[2] + 1e-6 && q[0] > b[2] + 1e-6) || (p[1] < b[1] - 1e-6 && q[1] < b[1] - 1e-6) || (p[1] > b[3] + 1e-6 && q[1] > b[3] + 1e-6) ? null : clipT(p, q, b));
/** The drawn y of a longitude's point: a point exactly on the seam is drawn on both seams (the two edges are one line). */
const seamYs = (y) => (Math.abs(y - YTOP) < 1e-6 || Math.abs(y - YBOT) < 1e-6 ? [YTOP, YBOT] : [y]);
/** Does a set of polylines have a vertex at (x, y) (either seam copy for a seam point)? */
const hasVertex = (pls, x, y, tx = 1e-6) => seamYs(y).some((yy) => pls.some((pl) => pl.some((p) => Math.abs(p[0] - x) < tx && Math.abs(p[1] - yy) < 0.01)));
/** y of a polyline at x (x ascending), or null. */
function yAtX(pl, x) { if (x < pl[0][0] || x > pl[pl.length - 1][0]) return null; let lo = 0, hi = pl.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pl[m][0] <= x) lo = m; else hi = m; } const a = pl[lo], b = pl[hi]; return b[0] === a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); }
/** The y range [min, max] of an x-ascending polyline over [xa, xb] (clamped to its extent). */
function yRange(pl, xa, xb) {
  xa = Math.max(xa, pl[0][0]); xb = Math.min(xb, pl[pl.length - 1][0]); if (xb < xa) { const y = xa > pl[pl.length - 1][0] ? pl[pl.length - 1][1] : pl[0][1]; return [y, y]; }
  const ya = yAtX(pl, xa), yb = yAtX(pl, xb); let lo = Math.min(ya, yb), hi = Math.max(ya, yb); let i = 0, j = pl.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (pl[m][0] <= xa) i = m; else j = m; }
  for (let k = i + 1; k < pl.length && pl[k][0] < xb; k++) { lo = Math.min(lo, pl[k][1]); hi = Math.max(hi, pl[k][1]); } return [lo, hi];
}
/** Does polyline pl (x ascending) enter box b? */
function plHitsBox(pl, b) {
  if (pl[pl.length - 1][0] < b[0] || pl[0][0] > b[2]) return false; let lo = 0, hi = pl.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pl[m][0] <= b[0]) lo = m; else hi = m; }
  for (let i = lo; i + 1 < pl.length && pl[i][0] <= b[2]; i++) { const p = pl[i], q = pl[i + 1]; if (Math.max(p[1], q[1]) < b[1] || Math.min(p[1], q[1]) > b[3]) continue; const ct = clipT(p, q, b); if (ct && ct[1] - ct[0] > 1e-9) return true; }
  return false;
}
/* distances (association): rectangle ↔ point / segment / polyline, searched only within R px */
const ptRect = (x, y, b) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));
function segPt(ax, ay, bx, by, x, y) { const dx = bx - ax, dy = by - ay; const L2 = dx * dx + dy * dy; let t = L2 ? ((x - ax) * dx + (y - ay) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(ax + t * dx - x, ay + t * dy - y); }
function segRect(p, q, b) {
  const ct = clipQ(p, q, b); if (ct) return 0;
  return Math.min(ptRect(p[0], p[1], b), ptRect(q[0], q[1], b), segPt(p[0], p[1], q[0], q[1], b[0], b[1]), segPt(p[0], p[1], q[0], q[1], b[2], b[1]), segPt(p[0], p[1], q[0], q[1], b[0], b[3]), segPt(p[0], p[1], q[0], q[1], b[2], b[3]));
}
/** The distance between segments pq and ab (0 where they cross). */
function segSeg(p, q, a, b) {
  const cr = (o, u, v) => (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]); const d1 = cr(p, q, a), d2 = cr(p, q, b), d3 = cr(a, b, p), d4 = cr(a, b, q);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.min(segPt(p[0], p[1], q[0], q[1], a[0], a[1]), segPt(p[0], p[1], q[0], q[1], b[0], b[1]), segPt(a[0], a[1], b[0], b[1], p[0], p[1]), segPt(a[0], a[1], b[0], b[1], q[0], q[1]));
}
/** The distance from segment pq to an x-ascending polyline, searched only within R px of the segment's x extent. */
function segPl(p, q, pl, R = 4) {
  const xa = Math.min(p[0], q[0]) - R, xb = Math.max(p[0], q[0]) + R; if (pl[pl.length - 1][0] < xa || pl[0][0] > xb) return Infinity;
  let lo = 0, hi = pl.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pl[m][0] <= xa) lo = m; else hi = m; }
  let d = Infinity; for (let i = lo; i + 1 < pl.length && pl[i][0] <= xb; i++) d = Math.min(d, segSeg(p, q, pl[i], pl[i + 1])); return d;
}
function plRect(pl, b, R = 40) {
  if (pl[pl.length - 1][0] < b[0] - R || pl[0][0] > b[2] + R) return Infinity; let lo = 0, hi = pl.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pl[m][0] <= b[0] - R) lo = m; else hi = m; }
  let d = Infinity; for (let i = lo; i + 1 < pl.length && pl[i][0] <= b[2] + R; i++) { const p = pl[i], q = pl[i + 1]; // a segment whose bounding box lies ≥ d away cannot be nearer
    const gx = Math.max(b[0] - Math.max(p[0], q[0]), Math.min(p[0], q[0]) - b[2], 0), gy = Math.max(b[1] - Math.max(p[1], q[1]), Math.min(p[1], q[1]) - b[3], 0); if (gx >= d || gy >= d) continue;
    d = Math.min(d, segRect(p, q, b)); } return d;
}
/** A polyline broken around boxes. A piece that the breaking created (an end at a cut) is dropped when shorter than
    STUB px (a stray tick beside the text), or STUB_ISO px when it is isolated: cut at both ends, or cut at one and
    ending on an edge (edge(p): the plot's edges, the seams); a polyline no box touches is always kept whole. A piece
    that carries a ledger vertex (keep: [x, y] points, a sign entry's crossing on its boundary) is never dropped,
    however short: the event's instant stays drawn. */
function polyBreak(pts, allBoxes, edge, keep) {
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity; for (const p of pts) { if (p[0] < bx0) bx0 = p[0]; if (p[0] > bx1) bx1 = p[0]; if (p[1] < by0) by0 = p[1]; if (p[1] > by1) by1 = p[1]; }
  const boxes = allBoxes.filter((b) => b[0] <= bx1 && b[2] >= bx0 && b[1] <= by1 && b[3] >= by0); // only the boxes the polyline's extent meets
  if (!boxes.length) return [pts.slice()];
  const out = []; let cur = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1]; const x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]);
    const cuts = []; for (const b of boxes) { if (b[0] > x1 || b[2] < x0 || b[1] > y1 || b[3] < y0) continue; const ct = clipT(p, q, b); if (ct) cuts.push(ct); }
    if (!cuts.length) { if (!cur) { cur = [p]; cur.cutA = i > 0; out.push(cur); } cur.push(q); continue; }
    cuts.sort((u, v) => u[0] - v[0]); const keep = []; let at = 0; for (const [u, v] of cuts) { if (u > at) keep.push([at, u]); at = Math.max(at, v); } if (at < 1) keep.push([at, 1]);
    for (const [u, v] of keep) { const B = lerp(p, q, v); if (u === 0 && cur) cur.push(B); else { cur = [lerp(p, q, u), B]; cur.cutA = u > 0 || i > 0; out.push(cur); } if (v < 1) { cur.cutB = true; cur = null; } }
    if (!keep.length || keep[keep.length - 1][1] < 1) { if (cur) cur.cutB = true; cur = null; }
  }
  const iso = (pl) => (pl.cutA && pl.cutB) || (edge && ((pl.cutA && edge(pl[pl.length - 1])) || (pl.cutB && edge(pl[0]))));
  const kept = (pl) => !!keep && keep.some((k) => pl.some((p) => Math.abs(p[0] - k[0]) < 1e-6 && Math.abs(p[1] - k[1]) < 0.01));
  return out.filter((pl) => (!pl.cutA && !pl.cutB) || plLen(pl) >= (iso(pl) ? STUB_ISO : STUB) || kept(pl));
}
const dOf = (pls) => pls.map((pl) => 'M' + pl.map((p) => `${fx(p[0])} ${r3(p[1])}`).join('L')).join('');
const segsOf = (pls) => { const s = []; for (const pl of pls) for (let i = 0; i + 1 < pl.length; i++) s.push([pl[i][0], pl[i][1], pl[i + 1][0], pl[i + 1][1]]); return s; };
/** Register and emit a stroked polyline set as one <path> (the kit's crossing audit reads the registered segments). */
function pathOut(S, layer, pls, cls, attrs = '') { if (!pls.length) return null; const k = S._reg(segsOf(pls), cls); S.add(layer, `<path class="${cls}" data-k="${k}" d="${dOf(pls)}"${attrs}/>`); return k; }
/** A straight rule broken around boxes (stubs dropped as polyBreak; its own two ends are edges). */
function rule(S, layer, p0, p1, boxes, cls, attrs = '') { const ed = (p) => (p[0] === p0[0] && p[1] === p0[1]) || (p[0] === p1[0] && p[1] === p1[1]); for (const pl of polyBreak([p0, p1], boxes, ed)) S.line(layer, pl[0], pl[pl.length - 1], cls, attrs); }
/** A vertical time mark (x at full precision, for T-TIME), broken around boxes. */
function vline(S, layer, x, y0, y1, boxes, cls, attrs = '') {
  const ed = (p) => p[1] === y0 || p[1] === y1;
  for (const pl of polyBreak([[x, y0], [x, y1]], boxes, ed)) { const a = pl[0][1], b = pl[pl.length - 1][1]; const k = S._reg([[x, a, x, b]], cls); S.add(layer, `<line class="${cls}" data-k="${k}" x1="${fx(x)}" y1="${r3(a)}" x2="${fx(x)}" y2="${r3(b)}"${attrs}/>`); }
}
/** A contact's knock-out disc, registered at its drawn extent; within its radius of the plot's left edge (a contact at
    the window's first instant), cut square at the edge (x = GUT): the plot's knock-out never spills into the gutter's
    keys. Drawn and registered as one outline (the arc right of the edge, then the chord along it). */
function koDisc(S, layer, cx, cy, r, cls, attrs = '') {
  const dx = GUT - cx; if (dx <= -r) { circ(S, layer, cx, cy, r, cls, attrs); return; } if (dx >= r) return;
  const h = Math.sqrt(r * r - dx * dx); const a0 = Math.atan2(-h, dx), a1 = Math.atan2(h, dx); const n = Math.max(8, Math.ceil(((a1 - a0) / (2 * Math.PI)) * 72));
  const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  const segs = []; for (let i = 0; i < n; i++) segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]]); segs.push([GUT, cy + h, GUT, cy - h]);
  const k = S._reg(segs, cls); S.add(layer, `<path class="${cls}" data-k="${k}" d="M${fx(GUT)} ${r3(cy - h)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${fx(GUT)} ${r3(cy + h)}Z"${attrs}/>`);
}
function circ(S, layer, cx, cy, r, cls, attrs = '') {
  const segs = []; for (let i = 0; i < 72; i++) { const a = (i * Math.PI) / 36, b = ((i + 1) * Math.PI) / 36; segs.push([cx + r * Math.cos(a), cy + r * Math.sin(a), cx + r * Math.cos(b), cy + r * Math.sin(b)]); }
  const k = S._reg(segs, cls); S.add(layer, `<circle class="${cls}" data-k="${k}" cx="${fx(cx)}" cy="${r3(cy)}" r="${r}"${attrs}/>`);
}
const boxHit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/* ---------------------------------------------------------------------------------------------
   Build the strands scene. o.lref: the reference longitude (default st.lref); o.motion: also tag every element
   static / moving / rest-only and write the source house numbers, for the SHIFT (one translated <g>).
   --------------------------------------------------------------------------------------------- */
/** The mount's size, cached (a ResizeObserver refreshes it; a window resize clears it): reading clientWidth after the
    last frame's DOM change would force a synchronous layout inside every scrub frame. */
function mountSize(el) {
  if (st.sz && st.szEl === el && st.sz[0] > 0 && st.sz[1] > 0) return st.sz; // a collapsed card's 0 × 0 is never reused on expand
  if (!st.ro && typeof ResizeObserver !== 'undefined') { st.ro = new ResizeObserver(() => { const m = body(); if (m && m.clientWidth > 0 && m.clientHeight > 0) { st.sz = [m.clientWidth, m.clientHeight]; st.szEl = m; } else st.sz = null; }); addEventListener('resize', () => { st.sz = null; }); }
  if (st.ro && st.szEl !== el) { st.ro.disconnect(); st.ro.observe(el); }
  st.sz = [el.clientWidth, el.clientHeight]; st.szEl = el; return st.sz;
}
function build(el, o = {}) {
  const [cw, ch] = mountSize(el); const W = Math.floor(cw), H = Math.floor(ch) - TOPOFF; const P = W - GUT; setGeom(H); X_HOUSE = gutHouseX();
  const S = new K.Scene(ID, W, H); const CAT = Object.fromEntries(LAYERS.map((l) => [l, []]));
  const cat = (k, fn) => { const n0 = Object.fromEntries(LAYERS.map((l) => [l, S.L[l].length])); const r = fn(); for (const l of LAYERS) for (let i = n0[l]; i < S.L[l].length; i++) CAT[l][i] = k; return r; };
  const tf = S.frame(K.frame.time({ x0: GUT, W: P, t0: st.t0, t1: st.t1, name: 'time' })); const X = tf.x;
  const ref = o.lref === undefined ? st.lref : o.lref;
  S.frame(K.frame.lon({ yRef: MID, k: KPX, lonRef: ref, name: 'lon' }));
  const yOf = (lon) => MID - KPX * sdiff(lon, ref); const yw = (w) => MID - KPX * w;
  const signOfY = (y) => Math.floor(mod360(ref + (MID - y) / KPX) / 30) % 12; // inverse of F5 (placement checks)
  const inMain = (y) => y > YTOP && y < YBOT;
  // the sign rules in the main band: every plot label keeps its em box 2 px clear of them (≥ 2 px of ink, no knock-out)
  const ruleYs = []; for (let s = 0; s < 12; s++) { const w = sdiff(30 * s, ref); if (w > -180) ruleYs.push(yw(w)); }
  const ruleClear = (b, m = 2) => !ruleYs.some((y) => y > b[1] - m && y < b[3] + m);
  const edgeP = (p) => p[0] <= GUT + 1e-6 || p[0] >= W - 1e-6 || p[1] <= YTOP + 1e-6 || p[1] >= YBOT - 1e-6; // plot edges and seams (polyBreak)
  const fz = focusId(); const SH = shown(); const V = { stations: 0, entries: 0, contacts: 0, contactsWant: 0, crossings: 0, crossingsWant: 0, dropped: { chip: 0, station: 0, contact: 0, reentry: 0 }, chipExtraMiss: 0, droppedList: [], droppedRows: [], prioMiss: [] };
  const miss = (kind, m, rows) => { V.dropped[kind]++; V.droppedList.push(m); if (rows) V.droppedRows.push(...rows); }; // rows: the Ledger rows of the thinned events
  // a scrub (wheel or drag pan) translates the scene in x: a mark label that found no slot in the last build, away from
  // the window's edges, finds none now either, so its search is skipped until the scrub settles (a full build follows)
  const mctx = `${st.t1 - st.t0}|${st.ref}|${SH.join()}|${fz}|${st.pins.join()}|${st.bg}|${W}`;
  const memoOn = !!st.scrubbing && st.missCtx === mctx; const missOld = memoOn ? st.missKeys : null; const missNew = new Set();
  const skipMiss = (key, x) => { if (!missOld || !missOld.has(key) || x < GUT + 60 || x > W - 60) return false; missNew.add(key); return true; };
  const marks = []; // non-text ink labels must clear (stations, rings, crossings, kakṣyā dots, the now line)
  const inPlot = (b) => b[0] >= GUT + 1 && b[2] <= W - 1 && b[1] >= YTOP + 2 && b[3] <= YBOT - 2; // the ghost margins hold no scene text
  const leads = []; // leader boxes: text keeps clear of them, but they cut no stroke (a leader meets its strand, crosses a staff line square)
  // mb: the box marks are tested with (labels keep GAP from text, 1 px from marks). Loops without allocation (the label
  // search calls this tens of thousands of times a frame)
  const hitP = (q, p, b) => q[0] - p < b[2] && b[0] < q[2] + p && q[1] - p < b[3] && b[1] < q[3] + p;
  const freeOfText = (b, pad = 1, except, mb) => { const T = S.texts; for (let i = 0; i < T.length; i++) if (hitP(T[i].box, pad, b)) return false; for (const q of S.ink) if (hitP(q, pad, b)) return false;
    for (const q of leads) if (hitP(q, pad, b)) return false; const m2 = mb || b; for (const m of marks) if (m !== except && boxHit(m, m2)) return false; return true; };
  const txt = (layer, x, y, runs, cls, oo = {}) => S.text(layer, x, y, runs, cls, { vc: true, ...(LANG && !oo.lang && runs.some((q) => DEVA.test(q[0])) ? { lang: LANG } : {}), ...oo });
  const meas = (runs) => ({ ...S.measure(runs), runs });
  // a label's box: the Inter em box about its centre; with Devanagari in it, also the runs' drawn boxes (as Scene.text
  // boxes them: the baseline Inter's, each Devanagari run as drawn)
  const boxAt = (x0, yc, m) => { const b = [x0, yc - EMH * m.fs, x0 + m.w, yc + EMH * m.fs]; if (!m.runs || !m.runs.some((r) => DEVA.test(r[0]))) return b;
    const base = yc + ((0.969 - 0.242) / 2) * m.fs; let x = x0; for (const [t, f, , dx] of m.runs) { x += dx || 0; const adv = S.measure([[t, f]]).adv; if (DEVA.test(t)) { const r = inkRunP(t, f); b[0] = Math.min(b[0], x + r[0]); b[1] = Math.min(b[1], base + r[1]); b[2] = Math.max(b[2], x + r[2]); b[3] = Math.max(b[3], base + r[3]); } x += adv; }
    return b; };
  const hyst = (key, cands, ax, ay) => { const h = st.place.get(key); return h ? [[ax + h[0], ay + h[1], ...(h.slice(2))], ...cands] : cands; };
  const remember = (key, x0, yc, ax, ay, extra = []) => st.place.set(key, [x0 - ax, yc - ay, ...extra]);
  const xNow = NOW > st.t0 && NOW < st.t1 ? X(NOW) : null;

  /* sign bands (moving) across gutter and plot; ghost margins (static wash) */
  const bandParts = []; // {s, lo, hi} in wrapped w (main)
  for (let s = 0; s < 12; s++) { const wa = sdiff(30 * s, ref); const wb = wa + 30; if (wb <= 180) bandParts.push({ s, lo: wa, hi: wb }); else { bandParts.push({ s, lo: wa, hi: 180 }); bandParts.push({ s, lo: -180, hi: wb - 360 }); } }
  for (const bp of bandParts) S.fill('back', `M0 ${r3(yw(bp.hi))}H${W}V${r3(yw(bp.lo))}H0Z`, bp.s % 2 ? 'sb-b' : 'sb-a', ` data-sign="${bp.s}"`);
  cat('st', () => { S.fill('back', `M${GUT} 0H${W}V${r3(YTOP)}H${GUT}Z`, 'gm'); S.fill('back', `M${GUT} ${r3(YBOT)}H${W}V${HP}H${GUT}Z`, 'gm');
    S.fill('back', `M${GUT} ${LANE_Y}H${W}V${LANE_Y + LANE_H}H${GUT}Z`, 'ln-bg'); });

  /* gutter: sign, house from the reference (GO6, the oracle's inclusive count), SAV; a split band's every part ≥ 12.5 px */
  const HF = G.houseFrom[st.ref]; const HFsrc = o.srcRef ? G.houseFrom[o.srcRef] : null; const lagnaSign = TK ? G.natal.lagnaSign : null; const srcHouses = [];
  cat('st', () => {
    txt('text', 31, YTOP / 2, [[REF_KEY[st.ref], F.gk]], 'g-k', { anchor: 'end', lang: LANG, title: st.ref === 'mesa' ? 'House column: the sign counted from Meṣa (1 = Meṣa), inclusive (GO6)' : `House column: each sign's house counted from the natal ${st.ref === 'lagna' ? 'Lagna' : 'Candra'} sign (${SIGNS[st.ref === 'lagna' ? G.natal.lagnaSign : G.natal.moonSign].iast} = 1), inclusive (GO6)${MRANGE ? '; the Candra is in this one sign all through the birth date' : ''}` });
    if (AV) txt('text', X_SAV, YTOP / 2, [['SAV', F.gk]], 'g-k', { anchor: 'end', title: `Sarvāṣṭakavarga of the sign (${G.reference.label}: ashtakavarga.sav, BAV variant ${G.settings.bavVariant})` }); });
  // a seam-split sign's labels (one per part) would ride into the plot as two: in a SHIFT's tiles they fade out over the
  // first tenth of the flight while one label per sign, at its whole band's centre, fades in (glUnsplit: motion only)
  const glUnsplit = []; const nParts = (s) => bandParts.filter((q) => q.s === s).length;
  for (let s = 0; s < 12; s++) { if (nParts(s) < 2) continue; const yc = MID - KPX * sdiff(30 * s + 15, ref); const h = HF[s]; const bl = (f) => r3(yc + ((0.969 - 0.242) / 2) * 10);
    glUnsplit.push(`<text class="g-t${s === lagnaSign ? ' lg' : ''}" x="2" y="${bl()}"${LANG ? ` lang="${LANG}"` : ''}>${esc(LBL.sign(s))}</text>`, `<text class="g-h hs-t${h === 1 ? ' one' : ''}" x="${r3(X_HOUSE - J.tw(String(h), h === 1 ? F.gh1 : F.gh))}" y="${bl()}">${h}</text>`);
    if (AV) glUnsplit.push(`<text class="g-s" x="${r3(X_SAV - J.tw(String(G.sav[s]), F.gs))}" y="${bl()}">${G.sav[s]}</text>`);
    if (HFsrc) { const hs = HFsrc[s]; glUnsplit.push(`<text class="g-h hs-s${hs === 1 ? ' one' : ''}" x="${r3(X_HOUSE - J.tw(String(hs), hs === 1 ? F.gh1 : F.gh))}" y="${bl()}">${hs}</text>`); } }
  for (const bp of bandParts) { const y0 = yw(bp.hi), y1 = yw(bp.lo); if (y1 - y0 < 12.5) continue; const yc = (y0 + y1) / 2; const s = bp.s; const h = HF[s]; cat(nParts(s) > 1 ? 'gl' : 'mv', () => {
    txt('text', 2, yc, [[LBL.sign(s), s === lagnaSign ? F.glg : F.g]], `g-t${s === lagnaSign ? ' lg' : ''}`, { title: `${SIGNS[s].iast} · ${SIGNS[s].en}`, lang: LANG, data: { sign: s } });
    const ht = txt('text', X_HOUSE, yc, [[String(h), h === 1 ? F.gh1 : F.gh]], `g-h hs-t${h === 1 ? ' one' : ''}`, { anchor: 'end', data: { house: h } });
    if (HFsrc) { const hs = HFsrc[s]; const f = hs === 1 ? F.gh1 : F.gh; const w = J.tw(String(hs), f); srcHouses.push(`<text class="g-h hs-s${hs === 1 ? ' one' : ''}" x="${r3(X_HOUSE - w)}" y="${r3(ht.base)}">${hs}</text>`); }
    if (AV) txt('text', X_SAV, yc, [[String(G.sav[s]), F.gs]], 'g-s', { anchor: 'end', data: { sav: G.sav[s] } }); }); }
  cat('st', () => {
    txt('text', 2, LANE_Y + LANE_H / 2, [[LBL.grahaName('Sa'), F.gkb]], 'g-k b', { lang: LBL.hi ? LBL.lang : 'sa-Latn', title: `Śani zones. Outline: the named window, merged across retrograde exits; solid: Śani in the zone sign; Sāḍe Sātī's word is its phase (${[1, 2, 3].map((k) => `${PW[k]} ${k}`).join(', ')}), the others' ordinal the house of that sign from the natal ${REFN.moon}. Sāḍe Sātī: ${zoneRule('sadeSati')}, basis ${SR.sadeSati.basis}. Aṣṭama: ${zoneRule('ashtama')}. Kaṇṭaka: ${zoneRule('kantaka')} (the kendras; from the Candra the 1st is the Sāḍe Sātī peak); ${kantDisputed()}. Ḍhaiyā (${ordList(SR.dhaiya.houses)}) is not drawn.` });
    // the exaggeration, printed on the axis (§1.2): the y scale in the axis row's gutter corner
    txt('text', 2, AX_Y + 12, [[`${J.dmIn(1 / KPX)}/px`, F.axs]], 'g-k sc', { title: `Longitude scale: ${HP} px for 390° (${KPX.toFixed(4)} px per degree), so 1 px = ${J.dmIn(1 / KPX)} of longitude. Times on the axis are IST (UTC+05:30)` }); });

  /* time axis (static): months, years at January, the zone */
  const ms = []; { const w0 = J.wall(st.t0, OFFM); let y = w0.y, m = w0.m; for (let i = 0; i < 200; i++) { const jd = monthStart(y, m); if (jd > st.t1) break; if (jd >= st.t0) ms.push({ jd, y, m }); m++; if (m > 12) { m = 1; y++; } } }
  const lab = (q) => (q.m === 1 ? [String(q.y), F.axy] : [MON[q.m - 1], F.ax]);
  let dayTicks = [];
  cat('st', () => {
    const xMax = W - 1;
    const axFree = (x0, s0, f) => { const b = [x0, AX_Y + 12 - EMH * 10, x0 + J.tw(s0, f), AX_Y + 12 + EMH * 10]; return freeOfText(b, 4); };
    const stride = [1, 2, 3, 6, 12].find((sd) => { let last = -1e9; for (const q of ms) { if ((q.m - 1) % sd) continue; const x = X(q.jd) + 2.5; if (x - last < 6) return false; last = x + J.tw(...lab(q)); } return true; }) || 12;
    const mx = []; for (const q of ms) { if ((q.m - 1) % stride) continue; const [s, f] = lab(q); const x = X(q.jd) + 2.5; if (x + J.tw(s, f) > xMax || !axFree(x, s, f)) continue; txt('text', x, AX_Y + 12, [[s, f]], `ax-t${q.m === 1 ? ' yr' : ''}`); mx.push(x); }
    // short windows (≤ 100 days): day-of-month marks between the months (6 11 16 21 26, else 8 15 22, else 15, by fit)
    const days = []; if (st.t1 - st.t0 <= 100) { const w0 = J.wall(st.t0, OFFM); let y = w0.y, m = w0.m;
      for (let i = 0; i < 5; i++) { const m0 = monthStart(y, m); const nd = new Date(Date.UTC(y, m, 0)).getUTCDate(); for (let d = 2; d <= nd; d++) { const jd = m0 + d - 1; if (jd > st.t0 && jd < st.t1) days.push({ jd, d, y, m }); } m++; if (m > 12) { m = 1; y++; } } }
    const dset = days.length ? [[6, 11, 16, 21, 26], [8, 15, 22], [15]].find((set) => { let last = -1e9;
      const xs = ms.filter((q) => !((q.m - 1) % stride)).map((q) => [X(q.jd) + 2.5, J.tw(...lab(q))]).concat(days.filter((q) => set.includes(q.d)).map((q) => [X(q.jd) + 2.5, J.tw(String(q.d), F.ax)])).sort((p, q) => p[0] - q[0]);
      for (const [x, w] of xs) { if (x - last < 8) return false; last = x + w; } return true; }) : null;
    dayTicks = dset ? days.filter((q) => dset.includes(q.d)) : [];
    let named = false; // a day label with no month label before it carries its month ("Nov 8")
    for (const q of dayTicks) { const x = X(q.jd) + 2.5; const s = !named && !mx.some((x1) => x1 < x) ? `${MON[q.m - 1]} ${q.d}` : String(q.d); if (x + J.tw(s, F.ax) > xMax || !axFree(x, s, F.ax)) continue; named = true;
      txt('text', x, AX_Y + 12, [[s, F.ax]], 'ax-t', { title: `${q.y}-${String(q.m).padStart(2, '0')}-${String(q.d).padStart(2, '0')} 00:00 IST` }); }
    // a window with no January: the year at the start, in the month style (it is context, not a year boundary)
    if (!ms.some((q) => q.m === 1)) { const w0 = J.wall(st.t0, OFFM); const s = String(w0.y); const b0 = [GUT + 2, AX_Y + 12 - EMH * 10, GUT + 2 + J.tw(s, F.ax), AX_Y + 12 + EMH * 10]; if (freeOfText(b0, 3)) txt('text', GUT + 2, AX_Y + 12, [[s, F.ax]], 'ax-t', { title: `${s} (window start)` }); }
    // the zone of the axis after the labels: at the right end where it is free, else not drawn (at the left end it read
    // as the first month label, and crowded the baseline at short windows); the scale key's title and every tick's
    // title name the zone at every width
    const zr = [['IST', F.ax]]; const zm = meas(zr);
    for (const x0 of [W - 1 - zm.w]) { const b0 = boxAt(x0, AX_Y + 12, zm); if (!freeOfText(b0, 5)) continue; txt('text', x0, AX_Y + 12, zr, 'ax-t ist', { title: 'Times IST (UTC+05:30): month and day ticks at IST midnights', data: { pc: 1 } }); break; }
  });

  /* Śani lane (static): merged spans (outline: the named window), raw intervals (solid: Śani in the zone sign), phase
     ticks. Two windows that overlap in time (Śani retrograde back into the earlier zone's sign, e.g. Kaṇṭaka in the 7th
     and Aṣṭama in the 8th) share the lane in two half rows over their overlap, the earlier above, so no outline or fill
     ever lies on another window's; elsewhere a window has the whole lane. The numeral is an ordinal, the zone sign
     counted from the reference (Sāḍe Sātī 12th, then 1st and 2nd at its phase ticks; Kaṇṭaka 7th): it never reads as
     a phase or a count. A label sits inside one full-height stretch (a solid run or an outline gap) of its own window. */
  const lane = []; const laneY0 = LANE_Y, laneYc = LANE_Y + LANE_H / 2;
  for (const [key, name] of ZONES) { G.saturn[key].merged.forEach((m, i) => { if (m.end <= st.t0 || m.start >= st.t1) return; lane.push({ key, name, i, m, raw: G.saturn[key].raw.filter((r) => r.start >= m.start - 1e-9 && r.end <= m.end + 1e-9), ov: [] }); }); }
  lane.sort((p, q) => p.m.start - q.m.start || p.m.end - q.m.end);
  for (let i = 0; i < lane.length; i++) for (let j = i + 1; j < lane.length; j++) { const A = lane[i], Z = lane[j]; const a = Math.max(A.m.start, Z.m.start), b = Math.min(A.m.end, Z.m.end); if (b > a) { A.ov.push({ a, b, row: 0 }); Z.ov.push({ a, b, row: 1 }); } }
  const rowAt = (z, t) => { const o = z.ov.find((q) => q.a <= t && t < q.b); return o ? o.row : -1; }; // -1: the whole lane
  const yRow = (row) => (row < 0 ? [laneY0 + 0.5, laneY0 + LANE_H - 0.5] : row === 0 ? [laneY0 + 0.5, laneY0 + LANE_H / 2 - 0.5] : [laneY0 + LANE_H / 2 + 0.5, laneY0 + LANE_H - 0.5]);
  const yFill = (row) => { const [a, b] = yRow(row); return [a + 0.5, b - 0.5]; };
  // a window's pieces in the view: [ta, tb, row], cut at its overlaps' bounds
  const piecesOf = (z) => { const a = Math.max(z.m.start, st.t0), b = Math.min(z.m.end, st.t1); const cuts = [a, b]; for (const o of z.ov) for (const t of [o.a, o.b]) if (t > a && t < b) cuts.push(t); cuts.sort((p, q) => p - q);
    const out = []; for (let k = 0; k + 1 < cuts.length; k++) if (cuts[k + 1] - cuts[k] > 1e-9) out.push([cuts[k], cuts[k + 1], rowAt(z, (cuts[k] + cuts[k + 1]) / 2)]); return out; };
  const rawX = []; // [xa, xb] of the solid raw intervals (the now pin's knock-out takes the fill under it)
  const clearPin = (b) => xNow === null || b[2] < xNow - 3.5 - 6 || b[0] > xNow + 3.5 + 6; // 6 px clear of the pin head
  const ym = (t) => fD(t).slice(0, 7);
  const refOf = (key) => `the natal ${REFN[SR[key].reference]} sign`;
  const laneTxt = []; // the lane's labels: {z, box} (own audit: inside their own window's full-height stretch)
  cat('st', () => {
    for (const z of lane) for (const r of z.raw) for (const [ta, tb, row] of piecesOf(z)) { const a = Math.max(r.start, ta), b = Math.min(r.end, tb); if (!(b > a)) continue; const [f0, f1] = yFill(row);
      rawX.push([X(a), X(b)]); S.fill('back', `M${fx(X(a))} ${r3(f0)}H${fx(X(b))}V${r3(f1)}H${fx(X(a))}Z`, 'zn-raw', ` data-jd="${r.start}" data-zone="${z.key}:${z.i}" data-row="${row}"`); }
    for (const z of lane) { const a = Math.max(z.m.start, st.t0), b = Math.min(z.m.end, st.t1); const past = z.m.end <= NOW;
      const cuts = [a, b]; for (const r of z.raw) for (const t of [r.start, r.end]) if (t > a && t < b) cuts.push(t); for (const o of z.ov) for (const t of [o.a, o.b]) if (t > a && t < b) cuts.push(t); cuts.sort((p, q) => p - q);
      const strs = []; for (let k = 0; k + 1 < cuts.length; k++) { if (cuts[k + 1] - cuts[k] < 1e-9) continue; const tm = (cuts[k] + cuts[k + 1]) / 2; strs.push({ xa: X(cuts[k]), xb: X(cuts[k + 1]), ta: cuts[k], full: rowAt(z, tm) < 0, raw: z.raw.find((q) => q.start <= tm && tm < q.end) || null }); }
      // the name sits in the earliest full-height stretch it fits (with the ordinal of its solid run when that fits too;
      // none in an outline gap: Śani is out of the sign there); the dates are the outline's edges on the axis, and the title's
      // Sāḍe Sātī's runs carry their phase (the shipped Śani timeline's grammar: rising, peak, setting, or 1, 2, 3), the
      // others the house of the zone sign with its reference once ("Kaṇṭaka 10th from Mo"); the bare name last
      const nm0 = [zText(z.key), F.zn]; const rungsOf = (sr) => { if (!sr.raw) return [[nm0]]; const ph = sr.raw.phase;
        return (z.key === 'sadeSati' && ph ? [` ${PW[ph]}`, ` ${ph}`] : [` ${ord(sr.raw.house)} from ${zRefTok(z.key)}`, ` ${ord(sr.raw.house)}`]).map((t) => [nm0, [t, F.znd, 'd']]).concat([[nm0]]); };
      const ovW = z.ov.length ? `; it overlaps ${lane.filter((q) => q !== z && q.ov.some((o) => z.ov.some((p) => p.a === o.a && p.b === o.b))).map((q) => `${q.name} (${fD(q.m.start)} to ${fD(q.m.end)})`).join(', ')}: Śani went back into the earlier zone's sign, so over the overlap the two windows share the lane in two half rows, the earlier above` : '';
      const title = `${z.name}: ${zoneRule(z.key)} · ${fD(z.m.start)} to ${fD(z.m.end)}. Outline: the named window (merged across retrograde exits); solid: Śani in the sign${z.key === 'sadeSati' ? `; the word is the phase (${[1, 2, 3].map((k) => `${PW[k]}: the ${ord(SR.sadeSati.houses[k - 1])} sign`).join(', ')}, from ${refOf(z.key)})` : `; the ordinal is that sign counted from ${refOf(z.key)}`}${ovW}`;
      let at = null;
      for (const strict of [true, false]) { for (const sr of strs) { if (!sr.full) continue; const rr = rungsOf(sr); for (let ri = 0; ri < rr.length; ri++) { const rz = rr[ri]; const m = meas(rz); const x0 = sr.xa + 3; if (x0 + m.w > sr.xb - 3) continue; const bx = boxAt(x0, laneYc, m); if ((strict && !clearPin(bx)) || !freeOfText(bx, 3)) continue;
        txt('text', x0, laneYc, rz, `zn-t${past ? ' past' : ''}`, { lang: zLang(z.key), title, data: { id: `z:${z.key}:${z.i}`, name: zoneSpoken(z.name, z.m), start: z.m.start, end: z.m.end, zid: `${z.key}:${z.i}`, ...(sr.xa <= GUT + 0.5 ? { pc: 1 } : {}) } }); laneTxt.push({ z, box: bx }); at = sr; at.num = rz.length > 1; break; } if (at) break; } if (at) break; }
      // the phase (Sāḍe Sātī) or the house again where Śani resumes the zone (a phase start, a return after a retrograde exit)
      for (const sr of strs) { if (!sr.full || !sr.raw || (sr === at && at.num) || Math.abs(sr.ta - Math.max(sr.raw.start, a)) > 1e-9) continue; const ph0 = z.key === 'sadeSati' ? sr.raw.phase : null;
        const ph = z.m.phases.find((q) => Math.abs(q.start - sr.raw.start) < 1e-9); const say = `Śani in the ${ord(sr.raw.house)} sign from ${refOf(z.key)} from ${fD(sr.raw.start)}`;
        for (const t0 of ph0 ? [PW[ph0], String(ph0)] : [ord(sr.raw.house)]) { const nr = [[t0, F.znd, 'd']]; const m = meas(nr); const x0 = sr.xa + 3; const bx = boxAt(x0, laneYc, m);
          if (x0 + m.w > sr.xb - 2 || !clearPin(bx) || !freeOfText(bx, 3)) continue;
          txt('text', x0, laneYc, nr, `zn-t${sr.raw.end <= NOW ? ' past' : ''}`, { lang: 'en', data: { zid: `${z.key}:${z.i}`, ...(sr.xa <= GUT + 0.5 ? { pc: 1 } : {}) }, title: `${z.name}${ph0 ? ` phase ${ph0} (${PW[ph0]})` : ph ? ` phase ${ph.phase}` : sr.raw.start < a ? ' (from before the window)' : sr.raw === z.raw[0] ? '' : ', resumed'}: ${say}` }); laneTxt.push({ z, box: bx }); break; } } }
    // off-window context: the next zone after the window, the last one before it (longest rung that clears the zones and the pin)
    const nextZ = ZONES.flatMap(([key, name]) => G.saturn[key].merged.filter((m) => m.start >= st.t1).map((m) => ({ key, name, m }))).sort((p, q) => p.m.start - q.m.start)[0];
    if (nextZ) for (const s0 of [`next: ${zText(nextZ.key)} from ${ym(nextZ.m.start)} ›`, `${zText(nextZ.key)} from ${ym(nextZ.m.start)} ›`]) { const r = [[s0, F.zh]]; const mm = meas(r); const b0 = boxAt(W - 3 - mm.w, laneYc, mm);
      if (!freeOfText(grow(b0, 4)) || !clearPin(b0) || lane.some((z) => X(Math.min(z.m.end, st.t1)) > b0[0] - 6)) continue; txt('text', W - 3, laneYc, r, 'zn-h', { anchor: 'end', lang: zLang(nextZ.key), data: { pc: 1 }, title: `Next Śani zone after the window: ${nextZ.name} from ${fD(nextZ.m.start)}` }); break; }
    const prevZ = ZONES.flatMap(([key, name]) => G.saturn[key].merged.filter((m) => m.end <= st.t0).map((m) => ({ key, name, m }))).sort((p, q) => q.m.end - p.m.end)[0];
    if (prevZ) for (const s0 of [`‹ previous: ${zText(prevZ.key)} ended ${ym(prevZ.m.end)}`, `‹ ${zText(prevZ.key)} to ${ym(prevZ.m.end)}`]) { const r = [[s0, F.zh]]; const mm = meas(r); const b0 = boxAt(GUT + 3, laneYc, mm);
      if (!freeOfText(grow(b0, 4)) || !clearPin(b0) || lane.some((z) => X(Math.max(z.m.start, st.t0)) < b0[2] + 6)) continue; txt('text', GUT + 3, laneYc, r, 'zn-h', { lang: zLang(prevZ.key), data: { pc: 1 }, title: `Last Śani zone before the window: ${prevZ.name}, ended ${fD(prevZ.m.end)}` }); break; }
  });
  const nowMark = xNow !== null ? [xNow - 2.5, 0, xNow + 2.5, HP] : null; if (nowMark) marks.push(nowMark); // labels give way to the now line, which is never broken

  /* staff lines: natal Candra (centre by default), natal Lagna, ≤ 3 pinned natal grahas. Unknown birth time: no Lagna,
     and the Candra is its range over the birth date: two edge lines (ys) and the band between, the label on its middle */
  const staffs = (TK ? [{ id: 'As', lon: G.natal.lagnaLon, sign: G.natal.lagnaSign, cls: 'sf-as', tcls: 'stf as' }] : [])
    .concat([{ id: 'Mo', lon: MOON_C, sign: G.natal.moonSign, cls: 'sf-mo', tcls: 'stf', range: MRANGE }])
    .concat(st.pins.map((id) => ({ id, lon: N.bodies[id].lon, sign: N.bodies[id].sign, cls: 'sf-pin', tcls: 'stf pin' })));
  for (const sf of staffs) { sf.y = yOf(sf.lon); sf.ys = sf.range ? sf.range.map(yOf) : [sf.y]; if (sf.range && Math.abs(sf.ys[0] - sf.ys[1]) > 30 * KPX) sf.ys = []; } // a range split by the seam: its edges only where drawn below

  /* strands: project; marks first (crossings, stations, contacts, kakṣyā dots), then labels, strokes last */
  const P5 = {}; for (const g of SH) { const geo = geomOf(g, P); if (!geo) continue; P5[g] = { geo, ...project(geo, X, ref) }; }
  // now: an accent flag beside the top of the now line, in the top margin (the view instant's row) only where no
  // strand or ghost copy runs (2 px clear, so it never reads as a strand's label and no stroke is cut for it): the
  // nearest such slot either side, within 27 px of the line, at the margin's middle or 2.5 px above or below it; with none, no flag (the accent line and its title say
  // now). Never on the axis: the axis keeps every month and year label it has room for
  if (xNow !== null) { const r = [['now', F.now]]; const mm = meas(r); const yc = YTOP / 2;
    const tops = Object.values(P5).flatMap((pz) => pz.pieces.concat(pz.ghosts)).map((pc) => pc.pts).filter((pl) => pl.some((p) => p[1] < YTOP + 1));
    const cands = [xNow + 3, xNow - 3 - mm.w]; for (let k = 1; k <= 6; k++) cands.push(xNow + 3 + 4 * k, xNow - 3 - mm.w - 4 * k);
    const ys = [yc, yc - 2.5, yc + 2.5].filter((y) => y - EMH * mm.fs >= 0.5 && y + EMH * mm.fs <= YTOP - 2); // 2 px clear of the seam
    // where the margin is taken there (a ghost copy crossing the line), the flag stands just inside the plot, under the
    // seam, clear of every stroke and 1.5 px clear of the sign rules (as every plot label)
    const all = Object.values(P5).flatMap((pz) => pz.pieces.concat(pz.ghosts)).map((pc) => pc.pts); const rys = []; for (let s = 0; s < 12; s++) { const w = sdiff(30 * s, ref); if (w > -180) rys.push(yw(w)); }
    const yIn = [0, 4, 8, 12].map((k) => YTOP + 2.5 + EMH * mm.fs + k);
    const free = (bx, pls) => !pls.some((pl) => plHitsBox(pl, grow(bx, 2)));
    let at = null; for (const x0 of cands) { if (x0 < GUT + 1 || x0 + mm.w > W - 1) continue; for (const y of ys) if (free(boxAt(x0, y, mm), tops)) { at = [x0, y]; break; } if (at) break; }
    if (!at) for (const x0 of cands) { if (x0 < GUT + 1 || x0 + mm.w > W - 1) continue; for (const y of yIn) { const bx = boxAt(x0, y, mm); if (free(bx, all) && !rys.some((ry) => ry > bx[1] - 1.5 && ry < bx[3] + 1.5)) { at = [x0, y]; break; } } if (at) break; }
    if (at) cat('nf', () => txt('text', at[0], at[1], r, 'now-t', { title: `Now: ${fDT(NOW)} IST. Left of the accent line is the past: its strands, marks and labels are in grey` })); }
  const GS = Object.keys(P5);
  const mainPolys = (g) => P5[g].pieces.map((p) => p.pts);
  const ownPolys = (g) => P5[g].pieces.map((p) => p.pts).concat(P5[g].ghosts.map((p) => p.pts));
  const strandPolys = (except) => { const out = []; for (const g of GS) if (g !== except) { for (const p of P5[g].pieces) out.push(p.pts); for (const p of P5[g].ghosts) out.push(p.pts); } return out; };
  const staffPolys = staffs.flatMap((sf) => sf.ys).filter((y) => y >= YTOP && y <= YBOT).map((y) => [[GUT, y], [W, y]]);
  // crossings (a sign entry's vertex stays visible for T-TIME) and stations. A crossing exactly on the seam (the
  // boundary 180° from the reference, e.g. Kanyā | Tulā under Meṣa 0°) has two vertices, one on each seam: both are
  // marks no label may cover, and both are kept by the stroke breaking (keepV)
  const evMark = new Map(); const keepV = {}; const signMk = new Map(); // signMk: a sign entry's mark → its vertex and graha
  for (const g of GS) { keepV[g] = []; for (const e of P5[g].geo.evs) { const x = X(e.jdUt); const ys = seamYs(yOf(evLon(e)));
    for (const y of ys) { const m = e.kind === 'sign' ? [x - 3, y - 3, x + 3, y + 3] : [x - 3.5, y - 3.5, x + 3.5, y + 3.5]; marks.push(m); if (!evMark.has(e)) evMark.set(e, m); if (e.kind === 'sign') { keepV[g].push([x, y]); signMk.set(m, [x, y, g]); } } } }
  const stations = [];
  for (const g of GS) for (const e of P5[g].geo.evs) { if (e.kind !== 'station') continue; if (FAULT === 'stations' && !stations.length && g === 'Sa') { stations.push(null); continue; } stations.push({ g, e, x: X(e.jdUt), y: yOf(e.lon), past: e.jdUt < NOW }); }
  // natal contacts (GO5): every contact its own 6 px ring at its own instant and natal λ. Two of one graha closer than
  // 7 px (its Candra and Lagna passes when the two natal points are near) form one group: their rings overlap, and the
  // group's pass numbers go beside them.
  const groups = [];
  for (const ct of G.contacts) { if (!P5[ct.body] || ct.jdUt <= st.t0 || ct.jdUt >= st.t1) continue; V.contactsWant++;
    const x = X(ct.jdUt), y = yOf(ct.lon); const m = { ct, x, y };
    const gr = groups.find((q) => q.g === ct.body && Math.hypot(q.list[q.list.length - 1].x - x, q.list[q.list.length - 1].y - y) < 7);
    if (gr) gr.list.push(m); else groups.push({ g: ct.body, list: [m] }); }
  for (const gr of groups) { const xs = gr.list.map((m) => m.x), ys = gr.list.map((m) => m.y); gr.mark = [Math.min(...xs) - 4, Math.min(...ys) - 4, Math.max(...xs) + 4, Math.max(...ys) + 4]; marks.push(gr.mark);
    gr.x1 = gr.list[0].x; gr.y1 = gr.list[0].y; gr.x2 = gr.list[gr.list.length - 1].x; gr.y2 = gr.list[gr.list.length - 1].y; }
  // kakṣyā bindus (spec: a 3 px dot in the gutter for every kakṣyā where the focused graha's natal prastāra bindu is 1):
  // one dot at the centre of its kakṣyā's 3°45′, in the gutter column between the house and SAV numerals
  const kak = st.bg === 'kakshya'; const kfz = kak && AV && fz && SEVEN.includes(fz) ? fz : null; const dots = []; // no bindu dots under unknown time (undetermined: the note says so)
  if (kfz && G.bindu) for (let s = 0; s < 12; s++) for (let i = 0; i < 8; i++) { if (G.bindu[kfz][s][i] !== 1) continue; dots.push({ s, i, y: yw(sdiff(30 * s + 3.75 * i + 1.875, ref)) }); }
  const dotMk = new Map(); for (const d of dots) { const m = [X_DOT - 2, d.y - 2, X_DOT + 2, d.y + 2]; marks.push(m); dotMk.set(m, d); } // labels keep clear of the dots
  // the association test: a label box nearer its own mark / strand than any other strand or mark, by ASSOC px
  const otherMarkD = (b, g, own) => { let d = Infinity;
    for (const s of stations) if (s && s !== own) d = Math.min(d, ptRect(s.x, s.y, b) - 2.5); // every other mark, the same graha's included (an R beside a D reads as the D's)
    for (const gr of groups) if (gr !== own) d = Math.min(d, segRect([gr.x1, gr.y1], [gr.x2, gr.y2], b) - 3);
    return d; };
  const ctOwn = (gr) => (b) => Math.max(0, segRect([gr.x1, gr.y1], [gr.x2, gr.y2], b) - 3); // a contact ring's distance (the 6 px ring: 3 off its centre line)
  const otherStrandD = (b, g) => { let d = Infinity; for (const h of GS) if (h !== g) for (const pl of mainPolys(h)) d = Math.min(d, plRect(pl, b)); return d; };
  const slX = {}; // x of every strand label placed, per graha
  const slMemo = {}; // the start label's tier and chain, per graha (a scrub frame tries it first)
  // + 0.5: the placed box vs the rendered bbox (≤ 0.2 px apart). The same test as min(otherStrandD, otherMarkD), with an
  // early exit: a strand is searched only within the threshold (otherStrandD's 40 px reach kept)
  // skip: a strand running within CO_PX of the label's own over the label's span (a partner label: the two are one ink there)
  const assocOk = (b, g, dOwn, own, skip) => { const thr = dOwn + ASSOC + 0.5; const R = Math.min(thr, 40);
    for (const h of GS) if (h !== g && h !== skip) for (const pl of mainPolys(h)) if (plRect(pl, b, R) < thr) return false; return otherMarkD(b, g, own) >= thr; };
  // the partner test: over the x span [xa, xb] the chain and h's strand run within CO_PX of each other (sampled every 1 px)
  const coRuns = (chain, h, xa, xb) => { for (let x = xa; x <= xb + 1e-9; x += 1) { const yg = yAtX(chain, x); if (yg === null) return false; let yh = null; for (const pl of mainPolys(h)) { const y = yAtX(pl, x); if (y !== null) { yh = y; break; } } if (yh === null || Math.abs(yg - yh) > CO_PX) return false; } return true; };

  cat('mv', () => {
    // skip: the staff line a station's circle touches (no "between" there: a letter past it is beyond the line, not between)
    const staffBetween = (ya, yb, skip) => staffs.some((sf) => sf.ys.some((y) => y >= YTOP && y <= YBOT && y > Math.min(ya, yb) + 0.25 && y < Math.max(ya, yb) - 0.25 && !(skip !== undefined && Math.abs(y - skip) < 1e-9)));
    /* mark labels: R / D beside its station, pass numbers beside a contact of a multi-pass loop; each inside its graha's
       REVEAL group (hover dims it with its strand). named: the last resort where the association with the strands cannot
       be won ("Ju D"): the name settles whose strand, and its own mark must still be the nearest of all marks, by ASSOC.
       keep: a label that is never thinned (a station by a staff line): the scrub's memo of misses never skips it */
    const placeNear = (key, cands, ax, ay, runs, cls, oo, own, dOwn, g, ownMark, sbY, named, keep) => { if (!keep && skipMiss(key, ax)) return null; const mm = meas(runs); const avoid = strandPolys(null);
      const far = own && own.far ? own.far : 0; // a station by a staff line: its letter on the far side only (the held slot too)
      for (const [x0, yc] of named ? cands : hyst(key, cands, ax, ay)) { if (far && (far > 0 ? yc - EMH * mm.fs < ay + 1 : yc + EMH * mm.fs > ay - 1)) continue; const b = boxAt(x0, yc, mm); if (!inPlot(b) || !ruleClear(b) || !freeOfText(grow(b, GAP), 0.5, ownMark, grow(b, 1))) continue; const gb = grow(b, CLR); if (avoid.some((pl) => plHitsBox(pl, gb)) || staffPolys.some((pl) => plHitsBox(pl, grow(b, SCLR)))) continue;
        if (!named && ((sbY !== undefined && staffBetween(yc, sbY, own && own.touch ? own.sfY : undefined)) || !assocOk(b, g, dOwn(b), own))) continue; if (!named) remember(key, x0, yc, ax, ay);
        else if (!(otherMarkD(b, g, own) >= dOwn(b) + ASSOC + 0.5)) continue; // named: the name says whose strand, never which mark: its own mark is still the nearest, by ASSOC ("Ju D" beside Jupiter's R station reads as that one's)
        S.add('text', `<g class="rv" data-id="${g}">`); const t = txt('text', x0, yc, runs, cls, oo); S.add('text', '</g>'); return t; } missNew.add(key); return null; };
    /** A station's letter. A station within 8 px of a staff line keeps its letter on the far side (between the two, the
        circle and its letter read as a mark on the line: a crossing), and that letter is never thinned: it is placed
        before every other plot label (the staff labels slide clear of it, the strand names and chips take the next
        slots), on a wider ring of slots, and, where none is free, at the end of a short leader straight out from its
        circle on the far side (§1.10, as a chip's leader), first as the letter, then named ("Ju R"). */
    const placeStation = (s, first) => { const R = s.e.station === 'retrograde'; const L1 = R ? 'R' : 'D';
      // R outside its peak (above: a retrograde station is a maximum of λ), D outside its trough; the other side only on a collision
      const sg1 = R ? -1 : 1; const ttl = `${GR[s.g].iast} ${R ? 'retrograde' : 'direct'} station ${fDT(s.e.jdUt)} IST · ${fSign(signAt(s.g, s.e.jdUt), s.e.lon)}`;
      const DX = first ? [0, 3, 7, 11] : [0, 3]; const DY = first ? [0, 3, 6, 9, 12, 16, 20, 24] : [0, 3, 6, 9, 12, 16];
      const candsFor = (w) => { const out = []; const first0 = s.y + sg1 * (2.5 + 2 + EMH * 10), second = s.y - sg1 * (2.5 + 2 + EMH * 10); const xs = [s.x - w / 2]; for (const dx of DX.slice(1)) xs.push(s.x + dx, s.x - dx - w);
        for (const d of DY) for (const x of xs) out.push([x, first0 + sg1 * d]);
        out.push([s.x + 5, s.y], [s.x - 5 - w, s.y]);
        for (const d of DY) for (const x of xs) out.push([x, second - sg1 * d]); return out; };
      const far = s.far; const sideOk = (c, w) => { if (!far) return true; const b = boxAt(c[0], c[1], { w, fs: 10 }); return far > 0 ? b[1] >= s.y + 1 : b[3] <= s.y - 1; };
      const candsSide = (w) => candsFor(w).filter((c) => sideOk(c, w));
      const r = [[L1, F.stn]]; const key = `s:${s.g}:${s.e.jdUt}`; const cls = `stn-t${s.past ? ' past' : ''}`;
      let t = placeNear(key, candsSide(meas(r).w), s.x, s.y, r, cls, { title: ttl, data: { jd: s.e.jdUt, g: s.g } }, s, (b) => Math.max(0, ptRect(s.x, s.y, b) - 2.5), s.g, evMark.get(s.e), s.y, false, first);
      if (!t) { const rn = [[`${GL(s.g)} ${L1}`, F.stn]]; t = placeNear(`${key}:n`, candsSide(meas(rn).w), s.x, s.y, rn, `${cls} nm`, { title: ttl, data: { jd: s.e.jdUt, g: s.g, named: 1 } }, s, (b) => Math.max(0, ptRect(s.x, s.y, b) - 2.5), s.g, evMark.get(s.e), s.y, true, first); }
      const ldRuns = [[[L1, F.stn]], [[`${GL(s.g)} ${L1}`, F.stn]]]; const ldDirs = s.far ? [s.far] : [sg1, -sg1];
      if (!t && first) t = stationLead(s, ldRuns, cls, ttl, key, ldDirs);
      // the far side crowded (a peak's own arms, a sign rule and its entries under it): beyond the staff line on the near
      // side, its leader across the line (the letter is never between the circle and the line), before a long leader
      if (!t && first) t = stationLeadAny(s, ldRuns, cls, ttl, key, ldDirs, { passes: [0, 1] });
      if (!t && first && s.far) t = stationLeadAny(s, ldRuns, cls, ttl, key, [-s.far], { passes: [0, 1], beyond: s.sfY });
      if (!t && first) t = stationLeadAny(s, ldRuns, cls, ttl, key, ldDirs, { passes: [2, 3] });
      if (!t && first && s.far) t = stationLeadAny(s, ldRuns, cls, ttl, key, [-s.far], { passes: [2, 3], beyond: s.sfY });
      s.done = true; if (!t) miss('station', `station ${s.g} ${fD(s.e.jdUt)}`, [key]); return t; };
    /** The leader fallback of a station by a staff line: its letter straight out on the far side, 12 to 40 px from the
        circle, its box across the station's x; one vertical leader from 1.5 px off the circle to 2 px short of the box,
        crossing no strand, text or mark. The letter clears every strand, text, staff line and sign rule as any label. */
    const stationLead = (s, runsList, cls, ttl, key, dirs) => { const avoid = strandPolys(null); const lk = `${key}:L`; const hl = st.place.get(lk);
      for (const runs of runsList) { const mm = meas(runs); const named = runs[0][0].includes(' ');
        const cands = []; if (hl && hl[2] === named) cands.push([hl[0], hl[1]]); for (const dr of dirs) for (let d = 12; d <= 40; d += 2) for (const f of [0.5, 0.25, 0.75, 0.15, 0.85]) cands.push([-f * mm.w, dr * d]);
        for (const [dx, dy] of cands) { const far = Math.sign(dy); const x0 = s.x + dx; const yc = s.y + dy; const b = boxAt(x0, yc, mm); if (b[0] > s.x - 1 || b[2] < s.x + 1) continue;
          if (!inPlot(b) || !ruleClear(b) || !freeOfText(grow(b, GAP), 0.5, evMark.get(s.e), grow(b, 1)) || avoid.some((pl) => plHitsBox(pl, grow(b, CLR))) || staffPolys.some((pl) => plHitsBox(pl, grow(b, SCLR)))) continue;
          if (otherMarkD(b, s.g, s) < LEAD_CLR + 0.5) continue; // never beside another station circle or contact ring (+ 0.5: the placed box vs the rendered bbox)
          const ya = s.y + far * (2.5 + 1.5), yb = far > 0 ? b[1] - 2 : b[3] + 2; if ((yb - ya) * far < 3) continue; const lb = [s.x - 0.5, Math.min(ya, yb), s.x + 0.5, Math.max(ya, yb)];
          if (!freeOfText(lb, 1) || marks.some((m) => m !== evMark.get(s.e) && boxHit(m, grow(lb, 1))) || avoid.some((pl) => plHitsBox(pl, grow(lb, 1))) || staffPolys.some((pl) => plHitsBox(pl, grow(lb, 1)))) continue;
          st.place.set(lk, [dx, dy, named]);
          S.add('text', `<g class="rv" data-id="${s.g}">`); const t = txt('text', x0, yc, runs, `${cls}${named ? ' nm' : ''}`, { title: ttl, data: { jd: s.e.jdUt, g: s.g, lead: 1, ...(named ? { named: 1 } : {}) } }); S.add('text', '</g>');
          pathOut(S, 'ink', [[[s.x, ya], [s.x, yb]]], `ld${s.past ? ' past' : ''} rv`, ` data-id="${s.g}" data-stn="${s.e.jdUt}"`); leads.push(lb); V.stationLeads = (V.stationLeads || 0) + 1; return t; } }
      return null; };
    /** The last resort of a station by a staff line whose far side is crowded close in (a second staff line or a narrow
        Candra range beyond it, its own loop's arms, the plot's edge, the now line): its letter anywhere on the far side
        within 72 px (a station between two close staff lines with a strand beyond the farther: its letter past them all), tied to its circle by one straight leader at any angle, from 1.5 px off the circle to 2 px short of
        the letter's nearest point (the slots run 1 px apart in y, and include the two whose box edge sits on the
        circle's x: a vertical leader). The letter clears every strand, text, mark, staff line and sign rule as any label;
        the leader touches no text and no mark but its own circle (the now line only where the circle sits on it, and
        only at the circle; a kakṣyā dot whose ink meets the circle's, at the plot's left edge, only 0.5 px clear of its ink), never runs along a strand, and may cross a staff line or a sign rule; in a second pass it
        may cross another strand (a crossing, never a graze), in a third the now line too (a station just past now at the
        plot's right edge, its letter's only room before now) and another graha's sign-entry mark, its vertex kept
        1.5 px clear as any strand a leader passes (a station just inside the plot's edge with another strand's entry
        under it: the leader drops past the vertex, which stays in view for T-TIME); a fourth pass searches out to
        96 px (a far side packed with a sign rule, a staff line and a node's strand close in), the named letter first
        ("Ju D": at the end of a long leader the letter says whose station it is). o.passes: the passes to try; o.beyond: the
        y of the staff line by the station: the letter on the near side, wholly beyond that line (SCLR clear of it: never
        between the circle and the line), its leader across the line. Every tied letter keeps LEAD_CLR clear of every
        other mark. */
    const stationLeadAny = (s, runsList, cls, ttl, key, dirs, o = {}) => {
      const BY = o.beyond; const avoid = strandPolys(null); const own = ownPolys(s.g); const lk = `${key}:${BY === undefined ? 'A' : 'B'}`; const hl = st.place.get(lk); const om = evMark.get(s.e);
      const onNow = !!nowMark && Math.abs(s.x - xNow) <= 3.5;
      const segFree = (A, E, pass) => { for (const T of S.texts) if (segRect(A, E, T.box) < 1) return false; for (const b of S.ink) if (segRect(A, E, b) < 1) return false; for (const b of leads) if (segRect(A, E, b) < 1) return false;
        for (const m of marks) { if (m === om || (m === nowMark && (onNow || pass >= 2))) continue; const sv = pass >= 2 ? signMk.get(m) : null;
          // a kakṣyā dot whose ink meets the circle's (a station at the window's first instant, on the dot column) is
          // one cluster with it: the leader leaves the circle past it, 0.5 px clear of the dot's ink
          const dt = dotMk.get(m); if (dt && Math.hypot(X_DOT - s.x, dt.y - s.y) <= 2.5 + 1.5 + 0.5) { if (segPt(A[0], A[1], E[0], E[1], X_DOT, dt.y) < 1.5 + 0.5) return false; continue; }
          if (sv && sv[2] !== s.g && segPt(A[0], A[1], E[0], E[1], sv[0], sv[1]) >= 1.5) continue; if (segRect(A, E, m) < 1) return false; } return true; };
      for (const pass of o.passes || [0, 1, 2, 3]) for (const runs of pass === 3 ? runsList.slice().reverse() : runsList) { const mm = meas(runs); const named = runs[0][0].includes(' '); const RX = pass === 3 ? 96 : 48, YM = pass === 3 ? 96 : 72;
        const cands = []; for (const dr of dirs) for (let dy = 8; dy <= YM; dy += 1) for (const dx of [-mm.w / 2, mm.w / 2, ...Array.from({ length: (2 * RX) / 3 + 1 }, (_, k) => -RX + 3 * k)]) cands.push([dx, dr * dy, Math.hypot(dx, dy)]);
        cands.sort((p, q) => p[2] - q[2]); if (hl && hl[2] === named && hl[3] === pass) cands.unshift([hl[0], hl[1], 0]);
        for (const [dx, dy] of cands) { const x0 = s.x + dx - mm.w / 2; const yc = s.y + dy; const b = boxAt(x0, yc, mm);
          if (dy > 0 ? b[1] < s.y + 1 : b[3] > s.y - 1) continue; // wholly on its side of the circle
          if (s.touch && b[1] < s.sfY + 1 && b[3] > s.sfY - 1) continue; // never across the line it touches
          if (BY !== undefined && (dy < 0 ? b[3] > BY - SCLR : b[1] < BY + SCLR)) continue; // beyond the line, never between
          if (ptRect(s.x, s.y, b) < 2.5 + 2 + 4.5) continue; // clear of its circle, with room for a leader
          if (!inPlot(b) || !ruleClear(b) || !freeOfText(grow(b, GAP), 0.5, om, grow(b, 1)) || avoid.some((pl) => plHitsBox(pl, grow(b, CLR))) || staffPolys.some((pl) => plHitsBox(pl, grow(b, SCLR)))) continue;
          if (otherMarkD(b, s.g, s) < LEAD_CLR + 0.5) continue; // never beside another station circle or contact ring (+ 0.5: the placed box vs the rendered bbox)
          const tx = Math.max(b[0], Math.min(s.x, b[2])), ty = Math.max(b[1], Math.min(s.y, b[3])); const L = Math.hypot(tx - s.x, ty - s.y); const ux = (tx - s.x) / L, uy = (ty - s.y) / L;
          const A = [s.x + 4 * ux, s.y + 4 * uy], E = [tx - 2 * ux, ty - 2 * uy];
          if (!segFree(A, E, pass) || (onNow && pass < 2 && segRect([A[0] + 3 * ux, A[1] + 3 * uy], E, nowMark) < 1)) continue;
          if (own.some((pl) => segPl(A, E, pl) < 1.5)) continue; // never along (or across) its own strand
          if (avoid.some((pl) => { const d = segPl(A, E, pl); return pass === 0 ? d < 1.5 : d > 0 && d < 1.5; })) continue;
          st.place.set(lk, [dx, dy, named, pass]);
          S.add('text', `<g class="rv" data-id="${s.g}">`); const t = txt('text', x0, yc, runs, `${cls}${named ? ' nm' : ''}`, { title: ttl, data: { jd: s.e.jdUt, g: s.g, lead: 1, ...(named ? { named: 1 } : {}) } }); S.add('text', '</g>');
          pathOut(S, 'ink', [[A, E]], `ld${s.past ? ' past' : ''} rv`, ` data-id="${s.g}" data-stn="${s.e.jdUt}"`);
          const LL = Math.hypot(E[0] - A[0], E[1] - A[1]); for (let k = 0; k <= Math.ceil(LL / 2); k++) { const f = Math.min(1, (2 * k) / LL); const px = A[0] + (E[0] - A[0]) * f, py = A[1] + (E[1] - A[1]) * f; leads.push([px - 0.5, py - 0.5, px + 0.5, py + 0.5]); }
          V.stationLeads = (V.stationLeads || 0) + 1; V.stationLeadsAngled = (V.stationLeadsAngled || 0) + 1; return t; } }
      return null; };
    // a station within 8 px of a staff line (drawn in the main band): its far side, and its letter first of all. A circle
    // whose ink touches the line's (|Δy| ≤ the circle's 2.5 px + its ½ px stroke + the line's half stroke) sits on the
    // line: there is no "between", so its letter takes either side, never across the line (s.touch)
    for (const s of stations) { if (!s) continue; const near8 = staffs.flatMap((sf) => sf.ys.map((y) => [y, staffTouch(sf)])).filter(([y]) => y >= YTOP && y <= YBOT && Math.abs(y - s.y) <= 8).sort((p, q) => Math.abs(p[0] - s.y) - Math.abs(q[0] - s.y))[0];
      const sfY = near8 ? near8[0] : undefined; s.touch = !!near8 && Math.abs(sfY - s.y) <= near8[1];
      s.far = sfY === undefined || s.touch ? 0 : sfY < s.y ? 1 : -1; s.sfY = sfY; s.done = false; }
    for (const s of stations) if (s && (s.far || s.touch)) placeStation(s, true);
    // staff labels at the left (after the marks exist: a label never sits on a ring or a crossing), x held while free.
    // Staff lines under 2.5 px apart (chained) read as one ink: one of them runs the plot (the reference's line where it
    // is among them, else the first: the centre stays one ink), each other is a short end-tick from the gutter to the
    // group's label, and the group's label names them all on one baseline, the drawn line's name last ("As Mo"; under
    // Lagna "Mo As"; two pins "Ma Su"). The Candra's range (unknown time) is its own group: its label on its middle.
    for (const sf of staffs) { sf.lab = null; sf.tick = false; sf.lead = false; sf.prim = null; sf.side = 0; }
    const refId = st.ref === 'lagna' ? 'As' : 'Mo'; const sOrd = (a, b) => staffs.indexOf(a) - staffs.indexOf(b);
    const units = []; { const ln = staffs.filter((sf) => !sf.range && sf.y >= YTOP && sf.y <= YBOT).sort((a, b) => a.y - b.y);
      for (const sf of ln) { const u = units[units.length - 1]; if (u && sf.y - u[u.length - 1].y < 2.5) u.push(sf); else units.push([sf]); }
      for (const sf of staffs) if (sf.range && sf.ys.length && sf.y >= YTOP && sf.y <= YBOT) units.push([sf]); }
    V.staffLabels = [];
    // a staff line near a seam is labelled too: on its line where the label's box stays 2 px inside the main band, else
    // on its side away from the seam (the slots below test inPlot); one never labelled is an error of the page audit
    for (const u of units) { const prim = u.find((q) => q.id === refId) || u.slice().sort(sOrd)[0]; const ticks = u.filter((q) => q !== prim).sort(sOrd); const grp = u.length > 1;
      for (const q of ticks) { q.tick = true; q.prim = prim; } prim.lead = grp; const order = ticks.concat([prim]); const sf = prim;
      const names = order.map((q) => GL(q.id)); const ws = names.map((nm) => J.tw(nm, F.stf)); const mm = meas([[names[0], F.stf]]); const wAll = ws.reduce((a, b) => a + b, 0) + 3 * (ws.length - 1);
      const key = `stf:${order.map((q) => q.id).join('+')}`; const h = st.place.get(key);
      const xs = []; for (let x = GUT + (grp ? 12 : 4); x < W - 60; x += 2) xs.push(x);
      // a group sits on one baseline, the drawn line's; a staff label never sits on a strand (it would cut it): on its
      // line (clear of the sign rules, then of the strands only, and of every other staff line: a label across two lines
      // names neither), else just beyond its outer line, clear of both (where a strand rides the line the whole window)
      const yL = prim.y; const yMin = Math.min(...u.flatMap((q) => q.ys)), yMax = Math.max(...u.flatMap((q) => q.ys)); const sp = strandPolys(null);
      const dS = (sf.range ? Math.abs(sf.ys[0] - sf.ys[1]) / 2 : 0) + EMH * mm.fs + SCLR + 1; // a range: on its middle, else beyond an edge
      const ownYs = u.flatMap((q) => q.ys); const otherPolys = staffPolys.filter((pl) => !ownYs.some((y) => Math.abs(pl[0][1] - y) < 1e-9)); const boxOf = (x, yc) => { const b = boxAt(x, yc, mm); b[2] = b[0] + wAll; return b; };
      const ycOf = (sd, d) => (sd === 0 ? yL : sf.range ? yL + sd * d : (sd > 0 ? yMax : yMin) + sd * d);
      const tries = [[2, 0], [1, 0], [2, 1], [2, -1], [1, 1], [1, -1]]; if (h && !h[2]) tries.sort((p, q) => (q[1] === h[1]) - (p[1] === h[1]));
      let x0 = null, side = 0, yT = null, ld = null;
      for (const [lv, sd] of tries) { const yc = ycOf(sd, dS); for (const x of h && !h[2] && h[1] === sd ? [h[0], ...xs] : xs) { const b = boxOf(x, yc); if (!inPlot(b) || !freeOfText(grow(b, 2), 0.5)) continue;
        if (sp.some((pl) => plHitsBox(pl, grow(b, CLR)))) continue; if (lv === 2 && !ruleClear(b)) continue; if ((sd || sf.range ? staffPolys : otherPolys).some((pl) => plHitsBox(pl, grow(b, SCLR)))) continue; x0 = x; side = sd; yT = yc; break; } if (x0 !== null) break; }
      // the fallback (a strand rides the line over the whole window, or another staff line or label crowds it): the label
      // further off its outer line, tied back by a vertical hairline from the line to 2 px short of the label. The leader
      // touches no text or mark; in a second pass it may cross a strand square (a strand riding the line), in a third
      // another staff line too (square: a near line's label holds the near side). The Candra's range (unknown time) too,
      // where its band is too narrow for its label and strands ride both edges: the leader from its nearer edge
      if (x0 === null) { const lc = []; if (h && h[2]) lc.push([h[0], h[1], h[2], h[3] || 0]);
        for (const pass of [0, 1, 2]) for (let d = dS + 3; d <= dS + 39; d += 3) for (const sd of [-1, 1]) for (const x of xs) lc.push([x, sd, d, pass]);
        for (const [x, sd, d, pass] of lc) { const yc = ycOf(sd, d); const b = boxOf(x, yc); if (!inPlot(b) || !ruleClear(b) || !freeOfText(grow(b, 2), 0.5)) continue;
          if (sp.some((pl) => plHitsBox(pl, grow(b, CLR))) || staffPolys.some((pl) => plHitsBox(pl, grow(b, SCLR)))) continue;
          const xm = x + Math.min(ws[ws.length - 1] / 2, 6) + (ws.length > 1 ? wAll - ws[ws.length - 1] : 0); // over the drawn line's own name
          const ya = (sd > 0 ? yMax : yMin) + sd * 1, yb = sd > 0 ? b[1] - 2 : b[3] + 2; if ((yb - ya) * sd < 3) continue; const lb = [xm - 0.5, Math.min(ya, yb), xm + 0.5, Math.max(ya, yb)];
          if (!freeOfText(lb, 1) || marks.some((m) => boxHit(m, grow(lb, 1))) || (pass < 2 && otherPolys.some((pl) => plHitsBox(pl, grow(lb, 1))))) continue;
          if (sp.some((pl) => (pass === 0 ? plHitsBox(pl, grow(lb, 1)) : plHitsBox(pl, grow(lb, 1)) && !(yAtX(pl, xm) !== null && Math.abs(Math.atan2(yRange(pl, xm - 1.5, xm + 1.5)[1] - yRange(pl, xm - 1.5, xm + 1.5)[0], 3)) < Math.PI / 4)))) continue; // pass 1: a strand crossed at under 45° from the horizontal (square to a vertical leader)
          x0 = x; side = sd; yT = yc; ld = [xm, ya, yb]; st.place.set(key, [x, sd, d, pass]); break; } }
      if (x0 === null) { for (const q of u) (V.staffUnlabeled || (V.staffUnlabeled = [])).push(q.id); continue; } if (!ld) st.place.set(key, [x0, side]); for (const q of u) q.side = side;
      const ttl = grp ? `${order.map((q) => `Natal ${GR[q.id].iast} ${fSign(q.sign, q.lon)}`).join(', ')}: their staff lines are ${(Math.max(...u.map((q) => q.y)) - Math.min(...u.map((q) => q.y))).toFixed(2)} px apart, so the ${GR[prim.id].iast}${prim.id === refId ? ' line (the reference)' : ' line'} is drawn and ${ticks.length > 1 ? 'the others are short ticks' : 'the other is the short tick'} at the left`
        : sf.range ? `Natal ${GR.Mo.iast}: the birth time is unknown, so its longitude is undetermined; over the birth date it runs from ${fSign(sf.sign, sf.range[0])} to ${fSign(sf.sign, sf.range[1])}, all in ${SIGNS[sf.sign].iast} (the two edge lines and the band between)` : `Natal ${GR[sf.id].iast} ${fSign(sf.sign, sf.lon)} (staff line)`;
      let x = x0; order.forEach((q, i) => { q.gx0 = x0; q.lab = txt('text', x, yT, [[names[i], F.stf]], q.tcls, { title: ttl, data: { staff: q.id, pc: 1, ...(side ? { side } : {}), ...(ld ? { lead: 1 } : {}) } }); x += ws[i] + 3; });
      if (ld) { pathOut(S, 'line', [[[ld[0], ld[1]], [ld[0], ld[2]]]], `ld sf-ld`, ` data-staff="${order.map((q) => q.id).join(' ')}"`); leads.push([ld[0] - 0.5, Math.min(ld[1], ld[2]), ld[0] + 0.5, Math.max(ld[1], ld[2])]); }
      V.staffLabels.push({ ids: order.map((q) => q.id), side, lead: !!ld }); }

    /* strand labels: at the left end and after every seam re-entry, beside the strand (never on it: a label never
       trims its own strand, and never sits on another strand or a staff line), nearer its own strand than any other
       with no staff line between; a BAV-bearing label stays inside its start sign (x and y); every plot label's em box
       keeps 2 px clear of the sign rules. opt.ext: ink right of the text (the start label's BAV chip). */
    const labelAlong = (g, chain, runs, cls, oo, opt = {}) => {
      const mm = meas(runs); const ext = opt.ext || 0; const wB = mm.w + ext; const x0 = chain[0][0]; const xEnd = chain[chain.length - 1][0];
      const xMax = Math.min(xEnd, W - 2, opt.xMax === undefined ? W : opt.xMax); const off = EMH * mm.fs + CLR + 0.5; const key = opt.key; const slide = opt.maxSlide || 220;
      const xs0 = x0 - 8, xs1 = Math.max(xMax, x0 + slide) + wB + 8; // only the strands over the slide's span
      const near = (pl) => pl[pl.length - 1][0] >= xs0 && pl[0][0] <= xs1;
      const others = strandPolys(g).filter(near); const mine = ownPolys(g).filter(near);
      const boxOf = (xl, yc) => { const b = boxAt(xl, yc, mm); b[2] += ext; return b; };
      const place = (xl, yc, lead) => { const o2 = { ...oo, data: { ...(oo.data || {}), ...(lead ? { lead: 1 } : {}), kb: boxOf(xl, yc).map(r3).join(' ') } }; const t = opt.emit ? opt.emit(xl, yc, o2) : txt('text', xl, yc, runs, cls, o2);
        if (opt.naLang) { const Lt = S.L.text; Lt[Lt.length - 1] = Lt[Lt.length - 1].replace('<tspan class="na">', '<tspan class="na" lang="sa-Latn">'); } const pb = [t.box[0] - K.SEL_PAD, t.box[1] - 1, t.box[2] + K.SEL_PAD, t.box[3] + 1];
        (slX[g] || (slX[g] = [])).push(xl); if (g === fz) { S.rect('fill', pb[0], pb[1], pb[2] - pb[0], pb[3] - pb[1], 'pill', 3, ` data-id="${g}"${opt.pc ? ' data-pc="1"' : ''}`); S.ink.push(pb); } return t; };
      // candidates: the hysteresis slot first; then, at each slide, the box just clear of the strand above or below
      // (its y range over the box, so a sloped strand under a wide label is cleared) and 4 … 16 px further, cheapest
      // first (cost: the slide plus 3 × the extra offset: near the start, close to the strand)
      const cands = []; const h = key && st.place.get(key); if (h && h[1]) cands.push([h[0], h[1]]); const hy = EMH * mm.fs; const cl = CLR + 1 + 0.25; const cc = [];
      const cs = st.scrubbing && (opt.maxSlide || opt.leadOk) ? 2 : 1; // a scrub frame searches the wide and leader tiers on a coarser grid (the settle frame searches all)
      if (!opt.leadOnly) for (let dx = opt.minDx === undefined ? 1.5 + K.SEL_PAD : opt.minDx; dx <= slide && x0 + dx + wB <= xMax; dx += 2 * cs) { const xc = Math.min(x0 + dx + wB / 2, xEnd); const ys = yAtX(chain, xc); if (ys === null) continue;
        const yr = yRange(chain, x0 + dx - K.SEL_PAD - CLR, x0 + dx + wB + K.SEL_PAD + CLR); for (const ex of st.scrubbing ? [0, 8, 16] : [0, 4, 8, 12, 16]) cc.push([dx, yr[0] - cl - hy - ex - ys, dx + 3 * ex], [dx, yr[1] + cl + hy + ex - ys, dx + 3 * ex + 1]); }
      cc.sort((a, b) => a[2] - b[2]); for (const q of cc) cands.push(q);
      for (const [dx, dy] of opt.leadOnly ? [] : cands) { const xl = x0 + dx; if (xl + wB > xMax) continue; const ys = yAtX(chain, Math.min(xl + wB / 2, xEnd)); if (ys === null) continue; // leadOnly: the tier before tried these
        const yc = ys + dy; const b = boxOf(xl, yc); const pb = [b[0] - K.SEL_PAD, b[1] - 1, b[2] + K.SEL_PAD, b[3] + 1]; const gb = grow(pb, CLR); // strands clear the selection pill (selecting never moves a label, or cuts a strand)
        if (!inPlot(pb) || !ruleClear(b)) continue; // the cheap tests first
        if (opt.sign !== undefined && (signOfY(b[1] + 1) !== opt.sign || signOfY(b[3] - 1) !== opt.sign || !inMain(b[1]) || !inMain(b[3]))) continue;
        if (plHitsBox(chain, gb) || mine.some((pl) => plHitsBox(pl, gb))) continue; if (!freeOfText(grow(pb, GAP - 1), 0.5, undefined, grow(pb, 1))) continue;
        if (others.some((pl) => plHitsBox(pl, gb)) || staffPolys.some((pl) => plHitsBox(pl, grow(b, SCLR)))) continue;
        if (staffBetween(yc, ys) || !assocOk(b, g, plRect(chain, b), null, opt.partner)) continue;
        if (opt.partner && !coRuns(chain, opt.partner, Math.max(b[0], chain[0][0]), Math.min(b[2], xEnd))) continue; // a partner label sits only beside the joint ink
        if (key) st.place.set(key, [dx, dy]);
        return place(xl, yc, false); }
      if (!opt.leadOk) return null;
      // the last resort (a strand pressed against a sign rule by another strand): the label in clear space with a
      // vertical leader from 3 px off the strand to 2 px short of the label; the leader crosses no strand, rule or text
      // (a second pass, the dense case: the leader may cross another strand or a sign rule square; a third, two strands
      // running together the whole window (within 3 px: Śani by Ketu), the leader starts on its own strand itself, where
      // the two are 2.5 px or more apart, and crosses the other: it ends on the line it names).
      // A partner label (opt.partner: its strand runs within CO_PX of the partner's, one ink, wherever it could be named)
      // has the partner passes instead (3, then 4): the leader starts on its own line where the partner runs within CO_PX
      // (on the joint ink), may cross the partner's line there and nothing else (no third strand; pass 3 no sign rule,
      // pass 4 a sign rule square), and the label beside it sits over the joint ink as well (coRuns over its x span)
      const all = others.concat(mine).concat([chain]); const lk = key && `${key}:L`; const lc = []; const hl = lk && st.place.get(lk); if (hl) lc.push([hl[0], hl[1], hl[2] || 0]);
      const pp = opt.partner ? ownPolys(opt.partner) : null; const third = pp ? others.filter((pl) => !pp.includes(pl)) : others; // the strands that are not the joint ink
      const dMax = opt.leadSlide ? 96 : 48; // the last tier (anywhere along the strand): out to 96 px (a strand pressed between a staff line and the seam)
      for (const rel of opt.partner ? [3, 4] : [0, 1, 2]) { const r0 = lc.length; for (let dx = 1.5 + K.SEL_PAD; dx <= Math.max(slide, opt.leadSlide || 0); dx += 4 * cs) for (let d = off + 6; d <= dMax; d += 3 * cs) for (const sg of [1, -1]) lc.push([dx, sg * d, rel]);
        // a partner pass, cheapest first (the slots' cost: the slide plus 3 × the extra length), so a short leader a
        // little along the joint ink beats a long one at its start (the partner's own label takes the near slot there)
        if (opt.partner) { const part = lc.splice(r0).map((c) => [c, c[0] + 3 * (Math.abs(c[1]) - off - 6)]); part.sort((a, b) => a[1] - b[1]); for (const [c] of part) lc.push(c); } }
      for (const [dx, dy, rel] of lc) { const xl = x0 + dx; if (xl + wB > xMax) continue; const xm = xl + Math.min(mm.w / 2, 6); const ys = yAtX(chain, xm); if (ys === null) continue; const sg = Math.sign(dy);
        const yc = ys + dy; const b = boxOf(xl, yc); const pb = [b[0] - K.SEL_PAD, b[1] - 1, b[2] + K.SEL_PAD, b[3] + 1];
        if (!inPlot(pb) || !ruleClear(b) || !freeOfText(grow(pb, GAP - 1), 0.5, undefined, grow(pb, 1))) continue;
        if (all.some((pl) => plHitsBox(pl, grow(pb, CLR))) || staffPolys.some((pl) => plHitsBox(pl, grow(b, SCLR)))) continue;
        if (opt.sign !== undefined && (signOfY(b[1] + 1) !== opt.sign || signOfY(b[3] - 1) !== opt.sign || !inMain(b[1]) || !inMain(b[3]))) continue;
        const ya = rel >= 2 ? ys : ys + sg * 3, yb = sg > 0 ? b[1] - 2 : b[3] + 2; if ((yb - ya) * sg < 4) continue; const lb = [xm - 0.5, Math.min(ya, yb), xm + 0.5, Math.max(ya, yb)];
        if (!freeOfText(lb, 1) || marks.some((m) => boxHit(m, grow(lb, 1))) || (!rel && (!ruleClear(lb, 0.5) || others.some((pl) => plHitsBox(pl, grow(lb, 1)))))) continue;
        if (rel >= 3 && ((rel === 3 && !ruleClear(lb, 0.5)) || third.some((pl) => plHitsBox(pl, grow(lb, 1))) || third.some((pl) => { const yo = yAtX(pl, xm); return yo !== null && Math.abs(yo - ys) < 3; }))) continue; // a partner leader crosses no third strand and starts clear of one
        if (rel >= 3 && (!coRuns(chain, opt.partner, xm, xm) || !coRuns(chain, opt.partner, Math.max(b[0], chain[0][0]), Math.min(b[2], xEnd)))) continue; // on the joint ink: at its foot and under the label
        if (rel === 1 && others.some((pl) => { const yo = yAtX(pl, xm); return yo !== null && Math.abs(yo - ya) < 3; })) continue; // the leader starts clear of any other strand
        if (rel === 2 && others.some((pl) => { const yo = yAtX(pl, xm); return yo !== null && Math.abs(yo - ys) < 2.5; })) continue; // on its own line, where the two lines part
        if (lk) st.place.set(lk, [dx, dy, rel]);
        const t = place(xl, yc, true); const ld = [[xm, ya], [xm, yb]]; pathOut(S, 'ink', [ld], 'ld rv', ` data-id="${g}" data-sl="1"${opt.pc ? ' data-pc="1"' : ''}`); leads.push(lb); return t; }
      return null; };
    const tOfX = (x) => st.t0 + ((x - GUT) / P) * (st.t1 - st.t0);
    for (const g of GS) { const pz = P5[g]; const first = pz.pieces[0]; if (!first) continue; const s0 = first.run.sign; const bav = bavOf(g, s0);
      S.add('text', `<g class="rv" data-id="${g}">`);
      const e1 = pz.geo.evs.find((e) => e.kind === 'sign' && e.jdUt > st.t0 && e.jdUt < st.t1); const xRun = e1 ? X(e1.jdUt) - 4 : W - 2;
      let t = null; let tChain = null; // the chain the left-end label landed on (a later chain when the first has no room)
      const ndTitle = `${GR[g].iast} (${MEAN ? 'mean' : 'true'} node). Rāhu and Ketu have no aṣṭakavarga: no width class, no BAV chip, drawn as a double hairline`;
      // the start label: the name and, in a chip as at every sign entry, the graha's own BAV in its start sign (a bare
      // numeral after a graha would read as a house: "Sa 4" is Śani in the 4th)
      const t0title = `${GR[g].iast} in ${SIGNS[s0].iast} at the window start · own BAV ${bav} of 8 (${G.settings.bavVariant})`;
      const emit0 = (xl, yc, oo) => { const t = txt('text', xl, yc, [[GL(g), F.sl]], 'sl', { title: t0title, data: { ...oo.data } }); const xn = xl + J.tw(GL(g), F.sl) + 6; const ycn = yc + ((0.969 - 0.242) / 2) * (11 - 10);
        const kb = [xn - 3, ycn - KH / 2, xn + J.tw(String(bav), F.chip) + 3, ycn + KH / 2]; S.rect('text', kb[0], kb[1], kb[2] - kb[0], kb[3] - kb[1], 'chip-r', 3, ' data-pc="1"'); S.ink.push(kb);
        txt('text', xn, ycn, [[String(bav), F.chip]], 'chip-t st0', { title: t0title, data: { id: `i:${g}`, name: startSpoken(g, s0), bav, g, kb: kb.map(r3).join(' '), pc: 1 } }); return { ...t, box: [t.box[0], t.box[1], kb[2], t.box[3]] }; }; // the packed box: name + chip
      // the tiers, in order: the name with its BAV chip inside the start sign (a node: "no aṣṭakavarga"); the name alone
      // near the start; anywhere along the strand (the window's first chain first); with a leader near the start; with a
      // leader anywhere. A scrub frame tries the tier and chain that held last frame first (the search is the costly part)
      const tN = isNode(g) ? ndTitle : AV ? `${GR[g].iast} (own BAV ${bav} of 8 in ${SIGNS[s0].iast} at the window start)` : `${GR[g].iast} in ${SIGNS[s0].iast} at the window start (own BAV undetermined: the birth time is unknown)`;
      const tiers = [isNode(g) ? (ci, pc) => labelAlong(g, pc, [[GL(g), F.sl], [' no aṣṭakavarga', F.na, 'na']], 'sl', { title: ndTitle, data: { g, na: 1, pc: 1 } }, { key: `sl:${g}:${ci}`, naLang: true, pc: 1 })
        : AV ? (ci, pc) => labelAlong(g, pc, [[GL(g), F.sl], [String(bav), F.chip, null, 6]], 'sl', { data: { g, sign: s0, pc: 1 } }, { xMax: xRun, sign: s0, key: `sl:${g}:${ci}`, ext: 3, emit: emit0, pc: 1 }) : () => null,
      (ci, pc) => labelAlong(g, pc, [[GL(g), F.sl]], 'sl', { title: isNode(g) ? ndTitle : AV ? `${GR[g].iast} (own BAV ${bav} of 8 in ${SIGNS[s0].iast} at the window start; no room for it inside that sign here)` : tN, data: { g, pc: 1 } }, { key: `sn:${g}:${ci}`, pc: 1 }),
      ...[{ maxSlide: W }, { leadOk: true, leadOnly: true }, { leadOk: true, leadOnly: true, maxSlide: W, leadSlide: W }].map((o) => (ci, pc) => labelAlong(g, pc, [[GL(g), F.sl]], 'sl', { title: tN, data: { g, pc: 1 } }, { key: `sn:${g}:${ci}`, pc: 1, ...o }))];
      const memo = st.scrubbing && st.slMemo ? st.slMemo[g] : null; const tryAt = (ti, ci) => { const pc = pz.chains[ci]; if (!pc) return null; tChain = pc; const r = tiers[ti](ci, pc); if (r) slMemo[g] = [ti, ci]; return r; };
      if (memo) t = tryAt(memo[0], memo[1]);
      for (let ti = 0; !t && ti < tiers.length; ti++) for (let ci = 0; !t && ci < pz.chains.length; ci++) if (!memo || memo[0] !== ti || memo[1] !== ci) t = tryAt(ti, ci);
      // the last resort: a strand that runs on another's line the whole way it could be named (within CO_PX: Śani on Ketu's
      // double hairline) wins no association against it anywhere; it is named beside the joint ink, the partner left out
      // of the association test (the label still sits clear of both and nearer them than any third strand), near the
      // start, then anywhere along it, then, where no slot beside the joint ink is free (the two pressed against a sign
      // rule, the partner's own label taking the one slot), tied to it by a leader from its own line (labelAlong's
      // partner passes: the window starting 2030-10-07..09 in c2 at 1 month, Śani 1.6–1.9 px under Ketu in Vṛṣabha)
      if (!t) for (const h of GS) { if (t || h === g) continue; const coT = `${GR[g].iast}: its strand runs within ${CO_PX} px of ${GR[h].iast}'s here, the two as one line${isNode(h) ? ` (${GR[h].iast}: the double hairline)` : ''}`;
        for (const o of [{}, { maxSlide: W }, { leadOk: true, leadOnly: true, maxSlide: W, leadSlide: W }]) { if (t) break; for (let ci = 0; !t && ci < pz.chains.length; ci++) { const pc = pz.chains[ci]; tChain = pc; t = labelAlong(g, pc, [[GL(g), F.sl]], 'sl', { title: coT, data: { g, pc: 1, co: h } }, { key: `sc:${g}:${h}:${ci}`, pc: 1, partner: h, ...o }); } } }
      S.add('text', '</g>'); if (!t) window.__errors.push(`gocara: strand ${g} unlabeled`);
      for (const re of pz.reentries) { const pc = pz.chains.find((q) => Math.abs(q[0][0] - re.x) < 1e-9 && q[0][1] === (re.side === 'bot' ? YBOT : YTOP)); if (!pc || pc === tChain) continue; // that chain is named already
        if (pc[pc.length - 1][0] - pc[0][0] < 48) continue; // a stub (< 48 px) before the window ends or the strand re-crosses: its ghost copy across the seam names it
        const tr = tOfX(re.x); S.add('text', `<g class="rv" data-id="${g}">`); const tt = labelAlong(g, pc, [[GL(g), F.sl]], 'sl', { title: `${GR[g].iast} after the seam (${fDT(tr)})`, data: { g } }, { key: `re:${g}:${Math.round(tr * 10)}` }); S.add('text', '</g>');
        if (!tt) miss('reentry', `strand ${g} after the seam ${fD(tr)}`); } }

    /* BAV chips: a bordered numeral at each sign entry of Śani and Guru (and of the selected strand where its entries are CHIP_PITCH apart), inside the entered
       sign beside the strand, its box within CAP px (x) of its own entry and on the entry's side of now, nearer its own
       strand than any other, no staff line between. An entry into the natal Candra or Lagna sign (or Meṣa under the
       Meṣa reference) is never thinned: it is placed before the stations and contacts, and when nothing is free within
       the cap it takes an elbow leader back to its entry (§1.10), up to 40 px away. */
    const prioSign = new Set([G.natal.moonSign].concat(TK ? [G.natal.lagnaSign] : [], st.ref === 'mesa' ? [0] : []));
    const placeChip = (g, e, cap, leadOk, named) => { const mk = `x:${g}:${e.jdUt}:${cap}${named ? 'n' : ''}`; if (skipMiss(mk, X(e.jdUt))) return null; const got = placeChip0(g, e, cap, leadOk, named); if (!got) missNew.add(mk); return got; };
    /** A BAV chip. named: the last resort where no slot is nearer its own strand than any other (a braid of two strands
        within a few px): the chip carries its graha's name ("Ju" + the boxed numeral), which needs no geometric
        association; it still sits in the entered sign, clear of every strand, text and staff line, within 40 px of its
        entry and on its side of now. The association box is the chip's own box, the same one the audit measures. */
    const placeChip0 = (g, e, cap, leadOk, named) => {
      const bav = G.bav[g][e.to]; const wN = named ? J.tw(GL(g), F.chip) + 3 : 0; const mN = named ? meas([[GL(g), F.chip]]) : null; /* the name's measure (its drawn box under ?labels=hi) */ const r = [[String(bav), F.chip]]; const mm = meas(r); const kw = mm.adv + 6; const tw0 = wN + kw; const xe = X(e.jdUt); const ye = yOf(evLon(e)); const past = e.jdUt < NOW;
      const into = e.motion === 'direct' ? -1 : 1; const pcs = P5[g].chains; const avoid = strandPolys(null); const others = strandPolys(g); const key = `x:${g}:${e.jdUt}${named ? ':n' : ''}`;
      const dxs = []; for (let d = 0; d <= cap; d++) dxs.push(d, -d - tw0); // the box's left edge: its near edge within d of the entry
      const offs = [0.3, 2, 4, 7, 10, 14].concat(named ? [18, 22, 26] : []).map((d) => KH / 2 + CLR + d);
      const cands = []; const h = st.place.get(key); if (h && (!h[2] || leadOk)) cands.push([h[0], null, h[1]]);
      for (const o of offs) for (const dx of dxs) for (const sg of [into, -into]) cands.push([dx, sg * o, null]);
      const nowL = xNow === null ? null : xNow - 3.5, nowR = xNow === null ? null : xNow + 3.5;
      for (const [dx, off, dyAbs] of cands) { const xl = xe + dx; const kb0 = xl, kb2 = xl + tw0; const near = Math.max(0, kb0 - xe, xe - kb2); if (near > cap) continue; const lead = near > CAP && !named;
        if (lead && !leadOk) continue; if (xNow !== null && (past ? kb2 > nowL : kb0 < nowR)) continue; // a past chip stays left of now, a future one right
        let ys = null, own = null; for (const pc of pcs) { ys = yAtX(pc, (kb0 + kb2) / 2); if (ys !== null) { own = pc; break; } } if (ys === null) continue;
        const yc = dyAbs !== null ? ye + dyAbs : ys + off; const lb = [kb0, yc - KH / 2, kb2, yc + KH / 2]; const kb = [kb0 + wN, lb[1], kb2, lb[3]]; // lb: the whole label (name + chip), kb: the chip
        if (mN) { const nb = grow(boxAt(kb0, yc, mN), 0.4); lb[1] = Math.min(lb[1], nb[1]); lb[3] = Math.max(lb[3], nb[3]); } // a Devanagari name can reach past the chip's 13 px (as the audit reads it, with its 0.4 px halo)
        // 1.75: the numeral's measured box (the face's ascent and descent, as the audit reads it, plus its 0.4 px halo)
        // reaches up to 0.4 px past the chip's border, and the audit keeps it 1.5 px off every sign rule
        if (!inPlot(lb) || signOfY(lb[1] + 0.01) !== e.to || signOfY(lb[3] - 0.01) !== e.to || !ruleClear(lb, 1.75)) continue;
        if (!freeOfText(grow(lb, GAP - 1.5), 0.5, undefined, grow(lb, 1)) || avoid.some((pl) => plHitsBox(pl, grow(lb, CLR))) || staffPolys.some((pl) => plHitsBox(pl, grow(lb, SCLR)))) continue;
        if (!lead && !named && (staffBetween(yc, ys) || !assocOk(kb, g, plRect(own, kb), null))) continue;
        let ld = null;
        if (lead) { // the §1.10 elbow: from 4 px inside the entered sign, vertical then horizontal (or horizontal then vertical)
          // to 2 px short of the chip; it crosses no strand and no text (a staff line it may cross square)
          const right = kb0 > xe; const ex = right ? kb0 - 2 : kb2 + 2; const y0 = ye + into * 4; const xm = (kb0 + kb2) / 2; const ey = yc > y0 ? kb[1] - 2 : kb[3] + 2;
          const opts = []; if ((yc - ye) * into >= 6) opts.push([[xe, y0], [xe, yc], [ex, yc]]); if (Math.abs(xm - xe) >= 6 && (ey - y0) * (yc - y0) > 0) opts.push([[xe, y0], [xm, y0], [xm, ey]]);
          for (const pts of opts) { const sb = []; for (let k = 0; k + 1 < pts.length; k++) sb.push([Math.min(pts[k][0], pts[k + 1][0]) - 0.5, Math.min(pts[k][1], pts[k + 1][1]) - 0.5, Math.max(pts[k][0], pts[k + 1][0]) + 0.5, Math.max(pts[k][1], pts[k + 1][1]) + 0.5]);
            if (sb.some((q) => !freeOfText(q, 1) || !inPlot(q)) || sb.some((q) => others.some((pl) => plHitsBox(pl, grow(q, 1))) || pcs.some((pl) => plHitsBox(pl, q)))) continue; ld = pts; break; }
          if (!ld) continue; }
        st.place.set(key, [dx, yc - ye, lead ? 1 : 0]);
        const title = `${GR[g].iast} enters ${SIGNS[e.to].iast} ${fDT(e.jdUt)} IST · own BAV ${bav} of 8 in ${SIGNS[e.to].abbr} (${G.settings.bavVariant})`;
        S.add('text', `<g class="rv" data-id="${g}">`); S.rect('text', kb[0], kb[1], kb[2] - kb[0], kb[3] - kb[1], `chip-r${past ? ' past' : ''}`, 3); S.ink.push(lb);
        if (named) txt('text', kb0, yc, [[GL(g), F.chip]], `chip-t nm${past ? ' past' : ''}`, { title, data: { g } });
        const t = txt('text', kb[0] + 3, yc, r, `chip-t${past ? ' past' : ''}`, { title, data: { id: `x:${g}:${e.jdUt}`, name: entrySpoken(g, e), bav, g, to: e.to, xe: fx(xe), ye: r3(ye), lead: ld ? 1 : 0, named: named ? 1 : 0, kb: kb.map(r3).join(' '), ...(named ? { lb: lb.map(r3).join(' ') } : {}) } }); S.add('text', '</g>');
        if (ld) { pathOut(S, 'ink', [ld], `ld${past ? ' past' : ''} rv`, ` data-id="${g}"`); for (let k = 0; k + 1 < ld.length; k++) leads.push([Math.min(ld[k][0], ld[k + 1][0]) - 0.5, Math.min(ld[k][1], ld[k + 1][1]) - 0.5, Math.max(ld[k][0], ld[k + 1][0]) + 0.5, Math.max(ld[k][1], ld[k + 1][1]) + 0.5]); }
        V.entries++; return t; }
      return null; };
    // no chip where the BAV is undetermined (time unknown: want is false)
    const chipEvs = []; for (const g of GS) { if (isNode(g)) { V.crossingsWant += P5[g].geo.evs.reduce((n, e) => n + (e.kind === 'sign'), 0); continue; } const nS = P5[g].geo.evs.reduce((n, e) => n + (e.kind === 'sign'), 0); const want = AV && (CHIP_ALWAYS.includes(g) || (g === fz && P / Math.max(1, nS) >= CHIP_PITCH)); for (const e of P5[g].geo.evs) { if (e.kind !== 'sign') continue; V.crossingsWant++; if (want) chipEvs.push({ g, e, prio: prioSign.has(e.to) }); } }
    const chipAll = (q) => placeChip(q.g, q.e, CAP, false) || (q.prio && placeChip(q.g, q.e, 40, true)) || placeChip(q.g, q.e, 40, false, true);
    for (const q of chipEvs) if (q.prio) { q.done = chipAll(q); if (!q.done) { miss('chip', `BAV chip ${q.g} ${fD(q.e.jdUt)}`, [`x:${q.g}:${q.e.jdUt}`]); V.prioMiss.push(`${q.g} enters ${SIGNS[q.e.to].abbr} ${fD(q.e.jdUt)}`); } }

    for (const s of stations) if (s && !s.done) placeStation(s, false); // the other stations' letters, after the strand labels and the entries into the natal signs
    for (const gr of groups) { const passes = [...new Set(gr.list.filter((m) => MULTI.has(m.ct)).map((m) => m.ct.pass))]; gr.title = gr.list.map((m) => `${GR[m.ct.body].iast} crosses ${ctWhat(m.ct)} ${fDT(m.ct.jdUt)} IST · pass ${m.ct.pass} · ${m.ct.motion}`).join('\n');
      const past = gr.list[gr.list.length - 1].ct.jdUt < NOW; const xa = Math.min(gr.x1, gr.x2), xb = Math.max(gr.x1, gr.x2), yc0 = (gr.y1 + gr.y2) / 2;
      const candsFor = (w, ds) => { const out = [[xb + 4.5, yc0 - 7], [xa - 4.5 - w, yc0 - 7], [xb + 4.5, yc0 + 7], [xa - 4.5 - w, yc0 + 7]];
        for (const d of ds) out.push([xb + 3, yc0 - d], [xa - 3 - w, yc0 - d], [xb + 3, yc0 + d], [xa - 3 - w, yc0 + d], [(xa + xb) / 2 - w / 2, yc0 - d], [(xa + xb) / 2 - w / 2, yc0 + d]); return out; };
      const key = `c:${gr.g}:${gr.list[0].ct.jdUt}`; const oo = (nm) => ({ title: gr.title, data: { jd: gr.list[0].ct.jdUt, g: gr.g, ...(nm ? { named: 1 } : {}) } });
      // a dot on or within 4 px of another graha's strand (a yuti, Ketu's on Jupiter's) is named, so it is never read as
      // that strand's: a single pass by its graha ("Ke"), a loop's numerals by graha and pass ("Ju 1 2")
      const yuti = (() => { const b = [xa - 0.5, Math.min(gr.y1, gr.y2) - 0.5, xb + 0.5, Math.max(gr.y1, gr.y2) + 0.5]; return GS.some((h) => h !== gr.g && P5[h] && mainPolys(h).some((pl) => plRect(pl, b, 6) < 4)); })();
      if (!passes.length) { gr.bare = true; // a single pass: a bare dot (its title says pass 1), named on a yuti
        if (yuti) { const rn = [[GL(gr.g), F.ct]]; const w = meas(rn).w; const cs = candsFor(w, [10, 13, 16, 20, 24, 28]); for (const dx of [8, 16]) for (const d of [7, 13, 20, 28]) cs.push([xb + 3 + dx, yc0 - d], [xa - 3 - w - dx, yc0 - d], [xb + 3 + dx, yc0 + d], [xa - 3 - w - dx, yc0 + d]);
          const t = placeNear(`${key}:n`, cs, xa, yc0, rn, `ct-t nm${past ? ' past' : ''}`, oo(true), gr, ctOwn(gr), gr.g, gr.mark, undefined, true); if (t) V.contactsNamed = (V.contactsNamed || 0) + 1; }
        continue; }
      const r = [[passes.join(' '), F.ct]]; const mm = meas(r); let t = null;
      if (!yuti) t = placeNear(key, candsFor(mm.w, [10, 13, 16]), xa, yc0, r, `ct-t${past ? ' past' : ''}`, oo(false), gr, ctOwn(gr), gr.g, gr.mark);
      // no slot that wins the association (or a yuti): the numerals named, on a wider ring ("Ju 1")
      if (!t) { const rn = [[`${GL(gr.g)} ${passes.join(' ')}`, F.ct]]; t = placeNear(`${key}:n`, candsFor(meas(rn).w, [10, 13, 16, 20, 24]), xa, yc0, rn, `ct-t nm${past ? ' past' : ''}`, oo(true), gr, ctOwn(gr), gr.g, gr.mark, undefined, true); }
      if (!t) miss('contact', `contact ${gr.g} ${fD(gr.list[0].ct.jdUt)}`, gr.list.map((m) => `c:${m.ct.body}:${m.ct.point}:${m.ct.jdUt}`)); }
    for (const q of chipEvs) if (!q.prio) { q.done = chipAll(q); if (!q.done && CHIP_ALWAYS.includes(q.g)) miss('chip', `BAV chip ${q.g} ${fD(q.e.jdUt)}`, [`x:${q.g}:${q.e.jdUt}`]); else if (!q.done) V.chipExtraMiss++; } // a selected strand's extra chips: its width carries the BAV, so a chip without room is no thinned label

    // where two strands run together (within 4 px for ≥ 30 px), each is named again where they part (after the mark
    // labels: a re-label is the first to give way). The scan walks a time grid anchored at the coverage start, so a pan
    // finds the same parting instants (a label keyed by its grid index keeps its slot).
    const dtG = (2 * (st.t1 - st.t0)) / P; const k0 = Math.ceil((st.t0 - C0) / dtG), k1 = Math.floor((st.t1 - C0) / dtG);
    // each strand's y on the grid, sampled once (the first main piece over x, as a pair scan would find it)
    const gX = []; for (let k = k0; k <= k1; k++) gX.push(X(C0 + k * dtG)); const gY = new Map();
    const ysG = (g) => { let a = gY.get(g); if (a) return a; a = new Array(gX.length).fill(null);
      for (const pl of mainPolys(g)) { const xa = pl[0][0], xb = pl[pl.length - 1][0]; let lo = 0, hi = gX.length; while (lo < hi) { const m = (lo + hi) >> 1; if (gX[m] < xa) lo = m + 1; else hi = m; }
        for (let i = lo; i < gX.length && gX[i] <= xb; i++) if (a[i] === null) a[i] = yAtX(pl, gX[i]); }
      gY.set(g, a); return a; };
    for (let i = 0; i < GS.length; i++) for (let j = i + 1; j < GS.length; j++) { const a = GS[i], b = GS[j]; let run0 = null; const YA = ysG(a), YB = ysG(b);
      for (let k = k0; k <= k1; k++) { const x = gX[k - k0]; const ya = YA[k - k0], yb = YB[k - k0]; const d = ya !== null && yb !== null ? Math.abs(ya - yb) : Infinity; // together under 4 px, parted over 8 (hysteresis)
        if (d < 4 && run0 === null) run0 = x; if (d > 8 && run0 !== null) { if (x - run0 >= 30 && x < W - 40) for (const g of [a, b]) { const ch = P5[g].chains.find((q) => q[0][0] <= x && q[q.length - 1][0] >= x + 20); if (!ch) continue;
            if ((slX[g] || []).some((x1) => x1 <= x + 80 && x1 > x - 120)) continue; // named within 120 px before or 80 px after already
            const sub = ch.filter((p) => p[0] >= x - 2); if (sub.length < 2) continue; S.add('text', `<g class="rv" data-id="${g}">`); if (!skipMiss(`pt:${g}:${k}`, x) && !labelAlong(g, sub, [[GL(g), F.sl]], 'sl', { title: `${GR[g].iast} where it parts from ${GR[g === a ? b : a].iast}`, data: { g } }, { maxSlide: 40, key: `pt:${g}:${k}` })) missNew.add(`pt:${g}:${k}`); S.add('text', '</g>'); }
          run0 = null; } } }

    // beyond the generated range (a strand that stops before the window end)
    for (const g of GS) { const geo = P5[g].geo; if (geo.b < st.t1 - 1e-6) { const x = X(geo.b) + 4; const r = [['beyond the generated range', F.end]]; const mm = meas(r); if (x + mm.w < W - 2) { const b = boxAt(x, MID, mm); if (freeOfText(b, 2) && ruleClear(b) && !strandPolys(null).some((pl) => plHitsBox(pl, grow(b, CLR)))) txt('text', x, MID, r, 'end-t'); } } }
  });
  // thinned labels: counted in the gutter's bottom ghost row (each named in its title; every event is in the Ledger)
  // "N in Ledger": the events whose label found no room here; a click opens the Ledger with their rows marked (a
  // re-entry label is no event: its strand is named across the seam by its ghost, and it is only counted in __verify)
  // ("N in Ledger" needs 55.5 px of the 56 px gutter less its 1.5 px rule clearance: "Ledger: N", a link, in its place).
  // The blind read (?bare=1) shows no Ledger: there the note is "N more", no link (the Copy as text voices every event)
  cat('st', () => { const ev = V.droppedList.filter((m) => !m.startsWith('strand ')); const n = ev.length; const bare = document.documentElement.dataset.bare === '1';
    const s0 = bare ? `${n} more` : J.tw(`${n} in Ledger`, F.gk) + 2 <= GUT - 1.5 ? `${n} in Ledger` : `Ledger: ${n}`;
    if (n) txt('text', 2 + (J.tw(s0, F.gk) + 13 <= GUT - 2 ? 11 : 0), YBOT + GH / 2, [[s0, F.gk]], bare ? 'g-k' : 'g-k thin', { title: bare ? `${n} more event${n > 1 ? 's' : ''} whose label${n > 1 ? 's have' : ' has'} no room here (each is in the Copy as text): ${ev.join('; ')}` : `${n} event label${n > 1 ? 's' : ''} without room here, marked in the Ledger (click): ${ev.join('; ')}` }); });

  /* ---- strokes (every text is placed; each stroke breaks around them) ---- */
  const B15 = S.boxes(1.5), B05 = S.boxes(0.5);
  // sign boundaries (main moving; ghost rest-only), kakṣyā sub-bands, seams, gutter rule, year lines
  for (let s = 0; s < 12; s++) { const w = sdiff(30 * s, ref); const y = yw(w); if (w > -180) rule(S, 'line', [0, y], [W, y], B15, 'bd-l', ` data-lon="${30 * s}"`);
    cat('rest', () => { if (w < -165) rule(S, 'line', [GUT, yw(w + 360)], [W, yw(w + 360)], B15, 'bd-l gh'); if (w > 165) rule(S, 'line', [GUT, yw(w - 360)], [W, yw(w - 360)], B15, 'bd-l gh'); }); }
  if (kak) for (let s = 0; s < 12; s++) for (let i = 1; i < 8; i++) { const w = sdiff(30 * s + 3.75 * i, ref); if (w <= -180 + 0.5 || w >= 180 - 0.5) continue; const y = yw(w); rule(S, 'line', [GUT, y], [W, y], B15, 'kk-l'); }
  cat('st', () => { rule(S, 'line', [GUT, YTOP], [W, YTOP], B15, 'seam'); rule(S, 'line', [GUT, YBOT], [W, YBOT], B15, 'seam'); rule(S, 'line', [GUT - 0.5, 0], [GUT - 0.5, HP], B15, 'gut-l'); });
  // the wrap, in the gutter's two margin rows (⤒ in the top one, ⤓ in the bottom one): the seams are one line, and a
  // strand leaving one edge continues at the other (each grey margin repeats the 15° beyond its seam)
  cat('st', () => { const opp = st.ref === 'mesa' ? 'Tulā 0°, opposite Meṣa 0°' : `180° from the natal ${REF_NAME[st.ref]}`;
    for (const [yc, sg] of [[YTOP / 2, -1], [YBOT + GH / 2, 1]]) { const xc = 5.5; const yBar = yc + sg * 4, yTip = yc + sg * 3, yTail = yc - sg * 4; const b = [xc - 3, yc - 4.5, xc + 3, yc + 4.5];
      if (!freeOfText(b, 1)) continue;
      S.add('top', `<g class="wrap-g"><title>${esc(`The scale wraps at ${opp}: the top and bottom seams are one line, and a strand leaving one edge continues at the other (each grey margin repeats the 15° beyond its seam)`)}</title>`);
      S.line('top', [xc - 3, yBar], [xc + 3, yBar], 'wrap'); S.line('top', [xc, yTail], [xc, yTip], 'wrap'); S.line('top', [xc - 2.5, yTip - sg * 2.5], [xc, yTip], 'wrap'); S.line('top', [xc, yTip], [xc + 2.5, yTip - sg * 2.5], 'wrap'); S.add('top', '</g>'); S.ink.push(b); S.count('wrapGlyphs'); } });
  // year lines: the margin parts static, the main-band part moves with the labels it breaks around (a SHIFT translates it)
  cat('st', () => { for (const q of ms) if (q.m === 1) for (const [y0, y1] of [[0, YTOP], [YBOT, HP]]) vline(S, 'line', X(q.jd), y0, y1, B15, 'yr-l', ` data-jd="${q.jd}" data-fr="time"`); });
  cat('mv', () => { for (const q of ms) if (q.m === 1) vline(S, 'line', X(q.jd), YTOP, YBOT, B15, 'yr-l', ` data-jd="${q.jd}" data-fr="time"`); });
  cat('st', () => { S.line('line', [GUT, AX_Y + 0.5], [W, AX_Y + 0.5], 'ax-l');
    for (const q of ms) vline(S, 'line', X(q.jd), AX_Y + 0.5, AX_Y + (q.m === 1 ? 7 : 3.5), B15, 'ax-k', ` data-jd="${q.jd}" data-fr="time"`);
    for (const q of dayTicks) vline(S, 'line', X(q.jd), AX_Y + 0.5, AX_Y + 2.5, B15, 'ax-k', ` data-jd="${q.jd}" data-fr="time"`); });
  // staff lines; Candra and Lagna under 2.5 px apart: the reference's line from its label on, the other an end-tick
  for (const sf of staffs) { if (sf.range) { // the Candra's range: the band between its two edges, each edge a dashed line
      if (sf.ys.length === 2 && Math.min(...sf.ys) >= YTOP && Math.max(...sf.ys) <= YBOT) S.fill('back', `M${GUT} ${r3(Math.min(...sf.ys))}H${W}V${r3(Math.max(...sf.ys))}H${GUT}Z`, 'sf-band');
      sf.ys.forEach((y, i) => { if (y >= YTOP && y <= YBOT) rule(S, 'line', [GUT, y], [W, y], B15, `${sf.cls} rg`, ` data-lon="${sf.range[i]}" data-id="${sf.id}" data-edge="${i ? 'hi' : 'lo'}"`); }); continue; }
    if (sf.y < YTOP || sf.y > YBOT) continue; const at = ` data-lon="${sf.lon}" data-id="${sf.id}"`;
    // every staff line names itself on hover (its label may sit beside it, away from a seam)
    S.add('line', `<g class="sf-g"><title>${esc(`Natal ${GR[sf.id].iast} ${fSign(sf.sign, sf.lon)}: staff line${sf.cls === 'sf-pin' ? ' (pinned)' : ''}`)}</title>`);
    // a group's tick ends 2 px short of the group's label; its drawn line starts at its own name when the label is on
    // the line (the names before it hold the line there), else at the gutter
    if (sf.tick) S.line('line', [GUT, sf.y], [sf.lab ? sf.gx0 - 2 : GUT + 10, sf.y], `${sf.cls} tk`, at);
    else rule(S, 'line', [sf.lead && sf.lab && !sf.side ? sf.lab.x0 : GUT, sf.y], [W, sf.y], B15, sf.cls, at); S.add('line', '</g>'); }
  // mid-SHIFT the plot labels fade out (gs-lb) and the knock-out under a staff label on its line fills in as they go
  // (gs-lbi, motion only: never in the rest scene), so the staff line is never left with a hole
  const staffFill = []; const fl = (sf, xa, xb) => staffFill.push(`<line class="${sf.cls}" x1="${fx(xa)}" y1="${r3(sf.y)}" x2="${fx(xb)}" y2="${r3(sf.y)}"/>`);
  for (const sf of staffs) { if (!sf.lab || sf.side || sf.range || sf.y < YTOP || sf.y > YBOT) continue;
    if (sf.lead) fl(sf, sf.gx0 - 2, sf.lab.box[2] + 1.5); else if (!sf.tick) fl(sf, sf.lab.box[0] - 1.5, sf.lab.box[2] + 1.5); }
  // strands: one <path> per graha and state (width class · vakra · past); ghosts at reduced opacity (rest-only). The
  // nodes are drawn first, beneath every BAV-bearing graha (their double hairline survives under a 1.25 px dash), then
  // the others, the focused strand last. Each graha's main pieces sit on a 1.5 px --chart-fill casing drawn just
  // before it, so an upper strand cuts a clean channel through a lower one where they cross; where it runs along a
  // lower strand (its casing would cover the lower's ink for 6 px or more, a yuti, not a crossing) the casing is
  // left out, and the two strands ride together, the upper inside the lower's rails
  const plotBoxes = (pad) => S.texts.filter((t) => t.box[2] > GUT).map((t) => grow(t.box, pad)).concat(S.ink.map((b) => grow(b, pad))); // the gutter's text never reaches into the plot
  const defs = []; const drawn = {}; const drawnW = {}; const BX = {}; const uid = ++BUILD_UID; // break boxes per width class (every text is placed by now)
  const ORD = GS.filter((g) => g !== fz && isNode(g)).concat(GS.filter((g) => g !== fz && !isNode(g))).concat(GS.includes(fz) ? [fz] : []); const below = [];
  V.casingCut = 0;
  for (const g of ORD) { const pz = P5[g]; const groupsG = new Map(); const cases = new Map(); drawn[g] = []; drawnW[g] = [];
    const add = (pc, gh) => { const run = pc.run; const wc = wclass(g, run.sign); const cls = `sd ${wc}${run.retro && !isNode(g) ? ' vk' : ''}${run.past ? ' past' : ''}${gh ? ' gh' : ''} rv`; const sw = SW[wc];
      const pls = polyBreak(pc.pts, BX[wc] || (BX[wc] = plotBoxes(2 + sw / 2)), edgeP, gh ? null : keepV[g]); if (!groupsG.has(cls)) groupsG.set(cls, []); groupsG.get(cls).push(...pls);
      if (!gh) { drawn[g].push(...pls); for (const pl of pls) drawnW[g].push({ pl, sw }); if (!cases.has(wc)) cases.set(wc, []); cases.get(wc).push(...pls); } };
    for (const pc of pz.pieces) add(pc, false); for (const pc of pz.ghosts) add(pc, true);
    cat('mv', () => { for (const [wc, pls] of cases) { const out = []; for (const pl of pls) { const cuts = coverRuns(pl, SWC[wc] / 2, below); V.casingCut += cuts.length; out.push(...(cuts.length ? clipOutX(pl, cuts) : [pl])); }
      if (out.length) pathOut(S, 'ink', out, `sd-cs ${wc}`, ` data-g="${g}"`); } });
    below.push(...drawnW[g]);
    let mi = 0;
    for (const [cls, pls] of groupsG) { if (!pls.length) continue; const gh = cls.includes(' gh'); let attrs = ` data-id="${g}" data-g="${g}"${gh ? ' data-gh="1"' : ''}`;
      if (isNode(g)) { const mid = `gs-m${uid}-${g}-${mi++}`; defs.push(`<mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/><path d="${dOf(pls)}" fill="none" stroke="#000" stroke-width="1" stroke-linecap="square"/></mask>`); attrs += ` mask="url(#${mid})"`; } // square: the parting runs to the stroke's very end (no grey tick where two pieces abut, at a seam or a tile join)
      cat(gh ? 'rest' : 'mv', () => pathOut(S, 'ink', pls, cls, attrs)); } }
  for (const d of defs) S.L.defs.push(d);
  // T-COUNT input: every sign crossing of a shown strand has a drawn vertex on its boundary at its instant
  for (const g of GS) for (const e of P5[g].geo.evs) { if (e.kind !== 'sign') continue; if (hasVertex(drawn[g], X(e.jdUt), yOf(evLon(e)))) V.crossings++; } // the nodes' too (T-COUNT, T-TIME)
  // stations, contacts
  // a station is an open circle (filled with the band under it, so a thick strand never fills it); a natal contact a
  // filled ink dot (r 2.5) on a knock-out disc 1 px wider in the band's fill (a fill, never a band-coloured stroke: a
  // stroke is ink the contrast check must find at 3:1): the two never read as one mark
  const bandCls = (y) => (signOfY(y) % 2 ? ' on-b' : '');
  for (const s of stations) { if (!s) continue; circ(S, 'ink', s.x, s.y, 2.5, `stn${s.past ? ' past' : ''}${bandCls(s.y)} rv`, ` data-id="${s.g}" data-jd="${s.e.jdUt}" data-g="${s.g}"`); V.stations++; }
  for (const gr of groups) { const past = gr.list[gr.list.length - 1].ct.jdUt < NOW; const ob = bandCls((gr.y1 + gr.y2) / 2); const cls = `ct${past ? ' past' : ''} rv`;
    // one dot per contact, each at its own instant and natal λ (two near contacts overlap as two dots: one shape for
    // one meaning, whatever the graha's speed); the group's pass numbers stand beside them. The knock-out disc is the
    // dot's extent (registered: no text may touch it) and dims with it (REVEAL)
    const L0 = S.L.ink.length;
    for (const m of gr.list) { koDisc(S, 'ink', m.x, m.y, 3.5, `ct-ko${ob} rv`, ` data-id="${gr.g}"`); S.add('ink', `<circle class="${cls}" cx="${fx(m.x)}" cy="${r3(m.y)}" r="2.5" data-id="${gr.g}" data-g="${gr.g}" data-jds="${m.ct.jdUt}" data-pts="${m.ct.point}" data-lons="${m.ct.lon}"/>`); } V.contacts += gr.list.length;
    if (gr.bare) { const Li = S.L.ink; Li.splice(L0, Li.length - L0, `<g><title>${esc(gr.title)}</title>${Li.slice(L0).join('')}</g>`); } }
  // the Śani lane outlines and phase ticks; the now pin with knock-outs for any lane label it crosses; the now line
  const laneSegs = []; // horizontal outline pieces {zid, y, xa, xb} (own audit: no two windows' outlines on one row)
  cat('st', () => {
    for (const z of lane) { const a = Math.max(z.m.start, st.t0), b = Math.min(z.m.end, st.t1); const cur = NOW >= z.m.start && NOW < z.m.end; const cls = `zn-o${cur ? ' cur-o' : ''}`; const zid = `${z.key}:${z.i}`;
      const pcs = piecesOf(z); const hz = [];
      for (const [ta, tb, row] of pcs) { const [y0, y1] = yRow(row); for (const y of [y0, y1]) { hz.push(...polyBreak([[X(ta), y], [X(tb), y]], B05)); laneSegs.push({ zid, y, xa: X(ta), xb: X(tb) }); } }
      pathOut(S, 'ink', hz, cls, ` data-zone="${zid}"`); // a label breaks the outline only where its box (+ 0.5) meets it
      if (z.m.start > st.t0) { const [y0, y1] = yRow(pcs[0][2]); vline(S, 'ink', X(z.m.start), y0, y1, B05, cls, ` data-jd="${z.m.start}" data-fr="time"`); }
      if (z.m.end < st.t1) { const [y0, y1] = yRow(pcs[pcs.length - 1][2]); vline(S, 'ink', X(z.m.end), y0, y1, B05, cls, ` data-jd="${z.m.end}" data-fr="time"`); }
      // where the window narrows to its half row (or widens back), the step at the other window's own instant
      for (let k = 0; k + 1 < pcs.length; k++) { const t = pcs[k][1]; const A = yRow(pcs[k][2]), Bq = yRow(pcs[k + 1][2]);
        for (const j of [0, 1]) if (Math.abs(A[j] - Bq[j]) > 1e-9) vline(S, 'ink', X(t), Math.min(A[j], Bq[j]), Math.max(A[j], Bq[j]), B05, cls, ` data-jd="${t}" data-fr="time"`); }
      for (const ph of z.m.phases.slice(1)) if (ph.start > st.t0 && ph.start < st.t1) { const [y0, y1] = yRow(rowAt(z, ph.start)); vline(S, 'ink', X(ph.start), y0 + 1.5, y1 - 1.5, B05, 'zn-ph', ` data-jd="${ph.start}" data-fr="time"`); } }
    if (xNow !== null) {
      const pin = J.nowPin(xNow, LANE_Y, LANE_Y + LANE_H); S.add('ink', pin.svg);
      const rows = S.texts.filter((t) => t.box[1] >= LANE_Y - 1 && t.box[3] <= LANE_Y + LANE_H + 1).map((t) => [t.x0, t.base, t.s, `${t.fs === 10.5 ? 600 : 400} ${t.fs}px Inter`, t.fs]);
      const ko = J.pinChip(pin, rows, rawX.some(([a, b]) => xNow >= a && xNow <= b) ? 'zn-raw' : 'ln-bg'); if (ko.svg) S.add('ink', ko.svg);
      vline(S, 'ink', xNow, 0, HP, B15, 'now-l', ` data-jd="${NOW}" data-fr="time"`); }
  });
  // kakṣyā bindu dots (fill only, at the plot's left edge, under the strands: a strand passing there keeps its ink)
  for (const d of dots) { S.add('line', `<circle class="bdot" cx="${X_DOT}" cy="${r3(d.y)}" r="1.5" data-sign="${d.s}" data-k="${d.i}" data-lon0="${30 * d.s + 3.75 * d.i}"/>`); S.count('binduDots'); }
  // hit targets (I6): a 24 px band along each strand (±12 px, fill only), a keyboard target too: one Tab stop for the
  // drawing (the kit's roving tabindex: ↑ / ↓ move between the strands, Enter or Space selects)
  for (const g of GS) { const d = P5[g].pieces.map((pc) => { const top = pc.pts.map((p) => `${r3(p[0])} ${r3(p[1] - 12)}`); const bot = pc.pts.slice().reverse().map((p) => `${r3(p[0])} ${r3(p[1] + 12)}`); return `M${top.join('L')}L${bot.join('L')}Z`; }).join('');
    if (!d) continue; S.add('hit', `<path class="hit kr" data-hit="graha" data-gid="${g}" role="button" tabindex="0" aria-pressed="${g === fz}" aria-label="${esc(`${GR[g].iast} (${GR[g].en}) strand`)}" d="${d}"/>`); }
  S.count('strands', GS.length); S.count('stations', V.stations); S.count('contacts', V.contacts); S.count('signEntries', V.entries);
  const kakNote = kak && !AV ? { t: 'kakṣyā: bindus undetermined', title: 'Kakṣyā background: the hairlines are the 8 kakṣyā (3°45′) of each sign. The prastāra bindus count from the Lagna as well: with the birth time unknown they are undetermined, so no bindu dots are drawn' }
    : kak ? (kfz ? { t: `dots: ${GR[kfz].iast} bindus`, title: `Kakṣyā background: the dots at the plot's left edge are ${GR[kfz].iast}'s natal prastāra bindus, one per kakṣyā (3°45′) where it is 1; the hairlines are the 8 kakṣyā of each sign` } : { t: 'kakṣyā: select Sū … Śa', title: 'Kakṣyā background: select one of Sū … Śa for its prastāra bindus as gutter dots' }) : null;
  st.missCtx = mctx; st.missKeys = missNew; st.slMemo = slMemo; V.memoSkips = memoOn ? [...missNew].filter((k) => missOld.has(k)).length : 0;
  return { S, P5, X, yOf, W, P, V, staffs, groups, dots, kfz, CAT, glUnsplit, staffFill, srcHouses, lref: ref, ref: st.ref, xNow, t0: st.t0, t1: st.t1, kakNote, lane, laneSegs, laneTxt };
}

/* ---------------------------------------------------------------------------------------------
   Checks (fail closed) and the rule line
   --------------------------------------------------------------------------------------------- */
const eqv = (a, b) => (Array.isArray(a) ? Array.isArray(b) && a.join() === b.join() : a === b);
function gocaraCheck() {
  let ok = 0; const bad = [];
  for (const smp of G.samples) { const rows = rowsAt(smp.jdUt); let good = true;
    for (const a of smp.rows) { const b = rows.find((r) => r.body === a.body); for (const key of Object.keys(a)) { if (eqv(a[key], b[key])) continue; good = false; bad.push(`${fD(smp.jdUt)} ${a.body}.${key}`); } }
    if (FAULT === 'gocara' && smp === G.samples[0]) { good = false; bad.push('injected'); }
    if (good) ok++; }
  return { ok, n: G.samples.length, bad };
}
const GOC = gocaraCheck();
const gocCheck = () => K.rule.check(`Gocara ${GOC.ok}/${GOC.n}`, GOC.ok === GOC.n, `Gocara table lookups (row and kakṣyā spans by time) at ${GOC.n} oracle sample instants: house from Candra / Lagna, favourable, vedha, kakṣyā, BAV, SAV, R, C${GOC.bad.length ? `: differ at ${GOC.bad.slice(0, 4).join(', ')}` : ': all equal'}`);
function checks(B) {
  const SH = Object.keys(B.P5);
  const Ra = SL.series.Ra, Ke = SL.series.Ke; let e = 0, n = 0; const i0 = Math.max(0, Math.floor((st.t0 - Ra.t0) / Ra.stepDays)), i1 = Math.min(Ra.n - 1, Math.ceil((st.t1 - Ra.t0) / Ra.stepDays));
  for (let i = i0; i <= i1; i++) { n++; e = Math.max(e, Math.abs(sdiff(Ke.lon[i] + (FAULT === 'nodes' ? 0.5 : 0), Ra.lon[i] + 180))); }
  const stN = EV.filter((x) => x.kind === 'station' && SH.includes(x.body) && x.jdUt > B.P5[x.body].geo.a && x.jdUt < B.P5[x.body].geo.b).length;
  const om = K.state.meta, gm = G.meta; const on = om.checks.length + gm.checks.length, ook = om.checks.filter((x) => x.ok).length + gm.checks.filter((x) => x.ok).length;
  return [
    K.rule.check('Ketu = Rāhu + 180°', e <= 1e-9, `Ketu − (Rāhu + 180°) over ${n} series samples in the window: ${e < 1e-3 ? e.toExponential(2) : e.toFixed(4)}°; tolerance 1e-9°`),
    K.rule.check('Stations = ledger', B.V.stations === stN, `${B.V.stations} station circles drawn; ${stN} stations in the ledger for the shown strands in the window`),
    K.rule.check('Entries = ledger', B.V.crossings === B.V.crossingsWant, `${B.V.crossings} sign crossings drawn as a strand vertex on the boundary at the crossing instant; ${B.V.crossingsWant} in the ledger (Sū … Ke, the shown strands) in the window`),
    K.rule.check('Contacts = ledger', B.V.contacts === B.V.contactsWant, `${B.V.contacts} natal contacts drawn, each at its own instant (GO5); ${B.V.contactsWant} in the ledger for the shown strands in the window`),
    gocCheck(),
    K.rule.check(`Oracle ${ook}/${on}`, om.ok && gm.ok && ook === on, `tools/gen.py and tools/gen_03-gocara-strands.py cross-checks: ${[...om.checks, ...gm.checks].filter((x) => !x.ok).map((x) => x.name).join('; ') || 'all pass'}`),
  ];
}
/** The rule line, in reading order: Rule · λ ↑ · <reference> centre · width = [BAV BPHS] <key <4 · 4 · >4> [convention]
    · Phaladīpikā 26 [Sāḍe Sātī: sign] [Kaṇṭaka: Lagna] [nodes: mean] · <kakṣyā dots> … checks. Never an ellipsis,
    never a tag without the text it qualifies, never without its source; every variant setting in force stays named
    (the Sāḍe Sātī basis at every width; the node type by the status bar when its tag drops). The ladder decides the
    items by priority (the width key with its [convention] qualifier, the kakṣyā note (it keys the dots), the nodes tag,
    the checks wording ("6 checks ✓" before "6 ✓"), the source, the reference wording), each its widest option that fits with every later item at its narrowest;
    "Candra centre" is the floor and never drops ("λ ↑" is the gutter's sign order; the full wording is the title). The
    source gives way only where the companion's header names it (Phaladīpikā 26, .gc-src), beside the line. During a SHIFT the line names the source reference until the landing. */
function setRule(cks, B) {
  const el = document.querySelector(`[data-rule="${ID}"]`); if (!el) return; st.lastCks = cks; const BB = B || st.B;
  const ref = st.shift ? st.shift.srcRef : st.ref; const kn = BB ? BB.kakNote : null;
  const mb = body(); const key = `${ref}|${mb ? mountSize(mb)[0] : el.clientWidth}|${document.fonts.status}|${kn ? kn.t : ''}|${st.pins.join()}|${cks.map((x) => `${x.label}${x.ok}`).join()}`; if (key === st.ruleKey) return; st.ruleKey = key;
  const scale = J.dmIn(1 / KPX); const rnH = ref === 'mesa' ? sa('Meṣa 0°') : `natal ${sa(REF_NAME[ref])}`; const rsH = sa(ref === 'mesa' ? 'Meṣa 0°' : REF_NAME[ref]);
  const whats = [`λ ↑ · centred on ${rnH} · width =`, `λ ↑ · ${rnH} centre · width =`, `λ ↑ · ${rsH} centre · width =`, `${rsH} centre · width =`, `${rsH} centre`];
  const full = `Rule · longitude increasing upward · centred on ${ref === 'mesa' ? 'Meṣa 0°' : `natal ${REF_NAME[ref]}${MRANGE ? ' (its middle: the birth time is unknown)' : ''}`} · 1 px = ${scale} · ${AV ? `strand width = the graha’s own BAV (${G.settings.bavVariant.toUpperCase()}) in the sign it transits` : 'one strand width: the BAV is undetermined without a birth time'} · ${CT_RULE} · Phaladīpikā 26 (gocara)`;
  const tag = (t, kind, title) => `<span class="tag${kind ? ` ${kind}` : ''}" title="${esc(title)}">${t}</span>`;
  const nodesTitle = `core.nodes.type = ${MEAN ? 'mean' : 'true'} (${G.reference.label} settings): the Rāhu and Ketu strands. The status bar names it for the whole app`;
  const tBav = AV ? tag(`BAV ${esc(G.settings.bavVariant.toUpperCase())}`, '', `strength.ashtakavarga.bavVariant = ${G.settings.bavVariant} (${G.reference.label}): the strand widths, the BAV chips, the gutter SAV and the kakṣyā bindus. Width = the graha’s own BAV in the transited sign: < 4 → 1.25 px, = 4 → 2.25 px, > 4 → 3.5 px`)
    : tag('BAV undetermined', 'unv', 'The aṣṭakavarga counts from the Lagna as well as from the grahas: with the birth time unknown it is undetermined, so the strands share one width and no BAV chip, SAV or kakṣyā bindu is drawn');
  const key3 = `<span class="gs-key" title="Strand width by the graha’s own BAV in the sign: under 4, exactly 4, over 4 (of 8)"><span class="gs-sw w1"></span>&lt;4<span class="gs-sw w2"></span>4<span class="gs-sw w3"></span>&gt;4</span>`;
  const tConv = tag('convention', 'conv', 'The split of the strand width at 4 of 8 bindus is a display convention, not a classical rule');
  const tSs = tag(`${sa('Sāḍe Sātī')}: ${esc(SR.sadeSati.basis)}`, '', `transits.sadeSati.basis = ${SR.sadeSati.basis}. Śani lane: Sāḍe Sātī = ${zoneRule('sadeSati')}; Aṣṭama = ${zoneRule('ashtama')}; Kaṇṭaka = ${zoneRule('kantaka')} (transits.kantaka.reference = ${SR.kantaka.reference}; the kendras, the 1st from the Candra being the Sāḍe Sātī peak); ${kantDisputed()}. Ḍhaiyā (${ordList(SR.dhaiya.houses)}) is not drawn`);
  const tKant = SR.kantaka.reference !== 'moon' ? tag(`${sa('Kaṇṭaka')}: ${sa(REFN[SR.kantaka.reference])}`, '', `transits.kantaka.reference = ${SR.kantaka.reference}: Kaṇṭaka = ${zoneRule('kantaka')}`) : '';
  const tNodes = tag(`nodes: ${MEAN ? 'mean' : 'true'}`, '', nodesTitle);
  // with a pinned staff line, the line says whose natal points the contact dots mark (a pinned staff has none)
  const ctT = `${CT_RULE}: a pinned staff line (${st.pins.map((id) => GR[id].iast).join(', ')}) is a reference line, with no contacts drawn`;
  const tCt = st.pins.length ? [tag(`contacts: ${TK ? `${sa('Candra')}, ${sa('Lagna')}` : `${sa('Candra')} range`}`, '', ctT), tag(`contacts: ${TK ? 'Mo As' : 'Mo range'}`, '', ctT), ''] : ['']; // never a shorter form that names one point of two
  const srcs = [`${sa(PD.work)} ${PDCH} (gocara)`, `${sa(PD.work)} ${PDCH}`]; // the source stays (the Ledger beside the strands does not name it)
  const ok = cks.every((x) => x.ok); const ctitle = cks.map((x) => `${x.label}${x.ok ? ' ✓' : ' ✗'}: ${x.detail}`).join('\n');
  const chk = (mode) => (mode === 0 ? cks.map((x) => `<span class="rl-chk${x.ok ? '' : ' fail'}" title="${esc(x.detail || x.label)}"><b>${esc(x.label)}</b>${J.ico(x.ok ? 'check' : 'x', 's10')}</span>`).join('')
    : `<span class="rl-chk${ok ? '' : ' fail'}" title="${esc(ctitle)}" aria-label="${cks.length} checks ${ok ? 'pass' : 'fail'}">${mode === 3 ? '' : `<b>${mode === 1 ? `${cks.length} checks` : cks.length}</b>`}${J.ico(ok ? 'check' : 'x', 's10')}</span>`);
  // levels in priority order, each option widest first (its last option is the floor)
  const LV = [['key', AV ? [`${key3}${tConv}`, ''] : ['']], ['kak', kn ? [`<span class="gs-kn" title="${esc(kn.title)}" lang="sa-Latn"><span class="rl-dot">·</span>${esc(kn.t)}</span>`, ''] : ['']], ['ct', tCt], ['nodes', [tNodes, '']], ['checks', [0, 1, 2, 3]], ['src', srcs], ['what', whats]];
  // the line's items in order (an empty string: the item is not drawn)
  const parts = (o) => [`<span class="rl-what" title="${esc(full)}"><span class="rl-k">Rule</span><span class="rl-dot">·</span>${o.what}</span>`, tBav, o.key, o.src ? `<span class="rl-src"><span class="rl-dot">·</span>${o.src}</span>` : '', tSs, tKant, o.nodes, o.ct, o.kak, `<span class="rl-checks" aria-label="Checks">${chk(o.checks)}</span>`];
  const draw = (o) => { el.innerHTML = parts(o).join(''); };
  let n = 0; const tryP = (o) => { draw(o); n++; return ruleFits(el); };
  // the ladder: for each level, the widest option that fits with the levels before it as picked and every later one at
  // its narrowest. Its widths are measured once (needOf); an option within 1 px of the line's edge is tried in the line
  // itself (as is every option where nothing was measured), and the pick is drawn and verified (a pick that does not
  // fit runs the ladder again in the line, option by option)
  const needOf = ruleWidths(el, LV, parts);
  const ladder = (dom) => { const pick = {};
    for (let i = 0; i < LV.length; i++) { const [name, opts] = LV[i]; const rest = {}; for (let j = i + 1; j < LV.length; j++) rest[LV[j][0]] = LV[j][1][LV[j][1].length - 1]; let f = -1;
      for (let k = 0; k < opts.length && f < 0; k++) { const o = { ...pick, [name]: opts[k], ...rest }; const slack = dom || !needOf ? 0 : needOf.avail - needOf(o);
        if (slack > 1 || (slack >= -1 && tryP(o))) f = k; }
      pick[name] = opts[f < 0 ? opts.length - 1 : f]; }
    return pick; };
  let pick = ladder(false); draw(pick); n++;
  if (needOf && !ruleFits(el)) { pick = ladder(true); draw(pick); n++; }
  st.ruleRung = { what: plain(pick.what), src: plain(pick.src), checks: pick.checks, key: !!pick.key, nodes: !!pick.nodes, kak: !!pick.kak, fits: ruleFits(el), draws: n, ref };
  if (!st.ruleRung.fits) window.__errors.push(`gocara: the rule line does not fit at its floor (${el.scrollWidth} > ${el.clientWidth} px)`);
}

/* ---------------------------------------------------------------------------------------------
   Render (strands), the overlay (view instant + hover), audits
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
/** The spoken list (built from the engine events in the window) and its counts (T-COUNT: spoken = drawn). A direct
    station whose retrograde station falls before the window is voiced on its own ("retrograde until"). The first
    lines say what the drawing is; then each shown strand at the window start, then the events in time order. It is
    also what Copy as text copies (K.a11y). */
/** Each shown strand's events in the window and its sign at the window start: from the drawing (B), or, with no
    drawing (a collapsed card still copies), from the data over the same span geomOf draws. */
function spokenSrc(B) {
  const out = {};
  if (B) { for (const g of Object.keys(B.P5)) { const p = B.P5[g]; out[g] = { evs: p.geo.evs, sign0: p.pieces[0] ? p.pieces[0].run.sign : signAt(g, Math.max(st.t0, p.geo.a)) }; } return out; }
  for (const g of shown()) { const S = SER(g); const a = Math.max(st.t0, C0, S.t0), b = Math.min(st.t1, C1, serEnd(S)); if (!(b > a)) continue;
    out[g] = { evs: EV.filter((e) => e.body === g && e.jdUt > a && e.jdUt < b), sign0: signAt(g, a) }; }
  return out;
}
/** The spoken count line: each kind with its own number (singular for one), the total their sum. A retrograde stretch
    voiced as one line ("retrograde from … to …") counts its two stations, so the total counts events, not lines. */
const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
const countLine = (n) => { const tot = n.crossings + n.stations + n.contacts + n.zones;
  return `${plural(tot, 'event', 'events')} in the window: ${plural(n.crossings, 'sign entry', 'sign entries')}, ${plural(n.stations, 'station', 'stations')}, ${plural(n.contacts, 'natal contact', 'natal contacts')}, ${plural(n.zones, 'Saturn zone', 'Saturn zones')}`; };
/** The staff lines, voiced: the natal points the strands are read against (each pinned graha's too) */
const staffSpoken = () => { const at = (en, sg, lon) => `${en} at ${SIGNS[sg].en} ${spDeg(degIn(lon, sg))}`;
  const items = (TK ? [at('the Lagna', G.natal.lagnaSign, G.natal.lagnaLon)] : [])
    .concat([MRANGE ? "the Moon's range over the birth date (below)" : at('the Moon', G.natal.moonSign, G.natal.moonLon)])
    .concat(st.pins.map((id) => `${at(GR[id].en, N.bodies[id].sign, N.bodies[id].lon)} (pinned)`));
  return `Staff lines, the natal positions held across the window: ${items.join('; ')}.`; };
function spokenEvents(B) {
  const src = spokenSrc(B); const parts = []; const SH = Object.keys(src); const n = { stations: 0, crossings: 0, contacts: 0, zones: 0 };
  for (const g of SH) { const evs = src[g].evs; const nm = GR[g].en; const used = new Set();
    for (let i = 0; i < evs.length; i++) { const e = evs[i];
      if (e.kind === 'sign') { parts.push([e.jdUt, `${entrySpoken(g, e)}${isNode(g) || !AV ? '' : `, own BAV ${G.bav[g][e.to]}`}`]); n.crossings++; continue; }
      if (e.station === 'retrograde') { const nx = evs.slice(i + 1).find((q) => q.kind === 'station'); const d = nx && nx.station === 'direct' ? nx : null; if (d) used.add(d);
        parts.push([e.jdUt, `${nm} retrograde from ${spDate(e.jdUt)}${d ? ` to ${spDate(d.jdUt)}` : ''}`]); n.stations += d ? 2 : 1; }
      else if (!used.has(e)) { parts.push([e.jdUt, `${nm} retrograde until ${spDate(e.jdUt)}, its direct station`]); n.stations++; } } }
  for (const ct of G.contacts) if (SH.includes(ct.body) && ct.jdUt > st.t0 && ct.jdUt < st.t1) { parts.push([ct.jdUt, `${GR[ct.body].en} crosses ${ctWhat(ct, true)} on ${spDate(ct.jdUt)}, pass ${ct.pass}`]); n.contacts++; }
  for (const [key, name] of ZONES) for (const m of G.saturn[key].merged) if (m.end > st.t0 && m.start < st.t1) { parts.push([m.start, `${zoneSpoken(name, m)} to ${spDate(m.end)}${zoneDetail(key, m)}`]); n.zones++; }
  const refW = st.ref === 'mesa' ? 'sidereal Meṣa 0 degrees' : st.ref === 'lagna' ? 'the natal Lagna' : MRANGE ? "the middle of the natal Moon's range over the birth date (the birth time is unknown)" : 'the natal Moon';
  const head = [`Gocara Strands: the transits from ${spDate(st.t0)} to ${spDate(st.t1)} as strands of longitude against time, centred on ${refW}.`,
    `${countLine(n)}; every event is in the Ledger table.`, staffSpoken()]
    .concat(MRANGE ? [`The birth time is unknown: there is no Lagna, the natal Moon runs from ${SIGNS[G.natal.moonSign].en} ${spDeg(degIn(MRANGE[0], G.natal.moonSign))} to ${spDeg(degIn(MRANGE[1], G.natal.moonSign))} over the birth date, and the aṣṭakavarga is undetermined.`] : [], [ruleSpoken()]);
  const starts = SH.map((g) => { const s0 = src[g].sign0; const bav = bavOf(g, s0); return `${startSpoken(g, s0)}${bav === null ? '' : `, own BAV ${bav}`}`; });
  return { items: head.concat(starts, parts.sort((a, b) => a[0] - b[0]).map((p) => p[1])), n };
}
const curSvg = (el) => el.querySelector(':scope > svg.inst:not(.gs-xf):not(.gs-held)');
/** Keyboard focus on a target of the drawing survives a redraw: the target with the same key (data-hit, data-gid) in
    the new drawing takes it. A flight's frames have no targets: the rest drawing stays under them (.gs-held, unseen,
    inert to the pointer), still holding the focus, until the landing hands it to the same target in the landed
    drawing; a reader who moved the focus elsewhere meanwhile keeps it there (the landing never takes it back). */
function focusSel(el) { const a = document.activeElement; return a && a !== document.body && el.contains(a) && a.dataset && a.dataset.hit ? `[data-hit="${a.dataset.hit}"][data-gid="${a.dataset.gid}"]` : null; }
function refocus(el, sel) { if (!sel) return; const sv = curSvg(el); const t = sv && sv.querySelector(sel); if (t && document.activeElement !== t) t.focus({ preventScroll: true }); }
/** A flight's frame (SHIFT or pan) in place of the drawing: the rest drawing is held under it (see focusSel); a
    retarget replaces the frame alone (the rest drawing is already held). Returns the frame's <svg>. */
function flightSvg(el, html) {
  const cur = curSvg(el); if (el.querySelector(':scope > svg.gs-held')) { cur.outerHTML = html; return curSvg(el); }
  cur.classList.add('gs-held'); cur.setAttribute('aria-hidden', 'false'); cur.insertAdjacentHTML('afterend', html); return cur.nextElementSibling;
}
/** The mount holds the drawing (svg.inst, labelled, its spoken list the card's) and the overlay above it. */
function ensureStructure(el) {
  if (curSvg(el) && el.querySelector(':scope > svg.gs-ov')) return;
  el.innerHTML = '<svg class="inst" aria-hidden="true"></svg><svg class="gs-ov" aria-hidden="true"></svg>';
}
const svgLabel = () => `Gocara Strands: transits from ${spDate(st.t0)} to ${spDate(st.t1)} against ${st.ref === 'mesa' ? 'sidereal Meṣa 0 degrees' : st.ref === 'lagna' ? 'the natal Lagna' : MRANGE ? "the natal Moon's range" : 'the natal Moon'}`;
function syncA11y(B) { const se = spokenEvents(B); st.spoken = se.n; K.a11y.set(ID, se.items); } // B null: from the data (not drawn)
/** Render the strands (a cold render). While a SHIFT flies the window change waits for its landing; a pan in flight
    stops where it is first. A collapsed card (or the hidden side of a segment) draws nothing (I1). o.audit: audit now. */
function renderStrands(o = {}) {
  const el = body(); if (!el || !K.card.open(ID)) return; if (st.shift) { st.shiftDirty = true; return; } if (st.pan) { st.panDirty = true; return; } // a pan in flight lands, then renders
  finishXf(); const B = build(el); const cks = checks(B); setRule(cks, B);
  if (withheld(el, cks)) return;
  attach(el, B, cks);
  if (o.audit) audit();
}
/** Fail closed (§1.9): a failed check replaces the drawing by the error empty state. A withhold with no fault injected
    (?fault=) is also an error of the page: the checks are invariants of correct data, so a sweep fails loudly. */
function withheld(el, cks) {
  if (!K.rule.withhold(ID, el, cks.filter((x) => !x.label.startsWith('Gocara')), 'beside it')) return false;
  const V = window.__verify.instruments[ID]; V.checks = cks.map((x) => ({ label: x.label, ok: x.ok })); st.S = null; st.B = null;
  if (!FAULT) window.__errors.push(`gocara: instrument withheld at ${fD(st.t0)} … ${fD(st.t1)} (${st.ref}): ${V.withheld}`);
  return true;
}
/** Attach a built scene. o.xfFrom: the frame on screen (a SHIFT or pan svg) stays on top and fades out over it
    (REVEAL_IN); o.hs: the new house column fades in meanwhile (the old one faded out before the landing). */
function attach(el, B, cks, o = {}) {
  // the focus goes on to the same target only where it was in this drawing (or the held one) or nowhere
  const a = document.activeElement; const fs = focusSel(el); const back = !!fs && (!a || a === document.body || el.contains(a));
  const held = el.querySelector(':scope > svg.gs-held'); if (held) held.remove();
  // the outgoing drawing of a cross-fade is inert at once (no second Tab stop, no stale target), the new one takes focus
  if (o.xfFrom && o.xfFrom.parentNode === el) { finishXf(); const old = o.xfFrom; old.classList.add('gs-xf'); old.setAttribute('inert', ''); old.setAttribute('aria-hidden', 'true'); old.insertAdjacentHTML('beforebegin', B.S.svg({ label: svgLabel() })); const nsv = old.previousElementSibling;
    const xf = { old, nsv }; st.xf = xf; if (o.hs) nsv.style.setProperty('--hs', '1');
    K.motion.run(`${ID}:xf`, 'REVEAL_IN', 0, 1, (v, p) => { if (st.xf !== xf) return; old.style.opacity = String(1 - v); if (o.hs) nsv.style.setProperty('--hs', String(1 - v)); if (p >= 1) finishXf(); }); }
  else { ensureStructure(el); curSvg(el).outerHTML = B.S.svg({ label: svgLabel() }); }
  if (back) refocus(el, fs);
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.checks = cks.map((x) => ({ label: x.label, ok: x.ok })); V.withheld = null;
  st.S = B.S; st.B = B; syncA11y(B);
  K.companion.applyReveal(); drawOverlay();
}
function finishXf() { const xf = st.xf; if (!xf) return; st.xf = null; const tw = K.motion.active.get(`${ID}:xf`); if (tw && K.motion.frame === null) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(`${ID}:xf`); }
  xf.old.remove(); xf.nsv.style.removeProperty('--hs'); }
/** The rule line fits: its parts sum within the line, and the wording's content (a Range, sub-pixel: scrollWidth rounds,
    and an overflow of 0.4 px already draws the ellipsis) within its box. */
function ruleFits(el) {
  const w = el.querySelector('.rl-what'); if (el.scrollWidth > el.clientWidth) return false; if (!w) return true;
  const rg = document.createRange(); rg.selectNodeContents(w); const cw = rg.getBoundingClientRect().width; const cs = getComputedStyle(w);
  return cw <= w.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.01;
}
/** The rule line's widths, measured once: every option of every level in a scratch line of the rule line's own class
    (laid out at its natural width in a 0 × 0 clipped box beside it: never seen, no scroll overflow; removed at once).
    Returns need(o), the natural width of the line drawn for the options o (its items, the flex gaps, the margin between
    two adjacent tags), with need.avail, the line's content width; null where nothing measures (the line not laid out:
    collapsed, bare). */
function ruleWidths(el, LV, parts) {
  const avail = el.clientWidth; if (!(avail > 0) || !el.parentElement) return null;
  const widest = Object.fromEntries(LV.map(([k, opts]) => [k, opts[0]])); const frags = parts(widest);
  for (const [k, opts] of LV) for (const v of opts.slice(1)) frags.push(...parts({ ...widest, [k]: v }));
  const box = document.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none';
  const ln = document.createElement('div'); ln.className = 'ic-rule'; ln.style.cssText = 'position:absolute;left:0;top:0;width:max-content;margin:0'; box.appendChild(ln);
  const at = new Map(); for (const f of frags) { if (!f || at.has(f)) continue; const i0 = ln.children.length; ln.insertAdjacentHTML('beforeend', f); at.set(f, [i0, ln.children.length]); }
  el.parentElement.appendChild(box);
  const cs0 = getComputedStyle(ln); const gap = parseFloat(cs0.columnGap) || 0; let tagM = null;
  const kids = [...ln.children].map((c) => { const tag = c.classList.contains('tag'); const cs = getComputedStyle(c); const ml = parseFloat(cs.marginLeft) || 0, mr = parseFloat(cs.marginRight) || 0;
    const after = !!(c.previousElementSibling && c.previousElementSibling.classList.contains('tag')); if (tag && after && tagM === null) tagM = ml;
    return { w: c.getBoundingClientRect().width + (tag && after ? 0 : ml) + mr, tag }; });
  const pad = getComputedStyle(el); const room = avail - (parseFloat(pad.paddingLeft) || 0) - (parseFloat(pad.paddingRight) || 0);
  box.remove(); if (kids.some((q) => !(q.w >= 0))) return null;
  const need = (o) => { let w = 0, m = 0, prev = null; for (const f of parts(o)) { const r = f && at.get(f); if (!r) continue;
    for (let i = r[0]; i < r[1]; i++) { const q = kids[i]; if (prev) w += gap; if (prev && prev.tag && q.tag) w += tagM || 0; w += q.w; prev = q; m++; } } return m ? w : 0; };
  need.avail = room; return need;
}
/** The rule line fits with the final fonts (it is fitted again once they load: a fit measured on a fallback face
    would overflow into an ellipsis). */
function ruleAudit() {
  const el = document.querySelector(`[data-rule="${ID}"]`); if (!el || !st.lastCks || !K.card.open(ID)) return;
  const over = () => !ruleFits(el);
  if (over()) { st.ruleKey = ''; setRule(st.lastCks); }
  if (over()) window.__errors.push(`gocara: the rule line overflows (${el.scrollWidth} > ${el.clientWidth} px)`);
  if (!el.querySelector('.rl-src')) window.__errors.push('gocara: the rule line has no source');
}
function audit() {
  { const t = K.bus.instantJd(); if (!(t >= C0 && t <= C1)) window.__errors.push(`view instant ${fDT(t)} is outside the generated coverage (${fD(C0)} to ${fD(C1)}): the page would draw transits it does not have (R-G)`);
    const n = document.querySelector('.gs-at'); if (!!n !== !!st.atAsked) window.__errors.push(st.atAsked ? 'an ?at= the page could not show as asked, and no note says so (R-G)' : 'an ?at= note with nothing clamped');
    // the note is true of the instant shown now: present tense only while the page still shows the day it opened at
    const said = n && n.querySelector(':scope > span') ? n.querySelector(':scope > span').textContent : null; if (n && st.atAsked && said !== atSay()) window.__errors.push(`the ?at= note does not say what the page shows at ${K.bus.state.instant === 'now' ? 'now' : fDT(K.bus.state.instant)} (R-G): “${said}”`); }
  const el = body(); const svg = el && curSvg(el); ruleAudit(); if (!svg || !st.S || st.shift || st.pan) return; const B = st.B;
  if (st.ledgerStale) renderLedger(); // T-EQ reads the ledger: never a stale one
  const expect = { strands: Object.keys(B.P5).length }; if (B.kfz) expect.binduDots = G.bav[B.kfz].reduce((a, b) => a + b, 0);
  K.audit.instrument(ID, svg, st.S, { expect });
  K.audit.eq(ID, svg, document.querySelector('.gled'), ['bav', 'start', 'end']);
  ownAudit(svg, B); variantAudit();
}
/** The variant settings in force, each as its visible tag reads (rule line, companion tags, status bar): the audit
    holds the page to naming each, and the spoken list (= Copy as text) carries them on its rule line. */
function variants() {
  const v = [[AV ? `BAV ${G.settings.bavVariant.toUpperCase()}` : 'BAV undetermined', 'strength.ashtakavarga.bavVariant'], [`Sāḍe Sātī: ${SR.sadeSati.basis}`, 'transits.sadeSati.basis'],
    [MEAN ? 'nodes: mean' : 'nodes: true', 'core.nodes.type'],
    [G.settings.gocaraNodes === 'asSun' ? 'nodes as Sun' : 'nodes as Saturn', 'gocara node rule', 'goc'], [G.settings.vedhaNodes === 'excluded' ? 'vedha: no nodes' : 'vedha: nodes in', 'transits.vedha.nodes', 'goc']];
  if (SR.kantaka.reference !== 'moon') v.push([`Kaṇṭaka: ${REFN[SR.kantaka.reference]}`, 'transits.kantaka.reference']);
  return v;
}
/** GO5: the contact dots mark the natal Candra and Lagna (with the time unknown, the Candra range's two edges) */
const CT_RULE = `natal contacts (GO5) with the ${TK ? 'Candra and the Lagna' : "Candra range's edges"} only`;
const ruleSpoken = () => `Rule: ${variants().map((x) => x[0]).join('; ')}; ${CT_RULE.replace('Candra', 'Moon')}; ${AV ? 'strand width = the graha’s own BAV in the sign it transits, under 4, 4 or over 4 of 8 (a convention)' : 'one strand width (the BAV is undetermined)'}; gocara after ${PD.work} ${PDCH}.`;
/** Each variant in force is named by visible text in the shown view: the Traditional view's companion headers (the
    gocara table's BAV and node-rule tags, the Śani list's basis), the strands' rule line, the status bar (node type).
    The gocara node rules decide only the gocara verdicts, which the Strands view draws nowhere: there its spoken list
    (= Copy as text, and the live region's verdict) names them. ?bare=1 hides the companions: the Copy as text names each. */
function variantAudit() {
  const V = window.__verify.instruments[ID]; const bad = (m) => { V.problems.push(m); window.__errors.push(`instrument ${ID}: ${m}`); };
  const shown = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const txtOf = (sel) => [...document.querySelectorAll(sel)].filter(shown).map((e) => e.textContent.replace(/\s+/g, ' ')).join(' | ');
  const vis = txtOf(`[data-rule="${ID}"] .tag, [data-rule="${ID}"] .rl-what, .gt-h .tag`) + ' | ' + txtOf('.status .st').replace(MEAN ? 'Mean nodes' : 'True nodes', MEAN ? 'nodes: mean' : 'nodes: true');
  const bare = document.documentElement.dataset.bare === '1'; const copy = [...document.querySelectorAll(`[data-sr="${ID}"] li`)].map((li) => li.textContent).join(' | ');
  V.variantsNamed = variants().map(([t, k, w]) => { const viaCopy = bare || (w === 'goc' && st.view === 'strands'); const ok = viaCopy ? copy.includes(t) : vis.includes(t);
    if (!ok) bad(`variant ${k} not named by ${viaCopy ? `the Copy as text (${bare ? '?bare=1' : 'the Strands view draws no gocara verdict'})` : 'visible text'} (“${t}”)`); return `${k}: ${ok ? t : 'MISSING'}`; });
}
/** T-ANG / T-TIME / T-COUNT on F5, strand coverage, label signs and association, the now line, the overlay. */
function ownAudit(svg, B) {
  const V = window.__verify.instruments[ID]; const bad = (m) => { V.problems.push(m); window.__errors.push(`instrument ${ID}: ${m}`); };
  const parse = (d) => d.split('M').filter(Boolean).map((sp) => sp.split('L').map((p) => p.trim().split(/\s+/).map(Number)));
  const inv = (x) => st.t0 + ((x - GUT) / B.P) * (st.t1 - st.t0); const ref = B.lref; const yOf = (lon) => MID - KPX * sdiff(lon, ref);
  const signOfY = (y) => Math.floor(mod360(ref + (MID - y) / KPX) / 30) % 12;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const drawnOf = {}; for (const g of Object.keys(B.P5)) drawnOf[g] = [...svg.querySelectorAll(`path.sd[data-g="${g}"]:not([data-gh])`)].flatMap((p) => parse(p.getAttribute('d')));
  const tboxes = [...svg.querySelectorAll('text')].map((t) => { const b = t.getBBox(); return { t, b: [b.x, b.y, b.x + b.width, b.y + b.height] }; });
  V.tang = {}; let ang = 0;
  for (const g of Object.keys(B.P5)) { const geo = B.P5[g].geo; const pls = drawnOf[g];
    let n = 0, worst = 0, gaps = 0;
    for (let i = 0; i < 4000 && n < 200; i++) { const t = geo.a + (geo.b - geo.a) * rnd(); const lam = lonAt(g, t); const w = sdiff(lam, ref); if (Math.abs(w) > 179.5) continue; const x = B.X(t); const ye = MID - KPX * w;
      let best = Infinity; for (const pl of pls) { const y = yAtX(pl, x); if (y !== null) best = Math.min(best, Math.abs(y - ye)); }
      if (best === Infinity) { gaps++; continue; } n++; worst = Math.max(worst, best / KPX); }
    V.tang[g] = { n, gaps, maxDeg: worst }; ang = Math.max(ang, worst);
    if (worst > 0.01) bad(`T-ANG ${g}: ${worst.toFixed(4)}° off (tolerance 0.01° × k)`); if (n < 200) bad(`T-ANG ${g}: only ${n} instants on a drawn piece`);
    // coverage: every x of the strand's main pieces is drawn, or inside a text break (the box + its stroke pad + a dropped stub)
    const segX = pls.map((pl) => [pl[0][0], pl[pl.length - 1][0]]); const brk = tboxes.map((q) => [q.b[0] - 2 - 3.5 / 2 - STUB_ISO, q.b[2] + 2 + 3.5 / 2 + STUB_ISO]).concat((st.S.ink || []).map((q) => [q[0] - 4 - STUB_ISO, q[2] + 4 + STUB_ISO]));
    const xs = B.P5[g].pieces.map((pc) => [pc.pts[0][0], pc.pts[pc.pts.length - 1][0]]);
    let holes = 0; for (const [a, b] of xs) for (let x = a + 0.25; x < b - 0.25; x += 0.5) { if (segX.some(([p, q]) => x >= p - 1e-6 && x <= q + 1e-6)) continue; if (brk.some(([p, q]) => x >= p && x <= q)) continue; holes++; }
    V.tang[g].holes = holes; if (holes) bad(`coverage ${g}: ${holes} half-px steps with no stroke and no text break`); }
  V.angleErrMax = Math.max(V.angleErrMax || 0, ang);
  // T-TIME: station circles, each contact ring (its centre, also on its natal λ), sign entries
  let te = 0; const tchk = (x, jd, what) => { const e = Math.abs(inv(x) - jd) * 86400; te = Math.max(te, e); if (e > 1) bad(`T-TIME ${what}: ${e.toFixed(2)} s off`); };
  for (const cEl of svg.querySelectorAll('circle.stn')) tchk(+cEl.getAttribute('cx'), +cEl.dataset.jd, `station ${cEl.dataset.g}`);
  let contactsDrawn = 0;
  for (const m of svg.querySelectorAll('.ct[data-jds]')) { const jds = m.dataset.jds.split(' ').map(Number); const pts = m.dataset.pts.split(' '); const lons = m.dataset.lons.split(' ').map(Number);
    if (m.tagName !== 'circle' || jds.length !== 1) bad(`contact ${m.dataset.g}: a mark for ${jds.length} contacts (one ring per contact)`);
    const cs = [[+m.getAttribute('cx'), +m.getAttribute('cy')]]; const ends = [0];
    ends.forEach((k, i) => { tchk(cs[i][0], jds[k], `contact ${m.dataset.g} × ${pts[k]}`); const yE = yOf(lons[k]); if (Math.abs(cs[i][1] - yE) > 0.01 * KPX + 1e-3) bad(`contact ${m.dataset.g} × ${pts[k]} drawn ${(Math.abs(cs[i][1] - yE) / KPX).toFixed(4)}° off its natal λ`); });
    contactsDrawn += jds.length; }
  let entriesDrawn = 0, entriesWant = 0;
  for (const g of Object.keys(B.P5)) { const verts = drawnOf[g].flat();
    for (const e of B.P5[g].geo.evs) { if (e.kind !== 'sign') continue; entriesWant++; const xe = B.X(e.jdUt); const yb = yOf(evLon(e));
      const ybs = seamYs(yb); const v = verts.filter((p) => Math.abs(p[0] - xe) < 0.05 && ybs.some((y) => Math.abs(p[1] - y) < 0.01)).sort((p, q) => Math.abs(p[0] - xe) - Math.abs(q[0] - xe)); if (!v.length) { bad(`T-TIME ${g} sign crossing ${fD(e.jdUt)} not drawn`); continue; } entriesDrawn++; tchk(v[0][0], e.jdUt, `${g} enters ${SIGNS[e.to].abbr}`); } }
  for (const r of svg.querySelectorAll('[data-fr="time"][data-jd]')) tchk(+(r.getAttribute('x1') ?? r.getAttribute('x')), +r.dataset.jd, r.getAttribute('class'));
  V.timeErrMax = Math.max(V.timeErrMax || 0, te);
  // T-COUNT
  const SH = Object.keys(B.P5); const stW = EV.filter((x) => x.kind === 'station' && SH.includes(x.body) && x.jdUt > B.P5[x.body].geo.a && x.jdUt < B.P5[x.body].geo.b).length;
  const ctW = G.contacts.filter((ct) => SH.includes(ct.body) && ct.jdUt > st.t0 && ct.jdUt < st.t1).length;
  // a station within 6 px of a staff line has its letter, on the far side (between them it reads as a mark on the line),
  // or, where the far side has no room (a peak's own arms), tied by a leader across the line and wholly beyond it
  // (a circle whose ink touches the line's sits on it: no "between", its letter on either side, never across the line)
  { const sfYs = B.staffs.flatMap((sf) => sf.ys.map((y) => [y, staffTouch(sf)])).filter(([y]) => y >= YTOP && y <= YBOT); let n = 0, nt = 0;
    for (const cEl of svg.querySelectorAll('circle.stn')) { const sx = +cEl.getAttribute('cx'), sy = +cEl.getAttribute('cy'); const nr = sfYs.filter(([y]) => Math.abs(y - sy) <= 6).sort((p, q) => Math.abs(p[0] - sy) - Math.abs(q[0] - sy))[0]; if (nr === undefined) continue; n++;
      const y0 = nr[0]; const touch = Math.abs(sy - y0) <= nr[1]; if (touch) nt++;
      const lab = tboxes.find((q) => q.t.classList.contains('stn-t') && q.t.dataset.g === cEl.dataset.g && Math.abs(+q.t.dataset.jd - +cEl.dataset.jd) < 1e-9);
      if (!lab) bad(`station ${cEl.dataset.g} ${fD(+cEl.dataset.jd)} ${Math.abs(sy - y0).toFixed(1)} px from a staff line has no letter`);
      else { const far = !touch && !(((lab.b[1] + lab.b[3]) / 2 - sy) * (sy - y0) <= 0 || (sy > y0 ? lab.b[1] < sy : lab.b[3] > sy));
        // or tied by its leader and wholly beyond the line (1.5 px clear: the line's text break), never between the
        // circle and the line: the leader crosses the line to its circle (its path is checked with the association below)
        const beyond = !touch && lab.t.dataset.lead === '1' && (sy > y0 ? lab.b[3] <= y0 - 1.5 : lab.b[1] >= y0 + 1.5); if (beyond) V.counts.stationLettersBeyond = (V.counts.stationLettersBeyond || 0) + 1;
        if (touch ? lab.b[1] < y0 + 1 && lab.b[3] > y0 - 1 : !far && !beyond) bad(`station ${cEl.dataset.g} ${fD(+cEl.dataset.jd)}: its letter ${touch ? 'lies across' : 'faces'} the staff line ${Math.abs(sy - y0).toFixed(1)} px away (x ${sx.toFixed(1)})`); } }
    V.counts.stationsByStaff = n; V.counts.stationsOnStaff = nt; }
  // every staff line drawn in the main band carries its label (near a seam too: beside its line, away from the seam)
  { let n = 0; for (const sf of B.staffs) { const ys = sf.ys.filter((y) => y >= YTOP && y <= YBOT); if (!ys.length) continue; n++;
      if (!svg.querySelector(`text.stf[data-staff="${sf.id}"]`)) bad(`staff line ${sf.id} (${ys.map((y) => y.toFixed(1)).join(', ')} px) drawn without its label`); }
    V.counts.staffsLabelled = n; }
  // each staff label names its own line: on it (its box across its group's drawn line, clear of every other staff line),
  // just beyond its group's outer line with no other staff line between, or tied to that line by its vertical leader
  // (from 1 px off the line to 2 px short of the label; it may cross another line square)
  { let nA = 0; const lineYs = B.staffs.flatMap((o) => o.ys).filter((y) => y >= YTOP && y <= YBOT);
    for (const sf of B.staffs) { const q = tboxes.find((z) => z.t.classList.contains('stf') && z.t.dataset.staff === sf.id); if (!q) continue; nA++;
      const P = sf.tick ? sf.prim : sf; const mem = B.staffs.filter((o) => o === P || o.prim === P); const ys = mem.flatMap((o) => o.ys); const lo = Math.min(...ys), hi = Math.max(...ys);
      const gb = tboxes.filter((z) => z.t.classList.contains('stf') && mem.some((o) => o.id === z.t.dataset.staff)).map((z) => z.b).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]); // the group's label, all its names
      const others = lineYs.filter((y) => !ys.some((v) => Math.abs(v - y) < 1e-9)); const between = (a, b) => others.some((y) => y > Math.min(a, b) && y < Math.max(a, b));
      if (q.t.dataset.lead === '1') { const ld = [...svg.querySelectorAll('path.sf-ld')].find((pa) => pa.dataset.staff.split(' ').includes(sf.id)); const p = ld ? (ld.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number) : null;
        if (!p || p.length !== 4 || Math.abs(p[0] - p[2]) > 1e-6 || Math.min(Math.abs(p[1] - lo), Math.abs(p[1] - hi)) > 1.5 || ptRect(p[2], p[3], gb) > 2.5 || p[0] < gb[0] || p[0] > gb[2]) bad(`staff label ${sf.id}: no leader from its line`); }
      else if (!sf.side) { if (!(q.b[1] < P.y && q.b[3] > P.y) || others.some((y) => y > q.b[1] - SCLR && y < q.b[3] + SCLR)) bad(`staff label ${sf.id} is not on its own line alone`); }
      else { const gap = sf.side > 0 ? q.b[1] - hi : lo - q.b[3]; if (gap < 0 || gap > SCLR + 1.5 || between(sf.side > 0 ? hi : lo, sf.side > 0 ? q.b[1] : q.b[3])) bad(`staff label ${sf.id} is ${gap.toFixed(1)} px off its line`); } }
    V.counts.staffLabelsTied = nA; }
  // a contact is a filled dot, a station an open circle: the two marks never share a shape
  for (const m of svg.querySelectorAll('circle.ct')) if (getComputedStyle(m).fill === getComputedStyle(svg.querySelector('circle.stn') || m).fill && svg.querySelector('circle.stn')) { bad('a natal contact is drawn as a station (same fill)'); break; }
  const stD = svg.querySelectorAll('circle.stn').length; Object.assign(V.counts, { stationsDrawn: stD, stationsLedger: stW, crossingsDrawn: entriesDrawn, crossingsLedger: entriesWant, contactsDrawn, contactsLedger: ctW,
    thinned: B.V.droppedList.length, thinnedChips: B.V.dropped.chip, thinnedStations: B.V.dropped.station, thinnedContacts: B.V.dropped.contact, thinnedReentries: B.V.dropped.reentry, selectedChipsWithoutRoom: B.V.chipExtraMiss }); V.thinned = B.V.droppedList.slice();
  if (stD !== stW) bad(`T-COUNT stations ${stD} drawn, ${stW} in the ledger`); if (entriesDrawn !== entriesWant) bad(`T-COUNT sign crossings ${entriesDrawn} drawn, ${entriesWant} in the ledger`);
  if (contactsDrawn !== ctW) bad(`T-COUNT contacts ${contactsDrawn} drawn, ${ctW} in the ledger`);
  // T-COUNT, spoken = drawn: the spoken list (= Copy as text) voices every station, sign crossing and contact drawn
  const sp = st.spoken || {}; Object.assign(V.counts, { stationsSpoken: sp.stations, crossingsSpoken: sp.crossings, contactsSpoken: sp.contacts });
  if (sp.zones !== B.lane.length) bad(`T-COUNT spoken Saturn zones ${sp.zones}, drawn ${B.lane.length}`); V.counts.zonesDrawn = B.lane.length;
  if (sp.stations !== stD) bad(`T-COUNT spoken stations ${sp.stations}, drawn ${stD}`); if (sp.crossings !== entriesDrawn) bad(`T-COUNT spoken sign crossings ${sp.crossings}, drawn ${entriesDrawn}`); if (sp.contacts !== contactsDrawn) bad(`T-COUNT spoken contacts ${sp.contacts}, drawn ${contactsDrawn}`);
  // BAV chips: each within CAP px (x) of its own entry, or tied back to it by a drawn leader; past chips left of now;
  // an entry into the natal Candra or Lagna sign never thinned
  let chipMax = 0; for (const q of tboxes) { const t = q.t; if (!t.classList.contains('chip-t') || t.dataset.xe === undefined) continue; const xe = +t.dataset.xe; const named = t.dataset.named === '1';
    const kb = t.dataset.kb.split(' ').map(Number); const k0 = named ? +t.dataset.lb.split(' ')[0] : kb[0], k2 = kb[2]; /* a named chip: its whole label (name + chip) */ const d = Math.max(0, k0 - xe, xe - k2);
    const led = t.dataset.lead === '1'; if (!led && !named) chipMax = Math.max(chipMax, d); if (d > (led || named ? 40 : CAP) + 0.5) bad(`BAV chip ${t.dataset.id} sits ${d.toFixed(1)} px from its entry${led ? ' (leader)' : named ? ' (named)' : ''}`);
    if (led && !svg.querySelector(`path.ld[data-id="${t.dataset.g}"]`)) bad(`BAV chip ${t.dataset.id} beyond ${CAP} px has no leader`);
    if (B.xNow !== null && ((+t.dataset.id.split(':')[2] < NOW && k2 > B.xNow) || (+t.dataset.id.split(':')[2] >= NOW && k0 < B.xNow))) bad(`BAV chip ${t.dataset.id} on the wrong side of now`); }
  V.counts.chipDxMax = Math.round(chipMax * 100) / 100; V.prioThinned = B.V.prioMiss.slice(); // reported: no legal slot (a strand within 4 px of the entry and no leader clear of it)
  // the ghost margins hold no scene text (the gutter's own keys sit beside them)
  // (the now flag alone may sit in the top margin, and wherever it stands it is clear of every strand and ghost stroke)
    const allPl = Object.values(B.P5).flatMap((pz) => pz.pieces.concat(pz.ghosts)).map((pc) => pc.pts);
  for (const q of tboxes) { const inM = q.b[2] > GUT + 0.5 && (q.b[1] < YTOP - 0.01 || (q.b[3] > YBOT + 0.01 && q.b[1] < HP));
    if (q.t.classList.contains('now-t')) { if (inM && q.b[3] > YTOP) bad('the now flag in the bottom ghost margin'); if (allPl.some((pl) => plHitsBox(pl, grow(q.b, 1.5)))) bad('the now flag lies on a strand or its ghost copy'); continue; }
    if (inM) bad(`text “${q.t.textContent}” in a ghost margin`); }
  // sign-rule clearance: no plot label's box within 1.5 px of a sign rule (the rules are never knocked out by them)
  const rys = [...svg.querySelectorAll('line.bd-l:not(.gh)')].map((l) => +l.getAttribute('y1')); let rc = 0;
  for (const q of tboxes) { const c0 = (q.t.getAttribute('class') || '').split(' ')[0]; if (!['sl', 'stn-t', 'ct-t', 'chip-t'].includes(c0) && !(c0 === 'now-t' && q.b[1] > YTOP)) continue; rc++; const bb = c0 === 'chip-t' ? [q.b[0], q.b[1] - 0.4, q.b[2], q.b[3] + 0.4] : q.b;
    if (rys.some((y) => y > bb[1] - 1.5 && y < bb[3] + 1.5)) bad(`label “${q.t.textContent}” within 1.5 px of a sign rule`); }
  V.counts.ruleClear = rc;
  // labels in their sign: each BAV chip in its entered sign, each BAV-bearing strand label in its start sign (y⁻¹)
  let signChecked = 0; for (const q of tboxes) { const t = q.t; const want = t.dataset.to !== undefined ? +t.dataset.to : t.classList.contains('sl') && t.dataset.sign !== undefined ? +t.dataset.sign : null; if (want === null) continue; signChecked++;
    const ys = [q.b[1] + 1, (q.b[1] + q.b[3]) / 2, q.b[3] - 1]; if (ys.some((y) => signOfY(y) !== want)) bad(`label “${t.textContent}” (${t.dataset.g}) drawn outside ${SIGNS[want].abbr}`); }
  // association: every R / D, pass number and chip nearer its own mark or strand than any other, by ≥ 2 px
  // association is measured on the strand geometry (the projected pieces, as placed), not on the text-broken strokes
  const geomOf2 = (h) => B.P5[h].pieces.map((pc) => pc.pts);
  const stn = [...svg.querySelectorAll('circle.stn')].map((e) => ({ g: e.dataset.g, jd: +e.dataset.jd, x: +e.getAttribute('cx'), y: +e.getAttribute('cy') }));
  const cts = B.groups.map((gr) => ({ g: gr.g, jd: gr.list[0].ct.jdUt, a: [gr.x1, gr.y1], b: [gr.x2, gr.y2] }));
  let assoc = 0;
  const ldStarts = [...svg.querySelectorAll('path.ld')].map((p) => (p.getAttribute('d').match(/-?[\d.]+/g) || []).slice(0, 2).map(Number));
  for (const q of tboxes) { const t = q.t; const c0 = t.getAttribute('class').split(' ')[0]; if (!['stn-t', 'ct-t', 'chip-t', 'sl'].includes(c0)) continue; const g = t.dataset.g; let dOwn;
    // a mark label's distance to every other mark (station circles, contact rings), its own excluded
    const marksD = (b, ownS, ownC) => { let d = Infinity; for (const s of stn) if (s !== ownS) d = Math.min(d, ptRect(s.x, s.y, b) - 2.5); for (const k of cts) if (k !== ownC) d = Math.min(d, segRect(k.a, k.b, b) - 3); return d; };
    const named = t.classList.contains('nm') || t.dataset.named === '1';
    // a named station letter or contact label ("Ju D", "Ju 1 2") and no leader: the name settles whose strand, so the
    // strands are not measured; its own mark must still be the nearest of all marks, by ASSOC (a named R beside the same
    // graha's D station reads as that one's)
    if (named && t.dataset.lead !== '1' && (c0 === 'stn-t' || c0 === 'ct-t')) { assoc++;
      const ownS = c0 === 'stn-t' ? stn.find((s2) => s2.g === g && Math.abs(s2.jd - +t.dataset.jd) < 1e-9) : null; const ownC = c0 === 'ct-t' ? cts.find((k2) => k2.g === g && Math.abs(k2.jd - +t.dataset.jd) < 1e-9) : null;
      if (!ownS && !ownC) { bad(`association: named label “${t.textContent}” (${g}) has no mark of its own`); continue; }
      const dN = ownS ? Math.max(0, ptRect(ownS.x, ownS.y, q.b) - 2.5) : Math.max(0, segRect(ownC.a, ownC.b, q.b) - 3); const dM = marksD(q.b, ownS, ownC);
      if (!(dN + ASSOC <= dM + 1e-6)) bad(`association: named “${t.textContent}” (${g}) is ${dN.toFixed(1)} px from its own mark, ${dM.toFixed(1)} px from another`); continue; }
    if ((named && c0 !== 'stn-t' && c0 !== 'ct-t') || t.classList.contains('st0')) { assoc++; continue; } // a named chip (its name and its BAV, held to its entry by the chip audit), or the start label's chip (part of the named start label)
    const kb = t.dataset.kb ? t.dataset.kb.split(' ').map(Number) : null; const ab = kb || q.b; // the box the placement measured (a chip: its border; a strand label: its packed box)
    // a partner label (data-co): its strand and the partner's run within CO_PX of each other over the label's whole span
    // (the two are one ink there), so the partner is left out of the test; every third strand is measured
    const co = c0 === 'sl' && t.dataset.co ? t.dataset.co : null;
    if (co) { const xa = Math.max(ab[0], Math.min(...geomOf2(g).map((pl) => pl[0][0]))), xb = Math.min(ab[2], Math.max(...geomOf2(g).map((pl) => pl[pl.length - 1][0]))); let worst = 0, n = 0;
      for (let x = xa; x <= xb + 1e-9; x += 1) { const yg = geomOf2(g).map((pl) => yAtX(pl, x)).find((y) => y !== null); const yh = co in B.P5 ? geomOf2(co).map((pl) => yAtX(pl, x)).find((y) => y !== null) : undefined; n++;
        worst = Math.max(worst, yg === undefined || yh === undefined ? Infinity : Math.abs(yg - yh)); }
      if (!n || !(worst <= CO_PX + 1e-6)) bad(`association: partner label “${t.textContent}” (${g}) beside ${co}: the two strands are ${isFinite(worst) ? `${worst.toFixed(1)} px` : 'not both'} apart over it (at most ${CO_PX})`); V.counts.partnerLabels = (V.counts.partnerLabels || 0) + 1; }
    if (t.dataset.lead === '1') { assoc++; if (c0 === 'chip-t' && !ldStarts.some((p) => Math.abs(p[0] - +t.dataset.xe) < 0.01)) bad(`association: chip “${t.textContent}” (${g}) has no leader from its entry`);
      // a strand label tied by its leader (labelAlong's last tiers): one vertical leader (data-sl) inside the label's x
      // span, from its own strand (on it, or 3 px off it) to 2 px short of the label, nearer the label at that end. A
      // partner label's starts on its own line where the partner runs within CO_PX (the joint ink) and crosses no third strand
      if (c0 === 'sl') { const lbx = ab; const p = [...svg.querySelectorAll(`path.ld[data-sl][data-id="${g}"]`)].map((e) => (e.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number))
          .find((p2) => p2.length === 4 && Math.abs(p2[0] - p2[2]) < 1e-6 && p2[0] >= lbx[0] - 0.01 && p2[0] <= lbx[2] + 0.01 && ptRect(p2[2], p2[3], lbx) <= 2.01 && ptRect(p2[0], p2[1], lbx) > ptRect(p2[2], p2[3], lbx));
        const near1 = (h, x, y) => { let best; for (const pl of geomOf2(h)) { const v = yAtX(pl, x); if (v !== null && (best === undefined || Math.abs(v - y) < Math.abs(best - y))) best = v; } return best; }; // the piece nearest (two pieces share an x at a seam crossing)
        const yo = p ? near1(g, p[0], p[1]) : undefined; const d0 = yo === undefined ? Infinity : Math.abs(p[1] - yo);
        if (!p || !(d0 <= 3 + 1e-3)) bad(`association: strand label “${t.textContent}” (${g}) ${p ? `: its leader starts ${d0.toFixed(1)} px from its strand (at most 3)` : 'has no leader from its strand'}`);
        else if (co) { const yh = co in B.P5 ? near1(co, p[0], yo) : undefined; const lb = [p[0] - 0.5, Math.min(p[1], p[3]), p[0] + 0.5, Math.max(p[1], p[3])];
          const cross = Object.keys(B.P5).filter((h) => h !== g && h !== co && geomOf2(h).some((pl) => plRect(pl, lb) < 1));
          if (!(d0 <= 0.01) || yh === undefined || !(Math.abs(yo - yh) <= CO_PX + 1e-6) || cross.length) bad(`association: partner label “${t.textContent}” (${g}) beside ${co}: its leader ${!(d0 <= 0.01) ? `starts ${d0.toFixed(2)} px off its own line` : yh === undefined ? `stands where ${co} is not drawn` : !(Math.abs(yo - yh) <= CO_PX + 1e-6) ? `stands where the two are ${Math.abs(yo - yh).toFixed(1)} px apart (at most ${CO_PX})` : `crosses ${cross.join(', ')}`}`);
          V.counts.partnerLeads = (V.counts.partnerLeads || 0) + 1; }
        V.counts.strandLeads = (V.counts.strandLeads || 0) + 1; }
      if (c0 === 'stn-t') { const s = stn.find((s2) => s2.g === g && Math.abs(s2.jd - +t.dataset.jd) < 1e-9); const ld = [...svg.querySelectorAll(`path.ld[data-stn][data-id="${g}"]`)].find((p) => Math.abs(+p.dataset.stn - +t.dataset.jd) < 1e-9);
        // a tied letter keeps LEAD_CLR clear of every other mark: it never sits beside another circle (its own is at the
        // leader's far end)
        { const dM = marksD(q.b, s, null); if (!(dM >= LEAD_CLR - 1e-6)) bad(`association: station letter “${t.textContent}” (${g}) at the end of its leader is ${dM.toFixed(1)} px from another mark (at least ${LEAD_CLR})`); }
        const p = ld ? (ld.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number) : null;
        // one straight leader (vertical, or at an angle: the last resort), from its circle (1.5 px off the ring, ± 0.5) to
        // within 3 px of its letter, nearer the letter at its far end
        const d0 = p && p.length === 4 && s ? Math.hypot(p[0] - s.x, p[1] - s.y) : NaN; const dE = p && p.length === 4 ? ptRect(p[2], p[3], q.b) : NaN;
        if (!s || !p || p.length !== 4 || !(d0 >= 3.5 && d0 <= 4.5) || !(dE <= 3) || !(ptRect(p[0], p[1], q.b) > dE)) bad(`association: station letter “${t.textContent}” (${g}) has no leader from its circle`); }
      continue; } // a leader carries the association
    if (c0 === 'stn-t') { const s = stn.find((s2) => s2.g === g && Math.abs(s2.jd - +t.dataset.jd) < 1e-9); dOwn = Math.max(0, ptRect(s.x, s.y, q.b) - 2.5); }
    else if (c0 === 'ct-t') { const k = cts.find((k2) => k2.g === g && Math.abs(k2.jd - +t.dataset.jd) < 1e-9); dOwn = Math.max(0, segRect(k.a, k.b, q.b) - 3); }
    else dOwn = Math.min(...geomOf2(g).map((pl) => plRect(pl, ab)));
    let dO = Infinity; for (const h of Object.keys(B.P5)) if (h !== g && h !== co) for (const pl of geomOf2(h)) dO = Math.min(dO, plRect(pl, ab));
    const ownS = c0 === 'stn-t' ? stn.find((s2) => s2.g === g && Math.abs(s2.jd - +t.dataset.jd) < 1e-9) : null; const ownC = c0 === 'ct-t' ? cts.find((k2) => k2.g === g && Math.abs(k2.jd - +t.dataset.jd) < 1e-9) : null;
    if (c0 !== 'sl') { for (const s of stn) if (s !== ownS) dO = Math.min(dO, ptRect(s.x, s.y, ab) - 2.5); for (const k of cts) if (k !== ownC) dO = Math.min(dO, segRect(k.a, k.b, ab) - 3); }
    assoc++; if (!(dOwn + ASSOC <= dO + 1e-6)) bad(`association: “${t.textContent}” (${g}) is ${dOwn.toFixed(1)} px from its own mark, ${dO.toFixed(1)} px from another`); }
  V.counts.labelsInSign = signChecked; V.counts.associated = assoc;
  // a strand is never trimmed: every shown strand is drawn from its first instant in the window (no label on it), and
  // its drawn main pieces cover ≥ 99 % of its projected length (only a stub a crossing casing hides is not ink)
  V.drawnShare = {};
  for (const g of Object.keys(B.P5)) { const geoL = B.P5[g].pieces.reduce((a, pc) => a + plLen(pc.pts), 0); const dL = drawnOf[g].reduce((a, pl) => a + plLen(pl), 0); const sh = geoL ? dL / geoL : 1; V.drawnShare[g] = Math.round(sh * 10000) / 10000;
    const x0 = Math.min(...B.P5[g].pieces.map((pc) => pc.pts[0][0])); const d0 = drawnOf[g].length ? Math.min(...drawnOf[g].map((pl) => pl[0][0])) : Infinity;
    if (sh < 0.99) bad(`strand ${g} drawn over ${(sh * 100).toFixed(1)} % of its length (a label or mark trims it)`); if (d0 > x0 + 0.01) bad(`strand ${g} starts at x ${d0.toFixed(1)}, its first instant is at ${x0.toFixed(1)}`); }
  // REVEAL: every mark and label of a graha (data-g) dims with its strand on hover: it sits in (or is) an .rv of that graha
  for (const n of svg.querySelectorAll('[data-g]')) { if (n.classList.contains('sd-cs')) continue; const rv = n.closest('.rv'); if (!rv || rv.dataset.id !== n.dataset.g) bad(`REVEAL: ${n.tagName} “${(n.textContent || n.getAttribute('class') || '').slice(0, 24)}” (${n.dataset.g}) is outside its graha's REVEAL group`); }
  // the time axis: every 1 January in the window has its year label (a year is never displaced), and its major tick
  const yrs = [...svg.querySelectorAll('text.ax-t.yr')].map((t) => t.textContent); V.counts.axisYears = yrs.length;
  for (let y = J.wall(st.t0, OFFM).y; y <= J.wall(st.t1, OFFM).y; y++) { const jd = monthStart(y, 1); if (jd <= st.t0 || jd >= st.t1) continue; const x = B.X(jd); if (x + J.tw(String(y), F.axy) + 2.5 > B.W - 1) continue;
    if (!yrs.includes(String(y))) bad(`the time axis has no ${y} label`); if (![...svg.querySelectorAll('line.ax-k')].some((l) => Math.abs(+l.getAttribute('x1') - x) < 1e-3 && +l.getAttribute('y2') > AX_Y + 6)) bad(`the time axis has no ${y} tick`); }
  // the now line is one unbroken stroke over the plot
  if (B.xNow !== null) { const nl = [...svg.querySelectorAll('line.now-l')]; if (nl.length !== 1 || +nl[0].getAttribute('y1') > 0.01 || +nl[0].getAttribute('y2') < HP - 0.01) bad(`the now line is drawn in ${nl.length} pieces`); }
  laneAudit(svg, B);
  overlayAudit(tboxes);
}
/** The Śani lane: no two windows' outlines on one row over the same time, no two solid runs on one another, every
    lane label inside its own window and over no other window (two overlapping windows share the lane in half rows). */
function laneAudit(svg, B) {
  const V = window.__verify.instruments[ID]; const bad = (m) => { V.problems.push(m); window.__errors.push(`instrument ${ID}: ${m}`); };
  let n = 0; const S = B.laneSegs;
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j]; if (a.zid === b.zid || Math.abs(a.y - b.y) > 0.25) continue; n++;
    if (Math.min(a.xa, a.xb) < Math.max(b.xa, b.xb) - 0.5 && Math.min(b.xa, b.xb) < Math.max(a.xa, a.xb) - 0.5) bad(`Śani lane: the ${a.zid} and ${b.zid} outlines lie on one another (y ${a.y}, x ${Math.max(a.xa, b.xa).toFixed(1)}–${Math.min(a.xb, b.xb).toFixed(1)})`); }
  const raws = [...svg.querySelectorAll('path.zn-raw')].map((p) => { const v = (p.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number); return { z: p.dataset.zone, x0: v[0], y0: v[1], x1: v[2], y1: v[3] }; });
  for (let i = 0; i < raws.length; i++) for (let j = i + 1; j < raws.length; j++) { const a = raws[i], b = raws[j]; n++; if (Math.min(a.x0, a.x1) < Math.max(b.x0, b.x1) - 0.5 && Math.min(b.x0, b.x1) < Math.max(a.x0, a.x1) - 0.5 && Math.min(a.y0, a.y1) < Math.max(b.y0, b.y1) && Math.min(b.y0, b.y1) < Math.max(a.y0, a.y1)) bad(`Śani lane: two solid runs overlap (${a.z}, ${b.z})`); }
  for (const { z, box } of B.laneTxt) { n++; const xa = B.X(Math.max(z.m.start, B.t0)), xb = B.X(Math.min(z.m.end, B.t1)); if (box[0] < xa - 0.5 || box[2] > xb + 0.5) bad(`Śani lane: a ${z.name} label leaves its window`);
    for (const w of B.lane) { if (w === z) continue; const wa = B.X(Math.max(w.m.start, B.t0)), wb = B.X(Math.min(w.m.end, B.t1)); if (box[0] < wb && wa < box[2]) bad(`Śani lane: a ${z.name} label lies over the ${w.name} window`); } }
  V.counts.laneChecked = n;
}
/** The overlay (view instant): its line maps back to the instant (T-TIME), clears every text, its dots sit outside every
    text, its date label overlaps no text. */
function overlayAudit(tboxes) {
  const V = window.__verify.instruments[ID]; const bad = (m) => { V.problems.push(m); window.__errors.push(`instrument ${ID}: ${m}`); };
  const ov = body().querySelector('svg.gs-ov'); if (!ov || !st.B) return; const inv = (x) => st.t0 + ((x - GUT) / st.B.P) * (st.t1 - st.t0);
  const inst = K.bus.instantJd(); let n = 0;
  for (const l of ov.querySelectorAll('line.vi-l')) { n++; const x = +l.getAttribute('x1'); const e = Math.abs(inv(x) - inst) * 86400; V.timeErrMax = Math.max(V.timeErrMax || 0, e); if (e > 1) bad(`T-TIME view instant ${e.toFixed(2)} s off`);
    const y1 = +l.getAttribute('y1'), y2 = +l.getAttribute('y2'); for (const q of tboxes) if (K.audit.segHitsBox(x, y1, x, y2, q.b)) bad(`the view-instant line crosses “${q.t.textContent}”`); }
  for (const d of ov.querySelectorAll('circle.vi-d')) { const cx = +d.getAttribute('cx'), cy = +d.getAttribute('cy'); for (const q of tboxes) if (boxHit(grow(q.b, 2.25), [cx, cy, cx, cy]) || (cx > q.b[0] - 2.25 && cx < q.b[2] + 2.25 && cy > q.b[1] - 2.25 && cy < q.b[3] + 2.25)) bad(`a view-instant dot sits on “${q.t.textContent}”`); }
  for (const t of ov.querySelectorAll('text.vi-t')) { const b = t.getBBox(); const bb = [b.x, b.y, b.x + b.width, b.y + b.height]; for (const q of tboxes) if (boxHit(grow(bb, 0.5), grow(q.b, 0.5))) bad(`the view-instant label overlaps “${q.t.textContent}”`); }
  V.counts.viewInstantLines = n;
}
function scheduleAudit() { clearTimeout(st.auditTimer); st.auditTimer = setTimeout(() => { if (st.shift || st.pan || st.xf || (K.motion.frame === null && K.motion.active.size)) { scheduleAudit(); return; } /* ?frame=f freezes tweens (they stay active): audit the landed frame anyway */ flushHidden(); audit(); auditCakra(); auditTable(); auditSani(); auditD1(); auditSteppers(); K.audit.page(document.getElementById('root')); }, 160); }

/** The overlay: the view instant (accent dashed line, a dot on each strand, its date in the top margin) and the hover
    preview (a --text-3 line and its date, packed in the same row as the view-instant date, both lines broken around
    the text); drawn over the scene without re-packing it, so a step of the instant never re-renders the strands. It
    fades out while a SHIFT or a pan flies and back in at the landing. */
function drawOverlay() {
  const el = body(); const ov = el && el.querySelector('svg.gs-ov'); if (!ov) return;
  if (st.shift || st.pan) { // in flight: the view-instant line and its date stay (a SHIFT moves only y; a pan carries the line
    // with the scene, −u); its dots ride the moving strands and rest until the landing, the hover readout too
    const A = st.shift ? st.shift.B : st.pan.A; const T = st.pan ? st.pan.T0 : [st.t0, st.t1]; const u = st.pan ? st.pan.u : 0; const inst = K.bus.instantJd();
    // the instant's screen x in this frame (the source window's x less the offset flown): drawn wherever it is on screen
    const x = inst !== NOW ? GUT + ((inst - T[0]) / (T[1] - T[0])) * A.P - u : null; let h = '';
    if (x !== null && x >= GUT && x <= A.W) { const s = fD(inst); const w = twN(s, F.now); const x0 = x + 3 + w <= A.W - 1 ? x + 3 : x - 3 - w;
      h = `<line class="vi-l" x1="${fx(x)}" y1="0" x2="${fx(x)}" y2="${HP}"/>${x0 >= GUT + 1 ? `<text class="vi-t" x="${r3(x0)}" y="${r3(YTOP / 2 + ((0.969 - 0.242) / 2) * 10)}">${s}</text>` : ''}`; }
    ov.innerHTML = h;
    if (st.pan && x !== null && x >= GUT && x <= A.W && !ov.querySelector('line.vi-l')) window.__errors.push(`instrument ${ID}: a pan frame with the view instant on screen (x ${x.toFixed(1)}) has no view-instant line`);
    return; }
  const B = st.B; if (!B) { ov.innerHTML = ''; return; }
  ov.setAttribute('width', B.W); ov.setAttribute('height', HP);
  const S = st.S; const boxes = S.boxes(1.5); let h = ''; const yc = YTOP / 2; const base = yc + ((0.969 - 0.242) / 2) * 10; const taken = [];
  // the instant labels sit in the top margin clear of every text (the now flag included) and of every strand stroke
  // there (the ghost copies run through it): the nearest free slot either side of the line
  const tops = B.tops || (B.tops = Object.values(B.P5).flatMap((pz) => pz.pieces.concat(pz.ghosts)).map((pc) => pc.pts).filter((pl) => pl.some((p) => p[1] < YTOP + 1)));
  const packRow = (xa, s, f, prevKey) => { const w = twN(s, f); const cands = [xa + 3, xa - 3 - w]; for (let k = 1; k < 60; k++) cands.push(xa + 3 + 4 * k, xa - 3 - w - 4 * k); const prev = st[prevKey]; if (prev !== undefined) cands.unshift(xa + prev);
    for (const x0 of cands) { if (x0 < GUT + 1 || x0 + w > B.W - 1) continue; const bx = [x0, yc - EMH * 10, x0 + w, yc + EMH * 10]; if (S.texts.some((t) => boxHit(grow(t.box, 2), bx)) || taken.some((q) => boxHit(grow(q, 4), bx))) continue;
      if (tops.some((pl) => plHitsBox(pl, grow(bx, 2)))) continue; st[prevKey] = x0 - xa; taken.push(bx); return { x0, w, bx }; } return null; };
  const inst = K.bus.instantJd(); const xi = inst !== NOW && inst > st.t0 && inst < st.t1 ? B.X(inst) : null;
  // the hover readout: off where it would repeat the view instant (within 1 px) and after a click, until the pointer moves
  const hx = st.hoverX !== null && !st.hoverHush && !(xi !== null && Math.abs(st.hoverX - xi) < 1) ? st.hoverX : null; let hv = '';
  if (hx !== null) { const x = hx; const t = st.t0 + ((x - GUT) / B.P) * (st.t1 - st.t0); const s = fD(t); const lab = packRow(x, s, F.now, 'hvX');
    for (const pl of polyBreak([[x, 0], [x, HP]], lab ? boxes.concat([grow(lab.bx, 1.5)]) : boxes)) hv += `<line class="hv-l" x1="${r3(x)}" x2="${r3(x)}" y1="${r3(pl[0][1])}" y2="${r3(pl[pl.length - 1][1])}"/>`;
    if (lab) hv += `<text class="hv-t" x="${r3(lab.x0)}" y="${r3(base)}">${s}</text>`; }
  h += hv; // the view instant draws above the hover line
  if (xi !== null) {
    const s = fD(inst); const lab = packRow(xi, s, F.now, 'viX');
    const bx = lab ? boxes.concat([grow(lab.bx, 1.5)]) : boxes;
    for (const pl of polyBreak([[xi, 0], [xi, HP]], bx)) h += `<line class="vi-l" x1="${fx(xi)}" y1="${r3(pl[0][1])}" x2="${fx(xi)}" y2="${r3(pl[pl.length - 1][1])}"/>`;
    for (const g of Object.keys(B.P5)) { const lam = lonExact(g, inst); if (lam === null) continue; const y = B.yOf(lam); if (y < 0 || y > HP) continue; const db = [xi - 2.25, y - 2.25, xi + 2.25, y + 2.25];
      if (S.texts.some((t) => boxHit(grow(t.box, 0.5), db)) || S.ink.some((q) => boxHit(q, db))) continue; h += `<circle class="vi-d" cx="${fx(xi)}" cy="${r3(y)}" r="2.25" data-g="${g}"/>`; }
    if (lab) h += `<text class="vi-t" x="${r3(lab.x0)}" y="${r3(base)}" data-w="${r3(lab.w)}">${s}<title>View instant ${fDT(inst)} IST</title></text>`;
  }
  ov.innerHTML = h;
}
/** The overlay never blinks out for a flight (§1.6: the view instant is the reader's anchor): it redraws in its flight
    form (drawOverlay) at the start and in full at the landing. */
function overlayOff() { const el = body(); const ov = el && el.querySelector('svg.gs-ov'); if (ov) ov.classList.remove('off'); drawOverlay(); }

/* ---------------------------------------------------------------------------------------------
   SHIFT (reference change): the scene on screen (the source packing) is one <g>, tiled three times across the wrap
   (k = −1, 0, 1: the 390° band is always filled), translated per frame; the margins show its strokes at the ghost
   opacity; the static layers (gutter keys, lane, axis) stay above. The house column fades out over the last
   --dur-quick of the flight; the landing is the target's cold render under the last frame, which fades out over
   --dur-fast while the new house column fades in (sequential, never two numerals at once).
   --------------------------------------------------------------------------------------------- */
function motionSvg(B, uid) {
  const { S, CAT, W } = B; const L = S.L; const pick = (l, k) => L[l].filter((_, i) => (CAT[l][i] || 'mv') === k).join('');
  const strokes = (l) => L[l].filter((x, i) => (CAT[l][i] || 'mv') === 'mv' && /class="(sd |bd-l)/.test(x)).join('');
  // the plot's labels (and the selection pill) fade out over the first quarter of the flight (a label never rides the
  // seam half-clipped; the landing brings the new packing in); the gutter's keys ride with their bands
  const gutT = (x) => { const sp = spanOf(x); return !!sp && sp[1] <= GUT + 0.5; }; const mvL = (l, f) => L[l].filter((x, i) => (CAT[l][i] || 'mv') === 'mv' && f(x)).join('');
  // layer by layer, each layer holding its three tiles (k = −1, 0, 1): a tile's band fills never paint over the strokes
  // of the tile above it where a strand crosses the seam between them (the pieces meet exactly at the seam, and a
  // stroke's half-width reaches past it)
  const tiles = (inner) => [-1, 0, 1].map((k) => `<g class="gs-tile" data-t="${k}">${inner}</g>`).join('');
  const layered = (parts) => parts.map(([cls, html]) => `<g class="${cls}">${tiles(html)}</g>`).join('');
  const mv = layered([['l-back', pick('back', 'mv')], ['l-fill', mvL('fill', (x) => !x.includes('class="pill'))], ['l-fill gs-lb', mvL('fill', (x) => x.includes('class="pill'))],
    ['l-line', pick('line', 'mv')], ['l-line gs-lbi', B.staffFill.join('')], ['l-ink', pick('ink', 'mv')], ['l-text gs-lb', mvL('text', (x) => !gutT(x))], ['l-text', mvL('text', gutT)],
    ['l-text gs-gl', pick('text', 'gl')], ['l-text gs-gu', B.glUnsplit.join('')], ['l-top', pick('top', 'mv')]]);
  const mvM = layered([['l-line', strokes('line')], ['l-ink', strokes('ink')]]);
  const id = `gs-${uid}`; const e = 12 / (YBOT - YTOP);
  return `<svg class="inst gs-moving" width="${W}" height="${S.H}" viewBox="0 0 ${W} ${S.H}" aria-hidden="true" data-inst="${ID}" style="--hs:0"><defs>${L.defs.join('')}`
    + `<clipPath id="${id}-c" clipPathUnits="userSpaceOnUse"><rect x="0" y="${r3(YTOP)}" width="${W}" height="${r3(YBOT - YTOP)}"/></clipPath>`
    + `<clipPath id="${id}-g" clipPathUnits="userSpaceOnUse"><rect x="${GUT}" y="0" width="${W - GUT}" height="${r3(YTOP)}"/><rect x="${GUT}" y="${r3(YBOT)}" width="${W - GUT}" height="${r3(HP - YBOT)}"/></clipPath>`
    + `<linearGradient id="${id}-f" gradientUnits="userSpaceOnUse" x1="0" y1="${r3(YTOP)}" x2="0" y2="${r3(YBOT)}"><stop class="gs-e0" offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="${r3(e)}" stop-color="#fff"/><stop offset="${r3(1 - e)}" stop-color="#fff"/><stop class="gs-e0" offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>`
    + `<mask id="${id}-m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${HP}"><rect x="0" y="${r3(YTOP)}" width="${GUT}" height="${r3(YBOT - YTOP)}" fill="url(#${id}-f)"/><rect x="${GUT}" y="${r3(YTOP)}" width="${W - GUT}" height="${r3(YBOT - YTOP)}" fill="#fff"/></mask></defs>`
    + `<g class="l-back">${pick('back', 'st')}</g><g clip-path="url(#${id}-c)" mask="url(#${id}-m)">${mv}</g><g class="gs-mg" clip-path="url(#${id}-g)">${mvM}</g>`
    + `<g class="l-line">${pick('line', 'st')}</g><g class="l-ink">${pick('ink', 'st')}</g><g class="l-text">${pick('text', 'st')}</g><g class="l-text gs-lb">${pick('text', 'nf')}</g><g class="l-top">${pick('top', 'st')}</g></svg>`;
}
const fadeQ = () => { const a = K.motion.ms('REVEAL_OUT'), b = K.motion.ms('SHIFT'); return b > 0 ? Math.min(1, a / b) : 1; };
function shiftFrame(L, p) {
  const sh = st.shift; if (!sh) return; const T = KPX * sdiff(L, sh.B.lref); const D = 360 * KPX;
  for (const t of sh.tiles) t.setAttribute('transform', `translate(0 ${r3(T + +t.dataset.t * D)})`);
  const q = fadeQ(); sh.hs = Math.max(sh.hs, Math.min(1, Math.max(0, (p - (1 - q)) / q))); sh.svg.style.setProperty('--hs', String(sh.hs)); // monotonic across a retarget
  sh.lb = Math.min(sh.lb === undefined ? 1 : sh.lb, Math.max(0, 1 - p / 0.25)); sh.svg.style.setProperty('--lb', String(sh.lb)); // labels out over the first quarter (monotonic)
  sh.gl = Math.min(sh.gl === undefined ? 1 : sh.gl, Math.max(0, 1 - p / 0.1)); sh.svg.style.setProperty('--gl', String(sh.gl)); sh.svg.style.setProperty('--gu', String(1 - sh.gl)); // a split band's two labels give way to its one
  sh.e0 = Math.min(sh.e0 === undefined ? 1 : sh.e0, Math.max(0, 1 - p / 0.08)); for (const e of sh.stops || (sh.stops = [...sh.svg.querySelectorAll('.gs-e0')])) e.setAttribute('stop-opacity', String(sh.e0)); // frame 0 = the rest frame
}
function cancelShift() { const tw = K.motion.active.get(`${ID}:shift`); if (tw) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(`${ID}:shift`); } if (st.shift) { st.lref = REF[st.ref]; st.shift = null; overlayOff(false); } }
function startShift(ref) {
  const el = body(); if (st.pan) { stopPan(); renderStrands({}); }
  if (st.shift) { st.ref = ref; return true; } // a retarget keeps the frame on screen; the tween continues from its value
  if (!el || !st.B || !curSvg(el)) { st.ref = ref; st.lref = REF[ref]; renderStrands({}); scheduleAudit(); return false; }
  finishXf(); const B = st.B; const srcRef = st.ref; st.ref = ref;
  const svg = flightSvg(el, motionSvg(B, ++BUILD_UID));
  st.shift = { B, srcRef, svg, tiles: [...svg.querySelectorAll('.gs-tile')], hs: 0 }; st.shiftDirty = false;
  overlayOff(true); return true;
}
/** Land a SHIFT in flight at once: every verb is interruptible (§1.6), and a scrub, a pan, a zoom or a click applies
    to the landed frame (SCRUB is never tweened). */
function landShiftNow() { if (!st.shift) return; const tw = K.motion.active.get(`${ID}:shift`); if (tw) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(`${ID}:shift`); } landShift(); }
function landShift() {
  const sh = st.shift; if (!sh) return; st.shift = null; st.lref = REF[st.ref];
  // the landing is the cold render (T-MOTION: a ?ref= load draws the same): no label slot is held from before the
  // flight (the flight fades every plot label out by p = 0.25, so a held slot bought nothing)
  st.place.clear(); const el = body(); const B = build(el); const cks = checks(B); setRule(cks, B);
  if (withheld(el, cks)) return;
  attach(el, B, cks, { xfFrom: sh.svg, hs: true }); overlayOff(false); if (st.shiftDirty) { st.shiftDirty = false; dirtyLedger(); }
  scheduleAudit(); announce(`Centred on ${st.ref === 'mesa' ? 'Meṣa 0 degrees' : `the natal ${REF_NAME[st.ref]}`}`);
}
function setRef(ref) {
  const key = `${ID}:shift`; if (ref === st.ref && !st.shift) return;
  const from = st.lref; const re = !!st.shift; const m0 = re ? rateOf(st.shift.tr) : 0; if (!startShift(ref)) { syncControls(); return; } syncControls();
  const target = REF[ref]; const to = from + sdiff(target, from); const hp = re ? hermite(from, m0, to) : null; const sh = st.shift; sh.tr = {};
  K.motion.run(key, 'SHIFT', from, to, (v, p) => { if (st.shift !== sh) return; p = Math.min(1, Math.max(0, p)); if (hp) v = p >= 1 ? to : hp(p); track(sh.tr, v, p); if (p >= 1) { st.lref = target; landShift(); } else { st.lref = v; shiftFrame(v, p); } });
}

/* ---------------------------------------------------------------------------------------------
   Pan to keep the instant visible (SHIFT of x, interruptible): the target window is built once; the scene on screen
   and the target's newly exposed strip are translated together (one <g> each), the gutter held; the landing is the
   target's cold render under the last frame, faded as the SHIFT landing. A jump of a plot width or more cross-fades
   in place. Any window input stops the pan where it is.
   --------------------------------------------------------------------------------------------- */
function withWindow(t0, t1, fn) { const a = st.t0, b = st.t1; st.t0 = t0; st.t1 = t1; try { return fn(); } finally { st.t0 = a; st.t1 = b; } }
/** The pan frame. The window-anchored chrome (data-pc: the start labels, the staff labels, the lane's previous / next
    hints, a zone label from before the window, IST) does not ride: A's copy holds still and fades out over the first
    quarter (REVEAL_OUT), B's arrives with the landing's REVEAL_IN. B's exposed strip never shows a text cut by its
    edge, and the moving text fades over 8 px at the plot's edges (ramped in from frame 0, which equals the rest). */
const isPc = (x) => x.includes(' data-pc="1"');
const spanOf = (x) => { const m = x.match(/<text [^>]*?x="(-?[\d.]+)"[^>]*?data-w="(-?[\d.]+)"/); if (m) return [+m[1], +m[1] + +m[2]]; const r = x.match(/<rect [^>]*?x="(-?[\d.]+)"[^>]*?width="(-?[\d.]+)"/); return r ? [+r[1], +r[1] + +r[2]] : null; };
function panSvg(A, B, dX, uid) {
  const W = A.W, H = A.S.H; const id = `gs-${uid}`; const LS = LAYERS.filter((l) => l !== 'hit');
  const nr = dX > 0 ? [Math.max(GUT, W - dX), W] : [GUT, Math.min(W, GUT - dX)]; // the target's newly exposed strip, in its own x
  const cut = (x) => { const sp = spanOf(x); return !!sp && [nr[0], nr[1]].some((e) => e > GUT + 0.5 && e < W - 0.5 && sp[0] < e + 1 && sp[1] > e - 1); };
  const lay = (S, keep, tm) => LS.map((l) => `<g class="l-${l}"${l === 'text' && tm ? ` mask="url(#${id}-e)"` : ''}>${S.L[l].filter(keep).join('')}</g>`).join('');
  const fe = (8 / (W - GUT)).toFixed(4);
  return `<svg class="inst gs-moving" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" data-inst="${ID}"><defs>${A.S.L.defs.join('')}${B.S.L.defs.join('')}`
    + `<clipPath id="${id}-g" clipPathUnits="userSpaceOnUse"><rect x="0" y="0" width="${GUT}" height="${H}"/></clipPath><clipPath id="${id}-p" clipPathUnits="userSpaceOnUse"><rect x="${GUT}" y="0" width="${W - GUT}" height="${H}"/></clipPath>`
    + `<clipPath id="${id}-n" clipPathUnits="userSpaceOnUse"><rect x="${fx(nr[0])}" y="0" width="${fx(nr[1] - nr[0])}" height="${H}"/></clipPath>`
    + `<linearGradient id="${id}-eg" gradientUnits="userSpaceOnUse" x1="${GUT}" y1="0" x2="${W}" y2="0"><stop class="gs-e0" offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="${fe}" stop-color="#fff"/><stop offset="${(1 - fe).toFixed(4)}" stop-color="#fff"/><stop class="gs-e0" offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>`
    + `<mask id="${id}-e" maskUnits="userSpaceOnUse" x="${GUT}" y="0" width="${W - GUT}" height="${H}"><rect x="${GUT}" y="0" width="${W - GUT}" height="${H}" fill="url(#${id}-eg)"/></mask></defs>`
    + `<g clip-path="url(#${id}-g)">${lay(A.S, (x) => !isPc(x))}</g>`
    + `<g clip-path="url(#${id}-p)"><g class="gs-ps"><g clip-path="url(#${id}-p)">${lay(A.S, (x) => !isPc(x), true)}</g></g><g class="gs-pt"><g clip-path="url(#${id}-n)">${lay(B.S, (x) => !isPc(x) && !cut(x), true)}</g></g></g>`
    + `<g class="gs-pc">${lay(A.S, isPc)}</g></svg>`;
}
/** A retarget continues with the motion's velocity (§1.6): a cubic Hermite from the current value and rate to the
    target, at rest there; the rate is clamped toward the target (no overshoot, no second start from rest). Its
    callers clamp p to [0, 1]: the kit's first frame can give p < 0 (the rAF timestamp precedes the tween's start). */
const hermite = (x0, m0, x1) => { const d = x1 - x0; m0 = d === 0 ? 0 : Math.sign(d) * Math.min(Math.max(0, m0 * Math.sign(d)), 3 * Math.abs(d)); return (p) => { const p2 = p * p, p3 = p2 * p; return (2 * p3 - 3 * p2 + 1) * x0 + (p3 - 2 * p2 + p) * m0 + (-2 * p3 + 3 * p2) * x1; }; };
/** The rate of a value in flight, per unit of progress (both flights are one SHIFT long), from its last two frames. */
const rateOf = (tr) => (tr && tr.p1 > tr.p0 ? (tr.v1 - tr.v0) / (tr.p1 - tr.p0) : 0);
const track = (tr, v, p) => { if (tr.p1 === undefined || p > tr.p1) { tr.p0 = tr.p1 === undefined ? p : tr.p1; tr.v0 = tr.p1 === undefined ? v : tr.v1; } tr.p1 = p; tr.v1 = v; };
/** Where the window goes when the instant leaves [a, b]: two thirds of a window on, so an instant just past the edge
    lands a third of the window in and runs on for two thirds of a window before the next move (a held ⇧→, 30 days a
    step, runs some 24 steps), and the next window is known before it is needed (the idle prebuild has it ready); an
    instant that jumped farther lands a third of the window in from the edge it crossed. Clamped to the coverage. */
function leadT0(jd, a, b) {
  const D = b - a; const t0 = jd > b ? (jd <= b + D / 3 ? a + (2 * D) / 3 : jd - D / 3) : (jd >= a - D / 3 ? a - (2 * D) / 3 : jd - (2 * D) / 3);
  return Math.min(Math.max(t0, C0), C1 - D);
}
function ensureVisible(jd) {
  // in flight, the window that counts is the one the pan flies to: a step that stays inside it changes nothing
  const W0 = st.pan ? st.pan.T1 : [st.t0, st.t1]; if (jd >= W0[0] && jd <= W0[1]) return false;
  const D = W0[1] - W0[0]; const t0 = leadT0(jd, W0[0], W0[1]);
  landShiftNow(); // a SHIFT in flight lands, then the pan flies
  // a pan in flight is retargeted from where it is: the same source scene, its offset carried (no snap back)
  const prev = st.pan; const el = body(); stopPan(); if (!el || !st.B || !curSvg(el)) { st.t0 = t0; st.t1 = t0 + D; dirty('strands'); dirtyLedger(); return true; }
  finishXf(); const A = prev ? prev.A : st.B; const T0 = prev ? prev.T0 : [st.t0, st.t1]; const u0 = prev ? prev.u : 0;
  const T1 = [t0, t0 + D]; const dX = ((t0 - T0[0]) / D) * A.P;
  const B = takePre(el, T1) || (st.place.clear(), withWindow(T1[0], T1[1], () => build(el))); // the landing is the window's cold render (T-MOTION)
  if (Math.abs(dX) >= A.P || K.motion.ms('SHIFT') <= 0) { st.t0 = T1[0]; st.t1 = T1[1]; landPan(B, curSvg(el)); return true; }
  const svg = flightSvg(el, panSvg(A, B, dX, ++BUILD_UID)); const g0 = svg.querySelector('.gs-ps'), g1 = svg.querySelector('.gs-pt');
  g0.setAttribute('transform', `translate(${fx(-u0)} 0)`); g1.setAttribute('transform', `translate(${fx(dX - u0)} 0)`);
  const pn = { A, B, dX, svg, T0, T1, u: u0, tr: {}, dir: Math.sign(t0 - W0[0]) }; st.pan = pn; overlayOff(); const hp = prev ? hermite(u0, rateOf(prev.tr), dX) : null;
  const pcG = svg.querySelector('.gs-pc'); const e0 = [...svg.querySelectorAll('.gs-e0')];
  K.motion.run(`${ID}:pan`, 'SHIFT', u0, dX, (u, p) => { if (st.pan !== pn) return; p = Math.min(1, Math.max(0, p)); if (hp) u = p >= 1 ? dX : hp(p); pn.u = u; track(pn.tr, u, p);
    g0.setAttribute('transform', `translate(${fx(-u)} 0)`); g1.setAttribute('transform', `translate(${fx(dX - u)} 0)`);
    if (pcG) pcG.style.opacity = String(Math.max(0, 1 - p / 0.25)); for (const e of e0) e.setAttribute('stop-opacity', String(Math.max(0, 1 - p / 0.08)));
    if (p >= 1) { st.pan = null; st.t0 = T1[0]; st.t1 = T1[1]; landPan(B, svg); prebuildSoon(pn.dir); } else drawOverlay(); });
  return true;
}
/* The next window a held step pans to (leadT0 from the window on screen, in the direction of the last move), built off
   the input frame: in an idle period after a user's step or a landing (never at load: the page stays idle), never under
   reduced motion (there is no flight to keep smooth), and kept only while nothing it depends on changes (its key). The
   build is the same cold render ensureVisible would make there; the label memory it leaves is the one it is used
   with, and the drawing on screen keeps its own meanwhile. */
const preKey = (T) => [T[0], T[1], st.ref, st.lref, shown().join(), focusId(), st.pins.join(), st.bg, st.sz ? st.sz.join('x') : ''].join('|');
function prebuildSoon(dir) {
  if (!dir || st.view !== 'strands' || K.motion.reduced() || window.__perfRun || !st.B || typeof requestIdleCallback !== 'function') return;
  const D = st.t1 - st.t0; const T = [leadT0(dir > 0 ? st.t1 + 1e-6 : st.t0 - 1e-6, st.t0, st.t1)]; T.push(T[0] + D);
  if (T[0] === st.t0) return; const key = preKey(T); if ((st.pre && st.pre.key === key) || st.preWant === key) return;
  st.preWant = key; if (st.preId) cancelIdleCallback(st.preId);
  st.preId = requestIdleCallback((dl) => { st.preId = 0; st.preWant = null; if (st.shift || st.pan || st.drag || st.scrubbing || st.view !== 'strands' || preKey(T) !== key || (!dl.didTimeout && dl.timeRemaining() < 8)) return;
    const el = body(); if (!el || !curSvg(el)) return; const keep = { place: new Map(st.place), missCtx: st.missCtx, missKeys: st.missKeys, slMemo: st.slMemo };
    st.place.clear(); const B = withWindow(T[0], T[1], () => build(el)); st.pre = { key, B, place: new Map(st.place), missCtx: st.missCtx, missKeys: st.missKeys, slMemo: st.slMemo };
    st.place = keep.place; st.missCtx = keep.missCtx; st.missKeys = keep.missKeys; st.slMemo = keep.slMemo; }, { timeout: 1000 });
}
/** The prebuilt window for T, if it is still what a build there would make now (taken once). */
function takePre(el, T) {
  const p = st.pre; st.pre = null; if (!p || p.key !== preKey(T) || !el) return null;
  st.place = p.place; st.missCtx = p.missCtx; st.missKeys = p.missKeys; st.slMemo = p.slMemo; window.__verify.instruments[ID].prebuiltUsed = (window.__verify.instruments[ID].prebuiltUsed || 0) + 1; return p.B;
}
function landPan(B, from) {
  const el = body(); if (st.panDirty) { st.panDirty = false; B = build(el); } // the selection or a layer changed in flight
  const cks = checks(B); setRule(cks, B);
  if (withheld(el, cks)) return;
  attach(el, B, cks, { xfFrom: from }); overlayOff(false); dirtyLedger(); updateMenu(); scheduleAudit();
}
/** Stop a pan in flight where it is: the window is the frame on screen (the caller renders it). */
function stopPan() { const pn = st.pan; if (!pn) return; const tw = K.motion.active.get(`${ID}:pan`); if (tw) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(`${ID}:pan`); }
  st.pan = null; const D = pn.T0[1] - pn.T0[0]; st.t0 = pn.T0[0] + (pn.u / pn.A.P) * D; st.t1 = st.t0 + D; clampWindow(); overlayOff(false); st.panDirty = false; dirtyLedger(); }

/* ---------------------------------------------------------------------------------------------
   Companion: the transit wheel (natal ring inside, transit ring outside) at the view instant
   --------------------------------------------------------------------------------------------- */
let cakraS = null;
/** One ring's labels in its band. Each label stands on its graha's ray at the band's top tier where it is free; where
    that place is taken (a conjunct graha) it takes the cheapest free place within 15° of its λ inside the band:
    cost = the arc it moves along the ring (at the top tier) + 0.5 × the distance it moves inward, so a cluster stacks
    inward under its ticks before it spreads along the ring (a leader then ties a label off its ray to its tick).
    The band's two clearances are the shipped wheel's (wheel.ts natalRing / transitRing): a natal label's box stands at
    least `floor` from the centre (2 px outside the separator), a transit label's box at most `edge` from it (8 px inside
    the separator), so a natal and a transit label never face each other across the dashed circle as a pair.
    Items are laid out in λ order. A label with no free place there (a stellium in a small wheel: five grahas within
    25° of Mīna in March 2025, in the Strands view's cakra) is packed closer to this ring's other labels: each packer
    box reserves the focused label's pill (SEL_PAD; 1 px above and below) on both sides of every label, though only
    one label wears it, so here two of this ring's texts keep SEL_PAD + 1 apart side by side and 2 px one above the
    other (the pill on either stays 1 px clear of the other's text), while every other obstacle keeps the full margin;
    first inside the band's clearances, then without them (counted: out.tight, out.relaxed). Packing never depends on
    the focus, so selecting never moves a label.
    Where a label still finds no place, the ring is laid out again: in the reverse λ order, then each order with the
    inward step at half the cost (a cluster stacks deeper under its ticks before it spreads along the ring), then each
    order with every label of the ring packed closer from the first (six grahas within 18° of Vṛṣabha in June 2032);
    the first layout that places every label stands, else the one that leaves out the fewest (out.tries: the layouts
    made). Returns id → { r, d } (d: degrees along the ring), or null where nothing in the band is free (drawn at the
    top tier: the overlap audit reports it). busy: boxes already taken (each layout works on its own copy). */
const RING_CAND = new Map();
/** A band's candidate places, cheapest first: cost = the arc moved along the ring (at the top tier) + w × the distance moved inward. */
function ringCands(rTop, rMin, w) { const key = `${rTop}|${rMin}|${w}`;
  if (!RING_CAND.has(key)) { const L = []; for (let r = rTop; r >= rMin; r -= 1) for (let k = -30; k <= 30; k++) { const d = k / 2; L.push([d, r, Math.abs(d) * (Math.PI / 180) * rTop + (rTop - r) * w]); }
    L.sort((p, q) => p[2] - q[2] || Math.abs(p[0]) - Math.abs(q[0])); RING_CAND.set(key, L); }
  return RING_CAND.get(key); }
function ringPlace(S, f, items, rTop, rMin, busy, band = {}) {
  const asc = items.slice().sort((p, q) => mod360(p.lon) - mod360(q.lon)); const desc = asc.slice().reverse(); let best = null; let made = 0;
  // the first is the layout; the others only where it leaves a label out
  const tries = [[asc, 0.5, false], [desc, 0.5, false], [asc, 0.25, false], [desc, 0.25, false], [asc, 0.5, true], [desc, 0.5, true]];
  for (const [order, w, close] of tries) { const o = ringLay(S, f, order, rTop, rMin, busy, band, ringCands(rTop, rMin, w), close); made++; if (!best || o.miss < best.miss) best = o; if (!o.miss) break; }
  best.tries = made; return best;
}
/** One layout of a ring (ringPlace): order, the items in turn; cands, the candidate places; close: every label of the
    ring packed closer from the first (else only a label that finds no place with the full margins). */
function ringLay(S, f, order, rTop, rMin, busy, band, cands, close) {
  const out = new Map(); out.miss = 0; const ownF = [], ownT = []; // this ring's labels: their full packer boxes, their close-packing boxes
  const meet = (b, q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; const TP = (K.SEL_PAD + 1) / 2, TV = 1; // the close-packing pads: SEL_PAD + 1 and 2 px between two texts
  const near = (b) => Math.hypot(Math.max(b[0] - f.cx, 0, f.cx - b[2]), Math.max(b[1] - f.cy, 0, f.cy - b[3]));
  const far = (b) => Math.hypot(Math.max(Math.abs(b[0] - f.cx), Math.abs(b[2] - f.cx)), Math.max(Math.abs(b[1] - f.cy), Math.abs(b[3] - f.cy)));
  const banded = band.floor !== undefined || band.edge !== undefined;
  for (const it of order) { const m = S.measure(it.runs); const hw = m.w / 2 + K.SEL_PAD + 1, hh = (1.22 * m.fs) / 2 + 1.5, ht = (1.22 * m.fs) / 2 + TV; const up = it.rise || 0; let best = null;
    // the boxes this label's candidates can meet (its ±15° sector of the band, grown by its half box): the test skips the rest
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let d = -15; d <= 15; d += 1.5) for (const r of [rTop, (rTop + rMin) / 2, rMin]) { const p = f.pt(it.lon + d, r); if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    const reach = [x0 - hw - 2, y0 - hh - 2, x1 + hw + 2, y1 + hh + 2]; const nearO = busy.filter((q) => meet(q, reach)), nearF = ownF.filter((q) => meet(q, reach)), nearT = ownT.filter((q) => meet(q, reach));
    const boxT = (p) => [p[0] - m.w / 2 - TP, p[1] - ht - up, p[0] + m.w / 2 + TP, p[1] + ht];
    // passes: the full margins (unless close), then this ring's labels packed closer; each inside the band's clearances
    // (measured on the label's em box, the margin of the collision box left out), then without them
    for (const tight of close ? [true] : [false, true]) { for (const clear of banded ? [true, false] : [false]) { for (const [d, r] of cands) { const p = f.pt(it.lon + d, r); const b = [p[0] - hw, p[1] - hh - up, p[0] + hw, p[1] + hh];
          if (nearO.some((q) => meet(b, q))) continue; if (tight ? nearT.some((q) => meet(boxT(p), q)) : nearF.some((q) => meet(b, q))) continue;
          if (clear) { const e = [b[0] + K.SEL_PAD + 1, b[1] + 1.5, b[2] - K.SEL_PAD - 1, b[3] - 1.5]; if ((band.floor !== undefined && near(e) < band.floor) || (band.edge !== undefined && far(e) > band.edge)) continue; }
          best = { r, d, b, p }; break; }
        if (best) { if (tight) out.tight = (out.tight || 0) + 1; if (!clear) out.relaxed = (out.relaxed || 0) + 1; break; } } if (best) break; }
    if (best) { ownF.push(best.b); ownT.push(boxT(best.p)); } else out.miss++; out.set(it.id, best ? { r: best.r, d: best.d } : null); }
  return out;
}
/** Draw a ring laid out by ringPlace: each label (kit grahaRing, tickless at its place; a label off its ray carries its
    graha's λ back in data-nlon), then each graha's tick on its λ from the ring's outer circle inward (none for the
    tickless: the Lagna has its line, a natal range its two end ticks), broken 1 px clear of every text; a label more
    than 1.5 px along the ring from its tick is tied to it by one straight leader from the tick's inner end. */
function ringDraw(S, f, items, at, rTop, tick, fz, avoid) {
  const placed = [];
  for (const it of items) { const a = at.get(it.id) || { r: rTop, d: 0 };
    const item = { ...it, lon: it.lon + a.d, tickless: true, data: { ...(it.data || {}), ...(it.range || !a.d ? {} : { nlon: String(it.lon) }) } };
    const res = K.ring.grahaRing(S, f, { items: [item], tick, rLab: a.r, focusId: fz, avoid: avoid.concat(placed.map((pl) => grow(pl.t.box, 1))) });
    for (const pl of res.placed) { pl.lon0 = it.lon; pl.src = it; if (it.rise) supMark(S, pl, it, fz); placed.push(pl); } }
  return placed;
}
/** The retrograde marker in the shipped wheel's grammar (NakshatraWheel, wheelMarker at the Transit D1's size class M):
    a superscript after a 1 px lead (MK_LEAD_SUP), at the 10 px floor, so "Sa" + R (or श + व under hi) reads as a name
    and a mark, never one word. Its rise is the shipped one for the labels' script (wheelMarker's deva flag): a Latin R's
    baseline 1.7 px over the abbreviation's (WHEEL_SUP_RISE); a Devanagari व raised until its headline stands
    DEVA_MARK_CLEAR (2 px) over the name's (devaMarkRise: 2 px with both at 10 px. At the Latin 1.7 the app's retrograde
    Śani still read as the word शव: U2-w2c-1, chartScene superscriptMarks). The kit sets the run on the baseline; this
    raises it (dy) and grows the label's planned box (and its selection pill) by the raised run's box, so the plan still
    equals what getBBox reads. */
const WHEEL_SUP_RISE = 1.7, DEVA_HEADLINE = 0.632, DEVA_MARK_CLEAR = 2, SUP_LEAD = 1; // wheel.ts (Noto Sans Devanagari's headline: 0.632 em)
const devaMarkRise = (markPx, namePx) => Math.max(WHEEL_SUP_RISE, DEVA_MARK_CLEAR - DEVA_HEADLINE * (markPx - namePx));
const SUP_RISE = LBL.hi ? devaMarkRise(10, 10) : WHEEL_SUP_RISE; // both rings set the name and the mark at 10 px
function supMark(S, pl, it, fz) {
  const T = S.L.text; const i = T.length - 1; const tag = `<tspan class="mk" dx="${SUP_LEAD}">`; if (typeof T[i] !== 'string' || T[i].indexOf(tag) < 0) { window.__errors.push(`instrument ${CID}: ${it.id}'s marker run is not where the ring set it`); return; }
  T[i] = T[i].replace(tag, `<tspan class="mk" dx="${SUP_LEAD}" dy="${-SUP_RISE}">`);
  const mk = it.runs[it.runs.length - 1]; const z = 10; const r = DEVA.test(mk[0]) ? inkRunP(mk[0], mk[1]) : [0, -0.969 * z, 0, 0.242 * z];
  const b = pl.t.box; const top = Math.min(b[1], pl.t.base - SUP_RISE + r[1]); const bot = Math.max(b[3], pl.t.base - SUP_RISE + r[3]); const d0 = b[1] - top, d1 = bot - b[3]; b[1] = top; b[3] = bot;
  if (it.id === fz && (d0 || d1)) { const F = S.L.fill; for (let k = F.length - 1; k >= 0; k--) { const x = F[k]; if (typeof x === 'string' && x.includes('class="pill"') && x.includes(`data-id="${it.id}"`)) {
      // the pill's box is the kit's (its em box grown by SEL_PAD and 1 px): its registered outline follows it
      const kb = S.ink[S.ink.length - 1]; kb[1] -= d0; kb[3] += d1; const sk = +(/ data-k="(\d+)"/.exec(x) || [])[1];
      F[k] = x.replace(/ y="(-?[\d.]+)"/, ` y="${r3(kb[1])}"`).replace(/ height="(-?[\d.]+)"/, ` height="${r3(kb[3] - kb[1])}"`);
      if (S.strokes[sk]) S.strokes[sk].segs = [[kb[0], kb[1], kb[2], kb[1]], [kb[2], kb[1], kb[2], kb[3]], [kb[2], kb[3], kb[0], kb[3]], [kb[0], kb[3], kb[0], kb[1]]]; else window.__errors.push(`instrument ${CID}: ${it.id}'s selection pill has no registered outline`);
      break; } } }
}
function ringStrokes(S, f, placed, tick) {
  const bx = S.boxes(1);
  for (const pl of placed) { const it = pl.src; if (it.range) continue; const p0 = f.pt(it.lon, tick[0]);
    if (!it.tickless) { S.broken('ink', f.pt(it.lon, tick[1]), p0, bx, 'tk rv', ` data-lon="${r3(it.lon)}" data-fr="sky" data-id="${it.id}"`); S.count('grahaTicks'); }
    if (Math.abs(sdiff(pl.shownLon, it.lon)) * (Math.PI / 180) * tick[0] <= 1.5) continue;
    const cl = clipT(p0, pl.p, grow(pl.t.box, 1.5)); if (cl && cl[0] > 0) S.broken('ink', p0, [p0[0] + (pl.p[0] - p0[0]) * cl[0], p0[1] + (pl.p[1] - p0[1]) * cl[0]], placed.filter((q) => q !== pl).map((q) => grow(q.t.box, 1)), 'ld rv', ` data-id="${it.id}"`); }
}
/** The cakra mount's size, cached (a ResizeObserver refreshes it): a scrub step never reads layout to learn it. A mount
    from the kit (o.cold: after layout, or a size change) measures it afresh. */
function cakraSize(el, cold) {
  if (!cold && st.ckSz && st.ckSzEl === el && st.ckSz[0] > 0 && st.ckSz[1] > 0) return st.ckSz;
  if (!st.ckRo && typeof ResizeObserver !== 'undefined') st.ckRo = new ResizeObserver(() => { const m = st.ckSzEl; st.ckSz = m && m.clientWidth > 0 && m.clientHeight > 0 ? [m.clientWidth, m.clientHeight] : null; });
  if (st.ckRo && st.ckSzEl !== el) { st.ckRo.disconnect(); st.ckRo.observe(el); }
  st.ckSz = [el.clientWidth, el.clientHeight]; st.ckSzEl = el; return st.ckSz;
}
/** The cakra's static scene (the bezel, the natal ring and its strokes, the natal ranges, the Lagna line), built once per
    size, chart style, label mode and focus and kept as a snapshot: each instant's scene is a copy of it plus the transit
    ring. The audit reads that whole scene (cakraS), exactly as a cold build would make it. */
function cakraBase(W, H) {
  const ws = K.frame.wheelSetting(c); const orient = TK ? ws.orientation : 'aries-top'; // a Lagna-east wheel needs a Lagna: with the birth time unknown it is Meṣa-top
  const fz = focusId(); const key = `${W}x${H}|${orient}|${ws.direction}|${LANG || ''}|${fz}`; if (st.ckBase && st.ckBase.key === key) return st.ckBase;
  const Rb = Math.floor(Math.min(W, H) / 2 - 1); const cx = W / 2, cy = H / 2; // the bezel's 1 px rim inside the mount
  const S = new K.Scene(CID, W, H);
  const f = S.frame(K.frame.circle('sky', { cx, cy, orientation: orient, direction: ws.direction, asc: TK ? G.natal.lagnaLon : 0, name: 'sky' }));
  const bz = K.ring.bezel(S, f, { Rb, lagnaSign: TK ? G.natal.lagnaSign : undefined });
  // the shipped Nakṣatra cakra's rings (NakshatraWheel): the natal ring in a band under the bezel (the Lagna and the
  // nine, 600), the transits inside the dashed separator (500, text-2); each ring's ticks point inward from its outer
  // circle. Unknown birth time: a natal graha whose longitude moves 1′ or more over the birth date (ARCS: the Candra,
  // and any graha whose sign, nakṣatra or pāda the day leaves undetermined) is drawn as its day range, an arc between
  // two end ticks with its label at the middle and no single λ (T-STATE)
  const nTick = [bz.rN - 7, bz.rN], sepR = bz.rN - 46, tTick = [sepR - 7, sepR - 1]; // ring text 10 px, as the shipped wheel's
  // the Lagna line, as the shipped wheel draws it (wheel.ts: from lagnaInner 52 to nakInner 135, of signOuter 190)
  const lgR0 = Rb * (52 / 190), lgR1 = bz.rN;
  const nIds = (TK ? ['As'] : []).concat(PLANETS); const nItems = nIds.map((id) => { if (id === 'As') return { id, lon: G.natal.lagnaLon, cls: 'gk as', tickless: true, runs: [[GL(id), '600 10px Inter']], data: { nsign: G.natal.lagnaSign }, title: `${GR.As.iast} (natal) ${fSign(G.natal.lagnaSign, G.natal.lagnaLon)}` };
    const p = c.bodies[id]; const u = ARCS[id];
    if (u) { const sg = u.sign ? 'its sign undetermined' : `in ${SIGNS[p.sign].iast}${u.nak ? ', its nakṣatra undetermined' : u.pada ? ', its pāda undetermined' : ', its sign, nakṣatra and pāda the same all day'}`;
      return { id, lon: u.mid, cls: 'gk rg', tickless: true, runs: [[GL(id), '600 10px Inter']], data: { nsign: u.sign ? (u.signs || []).join('|') : p.sign, rlon: u.lonKey }, range: u,
        title: `${GR[id].iast} (natal): the birth time is unknown; over the birth date ${J.dms(u.lo)} to ${J.dms(u.hi)} (${J.dmIn(u.span)}), ${sg}${u.derived ? ' (Ketu: Rāhu’s range + 180°)' : ''}` }; }
    const nR = p.retrograde && !(isNode(id) && MEAN); // the shipped wheel's natal ring writes it as the transit ring does (showsRetro)
    return { id, lon: p.lon, cls: 'gk', runs: nR ? [[GL(id), '600 10px Inter'], [MKR.R, '600 10px Inter', 'mk', SUP_LEAD]] : [[GL(id), '600 10px Inter']], rise: nR ? SUP_RISE : 0, data: { nsign: p.sign },
      title: `${GR[id].iast} (natal) ${SIGNS[p.sign].abbr} ${J.dmIn(p.degInSign)}${nR ? ' · retrograde' : ''}${TK ? '' : ' (it moves under 1′ over the birth date)'}` }; });
  // the Lagna line is an obstacle to both rings' labels (3 px off it), as in the shipped wheel
  const busy = bz.ring.map((q) => grow(q.box, 1)); if (TK) for (let r = lgR0; r <= lgR1 + 3; r += 3) { const p = f.pt(G.natal.lagnaLon, r); busy.push([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3]); }
  const avoid = bz.ring.map((q) => grow(q.box, 1));
  const natAt = ringPlace(S, f, nItems, bz.rN - 17, bz.rN - 40, busy.slice(), { floor: sepR + 2 });
  const nat = ringDraw(S, f, nItems, natAt, bz.rN - 17, nTick, fz, avoid);
  ringStrokes(S, f, nat, [nTick[0], nTick[1]]);
  // a natal range: the arc at the tick band's middle and its two end ticks (each on its λ: T-ANG), broken around text
  for (const pl of nat) { const u = pl.it.range; if (!u) continue; const bx = S.boxes(1);
    for (const v of [u.lo, u.hi]) S.broken('ink', f.pt(v, nTick[1]), f.pt(v, nTick[0]), bx, 'tk rg rv', ` data-lon="${r3(v)}" data-fr="sky" data-id="${pl.it.id}"`);
    const v0 = u.lo, v1 = v0 + u.span; const n = Math.max(2, Math.ceil(u.span * 2)); const arc = [];
    for (let i = 0; i <= n; i++) arc.push(f.pt(v0 + ((v1 - v0) * i) / n, (nTick[0] + nTick[1]) / 2)); pathOut(S, 'ink', polyBreak(arc, bx), 'rg-a rv', ` data-id="${pl.it.id}"`);
    // a label the layout moved off its range is tied back by a leader from the range's nearest point
    const d = mod360(pl.shownLon - v0); const at = d <= u.span ? pl.shownLon : d - u.span < 360 - d ? v1 : v0;
    if (Math.abs(sdiff(pl.shownLon, at)) * (Math.PI / 180) * nTick[0] > 1.5) { const p0 = f.pt(at, nTick[0]); const ob = grow(pl.t.box, 1.5); const cl = clipT(p0, pl.p, ob);
      if (cl && cl[0] > 0) { const end = [p0[0] + (pl.p[0] - p0[0]) * cl[0], p0[1] + (pl.p[1] - p0[1]) * cl[0]]; S.broken('ink', p0, end, nat.filter((q) => q !== pl).map((q) => grow(q.t.box, 1)), 'ld rv', ` data-id="${pl.it.id}"`); } } }
  // the shipped line, broken 1 px clear of every text (no transit label comes within 3 px of it: busy)
  if (TK) K.ring.lagnaLine(S, f, { lon: G.natal.lagnaLon, r0: lgR0, r1: lgR1 });
  fixLon(S, Object.keys(S.L));
  const snap = { L: Object.fromEntries(Object.entries(S.L).map(([k, v]) => [k, v.slice()])), strokes: S.strokes.slice(), texts: S.texts.slice(), ink: S.ink.slice(), hits: S.hits.slice(), counts: { ...S.counts }, small: [...S.small] };
  st.ckBase = { key, W, H, f, bz, sepR, tTick, busy, avoid, nat, orient, snap, natRelaxed: natAt.relaxed || 0, natTight: natAt.tight || 0, natTries: natAt.tries, fz };
  return st.ckBase;
}
/** The R / C marker is the label's size (10 px, the text floor: the shipped 9 px suffix raised to the cap line would
    fall under it), so it stands on the label's baseline. A label off its ray gets its graha's λ back (data-nlon); then a
    transit label's longitude is data-tlon (data-lon on a [data-id] label is the natal value the gate's unknown-time audit
    reads); a natal range label's data-lon is its range "lo..hi" (never one λ). */
function fixLon(S, layers, from = {}) {
  for (const l of layers) { const A = S.L[l]; for (let i = from[l] || 0; i < A.length; i++) { const x = A[i]; if (typeof x !== 'string' || !x.includes('class="gk')) continue;
    A[i] = x.replace(/(<text class="gk[^"]*"[^>]*?) data-lon="[^"]*"([^>]*?) data-nlon="([^"]*)"/g, '$1 data-lon="$3"$2')
      .replace(/(<text class="gk tr rv"[^>]*?) data-lon="/g, '$1 data-tlon="').replace(/(<text class="gk rg rv"[^>]*?) data-lon="[^"]*"([^>]*?) data-rlon="([^"]*)"/g, '$1 data-lon="$3"$2'); } }
}
/** The layers that carry the transit ring (its labels and the focused one's pill, ticks, leaders, the separator broken
    around them, its targets): in the drawing each layer's transit marks are one group (g.ck-d) after its natal and
    bezel marks, so a new instant rewrites those groups alone. */
const CK_DYN = ['fill', 'line', 'ink', 'text', 'hit'];
const CK_OPEN = (l) => `<g class="ck-d" data-l="${l}">`;
function renderCakra(o = {}) {
  const el = document.querySelector(`[data-mount="${CID}"]`); if (!el || !K.card.open(CID)) return; const [cw, chh] = cakraSize(el, !!o.cold); if (!cw) return;
  const W = Math.floor(cw), H = Math.floor(chh); const B0 = cakraBase(W, H); const { f, bz, sepR, tTick, busy, avoid, nat, fz } = B0; const sn = B0.snap;
  // the instant's scene: a copy of the static snapshot (its records shared: they are never changed after placing)
  const S = new K.Scene(CID, W, H); S.frame(f); for (const k of Object.keys(sn.L)) S.L[k] = sn.L[k].slice();
  S.strokes = sn.strokes.slice(); S.texts = sn.texts.slice(); S.ink = sn.ink.slice(); S.hits = sn.hits.slice(); S.counts = { ...sn.counts }; S.small = new Set(sn.small);
  const t = K.bus.instantJd(); const rows = rowsAt(t); const cx = W / 2, cy = H / 2;
  // the retrograde marker only, as the shipped wheel writes it (NakshatraWheel mkOf: no combust marker on the wheel; the
  // gocara table's R/C column carries both), a superscript (supMark); the title names both states
  const tItems = rows.map((r) => { const g = r.body; const rR = r.R && !(isNode(g) && MEAN);
    return { id: g, lon: r.lon, cls: 'gk tr', runs: rR ? [[GL(g), '500 10px Inter'], [MKR.R, '600 10px Inter', 'mk', SUP_LEAD]] : [[GL(g), '500 10px Inter']], rise: rR ? SUP_RISE : 0, data: { tsign: r.sign },
      title: `${GR[g].iast} (transit) ${SIGNS[r.sign].abbr} ${J.dmIn(r.deg)} · ${NAKS[r.q >> 2]} ${(r.q & 3) + 1} · ${ord(r.hM)} from Candra${rR || r.C ? ` · ${[rR && 'retrograde', r.C && 'combust'].filter(Boolean).join(', ')}` : ''} at ${fDT(t)} IST` }; });
  // the transit ring (instant-dependent): every mark from here on goes in its layer's g.ck-d
  const n0 = Object.fromEntries(Object.keys(S.L).map((l) => [l, S.L[l].length]));
  const tBusy = busy.concat(nat.map((pl) => grow(pl.t.box, 1)));
  const tAt = ringPlace(S, f, tItems, sepR - 15, 14, tBusy, { edge: sepR - 8 }); st.ckRelaxed = { natal: B0.natRelaxed, transit: tAt.relaxed || 0, natalTight: B0.natTight, transitTight: tAt.tight || 0, natalTries: B0.natTries, transitTries: tAt.tries };
  const tr = ringDraw(S, f, tItems, tAt, sepR - 15, tTick, fz, avoid.concat(nat.map((pl) => grow(pl.t.box, 1))));
  { const pts = []; for (let i = 0; i <= 360; i++) { const a = (i * Math.PI) / 180; pts.push([cx + sepR * Math.cos(a), cy + sepR * Math.sin(a)]); } pathOut(S, 'line', polyBreak(pts, S.boxes(1.5)), 'sep-c'); }
  ringStrokes(S, f, tr, [tTick[0], tTick[1]]);
  for (const pl of tr) S.hit(pl.t.box, ` data-hit="graha" data-gid="${pl.it.id}" role="button" tabindex="0" aria-pressed="${pl.it.id === fz}" aria-label="${esc(`${GR[pl.it.id].iast} (${GR[pl.it.id].en}), transit, ${SIGNS[rows.find((q) => q.body === pl.it.id).sign].en}`)}"`);
  for (const l of Object.keys(S.L)) if (!CK_DYN.includes(l) && S.L[l].length > n0[l]) window.__errors.push(`instrument ${CID}: a transit mark in the ${l} layer, outside the transit groups`);
  fixLon(S, CK_DYN, n0);
  for (const l of CK_DYN) { const dyn = S.L[l].splice(n0[l]); if (l !== 'hit' && dyn.some((x) => x.includes('tabindex='))) window.__errors.push(`instrument ${CID}: a transit target outside the hit layer`); S.L[l].push(CK_OPEN(l), ...dyn, '</g>'); }
  const fs = focusSel(el); // keyboard focus on a transit label survives the redraw (an instant step redraws the wheel)
  const label = `Nakṣatra cakra at ${spDT(t)}: natal grahas on the outer ring, transits inside the dashed ring, sidereal ${K.frame.ORIENT_CAP[B0.orient]}`;
  const full = S.svg({ label, describedby: true }); cakraS = S;
  // a new instant: when everything outside the transit groups is what is on screen, only those groups are rewritten
  // (the DOM is the same as parsing `full`: the static string is compared, never assumed); else the whole drawing
  const dynOf = {}; let stat = full.replace(` aria-label="${esc(label)}"`, ' aria-label=""');
  for (const l of CK_DYN) { const i = stat.indexOf(CK_OPEN(l)) + CK_OPEN(l).length; const L = S.L[l]; const k = L.indexOf(CK_OPEN(l));
    const raw = L.slice(k + 1, L.length - 1).join(''); const at = l === 'hit' ? stat.lastIndexOf('</g></g></svg>') : i + raw.length; // the hit layer is the last (its targets' tabindex the kit's roving stop)
    if (l !== 'hit' && stat.slice(i, at) !== raw) window.__errors.push(`instrument ${CID}: the ${l} layer's transit group is not where the drawing has it`);
    dynOf[l] = stat.slice(i, at); stat = stat.slice(0, i) + stat.slice(at); }
  const sv = el.querySelector(':scope > svg.inst');
  if (!o.cold && sv && st.ckStat === stat && st.ckDyn) { sv.setAttribute('aria-label', label); for (const l of CK_DYN) if (st.ckDyn[l] !== dynOf[l]) { const g = sv.querySelector(`g.ck-d[data-l="${l}"]`); if (g) g.innerHTML = dynOf[l]; } st.ckFast = (st.ckFast || 0) + 1; }
  else { el.innerHTML = full; st.ckCold = (st.ckCold || 0) + 1; }
  st.ckStat = stat; st.ckDyn = dynOf;
  if (fs) { const tg = el.querySelector(fs); if (tg && document.activeElement !== tg) tg.focus({ preventScroll: true }); }
  st.cakraLab = { nat: nat.map((pl) => ({ id: pl.it.id, lon: pl.it.range ? null : pl.lon0, range: pl.it.range || null, shown: pl.shownLon })), tr: tr.map((pl) => ({ id: pl.it.id, lon: pl.lon0, shown: pl.shownLon })) };
  K.companion.applyReveal(); cakraCaption(t); if (o.defer) spokenSoon(); else { st.spStale = false; K.a11y.set(CID, cakraSpoken(t, rows)); } cakraRule(rows, !!o.cold);
  if (o.audit) auditCakra();
}
/** The card caption names the instant the transit ring shows (the wheel's centre stays empty for the natal labels). */
function cakraCaption(t) {
  const cap = document.querySelector(`.icard[data-inst="${CID}"] .ic-h .h-note`); if (!cap) return;
  const html = `natal outside · transits inside · ${K.bus.state.instant === 'now' ? `now, ${fD(t)}` : fD(t)}`; if (cap.dataset.full === html) return;
  // a date has one width under tabular figures: the kit's fit (how many trailing parts step into the title) depends on
  // the caption's form and its box alone, so a new date at the same form and width is written without measuring (a
  // ResizeObserver forgets the fit when the box changes); fitCaption's own markup and title, exactly
  const form = html.replace(/[0-9]/g, '0'); const F0 = st.capFit;
  if (F0 && F0.el === cap && F0.form === form) { const parts = html.split(/\s·\s/); cap.dataset.full = html; cap.innerHTML = parts.slice(0, F0.n).join(' · ');
    if (F0.n < parts.length) cap.title = html.replace(/\s+/g, ' ').trim(); else cap.removeAttribute('title'); return; }
  cap.dataset.full = html; const dropped = K.rule.fitCaption(cap); st.capFit = { el: cap, form, n: html.split(/\s·\s/).length - dropped };
  if (st.capRo !== cap && typeof ResizeObserver !== 'undefined') { st.capRo = cap; new ResizeObserver(() => { st.capFit = null; }).observe(cap); }
}
/** The cakra's spoken list (= Copy as text): the instant, each transit (sign, degree, nakṣatra and pāda, house from the
    Candra, R / C), each natal graha (or its day range, unknown time). */
function cakraSpoken(t, rows) {
  const out = [`Nakṣatra cakra at ${spDT(t)}: the natal grahas on the outer ring, the transit grahas inside the dashed ring, sidereal, the zodiac turning as the ${K.frame.chartStyle()} chart does.`];
  for (const r of rows) out.push(`${GR[r.body].en} (transit) in ${SIGNS[r.sign].en} ${J.dmIn(r.deg)}, ${NAKS[r.q >> 2]} pāda ${(r.q & 3) + 1}, house ${r.hM} from the natal Moon${r.R && !(isNode(r.body) && MEAN) ? ', retrograde' : ''}${r.C ? ', combust' : ''}.`);
  if (TK) out.push(`Lagna (natal) in ${SIGNS[G.natal.lagnaSign].en} ${J.dmIn(degIn(G.natal.lagnaLon, G.natal.lagnaSign))}.`);
  for (const id of PLANETS) { const p = c.bodies[id]; const u = ARCS[id];
    out.push(u ? `${GR[id].en} (natal): the birth time is unknown; over the birth date from ${SIGNS[mod360(u.lo) / 30 | 0].en} ${J.dmIn(mod360(u.lo) % 30)} to ${SIGNS[mod360(u.hi) / 30 | 0].en} ${J.dmIn(mod360(u.hi) % 30)}.` : `${GR[id].en} (natal) in ${SIGNS[p.sign].en} ${J.dmIn(p.degInSign)}.`); }
  return out;
}
/** The cakra's rule line: the frame (sidereal, the chart style's turning), the source of the facts, checks (the rings are
    the caption's). Fitted when its width or a check changes: the width is the one its ResizeObserver last measured
    (cold: measured now), so a new instant never reads layout here. A face that loads late fits it again only if it no
    longer fits (refit, at boot). document.fonts.status is not in the key: it can still read 'loading' at ready with
    every face loaded (it settles a task later), and the first observation of the ResizeObserver then rewrote a line
    that fitted (T-IDLE: a mutation after ready with no input). */
function cakraRule(rows, cold) {
  const el = document.querySelector(`[data-rule="${CID}"]`); if (!el) return; const ws = K.frame.wheelSetting(c); rows = rows || rowsAt(K.bus.instantJd());
  if (cold || st.crW === undefined) st.crW = el.clientWidth;
  const ra = rows.find((r) => r.body === 'Ra'), ke = rows.find((r) => r.body === 'Ke');
  // the frame, by a ladder of 'what' texts: the widest that fits stands
  const oc = K.frame.ORIENT_CAP[TK ? ws.orientation : 'aries-top']; const whats = [`${oc} · ${ws.direction}`, oc];
  const tags = [{ t: `nodes: ${MEAN ? 'mean' : 'true'}`, title: `core.nodes.type = ${MEAN ? 'mean' : 'true'}` }]; const checks = [K.rule.STD.nodes(ra.lon, ke.lon), gocCheck()];
  const key = `${st.crW}|${checks.map((x) => `${x.label}${x.ok}`).join()}`; if (el.dataset.key === key && el.firstChild) return; el.dataset.key = key; // (a collapse empties the line)
  for (const w of whats) { el.innerHTML = K.rule.line({ what: w, source: 'engine positions; gocara rows from the oracle (transits)', tags, checks }); K.rule.fit(el); if (cakraRuleFits(el)) break; }
}
function cakraRuleFits(el) { const w = el.querySelector('.rl-what'); return el.scrollWidth <= el.clientWidth + 1 && (!w || w.scrollWidth <= w.clientWidth + 0.5); }
function auditCakra() {
  const el = document.querySelector(`[data-mount="${CID}"]`); const svg = el && el.querySelector('svg.inst'); if (!svg || !cakraS) return;
  const nRange = Object.keys(ARCS).length; // natal ranges: tickless labels, two end ticks each
  K.audit.instrument(CID, svg, cakraS, { expect: { signSectors: 12, nakSectors: 27, grahaLabels: TK ? 19 : 18, grahaTicks: TK ? 18 : 18 - nRange, ...(TK ? { lagnaLine: 1 } : {}) } });
  const V0 = window.__verify.instruments[CID]; const bad0 = (m) => { V0.problems.push(m); window.__errors.push(`instrument ${CID}: ${m}`); };
  // the retrograde markers are the shipped wheel's: the label script's (markerText: under hi व, never a Latin letter beside
  // a Devanagari token), on both rings, each matching the graha's state (the transit ring's at the instant), and set as
  // its superscript (a 1 px lead; never on the name's baseline, where "शव" reads as a word), raised by the shipped rise
  // for the mark's own script, from the rendered sizes: a Latin mark 1.7 px; a Devanagari mark until its headline stands
  // 2 px over the name's (devaMarkRise; at the Latin 1.7 शव still read as one word)
  { const rows = rowsAt(K.bus.instantJd()); let nMk = 0;
    const sup = (lab, who) => { const mk = lab.querySelector('.mk'); if (!mk) return; nMk++; const mPx = parseFloat(getComputedStyle(mk).fontSize), nPx = parseFloat(getComputedStyle(lab).fontSize);
      const dv = DEVA.test(mk.textContent); const want = dv ? devaMarkRise(mPx, nPx) : WHEEL_SUP_RISE; const dy = +mk.getAttribute('dy');
      if (+mk.getAttribute('dx') !== SUP_LEAD || !(Math.abs(dy + want) <= 1e-6)) bad0(`${who}: its marker is not the shipped superscript (dx ${mk.getAttribute('dx')}, dy ${mk.getAttribute('dy')}; want dx ${SUP_LEAD}, dy ${-want}${dv ? ': a Devanagari mark' : ''})`);
      if (dv && !(-dy + DEVA_HEADLINE * (mPx - nPx) >= DEVA_MARK_CLEAR - 1e-6)) bad0(`${who}: its व's headline stands ${(-dy + DEVA_HEADLINE * (mPx - nPx)).toFixed(2)} px over the name's (at least ${DEVA_MARK_CLEAR})`);
      const b0 = lab.getBBox(); const mb = mk.getBBox ? mk.getBBox() : null; if (mb && !(mb.y + mb.height <= b0.y + b0.height + 1e-3)) bad0(`${who}: its marker hangs below the label`); };
    for (const r of rows) { const lab = svg.querySelector(`text.gk.tr[data-id="${r.body}"]`); if (!lab) continue; const mk = lab.querySelector('.mk'); const got = mk ? mk.textContent : '';
      const want = r.R && !(isNode(r.body) && MEAN) ? MKR.R : ''; if (got !== want) bad0(`transit ${r.body}: marker “${got}”, the state at the instant is “${want}” (labels ${LBL.hi ? 'hi' : 'en'})`); sup(lab, `transit ${r.body}`); }
    for (const id of PLANETS) { const lab = svg.querySelector(`text.gk[data-id="${id}"]:not(.tr)`); if (!lab) continue; const mk = lab.querySelector('.mk'); const got = mk ? mk.textContent : '';
      const want = !ARCS[id] && c.bodies[id].retrograde && !(isNode(id) && MEAN) ? MKR.R : ''; if (got !== want) bad0(`natal ${id}: marker “${got}”, the natal state is “${want}” (labels ${LBL.hi ? 'hi' : 'en'})`); sup(lab, `natal ${id}`); }
    V0.counts.stateMarkers = nMk; }
  // T-STATE: no natal graha the birth date moves by 1′ or more is drawn at one longitude; its range has both end ticks
  for (const id of Object.keys(ARCS)) { const lab = svg.querySelector(`text.gk[data-id="${id}"]:not(.tr)`); if (!lab || !String(lab.dataset.lon || '').includes('..')) bad0(`T-STATE: natal ${id} is drawn at one longitude, its day range ${J.dmIn(ARCS[id].span)}`);
    if (svg.querySelectorAll(`line.tk.rg[data-id="${id}"], path.tk.rg[data-id="${id}"]`).length < 2 && svg.querySelectorAll(`.tk.rg[data-id="${id}"]`).length < 2) bad0(`T-STATE: natal ${id}'s range has no two end ticks`); }
  // labels stay by their own longitude: the angle from each label to its λ (a natal range: to its range's nearest end)
  // is reported per ring, and fails beyond 15° (the band stacks a cluster inward before it spreads along the ring)
  const off = (q) => (q.range ? (() => { const x = mod360(q.shown - q.range.lo); return x <= q.range.span ? 0 : Math.min(x - q.range.span, 360 - x); })() : Math.abs(sdiff(q.shown, q.lon)));
  for (const [ring, k] of [['natal', 'nat'], ['transit', 'tr']]) { let worst = 0; for (const q of (st.cakraLab || {})[k] || []) { const d = off(q); worst = Math.max(worst, d);
    if (d > 15) bad0(`${ring} label ${q.id} sits ${d.toFixed(1)}° along the ring from its longitude`); }
    V0.counts[`${k}LabelOffsetMaxDeg`] = Math.round(worst * 100) / 100; }
  { const rx = st.ckRelaxed || {}; V0.counts.ringRelaxed = (rx.natal || 0) + (rx.transit || 0); V0.counts.ringClosePacked = (rx.natalTight || 0) + (rx.transitTight || 0); V0.counts.ringLayouts = (rx.natalTries || 1) + (rx.transitTries || 1) - 2; } // ringPlace's fallbacks, reported
  if (!TK && svg.querySelector('.lg-l')) window.__errors.push(`instrument ${CID}: a Lagna line is drawn with the birth time unknown`);
  // T-EQ: each transit label's sign = the gocara row's sign (the natal ring's As has no gocara row, so the kit's eq,
  // which walks every labelled text, is replaced by this transit-ring walk); the label's title prints the same sign
  const rows = rowsAt(K.bus.instantJd()); const V = window.__verify.instruments[CID]; let n = 0;
  for (const t of svg.querySelectorAll('text.tr[data-tsign]')) { const r = rows.find((q) => q.body === t.dataset.id); n++;
    if (!r) { window.__errors.push(`instrument ${CID}: T-EQ ${t.dataset.id} has no gocara row`); continue; } if (+t.dataset.tsign !== r.sign) window.__errors.push(`instrument ${CID}: T-EQ ${t.dataset.id}.tsign wheel ${t.dataset.tsign} ≠ table ${r.sign}`);
    if (Math.abs(sdiff(+t.dataset.tlon, r.lon)) > 1e-9) window.__errors.push(`instrument ${CID}: T-EQ ${t.dataset.id}.tlon wheel ${t.dataset.tlon} ≠ gocara row ${r.lon}`);
    const tb = document.querySelector(`#gs-goc tr[data-id="${t.dataset.id}"]`); if (tb && tb.dataset.tsign !== t.dataset.tsign) window.__errors.push(`instrument ${CID}: T-EQ ${t.dataset.id} wheel ${t.dataset.tsign} ≠ gocara table ${tb.dataset.tsign}`); }
  V.eqChecked = n;
}

/* ---------------------------------------------------------------------------------------------
   Traditional companions. The Traditional view (the default, I1) is the shipped Transit view's: the D1 (kit companion
   panel, at 400 px; the Candra lagna chart with the birth time unknown) beside the Nakṣatra Cakra, the gocara panel
   (the shipped columns and wording: Graha · Transit · Nakṣatra · Lagna · Moon · Gocara · BAV · SAV · Kakṣyā · R/C,
   784 px floor, every cell looked up by time; the SAV strip under it) and the Śani panel (Saturn's periods, birth to
   80 years: the timeline and the list, from the generated saturnLife). The
   Strands view's companion is the Ledger (the transit ledger rows in the strands' window). Rule texts come from the
   generated gocaraRules (the oracle's tables, the engine's gochara.ts, the spec's open question), never typed here.
   --------------------------------------------------------------------------------------------- */
const lngA = LANG ? ` lang="${LANG}"` : '';
/** A sign or graha token in the label mode, as HTML (the Ledger's events; the gocara table writes its own). */
const sgH = (s) => `<span${lngA}>${esc(LBL.sign(s))}</span>`; const gH = (g) => `<span${lngA}>${esc(GL(g))}</span>`;
const nodeRuleTitle = () => `Disputed: Rāhu and Ketu take ${GR[NR.role].en === 'Sun' ? 'the Sun' : GR[NR.role].en}’s favourable houses (${NR.houses.join(', ')}${NR.note ? '' : `; ${PD.work} ${PD.favourable}`})${NR.note ? `. ${NR.note}` : ''}. ${NR.note ? `The other reading takes ${GR[NR.altRole].en}’s houses (${NR.altHouses.join(', ')})` : NR.altNote} Setting: Rāhu and Ketu in gocara = ${NR.setting}.`;
const favSrc = (g) => (isNode(g) ? `nodes as ${GR[NR.role].en === 'Sun' ? 'the Sun' : GR[NR.role].en}: houses ${NR.houses.join(', ')}, ${NR.note ? 'no verse located' : `${PD.work} ${PD.favourable}`}; disputed` : `${PD.work} ${PDCH}`);
const UNK_TD = (what) => `<td class="n t3" title="${esc(`${what}: undetermined, the birth time is unknown`)}">—</td>`;
const GT_COLS = [['graha', 96], ['transit', 90], ['nak', 142], ['lagna', 48], ['moon', 48], ['gocara', 160], ['bav', 40], ['sav', 40], ['kakshya', 72], ['rc', 48]]; // the shipped widths (Σ 784)
const GT_W = GT_COLS.reduce((a, [, w]) => a + w, 0); // the gocara table's floor (the shipped .gt min-width, 784)
// the Traditional view's floors, from the shipped transits.css: a panel's padding (12 14), the charts row's tracks
// (minmax(428px, 1fr): the wheel panel's floor), the Śani list's (.sat-tw: below 480 px its cells start to break)
const PANEL_PAD = 14; const CAKRA_W = 428; const SANI_W = 480;
/** The gocara verdict (the shipped wording): "not favourable", "favourable", or "vedha by …"; the Disputed tag on the
    Rāhu and Ketu rows names the node rule in force and the other reading. */
function gocCell(r) {
  const src = favSrc(r.body); let v;
  if (!r.fav) v = `<span class="t3" title="${esc(`House ${r.hM} from the Moon is not among this graha’s favourable houses (${src})`)}">not favourable</span>`;
  else if (r.by.length) v = `<span title="${esc(`Favourable in house ${r.hM} from the Moon (${src}), obstructed from house ${r.vh} by ${r.by.map((q) => GR[q].iast).join(', ')} (${PD.work} ${PD.vedha})`)}"><span class="tag caution">vedha</span> <span class="t3">by</span> ${r.by.map((q) => `<b${lngA}>${esc(GL(q))}</b>`).join(' ')}</span>`;
  else v = `<span class="tag" title="${esc(`Favourable in house ${r.hM} from the Moon (${src})${r.vh ? `; vedha house ${r.vh} is clear` : ''}`)}">favourable</span>`;
  return isNode(r.body) ? `${v}<span class="tag gdisp" title="${esc(nodeRuleTitle())}">Disputed</span>` : v;
}
/** Every gocara cell the coverage can show (the row table holds every row of every instant) fits its column. */
function gocWidthCheck() {
  const tagW = (s) => J.tw(s, '600 10.5px Inter') + 8; let worst = 0, what = '';
  for (const r of G.rows) { let w = !r.fav ? J.tw('not favourable', '400 12px Inter') : r.by.length ? tagW('vedha') + J.tw(' by ', '400 12px Inter') + J.tw(r.by.map(GL).join(' '), '600 12px Inter') : tagW('favourable');
    if (isNode(r.body)) w += 6 + tagW('Disputed'); if (w > worst) { worst = w; what = `${r.body} ${!r.fav ? 'not favourable' : r.by.length ? `vedha by ${r.by.join(' ')}` : 'favourable'}`; } }
  // the R/C cell at its widest (both tags: a retrograde, combust Budha or Śukra), in the last column (6 + 8 px padding)
  const tagWm = (s) => J.tw(s, '600 10.5px Inter, "Noto Sans Devanagari"') + 8; const rcW = tagWm(MKR.R) + 3 + tagWm(MKR.C);
  return { worst, what, room: GT_COLS[5][1] - 12, rcW, rcRoom: GT_COLS[9][1] - 14 };
}
let GOCW = null; let GABW = 0;
/** A kakṣyā lord's point (prastāra), in the tradition's marks: a stroke (rekhā) for a point, a dot (bindu) for none. */
const pmark = (on) => (on ? '<svg class="pmark" width="4" height="12" viewBox="0 0 4 12" role="img" aria-label="a point (rekhā)"><line x1="2" y1="1" x2="2" y2="11" class="rekha"/></svg>'
  : '<svg class="pmark" width="5" height="5" viewBox="0 0 5 5" role="img" aria-label="no point (bindu)"><circle cx="2.5" cy="2.5" r="2.5" class="bindu"/></svg>');
/** The gocara table at the view instant, as parts: the head and, per row, its attributes and its cells (each a full
    <th> / <td>), so a new instant patches only the cells and attributes that changed (gocTable assembles the same). */
function gocParts() {
  const t = K.bus.instantJd(); const rows = rowsAt(t); const fz = focusId();
  const tr = (r) => { const g = r.body; const sel = g === fz; const n = r.q >> 2, pd = (r.q & 3) + 1; const rR = r.R && !(isNode(g) && MEAN);
    const al = `${GR[g].iast}, ${SIGNS[r.sign].en} ${J.dmIn(r.deg)}, ${NAKS[n]} ${pd}, ${r.hL === null ? 'Lagna undetermined' : `house ${r.hL} from Lagna`}, house ${r.hM} from Moon, ${!r.fav ? 'not favourable' : r.by.length ? `vedha by ${r.by.join(' ')}` : 'favourable'}${isNode(g) ? ' (disputed rule)' : ''}, BAV ${!AV ? 'undetermined' : r.bav === null ? 'none' : r.bav}, SAV ${r.sav === null ? 'undetermined' : r.sav}, kakṣyā ${r.k + 1} lord ${r.lord}${rR ? ', retrograde' : ''}${r.C ? ', combust' : ''}`;
    const lord = r.lord === 'As' ? 'the Lagna' : GR[r.lord].iast;
    const attrs = [['class', `${sel ? 'sel' : ''}${g === 'Ra' ? ' divider' : ''}`], ['aria-label', al], ['data-id', g], ['data-tsign', String(r.sign)], ['data-hm', String(r.hM)], ['data-nak', String(n)], ['data-pada', String(pd)], ['data-tbav', r.bav !== null ? String(r.bav) : null], ['aria-selected', sel ? 'true' : null]];
    const cells = [`<th scope="row" title="${esc(`${GR[g].iast} · ${GR[g].en}`)}"><span class="gab"${lngA}>${esc(GL(g))}</span><span class="gname"${LANG ? lngA : ' lang="sa-Latn"'}>${esc(LBL.grahaName(g))}</span></th>`,
      `<td class="n num"><span class="sab" title="${esc(SIGNS[r.sign].iast)}"${lngA}>${esc(LBL.sign(r.sign))}</span> <span class="lon">${J.dmIn(r.deg)}</span></td>`,
      `<td><span${LANG ? lngA : ' lang="sa-Latn"'}>${esc(LBL.nakName(n))}</span> <span class="t3 num">${pd}</span></td>`,
      r.hL === null ? UNK_TD('House from the Lagna') : `<td class="n num">${r.hL}</td>`, `<td class="n num">${r.hM}</td>`, `<td class="gv">${gocCell(r)}</td>`,
      isNode(g) ? `<td class="n"><span class="t3" title="${esc(`${GR[g].en} has no bhinnāṣṭakavarga of its own`)}">—</span></td>` : !AV ? UNK_TD('BAV') : `<td class="n num">${r.bav}</td>`, r.sav === null ? UNK_TD('SAV') : `<td class="n num">${r.sav}</td>`,
      `<td><span title="${esc(`Kakṣyā ${r.k + 1} of 8 (${J.dmIn(r.k * 3.75)}–${J.dmIn((r.k + 1) * 3.75)} of the sign), lord ${lord}${r.bindu === null ? '' : r.bindu ? ': gave a point' : ': gave no point'}`)}"><span class="num">${r.k + 1}</span> <b class="${r.lord === 'As' ? 'as' : ''}"${lngA}>${esc(GL(r.lord))}</b>${r.bindu === null ? '' : pmark(r.bindu > 0)}</span></td>`,
      `<td class="rc">${rR ? `<span class="tag" title="Retrograde (vakrī)"${lngA}>${MKR.R}</span>` : ''}${r.C ? `<span class="tag" title="Combust (asta)"${lngA}>${MKR.C}</span>` : ''}</td>`]; // the Observatory's state tags (J.stateTags)
    return { id: g, attrs, cells }; };
  if (!GABW) GABW = Math.ceil(Math.max(...NINE.map((g) => J.tw(GL(g), '600 12px Inter, "Noto Sans Devanagari"')))) + 6; // the widest abbreviation stop + 6 px (shipped --gab-w)
  const head = `<colgroup>${GT_COLS.map(([k, w]) => `<col class="c-${k}" style="width:${w}px">`).join('')}</colgroup>`
    + `<thead><tr><th scope="col">Graha</th><th scope="col" class="n">Transit</th><th scope="col"><span lang="sa-Latn">Nakṣatra</span></th>`
    + `<th scope="col" class="n" title="${esc(`House of the transit sign counted from the natal Lagna sign${TK ? '' : ' (undetermined: the birth time is unknown)'}`)}">Lagna</th><th scope="col" class="n" title="House of the transit sign counted from the natal Moon sign (gocara)">Moon</th>`
    + `<th scope="col" title="${esc(`Favourable house from the Moon (${PD.work} ${PDCH}; Rāhu and Ketu ${NR.note ? 'as Saturn, no verse located' : `as the Sun, ${PD.favourable}`}, disputed), and the vedha that obstructs it (${PD.vedha})`)}"><span lang="sa-Latn">Gocara</span></th>`
    + `<th scope="col" class="n" title="Natal bhinnāṣṭakavarga points of this graha in the transit sign">BAV</th><th scope="col" class="n" title="Natal sarvāṣṭakavarga of the transit sign">SAV</th>`
    + `<th scope="col" title="The 3°45′ kakṣyā the graha transits, its lord, and whether that lord gave this graha a point in the sign (prastāra): a stroke (rekhā) a point, a dot (bindu) none"><span lang="sa-Latn">Kakṣyā</span></th><th scope="col" title="R retrograde, C combust (the transit's own flags)">R/C</th></tr></thead>`;
  return { label: `Gocara at ${spDT(t)}`, head, rows: rows.map(tr) };
}
const trOpen = (r) => `<tr${r.attrs.map(([k, v]) => (v === null ? '' : k === 'class' ? ` class="${v}" tabindex="-1"` : ` ${k}="${esc(v)}"`)).join('')}>`;
function gocTable(P = gocParts()) {
  return `<table class="ptable gt" id="gs-goc" style="--gab-w:${GABW}px" aria-label="${esc(P.label)}">${P.head}<tbody>${P.rows.map((r) => trOpen(r) + r.cells.join('')).join('')}</tbody></table>`;
}
/** The gocara table follows the instant: where the table on screen has the same head and rows, only the cells and row
    attributes that changed are written (the roving tabindex and the focus stay on their row); else it is drawn anew.
    The result is the markup gocTable gives (the patch writes exactly its cells and attributes). */
function gocPatch(goc) {
  const P = gocParts(); const tb = goc.querySelector('#gs-goc'); const L = st.gocLast;
  if (!tb || !L || L.el !== tb || L.head !== P.head || L.rows.length !== P.rows.length || L.rows.some((r, i) => r.id !== P.rows[i].id)) {
    keepFocus(goc, () => { goc.innerHTML = gocTable(P); }); rove(goc, goc.querySelector('tr[tabindex="0"]')); st.gocLast = { el: goc.querySelector('#gs-goc'), head: P.head, rows: P.rows, label: P.label }; return; }
  if (L.label !== P.label) tb.setAttribute('aria-label', P.label);
  const trs = tb.tBodies[0].rows;
  P.rows.forEach((r, i) => { const o = L.rows[i]; const el = trs[i];
    r.attrs.forEach(([k, v], j) => { if (o.attrs[j][1] === v) return; if (v === null) el.removeAttribute(k); else if (k === 'class') el.className = v; else el.setAttribute(k, v); });
    r.cells.forEach((cs, j) => { if (o.cells[j] !== cs) el.cells[j].outerHTML = cs; }); });
  st.gocLast = { el: tb, head: P.head, rows: P.rows, label: P.label };
}
/* The Śani panel (the shipped Transit view's SaturnPanel, under the gocara panel): Saturn's periods from birth to 80
   years (the shipped ledgerWindow, generated as saturnLife): a timeline of the four zones on one axis of calendar
   years, then the list (Period · From · Until · Status · Detail). Shipped grammar throughout: each raw interval a
   filled bar (Sāḍe Sātī's peak hatched) with its phase (Sāḍe Sātī) or house inside where it fits, each passage framed,
   open where the window cuts it; what has run faded, the running bar outlined in the accent; now the Daśā lanes' pin
   with "now yyyy-mm" over its head; the view instant, when it is not now, a dashed line with its date. Text is 10 px
   (the instruments' floor; the shipped 9.5 px figures are one step up). */
const SL_W = G.saturnLife.window; // { start, end, years }
const ST3 = { AXIS_Y: 10, Y0: 18, ROW_H: 14, GAP: 4, PX: 10, NAME_GAP: 10, IN_PAD: 2, TICK_GAP: 8, IN_BASE: 10.5, CLEAR: 4 };
const SF = { name: '500 10px Inter', lab: '500 10px Inter', cur: '600 10px Inter', now: '600 10px Inter' };
/** One zone's passages that meet the window, each with its raw intervals (the shipped zonePassages / rawsOf). */
function lifePassages(key) {
  const z = G.saturnLife[key]; return z.merged.filter((m) => m.start < SL_W.end && m.end > SL_W.start).map((m) => ({ span: m, raw: z.raw.filter((r) => r.start >= m.start && r.end <= m.end) })); }
/** The houses Saturn holds in a passage, in order of first entry (the shipped passageHouses). */
const passageHouses = (p) => { const out = []; for (const r of p.raw) if (r.house !== null && !out.includes(r.house)) out.push(r.house); return out; };
const passageStatus = (m) => (m.end <= NOW ? 'past' : m.start <= NOW ? 'running' : 'future');
const refWord = (key) => (key === 'kantaka' && SR.kantaka.reference === 'lagna' ? 'Lagna' : 'Moon');
/** The shipped countdown with yearsMonths (display §9.6.3): "in 1y 2m" from one calendar year on, else "in N d". */
function countdownYM(jd) { const c = J.countdown(jd, OFFM); const d = J.calDiff(J.wall(NOW, OFFM), J.wall(jd, OFFM)); return d && d.y >= 1 ? { text: `in ${d.y}y ${d.m}m`, title: c.title } : c; }
const ym = (t) => fD(t).slice(0, 7);
/** The timeline's layout (the shipped layoutSaturnTimeline, its rules and its errors), at width W. */
function saniLayout(W) {
  const errors = []; const L = ST3; const rows0 = ZK4.map((k) => ({ key: k, name: zText(k), lang: zLang(k), nameW: J.tw(zText(k), SF.name), passages: lifePassages(k) }));
  const x0 = Math.ceil(Math.max(...rows0.map((r) => r.nameW)) + L.NAME_GAP); const x1 = W - 1; const span = SL_W.end - SL_W.start;
  const xOf = (jd) => x0 + ((Math.min(SL_W.end, Math.max(SL_W.start, jd)) - SL_W.start) / span) * (x1 - x0);
  const top = L.Y0, bot = L.Y0 + rows0.length * (L.ROW_H + L.GAP) - L.GAP;
  const nx = NOW >= SL_W.start && NOW < SL_W.end ? Math.round(xOf(NOW)) : null; const pin = nx === null ? null : J.nowPin(nx, top, bot);
  const inkBox = (x, y, w) => [x, y - L.PX * 0.74 - 1, x + w, y + 1]; const meets = (a, b, pad = 0) => a[0] < b[2] + pad && b[0] < a[2] + pad && a[1] < b[3] + pad && b[1] < a[3] + pad;
  const rows = rows0.map((r, k) => { const y = L.Y0 + k * (L.ROW_H + L.GAP); const frames = [], bars = [];
    const mkLabel = (qa, qw, text, f, tw, tight) => { const lx = qa + qw / 2; const box = inkBox(lx - tw / 2, y + L.IN_BASE, tw);
      const chip = pin && pin.x1 + 1 > box[0] && pin.x0 - 1 < box[2] ? [box[0] - 1.5, box[1], box[2] + 1.5, box[3]] : null; return { x: lx, text, f, w: tw, box, chip, tight }; };
    for (const p of r.passages) { const a = xOf(p.span.start), b = xOf(p.span.end); const b0 = bars.length;
      frames.push({ x: a, w: Math.max(1, b - a), cutL: p.span.start < SL_W.start, cutR: p.span.end > SL_W.end, past: p.span.end <= NOW });
      for (const q of p.raw) { if (q.end <= SL_W.start || q.start >= SL_W.end) continue; const qa = xOf(q.start); const qw = Math.max(1, xOf(q.end) - qa); const running = q.start <= NOW && NOW < q.end;
        const ra = Math.round(qa); const cur = running ? { x: ra + 0.5, w: Math.max(1, Math.round(qa + qw) - ra - 1) } : null;
        const text = r.key === 'sadeSati' ? (q.phase ? String(q.phase) : '') : q.house !== null ? String(q.house) : ''; const f = running ? SF.cur : SF.lab; const tw = text ? J.tw(text, f) : 0;
        const label = text && qw >= tw + 2 * L.IN_PAD ? mkLabel(qa, qw, text, f, tw, false) : null;
        bars.push({ x: qa, w: qw, phase: q.phase, house: q.house, past: q.end <= NOW, cur, label, text, f, tw, cutL: q.start < SL_W.start, cutR: q.end > SL_W.end, q }); }
      // A passage split by retrograde re-entries can leave no interval wide enough for its house with the padding
      // (Kaṇṭaka 10 of 2027–30 at 1280); its widest interval then carries the figure without the padding, when the
      // figure fits inside it at all (never across a gap, which would hide a re-entry). The `tight` fallback is this
      // page's, not the shipped layoutSaturnTimeline's (which leaves such a passage unnumbered): the house figure is
      // kept with 0.5 px inside its bar instead of IN_PAD (2 px), and the layout audit holds it to that 0.5 px.
      const pb = bars.slice(b0).filter((x) => x.text); if (r.key !== 'sadeSati' && pb.length && !pb.some((x) => x.label)) { const wb = pb.reduce((m, x) => (x.w > m.w ? x : m)); if (wb.w >= wb.tw + 1) wb.label = mkLabel(wb.x, wb.w, wb.text, wb.f, wb.tw, true); } }
    return { ...r, y, frames, bars }; });
  const nowLabel = `now ${ym(NOW)}`; const nowW = J.tw(nowLabel, SF.now); const nowLab = nx === null ? null : { x: Math.min(Math.max(nx, nowW / 2), W - nowW / 2), text: nowLabel, w: nowW };
  const reserved = nowLab ? [[nowLab.x - nowW / 2, nowLab.x + nowW / 2]] : [];
  const y0 = J.wall(SL_W.start, OFFM).y, y1 = J.wall(SL_W.end, OFFM).y; let ticks = [];
  for (const step of [10, 20, 40]) { const cand = [];
    for (let yy = Math.ceil(y0 / step) * step; yy <= y1; yy += step) { const jd = monthStart(yy, 1); if (jd < SL_W.start || jd > SL_W.end) continue; const text = String(yy); const x = xOf(jd); const w = J.tw(text, SF.lab); const lx = x - w / 2;
      cand.push({ x, jd, label: lx >= x0 && lx + w <= x1 ? text : null, lx, w, y1: top - 3 }); }
    const shown = cand.filter((t) => t.label !== null); if (shown.every((t, k) => !shown[k + 1] || t.lx + t.w + L.TICK_GAP <= shown[k + 1].lx) && shown.length >= 2) { ticks = cand; break; } }
  ticks = ticks.map((t) => { const hit = t.label !== null && reserved.some(([a, b]) => t.lx + t.w > a - L.CLEAR && t.lx < b + L.CLEAR); const nearHead = nx !== null && Math.abs(Math.round(t.x) + 0.5 - nx) < J.PIN.head / 2 + L.CLEAR; return { ...t, label: hit ? null : t.label, y1: nearHead ? top : t.y1 }; });
  if (!ticks.some((t) => t.label !== null)) errors.push('no year step fits its labels');
  for (const r of rows) for (const b of r.bars) if (b.label) { const pad = b.label.tight ? 0.5 : L.IN_PAD; if (b.label.x - b.label.w / 2 < b.x + pad - 1e-6 || b.label.x + b.label.w / 2 > b.x + b.w - pad + 1e-6) errors.push(`${r.key}: label ${b.label.text} outside its bar`);
    if (pin && !b.label.chip && pin.x1 + 1 > b.label.box[0] && pin.x0 - 1 < b.label.box[2]) errors.push(`${r.key}: now pin crosses ${b.label.text}`); }
  const axis = [...(nowLab ? [{ s: nowLab.text, box: inkBox(nowLab.x - nowLab.w / 2, L.AXIS_Y, nowLab.w) }] : []), ...ticks.filter((t) => t.label !== null).map((t) => ({ s: t.label, box: inkBox(t.lx, L.AXIS_Y, t.w) }))];
  axis.forEach((a, k) => { if (a.box[0] < -1e-6 || a.box[2] > W + 1e-6 || a.box[1] < 0) errors.push(`axis: ${a.s} leaves the drawing`); for (const b of axis.slice(k + 1)) if (meets(a.box, b.box)) errors.push(`axis: ${a.s} meets ${b.s}`);
    if (nx !== null && meets(a.box, [nx - J.PIN.head / 2, top - J.PIN.over, nx + J.PIN.head / 2, top - J.PIN.over + J.PIN.headH], 3 - 1e-6)) errors.push(`axis: ${a.s} within 3 px of the now pin's head`); });
  return { W, H: bot + J.PIN.over, x0, x1, top, bot, xOf, rows, ticks, nx, pin, nowLab, reserved, errors };
}
const frameD = (f, y) => { const a = Math.round(f.x) + 0.5; const b = Math.max(a + 1, Math.round(f.x + f.w) - 0.5); const t = y + 0.5, u = y + ST3.ROW_H - 0.5; return `M${a} ${t}H${b}${f.cutR ? `M${b} ${u}` : `V${u}`}H${a}${f.cutL ? '' : `V${t}`}`; };
const rimDash = (w, h, cutL, cutR) => { const f = (x) => String(Math.round(x * 1000) / 1000); if (cutL && cutR) return `${f(w)} ${f(h)}`; if (cutL) return `${f(2 * w + h)} ${f(h)}`; if (cutR) return `${f(w)} ${f(h)} ${f(w + h)} 0`; return null; };
const barTitle = (key, b) => `${key === 'sadeSati' && b.phase ? `${PW[b.phase]} (phase ${b.phase}), the ${ord(b.house)} sign from the Moon` : b.house !== null ? `${ord(b.house)} from the ${refWord(key)}` : ''}: ${fD(b.q.start)} to ${fD(b.q.end)}${b.cur ? ', running' : b.past ? ', past' : ''}`;
/** The view instant on the timeline (a dashed line broken round the bar figures, its yyyy-mm where clear of now). */
function saniAt(Lo) {
  const inst = K.bus.instantJd(); if (K.bus.state.instant === 'now' || inst < SL_W.start || inst > SL_W.end) return '';
  const ax = Math.round(Lo.xOf(inst)) + 0.5; if (Lo.nx !== null && Math.abs(ax - Lo.nx) < J.PIN.head / 2 + 2) return '';
  const cuts = Lo.rows.flatMap((r) => r.bars.map((b) => b.label && b.label.box)).filter((b) => b && ax + 0.5 > b[0] - 1 && ax - 0.5 < b[2] + 1).map((b) => [b[1] - 1, b[3] + 1]).sort((a, b) => a[0] - b[0]);
  const pieces = []; let y = Lo.top - 3; for (const [a, b] of cuts) { if (a > y) pieces.push([y, a]); y = Math.max(y, b); } if (y < Lo.bot) pieces.push([y, Lo.bot]);
  const s = ym(inst); const aw = twN(s, SF.lab); const alx = Math.min(Math.max(ax, aw / 2), Lo.W - aw / 2); const free = !Lo.reserved.some(([a, b]) => alx + aw / 2 > a - ST3.CLEAR && alx - aw / 2 < b + ST3.CLEAR);
  const tickHit = Lo.ticks.some((t) => t.label !== null && alx + aw / 2 > t.lx - ST3.CLEAR && alx - aw / 2 < t.lx + t.w + ST3.CLEAR);
  return `<g class="at" data-jd="${inst}"><title>${esc(`The view instant, ${fDT(inst)} IST`)}</title>${pieces.map(([a, b]) => `<line x1="${ax}" x2="${ax}" y1="${r3(a)}" y2="${r3(b)}"/>`).join('')}</g>`
    + (free && !tickHit ? `<text class="at-t" x="${r3(alx)}" y="${ST3.AXIS_Y}" text-anchor="middle">${s}</text>` : '');
}
function saniSvg(W) {
  const Lo = saniLayout(W); st.saniLo = Lo; const hid = 'gs-sh';
  let s = `<defs><pattern id="${hid}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" class="hatch-l"/></pattern><pattern id="${hid}-p" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" class="hatch-l past"/></pattern></defs>`;
  for (const t of Lo.ticks) s += `<line class="grid" x1="${Math.round(t.x) + 0.5}" x2="${Math.round(t.x) + 0.5}" y1="${t.y1}" y2="${Lo.H}"/>${t.label !== null ? `<text class="tick-t" x="${r3(t.lx)}" y="${ST3.AXIS_Y}">${t.label}</text>` : ''}`;
  for (const r of Lo.rows) { s += `<g class="sat-row" data-zone="${r.key}"><text class="lane-n" x="0" y="${r.y + ST3.IN_BASE}" lang="${r.lang}">${esc(r.name)}</text><rect class="lane" x="${Lo.x0}" y="${r.y}" width="${Lo.x1 - Lo.x0}" height="${ST3.ROW_H}"/>`;
    for (const b of r.bars) { const d = rimDash(b.w, ST3.ROW_H - 1, b.cutL, b.cutR); s += `<rect class="raw${b.phase && r.key === 'sadeSati' ? ` p${b.phase}` : ''}${b.past ? ' past' : ''}"${b.phase === 2 && r.key === 'sadeSati' ? ` fill="url(#${hid}${b.past ? '-p' : ''})"` : ''} x="${r3(b.x)}" y="${r.y + 0.5}" width="${r3(b.w)}" height="${ST3.ROW_H - 1}"${d ? ` stroke-dasharray="${d}"` : ''} data-start="${b.q.start}" data-end="${b.q.end}"><title>${esc(barTitle(r.key, b))}</title></rect>`; }
    for (const f of r.frames) s += `<path class="frame${f.past ? ' past' : ''}" d="${frameD(f, r.y)}"/>`;
    for (const b of r.bars) if (b.cur) s += `<rect class="cur-o" x="${b.cur.x}" y="${r.y + 0.5}" width="${b.cur.w}" height="${ST3.ROW_H - 1}" rx="1"/>`;
    s += '</g>'; }
  s += `<g class="sat-at">${saniAt(Lo)}</g>`;
  if (Lo.pin) s += Lo.pin.svg.replace('<path ', `<path data-jd="${NOW}" `).replace('/>', `><title>${esc(`Now, ${fDT(NOW)} IST`)}</title></path>`);
  for (const r of Lo.rows) for (const b of r.bars) { if (!b.label) continue; const p2 = b.phase === 2 && r.key === 'sadeSati'; const c0 = b.label.chip;
    if (p2) { const k = b.label.box; s += `<rect class="in-ko" x="${r3(k[0] - 1.5)}" y="${r3(k[1] - 1)}" width="${r3(k[2] - k[0] + 3)}" height="${r3(k[3] - k[1] + 2)}" rx="1"/>`; } // over the hatch (and the pin's stem)
    else if (c0) s += `<rect class="pin-ko" x="${r3(c0[0])}" y="${r3(c0[1])}" width="${r3(c0[2] - c0[0])}" height="${r3(c0[3] - c0[1])}"/>`;
    s += `<text class="in-t${b.cur ? ' cur' : b.past ? ' past' : ''}" x="${r3(b.label.x)}" y="${r.y + ST3.IN_BASE}" text-anchor="middle">${b.label.text}</text>`; }
  if (Lo.nowLab) s += `<text class="now-t" x="${r3(Lo.nowLab.x)}" y="${ST3.AXIS_Y}" text-anchor="middle">${Lo.nowLab.text}</text>`;
  const al = `Saturn's periods from ${fD(SL_W.start)} (birth) to ${fD(SL_W.end)} on a time line of calendar years: each zone's raw intervals filled (Sāḍe Sātī's by phase, its peak hatched), each passage framed, what has run faded, the running interval outlined, now a pin; the list below gives the dates`;
  return `<svg class="sat-svg" width="${W}" height="${Lo.H}" viewBox="0 0 ${W} ${Lo.H}" role="img" aria-label="${esc(al)}">${s}</svg>`;
}
/** The list (the shipped SaturnList): a tbody per zone, its name over its passages' rows; Status in the Daśā tree's
    grammar; Detail: Sāḍe Sātī's phases with their dates, else the houses from the Moon (or the Lagna). */
function saniTable() {
  const sep = '<span class="sep">·</span>';
  const body = ZK4.map((k) => { const list = lifePassages(k); const nm = `<th scope="row"${list.length > 1 ? ` rowspan="${list.length}"` : ''} lang="${zLang(k)}">${esc(zText(k))}</th>`;
    if (!list.length) return `<tbody data-zone="${k}"><tr data-none="1">${nm}<td colspan="4" class="t3">none in these years</td></tr></tbody>`;
    return `<tbody data-zone="${k}">${list.map((p, i) => { const m = p.span; const sts = passageStatus(m); const hs = passageHouses(p); const cd = sts === 'future' ? countdownYM(m.start) : null;
      const det = k === 'sadeSati' ? m.phases.map((q, j) => `<span class="it">${PW[q.phase]} <span class="num">${fD(q.start)}</span>${j < m.phases.length - 1 ? sep : ''}</span>`).join('') : hs.length ? `${hs.map(ord).join(', ')} from the ${refWord(k)}` : '';
      return `<tr data-pass="${i}" data-start="${m.start}" data-end="${m.end}"${sts === 'past' ? ' class="past"' : sts === 'running' ? ' class="cur"' : ''}>${i === 0 ? nm : ''}`
        + `<td class="num d">${fD(m.start)}${m.openStart ? '<span class="t3"> or earlier</span>' : ''}</td><td class="num d">${fD(m.end)}${m.openEnd ? '<span class="t3"> or later</span>' : ''}</td>`
        + `<td class="stc">${sts === 'past' ? '<span class="stt">past</span>' : sts === 'running' ? '<span class="stt run">running</span>' : `<span class="stt num" title="${esc(cd.title)}">${cd.text}</span>`}</td><td class="t3 det">${det}</td></tr>`; }).join('')}</tbody>`; }).join('');
  return `<table class="sat-t" id="gs-sani"><caption class="sr-only">Saturn’s periods from birth to ${SL_W.years} years, with their dates</caption><thead><tr><th scope="col">Period</th><th scope="col">From</th><th scope="col">Until</th><th scope="col">Status</th><th scope="col">Detail</th></tr></thead>${body}</table>`;
}
function renderSani() {
  const box = document.querySelector('.gc-sani'); if (!box) return; const tl = box.querySelector('.sat-tl'); const W = Math.floor(tl ? tl.clientWidth : 0);
  if (!tl || !W) { if (!box.querySelector('table')) box.innerHTML = `<div class="sat-tl"></div><div class="sat-tw">${saniTable()}</div>`; const t2 = box.querySelector('.sat-tl'); if (!t2 || !t2.clientWidth) return; return renderSani(); }
  if (+tl.dataset.w !== W) { tl.innerHTML = saniSvg(W); tl.dataset.w = W; st.saniAtKey = K.bus.state.instant === 'now' ? 'now' : K.bus.instantJd(); } else saniInstant();
}
/** The view instant moved: the timeline's dashed line follows (its group only; the list is the same at any instant). */
function saniInstant() { const g = document.querySelector('.gc-sani .sat-at'); if (!g || !st.saniLo) return; const k = K.bus.state.instant === 'now' ? 'now' : K.bus.instantJd(); if (st.saniAtKey === k) return; st.saniAtKey = k; g.innerHTML = saniAt(st.saniLo); }
/** The Śani panel against the generated data: one row per passage the engine's cycle has in the window (none: the
    "none in these years" row), each with its dates and status; one bar per raw interval; the layout's own rules. */
function auditSani() {
  const box = document.querySelector('.gc-sani'); if (!box) return; const V = window.__verify.instruments[ID] || {}; const err = (m) => window.__errors.push(`Śani panel: ${m}`); let n = 0, bars = 0;
  for (const k of ZK4) { const want = lifePassages(k); const tb = box.querySelector(`tbody[data-zone="${k}"]`); if (!tb) { err(`no ${k} rows`); continue; }
    const rows = [...tb.querySelectorAll('tr[data-pass]')]; n += rows.length; if (rows.length !== want.length) err(`${k}: ${rows.length} rows, ${want.length} passages in the engine's cycle`);
    if (!want.length && !tb.querySelector('tr[data-none]')) err(`${k}: no "none in these years" row`);
    rows.forEach((tr, i) => { const m = want[i] && want[i].span; if (!m || +tr.dataset.start !== m.start || +tr.dataset.end !== m.end) err(`${k} row ${i + 1} differs from the engine's passage`);
      const sts = passageStatus(m || { start: 0, end: 0 }); if ((sts === 'past') !== tr.classList.contains('past') || (sts === 'running') !== tr.classList.contains('cur')) err(`${k} row ${i + 1}: status ${sts} not marked`); });
    const rawN = want.reduce((a, p) => a + p.raw.filter((q) => q.end > SL_W.start && q.start < SL_W.end).length, 0); const drawn = box.querySelectorAll(`.sat-row[data-zone="${k}"] rect.raw`).length; bars += drawn;
    if (box.querySelector('.sat-svg') && drawn !== rawN) err(`${k}: ${drawn} bars, ${rawN} raw intervals in the window`); }
  if (st.saniLo) for (const e of st.saniLo.errors) err(e);
  V.sani = { rows: n, bars, window: [fD(SL_W.start), fD(SL_W.end)] };
}
function ledgerRows() {
  const SH = shown(); const rows = [];
  for (const g of SH) { const s0 = signAt(g, st.t0); rows.push({ id: `i:${g}`, t: st.t0, g, what: `in ${SIGNS[s0].abbr} at the window start`, html: `in ${sgH(s0)} at the window start`, bav: bavOf(g, s0), init: true }); }
  for (const e of EV) { if (!SH.includes(e.body) || e.jdUt <= st.t0 || e.jdUt >= st.t1) continue; const g = e.body;
    if (e.kind === 'sign') rows.push({ id: `x:${g}:${e.jdUt}`, t: e.jdUt, g, what: `enters ${SIGNS[e.to].abbr}${e.motion === 'retrograde' && !isNode(g) ? ' (vakra)' : ''}`, html: `enters ${sgH(e.to)}${e.motion === 'retrograde' && !isNode(g) ? ' (vakra)' : ''}`, bav: isNode(g) || !AV ? null : G.bav[g][e.to] });
    else rows.push({ id: `s:${g}:${e.jdUt}`, t: e.jdUt, g, what: `${e.station === 'retrograde' ? 'R' : 'D'} station · ${fSign(signAt(g, e.jdUt), e.lon)}`, html: `${e.station === 'retrograde' ? 'R' : 'D'} station · ${sgH(signAt(g, e.jdUt))} ${J.dmIn(degIn(e.lon, signAt(g, e.jdUt)))}`, bav: null }); }
  for (const ct of G.contacts) if (SH.includes(ct.body) && ct.jdUt > st.t0 && ct.jdUt < st.t1) rows.push({ id: `c:${ct.body}:${ct.point}:${ct.jdUt}`, t: ct.jdUt, g: ct.body, what: `crosses ${ct.edge ? `natal Mo range, ${ct.edge === 'lo' ? 'lower' : 'upper'} edge` : `natal ${ct.point}`} · pass ${ct.pass}`, html: `crosses ${ct.edge ? `${gH('Mo')} range, ${ct.edge === 'lo' ? 'lower' : 'upper'} edge` : `natal ${gH(ct.point)}`} · pass ${ct.pass}`, bav: null });
  for (const [key, name] of ZONES) G.saturn[key].merged.forEach((m, i) => { if (m.end <= st.t0 || m.start >= st.t1) return; rows.push({ id: `z:${key}:${i}`, t: m.start, g: 'Sa', what: `${name} to ${fD(m.end)}`, html: `<span lang="${zLang(key)}">${esc(zText(key))}</span> to ${fD(m.end)}`, zone: m }); });
  return rows.sort((a, b) => a.t - b.t || (a.init ? -1 : 0));
}
function ledgerTable() {
  const rows = ledgerRows();
  return `<table class="ptable dense ltable" id="gs-ledger" aria-label="${esc(`Transit ledger ${spDate(st.t0)} to ${spDate(st.t1)}`)}"><colgroup><col style="width:92px"><col style="width:44px"><col><col style="width:44px"></colgroup>`
    + `<thead><tr><th scope="col">Date</th><th scope="col">Graha</th><th scope="col">Event</th><th class="r" scope="col" title="${AV ? 'Own BAV in the entered sign' : 'Own BAV in the entered sign: undetermined, the birth time is unknown'}">BAV</th></tr></thead><tbody>`
    + rows.map((r) => `<tr tabindex="-1" aria-label="${esc(`${r.init ? '' : `${spDate(r.t)}, `}${GR[r.g].iast}, ${r.what}${r.bav === null || r.bav === undefined ? '' : `, own BAV ${r.bav}`}`)}" class="${r.t < NOW && !r.init ? 'past' : ''}" data-id="${esc(r.id)}" data-jd="${r.t}" data-g="${r.g}"${r.bav !== null && r.bav !== undefined ? ` data-bav="${r.bav}"` : ''}${r.zone ? ` data-start="${r.zone.start}" data-end="${r.zone.end}"` : ''}>`
      + `<td class="num">${fD(r.t)}</td><td><span class="gab"${lngA}>${esc(GL(r.g))}</span></td><td>${r.html}</td><td class="r num">${r.bav === null || r.bav === undefined ? '' : r.bav}</td></tr>`).join('')
    + '</tbody></table>';
}
/** Keep keyboard focus across a re-render: the element with the same data-id, else the roving default. */
function keepFocus(container, render) {
  const a = document.activeElement; const had = a && container.contains(a) ? a.dataset.id : null; render();
  if (had) { const n = container.querySelector(`tr[data-id="${CSS.escape(had)}"]`); if (n) { n.tabIndex = 0; n.focus({ preventScroll: true }); } }
}
function rove(container, cur) { const rs = [...container.querySelectorAll('tbody tr')]; if (!rs.length) return; const on = cur && rs.includes(cur) ? cur : rs.find((r) => r.classList.contains('at')) || rs.find((r) => r.classList.contains('sel')) || rs.find((r) => r.classList.contains('cur')) || rs[0]; for (const r of rs) r.tabIndex = r === on ? 0 : -1; }
/** The SAV strip under the gocara table (the shipped SavStrip): per sign its natal SAV and the grahas transiting it at
    the view instant (t and the abbreviation, in longitude order, the chart's transit cue), then the total. With the
    birth time unknown the SAV is undetermined (it counts from the Lagna too): a dash, the reason in the title. */
function savStrip() {
  const rows = rowsAt(K.bus.instantJd()); const tot = AV ? G.sav.reduce((a, b) => a + b, 0) : null; const UND = 'undetermined: the birth time is unknown';
  const cell = (s) => { const here = rows.filter((r) => r.sign === s).sort((a, b) => sdiff(a.lon, 30 * s) - sdiff(b.lon, 30 * s) || NINE.indexOf(a.body) - NINE.indexOf(b.body));
    const ttl = `${SIGNS[s].iast} (${SIGNS[s].en}): SAV ${AV ? G.sav[s] : UND}${here.length ? `; transiting ${here.map((r) => GR[r.body].iast).join(', ')}` : ''}`;
    return `<div role="cell" class="sav-c" data-sign="${s}" data-bodies="${here.map((r) => r.body).join(',')}"${AV ? ` data-sav="${G.sav[s]}"` : ''} title="${esc(ttl)}"><span class="s"${lngA}>${esc(LBL.sign(s))}</span><b class="v num">${AV ? G.sav[s] : '—'}</b><span class="g">${here.map((r) => `t<span${lngA}>${esc(GL(r.body))}</span>`).join(' ')}</span></div>`; };
  return `<div class="sav" role="table" aria-label="${esc(`Natal SAV by sign, ${AV ? `total ${tot}` : UND}, with the transiting grahas`)}"><div role="row" class="sav-r">${SIGNS.map((_, s) => cell(s)).join('')}`
    + `<div role="cell" class="sav-c tot"${AV ? ` data-sav="${tot}"` : ''} title="${esc(`Total SAV ${AV ? tot : UND}`)}"><span class="s">Total</span><b class="v num">${AV ? tot : '—'}</b><span class="g"></span></div></div></div>`;
}
/** T-EQ for the SAV strip: each sign's SAV is the generated one, the total their sum, its grahas the gocara rows'. */
function auditSav() {
  const cs = [...document.querySelectorAll('.gc-sav .sav-c:not(.tot)')]; if (!cs.length) return; const rows = rowsAt(K.bus.instantJd()); const err = (m) => window.__errors.push(`SAV strip: ${m}`);
  if (cs.length !== 12) err(`${cs.length} sign cells`);
  for (const c0 of cs) { const s = +c0.dataset.sign; const want = rows.filter((r) => r.sign === s).map((r) => r.body).sort().join(); if ([...(c0.dataset.bodies ? c0.dataset.bodies.split(',') : [])].sort().join() !== want) err(`${SIGNS[s].iast}: grahas ${c0.dataset.bodies} ≠ the gocara rows' ${want}`);
    if (AV && +c0.dataset.sav !== G.sav[s]) err(`${SIGNS[s].iast}: SAV ${c0.dataset.sav} ≠ ${G.sav[s]}`); if (!AV && c0.dataset.sav !== undefined) err('a SAV drawn with the birth time unknown'); }
  const t = document.querySelector('.gc-sav .sav-c.tot'); if (AV && (!t || +t.dataset.sav !== G.sav.reduce((a, b) => a + b, 0))) err('the total is not the sum of the signs');
  for (const g of document.querySelectorAll('.gc-sav .sav-c .g')) if (g.scrollWidth > g.clientWidth + 0.5) err(`a cell's grahas are cut (${g.textContent})`);
}
function renderTable() {
  const goc = document.querySelector('.gc-goc'); if (!goc) return;
  if (!GOC.ok || GOC.ok !== GOC.n) { goc.innerHTML = `<div class="empty err" role="alert">${J.ico('x', 's14')}<span><b>Gocara table withheld:</b> ${esc(gocCheck().detail)}. The strands and the ledger are the engine's output.</span></div>`; return; }
  gocPatch(goc);
  // the strip and the caption are written only when their markup changed (the last markup kept: reading innerHTML back
  // would serialise the DOM inside the frame)
  const sv = document.querySelector('.gc-sav'); if (sv) { const h = savStrip(); if (st.savLast !== h || sv.dataset.w !== '1') { sv.innerHTML = h; st.savLast = h; sv.dataset.w = '1'; } }
  const cap = document.querySelector('.gt-cap'); if (cap) { const s = `from the natal ${sa('Candra')} sign (${sa(SIGNS[G.natal.moonSign].iast)}) · ${K.bus.state.instant === 'now' ? `now, ${fD(K.bus.instantJd())}` : `at ${fD(K.bus.instantJd())}`}`; if (st.capLast !== s || !cap.firstChild) { cap.innerHTML = s; st.capLast = s; } }
}
/** The thinned note: the Ledger, scrolled to the first of the marked rows (their labels had no room on the strands). */
/** The Ledger scrolls to whole rows: the row before the target starts just under the sticky header, so no part-row
    (a marked row's 2 px inset rule) peeks out beneath the header */
const ledTo = (led, tr) => { const th = led.querySelector('thead'); const p = tr.previousElementSibling; led.scrollTop = Math.max(0, (p || tr).offsetTop - (th ? th.offsetHeight : 0)); };
function openThinned() { renderLedger(); const led = document.querySelector('.gc-led'); const m = led && led.querySelector('tr.thin-m'); if (m) ledTo(led, m); }
function markLedgerAt() {
  const led = document.querySelector('.gc-led'); if (!led) return; const t = K.bus.instantJd(); let at = null;
  const thin = new Set(st.B ? st.B.V.droppedRows : []); for (const r of led.querySelectorAll('tbody tr')) { r.classList.remove('at'); r.classList.toggle('thin-m', thin.has(r.dataset.id)); if (!r.dataset.id.startsWith('i:') && +r.dataset.jd <= t) at = r; }
  if (at) at.classList.add('at'); if (!led.contains(document.activeElement)) rove(led, null);
  if (at && (at.offsetTop < led.scrollTop + 36 || at.offsetTop > led.scrollTop + led.clientHeight - 24)) ledTo(led, at);
}
function renderLedger() { st.ledgerStale = false; clearTimeout(st.ledT); const led = document.querySelector('.gc-led'); if (!led) return; const top = led.scrollTop; keepFocus(led, () => { led.innerHTML = ledgerTable(); }); led.scrollTop = top; markLedgerAt(); rove(led, led.querySelector('tr:focus'));
  const cap = document.querySelector('.gl-cap'); if (cap) { const s = `${fD(st.t0)} to ${fD(st.t1)} · the strands’ window`; if (cap.textContent !== s) cap.textContent = s; } }
/** The ledger follows the window off the input frame: marked stale, rendered 90 ms after the last change (and before
    any audit), so a scrub frame renders the strands alone and the companion is never stale when read. */
function dirtyLedger() { st.ledgerStale = true; clearTimeout(st.ledT); if (K.motion.reduced()) { renderLedger(); return; } st.ledT = setTimeout(() => { if (st.ledgerStale) renderLedger(); }, 90); } // reduced motion: now (nothing follows a step)
function auditTable() {
  const V = window.__verify.instruments[ID] || {}; if (!GOCW) GOCW = gocWidthCheck(); V.gocaraCellWorst = GOCW;
  if (GOCW.worst > GOCW.room) window.__errors.push(`gocara table: the widest gocara cell in the coverage (“${GOCW.what}”, ${GOCW.worst.toFixed(1)} px) exceeds its column (${GOCW.room} px)`);
  if (GOCW.rcW > GOCW.rcRoom) window.__errors.push(`gocara table: R and C together (${GOCW.rcW.toFixed(1)} px) exceed the R/C column (${GOCW.rcRoom} px)`);
  // every tag in the table is the Observatory's 17 px tag (never a status-bar cell), and no cell is cut
  const tv = document.querySelector('.vview.tv'); if (tv && !tv.hidden) { let nT = 0;
    for (const t of document.querySelectorAll('#gs-goc td.rc .tag')) if (t.textContent !== MKR.R && t.textContent !== MKR.C) window.__errors.push(`gocara table: an R/C tag “${t.textContent}” is not the shipped marker (${MKR.R} / ${MKR.C} under labels ${LBL.hi ? 'hi' : 'en'})`);
    for (const t of document.querySelectorAll('#gs-goc .tag')) { nT++; const h = t.getBoundingClientRect().height; if (Math.abs(h - 17) > 0.5) window.__errors.push(`gocara table: a “${t.textContent}” tag is ${h.toFixed(1)} px tall (17)`); }
    for (const td of document.querySelectorAll('#gs-goc td.rc, #gs-goc td.gv')) if (td.scrollWidth > td.clientWidth + 0.5) window.__errors.push(`gocara table: the ${td.dataset.c || td.className} cell of ${td.parentElement.dataset.id} is cut (${td.scrollWidth} > ${td.clientWidth} px)`);
    V.gocaraTags = nT; }
  auditSav();
  // T-EQ, table = data: each row's nakṣatra and pāda are the generated pāda spans', its sign the gocara row's
  const rows = rowsAt(K.bus.instantJd()); for (const tr of document.querySelectorAll('#gs-goc tbody tr')) { const r = rows.find((q) => q.body === tr.dataset.id);
    if (!r || +tr.dataset.tsign !== r.sign || +tr.dataset.nak !== r.q >> 2 || +tr.dataset.pada !== (r.q & 3) + 1) window.__errors.push(`gocara table: row ${tr.dataset.id} differs from the generated spans`); }
}
function renderCompanion() {
  renderTable(); if (st.ledgerStale || !document.querySelector('#gs-ledger')) renderLedger(); else markLedgerAt();
  renderSani();
  renderCakra({ audit: false });
}

/* ---------------------------------------------------------------------------------------------
   Interaction: view instant, pan / zoom (SCRUB), hover preview, reference SHIFT, keys, menu, live region.
   Input is coalesced to one frame; a pan re-renders the strands (the ledger follows off the frame), never the wheel
   or the gocara table; a step of the instant moves the overlay, the wheel and both tables, never the strands.
   --------------------------------------------------------------------------------------------- */
function flush() {
  st.raf = 0; const d = st.dirty; st.dirty = new Set(); if (!d.size) return; const sv = st.view === 'strands';
  // the Traditional view: the strands are out of sight, so a step of the instant neither pans them nor moves their
  // overlay (its stale line goes; the window is brought to the instant when the strands are shown, setView)
  if (d.has('seek') && st.seek !== null) { const jd = st.seek; st.seek = null; if (sv) { const prevJd = st.seekPrev; st.seekPrev = jd; if (!ensureVisible(jd) && prevJd !== undefined && jd !== prevJd) nearEdge(jd, Math.sign(jd - prevJd)); } else st.seekPrev = jd; }
  K.motion.scrub(`${ID}:scrub`, () => {
    if (d.has('strands')) renderStrands({}); else if (d.has('overlay')) { if (sv) drawOverlay(); else clearOverlay(); }
    if (d.has('cakra')) renderCakra({ audit: false, defer: true });
    // both companions follow the instant, shown or not (T-EQ reads both); the hidden view's off the input frame
    if (d.has('table')) { if (sv) { markLedgerAt(); hiddenSoon(); } else { renderTable(); saniInstant(); st.ledAtStale = true; hiddenSoon(); } }
  });
  if (d.has('ledger')) dirtyLedger();
  scheduleAudit();
}
/** The hidden view's companions (the gocara table and the Śani line under the strands; the Ledger's row under the
    Traditional view) follow 90 ms after the last step, and before any audit (flushHidden). */
function hiddenSoon() { st.hidStale = true; clearTimeout(st.hidT); if (K.motion.reduced()) { flushHidden(); return; } st.hidT = setTimeout(flushHidden, 90); } // reduced motion: now (nothing follows a step)
/** The cakra's spoken list (= Copy as text) follows a step of the instant off the input frame, with the hidden view's
    companions: 90 ms after the last step and before any audit (flushHidden), at once under reduced motion. */
function spokenSoon() { st.spStale = true; clearTimeout(st.hidT); if (K.motion.reduced()) { flushHidden(); return; } st.hidT = setTimeout(flushHidden, 90); }
function flushHidden() { clearTimeout(st.hidT); if (st.spStale) { st.spStale = false; const t = K.bus.instantJd(); K.a11y.set(CID, cakraSpoken(t, rowsAt(t))); } if (!st.hidStale) return; st.hidStale = false; if (st.view === 'strands') { renderTable(); saniInstant(); } else if (st.ledAtStale) { st.ledAtStale = false; markLedgerAt(); } }
function clearOverlay() { const el = body(); const ov = el && el.querySelector('svg.gs-ov'); if (ov && ov.innerHTML) ov.innerHTML = ''; st.ovStale = true; }
/** A step that stays in the window but nears its edge, heading for it: the next window is prebuilt off the frame. */
function nearEdge(jd, dir) { const D = st.t1 - st.t0; if ((dir > 0 && jd > st.t1 - D / 3) || (dir < 0 && jd < st.t0 + D / 3)) prebuildSoon(dir); }
function dirty(...parts) { for (const p of parts) st.dirty.add(p); if (!st.raf) st.raf = requestAnimationFrame(flush); }
function flushNow(...parts) { for (const p of parts) st.dirty.add(p); if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; } flush(); }
function setInstant(jd, src) { if (jd !== 'now') jd = Math.min(C1 - 1e-6, Math.max(C0 + 1e-6, jd)); K.bus.setInstant(jd, src); }
function zoom(dir) {
  const m = months(); const L = dir > 0 ? (ZOOMS.slice().reverse().find((z) => z < m - 0.05) || ZOOMS[0]) : (ZOOMS.find((z) => z > m + 0.05) || ZOOMS[ZOOMS.length - 1]);
  landShiftNow(); const tw = st.pan ? st.pan.T1 : [st.t0, st.t1]; // a pan in flight: its target window holds the navigated instant
  const inst = K.bus.instantJd(); const anchor = inst > tw[0] && inst < tw[1] ? inst : (st.t0 + st.t1) / 2; const fr = inst > tw[0] && inst < tw[1] ? (anchor - tw[0]) / (tw[1] - tw[0]) : 0.5;
  stopPan(); const D = L * MONTH; st.t0 = anchor - fr * D; st.t1 = st.t0 + D; clampWindow(); st.place.clear(); updateMenu(); dirty('strands', 'ledger');
}
/** A scrub frame: mark labels that found no slot are not searched again until it settles (then a full build). */
// under reduced motion every scrub frame is the full build (it lands in one step)
function scrubbing() { if (K.motion.reduced()) return; st.scrubbing = true; clearTimeout(st.scrubT); st.scrubT = setTimeout(() => { st.scrubbing = false; dirty('strands'); }, 180); }
function pan(dx) { landShiftNow(); stopPan(); scrubbing(); const D = st.t1 - st.t0; st.t0 += (dx / ((st.B && st.B.P) || HP)) * D; st.t1 = st.t0 + D; clampWindow(); dirty('strands', 'ledger'); }
function eventsShown() { const SH = shown(); return EV.filter((e) => SH.includes(e.body) && e.jdUt > C0 && e.jdUt < C1); }
function stepEvent(dir) {
  if (st.view !== 'strands') return; // the Traditional view: the strands (and their stepper) are out of sight, and act on nothing
  const jd = K.bus.instantJd(); const evs = eventsShown(); const nx = dir > 0 ? evs.find((x) => x.jdUt > jd + 1e-7) : evs.slice().reverse().find((x) => x.jdUt < jd - 1e-7); if (!nx) return;
  st.lastStep = nx; st.stepping = nx.jdUt; setInstant(nx.jdUt, 'key'); st.stepping = null; K.bus.select({ kind: 'graha', id: nx.body }, 'key');
}
/** Polite live region: the result of a scrub or an event step, 500 ms after the last one; a reference change at once. */
function announce(text) { clearTimeout(st.liveTimer); const live = document.getElementById('gs-live'); if (!live) return; const set = (s) => { if (live.textContent !== s) live.textContent = s; };
  if (text) { set(text); return; }
  const say = () => { const t = K.bus.instantJd(); const rows = rowsAt(t); const g = focusId(); const r = rows.find((q) => q.body === g); const e = st.lastStep;
    const ev = e && Math.abs(e.jdUt - t) < 1e-9 ? `${GR[e.body].en} ${e.kind === 'sign' ? `enters ${SIGNS[e.to].en}` : `${e.station} station`}. ` : '';
    const rw = r ? `${GR[g].en} in ${SIGNS[r.sign].en} ${spDeg(r.deg)}, house ${r.hM} from Candra, ${!r.fav ? 'not favourable' : r.by.length ? `favourable, obstructed by ${r.by.map((q) => GR[q].en).join(', ')}` : 'favourable'}${r.bav !== null ? `, own BAV ${r.bav}` : ''}${r.R && !(isNode(g) && MEAN) ? ', retrograde' : ''}.` : '';
    set(`${K.bus.state.instant === 'now' ? 'Now' : 'At'} ${spDT(t)}. ${ev}${rw}`); };
  if (K.motion.reduced()) say(); else st.liveTimer = setTimeout(say, 500); } // reduced motion: at once (nothing follows a step)
function syncControls() {
  for (const [label, vals, cur] of [['Reference', REF_ORDER, st.ref], ['Transit view', VIEWS, st.view]])
    document.querySelectorAll(`[aria-label="${label}"] button`).forEach((b, i) => { const on = vals[i] === cur; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  const mb = document.querySelector('.gs-bodies'); if (mb) mb.setAttribute('aria-expanded', String(st.menu));
  const menu = document.querySelector('.gs-menu'); if (menu) { menu.hidden = !st.menu; if (st.menu && mb) { updateMenu(); // aligned to its trigger's left edge, or, where that would overflow, to the card's content edge (right)
    const op = menu.offsetParent; const cs = getComputedStyle(op); const xr = op.clientWidth - parseFloat(cs.paddingRight) - menu.offsetWidth;
    menu.style.left = `${Math.max(parseFloat(cs.paddingLeft), mb.offsetLeft <= xr ? mb.offsetLeft : xr)}px`; } }
}
function menuHtml() {
  const it = (g, kind) => { const und = kind === 'pin' && !fixedPin(g); const lim = kind === 'strand' && LIMIT[g] !== Infinity ? `≤ ${LIMIT[g]} months` : und ? 'time unknown' : '';
    return `<button class="mi" role="checkbox" tabindex="-1" aria-checked="false" aria-label="${esc(`${GR[g].iast} ${kind === 'strand' ? 'strand' : 'natal staff line'}${lim && !und ? `, for windows up to ${LIMIT[g]} months` : ''}${und ? `: its natal longitude moves ${ARCS[g] ? J.dmIn(ARCS[g].span) : ''} over the birth date (the birth time is unknown), so it has no one staff line` : ''}`)}" data-${kind}="${g}"><span class="bx">${J.ico('check', 's10')}</span><span class="ab">${g}</span><span>${sa(GR[g].iast)}</span><span class="nt">${lim}</span></button>`; };
  return `<div role="group" aria-labelledby="gs-mh-s"><div class="mh" id="gs-mh-s">Strands</div>${STRAND_ORDER.map((g) => it(g, 'strand')).join('')}</div><div class="sep" role="separator"></div>`
    + `<div role="group" aria-labelledby="gs-mh-p"><div class="mh" id="gs-mh-p">Staff lines (≤ 3)</div><div class="mn" title="${esc(`${CT_RULE}: a pinned staff line is a reference line, with no contacts drawn`)}">${TK ? `${sa('Candra')} and ${sa('Lagna')}: always drawn, with their contacts` : `${sa('Candra')} (its range): always drawn, its edges with the contacts`}</div>${PINNABLE.map((g) => it(g, 'pin')).join('')}</div><div class="sep" role="separator"></div>`
    + `<div class="mh" id="gs-mh-b">Background</div><div role="radiogroup" aria-labelledby="gs-mh-b">${[['none', 'None', '', 'no sub-bands'], ['kakshya', sa('Kakṣyā'), '8 per sign', `the 8 kakṣyā sub-bands of 3°45′ per sign${AV ? ', and the focused graha’s natal prastāra bindus in the gutter' : ' (the bindus are undetermined: the birth time is unknown)'}`]].map(([v, t, nt, why]) =>
      `<button class="mi" role="radio" tabindex="-1" aria-checked="false" aria-label="${esc(`Background: ${v === 'none' ? 'none' : 'Kakṣyā'}, ${why}`)}" data-bg="${v}"><span class="bx">${J.ico('check', 's10')}</span><span></span><span>${t}</span><span class="nt">${nt}</span></button>`).join('')}</div>`;
}
/** The Layers menu fits itself at this width: every row, heading and note inside the menu's box (laid out for the
    measurement while hidden: visibility hidden, off its anchor; nothing is drawn), and the note in at most two lines.
    Run at boot, before ready (the menu's text never changes after it). */
function menuAudit() {
  const m = document.querySelector('.gs-menu'); if (!m) return; const was = m.hidden; const st0 = m.getAttribute('style');
  if (was) { m.hidden = false; m.style.visibility = 'hidden'; }
  try { if (!m.getClientRects().length) return; /* its view is not shown: measured when it is (setView) */ const mr = m.getBoundingClientRect(); const rg = document.createRange(); const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); let n = 0;
    for (const el of m.querySelectorAll('.mh, .mi, .mn')) { n++; const r = el.getBoundingClientRect(); rg.selectNodeContents(el); const tr = rg.getBoundingClientRect(); const what = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 48);
      if (el.scrollWidth > el.clientWidth + 0.5 || tr.right > r.right - parseFloat(getComputedStyle(el).paddingRight) + 0.5 || r.right > mr.right + 0.01 || tr.left < mr.left) window.__errors.push(`Layers menu: “${what}” runs out of the menu (${tr.right.toFixed(1)} > ${(r.right - parseFloat(getComputedStyle(el).paddingRight)).toFixed(1)} px)`);
      if (el.classList.contains('mn') && r.height > 2 * parseFloat(getComputedStyle(el).lineHeight) + parseFloat(getComputedStyle(el).paddingBottom) + 0.5) window.__errors.push(`Layers menu: the note “${what}” takes more than two lines`); }
    V.menuChecked = n; }
  finally { if (was) { m.hidden = true; if (st0 === null) m.removeAttribute('style'); else m.setAttribute('style', st0); } }
}
/** The menu's state in place (aria-checked / aria-disabled), never a rebuild: focus stays on its item. */
function updateMenu() {
  for (const b of document.querySelectorAll('.gs-menu .mi')) { const g = b.dataset.strand || b.dataset.pin;
    if (b.dataset.bg) b.setAttribute('aria-checked', String(b.dataset.bg === st.bg));
    else if (b.dataset.strand) { b.setAttribute('aria-checked', String(st.bodies.has(g) && offered(g))); if (!offered(g)) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); }
    else { b.setAttribute('aria-checked', String(st.pins.includes(g))); if (!fixedPin(g) || (!st.pins.includes(g) && st.pins.length >= 3)) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); } }
}
/** The Layers panel, a disclosure: its button toggles it and keeps focus (↓ or Tab enters it: one Tab stop, ↑ ↓ rove
    its items); Esc closes it and returns to the button. to: 'item' focuses its first enabled item, 'button' the button. */
function openMenu(open, to) {
  st.menu = open; syncControls(); const items = [...document.querySelectorAll('.gs-menu .mi')];
  if (open) { const f = items.find((b) => b.getAttribute('aria-disabled') !== 'true') || items[0]; items.forEach((b) => { b.tabIndex = b === f ? 0 : -1; }); if (f && to === 'item') f.focus(); }
  else if (to === 'button') { const mb = document.querySelector('.gs-bodies'); if (mb) mb.focus(); }
}
/** A layer toggled (REVEAL): off fades its marks out (--dur-quick, ease-exit), then the cold render; on renders, then
    fades them in (--dur-fast, ease-enter). Opacity only; 0 ms under reduced motion. */
function layerFade(sel, on, render) {
  const el = body(); const svg = el && curSvg(el); const ms = K.motion.ms(on ? 'REVEAL_IN' : 'REVEAL_OUT');
  // the fade-out runs its whole course (a fade-in still on the nodes gives way), and the render waits for its end
  // (animationend; a timer only as the fallback, never started before the animation's first frame)
  if (!on && svg && ms > 0 && !st.shift) { const ns = [...svg.querySelectorAll(sel)]; if (ns.length) { clearTimeout(st.fadeT); let done = false; const fin = () => { if (done) return; done = true; clearTimeout(st.fadeT); render(); };
    ns.forEach((n) => { n.classList.remove('gs-in'); n.classList.add('gs-out'); }); ns[0].addEventListener('animationend', fin, { once: true }); st.fadeT = setTimeout(fin, ms + 120); return; } }
  render(); if (on && ms > 0) { const s2 = el && curSvg(el); if (s2) s2.querySelectorAll(sel).forEach((n) => { n.classList.add('gs-in'); n.addEventListener('animationend', () => n.classList.remove('gs-in'), { once: true }); }); }
}
/** Background (None · Kakṣyā), a radio group in the Layers menu: REVEAL of the sub-bands and the bindu dots. */
function setBg(v) { if (v === st.bg) return; st.bg = v; updateMenu(); layerFade('.kk-l, .bdot', v === 'kakshya', () => { renderStrands({}); scheduleAudit(); }); }
function toggleItem(mi) {
  if (mi.getAttribute('aria-disabled') === 'true') return; let sel, on;
  if (mi.dataset.bg) { setBg(mi.dataset.bg); return; }
  if (mi.dataset.strand) { const g = mi.dataset.strand; on = !st.bodies.has(g); if (on) st.bodies.add(g); else st.bodies.delete(g); sel = `[data-g="${g}"], [data-id="${g}"]`; }
  else { const g = mi.dataset.pin; const i = st.pins.indexOf(g); on = i < 0; if (i >= 0) st.pins.splice(i, 1); else if (st.pins.length < 3) st.pins.push(g); else return; sel = `line[data-id="${g}"][data-lon], [data-staff="${g}"]`; }
  updateMenu(); layerFade(sel, on, () => { flushNow('strands'); dirtyLedger(); });
}
const keyScope = (t) => !t || t === document.body || t === document.documentElement || !!(t.closest && t.closest(`[data-mount="${ID}"]`));
function wire(root) {
  K.companion.link(root, c, () => { renderStrands({}); renderTable(); renderCakra({ audit: false }); scheduleAudit(); }); // selection: audits off the input frame
  K.bus.on((type, s) => { if (type !== 'instant' || st.atBoot) return; syncAtNote(); if (st.stepping !== s.instant) st.lastStep = null; st.seek = s.instant === 'now' ? NOW : s.instant; dirty('seek', 'overlay', 'cakra', 'table'); announce(); }); // the pan to keep it in view runs in the frame (key repeats coalesce)
  const el = body();
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top - TOPOFF;
    if (st.drag) { const dx = x - st.drag.x; if (Math.abs(dx) > 2) st.drag.moved = true; if (st.drag.moved && st.B) { scrubbing(); const D = st.drag.t1 - st.drag.t0; st.t0 = st.drag.t0 + (-dx / st.B.P) * D; st.t1 = st.t0 + D; clampWindow(); st.hoverX = null; dirty('strands'); } return; }
    const hx = x >= GUT && x <= (st.B ? st.B.W : 0) && y <= HP ? x : null; if (st.hoverHush && (hx === null || Math.abs(hx - st.hoverHush) > 0.5)) st.hoverHush = 0; st.hoverX = hx; drawOverlay(); });
  el.addEventListener('pointerleave', () => { st.hoverX = null; drawOverlay(); });
  el.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; landShiftNow(); if (st.pan) { stopPan(); dirty('strands', 'ledger'); } const r = el.getBoundingClientRect(); st.drag = { x: e.clientX - r.left, y: e.clientY - r.top - TOPOFF, t0: st.t0, t1: st.t1, moved: false }; el.setPointerCapture(e.pointerId); el.classList.add('dragging'); });
  el.addEventListener('pointerup', (e) => { const d = st.drag; st.drag = null; el.classList.remove('dragging'); if (!d) return;
    if (d.moved) { dirty('strands', 'ledger'); return; }
    if (document.elementsFromPoint(e.clientX, e.clientY).some((n) => n.classList && n.classList.contains('thin'))) { openThinned(); return; } // "N in Ledger"
    if (d.x >= GUT && d.y >= 0 && d.y <= HP && st.B) { st.hoverHush = d.x || 0.001; setInstant(st.t0 + ((d.x - GUT) / st.B.P) * (st.t1 - st.t0), 'click'); }
    const hit = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.dataset && n.dataset.hit === 'graha'); if (hit) K.bus.select({ kind: 'graha', id: hit.dataset.gid }, 'click'); });
  el.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey || e.metaKey) { zoom(e.deltaY < 0 ? 1 : -1); return; } pan(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY); }, { passive: false });
  root.addEventListener('click', (e) => {
    const rb = e.target.closest('[aria-label="Reference"] button'); if (rb) { setRef(REF_ORDER[[...rb.parentNode.children].indexOf(rb)]); return; }
    const vb = e.target.closest('[aria-label="Transit view"] button'); if (vb) { setView(VIEWS[[...vb.parentNode.children].indexOf(vb)], { user: true }); return; }
    if (e.target.closest('.gs-bodies')) { openMenu(!st.menu, null); return; }
    const mi = e.target.closest('.gs-menu .mi'); if (mi) { toggleItem(mi); return; }
    if (st.menu && !e.target.closest('.gs-menu')) { st.menu = false; syncControls(); }
    const lr = e.target.closest('.ltable tbody tr'); if (lr) { rove(lr.closest('.gc-led'), lr); if (lr.dataset.g) K.bus.select({ kind: 'graha', id: lr.dataset.g }, 'click'); if (!lr.dataset.id.startsWith('i:')) { st.lastStep = EV.find((x) => x.jdUt === +lr.dataset.jd) || null; st.stepping = +lr.dataset.jd; setInstant(+lr.dataset.jd, 'ledger'); st.stepping = null; } }
    const gr = e.target.closest('#gs-goc tbody tr'); if (gr) rove(gr.closest('.gc-goc'), gr);
  });
  // roving focus inside radiogroups, the menu and the two tables (their own arrows; the instrument never takes them)
  root.addEventListener('keydown', (e) => {
    // Space on a chart, a drawing or a row is its activation key (as the shipped ChartView and NakshatraWheel take it,
    // preventDefault): it never scrolls the Traditional view out from under the focus
    if (e.key === ' ' && e.target.closest && e.target.closest('.vview') && !e.target.closest('button, input, select, textarea, a[href], [contenteditable]')) e.preventDefault();
    if (e.target.closest && e.target.closest('.gs-bodies') && e.key === 'ArrowDown') { e.preventDefault(); openMenu(true, 'item'); return; }
    const inMenu = e.target.closest && e.target.closest('.gs-menu .mi');
    const radio = !inMenu && e.target.closest && e.target.closest('[role="radiogroup"] [role="radio"]');
    if (radio && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) { e.preventDefault(); const bs = [...radio.parentNode.children]; let i = bs.indexOf(radio);
      i = e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? bs.length - 1 : 1)) % bs.length; bs[i].focus(); bs[i].click(); return; }
    const mi = e.target.closest && e.target.closest('.gs-menu .mi');
    if (mi) { const items = [...document.querySelectorAll('.gs-menu .mi')]; let i = items.indexOf(mi);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') { e.preventDefault(); i = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length; items.forEach((b, k) => { b.tabIndex = k === i ? 0 : -1; }); items[i].focus(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleItem(mi); }
      else if (e.key === 'Escape') { e.preventDefault(); openMenu(false, 'button'); }
      else if (e.key === 'Tab') { st.menu = false; syncControls(); }
      return; }
    const row = e.target.closest && e.target.closest('.gc-led tbody tr, .gc-goc tbody tr');
    if (row) { const box = row.closest('.gc-led, .gc-goc'); const rs = [...box.querySelectorAll('tbody tr')]; let i = rs.indexOf(row);
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { e.preventDefault(); i = e.key === 'Home' ? 0 : e.key === 'End' ? rs.length - 1 : Math.max(0, Math.min(rs.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); rove(box, rs[i]); rs[i].focus(); }
      else if (row.closest('.gc-led') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); row.click(); }
      return; }
  });
  root.addEventListener('focusout', (e) => { if (!st.menu) return; const to = e.relatedTarget; if (to && (to.closest('.gs-menu') || to.closest('.gs-bodies'))) return; if (e.target.closest && e.target.closest('.gs-menu')) { st.menu = false; syncControls(); } });
  // the instrument's own keys (the kit owns ← / → / N for the time bar's instant, [ ] for the event stepper and ↑ / ↓
  // between the strands): + / − zoom, R cycles the reference, Esc clears the selection. Only with focus on the strands
  // or on nothing; never inside a control or a table
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target;
    if (e.key === 'Escape' && st.menu) { openMenu(false, 'button'); return; }
    if (!keyScope(t) || !K.card.open(ID) || st.view !== 'strands') return; // the Traditional view: no key acts on the hidden strands
    if (e.key === '+' || e.key === '=') zoom(1); else if (e.key === '-' || e.key === '−' || e.key === '_') zoom(-1);
    else if (e.key === 'Escape' && focusId()) { K.bus.select(null, 'key'); announce('Selection cleared'); }
    else if (e.key === 'r' || e.key === 'R') setRef(REF_ORDER[(REF_ORDER.indexOf(st.ref) + 1) % REF_ORDER.length]);
  });
}

/* ---------------------------------------------------------------------------------------------
   Page
   --------------------------------------------------------------------------------------------- */
// the Traditional view first: its strands card is hidden (laid out, never seen), so the boot mount draws nothing; the
// strands are drawn when the view first shows them (setView), or by any later mount (an expand, a resize), so a load
// that shows the Traditional view does none of their work before its first paint (R-F: their own first paint is the
// strands view's, timed in its loads)
K.MOUNTS[ID] = () => { st.ruleKey = ''; if (!st.booted && st.view !== 'strands') return; renderStrands({ audit: !!document.getElementById('gs-ledger') }); };
K.MOUNTS[CID] = () => renderCakra({ cold: true, audit: !!document.getElementById('gs-goc') });
/** The two views (I1): Traditional (the default; the shipped Transit view's D1, cakra, gocara panel and Śani panel)
    and Strands (?view=strands, and the blind read ?bare=1: the strands card, the cakra, the Ledger). The cakra card is the same node in both: a
    view switch moves it into the shown view's row, beside that view's traditional companions. */
const VIEWS = ['trad', 'strands'];
const WIDE = matchMedia('(min-width: 1440px)');
/** The layout tier changed (1440 ↔ 1280): the strands card's designed width follows (640, 480); then the rows are
    measured again. */
function tierChanged() {
  const cd = document.querySelector(`.icard[data-inst="${ID}"]`); if (cd) cd.dataset.minW = WIDE.matches ? 640 : 480;
  K.layout.rows(document.getElementById('root')); scheduleAudit();
}
function setView(v, o = {}) {
  if (!VIEWS.includes(v)) return; const prev = st.view;
  if (v !== 'strands') { landShiftNow(); if (st.pan) { stopPan(); renderStrands({}); } if (st.menu) st.menu = false; }
  st.view = v; flushHidden();
  document.querySelectorAll('.vview').forEach((x) => { x.hidden = x.dataset.view !== v; });
  // I1 / T-TRAD: a view's row is an instrument row (its cards and their companions) only while it is shown
  const top = document.querySelector('.tr-top'); if (top) top.classList.toggle('irow', v === 'trad');
  const gs = document.querySelector('.vview.gs'); if (gs) gs.classList.toggle('irow', v === 'strands');
  const ck = document.querySelector(`.icard[data-inst="${CID}"]`); const d1 = document.querySelector('.tr-top > .gs-d1'), led = document.querySelector('.vview.gs > .gled');
  if (ck) { if (v === 'trad') ck.dataset.minW = CAKRA_W; else delete ck.dataset.minW; } // beside the D1 the shipped wheel panel's floor; in the Strands view the Ledger's column (450) is the cakra's
  if (ck && d1 && led && ck.parentElement !== (v === 'trad' ? d1.parentElement : led.parentElement)) { const a = document.activeElement; const had = a && ck.contains(a) ? a : null; if (v === 'trad') d1.after(ck); else led.before(ck); if (had) had.focus({ preventScroll: true }); }
  const win = document.querySelector('.gs-win'); if (win) win.hidden = v !== 'strands'; // the window's zoom is the strands'
  syncControls(); K.layout.rows(document.getElementById('root'));
  if (v === 'strands' && prev !== v && st.booted) { const jd = K.bus.instantJd(); st.seekPrev = jd; if (jd < st.t0 || jd > st.t1) { const D = st.t1 - st.t0; st.t0 = Math.min(Math.max(jd - D / 3, C0), C1 - D); st.t1 = st.t0 + D; st.place.clear(); renderStrands({}); dirtyLedger(); } else if (!st.B) renderStrands({}); else drawOverlay(); st.ovStale = false; } // never drawn yet (the load showed the Traditional view): drawn now
  if (prev !== v) { const el = document.querySelector(`[data-mount="${CID}"]`); if (el && el.clientWidth && (Math.round(el.clientWidth) !== +el.dataset.mw || Math.round(el.clientHeight) !== +el.dataset.mh)) { renderCakra({ cold: true, audit: false }); el.dataset.mw = Math.round(el.clientWidth); el.dataset.mh = Math.round(el.clientHeight); }
    // the cakra's header is the other view's width now: its caption is fitted again from its full form (cakraCaption
    // rewrites it only for a new instant, so the fit made in the other view stayed: clipped in the narrower Strands
    // column, or the date left in the title in the wider Traditional row)
    const cap = document.querySelector(`.icard[data-inst="${CID}"] .ic-h .h-note`); if (cap && cap.dataset.full && cap.getClientRects().length) { st.capFit = null; K.rule.fitCaption(cap); } }
  if (o.user) announce(v === 'trad' ? 'Traditional view: the D1, the nakṣatra cakra, the gocara table and Saturn’s periods' : 'Strands view: the gocara strands, the nakṣatra cakra and the ledger');
  if (st.booted) { if (v === 'strands' && prev !== v) menuAudit(); scheduleAudit(); }
}
/** The variant tags a companion header carries (each named once where its values are drawn; the audit reads them). */
const bavTag = () => (AV ? `<span class="tag" title="${esc(`strength.ashtakavarga.bavVariant = ${G.settings.bavVariant} (${G.reference.label}): the BAV, SAV and kakṣyā points`)}">BAV ${esc(G.settings.bavVariant.toUpperCase())}</span>`
  : '<span class="tag unv" title="The aṣṭakavarga counts from the Lagna as well as from the grahas: with the birth time unknown the BAV, SAV and kakṣyā points are undetermined">BAV undetermined</span>');
const nodeTags = () => { const asSun = G.settings.gocaraNodes === 'asSun'; const vx = G.settings.vedhaNodes === 'excluded';
  return `<span class="tag" title="${esc(nodeRuleTitle())}">${asSun ? 'nodes as Sun' : 'nodes as Saturn'}</span>`
    + `<span class="tag" title="${esc(`transits.vedha.nodes = ${G.settings.vedhaNodes}: Rāhu and Ketu ${vx ? 'neither obstruct nor are obstructed' : 'obstruct and are obstructed (convention)'} (${PD.work} ${PD.vedha})`)}">${vx ? 'vedha: no nodes' : 'vedha: nodes in'}</span>`; };
const saniTags = () => `<span class="tag" title="${esc(`transits.sadeSati.basis = ${SR.sadeSati.basis}. Sāḍe Sātī = ${zoneRule('sadeSati')}; Aṣṭama = ${zoneRule('ashtama')}; Kaṇṭaka = ${zoneRule('kantaka')} (transits.kantaka.reference = ${SR.kantaka.reference}); ${kantDisputed()}`)}">${sa('Sāḍe Sātī')}: ${esc(SR.sadeSati.basis)}</span>`
  + (SR.kantaka.reference !== 'moon' ? `<span class="tag" title="${esc(`transits.kantaka.reference = ${SR.kantaka.reference}: Kaṇṭaka = ${zoneRule('kantaka')}`)}">${sa('Kaṇṭaka')}: ${sa(REFN[SR.kantaka.reference])}</span>` : '');
/* The D1 companion with the birth time unknown (T-STATE): there is no Lagna, so the chart is the Candra lagna chart
   (houses from the Moon's sign, fixed over the birth day; chart.js's 'Chandra'), and no graha is drawn or spoken at its
   noon working degree. The kit's companion mount is wrapped for this page's D1 (kit request: T-STATE for every
   companion chart): a graha the engine marks undetermined is spoken as its range over the birth day (the kit's
   undetermined(), unknownTime.arcs), its drawn degree goes where the degree changes during the day, and the chart's name
   says what its houses count from. */
const MOUNT0 = K.MOUNTS.companionChart;
const rangeSaid = (u) => { const a0 = mod360(u.lo), b0 = mod360(u.hi); const s0 = Math.floor(a0 / 30), s1 = Math.floor(b0 / 30);
  return s0 === s1 ? `${spDeg(a0 % 30)} to ${spDeg(b0 % 30)} during the birth day` : `${spDeg(a0 % 30)} in ${SIGNS[s0].iast} to ${spDeg(b0 % 30)} in ${SIGNS[s1].iast} during the birth day`; };
/** One degree, one minute: the Observatory's spokenDeg (chart.js house labels, its sr-only list) says "1 minutes";
    this page's D1 speaks them singular (kit request: the plural in J.spokenDeg) */
const sing1 = (x) => x.replace(/(^|[^\d.])1 (degree|minute)s\b/g, (m0, a, u) => `${a}1 ${u}`);
const UNNOON = Object.entries(ARCS).map(([id, u]) => [new RegExp(`(${GR[id].en}(?: retrograde)?(?: combust)?) \\d+ degrees? \\d+ minutes?`, 'g'), `$1 ${rangeSaid(u)}`]);
const unNoon = (x) => UNNOON.reduce((a0, [re, to]) => a0.replace(re, to), x);
const DROP_DG = new Set(Object.entries(ARCS).filter(([, u]) => Math.floor(mod360(u.lo)) !== Math.floor(mod360(u.hi))).map(([id]) => id)); // its drawn degree (whole degrees) changes during the day
const IDOF = new Map(['As', ...PLANETS].flatMap((id) => [[id, id], [LBL.graha(id), id]]));
const D1KEY = TK ? 'D1' : 'Chandra';
/** The D1's houses (its hit targets: North and East polygons, South rects) and its token rows: each token (text.tk)
    with the marks drawn after it (lagna-lord rule, R / C, dignity arrow, degree), its focus pill and dark halo; its
    width is the packer's (chart.js tokenWidth: the pill's 2 × 3.5, the abbreviation, 1 + R / C, 1.5 + 6 for the
    arrow, 2.5 + the degree), read from the drawn data-w. A row: the tokens on one baseline in one house. */
const D1_SEL = 3.5, D1_ARW = 1.5 + 6;
function d1Rows(svg) {
  const hits = [...svg.querySelectorAll('.hits .hit')].map((h) => (h.tagName === 'rect' ? { r: ['x', 'y', 'width', 'height'].map((k) => +h.getAttribute(k)), h } : { p: h.getAttribute('points').trim().split(/\s+/).map((q) => q.split(',').map(Number)), h }));
  const houseAt = (x, y) => hits.findIndex((q) => (q.r ? x >= q.r[0] && x <= q.r[0] + q.r[2] && y >= q.r[1] && y <= q.r[1] + q.r[3] : J.inConvex(q.p, x, y, 0.5)));
  const g = svg.querySelector('g[aria-hidden="true"]'); if (!g) return { rows: [], hits, houseAt };
  const pills = [...g.querySelectorAll('rect.pill-sel')]; const halos = [...svg.querySelectorAll('circle.halo')]; const items = []; let cur = null;
  for (const el of g.children) { if (el.tagName === 'rect') continue;
    if (el.classList.contains('tk')) { cur = { tk: el, els: [el], base: +el.getAttribute('y'), id: IDOF.get(el.textContent.trim()) || null }; items.push(cur); continue; }
    if (el.classList.contains('more-t')) { cur = null; continue; } if (cur) cur.els.push(el); }
  for (const it of items) { const tx = +it.tk.getAttribute('x'); it.pill = pills.find((r) => Math.abs(+r.getAttribute('x') + D1_SEL - tx) < 0.02) || null; it.x0 = it.pill ? tx - D1_SEL : tx;
    const dw = (cl) => { const e = it.els.find((q) => q.classList.contains(cl)); return e ? +e.dataset.w : null; }; const wm = dw('mk'), wd = dw('dg');
    it.dg = it.els.find((q) => q.classList.contains('dg')) || null; it.w = (it.pill ? 2 * D1_SEL : 0) + +it.tk.dataset.w + (wm === null ? 0 : 1 + wm) + (it.els.some((q) => q.classList.contains('arw')) ? D1_ARW : 0) + (wd === null ? 0 : 2.5 + wd);
    it.halo = halos.find((c0) => Math.abs(+c0.getAttribute('cx') - (it.x0 + it.w / 2)) < 0.02) || null; it.house = houseAt(it.x0 + it.w / 2, it.base - 4); }
  const byRow = new Map(); for (const it of items) { const k = `${it.house}|${it.base}`; if (!byRow.has(k)) byRow.set(k, []); byRow.get(k).push(it); }
  return { rows: [...byRow.values()].map((r) => r.sort((a, b) => a.x0 - b.x0)), hits, houseAt };
}
/** With the birth time unknown, a graha whose drawn degree changes during the birth day is laid out without it: its
    row is laid again (each token at the packer's gap from the last, the row on its old centre, its start on a whole
    pixel as chart.js renderRows), so no gap is left where a degree was. Narrower than the packed row, it stays in its
    house (the kit's chart audit held the wider one). */
function d1DropDegrees(svg) {
  const r2 = J.r2; let moved = 0;
  for (const row of d1Rows(svg).rows) { const drop = row.map((it) => (it.dg && it.id && DROP_DG.has(it.id) ? 2.5 + +it.dg.dataset.w : 0)); if (!drop.some(Boolean)) continue;
    const gaps = row.slice(1).map((it, i) => it.x0 - (row[i].x0 + row[i].w)); const ws = row.map((it, i) => it.w - drop[i]);
    const c0 = (row[0].x0 + row[row.length - 1].x0 + row[row.length - 1].w) / 2; const tot = ws.reduce((a, b) => a + b, 0) + gaps.reduce((a, b) => a + b, 0);
    let x = Math.round(c0 - tot / 2);
    row.forEach((it, i) => { const dx = x - it.x0; if (drop[i]) it.dg.remove();
      if (dx) { for (const e of it.els) { if (!e.isConnected) continue; if (e.tagName === 'line') { e.setAttribute('x1', r2(+e.getAttribute('x1') + dx)); e.setAttribute('x2', r2(+e.getAttribute('x2') + dx)); }
          else if (e.tagName === 'text') e.setAttribute('x', r2(+e.getAttribute('x') + dx)); else e.setAttribute('transform', `translate(${r2(dx)} 0)`); }
        if (it.pill) it.pill.setAttribute('x', r2(+it.pill.getAttribute('x') + dx)); if (it.halo) it.halo.setAttribute('cx', r2(+it.halo.getAttribute('cx') + dx - drop[i] / 2)); moved++; }
      else if (it.halo && drop[i]) it.halo.setAttribute('cx', r2(+it.halo.getAttribute('cx') - drop[i] / 2));
      x += ws[i] + (i < gaps.length ? gaps[i] : 0); }); }
  return moved;
}
/** The D1's key (the shipped .tr-d1-cap: exactly the marks this chart draws, each a drawn sample with its words, in the
    Observatory legend's grammar): the saffron As, the lagna lord's rule, the Moon's-sign ring, the house-1 mark of the
    Candra lagna chart, R / C, the dignity arrows, the dṛṣṭi hatch and the focus fill (a focus draws them), the degree.
    Read from the drawn chart after every mount, so a key never names a mark that is not drawn (no transit t-token: the
    chart draws none, kit request GS-K1). */
/** The numeral the D1 rings (the Moon's sign: chart.js draws circle.cring about that sign's text.snum), or null. */
function d1RingNum(svg) { const ring = svg.querySelector('circle.cring'); if (!ring) return null; const cx = +ring.getAttribute('cx');
  const t = [...svg.querySelectorAll('text.snum')].find((q) => Math.abs(+q.getAttribute('x') - cx) < 0.02 && Math.abs(+q.getAttribute('y') - +ring.getAttribute('cy')) < 12); return t ? t.textContent.trim() : null; }
function d1Key(el, svg) {
  const box = el.parentElement && el.parentElement.querySelector('.gs-d1-key'); if (!box) return;
  const sw = (inner, w) => `<svg width="${w}" height="14" viewBox="0 0 ${w} 14" aria-hidden="true">${inner}</svg>`; const items = [];
  if (svg.querySelector('text.tk.as')) items.push([sw('<text class="lg-ab as" x="0" y="11">As</text>', 16), 'Lagna']);
  const ll = svg.querySelector('line.ll'); const llT = ll && ll.previousElementSibling && ll.previousElementSibling.classList.contains('tk') ? ll.previousElementSibling.textContent.trim() : null;
  if (llT) { const w = Math.ceil(J.tw(llT, '600 11px Inter') * 2) / 2; items.push([sw(`<text class="lg-ab" x="0" y="10">${esc(llT)}</text><line class="lg-ll" x1="0" x2="${w}" y1="12.75" y2="12.75"/>`, Math.ceil(w) + 1), `${sa('lagna')} lord`]); }
  // the Moon's-sign ring: the chart's own ringed numeral (the natal Moon's sign, as the chart draws it), never typed
  // (one ring size for 1 to 12, as the chart's own ring: two tabular digits at 10 px fit inside it)
  const rn = d1RingNum(svg); if (rn) items.push([sw(`<circle class="lg-ring" cx="8" cy="7" r="6.5"/><text class="lg-num gs-n10" x="8" y="10.5" text-anchor="middle">${esc(rn)}</text>`, 16), 'Moon’s sign']);
  if (!TK && svg.querySelector('.lagna-mark, .lagna-edge')) items.push([sw('<line class="lg-ll" x1="3" x2="13" y1="4" y2="4"/><line class="lg-ll" x1="1" x2="15" y1="7.5" y2="7.5"/>', 16), 'house 1 = the Moon’s sign']);
  const mk = [...svg.querySelectorAll('text.mk')].map((t) => t.textContent).join('');
  const rc = [mk.includes('R') && '<b>R</b> retrograde', mk.includes('C') && '<b>C</b> combust'].filter(Boolean); if (rc.length) items.push(['', rc.join(' · ')]);
  const arw = [...svg.querySelectorAll('path.arw')].map((p) => { const m = /^M[\d.]+ ([\d.]+)V([\d.]+)/.exec(p.getAttribute('d') || ''); return m && +m[2] < +m[1] ? 'up' : 'down'; });
  if (arw.length) { const up = arw.includes('up'), dn = arw.includes('down'); items.push([sw(`${up ? '<path class="lg-arw" d="M4 12V3M1.7 5.4 4 3l2.3 2.4"/>' : ''}${dn ? `<path class="lg-arw" d="M${up ? 12 : 4} 3v9M${up ? 9.7 : 1.7} 9.6 ${up ? 12 : 4} 12l2.3-2.4"/>` : ''}`, up && dn ? 16 : 8), [up && 'exalted', dn && 'debilitated'].filter(Boolean).join(' · ')]); }
  if (svg.querySelector('polygon.h-rel')) items.push([sw('<rect class="lg-focus" x=".5" y="1.5" width="15" height="11" rx="2"/>', 16), `focus ${sa('bhāva')}`]);
  if (svg.querySelector('polygon[fill^="url(#hatch"]')) items.push(['<span class="lg-hatch" aria-hidden="true"></span>', `full ${sa('dṛṣṭi')}`]);
  if (svg.querySelector('text.dg')) items.push(['', 'degrees truncated']);
  const html = items.map(([a, t]) => `<span class="lk">${a}<span>${t}</span></span>`).join(''); if (box.innerHTML !== html) box.innerHTML = html;
}
K.MOUNTS.companionChart = (el) => {
  MOUNT0(el); if (!el.closest('.gs-d1')) return; const svg = el.querySelector('svg.chart'); if (!svg) return;
  if (TK) { for (const h of svg.querySelectorAll('.hit')) h.setAttribute('aria-label', sing1(h.getAttribute('aria-label') || '')); d1Key(el, svg); return; }
  for (const h of svg.querySelectorAll('.hit')) h.setAttribute('aria-label', sing1(unNoon(h.getAttribute('aria-label') || '')));
  d1DropDegrees(svg); d1Key(el, svg);
  svg.setAttribute('aria-label', (svg.getAttribute('aria-label') || '').replace(/^(Candra lagna|Chandra) chart/, 'Candra lagna chart').replace(/, Lagna (\S+)$/, (m0, sg) => `, houses from the Moon's sign, ${sg}; the birth time is unknown, so there is no Lagna`));
};
/** The D1 panel (the shipped Transit view's, drawn at its 400 px), with the birth time unknown the Candra lagna chart,
    its caption giving the Moon's day range in its sign, its spoken list the ranges (never a noon degree). */
function d1Panel() {
  let h = K.companion.panel(c, { key: D1KEY, table: false, ref: 400, scheme: TK ? 'natal' : 'natal, from the Moon', cls: 'gs-d1' })
    .replace(/(<div class="chartwrap"[^>]*><\/div>)/, '$1<div class="legend gs-d1-key" data-role="legend" aria-label="D1 legend"></div>');
  if (TK) return sing1(h); const ms = G.natal.moonSign; const lo = degIn(MRANGE[0], ms), hi = degIn(MRANGE[1], ms);
  h = h.replace(/(<span class="cap">Lagna = Moon <span class="lg">[^<]*<\/span>)/, `$1 <span class="num mo-rg" title="${esc(`The Moon during the birth day: ${SIGNS[ms].iast} ${J.dmIn(lo)} to ${J.dmIn(hi)} (the birth time is unknown)`)}">${J.dmIn(lo)}–${J.dmIn(hi)}</span>`);
  return sing1(unNoon(h));
}
/** The D1 companion against T-STATE: no Lagna token, no noon degree drawn or spoken for a graha whose degree the birth
    day leaves open; with the time known, the D1 at its shipped 400 px wherever its panel has the room. */
/** Kit requests this page depends on (the kit is shared: a page asks, the kit owner decides). Tracked in
    __verify.instruments.gocara.kitRequests so the gate's output and every review carry them until closed. The owner's
    rulings: GS-K1 and GS-K2 are recorded prototype limits (R-B); GS-K7, the gate's I4 NOTE, is closed (R-A). */
const KIT_REQUESTS = [
  { id: 'GS-K1', limit: 'R-B', file: 'js/kit.js companionPanel / MOUNTS.companionChart + ../js/chart.js', what: 'the D1 companion with the transit overlay (the shipped Transit view draws natal + t-tokens in one chart, ChartView forceOverlay, and keys them in .tr-d1-cap: the t token and the dashed separator); chart.js has no overlay option, so the Traditional view draws the natal D1 beside the cakra, whose inner ring carries the transits' },
  { id: 'GS-K2', limit: 'R-B', file: 'js/kit.js MOUNTS.companionChart + ../js/chart.js', what: 'the companion chart in the labels script (?labels=hi: graha tokens K.label.graha, R / C as the shipped markerText व / अ, the caption sign and lord) and a labels-hi chart audit; chart.js draws ids, so the D1 stays Latin under labels=hi' },
  { id: 'GS-K3', blocker: false, file: 'tools/gate.cjs plan()', what: 'gate loads for the strands view with zoom (zoom=120, unknown zoom=12 at 1280) and pins (c2 pins=Sa,Ju; polar pins=Ra,Ke): the station-by-staff letters are reachable there (this page sweeps them itself)' },
  { id: 'GS-K4', blocker: false, file: 'tools/gate.cjs T-STATE', what: 'T-STATE for the companion: the D°MM′ degree text, the .lagna-mark on the Moon sign, the lord caption (held here by auditD1)' },
  { id: 'GS-K5', blocker: false, file: 'tools/gate.cjs PAGE_BARE', what: 'the bare check reads its selectors only: a page-level panel hidden by the page (.gled, .gs-gt) is not checked' },
  { id: 'GS-K6', blocker: false, file: 'tools/gate.cjs', what: 'a load with both R and C on one graha (the C marker beside R in a 10 px run)' },
  { id: 'GS-K7', closed: 'R-A', file: '../js/chart.js size classes', what: 'R / C markers drawn under 10 px in the companion chart (gate NOTE text-10px)' },
  { id: 'GS-K8', blocker: false, file: '../js/core.js spokenDeg', what: '"1 minutes" / "1 degrees": the plural is not agreed (this page fixes its own D1 text, sing1)' },
];
function auditD1() {
  const box = document.querySelector('.gs-d1'); if (!box) return; const err = (m) => window.__errors.push(`D1 companion: ${m}`); const V = window.__verify.instruments[ID] || {};
  const cw = box.querySelector('.chartwrap'); const sv = box.querySelector('svg.chart');
  if (cw && sv && cw.getClientRects().length) { const want = Math.min(400, Math.floor(cw.getBoundingClientRect().width - 36)); if (+cw.dataset.s !== want) err(`drawn at ${cw.dataset.s} px, its panel gives ${want}`); V.d1Size = +cw.dataset.s; }
  // token spacing: in every row, each token at most 1.5 × the packer's gap (its size class) from the last: a dropped
  // degree (unknown time) never leaves its hole
  V.kitRequests = KIT_REQUESTS.map((r) => `${r.id}${r.limit ? ` (a recorded prototype limit, ${r.limit})` : r.closed ? ` (closed, ${r.closed})` : r.blocker ? ' (blocker)' : ''}: ${r.file}: ${r.what}`);
  if (sv && cw) { const z = J.sizeClass(+cw.dataset.s); let rows = 0, worst = 0;
    for (const row of d1Rows(sv).rows) { if (row.length < 2) continue; rows++; for (let i = 1; i < row.length; i++) { const gp = row[i].x0 - (row[i - 1].x0 + row[i - 1].w); worst = Math.max(worst, gp);
      if (gp > 1.5 * z.gap + 0.01 || gp < -0.01) err(`${row[i - 1].tk.textContent} and ${row[i].tk.textContent} ${gp.toFixed(1)} px apart (the packer's gap ${z.gap} px)`); } }
    V.d1Spacing = { rows, worstGap: Math.round(worst * 100) / 100, gap: z.gap }; }
  // the key's Moon's-sign sample is the numeral the chart rings, and that is the natal Moon's sign (no typed numeral)
  if (sv) { const rn = d1RingNum(sv); const kn = box.querySelector('.gs-d1-key .lg-num'); const want = String(G.natal.moonSign + 1); V.d1MoonKey = { ring: rn, key: kn ? kn.textContent : null, moonSign: want };
    if (sv.querySelector('circle.cring') && rn !== want) err(`the ring is on ${rn}, the natal Moon's sign is ${want}`);
    if (rn && (!kn || kn.textContent !== rn)) err(`the key's Moon's-sign sample reads ${kn ? kn.textContent : 'nothing'}, the chart rings ${rn}`);
    if (!rn && kn) err(`the key shows a Moon's-sign ring (${kn.textContent}) the chart does not draw`); }
  if (TK || !sv) return;
  if (sv.querySelector('text.tk.as')) err('a Lagna token with the birth time unknown');
  // the Lagna mark (North: the two rules at house 1's apex; South: the corner rules; East: the edge) stands on the
  // Moon's sign: the Candra lagna chart's house 1
  { const R = d1Rows(sv); const mk = sv.querySelector('.lagna-mark, .lagna-edge'); let at = null;
    if (mk && mk.tagName === 'line') { const ls = [...sv.querySelectorAll('line.lagna-mark')]; at = [ls.reduce((a, l) => a + (+l.getAttribute('x1') + +l.getAttribute('x2')) / 2, 0) / ls.length, ls.reduce((a, l) => a + (+l.getAttribute('y1') + +l.getAttribute('y2')) / 2, 0) / ls.length]; }
    else if (mk) { const p = mk.getAttribute('points').trim().split(/\s+/).map((q) => q.split(',').map(Number)); at = [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length]; }
    const hi = at ? R.houseAt(at[0], at[1]) : -1; const lab = hi < 0 ? '' : R.hits[hi].h.getAttribute('aria-label') || ''; const ms = G.natal.moonSign;
    if (!mk) err('no Lagna mark on the Candra lagna chart'); else if (!lab.startsWith(`House 1, ${SIGNS[ms].iast} `)) err(`the Lagna mark is on “${lab.split(';')[0]}”, not house 1 = the Moon's sign ${SIGNS[ms].iast}`);
    V.d1LagnaMark = lab.split(',').slice(0, 2).join(','); }
  let cur = null; for (const t of sv.querySelectorAll('text')) { if (t.classList.contains('tk')) cur = IDOF.get(t.textContent.trim()) || null; else if (t.classList.contains('dg') && cur && DROP_DG.has(cur)) err(`${cur}'s noon degree drawn`); }
  const said = [...sv.querySelectorAll('.hit')].map((x) => x.getAttribute('aria-label')).concat([...box.querySelectorAll('ol.sr-only li')].map((x) => x.textContent));
  for (const id of Object.keys(ARCS)) if (said.some((x) => new RegExp(`${GR[id].en}(?: retrograde)?(?: combust)? \\d+ degrees? \\d+ minutes?(?!s? to )`).test(x))) err(`${GR[id].en} spoken at its noon degree`);
  if (/\bAscendant\b|Lagna [A-Z][a-z]+$/.test(sv.getAttribute('aria-label') || '')) err(`the chart's name gives a Lagna (“${sv.getAttribute('aria-label')}”)`);
}
/** The Reference segment: the full name at 1440 and up, the gutter key (Mo, As, Ar) below it, the name always in the
    button's accessible name and title (so the 448 px title row keeps the stepper's word). */
const REF_LONG = { candra: 'Candra', lagna: 'Lagna', mesa: 'Meṣa' };
const REF_TITLE = { candra: `the natal Candra${MRANGE ? "'s range" : ''}, houses from the Moon's sign`, lagna: 'the natal Lagna, houses from the Lagna sign', mesa: 'Meṣa 0°, houses from Meṣa' };
const refSeg = () => `<div class="seg gs-ref" role="radiogroup" aria-label="Reference">${REF_ORDER.map((r) => `<button role="radio" aria-checked="${r === st.ref}" aria-label="${esc(`${REF_LONG[r]} (${REF_KEY[r]})`)}" title="${esc(`Reference: ${REF_TITLE[r]} (R cycles)`)}"><span class="rf-l" lang="sa-Latn">${REF_LONG[r]}</span><span class="rf-s"${lngA}>${esc(REF_KEY[r])}</span></button>`).join('')}</div>`;
/** Every stepper on the page shows its event's name as text (the word between its arrows), at every width. */
function auditSteppers() {
  for (const sp of document.querySelectorAll('.ic-step')) { const cd = sp.closest('.icard'); if (cd && !K.card.open(cd.dataset.inst)) continue; /* a collapsed card shows no controls */ const l = sp.querySelector('.lbl'); const r = l && l.getBoundingClientRect(); const shownL = !!l && getComputedStyle(l).display !== 'none' && r.width > 0 && l.textContent.trim();
    if (!shownL) window.__errors.push(`stepper ${sp.dataset.stepper}: its event's name is not shown`); else if (l.scrollWidth > l.clientWidth + 0.5) window.__errors.push(`stepper ${sp.dataset.stepper}: its name is cut`); }
}
/** R-G: the note on an ?at= the page could not show as asked. While the view instant is still the one the link opened
    at, it says what the page shows now; once the instant moves (a step, N, an event, a click), it says what the link
    asked and where the page opened, in the past tense, so it never names a day the page no longer shows (atMoved). */
const atMoved = () => { const a = st.atAsked; const i = K.bus.state.instant; return a.bad !== undefined ? i !== 'now' : i !== a.shown; };
function atSay() {
  const a = st.atAsked; const span = `${spDate(C0)} to ${spDate(C1)}`; const was = atMoved();
  if (a.bad !== undefined) return was ? `The link’s date “${a.bad}” was not a date (write YYYY-MM-DD or a Julian day): the page opened at now.`
    : `The link’s date “${a.bad}” is not a date (write YYYY-MM-DD or a Julian day): the view is at now.`;
  return was ? `The link asked for ${spDate(a.jd)}, ${a.after ? 'after' : 'before'} the transits this page has (${span}): the page opened at ${spDate(a.shown)}, their ${a.after ? 'last' : 'first'} day, instead.`
    : `The link asks for ${spDate(a.jd)}, ${a.after ? 'after' : 'before'} the transits this page has (${span}): it shows ${spDate(a.shown)}, their ${a.after ? 'last' : 'first'} day, instead.`;
}
function atNote() {
  const a = st.atAsked; if (!a) return '';
  return `<div class="callout gs-at" role="note" data-at="${a.bad !== undefined ? 'unread' : a.after ? 'after' : 'before'}" data-moved="${atMoved() ? 1 : 0}">${J.ico('warn', 's14')}<span>${esc(atSay())}</span></div>`;
}
function syncAtNote() { if (!st.atAsked) return; const n = document.querySelector('.gs-at'); if (!n) return; const m = atMoved() ? '1' : '0'; if (n.dataset.moved === m) return; n.dataset.moved = m; n.querySelector(':scope > span').textContent = atSay(); }
function page() {
  syncA11y(null); // the spoken lists (= Copy as text) exist before the cards are drawn, and while collapsed (I1, T-A11Y)
  { const t = K.bus.instantJd(); K.a11y.set(CID, cakraSpoken(t, rowsAt(t))); }
  // the view bar (the page's side of the chart header): the window's zoom (the strands view's), then the view. The
  // view instant is the time bar's (I5: ← / → step it a day, ⇧ 30 days, N returns to now); the strands card header
  // carries the event stepper [ ]
  const kb = (act, k, title) => `<button class="ctl kb1" data-act="${act}" title="${esc(title)}" aria-label="${esc(title)}"><kbd>${k}</kbd></button>`;
  const right = `<span class="vb-g gs-win" data-inst-ui${st.view === 'strands' ? '' : ' hidden'}><span class="lbl">Window</span>${kb('zout', '−', 'Zoom out: a longer window (−)')}${kb('zin', '+', 'Zoom in: a shorter window (+)')}</span>`
    + `<span class="gs-vw" data-inst-ui>${J.seg('Transit view', [['trad', 'Traditional'], ['strands', 'Strands']], st.view)}</span>`;
  const step = K.stepper({ id: 'gocara-event', event: 'station or ingress', label: 'Event', keys: ['[', ']'], onStep: stepEvent, card: ID });
  const controls = `<span class="gs-refk">Ref</span>${refSeg()}`
    + `<button class="ctl gs-bodies" aria-expanded="${st.menu}" aria-controls="gs-layers" aria-label="Layers" title="Layers: the strands, the natal staff lines and the background (kakṣyā)">${J.ico('layers', 's12')}<span class="lbl">Layers</span></button><div class="gs-menu" id="gs-layers" role="group" aria-label="Layers"${st.menu ? '' : ' hidden'}>${menuHtml()}</div>${step}`;
  const card = K.card({ id: ID, title: 'Gocara Strands', deva: 'गोचर', controls, minW: WIDE.matches ? 640 : 480, aria: `Gocara Strands: a graphic ephemeris of the transits against the natal ${MRANGE ? "Moon's range" : 'Moon'}` });
  const tv = st.view === 'trad';
  const cakra = K.card({ id: CID, title: 'Nakṣatra Cakra', deva: 'नक्षत्र चक्र', caption: 'natal outside · transits inside', minW: tv ? CAKRA_W : undefined, aria: 'Nakṣatra Cakra: the natal grahas on the outer ring, the transits inside, at the view instant (the shipped transit wheel)' });
  // the Traditional view is the shipped Transit view: the charts row (the D1 | the wheel), the gocara panel with its SAV
  // strip, the Śani panel (Saturn's periods, birth to 80 years), each panel at the shipped padding
  const goc = `<section class="panel gs-gt" data-min-w="${GT_W + 2 * PANEL_PAD}" data-companion="gocara" aria-label="Gocara table"><div class="gt-h"><span class="ic-t">${sa('Gocara')}<span class="deva" lang="sa-Deva">गोचर</span></span><span class="h-note gt-cap"></span><span class="grow"></span>`
    + `<span class="h-note gt-src" title="${esc(`Gocara from the natal Candra sign: ${PD.work} ${PD.favourable} (favourable houses) and ${PD.vedha} (vedha)`)}">${sa(PD.work)} ${PDCH}</span>${bavTag()}${nodeTags()}</div>${AV ? `<div class="h-note gt-k">${pmark(true)} / ${pmark(false)}: the ${sa('kakṣyā')} lord gave / withheld a point (${sa('rekhā')} / ${sa('bindu')})</div>` : ''}<div class="gc-goc"></div><div class="gc-sav"></div></section>`;
  const sani = `<section class="panel gs-sani" data-min-w="${SANI_W + 2 * PANEL_PAD}" data-companion="sani" aria-label="Śani: Saturn's periods"><div class="gt-h"><span class="ic-t">${sa('Śani')}<span class="deva" lang="sa-Deva">शनि</span></span><span class="h-note" title="${esc(`Dates in IST (UTC+05:30). The timeline is drawn to the pixel (now on a whole pixel, the view instant on a half pixel, as the shipped Transit view's Saturn panel): the list below gives each date exactly`)}">Saturn’s periods, birth to ${SL_W.years} years · dates IST</span><span class="grow"></span>${saniTags()}</div><div class="gc-sani"></div></section>`;
  const led = `<section class="panel gled" data-min-w="450" data-companion="ledger" aria-label="Transit ledger"><div class="gt-h"><span class="ic-t">Ledger</span><span class="h-note gl-cap"></span></div><div class="gc-led"></div></section>`;
  const canvas = `${atNote()}<div class="vview tv" data-view="trad"${tv ? '' : ' hidden'}><div class="tr-top${tv ? ' irow' : ''}">${d1Panel()}${tv ? cakra : ''}</div>${goc}${sani}</div>`
    + `<div class="vview gs${tv ? '' : ' irow'}" data-view="strands"${tv ? ' hidden' : ''}>${card}${tv ? '' : cakra}${led}</div><div class="sr-only" id="gs-live" aria-live="polite"></div>`;
  return K.shell({ canvas, right, section: 'Transit', label: 'Gocara Strands' });
}
/** Warm the text-metric cache with the strings a scrub can meet (the axis's years, months and days, the named station
    labels, the thinned note, the Śani lane's hints): a first-time measurement inside a scrub frame forces a layout of
    the whole page (the last frame's DOM is dirty), which alone breaks the frame budget. Run before data-ready (it
    measures in the DOM). */
function warmMetrics() {
  for (let y = 1990; y <= 2070; y++) J.tw(String(y), F.axy);
  for (let m = 0; m < 12; m++) { J.tw(MON[m], F.ax); for (let d = 1; d <= 31; d++) J.tw(`${MON[m]} ${d}`, F.ax); }
  for (let d = 1; d <= 31; d++) J.tw(String(d), F.ax);
  for (const g of Object.keys(GR)) for (const L of ['R', 'D']) J.tw(`${GL(g)} ${L}`, F.stn);
  for (let n = 1; n <= 60; n++) { J.tw(`${n} in Ledger`, F.gk); J.tw(`Ledger: ${n}`, F.gk); }
  const ym = (t) => fD(t).slice(0, 7);
  for (const [key] of ZONES) { const name = zText(key); for (const m of G.saturn[key].merged) for (const s0 of [`next: ${name} from ${ym(m.start)} ›`, `${name} from ${ym(m.start)} ›`, `‹ previous: ${name} ended ${ym(m.end)}`, `‹ ${name} to ${ym(m.end)}`]) J.tw(s0, F.zh); }
}
K.boot(() => page(), (root) => {
  // I5: the time bar's instant, stepped a day (⇧ 30 days) within the generated coverage
  K.time.configure({ step: 1, bigStep: 30, min: C0 + 1e-6, max: C1 - 1e-6, stepLabel: '1 day', bigLabel: '30 days' });
  renderCompanion(); wire(root); syncControls(); updateMenu(); menuAudit(); warmMetrics(); WIDE.addEventListener('change', tierChanged);
  // the cakra's rule line refits in the frame its card changes width (a sibling card collapsed or expanded, the view
  // switched): the kit re-draws the drawing one frame later, after its audit, and the line must not be stale for it
  const cr = document.querySelector(`[data-rule="${CID}"]`); if (cr && window.ResizeObserver) new ResizeObserver(() => { if (K.card.open(CID)) cakraRule(null, true); }).observe(cr);
  root.addEventListener('click', (e) => { const z = e.target.closest('[data-act]'); if (z) zoom(z.dataset.act === 'zin' ? 1 : -1); });
  // audits run after the companions exist (T-EQ reads the ledger and the gocara table)
  // ?at=: the instant was set before the time bar existed; one 'instant' event lets the kit's pill read "At …" (this
  // page's own listener skips it: everything is drawn at that instant already, and nothing is announced)
  if (K.bus.state.instant !== 'now') { st.atBoot = true; K.bus.setInstant(K.bus.state.instant, 'query'); st.atBoot = false; }
  audit(); auditCakra(); auditTable(); auditSani(); auditD1(); auditSteppers(); st.booted = true;
  // the Śani timeline follows its panel's width (a re-draw only when the width changed: the page stays idle)
  const tl = document.querySelector('.gc-sani .sat-tl'); if (tl && window.ResizeObserver) new ResizeObserver(() => renderSani()).observe(tl);
  // the rule lines are fitted by measurement: a face that loads after the first fit (lazily, on first use) can make one
  // overflow, so it is fitted again then (only then: a fitting line is never rewritten, the page stays idle)
  const refit = () => { const el = document.querySelector(`[data-rule="${ID}"]`); if (el && st.lastCks && K.card.open(ID) && !ruleFits(el)) { st.ruleKey = ''; setRule(st.lastCks); }
    const cr = document.querySelector(`[data-rule="${CID}"]`); if (cr && cr.firstChild && K.card.open(CID) && !cakraRuleFits(cr)) { delete cr.dataset.key; cakraRule(null, true); } };
  document.fonts.addEventListener('loadingdone', refit);
  // the page's state and renderers, for the review sweeps (tools that drive the reachable states in one window); sweepInfo:
  // what a sweep needs to aim its states (the ledger's events, the pinnable natal grahas and the staff longitudes)
  window.__gs = { st, renderStrands, renderCompanion, renderCakra, setRef, zoom, pan, rowsAt, audit, auditCakra, GOC, flushNow, ensureVisible, stopPan, clampWindow, build: () => build(body()),
    sweepInfo: () => ({ events: EV, pinnable: PINNABLE.filter(fixedPin), natal: Object.fromEntries(PINNABLE.map((g) => [g, N.bodies[g].lon])), dy: (a, b) => KPX * sdiff(a, b),
      staffLon: { Mo: MOON_C, ...(MRANGE ? { MoLo: MRANGE[0], MoHi: MRANGE[1] } : {}), ...(TK ? { As: G.natal.lagnaLon } : {}) }, fixedStaffs: [...(TK ? ['As'] : []), ...(MRANGE ? ['MoLo', 'MoHi'] : ['Mo'])],
      ZOOMS, STRAND_ORDER, DEFAULT_BODIES: ['Sa', 'Ju', 'Ra', 'Ke'], offeredAt: (g, z) => z <= LIMIT[g] + 0.05, C0, C1, REF, refs: REF_ORDER, focusable: TK ? [...NINE, 'As'] : NINE }) };
  // the reference SHIFT a user starts (the Reference segment, R): the next reference in the cycle
  window.__motion = { ref: () => setRef(REF_ORDER[(REF_ORDER.indexOf(st.ref) + 1) % REF_ORDER.length]) };
  const D0 = [st.t0, st.t1]; const I0 = K.bus.state.instant;
  // perf hooks call what the input handlers call. A scrub step is the time bar's ⇧→ (K.time.step(1, true), 30 days),
  // flushed as its frame is, from the window's start on across its edges (the pans they start fly meanwhile) and back
  // at the coverage's end, in whichever view is shown (the Traditional view moves its companions, never the strands);
  // a SHIFT frame is startShift (at p = 0, as the click), the per-frame translate, and the landing at p = 1
  window.__perf = { id: ID,
    scrub: (i) => { if (i === 0) { st.perfDir = 1; setInstant(st.t0 + 1, 'time'); flushNow(); document.documentElement.getBoundingClientRect(); return; } if (!st.perfDir) st.perfDir = 1; // a call from i > 0 (the reduced-motion check's single step) heads forward
      const jd = K.bus.instantJd(); if (jd + 30 * st.perfDir > C1 - 1e-6 || jd + 30 * st.perfDir < C0 + 1e-6) st.perfDir = -st.perfDir; K.time.step(st.perfDir, true); flushNow(); document.documentElement.getBoundingClientRect(); }, // the frame's style and layout, inside the timed region
    morph: (p) => { if (p === 0 || !st.shift) { finishXf(); if (st.ref !== 'candra' || !st.B) { st.ref = 'candra'; st.lref = REF.candra; renderStrands({}); } startShift('mesa'); } const v = REF.candra + sdiff(REF.mesa, REF.candra) * K.bezier(0.2, 0, 0, 1)(p);
      if (p >= 1) { st.lref = REF.mesa; landShift(); } else { st.lref = v; shiftFrame(v, p); } body().getBoundingClientRect(); },
    reset: () => { cancelShift(); stopPan(); finishXf(); st.scrubbing = false; clearTimeout(st.scrubT); st.ref = 'candra'; st.lref = REF.candra; st.t0 = D0[0]; st.t1 = D0[1]; st.ledgerStale = true; st.pre = null;
      K.bus.setInstant(I0, 'time'); flushNow(); st.seekPrev = undefined; syncControls(); renderStrands({ audit: true }); } }; // the audit renders the ledger for the reset window
  // ?frame=f: the SHIFT Candra → Meṣa frozen at f, started by the same path as a click on the Meṣa segment
  if (K.motion.frame !== null) { const b = document.querySelector('[aria-label="Reference"] button:last-child'); if (st.ref !== 'mesa' && b) b.click(); }
}, { states: ['ref', 'c2', 'polar', 'unknown'], instrumentView: { view: 'strands' },
  // the full gate also loads: R-G, an ?at= past the coverage's end (the strands) and one before its start (the
  // Traditional view), clamped and said; zoom × pins states where stations and staff lines meet (the review's cases:
  // the page's own sweep covers the rest); c2 at zoom 120, where Śani's R and D stations sit close (a named letter beside
  // the other station: the association audit); c2 at 1 month from 2030-10-08, where Śani runs 1.6–1.9 px under Ketu's
  // double hairline the whole window and is named by a partner label tied to the joint ink (no slot beside it is free);
  // c2's Strands view on 2032-06-08, six transits within 18° of Vṛṣabha in its small cakra: the ring is laid out again
  // and packed closer (ringPlace), where the first layout left a label out;
  // the coverage's end under unknown time; the Layers menu open
  gateModes: [{ view: 'strands', at: '2040-03-01' }, { at: '2020-01-01' }, { view: 'strands', zoom: 120, pins: 'Sa,Ju,Ra' }, { view: 'strands', zoom: 1, pins: 'Su,Ma,Me' },
    { view: 'strands', chart: 'polar', zoom: 120, pins: 'Ju,Ma,Ke' }, { view: 'strands', chart: 'c2', zoom: 120 }, { view: 'strands', chart: 'c2', zoom: 1, at: '2462792.6' }, { view: 'strands', chart: 'c2', at: '2032-06-08' }, { view: 'strands', chart: 'unknown', zoom: 60, at: '2040-03-01' }, { view: 'strands', menu: 'bodies' }] });
})();
