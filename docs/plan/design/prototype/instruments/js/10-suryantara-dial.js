//# allFunctionsCalledOnLoad
/* =============================================================================================
   10 · Sūryāntara Dial (I07, INSTRUMENTS T1-10). Strength view, segment Gati.
   F2, Sun-locked: the Sun at the top and the observer (the Earth) at the centre; every graha on its own track (kakṣyā
   order, outer to inner: the radius is that order, not a distance) at its elongation e = signedDiff(λ, λ☉), east (+)
   anticlockwise under the North and East Indian styles, clockwise under the South Indian (I2, ?style= / ?wheelDir=).
   Per track, the graha's synodic cycle (conjunction to conjunction; Budha and Śukra superior to superior): the asta arc
   (3 px), the vakra arc (dash 4/3), the two layered where both hold, the rest a hairline running on under them; every
   asta / vakra end (an event) is a 1 px radial tick across the track, so which side of it a dot stands reads from the
   tick. Budha and Śukra run on two lanes, the far leg outside (greatest elongation to greatest elongation through
   superior conjunction) and the near leg inside (through inferior conjunction), joined at the greatest elongations (in
   longitude: de/dt = 0) by connectors; the dot hops lanes along a connector. The legs are named by the conjunction they
   pass, never by distance (Swiss Ephemeris puts Śukra nearer than the Sun on part of her far leg); Śukra's two lanes
   carry the names on the lane itself where a place is free, else the legend carries the lane key; Budha's are drawn
   the same way. A chevron (an arrowhead 7 px long on its track) shows each dot's travel, the sign of de/dt the
   generator states per cycle or leg: ahead of the dot where free, else behind it, else beside it; never on the
   graha's own asta or vakra band (as drawn) across an end of that band from the dot, which would read as the dot's
   state, and never across the Sun from it.
   Layout is one function of the instant (no history): a load and any time-bar step give the same picture, so a
   resting frame never rearranges. In order: fixed furniture (bezel numerals, caption rows, the readout's reserve, the
   node pins' names, the chevrons), the lane names, the track names (fixed places, given up where a label needs the
   room or a value stands beside one), Budha's and Śukra's labels, the focus graha's greatest-elongation values
   (anchored at their own connector; a value that needs a leader is laid out next), then the other
   labels, each by a strict order of preference that is a continuous function of its dot: on its own track behind the
   dot (the track is the leader, ≤ 38 px), ahead past the chevron, beside the dot (≤ 13 px; Candra inside her track
   first), knocked out of its own arc, a straight leader, and for Budha and Śukra at their lane's end (the lane is the
   leader; for a birth-day capsule before the leader, which would leave from one instant of it); the floor (so a label
   is never dropped): on its own track 6 px off its radius, then the paper beside Budha's / Śukra's lanes or a longer
   leader (≤ 110 px; one ≤ 60 px may pass under another graha's asta / vakra band), then both where a track name
   gives way, last a leader ≤ 110 px that may pass under bands of any length (where no other label took a place
   from it, and in build's alternatives, its places are also a square lattice round the dot every 2 px, nearest
   first, then the same lattice shifted by 1 px on both axes); every band crossing at ≥ 40° and 8 px clear of the
   band's ends (never an end tick, a dot or a label; placeAudit holds it to the same predicate). At every tier a
   label on a leader stands on its dot's side of the Sun (where the dot is > 11 px of arc east or west of it), its
   leader keeps 16 px off the ☉ and crosses at most two other grahas' bands. Only where no such place is left at any
   tier, in any layout build() tries, does the label take the nearest leader place across the Sun, and past that the
   nearest on its side that only stands by its own track past its own end tick or whose leader runs along its own
   track (so a name is never dropped): placeAudit reports that frame as an error. A label never stands between another graha's two lanes, and
   none beyond the rim (the bezel's numerals are a keep-out at every tier). Where that order leaves something without
   a place, or a label on a last resort, build() lays the same instant out again in a fixed order of alternatives (a
   waiting value after the labels; a chevron after its label; the values before every label; one graha's label
   first; each only where it can give back what was lost: S.lost, a place lost to another label, a value or a
   chevron) and keeps the one with the fewest labels unplaced, then the fewest things unplaced, then the fewest
   labels on a last resort, then the shortest longest leader; only the one kept is drawn. ?sweep=1 lays out every day of
   the window with the audit on and records vi.sweep (the days with an error; with a label without a leader > 38 px
   from its dot, a label or leader across the Sun, a leader within 16 px of the ☉ or across three bands: none).
   Each track name stands just past its asta arc, east (else west); one that a value, another graha's label or a
   value's leader needs moves to its other side where that is free, else it gives way (never to a new place).
   Hard rules: a label without a leader (a lane-end label included) stands ≤ 38 px from its own dot, on the dot's side
   of the Sun, and nearer its own dot than any other dot or the ☉ by ≥ 6 px; Budha's and
   Śukra's labels stay within their lanes; no label but Candra's in the Candra hub; no leader across any arc (but the
   floor's band crossing above) and none across an arc end; no text on data ink or within 6 … 10 px of an arc end; no
   two annotations on one baseline. A label, value or name that changes place cross-fades (both copies present,
   --dur-fast).
   Birth ⇄ Transit (the radiogroup in the title row): Birth draws the selected chart at its birth instant; Transit
   draws the time bar's instant (I5: the dial has no time control of its own; the time bar's ← / →, ⇧ and N move it a
   day, ten days, to now, within the oracle window now ± 400 d; a time-bar step in Birth turns the dial to Transit; a
   held ← / → plays at most a day per second, §1.6). A change is a SCRUB. At whole days from now every value is the
   oracle's own row; between them the dots and e come from the oracle series (Hermite, e within 1 s of the oracle's
   truncated digits) and the daily motion is not printed. Every date and time is on the clock the place kept at that
   instant (the generator's zone spans). No ambient motion.
   States (I7, K.state): the reference chart, the second chart, a polar birthplace, and the reference chart with its
   birth time unknown. Unknown time (T-STATE): Birth becomes "Birth day": each graha is drawn as the region its dot
   sweeps through the birth day (a hollow caution capsule from the day's least e to its greatest: never a dot at the
   engine's noon working instant), its C and R said for the whole day or from / until the instant they change; the
   Motion / day column gives way to the range; in Birth day and in Transit alike the inspector of a graha shows the
   day (its capsule, λ, e, distance and motion as ranges over the day, C and R as said above) and none of the kit's
   noon values (inspectorUnknownAudit; ?fault=noon keeps the noon values, to show that audit fails closed). Where a
   new cycle begins inside the day (a conjunction), the birth falls in one or the other: what the two cycles share
   is drawn plain, each end they differ in as a caution stub between the two, both greatest elongations ("+46°02′ or
   +45°50′"), and the cycle table lists both cycles with a caution rule where the new one begins.
   Companions (first-class, linked by selection): the motion table (the planet table's columns, in proportion to its
   panel; it and the dial's spoken list say the same) and the focus graha's cycle as an almanac (dated asta, udaya,
   stations, conjunctions, greatest elongations; it scrolls under its header where taller than its panel). Copy as
   text = the spoken list (K.a11y).
   Data: K.state.page('sury') (tools/gen_10-suryantara-dial.py: Swiss Ephemeris via the oracle, cross-checked against
   the state's engine chart and its slow series); the companions read K.state.c at birth. D24: the page maps values to
   geometry only (λ by Hermite on the oracle series or the exact rows; C, R, the orb in force and its kind, the leg and
   the travel sense by containment in the generator's spans, cycles and legs; the greatest-separation offsets as the
   generator states them).
   Query: ?mode=transit  ?at=<jdUt>  ?focus=<id>  ?reel=1&frame=f  ?sweep=1  ?fault=span | cr | noon (fail closed)
   Line 1 is V8's explicit compile hint: nearly every function here runs on the first mount, so the engine compiles
   them all as the script loads (off the main thread where it streams), not one by one inside the first paint.
   ============================================================================================= */
(function () {
'use strict';
const { J, K } = window;
const c = K.state.c; const D = K.state.page('sury'); const SLOW = K.state.slow; const TK = K.state.timeKnown; const LB = K.label;
const { esc, sa, GR, PLANETS } = J;
const { sdiff, qs, r3, grow } = K.util;
const ID = 'suryantara'; const RAD = Math.PI / 180;
const WS = K.frame.wheelSetting(c, K.frame.chartStyle('north')); const DIR = WS.direction;   // F2 keeps the chart's direction (I2); no orientation
const ORDER = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo'];          // outer → inner (↑ / ↓), the kakṣyā order
const CYC = ['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'];
const FULL = ['Sa', 'Ju', 'Ma', 'Mo'];                             // full tracks (named once on the track)
const INNER = new Set(['Me', 'Ve']); const NODES = new Set(['Ra', 'Ke']);
const RING = { rim: 270, tick: 262, tick30: 258, pin: 254, num: 282, Sa: 244, Ju: 222, Ma: 200, Su: 178, Ve: [156, 140], Me: [118, 102], Mo: 76 };
const meanNodes = D.basis.nodes === 'mean'; const KALAMSHA = D.basis.measure === 'kalamsha';
/** The clocks (generator: the engine's own zone rules, luxon over the runtime ICU data as src/shared/tz, written as
    spans of one UTC offset; the abbreviation from the IANA tzdb): the birthplace's over the birth cycles, the "now"
    place's over the window. Every date and time is shown on the clock its place kept at that instant (a polar winter
    event in CET, the summer birth in CEST), never at the birth's own offset. */
const TZB = D.birth.tz, TZN = D.window.tz;
function clockAt(tz, jd) {
  const s = tz.spans.find(([a, b]) => a <= jd && jd < b);
  if (!s) { K.util.err(`instrument ${ID}: no clock for jd ${jd} (${tz.zone || 'fixed offset'})`); return { off: 0, z: 'UTC' }; }
  return { off: s[2], z: s[3] || (tz.zone ? J.zabbr(tz.zone) : J.zabbr(c.time.zone)) };
}
/** "2026-12-07 10:48 IST", "1995-01-02 22:20 CET": a date and time on its place's clock at that instant. */
const fdt = (tz, jd) => { const k = clockAt(tz, jd); return `${J.fDT(jd, k.off)} ${k.z}`; };
const fdate = (tz, jd) => J.fDate(jd, clockAt(tz, jd).off);
const ftime = (tz, jd) => J.fTime(jd, clockAt(tz, jd).off);
/** The birth as the chart states it (civil date and time; jdUt is UT1, so fDT could read a minute early), named on its
    own clock; with the time unknown, the civil date only. */
const BD = c.input.dateTime; const BDATE = `${BD.year}-${J.p2(BD.month)}-${J.p2(BD.day)}`;
const ZB = TK ? clockAt(TZB, D.birth.jdUt).z : null;
const BIRTH_TXT = TK ? `${BDATE} ${J.p2(BD.hour)}:${J.p2(BD.minute)} ${ZB}` : `${BDATE}, time unknown`;
const BIRTH_WORD = TK ? 'Birth' : 'Birth day';
const DAY = TK ? null : D.birth.day;                               // the birth day [start, end] (jdUt): local midnight to midnight
const F = { lab: '600 12px Inter', mk: '600 10px Inter', num: '400 10px Inter', tag: '400 10px Inter', pin: '600 10px Inter', lw: '400 10px Inter', ge: '400 10px Inter', cap: '400 10px Inter', capB: '600 10px Inter', ro1: '600 13px Inter', ro2: '400 11px Inter', ro3: '400 10px Inter' };
const ASC = 0.969, DESC = 0.242;                                   // Inter's em box (the kit's text boxes)
const DOT = 4, SUN_R = 7, KR = 7, KR_SUN = 10.5;                  // a dot's room (KR: texts keep 3 px clear of it)
const DAY_W = DOT + 0.75, END_TICK = 3.5;                          // the birth-day capsule's half width; an end tick's half length
const CLR = 1.5;                                                   // every text keeps 1.5 px clear of a data stroke's edge
const MIN_PIECE = 1.5;
const rise = (ab) => 0.42 * 0.68 * ab * 1.35;                      // chart.js: the C / R superscript sits this far above the baseline
/** Event words: [word, gloss, Sanskrit?]. GE_NOTE names the measure behind every "greatest elongation" here. */
const EV = { conj: ['conjunction'], conjSup: ['superior conjunction'], conjInf: ['inferior conjunction'], opp: ['opposition'],
  geEast: ['greatest elongation east'], geWest: ['greatest elongation west'], asta: ['asta', 'enters the orb', 1], udaya: ['udaya', 'leaves the orb', 1],
  vakri: ['vakrī', 'station retrograde', 1], margi: ['mārgī', 'station direct', 1] };
/** The greatest elongation drawn and printed here is in longitude; the almanacs' greatest angular separation (from λ
    and β) differs by what the generator measured over every greatest elongation this dial can show (D.geSep). */
/** a range's bound, rounded outwards (the lower down, the upper up) so the range holds its own extremes (a single value
    is truncated; a bound is not) */
const bound = (x, dp, up) => { const f = 10 ** dp; return (up ? Math.ceil(x * f - 1e-9) : Math.floor(x * f + 1e-9)) / f; };
const GS = D.geSep; const hrs = (h, up) => { const v = bound(h, 1, up); return `${Math.abs(v).toFixed(1)} h ${v < 0 ? 'before' : 'after'}`; };
const GE_NOTE = `in longitude: e = λ − λ☉ at its extremum (de/dt = 0). Almanacs list the greatest angular separation (λ and β); over the ${GS.n} greatest elongations this dial can show it falls from ${hrs(GS.minHours, false)} to ${hrs(GS.maxHours, true)} (earlier in ${GS.earlier} of ${GS.n}), is ${bound(GS.minExtraDeg, 4, false).toFixed(4)}° to ${bound(GS.maxExtraDeg, 2, true).toFixed(2)}° larger, and on another date in ${GS.otherDate} of ${GS.n}`;
const GE_NOTE_SHORT = 'in longitude (de/dt = 0), not the greatest angular separation almanacs list';
const LEG = { far: ['far leg', 'through superior conjunction (greatest elongation to greatest elongation)', 'far'], near: ['near leg', 'through inferior conjunction (greatest elongation to greatest elongation)', 'near'] };   // [name, gloss, the word on the lane]
const NODE_NOTE = 'Rāhu and Ketu are never combust (astro-core §7.2) and have no track on this dial';
const UNK_NOTE = 'the birth time is unknown: the band is the graha’s path through the birth day (local midnight to midnight), the ring its middle; no instant of the day is assumed';

/* ---------------------------------------------------------------------------------------------
   Page state, query, seeded faults (the fail-closed path)
   --------------------------------------------------------------------------------------------- */
const REEL = qs.get('reel') === '1'; const QAT = qs.get('at'); const QF = qs.get('focus'); const FAULT = qs.get('fault');
const W0 = D.window.t0, W1 = D.window.t1;
const reelT = (f) => D.window.reel[0] + (D.window.reel[1] - D.window.reel[0]) * Math.max(0, Math.min(1, f));
const QM = qs.get('mode');
const st = { mode: REEL || QAT || QM === 'transit' || QM === 'instant' ? 'instant' : 'birth', S: null, V: null, ck: new Map(),
  items: null, ghosts: [], ghostT: 0, marks: {}, fresh: {}, rendering: false, withheld: false, withheldWhy: '', spoken: '', saidT: null, ruleKey: '', booted: false };
K.bus.state.focus = { kind: 'graha', id: GR[QF] && QF !== 'As' ? QF : 'Ve' }; // Ve: combust and 7 h from superior conjunction at the reference birth (the dial's question in one graha)
// ?at= (a Julian day) outside the oracle window (R-G): clamped to the window's nearer end, never silently: a note above
// the dial says what the link asked and what the page shows (atSay). One that is not a number is named, and the view
// stays at now. The asked instant is printed in UTC (no clock is looked up outside the series)
const AT_ASK = !REEL && QAT && QAT.trim() !== '' && isFinite(+QAT) ? +QAT : null; const AT_BAD = !REEL && !!QAT && AT_ASK === null;
const AT_CLAMP = AT_ASK !== null && !(AT_ASK >= W0 && AT_ASK <= W1) ? Math.min(W1, Math.max(W0, AT_ASK)) : null;
if (AT_ASK !== null) K.bus.state.instant = AT_CLAMP !== null ? AT_CLAMP : AT_ASK;
if (REEL) K.bus.state.instant = reelT(K.motion.frame || 0);
const MODE0 = st.mode, INSTANT0 = K.bus.state.instant;
if (FAULT === 'span') { const a = D.birth.cycles.Ju.arcs.find((x) => x.kind === 'vakra'); a.t1 += 0.01; a.e1 += 0.5; }
if (FAULT === 'cr' && TK) D.birth.rows.Me.combust = !D.birth.rows.Me.combust;
if (FAULT === 'cr' && !TK) D.birth.rows.Me.e0 += 0.01;
const focusId = () => { const f = K.bus.state.focus; return f && f.kind === 'graha' && GR[f.id] && f.id !== 'As' ? f.id : null; };

/* ---------------------------------------------------------------------------------------------
   Series (kit §2 extension): a patch (finer uniform sub-series near the solar disc or a sharp feature) when one covers
   t, else the main series; λ by the kit's angular Hermite. The exact rows: the oracle's λ and speed at whole days
   from now (the step grid), used as they are whenever the instant is one of them.
   --------------------------------------------------------------------------------------------- */
function segOf(Sr, t) { for (const P of Sr.patches || []) if (P.t0 <= t && t <= P.t0 + (P.n - 1) * P.stepDays) return P; return Sr; }
const lonAt = (p, t) => K.series.atUniform(segOf(D.series[p], t), t);
const ROWS = D.rows;
/** The exact row at t (an instant a whole number of days from now, to 1 ms), else −1. */
function rowAt(t) { const k = Math.round((t - ROWS.t0) / ROWS.stepDays); return k >= 0 && k < ROWS.n && Math.abs(ROWS.t0 + k * ROWS.stepDays - t) < 1e-8 ? k : -1; }

/* ---------------------------------------------------------------------------------------------
   The view: birth rows (generator = the state's engine chart, checked) or the instant (an exact row, else Hermite; C,
   R, orb, leg and sense by containment). With the birth time unknown, Birth is the birth day: per graha its e range
   and the C / R spans clipped to the day (the generator's), never a value at the engine's noon working instant. An
   instant outside the oracle window is never clamped silently: ?at= beyond it is clamped to its nearer end, and a note
   above the dial says so (R-G); any other such instant (the time bar reaches none) withholds the dial, and the view
   says why.
   --------------------------------------------------------------------------------------------- */
const inSpans = (sp, t) => !!sp && sp.some(([a, b]) => a <= t && t < b);
const spanVal = (sp, t) => { const s = sp && sp.find(([a, b]) => a <= t && t < b); return s ? s[2] : null; };
const spanKind = (sp, t) => { const s = sp && sp.find(([a, b]) => a <= t && t < b); return s ? s[3] : null; };   // the orb's kind: "direct" | "retrograde"
const cycleAt = (p, t) => D.cycles[p].find((cy) => cy.from <= t && t < cy.to) || null;
function legAt(cy, t) { if (!cy || !cy.legs.length) return null; const L = cy.legs.find((l) => l.t0 <= t && t < l.t1); const z = cy.legs[cy.legs.length - 1]; return L || (t === z.t1 ? z : null); }
/** The chart's R rule (core.js isRetro): mean nodes are not marked. */
const shownR = (p, retro) => !!retro && !(NODES.has(p) && meanNodes);
/** The C / R superscripts: only a state that holds (all day, when the time is unknown); a part-day state has none. */
const marks = (p, r) => (p === 'Su' ? '' : `${r.retro === true && shownR(p, true) ? 'R' : ''}${r.combust === true ? 'C' : ''}`);
/** A part-day span set (unknown time): whole day → true, none → false, else null (it changes during the day). */
const allDay = (sp) => sp.length === 1 && sp[0][0] <= DAY[0] && sp[0][1] >= DAY[1];
const tri = (sp) => (allDay(sp) ? true : sp.length ? null : false);
function viewOf(mode) {
  const rows = {}, cycles = {};
  if (mode === 'birth' && !TK) {
    const alt = {};
    for (const p of PLANETS) {
      if (p === 'Su') { rows.Su = { e: 0, day: null, retro: false, combust: false, orb: null, orbKind: null, leg: null, sense: null }; continue; }
      const u = D.birth.rows[p]; const cy = CYC.includes(p) ? D.birth.cycles[p] : null; if (cy) cycles[p] = cy; const L = INNER.has(p) ? legAt(cy, DAY[0]) : null;
      const nx = cy && D.birth.next && D.birth.next[p]; if (nx) alt[p] = nx.cycle;   // a cycle begins inside the day: the birth falls in one or the other
      const orbs = u.orb ? [...new Set(u.orb.map((x) => `${x[2]}|${x[3]}`))] : [];
      rows[p] = { day: u, e: sdiff(u.e0 + u.sweep / 2, 0), speed: null, retro: tri(u.vakra), combust: tri(u.combust), cSpans: u.combust, rSpans: u.vakra,
        orb: orbs.length === 1 ? u.orb[0][2] : null, orbKind: orbs.length === 1 ? u.orb[0][3] : null, leg: u.leg0 === u.leg1 ? u.leg0 : null, sense: L ? L.sense : cy ? cy.sense : null };
    }
    return { mode, t: DAY[0], unknown: true, rows, cycles, alt, sun: null, tz: TZB, edge: null, outside: false, exact: false };
  }
  if (mode === 'birth') {
    const t = D.birth.jdUt;
    for (const p of PLANETS) { const r = D.birth.rows[p]; const cy = CYC.includes(p) ? D.birth.cycles[p] : null; if (cy) cycles[p] = cy; const L = INNER.has(p) ? legAt(cy, t) : null;
      rows[p] = { lon: r.lon, speed: r.speed, e: r.e, retro: r.retro, combust: r.combust, orb: r.orb, orbKind: r.orbKind || null, leg: r.leg || null, sense: L ? L.sense : cy ? cy.sense : null }; }
    return { mode, t, rows, cycles, alt: {}, sun: rows.Su.lon, tz: TZB, edge: null, outside: false, exact: true };
  }
  const t = K.bus.instantJd(); const base = { mode, t, tz: TZN, alt: {} };
  if (!(t >= W0 && t <= W1)) return { ...base, rows: {}, cycles: {}, sun: null, edge: null, outside: true, exact: false };
  const k = rowAt(t); const exact = k >= 0; const sun = exact ? ROWS.lon.Su[k] : lonAt('Su', t);
  for (const p of PLANETS) {
    const lon = exact ? ROWS.lon[p][k] : lonAt(p, t); const cyc = CYC.includes(p); const cy = cyc ? cycleAt(p, t) : null; if (cyc) cycles[p] = cy; const L = INNER.has(p) ? legAt(cy, t) : null;
    rows[p] = { lon, speed: exact ? ROWS.speed[p][k] : null, e: p === 'Su' ? 0 : sdiff(lon, sun), retro: p === 'Su' ? false : inSpans(D.spans[p].vakra, t),
      combust: cyc ? inSpans(D.spans[p].asta, t) : false, orb: cyc ? spanVal(D.spans[p].orb, t) : null, orbKind: cyc ? spanKind(D.spans[p].orb, t) : null, leg: L ? L.leg : null, sense: L ? L.sense : cy ? cy.sense : null };
  }
  return { ...base, rows, cycles, sun, edge: t === W1 ? 'end' : t === W0 ? 'start' : null, outside: false, exact };
}
const whenTxt = (V) => (V.mode === 'birth' ? (TK ? 'at birth' : 'during the birth day') : `at ${fdt(V.tz, V.t)}`);
/** R-G: the words for an ?at= the page could not show as asked (outside the series, or not a number), or ''. While the
    view is still at the instant the link opened at, they say what the page shows; once it moves (a step, N, Birth),
    what the link asked and where the page opened, so they never name an instant the page no longer shows. */
const atMoved = () => (AT_BAD ? st.mode !== 'instant' || K.bus.state.instant !== 'now' : st.mode !== 'instant' || K.bus.state.instant !== AT_CLAMP);
// (the instant the link asked, in UTC; one beyond the calendar's years 1–9999 (JS Date ends ±1e8 days from 1970) is
// named by its number as the link gave it: no calendar date is printed that the page cannot make)
const AT_YEARS = [1, 9999];
function atAsked() { const dt = Math.abs(AT_ASK - 2440587.5) <= 1e8 ? J.wall(AT_ASK, 0) : null;
  return dt && dt.y >= AT_YEARS[0] && dt.y <= AT_YEARS[1] ? `${J.fDT(AT_ASK, 0)} UTC` : `JD ${QAT.trim()} (no calendar date: outside the years ${AT_YEARS[0]}–${AT_YEARS[1]})`; }
function atSay() {
  if (!AT_BAD && AT_CLAMP === null) return ''; const was = atMoved();
  if (AT_BAD) return `The link’s ?at= “${QAT}” is not a Julian day: the ${was ? 'page opened' : 'view is'} at now.`;
  const after = AT_ASK > W1, span = `${fdate(TZN, W0)} to ${fdate(TZN, W1)}, now ± 400 days`;
  return `The link ${was ? 'asked' : 'asks'} for ${atAsked()}, ${after ? 'after' : 'before'} the series this page has (${span}): ${was ? 'the page opened at' : 'it shows'} ${fdt(TZN, AT_CLAMP)}, its ${after ? 'end' : 'start'}, instead.`;
}
const atNoteHtml = () => (atSay() ? `<div class="callout sy-at" role="note" data-at="${AT_BAD ? 'unread' : AT_ASK > W1 ? 'after' : 'before'}" data-moved="${atMoved() ? 1 : 0}">${J.ico('warn', 's14')}<span>${esc(atSay())}</span></div>` : '');
function syncAtNote() { const n = document.querySelector('.sy-at'); if (!n) return; const m = atMoved() ? '1' : '0'; if (n.dataset.moved === m) return; n.dataset.moved = m; n.querySelector(':scope > span').textContent = atSay(); }
const SPD_GAP = 'Between whole days from now the daily motion is not printed: the dial interpolates the oracle series there, and the motion’s last digit would not be the oracle’s. The time bar’s ← / → land on whole days.';
/** A local time in the birth day (unknown time: when a state begins or ends). */
const dayTime = (jd) => `${ftime(TZB, jd)} ${clockAt(TZB, jd).z}`;
/** A part-day span set in words: "from 15:18 IST", "until 09:12 IST", "from … to …". */
const spanWords = (sp) => sp.map(([a, b]) => (a <= DAY[0] ? `until ${dayTime(b)}` : b >= DAY[1] ? `from ${dayTime(a)}` : `from ${dayTime(a)} to ${dayTime(b)}`)).join(' and ');
const side = (e) => (e >= 0 ? 'east' : 'west');
/** e (signed, truncated to 1′) as the tables print it. */
const eTxt = (e) => J.signed(e, J.absDm);
/** The birth day's e as a short range in time order: the day's start → its end (truncated to 1′, signed). */
const dayRange = (u) => `${eTxt(u.e0)} → ${eTxt(u.e1)}`;
/** The birth day's e in words, in time order (the day's start to its end; a greatest elongation inside the day named). */
function dayWords(u) {
  const a = u.e0, b = u.e1; const sameSide = (a >= 0) === (b >= 0);
  const ext = u.lo < Math.min(u.e0, u.e0 + u.sweep) - 1e-9 ? u.lo : u.hi > Math.max(u.e0, u.e0 + u.sweep) + 1e-9 ? u.hi : null;
  return `${sameSide ? `from ${J.absDm(Math.abs(a))} to ${J.absDm(Math.abs(b))} ${side(a)}` : `from ${J.absDm(Math.abs(a))} ${side(a)} to ${J.absDm(Math.abs(b))} ${side(b)}`} of the Sun${ext !== null ? `, turning at ${J.absDm(Math.abs(ext))}` : ''}`;
}
/** The C / R state in words: known time from the flag; unknown time all day, never, or from / until when it changes. */
function rWords(p, r) { if (r.retro === null) return `retrograde ${spanWords(r.rSpans)}`; return r.retro ? 'retrograde' : 'direct'; }
function cWords(p, r) { if (r.combust === null) return `combust ${spanWords(r.cSpans)}`; return r.combust ? (r.day ? 'combust all day' : 'combust') : ''; }
/** One graha's spoken line (INSTRUMENTS T1-10: "Mercury 2°46′ east of the Sun, far side, direct, combust"). */
function spoken(p, r) {
  if (p === 'Su') return 'Sun, the reference, at the top';
  const parts = [r.day ? `${GR[p].en} ${dayWords(r.day)} during the birth day` : `${GR[p].en} ${J.absDm(Math.abs(r.e))} ${side(r.e)} of the Sun`];
  if (r.leg) parts.push(`${r.leg} side`);
  if (NODES.has(p)) parts.push('never combust, no track'); else { parts.push(rWords(p, r)); const cw = cWords(p, r); if (cw) parts.push(cw); }
  const nx = r.day && D.birth.next && D.birth.next[p]; if (nx) parts.push(`a new cycle begins at ${dayTime(nx.jdUt)} with the ${EV[nx.kind][0]} (before or after the birth: unknown), so both cycles are drawn`);
  return parts.join(', ');
}
/** The events the companions list for graha p: its cycle's, and where a new cycle begins inside the birth day (unknown
    time) the next cycle's after it (the shared conjunction once), in time order. */
const evsOf = (V, p) => { const cy = V.cycles[p], nx = V.alt && V.alt[p]; if (!cy) return []; if (!nx) return cy.events;
  const ids = new Set(cy.events.map((x) => x.id)); return cy.events.concat(nx.events.filter((x) => !ids.has(x.id))).sort((a, b) => a.jdUt - b.jdUt); };
const cyKey = (V, p) => { const cy = V.cycles[p]; const nx = V.alt && V.alt[p]; return cy ? `${p}|${cy.start}|${V.unknown ? 'day' : ''}|${nx ? nx.start : ''}` : ''; };
/** T-EQ keys: the dial's labels and the motion table's rows carry the same (a range "lo..hi" for a birth day). */
const keyE = (p, r) => (p === 'Su' ? 0 : r.day ? `${r.day.lo}..${r.day.hi}` : r.e);
const keyC = (r) => (r.combust === null ? 'part' : r.combust ? 1 : 0);
const keyR = (p, r) => (r.retro === null ? 'part' : shownR(p, r.retro) ? 1 : 0);

/* ---------------------------------------------------------------------------------------------
   Geometry: boxes, the frame's inverse, exact circle ∩ box intervals (in e), arc pieces
   --------------------------------------------------------------------------------------------- */
/** The dial between its caption rows. The top row stands CAP_GAP px under the title row's controls and the two bottom
    rows CAP_GAP px over the rule line (ink to ink), whatever the width; the dial (B ≤ 600, radii × B/600, text
    unscaled) is centred in what is left, its numerals ≥ 3 px from a row, so the slack falls between rows and dial. */
const ROW = 14, CGAP = 3, NUM_H = 0.6055 * 10, CAP_GAP = 8, BOT_ROWS = 2, ROW_INK = (ROW - (ASC + DESC) * 10) / 2;
let GEO = null;
function geometry(el) {
  const W = Math.floor(el.clientWidth), H = Math.floor(el.clientHeight); const key = `${W}x${H}`; if (GEO && GEO.key === key) return GEO.g;
  const card = el.closest('.icard'); const mt = el.getBoundingClientRect().top; const hd = card && card.querySelector('.ic-h'); const rl = card && card.querySelector('.ic-rule');
  const hb = hd ? Math.max(...[hd, ...hd.querySelectorAll('.seg, .ic-t, .h-note')].map((e) => e.getBoundingClientRect().bottom)) : mt;
  const t0 = Math.max(0, hb + CAP_GAP - ROW_INK - mt); const bEnd = Math.min(H, rl ? rl.getBoundingClientRect().top - CAP_GAP + ROW_INK - mt : H);
  const top = t0 + ROW + CGAP, bot = bEnd - ROW * BOT_ROWS - CGAP; const numW = Math.max(...[30, 60, 90].map((e) => J.tw(`+${e}°`, F.num)));
  const k = Math.min(1, (bot - top - 2 * NUM_H) / (2 * RING.num), (W / 2 - 1 - 3 - numW) / RING.rim);
  const R = (x) => x * k; const g = { W, H, B: 600 * k, k, R, cx: W / 2, cy: (top + bot) / 2, capTop: t0 + ROW / 2, capBot: bEnd - ROW * BOT_ROWS + ROW / 2, hubR: R(RING.Mo) - 3 };
  GEO = { key, g }; return g;
}
const laneR = (g, p, leg) => g.R(INNER.has(p) ? RING[p][leg === 'near' ? 1 : 0] : RING[p]);
const ovl = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const boxDist = (b, x, y) => { const u = Math.max(b[0] - x, 0, x - b[2]), v = Math.max(b[1] - y, 0, y - b[3]); return Math.sqrt(u * u + v * v); };
const boxFar = (b, x, y) => { const u = Math.max(Math.abs(b[0] - x), Math.abs(b[2] - x)), v = Math.max(Math.abs(b[1] - y), Math.abs(b[3] - y)); return Math.sqrt(u * u + v * v); };
const inBox = (b, x, y) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
/** K.audit.segHitsBox without its allocations: clipT's clip of the segment by the box's four edges (the same arithmetic,
    edge by edge), true where more than 1e-6 of the segment's parameter lies inside */
function segHits(x1, y1, x2, y2, b) {
  const dx = x2 - x1, dy = y2 - y1; let t0 = 0, t1 = 1, p, q;
  p = -dx; q = x1 - b[0]; if (Math.abs(p) < 1e-12) { if (q < 0) return false; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
  p = dx; q = b[2] - x1; if (Math.abs(p) < 1e-12) { if (q < 0) return false; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
  p = -dy; q = y1 - b[1]; if (Math.abs(p) < 1e-12) { if (q < 0) return false; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
  p = dy; q = b[3] - y1; if (Math.abs(p) < 1e-12) { if (q < 0) return false; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
  return t0 < t1 && t1 - t0 > 1e-6;
}
const segBox = (s, b) => !(Math.max(s[0][0], s[1][0]) < b[0] || Math.min(s[0][0], s[1][0]) > b[2] || Math.max(s[0][1], s[1][1]) < b[1] || Math.min(s[0][1], s[1][1]) > b[3]) && segHits(s[0][0], s[0][1], s[1][0], s[1][1], b);   // (bounding boxes first)
function segSeg(a, b, p, q) { const d = (b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0]); if (Math.abs(d) < 1e-12) return false;
  const u = ((p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0])) / d, v = ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / d; return u > 0 && u < 1 && v > 0 && v < 1; }
const segSegDist = (a, b, p, q) => (segSeg(a, b, p, q) ? 0 : Math.min(segPt(a, b, p), segPt(a, b, q), segPt(p, q, a), segPt(p, q, b)));
function segPt(a, b, p) { const dx = b[0] - a[0], dy = b[1] - a[1]; const L = dx * dx + dy * dy; const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; const u = a[0] + t * dx - p[0], v = a[1] + t * dy - p[1]; return Math.sqrt(u * u + v * v); }
/** e at a point (the inverse of the F2 frame with sun = 0) */
function eOf(f, x, y) { const th = Math.atan2(y - f.cy, x - f.cx) / RAD; return sdiff(f.sense < 0 ? -90 - th : th + 90, 0); }
const eOfTheta = (f, th) => (f.sense < 0 ? -90 - th / RAD : th / RAD + 90);
/** The e-intervals where the circle r of frame f lies inside box b: exact (the circle's crossings of the four edge
    lines, each gap tested at its midpoint); unwrapped [lo, hi] with lo in [−180, 180). */
function circleIn(f, r, b) {
  if (r <= 0 || !ringMeets(f, r, b)) return [];
  const th = [];
  for (const x of [b[0], b[2]]) { const u = (x - f.cx) / r; if (u > -1 && u < 1) { const a = Math.acos(u); th.push(a, -a); } }
  for (const y of [b[1], b[3]]) { const u = (y - f.cy) / r; if (u > -1 && u < 1) { const a = Math.asin(u); th.push(a, Math.PI - a); } }
  if (!th.length) return inBox(b, f.cx + r, f.cy) ? [[-180, 180]] : [];
  const T = 2 * Math.PI; const ts = th.map((a) => ((a % T) + T) % T).sort((a, z) => a - z); const out = [];
  for (let i = 0; i < ts.length; i++) { const a = ts[i], z = i + 1 < ts.length ? ts[i + 1] : ts[0] + T; if (z - a < 1e-12) continue; const m = (a + z) / 2;
    if (!inBox(b, f.cx + r * Math.cos(m), f.cy + r * Math.sin(m))) continue;
    const ea = eOfTheta(f, a), ez = eOfTheta(f, z); const lo = Math.min(ea, ez), hi = Math.max(ea, ez); const s = sdiff(lo, 0) - lo; out.push([lo + s, hi + s]); }
  return out;
}
const ovE = (a, b, lo, hi) => (a + -360 < hi && b + -360 > lo) || (a < hi && b > lo) || (a + 360 < hi && b + 360 > lo);   // (shifted −360, 0, +360)
const inE = (e, lo, hi) => (e + -360 >= lo && e + -360 <= hi) || (e >= lo && e <= hi) || (e + 360 >= lo && e + 360 <= hi);
/** a data arc {r, lo, hi, w} reaches into box B (with the clearance) */
/** the circle r meets box b (its nearest and farthest points straddle r) */
function ringMeets(f, r, b) {
  const dx0 = b[0] - f.cx, dx1 = b[2] - f.cx, dy0 = b[1] - f.cy, dy1 = b[3] - f.cy; const r2 = r * r;
  const nx = dx0 > 0 ? dx0 : dx1 < 0 ? -dx1 : 0, ny = dy0 > 0 ? dy0 : dy1 < 0 ? -dy1 : 0; if (r2 < nx * nx + ny * ny) return false;
  const fx = Math.max(-dx0, dx1), fy = Math.max(-dy0, dy1); return r2 <= fx * fx + fy * fy;
}
/** the arc (r, lo … hi) meets box b: decided by the box's angular extent where that is clear of the arc's ends (a
    disc round the box seen from the centre), else exactly (circleIn) */
function ringHit(f, r, lo, hi, b) {
  if (!ringMeets(f, r, b)) return false; if (hi - lo >= 360) return true;
  const mx = (b[0] + b[2]) / 2 - f.cx, my = (b[1] + b[3]) / 2 - f.cy; const dc = Math.hypot(mx, my), hd = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2;
  const w = (hi - lo) / 2; if (hd < dc * 0.98) { const del = Math.asin(hd / dc) / RAD; if (w + del < 179) { const off = Math.abs(sdiff(eOf(f, f.cx + mx, f.cy + my), lo + w));
    if (off > w + del + 1e-6) return false; if (off + del < w - 1e-6) return true; } }
  return circleIn(f, r, b).some(([x, y]) => ovE(x, y, lo, hi));
}
/** the circle r within box b lies wholly inside lo … hi (a box clear of the ends by its angular extent, else exactly) */
function ringWithin(f, r, lo, hi, b) {
  const mx = (b[0] + b[2]) / 2 - f.cx, my = (b[1] + b[3]) / 2 - f.cy; const dc = Math.sqrt(mx * mx + my * my), hd = Math.sqrt((b[2] - b[0]) ** 2 + (b[3] - b[1]) ** 2) / 2;
  if (hd < dc * 0.98) { const w = (hi - lo) / 2, del = Math.asin(hd / dc) / RAD; if (w + del < 179 && Math.abs(sdiff(eOf(f, f.cx + mx, f.cy + my), lo + w)) + del < w - 1e-6) return true; }
  return !circleIn(f, r, b).some(([u, v]) => !(u >= lo - 1e-9 && v <= hi + 1e-9));
}
const arcHits = (f, a, B) => { const G = grow(B, a.w + CLR); return (!a.bb || ovl(G, a.bb)) && ringHit(f, a.r, a.lo, a.hi, G); };
const hairHits = (f, h, B) => (!h.bb || ovl(B, h.bb)) && ringHit(f, h.r, h.lo, h.hi, B);
/** The bounding box of an arc's stroke (ends and every axis extreme within it), grown by the half width w. */
function arcBox(f, r, lo, hi, w) {
  const xs = [], ys = []; const at = (e) => { const [x, y] = f.pt(e, r); xs.push(x); ys.push(y); }; at(lo); at(hi);
  for (let k = -720; k <= 720; k += 90) { const e = eOfTheta(f, k * RAD); for (const s of [-720, -360, 0, 360, 720]) if (e + s > lo && e + s < hi) at(e + s); }
  return [Math.min(...xs) - w, Math.min(...ys) - w, Math.max(...xs) + w, Math.max(...ys) + w];
}
/** [a, b] (a < b, unwrapped e) minus the cuts (each tried at ±360 shifts). */
function subtract(a, b, cuts) {
  const cs = []; for (const [c0, c1] of cuts) for (const s of [-720, -360, 0, 360, 720]) { const x0 = c0 + s, x1 = c1 + s; if (x1 > a && x0 < b) cs.push([Math.max(a, x0), Math.min(b, x1)]); }
  cs.sort((p, q) => p[0] - q[0]); const out = []; let at = a;
  for (const [x0, x1] of cs) { if (x0 > at) out.push([at, x0]); at = Math.max(at, x1); } if (at < b) out.push([at, b]); return out;
}
/** A dash 4/3 scaled so the stroke begins and ends on a dash (a true end is never a gap): [dash, gap] or null (solid). */
function dashFit(L) { if (L < 7) return null; const n = Math.max(1, Math.round((L - 4) / 7)); const k = L / (7 * n + 4); return [4 * k, 3 * k]; }
/** An arc on frame f at radius r from a to b, broken by cuts (hairlines only); pieces ≥ 1.5 px, split below 180°. */
function arcPieces(S, layer, f, r, a, b, cuts, cls, attrs, ea, eb, dashed) {
  let n = 0;
  for (const [x0, x1] of subtract(a, b, cuts)) {
    if ((x1 - x0) * RAD * r < MIN_PIECE) continue; const parts = Math.ceil((x1 - x0) / 179);
    for (let i = 0; i < parts; i++) { const u0 = i ? x0 + ((x1 - x0) * i) / parts : x0, u1 = i === parts - 1 ? x1 : x0 + ((x1 - x0) * (i + 1)) / parts;
      const ta = u0 === a && ea ? ` data-a="${ea.e}"${ea.ev ? ` data-aev="${ea.ev}"` : ''}` : ''; const tb = u1 === b && eb ? ` data-b="${eb.e}"${eb.ev ? ` data-bev="${eb.ev}"` : ''}` : '';
      const da = dashed ? dashFit((u1 - u0) * RAD * r) : null; const sty = da ? ` style="stroke-dasharray:${r3(da[0])} ${r3(da[1])}"` : dashed ? ' style="stroke-dasharray:none"' : '';
      S.arc(layer, f, u0, u1, r, cls, `${attrs} data-v0="${u0}" data-v1="${u1}" data-rr="${r}"${ta}${tb}${sty}`); n++; }
  }
  return n;
}

/* ---------------------------------------------------------------------------------------------
   The model of one view: tracks / lanes, arcs, connectors and the drawn pieces (all in e on the elongation frame)
   --------------------------------------------------------------------------------------------- */
/** An arc of a cycle as an e interval: [lo, hi] (unwrapped) with the end events at each side. */
function arcIv(a) { const up = a.sweep >= 0; return { lo: up ? a.e0 : a.e0 + a.sweep, hi: up ? a.e0 + a.sweep : a.e0, ea: { e: up ? a.e0 : a.e1, ev: up ? a.ev0 : a.ev1 }, eb: { e: up ? a.e1 : a.e0, ev: up ? a.ev1 : a.ev0 } }; }
const SAME_E = 1e-6;   // two cycles' ends within this (an asta end is solved at |e| = orb in both) are one end
/** The arcs of graha p's cycle cy, with cz the cycle that begins inside the birth day (unknown time; else null): the
    birth falls in one or the other, so each arc is paired with its twin in cz (by kind, lane and order; the generator
    checks that they pair). The drawn arc is what both cycles share (determinate); where one end differs, the stretch
    between the two candidate ends is an undetermined stub (caution), its ends the two cycles' events. */
function arcsOf(cy, cz) {
  const out = []; if (!cy) return out; const twin = {};
  if (cz) for (const b of cz.arcs) (twin[`${b.kind}|${b.lane || ''}`] || (twin[`${b.kind}|${b.lane || ''}`] = [])).push(b);
  const seen = {};
  for (const a of cy.arcs) {
    if (a.kind === 'asta' && KALAMSHA) continue; const A = arcIv(a); const k = `${a.kind}|${a.lane || ''}`; const n = (seen[k] = (seen[k] || 0) + 1) - 1;
    const b = cz && twin[k] && twin[k][n]; if (cz && !b) { K.util.err(`instrument ${ID}: ${cy.body} ${a.kind} has no twin in the cycle beginning in the birth day`); }
    if (!b) { out.push({ kind: a.kind, lane: a.lane || null, ...A, und: [] }); continue; }
    const B0 = arcIv(b); const sh = 360 * Math.round((A.lo - B0.lo) / 360); const B = { ...B0, lo: B0.lo + sh, hi: B0.hi + sh, ea: { ...B0.ea, e: B0.ea.e + sh }, eb: { ...B0.eb, e: B0.eb.e + sh } };
    const und = []; let lo = A.lo, hi = A.hi, ea = A.ea, eb = A.eb;
    if (Math.abs(A.lo - B.lo) > SAME_E) { const [inn, out_] = A.lo > B.lo ? [A, B] : [B, A]; lo = inn.lo; ea = inn.ea; und.push({ lo: out_.lo, hi: inn.lo, ea: out_.ea, eb: inn.ea, side: 'lo' }); }
    if (Math.abs(A.hi - B.hi) > SAME_E) { const [inn, out_] = A.hi < B.hi ? [A, B] : [B, A]; hi = inn.hi; eb = inn.eb; und.push({ lo: inn.hi, hi: out_.hi, ea: inn.eb, eb: out_.eb, side: 'hi' }); }
    out.push({ kind: a.kind, lane: a.lane || null, lo, hi, ea, eb, und });
  }
  return out;
}
function model(g, V) {
  const tracks = [], arcs = [], cons = [], unds = [];
  for (const p of CYC) {
    const cy = V.cycles[p]; if (!cy) continue; const cz = (V.alt && V.alt[p]) || null;
    if (INNER.has(p)) { // both lanes span the cycle's own greatest elongations (both cycles' where the birth falls in either); a connector at each
      const ge = (k) => [cy, ...(cz ? [cz] : [])].map((x) => x.events.find((y) => y.kind === k));
      const gEs = ge('geEast'), gWs = ge('geWest'); const gE = gEs.reduce((a, b) => (b.e > a.e ? b : a)), gW = gWs.reduce((a, b) => (b.e < a.e ? b : a));
      for (const lane of ['far', 'near']) tracks.push({ p, lane, r: laneR(g, p, lane), lo: gW.e, hi: gE.e, full: false, ea: { e: gW.e, ev: gW.id }, eb: { e: gE.e, ev: gE.id } });
      for (const x of [...gWs, ...gEs]) cons.push({ p, e: x.e, ev: x.id, kind: x.kind, jd: x.jdUt, und: !!cz });
    } else tracks.push({ p, lane: null, r: laneR(g, p), lo: -180, hi: 180, full: true });
    for (const a of arcsOf(cy, cz)) { const i = arcs.length; arcs.push({ i, p, ...a, r: laneR(g, p, a.lane) });
      for (const u of a.und) unds.push({ p, kind: a.kind, lane: a.lane, r: laneR(g, p, a.lane), lo: u.lo, hi: u.hi, ea: u.ea, eb: u.eb, of: i }); }
  }
  // drawn pieces per lane: asta only (3 px), vakra only (dash), both (3 px dashed: the two legend textures composed)
  const pieces = [];
  for (const a of arcs) {
    const other = arcs.filter((b) => b.p === a.p && b.lane === a.lane && b.kind !== a.kind);
    for (const [x0, x1] of subtract(a.lo, a.hi, other.map((b) => [b.lo, b.hi]))) pieces.push({ kind: a.kind, arcs: [a.i], x0, x1, a });
    if (a.kind === 'asta') for (const b of other) for (const s of [-360, 0, 360]) { const x0 = Math.max(a.lo, b.lo + s), x1 = Math.min(a.hi, b.hi + s); if (x1 > x0) pieces.push({ kind: 'both', arcs: [a.i, b.i], x0, x1, a }); }
  }
  return { tracks, arcs, cons, pieces, unds };
}

/* ---------------------------------------------------------------------------------------------
   Build (one function of the instant): fixed texts (numerals, captions, readout) → dots, node pins, chevrons → node
   pin names → lane names → track names (reserved) → the focus graha's greatest-elongation values → labels → track
   names drawn where their own label is not beside them → hairlines broken around text; asta, vakra and connectors
   whole → dots (a birth day: its band and ring), ☉ → hit targets (24 px, one per graha in kakṣyā order, then the
   labels). S.items records every keyed text's place (the cross-fade compares it with the
   last frame's).
   --------------------------------------------------------------------------------------------- */
/** The birth day's mark (unknown time): the region the graha's dot (r DOT) sweeps from the day's start to its end, a
    hollow caution capsule along the track (no instant of the day is assumed; a short day is a ring). Its two arcs run
    lo → hi at r ± DOT, its caps are the dot at each end; registered as a polyline. */
function capsule(S, fe, r, lo, hi, cls, attrs) {
  const A = (e, rr) => fe.pt(e, rr); const sw = fe.sense < 0 ? 0 : 1; const ro = r + DOT, ri = r - DOT;
  const P = [A(lo, ro), A(hi, ro), A(hi, ri), A(lo, ri)];
  const d = `M${r3(P[0][0])} ${r3(P[0][1])}A${r3(ro)} ${r3(ro)} 0 0 ${sw} ${r3(P[1][0])} ${r3(P[1][1])}A${DOT} ${DOT} 0 0 ${sw} ${r3(P[2][0])} ${r3(P[2][1])}A${r3(ri)} ${r3(ri)} 0 0 ${1 - sw} ${r3(P[3][0])} ${r3(P[3][1])}A${DOT} ${DOT} 0 0 ${sw} ${r3(P[0][0])} ${r3(P[0][1])}Z`;
  const pts = []; const n = Math.max(2, Math.ceil((hi - lo) * RAD * r / 2));
  for (let i = 0; i <= n; i++) pts.push(A(lo + ((hi - lo) * i) / n, ro));
  const cap = (e, s0) => { const c0 = A(e, r); const ux = (c0[0] - fe.cx) / r, uy = (c0[1] - fe.cy) / r; const t = A(e + s0 * 0.01, r); let tx = t[0] - c0[0], ty = t[1] - c0[1]; const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
    for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; pts.push([c0[0] + DOT * (ux * Math.cos(a) + tx * Math.sin(a)), c0[1] + DOT * (uy * Math.cos(a) + ty * Math.sin(a))]); } };
  cap(hi, 1); for (let i = n; i >= 0; i--) pts.push(A(lo + ((hi - lo) * i) / n, ri)); cap(lo, -1); pts.push(pts[0]);
  const k = S._reg(pts.slice(1).map((q, i) => [pts[i][0], pts[i][1], q[0], q[1]]), cls);
  S.add('ink', `<path class="${cls}" data-k="${k}" d="${d}"${attrs}/>`); return k;
}
/** The scene at one instant: laid out once; where that leaves something without a place (or a label on the packer's
    last resort: across the Sun, or past that by its own track past its own end tick or on a leader along its own
    track), laid out again in a fixed order of alternatives, each from the same instant (so still one function of it),
    and the first with the fewest labels unplaced (a name before every other mark), then the fewest things unplaced,
    then the fewest labels on a last resort kept (such a label counts as unplaced for the alternatives while one may
    still give it a place by the rules), then the shortest longest leader: (0) the labels without a place laid out before every other (each takes its own best room;
    the others, among them one that took that room in the first layout, then find theirs, tier 5's polar scan
    included), (1) a value that needs a leader laid out after the other labels, not before them, where a label found no
    place, (2) a graha's travel chevron laid out after the labels where its label found no place (the chevron then
    takes the room the label leaves: ahead, behind or beside), (3) the focus graha's greatest-elongation values before
    every label where one found no place, (4) where something is still unplaced, the values first, then the values
    after with the chevrons late, then both, (5) the labels still without a place laid out before every other, alone,
    then with (4)'s orders. A label that lost no place to another label had tier 5's polar scan in the first layout (S.lost):
    (0) and (5) are not laid out for it; one that lost none to a value or a chevron either has no alternative that can
    give it one, and none is laid out for it. Only the kept layout is drawn and marks what moved (st.fresh). The
    layouts share the packer's caches over the paper's fixed geometry (st.fc, st.scanC): each answers as it would
    alone. */
function build(g, V) {
  const f0 = { ...st.fresh }; let best = null, bestF = null; st.scanC = new Map(); st.fc = new Map();   // (tier 5's scan places and the packer's verdicts on the paper's fixed geometry, per label: the same in every layout tried)
  // (the score: the labels unplaced (a name before every other mark), then all things unplaced, then the labels laid
  // on the last resort, then the longest leader, to 0.01 px)
  const LBL = /^no place for the (\w+) label$/; const ldMax = (S) => Math.round(100 * Math.max(0, ...Object.values(S.labels).map((l) => (l.ld ? Math.hypot(l.ld.seg[1][0] - l.ld.seg[0][0], l.ld.seg[1][1] - l.ld.seg[0][1]) : 0))));
  const sc = (S) => [S.fails.filter((f) => LBL.test(f)).length, S.fails.length, (S.last || []).length, ldMax(S)];
  let runs = 0; const run = (o) => { runs++; st.fresh = { ...f0 }; const t0 = st.dbgRuns ? performance.now() : 0; const S = layout(g, V, { ...o, scan: runs > 1 });
    if (st.dbgRuns) st.dbgRuns.push({ o: { ...o, chevLate: [...o.chevLate] }, fails: S.fails.slice(), ms: performance.now() - t0, tiers: Object.entries(S.labels).map(([p, l]) => p + l.tier).join(' ') });
    if (!best || lexLess(sc(S), sc(best))) { best = S; bestF = st.fresh; } };
  // the labels without a place that an alternative may still place (S.lost), and the things unplaced it may place
  const lost = (S, p, k) => !!(S.lost && S.lost[p] && (k ? S.lost[p][k] : S.lost[p].lab || S.lost[p].mov));
  // (a label on the last resort counts as unplaced while an alternative may still give it a place by the rules)
  const labs = (S, k) => S.fails.map((f) => (LBL.exec(f) || [])[1]).concat(S.last || []).filter((p) => p && lost(S, p, k));
  const open = (S) => S.fails.filter((f) => { const m = LBL.exec(f); return !m || lost(S, m[1]); }).length + (S.last || []).filter((p) => lost(S, p)).length;
  run({ geFirst: false, chevLate: new Set(), valuesLate: false });
  { const f = labs(best, 'lab'); if (f.length) run({ ...best.alt, first: f }); }
  if (labs(best, 'mov').length && best.waited) run({ ...best.alt, valuesLate: true });
  { const lab = labs(best, 'mov').filter((p) => best.chev.some((c) => c.p === p)); if (lab.length) run({ ...best.alt, chevLate: new Set(lab) }); }
  if (best.fails.some((f) => / greatest elongation /.test(f))) run({ ...best.alt, geFirst: true, valuesLate: false });
  // (4) where something is still unplaced, the combinations: the values first, or after, with the chevrons late
  const late = new Set(labs(best).filter((p) => best.chev.some((c) => c.p === p)));
  for (const o of [{ geFirst: true, valuesLate: false, chevLate: new Set() }, { geFirst: false, valuesLate: true, chevLate: late }, { geFirst: true, valuesLate: false, chevLate: late }]) { if (!open(best)) break; run(o); }
  // (5) last, the labels still without a place laid out before every other
  { const first = labs(best, 'lab');
    if (first.length) for (const o of [{ geFirst: false, valuesLate: false, chevLate: new Set(), first }, { geFirst: false, valuesLate: true, chevLate: late, first }, { geFirst: true, valuesLate: false, chevLate: late, first }]) { if (!open(best)) break; run(o); } }
  st.fresh = bestF; st.scanC = null; st.fc = null; best.runs = runs; best.draw(); return best;
}
function layout(g, V, o) {
  const { geFirst, chevLate } = o;
  const S = new K.Scene(ID, g.W, g.H); const R = g.R; const fz = focusId(); S.fails = []; S.items = {}; S.scanOk = !!o.scan;   // (S.scanOk: tier 5's polar scan, in build's alternatives)
  const fe = S.frame(K.frame.circle('sun', { cx: g.cx, cy: g.cy, direction: DIR, sun: 0, name: 'elong' }));
  // the λ frame (sun = λ☉) is not registered: it carries no marks of its own, only geomAudit's cross-check of each dot
  S.fsun = V.sun === null ? null : K.frame.circle('sun', { cx: g.cx, cy: g.cy, direction: DIR, sun: V.sun, name: 'sun' });
  const fixed = []; const num = [];
  // bezel numerals at r 282 (pushed out where a wide numeral would reach the rim: rim + 3 px + its half extent)
  for (let e = -150; e <= 180; e += 30) {
    const txt = e === 0 ? '0°' : e === 180 ? '180°' : `${e > 0 ? '+' : J.MINUS}${Math.abs(e)}°`; const m = S.measure([[txt, F.num]]); const th = fe.theta(e) * RAD;
    const rho = Math.max(R(RING.num), R(RING.rim) + 3 + (m.w / 2) * Math.abs(Math.cos(th)) + 0.6055 * m.fs * Math.abs(Math.sin(th)));
    const p = fe.pt(e, rho); const t = S.text('text', p[0], p[1], [[txt, F.num]], 'sy-num', { anchor: 'middle', vc: true, title: e === 0 ? 'the Sun' : `${Math.abs(e)}° ${e === 180 ? 'from the Sun: opposition' : e > 0 ? 'east of the Sun' : 'west of the Sun'}`, data: { e } });
    fixed.push(t.box); num.push(t.box); S.count('numerals');
  }
  for (const t of captions(S, g, V)) fixed.push(t.box);
  { const w = reserveW() / 2 + 1; const top = Math.min(-25, ...PLANETS.map((p) => roName(LB.grahaName(p)).top - 1)); fixed.push([g.cx - w, g.cy + top, g.cx + w, g.cy + 25]); }   // the centre readout's reserve: its widest text (focus never moves a label)
  for (const t of readout(S, g, V, fz)) fixed.push(t.box);
  const M = model(g, V);
  const dots = {}; for (const p of CYC) { if (!V.cycles[p]) continue; const r = V.rows[p]; const rr = laneR(g, p, r.leg || (r.day ? r.day.leg0 : null)); dots[p] = { p, r: rr, e: r.e, xy: fe.pt(r.e, rr), day: r.day || null };
    if (r.day) { const n = Math.max(1, Math.ceil((r.day.hi - r.day.lo) * RAD * rr)); dots[p].pts = Array.from({ length: n + 1 }, (_, i) => fe.pt(r.day.lo + ((r.day.hi - r.day.lo) * i) / n, rr)); } }   // (a capsule's mid-line, for ownGap)
  dots.Su = { p: 'Su', r: R(RING.Su), e: 0, xy: fe.pt(0, R(RING.Su)) };
  const pins = ['Ra', 'Ke'].filter((p) => V.rows[p]).map((p) => ({ p, e: V.rows[p].e, day: V.rows[p].day || null, a: fe.pt(V.rows[p].e, R(RING.pin)), b: fe.pt(V.rows[p].e, R(RING.rim)) }));
  const O = { model: M, g, fe, rimIn: R(RING.rim) - 2.5, ticks: [], vals: [], hubR: g.hubR, boxes: fixed.map((b) => grow(b, 1)), dots: Object.values(dots), segs: [], labs: [], ann: [], lw: [], tagYield: new Set(),
    arcs: M.arcs.concat(M.unds.map((u) => ({ ...u, und: true }))).map((a) => { const w = a.kind === 'asta' ? 1.5 : 0.75; return { p: a.p, kind: a.kind, lane: a.lane, r: a.r, lo: a.lo, hi: a.hi, w, und: a.und === true, bb: arcBox(fe, a.r, a.lo, a.hi, w) }; }),   // (a model arc's und is its list of stubs; a stub's is true)
    cons: M.cons.map((cn) => Object.assign([fe.pt(cn.e, laneR(g, cn.p, 'near')), fe.pt(cn.e, laneR(g, cn.p, 'far'))], { p: cn.p })).concat([[fe.pt(0, R(RING.tick30)), fe.pt(0, R(RING.rim))]], pins.map((q) => Object.assign([q.a, q.b], { pin: true }))), // + the Sun's 0° tick, the node pins
    hair: M.tracks.map((t) => ({ p: t.p, lane: t.lane, r: t.r, lo: t.lo, hi: t.hi, bb: arcBox(fe, t.r, t.lo, t.hi, 0.5) })) };
  // the true ends of every asta / vakra arc (stations, orb crossings: events), text keeps clear of them; where a cycle's
  // two asta arcs meet at the conjunction (the cycle's own boundary) the band runs on: that is no end
  const meets = (a, e) => !a.und && O.arcs.some((b) => b !== a && !b.und && b.p === a.p && b.kind === a.kind && b.lane === a.lane && [b.lo, b.hi].some((x) => [-360, 0, 360].some((k) => Math.abs(x + k - e) < 1e-6)));
  for (const a of O.arcs) { a.endLo = !meets(a, a.lo); a.endHi = !meets(a, a.hi); }
  // a birth day (unknown time): the region the graha's dot sweeps through the day (a hollow capsule, DAY_W on the track)
  for (const d of Object.values(dots)) if (d.day) { const lo = d.day.lo, hi = d.day.hi; O.arcs.push({ p: d.p, kind: 'day', lane: V.rows[d.p].leg, r: d.r, lo, hi, w: DAY_W, bb: arcBox(fe, d.r, lo, hi, DAY_W), endLo: true, endHi: true }); }
  for (let e = -180; e < 180; e += 10) O.ticks.push([fe.pt(e, R(e % 30 === 0 ? RING.tick30 : RING.tick)), fe.pt(e, R(RING.rim))]);   // a leader to a label by the rim crosses no tick
  O.ends = O.arcs.flatMap((a) => [...(a.endLo ? [[...fe.pt(a.lo, a.r), a.kind, a.p]] : []), ...(a.endHi ? [[...fe.pt(a.hi, a.r), a.kind, a.p]] : [])]);   // [x, y, kind, graha]
  // the end ticks: every asta / vakra end drawn as an end (a 1 px radial tick across its track at the event), so which
  // side of it a dot stands reads from the tick, not from a gap; an end the birth time leaves open is caution
  O.endTicks = [];
  for (const a of O.arcs) { if (a.kind !== 'asta' && a.kind !== 'vakra') continue;
    for (const [e, real] of [[a.lo, a.endLo], [a.hi, a.endHi]]) { if (!real) continue; const und = a.und || O.arcs.some((b) => b.und && b.p === a.p && b.lane === a.lane && b.kind === a.kind && [b.lo, b.hi].some((x) => Math.abs(x - e) < 1e-9));
      if (O.endTicks.some((t) => Math.abs(t.r - a.r) < 0.01 && Math.abs(sdiff(t.e, e)) < 1e-9)) continue;
      const seg = [fe.pt(e, a.r - END_TICK), fe.pt(e, a.r + END_TICK)]; seg.tick = true; O.endTicks.push({ p: a.p, kind: a.kind, e, r: a.r, und, seg }); O.cons.push(seg); } }
  { const r = R(RING.Su), h = SUN_R / r / RAD; O.arcs.push({ p: 'Su', sun: true, r, lo: -h, hi: h, w: SUN_R, bb: arcBox(fe, r, -h, h, SUN_R) }); } // the ☉ glyph
  const tb = performance.now(); const CH = chevrons(S, fe, V, M, dots, O, (p) => !chevLate.has(p));
  pinNames(S, g, fe, V, O, pins, fz);
  const LW = laneWords(S, g, fe, V, M, O, dots); const TG = trackTags(S, g, fe, V, O, dots); const ta = performance.now();
  // Budha's and Śukra's labels before the greatest-elongation values (their lanes are short and crowded with stations:
  // a value must not take the one place a label is sure of; and so a focus change never moves them), the rest after.
  // With o.geFirst (build's alternative where a value found no place) the values come before every label: a label then
  // finds its place around them, so on such a day a focus on Budha or Śukra may move its label
  // (o.first, build's last alternative: the labels that found no place laid out before every other)
  const first = o.first || []; const L0 = first.length ? packLabels(S, g, fe, V, O, dots, fz, first) : {};
  const t1 = performance.now(); const L1 = geFirst ? {} : packLabels(S, g, fe, V, O, dots, fz, ['Me', 'Ve'].filter((q) => !first.includes(q)));
  const tg = performance.now(); const GV = geValues(S, g, fe, V, M, O, dots, fz, geFirst ? GE_KINDS : null); const tp = performance.now();
  // a value that needs a leader: laid out before the other labels (a label then finds its place around it, its floor
  // included), or after them (build's alternative where a label found no place)
  const rest = (geFirst ? LBL_ORDER : ['Mo', 'Ma', 'Ju', 'Sa']).filter((q) => !first.includes(q)); const wait = GV.wait || [];
  const phase = (valuesFirst) => { const a = valuesFirst && wait.length ? geValues(S, g, fe, V, M, O, dots, fz, wait) : []; const Lx = packLabels(S, g, fe, V, O, dots, fz, rest);
    const b = !valuesFirst && wait.length ? geValues(S, g, fe, V, M, O, dots, fz, wait) : []; return { Lx, vals: a.concat(b) }; };
  const P2 = phase(!o.valuesLate); const L = { ...L0, ...L1, ...P2.Lx }; GV.push(...P2.vals); if (!GV.length) S.count('geValues', 0);
  if (chevLate.size) CH.push(...chevrons(S, fe, V, M, dots, O, (p) => chevLate.has(p), true));   // (build: after the labels)
  releaseTags(O, TG, L, g, fe, dots); const T = emitTags(S, TG); st.profB = { fixed: tb - S.t0, ann: ta - tb, pack: performance.now() - tp + tg - t1, ge: tp - tg };
  // the drawing (build: only the layout it keeps is drawn; the placement above decides everything it draws)
  S.draw = () => {
    // knock-outs (hairlines and ticks only): every text box and the focus label's pill (the reserve of an unselected
    // label is empty paper: a hairline may pass through it)
    const ko = S.boxes(0);
    const cache = new Map(); const cutsFor = (r) => { if (!cache.has(r)) { const out = []; for (const b of ko) out.push(...circleIn(fe, r, grow(b, K.STROKE_CLEAR))); cache.set(r, out); } return cache.get(r); };
    // bezel: rim and ticks every 10° (30° ticks longer), broken around text
    S.circle('line', g.cx, g.cy, R(RING.rim), 'fu');
    const koT = ko.map((b) => grow(b, K.STROKE_CLEAR + 0.5));
    for (let e = -180; e < 180; e += 10) { const p0 = fe.pt(e, R(e % 30 === 0 ? RING.tick30 : RING.tick)), p1 = fe.pt(e, R(RING.rim)); const sb = [Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])];
      S.broken('line', p0, p1, koT.filter((b) => b[0] <= sb[2] && sb[0] <= b[2] && b[1] <= sb[3] && sb[1] <= b[3]), 'fu', ` data-lon="${e}" data-fr="elong"`); S.count('ticks'); }   // (only the boxes that can touch the tick)
    // tracks and lanes: the whole cycle, hairline, continuous under its asta and vakra (a vakra dash reads as a stretch
    // laid on its lane, on the short inner lanes as on the full tracks), broken only around text
    for (const tr of M.tracks) {
      const on = tr.p === fz ? ' on' : '';
      arcPieces(S, 'line', fe, tr.r, tr.lo, tr.hi, cutsFor(tr.r), `sy-tr rv${on}`, ` data-id="${tr.p}"${tr.lane ? ` data-lane="${tr.lane}"` : ''}`, tr.ea, tr.eb);
      S.count(tr.full ? 'tracks' : 'lanes');
    }
    // asta and vakra: whole, never broken (no text may reach them: the packers treat them as hard obstacles). Where both
    // hold, the two legend marks are layered: the 3 px asta band, the vakra dash over it.
    // a label knocked out of its own arc (it sits on its own track): that arc is cut around the label's room (+ 0.5 px)
    const koOf = (a) => { const l = L[a.p]; return l && l.ko && Math.abs(l.r - a.r) < 0.01 ? circleIn(fe, a.r, grow(l.B, K.STROKE_CLEAR)) : []; };
    for (const pc of M.pieces) {
      const a = pc.a; const lane = a.lane ? ` data-lane="${a.lane}"` : ''; const cuts = koOf(a);
      if (pc.kind === 'both') {
        arcPieces(S, 'ink', fe, a.r, pc.x0, pc.x1, cuts, 'sy-asta rv', ` data-id="${a.p}" data-kind="both" data-arcs="${pc.arcs[0]}"${lane}`, null, null, false);
        arcPieces(S, 'ink', fe, a.r, pc.x0, pc.x1, cuts, 'sy-vak sy-ak tx-vakra rv', ` data-id="${a.p}" data-kind="both" data-arcs="${pc.arcs[1]}"${lane}`, null, null, true);
      } else arcPieces(S, 'ink', fe, a.r, pc.x0, pc.x1, cuts, `${pc.kind === 'asta' ? 'sy-asta' : 'sy-vak tx-vakra'} rv`, ` data-id="${a.p}" data-kind="${pc.kind}" data-arcs="${pc.arcs[0]}"${lane}`, null, null, pc.kind !== 'asta');
    }
    for (const a of M.arcs) S.count(a.kind);
    // undetermined stubs (a cycle begins inside the birth day): between the two cycles' ends, caution, in the arc's texture
    for (const u of M.unds) { arcPieces(S, 'ink', fe, u.r, u.lo, u.hi, [], `${u.kind === 'asta' ? 'sy-asta' : 'sy-vak tx-vakra'} sy-und rv`, ` data-id="${u.p}" data-kind="und" data-of="${u.kind}"${u.lane ? ` data-lane="${u.lane}"` : ''}`, u.ea, u.eb, u.kind !== 'asta'); S.count('und'); }
    for (const t of O.endTicks) { S.line('ink', t.seg[0], t.seg[1], `sy-end ${t.kind === 'asta' ? 'sy-enda' : 'sy-endv'}${t.und ? ' sy-und' : ''} rv`, ` data-lon="${t.e}" data-fr="elong" data-id="${t.p}" data-rr="${t.r}"`); S.count('endTicks'); }
    for (const cn of M.cons) { const on = cn.p === fz ? ' on' : '';
      S.line('ink', fe.pt(cn.e, laneR(g, cn.p, 'near')), fe.pt(cn.e, laneR(g, cn.p, 'far')), `sy-con rv${on}${cn.und ? ' sy-und' : ''}`, ` data-lon="${cn.e}" data-fr="elong" data-id="${cn.p}" data-ev="${cn.ev}"`); S.count('connectors'); }
    // the node pins: Rāhu and Ketu have no track (spec: no elongation cycle); the focus node's e is marked on the bezel,
    // named outside it (a birth day: the node's e range as a caution sector between the same radii). Both pins keep their
    // room whether drawn or not, so a selection never moves anything.
    for (const q of pins) { if (q.p !== fz) continue; const on = ' on';
      if (q.day) S.sector('ink', fe, q.day.lo, q.day.hi, R(RING.pin), R(RING.rim), `sy-pind rv${on}`, ` data-id="${q.p}" data-lo="${q.day.lo}" data-hi="${q.day.hi}"`);
      else S.line('ink', q.a, q.b, `sy-pin rv${on}`, ` data-id="${q.p}" data-lon="${q.e}" data-fr="elong"`); S.count('pins'); }
    for (const ch of CH) { const k = S._reg(ch.segs, 'sy-chev');
      S.add('ink', `<path class="sy-chev rv${ch.p === fz ? ' on' : ''}" data-k="${k}" data-id="${ch.p}" data-sense="${ch.s}" data-e="${ch.e}" data-rr="${ch.r}" data-at="${ch.at}" data-tip="${r3(ch.tip[0])} ${r3(ch.tip[1])}" d="${ch.d}"/>`); S.count('chevrons'); }
    // dots (fill only) and the ☉ glyph; a birth day (unknown time): the day's band (caution, its ends the day's start
    // and end) and a hollow caution ring at its middle, never a dot
    for (const p of CYC) { const d = dots[p]; if (!d) continue; const r = V.rows[p]; const on = p === fz ? ' on' : '';
      if (d.day) { capsule(S, fe, d.r, d.day.lo, d.day.hi, `sy-dayc rv${on}`, ` data-id="${p}" data-e="${keyE(p, r)}" data-rr="${d.r}" data-lo="${d.day.lo}" data-hi="${d.day.hi}"`); S.count('dayBands'); continue; }
      S.add('ink', `<circle class="sy-dot rv${on}" data-id="${p}" data-e="${r.e}" data-lon="${r.lon}" data-rr="${d.r}" cx="${r3(d.xy[0])}" cy="${r3(d.xy[1])}" r="${DOT}"/>`); S.count('dots'); }
    { const d = dots.Su; const on = fz === 'Su' ? ' on' : '';
      S.circle('ink', d.xy[0], d.xy[1], SUN_R, `sy-sun rv${on}`, ` data-id="Su" data-e="0"${V.sun === null ? '' : ` data-lon="${V.sun}"`} data-rr="${d.r}"`);
      S.add('ink', `<circle class="sy-sun-d rv${on}" data-id="Su" cx="${r3(d.xy[0])}" cy="${r3(d.xy[1])}" r="1.75"/>`); S.count('sun'); }
    // hit targets (I6, 24 × 24 px with the kit's focus ring): one per graha over its dot, in the kakṣyā order (outer to
    // inner: ↑ / ↓ move along it, one Tab stop, Enter selects); then each label (pointer only), on top
    for (const p of ORDER) { const d = dots[p]; if (!d) continue;
      S.hit([d.xy[0] - DOT, d.xy[1] - DOT, d.xy[0] + DOT, d.xy[1] + DOT], ` data-hit="graha" data-gid="${p}" role="button" tabindex="0" aria-label="${esc(spoken(p, V.rows[p]))}"`); }
    for (const p of ORDER) { const l = L[p]; if (l) S.hit(l.B, ` data-hit="graha" data-gid="${p}" data-key="label"`); }
  };
  S.model = M; S.O = O; S.labels = L; S.dots = dots; S.ann = { ge: GV, words: LW }; S.tags = T; S.chev = CH; S.num = num; S.pins = pins; S.geFirst = geFirst; S.chevLate = chevLate; S.waited = wait.length > 0; S.alt = o;
  return S;
}

/** The legend, in the two bottom rows. Row A: the instant shown (left), the arc textures (right): asta, vakra, and the
    two layered. Row B: the travel chevron and the lane end (left), the nodes (right). The letters tie the marks to the
    table's C / R. */
const SW = 11;   // a swatch: dash · gap · dash of the vakra 4/3 exactly
const LEGEND_A = () => [...(KALAMSHA ? [] : [['asta', 'asta (C)', 'asta: within the combustion orb (the engine’s C)']]),
  ['vakra', 'vakra (R)', 'vakra: the retrograde stretch between the two stations (the engine’s R)'],
  ...(KALAMSHA ? [] : [['both', 'asta + vakra', 'both at once: the vakra dash cut into the asta band (the two marks layered)']])];
const LEGEND_B = [['travel', 'travel', 'travel, the way e moves: the chevron by each dot (ahead of it on its track wherever there is room, else behind it or just beside it): the way its elongation is moving now (the sign of de/dt, from the oracle per cycle and leg); it never stands on an asta or vakra band across that band’s end from its dot'],
  ['ge', 'greatest elongation', `the lane end, where Budha and Śukra turn and hop lanes: the greatest elongation ${GE_NOTE_SHORT}; its value is printed for the focus graha`]];
const LANE_KEY = ['lanes', 'lanes: outer far leg · inner near leg', 'Śukra’s and Budha’s two lanes: the outer is the far leg, through superior conjunction; the inner the near leg, through inferior conjunction (greatest elongation to greatest elongation). Where Śukra’s lanes leave no room for the words “far” and “near”, the key stands here.'];
const NOTE = () => (KALAMSHA ? ['orb in kālāṃśa, not drawn', 'combustion.measure = kalamsha: the orb is measured in oblique ascension, so it is not drawn in longitude; C still comes from the engine']
  : ['nodes: never combust · no track', `${NODE_NOTE}; the focused node is pinned on the bezel at its e`]);
/** A legend swatch at (x, y) (its left end), registered like every stroke; data-role legend (hidden under ?bare=1). */
function swatch(S, kind, x, y) {
  const LR = ' data-role="legend"'; const L = (cls, sty = '') => S.line('ink', [x, y], [x + SW, y], `${cls} sy-sw`, `${sty}${LR}`);
  if (kind === 'asta') L('sy-asta'); else if (kind === 'vakra') L('sy-vak tx-vakra', ' style="stroke-dasharray:4 3"');
  else if (kind === 'both') { L('sy-asta'); L('sy-vak sy-ak tx-vakra', ' style="stroke-dasharray:4 3"'); }
  else if (kind === 'travel') { const c = x + SW / 2 + 0.7; const tip = [c + CH_TIP, y], b1 = [c - CH_BASE, y - CH_W], b2 = [c - CH_BASE, y + CH_W]; const k = S._reg([[...tip, ...b1], [...b1, ...b2], [...b2, ...tip]], 'sy-chev');
    S.add('ink', `<path class="sy-chev sy-sw" data-k="${k}" d="M${r3(tip[0])} ${r3(tip[1])}L${r3(b1[0])} ${r3(b1[1])}L${r3(b2[0])} ${r3(b2[1])}Z"${LR}/>`); }
  else if (kind === 'lanes') { S.line('ink', [x, y - 3.5], [x + SW, y - 3.5], 'sy-swl', LR); S.line('ink', [x, y + 3.5], [x + SW, y + 3.5], 'sy-swl', LR); }
  else if (kind === 'ge') { const a = x + 1, b = x + SW - 1; S.line('ink', [a, y - 3.5], [b, y - 3.5], 'sy-swl', LR); S.line('ink', [a, y + 3.5], [b, y + 3.5], 'sy-swl', LR); S.line('ink', [b, y - 3.5], [b, y + 3.5], 'sy-swc', LR); }
  else if (kind === 'day') { const a = x + DOT + 0.75, z = x + SW - DOT - 0.75, t = y - DOT, u = y + DOT; const n = 8; const pts = [[a, t], [z, t]];   // the capsule, as on the dial
    for (let i = 1; i < n; i++) { const q = Math.PI / 2 - (Math.PI * i) / n; pts.push([z + DOT * Math.cos(q), y - DOT * Math.sin(q)]); } pts.push([z, u], [a, u]);
    for (let i = 1; i < n; i++) { const q = Math.PI / 2 + (Math.PI * i) / n; pts.push([a + DOT * Math.cos(q), y + DOT * Math.sin(q)]); } pts.push([a, t]);
    const k = S._reg(pts.slice(1).map((q, i) => [pts[i][0], pts[i][1], q[0], q[1]]), 'sy-dayc');
    S.add('ink', `<path class="sy-dayc sy-sw" data-k="${k}" d="M${r3(a)} ${r3(t)}H${r3(z)}A${DOT} ${DOT} 0 0 1 ${r3(z)} ${r3(u)}H${r3(a)}A${DOT} ${DOT} 0 0 1 ${r3(a)} ${r3(t)}Z"${LR}/>`); }
}
/** Captions: east / west above the dial; below it the instant shown and the legend (two rows). Returns their texts. */
function captions(S, g, V) {
  const out = []; const eastLeft = S.frames.elong.sense < 0;
  const E = [['+ east of the Sun (evening)', F.cap]], Wt = [[`${J.MINUS} west (morning)`, F.cap]];
  const CR = { vc: true, role: 'caption' };
  out.push(S.text('text', 0, g.capTop, eastLeft ? E : Wt, 'cap-t', CR));
  out.push(S.text('text', g.W, g.capTop, eastLeft ? Wt : E, 'cap-t', { ...CR, anchor: 'end' }));
  const when = V.mode === 'birth' ? [[BIRTH_WORD, F.capB, 'sy-k'], [` ${TK ? BIRTH_TXT : `${BDATE}, time unknown`}`, F.cap]]
    : [[K.bus.state.instant === 'now' ? 'Now' : 'Transit', F.capB, 'vi-k'], [` ${fdt(V.tz, V.t)}${V.edge ? ` · ${V.edge} of the series` : ''}`, F.cap]];
  const yA = g.capBot, yB = g.capBot + ROW;
  // a birth day (unknown time): its swatch (band and ring) keys the caption that names the day
  const dx = V.unknown ? SW + 4 : 0; if (V.unknown) swatch(S, 'day', 0, yA);
  out.push(S.text('text', dx, yA, when, 'cap-t sy-when', { ...CR, title: V.unknown ? UNK_NOTE : '' }));
  const item = (x, y, [kind, word, title], late) => { swatch(S, kind, x, y); const t = S.text('text', x + SW + 4, y, [[word, F.cap]], 'cap-t', { ...CR, title }); if (late) return t.box; out.push(t); return x + SW + 4 + J.tw(word, F.cap); };
  let x = g.W; for (const it of LEGEND_A().slice().reverse()) { x -= SW + 4 + J.tw(it[1], F.cap); item(x, yA, it); x -= 12; }
  const xa = x + 12; let xb = 0; for (const it of LEGEND_B) xb = item(xb, yB, it) + 12;
  const [note, ntitle] = NOTE(); out.push(S.text('text', g.W, yB, [[note, F.cap]], 'cap-t', { ...CR, anchor: 'end', title: ntitle }));
  if (xa - 16 < out[2].box[2] || g.W - J.tw(note, F.cap) - 16 < xb - 12) S.fails.push('the legend rows do not fit the dial’s width');
  S.legB = { x: xb, y: yB, item, noteL: g.W - J.tw(note, F.cap) };   // the lane key's place, if the lanes leave no room for the words (laneWords)
  return out;
}
/** The lane key in legend row B (the lane names found no place on Śukra's lanes this frame). */
function laneKey(S, O) {
  const L = S.legB; const box = L.item(L.x, L.y, LANE_KEY, true); S.laneKey = true; O.boxes.push(grow(box, 1));
  if (L.noteL - 16 < box[2]) S.fails.push('the lane key does not fit the legend row');
}
/** The centre readout's widest line over every graha and state (so the reserve holds whatever the focus shows). */
let RW = null;
function reserveW() {
  if (RW !== null) return RW; const ws = [J.tw('the reference', F.ro3), J.tw('never combust · no track', F.ro3), J.tw(`${J.MINUS}180°00′ west`, F.ro2)];
  for (const p of PLANETS) ws.push(J.tw(LB.grahaName(p), F.ro1) + 1.5 + J.tw('RC', F.mk));
  if (!TK) for (const p of PLANETS) { const u = D.birth.rows[p]; if (u) ws.push(J.tw(dayRange(u), F.ro2)); }
  for (const p of CYC) for (const o of [D.orbs[p].direct, D.orbs[p].retrograde]) ws.push(J.tw(`orb ${o}° · ${LEG.near[0]}`, F.ro3), J.tw(`orb ${o}° · ${LEG.far[0]}`, F.ro3));
  return (RW = Math.ceil(Math.max(...ws)));
}
/** The readout name's baseline and ink top (from the centre). A Latin name's em box stands RO_GAP over line 2's; a
    Devanagari name (?labels=hi) is laid out from its ink as the kit measures it (below-base vowel signs reach lower:
    रा‌हु), its lowest ink as far over line 2, never lower than the Latin baseline. Cached per name. */
const RO_NM = new Map(); const RO_L2 = -((ASC + DESC) / 2) * 11, RO_LAT = -16 + ((ASC - DESC) / 2) * 13, RO_GAP = RO_L2 - (RO_LAT + DESC * 13);
function roName(nm) {
  let o = RO_NM.get(nm); if (o) return o; o = { base: RO_LAT, top: RO_LAT - ASC * 13 };
  if (/[\u0900-\u097F]/.test(nm)) { const b = new K.Scene(ID, 10, 10).text('text', 0, 0, [[nm, F.ro1]], '', {}).box; o.base = Math.min(RO_LAT, RO_L2 - RO_GAP - b[3]); o.top = o.base + b[1]; }
  RO_NM.set(nm, o); return o;
}
/** Centre readout of the focus graha (IAST name with its superscript marks; signed e; orb and leg). */
function readout(S, g, V, p) {
  if (!p || !V.rows[p]) return []; const r = V.rows[p]; const mk = marks(p, r); const nm = LB.grahaName(p);
  const wn = J.tw(nm, F.ro1), wk = mk ? J.tw(mk, F.mk) + 1.5 : 0; const x0 = g.cx - (wn + wk) / 2; const base = g.cy + roName(nm).base;
  const out = [S.text('text', x0, base, [[nm, F.ro1]], 'ro-n', { lang: LB.lang })];
  if (mk) out.push(S.text('text', x0 + wn + 1.5, base - rise(13), markRuns(p, mk), 'ro-mk', {}));
  const l2 = p === 'Su' ? '0°' : r.day ? dayRange(r.day) : `${eTxt(r.e)} ${side(r.e)}`;
  const l3 = p === 'Su' ? 'the reference' : NODES.has(p) ? 'never combust · no track' : [r.orb != null ? `orb ${r.orb}°` : null, r.leg ? LEG[r.leg][0] : null].filter(Boolean).join(' · ');
  out.push(S.text('text', g.cx, g.cy, [[l2, F.ro2]], 'ro-d', { anchor: 'middle', vc: true, title: r.day ? `${GR[p].iast} ${dayWords(r.day)} during the birth day (${UNK_NOTE})` : '' }));
  if (l3) out.push(S.text('text', g.cx, g.cy + 15, [[l3, F.ro3]], 'ro-k', { anchor: 'middle', vc: true, title: NODES.has(p) ? NODE_NOTE : r.leg ? `${GR[p].iast}: ${LEG[r.leg][0]}, ${LEG[r.leg][1]}` : '' }));
  return out;
}
/** A mark that appears (C or R) fades in over --dur-fast (§1.6), its own letter only; the class carries across SCRUB
    frames by a negative delay. A mark that goes is removed at once (a ghost letter would be text the audits see). */
const FRESH_MS = (() => { const v = getComputedStyle(document.documentElement).getPropertyValue('--dur-fast').trim(); return (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000) || 120; })();
function freshAge(k) { const f = st.fresh[k]; if (!f) return -1; const age = performance.now() - f; if (age > FRESH_MS) { delete st.fresh[k]; return -1; } return age; }
function fresh(k, cls = 'sy-fresh') { const age = freshAge(k); return age < 0 ? '' : ` ${cls}" style="animation-delay:-${Math.round(age)}ms`; }
/** Cross-fade (§1.6): an item (a label, relative to its dot; a value, a lane name or a track name, where it stands)
    that is new or moved more than FADE_PX since the last frame fades in, and render() fades its old copy out over it
    (both present, --dur-fast). Deterministic frames (?frame=, reduced motion, perf runs) never fade. */
const FADE_PX = 6;
const fadeOk = () => K.motion.frame === null && !K.motion.reduced() && !window.__perfRun;
function itemFresh(S, k, rx, ry) { S.items[k] = { rx, ry }; const a = st.items && st.items[k];
  if (st.items && fadeOk() && (!a || Math.hypot(rx - a.rx, ry - a.ry) > FADE_PX)) st.fresh[k] = performance.now(); return fresh(k); }
const markRuns = (p, mk) => [...mk].map((L) => { const f = fresh(`${p}:${L}`, 'sy-frl'); return [L, F.mk, f ? f.slice(1) : undefined]; });
function noteMarks(V) {
  if (!V.rows) return; const now = performance.now(); const key = V.mode; const still = K.motion.frame !== null || K.motion.reduced(); // deterministic frames: no transients
  for (const p of CYC) { const r = V.rows[p]; if (!r) continue; const m = marks(p, r); const prev = st.marks[p];
    if (prev && prev.key === key && !still) for (const L of m) if (!prev.m.includes(L)) { st.fresh[`${p}:${L}`] = now; st.fresh[`${p}:tab${L}`] = now; }
    st.marks[p] = { key, m }; }
}

/* ---------------------------------------------------------------------------------------------
   Placement. Every placed text checks the same hard obstacles: the drawing and the rim, every placed text (+1 px),
   every dot's kring (+3 px), asta / vakra / ☉ (their edge + 1.5 px), the connectors and node pins, the leaders.
   Hairlines may pass under text (they break around it) where a rule allows it.
   --------------------------------------------------------------------------------------------- */
const END_CLR = 8;     // text keeps this far from every asta / vakra end (a station, an orb crossing: the event is the end)
const ASSOC = 6;       // a label (no leader) is nearer its own dot than any other dot or the ☉ by at least this
const PHRASE = 60;     // two annotations on one baseline (centres within 3 px) stand at least this far apart
const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const boxBox = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
/** distance from box b to the segment p–q (0 where they meet) */
function segBoxDist(p, q, b) { if (segHits(p[0], p[1], q[0], q[1], b) || inBox(b, p[0], p[1])) return 0;
  return Math.min(boxDist(b, p[0], p[1]), boxDist(b, q[0], q[1]), ...[[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map((x) => segPt(p, q, x))); }
const sameLine = (a, b, slack = 0) => Math.abs((a[1] + a[3]) / 2 - (b[1] + b[3]) / 2) < 3 + slack && Math.max(a[0] - b[2], b[0] - a[2]) < PHRASE + slack;   // the packers keep 2 px of slack (the drawn boxes differ from the em boxes)
/** own: {p, r}: that graha's own asta / vakra arcs on its own track may run under the box (a knock-out: the label on
    its own track, spec "a knock-out chip packed along the track"), so long as both ends of the arc stay clear. */
function blocked(O, B, hairOk, own, mine, geo) {
  const w = geo !== undefined ? geo : blockedGeo(O, B, own, mine); if (w) return w;
  if (hairOk) { const g = O.g; const rHi = boxFar(B, g.cx, g.cy), rLo = boxDist(B, g.cx, g.cy);
    for (const h of O.hair) if (h.r > rLo - 0.01 && h.r < rHi + 0.01 && !hairOk(h) && hairHits(O.fe, h, B)) return st.dbg ? `hair ${h.p}` : 'hair'; }
  return '';
}
/** the part of blocked() that does not depend on the tier (the packer caches it per place): '' clear, else the obstacle
    (the bezel is a keep-out at every tier: no label stands beyond the rim, among its numerals). A graha's own track name never blocks its label;
    with tagsOk (the floor's last resort) no track name does: the name gives way (releaseTags) */
/** the graha (Budha, Śukra) whose two lanes and connectors enclose the box's centre: a label there reads as that
    graha's, so no other label stands there */
function loopOf(O, B, p) {
  const cx = (B[0] + B[2]) / 2, cy = (B[1] + B[3]) / 2, rc = Math.hypot(cx - O.g.cx, cy - O.g.cy); let ec = null;
  for (const q of INNER) { if (q === p) continue; const f = O.model.tracks.find((t) => t.p === q && t.lane === 'far'), n = O.model.tracks.find((t) => t.p === q && t.lane === 'near');
    if (!f || !n || rc <= n.r || rc >= f.r) continue; if (ec === null) ec = eOf(O.fe, cx, cy); if (inE(ec, f.lo, f.hi)) return q; }
  return null;
}
function blockedGeo(O, B, own, mine, tagsOk) { const P = geoParts(O, B, own, mine, tagsOk); return P.pre || P.mid; }
/** blockedGeo in its order, in two parts: pre (the loop, the frame, the rim, a text box) and mid (a dot's room, an arc,
    a connector or tick, a leader). The packer caches the parts over the paper as it stands before its labels
    (the same for every order it tries) and checks the labels' own boxes and leaders between and after them, so a
    cached place gives the same answer blockedGeo would. */
function geoParts(O, B, own, mine, tagsOk) {
  const g = O.g; const P = { pre: '', mid: '' };
  { const q = loopOf(O, B, mine); if (q) { P.pre = st.dbg ? `loop ${q}` : 'loop'; return P; } }
  if (B[0] < 0 || B[1] < 0 || B[2] > g.W || B[3] > g.H) { P.pre = 'rim'; return P; }
  const rHi = boxFar(B, g.cx, g.cy), rLo = boxDist(B, g.cx, g.cy); if (rHi > O.rimIn) { P.pre = 'rim'; return P; }
  for (const h of O.boxes) if (ovl(B, h) && !(h.tag && (tagsOk || h.tag === mine))) { P.pre = h.lab ? 'label' : h.labOf ? 'placed label' : h.chev ? 'chevron' : h.val ? 'value' : h.tag ? 'tag' : st.dbg ? `text ${h.map(Math.round).join(',')}` : 'text'; return P; }
  for (const o of O.dots) if (boxDist(B, o.xy[0], o.xy[1]) < (o.p === 'Su' ? KR_SUN : KR) + 3 - 1e-6) { P.mid = st.dbg ? `kring ${o.p}` : 'kring'; return P; }
  // (an arc or a hairline can touch the box only where its radius lies within the box's radial range: a cheap cut)
  for (const a of O.arcs) if (a.r > rLo - a.w - CLR - 0.01 && a.r < rHi + a.w + CLR + 0.01 && arcHits(O.fe, a, B) && !(own && ownArcOk(O, a, B, own))) { P.mid = st.dbg ? `arc ${a.r}` : 'arc'; return P; }
  // a lane end keeps ≥ 2.5 px of hairline; an end tick (1 px ink) and the label's own connector (its lane-end place lies
  // beyond the lane, over no hairline) keep the stroke clearance
  const Bc = grow(B, K.STROKE_CLEAR + MIN_PIECE + 1), Bt = grow(B, K.STROKE_CLEAR + 0.5); for (const s of O.cons) if (segBox(s, s.tick || (mine && s.p === mine) ? Bt : Bc)) { P.mid = s.tick ? 'end tick' : st.dbg ? `connector ${Math.round(s[0][0])},${Math.round(s[0][1])}` : 'connector'; return P; }
  const B1 = grow(B, 1); for (const s of O.segs) if (segBox(s, B1)) { P.mid = s.lab ? 'label leader' : s.labOf ? 'placed leader' : s.val ? 'value' : 'leader'; return P; }
  return P;
}
/** Chevrons: an arrowhead 7 px long on a 5 px base (apex 39°) on the dot's own track, pointing the way its elongation
    moves (the generator's sense, per cycle or leg). It stands ahead of the dot wherever an ahead place is free (11 …
    30 px out, then 10 … 8, its base ≥ 1.2 px off the dot; over hairline or over the graha's own band with its 1 px paper halo), else behind it,
    still pointing ahead. A place is free where the lane does not end first, no other dot is there, no asta / vakra
    end (its end tick) lies under it (3 px clear), it does not stand on the graha's own asta or vakra band across an
    end of that band from the dot (a chevron on a band the dot has not reached, or has left, would read as the dot's
    state; a band is the band as drawn: a cycle's two asta arcs that meet at the conjunction are one band, chevBands),
    and it does not stand across the Sun from the dot (chevApart, which geomAudit holds every drawn chevron to). A
    birth day's chevron stands off the capsule (its end, not its middle, is the dot's place). Where
    neither side of the track has room (Budha's short lanes, a station a few px ahead), it stands beside the dot, just
    off the track (outward; inward on a near lane), up to 6 px ahead of it, clear of every other graha's ink. */
const CHEV_AT = [11, 12.5, 14, 15.5, 17, 18.5, 20, 22, 24, 26, 28, 30, 10, 9.5, 9, 8.5, 8];
const CH_TIP = 4.2, CH_BASE = 2.8, CH_W = 2.5, CH_OFF = DOT + 2 + CH_W;   // CH_OFF: a chevron beside the dot stands this far off the track
/** Graha p's own asta / vakra bands on the radius r as drawn: the arcs of one kind that meet at an end that is no end (a
    cycle's two asta arcs at the conjunction: one band on the dial, end ticks only at the orb) joined into one band,
    with its true ends (each drawn as an end tick). */
function chevBands(O, p, r) {
  const bs = O.arcs.filter((a) => a.p === p && Math.abs(a.r - r) < 0.01 && (a.kind === 'asta' || a.kind === 'vakra')).map((a) => ({ kind: a.kind, lo: a.lo, hi: a.hi, endLo: a.endLo !== false, endHi: a.endHi !== false }));
  for (let joined = true; joined;) { joined = false;
    for (let i = 0; i < bs.length && !joined; i++) for (let j = 0; j < bs.length && !joined; j++) { const A = bs[i], B = bs[j]; if (i === j || A.kind !== B.kind || A.endHi || B.endLo) continue;
      for (const k of [-360, 0, 360]) if (Math.abs(A.hi - (B.lo + k)) < 1e-6) { A.hi = B.hi + k; A.endHi = B.endHi; bs.splice(j, 1); joined = true; break; } } }
  return bs;
}
/** A chevron on its own track at e reads as dot d's travel: '' where it does, else why not: it stands on one of the
    graha's own bands (chevBands) with a true end of that band between it and the dot (or the capsule's end), or across
    the Sun from a dot (the whole capsule) more than CH_SUN px of arc east or west of it (a dot nearer the Sun than the
    nearest chevron place stands at the Sun: its chevron may stand either side). */
const CH_SUN = 11;
function chevApart(bands, d, e) {
  const sg = Math.sign(e - d.e) || 1, e0 = d.e + sg * (d.day ? Math.abs(sdiff(sg > 0 ? d.day.hi : d.day.lo, d.e)) : 0); const lo = Math.min(e0, e), hi = Math.max(e0, e);
  const pad = (CH_TIP + 1) / d.r / RAD;
  if (bands.some((a) => inE(e, a.lo - pad, a.hi + pad) && [...(a.endLo ? [a.lo] : []), ...(a.endHi ? [a.hi] : [])].some((x) => inE(x, lo, hi)))) return 'across its band’s end';
  const dl = d.day ? d.day.lo : d.e, dh = d.day ? d.day.hi : d.e; const px = (x) => x * RAD * d.r; const sd = px(dl) > CH_SUN && dh < 90 ? 1 : px(-dh) > CH_SUN && dl > -90 ? -1 : 0;
  if (sd && (sd > 0 ? lo - pad < 0 : hi + pad > 0)) return 'across the Sun';
  return '';
}
function chevPlaces(fe, V, M, dots, O, p, late) {
  const d = dots[p]; const s = d && V.rows[p].sense; if (!s) return null; const tr = M.tracks.find((t) => t.p === p && (t.full || t.lane === (V.rows[p].leg || (d.day ? d.day.leg0 : null))));
  const bands = chevBands(O, p, d.r);
  const ends = bands.flatMap((a) => [...(a.endLo ? [a.lo] : []), ...(a.endHi ? [a.hi] : [])]);   // the true ends (each drawn as an end tick)
  // a birth day: the capsule stands for the dot, so a chevron starts from its end (an end inside the capsule is the day's own)
  const pad = (CH_TIP + 1) / d.r / RAD, endPad = (CH_TIP + 1 + 3) / d.r / RAD;
  const ext = (sg) => (d.day ? Math.abs(sdiff(sg > 0 ? d.day.hi : d.day.lo, d.e)) : 0);
  const fits = (e) => (tr.full || (e - pad >= tr.lo && e + pad <= tr.hi)) && !ends.some((x) => inE(x, e - endPad, e + endPad))
      && !chevApart(bands, d, e)
      && O.dots.every((o) => o.p === p || Math.hypot(fe.pt(e, d.r)[0] - o.xy[0], fe.pt(e, d.r)[1] - o.xy[1]) >= (o.p === 'Su' ? KR_SUN : KR) + 4)
      && (!late || clearOf(fe.pt(e, d.r)));
  // laid out after the labels (build): clear of every text, label room and leader as well
  const clearOf = (C) => { const B = [C[0] - 5, C[1] - 5, C[0] + 5, C[1] + 5]; return !O.boxes.some((h) => ovl(B, h)) && !O.segs.some((q) => segBox(q, grow(B, 1))); };
  const at = (sg) => CHEV_AT.map((px) => d.e + sg * (ext(sg) + px / d.r / RAD));
  // beside: off the track by CH_OFF (outward first; inward first on a near lane), at the dot's e to 6 px ahead
  const sides = V.rows[p].leg === 'near' || (d.day && d.day.leg0 === 'near') ? [-1, 1] : [1, -1];
  const beside = sides.flatMap((sd) => [2, 0, 4, 6].map((u) => ({ e: d.e + s * (ext(s) + u / d.r / RAD), r: d.r + sd * CH_OFF })));
  const fitsBeside = ({ e, r }) => { const C = fe.pt(e, r); const B = [C[0] - 5, C[1] - 5, C[0] + 5, C[1] + 5]; const g = O.g;
    if (boxFar(B, g.cx, g.cy) > O.rimIn || O.boxes.some((h) => ovl(B, h)) || (late && !clearOf(C))) return false;
    if (O.dots.some((o) => o.p !== p && Math.hypot(C[0] - o.xy[0], C[1] - o.xy[1]) < (o.p === 'Su' ? KR_SUN : KR) + 4)) return false;
    if (O.ends.some(([x, y]) => boxDist(B, x, y) < 2)) return false;
    if (O.arcs.some((a) => (a.p !== p || Math.abs(a.r - d.r) > 0.01) && arcHits(fe, a, B))) return false;
    return !O.hair.some((h) => (h.p !== p || h.lane !== (V.rows[p].leg || null)) && Math.abs(h.r - r) < CH_W + 2.5 && hairHits(fe, h, grow(B, -2))); };
  return { d, s, fits, ahead: at(s), behind: at(-s), beside, fitsBeside };
}
function chevrons(S, fe, V, M, dots, O, pick, late) {
  const out = [];
  for (const p of CYC) { if (!pick(p)) continue;
    const P = chevPlaces(fe, V, M, dots, O, p, late); if (!P) continue; const { d, s } = P;
    let e = P.ahead.find(P.fits); let at = e !== undefined ? 'ahead' : null; let rr = d.r; if (!at) { e = P.behind.find(P.fits); if (e !== undefined) at = 'behind'; }
    if (!at) { const b = P.beside.find(P.fitsBeside); if (b) { e = b.e; rr = b.r; at = 'beside'; } }
    if (!at) { S.fails.push(`no place for ${GR[p].iast}'s travel chevron`); continue; }
    const C = fe.pt(e, rr), Pp = fe.pt(e + 0.01, rr), Pm = fe.pt(e - 0.01, rr); let tx = Pp[0] - Pm[0], ty = Pp[1] - Pm[1]; const tl = Math.hypot(tx, ty); tx *= s / tl; ty *= s / tl;
    const nx = (C[0] - fe.cx) / rr, ny = (C[1] - fe.cy) / rr;
    const tip = [C[0] + tx * CH_TIP, C[1] + ty * CH_TIP], b1 = [C[0] - tx * CH_BASE + nx * CH_W, C[1] - ty * CH_BASE + ny * CH_W], b2 = [C[0] - tx * CH_BASE - nx * CH_W, C[1] - ty * CH_BASE - ny * CH_W];
    const box = [Math.min(tip[0], b1[0], b2[0]), Math.min(tip[1], b1[1], b2[1]), Math.max(tip[0], b1[0], b2[0]), Math.max(tip[1], b1[1], b2[1])];
    const cb = grow(box, 2); cb.chev = p; O.boxes.push(cb); out.push({ p, s, e, r: rr, tip, box, at, ahead: at === 'ahead', segs: [[...tip, ...b1], [...b1, ...b2], [...b2, ...tip]], d: `M${r3(tip[0])} ${r3(tip[1])}L${r3(b1[0])} ${r3(b1[1])}L${r3(b2[0])} ${r3(b2[1])}Z` });
  }
  return out;
}
/** The node pins' names, "Ra" / "Ke" (600 10 px) just outside the rim on the pin's ray, else stepped beside it (clear
    of the numerals). Always laid out (their room is kept, so focus never moves anything); drawn with the pin, for the
    focus node only. */
function pinNames(S, g, fe, V, O, pins, fz) {
  const hh = 0.6055 * 10 + 0.5; const rim = g.R(RING.rim);
  for (const q of pins) {
    const w = J.tw(LB.graha(q.p), F.pin); let pos = null;
    for (const de of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 8, -8, 10, -10]) {
      const e = q.e + de; const th = fe.theta(e) * RAD; const ext = (w / 2) * Math.abs(Math.cos(th)) + hh * Math.abs(Math.sin(th));
      const [x, y] = fe.pt(e, rim + 3 + ext); const B = [x - w / 2, y - hh, x + w / 2, y + hh];
      if (B[0] < 0 || B[1] < 0 || B[2] > g.W || B[3] > g.H || boxDist(B, g.cx, g.cy) < rim + 2.5 || O.boxes.some((h) => ovl(B, h))) continue;
      pos = { x, y, B }; break; }
    if (!pos) { S.fails.push(`no place for ${GR[q.p].iast}'s pin name`); continue; }
    O.boxes.push(grow(pos.B, 1)); if (q.p !== fz) continue;
    S.text('text', pos.x, pos.y, [[LB.graha(q.p), F.pin]], 'sy-pinl rv on', { anchor: 'middle', vc: true, lang: LB.hi ? LB.lang : undefined, title: `${GR[q.p].iast}: ${q.day ? `${dayWords(q.day)} during the birth day` : `${eTxt(q.e)} ${side(q.e)} of the Sun`} (${NODE_NOTE})`, data: { id: q.p, e: keyE(q.p, V.rows[q.p]) } });
    S.count('pinNames');
  }
}
/** The lane names, on Śukra's two lanes themselves (the key for Budha's too, drawn the same way): "far" knocked out of
    the outer lane, "near" out of the inner one, each centred on its own lane where it is plain hairline (no asta or
    vakra, 8 px off their ends and off the connectors), at e = f × the greatest elongation's (f in 0.5 … 0.96, nearest
    0.8 first; the two words never touch), east first, else west: the side changes only where Śukra's arcs or dot
    take the east side's room. Where neither side has room (measured, this frame), the key stands in legend row B. */
const WORD_F = Array.from({ length: 47 }, (_, i) => 0.5 + 0.01 * i).sort((a, b) => Math.abs(a - 0.8) - Math.abs(b - 0.8) || b - a);
const WORD_D = WORD_F.map((f) => Math.abs(f - 0.8));   // (non-decreasing)
function laneWords(S, g, fe, V, M, O) {
  const out = []; const p = 'Ve'; const cy = V.cycles[p]; if (!cy) { S.count('laneWords', 0); return out; } const hh = 0.6055 * 10 + 0.5;
  const TW = { far: J.tw(LEG.far[2], F.lw), near: J.tw(LEG.near[2], F.lw) };
  const at = (lane, e) => { const r = laneR(g, p, lane); const [x, y] = fe.pt(e, r); const w = TW[lane]; return { lane, e, r, x, y, f: 0, B: [x - w / 2 - 0.5, y - hh, x + w / 2 + 0.5, y + hh] }; };
  // a place fits at clearance clr where it is not blocked and no asta / vakra end lies within clr of it (each place's
  // nearest end and its blocked test are the same at every clearance: kept, the test made when first needed)
  // (the paper about Śukra's lanes: every obstacle that can meet a word box on either, in its own order, so a box's
  // verdict is blocked()'s over the whole paper; hd: a word box's half diagonal, 14 px: more than the widest reach of
  // a test past the box (the ☉'s room, KR_SUN + 3))
  const hd = Math.max(...['far', 'near'].map((l) => Math.hypot(TW[l] / 2 + 0.5, hh))); const r0 = laneR(g, p, 'near') - hd - 14, r1 = laneR(g, p, 'far') + hd + 14;
  const rIn = (lo, hi) => hi >= r0 && lo <= r1; const segR = (s) => rIn(segPt(s[0], s[1], [g.cx, g.cy]), Math.max(Math.hypot(s[0][0] - g.cx, s[0][1] - g.cy), Math.hypot(s[1][0] - g.cx, s[1][1] - g.cy)));
  const OL = { g: O.g, fe: O.fe, rimIn: O.rimIn, model: O.model, boxes: O.boxes.filter((h) => rIn(boxDist(h, g.cx, g.cy), boxFar(h, g.cx, g.cy))), dots: O.dots.filter((o) => { const r = Math.hypot(o.xy[0] - g.cx, o.xy[1] - g.cy); return rIn(r, r); }),
    arcs: O.arcs.filter((a) => rIn(a.r, a.r)), cons: O.cons.filter(segR), segs: O.segs.filter(segR), hair: O.hair.filter((h) => rIn(h.r, h.r)) };
  // (v.end: the nearest end within END_CLR, else END_CLR: no clearance tried is wider)
  const PL = {}; const placesOf = (kind, cn, lane) => PL[kind + lane] || (PL[kind + lane] = WORD_F.map((f) => ({ cn, lane, f, q: null, end: 0, blk: undefined })));
  const fitAt = (v, clr) => { if (!v.q) { const q = v.q = { ...at(v.lane, v.f * v.cn.e), f: v.f }; const B = q.B; let m = END_CLR;
      for (const en of O.ends) { const x = en[0], y = en[1]; if (x < B[0] - m || x > B[2] + m || y < B[1] - m || y > B[3] + m) continue; const t = boxDist(B, x, y); if (t < m) m = t; } v.end = m; v.G1 = grow(B, 1); }
    if (!(v.end >= clr)) return null; if (v.blk === undefined) v.blk = !!blocked(OL, v.q.B, (h) => h.p === p && h.lane === v.lane); return v.blk ? null : v; };
  let pick = null;
  for (const clr of [END_CLR, 6, 4.5]) { if (pick) break; for (const kind of ['geEast', 'geWest']) { const cn = M.cons.find((x) => x.p === p && x.kind === kind); if (!cn) continue;
    // (every pair of fitting places in WORD_F order, the first of the least score kept; a place is tested when first
    // reached, and a pair whose score cannot beat the one in hand (its two |f − 0.8| alone, WORD_F's order) is not reached)
    const FA = placesOf(kind, cn, 'far'), NA = placesOf(kind, cn, 'near');
    let best = null;
    for (let i = 0; i < WORD_F.length; i++) { if (best && WORD_D[i] + WORD_D[0] >= best[0] - 1e-9) break; const f = fitAt(FA[i], clr); if (!f) continue;
      for (let j = 0; j < WORD_F.length; j++) { if (best && WORD_D[i] + WORD_D[j] >= best[0] - 1e-9) break; const n = fitAt(NA[j], clr); if (!n) continue;
        if (ovl(f.G1, n.q.B)) continue; const sc = Math.abs(f.f - 0.8) + Math.abs(n.f - 0.8) + 0.25 * Math.abs(f.f - n.f); if (!best || sc < best[0] - 1e-9) best = [sc, f.q, n.q]; } }
    if (best) { pick = [best[1], best[2]]; break; } } }
  if (!pick) { laneKey(S, O); S.count('laneWords', 0); return out; }
  for (const q of pick) {
    const t = S.text('text', q.x, q.y, [[LEG[q.lane][2], F.lw]], `sy-lw rv${itemFresh(S, `lw:${q.lane}`, q.x, q.y)}`, { anchor: 'middle', vc: true, title: `Śukra’s ${q.lane === 'far' ? 'outer' : 'inner'} lane: the ${LEG[q.lane][0]}, ${LEG[q.lane][1]}. Budha’s two lanes are drawn the same way.`, data: { id: p, lane: q.lane, of: p, item: `lw:${q.lane}` } });
    O.boxes.push(grow(t.box, 1)); O.ann.push(t.box); O.lw.push(t.box); out.push(t); S.count('laneWords');
  }
  return out;
}
/** The focus graha's greatest-elongation values (Budha, Śukra), anchored at their own connector, laid out after
    Budha's and Śukra's labels (whose lanes are short and crowded with stations: a value must not take the one place a
    label is sure of, and so a focus change never moves them) and before the other labels (a focus change may move a
    nearby one, which cross-fades). Each takes the nearest free place to its connector (≤ GE_MAX px): beyond the lane
    end (on the mid-lane circle, else on a lane's), or on the connector's ray outside the far lane or inside the near
    lane; nearer its own connector by ≥ ASSOC px than any other connector, any other graha's dot or label (the labels
    after it keep that margin off it); never on a baseline shared with another annotation or a label within 60 px, nor
    stacked within LW_NEAR px over or under a lane name, nor so near a lane's end that its knock-out would leave the
    end less than MIN_PIECE of hairline. Where no such place is free, the value stands off (laid out before the other
    labels, or after them where that leaves fewer things unplaced: build) with a hairline leader from its connector's
    end (≤ 40 px, every 30°; then ≤ 60 px, every 15°, then ≤ 90 px, every 5°, where a full track's hairline may pass
    under it and breaks around it; within a reach a clear leader first, then one under a track name, which gives way;
    the leader is the association): data is never dropped. The cycle table lists the same values. Where a cycle
    begins inside the birth day (unknown time) each side has two greatest elongations, one per cycle: one value says
    both ("+46°02′ or +45°50′", the ending cycle's first), anchored at the outer of the two connectors (the other, the
    same event in the other cycle, is not a rival for it). */
const GE_MAX = 12, GE_LEAD = 40, GE_LEAD2 = 60, GE_LEAD3 = 90, LW_NEAR = 6;   // LW_NEAR: a value is not stacked within this of a lane name (above or below it, sharing > 8 px of width)
const GE_FALL = [[GE_LEAD, [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180], false],
  [GE_LEAD2, Array.from({ length: 24 }, (_, i) => (i % 2 ? -1 : 1) * 15 * Math.ceil(i / 2)).filter((v, i, a) => a.indexOf(v) === i && Math.abs(v) <= 180), true],
  [GE_LEAD3, Array.from({ length: 72 }, (_, i) => (i % 2 ? -1 : 1) * 5 * Math.ceil(i / 2)).filter((v, i, a) => a.indexOf(v) === i && Math.abs(v) <= 180), true]];   // the floor: ≤ 90 px, every 5°
const samePt = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
/** GE_STATIC: per scene (the mode, the dial's size, the focus, the value's connector and the static obstacles'
    signature: every arc, end, connector and track as drawn), place → its static rules hold. A scene changes only where
    a cycle does, so a scrub through one keeps the answers; the signature makes a stale answer impossible. */
const GE_STATIC = new Map();
function geStatic(O, V, g, fz, cn, alt) {
  let h = 0; const mix = (x) => { h = (h * 31 + Math.round(x * 1e4)) % 2147483647; };
  for (const a of O.arcs) { mix(a.r); mix(a.lo); mix(a.hi); mix(a.w); mix(a.kind === 'asta' ? 1 : a.kind === 'vakra' ? 2 : 0); mix(a.endLo === false ? 1 : 0); mix(a.endHi === false ? 1 : 0); } for (const q of O.cons) { if (q.pin) continue; mix(q[0][0]); mix(q[0][1]); mix(q[1][0]); mix(q[1][1]); } for (const t of O.hair) { mix(t.r); mix(t.lo); mix(t.hi); } for (const e of O.ends) { mix(e[0]); mix(e[1]); }
  const key = `${V.mode}|${g.W}x${g.H}|${g.cx},${g.cy}|${O.rimIn}|${fz}|${cn.ev}|${alt ? alt.ev : ''}|${O.arcs.length},${O.cons.length},${O.hair.length},${O.ends.length}|${h}`;
  let m = GE_STATIC.get(key); if (!m) { if (GE_STATIC.size >= 16) GE_STATIC.clear(); m = new Map(); GE_STATIC.set(key, m); } return m;
}
const CS_T = new Map(); const CS = (phi) => { let v = CS_T.get(phi); if (!v) { v = [Math.cos(phi * RAD), Math.sin(phi * RAD)]; CS_T.set(phi, v); } return v; };
const GE_KINDS = ['geWest', 'geEast'];   // late (geValues): the kinds laid out now, a leader allowed at once (none waits)
function geValues(S, g, fe, V, M, O, dots, fz, late) {
  const out = []; const hG = 0.6055 * 10 + 0.5; const p = fz; const wait = [];
  if (!INNER.has(p) || !V.cycles[p]) { if (!late) S.count('geValues', 0); return out; }
  const rf = laneR(g, p, 'far'), rn = laneR(g, p, 'near'), rm = (rf + rn) / 2;
  const laneEnds = O.hair.filter((h) => h.lane).flatMap((h) => [fe.pt(h.lo, h.r), fe.pt(h.hi, h.r)]);
  for (const kind of late || GE_KINDS) {
    const both = M.cons.filter((x) => x.p === p && x.kind === kind); if (!both.length) continue;
    const cn = both.reduce((a, b) => (Math.abs(b.e) > Math.abs(a.e) ? b : a)); const alt = both.find((x) => x !== cn) || null;   // (the anchor: the outer connector)
    const s = Math.sign(cn.e) || 1; const own = [fe.pt(cn.e, rn), fe.pt(cn.e, rf)]; const others = M.cons.filter((x) => !both.includes(x)).map((x) => [fe.pt(x.e, laneR(g, x.p, 'near')), fe.pt(x.e, laneR(g, x.p, 'far'))]);
    const txt = both.map((x) => fmtE(x.e, false, x.kind)).join(' or '); const w = J.tw(txt, F.ge) + 2; const box = (x, y) => [x - w / 2, y - hG, x + w / 2, y + hG];
    // dc and the association are measured on the glyphs' em box (as placeAudit measures the drawn text); the obstacles on
    // the box grown by 1 px across and 0.5 px down and up
    const gbox = (x, y) => [x - w / 2 + 1, y - hG + 0.5, x + w / 2 - 1, y + hG - 0.5];
    // (its places, nearest first, and the fallback's places and leaders, stage by stage: fixed by the scene, kept with it)
    const SC = geStatic(O, V, g, fz, cn, alt);
    const cands = SC.cands || (SC.cands = (() => { const cs = []; const add = (x, y) => { const B = box(x, y), G = gbox(x, y); const dc = segBoxDist(own[0], own[1], G); if (segBoxDist(own[0], own[1], B) >= K.STROKE_CLEAR + 0.5 && dc <= GE_MAX) cs.push([dc, cs.length, x, y, B, G]); return dc; };
      for (const rr of [rm, rf, rn, rf + 4, rn - 4]) for (let u = 0; u <= 60; u += 0.5) { const [x, y] = fe.pt(cn.e + (s * u) / rr / RAD, rr); if (add(x, y) > GE_MAX) break; }
      const th = fe.theta(cn.e) * RAD; const ext = (w / 2) * Math.abs(Math.cos(th)) + hG * Math.abs(Math.sin(th));
      for (const sd of [1, -1]) for (let gp = 0.5; gp <= 30; gp += 0.5) { const [x, y] = fe.pt(cn.e, (sd > 0 ? rf : rn) + sd * (gp + ext)); if (add(x, y) > GE_MAX) break; }
      return cs.sort((a, b) => a[0] - b[0] || a[1] - b[1]); })());
    const labs = Object.entries(O.labG || {});
    const dbg = st.dbg ? (st.dbg[`ge${cn.ev}`] = st.dbg[`ge${cn.ev}`] || {}) : null; const no = (k) => { if (dbg) dbg[k] = (dbg[k] || 0) + 1; return false; };
    // (every rule must hold, so the order is only cost: the cheap tests first, the arcs and hairlines last)
    const altN = alt ? fe.pt(alt.e, rn) : null;
    // (every place this value can take, its leader included, lies within Rg: the obstacles are taken from there once)
    const Rg = grow([Math.min(own[0][0], own[1][0]), Math.min(own[0][1], own[1][1]), Math.max(own[0][0], own[1][0]), Math.max(own[0][1], own[1][1])], GE_LEAD3 + w + 2 * hG + 16);
    const sbb = (q) => [Math.min(q[0][0], q[1][0]), Math.min(q[0][1], q[1][1]), Math.max(q[0][0], q[1][0]), Math.max(q[0][1], q[1][1])]; const inR = (x, y) => x >= Rg[0] && x <= Rg[2] && y >= Rg[1] && y <= Rg[3];
    const OL = { ...O, boxes: O.boxes.filter((h) => ovl(h, Rg)), ends: O.ends.filter(([x, y]) => inR(x, y)), cons: O.cons.filter((q) => ovl(sbb(q), Rg)), segs: O.segs.filter((q) => ovl(sbb(q), Rg)),
      lw: O.lw.filter((a) => ovl(a, Rg)), ann: O.ann.filter((a) => ovl(a, grow(Rg, PHRASE + 4))), arcs: O.arcs.filter((a) => ovl(grow(a.bb, a.w + 4), Rg)), hair: O.hair.filter((h) => ovl(grow(h.bb, 2), Rg)) };
    const lEnds = laneEnds.filter(([x, y]) => inR(x, y)), labsL = labs.filter(([, G]) => ovl(G, grow(Rg, PHRASE + 4)));
    // the rules against what does not move within one set of cycles (rim, arcs and their ends, lanes, connectors,
    // tracks): kept per place across instants (GE_STATIC, keyed by everything they depend on); then the rest
    const clearStatic = (B, loose) => {
      if (B[0] < 0 || B[1] < 0 || B[2] > g.W || B[3] > g.H || boxFar(B, g.cx, g.cy) > O.rimIn) return no('rim');
      if (OL.ends.some(([x, y]) => boxDist(B, x, y) < END_CLR)) return no('end');
      // a lane's end keeps ≥ MIN_PIECE of hairline past the value's knock-out (its own connector does not guard it)
      if (lEnds.some(([x, y]) => boxDist(B, x, y) < 1 + K.STROKE_CLEAR + MIN_PIECE + 0.5)) return no('lane end');
      const Bc = grow(B, K.STROKE_CLEAR + MIN_PIECE + 1); if (OL.cons.some((q) => !q.pin && !samePt(q[0], own[0]) && !(altN && samePt(q[0], altN)) && segBox(q, q.tick ? grow(B, K.STROKE_CLEAR + 0.5) : Bc))) return no('con');
      if (OL.arcs.some((a) => arcHits(fe, a, B))) return no('arc'); return !OL.hair.some((h) => !(loose && h.lane == null && h.p !== p) && hairHits(fe, h, B)) || no('hair'); };
    const clear = (B, loose) => {
      if (dbg) { if (!clearStatic(B, loose)) return false; } else { const k = boxKey(B) * 2 + (loose ? 1 : 0); let v = SC.get(k); if (v === undefined) { v = clearStatic(B, loose); SC.set(k, v); } if (!v) return false; }
      { const h = OL.boxes.find((hb) => ovl(B, hb)); if (h) return no(dbg ? `text ${h.map(Math.round).join(',')}` : 'text'); }
      for (const o of O.dots) if (boxDist(B, o.xy[0], o.xy[1]) < (o.p === 'Su' ? KR_SUN : KR) + 3) return no(dbg ? `kring ${o.p}` : 'kring');
      if (OL.cons.some((q) => q.pin && segBox(q, grow(B, K.STROKE_CLEAR + MIN_PIECE + 1)))) return no('con');   // (a node's pin moves with the instant)
      if (OL.segs.some((q) => segBox(q, grow(B, 1)))) return no('seg');
      if (OL.lw.some((a) => Math.min(a[2], B[2]) - Math.max(a[0], B[0]) > 8 && Math.max(a[1] - B[3], B[1] - a[3]) < LW_NEAR)) return no('lane word');   // stacked under "near", a value reads as that lane's
      return !(OL.ann.some((a) => sameLine(a, B, 2)) || labsL.some(([, G]) => sameLine(G, B, 2))) || no('phrase'); };
    const assoc = (B, dc) => O.dots.every((o) => o.p === p || boxDist(B, o.xy[0], o.xy[1]) >= dc + ASSOC) && others.every((q) => segBoxDist(q[0], q[1], B) >= dc + ASSOC)
      && labs.every(([q, G]) => q === p || boxBox(G, B) >= dc + ASSOC);
    // a value on a leader stands LEAD_CLEAR px off every other graha's dot and label (beside a name it reads as that graha's)
    const apart = (B) => O.dots.every((o) => o.p === p || boxDist(B, o.xy[0], o.xy[1]) >= LEAD_CLEAR) && labs.every(([q, G]) => q === p || boxBox(G, B) >= LEAD_CLEAR) || no('apart');
    let pos = cands.find((c) => assoc(c[5], c[0]) && clear(c[4])); let ld = null;
    if (!pos && !late) { wait.push(kind); continue; }   // its leader waits: build lays it out before or after the other labels
    if (!pos) { // the fallback: off its connector's far or near end with a hairline leader
      // (the wider stages revisit the nearer stages' places: a box's rules and a leader's answer are kept per place)
      const memo = new Map(); const clearM = (B, loose) => { const k = boxKey(B) * 2 + (loose ? 1 : 0); let v = memo.get(k); if (v === undefined) { v = clear(B, loose); memo.set(k, v); } return v; };
      // (a leader's answer in two parts: what the scene fixes, kept with it, and the rest, kept for this instant)
      const memoS = new Map(); const segF = (c) => { if (dbg) return segFix(OL, c.a, c.b); let v = SC.get(c.k); if (v === undefined) { v = segFix(OL, c.a, c.b); SC.set(c.k, v); } return v; };
      const segM = (c, f) => { let v = memoS.get(c.k); if (v === undefined) { const dy = segDyn(OL, c.a, c.b, p); v = dy === 'hard' ? 'hard' : whyOf(dy === 'tag', f === 'band'); memoS.set(c.k, v); } return v; };
      // (a stage's places at one gap, made when first reached: those the scene's rules leave clear, clear() checking
      // the rest; all of them under st.dbg, whose clear() answers afresh)
      const fall = SC.fall || (SC.fall = GE_FALL.map(() => new Map()));
      const level = (si, gp) => { const m = fall[si]; let out = m.get(gp); if (out) return out; out = []; m.set(gp, out); const [, phis, loose] = GE_FALL[si];
        for (const P0 of [own[1], own[0]]) { const sd = P0 === own[1] ? 1 : -1;
        const h0 = Math.hypot(P0[0] - g.cx, P0[1] - g.cy), nx = sd * (P0[0] - g.cx) / h0, ny = sd * (P0[1] - g.cy) / h0;
        for (const phi of phis) {
          const [c0, s0] = CS(phi); const ux = nx * c0 - ny * s0, uy = nx * s0 + ny * c0;
          const sup = (w / 2) * Math.abs(ux) + hG * Math.abs(uy); const x = P0[0] + ux * (gp + sup), y = P0[1] + uy * (gp + sup); const B = box(x, y);
          const qx = Math.max(B[0], Math.min(P0[0], B[2])), qy = Math.max(B[1], Math.min(P0[1], B[3])); const L = Math.hypot(qx - P0[0], qy - P0[1]); if (L < 6) continue;
          const vx = (qx - P0[0]) / L, vy = (qy - P0[1]) / L; const a = [P0[0] + vx * 1.5, P0[1] + vy * 1.5], b = [qx - vx * K.STROKE_CLEAR, qy - vy * K.STROKE_CLEAR];
          if (!dbg) { const k = boxKey(B) * 2 + (loose ? 1 : 0); let v = SC.get(k); if (v === undefined) { v = clearStatic(B, loose); SC.set(k, v); } if (!v) continue; }
          out.push({ x, y, B, a, b, k: `${boxKey(a)}|${boxKey(b)}` }); } } return out; };
      // One pass over the places, nearest first, stage by stage: clear; else, at the end of a stage, the first where a
      // track name gives way (tag: a shorter leader before a longer reach); else, ≤ GE_LEAD3, the first whose leader
      // passes beneath bands (band); else both. A leader's answer does not depend on the pass (segWhy).
      let firstTag = null, firstBand = null, firstBoth = null;
      for (let si = 0; si < GE_FALL.length; si++) { const loose = GE_FALL[si][2], floor = GE_FALL[si][0] === GE_LEAD3;
        for (let gp = 10; gp <= GE_FALL[si][0] && !pos; gp += 2) for (const c of level(si, gp)) { const { x, y, B, a, b } = c; if (!apart(B) || !clearM(B, loose)) continue;
          const f = segF(c); const why = f === 'hard' ? 'hard' : segM(c, f); if (why) { no('leader'); const cc = () => [[segBoxDist(own[0], own[1], B), 0, x, y, B], [a, b]];
            if (why === 'tag') { if (!firstTag) firstTag = cc(); } else if (floor && why === 'band') { if (!firstBand) firstBand = cc(); } else if (floor && why === 'tag+band' && !firstBoth) firstBoth = cc(); continue; }
          pos = [segBoxDist(own[0], own[1], B), 0, x, y, B]; ld = [a, b]; break; }
        if (pos || firstTag) break; }   // (a stage's leader under a track name, the name giving way, before a longer reach)
      if (!pos) { const f = firstTag || firstBand || firstBoth; if (f) [pos, ld] = f; } }
    if (!pos) { S.fails.push(`no place for ${GR[p].iast}'s greatest elongation ${txt}`); continue; }
    const [dc, , x, y, B] = pos; const vb = grow(B, 1); vb.val = p; O.boxes.push(vb); const va = B.slice(); va.val = p; O.ann.push(va); O.vals.push({ p, G: B, need: ld ? LEAD_CLEAR : dc + ASSOC });
    const key = `ge:${cn.ev}`; const fr = itemFresh(S, key, x, y);
    const say = alt ? `${GR[p].iast}: ${EV[cn.kind][0]} ${both.map((x) => `${fmtE(x.e, true, x.kind)} (${fdate(TZB, x.jd)})`).join(' or ')}: a cycle begins inside the birth day, so which is undetermined; ${GE_NOTE}` : `${GR[p].iast}: ${EV[cn.kind][0]} ${fmtE(cn.e, true, cn.kind)}, ${GE_NOTE}`;
    const t = S.text('text', x, y, [[txt, F.ge]], `sy-ge rv${fr}`, { anchor: 'middle', vc: true, title: say, data: { id: p, ev: cn.ev, ge: cn.e, of: p, dc: r3(dc), item: key, ...(alt ? { alt: alt.ev, altGe: alt.e } : {}), ...(ld ? { ld: 1 } : {}) } });
    if (ld) { S.line('ink', ld[0], ld[1], `ld sy-gld rv${fr}`, ` data-id="${p}" data-leader="ge" data-ev="${cn.ev}" data-item="${key}"`); ld.val = p; O.segs.push(ld); yieldTags(O, ld); }
    out.push(t); S.count('geValues');
  }
  if (!late) out.wait = wait;
  return out;
}
/** A hairline from a to b (a value's leader) is clear: no text, other graha's dot (kring), connector or pin, leader,
    asta / vakra arc or the ☉ on it (hairlines may pass under it). Its own graha's dot may stand at the connector the
    leader leaves (at a greatest elongation the dot is there: the leader then leaves the dot, and the value is its e).
    The answer (segDyn, then segFix, joined by whyOf; every rule must hold, so the order is only cost): '' clear; 'tag'
    where only a track name's room is in its way (clear where the name gives way, yieldTags: a last resort); 'band'
    where it only passes beneath asta / vakra bands at ≥ 40° and SIB_X_END px from their ends (sibCross: the floor,
    ≤ GE_LEAD3); 'tag+band' both; else 'hard'. */
const whyOf = (tag, band) => (tag ? (band ? 'tag+band' : 'tag') : band ? 'band' : '');
/** segWhy's part that moves with the instant (text, dots, a node's pin, leaders): 'hard', 'tag' or ''. */
function segDyn(O, a, b, p) {
  const seg = [a, b]; let tag = false;
  for (const h of O.boxes) if (segBox(seg, h)) { if (!h.tag) return 'hard'; tag = true; }
  if (O.dots.some((o) => o.p !== p && segPt(a, b, o.xy) < (o.p === 'Su' ? KR_SUN : KR) + 1)) return 'hard';
  if (O.cons.some((s) => s.pin && segSeg(a, b, s[0], s[1])) || O.segs.some((s) => segSeg(a, b, s[0], s[1]))) return 'hard';
  return tag ? 'tag' : '';
}
/** segWhy's part a scene fixes (connectors, asta / vakra arcs: GE_STATIC's signature): 'hard', 'band' or ''. */
function segFix(O, a, b) {
  let band = false; if (O.cons.some((s) => !s.pin && segSeg(a, b, s[0], s[1]))) return 'hard';
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); const g = O.g; const ll = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / ll, uy = (b[1] - a[1]) / ll;
  // (only an arc whose radius the leader's radial range reaches can meet it: every sample's ρ lies in that range)
  const rLo = segPt(a, b, [g.cx, g.cy]), rHi = Math.max(Math.hypot(a[0] - g.cx, a[1] - g.cy), Math.hypot(b[0] - g.cx, b[1] - g.cy));
  const arcs = O.arcs.filter((ar) => ar.r + ar.w + 0.75 >= rLo - 1e-9 && ar.r - ar.w - 0.75 <= rHi + 1e-9);
  for (let i = 0; i <= n && arcs.length; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, y = a[1] + ((b[1] - a[1]) * i) / n; const rho = Math.hypot(x - g.cx, y - g.cy); let e = null;
    for (const ar of arcs) { if (Math.abs(rho - ar.r) > ar.w + 0.75) continue; if (e === null) e = eOf(O.fe, x, y); if (inE(e, ar.lo - (ar.w + 2.5) / ar.r / RAD, ar.hi + (ar.w + 2.5) / ar.r / RAD)) {
      if ((ar.kind === 'asta' || ar.kind === 'vakra') && sibCross(O, ar, e, ux, uy, x, y)) { band = true; continue; } return 'hard'; } } }
  return band ? 'band' : '';
}
/** Each full track's name once, at one of two places just past its asta arc (e = ±(orb + the name's half width + 5 px
    of arc)), so the heavy arc at the top is named where the eye is: the east side, else (something else stands there)
    the west. Reserved before the labels (a label never takes a name's place); not drawn where its own dot is within
    40 px of the east side (the label names the track there) or its own label stands within 60 px (one name per graha
    in view). */
const TAG_SIDES = [1, -1];
function tagAt(g, fe, p, side) { const hh = 0.6055 * 10 + 0.5; const r = laneR(g, p); const hw = J.tw(LB.graha(p), F.tag) / 2 + 1;
  const e = side * (D.orbs[p].direct + (hw + 5) / r / RAD); const [x, y] = fe.pt(e, r); return { x, y, e, side, B: [x - hw, y - hh, x + hw, y + hh] }; }
const tagOwnDot = (t, dots) => { const d = dots[t.p]; return !!d && boxDist(t.B, d.xy[0], d.xy[1]) < 40; };
function trackTags(S, g, fe, V, O, dots) {
  const out = [];
  for (const p of FULL) {
    if (!V.cycles[p]) continue; let first = null, got = null;
    for (const sd of TAG_SIDES) { const t = { p, ...tagAt(g, fe, p, sd) }; const why = tagOwnDot(t, dots) ? 'own dot' : blocked(O, t.B, (h) => h.p === p); if (!why) { got = t; break; } if (!first) first = why; if (why === 'own dot') break; }
    if (!got) { out.push({ p, hidden: first }); continue; }
    got.bx = grow(got.B, 1); got.bx.tag = p; O.boxes.push(got.bx); out.push(got);
  }
  return out;
}
/** a name whose own label stands within 60 px is not drawn, nor one within TAG_NEAR px of another graha's label or of
    a greatest-elongation value (beside them, "+23°43′ Mo" or "Ma / Ve" would read as one phrase), nor one a label on
    the floor (tier 4) or a value's leader has taken; its reserved room is free for the values after it. A name that
    gives way to something else (not to its own label, which names the track) moves along its track to its other side
    of 0° where that side is free by every rule here and blocked() (all laid by then), else it is not drawn: only a
    name moves here, nothing else. */
const TAG_NEAR = 8;
/** a value's leader through a track name's room: the name is not drawn (its room is freed at once) */
function yieldTags(O, ld) { for (let i = O.boxes.length - 1; i >= 0; i--) { const h = O.boxes[i]; if (h.tag && segBox(ld, h)) { O.tagYield.add(h.tag); O.boxes.splice(i, 1); } } }
function releaseTags(O, TG, L, g, fe, dots) {
  const near = (t) => { const l = L[t.p]; return l && boxBox(l.G, t.B) < 60 ? 'own label' : O.vals.some((v) => boxBox(v.G, t.B) < TAG_NEAR) ? 'a value beside it'
    : Object.entries(L).some(([q, m]) => q !== t.p && m && boxBox(m.G, t.B) < TAG_NEAR) ? 'a label beside it' : null; };
  for (const t of TG) { if (t.hidden) continue;
    const why = O.tagYield.has(t.p) ? 'a value’s leader through it' : near(t); if (!why) continue;
    const i = O.boxes.indexOf(t.bx); if (i >= 0) O.boxes.splice(i, 1);
    const o = why !== 'own label' && TAG_SIDES.filter((sd) => sd !== t.side).map((sd) => ({ p: t.p, ...tagAt(g, fe, t.p, sd) })).find((u) => !tagOwnDot(u, dots) && !blocked(O, u.B, (h) => h.p === t.p) && !near(u));
    if (!o) { t.hidden = why; continue; }
    Object.assign(t, o, { moved: why }); t.bx = grow(t.B, 1); t.bx.tag = t.p; O.boxes.push(t.bx); }
}
function emitTags(S, TG) {
  const out = []; const hid = [];
  for (const t of TG) {
    if (t.hidden) { hid.push(`${t.p}: ${t.hidden}`); continue; }
    const k = `tag:${t.p}`; out.push(S.text('text', t.x, t.y, [[LB.graha(t.p), F.tag]], `sy-tag rv${itemFresh(S, k, t.x, t.y)}`, { lang: LB.hi ? LB.lang : undefined, anchor: 'middle', vc: true, title: `${GR[t.p].iast}'s track (tracks in kakṣyā order, outer to inner: Śani, Guru, Maṅgala, Sūrya, Śukra, Budha, Candra); its asta arc ends at ${D.orbs[t.p].direct}°`, data: { id: t.p, track: t.p, te: t.e, item: k } }));
    S.count('tags');
  }
  S.tagsHidden = hid; if (!out.length) S.count('tags', 0); return out;
}
/** A label's shape: the abbreviation (600 12) and its C / R superscript (600 10, raised as chart.js raises mk); the
    box is their union plus the selection pill's reserve (so focus never moves a label). */
function labelShape(p, mk) {
  const wm = J.tw(LB.graha(p), F.lab), wk = mk ? J.tw(mk, F.mk) : 0, gap = mk ? 1.5 : 0, W = wm + gap + wk;
  const T = mk ? Math.max(ASC * 12, rise(12) + ASC * 10) : ASC * 12, Bm = DESC * 12;
  return { wm, wk, gap, W, T, Bm, hw: W / 2 + K.SEL_PAD, hh: (T + Bm) / 2 + 1 };
}
const SIB = (p, leg) => (INNER.has(p) ? (leg === 'near' ? 'far' : 'near') : null);
/** a leader (direction u) may pass under its own other lane's band at (x, y), e: at ≥ 40° to it and SIB_X_END px of arc
    from each of the band's true ends (leaderOf, tier 2; placeAudit holds the drawn leader to the same) */
function sibCross(O, ar, e, ux, uy, x, y) {
  const rr = Math.hypot(x - O.g.cx, y - O.g.cy); if (Math.abs(ux * (x - O.g.cx) + uy * (y - O.g.cy)) / rr < SIN40) return false;
  for (const [end, real] of [[ar.lo, ar.endLo], [ar.hi, ar.endHi]]) if (real !== false && Math.abs(sdiff(e, end)) * RAD * ar.r < SIB_X_END) return false;
  return true;
}
/** A label box's hard rules at tier T: 0 no other graha's hairline under it; 1 another graha's full track may pass
    under it (it breaks around the label); 2 also Budha's / Śukra's own other lane. Its own track or lane may pass under
    it; another graha's lane never (a short lane under a name reads as that graha's place), and no label but Candra's
    stands in the Candra hub (inside her track it reads as hers). */
function labelBlocked(O, B, p, leg, T, ko, lead, geo) {
  if (p !== 'Mo' && boxDist(B, O.g.cx, O.g.cy) < O.hubR) return 'hub';
  // (the floor, a label on its leader: another graha's lane hairline too may pass under it; the leader names it)
  const sib = SIB(p, leg); return blocked(O, B, (h) => (h.p === p ? h.lane === leg || (T >= 2 && h.lane === sib) : T >= 1 && h.lane == null), ko, p, geo ? geo(B, ko) : undefined);
}
/** an own arc may pass under a label (knocked out) when the label sits on that track and keeps 3 px (+ the stroke) off
    both of the arc's ends, so its extent and its events stay drawn, and only where the dot itself stands on that arc
    (a birth-day capsule: wholly): a label cut into an asta or vakra stretch the dot is not in would read as its state */
function ownArcOk(O, a, B, own) {
  if (a.sun || a.p !== own.p || Math.abs(a.r - own.r) > 0.01) return false;
  if (own.day ? !(inE(own.day.lo, a.lo, a.hi) && inE(own.day.hi, a.lo, a.hi)) : !inE(own.e, a.lo, a.hi)) return false;
  for (const [e, real] of [[a.lo, a.endLo], [a.hi, a.endHi]]) { if (!real) continue; const [x, y] = O.fe.pt(e, a.r); if (boxDist(B, x, y) < a.w + 3) return false; }
  return true;
}
/** The straight leader from a dot to a label standing off it: it leaves the dot across its track (≥ 20° from the
    tangent, starting clear of the dot's own arc) and ends 2 px short of the box (aimed at the box's nearest point,
    else its centre). Hard, at every tier: it crosses no dot, text, connector, pin, other leader, the ☉, and no asta
    or vakra arc of any other graha (a leader across data ink would hide an event); it does not cross Budha's / Śukra's
    other lane; its end keeps 3 px from every hairline. Each hairline it crosses costs 10. Tier 2 relaxes, at a cost,
    the other lane and the end rule, and lets the leader pass under that lane's own asta / vakra band (drawn beneath
    it, so the band stays whole) where it crosses it at ≥ 40° and SIB_X_END px of arc from the band's ends: Budha's and
    Śukra's short lanes are mostly band, and a dot in the middle of one has no other way out. */
const WHY = (h, w) => { if (h && st.dbgP) h.why = w; };
const SIB_X_END = 8, SIN40 = Math.sin(40 * RAD);
const SIN20 = Math.sin(20 * RAD);
function leaderOf(O, B, d, p, leg, T, hit) { return leaderPick(leaderAims(O, B, d, p, leg, T), O.boxes, O.segs, hit); }
/** leaderOf in two halves: leaderAims, every test of each aim but the text boxes and the leaders (cacheable over the
    paper before the labels), and leaderPick, which adds those (the paper's and the labels'), in leaderOf's order: the
    best aim, and hit.lab where a label's box or leader stood in the way */
function leaderPick(aims, boxes, segs, hit) {
  let best = null;
  for (const m of aims) { if (m.fail) { WHY(hit, m.fail); continue; } const { seg } = m;
    if (m.box || boxes.some((h) => segBox(seg, h))) { if (hit && boxes.some((h) => h.lab && segBox(seg, h))) hit.lab = true; if (hit && m.box) { if (m.pl) hit.pl = true; if (m.mv) hit.mv = true; } WHY(hit, 'box'); continue; }
    if (m.con) { WHY(hit, m.con); continue; }
    if (m.seg2 || segs.some((s) => segSeg(seg[0], seg[1], s[0], s[1]))) { if (hit && segs.some((s) => s.lab && segSeg(seg[0], seg[1], s[0], s[1]))) hit.lab = true; if (hit && m.seg2) { if (m.pl) hit.pl = true; if (m.mv) hit.mv = true; } WHY(hit, 'seg'); continue; }
    if (m.rest) { WHY(hit, m.rest); if (hit && m.rest === 'tier') hit.tier = true; continue; }
    if (!best || m.cost < best.cost) best = { seg, hair: m.hair, cost: m.cost }; }
  return best;
}
/** leaderAims at tier T: leaderProf's two aims as that tier reads them (leaderPick's input) */
function leaderAims(O, B, d, p, leg, T) { return aimsAt(leaderOver(O, leaderProf(O, B, d, p, leg), d, p, leg), T); }
/** A leader's profile, every tier at once (the packer keeps one per box): per aim (the box's nearest point, then its
    centre), either a failure that holds at every tier, or what it crosses and the lowest tier that allows it: needT 2
    for its own other lane's hairline or band (Budha, Śukra) or an end within 3 px of a hairline, 4 for another graha's
    band on a leader ≤ LEAD_MAX2, 5 on a longer one (each band at ≥ 40° and SIB_X_END px from its ends: sibCross). At
    every tier a leader keeps LEAD_SUN px off the ☉'s centre and crosses at most LEAD_BANDS other grahas' bands
    (counted per graha and lane): a leader past the Sun or across the stack of bands reads as some other graha's. */
const LEAD_SUN = 16, LEAD_BANDS = 2;
function leaderProf(O, B, d, p, leg) {
  const [x, y] = d.xy; const cxB = (B[0] + B[2]) / 2, cyB = (B[1] + B[3]) / 2; const out = [];
  let ownW = 0; for (const ar of O.arcs) if (ar.p === p && Math.abs(ar.r - d.r) < 0.01 && ar.w > ownW && inE(d.e, ar.lo, ar.hi)) ownW = ar.w;
  for (const aim of ['near', 'centre']) {
    let qx, qy;
    if (aim === 'near') { qx = Math.max(B[0], Math.min(x, B[2])); qy = Math.max(B[1], Math.min(y, B[3])); }
    else { const dx = cxB - x, dy = cyB - y; const cl = (v) => Math.max(0, Math.min(1, v)); const tx = dx ? cl((dx > 0 ? B[0] - x : B[2] - x) / dx) : 0, ty = dy ? cl((dy > 0 ? B[1] - y : B[3] - y) / dy) : 0; const t = Math.max(tx, ty); qx = x + dx * t; qy = y + dy * t; }
    const Ln = Math.hypot(qx - x, qy - y); if (Ln < DOT + 1.5 + K.STROKE_CLEAR + 3) { out.push({ fail: 'short' }); continue; } const ux = (qx - x) / Ln, uy = (qy - y) / Ln;
    const rad = Math.abs(ux * (x - O.g.cx) + uy * (y - O.g.cy)) / d.r; if (rad < SIN20) { out.push({ fail: 'tangent' }); continue; }
    const s0 = Math.min(10, Math.max(DOT + 1.5, ownW ? (ownW + 1) / rad : 0)); if (Ln - K.STROKE_CLEAR - s0 < 3) { out.push({ fail: 'short2' }); continue; }
    const a = [x + ux * s0, y + uy * s0], b = [qx - ux * K.STROKE_CLEAR, qy - uy * K.STROKE_CLEAR]; const seg = [a, b];
    if (O.dots.some((o) => o.p !== p && segPt(a, b, o.xy) < (o.p === 'Su' ? LEAD_SUN : KR + 1))) { out.push({ fail: 'dot' }); continue; }
    out.push({ seg, ux, uy, Ln, det: false });
  }
  return out;
}
/** the rest of an aim's profile (leaderProf), made when first needed (an aim across a text box needs none): its
    connectors, ticks, end and the arcs and hairlines it crosses */
function leaderDetail(O, m, d, p, leg) {
  if (m.det) return m; m.det = true; const sib = SIB(p, leg); const { seg, ux, uy, Ln } = m; const a = seg[0], b = seg[1];
  {
    // (a connector or tick whose box, grown by 3 px, misses the leader's box is ≥ 3 px from it: not tested)
    const lx0 = Math.min(a[0], b[0]) - 3, lx1 = Math.max(a[0], b[0]) + 3, ly0 = Math.min(a[1], b[1]) - 3, ly1 = Math.max(a[1], b[1]) + 3;
    { const cx = O.cons.find((s) => !(Math.max(s[0][0], s[1][0]) < lx0 || Math.min(s[0][0], s[1][0]) > lx1 || Math.max(s[0][1], s[1][1]) < ly0 || Math.min(s[0][1], s[1][1]) > ly1) && (segSegDist(a, b, s[0], s[1]) < 2 || segPt(s[0], s[1], b) < 3)); if (cx) { m.con = st.dbgP ? `con ${cx.tick ? 'tick' : cx.pin ? 'pin' : cx.p || 'sun'} ${cx[0].map(Math.round)}` : 'con'; return m; } }
    if (Math.max(Math.hypot(a[0] - O.g.cx, a[1] - O.g.cy), Math.hypot(b[0] - O.g.cx, b[1] - O.g.cy)) > O.g.R(RING.tick30) - 3 && O.ticks.some((s) => segSeg(a, b, s[0], s[1]) || segPt(s[0], s[1], b) < 2.5)) { m.rest = 'tick'; return m; }
    // (a leader along its own track: refused at every tier, but by the last resort past the last (aimsAt's chordOk))
    if (Ln >= CHORD_MIN && chordy(O, a, b, d, p, leg)) m.chord = true;
    // the end keeps 3 px from every hairline (a leader never reads as joined to a track): tier 2 lets it, at a cost
    const rb = Math.hypot(b[0] - O.g.cx, b[1] - O.g.cy); const eb = eOf(O.fe, b[0], b[1]);
    m.endHair = O.hair.some((h) => Math.abs(rb - h.r) < 3 && inE(eb, h.lo, h.hi)); m.needT = m.endHair ? 2 : 0;
    const sx0 = Math.min(a[0], b[0]), sy0 = Math.min(a[1], b[1]), sx1 = Math.max(a[0], b[0]), sy1 = Math.max(a[1], b[1]);
    const near = (bb, g) => sx0 - g < bb[2] && bb[0] < sx1 + g && sy0 - g < bb[3] && bb[1] < sy1 + g;   // (ovl(grow(sb, g), bb))
    // data arcs near the leader (their ends padded by the stroke + 2.5 px, so a leader never grazes an arc's end); the
    // tier from which each may be passed under (Infinity: never): its own other lane's band from 2, another graha's from 4
    const arcs = []; for (const ar of O.arcs) if (near(ar.bb, ar.w + 4)) { const band = ar.kind === 'asta' || ar.kind === 'vakra';
      arcs.push({ ar, m: ar.p === p && Math.abs(ar.r - d.r) < 0.01 ? 0 : (ar.w + 2.5) / ar.r / RAD, t: !band ? Infinity : ar.p === p ? (sib && ar.lane === sib ? 2 : Infinity) : Ln <= LEAD_MAX2 ? 4 : 5 }); }
    const hairs = []; for (const h of O.hair) if (!(h.p === p && h.lane === leg) && near(h.bb, 1)) hairs.push(h);
    const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); let hair = 0, sibX = 0, ok = true; const bandX = [], bandK = new Set();
    // the samples i = 0 … n (every ≤ 1 px) where the leader can be in an arc's band (|ρ − r| ≤ w + 0.75) or where a
    // hairline's ρ − r changes sign: from the roots of |P(t) − c| = ρ (each to its sample index, ±1); at those samples,
    // in their order, the tests every sample would get (the others pass them all)
    const Dx = b[0] - a[0], Dy = b[1] - a[1], Ax = a[0] - O.g.cx, Ay = a[1] - O.g.cy; const qa = Dx * Dx + Dy * Dy, qb = Ax * Dx + Ay * Dy, qc = Ax * Ax + Ay * Ay;
    const roots = (R) => { const D = qb * qb - qa * (qc - R * R); if (D < 0) return null; const sq = Math.sqrt(D); return [(-qb - sq) / qa, (-qb + sq) / qa]; };
    const idx = []; const span = (t0, t1) => { if (t1 < 0 || t0 > 1) return; const i0 = Math.max(0, Math.floor(t0 * n) - 1), i1 = Math.min(n, Math.ceil(t1 * n) + 1); for (let i = i0; i <= i1; i++) idx.push(i); };
    for (const { ar } of arcs) { const w = ar.w + 0.75; const u = roots(ar.r + w); if (!u) continue; const v = ar.r - w > 0 ? roots(ar.r - w) : null;
      if (!v || v[1] <= u[0] || v[0] >= u[1]) span(u[0], u[1]); else { span(u[0], v[0]); span(v[1], u[1]); } }
    for (const h of hairs) { const u = roots(h.r); if (u) for (const t of u) { const i = Math.ceil(t * n); if (i >= 0 && i <= n + 1) span(i / n, i / n); } }
    idx.sort((u, v) => u - v);
    const rhoAt = (i) => Math.hypot(a[0] + (Dx * i) / n - O.g.cx, a[1] + (Dy * i) / n - O.g.cy);
    for (let j = 0; j < idx.length && ok; j++) { const i = idx[j]; if (j && idx[j - 1] === i) continue; const px = a[0] + (Dx * i) / n, py = a[1] + (Dy * i) / n; const rho = Math.hypot(px - O.g.cx, py - O.g.cy); let e = null;
      for (let k = 0; k < arcs.length; k++) { const { ar, m: mg, t } = arcs[k]; if (Math.abs(rho - ar.r) > ar.w + 0.75) continue; if (e === null) e = eOf(O.fe, px, py);
        if (inE(e, ar.lo - mg, ar.hi + mg)) { if (t !== Infinity && sibCross(O, ar, e, ux, uy, px, py)) { if (t > m.needT) m.needT = t; if (ar.p !== p && !bandX.includes(ar)) { bandX.push(ar); bandK.add(`${ar.p}|${ar.lane || ''}`); } continue; } m.rest = `arc ${ar.p} ${ar.kind} ${ar.lane}`; ok = false; break; } }
      if (!ok || !i) continue; const rho0 = rhoAt(i - 1);
      for (let k = 0; k < hairs.length; k++) { const h = hairs[k]; if ((rho - h.r > 0) !== (rho0 - h.r > 0)) { if (e === null) e = eOf(O.fe, px, py);
        if (inE(e, h.lo, h.hi)) { if (h.p === p && h.lane === sib) { sibX++; if (m.needT < 2) m.needT = 2; } else hair++; } } } }
    if (!ok) return m;
    if (bandK.size > LEAD_BANDS) { m.rest = `bands ${[...bandK].join(' ')}`; return m; }
    m.hair = hair; m.bands = bandK.size; m.cost0 = 10 * hair + 40 * sibX + 60 * bandX.length;
  }
  return m;
}
/** a profile's aims at tier T, as leaderPick reads them: an aim the tier does not allow fails there ('tier'); one
    along its own track ('chord') but where chordOk (placeLabels's last resort past the last) */
function aimsAt(prof, T, chordOk) {
  return prof.map((m) => { if (m.fail || m.box || m.con || m.rest) return m;
    if (m.chord && !chordOk) return { seg: m.seg, seg2: m.seg2, pl: m.pl, mv: m.mv, rest: 'chord' };
    if (m.needT > T) return { seg: m.seg, seg2: m.seg2, pl: m.pl, mv: m.mv, rest: 'tier' };
    return { seg: m.seg, seg2: m.seg2, pl: m.pl, mv: m.mv, hair: m.hair, cost: m.cost0 + (m.endHair ? 15 : 0) }; });
}
/** a profile (the paper's fixed geometry: leaderProf) over the texts and leaders of a paper O: per aim, box where it
    crosses a text box, else seg2 where it crosses a leader (a connector's failure stands before a leader's), and
    whether that text or leader is a placed label's (pl) or a value's or chevron's (mv). With leaderProf, the tests of
    the leader as one profile made them, in their order */
function leaderOver(O, prof, d, p, leg) {
  return prof.map((m) => { if (m.fail) return m; const seg = m.seg; const a = seg[0], b = seg[1];
    if (O.boxes.some((h) => segBox(seg, h))) return { ...m, box: true, pl: O.boxes.some((h) => h.labOf && segBox(seg, h)), mv: O.boxes.some((h) => (h.chev || h.val) && segBox(seg, h)) };
    leaderDetail(O, m, d, p, leg); if (m.con || !O.segs.some((s) => segSeg(a, b, s[0], s[1]))) return m;
    return { ...m, seg2: true, pl: O.segs.some((s) => s.labOf && segSeg(a, b, s[0], s[1])), mv: O.segs.some((s) => s.val && segSeg(a, b, s[0], s[1])) }; });
}
/** At the instant, a label whose mark comes or goes within RESERVE_D days (a station, an asta edge: the oracle spans)
    is placed where the box with both marks also fits, and keeps that room, so the mark's arrival does not move it
    (a fresh place, with its margin, looks twice as far ahead, so the reserve's own start does not move it either). */
const RESERVE_D = 1;
function reserveShape(V, p, r, win = RESERVE_D) {
  if (V.mode !== 'instant' || !CYC.includes(p) || !D.spans[p]) return null; const t = V.t, now = marks(p, r);
  const near = (sp) => !!sp && sp.some(([a, b]) => Math.abs(a - t) < win || Math.abs(b - t) < win);
  const R = now.includes('R') || (near(D.spans[p].vakra) && shownR(p, true)), C = now.includes('C') || near(D.spans[p].asta);
  const mk = `${R ? 'R' : ''}${C ? 'C' : ''}`; return mk === now ? null : labelShape(p, mk);
}
/** Labels: one function of the instant (no history, so a load and any time-bar step give the same picture). Each label
    takes the first place, in a strict order of preference, that keeps every hard rule: on its own track behind its
    dot (the track is the leader; its glyphs ≤ RING_MAX px from the dot), on it ahead (past the chevron), beside the dot
    (≤ 13 px: out, in, then the diagonals, behind first; Candra inside her track first, then on it), knocked out of its
    own arc, with a straight leader (14 … 46 px), else (Budha, Śukra) at its own lane end: beyond the end nearer the dot,
    by its connector (≤ LANE_END px; the lane is the leader). Within a kind the nearest place wins, so a label follows
    its dot and changes kind only where its place is taken. Tier 0 (no other graha's hairline under it), then tier 1
    (another graha's full track under it), per kind; tier 2 (Budha's / Śukra's own other lane) for every kind, then its
    leaders searched finer, then (Budha, Śukra) the paper beside its lanes on a leader; the floor, tier 4: on its own
    track 6 px off its radius (away from the other lane; still ≤ RING_MAX px from the dot), then the paper beside its
    lanes or a leader to LEAD_MAX4 (the shorter; half the clearances, outside the rim; one ≤ LEAD_MAX2 may pass under
    another graha's asta / vakra band), then both again where a track name gives way; tier 5, last: a leader to
    LEAD_MAX4 under other grahas' bands of any length (sibCross: ≥ 40°, SIB_X_END px from each band's ends), its places
    the leader grid's and the polar scan's. At no tier does a label stand in the Candra hub (but Candra's) or over
    another graha's lane, or a leader cross an arc end, a band (but as above), more than LEAD_BANDS other grahas' bands
    or come within LEAD_SUN px of the ☉; a label on a leader stands on its dot's side of the Sun (leadSideOk). The last
    resort, only where no place is left at all: the leader grid's places across the Sun (tier 5's tests; placeAudit
    reports it, and build() counts such a label as unplaced while an alternative may still give it its side). Hard rules: the obstacles (blocked); a label without a leader stands ≤ RING_MAX px
    from its dot (ownGap; a lane-end label too), on the dot's side of the Sun (sunSideOk), and nearer its own dot (a
    lane-end label: its own connector) than any other dot or the ☉ by ASSOC px; Budha's and Śukra's labels on their
    lanes stay between the greatest elongations; 8 px off every asta / vakra end; no baseline shared with a value or a
    lane name within 60 px, 2 px off them. Fixed order (Budha, Śukra, Candra, Maṅgala, Guru, Śani: the most crowded
    first); a label left without a place goes first on a retry. A retry stops where it cannot beat the pass in hand
    (capOf: a label then takes no tier that would lose), and none is spent on a label with no place even when it goes
    first (alone). Each label's places, and their tests over the paper's fixed geometry, are made once per frame and
    shared by every layout build() tries (st.fc); the tests over the paper before a call's labels once per such paper
    (paperKey); a place refused in a call is not tested again at a tier where its refusal holds, nor one the fixed
    geometry refuses where testing it could change nothing (fxNo, ldNo: the flags that steer the retries are already
    raised, or cannot be). So every layout is the one the plain search gives, only faster. A label over another
    graha's track keeps BY_DOT px off that graha's dot; a label on a leader keeps LEAD_CLEAR px off every other dot. */
const BY_DOT = 24, BY_DOT4 = 12, LEAD_CLEAR4 = 8, LEAD_MAX4 = 110;   // tiers 4 and 5 (the floor, so a label is never dropped): half the clearances, on its own track a little off its radius (still ≤ RING_MAX px from the dot), a leader up to 110 px; then a track name gives way; last (tier 5), a leader under bands of any length
   // a label over another graha's track or lane keeps this far from that graha's dot (else it reads as its name)
const SLOT_MAX = 60;   // a slot label (Budha, Śukra) stands within this many px of arc of its dot
const RING_MAX = 38, SIDE_MAX = 13, LEAD_MIN = 14, LEAD_MAX = 46, LEAD_MAX2 = 60, LEAD_CLEAR = 14, LANE_END = 12;   // LEAD_CLEAR: a leader label's glyphs keep this far from every other dot; a leader reaches 46 px, 60 at tier 2; LANE_END: a lane-end label's glyphs to its connector
/** a label's room keeps this far off another graha's arc end: a station 10 px (its glyphs then ≈ a label's height off),
    an asta end 8 (6 from tier 2); the floor (tier 4, a label on a leader) half of each, as it halves its other clearances */
const labelEnd = (k, T = 0) => (T >= 4 ? 0.5 : 1) * (k === 'vakra' ? 10 : T >= 2 ? 6 : 8);
const LBL_ORDER = ['Me', 'Ve', 'Mo', 'Ma', 'Ju', 'Sa'];
const SCAN_STEP = 2;   // tier 5's scan: its lattice (px)
/** tier 5's scan places for a label box of half extents hw × hh (packLabels): the offsets from the dot of a square lattice,
    every SCAN_STEP px (half: shifted by half a step on both axes, the centres of its cells), whose glyph box lies
    LEAD_MIN … LEAD_MAX4 px from the dot (0.5 px of slack: each place's own test is exact), nearest first (equals in
    lattice order). It hangs on the shape alone: kept for the page (SCAN_LAT) */
const SCAN_LAT = new Map();
function scanLattice(hw, hh, half) {
  const key = `${hw},${hh},${half ? 1 : 0}`; let v = SCAN_LAT.get(key); if (v) return v; const h0 = half ? SCAN_STEP / 2 : 0;
  // (one numeric sort of keys L to 2⁻²⁰ px, then the lattice index: nearest first, equals in lattice order)
  const n = Math.ceil((LEAD_MAX4 + hw + hh) / SCAN_STEP); const gx = hw - K.SEL_PAD, gy = hh - 1; const m = 2 * n + 1; const keys = new Float64Array(m * m); let c = 0;
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const u = Math.max(Math.abs(i * SCAN_STEP + h0) - gx, 0), w = Math.max(Math.abs(j * SCAN_STEP + h0) - gy, 0);
    const L = Math.sqrt(u * u + w * w); if (L >= LEAD_MIN - 0.5 && L <= LEAD_MAX4 + 0.5) keys[c++] = Math.round(L * 1048576) * 65536 + (j + n) * m + (i + n); }
  const ks = keys.subarray(0, c).sort(); v = { n: c, L: new Float64Array(c), ox: new Float64Array(c), oy: new Float64Array(c) };
  for (let k = 0; k < c; k++) { const ix = ks[k] % 65536; const i = (ix % m) - n, j = Math.floor(ix / m) - n; v.ox[k] = i * SCAN_STEP + h0; v.oy[k] = j * SCAN_STEP + h0; v.L[k] = Math.floor(ks[k] / 65536) / 1048576; }
  SCAN_LAT.set(key, v); return v;
}
/** Budha's / Śukra's lane end, only where the dot (a birth-day capsule: its nearer end) stands within RING_MAX px of
    arc of that end on its own lane, so on the dot's side of the Sun: the lane between them is the leader, and a label
    never names its graha from the far end of a lane (it would read as the graha at its greatest elongation). Beyond
    the end, centred on the mid-lane circle or up to 9 px inside / outside it, or on the connector's ray outside the far
    lane / inside the near lane; the glyphs (shape sh) ≤ LANE_END px from the connector, nearest first. laneEndFit is the
    one rule the packer and placeAudit both apply. */
function laneEndReach(O, p, d, ee) {
  const near = d.day ? Math.min(Math.abs(d.day.lo - ee), Math.abs(d.day.hi - ee)) : Math.abs(d.e - ee);
  return near * RAD * d.r;
}
const dotSide = (d, sense) => Math.sign(d.e) || sense || 1;
function laneEndCands(O, p, sh, d, reach = RING_MAX, sense) {
  const g = O.g, fe = O.fe; const h = O.hair.find((q) => q.p === p); if (!h) return [];
  const rf = laneR(g, p, 'far'), rn = laneR(g, p, 'near'), rm = (rf + rn) / 2; const out = [];
  for (const ee of [h.lo, h.hi]) {
    if (laneEndReach(O, p, d, ee) > reach || Math.sign(ee) !== dotSide(d, sense)) continue;
    const s = ee === h.hi ? 1 : -1; const cn = [fe.pt(ee, rn), fe.pt(ee, rf)]; const cands = [];
    const add = (x, y) => { const G = glyphBox([x - sh.hw, y - sh.hh, x + sh.hw, y + sh.hh]); const dc = segBoxDist(cn[0], cn[1], G); if (dc <= LANE_END) cands.push({ dc, i: cands.length, x, y, ee }); return dc; };
    for (const rr of [rm, rm - 3, rm + 3, rm - 6, rm + 6, rm - 9, rm + 9]) for (let u = 0; u <= 60; u += 0.5) { const [x, y] = fe.pt(ee + (s * u) / rr / RAD, rr); if (add(x, y) > LANE_END && u > 10) break; }
    const th = fe.theta(ee) * RAD; const ext = sh.hw * Math.abs(Math.cos(th)) + sh.hh * Math.abs(Math.sin(th));
    for (const sd of [1, -1]) for (let gp = 0; gp <= 20; gp += 0.5) { const [x, y] = fe.pt(ee, (sd > 0 ? rf : rn) + sd * (gp + ext)); if (add(x, y) > LANE_END) break; }
    out.push(...cands.sort((a, z) => a.dc - z.dc || a.i - z.i));
  }
  return out;
}
/** A lane-end label's rule (the packer on its glyph box, placeAudit on the drawn one): dc, its glyphs' distance to its
    own connector, and margin, how much nearer that connector it stands than to any other dot, the ☉ or any other
    connector. Holds where dc ≤ LANE_END and margin ≥ ASSOC (placeAudit allows the drawn boxes 0.5 px). */
function laneEndFit(O, p, G, ee) {
  const g = O.g, fe = O.fe; const own = O.model.cons.find((x) => x.p === p && Math.abs(x.e - ee) < 1e-9); if (!own) return { dc: Infinity, margin: -Infinity };
  const dc = segBoxDist(fe.pt(ee, laneR(g, p, 'near')), fe.pt(ee, laneR(g, p, 'far')), G); let m = Infinity;
  for (const o of O.dots) if (o.p !== p) m = Math.min(m, dotGap(G, o) - dc);
  for (const x of O.model.cons) if (x.p !== p || x.kind !== own.kind) m = Math.min(m, segBoxDist(fe.pt(x.e, laneR(g, x.p, 'near')), fe.pt(x.e, laneR(g, x.p, 'far')), G) - dc);
  return { dc, margin: m };
}
const glyphBox = (B) => [B[0] + K.SEL_PAD, B[1] + 1, B[2] - K.SEL_PAD, B[3] - 1];
/** how far a label reads from a dot (or the ☉): its glyphs' box to the dot's centre, the Sun's place */
const dotGap = (G, o) => boxDist(G, o.xy[0], o.xy[1]);
/** how far a label without a leader stands from what it names: its glyphs' box to the dot's centre, or to the nearest
    point of a birth-day capsule's mid-line (d.pts, sampled every ≤ 1 px); at most RING_MAX (the packer and placeAudit) */
function ownGap(G, d) { if (!d.pts) return dotGap(G, d); let m = Infinity; for (const q of d.pts) { const v = boxDist(G, q[0], q[1]); if (v < m) m = v; } return m; }
/** a label without a leader stands on its dot's side of the Sun: its centre's e has the dot's sign where the dot (a
    capsule: the whole day) is more than 1° east or west of the Sun and within 90° of it (the packer and placeAudit) */
const SUN_SIDE = 1;
function sunSideOk(fe, G, d) {
  const lo = d.day ? d.day.lo : d.e, hi = d.day ? d.day.hi : d.e; const s = lo > SUN_SIDE && hi < 90 ? 1 : hi < -SUN_SIDE && lo > -90 ? -1 : 0; if (!s) return true;
  const e = eOf(fe, (G[0] + G[2]) / 2, (G[1] + G[3]) / 2); return s > 0 ? e >= 0 : e <= 0;
}
/** a label on a leader stands on its dot's side of the Sun where the dot (a capsule: the whole day) is more than CH_SUN px
    of arc east or west of it and within 90° of it: its centre's e has the dot's sign, so a leader never carries a name
    past the Sun (the packer and placeAudit) */
function leadSide(d) { const lo = d.day ? d.day.lo : d.e, hi = d.day ? d.day.hi : d.e; const px = RAD * d.r; return lo * px > CH_SUN && hi < 90 ? 1 : -hi * px > CH_SUN && lo > -90 ? -1 : 0; }
function leadSideOk(fe, x, y, d) { const s = leadSide(d); if (!s) return true; const e = eOf(fe, x, y); return s > 0 ? e >= 0 : e <= 0; }
/** A label on a leader never stands on or beside its own track (its glyph box within OWN_NEAR px of the dot's track or
    lane line; the packer keeps 1 px more, for the drawn box) beyond one of its own asta / vakra end ticks from the dot
    (a true end of a band on that track, chevBands: between the dot, a capsule's near end, and the label's centre): the
    track reads which side of the tick the graha is, and a name on it out there would put the graha past its own event
    (the packer and placeAudit; the chevron's rule, chevApart) */
const OWN_NEAR = 6;
function ownApart(O, d, p, G, bands, slack = 0) {
  const g = O.g; const m = OWN_NEAR + slack; if (boxFar(G, g.cx, g.cy) < d.r - m || boxDist(G, g.cx, g.cy) > d.r + m) return false;
  const eL = eOf(O.fe, (G[0] + G[2]) / 2, (G[1] + G[3]) / 2); const sg = Math.sign(sdiff(eL, d.e)) || 1;
  const e0 = d.e + sg * (d.day ? Math.abs(sdiff(sg > 0 ? d.day.hi : d.day.lo, d.e)) : 0); const u = sg * sdiff(eL, e0); if (u <= 0) return false;
  for (const a of bands || chevBands(O, p, d.r)) for (const [x, real] of [[a.lo, a.endLo], [a.hi, a.endHi]]) { if (!real) continue; const t = sg * sdiff(x, e0); if (t > 0 && t < u) return true; }
  return false;
}
/** A leader never runs as a chord of its own track: the length of it within CHORD_NEAR px of the dot's own track (or
    lane, within the lane's extent) is at most half its length, or under CHORD_MIN px (a leader along the track reads as
    a second track line, not as a leader; leaderDetail and placeAudit) */
const CHORD_NEAR = 12, CHORD_MIN = 36;
function chordLen(O, a, b, d, p, leg) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < CHORD_MIN) return 0; const g = O.g; const r = d.r;
  const Dx = b[0] - a[0], Dy = b[1] - a[1], Ax = a[0] - g.cx, Ay = a[1] - g.cy; const qa = Dx * Dx + Dy * Dy, qb = Ax * Dx + Ay * Dy, qc = Ax * Ax + Ay * Ay;
  const iv = (R) => { const D = qb * qb - qa * (qc - R * R); if (D < 0) return null; const sq = Math.sqrt(D); return [Math.max(0, (-qb - sq) / qa), Math.min(1, (-qb + sq) / qa)]; };
  const o = iv(r + CHORD_NEAR); if (!o || o[1] <= o[0]) return 0; let w = o[1] - o[0]; const i = r > CHORD_NEAR ? iv(r - CHORD_NEAR) : null; if (i && i[1] > i[0]) w -= Math.max(0, Math.min(o[1], i[1]) - Math.max(o[0], i[0]));
  if (w * L < CHORD_MIN) return w * L;
  // (within the track's extent: Budha's and Śukra's lanes are short; past a lane's end no line runs beside the leader)
  const tr = O.hair.find((h) => h.p === p && (h.lane == null || h.lane === leg)); if (!tr || tr.hi - tr.lo >= 360 - 1e-9) return w * L;
  const n = Math.ceil(L); let k = 0; for (let j = 0; j <= n; j++) { const x = a[0] + (Dx * j) / n, y = a[1] + (Dy * j) / n; if (Math.abs(Math.hypot(x - g.cx, y - g.cy) - r) < CHORD_NEAR && inE(eOf(O.fe, x, y), tr.lo, tr.hi)) k++; }
  return (k / (n + 1)) * L;
}
const chordy = (O, a, b, d, p, leg) => { const c = chordLen(O, a, b, d, p, leg); return c >= CHORD_MIN && c > Math.hypot(b[0] - a[0], b[1] - a[1]) / 2; };
/** a label's association: its own dot's gap, or −1 where another dot (or the ☉) is not ASSOC px farther (cap: a birth-day
    capsule's gap is to its nearest point, ownGap, as for a lane-end label) */
function assocOf(G, p, dots, cap) { const own = cap ? ownGap(G, dots[p]) : dotGap(G, dots[p]); for (const o of Object.values(dots)) if (o.p !== p && dotGap(G, o) < own + ASSOC) return -1; return own; }
/** the label's name alone (the abbreviation, without its C / R superscript): its em box as drawn at a place (x, y) of
    shape sh. A label without a leader holds its name, not only its marks, within RING_MAX px of its dot (the name is
    what a reader ties to the dot) */
const nameBox = (sh, x, y) => { const x0 = x - sh.W / 2, base = y + (sh.T - sh.Bm) / 2; return [x0, base - ASC * 12, x0 + sh.wm, base + sh.Bm]; };
const SIDE_DIRS = [0, 180, 45, 135, -45, -135];   // out, in, then the diagonals, behind first
const LEAD_DIRS2 = [...new Set(Array.from({ length: 13 }, (_, k) => 7.5 * k).flatMap((a) => [a, -a, 180 - a, a - 180]).map((a) => (a === -180 ? 180 : a)))], LEAD_STEP = 2;
const LEAD_ROWS = Math.floor((LEAD_MAX4 - LEAD_MIN) / LEAD_STEP) + 1;   // (the gaps LEAD_MIN … LEAD_MAX4)   // a leader's places: every 7.5° (out, in, then ever more along the track), every 2 px out
const lexLess = (x, y) => { for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
/** a box's cache key: its corner to 1/16 px, a small integer (fast as a Map key) */
let PLACE_N = 0;   // (a stamp per call of the packer's place: what a place's tests answered in that call)
const TIER_W = /^(end( |$)|hair|track|tag)/;   // (the refusals a higher tier, or the floor's last resort, may lift)
const FX_NONE = 99;   // (packLabels's fxAt: no test of the paper's fixed geometry refuses the place)
const boxKey = (B) => (Math.round(B[0] * 16) + 8192) * 32768 + Math.round(B[1] * 16) + 8192;
/** a paper's texts, leaders, values and annotations, all that the packer's tests of a place read of them (coordinates,
    kinds, order), as one string: two calls of the packer over the same paper round a label share those tests */
function paperKey(O) {
  let s = ''; for (const h of O.boxes) s += `${h[0]},${h[1]},${h[2]},${h[3]},${h.lab ? 1 : 0}${h.labOf ? 1 : 0}${h.chev ? 1 : 0}${h.val ? 1 : 0}${h.tag || ''};`;
  s += '|'; for (const q of O.segs) s += `${q[0][0]},${q[0][1]},${q[1][0]},${q[1][1]},${q.lab ? 1 : 0}${q.labOf ? 1 : 0}${q.val ? 1 : 0};`;
  s += '|'; for (const v of O.vals) s += `${v.G[0]},${v.G[1]},${v.G[2]},${v.G[3]},${v.need};`;
  s += '|'; for (const a of O.ann) s += `${a[0]},${a[1]},${a[2]},${a[3]},${a.val ? 1 : 0};`; return s;
}
function packLabels(S, g, fe, V, O, dots, fz, only) {
  const O0 = O; const L = {};
  // the paper around a dot as it stands before this call's labels (boxes before nb, leaders before ns: the same in
  // every pass and order tried), and the labels' own boxes and leaders laid since (lab), checked apart (geoParts,
  // leaderPick); XC keeps, per label, the region and the tests of the paper over every pass of this call
  const XC = {};
  const local = (d, sh) => { const M = LEAD_MAX4 + 2 * (sh.hw + sh.hh) + 12 + (d.pts ? (d.day.hi - d.day.lo) * RAD * d.r : 0); /* (a lane-end label: ≤ RING_MAX of the dot) */ const Rg = [d.xy[0] - M, d.xy[1] - M, d.xy[0] + M, d.xy[1] + M];
    const Os = { model: O0.model, g: O0.g, fe: O0.fe, rimIn: O0.rimIn, ticks: O0.ticks, hubR: O0.hubR, dots: O0.dots, boxes: O0.boxes.slice(0, nb).filter((b) => ovl(b, Rg)), arcs: O0.arcs.filter((a) => ovl(grow(a.bb, 8), Rg)), hair: O0.hair.filter((h) => ovl(grow(h.bb, 2), Rg)),
      cons: O0.cons.filter((q) => segBox(q, Rg)), segs: O0.segs.slice(0, ns).filter((q) => segBox(q, Rg)), ends: O0.ends.filter(([x, y]) => inBox(grow(Rg, 10), x, y)), ann: O0.ann.filter((b) => ovl(grow(b, PHRASE), Rg)),
      vals: O0.vals.filter((v) => v.p !== d.p && ovl(grow(v.G, v.need + 1), Rg)) };
    // (canPl, canMov: whether a place's tests over this paper can find a placed label's text or leader, a value's or a
    // chevron's: the flags free and leaderOf may raise)
    const canPl = Os.boxes.some((h) => h.labOf) || Os.segs.some((q) => q.labOf), canMov = Os.vals.length > 0 || Os.ann.some((a) => a.val) || Os.boxes.some((h) => h.chev || h.val) || Os.segs.some((q) => q.val);
    return { Os, Rg, pB: new Map(), pR: new Map(), lcp: new Map(), en: Os.ends.filter((q) => q[3] !== d.p), canPl, canMov }; };
  const boxAt = (sh, x, y) => [x - sh.hw, y - sh.hh, x + sh.hw, y + sh.hh];
  /** the box once a mark that comes or goes within RESERVE_D days has done so: a ring label keeps its centre, one
      standing off its dot keeps the edge nearest the dot */
  const reserveBox = (sh, rs, ring, x, y, dx, dy) => { if (!rs) return null; if (ring) return boxAt(rs, x, y);
    const gx = Math.abs(dx) >= sh.hw ? Math.sign(dx) * (rs.hw - sh.hw) : 0, gy = Math.abs(dy) >= sh.hh ? Math.sign(dy) * (rs.hh - sh.hh) : 0; return boxAt(rs, x + gx, y + gy); };
  // cap: on a retry, the highest tier that can still beat the pass in hand (a place above it, or none, cuts the pass)
  let lostToCall = false, lostToLabel = false, lostToMov = false;   // (place's last full search: whether a place was lost to this call's labels; to any label; to a value or a chevron)
  const lostBy = {};
  const place = (p, cap = 9) => { if (cap < 0) return null; const stamp = ++PLACE_N;
    const d = dots[p]; const r = V.rows[p]; const leg = r.leg; const sh = labelShape(p, marks(p, r)); const rs = reserveShape(V, p, r);
    const xc = XC[p] || (XC[p] = local(d, rs || sh)); const O = xc.Os;
    // (the frame's caches, kept over every layout build tries: per label, the places each kind tries (pl), the paper's
    // fixed geometry's verdict on a box (gB, gR) and a leader's profile over it (lg); st.fc)
    const FK = `${p}|${sh.hw}|${sh.hh}|${rs ? `${rs.hw}|${rs.hh}` : ''}|${d.xy[0]}|${d.xy[1]}|${leg}`;
    const fc = (st.fc && st.fc.get(FK)) || (() => { const v = { pl: {}, gB: new Map(), gR: new Map(), lg: new Map(), pc: new Map() }; if (st.fc) st.fc.set(FK, v); return v; })();
    // (the tests over the paper before this call's labels, xc.pB / xc.pR / xc.lcp: shared by every call of the frame
    // over the same paper round this label, paperKey)
    if (!xc.pk) { xc.pk = paperKey(O); const e = fc.pc.get(xc.pk); if (e) { xc.pB = e.pB; xc.pR = e.pR; xc.lcp = e.lcp; } else fc.pc.set(xc.pk, { pB: xc.pB, pR: xc.pR, lcp: xc.lcp }); }
    const labB = O0.boxes.slice(nb).filter((b) => ovl(b, xc.Rg)), labS = O0.segs.slice(ns).filter((q) => segBox(q, xc.Rg));   // (this pass's labels so far)
    const canLab = labB.length > 0 || labS.length > 0;
    const tr = INNER.has(p) ? O0.hair.find((h) => h.p === p && h.lane === leg) : null; const OB = chevBands(O0, p, d.r);   // (its own bands on its track: ownApart)
    const laneEnds = INNER.has(p) ? O0.hair.filter((h) => h.p === p && h.lane).flatMap((h) => [h.lo, h.hi].map((e) => { const [x, y] = fe.pt(e, h.r); return { x, y, h }; })) : null;
    const sense = r.sense || 1; const n = [(d.xy[0] - g.cx) / d.r, (d.xy[1] - g.cy) / d.r];
    const P1 = fe.pt(d.e + 0.01, d.r), P0 = fe.pt(d.e - 0.01, d.r); const tl = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]); const b = [-sense * (P1[0] - P0[0]) / tl, -sense * (P1[1] - P0[1]) / tl];
    const dir = (phi) => { const c = Math.cos(phi * RAD), s = Math.sin(phi * RAD); return [n[0] * c + b[0] * s, n[1] * c + b[1] * s]; };
    const dbg = st.dbg ? (st.dbg[p] || (st.dbg[p] = {})) : null; let cur = '', labHit = false, plHit = false, movHit = false; const note = (k) => { if (dbg) { const kk = `${cur}:${k}`; dbg[kk] = (dbg[kk] || 0) + 1; } return false; };
    let yieldTags = false;   // the last resort of the floor: a track name gives way (releaseTags)
    // a place's verdict (free), in three layers, each kept as long as it holds: the paper's fixed geometry (fc.gB / fc.gR:
    // the ends, the hub, the loop, the rim, the dots' room, the arcs, the connectors, the hairlines a tier allows, a
    // track by its dot, its own lane's end: the same in every layout build tries, kept for the frame), the paper before
    // this call's labels (xc.pB / xc.pR: values, annotations, texts, leaders: the same in every pass and order of the
    // call) and this pass's labels (labB, labS: tested each time); combined in blockedGeo's and labelBlocked's order, so
    // a box gets the answer free0 gave it before the layers were kept
    const gEnt = (k, isR) => { const M = isR ? fc.gR : fc.gB; let v = M.get(k); if (!v) { v = { end: [], hub: undefined, pre: undefined, mid: [], hair: [], tbd: [], le: undefined }; M.set(k, v); } return v; };
    const pEnt = (k, isR) => { const M = isR ? xc.pR : xc.pB; let v = M.get(k); if (!v) { v = { va: undefined, pre: [], mid: undefined }; M.set(k, v); } return v; };
    // another graha's asta / vakra end keeps labelEnd px; the graha's own ends only their tick's stroke clearance
    // (blockedGeo): its label may stand just past its own event, which its dot is beside
    const gEnd = (X, T) => { for (const en of xc.en) { const x = en[0], y = en[1]; if (x < X[0] - 10 || x > X[2] + 10 || y < X[1] - 10 || y > X[3] + 10) continue; if (boxDist(X, x, y) < labelEnd(en[2], T)) return st.dbg ? `end ${en[3]} ${en[2]}` : 'end'; } return ''; };   // (labelEnd ≤ 10)
    const gPre = (B) => { { const q = loopOf(O, B, p); if (q) return st.dbg ? `loop ${q}` : 'loop'; } if (B[0] < 0 || B[1] < 0 || B[2] > g.W || B[3] > g.H) return 'rim'; return boxFar(B, g.cx, g.cy) > O.rimIn ? 'rim' : ''; };
    const gMid = (B, ko) => { for (const o of O.dots) if (boxDist(B, o.xy[0], o.xy[1]) < (o.p === 'Su' ? KR_SUN : KR) + 3 - 1e-6) return st.dbg ? `kring ${o.p}` : 'kring';
      const rHi = boxFar(B, g.cx, g.cy), rLo = boxDist(B, g.cx, g.cy);
      for (const a of O.arcs) if (a.r > rLo - a.w - CLR - 0.01 && a.r < rHi + a.w + CLR + 0.01 && arcHits(fe, a, B) && !(ko && ownArcOk(O, a, B, ko))) return st.dbg ? `arc ${a.r}` : 'arc';
      const Bc = grow(B, K.STROKE_CLEAR + MIN_PIECE + 1), Bt = grow(B, K.STROKE_CLEAR + 0.5); for (const s of O.cons) if (segBox(s, s.tick || s.p === p ? Bt : Bc)) return s.tick ? 'end tick' : st.dbg ? `connector ${Math.round(s[0][0])},${Math.round(s[0][1])}` : 'connector';
      return ''; };
    const sib = SIB(p, leg);
    const gTbd = (B, T) => { const G = glyphBox(B); return O.hair.some((h) => h.p !== p && dots[h.p] && dotGap(G, dots[h.p]) < (T >= 4 ? BY_DOT4 : BY_DOT) && hairHits(fe, h, B)) ? 'track by dot' : ''; };
    const gHair = (B, T) => { const rHi = boxFar(B, g.cx, g.cy), rLo = boxDist(B, g.cx, g.cy);
      for (const h of O.hair) if (h.r > rLo - 0.01 && h.r < rHi + 0.01 && !(h.p === p ? h.lane === leg || (T >= 2 && h.lane === sib) : T >= 1 && h.lane == null) && hairHits(fe, h, B)) return st.dbg ? `hair ${h.p}` : 'hair';
      return ''; };
    const pPre = (B, ty) => { for (const h of O.boxes) if (ovl(B, h) && !(h.tag && (ty || h.tag === p))) return h.lab ? 'label' : h.labOf ? 'placed label' : h.chev ? 'chevron' : h.val ? 'value' : h.tag ? 'tag' : st.dbg ? `text ${h.map(Math.round).join(',')}` : 'text'; return ''; };
    const pMid = (B) => { const B1 = grow(B, 1); for (const s of O.segs) if (segBox(s, B1)) return s.lab ? 'label leader' : s.labOf ? 'placed leader' : s.val ? 'value' : 'leader'; return ''; };
    // (labelBlocked on one box: the hub, blockedGeo's pre and mid with this pass's labels between and after, the hairlines)
    const blk = (B, ge, pe, T, ko) => {
      if (ge.hub === undefined) ge.hub = p !== 'Mo' && boxDist(B, g.cx, g.cy) < O.hubR ? 'hub' : ''; if (ge.hub) return ge.hub;
      if (ge.pre === undefined) ge.pre = gPre(B); if (ge.pre) return ge.pre;
      const ty = yieldTags ? 1 : 0; if (pe.pre[ty] === undefined) pe.pre[ty] = pPre(B, ty); if (pe.pre[ty]) return pe.pre[ty];
      if (labB.length && labB.some((h) => ovl(B, h))) return 'label';
      const ki = ko ? 1 : 0; if (ge.mid[ki] === undefined) ge.mid[ki] = gMid(B, ko); if (ge.mid[ki]) return ge.mid[ki];
      if (pe.mid === undefined) pe.mid = pMid(B); if (pe.mid) return pe.mid;
      if (labS.length) { const B1 = grow(B, 1); if (labS.some((q) => segBox(q, B1))) return 'label leader'; }
      const hc = T >= 2 ? 2 : T; if (ge.hair[hc] === undefined) ge.hair[hc] = gHair(B, T); return ge.hair[hc]; };
    // (q: a place kept for the frame, which keeps its boxes' keys and entries: those of the paper's fixed geometry, and
    // those of the paper before this call's labels while the call's paper is the same: xc.pB)
    const free0 = (B, R, T, ko, q) => { let geB, geR, peB, peR;
      if (q) { if (q.geB === undefined) { q.geB = gEnt(boxKey(B), false); q.geR = R ? gEnt(boxKey(R), true) : null; }
        if (q.pm !== xc.pB) { q.pm = xc.pB; q.peB = pEnt(boxKey(B), false); q.peR = R ? pEnt(boxKey(R), true) : null; } geB = q.geB; geR = q.geR; peB = q.peB; peR = q.peR; }
      else { const kB = boxKey(B); geB = gEnt(kB, false); peB = pEnt(kB, false); if (R) { const kR = boxKey(R); geR = gEnt(kR, true); peR = pEnt(kR, true); } }
      { const ge = R ? geR : geB; const c = T >= 4 ? 2 : T >= 2 ? 1 : 0; if (ge.end[c] === undefined) ge.end[c] = gEnd(R || B, T); if (ge.end[c]) return ge.end[c]; }
      { const pe = peB; if (pe.va === undefined) { const G = glyphBox(B); pe.va = O.vals.some((v) => boxBox(G, v.G) < v.need) ? 'value' : ''; if (!pe.va) { const an = O.ann.find((a) => sameLine(a, G, 2) || (a[0] - 2 < B[2] && B[0] < a[2] + 2 && a[1] - 2 < B[3] && B[1] < a[3] + 2)); if (an) pe.va = an.val ? 'value' : 'ann'; } } if (pe.va) return pe.va; }
      let w = blk(B, geB, peB, T, ko); lastR = false; if (!w && R) { w = blk(R, geR, peR, T, ko); lastR = !!w; } if (w) { if (w.startsWith('label')) labHit = true; return w; }
      const ge = geB; const c = T >= 4 ? 1 : 0; if (ge.tbd[c] === undefined) ge.tbd[c] = gTbd(B, T); if (ge.tbd[c]) return ge.tbd[c];
      // over its own lane, within MIN_PIECE (+ the clearance) of the lane's end: the knock-out would leave the end
      // undrawn (its own connector keeps only the stroke clearance, for a place beyond the lane)
      if (ge.le === undefined) ge.le = laneEnds && laneEnds.some((q) => boxDist(B, q.x, q.y) < K.STROKE_CLEAR + MIN_PIECE + 1 && hairHits(fe, q.h, grow(B, K.STROKE_CLEAR + 0.5))) ? 'lane end' : ''; if (ge.le) return ge.le;
      return true; };
    // (a grid place refused in this call is refused for the same reason, so with the same flags, at every tier up to
    // c.mt: where no tier lifts the reason, or the test refuses at the floor's too (tier 4's ends and tracks by a dot,
    // tier 2's hairlines), every tier; else the tiers where that test answers alike (an end's labelEnd: 0–1, 2–3; a
    // hairline: its own tier; a track by a dot: 0–3); a track name only until the floor's last resort gives it way
    // (c.my: marked there, it holds there only). A place whose leader no tier allows is marked so too. Not tested again)
    const freeC = (c, T) => { if (c.ms === stamp && T <= c.mt && (c.my === yieldTags || (!c.my && !c.mtag))) return false;
      if (fxNo(c, T, null)) return false; const ok = free(c.B, c.R, T, null, c); if (!ok) mark(c, holds(c, T), lastW.startsWith('tag')); return ok; };
    const mark = (c, mt, tag) => { c.ms = stamp; c.mt = mt; c.my = yieldTags; c.mtag = tag; };
    let lastW = '', lastR = false;   // (free0's last refusal, and whether the reserve box gave it)
    const holds = (c, T) => { const w = lastW; if (!TIER_W.test(w) || w.startsWith('tag')) return 9;
      if (w.startsWith('end')) { const X = c.R || c.B; const ge = gEnt(boxKey(X), !!c.R); if (ge.end[2] === undefined) ge.end[2] = gEnd(X, 4); return ge.end[2] ? 9 : T >= 2 ? 3 : 1; }
      if (w.startsWith('hair')) { const X = lastR ? c.R : c.B; const ge = gEnt(boxKey(X), lastR); if (ge.hair[2] === undefined) ge.hair[2] = gHair(X, 2); return ge.hair[2] ? 9 : T; }
      const ge = gEnt(boxKey(c.B), false); if (ge.tbd[1] === undefined) ge.tbd[1] = gTbd(c.B, 4); return ge.tbd[1] ? 9 : 3; };
    // (a place the paper's fixed geometry refuses: where free0 meets that refusal (fxAt: its first in free0's order,
    // kept on the place for the frame per tier and knock-out) before any test that could flag the place as lost to a
    // label or a value (the paper before this call's labels, this pass's labels), or only after tests whose flags this
    // call has already raised, free0 would refuse it and change nothing: not tested (the debug runs test every place))
    const fast = !dbg && !st.dbgP;
    // (both kept per place for the frame, and made only for a place an earlier call of place reached: one place reaches
    // first stops at its first refusal, as free0 does)
    const again = (c) => { if (c.v0 === undefined) c.v0 = stamp; return c.v0 !== stamp; };
    const fxNo = (c, T, ko) => { if (!fast) return false; const fx = c.fx || (c.fx = []); const k = 2 * T + (ko ? 1 : 0); let f = fx[k];
      if (f === undefined) { if (!again(c)) return false; f = fx[k] = fxAt(c.B, c.R, T, ko); }
      return fxSkip(f); };
    // (a flag is raised, or no test can raise it in this call: a label's only from this pass's labels (labB, labS), a
    // placed label's only from a text or leader of the labels laid out before this call, a value's or a chevron's from theirs)
    const sat = () => (labHit || !canLab) && (plHit || !xc.canPl) && (movHit || !xc.canMov);
    const fxSkip = (f) => f < FX_NONE && (f === 0 || (f < 4 ? movHit || !xc.canMov : sat()));
    // (a leader the paper's fixed geometry refuses at tier T from every aim (leaderProf, leaderDetail: kept for the
    // frame): no leader there at T, whatever the texts and the labels; where every flag the leader's and the box's
    // tests could raise is raised (sat), the place is not tested)
    const ldFix = (B, T) => { const k = boxKey(B); let gp = fc.lg.get(k); if (gp === undefined) { gp = leaderProf(O, B, d, p, leg); fc.lg.set(k, gp); }
      for (const m of gp) { if (m.fail) continue; leaderDetail(O, m, d, p, leg); if (m.con || m.rest || m.chord || m.needT > T) continue; return false; } return true; };
    const ldNo = (c, T) => { if (!fast || !sat()) return false; const lf = c.lf || (c.lf = []); let v = lf[T]; if (v === undefined) { if (!again(c)) return false; v = lf[T] = ldFix(c.B, T); } return v; };
    // (free0's fixed tests alone, in its order: 0 an end; 2, 3 the box's hub, loop or rim; 6 its dots' room, arcs,
    // connectors; 9 its hairlines; 10, 11, 14, 17 the same for the reserve box; 18 a track by its dot; 19 its own lane's
    // end. Between them stand the call's tests: 1 values and annotations; 4, 5, 7, 8 (12, 13, 15, 16 for the reserve)
    // the paper's texts, this pass's labels, the paper's leaders, this pass's leaders)
    const fxAt = (B, R, T, ko) => { const kB = boxKey(B), kR = R ? boxKey(R) : 0;
      { const ge = gEnt(R ? kR : kB, !!R); const c = T >= 4 ? 2 : T >= 2 ? 1 : 0; if (ge.end[c] === undefined) ge.end[c] = gEnd(R || B, T); if (ge.end[c]) return 0; }
      const one = (X, k, isR) => { const ge = gEnt(k, isR);
        if (ge.hub === undefined) ge.hub = p !== 'Mo' && boxDist(X, g.cx, g.cy) < O.hubR ? 'hub' : ''; if (ge.hub) return 2;
        if (ge.pre === undefined) ge.pre = gPre(X); if (ge.pre) return 3;
        const ki = ko ? 1 : 0; if (ge.mid[ki] === undefined) ge.mid[ki] = gMid(X, ko); if (ge.mid[ki]) return 6;
        const hc = T >= 2 ? 2 : T; if (ge.hair[hc] === undefined) ge.hair[hc] = gHair(X, T); if (ge.hair[hc]) return 9; return -1; };
      { const f = one(B, kB, false); if (f >= 0) return f; } if (R) { const f = one(R, kR, true); if (f >= 0) return f + 8; }
      const ge = gEnt(kB, false); const c = T >= 4 ? 1 : 0; if (ge.tbd[c] === undefined) ge.tbd[c] = gTbd(B, T); if (ge.tbd[c]) return 18;
      if (ge.le === undefined) ge.le = laneEnds && laneEnds.some((q) => boxDist(B, q.x, q.y) < K.STROKE_CLEAR + MIN_PIECE + 1 && hairHits(fe, q.h, grow(B, K.STROKE_CLEAR + 0.5))) ? 'lane end' : ''; if (ge.le) return 19;
      return FX_NONE; };
    const free = (B, R, T, ko, q) => { const w = free0(B, R, T, ko, q); lastW = w === true ? '' : w; if (w === 'placed label' || w === 'placed leader') plHit = true; else if (w === 'chevron' || w === 'value') movHit = true;
      if (st.dbgP && st.dbgP.p === p) st.dbgP.list.push([cur, Math.round((B[0] + B[2]) / 2), Math.round((B[1] + B[3]) / 2), w]); return w === true || note(w); };
    // a leader's profile over the paper's fixed geometry, kept for the frame (fc.lg), over the paper before this call's
    // labels, kept for the call (xc.lcp), then this pass's labels (leaderPick)
    const lastWhy = new Map(); const leadOf = (B, T, chordOk) => { const k = boxKey(B); let v = xc.lcp.get(k);
      if (v === undefined) { let gp = fc.lg.get(k); if (gp === undefined) { gp = leaderProf(O, B, d, p, leg); fc.lg.set(k, gp); } v = leaderOver(O, gp, d, p, leg); xc.lcp.set(k, v); }
      const h = {}; const ld = leaderPick(aimsAt(v, T, chordOk), labB, labS, h); if (h.lab) labHit = true; if (h.pl) plHit = true; if (h.mv) movHit = true; if (st.dbgP) lastWhy.set(`${T}:${k}`, h.why); leadTier = !!h.tier; return ld; };
    let leadTier = false;   // (leadOf's last: no leader there at this tier only for a tier's rule: a higher one may allow it)
    const begin = (name, T) => { cur = `${name}${T}`; };
    // (the places each kind tries, in order, and their tests that no label bears on: the same over every pass, kept)
    const ringAt = (sg, fl) => { const k = `r${sg}${fl}`; if (fc.pl[k]) return fc.pl[k]; const out = [];
      const a0 = Math.min(sh.hw, sh.hh) + KR + 2; const rmax = RING_MAX;
      // on the floor the box may stand up to 6 px off the track's radius, away from a sibling lane (the track still
      // runs through its lower or upper part)
      const offs = fl ? [0, ...[2, 4, 6].flatMap((q) => (leg === 'far' ? [q] : leg === 'near' ? [-q] : [q, -q]))] : [0];
      for (let a = a0; a <= rmax + sh.hw + sh.hh; a += 1) {
        const e = d.e + (sg * a) / d.r / RAD; let B0 = null;
        for (const q of offs) { const [x, y] = fe.pt(e, d.r + q); const B = boxAt(sh, x, y); const G = glyphBox(B); if (!B0) B0 = B;
          if (ownGap(G, d) > rmax || ownGap(nameBox(sh, x, y), d) > rmax) continue; if (!sunSideOk(fe, G, d)) continue;
          if (tr && !ringWithin(fe, d.r, tr.lo, tr.hi, B)) continue;
          out.push({ x, y, B, G, R: reserveBox(sh, rs, true, x, y), a, as: undefined }); }
        if (ownGap(glyphBox(B0), d) > rmax) break;
        if (tr && !ringWithin(fe, d.r, tr.lo, tr.hi, B0)) break;   // its lane ends: no further along it
      }
      return (fc.pl[k] = out); };
    const ring = (sg, T, ko) => { begin(`ring${sg > 0 ? '+' : '-'}${ko ? 'ko' : ''}`, T);
      const K0 = ko ? { p, r: d.r, e: d.e, day: d.day } : null;
      for (const c of ringAt(sg, T >= 4)) { if (fxNo(c, T, K0) || !free(c.B, c.R, T, K0, c)) continue;
        if (c.as === undefined) c.as = assocOf(c.G, p, dots) >= 0; if (!c.as) { note('assoc'); continue; }
        return { kind: 'ring', x: c.x, y: c.y, B: c.B, R: c.R, T, ko: !!ko, a: c.a, sg }; }
      return null; };
    const side = (phis, T) => { begin(`side${phis.length === SIDE_DIRS.length ? '' : phis.join(',')}`, T);
      for (const phi of phis) { const u = dir(phi); const sup = sh.hw * Math.abs(u[0]) + sh.hh * Math.abs(u[1]);
        for (let gap = KR + 3; gap <= SIDE_MAX; gap += 1) {
          const x = d.xy[0] + u[0] * (gap + sup), y = d.xy[1] + u[1] * (gap + sup); const B = boxAt(sh, x, y); const dd = boxDist(B, d.xy[0], d.xy[1]);
          if (dd > SIDE_MAX + 1e-9 || dd < KR + 3 - 1e-6) continue; const R = reserveBox(sh, rs, false, x, y, x - d.xy[0], y - d.xy[1]);
          if (!sunSideOk(fe, glyphBox(B), d) && !note('sun side')) continue;
          if (!free(B, R, T, null) || (assocOf(glyphBox(B), p, dots) < 0 && !note('assoc'))) continue;
          return { kind: 'side', x, y, B, R, T, phi }; } }
      return null; };
    // the leader places, every tier at once: LEAD_DIRS2 (every 7.5°: out, in, then the diagonals, behind first) at gaps
    // LEAD_MIN … LEAD_MAX4 every LEAD_STEP px, nearest first, on the dot's side of the Sun (leadSideOk) and LEAD_CLEAR4
    // off every other dot; a tier reads them to its own reach and dot clearance, so a place is tested once (its box per
    // tier where a tier changes the answer, its leader once: leaderProf). lim: no place at gap ≥ lim (a place already
    // found that near wins). (A row of places, one gap, is made when first reached and kept for the frame: fc.pl.)
    const LG = fc.pl.grid || (fc.pl.grid = { rows: [], U: LEAD_DIRS2.map((phi) => { const u = dir(phi); return [phi, u, sh.hw * Math.abs(u[0]) + sh.hh * Math.abs(u[1])]; }),
      // a dot more than SUN_SIDE east or west of the Sun but within CH_SUN px of it: its own side's places first
      s0: Math.abs(d.e) > SUN_SIDE && !d.day && !leadSide(d) ? Math.sign(d.e) : 0 });
    const leadRow = (i) => LG.rows[i] || (LG.rows[i] = (() => { const gap = LEAD_MIN + i * LEAD_STEP; const row = [];
      for (const [phi, u, sup] of LG.U) { const x = d.xy[0] + u[0] * (gap + sup), y = d.xy[1] + u[1] * (gap + sup); const B = boxAt(sh, x, y); const G = glyphBox(B);
        const L = boxDist(G, d.xy[0], d.xy[1]); if (L > LEAD_MAX4) continue;
        let clr = Infinity; for (const o of O.dots) if (o.p !== p) { const v = dotGap(G, o); if (v < clr) clr = v; } if (clr < LEAD_CLEAR4) continue;
        row.push({ x, y, B, R: reserveBox(sh, rs, false, x, y, x - d.xy[0], y - d.xy[1]), phi, gap, L, clr, sd: Math.sign(eOf(fe, x, y)), ok: leadSideOk(fe, x, y, d), ap: ownApart(O0, d, p, G, OB, 1) }); }
      return row; })());
    const lead = (T, lim) => { begin('lead', T); const reach = T >= 4 ? LEAD_MAX4 : T >= 2 ? LEAD_MAX2 : LEAD_MAX, clr = T >= 4 ? LEAD_CLEAR4 : LEAD_CLEAR; const s0 = LG.s0;
      for (const part of s0 ? [1, -1] : [0]) for (let i = 0; i < LEAD_ROWS; i++) { const gap = LEAD_MIN + i * LEAD_STEP; if (gap >= lim || gap > reach) break;
        for (const c of leadRow(i)) { if (!c.ok || c.ap || (part > 0 && c.sd === -s0) || (part < 0 && c.sd !== -s0)) continue; if (c.L > reach || c.clr < clr || !freeC(c, T) || ldNo(c, T)) continue;
          const ld = leadOf(c.B, T); if (!ld) { if (!leadTier) { mark(c, 9, false); c.my = false; } if (st.dbgP && st.dbgP.p === p) st.dbgP.list.push([cur, Math.round(c.x), Math.round(c.y), `leader ${lastWhy.get(`${T}:${boxKey(c.B)}`)}`]); note('leader'); continue; }
          return { kind: 'lead', x: c.x, y: c.y, B: c.B, R: c.R, T, ld, phi: c.phi }; } }
      return null; };
    // the last resort, where no place on the dot's side of the Sun is left at any tier: the leader places across it
    // (nearest first, tier 5's tests). placeAudit still reports such a label (its leader carries the name past the Sun):
    // a label is never dropped, and the frame says what it broke
    const leadX = (T) => { begin('leadX', T);
      for (let i = 0; i < LEAD_ROWS; i++) for (const c of leadRow(i)) { if (c.ok || c.ap || c.clr < LEAD_CLEAR4 || !freeC(c, T) || ldNo(c, T)) continue; const ld = leadOf(c.B, T); if (!ld) { if (!leadTier) { mark(c, 9, false); c.my = false; } note('leader'); continue; }
        return { kind: 'lead', x: c.x, y: c.y, B: c.B, R: c.R, T, ld, phi: c.phi, across: true, last: true }; }
      return null; };
    // past the last resort (a label is never dropped): the leader places on the dot's side that only ownApart (on or
    // beside its own track past its own end tick) or chordy (a leader along its own track) refuse, tier 5's other
    // tests, first as they are, then where a track name gives way. placeAudit reports such a label, as it does one
    // across the Sun, and build() counts it as one
    const leadZ = (T) => { begin('leadZ', T);
      for (let i = 0; i < LEAD_ROWS; i++) for (const c of leadRow(i)) { if (!c.ok || c.clr < LEAD_CLEAR4 || !free(c.B, c.R, T, null, c)) continue;
        const ld = leadOf(c.B, T, true); if (!ld) { note('leader'); continue; } return { kind: 'lead', x: c.x, y: c.y, B: c.B, R: c.R, T, ld, phi: c.phi, last: true }; }
      return null; };
    const laneEnd = (T) => { begin('end', T); if (!INNER.has(p)) return null;
      // (the label as drawn and, where a mark comes within RESERVE_D, the box with it: both keep the lane end's rule,
      // and, as every label without a leader, the glyphs and the name alone stand within RING_MAX of the dot (a capsule:
      // its nearest point), on its side of the Sun, nearer that dot than any other dot or the ☉ by ASSOC px: the lane is
      // the leader, but a label is still read as the nearest dot's)
      const fit = (G, N, ee) => { const f = laneEndFit(O0, p, G, ee); return f.dc <= LANE_END && f.margin >= ASSOC && ownGap(G, d) <= RING_MAX && ownGap(N, d) <= RING_MAX && sunSideOk(fe, G, d) && assocOf(G, p, dots, true) >= 0; };
      const cs = fc.pl.end || (fc.pl.end = laneEndCands(O0, p, sh, d, RING_MAX, sense).map((c) => { const B = boxAt(sh, c.x, c.y); return { ...c, B, R: reserveBox(sh, rs, true, c.x, c.y), ok: undefined }; }));
      for (const c of cs) { const { B, R } = c; if (fxNo(c, T, null) || !free(B, R, T, null, c)) continue;
        if (c.ok === undefined) c.ok = fit(glyphBox(B), nameBox(sh, c.x, c.y), c.ee) && !(R && !fit(glyphBox(R), nameBox(rs, c.x, c.y), c.ee)); if (!c.ok) { note('assoc'); continue; } return { kind: 'end', x: c.x, y: c.y, B, R, T, dc: c.dc, ee: c.ee }; }
      return null; };
    // Budha / Śukra (tier 2 after the fine leaders, and on the floor): in the ring of paper just inside the near lane or
    // just outside the far lane, centred between that lane and the next track, at the dot's e ± SLOT_MAX px of arc
    // (nearest first), on a leader: a dot in the middle of a short lane, boxed in by bands above and below, has no other
    // place near it (the leader may pass under its own other lane's band: leaderOf)
    const slot = (T) => { begin('slot', T); if (!INNER.has(p)) return null;
      const rf = laneR(g, p, 'far'), rn = laneR(g, p, 'near'); const rings = [...FULL.map((q) => laneR(g, q)), ...[...INNER].flatMap((q) => [laneR(g, q, 'far'), laneR(g, q, 'near')])];
      const lo = Math.max(...rings.filter((r) => r < rn - 0.01)), hi = Math.min(...rings.filter((r) => r > rf + 0.01), O0.rimIn);
      for (const [a, z] of [[lo, rn], [rf, hi]]) { if (!isFinite(a) || !isFinite(z) || z - a < 2 * sh.hh) continue; const mid = (a + z) / 2;
        for (let u = 0; u <= SLOT_MAX; u += 1) for (const sg of [1, -1]) { if (!u && sg < 0) continue;
          const [x, y] = fe.pt(d.e + (sg * u) / mid / RAD, mid); if (!leadSideOk(fe, x, y, d)) continue; const B = boxAt(sh, x, y); if (ownApart(O0, d, p, glyphBox(B), OB, 1)) continue; const R = reserveBox(sh, rs, false, x, y, x - d.xy[0], y - d.xy[1]);
          { const G = glyphBox(B); if (O.dots.some((o) => o.p !== p && dotGap(G, o) < (T >= 4 ? LEAD_CLEAR4 : LEAD_CLEAR))) { note('near dot'); continue; } } if (!free(B, R, T, null)) continue;
          const ld = leadOf(B, T); if (!ld) { note('leader'); continue; }
          return { kind: 'lead', x, y, B, R, T, ld, slot: true }; } }
      return null; };
    // tier 5's very last (build's alternative layouts, S.scanOk, or where no place was lost to a label): a square lattice
    // round the dot, every SCAN_STEP px, its glyph box LEAD_MIN … LEAD_MAX4 px from the dot, on the dot's side of the Sun
    // (leadSide), nearest first; where it finds none, the lattice shifted by half a step (the centres of its cells). The
    // ray grids above step 15° and 7.5° from the dot and can miss a narrow gap between other labels that a leader still
    // reaches; the tests are the same (free, leaderOf at tier 5)
    const scan = (T) => { begin('scan', T); for (const ph of [0, 1]) { const c = scanIn(T, ph); if (c) return c; } return null; };
    // (a place's own verdict hangs on the dot, the label's shape and the paper's rings and dots alone: the same in every
    // layout build tries, kept for the frame (st.scanC), each place judged when first reached)
    const scanIn = (T, ph) => { const sk = `${p}|${sh.hw}|${sh.hh}|${d.xy[0]}|${d.xy[1]}|${ph}`;
      const sc = fc.pl[`scan${ph}`] || (fc.pl[`scan${ph}`] = (st.scanC && st.scanC.get(sk)) || (() => { const lat = scanLattice(sh.hw, sh.hh, ph);
        // (a ring that runs through the middle of a box blocks it: an asta / vakra band, the ☉ or a capsule within the
        // box's lesser half extent (+ its half width and the clearance) of the box's centre radius at the centre's e, or
        // another graha's lane; blockedGeo would refuse the box for it)
        const mh = Math.min(sh.hw, sh.hh); const rings = O0.arcs.map((a) => ({ r: a.r, m: mh + a.w + CLR, lo: a.lo + 1e-6, hi: a.hi - 1e-6 })).concat(O0.hair.filter((h) => h.lane && h.p !== p).map((h) => ({ r: h.r, m: mh, lo: h.lo + 1e-6, hi: h.hi - 1e-6 })));
        const v = { lat, cls: new Int8Array(lat.n), B: new Array(lat.n), rings, sd: leadSide(d) }; if (st.scanC) st.scanC.set(sk, v); return v; })());
      const { lat, cls, rings, sd } = sc; const n = lat.n; const [dx, dy] = d.xy;
      const tng = (vx, vy) => Math.abs(vx * (dx - g.cx) + vy * (dy - g.cy)) / (Math.hypot(vx, vy) * d.r) < SIN20;
      // (a place: 1 free of these tests, on the dot's side of the Sun (leadSideOk), 3 not)
      // (boxAt, glyphBox and boxDist written out: no box is made for a place refused)
      const bd = (g0, g1, g2, g3, px, py) => { const u = Math.max(g0 - px, 0, px - g2), v = Math.max(g1 - py, 0, py - g3); return Math.sqrt(u * u + v * v); };
      const judge = (i) => { const x = dx + lat.ox[i], y = dy + lat.oy[i]; const rr = Math.hypot(x - g.cx, y - g.cy); if (rr < g.hubR + sh.hh || rr > O0.rimIn - sh.hh) return 3;
        let e = null; if (sd) { e = eOf(fe, x, y); if (sd > 0 ? e < 0 : e > 0) return 3; }
        for (const q of rings) if (Math.abs(q.r - rr) < q.m) { if (e === null) e = eOf(fe, x, y); if (inE(e, q.lo, q.hi)) return 3; }
        const b0 = x - sh.hw, b1 = y - sh.hh, b2 = x + sh.hw, b3 = y + sh.hh; const g0 = b0 + K.SEL_PAD, g1 = b1 + 1, g2 = b2 - K.SEL_PAD, g3 = b3 - 1;
        const L = bd(g0, g1, g2, g3, dx, dy); if (L < LEAD_MIN || L > LEAD_MAX4) return 3;
        for (const o of O.dots) if (o.p !== p && bd(g0, g1, g2, g3, o.xy[0], o.xy[1]) < LEAD_CLEAR4) return 3;
        if (ownApart(O0, d, p, [g0, g1, g2, g3], OB, 1)) return 3;
        // (both of leaderAims's aims, to the box's nearest point and to its centre, leave within 20° of the track: no leader)
        if (tng(Math.max(b0, Math.min(dx, b2)) - dx, Math.max(b1, Math.min(dy, b3)) - dy) && tng(x - dx, y - dy)) return 3;
        // (free's first test, an asta / vakra end within labelEnd of the box, or of its reserve: refused there, and so here)
        { const X = rs ? reserveBox(sh, rs, false, x, y, x - dx, y - dy) : null; const x0 = X ? X[0] : b0, y0 = X ? X[1] : b1, x1 = X ? X[2] : b2, y1 = X ? X[3] : b3;
          for (const en of xc.en) { const ex = en[0], ey = en[1]; if (ex < x0 - 10 || ex > x1 + 10 || ey < y0 - 10 || ey > y1 + 10) continue; if (bd(x0, y0, x1, y1, ex, ey) < labelEnd(en[2], T)) return 3; } }
        sc.B[i] = [b0, b1, b2, b3]; return 1; };
      const at = (i) => cls[i] || (cls[i] = judge(i));
      const FX = fc.pl[`scanF${ph}|${T}`] || (fc.pl[`scanF${ph}|${T}`] = new Int8Array(n).fill(-1));   // (fxNo's verdict per place)
      const LF = fc.pl[`scanL${ph}|${T}`] || (fc.pl[`scanL${ph}|${T}`] = new Int8Array(n).fill(-1));   // (ldFix's)
      const V0 = fc.pl[`scanV${ph}|${T}`] || (fc.pl[`scanV${ph}|${T}`] = new Int32Array(n));   // (again's: the first call that reached it)
      for (let i = 0; i < n; i++) { if (at(i) !== 1) continue;
        const B = sc.B[i]; const x = dx + lat.ox[i], y = dy + lat.oy[i]; const R = reserveBox(sh, rs, false, x, y, x - dx, y - dy);
        if (fast) { if (!V0[i]) V0[i] = stamp; if (V0[i] !== stamp) { let f = FX[i]; if (f < 0) f = FX[i] = fxAt(B, R, T, null); if (fxSkip(f)) continue; } }
        if (!free(B, R, T, null)) continue;
        if (fast && V0[i] !== stamp && sat()) { let l = LF[i]; if (l < 0) l = LF[i] = ldFix(B, T) ? 1 : 0; if (l) continue; }
        const ld = leadOf(B, T);
        if (!ld) { if (st.dbgP && st.dbgP.p === p) st.dbgP.list.push([cur, Math.round(x), Math.round(y), `leader ${lastWhy.get(`${T}:${boxKey(B)}`)}`]); note('leader'); continue; }
        return { kind: 'lead', x, y, B: B.slice(), R, T, ld, scan: true }; }
      return null; };
    const shorter = (a, b) => (!a ? b : !b ? a : ownGap(glyphBox(b.B), d) < ownGap(glyphBox(a.B), d) ? b : a);
    const kinds = p === 'Mo'
      ? [(T) => side([180, 135, -135], T), (T) => ring(-sense, T), (T) => ring(sense, T), (T) => side([0, 45, -45], T), (T) => ring(-sense, T, true), (T) => ring(sense, T, true), lead]
      : [(T) => ring(-sense, T), (T) => ring(sense, T), (T) => side(SIDE_DIRS, T), (T) => ring(-sense, T, true), (T) => ring(sense, T, true), ...(d.day ? [laneEnd, lead] : [lead, laneEnd])];   // a birth-day capsule (a range, no instant): its lane's end before a leader from one point of it
    const got = (c) => (c.T > cap ? null : { ...c, sh, labHit });
    for (const k of kinds) for (const T of [0, 1]) { const c = k(T); if (c) return got(c); }
    if (cap < 2) return null; for (const k of kinds) { const c = k(2); if (c) return got(c); }
    { const c = slot(2); if (c) return got(c); }   // then the paper beside its lanes
    if (cap < 4) return null; for (const k of [(T) => ring(-sense, T, true), (T) => ring(sense, T, true)]) { const c = k(4); if (c) return got(c); }   // tier 4, the floor: first on its own track a little off its radius (it may knock out its own arc)
    { const s = slot(4); const c = shorter(s, lead(4, s && !d.pts ? ownGap(glyphBox(s.B), d) : undefined)); if (c) return got(c); }   // then the paper beside its lanes or a longer leader (the shorter), half the clearances, outside the rim
    yieldTags = true;   // and last, both again where a track name gives way to the label (only a name is given up)
    for (const k of [(T) => ring(-sense, T, true), (T) => ring(sense, T, true), (T) => lead(T)]) { const c = k(4); if (c) { yieldTags = false; return got(c); } }
    if (cap < 5) return null;
    // tier 5, the floor's last: a leader up to LEAD_MAX4 that may pass under other grahas' bands however long it is
    // (still at ≥ 40° and SIB_X_END px from each band's ends: sibCross), for a dot ringed by other grahas' bands
    // (the polar scan: in build's alternatives, or at once where no place was lost to another label, which build's
    // first alternative, the label laid out before every other, would give back)
    // (the scan covers the fine rays' places and more, nearest first: where it runs, they are not searched. In the first
    // layout a label that lost a place to a label laid out before this call stops here: build lays it out first next)
    { const c = lead(5) || (S.scanOk || !(labHit || plHit) ? scan(5) : null); yieldTags = false; if (c) return got(c); }
    lostToCall = labHit; lostToLabel = labHit || plHit; lostToMov = movHit;
    // where no place is left on the dot's side, before the last resort: its lane's end at the floor's clearances (tier 4:
    // another graha's end half its labelEnd), first as it is, then where a track name gives way (a dot by the end of a
    // short lane, boxed in by its own end ticks, its other lane's band and the Candra hub, has no leader out on its
    // side: the lane is the leader)
    if (leadSide(d)) { const c = laneEnd(4) || ((yieldTags = true), laneEnd(4)); yieldTags = false; if (c) return got(c); }
    { const c = leadSide(d) ? leadX(5) : null; if (c) return got(c); }
    { const c = leadZ(5) || ((yieldTags = true), leadZ(5)); yieldTags = false; if (c) return got(c); }
    return null;
  };
  const ids = (st.dbgOrder || LBL_ORDER).filter((p) => dots[p] && only.includes(p));
  const nb = O.boxes.length, ns = O.segs.length;
  // a retry stops as soon as it cannot beat the pass in hand (its score only grows as labels are placed)
  const capOf = (sc, bound) => { if (!bound || sc[0] < bound[0]) return 9; for (const T of [5, 4, 2, 1, 0]) if (lexLess([sc[0], sc[1] + Math.max(0, T - 3), sc[2] + T], bound)) return T; return -1; };
  // a label that finds no place with none of this call's labels before it, or that lost no place to one of them, has
  // none in any order (a label only takes room): no retry is for it
  const alone = new Set();
  const pass = (ord, bound) => { const got = {}, failed = []; const sc = [0, 0, 0]; let cut = false;
    for (const p of ord) { const cap = capOf(sc, bound); lostToCall = lostToLabel = lostToMov = true; const c = place(p, cap); if (!c) { failed.push(p); if (cap === 9) lostBy[p] = { lab: lostToLabel, mov: lostToMov }; if (cap === 9 && (!Object.keys(got).length || !lostToCall)) alone.add(p); } else if (c.last && cap === 9) lostBy[p] = { lab: lostToLabel, mov: lostToMov }; sc[0] = failed.length; if (c) { sc[1] += Math.max(0, c.T - 3) + (c.last ? 3 : 0); sc[2] += c.T; }
      if (bound && !lexLess(sc, bound)) { cut = true; break; } if (!c) continue; got[p] = c; const bx = grow(c.R ? union(c.B, c.R) : c.B, 1); bx.lab = true; O.boxes.push(bx); O.labs.push(c.B); if (c.ld) { const sg = c.ld.seg.slice(); sg.lab = true; O.segs.push(sg); } }
    O.boxes.length = nb; O.segs.length = ns; O.labs.length = 0; return { got, failed, order: ord, cut }; };
  // a label left without a place goes first on a retry; one that then loses its place goes last on the next
  // a pass is worse with more labels unplaced, then more on the floor tier (4), then a higher sum of tiers
  const score = (r) => [r.failed.length, Object.values(r.got).reduce((a, c) => a + Math.max(0, c.T - 3) + (c.last ? 3 : 0), 0), Object.values(r.got).reduce((a, c) => a + c.T, 0)];
  const better = (a, b) => lexLess(score(a), score(b));
  // on a retry the labels left without a place (or on the floor tier where another label's box or leader stood in
  // the way of a better place: else the order cannot help) go first; a third pass only while a label has no place
  let pick = null; let order = ids; const first = [];
  for (let tries = 0; tries < 3; tries++) { const r = pass(order, pick && score(pick)); if (r.cut) break; if (!pick || better(r, pick)) pick = r; const bad = r.failed.filter((p) => !alone.has(p)).concat(Object.keys(r.got).filter((p) => r.got[p].T >= 4 && r.got[p].labHit)); if (!bad.length || (tries === 1 && !r.failed.length)) break;
    for (const p of bad) if (!first.includes(p)) first.push(p);
    const next = first.concat(ids.filter((p) => !first.includes(p))); if (next.join() === order.join()) break; order = next; }
  // still a label without a place: every order of it and its two nearest neighbours (by dot) goes first, in turn
  const f = pick.failed.find((p) => !alone.has(p));
  if (f) { const nb = ids.filter((p) => p !== f).sort((a, b) => Math.hypot(dots[a].xy[0] - dots[f].xy[0], dots[a].xy[1] - dots[f].xy[1]) - Math.hypot(dots[b].xy[0] - dots[f].xy[0], dots[b].xy[1] - dots[f].xy[1])).slice(0, 2);
    const N = [f, ...nb]; const perms = [...new Set([[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((ix) => ix.filter((i) => i < N.length).map((i) => N[i]).join()))].map((k) => k.split(','));
    for (const pm of perms) { const r = pass(pm.concat(ids.filter((p) => !pm.includes(p))), score(pick)); if (!r.cut && better(r, pick)) pick = r; if (!pick.failed.length || alone.has(f)) break; } }
  for (const p of pick.failed) { S.fails.push(`no place for the ${p} label`); (S.lost || (S.lost = {}))[p] = lostBy[p] || { lab: true, mov: true }; }   // (S.lost: what build's alternatives can move for it)
  for (const [p, c] of Object.entries(pick.got)) if (c.last) { (S.last || (S.last = [])).push(p); (S.lost || (S.lost = {}))[p] = lostBy[p] || { lab: true, mov: true }; }   // (build: as good as unplaced while an alternative may still give it its side)
  for (const p of pick.order) {
    const best = pick.got[p]; if (!best) continue; const r = V.rows[p]; const mk = marks(p, r); const sh = best.sh; const d = dots[p];
    const key = `lab:${p}`; const fr = itemFresh(S, key, best.x - d.xy[0], best.y - d.xy[1]);
    const x0 = best.x - sh.W / 2, base = best.y + (sh.T - sh.Bm) / 2;
    const t = S.text('text', x0, base, [[LB.graha(p), F.lab]], `gk rv${fr}`, { id: p, title: spoken(p, r), lang: LB.hi ? LB.lang : undefined, data: { id: p, e: keyE(p, r), c: keyC(r), r: keyR(p, r), leg: r.leg || '', item: key } });
    if (mk) S.text('text', x0 + sh.wm + sh.gap, base - rise(12), markRuns(p, mk), `gk-mk rv${fr}`, { data: { id: p, item: key } });
    if (p === fz) { const b = best.B; S.rect('fill', b[0], b[1], b[2] - b[0], b[3] - b[1], `pill${fr}`, 3, ` data-id="${p}" data-item="${key}"`); S.ink.push(b); }
    if (best.ld) { S.line('ink', best.ld.seg[0], best.ld.seg[1], `ld rv${fr}`, ` data-id="${p}" data-leader="1" data-item="${key}"`); best.ld.seg.labOf = p; O.segs.push(best.ld.seg); S.count('leaders'); }
    { const bx = grow(best.R ? union(best.B, best.R) : best.B, 1); bx.labOf = p; O.boxes.push(bx); }
    L[p] = { t, B: best.B, G: glyphBox(best.B), leader: !!best.ld, kind: best.kind, tier: best.T, ld: best.ld, ko: !!best.ko, r: d.r, ee: best.ee, across: !!best.across }; (O.labG || (O.labG = {}))[p] = L[p].G; S.count('labels');
  }
  return L;
}


/* ---------------------------------------------------------------------------------------------
   Checks (fail closed) and the rule line
   --------------------------------------------------------------------------------------------- */
const STN = {}; for (const e of SLOW.events) if (e.kind === 'station') (STN[e.body] || (STN[e.body] = [])).push(e.jdUt);
const KIND_EN = { asta: 'combustion', vakra: 'retrograde' };
/** The state's engine chart, by name (the checks' words). */
const CH_NAME = { ref: 'CHART1', c2: 'CHART2', polar: 'the polar chart (data/state-polar.js)', unknown: 'the unknown-time chart (data/state-unknown.js)' }[K.state.key];
/** Unknown time: the birth day's e at its start and end = the engine's own day arcs (unknownTime.arcs, λ − λ☉), and
    the stations inside the day = the engine's; C and R come from the oracle spans (the engine marks them
    indeterminate). */
function checkDay() {
  const A = c.unknownTime.arcs; const bad = [], human = []; let n = 0, m = 0, nCy = 0, nTwo = 0;
  for (const p of PLANETS) { if (p === 'Su') continue; const u = D.birth.rows[p]; n++;
    const err = Math.max(Math.abs(sdiff(u.e0, sdiff(A[p].startLon, A.Su.startLon))), Math.abs(sdiff(u.e1, sdiff(A[p].endLon, A.Su.endLon)))); m = Math.max(m, err);
    if (err > 1e-6) { bad.push(`${p} e at the day's ends`); human.push(`${GR[p].en}'s distance from the Sun at the start or end of the birth day differs from the chart's day arc`); }
    const ours = (D.birth.events[p] || []).filter((x) => x.kind === 'vakri' || x.kind === 'margi').length;
    if (CYC.includes(p) && (A[p].stations || []).length !== ours) { bad.push(`${p} stations in the day`); human.push(`${GR[p].en}'s stations in the birth day differ from the chart's`); }
    if (CYC.includes(p)) { // the cycles drawn cover the whole day: the one in force at its start, and the next where the day holds its conjunction (e crosses 0 in the engine's day arc)
      const cy = D.birth.cycles[p], nx = D.birth.next && D.birth.next[p]; const ea = sdiff(A[p].startLon, A.Su.startLon), eb = sdiff(A[p].endLon, A.Su.endLon); const conj = Math.abs(ea) < 90 && Math.sign(ea) !== Math.sign(eb); nCy++;
      const ok = cy.start <= DAY[0] && (nx ? nx.jdUt > DAY[0] && nx.jdUt < DAY[1] && Math.abs(cy.end - nx.jdUt) < 1e-9 && nx.cycle.start === cy.end && nx.cycle.end >= DAY[1] : cy.end >= DAY[1]);
      if (!ok || conj !== !!nx) { bad.push(`${p} cycles over the day`); human.push(`${GR[p].en}'s cycle${nx ? 's do' : ' does'} not cover the birth day${conj !== !!nx ? ' (the chart’s day arc and the cycle change disagree)' : ''}`); } else if (nx) nTwo++; } }
  const ck = K.rule.check('Day = engine', !bad.length, bad.length ? `Birth day rows differ from ${CH_NAME}: ${bad.join(', ')}`
    : `The birth day's e at its start and end = ${CH_NAME} unknownTime.arcs (λ − λ☉) for ${n} grahas (≤ ${m.toExponential(1)}°); stations inside the day = the chart's; the ${nCy} cycles drawn cover the whole day${nTwo ? ` (${nTwo} with a conjunction inside it, where the chart's day arc crosses e = 0: both cycles)` : ''}. C and R through the day are the oracle's spans: the engine marks them indeterminate (the birth time is unknown)`);
  ck.human = human.length ? `${human.join('; ')}.` : ''; return ck;
}
function checkCR(V) {
  if (!TK) return checkDay();
  const bad = [], human = [];
  for (const p of PLANETS) {
    const r = D.birth.rows[p]; const cb = c.dignity.combustion[p]; const b = c.bodies[p]; const en = GR[p].en;
    if (!!r.combust !== !!(cb && cb.combust)) { bad.push(`${p} C`); human.push(`${en} ${cb && cb.combust ? 'is' : 'is not'} combust in the chart but the dial data says otherwise`); }
    if (!!r.retro !== !!b.retrograde) { bad.push(`${p} R`); human.push(`${en}'s retrograde state differs from the chart`); }
    if (Math.abs(sdiff(r.lon, b.lon)) > 1e-6) { bad.push(`${p} λ`); human.push(`${en}'s longitude differs from the chart`); }
    if (cb && (Math.abs(Math.abs(r.e) - cb.distanceDeg) > 1e-6 || (r.orb ?? null) !== (cb.orbDeg ?? null))) { bad.push(`${p} |e| or orb`); human.push(`${en}'s distance from the Sun or orb differs from the chart`); }
  }
  const ck = K.rule.check('C/R = engine', !bad.length, bad.length ? `Birth rows differ from ${CH_NAME}: ${bad.join(', ')}`
    : `At birth C, R, λ, |e| and the orb of the 9 grahas = ${CH_NAME} (λ and |e| ≤ 1e-6°)${V.mode === 'instant' ? '; at the instant C, R and the orb come from the oracle spans (the generator holds them to the oracle at 3000 instants)' : ''}`);
  ck.human = human.length ? `${human.join('; ')}.` : ''; return ck;
}
function checkSpans(V) {
  const bad = [], human = []; let nSt = 0, maxSt = 0, nEnd = 0, nArc = 0; const t = D.birth.jdUt;
  const say = (tech, words) => { bad.push(tech); if (human.length < 3) human.push(words); };
  if (TK) for (const p of CYC) { const cy = D.birth.cycles[p]; const inA = (k) => cy.arcs.some((a) => a.kind === k && a.t0 <= t && t < a.t1);
    if (inA('asta') !== !!c.dignity.combustion[p].combust) say(`${p} asta at birth`, `${GR[p].en}'s combustion arc does not hold the chart's state at birth`);
    if (inA('vakra') !== !!c.bodies[p].retrograde) say(`${p} vakra at birth`, `${GR[p].en}'s retrograde arc does not hold the chart's state at birth`); }
  const list = CYC.map((p) => [p, D.birth.cycles[p], true]); if (!TK && D.birth.next) for (const p of CYC) if (D.birth.next[p]) list.push([p, D.birth.next[p].cycle, true]);
  if (V.mode === 'instant' && !V.outside) for (const p of CYC) list.push([p, V.cycles[p], false]);
  for (const [p, cy, birth] of list) {
    if (!cy) { say(`${p}: no cycle at the instant`, `${GR[p].en} has no cycle at this instant`); continue; } const ev = Object.fromEntries(cy.events.map((x) => [x.id, x]));
    const stationAt = (tt) => cy.events.some((x) => (x.kind === 'vakri' || x.kind === 'margi') && Math.abs(x.jdUt - tt) < 1e-6);
    for (const a of cy.arcs) {
      nArc++;
      for (const [tt, e, id] of [[a.t0, a.e0, a.ev0], [a.t1, a.e1, a.ev1]]) { const x = ev[id];
        if (!x || Math.abs(x.jdUt - tt) > 1e-9 || Math.abs(sdiff(x.e, e)) > 1e-9) say(`${p} ${a.kind} end ≠ its ${x ? `${(EV[x.kind] || [x.kind])[0]} event` : 'event (missing)'}`,
          `${GR[p].en}'s ${KIND_EN[a.kind]} arc does not end on its ${x ? (EV[x.kind] || [x.kind])[0] : 'event'}${x ? ` (${J.absDm(Math.abs(sdiff(x.e, e)))} off)` : ''}`); }
      if (Math.abs(sdiff(a.e0 + a.sweep, a.e1)) > 1e-9) say(`${p} ${a.kind} sweep`, `${GR[p].en}'s ${KIND_EN[a.kind]} arc has the wrong length`);
      if (a.kind === 'asta') for (const [cl, e, tt] of [[a.clip0, a.e0, a.t0], [a.clip1, a.e1, a.t1]]) { if (cl) continue; nEnd++; const o = D.orbs[p];
        if (Math.min(Math.abs(Math.abs(e) - o.direct), Math.abs(Math.abs(e) - o.retrograde)) > 1e-6 && !stationAt(tt)) say(`${p} asta end |e| ≠ orb`, `${GR[p].en}'s combustion arc does not end at its orb`); }
      if (a.kind === 'vakra' && STN[p]) for (const tt of [a.t0, a.t1]) { if (tt < SLOW.startJdUt + 2 || tt > SLOW.endJdUt - 2) continue; nSt++;
        const dS = Math.min(...STN[p].map((s) => Math.abs(s - tt))) * 86400; maxSt = Math.max(maxSt, dS); if (dS > 1) say(`${p} station ${dS.toFixed(1)} s from slow.js`, `${GR[p].en}'s station is ${dS >= 60 ? `${Math.round(dS / 60)} min` : `${dS.toFixed(1)} s`} from the transit ledger's`); }
    }
    if (!birth) { // the cycle's arcs = the window's spans clipped to the cycle (both restricted to the window ± 1 d)
      const A = Math.max(cy.start, W0 - 1), Z = Math.min(cy.end, W1 + 1); const clip = (x, y) => [Math.max(x, A), Math.min(y, Z)];
      for (const kind of ['asta', 'vakra']) { if (kind === 'asta' && KALAMSHA) continue;
        const sp = (D.spans[p][kind] || []).map(([x, y]) => clip(x, y)).filter(([x, y]) => y > x);
        const ar = cy.arcs.filter((a) => a.kind === kind).map((a) => clip(a.t0, a.t1)).filter(([x, y]) => y > x);
        if (sp.length !== ar.length || sp.some(([x, y], i) => Math.abs(x - ar[i][0]) > 1e-9 || Math.abs(y - ar[i][1]) > 1e-9)) say(`${p} ${kind} arcs ≠ spans`, `${GR[p].en}'s ${KIND_EN[kind]} arcs differ from its spans`); }
    }
  }
  const ck = K.rule.check('asta and vakra spans = oracle; at birth = engine', !bad.length, bad.length ? `Spans: ${bad.slice(0, 6).join('; ')}`
    : `${TK ? `Birth: span containment gives ${CH_NAME}'s C and R for ${CYC.length} grahas; ` : 'Birth day: the cycles in force at its start; '}${nArc} arc${nArc === 1 ? ' ends on its event' : 's end on their events'}; ${nEnd} asta end${nEnd === 1 ? '' : 's'} at |e| = orb (≤ 1e-6°); ${nSt} vakra end${nSt === 1 ? '' : 's'} = slow.js stations (≤ ${maxSt.toFixed(2)} s)${V.mode === 'instant' && !V.outside ? '; the shown cycles = the window spans' : ''}`);
  ck.human = human.length ? `${human.join('; ')}${bad.length > human.length ? ` (and ${bad.length - human.length} more)` : ''}.` : ''; return ck;
}
function checkOracle() { const m = D.meta; const n = m.checks.length, ok = m.checks.filter((x) => x.ok).length; const fails = m.checks.filter((x) => !x.ok).map((x) => x.name);
  const ck = K.rule.check(`Oracle ${ok}/${n}`, m.ok && ok === n, `tools/gen_10-suryantara-dial.py cross-checks (Swiss Ephemeris via the oracle, against ${CH_NAME} and its slow series): ${fails.join('; ') || 'all pass'}`);
  ck.human = fails.length ? `${fails.length} of the generator's cross-checks against the chart failed.` : ''; return ck; }
function checks(V) {
  const key = `${V.mode}|${V.outside ? 'out' : CYC.map((p) => (V.cycles[p] ? V.cycles[p].start : '-')).join(',')}`; if (st.ck.has(key)) return st.ck.get(key);
  const out = [checkCR(V), checkSpans(V), checkOracle()]; st.ck.set(key, out); return out;
}
/** The rule line (§1.9) at a compaction level: 0 everything; 1 the checks fold into "n checks"; 2 the source keeps its
    documents and sections only; 3 the three orb tags merge into one; 4 that and the position basis into one; 5 the
    rule's name shortens to "Elongation" (the card's title and subtitle say the rest); 6 the one tag shows the orb
    measure only (the variants and the basis in its title). The source is never dropped (a rule names its source;
    chromeAudit asserts it is drawn whole). */
const SRC = ['combustion astro-core §7.2 · stations transits §3', 'astro-core §7.2 · transits §3'];
/** The ayanāṃśa and the node type the data was computed with (D.basis; the generator holds the nodes to the chart's
    core.nodes.type and measures the other type's distance). */
const AYAN = String(D.basis.ayanamsa || '?').toLowerCase().replace(/^./, (x) => x.toUpperCase()); const NB = D.birth.nodes;
function rule(cks, level) {
  const o = D.orbs; const orbs = CYC.map((p) => `${p} ${o[p].direct}${o[p].retrograde !== o[p].direct ? `/${o[p].retrograde}` : ''}`).join(' · ');
  const basis = `positions.topocentric = ${D.basis.topocentric}: ${D.basis.topocentric ? 'topocentric' : 'geocentric'} apparent sidereal longitudes (ayanāṃśa ${AYAN}, ${(c.settings.core.ayanamsa || {}).display || '?'})`;
  const T1 = { t: `orb in ${D.basis.measure}`, title: `${KALAMSHA ? 'combustion.measure = kalamsha [variant]: the Sūrya Siddhānta / Burgess measure, distance in oblique ascension (kālāṃśa, time-degrees); not drawn in longitude' : 'combustion.measure = longitude [convention: the default, after mainstream software practice (astro-core §7.2); the classical Sūrya Siddhānta / Burgess measure is kālāṃśa, time-degrees in oblique ascension, not used here]'}: the orb is compared with |e| = |λ − λ☉|; orbs (direct/retrograde) ${orbs}; useRetrogradeOrbs ${D.basis.useRetrogradeOrbs}; saturnOrb ${o.Sa.direct}; combust iff |e| < orb (strict); greatest elongation here is ${GE_NOTE}` };
  const T2 = { t: D.basis.useRetrogradeOrbs ? 'vakrī orbs' : 'one orb', title: D.basis.useRetrogradeOrbs ? `useRetrogradeOrbs: a retrograde graha takes its retrograde orb (Me ${o.Me.retrograde}°, Ve ${o.Ve.retrograde}°)` : 'useRetrogradeOrbs off: the direct orb always' };
  const T3 = { t: `Sa orb ${o.Sa.direct}°`, title: `combustion.saturnOrb = ${o.Sa.direct}° (15° or 16° is a setting: the reading is disputed, astro-core §7.2)` };
  const T4 = { t: D.basis.topocentric ? 'topocentric' : 'geocentric', title: basis };
  const T5 = { t: `${NB.type} nodes`, title: `nodes.type = ${NB.type}: Rāhu and Ketu (their pins, the Gati rows and the inspector) are the ${NB.type} node [a school variant]; the ${NB.other} node is not used here (it stood ${J.truncFixed(NB.otherDeg, 2)}° away ${TK ? 'at birth' : 'at the start of the birth day'}: the generator's check)` };
  const orbT = { t: `${T1.t} · ${T2.t} · ${T3.t}`, title: [T1.title, T2.title, T3.title].join('\n') };
  const bas = { t: `${T4.t} · ${T5.t}`, title: `${T4.title}\n${T5.title}` };
  const all = { t: `${orbT.t} · ${bas.t}`, title: `${orbT.title}\n${bas.title}` };
  // (the tightest levels keep the frame's basis, geocentric, in sight: the nodes and the orb options go to the title)
  const tags = level < 3 ? [T1, T2, T3, T4, T5] : level < 4 ? [orbT, T4, T5] : level < 5 ? [orbT, bas] : level < 6 ? [all] : level < 7 ? [{ t: `${T1.t} · ${T3.t} · ${T4.t}`, title: all.title }] : [{ t: `${T1.t} · ${T4.t}`, title: all.title }];
  return { what: level >= 5 ? 'Elongation' : 'Elongation from the Sun', source: SRC[level >= 2 ? 1 : 0], tags, checks: cks };
}
function ruleLine(el, cks, known) {
  const fits = () => { const w = el.querySelector('.rl-what'); return el.scrollWidth <= el.clientWidth + 1 && (!w || w.scrollWidth <= w.clientWidth + 0.5); };
  const collapse = () => { const cs = [...el.querySelectorAll('.rl-chk')]; const ok = cs.every((x) => !x.classList.contains('fail')); const box = el.querySelector('.rl-checks');
    if (box) box.innerHTML = `<span class="rl-chk${ok ? '' : ' fail'}" title="${esc(cs.map((x) => x.title).join('\n'))}"><b>${cs.length} checks</b>${J.ico(ok ? 'check' : 'x', 's10')}</span>`; };
  for (let lv = known != null && known <= 7 ? known : 0; lv <= 7; lv++) {
    el.innerHTML = K.rule.line(rule(cks, lv)); const w = el.querySelector('.rl-what');
    if (w) w.title = `Rule · Elongation from the Sun · ${SRC[0]}`;
    if (lv >= 1) collapse(); if (lv === known || fits()) { el.dataset.level = lv; return lv; }
  }
  K.util.err(`instrument ${ID}: the rule line does not fit at ${el.clientWidth} px`); return 8;
}

/* ---------------------------------------------------------------------------------------------
   Companions: the motion table (planet-table columns) and the focus graha's cycle (almanac). Both are patched in place
   on a SCRUB (a screen reader's table cursor survives); they re-render only when their columns or the cycle change.
   --------------------------------------------------------------------------------------------- */
const compact = () => innerWidth < 1440;
/** The Gati panel's designed width (I1, T-TRAD): its table's columns at 1280 and at 1440 px. */
const MT_MIN = [376, 456];
/** The motion table fills its panel (width 100%, as the cycle table under it: one right edge), its columns as shares
    of the set's designed width (the table in a panel of MT_MIN: MT_MIN − 18 px, the panel's insets less the table's
    bleed): at the designed width each column is its px, in a wider panel each grows in proportion (never one column
    taking all the slack). */
const colPct = (w, cp) => (w ? `${Math.round((w / ((cp ? MT_MIN[0] : MT_MIN[1]) - 18)) * 1e5) / 1e3}%` : null);
const colgroup = (ws, cp) => `<colgroup>${ws.map((w) => (w ? `<col style="width:${colPct(w, cp)}">` : '<col>')).join('')}</colgroup>`;
/** The column set follows the dial card's designed track (compact(): the 554 px card and its 376 px Gati panel below
    1440, else 634 and 456), never the panel's measured width: so the set is the same with the card collapsed (the
    companion beside a card says the same collapsed and expanded) and on any panel the window gives. Read when a table
    is built and, on a resize across 1440, by the panel's ResizeObserver. */
const mtLayout = () => ({ cp: compact() });
/** A part-day span set, short (unknown time): "from 15:18", "until 09:12", "09:12–15:18". */
const spanShort = (sp) => sp.map(([a, b]) => (a <= DAY[0] ? `until ${ftime(TZB, b)}` : b >= DAY[1] ? `from ${ftime(TZB, a)}` : `${ftime(TZB, a)}–${ftime(TZB, b)}`)).join(', ');
function stateTagsOf(p, r) {
  let t = ''; const all = r.day ? ' all day' : '';
  if (r.retro === true && shownR(p, true)) t += `<span class="tag${fresh(`${p}:tabR`, 'sy-frt')}" title="Retrograde (vakrī)${all}">R</span>`;
  else if (r.retro === null && shownR(p, true)) t += `<span class="tag part" title="${esc(`${rWords(p, r)} (the birth time is unknown: retrograde if born then)`)}">R</span><span class="t3 num sy-when-t"> ${spanShort(r.rSpans)}</span>`;
  if (r.combust === true) t += `<span class="tag${fresh(`${p}:tabC`, 'sy-frt')}" title="${esc(r.day ? `Combust (asta) all day: within the orb ${r.orb}° from the day’s start to its end` : `Combust (asta): ${J.absDm(Math.abs(r.e))} from the Sun, orb ${r.orb}°`)}">C</span>`;
  else if (r.combust === null) t += `<span class="tag part" title="${esc(`${cWords(p, r)} (the birth time is unknown: combust if born then)`)}">C</span><span class="t3 num sy-when-t"> ${spanShort(r.cSpans)}</span>`;
  return t;
}
/** The motion table's rows: at birth the engine's (CHART1: λ, speed, R, C, orb; e = signedDiff(λ, λ☉), the F2 map;
    the leg is the oracle's, SU1), so T-EQ holds the oracle-drawn dial to the engine; at an instant the oracle's. */
function tableRows(V) {
  if (V.mode !== 'birth' || V.unknown) return V.rows; const out = {}; const su = c.bodies.Su.lon;
  for (const p of PLANETS) { const b = c.bodies[p]; const cb = c.dignity.combustion[p];
    out[p] = { lon: b.lon, speed: b.speedLon, e: p === 'Su' ? 0 : sdiff(b.lon, su), retro: b.retrograde, combust: !!(cb && cb.combust), orb: cb && cb.orbDeg != null ? cb.orbDeg : null, leg: D.birth.rows[p].leg || null }; }
  return out;
}
/** Ceṣṭā (birth only): CHART1's Ṣaḍbala component, in virūpas; its method is the chart's setting, said in the titles. */
const SB = (c.settings && c.settings.strength && c.settings.strength.shadbala) || {};
const CH_TITLE = `Ceṣṭā bala at birth, in virūpas (60 to a rūpa), from the chart’s Ṣaḍbala: Maṅgala to Śani by the ceṣṭā kendra ÷ 3 (strength §B4; cheshta.method ${SB.cheshta ? SB.cheshta.method : '?'}, meanModel ${SB.cheshta ? SB.cheshta.meanModel : '?'}). Not the motion on this dial.`;
/** Ceṣṭā is a column only where the engine gives it a value (the birth chart's Ṣaḍbala, at birth): in Transit the
    Gati note's title says it is natal, and where Birth shows it (a chart with Ṣaḍbala). */
const CH_INST = 'Ceṣṭā bala is a natal figure, a strength of the birth chart (Ṣaḍbala): Birth shows it in this table.';
const CH_CELL = {
  Su: SB.sunMoonCheshta === 'bphs' ? `Sūrya’s ceṣṭā bala is his ayana bala (BPHS 27.18; strength §B4, §B3.2; sunMoonCheshta = bphs, ayana.method ${SB.ayana ? SB.ayana.method : '?'})` : `Sūrya’s ceṣṭā bala under sunMoonCheshta = ${SB.sunMoonCheshta} (strength §B3.2)`,
  Mo: SB.sunMoonCheshta === 'bphs' ? `Candra’s ceṣṭā bala is her pakṣa bala (BPHS 27.18; strength §B4, §B3.2; sunMoonCheshta = bphs, paksha.moonMode ${SB.paksha ? SB.paksha.moonMode : '?'})` : `Candra’s ceṣṭā bala under sunMoonCheshta = ${SB.sunMoonCheshta} (strength §B3.2)`,
};
/** Why a Ceṣṭā cell is empty, by its cause: the nodes are outside Ṣaḍbala (it covers the seven grahas); unknown time:
    Ṣaḍbala depends on the birth time (the engine marks strength indeterminate); no Ṣaḍbala in the chart: where the
    engine says why (SUNRISE_POLAR: its day and night parts need a sunrise), that reason. */
const SB_ALL = TK && c.strength && c.strength.shadbala ? c.strength.shadbala : null;
const POLAR_W = (c.warnings || []).some((w) => w.code === 'SUNRISE_POLAR');
const CH_NOSB = !TK ? 'Ceṣṭā bala is undetermined: Ṣaḍbala depends on the birth time, which is unknown (the engine marks strength indeterminate)'
  : POLAR_W ? 'The engine gives no Ṣaḍbala for this chart (its day and night parts need a sunrise; there is none on this birth day: SUNRISE_POLAR)' : 'The engine gives no Ṣaḍbala for this chart';
const CH_NODE = 'Ṣaḍbala covers the seven grahas (strength §B): Rāhu and Ketu have no ceṣṭā bala';
const chWhy = (p) => (NODES.has(p) ? CH_NODE : !SB_ALL ? CH_NOSB : `the chart’s Ṣaḍbala has no ceṣṭā for ${GR[p].iast}`);
/** The columns: the planet table's. Ceṣṭā only where it has values (Birth, a chart with Ṣaḍbala); without it the set
    keeps Motion / day at the compact width too (its room). A birth day (unknown time) drops Motion / day for the From
    Sun range (start → end of the day); the inspector states the motion's range. The last column takes the rest. */
function mtCols(V) { const { cp } = mtLayout(), bi = V.mode === 'birth', dy = !!V.unknown, ch = bi && !!SB_ALL, mo = !dy && (!cp || !ch);
  const w = dy ? (cp ? [46, 150, 124, 0] : [64, 168, 150, 0]) : ch ? (cp ? [64, 88, 60, 56, 0] : [64, 88, 96, 60, 56, 0]) : cp ? [58, 86, 96, 64, 0] : [72, 104, 112, 82, 0];
  return { cp, bi, dy, ch, mo, w,
    h: [['Graha', ''], ['From Sun', 'r', dy ? 'e = λ − λ☉ through the birth day, from its start (local midnight) to its end: the birth time is unknown. + east of the Sun (evening), − west (morning)' : 'e = λ − λ☉, signed: + east of the Sun (evening), − west (morning)'],
      ...(mo ? [['Motion / day', 'r', 'daily motion in longitude']] : []), ['State', '', dy ? 'C and R through the birth day: a letter alone holds all day; with a time, from or until then (local time)' : ''], ['Orb', 'r', 'the combustion orb in force (astro-core §7.2)'], ...(ch ? [[sa('Ceṣṭā'), 'r', CH_TITLE]] : [])] }; }
function mtRow(V, p, r, cols, fz) {
  const sb = SB_ALL ? SB_ALL[p] : null; const ch = cols.ch && sb && isFinite(sb.cheshta) ? J.truncFixed(sb.cheshta, 2) : null;
  const cells = [`<span class="gab">${p}</span>`, p === 'Su' ? '<span class="t3">reference</span>' : r.day ? `<span class="num" title="${esc(`${GR[p].iast} ${dayWords(r.day)} during the birth day`)}">${dayRange(r.day)}</span>` : J.num(eTxt(r.e))];
  if (cols.mo) cells.push(r.speed === null ? `<span class="t3" title="${esc(SPD_GAP)}">—</span>` : J.num(J.signed(r.speed, J.absDms)));
  cells.push(stateTagsOf(p, r));
  cells.push(r.orb != null ? J.num(`${r.orb}°`) : `<span class="t3" title="${esc(p === 'Su' ? 'the reference: no orb' : NODES.has(p) ? NODE_NOTE : 'the orb changes during the birth day')}">—</span>`);
  if (cols.ch) cells.push(ch !== null ? (CH_CELL[p] ? `<span title="${esc(CH_CELL[p])}">${J.num(ch)}</span>` : J.num(ch)) : `<span class="t3" title="${esc(chWhy(p))}">—</span>`);
  const attrs = { class: `${fz === p ? 'sel' : ''}${p === 'Ra' ? ' divider' : ''}`, 'data-id': p, 'data-e': keyE(p, r), 'data-c': keyC(r), 'data-r': keyR(p, r),
    'data-leg': r.leg || '', 'data-speed': r.speed == null ? '' : r.speed, 'data-orb': r.orb == null ? '' : r.orb, title: `${GR[p].iast} · ${spoken(p, r)}` };
  return { attrs, cells, cur: fz === p };
}
function motionTable(V) {
  const fz = focusId(); const RW = tableRows(V); const cols = mtCols(V); const rc = (i) => (cols.h[i][1] ? ' class="r"' : '');
  const rows = PLANETS.map((p) => { const R = mtRow(V, p, RW[p], cols, fz);
    return `<tr ${Object.entries(R.attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(' ')} tabindex="${R.cur ? 0 : -1}"${R.cur ? ' aria-current="true"' : ''}>${R.cells.map((h, i) => `<td${rc(i)}>${h}</td>`).join('')}</tr>`; }).join('');
  return `<table class="ptable dense ctable sy-mt${cols.dy && cols.cp ? ' sy-dayc' : ''}" aria-label="${esc(`Motion: elongation from the Sun, motion and state ${whenTxt(V)}`)}">${colgroup(cols.w, cols.cp)}`
    + `<thead><tr>${cols.h.map(([h, cl, ti]) => `<th scope="col"${cl ? ` class="${cl}"` : ''}${ti ? ` title="${esc(ti)}"` : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
}
const mtCells = new WeakMap();   // the cell HTML last written per row (never read back from the DOM)
function patchMotionTable(el, V) {
  const fz = focusId(); const RW = tableRows(V); const cols = mtCols(V);
  for (const tr of el.querySelectorAll('tbody tr')) { const p = tr.dataset.id; const R = mtRow(V, p, RW[p], cols, fz);
    for (const [k, v] of Object.entries(R.attrs)) if (tr.getAttribute(k) !== String(v)) tr.setAttribute(k, v);
    if (R.cur) tr.setAttribute('aria-current', 'true'); else tr.removeAttribute('aria-current');
    const was = mtCells.get(tr); [...tr.children].forEach((td, i) => { if (!was || was[i] !== R.cells[i]) td.innerHTML = R.cells[i]; }); mtCells.set(tr, R.cells); }
  const t = el.querySelector('table'); if (t) t.setAttribute('aria-label', `Motion: elongation from the Sun, motion and state ${whenTxt(V)}`);
  rovingRows(el);
}
/** The table is one Tab stop: the focus row (else the first) is tabbable; ↑ / ↓ move, Enter / Space select (kit). */
function rovingRows(el) { const rows = [...el.querySelectorAll('tbody tr')]; const cur = rows.find((r) => r.getAttribute('aria-current') === 'true') || rows[0];
  if (rows.some((r) => r === document.activeElement)) return; rows.forEach((r) => r.setAttribute('tabindex', r === cur ? '0' : '-1')); }
/** An event's e as printed (truncated, as everywhere), by kind. A conjunction is 0° and an opposition 180° by
    definition (unsigned: e flips sign through them). An asta / udaya is solved to 1 ms at |e| = its orb, so it carries
    e = 9.99999999…; it is printed as the orb only when it is within 1e-6° of one (else it is a clipped or
    station-bound end, printed as it is). Stations and greatest elongations: plain truncation. */
function fmtE(e, sec, kind, p) {
  const fmt = sec ? J.absDms : J.absDm; const a = Math.abs(e);
  if (kind === 'conj' || kind === 'conjSup' || kind === 'conjInf') return sec ? '0°00′00″' : '0°00′';
  if (kind === 'opp') return sec ? '180°00′00″' : '180°00′';
  if ((kind === 'asta' || kind === 'udaya') && p && D.orbs[p]) { const o = [D.orbs[p].direct, D.orbs[p].retrograde].find((x) => Math.abs(a - x) <= 1e-6); if (o !== undefined) return J.signed(e < 0 ? -o : o, fmt); }
  return J.signed(e, fmt);
}
const evWord = (x) => { const w = EV[x.kind] || [x.kind]; return w[2] ? sa(w[0]) : esc(w[0]); };
const isGE = (k) => k === 'geEast' || k === 'geWest';
/** The cycle's rows: past (dim) before the instant (a birth day: before the day), the next event (accent rule); a
    birth day (unknown time) tints the events inside it: whether each fell before or after the birth is unknown. */
function cycleRows(V, p) { let nx = false; const b = V.alt && V.alt[p] ? V.alt[p].start : null; return evsOf(V, p).map((x) => { const inDay = !!V.unknown && x.jdUt >= DAY[0] && x.jdUt <= DAY[1]; const past = V.unknown ? x.jdUt < DAY[0] : x.jdUt <= V.t;
  const first = !past && !inDay && !nx; if (first) nx = true; return { x, past, first, inDay, cyb: b !== null && Math.abs(x.jdUt - b) < 1e-9 }; }); }
const rowCls = (R) => `${R.past ? 'past' : ''}${R.first ? ' nx' : ''}${R.inDay ? ' day' : ''}${R.cyb ? ' cyb' : ''}`;
const emptyHtml = (icon, text, err) => `<div class="empty${err ? ' err' : ''}">${J.ico(icon, 's14')}<span>${text}</span></div>`;
function cycleTable(V) {
  const p = focusId();
  if (!p || !CYC.includes(p) || !V.cycles[p]) return emptyHtml('dot', `${p === 'Su' ? `${sa('Sūrya')} is the reference: e = 0 at the top of the dial.` : p ? `${sa(GR[p].iast)}: ${esc(NODE_NOTE.replace('Rāhu and Ketu are', 'the nodes are'))}.` : 'Select a graha.'} Select a graha on the dial or in the table for its cycle.`);
  const rows = cycleRows(V, p).map((R) => { const { x } = R; const w = EV[x.kind] || [x.kind];
    return `<tr class="${rowCls(R)}" data-ev="${x.id}" data-e="${x.e}" data-jd="${x.jdUt}" title="${esc(`${fdt(V.tz, x.jdUt)} · ${w.slice(0, 2).join(' ')} · e ${fmtE(x.e, true, x.kind, p)}${isGE(x.kind) ? ` · ${GE_NOTE}` : ''}${R.inDay ? ' · within the birth day: whether before or after the birth is unknown' : ''}${R.cyb ? ' · a new synodic cycle begins here (the caution rule): the rows above are the cycle in force at the day’s start, the rows below the next' : ''}`)}">`
      + `<td>${J.num(fdate(V.tz, x.jdUt))}</td><td>${evWord(x)}${w[1] ? ` <span class="t3">${esc(w[1])}</span>` : ''}${R.inDay ? `<span class="num sy-when-t"> ${ftime(V.tz, x.jdUt)}</span>` : ''}</td><td class="r">${J.num(fmtE(x.e, false, x.kind, p))}</td></tr>`; }).join('');
  return `<div class="sy-cyw inset-focus"><table class="ptable dense sy-cy" data-cy="${cyKey(V, p)}" aria-label="${esc(`${GR[p].iast} and the Sun: the synodic cycle${V.alt && V.alt[p] ? 's' : ''} shown on the dial`)}"><colgroup><col style="width:88px"><col><col style="width:80px"></colgroup>`
    + `<thead><tr><th scope="col">Date</th><th scope="col">Event</th><th scope="col" class="r" title="e = λ − λ☉ at the event">From Sun</th></tr></thead><tbody>${rows}</tbody></table></div>`
    + `<div class="sy-foot">${footOf(V, p)[0]}</div>`;
}
/** The cycle table's note, longest first: the first that fits its column is kept (never an ellipsis); the last of a
    birth day's (unknown time) takes two lines. It names every mark the table draws: the accent rule (the next event),
    and on a birth day the tint (within it) and, where a new cycle begins inside it, the caution rule. */
const FOOT = ['Dim rows precede the instant shown; the accent rule marks the next event.', 'Dim rows precede the instant; the accent rule marks the next event.', 'Dim: before the instant · accent rule: the next event'];
const FOOT_DAY = ['Dim rows precede the birth day; a tinted row falls within it (before or after the birth: unknown); the accent rule marks the next event.', 'Dim: before the birth day · tinted: within it (birth time unknown) · accent rule: the next event',
  'Dim: before the birth day · tinted: within it · accent rule: the next event', 'Dim: before the birth day · tinted: within it (birth time unknown)<br>accent rule: the next event'];
const FOOT_ALT = ['Dim rows precede the birth day; tinted rows fall within it; caution rule: a new cycle · accent rule: the next event.', 'Dim: before the birth day · tinted: within it · caution rule: a new cycle · accent rule: the next event',
  'Dim: before the birth day · tinted: within it<br>caution rule: a new cycle · accent rule: the next event'];
const footOf = (V, p) => (V.unknown ? (V.alt && V.alt[p] ? FOOT_ALT : FOOT_DAY) : FOOT);
function fitFoot(ct, V) { const f = ct && ct.querySelector('.sy-foot'); if (!f) return; for (const t of footOf(V, focusId())) { f.innerHTML = t; if (f.scrollWidth <= f.clientWidth + 0.5) return; } K.util.err(`instrument ${ID}: the cycle note does not fit`); }
/** A rebuilt cycle region keeps keyboard focus where it had it (→ / ← / Esc on the scrolling table): the new table's
    region, or the region itself where the new content is a message (held by script only: tabindex -1). */
function keepCyFocus(ct, fn) {
  const a = document.activeElement; const had = !!a && a !== document.body && ct.contains(a); fn(); if (!had || ct.contains(document.activeElement)) return;
  const t = ct.querySelector('.sy-cyw') || ct; if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
}
function companions(V) {
  syncAtNote();
  const mt = document.querySelector('[data-sy="mt"]'); const ct = document.querySelector('[data-sy="cy"]'); const wh = document.querySelector('.sy-mt-when'); const hd = document.querySelector('.sy-cy-h');
  const p = focusId();
  if (V.outside) { // no oracle data at this instant: the companions say so; the time bar and the caption keep the true instant
    if (mt) { mt.innerHTML = emptyHtml('clock', 'No rows at this instant: see the dial. Birth shows the chart’s.'); mt.dataset.key = 'outside'; } if (wh) wh.textContent = whenTxt(V);
    if (hd) hd.innerHTML = cycleHead(p, null, V); if (ct) keepCyFocus(ct, () => { ct.innerHTML = emptyHtml('clock', 'No cycle at this instant.'); ct.dataset.key = ''; }); return;
  }
  const VT = st.withheld && V.mode === 'instant' ? viewOf('birth') : V; // fail closed at an instant: the engine's birth rows
  if (mt) { const L = mtLayout(); const key = `${VT.mode}|${VT.unknown ? 'day' : ''}|${L.cp}`;
    if (mt.dataset.key !== key) { // a rebuilt table keeps keyboard focus on the same graha's row (Birth ⇄ Transit by a key held on a row)
      const a = document.activeElement; const had = a && mt.contains(a) ? (a.closest('tr[data-id]') || {}).dataset : null; const id = had && had.id;
      mt.innerHTML = motionTable(VT); mt.dataset.key = key; rovingRows(mt);
      const row = id && mt.querySelector(`tbody tr[data-id="${id}"]`); if (row) { mt.querySelectorAll('tbody tr').forEach((r) => r.setAttribute('tabindex', r === row ? '0' : '-1')); row.focus({ preventScroll: true }); } }
    else patchMotionTable(mt, VT); }
  if (wh) { wh.textContent = st.withheld && V.mode === 'instant' ? 'at birth · the instant view is withheld' : `${whenTxt(V)}${V.mode === 'instant' && !V.exact ? ' · between whole days' : ''}`;
    wh.title = [V.mode === 'instant' && !V.exact ? SPD_GAP : '', VT.mode === 'instant' && SB_ALL ? CH_INST : ''].filter(Boolean).join(' '); }
  const cy = p && !st.withheld && V.cycles[p];
  if (hd) hd.innerHTML = cycleHead(p, cy, V);
  if (!ct) return;
  if (st.withheld) { keepCyFocus(ct, () => { ct.innerHTML = emptyHtml('x', 'Withheld with the dial: the cycle comes from the same generator data, whose check failed.', true); ct.dataset.key = ''; }); return; }
  const tb = ct.querySelector('table.sy-cy'); const key = cy ? cyKey(V, p) : '';
  if (tb && key && tb.dataset.cy === key) { const R = cycleRows(V, p); [...tb.tBodies[0].rows].forEach((tr, i) => { const cl = rowCls(R[i]); if (tr.className !== cl) tr.className = cl; }); }
  else keepCyFocus(ct, () => { ct.innerHTML = cycleTable(V); fitFoot(ct, V); watchCy(ct); });
}
/** The cycle table scrolls under its header where the panel is shorter than it (two cycles: unknown time): it is then
    a keyboard stop of its own (a named region), and a new table opens on the birth day's rows (the past above). Read
    when a table is built (its layout is already clean: fitFoot measured it) and, through a ResizeObserver, when its
    panel resizes; never in a SCRUB frame (rows only change class there). */
function watchCy(ct) {
  const w = ct.querySelector('.sy-cyw'); if (!w) return; cyOverflow(w, true);
  if (!st.cyRO) st.cyRO = new ResizeObserver((es) => { for (const x of es) cyOverflow(x.target, false); }); st.cyRO.disconnect(); st.cyRO.observe(w);
}
function cyOverflow(w, fresh) {
  if (!w.isConnected) return; const over = w.scrollHeight > w.clientHeight + 1;
  if (over && !w.hasAttribute('tabindex')) { w.setAttribute('tabindex', '0'); w.setAttribute('role', 'region'); w.setAttribute('aria-label', `${w.querySelector('table').getAttribute('aria-label')} (scrolls)`); }
  else if (!over && w.hasAttribute('tabindex')) { w.removeAttribute('tabindex'); w.removeAttribute('role'); w.removeAttribute('aria-label'); }
  if (!fresh || !over) return; const row = w.querySelector('tbody tr.day, tbody tr.nx'); const h = w.querySelector('thead'); if (!row || !h) return;
  w.scrollTop = Math.max(0, row.offsetTop - h.offsetHeight - 2 * row.offsetHeight);   // two rows of the past above it
}
function cycleHead(p, cy, V) {
  const nx = cy && V.alt && V.alt[p]; const rng = (x) => `${fdate(V.tz, x.start)} – ${fdate(V.tz, x.end)}`;
  const note = !cy ? '' : nx ? `<span class="h-note" title="${esc(`two cycles: ${rng(cy)}, then ${rng(nx)}; the new one begins within the birth day at ${dayTime(nx.start)} (the ${EV[D.birth.next[p].kind][0]}): whether before or after the birth is unknown`)}">${J.num(`cycle changes ${dayTime(nx.start)}`)}</span>` : `<span class="h-note">${J.num(rng(cy))}</span>`;
  return `<span class="vname">Cycle${nx ? 's' : ''}${p && GR[p] ? `<span class="who">${sa(GR[p].iast)}${J.deva(GR[p].deva)}</span>` : ''}</span><span class="grow"></span>${note || '<span class="h-note"></span>'}`;
}

/* ---------------------------------------------------------------------------------------------
   Inspector: the kit's graha inspector (the chart's natal values; its combustion hero is this dial's single-graha form
   at birth) + a Sūryāntara section for the instant shown. In Transit the kit's natal block is labelled "at birth",
   so the panel never states combust and clear side by side unlabelled. The section's values carry data-k for T-EQ.
   --------------------------------------------------------------------------------------------- */
/** The kit prints "orb null°" for the Sun and the nodes (CHART1 orbDeg null); until the kit says it, the page does
    (kit request): the Sun is the reference, the nodes are never combust. */
function fixNullOrb(ins, p) {
  if (!(p === 'Su' || NODES.has(p))) return; const word = p === 'Su' ? 'the reference' : 'never combust';
  const walk = document.createTreeWalker(ins, NodeFilter.SHOW_TEXT); const hits = [];
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (/null/.test(n.nodeValue)) hits.push(n);
  for (const n of hits) {
    const el = n.parentElement; const sub = el && el.closest('.pos-sub, dd'); if (!sub) continue;
    if (sub.matches('.pos-sub')) { sub.innerHTML = `${J.num(J.absDm(c.dignity.combustion[p].distanceDeg))} from the Sun · <span title="${esc(p === 'Su' ? 'e = 0 by definition' : NODE_NOTE)}">${word}</span>`; }
    else { const t3 = sub.querySelector('.t3'); if (t3) { t3.textContent = word; t3.title = p === 'Su' ? 'e = 0 by definition' : NODE_NOTE; } }
  }
}
/** Unknown birth time: the kit's graha block holds the engine's noon working values (its working instant, never a
    fact of the birth). Each is replaced here: λ by the engine's day arc (unknownTime.arcs, the day's start → end), the
    distance from the Sun and the motion by the page's own rows above (removed from the kit block), the latitude by
    the generator's day range; a row whose fact the engine lists as indeterminate (c.indeterminate: dignity, karakas,
    avasthas.*, tara.*, dashas.vimshottari) says "undetermined"; the pāda's derivation (it takes one longitude) is
    withdrawn. inspectorUnknownAudit holds the result (kit request: honour c.indeterminate in the kit). */
const INDET = new Set(c.indeterminate || []);
const indet = (k) => { const a = k.split('.'); for (let i = 1; i <= a.length; i++) if (INDET.has(a.slice(0, i).join('.'))) return true; return false; };
/** The kit's rows and the engine facts behind them. */
const KIT_KEYS = { Dignity: (p) => [`dignity.dignities.${p}`], 'Kāraka': () => ['karakas'], Yuddha: () => ['dignity.yuddha'],
  'Avasthā': (p) => [`avasthas.baladi.${p}`, 'avasthas.jagradadi', `tara.${p}`] };
const UNDET_DD = (keys) => `<span class="conf-c">undetermined</span><span class="t3" title="${esc(`the engine lists ${keys.filter(indet).join(', ')} as indeterminate`)}">the birth time is unknown</span>`;
const lonRange = (p) => { const a = c.unknownTime.arcs[p]; const s0 = Math.floor(J.norm360(a.startLon) / 30), s1 = Math.floor(J.norm360(a.endLon) / 30); const sg = (x) => `<span class="sg">${esc(LB.sign(x))}</span>`;
  return `${sg(s0)}${J.num(J.dm(a.startLon))} → ${s1 !== s0 ? sg(s1) : ''}${J.num(J.dm(a.endLon))}`; };
const latRange = (p) => { const L = D.birth.lat[p]; const a = J.signed(L[0], J.absDms), b = J.signed(L[1], J.absDms); return a === b ? [J.num(a), 'all day'] : [`${J.num(a)} to ${J.num(b)}`, 'within the day']; };
const birthView = () => st.bv || (st.bv = viewOf('birth'));   // (unknown time: the birth day's rows, one value per chart)
/** The kit hero's Sun dial (components.sunDial): its dot, at the noon separation, becomes the day's capsule from the
    day's start to its end on the same scale (k = e / orb, held to ±1.35); a node (no orb) keeps no mark. */
function heroCapsule(sv, p, u, orb) {
  const dots = [...sv.querySelectorAll('circle')]; const dot = dots[dots.length - 1]; if (!dot || dots.length < 3) return;
  const size = +sv.getAttribute('width'), cx = size / 2, cy = size / 2, R = size / 2 - 6;
  if (!(orb > 0)) { dot.remove(); return; }
  const X = (e) => cx + Math.max(-1.35, Math.min(1.35, e / orb)) * R * 0.78; const segs = Math.abs(u.e1 - u.e0) > 180 ? [[u.e0, u.e0], [u.e1, u.e1]] : [[u.e0, u.e1]];
  dot.outerHTML = segs.map(([a, z]) => `<g class="sy-hcap" data-e0="${a}" data-e1="${z}"><line x1="${J.r1(X(a))}" x2="${J.r1(X(z))}" y1="${cy}" y2="${cy}" stroke-linecap="round" stroke-width="6" style="stroke:var(--text-1)"/><line x1="${J.r1(X(a))}" x2="${J.r1(X(z))}" y1="${cy}" y2="${cy}" stroke-linecap="round" stroke-width="3.2" style="stroke:var(--bg-surface)"/></g>`).join('');
}
function unknownKit(ins, p, BV) {
  const hero = ins.querySelector('.hero'); const u = p === 'Su' ? null : D.birth.rows[p]; const r = BV.rows[p]; const birth = st.V.mode === 'birth';
  if (hero) { const pos = hero.querySelector('.pos'); if (pos) { pos.innerHTML = lonRange(p); pos.title = `${GR[p].iast} through the birth day, its start → its end (the engine's day arc): the birth time is unknown`; }
    const sub = hero.querySelector('.pos-sub');
    if (sub) sub.innerHTML = p === 'Su' ? 'the reference' : `${J.num(dayRange(u))} from the Sun · ${NODES.has(p) ? 'never combust' : r.orb != null ? `orb ${J.num(`${r.orb}°`)}` : 'the orb changes in the day'}`;
    const sv = hero.querySelector('svg[aria-label]'); if (sv) { sv.setAttribute('aria-label', p === 'Su' ? 'Sun: the reference' : `${GR[p].en} ${dayWords(u)} during the birth day`);
      if (p !== 'Su' && sv.classList.contains('orb')) heroCapsule(sv, p, u, NODES.has(p) ? null : r.orb != null ? r.orb : c.dignity.combustion[p] && c.dignity.combustion[p].orbDeg); } }
  const kv = [...ins.querySelectorAll('.ins-body > .ins-sec')].find((x) => !x.classList.contains('sy-ins') && x.querySelector('dl.kv dt'));
  if (kv) {
    for (const dt of [...kv.querySelectorAll('dl.kv > dt')]) { const k = dt.textContent.trim(); const dd = dt.nextElementSibling; if (!dd || dd.tagName !== 'DD') continue;
      if ((k === 'From Sun' || k === 'Motion') && p !== 'Su') {
        if (birth) { dt.remove(); dd.remove(); continue; }   // the page's rows above say it as the day's range
        // (Transit: the rows above are the instant's; the chart's own say the birth day's range)
        if (k === 'From Sun') { dd.innerHTML = `${J.num(dayRange(u))}<span class="t3">start → end of the birth day</span>`; dd.dataset.day = 'e'; }
        else { const sLo = J.signed(u.speedLo, J.absDms), sHi = J.signed(u.speedHi, J.absDms); dd.innerHTML = sLo === sHi ? `${J.num(sLo)}<span class="t3">per day, all the birth day</span>` : `${J.num(sLo)} to ${J.num(sHi)}<span class="t3">per day, within the birth day</span>`; dd.dataset.day = 'speed'; }
        continue; }
      if (k === 'Motion') { const [a, b] = D.birth.sunSpeed.map((x) => J.signed(x, J.absDms)); dd.innerHTML = a === b ? `${J.num(a)}<span class="t3">per day, all day</span>` : `${J.num(a)} to ${J.num(b)}<span class="t3">per day, within the day</span>`; continue; }
      if (k === 'Latitude') { const [v, t] = latRange(p); dd.innerHTML = `${v}<span class="t3">${t}</span>`; dd.title = 'the ecliptic latitude at its least and greatest within the birth day (the oracle, sampled every 5 minutes)'; continue; }
      const keys = KIT_KEYS[k] && KIT_KEYS[k](p); if (keys && keys.some(indet)) { dd.innerHTML = UNDET_DD(keys); dd.dataset.undet = keys.join(' '); } }
    if (!kv.querySelector('h3.sy-atb')) kv.insertAdjacentHTML('afterbegin', birth ? '<h3 class="sy-atb">Chart<span class="grow"></span><span class="h-note">through the birth day</span></h3>'
      : '<h3 class="sy-atb">Birth day<span class="grow"></span><span class="h-note">the chart’s own values, through the day</span></h3>');
  }
  if (indet('dashas.vimshottari')) for (const ch of ins.querySelectorAll('.rchip')) { const k = ch.querySelector('.k'); if (k && k.textContent.trim() === 'MD') { const n = ch.querySelector('.num'); if (n) n.outerHTML = '<span class="conf-c">undetermined</span>'; ch.title = 'Viṃśottarī: the engine lists the daśā as indeterminate (the birth time is unknown)'; } }
  for (const sec of ins.querySelectorAll('.ins-body > .ins-sec')) { const h = sec.querySelector('h3'); if (!h || !/^Why /.test(h.textContent.trim())) continue;
    const w = sec.querySelector('.why'); if (w) w.innerHTML = `<div class="empty">${J.ico('clock', 's14')}<span>The derivation takes one longitude, which would assume a birth time. Through the birth day ${sa(GR[p].iast)} runs ${lonRange(p)} (the engine's day arc).</span></div>`; }
}
function inspectorSection() {
  const ins = document.querySelector('[data-mount="inspector"] .inspector'); const body = ins && ins.querySelector('.ins-body'); if (!body) return;
  body.querySelectorAll('.sy-ins').forEach((e) => e.remove()); ins.querySelectorAll('.sy-atb').forEach((e) => e.remove());
  const p = focusId(); const V = st.V; if (!p || !V) return;
  // unknown birth time, in either mode: the kit block holds the engine's noon working values, never a fact of the birth
  fixNullOrb(ins, p); if (!TK && birthView().rows[p] && !K.state.undetermined()[p] && FAULT !== 'noon') unknownKit(ins, p, birthView());   // (?fault=noon: the kit's noon values stay, inspectorUnknownAudit must fail)
  const instant = V.mode === 'instant';
  if (instant) { // the kit block holds the natal values: say so
    const sub = ins.querySelector('.hero .pos-sub'); if (sub && !/at birth\s*$/.test(sub.textContent)) sub.insertAdjacentHTML('beforeend', `<span class="sy-atb t3"> · ${TK ? 'at birth' : 'birth day'}</span>`);
    const kv = [...body.querySelectorAll(':scope > .ins-sec')].find((s) => s.querySelector('dl.kv') && !s.classList.contains('sy-ins'));
    if (kv && !kv.querySelector('h3.sy-atb')) kv.insertAdjacentHTML('afterbegin', TK ? '<h3 class="sy-atb">At birth<span class="grow"></span><span class="h-note">the chart’s own values</span></h3>'
      : '<h3 class="sy-atb">Birth day<span class="grow"></span><span class="h-note">the chart’s own values, through the day</span></h3>');
  }
  const kvs = []; const dd = (x) => (Math.abs(x) < 1 ? J.fHM(Math.abs(x) * 1440) : `${Math.floor(Math.abs(x))} d`); const ref = instant ? 'the instant' : 'birth';
  let note = whenTxt(V);
  if (V.outside) kvs.push(['Series', 'none', 'outside now ± 400 d', '']);
  else if (st.withheld) { kvs.push(['State', 'withheld', 'a check failed: see the dial', '']); note = 'withheld'; }
  else if (V.unknown) { // the birth day (unknown time): ranges and spans, never a value at one instant of the day
    const r = V.rows[p];
    if (p === 'Su') kvs.push(['Elongation', '0°', 'the reference', 'e="0"']);
    else { const u = r.day; const s0 = side(u.e0), s1 = side(u.e1);
      kvs.push(['From Sun', J.num(dayRange(u)), 'start → end of the day', `e="${keyE(p, r)}"`, `${GR[p].iast} ${dayWords(u)} during the birth day (local midnight to midnight): the birth time is unknown`]);
      const sLo = J.signed(u.speedLo, J.absDms), sHi = J.signed(u.speedHi, J.absDms);   // (one figure where the day's least and greatest print alike)
      kvs.push(['Motion', sLo === sHi ? J.num(sLo) : `${J.num(sLo)} to ${J.num(sHi)}`, sLo === sHi ? 'per day, all day' : 'per day, within the day', '', 'the daily motion in longitude at its least and its greatest within the birth day (the oracle, sampled every 5 minutes)']);
      kvs.push(['Side', s0 === s1 ? s0 : `${s0} → ${s1}`, s0 !== s1 ? 'crosses the Sun within the day' : s0 === 'east' ? 'evening side of the Sun' : 'morning side of the Sun', '']);
      if (CYC.includes(p)) {
        kvs.push([sa('Asta'), r.combust === false ? 'clear' : 'combust', r.combust === null ? esc(spanWords(r.cSpans)) : `all day${r.combust && r.orb != null ? ` · orb ${r.orb}°` : ''}`,
          `c="${keyC(r)}" data-orb="${r.orb == null ? '' : r.orb}"`, 'C through the birth day from the oracle spans: the engine marks it indeterminate (the birth time is unknown)']);
        kvs.push([sa('Vakra'), r.retro === false ? 'direct' : 'retrograde', r.retro === null ? esc(spanWords(r.rSpans)) : 'all day', `r="${keyR(p, r)}"`, 'R through the birth day from the oracle spans']);
        if (r.leg) kvs.push(['Leg', LEG[r.leg][0], r.leg === 'far' ? 'via superior conjunction' : 'via inferior conjunction', `leg="${r.leg}"`, `${LEG[r.leg][0]}: ${LEG[r.leg][1]}`]);
        for (const x of D.birth.events[p] || []) kvs.push(['In the day', evWord(x), dayTime(x.jdUt), '', 'within the birth day: whether before or after the birth is unknown']);
        const nx = V.alt && V.alt[p]; if (nx) kvs.push(['Cycle', 'changes', `a new one from ${dayTime(nx.start)}`, `cyb="${nx.start}"`, `a new synodic cycle begins within the birth day (the ${EV[D.birth.next[p].kind][0]}): whether the birth falls before or after it is unknown, so both cycles are drawn and listed`]);
        const evs = evsOf(V, p); const prev = [...evs].reverse().find((x) => x.jdUt < DAY[0]), next = evs.find((x) => x.jdUt > DAY[1]);
        if (prev) kvs.push(['Last', evWord(prev), `${dd(DAY[0] - prev.jdUt)} before the day`, '', isGE(prev.kind) ? GE_NOTE : '']);
        if (next) kvs.push(['Next', evWord(next), `${dd(next.jdUt - DAY[1])} after the day`, '', isGE(next.kind) ? GE_NOTE : '']);
      } else if (NODES.has(p)) kvs.push([sa('Asta'), 'never combust', 'astro-core §7.2 · no track', '', NODE_NOTE]);
    }
  }
  else {
    const r = V.rows[p];
    if (p === 'Su') kvs.push(['Elongation', '0°', 'the reference', 'e="0"']);
    else {
      if (instant) { kvs.push(['Elongation', J.num(J.signed(r.e, J.absDms)), `${r.e >= 0 ? 'east' : 'west'} of the Sun`, `e="${r.e}"`]);
        kvs.push(['Motion', r.speed === null ? `<span title="${esc(SPD_GAP)}">—</span>` : J.num(J.signed(r.speed, J.absDms)), r.speed === null ? 'between whole days' : `per day${shownR(p, r.retro) ? ' · retrograde' : ''}`, `speed="${r.speed == null ? '' : r.speed}" data-r="${shownR(p, r.retro) ? 1 : 0}"`]); }
      kvs.push(['Side', r.e >= 0 ? 'east' : 'west', r.e >= 0 ? 'evening side of the Sun' : 'morning side of the Sun', instant ? '' : `e="${r.e}"`]);
      if (CYC.includes(p)) {
        if (instant) kvs.push(['Orb', sa(r.combust ? 'asta' : 'udaya'), `${r.combust ? 'within' : 'out of'} the orb ${r.orb}°${D.basis.useRetrogradeOrbs && D.orbs[p].direct !== D.orbs[p].retrograde && r.orbKind ? ` (${r.orbKind === 'retrograde' ? 'retrograde' : 'direct'})` : ''}`, `c="${r.combust ? 1 : 0}" data-orb="${r.orb}"`,
          `${r.combust ? 'asta: within the combustion orb (the engine’s C)' : 'udaya: out of the combustion orb'}; the orb in force and its kind are the oracle’s (${r.orbKind || '—'} orb, astro-core §7.2)`]);
        if (r.leg) kvs.push(['Leg', LEG[r.leg][0], r.leg === 'far' ? 'via superior conjunction' : 'via inferior conjunction', `leg="${r.leg}"`, `${LEG[r.leg][0]}: ${LEG[r.leg][1]}`]);
        const cy = V.cycles[p]; const prev = cy && [...cy.events].reverse().find((x) => x.jdUt <= V.t), next = cy && cy.events.find((x) => x.jdUt > V.t);
        if (prev) kvs.push(['Last', evWord(prev), `${dd(V.t - prev.jdUt)} before ${ref}`, '', isGE(prev.kind) ? GE_NOTE : '']);
        if (next) kvs.push(['Next', evWord(next), `in ${dd(next.jdUt - V.t)}`, '', isGE(next.kind) ? GE_NOTE : '']);
      } else if (NODES.has(p)) kvs.push([sa('Asta'), 'never combust', 'astro-core §7.2 · no track', '', NODE_NOTE]);
    }
  }
  const html = K.inspector.section(sa('Sūryāntara'), J.num(note), `<dl class="kv">${kvs.map(([k, v, t, d, ti]) => `<dt>${k}</dt><dd${d ? ` data-k ${d.replace(/(^| )(\w+)=/g, ' data-$2=')}` : ''}${ti ? ` title="${esc(ti)}"` : ''}>${v}<span class="t3">${t}</span></dd>`).join('')}</dl>`).replace('class="ins-sec"', 'class="ins-sec sy-ins"');
  // one order for every graha: the hero (where the kit draws one), then Sūryāntara, then the chart's own values (a
  // graha the unknown time leaves undetermined has no hero: Sūryāntara leads)
  const hero = body.querySelector(':scope > .ins-sec .hero'); const hs = hero && hero.closest('.ins-sec');
  if (hs) hs.insertAdjacentHTML('afterend', html); else body.insertAdjacentHTML('afterbegin', html);
}

/* ---------------------------------------------------------------------------------------------
   Render and the SCRUB. The <svg> node is created once and kept: a re-render replaces its children (the kit puts
   keyboard focus back on the same graha's target). One layout per instant (no history); an item that moved
   cross-fades (ghostIn). Then, in the same call (nothing waits on a timer): the spoken list (K.a11y, Copy as text),
   the inspector's Sūryāntara section, and on a resting frame the audits (kit + T-ANG, drawn-ink coverage, placement,
   chrome, T-EQ).
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
const VI = () => window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {});
const svgLabel = (V) => `Sūryāntara Dial: each graha's elongation from the Sun ${whenTxt(V)}; the Sun at the top, east ${DIR}. Up and down move between the grahas, Enter selects.`;
function withhold(el, cks, V) {
  const failed = cks.filter((x) => !x.ok); const vi = VI(); vi.checks = cks.map((x) => ({ label: x.label, ok: x.ok }));
  if (!failed.length) { vi.withheld = null; st.withheld = false; return false; }
  st.withheld = true; vi.withheld = failed.map((x) => x.detail).join('; '); st.withheldWhy = failed.map((x) => x.human || x.detail).join(' ');
  const tail = V.mode === 'birth' ? 'The Gati table beside it is the engine’s output (the birth chart); the cycle and the inspector’s Sūryāntara section are withheld with the dial.'
    : 'Transit uses the same generator data, so it is withheld too; the Gati table beside it shows the engine’s output at birth.';
  el.innerHTML = `<div class="empty err" role="alert">${J.ico('x', 's14')}<span title="${esc(vi.withheld)}"><b>Instrument withheld:</b> ${esc(st.withheldWhy)} ${tail}</span></div>`;
  return true;
}
const ZERO_COUNTS = ['numerals', 'ticks', 'labels', 'dots', 'dayBands', 'sun', 'tracks', 'lanes', 'connectors', 'chevrons', 'tags', 'laneWords', 'geValues', 'pins', 'pinNames', 'asta', 'vakra', 'leaders'];
/** Nothing drawn (withheld, or outside the series): the record says so, and no figure of an earlier frame is kept. */
function emptyVerify(why) {
  Object.assign(VI(), { withheld: VI().withheld || true, withheldWhy: why, texts: 0, strokes: 0, overlaps: 0, clipped: 0, crossings: 0, angleErrMax: null, timeErrMax: null, radiusErrMax: null, nodes: 0,
    counts: Object.fromEntries(ZERO_COUNTS.map((k) => [k, 0])), problems: [] });
}
/** The old copies of the items that moved or went (before the frame is replaced) … */
function ghostOut(svg, S) {
  const prev = st.items; st.items = S ? S.items : null; if (!svg || !prev || !S || !fadeOk()) return [];
  const out = [];
  for (const [k, a] of Object.entries(prev)) { const b = S.items[k]; if (b && Math.hypot(b.rx - a.rx, b.ry - a.ry) <= FADE_PX) continue;
    for (const e of svg.querySelectorAll(`[data-item="${k}"]`)) { const lay = e.closest('g[class^="l-"]'); out.push({ k, layer: lay ? lay.getAttribute('class') : 'l-text', html: e.outerHTML }); } }
  return out;
}
/** … fade out in a second, inert svg over the new frame (never audited, gone after --dur-fast). */
function ghostIn(el, svg, gone) {
  const now = performance.now(); st.ghosts = st.ghosts.filter((x) => now - x.t < FRESH_MS).concat(gone.map((x) => ({ ...x, t: now })));
  let gs = el.querySelector(':scope > svg.sy-ghost'); clearTimeout(st.ghostT);
  if (!st.ghosts.length || !svg) { if (gs) gs.remove(); st.ghosts = []; return; }
  if (!gs) { el.insertAdjacentHTML('beforeend', '<svg class="inst sy-ghost" aria-hidden="true" focusable="false"></svg>'); gs = el.lastElementChild; }
  for (const k of ['width', 'height', 'viewBox']) gs.setAttribute(k, svg.getAttribute(k));
  const by = {}; for (const x of st.ghosts) (by[x.layer] || (by[x.layer] = [])).push(`<g class="sy-gone" style="animation-delay:-${Math.round(now - x.t)}ms">${x.html}</g>`);
  gs.innerHTML = Object.entries(by).map(([l, h]) => `<g class="${l}">${h.join('')}</g>`).join('');
  st.ghostT = setTimeout(() => { const e = body(); if (e) ghostIn(e, mainSvg(e), []); }, FRESH_MS + 20);
}
const mainSvg = (el) => el && el.querySelector(':scope > svg.inst:not(.sy-ghost)');
/** The drawing's markup into its <svg>, as svg.innerHTML = html would leave it, re-making only what changed: each of
    the svg's top-level elements (the defs, the kit's layers) and each layer's own top-level elements is kept where its
    markup is the same as the one it was made from (MADE), so a SCRUB frame re-parses, re-styles and re-lays out only the
    marks that moved; a kept element whose markup differs only in its stroke key (data-k: the kit numbers strokes in the
    order they are registered, and the labels' leaders come before the bezel) takes the new key. Never kept: an element
    that carries a tabindex (the kit's roving stop moves it in place) and one not made here. Where the markup cannot be
    split into whole elements, the whole is set again. */
const SVG_NS = 'http://www.w3.org/2000/svg', MADE = new WeakMap();
/** html's top-level elements, in order (null: text between them, or an element left open) */
function splitTop(html) {
  const out = []; let i = 0, depth = 0, start = 0; const n = html.length;
  while (i < n) { const lt = html.indexOf('<', i); if (lt < 0) return null; if (!depth && lt !== i) return null; const gt = html.indexOf('>', lt); if (gt < 0) return null;
    if (html.charCodeAt(lt + 1) === 47) { if (--depth < 0) return null; if (!depth) out.push(html.slice(start, gt + 1)); }
    else if (html.charCodeAt(gt - 1) === 47) { if (!depth) out.push(html.slice(lt, gt + 1)); }
    else { if (!depth) start = lt; depth++; }
    i = gt + 1; }
  return depth ? null : out;
}
const parseSvg = (parts) => { const t = document.createElementNS(SVG_NS, 'g'); t.innerHTML = parts.join(''); const k = [...t.children]; if (k.length !== parts.length || t.childNodes.length !== k.length) return null; k.forEach((e, i) => MADE.set(e, parts[i])); return k; };
const reusable = (s) => !s.includes(' tabindex="');
/** an element's markup without its own stroke key (its start tag's data-k), and that key ('' where none) */
const KEY_RE = /^<[a-z]+ [^>]*? data-k="(\d+)"/;
const unkeyed = (s) => { const m = KEY_RE.exec(s); return m ? [`${s.slice(0, m.index + m[0].length - m[1].length - 1)}${s.slice(m.index + m[0].length - 1)}`, m[1]] : [s, '']; };
/** parent's element children made as parts says (true), or false where the parts did not parse to as many elements */
function patchKids(parent, parts, deep) {
  const old = [...parent.childNodes]; const pool = new Map();
  for (const e of old) { const s = MADE.get(e); if (s === undefined || !reusable(s)) continue; const u = unkeyed(s)[0]; const a = pool.get(u); if (a) a.push(e); else pool.set(u, [e]); }
  const want = new Array(parts.length); const miss = [];
  for (let i = 0; i < parts.length; i++) { const [u, k] = unkeyed(parts[i]); const a = pool.get(u); if (!a || !a.length) { miss.push(i); continue; }
    const e = a.shift(); want[i] = e; if (MADE.get(e) !== parts[i]) { e.setAttribute('data-k', k); MADE.set(e, parts[i]); } }
  // (a layer whose markup changed keeps its own element, its children patched in turn)
  if (deep && miss.length) for (let j = miss.length - 1; j >= 0; j--) { const i = miss[j]; const m = /^<g class="(l-[\w-]+)">([\s\S]*)<\/g>$/.exec(parts[i]); if (!m) continue;
    const e = old.find((x) => x.nodeType === 1 && x.getAttribute('class') === m[1] && !want.includes(x) && MADE.has(x)); const kids = e && splitTop(m[2]); if (!kids || !patchKids(e, kids, false)) continue;
    MADE.set(e, parts[i]); want[i] = e; miss.splice(j, 1); }
  if (miss.length) { const made = parseSvg(miss.map((i) => parts[i])); if (!made) return false; miss.forEach((i, j) => { want[i] = made[j]; }); }
  const keep = new Set(want); for (const e of old) if (!keep.has(e)) e.remove();
  let ref = parent.firstChild; for (const e of want) { if (e === ref) ref = ref.nextSibling; else parent.insertBefore(e, ref); }
  return true;
}
function patchSvg(svg, html) { const top = splitTop(html); if (top && patchKids(svg, top, true)) return; svg.innerHTML = html; srcMark(svg, html); }
/** after svg.innerHTML = html: each element made from its own markup (MADE), where the markup splits as the DOM did */
function srcMark(svg, html) {
  const top = splitTop(html); if (!top || top.length !== svg.childNodes.length) return;
  top.forEach((s, i) => { const e = svg.childNodes[i]; if (e.nodeType !== 1) return; MADE.set(e, s); const m = /^<g class="l-[\w-]+">([\s\S]*)<\/g>$/.exec(s); const kids = m && splitTop(m[1]);
    if (kids && kids.length === e.childNodes.length) kids.forEach((k, j) => { if (e.childNodes[j].nodeType === 1) MADE.set(e.childNodes[j], k); }); });
}
const unesc = (v) => v.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** The spoken list (I6; Copy as text): what the dial shows, in words: a heading line, then one line per graha in the
    Gati table's order (INSTRUMENTS T1-10: "Mercury 2°46′ east of the Sun, far side, direct, combust"). */
function spokenLines(V) {
  const head = `Sūryāntara Dial: elongation from the Sun ${V.mode === 'birth' ? `${TK ? 'at birth' : 'through the birth day'}, ${BIRTH_TXT}` : `in transit at ${fdt(V.tz, V.t)}`}; the Sun at the top, east ${DIR}.`;
  if (V.outside) return [head, `No series at this instant: it is outside the oracle series, ${fdate(TZN, W0)} to ${fdate(TZN, W1)} (now ± 400 days).`];
  if (st.withheld) return [head, `Withheld: ${st.withheldWhy}`];
  const out = [head];
  if (V.unknown) out.push('The birth time is unknown: each graha is given through the birth day, local midnight to midnight; no instant of the day is assumed.');
  for (const p of PLANETS) if (V.rows[p]) out.push(`${spoken(p, V.rows[p])}.`);
  return out;
}
/** The checks' verdict without drawing (a collapsed card still speaks, and fails closed). */
function verdict(V) { const f = checks(V).filter((x) => !x.ok); st.withheld = !!f.length; st.withheldWhy = f.map((x) => x.human || x.detail).join(' '); }
function speak(V) { const L = spokenLines(V); const k = L.join('\n'); if (k === st.spoken) return; st.spoken = k; K.a11y.set(ID, L); }
/** o.first: the first mount (the kit times it); o.audit: run the audits (a resting frame); o.quiet: a perf frame (no
    inspector, no audits). */
function render(o = {}) {
  const el = body(); const V = viewOf(st.mode); st.V = V;
  if (!el || !K.card.open(ID)) { verdict(V); speak(V); if (st.booted) companions(V); return; }   // collapsed: nothing drawn (the spoken list and the companions still follow)
  const g = geometry(el); noteMarks(V); const cks = checks(V);
  const ruleEl = document.querySelector(`[data-rule="${ID}"]`); const rk = `${cks.map((x) => `${x.label}${x.ok}${x.detail}`).join('|')}|${ruleEl.clientWidth}`;
  // (the kit empties the rule line on collapse). Its drawn text is the checks' labels and verdicts at the panel's width:
  // where only their details (titles) changed, the level last fitted for that text is drawn at once (no refit)
  if (st.ruleKey !== rk || !ruleEl.firstChild) { const vk = `${cks.map((x) => `${x.label}${x.ok}`).join('|')}|${ruleEl.clientWidth}`;
    VI().ruleLevel = ruleLine(ruleEl, cks, st.ruleLv && st.ruleLv.k === vk ? st.ruleLv.lv : null); st.ruleLv = { k: vk, lv: VI().ruleLevel }; st.ruleKey = rk; }
  st.rendering = true;
  try {
    if (withhold(el, cks, V)) { st.S = null; st.items = null; st.ghosts = []; companions(V); emptyVerify('a check failed'); return; }
    if (V.outside) { st.S = null; st.items = null; st.ghosts = []; VI().withheld = true;
      el.innerHTML = `<div class="empty sy-out" role="status">${J.ico('clock', 's14')}<span><b>No series at this instant.</b> ${esc(fdt(V.tz, V.t))} is outside the oracle series (${esc(fdate(TZN, W0))} – ${esc(fdate(TZN, W1))}, now ± 400 d). <kbd>N</kbd> returns to now; ${esc(BIRTH_WORD)} shows the chart.</span></div>`;
      companions(V); emptyVerify('outside the series window'); return; }
    VI().withheld = null; VI().withheldWhy = null;
    const S = build(g, V);
    for (const f of S.fails) K.util.err(`instrument ${ID}: ${f}`); st.S = S; companions(V);
    const html = S.svg({ label: svgLabel(V), cls: 'sy-svg' }); const m = /^<svg([^>]*)>([\s\S]*)<\/svg>$/.exec(html);
    let svg = mainSvg(el); const gone = ghostOut(svg, S);
    if (!svg) { el.innerHTML = `<svg aria-roledescription="elongation dial"${m[1]}>${m[2]}</svg>`; svg = el.firstChild; srcMark(svg, m[2]); }
    else { for (const [, k, v] of m[1].matchAll(/ ([\w:-]+)="([^"]*)"/g)) { const u = unesc(v); if (svg.getAttribute(k) !== u) svg.setAttribute(k, u); } patchSvg(svg, m[2]); }
    ghostIn(el, svg, gone);
    if (o.force || o.first) svg.getBoundingClientRect();
    K.companion.applyReveal();
  } finally { st.rendering = false; speak(V); if (!o.quiet) inspectorSection(); }
  if (o.audit && !o.quiet) audit();
}
function expected(V) {
  const has = (p) => !!V.cycles[p]; const n = CYC.filter(has).length; const nIn = ['Me', 'Ve'].filter(has).length; const S = st.S; const fz = focusId();
  const ex = { numerals: 12, ticks: 36, labels: n, dots: V.unknown ? 0 : n, dayBands: V.unknown ? n : 0, sun: 1, tracks: FULL.filter(has).length, lanes: 2 * nIn, connectors: ['Me', 'Ve'].filter(has).reduce((a, p) => a + 2 * (V.alt && V.alt[p] ? 2 : 1), 0), chevrons: n,
    tags: FULL.filter(has).length - ((S && S.tagsHidden) || []).length, laneWords: has('Ve') && !(S && S.laneKey) ? 2 : 0, geValues: INNER.has(fz) && has(fz) ? 2 : 0,
    pins: ['Ra', 'Ke'].filter((p) => V.rows[p] && p === fz).length, pinNames: ['Ra', 'Ke'].filter((p) => V.rows[p] && p === fz).length };
  let a = 0, v = 0;
  for (const p of CYC) { const cy = V.cycles[p]; if (!cy) continue; a += cy.events.filter((x) => x.kind === 'asta').length + (/^conj/.test(cy.events[0].kind) ? 1 : 0); v += cy.events.filter((x) => x.kind === 'vakri').length; }
  if (!KALAMSHA) ex.asta = a; ex.vakra = v;
  return ex;
}
function audit() {
  const el = body(); const svg = mainSvg(el); chromeAudit(); inspectorUnknownAudit(); if (!svg || !st.S) return;
  K.audit.instrument(ID, svg, st.S, { expect: expected(st.V) }); const vi = VI();   // the kit returns its own record; VI() is the merged one
  K.audit.eq(ID, svg, document.querySelector('.sy-mt'), ['e', 'c', 'r', 'leg']);
  geomAudit(svg, st.S, vi); placeAudit(svg, st.S, vi); planetEq(); inspectorEq();
}
/** The card's chrome: the rule line keeps its source (never dropped: a rule names its source). */
function chromeAudit() {
  const vi = VI();
  { const n = document.querySelector('.sy-at'); const want = AT_BAD || AT_CLAMP !== null; if (!!n !== want) K.util.err(want ? `instrument ${ID}: an ?at= the page could not show as asked, and no note says so (R-G)` : `instrument ${ID}: an ?at= note with nothing clamped`);
    else if (n && n.querySelector(':scope > span').textContent !== atSay()) K.util.err(`instrument ${ID}: the ?at= note does not say what the page shows (R-G)`);
    if (n && /NaN|Invalid|undefined|Infinity|null/.test(n.textContent)) K.util.err(`instrument ${ID}: the ?at= note prints a value it does not have: “${n.textContent.trim()}” (R-G)`); } const rl = document.querySelector(`[data-rule="${ID}"]`); if (!rl || !rl.getClientRects().length || getComputedStyle(rl).visibility === 'hidden') return;   // (?bare=1 hides it)
  const src = rl.querySelector('.rl-src'); const rb = rl.getBoundingClientRect(), sb = src && src.getBoundingClientRect();
  vi.ruleSource = !!(sb && sb.width > 1 && sb.right <= rb.right + 0.5 && getComputedStyle(src).visibility !== 'hidden'); if (!vi.ruleSource) K.util.err(`instrument ${ID}: the rule line's source is not drawn`);
}
const parseArc = (d) => { const m = /^M([-\d.]+) ([-\d.]+)A([-\d.]+) [-\d.]+ 0 [01] [01] ([-\d.]+) ([-\d.]+)$/.exec(d); return m && [[+m[1], +m[2]], [+m[4], +m[5]]]; };
/** T-ANG for what the kit does not parse, and drawn ink: every arc piece's ends on its radius at its own e; every model
    arc (asta, vakra) covered by drawn pieces end to end with both true ends drawn at the engine's e (and the cycle
    table's, for the focus graha); every lane end drawn; each connector whole between its two lane radii; dots at e on
    the elongation frame and at λ on the λ frame; chevrons pointing in the generator's sense. 0.01° and 0.01 px. */
function geomAudit(svg, S, vi) {
  const fe = S.frames.elong, fs = S.fsun; const bad = (m) => { vi.problems.push(m); K.util.err(`instrument ${ID}: ${m}`); };
  const ang = (x, y, f) => Math.atan2(y - f.cy, x - f.cx) / RAD; let eMax = vi.angleErrMax || 0, rMax = 0, nArc = 0, nEnd = 0, nRow = 0, nDot = 0;
  const cyt = document.querySelector('.sy-cy'); const evE = {}; for (const p of CYC) for (const cy of [st.V.cycles[p], st.V.alt && st.V.alt[p]]) if (cy) for (const x of cy.events) evE[x.id] = x.e;
  const at = (p, e) => { const d = Math.abs(sdiff(ang(p[0], p[1], fe), fe.theta(e))); eMax = Math.max(eMax, d); return d; };
  const cover = S.model.arcs.map(() => []);
  for (const el of svg.querySelectorAll('path[data-v0]')) {
    const P = parseArc(el.getAttribute('d')); if (!P) { bad(`unparsed arc ${el.getAttribute('d').slice(0, 30)}`); continue; } nArc++; const rr = +el.dataset.rr; const v0 = +el.dataset.v0, v1 = +el.dataset.v1;
    for (const [p, v] of [[P[0], v0], [P[1], v1]]) { if (at(p, v) > 0.01) bad(`arc end off its e (${el.getAttribute('class')})`); rMax = Math.max(rMax, Math.abs(Math.hypot(p[0] - fe.cx, p[1] - fe.cy) - rr)); }
    if (el.dataset.arcs) for (const i of el.dataset.arcs.split(' ')) cover[+i].push([v0, v1, P]);
    for (const [p, k] of [[P[0], 'a'], [P[1], 'b']]) { if (el.dataset[k] === undefined) continue; nEnd++; const ids = el.dataset[`${k}ev`]; const want = [+el.dataset[k]]; if (ids && evE[ids] !== undefined) want.push(evE[ids]);
      const row = ids && cyt && cyt.querySelector(`tr[data-ev="${ids}"]`); if (row) { want.push(+row.dataset.e); nRow++; } for (const w of want) if (at(p, w) > 0.01) bad(`lane end ${ids || ''} off the engine's e ${w}`); }
  }
  // drawn-ink coverage of every asta / vakra arc, and its true ends
  let nKo = 0;
  S.model.arcs.forEach((a, i) => { const l = S.labels[a.p]; const kos = l && l.ko && Math.abs(l.r - a.r) < 0.01 ? circleIn(fe, a.r, grow(l.B, K.STROKE_CLEAR)).flatMap(([x, y]) => [-360, 0, 360].map((s) => [x + s, y + s])) : [];
    if (kos.length) nKo++;
    const sl = MIN_PIECE / a.r / RAD;   // a sliver under MIN_PIECE beside a knock-out is not drawn (arcPieces): it counts as knocked out
    const ps = cover[i].concat(kos.map(([x, y]) => [Math.max(a.lo, x - sl), Math.min(a.hi, y + sl), null])).filter(([x, y]) => y > x).sort((x, y) => x[0] - y[0]); let reach = a.lo; let gap = 0;
    for (const [v0, v1] of ps) { gap = Math.max(gap, v0 - reach); reach = Math.max(reach, v1); } gap = Math.max(gap, a.hi - reach);
    if (!ps.length || gap * RAD * a.r > 0.01) bad(`${a.p} ${a.kind} not drawn end to end (gap ${r3(gap * RAD * a.r)} px)`);
    const lo = ps.find((x) => x[2] && Math.abs(x[0] - a.lo) < 1e-9), hi = ps.find((x) => x[2] && Math.abs(x[1] - a.hi) < 1e-9);
    const oa = S.O.arcs[i];   // an end where the cycle's two asta arcs meet (the conjunction) is no end: a knock-out may cover it
    for (const [end, p, tv, real] of [[a.ea, lo && lo[2][0], a.lo, oa.endLo], [a.eb, hi && hi[2][1], a.hi, oa.endHi]]) { if (!p) { if (real) bad(`${a.p} ${a.kind}: a true end is not drawn`); continue; } nEnd++;
      const want = [tv, end.e]; if (end.ev && evE[end.ev] !== undefined) want.push(evE[end.ev]); const row = end.ev && cyt && cyt.querySelector(`tr[data-ev="${end.ev}"]`); if (row) { want.push(+row.dataset.e); nRow++; }
      for (const w of want) if (at(p, w) > 0.01) bad(`${a.p} ${a.kind} end ${at(p, w).toFixed(4)}° from the engine's e ${w}`); } });
  // lane ends present
  for (const tr of S.model.tracks) { if (tr.full) continue; for (const k of ['a', 'b']) if (!svg.querySelector(`path.sy-tr[data-id="${tr.p}"][data-lane="${tr.lane}"][data-${k}]`)) {
    const e = k === 'a' ? tr.lo : tr.hi; if (!S.model.arcs.some((a) => a.p === tr.p && a.lane === tr.lane && inE(e, a.lo, a.hi))) bad(`${tr.p} ${tr.lane} lane: the ${k === 'a' ? 'west' : 'east'} end is not drawn`); } }
  // connectors whole: one line from the near to the far lane radius
  let nCon = 0; for (const cn of S.model.cons) { const ls = [...svg.querySelectorAll(`line.sy-con[data-ev="${cn.ev}"]`)]; if (ls.length !== 1) { bad(`connector ${cn.ev} drawn in ${ls.length} pieces`); continue; } nCon++;
    const l = ls[0]; const a = [+l.getAttribute('x1'), +l.getAttribute('y1')], b = [+l.getAttribute('x2'), +l.getAttribute('y2')]; const g = S.model.tracks.filter((t) => t.p === cn.p).map((t) => t.r).sort((x, y) => x - y);
    const ra = Math.hypot(a[0] - fe.cx, a[1] - fe.cy), rb = Math.hypot(b[0] - fe.cx, b[1] - fe.cy); if (Math.abs(ra - g[0]) > 0.01 || Math.abs(rb - g[1]) > 0.01 || at(a, cn.e) > 0.01) bad(`connector ${cn.ev} does not join its lanes`); }
  for (const el of svg.querySelectorAll('circle.sy-dot, circle.sy-sun')) {
    nDot++; const x = +el.getAttribute('cx'), y = +el.getAttribute('cy'); const ev = +el.dataset.e;
    const e1 = Math.abs(sdiff(ang(x, y, fe), fe.theta(ev))), e2 = fs && el.dataset.lon !== undefined ? Math.abs(sdiff(ang(x, y, fs), fs.theta(+el.dataset.lon))) : 0; const dr = Math.abs(Math.hypot(x - fe.cx, y - fe.cy) - +el.dataset.rr);
    eMax = Math.max(eMax, e1, e2); rMax = Math.max(rMax, dr);
    if (e1 > 0.01 || e2 > 0.01) bad(`dot ${el.dataset.id} ${Math.max(e1, e2).toFixed(4)}° off`); if (dr > 0.01) bad(`dot ${el.dataset.id} ${dr.toFixed(3)} px off its lane`);
  }
  // the birth-day capsules (unknown time): its two arcs at r ± DOT from the day's least e to its greatest (the oracle's,
  // with the day's start and end = the engine's day arc inside them), its caps the dot at each end
  let nCap = 0; for (const el of svg.querySelectorAll('path.sy-dayc:not(.sy-sw)')) { const p = el.dataset.id; const u = st.V.rows[p] && st.V.rows[p].day; const n = (el.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number);
    if (!u || n.length < 30) { bad(`day capsule ${p}: unparsed`); continue; } nCap++; const rr = +el.dataset.rr; const P = [0, 7, 14, 21].map((i) => [n[i], n[i + 1]]);
    if (+el.dataset.lo !== u.lo || +el.dataset.hi !== u.hi) bad(`day capsule ${p}: not the day's range`);
    for (const [q, e, r] of [[P[0], u.lo, rr + DOT], [P[1], u.hi, rr + DOT], [P[2], u.hi, rr - DOT], [P[3], u.lo, rr - DOT]]) { const dr = Math.abs(Math.hypot(q[0] - fe.cx, q[1] - fe.cy) - r); rMax = Math.max(rMax, dr); if (at(q, e) > 0.01 || dr > 0.01) bad(`day capsule ${p}: an end off the day's e`); }
    const A = c.unknownTime.arcs; const e0 = sdiff(A[p].startLon, A.Su.startLon), e1 = sdiff(A[p].endLon, A.Su.endLon);
    for (const e of [e0, e1]) if (e < u.lo - 1e-6 || e > u.hi + 1e-6) bad(`day capsule ${p}: the engine's day arc runs outside it`); }
  vi.dayCapsules = nCap;
  // chevrons: pointing in the generator's sense; one on its own track reads as its dot's (chevApart: never on its own
  // band across that band's end from the dot, never across the Sun from it)
  let nChev = 0, chevApartN = 0;
  for (const el of svg.querySelectorAll('path.sy-chev:not(.sy-sw)')) { const p = el.dataset.id; const d = svg.querySelector(`circle.sy-dot[data-id="${p}"], path.sy-dayc[data-id="${p}"]`); const [tx, ty] = el.dataset.tip.split(' ').map(Number);
    const e = eOf(fe, tx, ty), e0 = +el.dataset.e; const s = Math.sign(sdiff(e, e0)); if (!d || s !== +el.dataset.sense || +el.dataset.sense !== st.V.rows[p].sense) bad(`chevron ${p} points against its sense`);
    const dd = S.dots[p]; if (!dd) continue; nChev++;
    if (Math.abs(+el.dataset.rr - dd.r) < 0.01) { const why = chevApart(chevBands(S.O, p, dd.r), dd, dd.e + sdiff(e0, dd.e)); if (why) { chevApartN++; bad(`chevron ${p} stands ${why} from its ${dd.pts ? 'capsule' : 'dot'}`); } } }
  vi.chevronsChecked = nChev; vi.chevronsApart = chevApartN;
  // node pins: at the node's e, between their radii
  for (const el of svg.querySelectorAll('line.sy-pin')) { const p = el.dataset.id; const a = [+el.getAttribute('x1'), +el.getAttribute('y1')], b = [+el.getAttribute('x2'), +el.getAttribute('y2')];
    if (at(b, st.V.rows[p].e) > 0.01 || Math.abs(Math.hypot(a[0] - fe.cx, a[1] - fe.cy) - S.O.g.R(RING.pin)) > 0.01) bad(`pin ${p} off the node's e`); }
  if (rMax > 0.01) bad(`arc radius ${rMax.toFixed(3)} px off`);
  vi.angleErrMax = eMax; vi.radiusErrMax = rMax; vi.arcPieces = nArc; vi.arcEnds = nEnd; vi.arcEndRows = nRow; vi.dotsChecked = nDot; vi.connectorsWhole = nCon;
  vi.arcsCovered = S.model.arcs.length; vi.arcKnockouts = nKo; vi.leaders = (S.counts.leaders || 0);
}
/** Placement, from the drawn page: every leader clear of every data mark (asta, vakra, ☉, connector, pin, other leader)
    and of every text but its own; no label but Candra's inside the Candra hub at tier < 2. Association (from the drawn
    boxes): a label without a leader is ≤ RING_MAX px from its dot and nearer it than any other dot or the ☉ by ASSOC;
    Budha's and Śukra's on their lanes stay between the greatest elongations; a leader label is ≤ LEAD_MAX px off; no
    label within its end clearance of an asta / vakra end. Each greatest-elongation value is nearest its own connector
    (≤ GE_MAX px), every other connector and every other graha's dot ASSOC px farther. The lane names on their own
    lanes, between the lane ends. No two annotations (or a label and an annotation) on one baseline within 60 px. A
    track name never beside its own label (60 px). */
function placeAudit(svg, S, vi) {
  const bad = (m) => { vi.problems.push(m); K.util.err(`instrument ${ID}: ${m}`); }; const O = S.O; const fe = O.fe; const g = O.g; const r1 = (x) => Math.round(x * 10) / 10;
  let nLd = 0, onHair = 0, inHub = 0, arcX = 0, sibX = 0, bandX = 0, farLabs = 0, acrossSun = 0; const tiers = [0, 0, 0, 0, 0, 0];
  const lds = [...svg.querySelectorAll('line.ld')].map((el) => ({ p: el.dataset.id, kind: el.dataset.leader, a: [+el.getAttribute('x1'), +el.getAttribute('y1')], b: [+el.getAttribute('x2'), +el.getAttribute('y2')] }));
  let ldSun = Infinity, ldBands = 0, ldBands3 = 0, ldNearSun = 0; const sunD = S.dots.Su;
  for (const L of lds) { nLd++; const own = S.labels[L.p]; const bk = new Set();
    for (const t of S.texts) { if (t.id === L.p || (own && ovl(t.box, own.B))) continue; if (segBox([L.a, L.b], t.box)) bad(`leader ${L.p} crosses “${t.s}”`); }
    // a label's own leader keeps LEAD_SUN px off the ☉'s centre (leaderProf's rule; the drawn line, 0.5 px allowed)
    if (L.kind === '1' && sunD) { const v = segPt(L.a, L.b, sunD.xy); ldSun = Math.min(ldSun, v); if (v < LEAD_SUN - 0.5) { ldNearSun++; bad(`leader ${L.p} passes ${r1(v)} px from the ☉'s centre (≥ ${LEAD_SUN})`); } }
    for (const s of O.cons) if (segSeg(L.a, L.b, s[0], s[1])) bad(`leader ${L.p} crosses a connector or pin`);
    for (const s of O.ticks) if (segSeg(L.a, L.b, s[0], s[1])) bad(`leader ${L.p} crosses a bezel tick`);
    for (const M of lds) if (M !== L && segSeg(L.a, L.b, M.a, M.b)) bad(`leaders ${L.p} and ${M.p} cross`);
    const n = Math.ceil(Math.hypot(L.b[0] - L.a[0], L.b[1] - L.a[1]) * 2);
    for (let i = 0; i <= n; i++) { const x = L.a[0] + ((L.b[0] - L.a[0]) * i) / n, y = L.a[1] + ((L.b[1] - L.a[1]) * i) / n; const rho = Math.hypot(x - g.cx, y - g.cy); const e = eOf(fe, x, y);
      for (const a of O.arcs) { if (a.p === L.p && Math.abs(a.r - S.dots[L.p].r) < 0.01) continue; if (Math.abs(rho - a.r) <= a.w / 2 + 0.25 && inE(e, a.lo, a.hi)) {
        // (tier ≥ 2: under its own other lane's band; the floor, tier 4: under any graha's band; at ≥ 40° and SIB_X_END px from its ends: leaderOf's rule)
        const ll = Math.hypot(L.b[0] - L.a[0], L.b[1] - L.a[1]); if ((a.kind === 'asta' || a.kind === 'vakra') && (L.kind === 'ge' || (own && ((own.tier >= 2 && a.p === L.p) || (own.tier >= 4 && a.p !== L.p && (ll <= LEAD_MAX2 || own.tier >= 5))))) && sibCross(O, a, e, (L.b[0] - L.a[0]) / ll, (L.b[1] - L.a[1]) / ll, x, y)) { if (a.p === L.p && L.kind !== 'ge') sibX++; else { bandX++; if (L.kind === '1') bk.add(`${a.p}|${a.lane || ''}`); } continue; }
        arcX++; bad(`leader ${L.p} crosses ${a.sun ? 'the ☉' : `${a.p} ${a.kind}`}`); i = n + 1; break; } } }
    // a label's own leader crosses at most LEAD_BANDS other grahas' bands (per graha and lane)
    ldBands = Math.max(ldBands, bk.size); if (bk.size > LEAD_BANDS) { ldBands3++; bad(`leader ${L.p} crosses ${bk.size} other grahas' bands (${[...bk].join(', ')}; ≤ ${LEAD_BANDS})`); } }
  const bb = (el) => { const b = el.getBBox(); return [b.x, b.y, b.x + b.width, b.y + b.height]; };
  const ownLd = new Set(lds.filter((L) => L.kind === '1').map((L) => L.p));   // (a label's own leader; a value's carries data-leader="ge")
  let assocMin = Infinity, ringMax = 0, nameMax = 0, leadMax = 0, laneEndMax = 0, notOwn = 0, namesFar = 0, outside = 0, ldAcross = 0, ldApart = 0, ldChord = 0; const labG = {};
  // the bezel is a keep-out: every label within the rim (its numerals are the dial's reading frame), so no leader
  // crosses the rim either (a leader runs from a dot inside to its label inside)
  const rim = g.R(RING.rim);
  for (const L of lds) if ([L.a, L.b].some((q) => Math.hypot(q[0] - g.cx, q[1] - g.cy) > rim)) { outside++; bad(`leader ${L.p} crosses the rim`); }
  for (const el of svg.querySelectorAll('text.gk')) { const p = el.dataset.id; const l = S.labels[p]; const d = S.dots[p]; if (!l || !d) { bad(`label ${p} has no dot`); continue; }
    const N = bb(el); let G = N; const mk = svg.querySelector(`text.gk-mk[data-id="${p}"]`); if (mk) G = union(G, bb(mk)); labG[p] = G; tiers[l.tier]++;
    if (boxFar(G, g.cx, g.cy) > rim) { outside++; bad(`label ${p} stands beyond the rim, among the bezel's numerals`); }
    if (p !== 'Mo' && boxDist(l.B, g.cx, g.cy) < g.hubR) { inHub++; bad(`label ${p} inside the Candra hub`); }
    { const q = loopOf(O, l.B, p); if (q) bad(`label ${p} inside ${q}'s lanes`); }
    if (O.hair.some((h) => h.p !== p && hairHits(fe, h, l.B))) onHair++;
    const dd = boxDist(G, d.xy[0], d.xy[1]); const drawnLd = ownLd.has(p);
    if (drawnLd !== !!l.leader) bad(`label ${p}: its leader is ${drawnLd ? 'drawn but not placed' : 'placed but not drawn'}`);
    for (const [x, y, k, q] of O.ends) if (q !== p && boxDist(G, x, y) < labelEnd(k, Math.max(2, l.tier)) - K.SEL_PAD - 0.5) bad(`label ${p} ${r1(boxDist(G, x, y))} px from ${q}'s ${k === 'vakra' ? 'station' : 'asta end'}`);
    for (const t of O.endTicks) if (t.p === p && segBoxDist(t.seg[0], t.seg[1], G) < K.STROKE_CLEAR + 1) bad(`label ${p} ${r1(segBoxDist(t.seg[0], t.seg[1], G))} px from its own ${t.kind === 'vakra' ? 'station' : 'asta end'} tick`);
    if (drawnLd) { const mx = l.tier >= 4 ? LEAD_MAX4 : l.tier >= 2 ? LEAD_MAX2 : LEAD_MAX; leadMax = Math.max(leadMax, dd); if (dd > mx + 1) bad(`label ${p} stands ${r1(dd)} px off its dot (leader max ${mx})`);
      // on its dot's side of the Sun (leadSideOk: a dot more than CH_SUN px of arc off it)
      if (!leadSideOk(fe, (G[0] + G[2]) / 2, (G[1] + G[3]) / 2, d)) { ldAcross++; bad(`label ${p} on its leader stands across the Sun from its ${d.pts ? 'capsule' : 'dot'}`); }
      // not on or beside its own track past its own end tick (ownApart), and its leader no chord of its own track (chordy)
      if (ownApart(O, d, p, G)) { ldApart++; bad(`label ${p} on its leader stands on its own track past its own asta / vakra end tick from its ${d.pts ? 'capsule' : 'dot'}`); }
      { const Ld = lds.find((q) => q.p === p && q.kind === '1'); if (Ld && chordy(O, Ld.a, Ld.b, d, p, st.V.rows[p].leg)) { ldChord++; bad(`leader ${p} runs along its own track (${r1(chordLen(O, Ld.a, Ld.b, d, p, st.V.rows[p].leg))} px of it within ${CHORD_NEAR} px of the track)`); } }
      continue; }
    // every label without a leader of its own (a greatest-elongation value's leader is not one), of every kind: its
    // glyphs within RING_MAX of its dot (a capsule: its nearest point) and on the dot's side of the Sun
    const og = ownGap(G, d); ringMax = Math.max(ringMax, og); const what = d.pts ? 'capsule' : 'dot';
    if (og > RING_MAX + 0.5) { farLabs++; bad(`label ${p} stands ${r1(og)} px off its ${what} without a leader (≤ ${RING_MAX})`); }
    // (the name alone too: a C / R superscript near the dot does not carry the name to it)
    const ng = ownGap(N, d); nameMax = Math.max(nameMax, ng); if (ng > RING_MAX + 0.5) { namesFar++; bad(`label ${p}: its name stands ${r1(ng)} px off its ${what} without a leader (≤ ${RING_MAX})`); }
    if (!sunSideOk(fe, G, d)) { acrossSun++; bad(`label ${p} stands across the Sun from its ${what} without a leader`); }
    // nearer its own dot (a capsule: its nearest point) than any other dot or the ☉ by ASSOC, whatever its kind
    { const own = l.kind === 'end' ? ownGap(G, d) : dotGap(G, d); let m = Infinity, who = '';
      for (const o of Object.values(S.dots)) if (o.p !== p) { const x = dotGap(G, o) - own; if (x < m) { m = x; who = o.p; } }
      assocMin = Math.min(assocMin, m); if (m < ASSOC - 0.6) { notOwn++; bad(`label ${p}${l.kind === 'end' ? ' at its lane end' : ''} is not clearly its own ${what}'s (${who}'s ${r1(m)} px farther; ${ASSOC} required)`); } }
    if (l.kind === 'end') { // at its own lane end (laneEndFit, the packer's rule): by its connector, nearer it than any other dot or connector; the dot within RING_MAX px of arc of that end, on its side of the Sun
      const f = laneEndFit(O, p, G, l.ee); laneEndMax = Math.max(laneEndMax, f.dc); const reach = laneEndReach(O, p, d, l.ee);
      if (f.dc > LANE_END + 0.5) bad(`label ${p} is not at its own lane end (${r1(f.dc)} px from the connector)`);
      const across = Math.sign(l.ee) !== dotSide(d, st.V.rows[p].sense);
      if (across || reach > RING_MAX + 0.5) bad(`label ${p} at a lane end ${r1(reach)} px of arc from its ${what}${across ? ', across the Sun' : ''} (≤ ${RING_MAX})`);
      assocMin = Math.min(assocMin, f.margin); if (f.margin < ASSOC - 0.6) bad(`label ${p} at its lane end is not clearly its connector's (${r1(f.margin)} px)`); continue; }
    if (l.ko) for (const a of O.arcs) if (a.p === p && (a.kind === 'asta' || a.kind === 'vakra') && Math.abs(a.r - d.r) < 0.01 && arcHits(fe, a, l.B)
      && (d.day ? !(inE(d.day.lo, a.lo, a.hi) && inE(d.day.hi, a.lo, a.hi)) : !inE(d.e, a.lo, a.hi))) bad(`label ${p} is knocked out of a ${a.kind} stretch its dot is not in`);
    if (INNER.has(p) && l.kind === 'ring') { const tr = O.hair.find((h) => h.p === p && h.lane === st.V.rows[p].leg); if (tr && circleIn(fe, d.r, G).some(([u, v]) => u < tr.lo - 1e-6 || v > tr.hi + 1e-6)) bad(`label ${p} on its lane past the lane's end`); }
  }
  // greatest-elongation values: anchored at their own connector
  const conSeg = (cn) => [fe.pt(cn.e, laneR(g, cn.p, 'near')), fe.pt(cn.e, laneR(g, cn.p, 'far'))]; let geMax = 0, geMargin = Infinity; const ann = [];
  for (const el of svg.querySelectorAll('text.sy-ge')) { const G = bb(el); ann.push([el.textContent, G]); const own = S.model.cons.find((cn) => cn.ev === el.dataset.ev);
    if (!own || own.p !== el.dataset.id || +el.dataset.ge !== own.e) { bad(`value ${el.textContent} is not its connector's`); continue; }
    if (el.dataset.ld) { const l = svg.querySelector(`line.sy-gld[data-ev="${own.ev}"]`); const c0 = conSeg(own);
      if (!l || Math.min(...c0.map((q) => Math.hypot(+l.getAttribute('x1') - q[0], +l.getAttribute('y1') - q[1]))) > 2) bad(`value ${el.textContent}: its leader does not leave its own connector`);
      for (const o of Object.values(S.dots)) if (o.p !== own.p && boxDist(G, o.xy[0], o.xy[1]) < LEAD_CLEAR - 1.2) bad(`value ${el.textContent} (on a leader) beside ${o.p}'s dot`);
      for (const [q, LG] of Object.entries(labG)) if (q !== own.p && boxBox(LG, G) < LEAD_CLEAR - 1.2) bad(`value ${el.textContent} (on a leader) beside the ${q} label`);
      continue; }
    const d0 = segBoxDist(...conSeg(own), G); geMax = Math.max(geMax, d0); if (d0 > GE_MAX + 0.5) bad(`value ${el.textContent} ${r1(d0)} px from its connector`);
    for (const cn of S.model.cons) if (cn !== own && cn.ev !== el.dataset.alt) { const x = segBoxDist(...conSeg(cn), G) - d0; geMargin = Math.min(geMargin, x); if (x < ASSOC - 1.2) bad(`value ${el.textContent} reads as the ${cn.ev} connector's (${r1(x)} px)`); }
    for (const o of Object.values(S.dots)) if (o.p !== own.p) { const x = boxDist(G, o.xy[0], o.xy[1]) - d0; geMargin = Math.min(geMargin, x); if (x < ASSOC - 1.2) bad(`value ${el.textContent} reads as ${o.p}'s (${r1(x)} px)`); }
    for (const [q, LG] of Object.entries(labG)) if (q !== own.p) { const x = boxBox(LG, G) - d0; geMargin = Math.min(geMargin, x); if (x < ASSOC - 1.2) bad(`value ${el.textContent} reads as the ${q} label's (${r1(x)} px)`); } }
  // lane names: on their own lane, between its ends
  const lws = [...svg.querySelectorAll('text.sy-lw')]; const lwWant = S.model.tracks.some((t) => t.p === 'Ve') && !S.laneKey ? 2 : 0; if (lws.length !== lwWant) bad(`${lws.length} lane names drawn, ${lwWant} expected`);
  for (const el of lws) { const G = bb(el); ann.push([el.textContent, G]); const lane = el.dataset.lane; const tr = O.hair.find((h) => h.p === 'Ve' && h.lane === lane); const x = (G[0] + G[2]) / 2, y = (G[1] + G[3]) / 2;
    if (!tr || Math.abs(Math.hypot(x - g.cx, y - g.cy) - tr.r) > 1 || !inE(eOf(fe, x, y), tr.lo, tr.hi)) bad(`lane name “${el.textContent}” is not on Śukra's ${lane} lane`); }
  // one phrase per baseline
  const items = ann.concat(Object.entries(labG).map(([p, G]) => [p, G]));
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) { if (i >= ann.length && j >= ann.length) continue; const a = items[i][1], b = items[j][1];
    if (sameLine(a, b)) bad(`“${items[i][0]}” and “${items[j][0]}” stand on one line`); }
  for (const el of svg.querySelectorAll('text.sy-tag')) { const G = labG[el.dataset.id]; if (G && boxBox(G, bb(el)) < 60 - 1) bad(`track name ${el.dataset.id} beside its own label`); }
  vi.leadersClear = nLd; vi.leaderArcCrossings = arcX; vi.leaderUnderOwnLane = sibX; vi.leaderUnderBand = bandX; vi.labelsFar = farLabs; vi.labelsAcrossSun = acrossSun; vi.labelsOnHair = onHair; vi.labelsInHub = inHub; vi.labelTiers = tiers; vi.tagsHidden = S.tagsHidden;
  vi.labelsNotOwn = notOwn; vi.namesFar = namesFar; vi.labelsOutside = outside;
  vi.leadersAcrossSun = ldAcross; vi.leadersApart = ldApart; vi.leadersChord = ldChord; vi.leadersNearSun = ldNearSun; vi.leadersBands3 = ldBands3; vi.leaderBandsMax = ldBands; vi.leaderSunMin = isFinite(ldSun) ? r1(ldSun) : null;
  vi.assocMin = isFinite(assocMin) ? r1(assocMin) : null; vi.laneEndMax = r1(laneEndMax); vi.ringMax = r1(ringMax); vi.nameMax = r1(nameMax); vi.leadMax = r1(leadMax); vi.geMax = r1(geMax); vi.geMargin = isFinite(geMargin) ? r1(geMargin) : null;
  vi.labelKinds = Object.fromEntries(Object.entries(S.labels).map(([p, l]) => [p, l.kind]));
}
/** T-EQ with the planet table (birth): the motion table's C, R and |From Sun| = CHART1's markers and distance. */
function planetEq() {
  const vi = VI(); if (st.V.mode !== 'birth' || !TK) { vi.planetEq = 0; return; } let n = 0;
  for (const tr of document.querySelectorAll('.sy-mt tbody tr')) { const p = tr.dataset.id; n++; const cb = c.dignity.combustion[p];
    if ((tr.dataset.c === '1') !== J.isCombust(c, p) || (tr.dataset.r === '1') !== J.isRetro(c, p) || (cb && Math.abs(Math.abs(+tr.dataset.e) - cb.distanceDeg) > 1e-6)) K.util.err(`instrument ${ID}: T-EQ ${p} motion table ≠ planet table`); }
  vi.planetEq = n;
}
/** T-EQ of the inspector's Sūryāntara section with the motion table row of the focus graha (e, speed, C, R, orb, lane). */
function inspectorEq() {
  const vi = VI(); vi.inspectorEq = 0; const p = focusId(); const sec = document.querySelector('.sy-ins'); const tr = p && document.querySelector(`.sy-mt tr[data-id="${p}"]`); if (!sec || !tr) return;
  for (const dd of sec.querySelectorAll('dd[data-k]')) for (const k of ['e', 'speed', 'c', 'r', 'orb', 'leg']) { if (dd.dataset[k] === undefined) continue; vi.inspectorEq++;
    const a = dd.dataset[k], b = tr.dataset[k]; if (!(a === b || (isFinite(+a) && isFinite(+b) && a !== '' && b !== '' && Math.abs(+a - +b) <= 1e-9))) K.util.err(`instrument ${ID}: T-EQ inspector ${p}.${k} ${a} ≠ motion table ${b}`); }
}
/** Unknown time: the inspector states no value of one instant of the birth day. Neither the engine's noon working λ,
    distance from the Sun nor motion is printed (unless it equals the day's range end it stands for); λ is the day
    arc; a row whose fact the engine lists as indeterminate says "undetermined"; where a new cycle begins inside the
    day, the section says so (its data-cyb = the next cycle's start). */
function inspectorUnknownAudit() {
  const vi = VI(); vi.inspectorUnknown = null; const p = focusId(); if (TK || !p) return;
  const ins = document.querySelector('[data-mount="inspector"] .inspector'); if (!ins) return; const bad = (m) => { (vi.problems || (vi.problems = [])).push(m); K.util.err(`instrument ${ID}: inspector (unknown time): ${m}`); };
  if ([...ins.querySelectorAll('h3')].some((h) => /^At birth/.test(h.textContent.trim()))) bad(`${p}: "At birth" heads values of an unknown birth time`);
  const V = birthView(); if (K.state.undetermined()[p] || !V.rows[p]) { vi.inspectorUnknown = { p, checked: 1, undetermined: 0, range: true }; return; }
  // the scope: the whole inspector but, in Transit, the Sūryāntara section (the time bar's instant, not the birth day:
  // its "−45°55′29″" is no noon λ 5°55′); a value matches as a whole figure (no digit before it)
  const sc = ins.cloneNode(true); if (st.V && st.V.mode === 'instant') sc.querySelectorAll('.sy-ins').forEach((e) => e.remove());
  const txt = sc.textContent; const has = (s) => new RegExp(`(^|[^0-9])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(txt);
  const b = c.bodies[p]; const A = c.unknownTime.arcs[p]; let n = 0;
  const ends = new Set([J.dm(A.startLon), J.dm(A.endLon)]); const lon = J.dm(b.lon); n++; if (!ends.has(lon) && has(lon)) bad(`${p}: the noon λ ${lon} is printed`);
  if (p !== 'Su') { const u = V.rows[p].day; const dE = new Set([eTxt(u.e0), eTxt(u.e1), J.absDm(Math.abs(u.e0)), J.absDm(Math.abs(u.e1))]);
    const cb = c.dignity.combustion[p]; if (cb && cb.distanceDeg != null) { n++; const d = J.absDm(cb.distanceDeg); if (!dE.has(d) && has(`${d} from the Sun`)) bad(`${p}: the noon distance from the Sun ${d} is printed`); }
    if (b.speedLon != null) { n++; const sp = J.signed(b.speedLon, J.absDms); const sE = new Set([J.signed(u.speedLo, J.absDms), J.signed(u.speedHi, J.absDms)]); if (!sE.has(sp) && has(sp)) bad(`${p}: the noon motion ${sp} is printed`); } }
  const pos = ins.querySelector('.hero .pos'); n++; if (pos && !pos.textContent.includes('→')) bad(`${p}: the hero's λ is not the day arc`);
  let undet = 0; for (const dd of ins.querySelectorAll('dd[data-undet]')) { undet++; if (!dd.dataset.undet.split(' ').some(indet)) bad(`${p}: "undetermined" without an indeterminate fact`); }
  if (st.V.mode === 'birth') { const nx = V.alt && V.alt[p]; const cyb = ins.querySelector('.sy-ins dd[data-cyb]'); n++; if (!!nx !== !!cyb || (nx && +cyb.dataset.cyb !== nx.start)) bad(`${p}: the cycle change ${nx ? 'is not stated' : 'is stated without one'}`); }
  // the latitude (noon), the rows of indeterminate facts, the daśā chip, the derivation, the hero's mark, the header
  if (b.lat != null) { n++; const la = J.signed(b.lat, J.absDms); const L = D.birth.lat[p]; if (!L.some((x) => J.signed(x, J.absDms) === la) && has(la)) bad(`${p}: the noon latitude ${la} is printed`); }
  const kv = [...ins.querySelectorAll('.ins-body > .ins-sec')].find((x) => !x.classList.contains('sy-ins') && x.querySelector('dl.kv dt'));
  if (kv) for (const dt of kv.querySelectorAll('dl.kv > dt')) { const k = dt.textContent.trim(); const keys = KIT_KEYS[k] && KIT_KEYS[k](p); if (!keys || !keys.some(indet)) continue; n++; const dd = dt.nextElementSibling; if (!dd || !dd.dataset.undet) bad(`${p}: ${k} is printed though the engine lists it as indeterminate`); }
  if (indet('dashas.vimshottari')) for (const ch of ins.querySelectorAll('.rchip')) { const k = ch.querySelector('.k'); if (k && k.textContent.trim() === 'MD') { n++; if (ch.querySelector('.num')) bad(`${p}: the MD chip prints a daśā the engine lists as indeterminate`); } }
  for (const sec of ins.querySelectorAll('.ins-body > .ins-sec')) { const h = sec.querySelector('h3'); if (!h || !/^Why /.test(h.textContent.trim())) continue; n++; const w = sec.querySelector('.why'); if (w && !w.querySelector('.empty')) bad(`${p}: the derivation from one longitude is shown`); }
  const sv = ins.querySelector('.hero svg.orb'); if (sv && p !== 'Su') { n++; const dots = sv.querySelectorAll('circle'); if (!NODES.has(p) && !sv.querySelector('.sy-hcap')) bad(`${p}: the hero's dial marks one separation, not the day's`); if (NODES.has(p) && dots.length > 3) bad(`${p}: the hero's dial marks a noon separation`); }
  n++;
  vi.inspectorUnknown = { p, checked: n, undetermined: undet };
}
/* ---------------------------------------------------------------------------------------------
   Wiring: selection (kit: click / Enter / Space on a graha's target or a table row; Escape and the inspector's Clear
   clear it), Birth ⇄ Transit (the title row's radiogroup), the view instant (I5: the time bar's ← / →, ⇧, N and its
   step buttons, through K.time; a step in Birth turns the dial to Transit), announcements, the reel
   --------------------------------------------------------------------------------------------- */
function announce(text) { const el = document.getElementById('sy-live'); if (el) el.textContent = text; }
function syncSeg() { document.querySelectorAll('[aria-label="Dial time"] button').forEach((b) => { const on = b.dataset.v === st.mode; b.setAttribute('aria-checked', String(on)); b.setAttribute('tabindex', on ? '0' : '-1'); }); }
const modeWords = (V) => (V.mode === 'birth' ? `${BIRTH_WORD}: ${BIRTH_TXT}` : `Transit: ${fdt(V.tz, V.t)}${V.outside ? ', outside the series' : ''}`);
/** Birth ⇄ Transit: a SCRUB between the two instants (one frame: the layout is one function of the instant). */
function setMode(m, src) {
  if (m !== 'birth' && m !== 'instant') return; if (st.mode === m) return; st.mode = m; syncSeg();
  K.motion.scrub(`${ID}:mode`, () => render({ force: !!window.__perfRun, quiet: !!window.__perfRun, audit: true }));
  if (src === 'key' || src === 'click') announce(modeWords(st.V));
}
/** After a step: the instant, the focus graha's state, and the cycle events crossed since the last one. */
function sayInstant() {
  const V = st.V; if (!V || V.mode !== 'instant') return; const t = V.t; const t0 = st.saidT === null ? t : st.saidT; st.saidT = t;
  if (V.outside) { announce(`${fdt(V.tz, t)}: outside the series.`); return; }
  const lo = Math.min(t0, t), hi = Math.max(t0, t); const crossed = [];
  for (const p of CYC) { const seen = new Set(); for (const cy of D.cycles[p]) for (const x of cy.events) if (x.jdUt > lo && x.jdUt <= hi && !seen.has(x.id)) { seen.add(x.id); crossed.push([x.jdUt, `${GR[p].en}: ${(EV[x.kind] || [x.kind]).slice(0, 2).join(', ')}`]); } }
  crossed.sort((a, b) => a[0] - b[0]); const p = focusId();
  const parts = [fdt(V.tz, t)]; if (p && V.rows[p]) parts.push(spoken(p, V.rows[p]));
  if (t < t0) crossed.reverse();
  if (crossed.length) parts.push(`${t < t0 ? 'Crossed back over' : 'Crossed'}: ${crossed.slice(0, 3).map((x) => x[1]).join('; ')}${crossed.length > 3 ? `; and ${crossed.length - 3} more` : ''}`);
  if (V.edge) parts.push(`${V.edge === 'end' ? 'End' : 'Start'} of the series (now ${V.edge === 'end' ? '+' : '−'} 400 days)`); announce(`${parts.join('. ')}.`);
}
function clearSel(src) { if (!K.bus.state.focus) return; K.bus.select(null, src); announce('Selection cleared.'); }
function wire(root) {
  K.companion.link(root, c, () => render({ audit: true }));
  // the window across 1440 changes the motion table's column set (mtLayout): the resize rebuilds the table
  { const pn = root.querySelector('.sy-p.first'); let last = null; if (pn && window.ResizeObserver) new ResizeObserver(() => { const k = String(mtLayout().cp); if (last !== null && k !== last && st.V) companions(st.V); last = k; }).observe(pn); }   // a selection: the dial (focus accents, values), the companions, the inspector
  K.bus.on((type, _s, src) => {
    if (type === 'focus') { const p = focusId(); if (p && st.V && st.V.rows[p] && !window.__perfRun) announce(`${spoken(p, st.V.rows[p])}. Selected.`); return; }
    if (type !== 'instant') return;
    if (st.mode !== 'instant') { if (src !== 'time' && src !== 'reel') return; st.mode = 'instant'; syncSeg(); }   // a time-bar step (or N) in Birth turns the dial to Transit
    K.motion.scrub(`${ID}:scrub`, () => render({ force: !!window.__perfRun, quiet: !!window.__perfRun, audit: true }));
    if (!window.__perfRun) sayInstant();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[aria-label="Dial time"] button'); if (b) { setMode(b.dataset.v, 'click'); return; }
    if (e.target.closest('[data-mount="inspector"] .ins-h button')) clearSel('click');   // the inspector's Clear (kit request: the kit should wire it)
  });
  // radiogroups: one Tab stop each; ← / → (↑ / ↓) move and check (Dial time), Strength view keeps its single stop
  document.querySelectorAll('[aria-label="Strength view"] button').forEach((b) => b.setAttribute('tabindex', b.getAttribute('aria-checked') === 'true' ? '0' : '-1'));
  syncSeg();
  root.addEventListener('keydown', (e) => {
    const g = e.target.closest && e.target.closest('[aria-label="Dial time"]'); if (!g) return; const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); const m = st.mode === 'birth' ? 'instant' : 'birth'; setMode(m, 'key'); g.querySelector(`button[data-v="${m}"]`).focus(); }
  });
  // the motion table: ↑ / ↓ between rows (roving tabindex; the kit selects on Enter / Space)
  root.addEventListener('keydown', (e) => { const tr = e.target.closest && e.target.closest('.sy-mt tbody tr'); if (!tr || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return; e.preventDefault();
    const nx = e.key === 'ArrowDown' ? tr.nextElementSibling : tr.previousElementSibling; if (nx) { tr.setAttribute('tabindex', '-1'); nx.setAttribute('tabindex', '0'); nx.focus(); } });
  // a held ← / → plays at most 1 day per second (INSTRUMENTS §1.6; a held ⇧ step of 10 days, one per 10 s): the
  // key's auto-repeats between are taken here, before the kit's time bar steps on them (kit request: K.time should)
  addEventListener('keydown', (e) => { if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    const tg = e.target; if (tg.closest && tg.closest('input, textarea, select, [contenteditable], [role="slider"], [role="radiogroup"], [role="tablist"], [role="listbox"]')) return;
    const now = performance.now(); if (!e.repeat) { st.repT = now; return; }
    if (now - (st.repT || 0) < 1000 * (e.shiftKey ? 10 : 1)) { e.preventDefault(); return; } st.repT = now; }, true);
  addEventListener('keydown', (e) => { if (e.key !== 'Escape' || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return; if (e.target.closest && e.target.closest('input, textarea')) return; clearSel('key'); });
}

/* ---------------------------------------------------------------------------------------------
   Page
   --------------------------------------------------------------------------------------------- */
const SUBTITLE = 'Seen from the Earth at the centre (geocentric): each graha at its elongation from the Sun, the Sun fixed at the top. The tracks stand in kakṣyā order, outer to inner (Śani, Guru, Maṅgala, Sūrya, Śukra, Budha, Candra): the radius is that order, not a distance.';
function segV(label, items, cur) { let i = 0; return J.seg(label, items, cur).replace(/<button /g, () => `<button data-v="${items[i++][0]}" `); }
function page() {
  { const V = viewOf(st.mode); verdict(V); speak(V); }   // the spoken list before the card is built (a card collapsed on load is never drawn)
  const right = segV('Strength view', [['shadbala', sa('Ṣaḍbala')], ['av', sa('Aṣṭakavarga')], ['gati', sa('Gati')]], 'gati');
  const controls = segV('Dial time', [['birth', BIRTH_WORD], ['instant', 'Transit']], st.mode);
  const card = K.card({ id: ID, title: 'Sūryāntara Dial', deva: 'सूर्यान्तर', caption: `Earth at centre · <span title="${esc(SUBTITLE)}">elongation from the Sun</span> · ${sa('kakṣyā')} order · Sun at top`, controls, aria: 'Sūryāntara Dial', minW: compact() ? 554 : 634 });
  const col = `<div class="icol"><section class="panel sy-p first" data-min-w="${compact() ? MT_MIN[0] : MT_MIN[1]}" aria-label="Gati: the motion table"><div class="slot-h"><div class="r1"><span class="vname">${sa('Gati')}${J.deva('गति')}</span><span class="grow"></span><span class="h-note sy-mt-when"></span></div></div><div class="lower" data-sy="mt"></div></section>`
    + `<section class="panel sy-p grow-y" aria-label="The focus graha's cycle with the Sun"><div class="slot-h"><div class="r1 sy-cy-h"></div></div><div class="lower" data-sy="cy"></div></section>`
    + '<div class="sr-only" aria-live="polite" id="sy-live"></div></div>';
  return K.shell({ canvas: `${atNoteHtml()}<div class="irow sy">${card}${col}</div>`, right, section: 'Strength', label: 'Strength · Gati' });
}
/** ?sweep=1: the page's own sweep (round-2 review; kit request: a gate job that waits for it). Transit at every whole
    day of the series (now ± 400 d), each laid out and audited as a step would be (placeAudit and the kit's audits);
    then, for an unknown birth time, every graha selected after a step (the inspector's birth-day block, held by
    inspectorUnknownAudit). Any failure is an error (__errors); __verify.instruments.suryantara.sweep records the days,
    the days with errors, the days with a label without a leader more than RING_MAX px from its dot or capsule
    (labelsFar; its name alone: namesFar) or across the Sun from it (labelsAcrossSun) or not ASSOC px nearer its own dot
    than any other dot or the ☉ (labelsNotOwn, lane-end labels included), with a label or leader beyond the rim
    (labelsOutside), with a chevron across its band's end or the Sun from its dot (chevronsApart), with a label on a
    leader across the Sun from its dot (leadersAcrossSun) or on its own track past its own end tick (leadersApart), a
    leader along its own track (leadersChord), a leader within LEAD_SUN px of the ☉ (leadersNearSun) or
    across more than LEAD_BANDS other grahas' bands (leadersBands3), all required 0 (each is an audit error too); the
    greatest such distances (unledMax, nameMax, leadMax, leaderSunMin), and the floor's use (leaders beneath a band,
    leaders across two bands, tier-4 and tier-5 labels). Run in batches so the page stays live; sweep.done marks the end, and the view returns to where it was. */
function sweepAll() {
  const vi = VI(); const R = (vi.sweep = { done: false, days: 0, errorDays: [], labelsFar: 0, namesFar: 0, labelsNotOwn: 0, labelsAcrossSun: 0, labelsOutside: 0, chevronsApart: 0, leadersAcrossSun: 0, leadersApart: 0, leadersChord: 0, leadersNearSun: 0, leadersBands3: 0, leadersBands2: 0, unledMax: 0, nameMax: 0, leadMax: 0, leaderSunMin: Infinity, bandLeaders: 0, tier4: 0, tier5: 0, inspector: 0 });
  const m0 = st.mode, t0 = K.bus.instantJd(); st.mode = 'instant'; syncSeg(); let k = 0;
  const step = () => {
    for (let n = 0; n < 40 && W0 + k <= W1; n++, k++) { K.bus.state.instant = W0 + k; const e0 = window.__errors.length; try { render({ audit: true }); } catch (e) { K.util.err(`instrument ${ID}: sweep day ${k}: ${e.message}`); }
      R.days++; if (window.__errors.length > e0) R.errorDays.push([k, window.__errors.slice(e0, e0 + 2).join(' | ').slice(0, 160)]);
      const v = VI(); if (v.labelsFar) R.labelsFar++; if (v.namesFar) R.namesFar++; if (v.labelsNotOwn) R.labelsNotOwn++; if (v.labelsAcrossSun) R.labelsAcrossSun++; if (v.labelsOutside) R.labelsOutside++; if (v.chevronsApart) R.chevronsApart++;
      if (v.leadersAcrossSun) R.leadersAcrossSun++; if (v.leadersApart) R.leadersApart++; if (v.leadersChord) R.leadersChord++; if (v.leadersNearSun) R.leadersNearSun++; if (v.leadersBands3) R.leadersBands3++; if (v.leaderBandsMax >= 2) R.leadersBands2++; R.leadMax = Math.max(R.leadMax, v.leadMax || 0); if (v.leaderSunMin !== null) R.leaderSunMin = Math.min(R.leaderSunMin, v.leaderSunMin);
      R.unledMax = Math.max(R.unledMax, v.ringMax || 0); R.nameMax = Math.max(R.nameMax, v.nameMax || 0); if (v.leaderUnderBand) R.bandLeaders++; if (v.labelTiers && v.labelTiers[4]) R.tier4++; if (v.labelTiers && v.labelTiers[5]) R.tier5++; }
    if (W0 + k <= W1) { setTimeout(step, 0); return; }
    if (!TK) for (const p of PLANETS) { K.bus.setInstant(W0 + 7 * (PLANETS.indexOf(p) + 1), 'time'); K.bus.select({ kind: 'graha', id: p }, 'click'); R.inspector++; }
    st.mode = m0; syncSeg(); K.bus.state.instant = t0; render({ audit: true }); vi.sweep = R; R.done = true;
  };
  step();
}
K.MOUNTS[ID] = () => render({ first: true, audit: st.booted });   // the first mount's audits run after the wiring (with the inspector, for T-EQ)
K.boot(page, (root) => {
  wire(root); K.time.configure({ step: 1, bigStep: 10, min: W0, max: W1, stepLabel: '1 day', bigLabel: '10 days' });
  st.booted = true; inspectorSection(); audit();
  if (qs.get('sweep') === '1') setTimeout(sweepAll, 0);
  window.__sy = { laneEndCands, labelEnd, chevPlaces, render, st, audit, inspectorSection, viewOf, setMode, D, blocked, labelShape, labelBlocked, leaderOf, marks, hairHits, circleIn, fmtE, rowAt, geometry, eOf, boxDist, dotGap, segBoxDist, build, layout, spokenLines };
  // tools/perf.cjs: "scrub" = Transit across the 800-day window (no MORPH: Birth ⇄ Transit is a SCRUB too)
  window.__perf = { id: ID,
    scrub: (i, n) => { if (st.mode !== 'instant') { st.mode = 'instant'; syncSeg(); } K.bus.setInstant(W0 + ((W1 - W0) * i) / n, 'perf'); },
    morph: null,
    reset: () => { st.mode = MODE0; syncSeg(); K.bus.setInstant(INSTANT0, 'perf'); render({ audit: true }); } };
  // the reel: ?reel=1 loads at now + frame × 360 d; __setFrame(f) moves it (kit tweens, if any, move too)
  const kitSetFrame = window.__setFrame;
  window.__setFrame = (f) => { const n = kitSetFrame(f); if (REEL) K.bus.setInstant(reelT(+f), 'reel'); return n; };
}, { states: ['ref', 'c2', 'polar', 'unknown'], gateModes: [{ mode: 'transit' }] });   // the gate also loads Transit (the time bar's instant: now)
})();
