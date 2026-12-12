//# allFunctionsCalledOnLoad
/* =============================================================================================
   02 · Bhāva River (INSTRUMENTS.md T1-02, I01). The Viṃśottarī lanes (MD, AD, PD), each segment carrying a link body:
   does the period's lord rule or occupy bhāva X (solid), cast full dṛṣṭi on X, sit with its lord or aspect it (tint),
   or neither (empty); a rail under it when the lord also rules the 6th, 8th or 12th from X. Between MD and AD, the
   relation strip (BPHS 52–60). Under PD, the stack row: an I-beam (a bar with a tick at each end) wherever the MD, AD
   and PD lords all rule or occupy X, its dates with the range they take at ±U (every boundary moves together), and,
   when none is in view, a pointer to the nearest one ("next 2044-10 ±58 d ›": its start month, and the spread every
   boundary takes at ±U in the ±U key's words, never "A to B", which on this page is a span; A / ⇧A). Below, Guru and Śani in gocara
   to X (solid in X, outline aspecting X) and a bracket where both relate. Birth-time uncertainty has its own channel,
   never the tier's tone or the body's size: a --caution-wash over the label band covering the true union of the
   boundaries' envelopes (a boundary before birth counts when its envelope reaches past birth; nothing is washed before
   birth); where that union covers more than half of a row's span after birth, or its envelopes stand one every 12 px
   or less (rowMode), the row is not washed bar by bar: its key turns caution with "±" after it and the widest
   envelope in whole days under it, inside the key column ("231 d"; the ±U key rounds the same way, titles keep one
   decimal and give the date spread). Link bodies are always
   full height. The promise card on the left states X itself, counted from the reference it names (under Candra: "the
   Nth from Candra = house n from the Lagna", and the house it selects is that one, held equal to the inspector by
   echoAudit), and keys each graha line to the river with the tier's own swatch (solid, tint, rail). The shipped Daśā surfaces
   stay first-class: the card's head (title, Lanes, the shipped five-fact line), the view bar (system switch, Sibling,
   Level, Now), the treegrid and the period inspector are the shipped ones (screens.js), the head drawn by K.card
   (collapse persists, R11 / I1); the river adds the Link column to the tree (Link to X over its reference, in the
   legend's words, "rules", "occupies", "aspects", "with L10", "aspects L10", and the rail as lordship in the traditional
   notation, "L8 from 10", the lord of the 8th from 10, held equal to the river word for word, T-EQ) and three inspector sections after the shipped ones, and the
   tree and inspector state certainty the same way in both lanes modes. The card opens on Periods (the shipped lanes,
   R11); Bhāva is the second segment (?lanes=bhava), and a blind read (?bare=1) opens on Bhāva with no caption, legend
   or ±U key. Gate states: ref, c2 (exact birth time: no envelope, no wash, U 0), polar (the Lagna's stability windows
   are not computed there: Ref is forced to Candra and the control, the promise card, the rule's tag and the inspector
   say so in the engine's words, with its source; times in Europe/Oslo at each instant's own offset) and unknown (the S4
   candidate chooser replaces the stack; no daśā tree is drawn without a birth time). The spoken list (K.a11y.set) is
   the Copy-as-text list: every period drawn with its link, its relation to the Mahādaśā lord where the strip marks it
   (in words: "the 4th from the Mahādaśā lord, a kendra, trikoṇa or 11th"; the strip's ▵ ▾ are not read out) and its
   ±U start range, every gocara span drawn and the double-transit windows.
   Data: INST.natal.vimshottari (oracle tree) and INST.br (tools/gen_02-bhava-river.py: DA1 links, DA2 envelope,
   DA4 relations, GO1–GO3 transit spans, the co-lord variant's effect, the bhāva glosses with their citation, all from
   Swiss Ephemeris via the oracle or the generator's cited tables); the tree, inspector and promise-card SAV mean read
   K.state.c (the engine chart of the active state). The river's own marks map generated values to
   geometry, count and compare engine numbers (D24: sum, min / max, equality) and compute no astrology. D24 exception,
   inherited from the shipped surfaces and pending engine fields (SCOPE): the ported tree and inspector still call
   core.js derivations in the renderer, as the app does: J.relPos (Between the lords, and the relation audit's
   comparison, labelled "core relPos"), J.ownedSigns + J.houseOf (Lords in the natal chart, and a lord's house counted
   from Candra), J.childrenOf (PD boundaries of the tree and inspector), J.changesAfter and J.stateTags.
   Kit extensions kept in this file (the kit is shared): full-precision time-mapped primitives (rectT / vlineT /
   hlineT / outlineT register through S._reg; S.line rounds to 3 decimals, which at 120 years is ~10 min), the period
   inspector (the shipped dashaInspector generalised to any period, plus the river's sections), coordinate hit-testing
   (no per-segment hit nodes), the pin knock-out pass, T-TIME for rect right edges and the pin, T-EQ for div tree
   rows, T-COUNT from the DOM (a solid drawn under 1 px is tallied, never dropped), a tier audit (tone = data-link), a
   legend audit (every reason is named), an envelope audit (wash = union of envelopes), a rung audit (A1), a 10 px type
   floor (I4), tree clip, head and inspector spill and pin-opacity checks, the card-inspector echo (echoAudit), a zone
   audit (every shown time against Intl at birth, now, mid-January and mid-July), plain-text titles, the lanes' pin per
   lane, a rule-line fit ladder, a control-row fit ladder, a head fact fold, and a cross-fade of layers for SHIFT.
   Deviations (listed): (1) none left for the default: the prototype opens on Periods as the app does (R11). The page
   declares instrumentView {lanes: 'bhava'} and the gate runs its jobs on that view too, so Bhāva is gated in the same
   run. (2) The bhāva kāraka row (BPHS 32.31–34) is not drawn:
   neither the oracle nor the engine has a kāraka table, and the page never types one.
   (3) Label grammar: a key and its yyyy-mm share one line in the 22 px label band (DESIGN §4.7 puts the date under the
   key in the 28 px shipped lanes); the 6 px a second line needs would come out of the link body. (4) The events band
   (ST1) and the depth profile are not drawn: the three aligned rows carry the stack. (5) Boundary and Zoom (named, a
   24 px button per direction) and the link legend sit in the card's control row, not the view bar, which has no room
   for them beside the shipped controls at 1280; the ±U key sits at the right end of the caption band, beside the
   gocara legend it shares the band with. (6) The tree is the shipped grid at every width in both segments (Period at
   least its shipped minimum, every other column at its shipped width, the shipped gaps; shippedAudit holds each column
   against jyotish.css as laid out), except Age at start at 1280, 88 px (the shipped 76 clips an age of 100 y). The
   Link column goes in after Lord natal only where Period's surplus holds it and a gap (1600 and up at the reference
   sizes; linkLayout: its width is the widest cell of either reference at any X, 139 px with the rail's "L8 from 10",
   so it does not come and go with X); at 1280 and 1440, and with the card collapsed, the link is read in the river, its titles and the
   period inspector, the cells kept for a screen reader; T-EQ compares the river's record with the cells and with the
   inspector's Link rows. The rule line keeps its ref and nodes tags and folds "whole sign" and "AD from MD" into its
   title at 1280. (7) Window steps
   (keys + − [ ] N, arrows that pan, the Zoom and Boundary buttons, fits from a selection) are 320 ms SHIFTs, not SCRUB
   (T1-02 Motion), for object constancy; drag and wheel stay SCRUB. The time bar's ← → (K.time: 1 d, ⇧ 30 d) move the
   view instant: the river's pin and the Periods lanes follow it. (8) A1 hysteresis, only below its thresholds: a row
   drawing labels keeps them down to 22 px, fills down to 1.8 px, so a zoom resting on 24 or 2 px never flickers; a
   cold render is A1 exactly. (9) Geometry against the T1-02 numbers: relation strip 12 px (spec 8: the glyphs keep
   4 px clear of the MD rail and the AD row), so AD starts at 70 and PD at 112 (spec 66 / 108); caption rule 153.5
   (spec 151); Guru and Śani lanes 27 px (spec 24: a 10 px bar under a 10 px sign label, their em boxes clear); the
   double-transit bracket 4 px (spec 8: at 8 it would touch the Śani bar above); rail 2 px after a 2 px gap (spec 3 / 1:
   the same 4 px, split so the rail stands apart from a solid body of near tone); body 301 = control row 32 + river 269
   (spec 272: the control row carries the legend, and the stack row, 13 px, is added under PD so the all-three
   windows are a mark rather than an inference); legend words "with or aspects L10" name the tint's reasons (spec
   vocabulary: rules, occupies, aspects, —). (10) The shipped head keeps its five facts; when the head row would
   overflow (measured), Year folds first, then the derivation fact, and a folded fact moves to the foot in Periods (in
   Bhāva the foot is the rule line; the Source column and the status bar restate them). (11) Collapse folds the river
   or the lanes only: the head (title, segment, facts) stays, in both modes (the gate's collapse job runs on the
   default view, Periods). (12) Times: where the chart's zone changes its offset over the cycle (polar: Europe/Oslo),
   every time is that zone's wall time at its own instant, and the fact reads "Times Europe/Oslo"; the time bar's
   ribbons follow the same zone. The birth instant reads as entered (the stored UT1 lands a fraction of a second
   before the entered minute). (13) Routed to DESIGN: the shipped tree states certainty only in Bhāva's sense; here
   both lanes modes, Periods the default included, mark a status whose boundary envelope straddles now or the
   boundary with "?" ("NOW?", "past?"), so the Periods tree differs from the shipped one in those words. (14) Where a
   row's uncertain union covers more than half its span, or would draw a wash every 12 px or less, its spread is stated
   in the key column ("±", "231 d"), not as washes. (15) The promise card never reaches the bottom axis: where X
   depending on the birth time and a wide ?u= would push it there, it folds its lowest notes into their rows' titles
   (cardFit: "partial not drawn", the SAV mean, the matter varga's "unsure" as a caution value, the two birth-time lines
   as one); planSweep lays the card out at ±5/15/30/60 min, both references, every X, at boot under the gate. (16) The
   rail is written as lordship in the traditional notation, "L8 from 10" (the lord of the 8th from 10; river, tree and
   inspector, railNote; never a bare ordinal after a graha, "Ma 8th", which reads as a placement, nor "+8", which reads
   as a sum; notationAudit), and the card's swatches carry the rail stub under them where a listed graha also rules the
   6th, 8th or 12th from X. (17) The SAV note reads "mean
   28.0" (the shipped display truncates, as everywhere; INSTRUMENTS.md writes 28.0, ruling R-I): the BAV variant tag ("BPHS") is in
   the SAV row's title, as its uppercase form and the mean do not fit the 72 px value column together. (18) The AD of
   the MD lord itself carries no ▵ ▾ glyph (the relation is the lord to itself; the inspector's note says so). (19) A
   window with no birthday in it labels the age at its left edge; an empty gocara lane says "no relation to X in view"
   ("in view after birth" when the view holds birth, "none in view after birth" where that does not fit, "none" in
   a sliver after a late birth too narrow for either; the window's scope always stays, as the spoken list says it; the
   transits are computed from birth, so nothing is claimed before it, in the lanes, the spoken list or the inspector);
   the legend's rail key is "L6/8/12 from X" at every width.
   (20) R-F first paint (page script + page HTML + the first mount): the first mount draws, writes the spoken list and
   the rule line, and its audits run right after K.boot's wiring (bootAudit, as 08 and 10 do), not inside the timed
   mount; every later render audits inline. Wall times in an IANA zone read the generator's zone table (BR.zone:
   Python zoneinfo transitions over the cycle ±2 y, offset per second-exact span), not Intl (a fresh renderer pays
   ~5 ms of ICU setup for one DateTimeFormat); zoneTableAudit holds the table against Intl at every transition (k − 1,
   k, k + 1 min) and every 15 days, once per load after the first mount, and Intl stays the reader outside the table.
   The hidden spoken list is set in a system face (Arial; Inter's shaping of ~150 list lines cost 4.3 ms of the
   mount); its words are the visible ones. The control row tries its full rung first in place and lays out the
   shorter rungs as hidden, inert copies only when that overflows (one layout, not one per rung). (21) The caption's
   gocara legend shortens before it can meet the ±U key ("aspects X" without "in transit", then "both" for the
   double-transit bracket; legL), and the birth chip on the top axis goes left of the birth line where the right side
   would cross the axis's last label. (22) T-COUNT's engine side counts a period whose overlap with the window is
   within the measured engine–oracle agreement (TREE.maxS, held at 1 s or less, plus 1 ms) by the drawn (oracle) period
   it is the engine twin of (engineIn, EDGE), so a 40 µs difference at an edge (one JD ulp) is not a count error; the
   edge decisions are recorded (countEdge). (23) R-F, cold mount, page side: the script's first line is V8's explicit
   compile hint (//# allFunctionsCalledOnLoad): the first mount calls most of its functions, and lazily each was parsed
   a second time and compiled on the main thread inside the timed mount (V8.CompileCode ~4.4 ms of it); with the hint
   they compile with the script, off the main thread while it streams. On cold loads the kit-timed first paint went
   from 31.5 to 27.7 ms (median) and navigation start to the end of the first mount from 65.5 to 62.8 ms, with "pre"
   unchanged (2.2 ms): the work left the main thread, it did not move to an untimed part of it. The rule line's ladder
   reads each rung's width from one layout of its distinct pieces (ruleWidths: 15 pieces in one copy of the line, out of
   flow), not 11 copies of the whole line; a rung within 2 px of the line's width is laid out itself (ruleLaidOut), and
   ruleAudit holds the choice to the full laid-out ladder at every audited render. The promise card is drawn once on
   the scene and taken back (sceneMark / sceneBack) only when it runs into the bottom axis, not drawn on a scratch scene
   first and then again.
   ============================================================================================= */
(function () {
'use strict';
const { J, K } = window;
const { qs, err } = K.util;
const { esc, sa, num, GR, SIGNS, NAK } = J;
const ID = 'bhava-river'; const STATES = ['ref', 'c2', 'polar', 'unknown'];
const KL = K.label; const gl = (g) => KL.graha(g); const glang = KL.hi ? { lang: 'sa-Deva' } : {};
/** Sign labels in the selected script (?labels=hi, K.label): the abbreviation, the name, the run class that gives a
    drawn run its lang (txt), and the HTML form with its lang. Titles keep IAST. */
const sgA = (s) => KL.sign(s); const sgN = (s) => KL.signName(s); const sgRun = KL.hi ? 'dv' : 'ia';
const sgH = (s) => (KL.hi ? `<span lang="sa-Deva">${sgA(s)}</span>` : sgA(s));
const fx = (v) => String(v); // time-mapped coordinates keep full precision (T-TIME: 1 s is 2e-7 px at the whole-life zoom)
// Unknown birth time (T1-02 States): the S4 candidate chooser replaces the stack; the engine's noon tree is never read
if (!K.state.timeKnown) { unknownPage(); return; }

/* T-FAIL seed (?fault=contig): moves the start of the second MD's first AD and of its first PD 3 days later in the
   oracle tree the river draws (K.state.natal), before anything reads it. The checks below look only at the data, never
   at this flag. */
if (qs.get('fault') === 'contig') { const md = K.state.natal.vimshottari.periods[1]; const ad = md && md.children[1];
  if (ad) { ad.startJdUt += 3; ad.children[0].startJdUt += 3; } }

// every chart value through K.state (?chart=c2 | polar): the engine chart, the oracle twin and this page's generated data
const c = K.state.c; const BR = K.state.page('br'); const VE = c.dashas.vimshottari; const NV = K.state.natal.vimshottari;
const OFFM = J.OFF(c); const YD = VE.yearDays; const NOW = J.NOW; const BIRTH = BR.jdBirthUt;
/** Wall time in the chart's own zone. When the engine resolved the offset from the IANA database (offsetSource iana,
    iana-choice, iana-zoneLmt), every instant is written at the offset that zone has at that instant (Intl, the same tzdb):
    a date after a change of offset reads as the clock did (Europe/Oslo: CEST at birth, CET in December). A fixed offset
    (manual, LMT) holds at every instant. The offset of a minute (its first instant) is read from the generator's table of
    the zone over the cycle (BR.zone: the IANA rules through Python zoneinfo; the offset at birth checked against the
    engine's), by bisection: a DateTimeFormat with a time zone costs about 5 ms of ICU set-up in a fresh renderer, a
    seventh of the cold first paint, so none is built at load. zoneTableAudit checks the whole table against Intl after
    the first mount (each change of offset to the minute, and every 15 days), and an instant outside the table is read
    from Intl itself (offIntl: the formatter's string, from its parts when it is not the expected "m/d/y, hh:mm:ss"). */
const ZONE = /^iana/.test(String(c.time.offsetSource || '')) && c.time.zone ? c.time.zone : null;
const ZT = ZONE && BR.zone && BR.zone.name === ZONE && BR.zone.spans.length ? BR.zone : null;
let ZFMT = null; const ZC = new Map();
const ZRE = /^(\d{1,2})\/(\d{1,2})\/(\d{4}), (\d{2}):(\d{2}):(\d{2})$/;
function offIntl(k) { const hit = ZC.get(k); if (hit !== undefined) return hit;
  if (!ZFMT) ZFMT = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const d = new Date(k * 60000); const m = ZRE.exec(ZFMT.format(d)); let P;
  if (m) P = { month: +m[1], day: +m[2], year: +m[3], hour: +m[4], minute: +m[5], second: +m[6] }; else { P = {}; for (const q of ZFMT.formatToParts(d)) P[q.type] = +q.value; }
  const off = (Date.UTC(P.year, P.month - 1, P.day, P.hour % 24, P.minute, P.second) - k * 60000) / 60000; if (ZC.size > 8192) ZC.clear(); ZC.set(k, off); return off; }
/** The table's offset for minute k (its first instant), or undefined outside the table. */
function offTab(k) { const ms = k * 60000; if (!ZT || ms < ZT.from || ms > ZT.to) return undefined; const S = ZT.spans; let lo = 0, hi = S.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m][0] <= ms) lo = m; else hi = m - 1; } return S[lo][1]; }
function offAt(jd) { if (!ZONE) return OFFM; const k = Math.floor(Math.round((jd - 2440587.5) * 86400000) / 60000); const t = offTab(k); return t === undefined ? offIntl(k) : t; }
/** The birth instant is written as it was entered (c.input.dateTime): its jdUt is UT1 (Swiss Ephemeris, UTC − ΔUT1 under a
    second), and wall() truncates seconds, so 04:52:00 entered would otherwise read 04:51. Every other instant is its
    wall time at its own offset. */
const BIRTH_IN = c.input && c.input.dateTime; const isBirth = (jd) => !!BIRTH_IN && Math.abs(jd - BIRTH) * 86400 < 0.5;
const zWall = (jd) => { if (!isBirth(jd)) return J.wall(jd, offAt(jd)); const d = BIRTH_IN; return { y: d.year, m: d.month, d: d.day, hh: d.hour, mi: d.minute, ss: d.second || 0, wd: new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay() }; };
const zDate = (jd) => J.ymd(zWall(jd)); const zDT = (jd) => { const w = zWall(jd); return `${J.ymd(w)} ${J.p2(w.hh)}:${J.p2(w.mi)}`; }; const zTime = (jd, sec) => { const w = zWall(jd); return `${J.p2(w.hh)}:${J.p2(w.mi)}${sec ? `:${J.p2(w.ss)}` : ''}`; };
const zLeftCal = (jd) => J.fCal(J.calDiff(zWall(NOW), zWall(jd)));
const zCivilDays = (a, b) => { const x = zWall(a), y = zWall(b); return Math.round((Date.UTC(y.y, y.m - 1, y.d) - Date.UTC(x.y, x.m - 1, x.d)) / 86400000); };
/** The Times fact: the zone and its one offset (as shipped) when the zone keeps one offset over the cycle, else the zone
    itself (its offset changes; every time on the page is written at the offset of its own instant). */
const ZONE_VARIES = !!ZONE && (() => { const t0 = NV.periods[0].startJdUt, t1 = NV.periods[NV.periods.length - 1].endJdUt; const o0 = offAt(t0);
  for (let t = t0; t < t1; t += 182.62) if (offAt(t) !== o0) return true; return offAt(t1) !== o0; })();
const timesFact = () => (ZONE_VARIES ? `Times <b>${esc(ZONE)}</b>` : `Times ${J.zabbr(c.time.zone)} ${num(J.fOffset(OFFM))}`);
const LV = ['MD', 'AD', 'PD']; const LV_IAST = ['Mahādaśā', 'Antardaśā', 'Pratyantardaśā'];
const GLOSS = (x) => `${BR.gloss.bhava[x]} (${BR.gloss.source.split(':')[0]})`; // generated (tools/gen_02-bhava-river.py), cited
const ord = J.ord; const MINUS = '−'; const NBSP = ' ';
/** Line breaks in prose: a separator leads the clause it introduces (a plain space before '·', a no-break space after it),
    a numeric range never splits at its dash (word joiners), and 'BPHS 26.2–5' and 'whole sign' stay whole. */
const NB = (s) => String(s).replace(/\u00a0·/g, ' ·').replace(/ · /g, ' ·\u00a0').replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2').replace(/whole sign/g, 'whole\u00a0sign').replace(/BPHS /g, 'BPHS\u00a0');
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const ceil1 = (v) => (Math.ceil(Math.abs(v) * 10 - 1e-9) / 10).toFixed(1);
const fmtS = (s) => (s >= 3600 ? `${J.truncFixed(s / 86400, 3)}${NBSP}d` : s >= 1 ? `${J.truncFixed(s, 3)}${NBSP}s` : `${J.truncFixed(s * 1000, 3)}${NBSP}ms`);

/* ---------------------------------------------------------------------------------------------
   Trees. The river draws the oracle's three levels (INST.natal.vimshottari); the companion tree reads the engine
   (the engine chart: MD, AD; PD derived by J.childrenOf). Both are indexed by position, "i.j.k": lord paths repeat (the
   second-cycle Me MD), positions do not.
   --------------------------------------------------------------------------------------------- */
const R = [[], [], []]; const RB = {};
(function flat(list, lvl, pre) {
  list.forEach((p, i) => { const id = pre === null ? String(i) : `${pre}.${i}`;
    const q = { id, key: p.key, lvl, s: p.startJdUt, e: p.endJdUt, i: R[lvl].length, parent: pre, kids: [] };
    R[lvl].push(q); RB[id] = q; if (pre !== null) RB[pre].kids.push(id); if (lvl < 2 && p.children) flat(p.children, lvl + 1, id); });
})(NV.periods, 0, null);
const E = {}; const ER = [[], [], []]; const EID = [[], [], []]; // EID: each engine period's position (its twin in R)
VE.periods.forEach((m, i) => { E[i] = m; ER[0].push(m); EID[0].push(String(i)); J.childrenOf(m).forEach((a, j) => { E[`${i}.${j}`] = a; ER[1].push(a); EID[1].push(`${i}.${j}`);
  J.childrenOf(a).forEach((p, k) => { E[`${i}.${j}.${k}`] = p; ER[2].push(p); EID[2].push(`${i}.${j}.${k}`); }); }); });
/** The engine tree (MD, AD; PD derived) equals the oracle tree the river draws: same positions, same lords, every
    start and end within 1 s (engine numbers compared, D24). */
const TREE_SRC = K.state.key === 'ref' ? 'data/natal.js' : `data/state-${K.state.key}.js`;
const TREE = (() => { let bad = 0, maxS = 0; const ids = Object.keys(RB);
  for (const id of ids) { const e = E[id]; if (!e || e.key !== RB[id].key) { bad++; continue; } maxS = Math.max(maxS, Math.abs(e.startJdUt - RB[id].s) * 86400, Math.abs(e.endJdUt - RB[id].e) * 86400); }
  const nE = Object.keys(E).length; return { n: ids.length, nE, bad, maxS, ok: bad === 0 && ids.length === nE && maxS <= 1 }; })();
/** Contiguity of the tree the river draws: siblings meet and children tile their parent, within 1 ms. The worst join is
    kept with its paths and sign so the withheld state can say it in one sentence. */
const CONTIG = (() => { let gap = 0, n = 0, w = null;
  const see = (d, q) => { n++; const s = Math.abs(d) * 86400; if (s > gap) { gap = s; w = { ...q, d }; } };
  (function walk(list, path) { list.forEach((p, i) => { const pp = [...path, p.key];
    if (i) see(p.startJdUt - list[i - 1].endJdUt, { kind: 'sib', path: pp, prev: [...path, list[i - 1].key] });
    const ch = p.children || []; if (ch.length) { see(ch[0].startJdUt - p.startJdUt, { kind: 'first', path: pp, child: [...pp, ch[0].key] });
      see(ch[ch.length - 1].endJdUt - p.endJdUt, { kind: 'last', path: pp, child: [...pp, ch[ch.length - 1].key] }); walk(ch, pp); } }); })(NV.periods, []);
  return { n, gapS: gap, w, ok: gap <= 1e-3 }; })();
const chainOf = (id) => id.split('.').map((_, k, a) => a.slice(0, k + 1).join('.'));
function firstEnd(L, t) { let lo = 0, hi = L.length; while (lo < hi) { const m = (lo + hi) >> 1; if (L[m].e <= t) lo = m + 1; else hi = m; } return lo; }
const atJd = (lvl, t) => { const L = R[lvl]; const k = firstEnd(L, t); return k < L.length && L[k].s <= t ? L[k] : null; };
function inWin(lvl, t0, t1) { const L = R[lvl]; const out = []; for (let k = firstEnd(L, t0); k < L.length && L[k].s < t1; k++) out.push(L[k]); return out; }
/** T-COUNT's engine side: a level's engine periods in [t0, t1], each counted from its own start and end. The engine
    tree equals the drawn (oracle) tree to TREE.maxS (checked: at most 1 s), so a period whose engine overlap with the
    window is within that agreement of zero (plus 1 ms: a JD near 2.46e6 carries one ulp of 40 µs) is not decided by the
    engine. A window fit to a period (±2 %) meets such a boundary exactly: the Moon Mahādaśā's margin of 0.2 y is the last
    two Pratyantardaśās before it ((17 + 7)/120 y of the Sun's Venus Antardaśā), whose engine end lies one ulp past the
    oracle's. That period is decided by its twin at the same position in the drawn tree (EDGE counts them, __verify). */
const EDGE = [0, 0, 0];
function engineIn(lvl, t0, t1) { const tol = (TREE.maxS + 1e-3) / 86400; const L = ER[lvl], I = EID[lvl]; let n = 0, edge = 0;
  for (let k = 0; k < L.length; k++) { const p = L[k]; const ov = Math.min(p.endJdUt, t1) - Math.max(p.startJdUt, t0);
    if (ov > tol) n++; else if (ov >= -tol) { edge++; const q = RB[I[k]]; if (q && Math.min(q.e, t1) - Math.max(q.s, t0) > 0) n++; } }
  EDGE[lvl] = edge; return n; }
const pathKeys = (id) => chainOf(id).map((k) => RB[k].key).join(' › ');

/* ---------------------------------------------------------------------------------------------
   Tolerance U (the chart's intake record; ?u=5|15|30|60 picks another DA2 row for the demo), DA2 envelope, sensitivity.
   DA2: every boundary moves by the same amount (the seed fixes the whole sequence), so one envelope serves all.
   --------------------------------------------------------------------------------------------- */
const UQ = +qs.get('u'); const U0 = [5, 15, 30, 60].includes(UQ) ? UQ : BR.tolerance.uMin;
/** The tolerance in force and what follows from it: EXACT (the intake records the time as exact, CHART2: no envelope,
    nothing depends on it), the DA2 envelope [B_LO, B_HI] (days), its widest shift ENV_TXT for sentences (one decimal,
    rounded up) and ENV_D for drawn labels (whole days, rounded up: the caption's ±U key and a row's gutter note), and
    the oracle's sensitivity table for that U. One assignment (setTol), so the page's plan sweep (planSweep) can lay the
    promise card and the gutter notes out under every DA2 row the data has (±5, 15, 30, 60 min) and put the chart's back. */
let U, U_OVERRIDE, EXACT, U_TXT, ENV, B_LO, B_HI, ENV_TXT, ENV_D, SENS;
function setTol(u) { U = u; U_OVERRIDE = U !== BR.tolerance.uMin; EXACT = U === 0; U_TXT = EXACT ? 'exact' : `±${U}m`;
  ENV = BR.envelope[`U${U}`]; B_LO = Math.min(ENV.minusDays, ENV.plusDays); B_HI = Math.max(ENV.minusDays, ENV.plusDays);
  ENV_TXT = `±${ceil1(Math.max(-B_LO, B_HI))}${NBSP}d`; ENV_D = Math.ceil(Math.max(-B_LO, B_HI) - 1e-9); SENS = EXACT ? null : (K.state.sens || {})[`U${U}`] || null; }
setTol(U0);
const RATE = BR.rate.plusDays; // DA2 at +1 min (oracle)
const ENV_LAB = () => `±${ENV_D}${NBSP}d`; // the drawn label form (whole days, rounded up; the titles keep ENV_TXT)
const NNBSP = ' '; // a number and its unit in the key column ("231 d"): the narrow no-break space
const fact = (name, varga) => (SENS ? SENS.facts.find((q) => q.fact === name && (varga ? q.varga === varga : true)) : undefined);
/** A Lagna the engine could not test near the pole (SENSITIVITY_LAGNA_POLAR): the reference is Candra, and says why. */
const FORCED = BR.refForced;
const unsure = (q) => !!q && q.status !== 'stable';
const xUnsure = (ref) => unsure(ref === 'lagna' ? fact('lagna', 'D1') : fact('moonSign'));
const minTxt = (ms) => `${J.truncFixed(Math.abs(ms) / 60000, 1)}${NBSP}min`;
/** Why X depends on the birth time: the reference changes sign inside ±U (the oracle's sensitivity table). */
function xWhyShort(ref) { const q = ref === 'lagna' ? fact('lagna', 'D1') : fact('moonSign'); if (!q) return '';
  const after = q.nextMs !== null && Math.abs(q.nextMs) <= Math.abs(q.prevMs ?? Infinity);
  return `the ${ref === 'lagna' ? 'Lagna' : 'Moon'} changes sign ${after ? `${minTxt(q.nextMs)} after` : `${minTxt(q.prevMs)} before`} the recorded time`; }
const condSay = () => `only if the birth time holds (${xWhyShort(st.ref)})`;

/* ---------------------------------------------------------------------------------------------
   State. Window [t0, t1] in JD UT; default = the running MD (±2 %). ?view=life|md|ad|pd|birth (birth: 9 months before to
   27 months after), ?x=1..12, ?ref=candra, ?u=5|15|30|60, ?lanes=bhava (the river; Periods is the default), ?fault=contig (T-FAIL
   seed), ?focus=house, ?xmenu=1 (X list open), ?kbd=1 (cursor ring), ?sel=<i.j.k> (a selected period),
   ?win=in|out|life|pd|sel|pan|now (a window SHIFT, for ?frame= strips) and
   ?to=<x>|lagna|candra (an X or Ref SHIFT, for ?frame= strips), for shots.
   --------------------------------------------------------------------------------------------- */
const XQ = Math.round(+qs.get('x'));
const X0 = XQ >= 1 && XQ <= 12 ? XQ : 10; const REF0 = FORCED || qs.get('ref') === 'candra' ? 'candra' : 'lagna';
// a blind read (?bare=1) reads the river; otherwise the card opens on Periods (R11)
const st = { mode: (qs.get('lanes') || (qs.get('bare') === '1' ? 'bhava' : 'periods')) === 'bhava' ? 'bhava' : 'periods', ref: REF0, x: X0,
  t0: 0, t1: 0, winTo: null, cur: null, kbd: qs.get('kbd') === '1', S: null, menu: qs.get('xmenu') === '1', act: null, drag: null, idle: 0, ctx: null,
  treeFirst: true, folded: null, treeOpen: null, treeKey: null, fx: null, typed: '', typedT: 0, ptrT: -1e9, rung: [null, null, null], wv: [], ctlKey: '', booted: false };
const T_MIN = R[0][0].s, T_MAX = R[0][R[0].length - 1].e, MIN_SPAN = 365.2425 / 12;
function clampWin(a, b) { const span = Math.min(T_MAX - T_MIN, Math.max(MIN_SPAN, b - a)); let s = (a + b) / 2 - span / 2; s = Math.max(T_MIN, Math.min(T_MAX - span, s)); return [s, s + span]; }
function setWin(a, b) { [st.t0, st.t1] = clampWin(a, b); }
const chainAtJd = (t) => [atJd(0, t), atJd(1, t), atJd(2, t)];
function viewOf(name) { if (name === 'life') return [T_MIN, T_MAX]; if (name === 'birth') return [BIRTH - 0.75 * 365.2425, BIRTH + 2.25 * 365.2425]; const ch = chainAtJd(NOW); const p = ch[{ md: 0, ad: 1, pd: 2 }[name] ?? 0]; const m = 0.02 * (p.e - p.s); return [p.s - m, p.e + m]; }
setWin(...viewOf(qs.get('view') || 'md'));
const LK = (ref = st.ref, x = st.x) => BR.links[ref][String(x)];
/** The bhāva the promise card names, as a focus object: house h from the Lagna (the kit's key), with the reference and X
    it was counted as (under Candra the X-th from the Moon is house h from the Lagna, the same sign). */
const houseFocus = (ref = st.ref, x = st.x) => ({ kind: 'house', h: LK(ref, x).houseFromLagna, ref, x });
/** Select the bhāva focus hf. The bus keys a house focus on h alone (house:h), so a focus for the same house counted from
    another reference or as another X (a Ref switch with a bhāva selected, the X picker or a card click after one) is
    written to the bus state and announced again: the inspector, the tree and the audits then read one reference. */
function selectHouse(hf, src) { const fz = K.bus.state.focus;
  if (fz && fz.kind === 'house' && fz.h === hf.h) { if (fz.ref === hf.ref && fz.x === hf.x) return; K.bus.state.focus = hf; K.bus.emit('focus', src); return; }
  K.bus.select(hf, src); }
/** A bhāva focus that is not the card's (another house, or the same house counted from the other reference): stale. */
const staleHouse = (fz = K.bus.state.focus) => !!fz && fz.kind === 'house' && (fz.h !== LK().houseFromLagna || fz.ref !== st.ref || fz.x !== st.x);
const focusPid = () => { const f = K.bus.state.focus; return f && f.kind === 'period' && RB[f.path[0]] ? f.path[0] : null; };
K.bus.state.focus = { kind: 'period', path: [RB[qs.get('sel')] ? qs.get('sel') : chainAtJd(NOW)[2].id] }; st.cur = K.bus.state.focus.path[0];
// ?focus=house starts with the house X selected, so a cold render of that state can be shot
if (qs.get('focus') === 'house') K.bus.state.focus = houseFocus();
/** The Lagna and the Moon share a sign at the recorded time (the oracle's natal signs). Within ±U either may change sign
    (the sensitivity table), and then the two references give different X: every statement that they agree says so. */
const SAME_REF = BR.refSign.lagna === BR.refSign.candra;
const refQ = (ref) => (ref === 'lagna' ? fact('lagna', 'D1') : fact('moonSign'));
const refMove = (ref) => { const q = refQ(ref); const ch = q && unsure(q) && q.changes && q.changes[0]; return ch ? `the ${ref === 'lagna' ? 'Lagna' : 'Moon'} may move to ${SIGNS[ch.to].iast} (${minTxt(ch.atMs)} ${ch.atMs > 0 ? 'after' : 'before'})` : ''; };
const sameHolds = () => SAME_REF && !xUnsure('lagna') && !xUnsure('candra'); // read at the tolerance in force (setTol)
/** The reference sentence: the shared sign at the recorded time, and the condition when either reference is unsure. */
function sameRefSay() {
  if (!SAME_REF) return `the Lagna is in ${SIGNS[BR.refSign.lagna].iast} and the Moon in ${SIGNS[BR.refSign.candra].iast}, so the two references give different X`;
  const sg = SIGNS[BR.refSign.lagna].iast; if (sameHolds()) return `the Lagna and the Moon share a sign (${sg}), so both references give the same X`;
  return `at the recorded time the Lagna and the Moon share a sign (${sg}); within ±${U}m ${['lagna', 'candra'].map(refMove).filter(Boolean).join(' and ')}, and then the two references differ`; }

/* One vocabulary on every surface (legend, tree, inspector): rules · occupies · aspects · with L10 · aspects L10 · —.
   The rail has its own wording, never written as the verb's object. */
const WORD = { rules: 'rules', occupies: 'occupies', aspects: 'aspects', conjunctLx: 'with L', aspectsLx: 'aspects L' };
const word = (lk, X) => (!lk.why ? '—' : lk.why === 'conjunctLx' || lk.why === 'aspectsLx' ? `${WORD[lk.why]}${X}` : WORD[lk.why]);
const wordX = (lk, X) => (!lk.why ? 'no link' : lk.why === 'conjunctLx' || lk.why === 'aspectsLx' ? `${WORD[lk.why]}${X}` : `${WORD[lk.why]} ${X}`);
const railSay = (lk, X) => `also rules the ${ord(lk.rail)} from ${X}`;
/** The rail written short, on every surface that names it (river label, tree Link cell, inspector): the lordship in the
    page's own notation, "L8 from 10" (lord of the 8th from 10; "L10" is the lord of 10, as in "with L10"), never a bare
    house number or ordinal after a graha or a verb ("Ma 8th", "rules 8th" read as the graha's placement or as the 8th
    from the Lagna). RAIL_RE is the one shape the audit accepts (railAudit). */
const railNote = (rail, X) => `L${rail} from ${X}`;
const RAIL_RE = /^L(6|8|12) from (1[0-2]|[1-9])$/;
const SAY = { rules: (X) => `rules ${X}`, occupies: (X) => `occupies ${X}`, aspects: (X) => `aspects ${X}`, conjunctLx: (X) => `is with the lord of ${X}`, aspectsLx: (X) => `aspects the lord of ${X}` };
function say(lk, X) { let s = lk.nodeWithLord ? `is with the lord of ${X}, counted as occupying` : lk.why ? SAY[lk.why](X) : `has no link to ${X}`; if (lk.rail) s += ` and ${railSay(lk, X)}`; return s; }
const refName = (ref) => (ref === 'lagna' ? 'Lagna' : 'Candra');
const SAV_SAY = `SAV = Σ of the 7 planetary BAVs (savIncludesLagna = ${BR.basis.savIncludesLagna}: ${BR.basis.savIncludesLagna ? 'the Lagna aṣṭakavarga is added' : 'no Lagna aṣṭakavarga; the Lagna still contributes within each BAV'}) · BAV variant ${BR.basis.bavVariant}`;

/* ---------------------------------------------------------------------------------------------
   Geometry (body px: the control row takes 32 of the 301, the river 269). Stack per T1-02: top axis 0–20 · MD 20–58 ·
   relation strip 58–70 (glyphs 62–66, 4 px clear of the MD rail and of the AD row) · AD 70–108 · gap 4 · PD 112–150 ·
   the stack row 151–164 (key and words centred at 157.5, its bar 154.5–160.5: where the MD, AD and PD lords all rule or
   occupy X) · caption 164–186.5 (rule 166.5, text centred 4 px clear of the rule and of the first lane) · Guru 186.5 ·
   Śani 213.5 (a lane: sign labels centred at +6.5, bar +14 to +24, 3.45 px clear of the lane above) · bracket 245.5 ·
   bottom axis 249–269. A row: label band 22, promise zone 12 (the link body, always full height), gap 2, rail 2.
   --------------------------------------------------------------------------------------------- */
const G = { x0: 164, keyX: 136, rows: [20, 70, 112], LB: 22, PZ: 12, RG: 2, RH: 2, rel: 58, stkY: 157.5, stkB: [154.5, 6], capRule: 166.5, capT: 176.75, tr: [['Ju', 186.5], ['Sa', 213.5]], TLc: 6.5, TBy: 14, TB: 10,
  brY: 245.5, bot: 249, axT: 9, axB: 260.5, ENV_MIN: 4 };
const F = { key: '600 10.5px Inter', date: '400 10px Inter', ax: '400 10px Inter', axb: '600 10px Inter', now: '600 10px Inter', ageI: '600 10px Inter', tr: '600 10px Inter', leg: '400 10px Inter',
  pcT: '600 12px Inter', pcR: '400 12px Inter', pcK: '400 12px Inter', pcN: '400 10px Inter', cau: '400 10px Inter', stk: '500 10px Inter', rail: '500 10px Inter' };
function rectT(S, layer, xa, xb, y, h, cls, attrs = '', title = '') { S.add(layer, `<rect class="${cls}" x="${fx(xa)}" y="${y}" width="${fx(Math.max(0, xb - xa))}" height="${h}"${attrs}>${title ? `<title>${esc(title)}</title>` : ''}</rect>`); }
function vlineT(S, layer, x, y0, y1, cls, attrs = '') { const k = S._reg([[x, y0, x, y1]], cls); S.add(layer, `<line class="${cls}" data-k="${k}" x1="${fx(x)}" y1="${y0}" x2="${fx(x)}" y2="${y1}"${attrs}/>`); }
function hlineT(S, layer, xa, xb, y, cls, attrs = '') { const k = S._reg([[xa, y, xb, y]], cls); S.add(layer, `<line class="${cls}" data-k="${k}" x1="${fx(xa)}" y1="${y}" x2="${fx(xb)}" y2="${y}"${attrs}/>`); }
function outlineT(S, layer, xa, xb, y, h, cls, attrs = '', title = '') {
  const k = S._reg([[xa, y, xb, y], [xb, y, xb, y + h], [xb, y + h, xa, y + h], [xa, y + h, xa, y]], cls);
  S.add(layer, `<rect class="${cls}" data-k="${k}" x="${fx(xa)}" y="${y}" width="${fx(Math.max(0, xb - xa))}" height="${h}"${attrs}>${title ? `<title>${esc(title)}</title>` : ''}</rect>`);
}
/** Text with IAST runs: a run whose class is 'ia' gets lang="sa-Latn" on its tspan (the kit's S.text has no per-run lang). */
function txt(S, x, y, runs, cls, o = {}) { const t = S.text(o.layer || 'text', x, y, runs, cls, o); const L = S.L[o.layer || 'text']; L[L.length - 1] = L[L.length - 1].replace(/<tspan class="([^"]*\bia\b[^"]*)">/g, '<tspan class="$1" lang="sa-Latn">').replace(/<tspan class="([^"]*\bdv\b[^"]*)">/g, '<tspan class="$1" lang="sa-Deva">'); return t; }
const ym = (jd) => { const w = zWall(jd); return `${w.y}-${J.p2(w.m)}`; };
const calJd = (y, m, d = 1) => { const u = 2440587.5 + Date.UTC(y, m - 1, d) / 86400000; return u - offAt(u - OFFM / 1440) / 1440; }; // local civil midnight (chart zone)
/** Merge [a, b] intervals (sorted or not). */
function merge(iv) { iv.sort((a, b) => a[0] - b[0]); const m = []; for (const q of iv) { const l = m[m.length - 1]; if (l && q[0] <= l[1]) l[1] = Math.max(l[1], q[1]); else m.push([q[0], q[1]]); } return m; }
function tokenEase(name) { const v = getComputedStyle(document.documentElement).getPropertyValue(`--ease-${name}`); const m = /cubic-bezier\(([^)]+)\)/.exec(v); return K.bezier(...(m ? m[1].split(',').map(parseFloat) : [0.4, 0, 1, 1])); }

/* ---------------------------------------------------------------------------------------------
   SHIFT of X or Ref: a cross-fade of layers (T1-02 Motion). Each layer is one state (ref, x); the marks a state draws
   (link bodies, rails, transit spans, brackets) are diffed by their drawn geometry. Marks every live layer shares are
   drawn once at full strength; the rest are drawn per layer in a <g class="br-fade" data-layer> whose opacity is the
   only thing a frame changes: the incoming layer o0 → 1 in --dur-fast with --ease-enter, every outgoing layer from its
   current opacity to 0 in --dur-quick with --ease-exit. So no frame shows neither mark, and a retarget never pops.
   Words (the caption, sign labels) are sequenced instead, out then in on the incoming ramp (textO), never superimposed.
   A sink records marks (and their stroke registrations) so they can be compared before they are drawn.
   --------------------------------------------------------------------------------------------- */
/** A mark list for one layer's links (diffed per mark for the SHIFT cross-fade). Unstroked rule pieces (the tint's top
    rule, the rail) are kept per piece for the diff and emitted as one path per class and layer (DOM budget, §1.6). */
function sink() { const items = []; let pend = null; return { items, add(layer, m) { items.push({ layer, m, reg: pend }); pend = null; }, _reg(segs, cls) { pend = [segs, cls]; return '\u0001'; },
  piece(layer, cls, xa, xb, y, h) { const w = Math.max(0, xb - xa); if (!(w > 0)) return; const d = `M${fx(xa)} ${y}h${fx(w)}v${h}h${fx(-w)}Z`; items.push({ layer, m: `\u0003${cls}\u0003${d}`, reg: null, pm: [cls, d] }); } }; }
function emit(S, list) { const P = new Map();
  for (const it of list) { if (it.pm) { const k = `${it.layer}\u0002${it.pm[0]}`; if (!P.has(k)) P.set(k, []); P.get(k).push(it.pm[1]); continue; } S.add(it.layer, it.reg ? it.m.replace('\u0001', String(S._reg(it.reg[0], it.reg[1]))) : it.m); }
  for (const [k, ds] of P) { const [layer, cls] = k.split('\u0002'); S.add(layer, `<path class="${cls}" d="${ds.join('')}"/>`); } }
const stateOf = () => ({ ref: st.ref, x: st.x });
const sameState = (a, b) => a.ref === b.ref && a.x === b.x;

/* ---------------------------------------------------------------------------------------------
   Build one frame.
   --------------------------------------------------------------------------------------------- */
/** The resolution rung of a row (T1-02 Zoom, A1): the median length of the periods in view × px per day. Labels show
    when it is 24 px or more, fills when it is 2 px or more, else the midline. Hysteresis only below those values: a row
    that already draws labels keeps them down to 22 px, fills down to 1.8 px (deviation 8), so a zoom resting on a
    threshold never flickers. Returns the rung, the median (days) and its width (px). */
const RANK = { mid: 0, fill: 1, label: 2 }; const RUNGS = ['mid', 'fill', 'label'];
function medianIn(lvl, a, b) { const d = inWin(lvl, a, b).map((p) => p.e - p.s).sort((x, y) => x - y); const n = d.length; return !n ? 0 : n % 2 ? d[n >> 1] : (d[n / 2 - 1] + d[n / 2]) / 2; }
function rungAt(lvl, a, b, W, prev) { const med = medianIn(lvl, a, b); const px = (med * W) / (b - a);
  const r = px >= 24 || (prev === 'label' && px >= 22) ? 'label' : px >= 2 || ((prev === 'label' || prev === 'fill') && px >= 1.8) ? 'fill' : 'mid'; return { r, med, px }; }
const envOnAt = (a, b, W) => ((B_HI - B_LO) * W) / (b - a) >= G.ENV_MIN;
const stackEl = () => document.querySelector('.br-stack');
const stackFocused = () => { const w = stackEl(); return !!w && w.contains(document.activeElement); };
function build(el) {
  const Wb = Math.floor(el.clientWidth), Hb = Math.floor(el.clientHeight); const W = Wb - G.x0;
  const S = new K.Scene(ID, Wb, Hb); const f = S.frame(K.frame.time({ x0: G.x0, W, t0: st.t0, t1: st.t1, name: 'time' }));
  const kpx = W / (st.t1 - st.t0); const L = LK(); const ti = K.bus.instantJd();
  // a window SHIFT decides each row's rung and the envelopes once, from its whole path (exits at its first frame,
  // arrivals at its last); a SCRUB or a cold render decides them per frame (with the rung's hysteresis)
  const fz = st.winFx; const ctx = { S, f, W, Wb, Hb, X1: G.x0 + W, kpx, ti, L, sel: focusPid(), tids: treeIds(), segs: [], rung: [], med: [], medPx: [], cau: [[], [], []], cauRow: [], cov: [], envN: [], envPitch: [], dotted: xUnsure(st.ref), envOn: fz ? fz.envOn : envOnAt(st.t0, st.t1, W), drawn: new Map(), frozen: !!fz };
  for (let lvl = 0; lvl < 3; lvl++) { ctx.segs[lvl] = inWin(lvl, st.t0, st.t1); const q = rungAt(lvl, st.t0, st.t1, W, st.rung[lvl]); ctx.rung[lvl] = fz ? fz.rung[lvl] : q.r; ctx.med[lvl] = q.med; ctx.medPx[lvl] = q.px; if (!fz) st.rung[lvl] = q.r; }
  ctx.px = ti >= st.t0 && ti <= st.t1 ? f.x(ti) : null; // the pin stands at the exact instant (T-TIME)
  st.ctx = ctx; st.idsDrawn = idsKey(ctx.tids);
  if (st.kbd) ensureCursor(ctx);
  cardFit(ctx); ctx.labs = [];
  for (let lvl = 0; lvl < 3; lvl++) drawRow(ctx, lvl);
  emitLayers(ctx);
  relStrip(ctx); captionBand(ctx); layeredText(ctx); transitFurniture(ctx); topAxis(ctx); bottomAxis(ctx); pinAndChips(ctx); cursorRing(ctx); revealMarks(ctx);
  return S;
}

/* ---- the promise card (x 0–120): X itself, before any timing. One grammar in every state: the title line, the reference
   (sign, then where it is counted from), the birth-time statement when X depends on it, then kv rows (key 12 px
   --text-3 in a 38 px column, value 12 px) with their notes (10 px) under the value. Nothing is anchored to the bottom,
   so no state opens a hole; the link legend lives in the control row, beside the keys of the river. The card never
   reaches the bottom axis: where its rows would (X depending on the birth time adds two lines, a wide tolerance a third),
   it folds its lower notes into the titles of their rows, in this order (cardFit, decided once per reference, X and
   tolerance): 1 "partial not drawn" (the dṛṣṭi row's title), 2 the SAV mean (the SAV row's title; the bar keeps its
   tick), 3 the matter varga's "unsure" (its value turns caution instead), 4 the two birth-time lines become one ---- */
const CARD_MAX = () => G.axB - 6; // the lowest em box of the card stays 6 px above the age labels' row
const CARD_FOLDS = 4;
/** A Scene's drawn state, so a trial draw can be taken back: cardFit draws the card on the scene itself and takes it
    back only when it runs into the bottom axis (a card that fits unfolded, most of them, is drawn once, not on a scratch
    scene first and then again). Only a Scene with exactly the kit's fields is marked (its layers, the arrays strokes /
    texts / ink / hits, counts, frames, small); any other shape (a kit change) is never rolled back: cardFit then tries
    each fold on a scratch scene, as before. */
const SCENE_KEYS = 'H,L,W,counts,frames,hits,id,ink,small,strokes,t0,texts'; const SCENE_ARR = ['strokes', 'texts', 'ink', 'hits'];
const sceneMark = (S) => (Object.keys(S).sort().join() === SCENE_KEYS && Object.values(S.L).every(Array.isArray) && SCENE_ARR.every((k) => Array.isArray(S[k])) && S.small instanceof Set
  ? { L: Object.fromEntries(Object.entries(S.L).map(([k, a]) => [k, a.length])), arr: SCENE_ARR.map((k) => S[k].length), counts: { ...S.counts }, frames: { ...S.frames }, small: new Set(S.small) } : null);
function sceneBack(S, m) { for (const k of Object.keys(S.L)) S.L[k].length = m.L[k] || 0; SCENE_ARR.forEach((k, i) => { S[k].length = m.arr[i]; });
  S.counts = { ...m.counts }; S.frames = { ...m.frames }; S.small = new Set(m.small); }
function cardFit(ctx) {
  const k = `${st.ref}|${st.x}|${U}|${KL.hi ? 1 : 0}`; let fl = st.cardFl && st.cardFl.k === k ? st.cardFl.fl : null; let r = null;
  if (fl === null) { const m = sceneMark(ctx.S);
    if (m) for (fl = 0; fl <= CARD_FOLDS; fl++) { r = promiseCard(ctx, fl); if (r.bottom <= CARD_MAX() || fl === CARD_FOLDS) break; sceneBack(ctx.S, m); }
    else for (fl = 0; fl < CARD_FOLDS; fl++) if (promiseCard({ ...ctx, S: new K.Scene(ID, ctx.Wb, ctx.Hb) }, fl).bottom <= CARD_MAX()) break;
    st.cardFl = { k, fl }; }
  if (!r) r = promiseCard(ctx, fl); ctx.cardFold = fl;
  if (r.bottom > CARD_MAX()) err(`instrument ${ID}: the promise card for X = ${st.x} from ${refName(st.ref)} at ±${U}m runs into the bottom axis (${K.util.r1(r.bottom)} > ${CARD_MAX()}) with every note folded`);
  return r;
}
/** The plan sweep: the promise card and a row's gutter note at every tolerance the page offers (?u= 5, 15, 30, 60 min),
    from both references, at every X 1–12, laid out in a scratch Scene: the card fits above the bottom axis (cardFit,
    folding its notes) and the gutter note ("±" over whole days) fits the key column. Run at boot under the gate and
    ?selftest=1, in the labels state of the load; the tolerance, reference, X and fold are restored after. Where the
    zone's offset changes over the cycle (ZONE_VARIES), the same sweep writes every ±U range the page can state at every
    tolerance (each stack's dates from both references at every X, each boundary moved B_LO and B_HI, as the period lines
    and the inspector write them) and runs the zone check (3) on them: none may be a birth-offset spelling. */
function planSweep() {
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); const u0 = U, ref0 = st.ref, x0 = st.x, fl0 = st.cardFl;
  const Wb = st.ctx ? st.ctx.Wb : 1200, Hb = st.ctx ? st.ctx.Hb : G.axB + 12; const out = { n: 0, folds: [0, 0, 0, 0, 0], gutterMax: 0, cardMax: 0, zoneStrings: 0, zoneHits: 0 };
  try {
    for (const u of [5, 15, 30, 60]) { if (!BR.envelope[`U${u}`]) continue; setTol(u);
      const S0 = new K.Scene(ID, Wb, Hb); const gw = Math.max(S0.measure([[`${ENV_D}${NNBSP}d`, F.cau]]).w, S0.measure([['±', F.key]]).w); out.gutterMax = Math.max(out.gutterMax, K.util.r1(gw));
      if (gw > G.x0 - 1 - G.keyX) err(`instrument ${ID}: at ±${u}m the gutter note “${ENV_D} d” is ${K.util.r1(gw)} px, wider than the key column (${G.x0 - 1 - G.keyX} px)`);
      for (const ref of FORCED ? ['candra'] : ['lagna', 'candra']) for (let x = 1; x <= 12; x++) { st.ref = ref; st.x = x; st.cardFl = null;
        const r = cardFit({ S: new K.Scene(ID, Wb, Hb), L: LK(), dotted: xUnsure(ref), Wb, Hb }); out.n++; out.folds[r.fl]++; out.cardMax = Math.max(out.cardMax, K.util.r1(r.bottom)); }
      if (ZONE_VARIES) { const strs = [];
        for (const ref of FORCED ? ['candra'] : ['lagna', 'candra']) for (let x = 1; x <= 12; x++) for (const [a, b] of LK(ref, x).allThree || []) strs.push(stackSay(x, a, b));
        if (!EXACT) for (const L of R) for (const p of L) for (const b of [p.s, p.e]) if (b + B_HI > BIRTH) strs.push(`between ${zDate(b + B_LO)} and ${zDate(b + B_HI)}`);
        const hits = zoneHits(strs); out.zoneStrings += strs.length; out.zoneHits += hits.length;
        for (const [m, t] of hits.slice(0, 3)) err(`instrument ${ID}: zone: at ±${u}m “${m}” is written at the birth offset (${J.fOffset(OFFM)}), not ${ZONE}'s offset at that instant (in “${t.slice(0, 80)}”)`); } }
  } finally { setTol(u0); st.ref = ref0; st.x = x0; st.cardFl = fl0; }
  V.planSweep = out;
}
function promiseCard(ctx, fl = 0) {
  const { S, L } = ctx; const X = st.x; const SX = 36, VX = 48, RX = G.keyX - 16; const cau = ctx.dotted; // the card ends 16 px short of the row keys
  const mv = L.matterVarga; const mvq = mv && st.ref === 'lagna' ? fact('lagna', mv.varga) : null; const mvCau = unsure(mvq);
  const savAll = c.ashtakavarga.sav; const savSum = savAll.reduce((a, b) => a + b, 0); const mean = savSum / 12;
  const full = L.fullDrishti; const frac = (g) => ({ 0.25: '¼', 0.5: '½', 0.75: '¾' }[g] || String(g));
  const ptitle = L.partialDrishti.length ? `Partial: ${L.partialDrishti.map(([g, gr]) => `${g} ${frac(gr)}`).join(' · ')} (not drawn)` : 'No partial dṛṣṭi';
  // graha lists wrap to the value column; a graha the river draws solid (it rules or occupies X) is dimmed in a tint row
  const gLines = (gs, w) => { const out = []; let cur = []; for (const g of gs) { const t = [...cur, g].map(gl).join(' '); if (cur.length && S.measure([[t, F.pcT]]).w > w) { out.push(cur); cur = [g]; } else cur.push(g); } if (cur.length) out.push(cur); return out; };
  const gRuns = (gs, tint) => gs.map((g, i) => { const dim = tint && L.lords[g].tier === 'solid'; return [`${i ? ' ' : ''}${gl(g)}`, dim ? F.pcR : F.pcT, dim ? 'pc-dim' : '']; }).map((r) => (r[2] ? r : [r[0], r[1]]));
  const dLines = gLines(full, RX - VX);
  const fz = K.bus.state.focus; const echo = !!fz && fz.kind === 'house' && fz.h === L.houseFromLagna && (fz.ref || st.ref) === st.ref; // the selected bhāva, echoed
  const sgn = SIGNS[L.sign]; const fromTxt = st.ref === 'candra' && sameHolds() ? `from ${refName(st.ref)} (= Lagna)` : `from ${refName(st.ref)}`;
  const why = cau ? `${st.ref === 'lagna' ? 'The Lagna' : 'The Moon'} ${xWhyShort(st.ref).replace(/^the (Lagna|Moon) /, '')}, inside ±${U}m: X's sign, its lord, its occupants, the SAV and the gocara to X all hold only if the birth time is right (perforated and dotted marks)` : '';
  const bav = BAV_LABEL[BR.basis.bavVariant] || BR.basis.bavVariant;
  const mt = J.truncFixed(mean, 1);
  const savTitle = `Sarvāṣṭakavarga: ${L.sav} bindus in ${sgn.iast} (of 56); the tick is the mean, ${savSum} / 12 = ${J.truncFixed(mean, 2)} (mean ${mt} · ${bav}${BR.basis.savIncludesLagna ? ' · +Lagna' : ''}). ${SAV_SAY}`;
  const fit = (cands, w, font = F.pcN) => cands.find((q) => S.measure([[q, font]]).w <= w) || cands[cands.length - 1];
  const wrapWords = (text, w, font) => { const out = []; let cur = ''; for (const wd of text.split(' ')) { const t = cur ? `${cur} ${wd}` : wd; if (cur && S.measure([[t, font]]).w > w) { out.push(cur); cur = wd; } else cur = t; } if (cur) out.push(cur); return out; };
  const KV = 17, SUB = 15, CONT = 16; let y = G.axT; // 12 px rows 17 apart, a wrapped line 16 (em boxes clear by 2.5 and 1.5 px); a 10 px note sits 15 under its row (they clear by 1.7 px)
  let low = y + 0.6055 * 12; const at = (yy, fs) => { low = yy + 0.6055 * fs; }; // the lowest em box drawn
  const tt = txt(S, 0, y, [[`${X} `, F.pcT], [J.BHAVA_NAME[X], F.pcT, 'ia']], echo ? 'pc-t echo' : 'pc-t', { vc: true, title: `Bhāva ${X}, ${J.BHAVA_NAME[X]}, the ${ord(X)} from the ${refName(st.ref)}: ${GLOSS(X)}${echo ? ' (selected)' : ' · click to select this bhāva'}` });
  if (echo) S.add('back', `<rect class="pc-echo" x="${K.util.r1(tt.box[0] - 4)}" y="${K.util.r1(tt.box[1] - 1)}" width="${K.util.r1(tt.box[2] - tt.box[0] + 8)}" height="${K.util.r1(tt.box[3] - tt.box[1] + 2)}" rx="3"/>`);
  ctx.cardBox = [tt.box[0] - 4, tt.box[1] - 1, tt.box[2] + 4, tt.box[3] + 1];
  y += 18; txt(S, 0, y, [[sgA(L.sign), F.pcT, [KL.hi ? 'dv' : '', cau ? 'cau' : ''].filter(Boolean).join(' ')], [` ${sgN(L.sign)}`, F.pcR, `pc-r ${sgRun}${cau ? ' cau' : ''}`]].map((r) => (r[2] ? r : [r[0], r[1]])), 'pc-t', { vc: true, ...glang, data: { pc: 'sign', sign: L.sign }, title: `${sgn.iast}, the ${ord(X)} from the ${refName(st.ref)}${st.ref === 'candra' ? `; ${sameRefSay()}` : ''}${cau ? `; ${condSay()}` : ''}` });
  y += 15; txt(S, 0, y, [[fromTxt, F.pcN]], 'pc-n', { vc: true, title: `Counted from the ${refName(st.ref)} (${SIGNS[BR.refSign[st.ref]].iast}); ${FORCED ? forcedSay() : sameRefSay()}` }); at(y, 10);
  // near the pole: the engine's own words (its message up to the colon), wrapped to the card's width
  if (FORCED) for (const ln of wrapWords(FORCED.message.split(':')[0], RX, F.pcN)) { y += 14; txt(S, 0, y, [[ln, F.pcN]], 'pc-c', { vc: true, title: forcedSay() }); at(y, 10); }
  if (cau && fl >= 4) { y += 14; txt(S, 0, y, [[fit([`${X} depends on birth ±${U}m`, `depends on birth ±${U}m`, `unsure at ±${U}m`], RX), F.pcN]], 'pc-c', { vc: true, title: why }); at(y, 10); }
  else if (cau) { const l1 = `${X} depends on birth time`; y += 14; txt(S, 0, y, [[fit([l1, `${X} depends on birth`], RX), F.pcN]], 'pc-c', { vc: true, title: why });
    y += 14; txt(S, 0, y, [[fit([`within ±${U}m`], RX), F.pcN]], 'pc-c', { vc: true, title: why }); at(y, 10); }
  ctx.cardTop = y + 8; // the click target (bhāva X) is this top block
  y += 6;
  // the card is keyed to the river's bodies (a blind read): an 8 px swatch before the value (x 36, values at 48, notes at
  // 36), drawn as the bodies are (solid / tint, perforated and dotted while X depends on the birth time), on each row whose
  // grahas the river draws in that tier: the lord and the occupants solid; with L_X, aspects L_X and full dṛṣṭi tint. A
  // row whose grahas also rule the 6th, 8th or 12th from X carries the river's rail under its swatch (8 × 2, 1 px under it,
  // --text-1; dotted while X depends on the birth time), and its title names them
  const railGs = (gs) => gs.filter((g) => L.lords[g] && L.lords[g].rail);
  const railT = (gs) => (gs.length ? `. ${gs.map((g) => `${GR[g].iast} also rules the ${ord(L.lords[g].rail)} from ${X}`).join('; ')}: the bar under the swatch, as under ${gs.length > 1 ? 'their' : 'its'} periods in the river` : '');
  const swatch = (tier, yc, rail = false, h = 8) => { const a = SX, b = SX + 8, yy = yc - h / 2;
    if (tier === 'solid') { rectT(S, 'fill', a, b, yy, h, 'pc-sw-s'); if (cau) hlineT(S, 'fill', a + 1.5, b - 1.5, yc, 'ln-perf'); }
    else { rectT(S, 'fill', a, b, yy, h, 'pc-sw-t'); if (!cau) rectT(S, 'fill', a, b, yy, 1, 'pc-sw-tr'); else hlineT(S, 'fill', a, b, yy + 0.75, 'ln-dot'); }
    if (rail) { if (!cau) rectT(S, 'fill', a, b, yy + h + 1, 2, 'pc-sw-r'); else hlineT(S, 'fill', a + 1, b - 1, yy + h + 2, 'ln-dot r'); S.count('cardRails'); }
    S.count('cardSwatches'); };
  let dvLast = false; // a Devanagari value row: its ink runs lower, so the note under it sits 3 px further down
  const kv = (k, runs, q = {}) => { y += KV; txt(S, 0, y, [q.kia ? [k, F.pcK, 'ia'] : [k, F.pcK]], 'pc-k', { vc: true }); if (q.sw) swatch(q.sw, y, !!q.rail); dvLast = !!(q.g && KL.hi); at(y, 12);
    return txt(S, VX, y, runs, q.cls || 'pc-v', { vc: true, title: q.title, ...(q.g ? glang : {}), ...(q.data ? { data: q.data } : {}) }); };
  const cont = (runs, q = {}) => { y += CONT; dvLast = !!(q.g && KL.hi); at(y, 12); return txt(S, VX, y, runs, 'pc-v', { vc: true, title: q.title, ...(q.g ? glang : {}) }); };
  const note = (s, cls = 'pc-n', title, x = SX) => { y += SUB + (dvLast ? 3 : 0); dvLast = false; at(y, 10); txt(S, x, y, [[s, F.pcN]], cls, { vc: true, title }); };
  const lr = railGs([L.lord]);
  const lordT = `${GR[L.lord].iast}, lord of ${X} (${sgn.iast}), stands in ${SIGNS[L.lordSign].iast}, the ${ord(L.lordHouse)} from the ${refName(st.ref)}${cau ? `; ${condSay()}` : ''}. Its periods are drawn solid (it rules ${X})${railT(lr)}`;
  kv('lord', [[gl(L.lord), F.pcT], [` in ${L.lordHouse}`, F.pcR, 'pc-r']], { g: true, sw: 'solid', rail: lr.length > 0, data: { pc: 'lord', g: L.lord, h: L.lordHouse }, title: lordT });
  // under the lord: with L_X / aspects L_X, the grahas the river draws tint for that reason alone (the generator's why), in
  // the legend's words. One layout for the group: the words follow the grahas on their line when every line of the group
  // has room for them, else every group puts them on the line under its grahas
  const RG = [['conjunctLx', 'with'], ['aspectsLx', 'aspects']].map(([w, verb]) => { const gs = Object.keys(L.lords).filter((g) => L.lords[g].why === w); if (!gs.length) return null;
    const phrase = `${verb} L${X}`; const rg = railGs(gs);
    const t = `${gs.map((g) => GR[g].iast).join(', ')} ${verb === 'with' ? `${gs.length > 1 ? 'are' : 'is'} with` : `aspect${gs.length > 1 ? '' : 's'}`} ${GR[L.lord].iast}, the lord of ${X}${verb === 'aspects' ? ' (full graha dṛṣṭi, BPHS 26.2–5)' : ''}: ${gs.length > 1 ? 'their' : 'its'} periods are drawn tint${railT(rg)}`;
    const lines = gLines(gs, RX - VX); return { w, gs, phrase, t, rg, lines, one: lines.length === 1 && S.measure([...gRuns(gs, false), [` ${phrase}`, F.pcN]]).w <= RX - VX }; }).filter(Boolean);
  const inl = RG.every((g) => g.one); ctx.cardInline = inl;
  for (const g of RG) { g.lines.forEach((l, i) => { y += i ? CONT : KV; at(y, 12); if (i === 0) swatch('tint', y, g.rg.length > 0); dvLast = !!KL.hi;
      txt(S, VX, y, inl ? [...gRuns(l, false), [` ${g.phrase}`, F.pcN, 'pc-q']] : gRuns(l, false), 'pc-v', { vc: true, title: g.t, ...glang, ...(i ? {} : { data: { pc: g.w } }) }); });
    if (!inl) note(g.phrase, 'pc-n', g.t, VX); }
  const orl = railGs(L.occupants);
  const occT = L.occupants.length ? `In ${sgn.iast}: ${L.occupants.map((g) => GR[g].iast).join(', ')}. Their periods are drawn solid (they occupy ${X})${railT(orl)}` : `No graha in ${sgn.iast}`;
  if (L.occupants.length) gLines(L.occupants, RX - VX).forEach((gs, i) => { if (i === 0) kv('holds', gRuns(gs, false), { g: true, sw: 'solid', rail: orl.length > 0, title: occT }); else cont(gRuns(gs, false), { g: true, title: occT }); });
  else kv('holds', [['none', F.pcR]], { cls: 'pc-v none', title: occT });
  const solidIn = full.filter((g) => L.lords[g].tier === 'solid'); const drl = railGs(full);
  const dT = full.length ? `Full graha dṛṣṭi on ${sgn.iast} (BPHS 26.2–5): ${full.join(', ')}. Their periods are drawn tint${solidIn.length ? `; ${solidIn.join(', ')} ${solidIn.length > 1 ? 'are' : 'is'} drawn solid (${solidIn.length > 1 ? 'they rule or occupy' : `${L.lords[solidIn[0]].rules ? 'it rules' : 'it occupies'}`} ${X}), so ${solidIn.length > 1 ? 'they are' : 'it is'} dimmed here` : ''}${railT(drl)}. ${ptitle}` : `No graha casts a full dṛṣṭi on ${sgn.iast} (BPHS 26.2–5). ${ptitle}`;
  if (full.length) dLines.forEach((gs, i) => { if (i === 0) kv('dṛṣṭi', gRuns(gs, true), { kia: true, g: true, sw: 'tint', rail: drl.length > 0, title: dT }); else cont(gRuns(gs, true), { g: true, title: dT }); });
  else kv('dṛṣṭi', [['none', F.pcR]], { cls: 'pc-v none', kia: true, title: dT });
  if (L.partialDrishti.length && fl < 1) note('partial not drawn', 'pc-n', ptitle);
  const tv = kv('SAV', [[String(L.sav), F.pcT]], { title: savTitle }); dvLast = false;
  { const bx = tv.box[2] + 6, by = y - 2; const k = 28 / 56; rectT(S, 'fill', bx, bx + 28, by, 4, 'sav-k'); rectT(S, 'fill', bx, bx + L.sav * k, by, 4, 'sav-v'); vlineT(S, 'line', bx + mean * k, by - 3, by + 7, 'sav-m'); }
  if (fl < 2) note(fit([`mean ${mt} · ${bav}${BR.basis.savIncludesLagna ? ' · +Lagna' : ''}`, `mean ${mt} · ${bav}`, `mean ${mt}`], RX - VX), 'pc-n', savTitle);
  // matter varga (D9 for 7, D10 for 10; BPHS 7): the X-th lord counted from that varga's own Lagna (or Moon)
  if (mv) { const t = `${mv.varga}: from the ${refName(st.ref)} in ${SIGNS[mv.refSign].iast}, the ${ord(X)} is ${SIGNS[mv.xSign].iast}; its lord ${mv.lord} stands in ${SIGNS[mv.lordSign].iast}, the ${ord(mv.house)} (BPHS 7)`
      + (mvCau ? `. The ${mv.varga} Lagna changes ${minTxt(mvq.prevMs)} before and ${minTxt(mvq.nextMs)} after the recorded time, inside ±${U}m: this row depends on birth time` : st.ref === 'candra' ? `. The Moon's ${mv.varga} sign is not in the sensitivity table (it covers the Lagna)` : '');
    const mc = mvCau && fl >= 3 ? ' cau' : ''; // folded: the value itself in --caution, the title says why
    kv(mv.varga, [[`L${X} `, F.pcR, `pc-r${mc}`], [gl(mv.lord), F.pcT, mc.trim()], [` in ${mv.house}`, F.pcR, `pc-r${mc}`]].map((r) => (r[2] ? r : [r[0], r[1]])), { g: true, title: t });
    if (mvCau && fl < 3) note(`unsure ±${U}m`, 'pc-c', t); }
  ctx.cardEnd = y + 7;
  return { bottom: low, fl };
}
const BAV_LABEL = { bphs: 'BPHS' }; // the BAV variant's display label (the setting's value is lower case)

/* ---- one daśā row: fills, envelopes, pre-birth hatch, selection wash, boundaries, outline, labels ---- */
/** A row is summarised (no wash per boundary: its key turns caution and the key column gives the spread) when its
    envelopes cover more than half of it after birth, or when they are so dense (six or more, one every 12 px or less)
    that washes bar by bar would read as a barcode, not as boundaries. */
const rowMode = (cov, n, lifePx) => cov > 0.5 || (n >= 6 && lifePx / n <= 12);
/** Every boundary of a level whose DA2 envelope reaches into the window after birth. A boundary before birth counts when
    its envelope reaches past birth: at −U every boundary moves the same days later, so a change just before the recorded
    birth may be running at birth. */
function boundariesNear(lvl) { const out = []; for (const p of inWin(lvl, st.t0 - B_HI, st.t1 - B_LO)) for (const b of [p.s, p.e]) if (b + B_HI > BIRTH && b + B_HI > st.t0 && b + B_LO < st.t1) out.push(b); return [...new Set(out)]; }
/** The washed dates of a level in the window: the union of those envelopes, from birth (drawn only from birth on). */
function envIv(lvl, a = st.t0, b = st.t1) { const lo = Math.max(a, BIRTH); return merge(boundariesNear(lvl).map((q) => [q + B_LO, q + B_HI])).map(([p, q]) => [Math.max(p, lo), Math.min(q, b)]).filter(([p, q]) => q > p); }
function segTitle(p) { const lk = LK().lords[p.key]; return `${pathKeys(p.id)} · ${GR[p.key].iast} ${LV[p.lvl]} · ${zDT(p.s)} → ${zDT(p.e)}${p.e <= BIRTH ? ' · before birth (no link is drawn outside life)' : ` · ${p.key} ${say(lk, st.x)}${xUnsure(st.ref) ? `, ${condSay()}` : ''}`}`; }
const linkOf = (p, lk) => (p.e <= BIRTH ? 'before' : lk.tier); // a period that ends before birth carries no link (river, tree, inspector)
function drawRow(ctx, lvl) {
  const { S, f, X1, ti, L } = ctx; const y = G.rows[lvl]; const X0 = G.x0; const segs = ctx.segs[lvl]; const rung = ctx.rung[lvl]; const n = segs.length;
  const xB = Math.max(X0, Math.min(X1, f.x(BIRTH))); const lifeW = X1 - xB;
  // the DA2 envelopes of the boundaries in view, merged: drawn as their true union (never a date outside every envelope);
  // when they cover more than half of the row after birth, or stand one every 12 px or less (rowMode), the washes are not
  // drawn (a barcode of washes says nothing a single statement does not): the row key turns caution and the key column
  // gives the spread ("±" after the key, "58 d" under it)
  if (ctx.envOn && rung !== 'mid') { const iv = envIv(lvl); const cov = lifeW > 0 ? iv.reduce((s, [a, b]) => s + (b - a) * ctx.kpx, 0) / lifeW : 0; const rm = iv.length && rowMode(cov, iv.length, lifeW);
    ctx.cauRow[lvl] = rm ? 'row' : iv.length ? 'each' : null; ctx.cau[lvl] = rm ? [] : iv; ctx.cov[lvl] = cov; ctx.envN[lvl] = iv.length; ctx.envPitch[lvl] = iv.length ? lifeW / iv.length : 0; }
  const rowCau = ctx.cauRow[lvl] === 'row';
  const covSay = () => `their envelopes cover ${Math.round(ctx.cov[lvl] * 100)}% of the row after birth${ctx.cov[lvl] <= 0.5 ? ` in ${ctx.envN[lvl]} washes, one every ${J.truncFixed(ctx.envPitch[lvl], 1)} px (a barcode)` : ''}`;
  const cauTitle = `Birth time ±${U}m: every ${LV[lvl]} boundary moves ${ceil1(-B_LO)} d one way or ${ceil1(B_HI)} d the other, all together`;
  txt(S, G.keyX, y + 11, [[LV[lvl], F.key]], rowCau ? 'row-k cau' : 'row-k', { vc: true, title: `${LV_IAST[lvl]}${rowCau ? ` · ${cauTitle}: ${covSay()}, so ${LV[lvl]} dates here are not resolved at ±${U}m` : ''}` });
  // 1 fills: one per segment (the stack's title names the period under the pointer); under 2 px a single band
  const cond = ctx.dotted ? '1' : '';
  if (rung === 'mid') rectT(S, 'fill', X0, X1, y, G.LB, 'seg-b');
  else for (const p of segs) { const xa = f.x(Math.max(p.s, st.t0)), xe = f.x(Math.min(p.e, st.t1)); const lk = L.lords[p.key]; const ln = linkOf(p, lk);
    // the rect carries the period, its level, the link and its time; what else the river drew for it (why, rail, condition,
    // start) is recorded beside the drawing for T-EQ (attributes on every rect cost the 20–60 y frames ~1 ms)
    const at = ` data-pid="${p.id}" data-lvl="${lvl}" data-link="${ln}"${p.s >= st.t0 ? ` data-jd="${p.s}" data-fr="time"` : ''}`;
    ctx.drawn.set(p.id, ln === 'before' ? { link: ln, why: '', rail: '', cond: '', s: p.s } : { link: ln, why: lk.why || '', rail: String(lk.rail || ''), cond, s: p.s, nwl: !!lk.nodeWithLord });
    rectT(S, 'fill', xa, xe, y, G.LB, p.i % 2 ? 'seg-b' : 'seg-a', at); }
  S.count(`seg${LV[lvl]}`, rung === 'mid' ? 0 : n);
  // 2 the envelopes: --caution-wash over the label band, one rect per merged interval
  for (const [a, b] of ctx.cau[lvl]) { rectT(S, 'fill', f.x(a), f.x(b), y + 0.5, G.LB - 1, 'cau-w', ` data-env="${lvl}" data-a="${a}" data-b="${b}"`); S.count(`env${LV[lvl]}`); }
  // 3 pre-birth hatch over the whole row
  if (st.t0 < BIRTH) rectT(S, 'fill', X0, xB, y, 38, 'tx-hatch', '', `Before birth (${zDT(BIRTH)}): the cycle starts ${zDate(T_MIN)}; the balance counts from birth`);
  // 4 selection (own row only): --accent-wash on an opaque --bg-surface underlay, so it composites exactly as the tree's
  // selected row and reads over the caution wash (its ± dates are in the inspector); a 1 px --accent-line outline unless the
  // instant's outline is there
  const sp = ctx.sel && RB[ctx.sel]; const cp = atJd(lvl, ti); let sx = null;
  if (sp && sp.lvl === lvl && sp.e > st.t0 && sp.s < st.t1 && rung !== 'mid') { const xa = f.x(Math.max(sp.s, st.t0)), xe = f.x(Math.min(sp.e, st.t1)); const w = Math.max(2, xe - xa); const xm = (xa + xe) / 2;
    rectT(S, 'fill', xm - w / 2, xm + w / 2, y, G.LB, 'bg-s'); rectT(S, 'fill', xm - w / 2, xm + w / 2, y, G.LB, 'sel-w'); ctx.selX = [xa, xe, lvl]; sx = [xa, xe];
    if (!(cp && cp.id === sp.id) && xe - xa >= 3) outlineT(S, 'ink', xa + 0.5, xe - 0.5, y + 0.5, G.LB - 1, 'sel-o'); }
  // the instant's segment and its outline (skipped when it spans 90 % of the field or more: a frame round the whole lane
  // would read as the lane's border; the bold key and the rows below carry the chain)
  const cx = cp && cp.e > st.t0 && cp.s < st.t1 ? [f.x(Math.max(cp.s, st.t0)), f.x(Math.min(cp.e, st.t1))] : null; const ringed = st.kbd && ctx.ringId && cp && ctx.ringId === cp.id;
  const curO = rung !== 'mid' && cx && !ringed && cx[1] - cx[0] >= 3 && cx[1] - cx[0] < 0.9 * ctx.W;
  // 5 boundaries: labelled and fill rows (≥ 3 px apart); the band outline
  if (rung !== 'mid') { let last = -1e9; const bs = segs.map((p) => p.s); if (n) bs.push(segs[n - 1].e);
    // one registered path per row (DOM budget); each boundary's time is checked on the segment rect that starts there
    const sg = []; let d = ''; for (const b of bs) { if (b <= st.t0 || b >= st.t1) continue; const x = f.x(b); if (x - last < 3) continue; last = x; sg.push([x, y, x, y + G.LB]); d += `M${fx(x)} ${y}V${y + G.LB}`; S.count(`bnd${LV[lvl]}`); }
    if (sg.length) { const k = S._reg(sg, 'seg-o'); S.add('line', `<path class="seg-o" data-k="${k}" d="${d}"/>`); } }
  outlineT(S, 'line', X0 + 0.5, X1 - 0.5, y + 0.5, G.LB - 1, 'row-o');
  // the gutter note, inside the key column (keyX to x0, never the card's 16 px gutter): "±" after the row key and the
  // widest shift in whole days under it ("231 d", the ±U key's figure), both right-aligned 1 px short of the field
  if (rowCau) { const nt = `${cauTitle} (the note rounds ${ENV_TXT} up to whole days): ${covSay()}, so the washes are not drawn on this row and its dates are not resolved at ±${U}m`;
    txt(S, G.x0 - 1, y + 11, [['±', F.key]], 'row-k cau', { anchor: 'end', vc: true, data: { gpm: lvl }, title: nt });
    txt(S, G.x0 - 1, y + G.LB + G.PZ / 2, [[`${ENV_D}${NNBSP}d`, F.cau]], 'row-cau', { anchor: 'end', vc: true, data: { gnote: lvl }, title: nt }); S.count('rowNotes'); }
  // 6 the segment containing the view instant: 1 px accent outline (the keyboard ring replaces it on its own segment)
  if (curO) { const [xa, xe] = cx; const k = S._reg([[xa, y, xe, y], [xe, y, xe, y + G.LB], [xe, y + G.LB, xa, y + G.LB], [xa, y + G.LB, xa, y]], 'cur-o');
    S.add('ink', `<rect class="cur-o" data-k="${k}" x="${fx(xa + 0.5)}" y="${y + 0.5}" width="${fx(xe - xa - 1)}" height="${G.LB - 1}" rx="1"/>`); }
  // 7 labels (A1 ladder per segment: key + yyyy-mm → key → fill only; the start date is in the tree and the inspector)
  if (rung === 'mid') { const tl = 'below resolution · zoom in'; const tw0 = S.measure([[tl, F.ax]]).w; let x = Math.max(X0, st.t0 < BIRTH ? xB : X0) + 6;
    if (ctx.px !== null && x - 4 < ctx.px + 3 && x + tw0 + 4 > ctx.px - 3) x = ctx.px + 8;
    const px2 = J.truncFixed(ctx.medPx[lvl], 2); const thr = ctx.medPx[lvl] < 2 ? `, under the 2 px needed to draw them: zoom in` : ': the row stays a midline until this zoom settles';
    const t = txt(S, x, y + 11, [[tl, F.ax]], 'ax-t', { vc: true, title: `${LV_IAST[lvl]}s are below resolution: the median ${LV[lvl]} in view (${J.truncFixed(ctx.med[lvl], 1)} d) is ${px2} px wide${thr}` });
    if (t.box[2] + 3 < X1 - 7) S.broken('line', [t.box[2] + 3, y + 11], [X1 - 1, y + 11], [K.util.grow(t.box, 3), ...(ctx.px !== null ? [[ctx.px - 4, y, ctx.px + 4, y + G.LB]] : [])], 'mid-l'); return; }
  if (rung !== 'label') return;
  const edges = ctx.cau[lvl].flatMap(([a, b]) => [f.x(a), f.x(b)]);
  // the rail's lordship follows the label ("L8 from 10", layered: rlPlan) where it fits, never ahead of the start month: the
  // ladder is key + yyyy-mm (+ the rail note where it fits) → key (+ the rail note where it fits) → fill only. Where the
  // note does not fit, the bar under the body, its title, the tree's Link cell and the spoken list still say it
  for (const p of segs) { if (p.e <= BIRTH) continue; const xs = f.x(Math.max(p.s, st.t0, BIRTH)) + 3; const xe = f.x(Math.min(p.e, st.t1)); const room = xe - xs - 2;
    const k0 = gl(p.key); const r2 = [[k0, F.key], [` ${ym(p.s)}`, F.date, 'rv-d']]; const kw = S.measure([[k0, F.key]]).w;
    const runs = p.s >= BIRTH && room >= S.measure(r2).w ? r2 : room >= kw ? [[k0, F.key]] : null;
    if (!runs) { S.count('fillOnly'); continue; }
    const cls = `rv-k${p.e <= NOW ? ' past' : ''}${p.s <= ti && ti < p.e ? ' cur' : ''}${sp === p ? ' sel' : ''}`;
    // a label whose period has a row in the tree carries data-id (T-EQ with that row: lord, start month, link)
    const data = ctx.tids.has(p.id) ? { pid: p.id, id: p.id, key: p.key, ym: ym(p.s), link: linkOf(p, L.lords[p.key]), name: pathKeys(p.id) } : { pid: p.id };
    const t = txt(S, xs, y + 11, runs, cls, { vc: true, data, ...glang }); t.row = lvl; t.seg = p; S.count('labels'); ctx.labs.push({ p, lvl, box: t.box, xe, past: p.e <= NOW });
    // a label an envelope edge would cut in two sits on a knock-out chip of its own band (the segment's tone, or the selection)
    const bx = t.box; if (edges.some((e) => e > bx[0] + 0.5 && e < bx[2] - 0.5)) { const cl = sp === p ? ['bg-s', 'sel-w'] : [p.i % 2 ? 'seg-b' : 'seg-a'];
      for (const k of cl) rectT(S, 'ink', bx[0] - 1, bx[2] + 1, bx[1], bx[3] - bx[1], `${k} lab-ko`); t.labKo = true; S.count('labelChips'); } }
}
/** The link bodies of one row for one layer's links: tier runs (solid / tint) at the promise zone's full height, and rail
    runs under them. Birth-time doubt about a date is the caution wash's alone (over the label band, symmetric about each
    boundary); a body never changes height or opacity for it. Perforated (solid) and dotted (tint rule, rail) when X itself
    depends on the birth time. The third rung applies to marks too: adjacent runs of one tier merge, a tier run under 1 px
    and a rail run under 4 px (it would read as a dot, the conditional texture) are not drawn; the tree and the titles
    keep them. Returns the number of solid segments. */
function bodies(ctx, K0, lvl, L, dotted) {
  const { f } = ctx; const y = G.rows[lvl] + G.LB; const items = []; let solid = 0;
  for (const p of ctx.segs[lvl]) { if (p.e <= BIRTH) continue; const xa = f.x(Math.max(p.s, st.t0, BIRTH)), xe = f.x(Math.min(p.e, st.t1)); if (xe <= xa) continue;
    const lk = L.lords[p.key]; const ins = xe - xa >= 6 ? 1 : 0; if (lk.tier === 'solid') solid++;
    items.push({ xa: xa + ins, xe: xe - ins, tier: lk.tier === 'empty' ? null : lk.tier, rail: lk.rail || null }); }
  for (const r of runsOf(items, 'tier')) { const a = r.xa, b = r.xe; if (b - a < 1) { ctx.dropped = (ctx.dropped || 0) + 1; continue; }
    if (r.v === 'solid') { rectT(K0, 'fill', a, b, y, G.PZ, 'ln-s'); if (dotted && b - a >= 4) hlineT(K0, 'fill', a + 1.5, b - 1.5, y + G.PZ / 2, 'ln-perf'); }
    else { rectT(K0, 'fill', a, b, y, G.PZ, 'ln-t'); if (!dotted) K0.piece('fill', 'ln-tr', a, b, y, 1); else { const [p, q] = dotRun({ xa: a, xe: b }); hlineT(K0, 'fill', p, q, y + 0.75, 'ln-dot'); } } }
  const ry = y + G.PZ + G.RG;
  for (const r of runsOf(items, 'rail')) { if (r.xe - r.xa < 4) { ctx.dropped = (ctx.dropped || 0) + 1; continue; }
    if (!dotted) K0.piece('fill', 'ln-r', r.xa, r.xe, ry, G.RH); else { const [a, b] = dotRun(r); hlineT(K0, 'fill', a, b, ry + G.RH / 2, 'ln-dot r'); } }
  return solid;
}
/** Runs of equal value over touching pieces (segments under 6 px carry no inset, so narrow neighbours of one tier merge). */
function runsOf(items, k) { const out = []; for (const it of items) { if (!it[k]) continue; const l = out[out.length - 1]; if (l && l.v === it[k] && Math.abs(l.xe - it.xa) < 1e-9) l.xe = it.xe; else out.push({ v: it[k], xa: it.xa, xe: it.xe }); } return out; }
/** A dotted run (round caps, a dot every 3 px from its start): under 3 px it is one dot at the run's centre, so it never
    claims a neighbour's span (the dot itself is the cap, 1.5 or 2 px across). */
const dotRun = (r) => (r.xe - r.xa >= 3 ? [r.xa, r.xe] : [(r.xa + r.xe) / 2 - 0.0005, (r.xa + r.xe) / 2 + 0.0005]);

/* ---- transit spans (GO1/GO2) and the double-transit bracket (GO3) of one layer ---- */
function spansFor(g, sign, a = st.t0, b = st.t1) { return ((BR.transit.go2[String(sign)] || {})[g] || []).filter((q) => q.end > a && q.start < b); }
function transitMarks(ctx, K0, L, dotted) {
  const { f } = ctx; const X = st.x; const n = { Ju: 0, Sa: 0, minW: 0 };
  for (const [g, ty] of G.tr) { const yb = ty + G.TBy;
    for (const q of spansFor(g, L.sign)) { const a = Math.max(q.start, st.t0), b = Math.min(q.end, st.t1); let xa = f.x(a), xe = f.x(b); const mw = xe - xa < 1; if (mw) { xe = xa + 1; n.minW++; }
      // a span shorter than 1 px is drawn 1 px wide (it must not vanish): its end is then not time-mapped, so it carries no data-jd1
      const at = `${q.start >= st.t0 ? ` data-jd="${q.start}" data-fr="time"` : ''} data-jd0="${q.start}" data-jd1="${q.end <= st.t1 && !mw ? q.end : ''}"${mw ? ' data-minw="1"' : ''} data-kind="${q.kind}"`;
      const tt = `${GR[g].iast} in ${SIGNS[q.sign].iast} · ${q.kind === 'occupy' ? `transits ${X}` : `aspects ${X}, the ${ord(q.nth)} sign from ${g}`} · ${zDT(q.start)} → ${zDT(q.end)} · enters ${q.entry}, leaves ${q.exit}${dotted ? ` · only if ${X} is ${SIGNS[L.sign].iast}` : ''}`;
      if (q.kind === 'occupy') { rectT(K0, 'fill', xa, xe, yb, G.TB, 'tr-s', at, tt); if (dotted && xe - xa >= 4) hlineT(K0, 'fill', xa + 1.5, xe - 1.5, yb + G.TB / 2, 'ln-perf'); }
      else outlineT(K0, 'fill', xa, xe, yb + 0.5, G.TB - 1, dotted ? 'tr-o dot' : 'tr-o', at, tt);
      n[g]++; } }
  return n;
}
function bracketMarks(ctx, K0, L, dotted) {
  const { f } = ctx; const y = G.brY; const cls = dotted ? 'dt-b dot' : 'dt-b'; let n = 0;
  for (const [s, e] of (BR.transit.go3[String(L.sign)] || []).filter(([s, e]) => e > st.t0 && s < st.t1)) { const xa = f.x(Math.max(s, st.t0)), xe = f.x(Math.min(e, st.t1));
    hlineT(K0, 'fill', xa, Math.max(xe, xa + 1), y, cls, s >= st.t0 ? ` data-jd="${s}" data-fr="time"` : '');
    if (s >= st.t0) vlineT(K0, 'fill', xa, y - 4, y, cls, ` data-jd="${s}" data-fr="time"`); if (e <= st.t1) vlineT(K0, 'fill', xe, y - 4, y, cls, ` data-jd="${e}" data-fr="time"`); n++; }
  return n;
}
/* ---- the stack (T1-02 3-second read): where the running MD, AD and PD lords all rule or occupy X, from birth (the
   generator's spans, tools/gen_02-bhava-river.py all_three: contiguous Pratyantardaśās merged), one mark per span in the
   stack row under the three rows, keyed "all 3": a 3 px --link-solid bar over the exact span with a 1 × 8 px tick at
   each end (an I-beam: a span, never a second rail under the Pratyantardaśā rail), dotted where X itself depends on the
   birth time; a span under 1 px is a single tick (it must not vanish). Its dates carry the boundaries' birth-time range:
   every boundary moves by the same DA2 shift, so a stack moves whole (stackDates). When the view holds none, the row
   names the next one (else the last, else "none in this life") with its start month as that range, and a click or the
   A key goes there ---- */
const stackSpans = (L, a = st.t0, b = st.t1) => (L.allThree || []).filter(([s0, e0]) => e0 > a && s0 < b);
function stackChain(s0, e0) { const a = chainAtJd(s0 + 1e-7).map((p) => p.key).join(' › '), b = chainAtJd(e0 - 1e-7).map((p) => p.key).join(' › '); return a === b ? a : `${a} to ${b}`; }
/** A stack's dates and, unless the time is exact, the dates its start and end can take at ±U (a stack that starts at
    birth starts there whatever the shift). */
const stackDates = (s0, e0) => { if (EXACT) return `${zDate(s0)} to ${zDate(e0)}`; const atB = s0 - BIRTH < 1e-6;
  return `${zDate(s0)} to ${zDate(e0)} (at ±${U} min of birth time ${atB ? 'it starts at birth and ends' : `it starts between ${zDate(s0 + B_LO)} and ${zDate(s0 + B_HI)} and ends`} between ${zDate(e0 + B_LO)} and ${zDate(e0 + B_HI)})`; };
const stackSay = (X, s0, e0) => `${stackChain(s0, e0)}: the Mahādaśā, Antardaśā and Pratyantardaśā lords all rule or occupy ${X}, ${stackDates(s0, e0)}`;
/** The pointer's words for a stack: its start month and, unless the time is exact, the spread every boundary takes at ±U,
    in the grammar of the ±U key and the row keys ("2044-10 ±58 d": the start month give or take 58 days; never "A to B",
    which on this page is a span). Runs: the month, then the spread in --caution. */
const ptrRuns = (t) => [[ym(t), F.stk], ...(EXACT ? [] : [[` ${ENV_LAB()}`, F.stk, 'cau']])];
function stackMarks(ctx, K0, L, X, dotted) {
  const { f } = ctx; const [y, h] = G.stkB; const yc = y + h / 2; const n = { n: 0, minW: 0 };
  for (const [s0, e0] of stackSpans(L)) { const xa = f.x(Math.max(s0, st.t0)); let xe = f.x(Math.min(e0, st.t1)); const mw = xe - xa < 1; if (mw) { xe = xa + 1; n.minW++; }
    const at = `${s0 >= st.t0 ? ` data-jd="${s0}" data-fr="time"` : ''} data-jd0="${s0}" data-jd1="${e0 <= st.t1 && !mw ? e0 : ''}"${mw ? ' data-minw="1"' : ''}`; const tt = `All three levels: ${stackSay(X, s0, e0)}`;
    // the bar (it carries the span's exact instants, T-TIME) and the end ticks inside it; dotted while X is unsure
    if (!dotted || xe - xa < 3) rectT(K0, 'fill', xa, xe, yc - 1.5, 3, 'stk', at, tt); else { rectT(K0, 'fill', xa, xe, yc - 1.5, 3, 'stk-u', at, tt); hlineT(K0, 'fill', xa + 1.5, xe - 1.5, yc, 'ln-dot'); }
    if (!mw) { if (s0 >= st.t0) rectT(K0, 'fill', xa, xa + 1, y + h / 2 - 4, 8, 'stk'); if (e0 <= st.t1) rectT(K0, 'fill', xe - 1, xe, y + h / 2 - 4, 8, 'stk'); }
    n.n++; }
  return n;
}
/** Where the A key and the row's pointer take the window: the stack itself when it is 24 px or more at this zoom (panned
    to the middle), else its Antardaśā fitted (so its Pratyantardaśās are labelled). */
function stackTarget(sp) { const [a, b] = baseWin(); const span = b - a; const W = fieldW(); const [s0, e0] = sp;
  if (((e0 - s0) * W) / span >= 24 && e0 - s0 <= 0.92 * span) { const cm = (s0 + e0) / 2; const w = clampWin(cm - span / 2, cm + span / 2); if (rungAt(2, w[0], w[1], W).r !== 'mid') return w; }
  const ad = atJd(1, s0 + 1e-7); const lo = Math.min(s0, ad.s), hi = Math.max(e0, ad.e); const m = 0.02 * (hi - lo); return [lo - m, hi + m]; }
/** The stack the row's pointer names when the view holds none: the next after the view, else the last before it. */
function stackNear(L) { const all = L.allThree || []; if (stackSpans(L).length) return null; const nx = all.find(([s0]) => s0 >= st.t1); if (nx) return { dir: 1, sp: nx };
  const pv = all.filter(([, e0]) => e0 <= st.t0).pop(); return pv ? { dir: -1, sp: pv } : { dir: 0, sp: null }; }
/** A (next) and ⇧A (previous): the stack after (before) the view's middle, wrapping; announced. */
function stackKey(dir) { const all = LK().allThree || []; if (!all.length) { announce(`All three levels: no period of this life links to ${st.x} at every level`); return; }
  const cm = (st.t0 + st.t1) / 2; const sp = dir > 0 ? all.find(([s0]) => s0 > cm + 1e-6) || all[0] : all.filter(([s0]) => s0 < cm - 1e-6).pop() || all[all.length - 1];
  stackGo(sp); }
/** Go to a stack: the window to stackTarget, the keyboard cursor (when the river has focus) on its first Pratyantardaśā. */
function stackGo(sp) { const pd = atJd(2, sp[0] + 1e-7); if (pd && (stackFocused() || st.kbd)) { st.cur = pd.id; st.said = pd.id; st.kbd = true; }
  animateWin(...stackTarget(sp)); announce(`All three levels: ${stackSay(st.x, sp[0], sp[1])}`); }
/** Draw the layered marks: shared marks once, the others per layer in its fade group (see SHIFT above). */
function emitLayers(ctx) {
  const { S } = ctx; const layers = st.fx ? st.fx.layers : [{ s: stateOf(), o: 1 }];
  const M = layers.map((l, i) => { const target = i === layers.length - 1; const K0 = sink(); const L = BR.links[l.s.ref][String(l.s.x)]; const dotted = xUnsure(l.s.ref); let solid = 0;
    for (let lvl = 0; lvl < 3; lvl++) if (ctx.rung[lvl] !== 'mid') solid += bodies(ctx, K0, lvl, L, dotted);
    const stk = stackMarks(ctx, K0, L, l.s.x, dotted); const tn = transitMarks(ctx, K0, L, dotted); const both = bracketMarks(ctx, K0, L, dotted); return { items: K0.items, solid, tn, both, stk }; });
  const key = (it) => `${it.layer}\u0002${it.m}`; const sets = M.map((m) => new Set(m.items.map(key))); const inAll = (k) => sets.every((q) => q.has(k));
  const tgt = M[M.length - 1]; emit(S, tgt.items.filter((it) => inAll(key(it)))); let nDiff = 0;
  M.forEach((m, i) => { const extra = m.items.filter((it) => !inAll(key(it))); nDiff += extra.length; if (!extra.length) return;
    const byL = new Map(); for (const it of extra) { if (!byL.has(it.layer)) byL.set(it.layer, []); byL.get(it.layer).push(it); }
    for (const [ly, list] of byL) { S.add(ly, `<g class="br-fade" data-layer="${i}" opacity="${r4(layers[i].o)}">`); emit(S, list); S.add(ly, '</g>'); } });
  S.count('solid', tgt.solid); S.count('spanJu', tgt.tn.Ju); S.count('spanSa', tgt.tn.Sa); S.count('spanMinW', tgt.tn.minW); S.count('both', tgt.both); S.count('stack', tgt.stk.n); S.count('stackMinW', tgt.stk.minW); ctx.nDiff = nDiff;
}

/* ---- relation strip: ▾ AD lord 6/8/12 from the MD lord, ▵ kendra, trikoṇa or 11th (DA4; BPHS 52–60) ---- */
const REL_NOTE = 'the 1st (same sign) counts as kendra and trikoṇa; an AD of the MD lord itself has no glyph';
function relStrip(ctx) {
  const { S, f } = ctx; const ads = ctx.segs[1].filter((p) => p.s >= st.t0 && p.s >= BIRTH); ctx.relIds = new Set(); // the ADs whose glyph is drawn (the spoken list names only those)
  const xs = ads.map((p) => f.x(p.s)); let minGap = Infinity; for (let i = 1; i < xs.length; i++) minGap = Math.min(minGap, xs[i] - xs[i - 1]);
  if (minGap < 7 || ctx.rung[1] === 'mid') { S.count('relGlyphs', 0); return; }
  ads.forEach((p, i) => { const md = RB[p.parent]; const r = BR.relation[md.key + p.key]; if (!r || !r.glyph) return; const x = xs[i]; const y0 = G.rel + 4, y1 = G.rel + 8;
    const t = `${p.key} AD in ${md.key} MD: ${p.key} is ${ord(r.n)} from ${md.key} (${J.POS_NAME[r.n]}), ${md.key} ${ord(r.m)} from ${p.key} · ${r.glyph === 'down' ? '▾ 6th, 8th or 12th' : '▵ kendra, trikoṇa or 11th'} (BPHS 52–60; one condition among several; ${REL_NOTE})`;
    if (r.glyph === 'down') S.add('line', `<path class="rel-f" d="M${fx(x - 2.5)} ${y0}H${fx(x + 2.5)}L${fx(x)} ${y1}Z"><title>${esc(t)}</title></path>`);
    else { const k = S._reg([[x - 2.5, y1, x + 2.5, y1], [x + 2.5, y1, x, y0], [x, y0, x - 2.5, y1]], 'rel-o'); S.add('line', `<path class="rel-o" data-k="${k}" d="M${fx(x - 2.5)} ${y1}H${fx(x + 2.5)}L${fx(x)} ${y0}Z"><title>${esc(t)}</title></path>`); }
    S.count('relGlyphs'); ctx.relIds.add(p.id); });
}

/* ---- caption band and transit sign labels. Both depend on X and the reference, so during an X or Ref SHIFT they are
   drawn per layer like the marks: an item every live layer shares is drawn once, the others in their layer's fade group
   (old labels leave with old bars, new ones arrive with theirs, §1.6). Where the pin crosses an item it gets a knock-out
   chip (the swatches are drawn above the chips, in the text layer) ---- */
function captionBand(ctx) { const { S, X1 } = ctx; S.line('line', [G.x0, G.capRule], [X1, G.capRule], 'cap-r'); ctx.capR = X1;
  if (document.documentElement.dataset.bare === '1') return; // a blind read: no legend
  const env = ctx.envOn && ctx.cau.some((q) => q.length); const y = G.capT; const ttl = uKeyTitle(env, ctx.envOn && ctx.cauRow.some((r) => r === 'row'));
  const long = EXACT ? 'birth time exact' : `±${U}m: boundaries ${ENV_LAB()}`, short = EXACT ? 'time exact' : `±${U}m: ${ENV_LAB()}`;
  const lab = S.measure([[long, F.ax]]).w + 18 <= (X1 - G.x0) * 0.3 ? long : short; const w = S.measure([[lab, F.ax]]).w; const tx = X1 - w; const sx = tx - 18;
  // the key's swatch is drawn as the wash is seen: --caution-wash over a --seg-a chip, outlined
  if (env) { rectT(S, 'text', sx + 1, sx + 13, y - 4, 8, 'seg-a cap-t'); rectT(S, 'text', sx + 1, sx + 13, y - 4, 8, 'u-kw cap-t'); S.rect('text', sx + 1.5, y - 3.5, 11, 7, 'u-ko cap-t'); ctx.capBoxes0 = [[sx - 1, y - 6, sx + 15, y + 6]]; } else ctx.capBoxes0 = [];
  const t = txt(S, tx, y, [[lab, F.ax]], 'ax-t cap-t', { vc: true, title: ttl, data: { ukey: env ? 'wash' : 'text' } }); t.cap = true; ctx.capR = (env ? sx : tx) - 16; }
/** The caption and the transit legend for one state, fixed at the left edge; the ladder shortens the caption first. */
function capPlan(ctx, s) {
  if (document.documentElement.dataset.bare === '1') return []; // a blind read (?bare=1): no caption and no transit legend; the band and its rule stay
  const { S, X1 } = ctx; const X0 = G.x0; const X = s.x; const L = BR.links[s.ref][String(X)]; const dotted = xUnsure(s.ref);
  const sg = `(${sgA(L.sign)})`; const ref = s.ref === 'candra' ? ' from Candra' : '';
  const capC = [[`Gocara to ${X}${ref} `, '· whole sign · aspect-in-transit · modern'], [`Gocara to ${X}${ref} `, '· aspect-in-transit · modern'], [`Gocara to ${X}${ref} `, '· modern']];
  // the legend's own ladder after the caption's (a pin near the left edge pushes the legend right, onto the ±U key at
  // 1280: polar, Life): "in transit" goes (the title keeps it), then the bracket key reads "both", as its row key does
  const legL = [[['s', `in ${X}`], ['o', `aspects ${X} in transit`], ['b', 'double transit']], [['s', `in ${X}`], ['o', `aspects ${X}`], ['b', 'double transit']], [['s', `in ${X}`], ['o', `aspects ${X}`], ['b', 'both']]];
  const rungs = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]];
  const capT = `Gocara of Guru and Śani to ${X} (${SIGNS[L.sign].iast}${dotted ? `, ${condSay()}` : ''}): whole sign; aspect-in-transit (Ju 5/7/9, Sa 3/7/10) follows K. N. Rao (modern)`;
  const legT = { b: `Double transit: both Guru and Śani occupy or aspect the sign of ${X} (variant “X sign”; the alternative “X or its lord's sign” is modern · unverified)`, s: `The graha transits ${X} (${SIGNS[L.sign].iast})`, o: `The graha aspects ${X} from its transit sign (Ju 5/7/9, Sa 3/7/10): a transit aspect, not the daśā rows' tint` };
  for (let ri = 0; ri < rungs.length; ri++) { const [ci, li] = rungs[ri]; const legC = legL[li];
    const [a, b] = capC[ci]; const runs = [[a, F.ax], [sg, F.ax, [KL.hi ? 'dv' : '', dotted ? 'cau' : ''].filter(Boolean).join(' ')], [` ${b}`, F.ax]].map((r) => (r[2] ? r : [r[0], r[1]])); let x = X0;
    // an item the now pin would cross starts after it instead (a legend is never cut by the pin): the stem and 4 px of ground
    const clear = (x0, w) => (ctx.px !== null && ctx.px !== undefined && x0 - 4 < ctx.px && ctx.px < x0 + w + 4 ? ctx.px + PIN_KO + 4 : x0);
    const cw = S.measure(runs).w; x = clear(x, cw);
    const plan = [{ k: `cap|${x}|${runs.map((r) => r.join('\u0004')).join('\u0005')}`, kind: 'cap', x, runs, title: capT }]; x += cw + 16;
    for (const [k, t] of legC) { const lw = 14 + 4 + S.measure([[t, F.ax]]).w; x = clear(x, lw); plan.push({ k: `${k}|${x}|${t}`, kind: k, x, s: t, title: legT[k] }); x += lw + 12; }
    if (x - 12 > (ctx.capR ?? X1) && ri < rungs.length - 1) continue;
    return plan;
  }
  return [];
}
/** The sign labels of the transit lanes for one state, one rule in both lanes: a span is labelled when its label fits
    inside it; the span running at the view instant is labelled first and always (when it is narrower than its label, the
    label ends at the span's end and overhangs to its left: the label row has no bars). At the life view Guru's spans
    (about a year) are too narrow and Śani's (about 2.5 years) are not, so only Guru's running sign shows. */
function trPlan(ctx, s) {
  const { S, f, X1 } = ctx; const L = BR.links[s.ref][String(s.x)]; const out = [];
  for (const [g, ty] of G.tr) {
    const sp0 = spansFor(g, L.sign).map((q) => { const xa = f.x(Math.max(q.start, st.t0, BIRTH)), xe = f.x(Math.min(q.end, st.t1)); const lab = sgA(q.sign); return { q, xa, xe, lab, w: S.measure([[lab, F.tr]]).w }; }).filter((o) => o.xe > o.xa);
    // a retrograde stutter (the graha leaves the sign and enters it again within a label's width) is one run: one label over
    // its extent (the label row has no bars), its title naming each span
    const sp = []; for (const o of sp0) { const r = sp[sp.length - 1]; if (r && r.q.sign === o.q.sign && o.xa - r.xe < r.w + 8) { r.xe = Math.max(r.xe, o.xe); r.parts.push(o.q); } else sp.push({ ...o, parts: [o.q] }); }
    // an empty lane (in life) says so, as the spoken list does: no span is not a lane left blank
    // (a view that holds birth adds "after birth": the hatched part before it claims nothing, the transits start at birth;
    // the window scope "in view" always stays, as the spoken list says it: without it the lane would read "never"; a
    // sliver after a late birth too narrow for either says "none" inside the sliver itself, right of the birth line)
    if (!sp.length && st.t1 > BIRTH) { const pre = st.t0 < BIRTH; const x = Math.max(G.x0, f.x(Math.max(st.t0, BIRTH))) + 3;
      const str = [`no relation to ${s.x} in view${pre ? ' after birth' : ''}`, ...(pre ? ['none in view after birth', 'none'] : [])].find((c) => x + S.measure([[c, F.leg]]).w <= X1 - 2);
      if (str) out.push({ k: `trn|${g}|${x}|${str}`, kind: 'trn', g, x, y: ty + G.TLc, s: str, title: `${GR[g].iast} in gocara: neither in ${s.x} (${SIGNS[L.sign].iast}) nor aspecting it ${pre ? `from birth (${zDate(BIRTH)}) to the end of this window; before birth the lane is hatched (the transits are computed from birth)` : 'in this window'}` }); continue; }
    const run = sp.find((o) => o.parts.some((q) => q.start <= ctx.ti && ctx.ti < q.end)); const placed = [];
    const free = (a, b) => a >= G.x0 && b <= X1 && placed.every(([p, q]) => b + 4 <= p || a >= q + 4);
    for (const o of run ? [run, ...sp.filter((q) => q !== run)] : sp) { let x = o.xa + 3; const narrow = o.xe - o.xa < o.w + 5;
      if (narrow) { if (o !== run) continue; x = Math.max(G.x0, Math.min(o.xe, X1) - o.w); }
      if (!free(x, x + o.w)) continue; placed.push([x, x + o.w]);
      const when = o.parts.map((q) => `${zDate(q.start)} → ${zDate(q.end)}`).join('; ');
      out.push({ k: `tr|${g}|${x}|${o.lab}`, kind: 'tr', g, x, y: ty + G.TLc, s: o.lab, title: `${GR[g].iast} in ${SIGNS[o.q.sign].iast}, ${o.q.kind === 'occupy' ? `in ${s.x}` : `aspecting ${s.x}`} · ${when}${o.parts.length > 1 ? ` (${o.parts.length} spans: it leaves the sign and returns, retrograde)` : ''}${narrow ? ' (running at the view instant; the label overhangs its span)' : ''}` }); }
  }
  return out;
}
/** The rail's lordship after each label for one state, where it fits ("L8 from 10": the lord of the 8th from X; never a
    bare ordinal or number after the graha, which reads as its placement), so a blind read (no legend, ?bare=1) still says
    what the bar under the body is; layered with X and the reference like the marks. */
function rlPlan(ctx, s) {
  const { S } = ctx; const L = BR.links[s.ref][String(s.x)]; const out = [];
  for (const b of ctx.labs) { const lk = L.lords[b.p.key]; if (!lk.rail) continue; const str = railNote(lk.rail, s.x); const w = S.measure([[str, F.date]]).w; const x = b.box[2] + 3; if (x + w > b.xe - 2) continue;
    out.push({ k: `rl|${b.p.id}|${str}|${x}`, kind: 'rl', x, y: G.rows[b.lvl] + 11, s: str, lvl: b.lvl, p: b.p, past: b.past, title: `${GR[b.p.key].iast} is the lord of the ${ord(lk.rail)} from ${s.x}: ${(lk.reasons.find((r) => r.kind === 'rail') || {}).text || railSay(lk, s.x)} (the bar under its body)` }); }
  return out;
}
/** The stack row's words for one state when the view holds no stack: the next one (right end) or the last (left end), or
    "none in this life"; clear of the now pin and of the birth hatch. */
function stkPlan(ctx, s) {
  const { S, X1 } = ctx; const L = BR.links[s.ref][String(s.x)]; const q = stackNear(L); if (!q) return [];
  const runs = q.dir > 0 ? [['next ', F.stk], ...ptrRuns(q.sp[0]), [' ›', F.stk]] : q.dir < 0 ? [['‹ last ', F.stk], ...ptrRuns(q.sp[0])] : [['none in this life', F.stk]];
  const lab = runs.map((r) => r[0]).join(''); const w = S.measure(runs.map((r) => [r[0], r[1]])).w;
  const lo = Math.max(G.x0, Math.min(X1, ctx.f.x(BIRTH))) + 4; const pin = ctx.px; const hw = J.PIN.head / 2 + 4;
  const clash = (x) => pin !== null && x - 2 < pin + hw && x + w + 2 > pin - hw; let x = q.dir > 0 ? X1 - 4 - w : lo;
  if (clash(x)) x = q.dir > 0 ? pin - hw - 2 - w : pin + hw + 2; if (x < lo || x + w > X1 - 2 || clash(x)) return [];
  const spread = EXACT ? '' : ` (the pointer writes its start month; ${ENV_LAB()} is how far every boundary moves at ±${U} min of birth time, as the ±U key says)`;
  const title = q.dir ? `The ${q.dir > 0 ? 'next' : 'last'} period linked to ${s.x} at every level: ${stackSay(s.x, q.sp[0], q.sp[1])}${spread} · click (or press A${q.dir > 0 ? '' : ' with ⇧'}) to go there` : `No period of this life links to ${s.x} at every level: no Mahādaśā, Antardaśā and Pratyantardaśā whose lords all rule or occupy ${s.x}`;
  return [{ k: `stk|${x}|${lab}`, kind: 'stk', x, w, s: lab, runs, sp: q.sp, dir: q.dir, title }];
}
function drawItem(ctx, it, fade) {
  const { S } = ctx; const y = G.capT; let t; const k0 = S.strokes.length;
  if (it.kind === 'tr') { t = txt(S, it.x, it.y, [[it.s, F.tr]], 'tr-t', { vc: true, title: it.title, ...glang }); t.lane = it.g; }
  else if (it.kind === 'trn') { t = txt(S, it.x, it.y, [[it.s, F.leg]], 'tr-t tr-n', { vc: true, title: it.title }); t.lane = it.g; }
  else if (it.kind === 'rl') { t = txt(S, it.x, it.y, [[it.s, F.date]], `rv-d rv-rl${it.past ? ' past' : ''}`, { vc: true, title: it.title }); t.row = it.lvl; t.seg = it.p; }
  else if (it.kind === 'stk') { t = txt(S, it.x, G.stkY, it.runs, it.dir ? 'stk-p' : 'stk-n', { vc: true, title: it.title, data: { ptr: it.dir } }); t.stk = true;
    if (fade === null) ctx.stkPtr = it.dir ? { box: [it.x - 6, G.rows[2] + 38, it.x + it.w + 6, G.rows[2] + 62], sp: it.sp, dir: it.dir } : null; }
  else if (it.kind === 'cap') { // under labels=hi the sign is its own <text lang="sa-Deva"> (a text's language is its element's)
    if (!KL.hi) { t = txt(S, it.x, y, it.runs, 'ax-t cap-t', { vc: true, title: it.title }); t.cap = true; }
    else { let x = it.x; t = []; const sp = (n) => (n ? S.measure([[' '.repeat(n), it.runs[0][1]]]).w : 0); // pieces sit a space apart, their spaces outside them
      for (const r of it.runs) { const m = /^( *)(.*?)( *)$/.exec(r[0]); x += sp(m[1].length); const rr = [m[2], ...r.slice(1)];
        const q = txt(S, x, y, [rr], 'ax-t cap-t', { vc: true, title: it.title, ...(/\bdv\b/.test(r[2] || '') ? glang : {}) }); q.cap = true; t.push(q); x += S.measure([rr]).w + sp(m[3].length); } } }
  else { const sx = it.x; if (fade === null) ctx.capBoxes.push([sx - 1, y - 6, sx + 15, y + 6]); // the pin stops 2 px clear of a key it passes
    if (it.kind === 's') rectT(S, 'text', sx + 1, sx + 13, y - 4, 8, 'tr-s cap-t'); else if (it.kind === 'o') S.rect('text', sx + 1.5, y - 3.5, 11, 7, 'tr-o cap-t');
    else { S.line('text', [sx + 1, y + 3.5], [sx + 13, y + 3.5], 'dt-b cap-t'); S.line('text', [sx + 1.5, y - 0.5], [sx + 1.5, y + 3.5], 'dt-b cap-t'); S.line('text', [sx + 12.5, y - 0.5], [sx + 12.5, y + 3.5], 'dt-b cap-t'); }
    t = txt(S, sx + 18, y, [[it.s, F.ax]], 'ax-t cap-t', { vc: true, title: it.title }); t.cap = true; }
  if (fade !== null) { for (const q of [].concat(t)) q.fadeOut = true; for (let k = k0; k < S.strokes.length; k++) S.strokes[k].fadeOut = true; } // the outgoing caption's keys leave with its words
}
/** Words never cross-fade in place (two captions superimposed read as neither): they are sequenced on the incoming
    layer's ramp o: the incoming words show only past its half (2o − 1), every outgoing layer's words are gone by then
    (at most 1 − 2o, and never above the second half of their own ramp), so no frame holds two sets of words. */
const textO = (layers, i) => { const tg = layers.length - 1; const o = layers[tg].o; return i === tg ? Math.max(0, 2 * o - 1) : Math.max(0, Math.min(2 * layers[i].o - 1, 1 - 2 * o)); };
function layeredText(ctx) {
  const { S } = ctx; const layers = st.fx ? st.fx.layers : [{ s: stateOf(), o: 1 }]; const tg = layers.length - 1; ctx.capBoxes = [...(ctx.capBoxes0 || [])];
  const P = layers.map((l) => [...capPlan(ctx, l.s), ...trPlan(ctx, l.s), ...stkPlan(ctx, l.s), ...rlPlan(ctx, l.s)]); ctx.stkPtr = null; const keys = P.map((q) => new Set(q.map((it) => it.k))); const inAll = (k) => keys.every((q) => q.has(k));
  for (const it of P[tg]) if (inAll(it.k)) drawItem(ctx, it, null);
  P.forEach((q, i) => { const extra = q.filter((it) => !inAll(it.k)); if (!extra.length) return; ctx.nDiff = (ctx.nDiff || 0) + extra.length;
    S.add('text', `<g class="br-fade br-fade-t" data-layer="${i}" opacity="${r4(textO(layers, i))}">`); for (const it of extra) drawItem(ctx, it, i === tg ? null : i); S.add('text', '</g>'); });
  S.count('trLabels', P[tg].filter((it) => it.kind === 'tr').length);
}
/** The lanes' keys, baselines and pre-birth hatch (the sign labels are layered, above). */
function transitFurniture(ctx) {
  const { S, f, X1 } = ctx; const X0 = G.x0; const X = st.x;
  // the stack's dates are Pratyantardaśā boundaries: its key takes the PD row's caution while that row shows birth-time doubt
  const sc = !!ctx.cauRow[2];
  txt(S, G.keyX, G.stkY, [['all 3', F.key]], sc ? 'row-k cau' : 'row-k', { vc: true, title: `The stack: where the Mahādaśā, Antardaśā and Pratyantardaśā lords all rule or occupy ${X} (solid at every level), from birth${sc ? `. Its ends are Pratyantardaśā boundaries: at ±${U}m every stack moves ${ceil1(-B_LO)} d one way or ${ceil1(B_HI)} d the other, whole (its title and the spoken list give each stack's range)` : ''}` });
  // a lane's key is centred on the whole lane (its sign labels and its bar, ty to ty + 24), which leaves the key column
  // room under Śani's key for the bracket's own
  for (const [g, ty] of G.tr) { const yb = ty + G.TBy;
    txt(S, G.keyX, ty + (G.TBy + G.TB) / 2, [[gl(g), F.key]], 'row-k', { vc: true, title: `${GR[g].iast} in gocara to ${X}. One rule in both lanes: a span carries its sign when the label fits inside it, and the span at the view instant always does (overhanging a narrow span); every span's sign and dates are in its title and the spoken list`, ...glang });
    S.line('back', [X0, yb + G.TB - 0.5], [X1, yb + G.TB - 0.5], 'tr-k'); // the lane's baseline, under the bars (they keep their bottom edge)
    if (st.t0 < BIRTH) rectT(S, 'fill', X0, Math.min(X1, f.x(BIRTH)), ty, G.TBy + G.TB, 'tx-hatch', '', 'Before birth: gocara is drawn from birth'); }
  // the double-transit bracket's own key, under Guru's and Śani's: "both" (read without the caption's legend, as in a
  // blind read, the bracket under the Śani lane names what it marks); centred on the bracket's line, its em box 2.6 px
  // clear of the age key below and 7 px of Śani's above (the overlap audit grows each box 0.5 px and lets a drawn box
  // drift 0.5 px from its plan, so 2 px is the least that holds at every scale)
  txt(S, G.keyX, G.brY, [['both', F.key]], 'row-k', { vc: true, title: `Double transit: the bracket spans the dates when Guru and Śani both occupy or aspect ${X} in gocara (K. N. Rao, modern); its dates are in its title and the spoken list` });
}

/* ---- axes: calendar on top (zone of the chart) with the zoom's scale in the key column, age at the bottom; a tick whose
   label gives way to a reserved label goes too ---- */
const CAL_STEPS = [['d', 5], ['m', 1], ['m', 3], ['m', 6], ['y', 1], ['y', 2], ['y', 5], ['y', 10], ['y', 20]];
function calTicks(step, t0, t1) {
  const [u, n] = step; const out = []; const a = zWall(t0), b = zWall(t1);
  if (u === 'y') for (let yy = Math.ceil(a.y / n) * n - n; yy <= b.y + n; yy += n) out.push({ jd: calJd(yy, 1), lab: String(yy) });
  else if (u === 'm') for (let k = a.y * 12 + a.m - 1 - n; k <= b.y * 12 + b.m; k++) { const yy = Math.floor(k / 12), mm = (k % 12) + 1; if ((mm - 1) % n) continue; out.push({ jd: calJd(yy, mm), lab: `${yy}-${J.p2(mm)}` }); }
  else for (let k = a.y * 12 + a.m - 2; k <= b.y * 12 + b.m; k++) { const yy = Math.floor(k / 12), mm = (k % 12) + 1; for (const dd of [1, 6, 11, 16, 21, 26]) out.push({ jd: calJd(yy, mm, dd), lab: `${yy}-${J.p2(mm)}-${J.p2(dd)}` }); }
  return out.filter((q) => q.jd >= t0 && q.jd <= t1);
}
const scaleText = (kpx) => { const d = 1 / kpx; return d >= 1 ? `1 px = ${J.truncFixed(d, 1)} d` : `1 px = ${J.truncFixed(d * 24, 1)} h`; };
function topAxis(ctx) {
  const { S, f, X1, ti, px } = ctx; const X0 = G.x0; const res = []; const y = G.axT; const kpx = ctx.kpx;
  if (px !== null) { const lab = K.bus.state.instant === 'now' ? `now ${zDate(ti)} ${zTime(ti)}` : `${zDate(ti)} ${zTime(ti)}`; const w = S.measure([[lab, F.now]]).w;
    const x = Math.max(X0 + w / 2, Math.min(X1 - w / 2, px)); const t = txt(S, x, y, [[lab, F.now]], 'now-t', { anchor: 'middle', vc: true }); res.push([t.box[0] - 8, t.box[2] + 8]); }
  if (BIRTH > st.t0 && BIRTH < st.t1) { const bx = f.x(BIRTH); vlineT(S, 'line', bx, 15, G.rows[0], 'birth', ` data-jd="${BIRTH}" data-fr="time"`);
    // the balance chip right of the birth line, else (birth near the right edge: the c2 chart's first Mahādaśā, ±2 %)
    // left of it, never over it (a chip pushed back from the edge stood across the line's head)
    const bal = J.fDur(VE.balanceYears * YD, YD); const runs = [[gl(VE.periods[0].key), F.axb, 'axb'], [` ${bal}`, F.ax]]; const w = S.measure(runs).w;
    const x = bx + 6 + w + 4 <= X1 ? bx + 6 : bx - 6 - w >= X0 + 4 ? bx - 6 - w : null;
    if (x !== null && !res.some((r) => x - 4 < r[1] && x + w + 4 > r[0])) { const t = txt(S, x, y, runs, 'ax-t', { vc: true, ...glang, title: `Birth ${zDT(BIRTH)}: balance of the ${VE.periods[0].key} Mahādaśā ${bal} (engine)` }); S.rect('line', x - 3.5, y - 6.5, t.box[2] - t.box[0] + 7, 13, 'tag-r', 2); res.push([x - 8, t.box[2] + 8]); } }
  // the scale (§1.2: the exaggeration is printed) inside the time field, never in the card's column: the top axis's right
  // end, else its left end, else the right end of the caption band; calendar labels give way to it
  { const s = scaleText(kpx); const w = S.measure([[s, F.ax]]).w; const ttl = `Scale of this zoom: one pixel is ${J.truncFixed(1 / kpx, 3)} days`;
    const free = (a, b, boxes) => !boxes.some((r) => a - 8 < r[1] && b + 8 > r[0]);
    const capB = (ctx.capBoxes || []).filter((b) => b[1] < G.capT + 7 && b[3] > G.capT - 7).map((b) => [b[0], b[2]]);
    const at = free(X1 - w, X1, res) ? [X1 - w, y] : free(X0, X0 + w, res) ? [X0, y] : [X1 - w, G.capT];
    if (at[1] === G.capT && !free(X1 - w, X1, capB)) err(`instrument ${ID}: no room for the scale label`);
    const t = txt(S, at[0], at[1], [[s, F.ax]], 'ax-t', { vc: true, title: ttl }); if (at[1] === y) res.push([t.box[0] - 8, t.box[2] + 8]); else { t.cap = true; (ctx.capBoxes || (ctx.capBoxes = [])).push(t.box); } ctx.scaleAt = at; }
  const step = CAL_STEPS.find(([u, n]) => (u === 'y' ? 365.2425 * n : u === 'm' ? 30.436875 * n : n) * kpx >= (u === 'y' ? 46 : u === 'm' ? 62 : 78)) || CAL_STEPS[CAL_STEPS.length - 1]; ctx.calStep = step;
  let last = -1e9;
  for (const q of calTicks(step, st.t0, st.t1)) { const x = f.x(q.jd); if (px !== null && Math.abs(x - px) < J.PIN.head / 2 + 4) continue;
    const w = S.measure([[q.lab, F.ax]]).w; const a = x - w / 2, b = x + w / 2; if (res.some((r) => a < r[1] && b > r[0])) continue; // gives way to now / birth: tick and label
    vlineT(S, 'line', x, 16, G.rows[0], 'tick', ` data-jd="${q.jd}" data-fr="time"`); S.count('ticks');
    if (a < X0 || b > X1 || a < last + 10) continue; txt(S, x, y, [[q.lab, F.ax]], 'ax-t', { anchor: 'middle', vc: true }); last = b; }
}
function bottomAxis(ctx) {
  const { S, f, X1, ti, px } = ctx; const X0 = G.x0; const y = G.axB; const kpx = ctx.kpx; const res = [];
  txt(S, G.keyX, y, [['age', F.ax]], 'ax-t', { vc: true, title: 'Age in civil years from the birth date (chart zone)' });
  const bw = zWall(BIRTH);
  if (px !== null && ti >= BIRTH) { const lab = J.fCal(J.calDiff(bw, zWall(ti)), { y: true }); const w = S.measure([[lab, F.ageI]]).w; const x = Math.max(X0 + w / 2, Math.min(X1 - w / 2, px));
    const t = txt(S, x, y, [[lab, F.ageI]], 'ax-b', { anchor: 'middle', vc: true, title: `Age at the view instant, ${zDT(ti)}` }); res.push([t.box[0] - 8, t.box[2] + 8]); }
  // one rhythm with the top axis: ages step as its years do (a sub-year top axis leaves the birthdays, a year apart)
  const n = ctx.calStep && ctx.calStep[0] === 'y' ? ctx.calStep[1] : 1; let last = -1e9;
  for (let k = 0; ; k += n) { const jd = calJd(bw.y + k, bw.m, bw.d); if (jd > st.t1) break; if (jd < st.t0) continue; const x = f.x(jd);
    const lab = String(k); const w = S.measure([[lab, F.ax]]).w; const a = x - w / 2, b = x + w / 2; if (res.some((r) => a < r[1] && b > r[0])) continue; // gives way to the age label: tick and label
    if (px === null || Math.abs(x - px) >= J.PIN.head / 2 + 4) { vlineT(S, 'line', x, G.bot, G.bot + 4, 'tick', ` data-jd="${jd}" data-fr="time"`); S.count('ageTicks'); }
    if (a < X0 || b > X1 || a < last + 8) continue; txt(S, x, y, [[lab, F.ax]], 'ax-t', { anchor: 'middle', vc: true }); last = b; }
  // a window with no birthday and no pin in it still says the age: at its left edge (in life), start-anchored
  if (!res.length && last === -1e9 && st.t1 > BIRTH) { const t0 = Math.max(st.t0, BIRTH); const lab = J.fCal(J.calDiff(bw, zWall(t0)), { y: true });
    if (X0 + 2 + S.measure([[lab, F.ax]]).w <= X1) txt(S, Math.max(X0, f.x(t0)) + 2, y, [[lab, F.ax]], 'ax-t', { vc: true, title: `Age at the window's left edge, ${zDT(t0)}`, data: { age0: 1 } }); }
}

/* ---- the view-instant pin (DESIGN §4.7: 2 px stem, head, 3 px past the stack) at the exact instant, and knock-out chips
   for the labels and caption items it crosses (period keys, transit signs, the caption and its swatches) ---- */
function bgAt(ctx, t, x) {
  if (t.row === undefined) return ['bg-s'];
  const lvl = t.row; const out = [];
  if (ctx.rung[lvl] === 'mid') out.push('seg-b'); else { const p = atJd(lvl, ctx.f.inv(x)); out.push(p && p.i % 2 ? 'seg-b' : 'seg-a'); }
  const tt = ctx.f.inv(x); if (!t.labKo && ctx.cau[lvl].some(([a, b]) => tt >= a && tt <= b)) out.push('cau-w');
  if (ctx.selX && ctx.selX[2] === lvl && x >= ctx.selX[0] && x <= ctx.selX[1]) out.push('bg-s', 'sel-w'); // what the band paints, in its order
  return out;
}
/** The knock-out chip's half width: the stem's 1 px and 2.5 px of ground each side, so no sliver of a glyph's antialiased
    edge stays beside the stem at 1x or 2x. */
const PIN_KO = 3.5;
function pinAndChips(ctx) {
  const { S, px } = ctx; if (px === null) return;
  const pin = J.nowPin(px, G.rows[0], G.tr[1][1] + G.TBy + G.TB); S.add('ink', pin.svg.replace('<path ', `<path data-jd="${ctx.ti}" `)); S.count('pin'); ctx.pin = pin;
  const hits = (b) => pin.boxes.some((q) => q[0] - 1 < b[2] && b[0] < q[2] + 1 && q[1] < b[3] && b[1] < q[3]);
  let n = 0;
  for (const t of S.texts) { if (t.row === undefined && !t.lane && !t.cap) continue; const b = t.box; if (!hits(b)) continue;
    const xa = Math.max(b[0], px - PIN_KO), xb = Math.min(b[2], px + PIN_KO); for (const cls of bgAt(ctx, t, px)) S.add('ink', `<rect class="${cls} pin-ko" x="${fx(xa)}" y="${b[1]}" width="${fx(xb - xa)}" height="${b[3] - b[1]}"/>`);
    t.ko = true; n++; }
  for (const b of ctx.capBoxes || []) { if (!hits(b)) continue; const xa = Math.max(b[0], px - PIN_KO), xb = Math.min(b[2], px + PIN_KO); S.add('ink', `<rect class="bg-s pin-ko" x="${fx(xa)}" y="${b[1]}" width="${fx(xb - xa)}" height="${b[3] - b[1]}"/>`); n++; }
  S.count('pinChips', n);
}
/* ---- the keyboard cursor. st.cur moves only by a key or a selection; the ring stands on it whenever it is drawn (else
   on the time field). A key that moves it into a level below resolution first shifts the window to make it legible
   (moveCursor); only a pointer pan or zoom that carries it out of what is drawn re-anchors it (reanchorCursor), and that
   is announced ---- */
function drawable(ctx, id) { const p = id && RB[id]; return !!p && p.e > st.t0 && p.s < st.t1 && ctx.rung[p.lvl] !== 'mid'; }
function ensureCursor(ctx) { ctx.ringId = drawable(ctx, st.cur) ? st.cur : null; }
function reanchorCursor() {
  const ctx = st.ctx; if (!ctx || !st.kbd || drawable(ctx, st.cur)) return;
  const ti = ctx.ti; const t = ti >= st.t0 && ti <= st.t1 ? ti : (st.t0 + st.t1) / 2; const lv = [2, 1, 0].find((l) => ctx.rung[l] !== 'mid'); const q = lv === undefined ? null : atJd(lv, t);
  if (!q) return; st.cur = q.id; st.said = q.id; render({}); announce(`Cursor moved to ${periodSay(q)}`);
}
function cursorRing(ctx) {
  const { S, f, X1 } = ctx; ctx.ring = false; if (!st.kbd) return; const p = ctx.ringId && RB[ctx.ringId];
  // nothing drawable: ring the three rows' field, clear of the card, of the top axis's labels and of the caption band
  // (it ends 1.5 px under the Pratyantardaśā rail, above the stack row, the caption rule and the ±U key). Its left side
  // (and a period ring's, cut at the window's start) stands on the field's edge, x0 + 0.5, never in the key column: the
  // gutter note's "±" is right-aligned 1 px short of x0, and a 2 px ring at x0 − 2 crossed it
  if (!p) { const yb = G.rows[2] + G.LB + G.PZ + G.RG + G.RH + 1.5; outlineT(S, 'top', G.x0 + 0.5, X1 - 1, G.rows[0] - 3, yb - (G.rows[0] - 3), 'kring'); ctx.ring = true; return; }
  const y = G.rows[p.lvl]; const xa = Math.max(G.x0 + 0.5, f.x(Math.max(p.s, st.t0)) - 1.5), xe = Math.min(X1 + 1.5, f.x(Math.min(p.e, st.t1)) + 1.5);
  outlineT(S, 'top', xa, Math.max(xe, xa + 3), y - 1.5, G.LB + 3, 'kring'); ctx.ring = true;
}
/* A window SHIFT (keyed or not) that leaves the cursor's row below resolution re-anchors the cursor on the deepest row
   still drawn, at the view instant (reanchorCursor at every SHIFT end), so the next ← → moves inside what is drawn. */
/** The hover REVEAL, opacity only (REVEAL timing in CSS), positioned by updateReveal. Under the labels (first in the line
    layer, so boundaries, outlines and text stay above): the band repainted in the period's own tone, then --accent-wash-2
    (an opaque composite, so it shows over the caution wash in both themes), and the card's top block wash while the
    pointer is on it (it selects bhāva X); above everything, a 1 px --accent-line frame (fill-only, never a stroke). */
function revealMarks(ctx) {
  ctx.S.L.line.unshift('<g class="br-rv br-rv-a"><rect class="br-rv-u" x="0" y="0" width="0" height="0"/><rect class="br-rv-w" x="0" y="0" width="0" height="0"/></g><g class="br-rv br-rv-c"><rect class="br-rv-w" x="0" y="0" width="0" height="0" rx="3"/></g>');
  ctx.S.add('top', '<g class="br-rv br-rv-b"><path class="br-rv-f" d="" fill-rule="evenodd"/></g>'); }

/* ---------------------------------------------------------------------------------------------
   Checks (fail closed), the withheld sentence and the rule line
   --------------------------------------------------------------------------------------------- */
function checks() {
  const g = BR.meta.checks.find((q) => /contiguous/.test(q.name));
  return [K.rule.STD.vimshottari(NV.periods, NV.yearDays),
    { ...K.rule.check('boundaries contiguous', CONTIG.ok, `The oracle tree the river draws (${TREE_SRC}): ${CONTIG.n} joins over 3 levels (siblings meet, children tile their parent), largest gap ${fmtS(CONTIG.gapS)}${CONTIG.ok ? '' : ` at ${contigSay()}`}; tolerance 1 ms. ${BR.meta.generator}: ${g ? `${g.n} periods, largest gap ${g.maxErr} s` : 'no check'}`), short: 'contiguous' },
    oracleCheck()];
}
/** The generator's cross-checks (K.state.page('br').meta) and the page's own: the engine tree equals the oracle tree the river draws. */
function oracleCheck() {
  const bad = BR.meta.checks.filter((x) => !x.ok); const n = BR.meta.checks.length + 1, ok = BR.meta.checks.length - bad.length + (TREE.ok ? 1 : 0);
  return K.rule.check(`Oracle ${ok}/${n}`, BR.meta.ok && !bad.length && TREE.ok, `${BR.meta.generator} cross-checks against the engine JSON (${K.state.note}): ${bad.map((x) => x.name).join('; ') || 'all pass'}${(BR.meta.skipped || []).length ? ` (skipped: ${BR.meta.skipped.map((x) => `${x.name}, ${x.why}`).join('; ')})` : ''}; engine tree (MD, AD; PD derived) = oracle tree (${TREE_SRC}): ${TREE.n} periods (engine ${TREE.nE}), ${TREE.bad} lord mismatches, starts and ends within ${fmtS(TREE.maxS)} (tolerance 1 s)`);
}
function contigSay() { const w = CONTIG.w; if (!w) return ''; const d = fmtS(Math.abs(w.d) * 86400); const P = (a) => a.join(' › '); const dir = w.d > 0 ? 'after' : 'before';
  return w.kind === 'sib' ? `${P(w.path)} starts ${d} ${dir} ${P(w.prev)} ends` : w.kind === 'first' ? `${P(w.child)} starts ${d} ${dir} ${P(w.path)} starts` : `${P(w.child)} ends ${d} ${dir} ${P(w.path)} ends`; }
/** One user sentence for the withheld state (§1.9); the provenance stays in the rule line's check titles. */
function withheldSay(cks) {
  const [vim, contig, orc] = cks;
  const why = !contig.ok ? `${contigSay()}, so the daśā tree does not tile` : !vim.ok ? 'the nine Mahādaśās do not sum to 120 years' : !TREE.ok ? 'the river\'s tree no longer equals the engine\'s' : !orc.ok ? 'the oracle\'s cross-checks against the engine do not pass' : 'a check failed';
  return `${why.charAt(0).toUpperCase()}${why.slice(1)}. The table below is the engine's output.`;
}
function withhold(el, cks) {
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.checks = cks.map((q) => ({ label: q.label, ok: q.ok }));
  const failed = cks.filter((q) => !q.ok); if (!failed.length) { V.withheld = null; return false; }
  V.withheld = withheldSay(cks); el.innerHTML = `<div class="empty err" role="alert">${J.ico('x', 's14')}<span><b>${st.mode === 'bhava' ? 'River' : 'Lanes'} withheld:</b> ${esc(V.withheld)}</span></div>`; return true;
}
const relGlyph = (g) => (g === 'down' ? '<svg class="br-g" width="7" height="6" viewBox="0 0 7 6" aria-hidden="true"><path class="f" d="M1 1H6L3.5 5Z"/></svg>' : g === 'up' ? '<svg class="br-g" width="7" height="6" viewBox="0 0 7 6" aria-hidden="true"><path class="o" d="M1 5H6L3.5 1Z"/></svg>' : '');
/** The variant tags in force. The [modern: K. N. Rao] tag always follows the rule's last clause, “gocara aspects”, which
    the ladder never drops: the tag qualifies that clause and nothing before it. */
const TAGS = () => { const X = st.x; const co = LK().coLordVariant || [];
  const coSay = co.length ? co.map((q) => (q.rules ? `${q.g} would rule ${X} (solid)` : `${q.g} would carry the ${ord(q.rail)}-from-${X} rail`)).join('; ') : `nothing changes at X = ${X}`;
  const cl = Object.entries(BR.basis.coLords).map(([s, g]) => `${s}: ${g.join(' + ')}`).join(', ');
  const dv = c.settings.dasha;
  return [
    { id: 'modern', t: 'modern: K. N. Rao', s: 'modern: K. N. Rao', title: 'Gocara aspects to X and the Guru–Śani double transit follow K. N. Rao (modern; not in BPHS)', kind: 'modern' },
    { id: 'ref', t: `ref ${refName(st.ref)}`, s: `ref ${refName(st.ref)}`, title: `X is counted from the ${refName(st.ref)} (${SIGNS[BR.refSign[st.ref]].iast}); ${FORCED ? forcedSay() : sameRefSay()}`, kind: 'var', fold: 'the Ref control above shows it' },
    { id: 'nodes', t: BR.basis.nodesTag.t, s: BR.basis.nodesTag.s, xs: BR.basis.nodesTag.xs, title: `Rāhu and Ketu: dṛṣṭi on the 7th only, and no co-lordship: the variant that makes the nodes co-lords (${cl}) is off. Under it, at X = ${X}: ${coSay}.`, kind: 'var', fold: 'folded into this title at this width' },
    { id: 'dt', t: 'double transit: X sign', s: 'double transit: X', title: 'Double transit: both Guru and Śani occupy or aspect the sign of X (variant “X sign”); the variant “X or its lord\'s sign” is modern · unverified', kind: 'var', fold: 'the caption\'s “double transit” key names it too' },
    { id: 'balance', t: `balance: ${dv.dasha.balanceMethod}`, s: `balance: ${dv.dasha.balanceMethod}`, title: `Viṃśottarī: seeded by the Moon's nakṣatra (start star ${dv.vimshottari.startStar}), the birth balance by ${dv.dasha.balanceMethod}, year ${J.truncFixed(YD, 6)} d ${dv.dasha.yearLength}: these move every boundary the river draws`, kind: 'var', fold: 'the header\'s Seed and Birth balance give it' }]; };
const RELW = { full: `${relGlyph('up')} kendra, trikoṇa, 11th ${relGlyph('down')} 6th, 8th, 12th: AD from MD BPHS 52–60`, mid: `${relGlyph('up')} 1/4/5/7/9/10/11 ${relGlyph('down')} 6/8/12 BPHS 52–60`, // the AD lord's place from the MD lord: kendra, trikoṇa, 11th / duḥsthāna
  short: `${relGlyph('up')}${relGlyph('down')} AD from MD BPHS 52–60`, xs: `${relGlyph('up')}${relGlyph('down')} BPHS 52–60` };
const RULE_PLAIN = 'Rules or occupies X: whole sign · dṛṣṭi BPHS 26.2–5 · ▵ kendra, trikoṇa or 11th / ▾ 6th, 8th or 12th: the AD lord from the MD lord, BPHS 52–60 · gocara aspects (K. N. Rao, modern) · computed from Swiss Ephemeris by the reference implementation';
/** One wording at every width: only the relation clause shortens (to its glyphs), and tags fold into the rule's title. */
const ruleOf = (cks, o = {}, tags = TAGS()) => ({ what: `Rules or occupies X${o.what === 'short' ? '' : ': whole sign'} · ${sa('dṛṣṭi')} BPHS 26.2–5 · ${RELW[o.rel || 'full']} · ${sa('gocara')} aspects`,
  source: 'Swiss Ephemeris, reference implementation', tags: tags.filter((g) => !(o.drop || []).includes(g.id)).map((g) => ({ ...g, t: o.tags === 'xs' ? g.xs || g.s : o.tags === 'short' ? g.s : g.t })), checks: cks.map((q) => ({ ...q, label: o.chk === 'short' && q.short ? q.short : q.label })) });
/** The page's rule-line ladder (never an ellipsis, never a collapsed check): the short tags, then the tags whose value
    is on screen elsewhere fold into the rule's title (balance, double transit), then the relation clause shortens
    (what ▵ and ▾ mean stays on the line as long as it fits, if need be beside the contiguity check's short name; then
    to its glyphs alone), then the nodes variant takes its shortest form ("nodes 7th", the generator's words; the title
    keeps the whole), then the check's short name again; last (1280, every tag kept) the relation clause loses "AD from
    MD" and the rule its "whole sign" (both stay in the rule's title, as Bhāveśa Web folds "whole sign"). The ref and
    nodes tags stay at every rung; every check is always named, a failing one with its ✗. */
const B2 = ['balance', 'dt'];
const RULE_STEPS = [{}, { tags: 'short' }, { tags: 'short', drop: ['balance'] }, { tags: 'short', drop: B2 },
  { rel: 'mid', tags: 'short', drop: B2 }, { rel: 'mid', tags: 'short', drop: B2, chk: 'short' }, { rel: 'short', tags: 'short', drop: B2 },
  { rel: 'short', tags: 'xs', drop: B2 }, { rel: 'short', tags: 'xs', drop: B2, chk: 'short' },
  { rel: 'xs', tags: 'xs', drop: B2, chk: 'short' }, { what: 'short', rel: 'xs', tags: 'xs', drop: B2, chk: 'short' }];
const ruleFits = (e) => { const w = e.querySelector('.rl-what'); return e.scrollWidth <= e.clientWidth + 1 && (!w || w.scrollWidth <= w.clientWidth + 0.5); };
function ruleWrite(e, cks, s, tags = TAGS()) { e.innerHTML = K.rule.line(ruleOf(cks, s, tags)); const r = e.querySelector('.rl-src'); if (r) r.remove();
  const w = e.querySelector('.rl-what'); if (w) w.title = `Rule · ${RULE_PLAIN}${(s.drop || []).map((id) => { const g = tags.find((q) => q.id === id); return ` · ${g.title} (${g.fold})`; }).join('')}`; }
/** The laid-out ladder: the given rungs (indices into RULE_STEPS) in hidden copies of the line in the same card (the same
    class, width and fonts), read after one layout; the first that fits, or -1. Writes nothing to the line. */
function ruleLaidOut(el, cks, idx, tags = TAGS()) {
  const copies = idx.map((i) => { const e = el.cloneNode(false); e.removeAttribute('data-rule'); e.setAttribute('aria-hidden', 'true'); e.style.visibility = 'hidden'; ruleWrite(e, cks, RULE_STEPS[i], tags); return e; });
  const at = el.nextSibling; for (const e of copies) el.parentNode.insertBefore(e, at); const j = copies.findIndex(ruleFits); for (const e of copies) e.remove();
  return j < 0 ? -1 : idx[j];
}
/** Each rung's natural width from one layout of its distinct pieces: every "Rule · what" form, every tag in every form,
    every checks form, side by side in one hidden copy of the line set out of flow at its max-content width (the same
    class and fonts; nothing else moves). The line is a nowrap flex row whose only shrinking item is rl-what, so a rung
    fits exactly when its pieces, the tags' 3 px margins and the row's gaps sum to no more than the line's width. */
function ruleWidths(el, cks, tags) {
  const ico = { ok: J.ico('check', 's10'), x: J.ico('x', 's10') }; const tagCls = (g) => (g.kind === 'conv' || g.kind === 'modern' ? 'conv' : g.kind === 'unv' ? 'unv' : '');
  const rules = RULE_STEPS.map((s) => ruleOf(cks, s, tags)); const keys = []; const seen = new Map(); let html = '';
  const piece = (k, h) => { if (!seen.has(k)) { seen.set(k, keys.length); keys.push(k); html += h; } return seen.get(k); };
  const parts = rules.map((r) => ({
    what: piece(`w|${r.what}`, `<span class="rl-what"><span class="rl-k">Rule</span><span class="rl-dot">·</span>${r.what}</span>`),
    tags: r.tags.map((g) => piece(`t|${tagCls(g)}|${g.t}`, `<span class="tag ${tagCls(g)}">${esc(g.t)}</span>`)),
    chk: piece(`c|${r.checks.map((q) => `${q.ok}|${q.label}`).join('|')}`, `<span class="rl-checks">${r.checks.map((q) => `<span class="rl-chk${q.ok ? '' : ' fail'}"><b>${esc(q.label)}</b>${q.ok ? ico.ok : ico.x}</span>`).join('')}</span>`) }));
  const m = el.cloneNode(false); m.removeAttribute('data-rule'); m.setAttribute('aria-hidden', 'true'); m.style.cssText = 'position:absolute;left:0;top:0;width:max-content;visibility:hidden;pointer-events:none';
  m.innerHTML = html; el.parentNode.insertBefore(m, el.nextSibling);
  const pw = [...m.children].map((e) => e.getBoundingClientRect().width); const cs = getComputedStyle(el);
  // the row's gap, and the margin a tag takes after another (jyotish.css .tag + .tag), read from the copy: the tags of the
  // first rung stand side by side in it
  const t2 = m.querySelector('.tag + .tag'); const gap = parseFloat(cs.columnGap) || 0, tg = t2 ? parseFloat(getComputedStyle(t2).marginLeft) || 0 : 0; m.remove();
  const avail = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  // the row's items: rl-what, the tags, the grow spacer, rl-checks
  const w = parts.map((q) => pw[q.what] + q.tags.reduce((a, i) => a + pw[i], 0) + Math.max(0, q.tags.length - 1) * tg + pw[q.chk] + gap * (q.tags.length + 2));
  return { w, avail, pieces: keys.length, tg };
}
/** The ladder: the first rung that fits is written to the line. Its widths come from ruleWidths (one small layout, not
    11 lines laid out at once); a rung within 2 px of the line's width either way (sub-pixel rounding, scrollWidth's
    integer) is laid out itself (ruleLaidOut), so the choice is always the laid-out ladder's; ruleAudit holds it to the
    full laid-out ladder at every audited render. */
function fitRuleLine(el, cks) {
  const tags = TAGS(); const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {});
  const { w, avail, pieces } = ruleWidths(el, cks, tags); let k = -1; const doubt = [];
  for (let i = 0; i < RULE_STEPS.length; i++) { const d = w[i] - avail; if (d > 2) continue; if (d < -2) { k = i; break; } doubt.push(i); }
  if (doubt.length) { const j = ruleLaidOut(el, cks, k >= 0 ? [...doubt, k] : doubt, tags); k = j; }
  V.ruleMeasure = { widths: w.map((x) => K.util.r1(x)), avail, pieces, doubt };
  const s = k >= 0 ? RULE_STEPS[k] : RULE_STEPS[RULE_STEPS.length - 1]; ruleWrite(el, cks, s, tags);
  if (k >= 0 && ruleFits(el)) { V.ruleStep = k; return s; }
  err(`instrument ${ID}: the rule line does not fit at ${el.clientWidth} px`); return null;
}
/** The measured ladder against the laid-out one (every rung in hidden copies, as the ladder was before ruleWidths): the
    same rung, or the line's choice is not the first that fits. Runs in the audits, never in a timed mount. */
function ruleAudit(V, bad) { const el = ruleEl(); if (!el || st.mode !== 'bhava' || !st.S) return;
  const k = ruleLaidOut(el, checks(), RULE_STEPS.map((_, i) => i)); V.ruleLaidOut = k;
  if (k !== V.ruleStep) bad(`rule line: the measured ladder wrote rung ${V.ruleStep}, the laid-out ladder's first fit is rung ${k} (widths ${JSON.stringify((V.ruleMeasure || {}).widths)} in ${(V.ruleMeasure || {}).avail} px)`); }
const ruleEl = () => document.querySelector(`[data-rule="${ID}"]`);
/** The card's foot: the river's rule line in Bhāva; in Periods no rule line (the shipped lanes have none), only the facts
    the head folded at this width, in the shipped fact line (the tree and contiguity checks still withhold the lanes). */
function updateRule(cks = checks()) { const el = ruleEl(); if (!el || !K.card.open(ID)) return;
  if (st.mode === 'bhava') { el.classList.remove('br-foot'); fitRuleLine(el, cks); return; }
  const fold = (st.folded || '').split(',').filter(Boolean); el.classList.add('br-foot');
  el.innerHTML = fold.length ? `<div class="factline">${FACTS().filter((f) => fold.includes(f.id)).map(factHtml).join('')}</div>` : ''; }

/* ---------------------------------------------------------------------------------------------
   Render: cold (audited, rule line, hidden list) or a frame (SCRUB / window SHIFT / cross-fade). The stack's focus target
   is a persistent wrapper (one Tab stop); a frame replaces only the drawing inside it, so focus and the screen reader's
   place survive every frame.
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
const host = () => { const b = body(); return b && b.querySelector('.br-main'); };
const KEYS = 'ArrowLeft ArrowRight ArrowUp ArrowDown Enter Space [ ] Plus Minus N A Shift+A Escape';
function shell(el) {
  let w = el.querySelector(':scope > .br-stack'); if (w) return w;
  el.innerHTML = `<div class="br-stack" tabindex="0" role="group" aria-roledescription="bhāva river" aria-describedby="sl-${ID}" aria-keyshortcuts="${KEYS}"><div class="br-svg"></div></div>`;
  return el.querySelector('.br-stack');
}
function shortLabel() { return `Bhāva river: daśā links to bhāva ${st.x} ${J.BHAVA_NAME[st.x]} from ${refName(st.ref)}`; }
/** Why the reference is Candra (polar: the engine could not test the Lagna), in one sentence. */
const forcedSay = () => (FORCED ? `X is counted from Candra: ${FORCED.message} (${FORCED.source})` : '');
const birthSay = () => (EXACT ? 'The birth time is recorded as exact: no boundary depends on it.' : `Birth time ±${U}m moves every boundary ${ENV_TXT}.`);
function ariaLabel() {
  const X = st.x; const ch = chainAtJd(K.bus.instantJd()).filter(Boolean); const L = LK();
  return `${FORCED ? `${forcedSay()}. ` : ''}Daśā links to bhāva ${X} from ${refName(st.ref)}: ${ch.map((p, i) => `${LV_IAST[i]} ${GR[p.key].en} ${say(L.lords[p.key], X)}`).join('; ')}. ${birthSay()}${xUnsure(st.ref) ? ` ${X} itself depends on the birth time: ${xWhyShort(st.ref)}.` : ''}`;
}
/** One period in words (river and lanes alike): the level, the lord, the path that names it, the dates and, in Bhāva, the link. */
const periodLine = (lvl, key, id, s, e, link) => `${LV_IAST[lvl]} ${GR[key].en} (${pathKeys(id)}), ${zDate(s)} to ${zDate(e)}${link === undefined ? '' : `: ${link}`}`;
/** The spoken list (K.a11y: the same lines are Copy as text): what the drawing shows, in words. Bhāva: every period drawn
    as a segment and its link to X; a level drawn as the midline is one line that says so. Periods: the three lanes. */
function spokenLines() {
  if (st.mode === 'periods') return periodsLines();
  const L = LK(); const X = st.x; const ctx = st.ctx; const out = [ariaLabel()];
  const V = window.__verify.instruments[ID]; if (V && V.withheld) { out.push(`The river is withheld: ${V.withheld}`); return out; }
  // each period drawn: its link (DA1); an Antardaśā, its lord's place from the Mahādaśā lord's when the strip marks it
  // (DA4; said in words, not as the strip's ▵ ▾: the words carry the meaning, and the two glyphs would cost the cold
  // mount a fallback-font layout of the whole list); after birth, the dates its start can take at ±U (DA2: every
  // boundary moves together)
  const relSay = (p) => { if (p.lvl !== 1 || !ctx || !ctx.relIds || !ctx.relIds.has(p.id)) return ''; const r = BR.relation[RB[p.parent].key + p.key]; return r && r.glyph ? `; on the relation strip, the ${ord(r.n)} from the Mahādaśā lord, ${r.glyph === 'up' ? 'a kendra, trikoṇa or 11th' : 'a 6th, 8th or 12th'}` : ''; };
  const envSay = (p) => (EXACT || p.s + B_HI <= BIRTH ? '' : `; at ±${U} min of birth time it starts between ${zDate(p.s + B_LO)} and ${zDate(p.s + B_HI)}`);
  for (let lvl = 0; lvl < 3; lvl++) { if (ctx && ctx.rung[lvl] === 'mid') { out.push(`${LV_IAST[lvl]}s are below resolution at this zoom; zoom in to list them.`); continue; }
    for (const p of inWin(lvl, st.t0, st.t1)) out.push(periodLine(lvl, p.key, p.id, p.s, p.e, p.e <= BIRTH ? 'before birth' : `${say(L.lords[p.key], X)}${relSay(p)}${envSay(p)}`)); }
  // the stack row: the spans in view where all three lords are solid, else the one its pointer names
  { const sp = stackSpans(L); const q = stackNear(L);
    out.push(sp.length ? `All three levels linked to ${X} (the stack): ${sp.map(([a, b]) => `${stackChain(a, b)}, ${stackDates(a, b)}`).join('; ')}.`
      : q && q.dir ? `All three levels linked to ${X}: none in view; the ${q.dir > 0 ? 'next' : 'last'} is ${stackSay(X, q.sp[0], q.sp[1])} (press A${q.dir > 0 ? '' : ' with Shift'}).` : `All three levels linked to ${X}: none in this life.`); }
  // the gocara lanes (GO1 spans that relate to X, GO2) and the double-transit brackets (GO3): the spans drawn in view. The
  // transits are computed from birth (BR.transit.go2 starts at jdBirthUt): before it the lanes are hatched and the words
  // claim nothing either (never "no relation" where there is no data)
  out.push(...gocaraLines(L, X));
  return out;
}
/** The gocara lines of the spoken list for the window: the spans and double transits drawn, and where none is, "no
    relation" only over the part of the view the transits cover (from birth); a view before birth says the lanes start
    at birth and states nothing about the transits there. */
function gocaraLines(L, X) { const out = []; const pre = st.t0 < BIRTH; const aft = pre ? ' after birth' : '';
  if (pre) out.push(st.t1 <= BIRTH ? `Gocara: this view is before birth (${zDate(BIRTH)}); the transit lanes start at birth and say nothing here.` : `Gocara: the transit lanes start at birth (${zDate(BIRTH)}); before it they are hatched and say nothing.`);
  if (st.t1 <= BIRTH) return out;
  for (const g of ['Ju', 'Sa']) { const sp = spansFor(g, L.sign);
    if (!sp.length) { out.push(`${GR[g].iast} in gocara: no relation to ${X} in view${aft}.`); continue; }
    for (const q of sp) out.push(`${GR[g].iast} in gocara: in ${sgN(q.sign)}, ${q.kind === 'occupy' ? `transiting ${X}` : `aspecting ${X}, the ${ord(q.nth)} sign from ${GR[g].iast}`}, ${zDate(q.start)} to ${zDate(q.end)}.`); }
  const dts = (BR.transit.go3[String(L.sign)] || []).filter(([a, b]) => b > st.t0 && a < st.t1);
  out.push(dts.length ? `Double transit (Guru and Śani both occupy or aspect ${X}): ${dts.map(([a, b]) => `${zDate(a)} to ${zDate(b)}`).join('; ')}.` : `No double transit to ${X} in view${aft}.`);
  return out; }
let spokenKey = null;
/** The spoken list is set only when its words change (a frame that changes nothing in words mutates nothing). */
function srUpdate() { const lines = spokenLines(); const k = lines.join('\n'); if (k === spokenKey) return; spokenKey = k; K.a11y.set(ID, lines); }
/** The live region, set at once (nothing changes later); a repeat of the same words alternates a trailing no-break space
    so it is announced again. */
function announce(msg) { const el = document.getElementById('br-live'); if (!el) return; el.textContent = el.textContent === msg ? `${msg}\u00a0` : msg; }
/** The control row's link legend (the swatches drawn as the marks are: perforated and dotted while X depends on the
    birth time); the Zoom keys disabled at the zoom limits. The legend's ladder (never an ellipsis): the rail key is the
    river's own notation at every rung ("L6/8/12 from 10": the lord of the 6th, 8th or 12th from X; a bare "6/8/12" after
    "rules" reads as houses from the Lagna); the words shorten, then (1280) the tint key names only the reasons in force at this X, one verb carries both of its aspects ("aspects
    10 or L10"), the solid key reads "rules or in X" (the gocara legend's "in"), and last the divider before Boundary
    goes (a sweep of every X from both references at 1280 fits, ref / c2 / polar). The Ref, Boundary and Zoom labels stay at
    every width; a row that still does not fit is an error, not a fold. */
function LEG(X) {
  const whys = new Set(Object.values(LK().lords).map((lk) => lk.why).filter(Boolean)); const lx = whys.has('conjunctLx') && whys.has('aspectsLx') ? `with or aspects L${X}` : whys.has('conjunctLx') ? `with L${X}` : whys.has('aspectsLx') ? `aspects L${X}` : '';
  const tin = [whys.has('aspects') ? `aspects ${X}` : '', lx].filter(Boolean).join(', ') || `aspects ${X}, with or aspects L${X}`;
  // last: when the lords in force both aspect X and aspect its lord, one verb carries both ("aspects 10 or L10")
  const tin2 = whys.has('aspects') && whys.has('aspectsLx') ? [`aspects ${X} or L${X}`, whys.has('conjunctLx') ? `with L${X}` : ''].filter(Boolean).join(', ') : tin;
  // the rail key is written as the river writes the rail ("L8 from 10"), at every rung: never a bare 6/8/12 after "rules"
  const rk = `L6/8/12 from ${X}`;
  return [{ t: [`rules or occupies ${X}`, `aspects ${X} · with L${X} · aspects L${X}`, rk] },
    { t: [`rules or occupies ${X}`, `aspects ${X} · with or aspects L${X}`, rk] },
    { t: [`rules, occupies ${X}`, `aspects ${X}, with or aspects L${X}`, rk] },
    { t: [`rules, occupies ${X}`, tin, rk] },
    { t: [`rules, occupies ${X}`, tin2, rk] },
    { t: [`rules or in ${X}`, tin2, rk] },
    { t: [`rules or in ${X}`, tin2, rk], nodiv: true }];
}
/** The ±U key (the caution wash's legend) in the caption band, right-aligned: "±15m: boundaries ±57.7 d" or its
    short form; its swatch only while envelopes are drawn; "birth time exact" when the chart records it so. */
const uKeyTitle = (env, rowNote) => (EXACT ? `Birth time recorded as exact (${BR.tolerance.record}): no daśā boundary depends on it, so no envelope is drawn.`
  : `Birth time ±${U}m (${U_OVERRIDE ? `set to ±${U}m for this demo; the chart records ${BR.tolerance.exact ? 'an exact time' : `±${BR.tolerance.uMin}m`}` : `the chart's recorded tolerance: ${BR.tolerance.record}`}): every daśā boundary moves ${ceil1(ENV.minusDays)} d later at ${MINUS}${U}m and ${ceil1(-ENV.plusDays)} d earlier at +${U}m, all together (drawn labels round ${ENV_TXT} up to ${ENV_LAB()}). ${env ? 'The caution wash over a row\'s label band is the union of those envelopes.' : ''}${rowNote ? `${env ? ' ' : ''}Where they cover more than half of a row, or would stand one every 12 px or less, no wash is drawn on it: its key turns caution, with “±” after it and ${ENV_D} d under it.` : ''}${!env && !rowNote ? `At this zoom ${ENV_TXT} is under ${G.ENV_MIN} px: no envelope is drawn.` : ''}`);
/** The control row: swatch classes, titles and the Zoom buttons' limits, written only when they change; its width is read
    by a ResizeObserver (st.ctlW), never in a frame; the legend's words are fitted only when X, the reference or the width
    change (one layout read per fit, none per frame). */
function updateCtl() {
  const row = document.querySelector('.br-ctl'); if (!row) return; const ctx = st.ctx; const riv = st.mode === 'bhava' && !!st.S && !!ctx;
  if (!st.ctlRO && window.ResizeObserver) { st.ctlRO = new ResizeObserver((en) => { const w = en[0].target.clientWidth; if (w !== st.ctlW) { st.ctlW = w; st.fitKey = ''; fitCtl(); } }); st.ctlRO.observe(row); }
  const cau = riv && ctx.dotted;
  const zo = st.t1 - st.t0 >= T_MAX - T_MIN - 1e-6, zi = st.t1 - st.t0 <= MIN_SPAN + 1e-6;
  const key = `${riv}|${cau}|${st.x}|${st.ref}|${zo}|${zi}`; if (key === st.ctlKey) return; st.ctlKey = key; const X = st.x;
  row.querySelectorAll('.br-leg .sw').forEach((e) => e.classList.toggle('cond', cau));
  const lg = row.querySelector('.br-leg'); if (lg) lg.title = `The link body under each period: solid, the lord rules or occupies ${X} (whole sign; a node with the lord of ${X} counts as occupying, BPHS 34.16); tint with a rule, it casts full dṛṣṭi on ${X} (BPHS 26.2–5), is with the lord of ${X} or aspects it; empty, none of these. The rail: it also rules the 6th, 8th or 12th from ${X}.${cau ? ` Perforated and dotted: each holds only if the birth time is right (${xWhyShort(st.ref)}, inside ±${U}m).` : ''}`;
  row.querySelectorAll('.br-zoom .br-k').forEach((e) => { const off = e.dataset.k === '-' ? zo : zi; e.classList.toggle('off', off); e.setAttribute('aria-disabled', String(off)); });
  fitCtl();
}
function fitCtl() {
  const row = document.querySelector('.br-ctl'); if (!row || row.hidden) return;
  // the width the fit is made at, read once here and then only by the observer (its first report, the same width, refits nothing)
  if (st.ctlW !== undefined) { const fk = `${st.x}|${st.ref}|${st.ctlW}`; if (fk === st.fitKey) return; }
  const steps = LEG(st.x);
  const put = (r, q) => { const ts = r.querySelectorAll('.br-leg .lg .t'); q.t.forEach((x, k) => { if (ts[k] && ts[k].textContent !== x) ts[k].textContent = x; }); r.classList.toggle('br-nodiv', !!q.nodiv); };
  const fits = (e) => e.scrollWidth <= e.clientWidth + 0.5;
  // the first rung on the row itself: one layout, which the drawing pays anyway (the row's width is read in it)
  put(row, steps[0]); if (st.ctlW === undefined) st.ctlW = row.clientWidth; st.fitKey = `${st.x}|${st.ref}|${st.ctlW}`;
  let k = fits(row) ? 0 : -1; let w = 0;
  // otherwise every other rung at once, in hidden copies of the row beside it (the same class, width and fonts; no ids,
  // no X list: it is fixed, outside the row's width), read after one layout (a rung at a time cost a layout each, up to 7
  // before the first paint at 1280)
  if (k < 0) { const copies = steps.slice(1).map((q) => { const e = row.cloneNode(true); e.querySelectorAll('.br-xlist').forEach((n) => n.remove()); e.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
      e.setAttribute('aria-hidden', 'true'); e.inert = true; e.style.visibility = 'hidden'; put(e, q); return e; });
    const at = row.nextSibling; for (const e of copies) row.parentNode.insertBefore(e, at);
    const j = copies.findIndex(fits); w = j < 0 ? copies[copies.length - 1].scrollWidth : 0; for (const e of copies) e.remove();
    k = j < 0 ? -1 : j + 1; put(row, steps[k < 0 ? steps.length - 1 : k]); }
  if (k >= 0) { (window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {})).ctlStep = k; return; }
  err(`instrument ${ID}: the control row does not fit with every control named (${w} in ${st.ctlW})`);
}
/** Render: cold (checks, rule line, spoken list) or a frame (SCRUB / window SHIFT / cross-fade); o.audit runs the audits.
    A collapsed card is not drawn (K.card.open). */
function render(o = {}) {
  if (o.cold) { fitHead(); zoneChain(); } const el = host(); if (!el || !K.card.open(ID)) return; if (st.mode === 'periods') { renderPeriods(el, o); return; }
  const cold = !!o.cold;
  if (cold || !st.S) { const cks = checks(); updateRule(cks); if (withhold(el, cks)) { st.S = null; st.ctx = null; st.ctlKey = ''; updateCtl(); srUpdate(); if (o.audit) treeAudit(); return; } }
  const wrap = shell(el);
  const S = build(el);
  wrap.firstChild.innerHTML = S.svg({ cls: 'br' }); const lab = shortLabel(); if (wrap.getAttribute('aria-label') !== lab) wrap.setAttribute('aria-label', lab); wrap.classList.toggle('ringed', !!st.ctx.ring);
  st.S = S; updateCtl(); updateReveal();
  if (cold) srUpdate();
  if (o.force || cold) wrap.getBoundingClientRect();
  if (o.audit) audit();
}
/** After a SCRUB pause or the end of a SHIFT: the hidden list and the audits, when the page is idle (no re-render); after a
    pointer pan or zoom, the keyboard cursor is re-anchored if it left what is drawn. */
function idleAudit() { if (window.__perfRun) return; const ric = window.requestIdleCallback || ((f) => setTimeout(f, 160)); if (window.cancelIdleCallback && st.idle) cancelIdleCallback(st.idle); else clearTimeout(st.idle);
  st.idle = ric(() => { st.idle = 0; if (st.mode !== 'bhava') { const el = host(); if (el && st.P && K.card.open(ID)) auditPeriods(el); return; } if (!st.S) return; flushShift(); if (st.scrubbed) { st.scrubbed = false; reanchorCursor(); } srUpdate(); audit(); }, { timeout: 600 }); }
/** The period has a lived part in the window (after birth, inside [t0, t1]): what bodies() draws a body over. */
const lived = (p) => Math.min(p.e, st.t1) > Math.max(p.s, st.t0, BIRTH);
function expectCounts() {
  const e = {}; const ctx = st.ctx; for (let lvl = 0; lvl < 3; lvl++) e[`seg${LV[lvl]}`] = ctx.rung[lvl] === 'mid' ? 0 : engineIn(lvl, st.t0, st.t1);
  // a body is drawn over the lived part in view only: a period whose life is outside the window (a view that ends before
  // birth) has none
  const L = LK(); let sol = 0; for (let lvl = 0; lvl < 3; lvl++) { if (ctx.rung[lvl] === 'mid') continue; for (const p of inWin(lvl, st.t0, st.t1)) { if (!lived(p)) continue; const lk = L.lords[p.key]; if (lk.rules || lk.occupies || lk.nodeWithLord) sol++; } }
  e.solid = sol; e.stack = stackSpans(L).length; return e;
}
const rgb = (s) => { const m = /rgba?\(([^)]+)\)/.exec(s); return m ? m[1].split(',').map((v) => parseFloat(v)) : null; };
const lum = (c3) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c3[0]) + 0.7152 * f(c3[1]) + 0.0722 * f(c3[2]); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function audit() {
  const el = host(); const svg = el && el.querySelector('svg.inst'); if (!svg || !st.S) return;
  // while an X or Ref SHIFT is live, the outgoing layers' labels and caption keys are audited out (they leave with their
  // bars; the overlap and crossing audits read one layer at a time: the target's)
  const out = st.fx ? [...svg.querySelectorAll('g.br-fade text')].filter((t) => +t.closest('g.br-fade').dataset.layer !== st.fx.layers.length - 1) : [];
  const keep = out.map((t) => [t.parentNode, t.nextSibling, t]); out.forEach((t) => t.remove()); const allT = st.S.texts; st.S.texts = allT.filter((t) => !t.fadeOut);
  const allK = st.S.strokes; st.S.strokes = allK.map((k) => (k.fadeOut ? { ...k, segs: [] } : k)); // indices kept (data-k)
  try { K.audit.instrument(ID, svg, st.S, { expect: expectCounts() }); } finally { st.S.texts = allT; st.S.strokes = allK; for (const [pn, nx, t] of keep) pn.insertBefore(t, nx); }
  const V = window.__verify.instruments[ID]; const f = st.S.frames.time; const ctx = st.ctx; const bad = (m) => { V.problems.push(m); err(`instrument ${ID}: ${m}`); };
  // T-TIME for right edges (bar ends = engine crossing instants; the kit reads x / x1 only) and for the now pin's stem
  let eMax = 0; for (const r of svg.querySelectorAll('rect[data-jd1]')) { if (r.dataset.jd1 === '') continue; const x = +r.getAttribute('x') + +r.getAttribute('width'); const e = Math.abs(f.inv(x) - +r.dataset.jd1) * 86400; eMax = Math.max(eMax, e); if (e > 1) bad(`time ${e.toFixed(1)} s off at the end ${r.dataset.jd1}`); }
  V.timeEndErrMax = eMax;
  const pinEl = svg.querySelector('.now-pin'); if (pinEl) { const m = /^M\s*([-\d.e]+)/.exec(pinEl.getAttribute('d')); const x = +m[1] + J.PIN.head / 2; const e = Math.abs(f.inv(x) - +pinEl.dataset.jd) * 86400; V.pinErrS = e; if (e > 1) bad(`now pin ${e.toFixed(1)} s off its instant`); }
  // T-COUNT from the DOM: segments drawn per row (0 below resolution); no link body in a row below resolution
  V.countEdge = [0, 0, 0];
  for (let lvl = 0; lvl < 3; lvl++) { const nD = svg.querySelectorAll(`rect[data-pid][data-lvl="${lvl}"]`).length; const want = ctx.rung[lvl] === 'mid' ? 0 : engineIn(lvl, st.t0, st.t1); V.countEdge[lvl] = ctx.rung[lvl] === 'mid' ? 0 : EDGE[lvl]; if (nD !== want) bad(`T-COUNT ${LV[lvl]} segments drawn ${nD}, engine ${want}`); }
  tierAudit(svg, V, bad); legendAudit(svg, V, bad); relAudit(V, bad); ruleAudit(V, bad); envAudit(svg, V, bad); rungAudit(V, bad); solidAudit(svg, V, bad); echoAudit(svg, V, bad); zoneAudit(V, bad); notationAudit(svg, out, V, bad);
  for (const m of markupTitles()) bad(m);
  // the pin touches no text except over its knock-out chip
  if (ctx && ctx.pin) { const ko = new Set(st.S.texts.filter((t) => t.ko).map((t) => t.s.replace(/\u00a0/g, ' '))); for (const t of svg.querySelectorAll('text')) { if (t.closest('g.br-fade') && out.includes(t)) continue; const b = t.getBBox(); const box = [b.x, b.y, b.x + b.width, b.y + b.height];
    if (ctx.pin.boxes.some((q) => q[0] - 1 < box[2] && box[0] < q[2] + 1 && q[1] < box[3] && box[1] < q[3]) && !ko.has(t.textContent.replace(/\u00a0/g, ' '))) bad(`now pin touches “${t.textContent}” without a knock-out`); } }
  // I4: every text of the river, its keys and its axes included, is 10 px or more (the kit checks it as rendered too)
  for (const t of svg.querySelectorAll('text, tspan')) { const fs = parseFloat(getComputedStyle(t).fontSize); if (fs < 10 - 1e-6) bad(`“${t.textContent.slice(0, 24)}” is ${fs} px (floor 10)`); }
  // the keyboard focus never falls back to a CSS outline over the card (the ring is drawn whenever the stack has focus),
  // and the cursor is the period the last key announced
  if (stackFocused() && st.kbd && !ctx.ring) bad('the stack has keyboard focus but no ring is drawn');
  // DA2 in words: where the period lines give a start's birth-time range, the stack's line gives its stacks' ranges too
  { const ls = spokenLines(); const per = ls.some((l) => !/^All three/.test(l) && /at ±\d+ min of birth time it starts between/.test(l)); const sl = ls.find((l) => /^All three levels/.test(l));
    if (per && sl && /\d{4}-\d{2}-\d{2}/.test(sl) && !/between/.test(sl)) bad(`the stack's spoken line gives exact dates while the period lines give birth-time ranges: “${sl.slice(0, 80)}”`); }
  if (st.said && st.cur !== st.said) bad(`the cursor is ${st.cur} but the last announcement named ${st.said}`);
  const row = document.querySelector('.br-ctl'); if (row && row.scrollWidth > row.clientWidth + 1) bad(`the control row spills (${row.scrollWidth} in ${row.clientWidth})`);
  eqAll(); treeAudit();
  K.audit.nowAudit();
}
/** T-COUNT for the solid tier from the drawing: every segment drawn as solid (data-link) has a solid body (rect.ln-s) over
    its lived middle, unless its lived width is under the body's 1 px floor (a sub-pixel period, tallied); the drawn and
    the sub-pixel together equal the engine's solid periods in view. */
function solidAudit(svg, V, bad) {
  // mid-SHIFT (a ?frame= strip of an X or Ref cross-fade) the target's bodies that differ from the outgoing layers' sit in
  // the incoming layer's fade group: they count (the segments' data-link is the target's); the outgoing layers' do not
  const tg = st.fx ? String(st.fx.layers.length - 1) : null; const inTarget = (r) => { const g = r.closest('g.br-fade'); return !g || g.dataset.layer === tg; };
  const ctx = st.ctx; const bodies = [...svg.querySelectorAll('rect.ln-s')].filter(inTarget).map((r) => [+r.getAttribute('y'), +r.getAttribute('x'), +r.getAttribute('x') + +r.getAttribute('width')]);
  let drawn = 0, sub = 0; const f = ctx.f;
  for (const r of svg.querySelectorAll('rect[data-pid][data-link="solid"]')) { if (r.closest('g.br-fade')) continue; const p = RB[r.dataset.pid]; if (!lived(p)) continue; const y = G.rows[p.lvl] + G.LB;
    const xa = f.x(Math.max(p.s, st.t0, BIRTH)), xe = f.x(Math.min(p.e, st.t1)); const ins = xe - xa >= 6 ? 1 : 0; const xm = (xa + xe) / 2;
    if (bodies.some(([by, a, b]) => Math.abs(by - y) < 1e-6 && xm >= a - 1e-6 && xm <= b + 1e-6)) drawn++; else if (xe - xa - 2 * ins < 1) sub++; else bad(`T-COUNT solid: ${pathKeys(p.id)} is drawn as solid but has no solid body`); }
  const want = expectCounts().solid; V.solidDrawn = drawn; V.solidSubPx = sub; if (drawn + sub !== want) bad(`T-COUNT solid: ${drawn} drawn + ${sub} under a pixel, engine ${want}`);
}
/** The promise card names what a click on it selects (T1-02 linking): the bhāva inspector the click opens (rendered
    here, detached, for the reference in force) states the card's sign, the card's lord and the lord's place counted from
    the same reference; when the focus is that bhāva, the inspector on the page is read as well. */
function echoAudit(svg, V, bad) {
  const cs = svg.querySelector('text[data-pc="sign"]'), cl = svg.querySelector('text[data-pc="lord"]'); if (!cs || !cl) { bad('echo: the promise card has no sign or lord text'); return; }
  const card = { sign: +cs.dataset.sign, g: cl.dataset.g, h: +cl.dataset.h, hTxt: /in (\d+)/.exec(cl.textContent) };
  const read = (root, where) => { const is = root.querySelector('[data-br-ins="sign"]'), il = root.querySelector('[data-br-ins="lord"]'); if (!is || !il) { bad(`echo: the ${where} bhāva inspector does not state the sign and the lord`); return; }
    const ins = { sign: +is.dataset.sign, g: il.dataset.g, h: +il.dataset.h, hTxt: /in (\d+)/.exec(il.textContent) };
    if (ins.sign !== card.sign || ins.g !== card.g || ins.h !== card.h || !ins.hTxt || !card.hTxt || ins.hTxt[1] !== card.hTxt[1]) bad(`echo (${refName(st.ref)}, X = ${st.x}): the card says ${SIGNS[card.sign] && SIGNS[card.sign].abbr} · lord ${card.g} in ${card.h}; the ${where} inspector says ${SIGNS[ins.sign] && SIGNS[ins.sign].abbr} · lord ${ins.g} in ${ins.h}`); };
  const tmp = document.createElement('div'); tmp.innerHTML = houseInspectorHtml(houseFocus()); read(tmp, 'selectable');
  // the bhāva in focus is the card's, counted from this reference (a Ref switch or the X picker re-keys it: selectHouse)
  const fz = K.bus.state.focus; const live = document.querySelector('[data-mount="brInspector"]');
  if (staleHouse(fz)) bad(`echo (${refName(st.ref)}, X = ${st.x}): the bhāva in focus is house ${fz.h} counted as X = ${fz.x} from ${fz.ref ? refName(fz.ref) : 'no reference'}; the card names house ${LK().houseFromLagna}`);
  else if (fz && fz.kind === 'house' && live) { read(live, 'open'); const r = live.querySelector('[data-br-ins="ref"]'); if (!r || r.dataset.ref !== st.ref) bad(`echo: the open bhāva inspector counts from ${r ? r.dataset.ref : 'no stated reference'}, the card from ${st.ref}`); }
  V.echo = { ref: st.ref, x: st.x, sign: card.sign, lord: card.g, lordHouse: card.h };
}
/** Times in the chart's zone. (1) For a zone the engine resolved from tzdb, the instants written on the page (birth, now, a
    winter and a summer instant of the current year) read as Intl writes them in that zone, minute for minute. (2) The
    birth instant reads as entered (c.input.dateTime) wherever it is written: no text or title on the page writes the
    birth date with a time a minute off it (UT1 truncated). (3) Where the zone's offset changes over the cycle, no visible
    string (text, title attribute or SVG title; the time bar's chain, life ribbon and changes included; the cursor pill,
    which writes the app's own zone, excepted) writes an instant the page draws (every daśā boundary, gocara span,
    double transit and stack end, and every range bound the page states at ±U: a boundary moved B_LO or B_HI, as the
    period lines, the stack's dates, the inspector's ± rows and the status titles write it) at the birth offset where its
    own offset differs. The sets are built per tolerance (B_LO and B_HI follow U). */
let ZSETS = null;
function zoneSets() {
  if (ZSETS && ZSETS.u === U) return ZSETS; const F = new Set(), Z = new Set(); const add = (jd) => { const z = zDT(jd), zd = zDate(jd); Z.add(z); Z.add(zd); const f = J.fDT(jd, OFFM), fd = J.fDate(jd, OFFM); if (f !== z) F.add(f); if (fd !== zd) F.add(fd); };
  // a stated range bound: the boundary moved by the DA2 envelope's ends (none when the time is exact)
  const addU = (jd) => { add(jd); if (!EXACT) { add(jd + B_LO); add(jd + B_HI); } };
  for (const L of R) for (const p of L) { addU(p.s); addU(p.e); } add(BIRTH); add(NOW);
  for (const sg of Object.values(BR.transit.go2)) for (const g of Object.values(sg)) for (const q of g) { add(q.start); add(q.end); }
  for (const sg of Object.values(BR.transit.go3)) for (const [a, b] of sg) { add(a); add(b); }
  for (const r of Object.values(BR.links)) for (const L of Object.values(r)) for (const [a, b] of L.allThree || []) { addU(a); addU(b); }
  for (const z of Z) F.delete(z); ZSETS = { F, Z, u: U }; return ZSETS;
}
/** The zone check (3) on a list of strings: each date the strings write that is a birth-offset spelling (zoneSets F) and
    no zone spelling of any instant the page draws or states. Returns the offending matches with their string. */
function zoneHits(strs) { const { F } = zoneSets(); const re = /\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?/g; const out = [];
  for (const t of strs) for (const m of t.matchAll(re)) if (F.has(m[0])) out.push([m[0], t]); return out; }
function pageStrings() { const out = []; const pill = document.querySelector('.cursor-pill');
  const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = wk.nextNode())) { const el = n.parentElement; if (!el || (pill && pill.contains(el)) || el.closest('script, style')) continue; out.push(n.nodeValue); }
  for (const el of document.querySelectorAll('[title], [aria-label]')) { if (pill && pill.contains(el)) continue; for (const a of ['title', 'aria-label']) { const v = el.getAttribute(a); if (v) out.push(v); } }
  return out; }
/** Notation audit. A rail note is lordship in the traditional form and names this X ("L8 from 10", RAIL_RE), in the
    river, the tree's Link column and the inspector; no visible text puts a bare ordinal after a graha key, a link verb,
    a lord or "—" ("Ma 8th", "rules 8th", "Ju 2018-12 12th" read as a placement) unless it says what it counts from; the stack row's pointer writes one start month and, unless the birth time is exact, the ±U
    spread the caption's key gives (whole days), never a range ("to"). The outgoing layers of a live SHIFT are skipped. */
/** A house ordinal after a graha key, a link verb, a lord ("L10") or "—", with at most one word between ("Ju 2018-12
    12th"), that does not go on to say what it counts from ("the 8th from 10"). Letters: Latin with its diacritics (IAST). */
const LTR = 'A-Za-z\\u00C0-\\u024F\\u1E00-\\u1EFF';
const ORD_AFTER = new RegExp(`(?:^|[^${LTR}\\d])(?:${[...Object.keys(GR), 'rules', 'occupies', 'with', 'aspects', 'L\\d+', '—'].join('|')})(?![${LTR}])\\s*(?:\\S+\\s+)?\\d{1,2}(?:st|nd|rd|th)\\b(?!\\s+from\\b)`);
/** A house number or a slash list of them after a link verb ("rules 6/8/12", "occupies 8") that does not go on to say
    what it counts from: it reads as houses from the Lagna. The one number allowed bare is X itself ("rules or occupies
    10": the legend's subject); a slash list never is. */
const NUM_AFTER = new RegExp(`(?:^|[^${LTR}\\d])(?:rules|occupies|with|aspects)\\s+(\\d{1,2}(?:\\/\\d{1,2})*)(?![\\d/])(?!\\s+from\\b)`, 'g');
const RAIL_KEY = (X) => `L6/8/12 from ${X}`;
function notationAudit(svg, gone, V, bad) {
  const X = st.x; const sp = (t) => t.textContent.replace(/[\u00a0\u202f]/g, ' ').trim(); const live = [...svg.querySelectorAll('text')].filter((t) => !gone.includes(t));
  const notes = [...live.filter((t) => t.classList.contains('rv-rl')), ...document.querySelectorAll('.br-tree .lkc .lrl, .br-lk .rl > span[aria-hidden="true"]')];
  for (const t of notes) { const m = RAIL_RE.exec(sp(t)); if (!m || +m[2] !== X) bad(`rail note “${sp(t)}” is not the lordship “L6|L8|L12 from ${X}”`); }
  const shown = (el) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const out = []; let n; while ((n = w.nextNode())) if (!n.parentElement.closest('.sr-only')) out.push(n.nodeValue); return out.join(' ').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim(); };
  // the control row's legend while it is shown (Bhāva): its rail key is the river's notation for this X
  const legs = document.querySelector('.br-ctl:not([hidden])') ? [...document.querySelectorAll('.br-ctl .br-leg [data-leg]')] : [];
  const rk = legs.find((e) => e.dataset.leg === 'rail'); if (rk && shown(rk) !== RAIL_KEY(X)) bad(`legend: the rail key “${shown(rk)}” is not “${RAIL_KEY(X)}”`);
  const vis = [...live.map(sp), ...[...document.querySelectorAll('.br-tree .lkc, .br-lk')].map(shown), ...legs.map(shown)];
  for (const t of vis) { const m = ORD_AFTER.exec(t); if (m) bad(`“${m[0].trim()}” puts a bare ordinal after a graha or its link (it reads as a placement) in “${t.slice(0, 60)}”`);
    for (const q of t.matchAll(NUM_AFTER)) if (q[1].includes('/') || +q[1] !== X) bad(`“${q[0].trim()}” puts a bare house number after a link verb without what it counts from (it reads as from the Lagna) in “${t.slice(0, 60)}”`); }
  const key = live.find((t) => t.classList.contains('cap-t') && /^±\d+m: (boundaries )?±\d+ d$/.test(sp(t))); const kd = key ? /±(\d+) d$/.exec(sp(key)) : null;
  let nP = 0; for (const t of live.filter((q) => q.dataset.ptr !== undefined && +q.dataset.ptr !== 0)) { nP++; const s = sp(t);
    const m = /^(?:next (\d{4}-\d{2})(?: ±(\d+) d)? ›|‹ last (\d{4}-\d{2})(?: ±(\d+) d)?)$/.exec(s);
    if (!m || / to /.test(s)) { bad(`stack pointer “${s}” is not “next|last YYYY-MM${EXACT ? '' : ' ±N d'}”`); continue; }
    const d = m[2] || m[4]; if (EXACT ? d !== undefined : d === undefined) bad(`stack pointer “${s}” ${EXACT ? 'gives a spread for an exact birth time' : `gives no ±${U}m spread`}`);
    else if (d !== undefined && kd && d !== kd[1]) bad(`stack pointer “${s}” gives ±${d} d, the caption's key ±${kd[1]} d`); }
  // an empty gocara lane keeps its window scope ("in view"), plus "after birth" exactly when the view holds birth: a lane
  // label without the scope reads as "never" (Śani relates to every sign many times over a life)
  const trn = live.filter((t) => t.classList.contains('tr-n'));
  const xb = st.ctx ? st.ctx.f.x(BIRTH) : -Infinity;
  for (const t of trn) { const s = sp(t); const m = /^(?:(?:no relation to (\d+)|none) in view( after birth)?|none)$/.exec(s);
    const sliver = m && s === 'none' && st.t0 < BIRTH && +t.getAttribute('x') >= xb; // the bare word only inside the after-birth sliver
    if (!m || (m[1] !== undefined && +m[1] !== X) || (!sliver && !!m[2] !== (st.t0 < BIRTH)) || (s === 'none' && !sliver)) bad(`gocara lane “${s}” is not “no relation to ${X} in view${st.t0 < BIRTH ? ' after birth' : ''}” (the window's scope, and after birth when the view holds it)`); }
  V.notation = { railNotes: notes.length, pointers: nP, legend: legs.length, emptyLanes: trn.length };
}
/** The generated zone table (BR.zone, which offAt reads) against Intl, once per load (after the first mount): at each
    change of offset the minute before, the minute of it and the minute after, and every 15 days over the whole table.
    A difference means the table is not the tzdb this browser reads: every date the page writes could be off by it. */
let ZT_DONE = null;
function zoneTableAudit() { if (!ZT) return null; if (ZT_DONE) return ZT_DONE; let n = 0, nBad = 0; const errs = [];
  const chk = (k) => { n++; const a = offTab(k), b = offIntl(k); if (a !== b) { nBad++; if (errs.length < 3) errs.push(`${new Date(k * 60000).toISOString().slice(0, 16)}Z: table ${a}, Intl ${b}`); } };
  for (let i = 1; i < ZT.spans.length; i++) { const k = Math.floor(ZT.spans[i][0] / 60000); chk(k - 1); chk(k); chk(k + 1); }
  for (let k = Math.ceil(ZT.from / 60000); k * 60000 <= ZT.to; k += 15 * 1440) chk(k);
  ZT_DONE = { n, bad: nBad, errs, spans: ZT.spans.length, source: ZT.source }; return ZT_DONE; }
function zoneAudit(V, bad) {
  const strs = pageStrings();
  // (2) the birth instant as entered
  if (BIRTH_IN) { const d = BIRTH_IN; const day = `${d.year}-${J.p2(d.month)}-${J.p2(d.day)}`; const want = `${day} ${J.p2(d.hour)}:${J.p2(d.minute)}`; const m0 = d.hour * 60 + d.minute; let n = 0;
    if (zDT(BIRTH) !== want) bad(`zone: the birth instant is written ${zDT(BIRTH)}; entered ${want}`);
    const re = new RegExp(`${day} (\\d{2}):(\\d{2})`, 'g'); for (const t of strs) for (const m of t.matchAll(re)) { n++; const mm = +m[1] * 60 + +m[2]; if (mm !== m0 && Math.abs(mm - m0) <= 1) bad(`zone: “${m[0]}” is written for the birth instant, entered ${want}`); }
    V.birthStrings = n; }
  if (!ZONE) { V.zone = null; return; }
  if (!ZT) bad(`zone: no generated offsets for ${ZONE} (BR.zone): every instant is read from Intl (regenerate tools/gen_02-bhava-river.py)`);
  const zt = zoneTableAudit(); V.zoneTable = zt; if (zt && zt.bad) bad(`zone: the generated offsets of ${ZONE} (${zt.source}) differ from Intl at ${zt.bad} of ${zt.n} instants (${zt.errs.join('; ')})`);
  const y = zWall(NOW).y; const ins = [BIRTH, NOW, calJd(y, 1, 15) + 0.5, calJd(y, 7, 15) + 0.5];
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  for (const jd of ins.slice(1)) { const P = {}; for (const q of fmt.formatToParts(new Date(Math.floor(Math.round((jd - 2440587.5) * 86400000) / 1000) * 1000))) P[q.type] = q.value;
    const want = `${P.year}-${P.month}-${P.day} ${P.hour}:${P.minute}`; if (zDT(jd) !== want) bad(`zone: ${zDT(jd)} written for an instant ${ZONE} reads ${want}`); }
  // (3) no string at the birth offset where the instant's own offset differs
  let hits = 0; if (ZONE_VARIES) { for (const [m, t] of zoneHits(strs)) { hits++; if (hits <= 4) bad(`zone: “${m}” is written at the birth offset (${J.fOffset(OFFM)}), not ${ZONE}'s offset at that instant (in “${t.slice(0, 60).replace(/\s+/g, ' ')}”)`); } }
  V.zone = { zone: ZONE, varies: ZONE_VARIES, checked: ins.length, strings: strs.length, fixedOffsetHits: hits };
}
/** Envelope audit (DA2 near birth included): each row's drawn washes equal the union of every boundary's envelope [b − |shift|,
    b + |shift|] over the whole tree (not the windowed search the drawing uses), clipped to birth and to the window, within
    1 s at both ends (read back from the drawn x through x⁻¹); no wash before birth. */
function envAudit(svg, V, bad) {
  const ctx = st.ctx; const f = st.S.frames.time; let n = 0; const lo = Math.max(st.t0, BIRTH);
  for (let lvl = 0; lvl < 3; lvl++) { const drawn = [...svg.querySelectorAll(`rect.cau-w[data-env="${lvl}"]`)].map((r) => [f.inv(+r.getAttribute('x')), f.inv(+r.getAttribute('x') + +r.getAttribute('width'))]);
    let want = []; if (ctx.envOn && ctx.rung[lvl] !== 'mid') { const bs = new Set(); for (const p of R[lvl]) { bs.add(p.s); bs.add(p.e); }
      want = merge([...bs].map((b) => [b + B_LO, b + B_HI])).map(([a, b]) => [Math.max(a, lo), Math.min(b, st.t1)]).filter(([a, b]) => b > a); }
    // a row the envelopes cover more than half of (after birth, from this whole-tree union) draws no wash: its key is caution
    // and the gutter gives the spread; any other row draws the union
    const lifeD = Math.max(0, st.t1 - lo); const cov = lifeD > 0 ? want.reduce((s, [a, b]) => s + (b - a), 0) / lifeD : 0; const gn = svg.querySelector(`text[data-gnote="${lvl}"]`), gp = svg.querySelector(`text[data-gpm="${lvl}"]`);
    const kRow = [...svg.querySelectorAll('text.row-k')].find((t) => t.textContent === LV[lvl]);
    // the gutter note reads "±" and the widest shift in whole days, rounded up ("231 d"), inside the key column
    const sp = (t) => t.textContent.replace(/[\u00a0\u202f]/g, ' ');
    if (want.length && rowMode(cov, want.length, lifeD * ctx.kpx)) { want = []; if (!gn || !gp || sp(gp) !== '±' || sp(gn) !== `${ENV_D} d`) bad(`${LV[lvl]} envelopes cover ${Math.round(cov * 100)}% of the row: no gutter note “± ${ENV_D} d”`); if (!kRow || !kRow.classList.contains('cau')) bad(`${LV[lvl]} envelopes cover ${Math.round(cov * 100)}% of the row: its key is not caution`);
      for (const t of [gn, gp]) { if (!t) continue; const b = t.getBBox(); if (b.x < G.keyX - 0.01 || b.x + b.width > G.x0 - 0.5) bad(`${LV[lvl]} gutter note “${sp(t)}” spans ${K.util.r1(b.x)}–${K.util.r1(b.x + b.width)}, outside the key column (${G.keyX}–${G.x0})`); } }
    else if (gn || gp) bad(`${LV[lvl]} has a gutter note but its envelopes cover ${Math.round(cov * 100)}% of the row`);
    if (drawn.length !== want.length) { bad(`${LV[lvl]} envelopes: ${drawn.length} drawn, ${want.length} expected`); continue; }
    drawn.forEach(([a, b], i) => { n++; const e = Math.max(Math.abs(a - want[i][0]), Math.abs(b - want[i][1])) * 86400; if (e > 1) bad(`${LV[lvl]} envelope ${i} off by ${e.toFixed(1)} s`); if (a < BIRTH - 1 / 86400) bad(`${LV[lvl]} envelope washes before birth`); }); }
  V.envChecked = n;
}
/** Rung audit: a row drawn as the midline has its median in view under 2 px (or is held through a SHIFT), a row with labels
    has it at 22 px or more, and fills at 1.8 px or more. */
function rungAudit(V, bad) { const ctx = st.ctx; for (let lvl = 0; lvl < 3; lvl++) { const r = ctx.rung[lvl], px = ctx.medPx[lvl]; if (ctx.frozen) continue;
  if ((r === 'mid' && px >= 2) || (r === 'fill' && px < 1.8) || (r === 'label' && px < 22)) bad(`${LV[lvl]} rung ${r} at a median of ${K.util.r1(px)} px`); } V.rung = ctx.rung.slice(); V.medPx = ctx.medPx.map((q) => Math.round(q * 100) / 100); }
/** Tier audit: every link body is drawn at full opacity and full height in its tier's tone, and that tone matches the
    data-link of the segment under its midpoint (the tier is never carried by lightness alone); the solid tone clears 3:1 on
    the surface and is distinct from the tint. Bodies inside a running cross-fade are skipped (they are mid-fade by design). */
function tierAudit(svg, V, bad) {
  const surf = rgb(getComputedStyle(document.querySelector(`.icard[data-inst="${ID}"]`)).backgroundColor); let n = 0, worst = 0; const seen = {};
  const segs = [0, 1, 2].map((lvl) => [...svg.querySelectorAll(`rect[data-pid][data-lvl="${lvl}"]`)].map((r) => [+r.getAttribute('x'), +r.getAttribute('x') + +r.getAttribute('width'), r.dataset.link]));
  for (const r of svg.querySelectorAll('rect.ln-s, rect.ln-t')) { if (r.closest('g.br-fade')) continue; const y = +r.getAttribute('y'); const lvl = G.rows.findIndex((ry) => Math.abs(ry + G.LB - y) < 1e-6); if (lvl < 0) continue;
    const tier = r.classList.contains('ln-s') ? 'solid' : 'tint'; const cs = getComputedStyle(r); let op = 1; for (let e = r; e && e !== svg; e = e.parentNode) op *= +getComputedStyle(e).opacity;
    if (op < 0.999) { worst++; if (worst <= 3) bad(`${tier} body at x ${K.util.r1(+r.getAttribute('x'))} drawn at opacity ${op}`); }
    if (Math.abs(+r.getAttribute('height') - G.PZ) > 1e-6) { worst++; if (worst <= 3) bad(`${tier} body at x ${K.util.r1(+r.getAttribute('x'))} is ${r.getAttribute('height')} px high (the promise zone is ${G.PZ})`); }
    if (+r.getAttribute('width') < 1 - 1e-6) { worst++; if (worst <= 3) bad(`${tier} body at x ${K.util.r1(+r.getAttribute('x'))} is under 1 px`); }
    const xm = +r.getAttribute('x') + +r.getAttribute('width') / 2; const sg = segs[lvl].find(([a, b]) => xm >= a - 1e-6 && xm <= b + 1e-6); n++;
    if (sg && sg[2] !== tier) { worst++; if (worst <= 3) bad(`${LV[lvl]} body at x ${K.util.r1(xm)} is ${tier}, its segment says ${sg[2]}`); }
    seen[tier] = rgb(cs.fill); }
  const s0 = svg.querySelector('rect.ln-s'); const sol = seen.solid || (s0 && rgb(getComputedStyle(s0).fill));
  if (sol && surf) { V.solidContrast = K.util.r1(contrast(sol, surf) * 10) / 10; if (V.solidContrast < 3) bad(`solid body contrast ${V.solidContrast}:1 on the surface (needs 3:1)`); }
  if (seen.solid && seen.tint) { V.solidTint = K.util.r1(contrast(seen.solid, seen.tint) * 10) / 10; if (V.solidTint < 2) bad(`solid and tint bodies only ${V.solidTint}:1 apart`); }
  V.bodiesChecked = n;
}
/** Legend audit: every reason in force at X (its `why`) is named, in the tree's words, in its tier's legend item (the
    control row); the promise card's text stays 16 px clear of the row keys. */
function legendAudit(svg, V, bad) {
  const X = st.x; const leg = {}; for (const e of document.querySelectorAll('.br-leg [data-leg]')) leg[e.dataset.leg] = e.textContent.replace(/ /g, ' ');
  const need = { rules: ['solid', /rules/], occupies: ['solid', new RegExp(`occupies|or in ${X}\\b`)], aspects: ['tint', new RegExp(`aspects ${X}\\b`)], conjunctLx: ['tint', new RegExp(`with (or aspects )?L${X}\\b`)], aspectsLx: ['tint', new RegExp(`(aspects|with or aspects|aspects ${X} or) L${X}\\b`)] };
  const whys = new Set(Object.values(LK().lords).map((lk) => lk.why).filter(Boolean)); let n = 0;
  for (const w of whys) { const [tier, re] = need[w]; n++; if (!re.test(leg[tier] || '')) bad(`legend: the ${tier} key does not name ${w} (“${leg[tier] || ''}”)`); }
  if (Object.values(LK().lords).some((lk) => lk.rail) && (leg.rail || '') !== RAIL_KEY(X)) bad(`legend: the rail key is missing or not “${RAIL_KEY(X)}” (“${leg.rail || ''}”)`);
  V.legendChecked = n;
  for (const t of svg.querySelectorAll('text.pc-t, text.pc-v, text.pc-n, text.pc-c, text.pc-k')) { const b = t.getBBox(); if (b.x + b.width > G.keyX - 16 + 0.5) bad(`card text “${t.textContent}” ends at ${K.util.r1(b.x + b.width)}, under 16 px from the row keys`); }
}
/** The relation strip's n/m (the generator's DA4 stand-in) equals the inspector's (core relPos in the renderer, ported with
    the shipped inspector) for every MD–AD pair drawn. */
function relAudit(V, bad) { let n = 0; for (const p of st.ctx.segs[1]) { const md = RB[p.parent]; const r = BR.relation[md.key + p.key]; const q = J.relPos(c, md.key, p.key); n++; if (!r || r.n !== q.n || r.m !== q.m) bad(`relation ${md.key} › ${p.key}: generator ${r && r.n}/${r && r.m}, core relPos (renderer) ${q.n}/${q.m}`); } V.relChecked = n; }
/** T-EQ, both ways the drawing meets the tree, run once both are drawn (the card mounts before the tree): the kit's
    (every [data-id] label = its row: lord, start month and, in Bhāva, the link) and, in Bhāva, the river's own. */
function eqAll() {
  const el = host(); const svg = el && el.querySelector('svg.inst'); const tree = document.querySelector('.br-tree .tree-scroll'); if (!svg || !tree || !tree.querySelector('.trow[data-id]')) return;
  if (st.mode === 'bhava' && st.S) eqAudit(svg, window.__verify.instruments[ID]);
  K.audit.eq(ID, svg, tree, st.mode === 'bhava' ? ['key', 'ym', 'link'] : ['key', 'ym']);
}
/** The river's own T-EQ: every tree row whose period is drawn as a segment equals the river on link, why, rail, cond and start (fDT). */
function eqAudit(svg, V) {
  let n = 0; const drawn = st.ctx.drawn; for (const row of document.querySelectorAll('.br-tree .trow[data-path]')) { const m = svg.querySelector(`rect[data-pid="${row.dataset.path}"]`); if (!m) continue; n++;
    const d = drawn.get(row.dataset.path); if (!d || d.link !== m.dataset.link) { err(`instrument ${ID}: T-EQ ${row.dataset.path}: the river's record does not match its rect`); continue; }
    const rv = { link: d.link, why: d.why, rail: d.rail, cond: d.cond, start: zDT(d.s) };
    for (const k of ['link', 'why', 'rail', 'cond', 'start']) if (row.dataset[k] !== rv[k]) err(`instrument ${ID}: T-EQ ${row.dataset.path}.${k} river ${rv[k]} ≠ tree ${row.dataset[k]}`);
    // the words a reader sees in the Link cell are the river's record in the legend's words
    const lc = row.querySelector('.lkc'); const vis = lc ? [...lc.querySelectorAll('.lw, .lrl')].map((e) => e.textContent).join(' ') : null; const want = linkText(d, st.x);
    if (vis !== want) err(`instrument ${ID}: T-EQ ${row.dataset.path} Link cell reads “${vis}”, the river's record says “${want}”`); }
  V.eqRiver = n;
  // the period inspector's Link rows (where the link is read when the tree has no Link column): the river's record, word for word
  const fp = focusPid(); const live = document.querySelector('[data-mount="brInspector"]'); let ni = 0;
  if (fp && live) { const ch = chainOf(fp); for (const r of live.querySelectorAll('.br-lk[data-lvl]')) { const id = ch[+r.dataset.lvl]; const d = id && drawn.get(id); if (!d) continue; ni++;
    if ((d.link === 'before') !== (r.dataset.before === '1')) { err(`instrument ${ID}: T-EQ inspector ${id}: before birth in one, not the other`); continue; } if (d.link === 'before') continue;
    if (r.dataset.why !== d.why || r.dataset.rail !== d.rail) err(`instrument ${ID}: T-EQ inspector ${id}: why ${r.dataset.why} rail ${r.dataset.rail}, the river's record ${d.why} ${d.rail}`);
    const w = r.querySelector('.w'); const want = d.why ? wordX({ why: d.why }, st.x) : 'no link'; if (!w || w.textContent !== want) err(`instrument ${ID}: T-EQ inspector ${id} reads “${w ? w.textContent : ''}”, the river's record says “${want}”`); } }
  V.eqInspector = ni;
}
function treeAudit() {
  for (const sp of document.querySelectorAll('.br-tree .trow > span:not(.lordc):not(.sr-only), .br-tree .trow .lordc .path')) if (sp.scrollWidth > sp.clientWidth + 1) err(`tree: “${sp.textContent.trim().slice(0, 30)}” clipped (${sp.scrollWidth} in ${sp.clientWidth})`);
  // the inspector's river sections never run past their column (the kit's page audit does not scan them)
  for (const e of document.querySelectorAll('.inspector .br-go, .inspector .br-lk, .inspector .br-why, .inspector .br-note, .inspector .pr-r .v')) if (e.scrollWidth > e.clientWidth + 1) err(`inspector: “${e.textContent.trim().slice(0, 40)}” overruns its column (${e.scrollWidth} in ${e.clientWidth})`);
  // pinned rows are opaque (rows scrolled under them never print through), whatever REVEAL or selection does
  for (const r of document.querySelectorAll('.br-tree .trow.pin, .br-tree .trow.h')) { const c3 = getComputedStyle(r).backgroundColor; const a = /rgba\([^)]*,\s*([\d.]+)\)/.exec(c3); if (c3 === 'transparent' || (a && +a[1] < 1)) err(`tree: pinned row ${r.dataset.path || 'header'} has a translucent background (${c3})`); }
  const s = document.querySelector('.br-tree .tree-scroll'); if (s) { const gaps = []; const h = s.querySelector('.trow.h'); if (h) { const cs = [...h.children].filter((e) => getComputedStyle(e).display !== 'none' && getComputedStyle(e).position !== 'absolute').map((e) => e.getBoundingClientRect()); for (let i = 1; i < cs.length; i++) gaps.push(cs[i].left - cs[i - 1].right);
      // the columns fit the row: the last shown header cell ends inside the row's padding box (nothing runs off the card)
      const pr = parseFloat(getComputedStyle(h).paddingRight) || 0; const lim = h.getBoundingClientRect().right - pr; const last = cs[cs.length - 1];
      if (last && last.right > lim + 0.5) err(`tree: the columns overrun the row by ${K.util.r1(last.right - lim)} px`);
      const sr = s.getBoundingClientRect(); if (h.getBoundingClientRect().right > sr.right + 0.5 || s.scrollWidth > s.clientWidth + 1) err(`tree: the rows overrun the tree (${s.scrollWidth} in ${s.clientWidth})`); }
    const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.treeGapMin = gaps.length ? K.util.r1(Math.min(...gaps)) : null; if (V.treeGapMin !== null && V.treeGapMin < 10 - 0.01) err(`tree: column gap ${V.treeGapMin} px (needs 10)`);
    if (h) shippedAudit(h, V); }
}
/** T-TRAD per column: the tree's columns against the shipped grid as the shipped stylesheet lays it out at this width (a
    0-wide .trow outside the tree, so only jyotish.css styles it: Period at its minimum, every other column at its
    width). Period at least its shipped minimum; Age at start at least its shipped width (88 at 1280, deviation: the
    shipped 76 clips an age of 100 y); every other shipped column at its shipped width; the gap the shipped gap. The
    Link column (Bhāva, where it fits) is the one column added. */
const TREE_COLS = ['Period', 'Level', 'Lord natal', 'Start', 'End', 'Duration', 'Age at start', 'Status', 'Within parent', 'Source'];
function shippedAudit(h, V) {
  const pr = document.getElementById('br-shipped-trow'); if (!pr) { err('tree: the shipped-grid probe is missing'); return; }
  const pc = getComputedStyle(pr); const want = pc.gridTemplateColumns.split(' ').map(parseFloat); const gapW = parseFloat(pc.columnGap);
  const cells = [...h.children].filter((e) => !e.classList.contains('lkg') && getComputedStyle(e).position !== 'absolute');
  if (want.length !== TREE_COLS.length || cells.length !== TREE_COLS.length) { err(`tree: ${cells.length} shipped columns drawn, the shipped grid has ${want.length}`); return; }
  const have = cells.map((e) => e.getBoundingClientRect().width); const bad = [];
  have.forEach((w, i) => { const nm = TREE_COLS[i]; const lo = i === 0 || nm === 'Age at start';
    if (lo ? w < want[i] - 0.5 : Math.abs(w - want[i]) > 0.5) bad.push(`${nm} ${K.util.r1(w)} px (shipped ${lo ? 'at least ' : ''}${want[i]})`); });
  const g = parseFloat(getComputedStyle(h).columnGap); if (Math.abs(g - gapW) > 0.01) bad.push(`gap ${g} px (shipped ${gapW})`);
  V.treeCols = { have: have.map(K.util.r1), shipped: want, link: !!st.lkOn }; if (bad.length) err(`tree: not the shipped grid: ${bad.join('; ')}`);
}
/** The card's mount (and its re-mount after a collapse empties it): the control row, the drawing's host and the live
    region, wired, then a cold audited render. */
/** The card's mount. The first mount (inside K.boot) draws; its audits run right after the page is wired, in the boot
    callback (bootAudit: the tree and the inspector are drawn by then, which T-EQ and the echo need), as Sūryāntara Dial
    and Bhāveśa Web do, so the kit-timed first paint is the drawing and not the page's verification (the kit leaves its
    own audits out the same way). Every later mount (a resize, a collapse and reopen) audits as it draws. */
K.MOUNTS[ID] = (el) => { ensureBody(el); render({ audit: st.booted, cold: true }); };
function bootAudit() { st.booted = true; const el = host(); if (!el || !K.card.open(ID)) return;
  if (st.mode === 'bhava') { if (st.S) audit(); else treeAudit(); } else if (st.P) auditPeriods(el); }

/* ---------------------------------------------------------------------------------------------
   Periods (the default, R11): the shipped lanes (screens.js renderLanes) drawn through K.Scene: life, the running
   Mahādaśā's Antardaśās and the running Antardaśā's Pratyantardaśās, each lane on its own time frame (boundaries at
   their exact instants, T-TIME), funnels between them, the now pin with knock-out chips. The shipped geometry with the
   type at the 10 px floor (I4), and three departures: the two dated lanes are 30 px (shipped 28; 166 px in all, shipped
   162): at 1x the rasterised boxes of a 10.5 px key and a 10 px date are 13 and 12 px, so their baselines (and a
   gutter's two lines) sit 14.25 apart to stay 1 px clear, which 28 px cannot hold inside the lane's frame; a funnel's
   lines stop 3 px short of its 18 px band, 1 px clear of the axis labels (the shipped ones met a label at either end);
   a seed period whose lived part is a sliver keeps its key at its own start, on a chip over the before-birth hatch.
   --------------------------------------------------------------------------------------------- */
const FP = { d: '400 10px Inter', tk: '400 10px Inter', now: '600 10px Inter', gl: '600 10.5px Inter', gs: '400 10px Inter' };
const fSeg = (cur) => `${cur ? 600 : 500} 10.5px Inter`;
/** The three lanes' periods (engine tree, by position): every MD, the running MD's ADs, the running AD's PDs. */
function lanesOf(ti = K.bus.instantJd()) { const ch = chainAtJd(Math.min(T_MAX - 1e-9, Math.max(T_MIN, ti))); return [R[0].map((p) => p.id), RB[ch[0].id].kids.slice(), RB[ch[1].id].kids.slice()]; }
function lanesBuild(el) {
  const W = Math.floor(el.clientWidth), H = Math.floor(el.clientHeight); const S = new K.Scene(ID, W, H); const TI = K.bus.instantJd(); const isNow = K.bus.state.instant === 'now'; const tids = treeIds(); st.idsDrawn = idsKey(tids);
  const Lx = 104, Rr = W - 2; const ids = lanesOf(TI); const md = E[RB[ids[1][0]].parent], ad = E[RB[ids[2][0]].parent]; const pinTexts = []; const ladder = [];
  const yearJd = (y, m = 1) => calJd(y, m);
  const lane = (lvl, y, h, list, t0, t1, two) => {
    const name = ['life', 'md', 'ad'][lvl]; const f = S.frame(K.frame.time({ x0: Lx, W: Rr - Lx, t0, t1, name })); const X = f.x; const nx = X(TI); const pin = J.nowPin(nx, y, y + h);
    const labs = [];
    // the lane's boundaries, its current-segment outline, its pin and the pin's chips in one nested <svg> at the same
    // origin (no transform): the kit's now audit pairs a .cur-o with the pins of its ownerSVGElement, so each lane's
    // outline meets its own pin only (stacked lanes share x, never y)
    S.add('ink', `<svg class="lane-sv" data-lane="${name}" x="0" y="0" width="${W}" height="${H}" overflow="visible">`);
    list.forEach((id, i) => { const p = E[id]; const a = Math.max(X(p.startJdUt), Lx), b = Math.min(X(p.endJdUt), Rr); if (b <= a) return;
      const past = p.endJdUt <= TI, cur = p.startJdUt <= TI && TI < p.endJdUt; const fill = i % 2 ? 'seg-b' : 'seg-a';
      rectT(S, 'fill', a, b, y, h, fill); S.count(`seg${LV[lvl]}`);
      if (p.startJdUt < BIRTH) rectT(S, 'fill', a, Math.min(b, X(BIRTH)), y, h, 'tx-hatch', '', `Before birth: the first MD began ${zDate(p.startJdUt)}; the balance counts from birth`);
      if (i > 0 && p.startJdUt > t0) vlineT(S, 'ink', X(p.startJdUt), y, y + h, 'seg-o', ` data-jd="${p.startJdUt}" data-fr="${name}"`);
      if (cur && b - a >= 3) outlineT(S, 'ink', a + 0.5, b - 0.5, y + 0.5, h - 1, 'cur-o');
      // the key sits after birth when the lived part has room; a seed period whose lived part is a sliver (a birth near
      // the end of its nakṣatra) keeps its key at its own start, on a chip of its fill over the before-birth hatch
      const key = gl(p.key); const ds = ym(p.startJdUt); const fk = fSeg(cur); const kw = S.measure([[key, fk]]).w, dw = S.measure([[ds, FP.d]]).w;
      let tx = (p.startJdUt < BIRTH ? X(BIRTH) : a) + 3; let room = b - tx - 2; let chip = false;
      if (room < kw && p.startJdUt < BIRTH && b - a - 5 >= kw) { tx = a + 3; room = b - tx - 2; chip = true; }
      if (room < kw) { err(`instrument ${ID}: lanes: unlabelled sliver ${pathKeys(id)} (room ${K.util.r1(room)}, the key needs ${K.util.r1(kw)})`); return; }
      const both = two && room >= Math.max(kw, dw); if (two && !both) ladder.push(`${pathKeys(id)} key only`);
      labs.push({ id, p, tx, key, ds, fk, both: both && !chip, cur, past, fill, chip }); });
    outlineT(S, 'line', Lx + 0.5, Rr - 0.5, y + 0.5, h - 1, 'seg-o');
    S.add('ink', pin.svg.replace('<path ', `<path data-jd="${TI}" `)); S.count('pin');
    // labels: key (and its date under it where both fit); a label the pin's stem crosses gets a chip in its segment's fill
    for (const q of labs) { const kb = two ? y + 11.5 : y + h / 2 + 4; const cls = `seg-t${q.past ? ' past' : ''}${q.cur ? ' cur' : ''}`;
      const data = tids.has(q.id) ? { id: q.id, key: q.p.key, ym: q.ds, name: pathKeys(q.id) } : {};
      const title = `${GR[q.p.key].iast} ${LV[lvl]} · ${pathKeys(q.id)} · from ${zDate(q.p.startJdUt)}`;
      const rows = [[q.tx, kb, q.key, q.fk, cls, { data, title, ...glang }]]; if (q.both) rows.push([q.tx, y + 25.75, q.ds, FP.d, 'seg-d', { title }]);
      const boxes = rows.map(([x, yb, s, f]) => [x, yb - 0.969 * parseFloat(f.split(' ')[1]), x + S.measure([[s, f]]).w, yb + 0.242 * parseFloat(f.split(' ')[1])]);
      if (q.chip) { for (const bx of boxes) rectT(S, 'fill', bx[0] - 2, bx[2] + 2, bx[1], bx[3] - bx[1], `${q.fill} lab-ko`); S.count('hatchChips'); }
      const hit = boxes.filter((bx) => pin.x1 + 1 > bx[0] && pin.x0 - 1 < bx[2]);
      if (hit.length) { const u = [Math.min(...hit.map((b) => b[0])) - 1, Math.min(...hit.map((b) => b[1])), Math.max(...hit.map((b) => b[2])) + 1, Math.max(...hit.map((b) => b[3]))];
        rectT(S, 'ink', Math.max(u[0], pin.x0 - 0.5), Math.min(u[2], pin.x1 + 0.5), u[1], u[3] - u[1], `${q.fill} pin-ko`); S.count('pinChips'); }
      rows.forEach(([x, yb, s, f, c2, o], k) => { const t = S.text('text', x, yb, [[s, f]], c2, o || {}); if (hit.includes(boxes[k])) pinTexts.push(t); S.count('labels'); }); }
    S.add('ink', '</svg>');
    lanes.push({ f, X, nx, pin, y, h }); return lanes[lanes.length - 1];
  };
  const lanes = [];
  const funnel = (xa, xb, y0, y1) => { S.fill('back', `M${fx(xa)} ${y0}L${Lx} ${y1}H${Rr}L${fx(xb)} ${y0}Z`, 'zoom'); S.line('line', [xa, y0], [Lx, y1], 'zoom-l'); S.line('line', [xb, y0], [Rr, y1], 'zoom-l'); };
  const gutter = (y, a, b) => { S.text('text', 0, y, [[a, FP.gl]], 'lane-l', /[ऀ-ॿ]/.test(a) ? glang : {}); S.text('text', 0, y + 14.25, [[b, FP.gs]], 'lane-s'); };
  const tick = (ln, jd, y0, y1) => vlineT(S, 'line', ln.X(jd), y0, y1, 'tick', ` data-jd="${jd}" data-fr="${ln.f.name}"`);
  const clearOfHead = (ln, x, w = 0) => Math.abs(x - ln.nx) >= w / 2 + J.PIN.head / 2 + 3;
  const t0 = E['0'].startJdUt, t1 = E[String(R[0].length - 1)].endJdUt;
  let y = 12; const l1 = lane(0, y + 6, 20, ids[0], t0, t1, false);
  { const bx = l1.X(BIRTH), nx = l1.nx; const bl = `birth ${zWall(BIRTH).y}`; const res = [[bx - 2, bx + S.measure([[bl, FP.tk]]).w + 4], [nx - 20, nx + 20]];
    S.text('text', bx, y, [[bl, FP.tk]], 'tick-t', { title: `Birth ${zDT(BIRTH)}` }); vlineT(S, 'line', bx, y + 3.5, y + 6, 'birth', ` data-jd="${BIRTH}" data-fr="life"`);
    S.text('text', nx, y, [[String(zWall(TI).y), FP.now]], 'now-t', { anchor: 'middle' });
    for (let yy = Math.ceil(zWall(t0).y / 10) * 10; yearJd(yy) < t1; yy += 10) { const x = l1.X(yearJd(yy)); const w = S.measure([[String(yy), FP.tk]]).w;
      if (res.some((r) => x + w / 2 > r[0] - 4 && x - w / 2 < r[1] + 4) || x - w / 2 < Lx || x + w / 2 > Rr) continue; tick(l1, yearJd(yy), y + 3.5, y + 6); S.text('text', x, y, [[String(yy), FP.tk]], 'tick-t', { anchor: 'middle' }); S.count('ticks'); } }
  gutter(y + 14, 'Life', 'Mahādaśā'); y += 6 + 20;
  const y2 = y + 18 + 14; funnel(l1.X(md.startJdUt), l1.X(md.endJdUt), y, y + 15);
  const l2 = lane(1, y2, 30, ids[1], md.startJdUt, md.endJdUt, true);
  for (let yy = zWall(md.startJdUt).y + 1; yearJd(yy) < md.endJdUt; yy += 2) { const x = l2.X(yearJd(yy)); const w = S.measure([[String(yy), FP.tk]]).w; if (!clearOfHead(l2, x, w) || x - w / 2 < Lx || x + w / 2 > Rr) continue;
    tick(l2, yearJd(yy), y2 - 2, y2); S.text('text', x, y2 - 5, [[String(yy), FP.tk]], 'tick-t', { anchor: 'middle' }); S.count('ticks'); }
  gutter(y2 + 11.5, `${gl(md.key)} MD`, 'Antardaśā'); y = y2 + 30;
  const y3 = y + 18 + 14; funnel(l2.X(ad.startJdUt), l2.X(ad.endJdUt), y, y + 15);
  const l3 = lane(2, y3, 30, ids[2], ad.startJdUt, ad.endJdUt, true);
  { const nx = l3.nx; const nowLab = `${isNow ? 'now ' : ''}${zDate(TI)} ${zTime(TI)}`; const nw = S.measure([[nowLab, FP.now]]).w; const xm = Math.max(Lx + nw / 2, Math.min(Rr - nw / 2, nx)); const res = [xm - nw / 2 - 6, xm + nw / 2 + 6];
    S.text('text', xm, y3 - 6, [[nowLab, FP.now]], 'now-t', { anchor: 'middle' });
    const sw = zWall(ad.startJdUt); for (let k = 1; ; k++) { const mm = sw.m - 1 + k; const yy = sw.y + Math.floor(mm / 12), m = (mm % 12) + 1; if (m % 3 !== 1) continue; const jd = yearJd(yy, m); if (jd >= ad.endJdUt) break;
      const x = l3.X(jd); const lab = `${yy}-${J.p2(m)}`; const w = S.measure([[lab, FP.tk]]).w; if (x + w / 2 > res[0] && x - w / 2 < res[1]) continue; if (x - w / 2 < Lx || x + w / 2 > Rr) continue;
      tick(l3, jd, y3 - 2, y3); S.text('text', x, y3 - 5, [[lab, FP.tk]], 'tick-t', { anchor: 'middle' }); S.count('ticks'); } }
  gutter(y3 + 11.5, `${gl(ad.key)} AD`, 'Pratyantar'); const Hn = y3 + 30 + 4;
  return { S, lanes, pinTexts, H: Hn, ladder, ids };
}
function renderPeriods(el, o = {}) {
  const cks = checks(); if (o.cold || !st.P) updateRule(cks); st.S = null; st.ctx = null;
  if (withhold(el, cks)) { srUpdate(); return; }
  const P = lanesBuild(el); st.P = P;
  el.innerHTML = P.S.svg({ cls: 'tl br-per', label: 'Viṃśottarī: life, the running Mahādaśā and Antardaśā' });
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.mode = 'periods'; window.__verify.lanes = { keyOnly: P.ladder.slice(), H: P.H, panelH: el.clientHeight };
  st.ctlKey = ''; srUpdate();
  if (o.audit) auditPeriods(el);
}
/** The lanes' audits: the kit's (texts, strokes, T-TIME on every boundary and tick, T-COUNT against the tree's own
    counts), the pin head clear of every text and its stem only behind chips, the lanes inside the panel, T-EQ. */
function auditPeriods(el) {
  const svg = el.querySelector('svg.inst'); const P = st.P; if (!svg || !P) return;
  K.audit.instrument(ID, svg, P.S, { expect: { segMD: P.ids[0].length, segAD: P.ids[1].length, segPD: P.ids[2].length } });
  const V = window.__verify.instruments[ID]; const bad = (m) => { V.problems.push(m); err(`instrument ${ID}: ${m}`); };
  for (const ln of P.lanes) for (const [k, bx] of ln.pin.boxes.entries()) for (const t of P.S.texts) { if (k === 1 && P.pinTexts.includes(t)) continue; const b = t.box;
    if (bx[0] - 1 < b[2] && b[0] < bx[2] + 1 && bx[1] < b[3] && b[1] < bx[3]) bad(`lanes: the now pin's ${k ? 'stem' : 'head'} touches “${t.s}”`); }
  if (P.H > el.clientHeight + 0.5) bad(`lanes: ${P.H} px of lanes in a ${el.clientHeight} px panel`);
  // each lane's pin overhangs its own lane's current outline by 2.5 px above and below (the kit's now audit pairs a pin
  // with every current outline it crosses in x, the other lanes' included: a kit request)
  const pins = [...svg.querySelectorAll('.now-pin')].map((p) => p.getBBox()); let pairs = 0;
  for (const o of svg.querySelectorAll('.cur-o')) { const ox = +o.getAttribute('x'), oy = +o.getAttribute('y'), ow = +o.getAttribute('width'), oh = +o.getAttribute('height');
    const own = pins.filter((b) => b.y < oy + oh && b.y + b.height > oy && b.x + b.width >= ox && b.x <= ox + ow);
    if (own.length !== 1) bad(`lanes: ${own.length} now pins cross the current outline at y ${oy}`); else if (own[0].y > oy - 2.5 || own[0].y + own[0].height < oy + oh + 2.5) bad(`lanes: the now pin does not overhang its lane's current outline at y ${oy}`); else pairs++; }
  V.pinPairs = pairs; zoneAudit(V, bad);
  eqAll(); treeAudit();
}
/** The spoken list in Periods: what each lane draws, in words (= Copy as text). */
function periodsLines() {
  const V = window.__verify.instruments[ID]; if (V && V.withheld) return [`Viṃśottarī lanes withheld: ${V.withheld}`];
  const TI = K.bus.instantJd(); const isNow = K.bus.state.instant === 'now'; const ids = lanesOf(TI); const md = E[RB[ids[1][0]].parent], ad = E[RB[ids[2][0]].parent];
  const head = `Viṃśottarī lanes: life (${ids[0].length} Mahādaśās), the ${GR[md.key].en} Mahādaśā's ${ids[1].length} Antardaśās and the ${GR[ad.key].en} Antardaśā's ${ids[2].length} Pratyantardaśās running at the view instant, ${isNow ? 'now, ' : ''}${zDate(TI)} ${zTime(TI)}. ${birthSay()}`;
  return [head, ...ids.flatMap((list, lvl) => list.map((id) => { const p = E[id]; return periodLine(lvl, p.key, id, p.startJdUt, p.endJdUt, p.endJdUt <= BIRTH ? 'before birth' : p.startJdUt <= TI && TI < p.endJdUt ? `running ${isNow ? 'now' : 'at the view instant'}` : undefined); }))];
}

/* ---------------------------------------------------------------------------------------------
   Companion: the treegrid (engine) with the added Link to X and 6/8/12 columns, and the inspector. Birth-time doubt is a
   fact of the chart, not of the view: the status “?” and the ± rows read the same in Periods and in Bhāva.
   --------------------------------------------------------------------------------------------- */
const RAIL_GLYPH = '<i class="sw sw-rail" aria-hidden="true"></i>';
const PRE_TITLE = 'This period ends before birth: it is not lived, so it carries no link (the birth balance counts from birth)';
const gc = (h, role = 'gridcell') => h.replace(/^<span/, `<span role="${role}"`);
/** The tree's one added column (T1-02 Companion), where it fits (linkLayout): the link in the legend's words, its tier
    as weight, caution while X depends on the birth time, the rail's lordship after it ("L8 from 10"); the reasons in its title and its
    accessible text, as the river's own marks keep them in theirs. */
/** The Link column's words (the legend's words; T-EQ compares them with the river's record): the reason the river draws
    (rules, occupies, aspects, with L_X, aspects L_X; "—" for no link or a period before birth) and, when the lord also
    rules the 6th, 8th or 12th from X, the rail's own mark and its lordship, "▬ L8 from 10" (railNote: never a bare
    ordinal after the verb, "rules 8th", which reads as the 8th from the Lagna). */
const LINK_WORD = { rules: () => 'rules', occupies: () => 'occupies', aspects: () => 'aspects', conjunctLx: (X) => `with L${X}`, aspectsLx: (X) => `aspects L${X}` };
const linkWord = (why, X, nodeWithLord) => (nodeWithLord ? 'occupies' : why ? LINK_WORD[why](X) : '—');
const linkText = (d, X) => (d.link === 'before' ? '—' : `${linkWord(d.why, X, d.nwl)}${d.rail ? ` ${railNote(+d.rail, X)}` : ''}`);
function linkCell(lk, X, cond, pre) {
  const hid = st.lkOn ? '' : ' sr-only'; // the column off (linkLayout): the cell stays in the treegrid for a screen reader
  if (pre) return `<span class="lkc lkg lk-pre${hid}" title="${esc(PRE_TITLE)}"><span class="lw">—</span><span class="sr-only"> before birth</span></span>`;
  const why = lk.reasons.filter((r) => r.kind !== 'rail').map((r) => r.text); const rr = lk.reasons.find((q) => q.kind === 'rail');
  const t = ([...why, ...lk.indirect.map((r) => `${r.text} (not drawn)`)].join('\n') || `No link to ${X}`) + (lk.rail ? `\n${railNote(lk.rail, X)}, the lord of the ${ord(lk.rail)} from ${X}: ${rr ? rr.text : railSay(lk, X)}` : '') + (cond ? `\n${condSay()}` : '');
  const w = linkWord(lk.why, X, lk.nodeWithLord); const tier = lk.tier || 'empty';
  return `<span class="lkc lkg lk-${tier}${cond ? ' lk-cau' : ''}${hid}" title="${esc(t)}"><span class="lw" aria-hidden="true">${esc(w)}</span>${lk.rail ? `<i class="sw sw-rail${cond ? ' cond' : ''}" aria-hidden="true"></i><span class="lrl" aria-hidden="true">${railNote(lk.rail, X)}</span>` : ''}<span class="sr-only">${esc(lk.why || lk.rail ? say(lk, X) : `has no link to ${X}`)}${cond ? `, ${esc(condSay())}` : ''}</span></span>`;
}
/** Is the view instant (now) inside one of this period's boundary envelopes? Then its status is not sure at ±U. */
function nowUnc(p) {
  if (EXACT || !p || p.e <= BIRTH) return null; const inS = NOW >= p.s + B_LO && NOW <= p.s + B_HI, inE = NOW >= p.e + B_LO && NOW <= p.e + B_HI; if (!inS && !inE) return null;
  const at = (dd) => (p.s + dd <= NOW && NOW < p.e + dd ? 'runs now' : NOW < p.s + dd ? `starts ${zDate(p.s + dd)}` : `ended ${zDate(p.e + dd)}`);
  return { title: `Birth time ±${U}m moves every boundary: at ${MINUS}${U}m this ${LV[p.lvl]} ${at(ENV.minusDays)}; at +${U}m it ${at(ENV.plusDays)}` };
}
function treeOpenOf() {
  if (st.treeOpen) return st.treeOpen; const fz = focusPid(); const ch = fz ? chainOf(fz) : chainAtJd(NOW).map((p) => p.id);
  let ad = ch[1] || null; if (!ad) { const md = RB[ch[0]]; const ti = K.bus.instantJd(); ad = (md.kids.map((k) => RB[k]).find((a) => a.s <= ti && ti < a.e) || RB[md.kids[0]]).id; }
  return { md: ch[0], ad };
}
/** The periods the tree shows (every MD, the open MD's ADs, the open AD's PDs): only these carry data-id in a drawing,
    so every drawn [data-id] has its row (T-EQ). */
function treeIds() { const op = treeOpenOf(); const s = new Set(R[0].map((p) => p.id)); if (op.md && RB[op.md]) for (const x of RB[op.md].kids) s.add(x);
  if (op.ad && RB[op.ad] && RB[op.ad].parent === op.md) for (const x of RB[op.ad].kids) s.add(x); return s; }
const idsKey = (s) => [...s].join(',');
/** The Lord natal cell's title: the house from the Lagna it shows, and in Bhāva under Candra the count from the Moon
    the river uses: the X from Candra whose occupants (the generator's links) hold the graha. */
const CANDRA_H = (() => { const m = {}; for (let x = 1; x <= 12; x++) for (const g of BR.links.candra[String(x)].occupants) m[g] = x; return m; })();
function lordTitle(g) { const b = c.bodies[g]; const base = `${GR[g].iast} in ${SIGNS[b.sign].iast}, house ${c.houses.houseOf[g]} from the Lagna`;
  return st.mode === 'bhava' && st.ref === 'candra' && CANDRA_H[g] ? `${base}; the ${ord(CANDRA_H[g])} from Candra, the count the Link column uses` : base; }
function treeHtml() {
  const L = LK(); const X = st.x; const fz = focusPid(); const op = treeOpenOf(); const openMD = op.md, openAD = op.ad; const riv = st.mode === 'bhava'; // Periods: the shipped columns
  const cond = riv && xUnsure(st.ref);
  const bw = zWall(VE.jdBirthUt); const life = [VE.periods[0].startJdUt, VE.periods.at(-1).endJdUt];
  const isCur = (p) => p.startJdUt <= NOW && NOW < p.endJdUt;
  const status = (p, lvl, id) => { const u = nowUnc(RB[id]);
    if (p.endJdUt <= NOW) return u ? `<span class="stt cau" title="${esc(u.title)}">past?</span>` : '<span class="stt">past</span>';
    if (isCur(p)) return lvl === 2 ? (u ? `<span><span class="nowtag cau" title="${esc(u.title)}">NOW?</span></span>` : '<span><span class="nowtag">NOW</span></span>') : u ? `<span class="stt run cau" title="${esc(u.title)}">running?</span>` : '<span class="stt run">running</span>';
    const d = zCivilDays(NOW, p.startJdUt); const cd = J.countdown(p.startJdUt, offAt(p.startJdUt)); const cl = J.calDiff(zWall(NOW), zWall(p.startJdUt)); const s = d < 365 ? `in ${d} d` : `in ${cl.y}y ${cl.m}m`;
    return u ? `<span class="stt cau" title="${esc(`${cd.title} · ${u.title}`)}">${s}?</span>` : `<span class="stt" title="${esc(cd.title)}">${s}</span>`; };
  const spanBar = (p, parent) => { const [a, b] = parent ? [parent.startJdUt, parent.endJdUt] : life; const P = (jd) => Math.max(0, Math.min(100, ((jd - a) / (b - a)) * 100));
    const l = P(p.startJdUt), w = Math.max(1.5, P(p.endJdUt) - l); return `<span class="wp"><span class="span-bar" title="Position within ${parent ? parent.path.join(' › ') : 'the cycle'}"><i style="left:${K.util.r1(l)}%;width:${K.util.r1(w)}%"></i>${isCur(p) ? `<b style="left:${K.util.r1(P(NOW))}%"></b>` : ''}</span></span>`; };
  const age = (p) => (p.startJdUt < VE.jdBirthUt ? '<span class="t3">before birth</span>' : num(J.fCal(J.calDiff(bw, zWall(p.startJdUt)), { y: true })));
  const trow = (id, lvl, o = {}) => { const p = E[id]; const past = p.endJdUt <= NOW; const cur = isCur(p); const b = c.bodies[p.key]; const lk = L.lords[p.key]; const parent = lvl ? E[id.slice(0, id.lastIndexOf('.'))] : null;
    const pre = p.endJdUt <= BIRTH; // a period that ends before birth carries no link (river, tree, inspector)
    const cells = [`<span class="lordc"><span class="tw">${lvl < 2 ? J.ico(o.open ? 'chevd' : 'chevr', 's12') : ''}</span><b${KL.hi ? ' lang="sa-Deva"' : ''}>${gl(p.key)}</b><span class="path">${sa(GR[p.key].iast)}${lvl === 0 ? ` · ${J.VIM_YEARS[p.key]} y` : ''}</span></span>`,
      `<span class="t3">${LV[lvl]}</span>`, `<span class="num" title="${esc(lordTitle(p.key))}">${sgH(b.sign)} · H${c.houses.houseOf[p.key]}</span>`, ...(riv ? [linkCell(lk, X, cond, pre)] : []),
      `<span class="num">${zDT(p.startJdUt)}</span>`, `<span class="num">${zDT(p.endJdUt)}</span>`, `<span class="num">${J.fDur(p.endJdUt - p.startJdUt, YD)}</span>`,
      `<span>${age(p)}</span>`, status(p, lvl, id), spanBar(p, parent), `<span class="src ${p.derived ? 'd' : ''}">${p.derived ? 'derived' : 'engine'}</span>`].map((h) => gc(h)).join('');
    return `<div class="trow l${lvl + 1}${cur ? ' cur' : ''}${o.sel ? ' sel' : ''}${past ? ' past' : ''} ${o.pin || ''}" role="row" tabindex="-1" aria-level="${lvl + 1}"${lvl < 2 ? ` aria-expanded="${!!o.open}"` : ''} aria-selected="${!!o.sel}" data-hit="period" data-path="${id}" data-id="${id}" data-key="${p.key}" data-ym="${ym(p.startJdUt)}" data-link="${pre ? 'before' : lk.tier}" data-why="${pre ? '' : lk.why || ''}" data-rail="${pre ? '' : lk.rail || ''}" data-cond="${cond && !pre ? '1' : ''}" data-start="${zDT(p.startJdUt)}">${cells}</div>`; };
  let rows = '';
  VE.periods.forEach((_, i) => { const mid = String(i); const open = mid === openMD; rows += trow(mid, 0, { open, pin: open ? 'pin pin1' : '', sel: fz === mid });
    if (!open) return; RB[mid].kids.forEach((aid) => { const oa = aid === openAD; rows += trow(aid, 1, { open: oa, pin: oa ? 'pin pin2' : '', sel: fz === aid });
      if (oa) RB[aid].kids.forEach((pid) => { rows += trow(pid, 2, { sel: fz === pid }); }); }); });
  // the added column's head names X and the reference it is counted from (two lines in its 52 px)
  const lhT = `Link to the ${ord(X)} from the ${refName(st.ref)} (${SIGNS[L.sign].iast}): solid, it rules or occupies ${X}; tint, it aspects ${X} or sits with or aspects its lord; empty, no link; the bar after it, it also rules the 6th, 8th or 12th from ${X}${cond ? `. Every link holds ${condSay()}: inside ±${U}m ${X} may fall in another sign` : ''}`;
  const lh = `<span class="lh lkg${cond ? ' cau' : ''}${st.lkOn ? '' : ' sr-only'}" title="${esc(lhT)}"><span>Link to ${X}</span><span class="lr">${refName(st.ref)}</span></span>`;
  // under Candra the Link column counts from the Moon while Lord natal stays counted from the Lagna (as shipped): its head says so
  const lnH = riv && st.ref === 'candra' ? `<span class="lh" title="${esc('The lord\'s natal sign and its house counted from the Lagna (as shipped; the Link column counts from Candra)')}"><span>Lord natal</span><span class="lr">Lagna</span></span>` : `<span title="${esc('The lord\'s natal sign and its house counted from the Lagna (as shipped)')}">Lord natal</span>`;
  const hs = ['<span>Period</span>', '<span>Level</span>', lnH, ...(riv ? [lh] : []),
    '<span>Start</span>', '<span>End</span>', '<span>Duration</span>', '<span>Age at start</span>', '<span>Status</span>', '<span class="wp-h"><span>Within</span> <span>parent</span></span>', '<span class="src-h">Source</span>'].map((h) => gc(h, 'columnheader')).join('');
  return `<div class="trow h" role="row">${hs}</div>${rows}`;
}
/** The Link column (Bhāva, T1-02 Companion): the shipped grid stays whole, every column at its shipped width and Period at
    least its shipped minimum (--br-pmin); the column goes in after Lord natal only where Period's 1fr surplus holds it
    and one more gap (.lk-on), its width (--br-lw) the widest link it can print at any X, so it does not come and go
    with X. Off (1280 and 1440 in the reference sizes, the card collapsed, Periods), the link is in the river, its
    titles, the period inspector and the cells kept for a screen reader; T-EQ compares the cells' words either way.
    Returns whether the column changed (drawTree then draws its cells again). */
let LK_W = 0;
/** The widest Link cell this chart prints at any X from either reference (the generator's links): the word, and where
    the lord carries the rail, the 12 px rail mark and its lordship, 4 px apart (.lkc gap). */
function linkW() { if (LK_W) return LK_W; let w = 0;
  for (const ref of Object.keys(BR.links)) for (let x = 1; x <= 12; x++) for (const lk of Object.values(BR.links[ref][String(x)].lords)) {
    const wt = lk.tier === 'solid' ? 600 : 400; const wd = linkWord(lk.why, x, lk.nodeWithLord);
    w = Math.max(w, J.tw(wd, `${wt} 11px Inter`) + (lk.rail ? 4 + 12 + 4 + J.tw(railNote(lk.rail, x), '500 10px Inter') : 0)); }
  return (LK_W = Math.ceil(w + 1)); }
function linkLayout(el) {
  const tree = el.closest('.br-tree'); const h = el.querySelector('.trow.h'); if (!tree || !h) return false; let on = false;
  if (st.mode === 'bhava' && K.card.open(ID)) { const cs = getComputedStyle(h); const gap = parseFloat(cs.columnGap) || 0; const pmin = parseFloat(getComputedStyle(tree).getPropertyValue('--br-pmin')) || 150;
    const tr = cs.gridTemplateColumns.split(' ').map(parseFloat); const was = tree.classList.contains('lk-on') && tr.length === 11; const fixed = tr.slice(1).reduce((a, b) => a + b, 0) - (was ? tr[3] : 0);
    const avail = h.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); on = avail - fixed - gap * 9 - pmin >= linkW() + gap; }
  const ch = on !== !!st.lkOn; st.lkOn = on; if (tree.classList.contains('lk-on') !== on) tree.classList.toggle('lk-on', on);
  const lw = `${linkW()}px`; if (tree.style.getPropertyValue('--br-lw') !== lw) tree.style.setProperty('--br-lw', lw);
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.linkCol = { on, w: linkW() }; return ch; }
function drawTree(o = {}) {
  const el = document.querySelector('.br-tree .tree-scroll'); if (!el) return; const sync = o.sync === false ? () => {} : treeSync; const keep = el.scrollTop; const hadFocus = el.contains(document.activeElement) && document.activeElement.matches('.trow');
  el.innerHTML = treeHtml(); el.scrollTop = keep; el.closest('.br-tree').classList.toggle('periods', st.mode !== 'bhava');
  if (linkLayout(el)) el.innerHTML = treeHtml(); // the Link column came or went: its cells are drawn again, in or out of view
  const top = (r) => r.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
  const pins = [el.querySelector('.trow.h'), el.querySelector('.trow.pin1'), el.querySelector('.trow.pin2')].reduce((s, r) => s + (r ? r.offsetHeight : 0), 0);
  const sel = el.querySelector('.trow.sel'); const pin2 = el.querySelector('.trow.pin2'); const rows = [...el.querySelectorAll('.trow:not(.h)')];
  // roving tabindex: the row last focused, else the selected row, else the first
  const rv = (st.treeKey && el.querySelector(`.trow[data-path="${st.treeKey}"]`)) || sel || rows[0]; if (rv) rv.tabIndex = 0;
  if (hadFocus && rv) rv.focus({ preventScroll: true });
  if (st.treeFirst) { st.treeFirst = false; const next = pin2 && rows[rows.indexOf(pin2) + 1]; if (next) el.scrollTop = Math.round(top(next) - pins); updateReveal(); sync(); return; }
  const tgt = hadFocus ? rv : sel;
  if (tgt && !tgt.classList.contains('pin')) { const yT = top(tgt) - el.scrollTop; if (yT < pins || yT + tgt.offsetHeight > el.clientHeight) el.scrollTop = Math.round(top(tgt) - pins); }
  else if (tgt && !hadFocus) { const next = pin2 && rows[rows.indexOf(pin2) + 1]; if (next) el.scrollTop = Math.round(top(next) - pins); }
  updateReveal(); sync();
}
/** After the tree is drawn: a drawing that marks rows the tree no longer shows is drawn again (its [data-id] labels are
    exactly the tree's rows); else T-EQ runs on the two as drawn. */
function treeSync() { if (!K.card.open(ID) || !host()) return; if (st.idsDrawn !== undefined && st.idsDrawn !== idsKey(treeIds())) render({ cold: true, audit: true }); else eqAll(); }
// the tree mounts after the river (whose audit ran first): its own audit runs once it is laid out
K.MOUNTS.brTree = () => { drawTree(); treeAudit();
  // a new tree width or height (the window, the card collapsed or expanded) decides the Link column again; drawn again
  // only when it comes or goes
  const el = document.querySelector('.br-tree .tree-scroll'); if (el && !st.treeRO && window.ResizeObserver) { st.treeRO = new ResizeObserver(() => { if (linkLayout(el)) { drawTree({ sync: false }); treeAudit(); } }); st.treeRO.observe(el); } };
const TREE_KEYS = 'The period tree: <kbd>↑</kbd><kbd>↓</kbd> rows, <kbd>←</kbd><kbd>→</kbd> collapse or expand, <kbd>Enter</kbd> or <kbd>Space</kbd> selects, <kbd>esc</kbd> clears.';
const RIVER_KEYS = 'The river holds one Tab stop. <kbd>←</kbd><kbd>→</kbd> sibling period, <kbd>↑</kbd><kbd>↓</kbd> level, <kbd>[</kbd><kbd>]</kbd> boundary, <kbd>+</kbd><kbd>−</kbd> zoom, <kbd>N</kbd> now, <kbd>A</kbd> (<kbd>⇧A</kbd>) the next (last) period linked at all three levels, <kbd>Enter</kbd> or <kbd>Space</kbd> selects, <kbd>esc</kbd> clears. The X picker: <kbd>↑</kbd><kbd>↓</kbd>, digits, <kbd>Enter</kbd> or <kbd>Tab</kbd>.';
const pathHtml = (path) => path.map((k, i) => (i === path.length - 1 ? `<b>${k}</b>` : `<span class="t3">${k}</span>`)).join('<span class="pth">›</span>');
/** The shipped period inspector (screens.js dashaInspector), generalised from the running PD to any period: head,
    Derivation to the period's level, Between the lords, Notes, Next changes, Lords in the natal chart, then Birth time (in
    both modes: the tolerance belongs to the chart). Bhāva adds Link to X and Gocara to X before Birth time. */
function inspectorHtml() {
  const fz = K.bus.state.focus;
  if (!fz || fz.kind !== 'period' || !RB[fz.path[0]]) return fz && fz.kind === 'house' ? houseInspectorHtml(fz) : K.inspector.html(c, fz);
  const id = fz.path[0]; const ids = chainOf(id); const P = ids.map((k) => E[k]); const p = P[P.length - 1]; const lvl = ids.length - 1; const L = LK(); const X = st.x; const Y = YD;
  const keys = P.map((q) => q.key); const riv = st.mode === 'bhava'; const days = p.endJdUt - p.startJdUt;
  const cur = p.startJdUt <= NOW && NOW < p.endJdUt; const fut = p.startJdUt > NOW; const fr = cur ? (NOW - p.startJdUt) / days : 0; const unc = nowUnc(RB[id]);
  const pp = keys.map((k, i) => (i === keys.length - 1 ? `<span class="acc">${k}</span>` : `${k}<span class="t3">›</span>`)).join('');
  const sub = `${sa(LV_IAST[lvl])} of ${sa(GR[p.key].iast)}${lvl ? ` in ${keys.slice(0, -1).reverse().map((k) => sa(GR[k].iast)).join(' / ')}` : ''}`;
  const tag = cur ? (unc ? `<span class="nowtag cau" title="${esc(unc.title)}">NOW?</span>` : '<span class="nowtag">NOW</span>') : '';
  const envRow = (k, jd) => `<dt>${k} ±${U}m</dt><dd>${num(`${zDate(jd + B_LO)} – ${zDate(jd + B_HI)}`)}</dd>`;
  const kv = `<dl class="kv" style="margin-top:10px"><dt>Starts</dt><dd>${num(zDT(p.startJdUt))}${fut ? J.cdSpan(p.startJdUt, 't3', offAt(p.startJdUt)) : ''}</dd>`
    + `<dt>Ends</dt><dd>${num(zDT(p.endJdUt))}${p.endJdUt > NOW ? J.cdSpan(p.endJdUt, 't3', offAt(p.endJdUt)) : ''}</dd>`
    + (p.endJdUt > BIRTH && !EXACT ? envRow('Starts', p.startJdUt) + envRow('Ends', p.endJdUt) : '')
    + `<dt>Duration</dt><dd>${num(J.fDur(days, Y))}${cur ? `<span class="t3">${J.truncFixed(fr * 100, 1)}% elapsed</span>` : ''}</dd>`
    + (cur ? `<dt>Remaining</dt><dd>${num(zLeftCal(p.endJdUt))}<span class="t3">on the calendar</span></dd>` : '') + '</dl>';
  const uncNote = unc ? `<div class="br-note cau">${esc(unc.title)}.</div>` : '';
  const step = (k) => { const q = P[k]; const qd = q.endJdUt - q.startJdUt;
    if (k === 0) return `<div class="why-step"><span class="n">1</span><div><div class="q">${sa('Mahādaśā')} <b>${q.key}</b> <span class="src">engine</span></div><div class="eq">${zDate(q.startJdUt)}<span class="op">→</span>${zDate(q.endJdUt)}<span class="op">=</span><span class="res">${J.fDur(qd, Y)}</span></div></div></div>`;
    if (k === 1) return `<div class="why-step"><span class="n">2</span><div><div class="q">${sa('Antardaśā')} <b>${q.key}</b> in ${P[0].key} <span class="src${q.derived ? ' d' : ''}">${q.derived ? 'derived' : 'engine'}</span></div><div class="eq">${zDate(q.startJdUt)}<span class="op">→</span>${zDate(q.endJdUt)}<span class="op">=</span><span class="res">${J.truncFixed(qd, 2)} d</span></div></div></div>`;
    const ad = P[1]; const adD = ad.endJdUt - ad.startJdUt;
    return `<div class="why-step"><span class="n">3</span><div><div class="q">${sa('Pratyantardaśā')} <b>${q.key}</b> in ${ad.key} <span class="src d">derived</span></div><div class="eq">${J.truncFixed(adD, 2)} d<span class="op">×</span>${J.VIM_YEARS[q.key]}/120<span class="op">=</span><span class="res">${J.truncFixed(qd, 2)} d</span></div>`
      + `<div class="eq t3" style="font-size:11px">AD length × ${q.key}’s ${J.VIM_YEARS[q.key]} of 120 years</div><div class="eq t3" style="font-size:11px">year ${J.truncFixed(Y, 6)} d · ${VE.yearLength}</div></div></div>`; };
  const relN = (a, b) => (c.dignity.relationships.natural[a] || {})[b]; const relC = (a, b) => (c.dignity.relationships.compound[a] || {})[b];
  // a row of two clauses: the value hangs in its own column and each clause stays whole, its separator leading it
  const prRow = (k, x, y) => `<div class="pr-r"><span class="t3">${k}</span><span class="v"><span class="nw">${x}</span> <span class="nw">· ${y}</span></span></div>`;
  const pair = (a, b) => { const r = J.relPos(c, a, b); const gl = J.POS_NAME[r.n]; const br = BR.relation[a + b];
    return `<div class="pair"><div class="pr-h"><b>${b}</b> from <b>${a}</b><span class="num pr-nm">${r.n}/${r.m}</span><span class="t3">${sa(gl)}</span>${riv && br ? `<span class="grow"></span>${relGlyph(br.glyph)}` : ''}</div>
      ${prRow('natural', `${a}→${b} ${J.relWord(relN(a, b))}`, `${b}→${a} ${J.relWord(relN(b, a))}`)}
      ${prRow('compound', `${a}→${b} ${J.relWord(relC(a, b))}`, `${b}→${a} ${J.relWord(relC(b, a))}`)}
      ${prRow('star lords', `${a} in ${sa(NAK[c.bodies[a].nakshatra.index].iast)} (${c.bodies[a].nakshatra.lord})`, `${b} in ${sa(NAK[c.bodies[b].nakshatra.index].iast)} (${c.bodies[b].nakshatra.lord})`)}</div>`; };
  const pairs = keys.slice(1).map((k, i) => pair(keys[i], k)).join('');
  const lordRow = (k, tg) => { const b = c.bodies[k]; const own = J.ownedSigns(k).map((s) => J.houseOf(s, c.lagna.sign)).sort((x, y) => x - y);
    return `<div class="lord-r"><span class="tag">${tg}</span><b>${k}</b><span class="num">${sgH(b.sign)} ${J.dmIn(b.degInSign)} · H${c.houses.houseOf[k]}</span><span class="t3">owns ${own.join(', ') || '—'}</span><span class="rt">${J.stateTags(c, k)}</span></div>`; };
  const nx = J.changesAfter(c, NOW, 4); const pathTxt = (p.path || keys).join(' › ');
  const notesFor = (n) => n.chart === 'c1' && n.anchor.kind === 'period' && n.anchor.path.join() === (p.path || keys).join();
  // the river's sections: one wording with the tree and the river (a period that ends before birth: “before birth”)
  const cond = xUnsure(st.ref);
  const lkRow = (k, i) => { const lk = L.lords[k];
    if (P[i].endJdUt <= BIRTH) return `<div class="br-lk" data-lvl="${i}" data-before="1"><span class="tag">${LV[i]}</span><i class="sw sw-empty" aria-hidden="true"></i><b>${k}</b><span class="w t3">before birth</span></div><div class="br-why"><span class="t3">${esc(NB(PRE_TITLE))}.</span></div>`;
    const direct = lk.reasons.filter((r) => r.kind !== 'rail'); const rail = lk.reasons.find((r) => r.kind === 'rail');
    return `<div class="br-lk" data-lvl="${i}" data-why="${lk.why || ''}" data-rail="${lk.rail || ''}"><span class="tag">${LV[i]}</span><i class="sw sw-${lk.tier}${cond ? ' cond' : ''}" aria-hidden="true"></i><b>${k}</b><span class="w">${wordX(lk, X)}</span>${lk.rail ? `<span class="rl" title="${esc(rail ? rail.text : railSay(lk, X))}">${RAIL_GLYPH}<span aria-hidden="true">${railNote(lk.rail, X)}</span><span class="sr-only">${esc(railSay(lk, X))}</span></span>` : ''}</div>`
      + `<div class="br-why">${direct.length ? direct.map((r) => `${esc(NB(r.text))}<span class="t3"> ·${NBSP}${esc(NB(r.source))}</span>`).join('<br>') : `<span class="t3">No link to ${X}</span>`}${rail ? `<br><span class="br-rw">${RAIL_GLYPH}${esc(NB(rail.text))}</span>` : ''}${lk.indirect.map((r) => `<br><span class="t3">${esc(NB(r.text))} ·${NBSP}not drawn</span>`).join('')}</div>`; };
  const xs = L.sign; const ov = (g) => spansFor(g, xs, p.startJdUt, p.endJdUt);
  // gocara rows: the relation on one line, its dates under it (never wider than the column). The transits are computed
  // from birth: a period before birth states nothing about them, and one that holds birth says "no relation" only after it
  const preP = p.endJdUt <= BIRTH, strad = !preP && p.startJdUt < BIRTH;
  const goNote = preP ? `<div class="br-note" data-go="pre">${esc(NB(`Before birth: the transits are computed from birth (${zDate(BIRTH)}), so none is stated for this period.`))}</div>`
    : strad ? `<div class="br-note" data-go="birth">${esc(NB(`The transits are computed from birth (${zDate(BIRTH)}): this period's part before it states none.`))}</div>` : '';
  const gocRow = (g) => { if (preP) return ''; const sp = ov(g); if (!sp.length) return `<div class="br-go"><b>${g}</b><span class="t3">no relation to ${X} in this period${strad ? ' after birth' : ''}</span></div>`;
    return sp.slice(0, 3).map((q, i) => `<div class="br-go">${i ? '<span></span>' : `<b>${g}</b>`}<span>${q.kind === 'occupy' ? `in ${sgH(q.sign)}` : `aspects ${X} from ${sgH(q.sign)}`}</span><span></span><span class="num t3">${zDate(q.start)} → ${zDate(q.end)}</span></div>`).join('') + (sp.length > 3 ? `<div class="br-go"><span></span><span class="t3">+${sp.length - 3} more spans</span></div>` : ''); };
  const rate = `${RATE < 0 ? MINUS : ''}${J.truncFixed(Math.abs(RATE), 2)}`;
  const relNote = `${relGlyph('up')} ${esc(NB('kendra, trikoṇa or 11th (the 1st counts)'))} · ${relGlyph('down')} ${esc(NB('6th, 8th or 12th; an AD of the MD lord itself has none (BPHS 52–60; one condition among several).'))}`;
  return `<aside class="inspector" aria-label="Inspector">${J.insHead('Period')}<div class="ins-body">
    <div class="ins-sec"><div class="ptitle"><span class="pp">${pp}</span>${tag}</div>
      <div class="h-note" style="margin-top:2px">${sub}</div>${kv}${uncNote}
      ${cur ? `<div class="mbar" style="margin-top:10px;height:4px"><i style="width:${K.util.r1(fr * 100)}%"></i></div>` : ''}</div>
    <div class="ins-sec"><h3>Derivation<span class="grow"></span><span class="h-note">MD, AD engine · PD derived</span></h3><div class="why">${P.map((_, k) => step(k)).join('')}</div></div>
    ${pairs ? `<div class="ins-sec"><h3>Between the lords<span class="grow"></span><span class="h-note">n/m = b from a / a from b</span></h3>${pairs}${riv ? `<div class="br-note">${relNote}</div>` : ''}</div>` : ''}
    ${J.notesSection(c, pathTxt, notesFor)}
    <div class="ins-sec"><h3>Next changes<span class="grow"></span><span class="h-note">from today</span></h3>${nx.map((e) => `<div class="nx-r"><span class="tag">${e.lvl}</span><span class="dpath">${pathHtml(e.lvl === 'AD' ? e.path.slice(0, 2) : e.path)}</span><span class="num">${zDate(e.jd)}</span>${J.cdSpan(e.jd, 't3', offAt(e.jd))}</div>`).join('')}</div>
    <div class="ins-sec"><h3>Lords in the natal chart<span class="grow"></span><span class="h-note">D1</span></h3>${keys.map((k, i) => lordRow(k, LV[i])).join('')}</div>
    ${riv ? `<div class="ins-sec"><h3>Link to ${X}<span class="grow"></span><span class="h-note${cond ? ' cau' : ''}">from ${refName(st.ref)} · ${sgH(L.sign)}${cond ? ' · unsure' : ''}</span></h3>${keys.map(lkRow).join('')}<div class="br-note">Computed from Swiss Ephemeris by the reference implementation.${cond ? ` Every link holds ${esc(condSay())}.` : ''}</div></div>` : ''}
    ${riv ? `<div class="ins-sec"><h3><span>${sa('Gocara')} to ${X}</span><span class="grow"></span><span class="h-note">within this period</span></h3>${gocRow('Ju')}${gocRow('Sa')}${goNote}</div>` : ''}
    <div class="ins-sec"><h3>Birth time<span class="grow"></span><span class="h-note">${EXACT ? 'exact' : `±${U}m${U_OVERRIDE ? ' (demo)' : ''}`}</span></h3><div class="br-note" style="margin-top:0">${esc(NB(EXACT ? `Recorded as exact (${BR.tolerance.record}): no boundary depends on it. For scale, one minute would move every boundary ${rate} d.` : `Every boundary moves together: ${ceil1(ENV.minusDays)} d later at ${MINUS}${U}m, ${ceil1(ENV.plusDays)} d earlier at +${U}m (${rate} d per +1 min).`)).replace(/(\d) d\b/g, `$1${NBSP}d`).replace(/(\d) min\b/g, `$1${NBSP}min`)}</div>${FORCED ? `<div class="br-note">${esc(NB(`${forcedSay()}.`))}</div>` : ''}</div>
    <div class="ins-sec"><h3>Keyboard<span class="grow"></span></h3><div class="rel-note" style="margin-top:0">${riv ? RIVER_KEYS : TREE_KEYS}</div></div>
  </div></aside>`;
}
/** The shipped bhāva inspector (J.inspectorHouse, engine chart) for the house the card names. Under Ref = Candra the card
    names the X-th from the Moon, which is house h from the Lagna (the same sign): the hero names it as the card does
    (“10th from Candra”, then “= house h from the Lagna” and that bhāva's name), and the Lord row counts the lord's sign
    from the Moon's (J.houseOf on the engine's signs, the D24 exception the tree already uses), the Lagna count beside it.
    The elements that state the sign and the lord carry data-br-ins, so the echo audit compares them with the card. */
function houseInspectorHtml(fz) {
  let h = K.inspector.html(c, { kind: 'house', h: fz.h });
  h = h.replace(/<div class="ins-sec"><h3>Keyboard[\s\S]*?<\/div><\/div>/, `<div class="ins-sec"><h3>Keyboard<span class="grow"></span></h3><div class="rel-note" style="margin-top:0">${st.mode === 'bhava' ? RIVER_KEYS : TREE_KEYS}</div></div>`);
  h = h.replace('<dt>Sarvāṣṭaka</dt><dd>', `<dt>Sarvāṣṭaka</dt><dd title="${esc(SAV_SAY)}">`);
  // the shipped note starts its second sentence in lower case when a graha does cast a full dṛṣṭi (components.js): capitalised
  h = h.replace(/(own lagna\. )partial aspects/, '$1Partial aspects');
  // the reference and X the focus was counted as (houseFocus); a focus that carries none is counted from the page's reference
  const ref = fz.ref || st.ref; const x = fz.ref && fz.x ? fz.x : xForHouse(fz.h, ref); const LX = LK(ref, x);
  const sgM = /<div class="pos"><span class="sg">([^<]*)<\/span>/.exec(h); const lordM = /<dt>Lord<\/dt><dd><b>(\w+)<\/b> in <span class="num ?">(\d+)<\/span>/.exec(h);
  if (!sgM || !lordM) { err(`instrument ${ID}: the bhāva inspector has no sign or no Lord row to label`); return h; }
  const lord = lordM[1]; const sign = SIGNS.findIndex((q) => q && q.abbr === sgM[1]);
  // the lord's house as the card writes it: the generator's count from this reference (BR.links[ref][x].lordHouse)
  if (lord !== LX.lord || sign !== LX.sign) err(`instrument ${ID}: the bhāva inspector for house ${fz.h} names ${sgM[1]} · lord ${lord}; the generator's ${ord(x)} from ${refName(ref)} is ${SIGNS[LX.sign].abbr} · lord ${LX.lord}`);
  const lordH = LX.lordHouse;
  h = h.replace('<div class="pos">', `<div class="pos" data-br-ins="sign" data-sign="${sign}">`);
  if (ref !== 'candra') { // the reference named under the Lagna too (the card's title line says "from the Lagna")
    h = h.replace(/<div class="nm">(<span lang="sa-Latn">[^<]*<\/span>)<span class="en">house (\d+)<\/span><\/div>/, (m0, a, n) => `<div class="nm" data-br-ins="ref" data-ref="lagna">${a}<span class="en">house ${n} from the Lagna</span></div>`);
    return h.replace(lordM[0], lordM[0].replace('<dd>', `<dd data-br-ins="lord" data-g="${lord}" data-h="${lordH}">`)); }
  // the hero and the Lord row as the card counts them, the Lagna count beside each
  h = h.replace(/<div class="hnum" aria-hidden="true">\d+<\/div>/, `<div class="hnum" aria-hidden="true">${x}</div>`)
    .replace(/<div class="nm"><span lang="sa-Latn">[^<]*<\/span><span class="en">house \d+<\/span><\/div>/, `<div class="nm" data-br-ins="ref" data-ref="candra"><span lang="sa-Latn">${J.BHAVA_NAME[x]}</span><span class="en">${ord(x)} from Candra</span></div><div class="pos-sub">= house ${fz.h} from the Lagna, <span lang="sa-Latn">${J.BHAVA_NAME[fz.h]} bhāva</span></div>`)
    .replace(lordM[0], `<dt>Lord</dt><dd data-br-ins="lord" data-g="${lord}" data-h="${lordH}"><b>${lord}</b> in ${num(lordH)}<span class="t3">from Candra · ${c.houses.houseOf[lord]} from the Lagna</span>`);
  // what the shipped inspector counts from the Lagna (the Śrīpati madhya and span, the Related chips, the varga note) is
  // labelled so under Candra (the hero above counts from Candra)
  const lb = `Lagna <span lang="sa-Latn">bhāva</span> ${fz.h}`; let n = 0; const sub = (re, f) => { const h2 = h.replace(re, f); if (h2 !== h) n++; h = h2; };
  sub(/(<div class="pos-sub">madhya <span class="num ?">[^<]*<\/span> · )<span class="sa ?" lang="sa-Latn">Śrīpati<\/span>/, (m0, a) => `${a}${lb} (<span lang="sa-Latn">Śrīpati</span>)`);
  sub(/(<dt>Span<\/dt><dd>[\s\S]*?)(<\/dd>)/, (m0, a, b) => `${a}<span class="t3">${lb}</span>${b}`);
  sub(/(<h3>Related<span class="grow"><\/span><span class="h-note">)([^<]*)(<\/span>)/, (m0, a, b, d) => `${a}${b} · from the Lagna${d}`);
  sub(/In D9 and D10 the (\d+\w+) is counted from each chart's own lagna\./, (m0, a) => `In D9 and D10 the ${a} from the Lagna is counted from each chart's own lagna.`);
  if (n < 3) err(`instrument ${ID}: the bhāva inspector under Candra: only ${n} of its Lagna counts could be labelled`);
  return h;
}
function drawInspector() { const h = document.querySelector('[data-mount="brInspector"]'); if (h) h.innerHTML = inspectorHtml(); }

/* ---------------------------------------------------------------------------------------------
   SHIFT of X or Ref (cross-fade of layers, see above) and of the window. Window steps (keys, buttons, N, fits from a
   selection) are SHIFTs, 320 ms; drag and wheel stay SCRUB (deviation 7). A zoom about a point in view
   interpolates the span in log space about its fixed point; a far move follows the van Wijk–Nuij smooth zoom-and-pan
   path (ρ 1.4: out until both ends fit, across, then in), so every frame shares context with the one before; a retarget
   carries the window's current rate of change. Fixed-point zooms and pans take --ease-standard; a van Wijk path takes
   the gentler ease in animateWin, which keeps consecutive 60 Hz frames sharing more than half their span. Each row's
   rung and the envelopes are decided once for the whole path.
   --------------------------------------------------------------------------------------------- */
function applyFade() { const svg = host() && host().querySelector('svg.inst'); if (!svg || !st.fx) return; for (const g of svg.querySelectorAll('g.br-fade')) { const l = st.fx.layers[+g.dataset.layer]; if (l) g.setAttribute('opacity', r4(g.classList.contains('br-fade-t') ? textO(st.fx.layers, +g.dataset.layer) : l.o)); } }
/** The companions an X or Ref SHIFT changes (tree, inspector, rule line, hidden list) are rebuilt after its first frames:
    at the end of the SHIFT when the page is idle (a ?frame= strip rebuilds them at once, so each frame is audited whole). */
/** sync false: a render follows at once, whose audit runs T-EQ on the new drawing and the new tree (run here, it would
    compare the drawing before the step with the tree after it). */
function flushShift(sync = true) { if (!st.shiftDirty) return; st.shiftDirty = false; drawInspector(); drawTree({ sync }); updateRule(); srUpdate(); }
function endShift() { const tw = K.motion.active.get(`${ID}:shift`); if (tw) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(`${ID}:shift`); }
  st.fx = null; if (settled()) { flushShift(false); render({ cold: true, audit: true }); } else { render({}); idleAudit(); } }
function shiftTo(next) {
  const prev = stateOf(); Object.assign(st, next); const tgt = stateOf(); if (sameState(prev, tgt)) return;
  const live = st.fx ? st.fx.layers : [{ s: prev, o: 1 }]; let o0 = 0; const outs = [];
  for (const l of live) { if (sameState(l.s, tgt)) o0 = Math.max(o0, l.o); else if (l.o > 1e-3) outs.push({ s: l.s, o: l.o, o0: l.o, dir: 'out' }); }
  st.fx = { layers: [...outs, { s: tgt, o: o0, o0, dir: 'in' }] };
  const frame = K.motion.frame !== null; updateTitleRow(); st.shiftDirty = true;
  announce(`${shortLabel()}. ${next.ref ? `${sameRefSay().charAt(0).toUpperCase()}${sameRefSay().slice(1)}. ` : ''}${ariaLabel()}`);
  if (frame) flushShift(false);
  if (window.__perfRun) { render({}); return; } // the perf hook steps the fade itself (morph)
  if (K.motion.ms('REVEAL_IN') <= 0 && !frame) { endShift(); return; }
  if (!frame) { render({}); if (!st.ctx || !st.ctx.nDiff) { endShift(); return; } } // nothing to cross-fade: no animation
  const inMs = K.motion.ms('REVEAL_IN'), outMs = Math.max(1, K.motion.ms('REVEAL_OUT')); const exitE = tokenEase('exit');
  K.motion.run(`${ID}:shift`, 'REVEAL_IN', 0, 1, (v, p) => { if (!st.fx) return; const q = Math.max(0, p);
    for (const l of st.fx.layers) l.o = l.dir === 'in' ? l.o0 + (1 - l.o0) * Math.max(0, Math.min(1, v)) : l.o0 * (1 - exitE(Math.min(1, (q * inMs) / outMs)));
    if (q >= 1) { endShift(); return; }
    if (frame) render({ cold: true, audit: true }); else applyFade(); });
}
/** The X picker: with a period in focus, X changes and the period stays (compare one period across bhāvas); with no
    period in focus it sets the bhāva focus object (T1-02 linking), and the focus handler shifts the river. */
function setX(x) { if (x === st.x || !(x >= 1 && x <= 12)) return; const fz = K.bus.state.focus;
  if (fz && fz.kind === 'period') { shiftTo({ x }); return; }
  selectHouse(houseFocus(st.ref, x), 'xpicker'); }
/** Ref: X stays, so the card names the X-th from the other reference. A bhāva in focus follows the card: re-keyed to the
    house it now names before the SHIFT redraws the companions (inspector, tree), then announced (src 'ref': the SHIFT
    itself redraws, the handler leaves it be). */
function setRef(ref) { if (ref === st.ref) return; if (FORCED && ref === 'lagna') { announce(`Ref: ${forcedSay()}`); return; }
  const fz = K.bus.state.focus; const hk = !!fz && fz.kind === 'house'; if (hk) K.bus.state.focus = houseFocus(ref, st.x);
  shiftTo({ ref }); if (hk) K.bus.emit('focus', 'ref'); }
/** A SHIFT with no time to run (reduced motion) lands in one step, companions included: nothing is left for idle time. */
const settled = () => K.motion.frame !== null || K.motion.ms('SHIFT') <= 0;
function interpWin(from, to, e) {
  const [a0, b0] = from, [a1, b1] = to; const s0 = b0 - a0, s1 = b1 - a1;
  if (Math.abs(s1 - s0) < 1e-9 * s0) { const a = a0 + (a1 - a0) * e; return [a, a + s0]; }
  const s = s0 * Math.pow(s1 / s0, e); const A = (a1 * s0 - a0 * s1) / (s0 - s1); const r = (A - a0) / s0;
  return [A - r * s, A - r * s + s];
}
const RHO = 1.4;
/** van Wijk & Nuij (2003), optimal smooth zoom and pan: centre u and span w along the path parameter s ∈ [0, S]
    (S in their metric); returned as the window at e = s / S ∈ [0, 1]. */
function vwPath(from, to) {
  const c0 = (from[0] + from[1]) / 2, c1 = (to[0] + to[1]) / 2, w0 = from[1] - from[0], w1 = to[1] - to[0]; const u1 = Math.abs(c1 - c0), dir = c1 >= c0 ? 1 : -1; const r2 = RHO * RHO;
  if (u1 < 1e-9 * Math.max(w0, w1)) { const S = Math.abs(Math.log(w1 / w0)) / RHO; const k = w1 < w0 ? -1 : 1; return { S, at: (e) => { const w = w0 * Math.exp(k * RHO * S * e); return [c0 - w / 2, c0 + w / 2]; } }; }
  const b = (i) => (w1 * w1 - w0 * w0 + (i ? -1 : 1) * r2 * r2 * u1 * u1) / (2 * (i ? w1 : w0) * r2 * u1);
  const r = (i) => { const bi = b(i); return Math.log(-bi + Math.sqrt(bi * bi + 1)); };
  const r0 = r(0), r1 = r(1); const S = (r1 - r0) / RHO;
  return { S, at: (e) => { const s = S * e; const u = (w0 / r2) * (Math.cosh(r0) * Math.tanh(RHO * s + r0) - Math.sinh(r0)); const w = (w0 * Math.cosh(r0)) / Math.cosh(RHO * s + r0); const c = c0 + dir * u; return [c - w / 2, c + w / 2]; } };
}
/** The window's path for a SHIFT: about the zoom's fixed point when it lies in or near the view, a plain pan when the move
    is under half a span, else the van Wijk–Nuij path. */
function winPath(from, to) {
  const [a0, b0] = from, [a1, b1] = to; const s0 = b0 - a0, s1 = b1 - a1; const dc = Math.abs((a1 + b1) / 2 - (a0 + b0) / 2);
  if (Math.abs(s1 - s0) >= 1e-9 * s0) { const A = (a1 * s0 - a0 * s1) / (s0 - s1); const r = (A - a0) / s0; if (r >= -0.25 && r <= 1.25) return { kind: 'fix', at: (e) => interpWin(from, to, e) }; }
  else if (dc <= 0.5 * s0) return { kind: 'pan', at: (e) => interpWin(from, to, e) };
  const v = vwPath(from, to); return { kind: 'vw', S: v.S, at: v.at };
}
/** A SHIFT's rungs and envelopes, from 17 samples of its path: each row takes the lowest rung it meets (so whatever leaves
    goes at the first frame and whatever arrives comes at the last), the envelopes stay only if every sample draws them.
    The last sample is a cold decision (no hysteresis), so the final frame equals a cold render of the target. */
function freezeFor(path, to, W, cap) {
  const N = 16; const rung = [0, 1, 2].map((lvl) => { let m = cap ? RANK[cap.rung[lvl]] : 2;
    for (let k = 0; k <= N; k++) { const w = k === N ? to : path.at(k / N); m = Math.min(m, RANK[rungAt(lvl, w[0], w[1], W, k === N ? null : st.rung[lvl]).r]); } return RUNGS[m]; });
  let envOn = cap ? cap.envOn : true; for (let k = 0; k <= N && envOn; k++) { const w = k === N ? to : path.at(k / N); envOn = envOnAt(w[0], w[1], W); }
  return { rung, envOn };
}
const baseWin = () => st.winTo || [st.t0, st.t1];
function stopWin() { const tw = K.motion.active.get(`${ID}:win`); if (tw) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(`${ID}:win`); } st.winTo = null; st.wv = []; if (st.winFx) { st.winFx = null; st.rung = [null, null, null]; } }
/** The window's current rate of change (log span and centre per ms), from the last two frames of a running tween. */
function winRate() { const v = st.wv; if (v.length < 2) return null; const [a, b] = v.slice(-2); const dt = b.t - a.t; if (dt <= 0) return null; return { ls: (b.ls - a.ls) / dt, c: (b.c - a.c) / dt }; }
const hermite = (p, k) => k * (p * p * p - 2 * p * p + p) + (-2 * p * p * p + 3 * p * p); // h(0)=0, h(1)=1, h'(0)=k, h'(1)=0; monotone for 0 ≤ k ≤ 3
function animateWin(a, b) {
  const to = clampWin(a, b); const from = [st.t0, st.t1]; if (Math.abs(to[0] - from[0]) < 1e-9 && Math.abs(to[1] - from[1]) < 1e-9) { stopWin(); if (settled()) render({ cold: true, audit: true }); else { render({}); idleAudit(); } return false; }
  if (window.__perfRun) { stopWin(); [st.t0, st.t1] = to; render({ force: true }); return true; }
  if (K.motion.ms('SHIFT') <= 0) { stopWin(); [st.t0, st.t1] = to; render({ cold: true, audit: true }); reanchorCursor(); return true; }
  const path = winPath(from, to); const dur = K.motion.ms('SHIFT'); const running = K.motion.active.get(`${ID}:win`);
  // a retarget carries the current rate of change into the new curve (cubic Hermite): the rate, in log span and in spans of
  // centre per ms, projected on the new path's initial direction, so a second '+' never stalls
  const rate = running ? winRate() : null; let k = 0;
  if (rate) { const d0 = path.at(0), d1 = path.at(1e-4); const sp = d0[1] - d0[0]; const g = [(Math.log(d1[1] - d1[0]) - Math.log(sp)) / 1e-4, ((d1[0] + d1[1]) / 2 - (d0[0] + d0[1]) / 2) / 1e-4 / sp];
    const v = [rate.ls * dur, (rate.c * dur) / sp]; const gg = g[0] * g[0] + g[1] * g[1]; k = gg > 1e-12 ? Math.max(0, Math.min(3, (v[0] * g[0] + v[1] * g[1]) / gg)) : 0; }
  const cap = running && st.winFx ? st.winFx : null; // a retarget never brings back what the running SHIFT took away
  const tw0 = running; if (tw0) { tw0.cancelled = true; if (tw0.raf) cancelAnimationFrame(tw0.raf); K.motion.active.delete(`${ID}:win`); }
  st.winFx = freezeFor(path, to, fieldW(), cap); st.winTo = to; st.wv = []; const frame = K.motion.frame !== null;
  // a van Wijk path runs at near-constant speed in its metric: on it the window pans at most 1/ρ of its span per unit of
  // s, so with N = 19 frames (60 Hz, 320 ms) a frame moves at most S(1 + ea)/(ρN) spans; a gentle ease (slope 1 − ea at the
  // ends, 1 + ea mid-path) is taken only as far as keeps that under 0.45 of a span (consecutive frames share > 50 %, with
  // the measured margin: the far pan birth to 2106 at one month, S 11.5, keeps 53.5 % at 60 Hz)
  const ea = path.kind === 'vw' ? Math.max(0, Math.min(0.6, (0.45 * 19 * RHO) / path.S - 1)) : 0; const vwE = (p) => p - (ea / (2 * Math.PI)) * Math.sin(2 * Math.PI * p);
  K.motion.run(`${ID}:win`, 'SHIFT', 0, 1, (v, p) => { const q = Math.max(0, p); const e = rate ? hermite(Math.min(1, q), k) : path.kind === 'vw' ? vwE(Math.min(1, q)) : v; const w = q >= 1 ? to : path.at(Math.max(0, Math.min(1, e)));
    st.t0 = w[0]; st.t1 = w[1]; st.wv.push({ t: performance.now(), ls: Math.log(w[1] - w[0]), c: (w[0] + w[1]) / 2 }); if (st.wv.length > 3) st.wv.shift();
    if (q >= 1) { st.winTo = null; st.wv = []; st.winFx = null; st.rung = [null, null, null]; if (frame) render({ cold: true, audit: true }); else { render({}); idleAudit(); } reanchorCursor(); } else render(frame ? { cold: true, audit: true } : {}); });
  return true;
}
/** Minimal pan that brings p into view with a 4 % margin (stepping through siblings), or null when it is in view. */
function visibleTarget(p) { const [a, b] = baseWin(); const span = b - a; const m = 0.04 * span; if (p.s >= a && p.e <= b) return null;
  if (p.e - p.s > span - 2 * m) { if (p.s < b && p.e > a) return null; return [p.s - m, p.s - m + span]; }
  return p.s < a ? [p.s - m, p.s - m + span] : [p.e + m - span, p.e + m]; }
const fieldW = () => (host() ? host().clientWidth : 1072) - G.x0;
/** A period selected from outside the river (tree, inspector, view bar) is made legible: fitted when it is wider than
    the view (never a slice of it), else ≥ 24 px wide and in view. */
function legibleTarget(p) {
  const [a, b] = baseWin(); const span = b - a; const W = fieldW(); const w = ((p.e - p.s) * W) / span; const inView = p.s >= a && p.e <= b;
  if (w >= 24 && inView) return null;
  if (p.e - p.s >= 0.96 * span) { const m = 0.02 * (p.e - p.s); return [p.s - m, p.e + m]; }
  if (w >= 24) return visibleTarget(p);
  const par = p.parent ? RB[p.parent] : null; if (par) { const m = 0.02 * (par.e - par.s); const s2 = par.e - par.s + 2 * m; if (((p.e - p.s) * W) / s2 >= 24) return [par.s - m, par.e + m]; }
  const s3 = ((p.e - p.s) * W) / 40; const cm = (p.s + p.e) / 2; return [cm - s3 / 2, cm + s3 / 2];
}
/** Where a key takes the window: a period on a row below resolution (the midline) or narrower than the 3 px ring is first
    made legible (its parent fitted, as a selection does); else only panned into view. */
function keyTarget(p) { const [a, b] = baseWin(); const W = fieldW(); const prev = st.winFx ? st.winFx.rung[p.lvl] : st.rung[p.lvl]; const q = rungAt(p.lvl, a, b, W, prev);
  const w = ((Math.min(p.e, b) - Math.max(p.s, a)) * W) / (b - a);
  if (q.r === 'mid') { const t = legibleTarget(p); if (t) return t; const par = p.parent ? RB[p.parent] : p; const m = 0.02 * (par.e - par.s); return [par.s - m, par.e + m]; }
  if (w < 3) return legibleTarget(p); return visibleTarget(p); }
function zoomTarget(factor, tAnchor) { const [a0, b0] = baseWin(); const span = b0 - a0; const a = tAnchor ?? (a0 + b0) / 2; const r = (a - a0) / span; const ns = Math.min(T_MAX - T_MIN, Math.max(MIN_SPAN, span * factor)); const s = a - r * ns; return [s, s + ns]; }
function scrub() { stopWin(); st.scrubbed = true; K.motion.scrub(`${ID}:scrub`, () => render({ force: !!window.__perfRun })); idleAudit(); }
const periodSay = (p) => `${LV_IAST[p.lvl]} ${GR[p.key].en} (${pathKeys(p.id)}), ${zDate(p.s)} to ${zDate(p.e)}: ${p.e <= BIRTH ? 'before birth, no link' : say(LK().lords[p.key], st.x)}`;
/** A key moves the cursor (st.cur) and announces it (st.said): the audit holds the two equal. */
function moveCursor(id) { const p = RB[id]; st.cur = id; st.said = id; st.kbd = stackFocused() || st.kbd; const tgt = keyTarget(p); if (tgt) animateWin(...tgt); else render({}); announce(periodSay(p)); }
function boundary(dir) {
  const lvl = st.cur ? RB[st.cur].lvl : 2; const ti = K.bus.instantJd(); const p = atJd(lvl, ti); if (!p) return; let t;
  if (dir > 0) t = p.e; else t = ti - p.s > 1e-9 ? p.s : (R[lvl][p.i - 1] || p).s;
  if (t < T_MIN || t >= T_MAX) { announce(`Boundary: no ${LV[lvl]} boundary ${dir > 0 ? 'after' : 'before'} this one`); return; } K.bus.setInstant(t, 'key');
}
/** Zoom ×2 about the view instant; at either limit the key is refused and says so (the Zoom keys show it disabled). */
function zoomBy(factor) { const [a, b] = baseWin(); const span = b - a;
  if (factor < 1 && span <= MIN_SPAN + 1e-6) { announce('Zoom: already at the closest view, one month'); return; }
  if (factor > 1 && span >= T_MAX - T_MIN - 1e-6) { announce('Zoom: the whole 120-year cycle is already in view'); return; }
  const ti = K.bus.instantJd(); const tgt = zoomTarget(factor, ti >= a && ti <= b ? ti : undefined); animateWin(...tgt); const w = clampWin(...tgt); announce(`Zoom: ${ym(w[0])} to ${ym(w[1])}`); }
/** Keys. In the river they move the cursor (ring) and Enter selects; from the view bar (src 'bar'), Sibling and Level
    move the selection itself, as in the shipped Daśā view, in both modes. */
function act(k, src) {
  if (src === 'bar' && /^Arrow/.test(k)) { const id = focusPid() || st.cur; const cur = id ? RB[id] : null; if (!cur) return true; let q = null;
    if (k === 'ArrowLeft' || k === 'ArrowRight') q = R[cur.lvl][cur.i + (k === 'ArrowLeft' ? -1 : 1)]; else if (k === 'ArrowUp') q = cur.parent ? RB[cur.parent] : null;
    else { const ti = K.bus.instantJd(); q = cur.kids.length ? cur.kids.map((x) => RB[x]).find((r) => r.s <= ti && ti < r.e) || RB[cur.kids[0]] : null; }
    if (q) { st.cur = q.id; st.said = q.id; K.bus.select({ kind: 'period', path: [q.id] }, 'bar'); announce(periodSay(q)); } return true; }
  const cur = st.cur ? RB[st.cur] : null;
  if (k === 'ArrowLeft' || k === 'ArrowRight') { if (!cur) return; const q = R[cur.lvl][cur.i + (k === 'ArrowLeft' ? -1 : 1)]; if (q) moveCursor(q.id); }
  else if (k === 'ArrowUp') { if (cur && cur.parent) moveCursor(cur.parent); }
  else if (k === 'ArrowDown') { if (!cur || !cur.kids.length) return; const ti = K.bus.instantJd(); const kid = cur.kids.map((x) => RB[x]).find((q) => q.s <= ti && ti < q.e) || RB[cur.kids[0]]; moveCursor(kid.id); }
  else if (k === 'Enter' || k === ' ') { if (cur) { st.said = cur.id; K.bus.select({ kind: 'period', path: [cur.id] }, 'river'); } }
  else if (k === '[' || k === ']') boundary(k === ']' ? 1 : -1);
  else if (k === '+' || k === '=') zoomBy(0.5);
  else if (k === '-' || k === '−' || k === '_') zoomBy(2);
  else if (k === 'n' || k === 'N') { K.bus.setInstant('now', 'key'); }
  else if (k === 'a' || k === 'A') stackKey(k === 'A' ? -1 : 1);
  else if (k === 'Escape') { K.bus.select(null, 'river'); }
  else return false;
  return true;
}

/* ---------------------------------------------------------------------------------------------
   Control row: the X picker (a select-only combobox with a listbox, styled as the header's dropdown chip), Ref and
   Lanes radiogroups (roving tabindex); the labels sit outside every control
   --------------------------------------------------------------------------------------------- */
const xBtnInner = () => `<b class="num">${st.x}</b><span lang="sa-Latn">${J.BHAVA_NAME[st.x]}</span>${J.ico('chevd', 's12')}`;
const xItem = (x) => `<b class="num">${x}</b><span lang="sa-Latn">${J.BHAVA_NAME[x]}</span><span class="t3 sg">${sgH(BR.links[st.ref][String(x)].sign)}</span>`;
function updateTitleRow() {
  const b = document.querySelector('.br-xbtn'); if (b) b.innerHTML = xBtnInner();
  document.querySelectorAll('.br-xlist [role="option"]').forEach((li) => { li.setAttribute('aria-selected', String(+li.dataset.x === st.x)); li.innerHTML = xItem(+li.dataset.x); li.title = `Bhāva ${li.dataset.x}, ${J.BHAVA_NAME[+li.dataset.x]}: ${GLOSS(+li.dataset.x)} · ${SIGNS[BR.links[st.ref][li.dataset.x].sign].iast} from ${refName(st.ref)}`; });
  document.querySelectorAll('[aria-label="Reference"] button').forEach((x) => { const on = x.dataset.v === st.ref; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; });
}
function setActive(x) { st.act = Math.max(1, Math.min(12, x)); const b = document.querySelector('.br-xbtn'); document.querySelectorAll('.br-xlist [role="option"]').forEach((li) => li.classList.toggle('xa', +li.dataset.x === st.act));
  if (b) b.setAttribute('aria-activedescendant', `br-x-${st.act}`); const li = document.getElementById(`br-x-${st.act}`); if (li) li.scrollIntoView({ block: 'nearest' }); }
function toggleMenu(open = !st.menu, act0) {
  st.menu = open; const ul = document.querySelector('.br-xlist'); const b = document.querySelector('.br-xbtn'); if (!ul || !b) return;
  ul.hidden = !open; b.setAttribute('aria-expanded', String(open));
  if (open) { const r = b.getBoundingClientRect(); ul.style.left = `${Math.round(r.left)}px`; ul.style.top = `${Math.round(r.bottom + 4)}px`; setActive(act0 ?? st.x); }
  else { b.removeAttribute('aria-activedescendant'); st.act = null; ul.querySelectorAll('.xa').forEach((li) => li.classList.remove('xa')); }
}
function typeAhead(d) { const now = performance.now(); st.typed = now - st.typedT < 700 ? st.typed + d : d; st.typedT = now; let n = +st.typed; if (!(n >= 1 && n <= 12)) { st.typed = d; n = +d; } if (n >= 1 && n <= 12) { if (!st.menu) toggleMenu(true, n); else setActive(n); } }
function xKeys(e) {
  const k = e.key; const open = st.menu;
  if (/^[0-9]$/.test(k)) { typeAhead(k); return true; }
  if (!open) { if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') { toggleMenu(true); return true; } if (k === 'Home') { toggleMenu(true, 1); return true; } if (k === 'End') { toggleMenu(true, 12); return true; } return false; }
  if (k === 'ArrowDown') setActive(st.act + 1); else if (k === 'ArrowUp' && e.altKey) { const x = st.act; toggleMenu(false); setX(x); }
  else if (k === 'ArrowUp') setActive(st.act - 1); else if (k === 'Home' || k === 'PageUp') setActive(1); else if (k === 'End' || k === 'PageDown') setActive(12);
  else if (k === 'Enter' || k === ' ') { const x = st.act; toggleMenu(false); setX(x); }
  else if (k === 'Escape') toggleMenu(false);
  else if (k === 'Tab') { const x = st.act; toggleMenu(false); setX(x); return false; } // APG select-only: Tab commits the active option and moves on
  else return false;
  return true;
}
function rovingRadios(root) {
  const SEGS = '.br-ctl .seg[role="radiogroup"], .viewbar .seg[role="radiogroup"], .icard .ic-h .seg[role="radiogroup"]';
  const groups = () => root.querySelectorAll(SEGS);
  groups().forEach((g) => { g.querySelectorAll('button').forEach((x) => { x.tabIndex = x.getAttribute('aria-checked') === 'true' ? 0 : -1; }); });
  root.addEventListener('keydown', (e) => { const b = e.target.closest && e.target.closest(SEGS.split(', ').map((q) => `${q} button`).join(', ')); if (!b) return; const k = e.key; const d = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 0; if (!d) return;
    const bs = [...b.parentNode.querySelectorAll('button:not([aria-disabled="true"])')]; if (bs.length < 2) { e.preventDefault(); return; } const nx = bs[(bs.indexOf(b) + d + bs.length) % bs.length]; e.preventDefault(); nx.focus(); nx.click(); });
}

/* ---------------------------------------------------------------------------------------------
   Hover REVEAL of a period (river ⇄ tree), opacity only (CSS carries --dur-fast / --dur-quick). In the river: the band
   repainted in the period's own tone (so the reveal reads over the caution wash), --accent-wash over it unless the period
   is the selection (its own wash already marks it), and a 1 px --accent-line frame round band, body and rail. In the
   tree: the period's row, else its nearest rendered ancestor, marked as containing it.
   --------------------------------------------------------------------------------------------- */
function updateReveal() {
  const rv = K.bus.state.reveal; const id = rv && rv.kind === 'period' && RB[rv.path[0]] ? rv.path[0] : null;
  document.querySelectorAll('.br-tree .trow.rv').forEach((e) => { e.classList.remove('rv', 'rv-in'); if (e.dataset.rvT !== undefined) { e.title = e.dataset.rvT; delete e.dataset.rvT; } });
  if (id) for (const k of chainOf(id).reverse()) { const row = document.querySelector(`.br-tree .trow[data-path="${k}"]`); if (!row) continue; row.classList.add('rv');
    if (k !== id) { row.classList.add('rv-in'); row.dataset.rvT = row.title; row.title = `Contains the ${LV[RB[id].lvl]} under the pointer: ${pathKeys(id)}`; } break; }
  const el = host(); const svg = el && el.querySelector('svg.inst'); const ctx = st.ctx; if (!svg || !ctx) return;
  const A = svg.querySelector('.br-rv-a'), B = svg.querySelector('.br-rv-b'), C = svg.querySelector('.br-rv-c'); const f = ctx.f;
  if (C) { const on = !!st.cardHover && !!ctx.cardTop; if (on) { const r = C.querySelector('rect'); r.setAttribute('x', -4); r.setAttribute('y', 0); r.setAttribute('width', G.keyX - 12 + 4); r.setAttribute('height', ctx.cardTop - 2); } C.classList.toggle('on', on); }
  const p = id && RB[id];
  if (!A || !B || !p || p.e <= st.t0 || p.s >= st.t1 || ctx.rung[p.lvl] === 'mid') { if (A) A.classList.remove('on'); if (B) B.classList.remove('on'); return; }
  const xa = f.x(Math.max(p.s, st.t0)), xe = f.x(Math.min(p.e, st.t1)); const w = Math.max(2, xe - xa); const x0 = (xa + xe) / 2 - w / 2, x1 = x0 + w; const y0 = G.rows[p.lvl], h = G.LB + G.PZ + G.RG + G.RH;
  const u = A.querySelector('.br-rv-u'), wr = A.querySelector('.br-rv-w'); u.setAttribute('class', `br-rv-u ${p.i % 2 ? 'seg-b' : 'seg-a'}`);
  for (const r of [u, wr]) { r.setAttribute('x', x0); r.setAttribute('width', w); r.setAttribute('y', y0); r.setAttribute('height', G.LB); }
  A.classList.toggle('on', ctx.sel !== p.id);
  B.querySelector('.br-rv-f').setAttribute('d', `M${x0} ${y0}H${x1}V${y0 + h}H${x0}Z${w > 2 ? `M${x0 + 1} ${y0 + 1}V${y0 + h - 1}H${x1 - 1}V${y0 + 1}Z` : ''}`); B.classList.add('on');
}
function hitPeriod(lx, ly) { if (!st.S || !st.ctx) return null; const f = st.S.frames.time; if (lx < G.x0 || lx > G.x0 + f.W) return null; const lvl = G.rows.findIndex((y) => ly >= y && ly < y + 38); if (lvl < 0 || st.ctx.rung[lvl] === 'mid') return null; return atJd(lvl, f.inv(lx)); }
const onCard = (lx, ly) => !!st.ctx && lx >= 0 && lx < G.keyX - 4 && ly >= 0 && ly <= st.ctx.cardTop;
/** The stack row's pointer ("next 2044-10 ›"): its 24 px box, in the drawing's coordinates. */
const onStk = (lx, ly) => { const p = st.ctx && st.ctx.stkPtr; return p && lx >= p.box[0] && lx <= p.box[2] && ly >= p.box[1] && ly <= p.box[3] ? p : null; };

/* ---------------------------------------------------------------------------------------------
   Wiring. The card's body (control row, the drawing's host, the live region) is rebuilt after a collapse empties it, so
   its listeners are bound by wireBody on every rebuild; page-wide delegation (segments, X list, tree, bus) by wirePage once.
   Keys, pointer (drag = SCRUB pan, wheel = SCRUB zoom / pan, click selects), focus ring.
   --------------------------------------------------------------------------------------------- */
function wireBody(b) {
  const el = b.querySelector('.br-main');
  el.addEventListener('keydown', (e) => { if (st.mode !== 'bhava' || !e.target.closest('.br-stack')) return; if (act(e.key)) { e.preventDefault(); e.stopPropagation(); } });
  // keyboard focus (Tab, or focus moved by a key) shows the ring; focus that a pointer press just gave does not
  // the cursor is put on what is drawn first (the deepest row drawn, at the view instant), so the ring stands on a period
  el.addEventListener('focusin', (e) => { const w = e.target.closest && e.target.closest('.br-stack'); if (!w || performance.now() - st.ptrT < 400) return; st.kbd = true;
    if (st.ctx && !drawable(st.ctx, st.cur)) { st.cur = null; reanchorCursor(); } else render({}); if (st.cur) { st.said = st.cur; announce(periodSay(RB[st.cur])); } });
  el.addEventListener('focusout', () => { setTimeout(() => { if (!el.contains(document.activeElement) && st.kbd) { st.kbd = false; render({}); } }, 0); });
  el.addEventListener('wheel', (e) => { if (st.mode !== 'bhava' || !st.S) return; e.preventDefault(); stopWin(); const f = st.S.frames.time; const r = el.getBoundingClientRect(); const x = e.clientX - r.left;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { const dt = (e.deltaX * (st.t1 - st.t0)) / f.W; setWin(st.t0 + dt, st.t1 + dt); }
    else { const [a, z] = zoomTarget(Math.pow(2, e.deltaY / 240), x >= G.x0 ? f.inv(x) : undefined); setWin(a, z); } scrub(); }, { passive: false });
  el.addEventListener('pointerdown', (e) => { st.ptrT = performance.now(); if (st.mode !== 'bhava' || e.button !== 0 || !st.S) return; stopWin(); const r = el.getBoundingClientRect(); st.drag = { x0: e.clientX, t0: st.t0, t1: st.t1, moved: false, lx: e.clientX - r.left, ly: e.clientY - r.top }; try { el.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer (the self-test) has no capture */ } });
  el.addEventListener('pointermove', (e) => { const d = st.drag; if (!d) { if (st.mode !== 'bhava') return; const r = el.getBoundingClientRect(); const lx = e.clientX - r.left, ly = e.clientY - r.top;
      // the card's top block selects bhāva X: a pointer over it gets the pointer cursor, the reveal wash and a title
      const card = onCard(lx, ly); const sk = card ? null : onStk(lx, ly); const w = stackEl(); if (card !== !!st.cardHover) { st.cardHover = card; updateReveal(); } if (w) w.style.cursor = card || sk ? 'pointer' : '';
      const p = card || sk ? null : hitPeriod(lx, ly); K.bus.reveal(p ? { kind: 'period', path: [p.id] } : null, 'river');
      if (w) { const t = card ? `Select bhāva ${st.x}, ${J.BHAVA_NAME[st.x]}` : sk ? `Go to the ${sk.dir > 0 ? 'next' : 'last'} period linked to ${st.x} at every level (${zDate(sk.sp[0])})` : p ? segTitle(p) : ''; if (w.title !== t) w.title = t; } return; }
    const dx = e.clientX - d.x0; if (!d.moved && Math.abs(dx) < 3) return; d.moved = true;
    const dt = (-dx * (d.t1 - d.t0)) / st.S.frames.time.W; setWin(d.t0 + dt, d.t1 + dt); scrub(); });
  el.addEventListener('pointerleave', () => { if (st.drag) return; K.bus.reveal(null, 'river'); if (st.cardHover) { st.cardHover = false; const w = stackEl(); if (w) w.style.cursor = ''; updateReveal(); } });
  el.addEventListener('pointerup', () => { const d = st.drag; st.drag = null; if (!d || d.moved || !st.S) return;
    if (onCard(d.lx, d.ly)) { selectHouse(houseFocus(), 'click'); return; }
    const sk = onStk(d.lx, d.ly); if (sk) { stackGo(sk.sp); return; }
    const p = hitPeriod(d.lx, d.ly); if (!p) return; st.cur = p.id; st.said = null; st.kbd = false; K.bus.select({ kind: 'period', path: [p.id] }, 'river'); });
  // the X picker: a press in the list keeps focus on the combobox (APG select-only), so the click lands on the option
  const xb = b.querySelector('.br-xbtn'); xb.addEventListener('keydown', (e) => { if (xKeys(e)) { e.preventDefault(); e.stopPropagation(); } });
  const xl = b.querySelector('.br-xlist'); xl.addEventListener('pointerdown', (e) => { e.preventDefault(); }); xl.addEventListener('mousedown', (e) => { e.preventDefault(); });
  const xw = b.querySelector('.br-x'); xw.addEventListener('focusout', (e) => { if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.br-x')) return; setTimeout(() => { if (st.menu && !xw.contains(document.activeElement)) toggleMenu(false); }, 0); });
}
function wirePage(root) {
  root.addEventListener('pointerover', (e) => { const row = e.target.closest && e.target.closest('.br-tree .trow[data-path]'); if (row) K.bus.reveal({ kind: 'period', path: [row.dataset.path] }, 'tree'); });
  // the treegrid: roving tabindex, ↑ ↓ rows, → expand / first child, ← collapse / parent, Home End (Enter, Space select: kit;
  // on the selected MD or AD row they open or close it)
  const tree = document.querySelector('.br-tree .tree-scroll');
  tree.addEventListener('focusin', (e) => { const row = e.target.closest('.trow[data-path]'); if (!row) return; st.treeKey = row.dataset.path; tree.querySelectorAll('.trow[tabindex="0"]').forEach((r) => { if (r !== row) r.tabIndex = -1; }); row.tabIndex = 0; });
  tree.addEventListener('keydown', (e) => { const row = e.target.closest('.trow[data-path]'); if (!row) return; const rows = [...tree.querySelectorAll('.trow[data-path]')]; const i = rows.indexOf(row); const id = row.dataset.path; const lvl = id.split('.').length - 1;
    const go = (r) => { if (!r) return; st.treeKey = r.dataset.path; r.tabIndex = 0; row.tabIndex = -1; r.focus(); const pins = [...tree.querySelectorAll('.trow.h, .trow.pin1, .trow.pin2')].reduce((s, q) => s + q.offsetHeight, 0); const top = r.offsetTop - tree.scrollTop; if (!r.classList.contains('pin') && (top < pins || top + r.offsetHeight > tree.clientHeight)) tree.scrollTop = r.offsetTop - pins; };
    const k = e.key; let used = true;
    if (k === 'ArrowDown') go(rows[i + 1]); else if (k === 'ArrowUp') go(rows[i - 1]); else if (k === 'Home') go(rows[0]); else if (k === 'End') go(rows[rows.length - 1]);
    else if (k === 'ArrowRight') { if (lvl < 2 && row.getAttribute('aria-expanded') === 'false') { const op = treeOpenOf(); st.treeOpen = lvl === 0 ? { md: id, ad: null } : { md: op.md, ad: id }; st.treeKey = id; drawTree(); } else if (lvl < 2) go(rows[i + 1]); }
    else if (k === 'ArrowLeft') { if (lvl < 2 && row.getAttribute('aria-expanded') === 'true') { const op = treeOpenOf(); st.treeOpen = lvl === 0 ? { md: null, ad: null } : { md: op.md, ad: null }; st.treeKey = id; drawTree(); } else if (lvl > 0) go(tree.querySelector(`.trow[data-path="${id.slice(0, id.lastIndexOf('.'))}"]`)); }
    // Enter or Space on the selected Mahādaśā or Antardaśā row opens or closes it (selecting it opened it); elsewhere they select (kit)
    else if ((k === 'Enter' || k === ' ') && lvl < 2 && focusPid() === id) { const op = treeOpenOf(); const open = row.getAttribute('aria-expanded') === 'true';
      st.treeOpen = open ? (lvl === 0 ? { md: null, ad: null } : { md: op.md, ad: null }) : lvl === 0 ? { md: id, ad: null } : { md: op.md, ad: id }; st.treeKey = id; drawTree(); }
    else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); } });
  rovingRadios(root);
  root.addEventListener('click', (e) => {
    const sb = e.target.closest('.seg button'); if (sb) { const grp = sb.closest('.seg').getAttribute('aria-label');
      if (grp === 'Lanes') setMode(sb.dataset.v);
      else if (grp === 'Reference') setRef(sb.dataset.v);
      else if (grp === 'Daśā system' && sb.getAttribute('aria-disabled') === 'true') announce(sysSay(sb.textContent));
      return; }
    if (e.target.closest('.br-xbtn')) { toggleMenu(); return; }
    const li = e.target.closest('.br-xlist [role="option"]'); if (li) { toggleMenu(false); document.querySelector('.br-xbtn').focus(); setX(+li.dataset.x); return; }
    if (st.menu && !e.target.closest('.br-x')) toggleMenu(false);
    const kb = e.target.closest('.br-k'); const btn = e.target.closest('.br-act');
    if (kb || btn) { const key = kb ? kb.dataset.k : btn.dataset.k; const map = { '←': 'ArrowLeft', '→': 'ArrowRight', '↑': 'ArrowUp', '↓': 'ArrowDown', '−': '-' }; act(map[key] || key, 'bar'); }
  });
  K.bus.on((type, state, src) => {
    if (type === 'reveal') { updateReveal(); return; }
    if (type === 'focus') { if (src === 'ref') return; // setRef: the Ref SHIFT redraws the companions with the re-keyed focus
      let fz = state.focus; let shifted = false; st.treeOpen = null;
      // a bhāva focus is counted as the card counts it: one from elsewhere (a chart's house, h only) takes this reference's X
      // (in Periods, where no river is drawn, X follows it unseen, so the river opens on the selected bhāva)
      if (fz && fz.kind === 'house') { const x = fz.ref === st.ref && fz.x ? fz.x : xForHouse(fz.h); if (x && (fz.ref !== st.ref || fz.x !== x)) { fz = state.focus = houseFocus(st.ref, x); }
        if (x && x !== st.x) { if (st.mode === 'bhava') { shiftTo({ x }); shifted = true; } else st.x = x; } }
      if (fz && fz.kind === 'period' && RB[fz.path[0]]) { const p = RB[fz.path[0]]; if (st.cur !== p.id) { st.cur = p.id; st.said = null; } st.treeKey = p.id;
        const tgt = src === 'river' || src === 'restore' || st.mode !== 'bhava' ? null : legibleTarget(p); if (tgt) { st.shiftDirty = false; drawInspector(); drawTree(); animateWin(...tgt); st.said = p.id; announce(periodSay(p)); return; } }
      // the companions first: the cold render's audits (echo, T-EQ) read the tree and the inspector of this focus
      if (!shifted || K.motion.frame !== null) { st.shiftDirty = false; drawInspector(); drawTree(); } if (!shifted) render({ audit: true, cold: true }); }
    else if (type === 'instant') { if (st.mode !== 'bhava') { render({}); srUpdate(); idleAudit(); updateTitleRow(); return; } // the lanes follow the view instant; audits when idle
      const ti = K.bus.instantJd(); const [a, b] = baseWin(); if (ti < a || ti > b) { const span = b - a; animateWin(ti - span / 2, ti + span / 2); } else if (settled()) render({ cold: true, audit: true }); else { render({}); idleAudit(); } updateTitleRow(); }
  });
}
const xForHouse = (h, ref = st.ref) => { for (let x = 1; x <= 12; x++) if (BR.links[ref][String(x)].houseFromLagna === h) return x; return null; };
const sysSay = (t) => `${t.trim()}: not available on this page, which shows Viṃśottarī`;
/** Periods ⇄ Bhāva in the card's header: Periods is the shipped lanes (no control row, the lanes' own rule); Bhāva adds
    the control row and the river, with its rule line, in the same card. */
function setMode(m) { if (m === st.mode || (m !== 'bhava' && m !== 'periods')) return; st.mode = m; st.S = null; st.P = null; st.ctx = null; stopWin(); const riv = m === 'bhava';
  const cd = document.querySelector(`.icard[data-inst="${ID}"]`); if (cd) { cd.classList.toggle('br-per', !riv); cd.querySelectorAll('.ic-h .seg[aria-label="Lanes"] button').forEach((x) => { const on = x.dataset.v === m; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; }); }
  const ctl = document.querySelector('.br-ctl'); if (ctl) ctl.hidden = !riv; const el = host(); if (el) el.innerHTML = '';
  st.ctlKey = ''; st.shiftDirty = false; setHooks(); drawInspector(); drawTree({ sync: false }); render({ audit: true, cold: true }); K.audit.page(document.getElementById('root')); }

/* ---------------------------------------------------------------------------------------------
   Page: the shipped Daśā canvas rhythm (8 px between the lanes card and the tree). One instrument card (K.card) is the
   lanes panel in both segments: title Viṃśottarī, the shipped fact line as its caption, Periods · Bhāva in its controls
   (Periods first, R11), collapse and Copy as text (I1, I6); the treegrid below it is the traditional companion (I1),
   the inspector docked. The view bar keeps the shipped system switch, Sibling, Level and Now (I5: no Instant chip).
   --------------------------------------------------------------------------------------------- */
const seg2 = (label, items, cur) => { let i = 0; return J.seg(label, items.map(([v, t]) => [v, t]), cur).replace(/<button role="radio"/g, () => { const it = items[i++]; return `<button role="radio" data-v="${it[0]}"${it[2] ? ` title="${esc(it[2])}"` : ''}${it[3] ? ' aria-disabled="true"' : ''}`; }); };
/** The tree's designed width (I1, T-TRAD): at the compact tier the Bhāva columns at their minimum (first column 132 px),
    which is also what the row keeps when the card is collapsed. */
// the shipped grid's probe (shippedAudit): a 0-wide row outside #root, styled by jyotish.css alone, never seen
if (!document.getElementById('br-shipped-trow')) document.body.insertAdjacentHTML('beforeend', '<div id="br-shipped-trow" class="trow" aria-hidden="true" style="position:absolute;left:0;top:0;width:0;height:0;padding:0;border:0;overflow:hidden;visibility:hidden"></div>');
const TREE_MIN = 920; // the shipped 1280 columns (Age at start 88: 802 px) + nine 10 px gaps + the rows' 2 × 14 px padding
/** One 24 px button per direction (I6), its key cap a hint inside it (never a target of its own). */
const actBtn = (k, label, title) => `<button class="br-k" data-k="${k}" aria-label="${esc(label)}" title="${esc(title)}"><kbd aria-hidden="true">${k === '-' ? '−' : k}</kbd></button>`;
function ctlHtml() {
  const xs = Array.from({ length: 12 }, (_, k) => k + 1).map((x) => `<li role="option" id="br-x-${x}" data-x="${x}" aria-selected="${x === st.x}">${xItem(x)}</li>`).join('');
  const leg = `<span class="br-leg" role="note" data-role="legend"><span class="lg" data-leg="solid"><i class="sw sw-solid" aria-hidden="true"></i><span class="t"></span></span><span class="lg" data-leg="tint"><i class="sw sw-tint" aria-hidden="true"></i><span class="t"></span></span><span class="lg" data-leg="rail"><i class="sw sw-rail" aria-hidden="true"></i><span class="t"></span></span></span>`;
  const refT = FORCED ? `${FORCED.message} (${FORCED.source}): X is counted from Candra` : 'Count X from the Lagna';
  return `<div class="br-ctl"${st.mode === 'bhava' ? '' : ' hidden'}>
      <span class="br-grp"><span class="br-lbl" aria-hidden="true">Ref</span>${seg2('Reference', [['lagna', 'Lagna', refT, !!FORCED], ['candra', 'Candra', FORCED ? `X is counted from the Moon: ${FORCED.message}` : `Count X from the Moon: ${sameRefSay()}`]], st.ref)}</span>
      <span class="br-grp br-x"><span class="br-lbl" aria-hidden="true">X</span><button class="chip br-xbtn" role="combobox" aria-haspopup="listbox" aria-expanded="${st.menu}" aria-controls="br-xlist" aria-label="Bhāva X" title="Bhāva X, counted from the reference">${xBtnInner()}</button><ul class="br-xlist" id="br-xlist" role="listbox" aria-label="Bhāva"${st.menu ? '' : ' hidden'}>${xs}</ul></span>
      <span class="grow"></span>${leg}
      <span class="vdiv"></span>
      <span class="br-grp br-acts" role="group" aria-label="Boundary"><span class="br-lbl" aria-hidden="true">Boundary</span>${actBtn('[', 'Previous boundary', 'View instant to the previous boundary of the level in focus (key [)')}${actBtn(']', 'Next boundary', 'View instant to the next boundary of the level in focus (key ])')}</span>
      <span class="br-grp br-acts br-zoom" role="group" aria-label="Zoom"><span class="br-lbl" aria-hidden="true">Zoom</span>${actBtn('+', 'Zoom in', 'Zoom in ×2 about the view instant (key +; the wheel zooms at the pointer)')}${actBtn('-', 'Zoom out', 'Zoom out ×2 about the view instant (key −; the wheel zooms at the pointer)')}</span></div>`;
}
/** The card body, built on the first mount and again after a collapse empties it. */
function ensureBody(el) {
  if (el.querySelector(':scope > .br-main')) return;
  el.innerHTML = `${ctlHtml()}<div class="br-main"></div><div class="sr-only" id="br-live" aria-live="polite" aria-atomic="true"></div>`;
  st.S = null; st.P = null; st.ctx = null; st.ctlKey = ''; st.fitKey = ''; if (st.ctlRO) { st.ctlRO.disconnect(); st.ctlRO = null; } wireBody(el); if (document.documentElement.dataset.ready === '1') { updateTitleRow(); if (st.menu) toggleMenu(true); }
}
/** The shipped Daśā head (screens.js, the lanes panel's dx-head) as the card's head, in both segments: the title in the
    display face at the shipped size, the shipped fact line with its dividers (Seed, Birth balance, Year, the derivation,
    Times), the Lanes segment beside the title (A8, R11), Collapse and Copy as text (I1, I6). Where the facts and the
    head's controls do not all fit (measured: 1280 and 1440 both), facts fold, Year first (as shipped at 1280), then the
    derivation; in Periods the folded facts stand in the card's foot in the same fact line, so all five are on screen
    there; in Bhāva the foot is the river's rule line and the Source column restates the derivation. */
function FACTS() { const bal = J.fDur(VE.balanceYears * YD, YD); const dv = c.settings.dasha;
  return [{ id: 'seed', h: `Seed <b>${sa(NAK[VE.seedNakshatra].iast)}</b> ${num(`${J.truncFixed(VE.elapsedAtBirth * 100, 2)}%`)} elapsed`, t: `Seed: the Moon's nakṣatra (start star ${dv.vimshottari.startStar}); ${J.truncFixed(VE.elapsedAtBirth * 100, 2)}% of it had elapsed at birth` },
    { id: 'bal', h: `Birth balance <b>${VE.periods[0].key}</b> ${num(bal)}`, t: `Birth balance by ${dv.dasha.balanceMethod}: the unelapsed part of the seed nakṣatra × ${VE.periods[0].key}'s ${J.VIM_YEARS[VE.periods[0].key]} years` },
    { id: 'yr', h: `Year <b class="num">${J.truncFixed(YD, 6)}</b> d ${VE.yearLength}`, t: '' },
    { id: 'der', h: 'MD · AD engine, PD derived', t: '' },
    { id: 'tz', h: timesFact(), t: ZONE_VARIES ? `Every date and time is written at the offset ${ZONE} has at that instant (tzdb, as the engine resolved the birth time)` : '' }]; }
const factHtml = (f) => `<span class="f" data-f="${f.id}"${f.t ? ` title="${esc(f.t)}"` : ''}>${f.h}</span>`;
/** Fold facts until the head fits (never an ellipsis); the folded ones go to the Periods foot. */
function fitHead() {
  const cd = document.querySelector(`.icard[data-inst="${ID}"]`); if (!cd) return; const h = cd.querySelector('.ic-h'); const fs = [...h.querySelectorAll('.br-facts .f')]; if (!fs.length) return;
  fs.forEach((f) => f.classList.remove('fold')); const over = () => h.scrollWidth > h.clientWidth + 0.5;
  for (const id of ['yr', 'der']) { if (!over()) break; h.querySelector(`.br-facts .f[data-f="${id}"]`).classList.add('fold'); }
  if (over()) err(`instrument ${ID}: the head does not fit (${h.scrollWidth} in ${h.clientWidth}) with Year and the derivation folded`);
  const folded = fs.filter((f) => f.classList.contains('fold')).map((f) => f.dataset.f); const k = folded.join(',');
  (window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {})).factsFolded = folded;
  if (k !== st.folded) { st.folded = k; if (st.mode === 'periods') updateRule(); }
}
function page() {
  const riv = st.mode === 'bhava';
  const facts = `<div class="factline br-facts" data-role="caption">${FACTS().map(factHtml).join('')}</div>`;
  const lanes = seg2('Lanes', [['periods', 'Periods', 'Life, the running Mahādaśā and Antardaśā (the shipped lanes)'], ['bhava', sa('Bhāva'), 'The Bhāva River: every period\'s link to one bhāva']], st.mode);
  let card = K.card({ id: ID, title: 'Viṃśottarī', deva: 'विंशोत्तरी', controls: facts, aria: 'Viṃśottarī lanes and the Bhāva River' }).replace('<section class="icard', `<section class="icard${riv ? '' : ' br-per'}`);
  // the title as the shipped h2, the Lanes segment beside it
  const a = card.indexOf('<span class="ic-t">'); const g = card.indexOf('<span class="grow">', a); const inner = card.slice(a + '<span class="ic-t">'.length, g).replace(/<\/span>$/, '');
  card = `${card.slice(0, a)}<h2 class="ic-t br-h2">${inner}</h2><span class="br-lanes">${lanes}</span>${card.slice(g)}`;
  const tree = `<section class="panel tree br-tree${riv ? '' : ' periods'}" aria-label="Daśā periods" data-min-w="${TREE_MIN}"><div class="tree-scroll" role="treegrid" aria-label="Viṃśottarī periods" data-mount="brTree"></div></section>`;
  const sys = J.seg('Daśā system', [['vim', 'Viṃśottarī'], ['yog', 'Yoginī'], ['ash', 'Aṣṭottarī'], ['cara', 'Cara']], 'vim').replace(/<button role="radio" aria-checked="false">([^<]+)/g, (m, t) => `<button role="radio" aria-checked="false" aria-disabled="true" title="${esc(sysSay(t))}">${t}`);
  const right = `${sys}<span class="vdiv"></span>
    <button class="ctl br-act" data-k="→" aria-label="Sibling" title="Previous / next sibling period (in the river: keys ← →; click: next)"><span class="lbl">Sibling</span>${J.kbds('←', '→')}</button>
    <button class="ctl br-act" data-k="↓" aria-label="Level" title="Parent / child level (in the river: keys ↑ ↓; click: child)"><span class="lbl">Level</span>${J.kbds('↑', '↓')}</button><span class="vdiv"></span>
    <button class="ctl br-act" data-k="N" title="Jump to now">${J.ico('target', 's12')}Now<kbd>N</kbd></button>`;
  return K.shell({ canvas: `<div class="irow br">${card}${tree}</div>`, right, section: 'Daśā', label: 'Bhāva River' });
}
/** ?win= starts a window SHIFT after boot (for ?frame= strips of the T-MOTION hook). */
function winShot(w) { const p = chainAtJd(NOW)[2];
  if (w === 'in') zoomBy(0.5); else if (w === 'out') zoomBy(2); else if (w === 'life') animateWin(...viewOf('life')); else if (w === 'pd') animateWin(...viewOf('pd'));
  else if (w === 'sel') { const q = RB[qs.get('sel')] || RB['0']; const t = legibleTarget(q); if (t) animateWin(...t); } else if (w === 'pan') animateWin(...visibleTarget(R[2][p.i + 6]) || [st.t0 + (st.t1 - st.t0) / 2, st.t1 + (st.t1 - st.t0) / 2]);
  else if (w === 'now') { const span = st.t1 - st.t0; animateWin(NOW - span / 2, NOW + span / 2); } }
/* ---- the shipped time bar (components.js timebar, renderLifeRibbon, renderChanges24) writes its times at the chart's one
   offset (J.OFF: the birth offset). Where the zone's offset changes over the cycle (ZONE_VARIES: polar, Europe/Oslo), the
   page rewrites them after each mount at the offset of each instant (zDT / zDate): the chain's titles and "until" dates,
   the ribbon's period titles and years, the changes' cluster titles. A string it cannot map is an error (zoneAudit then
   reads every visible time string). ---- */
function zoneChain() {
  if (!ZONE_VARIES) return; const ch = J.chainAt(c, NOW); const lv = [...document.querySelectorAll('.timebar .chain .lvl')];
  [['MD', ch.md], ['AD', ch.ad], ['PD', ch.pd]].forEach(([k, p], i) => { const el = lv[i]; if (!el || !p) return; const lord = el.querySelector('.lord');
    if (!lord || lord.textContent !== p.key) { err(`instrument ${ID}: time bar: the ${k} chain cell is not ${p.key}`); return; } const f = (NOW - p.startJdUt) / (p.endJdUt - p.startJdUt);
    el.title = `${k} ${GR[p.key].iast}: ${zDT(p.startJdUt)} – ${zDT(p.endJdUt)} · ${J.truncFixed(f * 100, 1)}% elapsed`; const b = el.querySelector('.until b'); if (b) b.textContent = zDate(p.endJdUt); });
}
function zoneRibbon(el) {
  if (!ZONE_VARIES) return; const map = new Map(VE.periods.map((p) => [`${GR[p.key].iast} MD · ${J.fDate(p.startJdUt, OFFM)} – ${J.fDate(p.endJdUt, OFFM)}`, `${GR[p.key].iast} MD · ${zDate(p.startJdUt)} – ${zDate(p.endJdUt)}`]));
  for (const t of el.querySelectorAll('title')) { const v = map.get(t.textContent); if (v === undefined) err(`instrument ${ID}: time bar: life ribbon title “${t.textContent}” is not a Mahādaśā of the chart`); else t.textContent = v; }
  const yrs = { birth: zWall(VE.jdBirthUt).y, now: zWall(NOW).y, end: zWall(VE.periods[VE.periods.length - 1].endJdUt).y }; const tt = [...el.querySelectorAll('svg > text.tick-t:not(.cap)')]; const nt = el.querySelector('svg > text.now-t');
  if (tt[0]) tt[0].textContent = String(yrs.birth); if (tt[1]) tt[1].textContent = String(yrs.end); if (nt) nt.textContent = String(yrs.now);
}
function zoneChanges(el) {
  if (!ZONE_VARIES) return; const ev = J.changesBetween(c, NOW, NOW + 800); const map = new Map(ev.map((e) => [`${e.lvl} ${e.path.join(' › ')} · ${J.fDate(e.jd, OFFM)}`, `${e.lvl} ${e.path.join(' › ')} · ${zDate(e.jd)}`]));
  for (const t of el.querySelectorAll('g.mkg > title')) t.textContent = t.textContent.split('\n').map((ln) => { const v = map.get(ln); if (v === undefined) { err(`instrument ${ID}: time bar: change “${ln}” is not a change of the chart`); return ln; } return v; }).join('\n');
}
if (ZONE_VARIES) { const lr = K.MOUNTS.lifeRibbon, ch = K.MOUNTS.changes24; K.MOUNTS.lifeRibbon = (el) => { lr(el); zoneRibbon(el); zoneChain(); }; K.MOUNTS.changes24 = (el) => { ch(el); zoneChanges(el); }; }
/** ?selftest=1: the selections a reader makes, run synchronously after boot with motion at 0 ms (the audits run at every
    settled render): under each reference the card's top block clicked (pointer events on the river), the X picker
    choosing another bhāva and back, a period in another Antardaśā selected from the tree (click, then Enter), and a
    river period clicked. After each: no new error, the focus is the card's bhāva and the open inspector states the card's
    sign and lord (the echo), and the tree holds a row for the selection. The page is restored after, with no motion (the
    selection is written back as 'restore', which moves no window), and the restore is checked: the card's state, the
    selection and the markup of the river, tree, inspector, control row and spoken list equal a snapshot taken before the
    first step (pageSnap), else it is an error, so a gate load checks the view its query names. __verify.selftest
    records each step. Collapsed (no river drawn), it records that it did not run. */
function selfTest() {
  const V = (window.__verify.selftest = { steps: [], ok: true }); if (!K.card.open(ID)) { V.skipped = 'the card is collapsed: no river to click'; return; }
  const ms0 = K.motion.ms; const mode0 = st.mode, ref0 = st.ref, x0 = st.x, w0 = [st.t0, st.t1];
  // what a reader left behind is put back after: the selection, the tree's open branches and key row, the river's
  // cursor, the focused element and every scroll offset
  const f0 = K.bus.state.focus; const keep0 = { cur: st.cur, said: st.said, kbd: st.kbd, treeKey: st.treeKey, treeOpen: st.treeOpen }; const ae0 = document.activeElement;
  const rung0 = st.rung.slice(); const menu0 = st.menu; const live0 = document.getElementById('br-live'); const said0 = live0 ? live0.textContent : null; const xl = document.querySelector('.br-xlist'); const xlStyle0 = xl ? xl.getAttribute('style') : null; const snap0 = pageSnap();
  const sc0 = [document.scrollingElement, ...document.querySelectorAll('*')].filter((e) => e && (e.scrollHeight > e.clientHeight || e.scrollWidth > e.clientWidth)).map((e) => [e, e.scrollTop, e.scrollLeft]);
  const errs0 = window.__errors.length; let last = errs0;
  const step = (name, fn) => { let thrown = null; try { fn(); } catch (e) { thrown = String(e && e.stack ? e.stack.split('\n').slice(0, 2).join(' ') : e); }
    const fresh = window.__errors.slice(last); last = window.__errors.length; const probs = [...fresh, ...(thrown ? [`threw ${thrown}`] : [])];
    const fz = K.bus.state.focus; const svg = host() && host().querySelector('svg.inst'); const cs = svg && svg.querySelector('text[data-pc="sign"]'), cl = svg && svg.querySelector('text[data-pc="lord"]');
    const live = document.querySelector('[data-mount="brInspector"]'); const is = live && live.querySelector('[data-br-ins="sign"]'), il = live && live.querySelector('[data-br-ins="lord"]');
    if (fz && fz.kind === 'house') { if (fz.h !== LK().houseFromLagna) probs.push(`focus is house ${fz.h}, the card's bhāva is ${LK().houseFromLagna}`);
      if (staleHouse(fz)) probs.push(`stale bhāva focus: house ${fz.h} as X ${fz.x} from ${fz.ref}; the card is X ${st.x} from ${st.ref}`);
      const rf = live && live.querySelector('[data-br-ins="ref"]'); if (!rf || rf.dataset.ref !== st.ref) probs.push(`the open inspector counts from ${rf ? rf.dataset.ref : 'no stated reference'}, the card from ${st.ref}`);
      if (!is || !il || !cs || !cl) probs.push('the open inspector or the card has no sign / lord'); else if (is.dataset.sign !== cs.dataset.sign || il.dataset.g !== cl.dataset.g || il.dataset.h !== cl.dataset.h) probs.push(`inspector ${is.dataset.sign}/${il.dataset.g}/${il.dataset.h} ≠ card ${cs.dataset.sign}/${cl.dataset.g}/${cl.dataset.h}`); }
    if (fz && fz.kind === 'period' && !document.querySelector(`.br-tree .trow[data-path="${fz.path[0]}"]`)) probs.push(`the tree has no row for ${fz.path[0]}`);
    V.steps.push({ name, focus: fz ? (fz.kind === 'house' ? `house ${fz.h} (X ${fz.x} from ${fz.ref})` : `period ${fz.path[0]}`) : null, ok: !probs.length, problems: probs }); if (probs.length) V.ok = false; };
  const ptr = (type, lx, ly) => { const el = host(); const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: r.left + lx, clientY: r.top + ly })); };
  const tap = (lx, ly) => { st.ptrT = -1e9; ptr('pointerdown', lx, ly); ptr('pointerup', lx, ly); };
  try {
    K.motion.ms = () => 0; if (st.mode !== 'bhava') setMode('bhava');
    for (const ref of FORCED ? ['candra'] : ['lagna', 'candra']) {
      step(`${ref}: reference`, () => { K.bus.select(null, 'selftest'); setRef(ref); });
      step(`${ref}: click the card (X ${st.x})`, () => tap(40, Math.max(8, st.ctx.cardTop / 2)));
      const x2 = st.x === 7 ? 10 : 7;
      step(`${ref}: X picker to ${x2}`, () => { document.querySelector('.br-xbtn').click(); document.querySelector(`.br-xlist [data-x="${x2}"]`).click(); });
      step(`${ref}: click the card (X ${x2})`, () => tap(40, Math.max(8, st.ctx.cardTop / 2)));
      step(`${ref}: X picker back to ${x0}`, () => { document.querySelector('.br-xbtn').click(); document.querySelector(`.br-xlist [data-x="${x0}"]`).click(); });
      // a Pratyantardaśā in the next Antardaśā (a closed branch of the tree): clicked in the tree, then Enter on its row
      const ad = atJd(1, K.bus.instantJd()); const ad2 = ad && (R[1][ad.i + 1] || R[1][ad.i - 1]); const pd = ad2 && RB[ad2.kids[1] || ad2.kids[0]];
      if (pd) { step(`${ref}: tree selects ${pathKeys(pd.id)}`, () => { K.bus.select({ kind: 'period', path: [pd.id] }, 'tree'); });
        const ad3 = RB[ad2.parent].kids.map((k) => RB[k]).filter((q) => q.id !== ad.id && q.id !== ad2.id).sort((a, b) => Math.abs(a.i - ad2.i) - Math.abs(b.i - ad2.i))[0]; const pd3 = ad3 && RB[ad3.kids[0]];
        if (pd3) step(`${ref}: Enter on the tree row of ${pathKeys(pd3.id)}`, () => { drawTree(); const row = document.querySelector(`.br-tree .trow[data-path="${pd3.id}"]`) || document.querySelector(`.br-tree .trow[data-path="${ad3.id}"]`); row.focus(); row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }); }
      step(`${ref}: click a river period`, () => { const lx = G.x0 + (host().clientWidth - G.x0) * 0.37; tap(lx, G.rows[1] + 8); });
      step(`${ref}: click the card again`, () => tap(40, Math.max(8, st.ctx.cardTop / 2)));
    }
    // a bhāva kept selected through a Ref switch: re-keyed to the house the card names from the new reference, then the X
    // picker and a card click under it (the bus keys a house on h alone: selectHouse), and back
    if (!FORCED) { const pick = (x) => { document.querySelector('.br-xbtn').click(); document.querySelector(`.br-xlist [data-x="${x}"]`).click(); };
      const x3 = st.x === 4 ? 9 : 4;
      step('kept: the card selected from the Lagna', () => { K.bus.select(null, 'selftest'); setRef('lagna'); if (st.x !== x0) pick(x0); tap(40, Math.max(8, st.ctx.cardTop / 2)); });
      step('kept: Ref to Candra with the bhāva selected', () => setRef('candra'));
      step(`kept: X picker to ${x3} from Candra`, () => pick(x3));
      step('kept: click the card from Candra', () => tap(40, Math.max(8, st.ctx.cardTop / 2)));
      step('kept: Ref back to the Lagna', () => setRef('lagna'));
      step(`kept: X picker back to ${x0}`, () => pick(x0));
      step('kept: click the card from the Lagna', () => tap(40, Math.max(8, st.ctx.cardTop / 2))); }
  } finally {
    // put the page back as it was, with no motion of its own: the reference, X and mode first, then the selection written
    // back as 'restore' (the focus handler moves no window for it: a period selection would otherwise zoom the river to
    // it), then the reader's cursor, the window, the rungs' hysteresis, the X menu and the live region's words
    K.bus.select(null, 'selftest'); if (!FORCED && st.ref !== ref0) setRef(ref0); if (st.x !== x0) shiftTo({ x: x0 }); if (mode0 !== st.mode) setMode(mode0);
    stopWin(); if (f0) K.bus.select(f0, 'restore'); Object.assign(st, keep0); stopWin(); setWin(...w0); st.rung = rung0.slice();
    if (st.menu !== menu0) toggleMenu(menu0); if (xl && !menu0) { if (xlStyle0 === null) xl.removeAttribute('style'); else xl.setAttribute('style', xlStyle0); } drawInspector(); drawTree({ sync: false }); render({ cold: true, audit: true }); srUpdate();
    for (const [e, t, l] of sc0) { e.scrollTop = t; e.scrollLeft = l; } if (ae0 && ae0.isConnected && ae0 !== document.body) ae0.focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur();
    if (live0 && live0.textContent !== said0) live0.textContent = said0;
    K.motion.ms = ms0;
  }
  // the restore is checked, not assumed: every field of the snapshot taken before the first step is the same after it
  const snap1 = pageSnap(); const moved = Object.keys(snap0).filter((k) => snap0[k] !== snap1[k]);
  if (moved.length) { V.ok = false; V.restore = moved.map((k) => `${k}: ${String(snap0[k]).slice(0, 80)} → ${String(snap1[k]).slice(0, 80)}`); err(`selftest: the page is not restored after it: ${V.restore.join(' | ')}`); }
  V.errors = window.__errors.length - errs0; if (!V.ok && V.steps.some((q) => !q.ok)) err(`selftest: ${V.steps.filter((q) => !q.ok).map((q) => `${q.name}: ${q.problems.join('; ')}`).join(' | ')}`);
}
/** What the self-test must leave as it found it: the card's state (mode, reference, X, window, rungs, cursor, tree
    branches, X menu), the selection and the view instant, and the markup of the river, the tree, the inspector, the
    control row and the spoken list (an attribute class="" left by a toggled class is the same markup; the control row is
    compared while it is shown: in Periods it is hidden, and Bhāva fills it the first time it opens). */
function pageSnap() { const q = (sel) => { const e = document.querySelector(sel); return e ? e.innerHTML.replace(/ class=""/g, '') : null; }; const h = host();
  return { mode: st.mode, ref: st.ref, x: st.x, window: `${st.t0} ${st.t1}`, rung: st.rung.join(), cur: st.cur, said: st.said, kbd: st.kbd, treeKey: st.treeKey,
    treeOpen: JSON.stringify(st.treeOpen), menu: st.menu, focus: JSON.stringify(K.bus.state.focus), instant: String(K.bus.state.instant),
    river: h ? h.innerHTML : null, tree: q('.br-tree'), inspector: q('[data-mount="brInspector"]'), controls: document.querySelector('.br-ctl:not([hidden])') ? q('.br-ctl') : 'hidden', spoken: q(`[data-sr="${ID}"]`) }; }
function perfReset() { K.bus.state.instant = 'now'; stopWin(); const tw = K.motion.active.get(`${ID}:shift`); if (tw) { tw.cancelled = true; K.motion.active.delete(`${ID}:shift`); } st.fx = null; st.shiftDirty = false; st.x = X0; st.ref = REF0; setWin(...viewOf(qs.get('view') || 'md')); drawInspector(); drawTree({ sync: false }); updateTitleRow(); render({ audit: true, cold: true }); }
/** The gate's hooks for the segment on screen. Periods draws no motion (scrub and morph null, no triggers). Bhāva: the
    SCRUB (log-spaced windows from 30 days to the whole cycle, so p95 sees every zoom), the MORPH frames as they run
    (a window SHIFT out from the MD view, a real X SHIFT, a window SHIFT into a 54-year window; 40 steps each), and one
    trigger per SHIFT a user starts: Zoom, X and (unless the Lagna is not usable) Ref. */
function setHooks() {
  // Periods: the time bar steps the view instant (K.time) and the lanes follow it: the SCRUB is that, over the whole cycle
  if (st.mode !== 'bhava') { window.__motion = {}; window.__perf = { id: ID, scrub: (i, n) => { K.bus.setInstant(T_MIN + ((T_MAX - T_MIN) * (((i * 13) % n) + 0.5)) / n, 'perf'); }, morph: null, reset: perfReset }; return; }
  window.__motion = { zoom: () => zoomBy(0.5), x: () => setX(st.x === 10 ? 7 : 10), ...(FORCED ? {} : { ref: () => setRef(st.ref === 'lagna' ? 'candra' : 'lagna') }) };
  window.__perf = { id: ID,
    scrub: (i, n) => { stopWin(); const lo = Math.log(30), hi = Math.log(T_MAX - T_MIN); const span = Math.exp(lo + ((hi - lo) * ((i * 7) % n)) / Math.max(1, n - 1)); const a = T_MIN + ((T_MAX - T_MIN - span) * ((i * 13) % n)) / n; st.t0 = a; st.t1 = a + span; render({ force: true }); },
    morph: (p) => { const k = Math.round(p * 240); const ph = k % 40; const cyc = Math.floor(k / 40) % 3; const ease = tokenEase('standard');
      if (ph === 0) { stopWin(); st.fx = null; const wins = [viewOf('md'), [NOW - 15 * 365.2425, NOW + 15 * 365.2425], [NOW - 27 * 365.2425, NOW + 27 * 365.2425]]; setWin(...wins[cyc]);
        if (cyc === 1) { shiftTo({ x: st.x === 10 ? 7 : 10 }); return; }
        const to = clampWin(...zoomTarget(cyc === 2 ? 0.5 : 2)); st.wpath = winPath([st.t0, st.t1], to); st.winFx = freezeFor(st.wpath, to, fieldW(), null); render({ force: true }); return; }
      if (st.fx) { for (const l of st.fx.layers) l.o = l.dir === 'in' ? ph / 40 : 1 - ph / 40; applyFade(); stackEl().getBoundingClientRect(); return; }
      const w = st.wpath.at(ease(ph / 40)); st.t0 = w[0]; st.t1 = w[1]; render({ force: true }); },
    reset: perfReset };
}
K.boot(page, (root) => {
  const hostI = root.querySelector('[data-mount="inspector"]'); if (hostI) hostI.dataset.mount = 'brInspector';
  // the time bar's ← → step the view instant a day (⇧ 30 days) inside the cycle: the river's pin and the lanes follow it
  K.time.configure({ step: 1, bigStep: 30, min: T_MIN, max: T_MAX - 1e-6, stepLabel: '1 d', bigLabel: '30 d' });
  K.companion.link(root, c, null); drawInspector(); wirePage(root); updateTitleRow(); if (st.menu) toggleMenu(true); setHooks(); fitHead();
  srUpdate(); // the spoken list (Copy as text) comes from data, so a card collapsed at load still has it
  bootAudit(); // the first mount's audits, on the state it drew (before any ?win= / ?to= shift, the plan sweep or the selftest)
  window.__br = { st, render, act, setX, setRef, setMode, audit, treeAudit, RB, E, R, checks, CONTIG, TREE, applyFade, shiftTo, animateWin, LK, legibleTarget, keyTarget, zoomBy, segTitle, winPath, freezeFor, flushShift, ruleOf, treeIds, spokenLines, selfTest, fitRuleLine, ruleWidths, ruleLaidOut, ruleWrite, RULE_STEPS, TAGS };
  if (K.motion.frame !== null && qs.get('to')) { const to = qs.get('to'); if (to === 'lagna' || to === 'candra') setRef(to); else if (+to !== st.x) setX(+to); }
  if (qs.get('win')) winShot(qs.get('win'));
  // the reader's selections (selfTest) and the plan sweep run in every gate load (window.__gate) and under ?selftest=1
  if (qs.get('selftest') === '1' || window.__gate) { planSweep(); selfTest(); }
}, { states: STATES, instrumentView: { lanes: 'bhava' } });

/* ---------------------------------------------------------------------------------------------
   Unknown birth time (T1-02 States; unknown-time S4). The engine's noon daśā tree is never read: the card is the
   candidate chooser. It reads each Viṃśottarī candidate's seed lord, years, Moon nakṣatras, birth-day window and the
   generated Mahādaśā sequence with every boundary as its range over that window ([earliest, latest]: one seed fixes the
   order, the birth time moves every boundary together). Drawn: the birth day (24 h) with each candidate's window, and
   the cycle from the birth day with each candidate's Mahādaśās: a boundary is a --caution-wash range, a Mahādaśā is
   filled only where it runs at every time in the window. No Lagna, no noon value, no tree until a candidate is picked.
   --------------------------------------------------------------------------------------------- */
/** Titles are plain text: a title (attribute or SVG <title>) that carries markup shows it raw in the tooltip. */
function markupTitles() { const out = []; for (const el of document.querySelectorAll('[title]')) { const t = el.getAttribute('title'); if (/<[a-z/]/i.test(t)) out.push(`the title of ${el.tagName.toLowerCase()}.${String(el.getAttribute('class') || '').split(' ')[0]} carries markup (“${t.slice(0, 40)}”)`); }
  for (const t of document.querySelectorAll('svg title')) if (/<[a-z/]/i.test(t.textContent)) out.push(`an SVG title carries markup (“${t.textContent.slice(0, 40)}”)`); return out; }
function unknownPage() {
  const U0 = K.state.page('br'); const ce = K.state.c; const OFF = J.OFF(ce); const KLu = K.label; const glu = (g) => KLu.graha(g); const gla = KLu.hi ? { lang: 'sa-Deva' } : {};
  const CAND = U0.candidates; const W0 = U0.window; const YDu = U0.yearDays; const T1 = U0.tEndJdUt;
  // the day's bounds are the engine's window (local midnight to midnight, in UT); they read as 00:00 and 24:00 of the
  // civil date the engine names (wall() truncates seconds, so a bound a fraction of a second before midnight would read
  // 23:59 of the day before); every other instant reads as wall time
  const CD = U0.civilDate; const DAY = `${CD.year}-${J.p2(CD.month)}-${J.p2(CD.day)}`;
  const hm = (jd) => (jd === W0.start ? '00:00' : jd === W0.end ? '24:00' : J.fTime(jd, OFF)); const dt = (jd) => (jd === W0.start || jd === W0.end ? DAY : J.fDate(jd, OFF));
  const zone = J.zabbr(ce.time.zone);
  // the other systems' candidates and the unavailable ones, as the generator lists them (grouped by system, in order)
  const SYS = { yogini: 'Yoginī', ashtottari: 'Aṣṭottarī', chara: 'Cara' }; const sysName = (k) => SYS[k] || k;
  const othersBy = []; for (const o of U0.others) { let g = othersBy.find((x) => x.system === o.system); if (!g) othersBy.push(g = { system: o.system, seeds: [] }); g.seeds.push(o.seedLord); }
  const WHY = { lagnaSeed: 'its seed is the Lagna, which is undetermined' }; const unav = U0.unavailable.map((u) => `${sysName(u.system)} (${WHY[u.reason] || u.reason})`);
  const othersTxt = (f) => othersBy.map((o) => `${f(sysName(o.system))}: seed ${o.seeds.map(f).join(' or ')}`).join(' · ');
  // T-EQ keys: the seed lord, its years, and the first Mahādaśā's end range (generated numbers, compared as numbers)
  const candSay = (q) => `Seed ${q.seedLord} (${GR[q.seedLord].iast}, ${q.years} y): the Moon in ${q.nakshatras.map((n) => NAK[n].iast).join(' or ')} from ${hm(q.window[0])} to ${hm(q.window[1])} ${zone}; the first Mahādaśā, ${q.mds[0].key}, ends between ${dt(q.md1End[0])} and ${dt(q.md1End[1])}`;
  const mdSay = (q, m) => (m === q.mds[0] ? `${m.key} (the seed) runs at birth and ends between ${dt(m.e[0])} and ${dt(m.e[1])}` : `${m.key} from between ${dt(m.s[0])} and ${dt(m.s[1])} to between ${dt(m.e[0])} and ${dt(m.e[1])}`);
  const lines = () => [`Birth time unknown: ${CAND.length} Viṃśottarī candidates over the birth day, ${dt(W0.start)}; no daśā tree is drawn, since it needs the birth time (unknown-time S4). The Lagna is undetermined; the Moon is in ${U0.moonSigns.map((m) => SIGNS[m.value].iast).join(' or ')} all day.`,
    ...CAND.map((q) => `${candSay(q)}. Mahādaśās: ${q.mds.filter((m) => m.s[0] < T1).map((m) => mdSay(q, m)).join('; ')}.`),
    `Other systems, not on this page: ${othersTxt((v) => v).replace(/ · /g, '; ')}.${unav.length ? ` Not available: ${unav.join('; ')}.` : ''}`];
  const FU = { k: '600 12px Inter', v: '400 10px Inter', key: '600 10.5px Inter', ax: '400 10px Inter', tt: '600 10px Inter' };
  function build(el) {
    const Wb = Math.floor(el.clientWidth), Hb = Math.floor(el.clientHeight); const S = new K.Scene(ID, Wb, Hb); const X0u = 120, X1u = Wb - 2;
    // the birth day: 24 h, local midnight to midnight; each candidate's window as a band in its row
    const fd = S.frame(K.frame.time({ x0: X0u, W: X1u - X0u, t0: W0.start, t1: W0.end, name: 'day' }));
    const fl = S.frame(K.frame.time({ x0: X0u, W: X1u - X0u, t0: W0.start, t1: T1, name: 'life' }));
    // vertical layout (baselines and row tops, px): the day's heading 10, its rows from 20 (14 apart, 12 tall), hour
    // ticks 2 px under them and their labels 12 below the ticks; the Mahādaśās heading 22 lower, rows from 13 under it, 40 apart (22 tall),
    // the seed key centred 4 px into its row and its years 19 px in, the decade axis like the hour axis
    const yDay = 20, hDay = 14; const yDA = yDay + hDay * CAND.length; const yMh = yDA + 38; const yRow = (i) => yMh + 13 + i * 40; const hRow = 22;
    S.text('text', 0, 10, [['Birth day', FU.tt]], 'u-h', {}); S.text('text', X0u, 10, [[`${DAY} · ${zone} · the Moon's nakṣatra sets the seed`, FU.ax]], 'ax-t', {});
    for (let h = 0; h <= 24; h += 3) { const jd = h === 24 ? W0.end : W0.start + h / 24; const x = fd.x(jd); vlineT(S, 'line', x, yDA, yDA + 4, 'tick', ` data-jd="${jd}" data-fr="day"`); const lab = `${J.p2(h)}:00`; const w = S.measure([[lab, FU.ax]]).w;
      S.text('text', Math.max(X0u, Math.min(X1u - w, x - w / 2)), yDA + 16, [[lab, FU.ax]], 'ax-t', {}); S.count('dayTicks'); }
    CAND.forEach((q, i) => { const y = yDay + i * hDay; const xa = fd.x(q.window[0]), xb = fd.x(q.window[1]);
      rectT(S, 'fill', X0u, X1u, y, hDay - 2, 'seg-b'); rectT(S, 'fill', xa, Math.max(xb, xa + 1), y, hDay - 2, 'u-win', ` data-jd="${q.window[0]}" data-fr="day"`, candSay(q)); S.count('windows');
      const nk = q.nakshatras.map((n) => NAK[n].iast).join(' or '); const lab = `${q.seedLord} · ${nk}`; const lw = S.measure([[lab, FU.v]]).w;
      const lx = xb - xa >= lw + 6 ? xa + 3 : xb + 4 + lw <= X1u ? xb + 4 : xa - 4 - lw; S.text('text', lx, y + (hDay - 2) / 2, [[lab, FU.v]], 'u-wl', { vc: true, title: candSay(q) }); });
    // the cycle: per candidate, its Mahādaśās on one row; caution wash over each boundary's range
    S.text('text', 0, yMh, [['Mahādaśās', FU.tt]], 'u-h', {}); S.text('text', X0u, yMh, [[`from the birth day to ${J.wall(T1, OFF).y} · a boundary's wash is its range over the window`, FU.ax]], 'ax-t', {});
    CAND.forEach((q, i) => { const y = yRow(i);
      const tx = S.text('text', 0, y + 4, [[glu(q.seedLord), FU.k]], 'u-k', { vc: true, data: { id: `cand-${q.seedLord}`, key: q.seedLord, years: q.years, md1a: q.md1End[0], md1b: q.md1End[1], name: `Seed ${q.seedLord}` }, title: candSay(q), ...gla });
      S.text('text', 0, y + 19, [[`seed · ${q.years} y`, FU.v]], 'u-s', { vc: true }); void tx;
      rectT(S, 'fill', X0u, X1u, y, hRow, 'seg-b');
      q.mds.forEach((m, k) => { const core = [Math.max(m.s[1], W0.start), Math.min(m.e[0], T1)]; if (core[1] <= core[0]) return; const a = fl.x(core[0]), b = fl.x(core[1]);
        rectT(S, 'fill', a, b, y, hRow, k % 2 ? 'seg-b2' : 'seg-a', '', `${GR[m.key].iast} Mahādaśā: running at every birth time in the window from ${dt(core[0])} to ${dt(core[1])}`); S.count('mdCores');
        const lw = S.measure([[glu(m.key), FU.key]]).w; if (b - a >= lw + 6) { S.text('text', a + 3, y + hRow / 2, [[glu(m.key), FU.key]], 'rv-k', { vc: true, ...gla }); S.count('mdLabels'); } });
      for (const m of q.mds) for (const bd of [m.e]) { const a = Math.max(bd[0], W0.start), b = Math.min(bd[1], T1); if (b <= a) continue; const xa = fl.x(a), xb = fl.x(b);
        rectT(S, 'fill', xa, Math.max(xb, xa + 1), y, hRow, 'cau-w', ` data-jd="${a}" data-fr="life"`, `${m.key} ends between ${dt(bd[0])} and ${dt(bd[1])} (the birth window, ${hm(q.window[0])}–${hm(q.window[1])} ${zone})`); S.count('ranges'); }
      outlineT(S, 'line', X0u + 0.5, X1u - 0.5, y + 0.5, hRow - 1, 'row-o'); });
    // the cycle's axis: decades from the birth year
    const yA = yRow(CAND.length - 1) + hRow; const by = J.wall(W0.start, OFF).y;
    for (let yy = Math.ceil(by / 10) * 10; calJdU(yy) < T1; yy += 10) { const jd = calJdU(yy); const x = fl.x(jd); const w = S.measure([[String(yy), FU.ax]]).w; if (x - w / 2 < X0u || x + w / 2 > X1u) continue;
      vlineT(S, 'line', x, yA, yA + 4, 'tick', ` data-jd="${jd}" data-fr="life"`); S.text('text', x, yA + 16, [[String(yy), FU.ax]], 'ax-t', { anchor: 'middle' }); S.count('yearTicks'); }
    return S;
    function calJdU(y) { return 2440587.5 + Date.UTC(y, 0, 1) / 86400000 - OFF / 1440; }
  }
  function render() {
    const el = document.querySelector(`[data-mount="${ID}"]`); if (!el || !K.card.open(ID)) return;
    const cks = [K.rule.check(`Oracle ${U0.meta.checks.filter((x) => x.ok).length}/${U0.meta.checks.length}`, U0.meta.ok && U0.meta.checks.every((x) => x.ok), `${U0.meta.generator} cross-checks against the engine JSON (${K.state.note}): ${U0.meta.checks.filter((x) => !x.ok).map((x) => x.name).join('; ') || 'all pass'}`),
      K.rule.check(`Candidates ${CAND.length}`, CAND.length === new Set(ce.unknownTime.dashaCandidates.filter((d) => d.system === 'vimshottari').map((d) => d.seedLord)).size, `Viṃśottarī candidates drawn ${CAND.length}; the engine's dashaCandidates name ${[...new Set(ce.unknownTime.dashaCandidates.filter((d) => d.system === 'vimshottari').map((d) => d.seedLord))].join(', ')}`)];
    const ruleEl = document.querySelector(`[data-rule="${ID}"]`); ruleEl.innerHTML = K.rule.line({ what: `${sa('Viṃśottarī')} seed = the Moon's ${sa('nakṣatra')} lord, for every birth time in the day · ranges over the window`, source: 'Swiss Ephemeris, reference implementation', tags: [{ t: 'unknown-time S4', title: 'No daśā tree is drawn: it needs the birth time', kind: 'var' }], checks: cks }); K.rule.fit(ruleEl);
    { const w = ruleEl.querySelector('.rl-what'); if (w) w.title = 'Rule · Viṃśottarī seed = the Moon\'s nakṣatra lord, for every birth time in the day · ranges over the window'; } // the title in plain text (the kit escapes the run markup into it)
    if (K.rule.withhold(ID, el, cks)) return;
    const S = build(el); el.innerHTML = S.svg({ cls: 'br-unk', label: 'Viṃśottarī candidates: the birth time is unknown' });
    const svg = el.querySelector('svg.inst');
    K.audit.instrument(ID, svg, S, { expect: { windows: CAND.length } });
    const tb = document.querySelector('.br-cands'); if (tb) K.audit.eq(ID, svg, tb, ['key', 'years', 'md1a', 'md1b']);
    for (const m of markupTitles()) err(`instrument ${ID}: ${m}`);
  }
  K.MOUNTS[ID] = render;
  K.boot(() => {
    K.a11y.set(ID, lines());
    const card = K.card({ id: ID, title: 'Viṃśottarī', deva: 'विंशोत्तरी', caption: `Birth time unknown · ${CAND.length} candidate seeds · no tree without a birth time`, aria: 'Viṃśottarī candidates, birth time unknown', mount: ID });
    const rows = CAND.map((q) => `<tr data-id="cand-${q.seedLord}" data-key="${q.seedLord}" data-years="${q.years}" data-md1a="${q.md1End[0]}" data-md1b="${q.md1End[1]}"><td><b>${q.seedLord}</b> <span class="t3">${sa(GR[q.seedLord].iast)}</span></td><td class="num">${q.years} y</td><td>${q.nakshatras.map((n) => sa(NAK[n].iast)).join(' or ')}</td><td class="num">${hm(q.window[0])}–${hm(q.window[1])}</td><td class="num">${q.mds[0].key} ends ${dt(q.md1End[0])} – ${dt(q.md1End[1])}</td></tr>`).join('');
    const others = othersTxt((v) => sa(v)); const unavH = unav.length ? ` Not available: ${esc(unav.join('; '))}.` : '';
    const table = `<section class="panel br-cands" aria-label="Viṃśottarī candidates" data-min-w="680"><div class="slot-h"><div class="r1"><span class="vname">Candidates</span><span class="h-note">${zone} · the birth day ${DAY}</span></div></div>
      <table class="ptable br-ct"><colgroup>${[120, 64, 140, 120].map((w) => `<col style="--w:${w}px;--wc:${w}px">`).join('')}<col></colgroup><thead><tr><th>Seed</th><th>Years</th><th>Moon in</th><th>Window</th><th>First Mahādaśā</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="br-note">No daśā tree is drawn: it needs the birth time (unknown-time S4); each candidate's Mahādaśās are drawn above as ranges over the day. Other systems, not on this page: ${others}.${unavH}</div></section>`;
    return K.shell({ canvas: `<div class="irow br br-u">${card}${table}</div>`, right: '', section: 'Daśā', label: 'Bhāva River' });
  }, (root) => { K.companion.link(root, ce, null); window.__perf = { id: ID, scrub: null, morph: null, reset: render }; window.__motion = {}; }, { states: STATES });
}
})();
