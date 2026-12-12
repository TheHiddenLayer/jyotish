/* =============================================================================================
   01 Pañcāṅga Orrery (INSTRUMENTS T1-01, I02). One dial that holds the five limbs at a view instant:
     F1 (sky) rings   sign band · nakṣatra band (pāda ticks, gaṇḍānta, janma) · yoga ring on the Sun–Moon midpoint
     F2 (Sun-locked)  tithi bezel · karaṇa bezel (one shared edge: every tithi boundary is a karaṇa boundary); the
                      bezel's zero lies on the Sun hand; a fill change on them means pakṣa and nothing else
     hands            Sun (☉ at r 64), Moon (a plain body marker at r 88); the hub MoonDisc is the one phase disc, its
                      lit limb turned to the Sun hand; both hands stop at the nakṣatra band so no label can ever cut them
     pakṣa            the hub's two tones as a 2 px band on the shared bezel edge: Moon-lit under the Śukla half,
                      Moon-unlit under the Kṛṣṇa half (each scheme shows the tone that contrasts, as the MoonDisc does)
     yoga             the copy of the current cell that bisects the hands is outlined, and its pointer runs inward as a
                      construction radial: yoga = ½(Sun + Moon) is drawn, not stated
     kṣaya / vṛddhi   in words only (readout line 3, the limb list's chips, the spoken list, the inspector): ruling R-C
                      moved the udaya layer (the cycles' sunrise ticks, the kṣaya / vṛddhi flags on them, the open tick
                      near a boundary) and the avoid hatch to Tier 2 (INSTRUMENTS §3) after three blind reads could not
                      read them from the drawing; the engine's sunrises still check every stated flag (udayaCheck)
   Year scope: the Sun's amānta year on an Archimedean spiral (new moons, saṃkrānti spokes, the adhika lunation, its
   margin callout). Month labels are placed in the frame's own polar coordinates and kept as the frame turns (Sun-view
   scrub, Play): one moves only where its place stops being clear, to the nearest clear place, and cross-fades; a
   callout left in a narrower form widens again at rest (yearPack, settleYear). A MORPH flies every label from where
   it is drawn to the target's fresh placement (yearFlight). Each month is selectable (label, run, table row, ↑↓).
   Companions (first-class, linked by selection): Day scope, the Today panel's header, day scroll, limb list, kāla
   strip and calendar lines for the Hindu day containing the instant (panchanga §15.14); Year scope, the amānta month
   table (māsa, opening new moon, saṃkrāntis, adhika / kṣaya follows).
   Data: K.state.page('orrery'), the selected state's own file (tools/gen_01-pancanga-orrery.py: Swiss Ephemeris through
   oracle/py; PA1 series, PA2 cycles, PA3 year, PA4 karaṇa names and fixed flags, PA5 yoga vṛddhi, and the day
   records): ref, c2 and unknown at the app's Pañcāṅga place (the home place) with that chart's janma (and Lagna, from
   K.state.c, only when the birth time is known); polar at the polar birthplace (no home place set), whose cycles that
   hold a day without sunrise carry no udaya classification (no kṣaya or vṛddhi; the readout says so). The page maps those numbers to
   geometry and formats them; it computes no astrology (D24). Kit extensions local to this page (kit.js is shared and
   unchanged): a scalar Hermite (the kit's wraps mod 360), multi-segment registered paths, registered stroked sector
   outlines, a radial time frame (T-TIME on the spiral), the rule-line ladder and its plain-text title.
   ============================================================================================= */
(function () {
'use strict';
const { J, K, INST } = window;
const O = K.state.page('orrery'); const c = K.state.c; const TIME_KNOWN = K.state.timeKnown;
const { esc, sa, deva, SIGNS, NAK, GR, YOGA_DEVA, MASA, RITU, VARA, WEEKDAY, MONTH } = J;
/* Text widths with every digit read as 0: J.tw measures with tabular figures, where each digit has one advance and no
   kerning, so the width is the same (checked exact, 0 px, on every digit-bearing string the page measures in both
   scopes); a time or an angle that changes each frame then hits the metric cache instead of measuring a DOM text
   mid-frame (each miss after a write forces a layout). OrrScene measures the dial's runs the same way; the drawn text
   keeps its digits, and the kit's width audit (data-w against getComputedTextLength) still reads every one. */
const DIG = /[0-9]/g;
/* Batched measure (first paint): J.tw lays the page out once per string it has not met (it sets one SVG text and reads
   its length), so a cold render paid ~100 layouts for its labels, readout and legend. twBatch measures a list the same
   way (an SVG text per string in a hidden svg in the body, the weight and size of the font spec, font-family
   var(--font-ui) for Inter, tabular figures, no letter spacing: J.tw's own settings) with every string set at once and
   read after one layout; tw reads its cache first and J.tw measures the rest. The audit holds every cached width to
   J.tw's (twCheck: equal to 1e-6 px), so the batch can never draw a box J.tw would not. */
const PTW = new Map(); let PTW_SVG = null; const SVGNS = 'http://www.w3.org/2000/svg';
const nbs = (t) => t.replace(/^ +| +$/g, (m) => '\u00a0'.repeat(m.length)); // the kit's nb: edge spaces kept as no-break spaces
function twBatch(pairs) {
  const need = []; for (const [t0, f] of pairs) { if (t0 === undefined || t0 === null || t0 === '') continue; const t = nbs(String(t0)).replace(DIG, '0'); const k = `${f}|${t}`; if (!PTW.has(k)) { PTW.set(k, null); need.push([k, t, f]); } }
  if (!need.length) return;
  if (!PTW_SVG) { PTW_SVG = document.createElementNS(SVGNS, 'svg'); PTW_SVG.setAttribute('aria-hidden', 'true'); PTW_SVG.setAttribute('width', '1'); PTW_SVG.setAttribute('height', '1');
    PTW_SVG.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none'; document.body.appendChild(PTW_SVG); }
  const els = need.map(([, t, f]) => { const [w, sz, ...fam] = f.split(' '); const fm = fam.join(' '); const e = document.createElementNS(SVGNS, 'text'); const q = e.style;
    q.fontWeight = w; q.fontSize = sz; q.fontFamily = fm === 'Inter' ? 'var(--font-ui)' : fm; q.fontVariantNumeric = 'tabular-nums'; q.letterSpacing = 'normal'; e.textContent = t; return e; });
  PTW_SVG.replaceChildren(...els); need.forEach(([k], i) => PTW.set(k, els[i].getComputedTextLength())); PTW_SVG.replaceChildren();
}
const tw = (t, f, ls = 0) => { const s = String(t).replace(DIG, '0'); if (!ls) { const v = PTW.get(`${f}|${s}`); if (v !== undefined && v !== null) return v; } return J.tw(s, f, ls); };
/** The batch's widths against J.tw's, each entry once (never in a timed region: the cold mount's in K.boot's after,
    before data-ready; later ones deferred after each audit); a width that differs by more than 1e-6 px is an error. */
const PTW_OK = new Set();
function twCheck() { const V = window.__verify.instruments[ID]; const q = V && (V.twBatch || (V.twBatch = { checked: 0, bad: 0 }));
  for (const [k, v] of PTW) { if (v === null || PTW_OK.has(k)) continue; PTW_OK.add(k); const i = k.indexOf('|'); const f = k.slice(0, i), t = k.slice(i + 1); const j = J.tw(t, f); if (q) q.checked++;
    if (Math.abs(j - v) > 1e-6) { if (q) q.bad++; K.util.err(`instrument ${ID}: the batched width of “${t}” (${f}) is ${v} px, J.tw measures ${j} px`); } } }
/** The dial's runs measured as the kit's Scene.measure does (the edge spaces kept, each run's dx added), each run through tw. */
class OrrScene extends K.Scene { measure(runs) { let adv = 0, dx = 0, fs = 0; for (const r of runs) { adv += tw(nbs(String(r[0])), r[1]); dx += r[3] || 0; fs = Math.max(fs, parseFloat(r[1].split(' ')[1])); } return { w: adv + dx, adv, fs }; } }
/* the yoga names come with the data (tools/gen_01-pancanga-orrery.py: the oracle's catalogue, Brahmā → Brahma to match
   the spec table and the Devanagari ब्रह्म beside it, each checked there); the shared catalogue (../js/core.js) still
   spells 25 'Brahmā' (its correction is requested in the report) */
const YOGA = O.names.yoga;
const { r3, sdiff, mod360, grow, qs } = K.util;
const r6 = (v) => Math.round(v * 1e6) / 1e6; // time-bearing Year marks: 1e-6 px ≈ 0.26 s on the spiral
/** K.sectorPath at 1e-6 px: the elapsed wash's edge is the instant (K's 1e-3 px ≈ 1.6 s of elongation at r 142). */
function sector6(f, v0, v1, rIn, rOut) {
  const a = f.pt(v0, rOut), b = f.pt(v1, rOut), c = f.pt(v1, rIn), d = f.pt(v0, rIn); const large = Math.abs(v1 - v0) > 180 ? 1 : 0; const so = f.sense < 0 ? 0 : 1;
  return `M${r6(a[0])} ${r6(a[1])}A${rOut} ${rOut} 0 ${large} ${so} ${r6(b[0])} ${r6(b[1])}L${r6(c[0])} ${r6(c[1])}A${rIn} ${rIn} 0 ${large} ${1 - so} ${r6(d[0])} ${r6(d[1])}Z`;
}
const ID = 'orrery'; const RAD = Math.PI / 180;
/* the place's civil zone: the generator's tz database table (zoneinfo: every offset change from 400 days before the
   reference instant to 400 after, exact to the second), so each printed instant takes the offset and abbreviation in
   force at it (Europe/Oslo: CEST to 2026-10-25 01:00 UT, CET after it, CEST again from 2027-03-28 01:00 UT) */
const ZT = O.zones.table;
const zoneOf = (jd) => { let e = ZT[0]; for (let i = 1; i < ZT.length && ZT[i].from <= jd; i++) e = ZT[i]; return e; };
const offAt = (jd) => zoneOf(jd).offset; const znAt = (jd) => zoneOf(jd).abbr;
/* I2: the dial turns the way the chart beside it reads (?style=, display.wheel.direction / ?wheelDir= override it).
   Unknown birth time: no Lagna (T-STATE), so no Lagna tick and no Lagna-east orientation. */
const WS = K.frame.wheelSetting(c, K.frame.chartStyle()); const DIR = WS.direction; const SENSE = DIR === 'anticlockwise' ? -1 : 1; const ASC = TIME_KNOWN ? c.lagna.lon : null;
/* janma: the chart's Moon nakṣatra (chart basis); unknown birth time: the engine's candidates over the birth day */
const JAN = O.janma; const isJanma = (n) => JAN.candidates.includes(n);
const janmaWords = () => (JAN.undetermined ? `Janma nakṣatra undetermined: ${JAN.candidates.map((n) => NAK[n].iast).join(' or ')} (the birth time is unknown; the Moon is in each on the birth day)`
  : `Janma nakṣatra ${NAK[JAN.nakshatra].iast} (the chart's Moon${JAN.basisDiffers ? `; janma: chart basis ${AYAN[JAN.chartAyanamsa] || JAN.chartAyanamsa}, the calendar's ${AYAN[JAN.calendarAyanamsa] || JAN.calendarAyanamsa}` : ''})`);
const PLACE = O.place.name;
/* ?labels=hi: the ring labels in Devanagari (K.label, display §2) */
const LBL = K.label; const LANG = LBL.lang; const SIGN_LANG = LBL.hi ? LANG : undefined;
const NAK_W = K.ring.NAK_W, PADA_W = K.ring.PADA_W, YOGA_W = 20 / 3; const NAK_SHORT = K.ring.NAK_SHORT_IAST;
const YOGA_SEC = 24000; // a yoga cell, 6°40′, in whole arc-seconds (R-D: its boundaries print from integers)
/* T1-01 geometry (px from the dial centre). Changes from the spec table, each measured: the tithi and karaṇa bezels
   share r 113 (2 px apart they read as a doubled line); a label moves off its nominal radius at most LAB_CAP px, or
   sideways inside its cell, only to clear the Moon hand (the current numeral) or a pāda mark; the hands end at r 166,
   the nakṣatra band's inner edge (on to r 202 they would break round a nakṣatra label every half nakṣatra); the hub
   MoonDisc is r 22 (r 28 outweighed the hands it sits under) and is the dial's one phase disc: the Moon hand carries a
   plain r 4 body marker (two grey discs read as two Moons, or the hub as the Earth); the pakṣa band is 2 px (pk) inside
   the shared bezel edge, on the karaṇa side; pāda ticks are 3 px on the band's outer edge (r 199–202). */
const R0 = Object.freeze({ b: 232, s: 202, sLab: 217, n: 166, nLab: 184, pd: 199, yo: 162, yi: 146, to: 142, tLab: 128, ti: 113, ko: 113, ki: 98, pk: 2, disc: 22, h0: 28, h1: 166, hub: 94, sunG: 64, moonG: 88, moonR: 4 });
/* the radii drawn: R0 × the dial's scale (geometry: a short body scales the dial, never its text); the pakṣa band, the
   Moon's body marker and the pāda ticks (3 px) keep their size */
const R = { ...R0 }; const R_FIXED = new Set(['pk', 'moonR']);
const INSET = 1.5; // px: the janma outline stands this far inside its cell's edges (on them it would merge with the current outline)
const LAB_CAP = 2; // px a ring label may move off its nominal radius to clear the hand or a pāda mark
const YOGA_BOTH = 3; // ° from Pūrṇimā within which both yoga copies bisect the (nearly opposed) hands
const RY0 = Object.freeze({ r0: 60, span: 130, spoke1: 202 }); const RY = { ...RY0 };
const STUB = 8; // a furniture piece shorter than this, left between two labels, reads as a glyph: dropped
const ORDER = ['sign', 'nakshatra', 'yoga', 'tithi', 'karana'];
const LIMB = { sign: ['Rāśi', 'राशि'], nakshatra: ['Nakṣatra', 'नक्षत्र'], yoga: ['Yoga', 'योग'], tithi: ['Tithi', 'तिथि'], karana: ['Karaṇa', 'करण'] };
/* display catalog for the engine's karaṇa names (PA4: the UI never derives a name, it only spells it) */
const KAR = { Kimstughna: ['Kiṃstughna', 'किंस्तुघ्न'], Bava: ['Bava', 'बव'], Balava: ['Bālava', 'बालव'], Kaulava: ['Kaulava', 'कौलव'], Taitila: ['Taitila', 'तैतिल'], Gara: ['Gara', 'गर'],
  Vanija: ['Vaṇija', 'वणिज'], Vishti: ['Viṣṭi', 'विष्टि'], Shakuni: ['Śakuni', 'शकुनि'], Chatushpada: ['Catuṣpada', 'चतुष्पद'], Naga: ['Nāga', 'नाग'] };
const AYAN = { LAHIRI: 'Lahiri', RAMAN: 'Raman', KRISHNAMURTI: 'Krishnamurti', YUKTESHWAR: 'Yukteshwar', TRUE_PUSHYA: 'True Puṣya', SURYASIDDHANTA: 'Sūryasiddhānta' };
const SUNRISE = { hinduGeometric: 'Hindu geometric', discCentreRefracted: 'disc centre, refracted', upperLimbRefracted: 'upper limb, refracted' };
/* panchanga §14.3: the UI names the system next to every ayana and ṛtu value ([shown, title]) */
const AYANA_SYS = { sidereal: ['sidereal', 'sidereal (Makara/Karka saṃkrānti)'], tropical: ['tropical', 'tropical (solstices)'] };
const RITU_SYS = { lunar: ['lunar months', 'lunar months (the amānta month names the ṛtu)'], solarSidereal: ['sidereal Sun', 'sidereal Sun (two signs per ṛtu)'], solarTropical: ['tropical Sun', 'tropical Sun (two signs per ṛtu)'] };
const SET = O.meta.settings; const AY = AYAN[SET.calendarAyanamsa] || SET.calendarAyanamsa; const SRN = SUNRISE[SET.sunriseDefinition] || SET.sunriseDefinition;
/** The fixed karaṇas of cells 58–60 in the engine's own order (O.karana.names, PA4: the order setting names them; the
    page only spells them). */
const KO = O.karana.names.slice(57, 60).map((n) => (KAR[n] || [n])[0]);
const ABHIJIT_NONE = `No Abhijit muhūrta on Wednesday under panchanga.abhijit.wednesday = ${SET.abhijitWednesday} (§15.3)`;
const HORA_SYS = SET.horaSystem === 'unequal' ? 'unequal horās: daytime ÷ 12 from sunrise, night ÷ 12 from sunset' : `${SET.horaSystem} horās`;
const AVOID_YOGA = [YOGA.indexOf('Vyatīpāta'), YOGA.indexOf('Vaidhṛti')];
const FAULT = qs.get('fault');
const SEC = 1 / 86400;
/* the window opens on a new moon: the reachable start is 1 s after it, so the instant always lies inside an element
   span on every half-open lookup (the generator gives each boundary one instant everywhere) */
const Wlo = O.window[0] + SEC, Whi = O.window[1] - 1 / 1440;
const clampT = (t) => Math.min(Whi, Math.max(Wlo, t));

/* ---------------------------------------------------------------------------------------------
   Series (PA1): the kit's Hermite for longitudes (mod 360); a scalar Hermite for the phase k, which must not wrap
   --------------------------------------------------------------------------------------------- */
function bsearch(ts, t) { let lo = 0, hi = ts.length - 1; if (t < ts[0] || t > ts[hi]) return -1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m; } return lo; }
function hermiteScalar(ts, y, v, t) {
  const i = bsearch(ts, t); if (i < 0) return null; const j = Math.min(i, ts.length - 2);
  const h = ts[j + 1] - ts[j], s = (t - ts[j]) / h, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * y[j] + (s3 - 2 * s2 + s) * h * v[j] + (-2 * s3 + 3 * s2) * y[j + 1] + (s3 - s2) * h * v[j + 1];
}
function linear(ts, y, t) { const i = bsearch(ts, t); if (i < 0) return null; const j = Math.min(i, ts.length - 2); const s = (t - ts[j]) / (ts[j + 1] - ts[j]); return y[j] + (y[j + 1] - y[j]) * s; }
const SM = O.sunMoon;
function skyAt(t) {
  const s = K.series.sunMoonAt(SM, t); if (!s || s.moon === null || s.elong === null) return null;
  const k = Math.max(0, Math.min(1, hermiteScalar(SM.jdUt, SM.phaseK, SM.phaseKRate, t)));
  return { ...s, k, moonRate: linear(SM.jdUt, SM.moonSpeed, t), elongRate: linear(SM.jdUt, SM.elongRate, t) };
}
const YS = O.year.sun; // the month bounds and the daily series ends differ by rounding (~1e-8 d): clamp within 1e-6 d
const yearSunAt = (t) => { const a = YS.jdUt[0], b = YS.jdUt[YS.jdUt.length - 1];
  const tt = t < a && a - t < 1e-6 ? a : t > b && t - b < 1e-6 ? b : t; return K.series.atSampled(YS.jdUt, YS.lon, YS.speed, tt); };

/* ---------------------------------------------------------------------------------------------
   Engine records at an instant (PA2 cycles, the day records of §15.14, PA3 saṃkrāntis)
   --------------------------------------------------------------------------------------------- */
/* the day record whose span holds t (panchanga §15.14, the generator's spans, checked there against the oracle's
   vedicDayPanchanga and here against its samples, O.dayProbe): sunrise → next sunrise; a sunrise with none after it,
   sunrise + 1 day; no sunrise, the local-mean civil day less what a sunrise record holds. Every instant has one record. */
const dayAt = (t) => O.days.find((d) => d.span.start <= t && t < d.span.end) || null;
/* PS §15.0.2: noSun, the date has no sunrise (vāra, udaya, kālas, horās, choghaḍiyā and the calendar need one); partial,
   a sunrise without a next sunrise or a sunset: the record keeps everything but what flags.unavailable names */
const noSun = (d) => !!d && d.sun.sunrise === null;
const partial = (d) => !!d && d.sun.sunrise !== null && d.flags.unavailable.length > 0;
const unav = (d, k) => !!d && d.flags.unavailable.includes(k);
/** What a partial day lacks, in words (PS §15.0.2: no next sunrise, the night's items; no sunset, the day's too). */
const partialWords = (d) => (d.sun.sunset === null ? 'no sunset: the kālas, horās and choghaḍiyā unavailable' : 'no next sunrise: night items unavailable');
/** A cycle with udaya classification: every day that meets it has a sunrise and a next sunrise at the place. */
const udayaOk = (y) => !!y && y.udaya !== false;
const listOf = (d, k) => d[k].concat((d.following && d.following[k]) || []);
const elAt = (d, k, t) => listOf(d, k).find((e) => e.start <= t && t < e.end) || null;
const cycleAt = (limb, t) => O.cycles[limb].find((y) => y.start <= t && t < y.end) || null;
/** The cycle element that is this day-record span (same index, same start: the generator emits one instant per
    boundary; 1 s is only a guard), with its cycle. */
const CYC_EL = {}; for (const limb of ['tithi', 'nakshatra', 'yoga']) CYC_EL[limb] = O.cycles[limb].flatMap((y) => y.elements.map((e) => ({ e, y })));
const cycOf = (limb, span) => (span ? CYC_EL[limb].find((x) => x.e.index === span.index && Math.abs(x.e.start - span.start) < SEC) || null : null);
const sunSignAt = (t) => { let s = null; for (const x of O.year.sankrantis) if (x.jdUt <= t) s = x.sign; return s; };
/** A series value held inside the engine's cell [lo, lo + w) on a circle of period P, EDGE (1e-9°) clear of both
    edges: inside by more, unchanged; otherwise to lo + EDGE or lo + w − EDGE, whichever edge is nearer. A cell edge
    k · 40/3 is no float, so a value on it (or a hair inside it) truncates to the previous cell's minute: 1e-9° (3.6 µ″,
    far under the series' own 1e-7°) clears every float edge, so the printed degree and share always read inside the
    cell they name (textCheck parses the printed text back to whole arc-minutes and holds it to the cell, R-D). A value
    already in [0, P) is returned as computed, never re-wrapped (a re-wrap of 53.333333333333336 gave
    53.333333333333314: Vṛṣabha 23°19′ beside Mṛgaśirā). */
const EDGE = 1e-9;
/** The pāda (1–4) of the nakṣatra span e at t, from the engine's pāda ends (padaEnds[3] is the span's end); 0 when t
    lies past them. One source for the aria label, the spoken list, the limb list, reconcile and textCheck. */
const padaOf = (e, t) => (e.padaEnds ? e.padaEnds.findIndex((x) => t < x) + 1 : 0); // a day record's following spans carry none
function intoCell(v, lo, w, P = 360) {
  const a = (((v - lo) % P) + P) % P; if (a >= EDGE && a <= w - EDGE) return v;
  const e = a < w ? (a < EDGE ? lo + EDGE : lo + w - EDGE) : a - w <= P - a ? lo + w - EDGE : lo + EDGE;
  return e >= 0 && e < P ? e : ((e % P) + P) % P;
}
/** The values the page states and draws: the Hermite series (PA1) held inside the elements the engine names at t. The
    series and the engine's element instants agree to ~1e-7° but not to the instant: within a few ms of a boundary the
    series can stand a hair on the far side of it (E 359.9999999979° 2 ms after the engine's new moon). Each value is
    moved into its engine cell (E into the tithi and karaṇa, λ☾ into the nakṣatra and the Moon's sign, λ☉ into the
    Sun's sign, m = Y/2 into the yoga, mod 180°), so no readout, share, label or spoken line contradicts the element it
    names. λ☾ also goes into the pāda the engine's padaEnds name (padaOf: the aria label, the spoken list and the limb
    list print it), the narrowest of its cells: a pāda lies inside one nakṣatra and one sign (every sign edge is a pāda
    edge, and the generator solves each edge once, so the sign change and the pāda end are one instant). nowCheck holds
    the raw series to the engine (≤ 1e-4°), so a real disagreement still withholds the dial. */
function reconcile(sm, cur, sunSign, t) {
  if (!sm) return sm; let { elong, moon, sun, yogaSum } = sm;
  if (cur && cur.tithi) elong = intoCell(elong, 12 * cur.tithi.index, 12);
  if (cur && cur.karana) elong = intoCell(elong, 6 * cur.karana.index, 6);
  if (cur && cur.nakshatra) moon = intoCell(moon, cur.nakshatra.index * NAK_W, NAK_W);
  if (cur && cur.sign) moon = intoCell(moon, 30 * cur.sign.index, 30);
  if (cur && cur.nakshatra) { const q = padaOf(cur.nakshatra, t); if (q) moon = intoCell(moon, (4 * cur.nakshatra.index + q - 1) * PADA_W, PADA_W); }
  if (sunSign !== null && sunSign !== undefined) sun = intoCell(sun, 30 * sunSign, 30);
  if (cur && cur.yoga) yogaSum = 2 * intoCell(yogaSum / 2, cur.yoga.index * YOGA_W, YOGA_W, 180);
  return elong === sm.elong && moon === sm.moon && sun === sm.sun && yogaSum === sm.yogaSum ? sm : { ...sm, elong, moon, sun, yogaSum };
}
function model(t) {
  const raw = skyAt(t); const day = dayAt(t);
  const cur = day ? { tithi: elAt(day, 'tithi', t), nakshatra: elAt(day, 'nakshatra', t), yoga: elAt(day, 'yoga', t), karana: elAt(day, 'karana', t),
    sign: day.moonRashi.find((m) => m.start <= t && t < m.end) || null, hora: day.horas.find((h) => h.start <= t && t < h.end) || null, noSun: noSun(day), partial: partial(day) } : null;
  // the cycle of each ring is the one that holds the current element's own span: the dial, the inspector and the limb
  // list then name the same element at every instant, boundaries included
  const cyc = {}; for (const limb of ['tithi', 'nakshatra', 'yoga']) { const x = cur && cycOf(limb, cur[limb]); cyc[limb] = x ? x.y : cycleAt(limb, t); }
  const sunSign = sunSignAt(t);
  return { t, sm: reconcile(raw, cur, sunSign, t), raw, day, cyc, cur, sunSign };
}
/** The current tithi's elapsed share in [0, 1): the Moon hand's place in its 12° cell (the reconciled E). */
const shareOf = (M) => (M.sm.elong - 12 * M.cur.tithi.index) / 12;
/** Every degree the page prints for the instant, as printed (one source: the readout, the spoken list, the inspector
    and textCheck all take these strings): λ☉ and λ☾ in their engine signs (J.dm, J.spokenDeg on the in-sign part), the
    elongation (J.absDm, J.spokenDeg) and the share (truncated to 0.1 %). Engine values keep the truncation rule. */
const spokenIn = (lon, s) => J.spokenDeg(mod360(lon) - 30 * s);
function said(M) {
  const sm = M.sm, cur = M.cur || {}; const ms = cur.sign ? cur.sign.index : null;
  return { sun: J.dm(sm.sun), moon: J.dm(sm.moon), elong: J.absDm(sm.elong), sunSp: M.sunSign !== null ? spokenIn(sm.sun, M.sunSign) : null, moonSp: ms !== null ? spokenIn(sm.moon, ms) : null,
    elongSp: J.spokenDeg(sm.elong), pct: cur.tithi ? J.truncFixed(shareOf(M) * 100, 1) : null };
}
/** The cycle element (index, span, kṣaya, vṛddhi) behind a ring cell. */
const cycEl = (M, limb, i) => (M.cyc[limb] ? M.cyc[limb].elements.find((e) => e.index === i) : null);
/** The karaṇa span of cell i inside the tithi cycle, from the day records (engine). */
function karanaSpan(M, i) {
  const y = M.cyc.tithi; if (!y) return null;
  for (const d of O.days) for (const k of listOf(d, 'karana')) if (k.index === i && k.start >= y.start - 1e-9 && k.end <= y.end + 1e-9) return k;
  return null;
}
/** The near copy of the yoga midpoint: of m = Y/2 and m + 180°, the one that bisects the smaller angle between the
    hands (geometry of the two engine longitudes; the yoga index is the engine's). */
const nearMid = (sm) => { const m = sm.yogaSum / 2; const bis = sm.sun + sdiff(sm.moon, sm.sun) / 2; return Math.abs(sdiff(m, bis)) <= 90 ? m : m + 180; };

/* ---------------------------------------------------------------------------------------------
   Page state; query: ?view=sun ?wheel=lagna-left ?scope=year ?at=<jd> ?focus=<limb> ?morph=sun|orient (+ ?frame=)
   --------------------------------------------------------------------------------------------- */
const QW = qs.get('wheel'); const QA = +qs.get('at');
/* the slot opens on the four kālas every pañcāṅga prints (Rāhu kāla, Yamagaṇḍa, Gulika kāla, Abhijit); choghaḍiyā, a
   regional supplement, behind its segment (?kc=chog) */
const st = { kc: qs.get('kc') === 'chog' ? 'chog' : 'kala', view: qs.get('view') === 'sun' ? 'sun' : 'sky', orient: !TIME_KNOWN ? 'aries-top' : QW === 'aries-top' || QW === 'lagna-left' ? QW : WS.orientation, scope: qs.get('scope') === 'year' ? 'year' : 'day',
  phi: null, morph: null, S: null, M: null, F: null, g: null, labTarget: null, mot: null, fadeEnd: 0, yXf: {}, yScreen: null, yHidden: 0, limbKey: {}, limbAt: {}, limbChg: {}, limbOld: {}, limbFit: {}, play: null, drag: null, hold: null, spoken: null, auditT: 0 };
if (QA && isFinite(QA)) K.bus.state.instant = clampT(QA);
{ const t0 = clampT(K.bus.instantJd()); const ci = O.year.months.findIndex((m) => m.start <= t0 && t0 < m.end); // the scope's own selection: Year the instant's month, Day a limb
  K.bus.state.focus = st.scope === 'year' && ci >= 0 ? { kind: 'masa', i: ci } : { kind: 'limb', limb: ORDER.includes(qs.get('focus')) ? qs.get('focus') : 'tithi', cell: null }; }
const tView = () => clampT(K.bus.instantJd());
const phiTarget = (view, orient, sunLon) => (view === 'sun' ? -90 - SENSE * sunLon : K.frame.wheelTheta(0, orient, DIR, ASC));
/** The rotation drawn now: an in-flight MORPH (its eased progress, retargeted on the live Sun so the Sun view stays
    exact under SCRUB and Play) or the settled view. A scrub, key or click during a MORPH draws the in-flight frame. */
function phiNow(sunLon) {
  const m = st.morph; if (!m) return phiTarget(st.view, st.orient, sunLon);
  return m.from + sdiff(phiTarget(m.view, m.orient, sunLon), m.from) * m.v;
}
function frames(g, phi, sunLon) {
  const sky = K.frame.circle('sky', { cx: g.cx, cy: g.cy, orientation: 'aries-top', direction: DIR, rot: phi + 90, name: 'sky' });
  const sun = K.frame.circle('sun', { cx: g.cx, cy: g.cy, direction: DIR, sun: sunLon, rot: sky.theta(sunLon) + 90, name: 'sun' });
  return { sky, sun };
}
const caption = () => (st.view === 'sun' ? 'Sun at top' : `Sky · ${K.frame.ORIENT_CAP[st.orient]}`);
/** Body 488 × 607: the dial 480; the readout 21 px under it, lines 18 apart (Day 4, Year 3); the legend 22 px under
    the last line, rows 18 apart (Day 2, Year 1): the block is Day 602 (the 607 px body's form), Year 566. A shorter
    body takes the first that fits: a 16 px pitch, 11 px under the dial, 15 px to the legend (Day 577, Year 545), the
    dial scaled down to K_SOFT at most (a state banner, 46 px, leaves 561: Day at 0.965 keeps the four lines and both
    legend rows, the marks' key); then the legend
    rows dropped, the last first, the dial again at least K_SOFT; then no legend and the dial down to K_MIN (the radii
    scale, setScale; text and strokes never do, so text keeps its size, ≥ 10 px). K_MIN stays 0.92 (the least scale
    at which the cycles' sunrise ticks kept their 4 px floor, while the dial drew them; that layer is Tier 2 now, R-C):
    every label stays clear of the pāda marks at it; a body shorter still (the app's 720 px window) scrolls the
    drawing, never cutting a readout line or drawing text past the body. */
const DIAL = 480; const K_SOFT = 0.93; const K_MIN = 0.92;
function geometry(el) {
  const W = Math.floor(el.clientWidth), H = Math.floor(el.clientHeight); const year = st.scope === 'year'; const n = year ? 3 : 4, L = year ? 1 : 2;
  // under the dial: the lines, then the last one's em box below its middle (12 px: 8; a 10 px legend row: 7)
  const N = (tight, rows) => (tight ? 11 + 16 * (n - 1) + (rows ? 15 + 16 * (rows - 1) + 7 : 8) : 21 + 18 * (n - 1) + (rows ? 22 + 18 * (rows - 1) + 7 : 8));
  const Dk = (k) => Math.round(2 * (R0.b * k + 8)); // the dial's box: the bezel and the 7 px Lagna tick outside it, 1 px spare
  const kOf = (D) => Math.floor(((D / 2 - 8) / R0.b) * 1000) / 1000;
  let pick = null;
  if (H >= DIAL + N(false, L)) pick = [false, L, 1];
  for (let rows = L; rows >= 0 && !pick; rows--) { const k = Math.min(1, kOf(H - N(true, rows))); if (k >= K_SOFT) pick = [true, rows, k]; }
  if (!pick) pick = [true, 0, Math.max(K_MIN, kOf(H - N(true, 0)))];
  const [tight, rows, k] = pick; const D = Dk(k); const need = D + N(tight, rows); const top = Math.max(0, Math.floor((H - need) / 2)); const p = tight ? 16 : 18;
  const rs = Array.from({ length: n }, (_, i) => top + D + (tight ? 11 : 21) + p * i); const lg = rs[n - 1] + (tight ? 15 : 22);
  return { W, H: Math.max(H, need), bodyH: H, scroll: need > H, tight, k, scope: st.scope, rows, cx: W / 2, cy: top + D / 2, top, r1: rs[0], r2: rs[1], r3: rs[2], r4: n > 3 ? rs[3] : null, r5: n > 4 ? rs[4] : null, lg: rows >= 1 ? lg : null, lg2: rows >= 2 ? lg + p : null };
}
/** The dial's scale: every radius but the fixed ones (R_FIXED) × k, the pāda ticks 3 px on the band's outer edge, the
    year spiral r0 → its spokes' end on the zodiac bezel; the caches keyed by radius are dropped. True when k changed. */
let KS = 1;
function setScale(k) {
  if (k === KS) return false; KS = k;
  for (const key of Object.keys(R0)) R[key] = R_FIXED.has(key) ? R0[key] : R0[key] * k; R.pd = R.s - (R0.s - R0.pd);
  RY.r0 = RY0.r0 * k; RY.span = RY0.span * k; RY.spoke1 = R.s;
  YSP = null; ARCP.clear(); YG.clear(); PKC.clear(); return true;
}

/* ---------------------------------------------------------------------------------------------
   Drawing helpers (registered strokes; fills never stroke)
   --------------------------------------------------------------------------------------------- */
const MMS = new Map(); const motionMs = (k) => { if (!MMS.has(k)) MMS.set(k, K.motion.ms(k) || 0); return MMS.get(k); }; // token reads force a style recalc: once per cold render
const TW = new Map(); const textW = (t, f) => { const k = `${f}|${t}`; let w = TW.get(k); if (w === undefined) { w = tw(t.replace(/^ +| +$/g, (m) => '\u00a0'.repeat(m.length)), f); TW.set(k, w); } return w; }; // = Scene.measure for one run
const segD = (segs, rr = r3) => segs.map(([x1, y1, x2, y2]) => `M${rr(x1)} ${rr(y1)}L${rr(x2)} ${rr(y2)}`).join('');
function multi(S, layer, segs, cls, attrs = '', rr = r3) { if (!segs.length) return; const k = S._reg(segs, cls); S.add(layer, `<path class="${cls}" data-k="${k}" d="${segD(segs, rr)}"${attrs}/>`); }
/** A radial from r0 to r1 broken around boxes; pieces shorter than min (px) are dropped. */
/** A box list's angular extents about a frame's centre (screen degrees), once per list: a radial lies on a ray from
    the centre, so it can meet only the boxes whose extent holds its angle (the rest would clip nothing). */
const BOXANG = new WeakMap();
function boxAng(boxes, cx, cy) {
  let a = BOXANG.get(boxes); if (a && a.cx === cx && a.cy === cy) return a.v;
  const v = boxes.map((b) => { if (b[0] <= cx && cx <= b[2] && b[1] <= cy && cy <= b[3]) return [b, 0, 360];
    const t = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, y]) => Math.atan2(y - cy, x - cx) / RAD); let lo = 0, hi = 0; for (const x of t) { const d = sdiff(x, t[0]); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    return [b, t[0] + (lo + hi) / 2, (hi - lo) / 2 + 1e-3]; });
  BOXANG.set(boxes, { cx, cy, v }); return v;
}
/** The boxes of a list that a ray from (cx, cy) at screen angle th can meet. */
const onRay = (boxes, cx, cy, th) => boxAng(boxes, cx, cy).filter(([, m, h]) => h >= 180 || Math.abs(sdiff(th, m)) <= h).map(([b]) => b);
function radial(f, v, r0, r1, boxes, out, min = 0) { const near = onRay(boxes, f.cx, f.cy, f.theta(v));
  for (const [a, b] of K.pieces(f.pt(v, r0), f.pt(v, r1), near)) if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= min) out.push([a[0], a[1], b[0], b[1]]); }
/** A stroked annular-sector outline, registered as its polygon (1° steps). */
function outline(S, layer, f, v0, v1, rIn, rOut, cls, attrs = '', title = '') {
  const n = Math.max(2, Math.ceil(Math.abs(v1 - v0))); const po = [], pi = [];
  for (let i = 0; i <= n; i++) { const v = v0 + ((v1 - v0) * i) / n; po.push(f.pt(v, rOut)); pi.push(f.pt(v, rIn)); }
  const ring = po.concat(pi.reverse()); const segs = ring.map((a, i) => { const b = ring[(i + 1) % ring.length]; return [a[0], a[1], b[0], b[1]]; });
  const k = S._reg(segs, cls); const p = `<path class="${cls}" data-k="${k}" d="${K.sectorPath(f, v0, v1, rIn, rOut)}"${attrs}/>`;
  S.add(layer, title ? `<g><title>${esc(title)}</title>${p}</g>` : p);
}
const dotD = (x, y, r) => `M${r3(x - r)} ${r3(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const polyD = (pts) => `M${pts.map((p) => `${r3(p[0])} ${r3(p[1])}`).join('L')}Z`;
/** The library MoonDisc (components.js moonDisc: phase k from the oracle, the same minimum sliver), with its bright
    limb turned to the screen direction th (SVG degrees) of the Sun hand: the lit side faces the Sun on this dial. */
function moonGlyph(S, layer, x, y, r, sm, th, cls = '') {
  const k = sm.k; const kMin = J.MIN_SLIVER / (2 * r);
  const kd = k > 0.0005 && k < kMin ? kMin : k < 0.9995 && k > 1 - kMin ? 1 - kMin : k; const rx = Math.abs(1 - 2 * kd) * r;
  const a = th * RAD; const top = [x + r * Math.sin(a), y - r * Math.cos(a)], bot = [x - r * Math.sin(a), y + r * Math.cos(a)];
  S.circle(layer, x, y, r, `mdisc${cls}`);
  S.fill(layer, `M${r3(top[0])} ${r3(top[1])}A${r3(r)} ${r3(r)} 0 0 1 ${r3(bot[0])} ${r3(bot[1])}A${r3(rx)} ${r3(r)} ${r3(th)} 0 ${kd < 0.5 ? 0 : 1} ${r3(top[0])} ${r3(top[1])}Z`, 'lit', ` data-lit="${r3(mod360(th))}"`);
}
const tithiLabel = (i) => (i === 14 ? 'P' : i === 29 ? 'A' : String((i % 15) + 1));
const tithiFull = (i) => `${i < 15 ? 'Śukla' : 'Kṛṣṇa'} ${J.tithiName(i)[0]}`;
/** A ring cell named for people: its name and its 1-based place (`Śukla Caturthī (tithi 4 of 30)`). */
const limbCell = (limb, i) => (limb === 'tithi' ? `${tithiFull(i)} (tithi ${i + 1} of 30)` : limb === 'nakshatra' ? `${NAK[i].iast} (nakṣatra ${i + 1} of 27)` : limb === 'yoga' ? `${YOGA[i]} (yoga ${i + 1} of 27)` : `${limb} ${i + 1}`);
const pakshaWord = (i) => (i < 15 ? 'Śukla' : 'Kṛṣṇa');
const fdt = (jd) => J.fDT(jd, offAt(jd)); const ftm = (jd) => J.fTime(jd, offAt(jd)); const fdate = (jd) => J.fDate(jd, offAt(jd));
const fpan = (jd, iso) => J.fPanTime(jd, offAt(jd), iso);
/** An instant with its zone (`2026-10-25 02:59 CEST`); a span names one zone, or each end's where they differ. */
const fdtz = (jd) => `${fdt(jd)} ${znAt(jd)}`; const ftmz = (jd) => `${ftm(jd)} ${znAt(jd)}`;
const spanz = (a, b, sep = ' → ', f = fdt) => (znAt(a) === znAt(b) ? `${f(a)}${sep}${f(b)} ${znAt(b)}` : `${f(a)} ${znAt(a)}${sep}${f(b)} ${znAt(b)}`);
const visti = () => { const v = O.karana.names.map((n) => n === 'Vishti'); if (FAULT === 'visti') v[3] = true; return v; };
const kName = (n) => (KAR[n] || [n])[0];
/** Coverage of radial pieces per boundary angle: the angles (0.0001° bins) whose pieces cover ≥ 60 % of [ra, rb].
    The ring checks count what is drawn, not loop counters. */
function boundaryAngles(g, segs, ra, rb) { return boundaryCount(radialRuns(g, segs), ra, rb); }
/** The radial pieces among segs as [r lo, r hi, angle key] (measured once, counted per band by boundaryCount). */
function radialRuns(g, segs) { const out = [];
  for (const [x1, y1, x2, y2] of segs) {
    const r1 = Math.hypot(x1 - g.cx, y1 - g.cy), r2 = Math.hypot(x2 - g.cx, y2 - g.cy); const a1 = Math.atan2(y1 - g.cy, x1 - g.cx) / RAD, a2 = Math.atan2(y2 - g.cy, x2 - g.cx) / RAD;
    if (Math.abs(sdiff(a1, a2)) > 1e-6) continue; out.push([Math.min(r1, r2), Math.max(r1, r2), Math.round(mod360(a1) * 1e4) % 3600000]); }
  return out; }
function boundaryCount(runs, ra, rb) { const cov = new Map();
  for (const [r0, r1, key] of runs) { const lo = Math.max(ra, r0), hi = Math.min(rb, r1); if (hi > lo) cov.set(key, (cov.get(key) || 0) + hi - lo); }
  let n = 0; for (const v of cov.values()) if (v >= 0.6 * (rb - ra)) n++; return n; }
const subpaths = (arr) => arr.reduce((n, d) => n + (d.match(/M/g) || []).length, 0);

/* ---------------------------------------------------------------------------------------------
   Day scope
   --------------------------------------------------------------------------------------------- */
/** A flagged element in words (the readout's titles, the spoken list): kṣaya with the element's span (no sunrise in
    it), vṛddhi with its two sunrises (the cycle's sunrises whose udaya element it is), past once it has ended. */
function flagWords(limb, e, past) {
  const y = O.cycles[limb].find((c) => c.elements.includes(e)); const srs = y ? y.sunrises.map((k) => O.sunrises[k]).filter((x) => x.udaya[limb] === e.index) : [];
  const when = past ? ', past' : '';
  return e.kshaya ? `kṣaya, no sunrise in it (${spanz(e.start, e.end)}${when})` : `vṛddhi, two sunrises in it (${srs.map((x) => fdtz(x.jdUt)).join(' and ')}${when})`;
}
/** Liang–Barsky: the parameter interval [t0, t1] of the segment (x1, y1) → (x2, y2) inside box b, or null. The same
    clipping K.pieces does, without building the pieces (the label search runs it per candidate). */
function clipSeg(x1, y1, x2, y2, b) { let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
  const edge = (p, q) => { if (p === 0) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
  if (!edge(-dx, x1 - b[0]) || !edge(dx, b[2] - x1) || !edge(-dy, y1 - b[1]) || !edge(dy, b[3] - y1)) return null; return [t0, t1]; }
const segHit = ([x1, y1, x2, y2], b) => { const c = clipSeg(x1, y1, x2, y2, b); return !!c && (c[1] - c[0]) * Math.hypot(x2 - x1, y2 - y1) > 1e-6; };
/** The candidate places of a ring label, cheapest first (built once per ring): radius within LAB_CAP px in 0.25 px
    steps, then sideways shifts of 1 px (≤ 30 % of the cell) with radius within 2 px. */
const LABC = new Map();
function labCands(r0, cellW) { const k0 = `${r0}|${cellW}`; if (LABC.has(k0)) return LABC.get(k0); const pxDeg = 1 / r0 / RAD; const maxShift = cellW * 0.3; const c = [];
  for (let k = 0; k <= LAB_CAP * 4; k++) for (const r of k ? [r0 + 0.25 * k, r0 - 0.25 * k] : [r0]) c.push({ r, dv: 0, cost: 0.25 * k });
  for (let j = 1; j * pxDeg <= maxShift; j++) for (const dv of [j * pxDeg, -j * pxDeg]) for (let k = 0; k <= 4; k++) for (const r of k ? [r0 + 0.5 * k, r0 - 0.5 * k] : [r0]) c.push({ r, dv, cost: j + 0.5 * k + 0.25 });
  c.sort((a, b) => a.cost - b.cost); LABC.set(k0, c); return c; }
let NAKC = null; // the last nakṣatra solve (labelRadii)
/** Ring-label places (nakṣatra, tithi) in frames F: { r, dv } (radius, and a tangential shift in degrees inside the
    cell). A label keeps its nominal place when its box lies inside its ring (1 px clear of both edges), misses the
    nakṣatra band's pāda marks by 1 px and, for the current tithi numeral, the Moon hand by the stroke clearance (the
    hand is the elapsed edge and runs through the whole bezel). Otherwise the cheapest place that does: radius within
    LAB_CAP px, or a sideways shift inside the cell (≤ 30 % of its width, clear of its boundaries); only where no place
    inside the cell clears the hand does the current numeral keep a knock-out chip (chip: true).
    prev (the places drawn last, while the instant moves): a label keeps its place while it is still clear, and a tie
    between +dv and −dv goes to the side it was on, so a turning frame never flips a label from side to side. */
function labelRadii(g, F, M, prev = null) {
  const { sky, sun } = F; const sm = M.sm; const out = { nakshatra: [], tithi: [], unresolved: 0 };
  // a box's radial extent about the centre: its nearest point and its farthest corner (no arrays: the search runs it
  // per candidate)
  const cx = g.cx, cy = g.cy; const radExt = (b) => { const nx = Math.max(b[0], Math.min(cx, b[2])) - cx, ny = Math.max(b[1], Math.min(cy, b[3])) - cy;
    const fx = Math.max(Math.abs(b[0] - cx), Math.abs(b[2] - cx)), fy = Math.max(Math.abs(b[1] - cy), Math.abs(b[3] - cy)); return [Math.sqrt(nx * nx + ny * ny), Math.sqrt(fx * fx + fy * fy)]; };
  const place = (limb, f, v, cellW, rIn, rOut, r0, w, pv, hand) => {
    const boxAt = (r, dv) => { const p = f.pt(v + dv, r); return [p[0] - w / 2, p[1] - H10 / 2, p[0] + w / 2, p[1] + H10 / 2]; };
    // the cell's own boundaries: a label moved sideways stays inside its cell, clear of them (the current outline runs
    // on them unbroken)
    const edges = [v - cellW / 2, v + cellW / 2].map((a) => { const p = f.pt(a, rIn), q = f.pt(a, rOut); return [p[0], p[1], q[0], q[1]]; });
    /* the nakṣatra band's pāda marks (r 199–202 at every 3°20′ of the cell, its two boundaries included) are furniture
       the 108-mark count reads: a label never cuts one (the drawing breaks a radial round a label grown by 1 px, so the
       label's box grown by 1 px must miss every mark; a label that cut one withheld the dial, ring geometry 107) */
    const marks = limb === 'nakshatra' ? Array.from({ length: 5 }, (_, k) => { const a = v - cellW / 2 + k * PADA_W; const p = f.pt(a, R.pd), q = f.pt(a, R.s); return [p[0], p[1], q[0], q[1]]; }) : null;
    const clear = (r, dv) => { const box = boxAt(r, dv); const [lo, hi] = radExt(box); if (lo < rIn + 1 || hi > rOut - 1) return false; const nb = grow(box, 1);
      if (marks && marks.some((sg) => segHit(sg, nb))) return false; if (hand && segHit(hand, grow(box, K.STROKE_CLEAR))) return false; return !(dv && edges.some((sg) => segHit(sg, nb))); };
    if (pv && clear(pv.r, pv.dv)) return { r: pv.r, dv: pv.dv };
    const side = pv && pv.dv ? Math.sign(pv.dv) : 0;
    for (const c of labCands(r0, cellW)) if (clear(c.r, c.dv)) { if (side && c.dv && Math.sign(c.dv) !== side && clear(c.r, -c.dv)) return { r: c.r, dv: -c.dv }; return { r: c.r, dv: c.dv }; }
    // the current numeral the hand leaves no clear place (the hand within about 1° of the cell's middle: an
    // axis-aligned two-digit numeral oblique to the hand needs ~20 px of the cell's 26.8 on one side): the knock-out chip
    if (hand) return { ...place(limb, f, v, cellW, rIn, rOut, r0, w, pv, null), chip: true };
    out.unresolved++; (out.unres || (out.unres = [])).push([limb, Math.round(v * 100) / 100]);
    return { r: r0, dv: 0 };
  };
  /* the nakṣatra places depend only on the sky frame's turn, the scale, the centre and the places they start from (prev,
     the hysteresis), not on the instant: the last solve is reused while all of those are the same (a cold render reuses
     only a cold solve; a scrub in the Sky view solves the nakṣatra ring once) */
  const nk = `${r6(sky.theta(0))}|${KS}|${g.cx}|${g.cy}`;
  const pn = prev ? prev.nakshatra : null; const sameL = (a, b) => (!a || !b ? a === b : a.length === b.length && a.every((p, i) => p.r === b[i].r && p.dv === b[i].dv));
  if (NAKC && NAKC.key === nk && sameL(pn, NAKC.prev)) { out.nakshatra = NAKC.list.slice(); out.unresolved += NAKC.unresolved; if (NAKC.unres.length) out.unres = NAKC.unres.slice(); }
  else { for (let n = 0; n < 27; n++) out.nakshatra.push(place('nakshatra', sky, n * NAK_W + NAK_W / 2, NAK_W, R.n, R.s, R.nLab, textW(LBL.nak(n), '400 10px Inter'), prev && prev.nakshatra[n]));
    NAKC = { key: nk, prev: pn ? pn.map((p) => ({ r: p.r, dv: p.dv })) : null, list: out.nakshatra.slice(), unresolved: out.unresolved, unres: (out.unres || []).slice() }; }
  const curT = M.cur && M.cur.tithi ? M.cur.tithi.index : -1; const hand = curT >= 0 ? [...sky.pt(sm.moon, R.ti), ...sky.pt(sm.moon, R.to)] : null;
  for (let i = 0; i < 30; i++) out.tithi.push(place('tithi', sun, sm.sun + 12 * i + 6, 12, R.ti, R.to, R.tLab, textW(tithiLabel(i), `${i === curT ? 600 : 500} 10px Inter`), prev && prev.tithi[i], i === curT ? hand : null));
  return out;
}
/** In motion (Play, a drag, a held key, a MORPH): no settled frame is drawn until the motion ends. */
const moving = () => !!(st.morph || st.play || st.drag || st.hold);
/** The end of a motion (Play paused, a held key released, a drag let go): the labels leave the places they were kept
    at in motion (hysteresis) for the cold solution at this instant, what a fresh load draws here, and snap there (the
    spec's SCRUB: labels that change snap); this frame is a settled one. The cross-fade classes go with a plain render
    once their fades are over (fadeTidy), so the rest DOM equals a cold render's. */
function rest() {
  if (st.scope === 'day' && st.M && st.M.sm) { st.labTarget = null; render(); } motionEnd();
}
/** A motion's frames, reported when it ends (rest, a MORPH's landing): the presentation floor the settled frames are
    audited for (no label on a pāda mark) and no frame withheld. */
function motionEnd() {
  const m = st.mot; st.mot = null; if (!m || !m.frames) return; const V = window.__verify.instruments[ID]; if (!V) return;
  V.motion = { frames: m.frames, labelsOnMarks: m.marks, withheld: m.withheld };
  const bad = [m.marks && `${m.marks} labels on a pāda mark`, m.withheld && `${m.withheld} frames withheld (${m.why})`].filter(Boolean);
  if (bad.length) K.util.err(`instrument ${ID}: in motion (${m.frames} frames): ${bad.join('; ')}`);
}
/** One motion frame's tally (render, while moving()). */
function motionFrame(G, withheld) {
  const m = st.mot || (st.mot = { frames: 0, marks: 0, withheld: 0, why: '' }); m.frames++;
  if (withheld) { m.withheld++; if (!m.why) m.why = withheld; return; } if (!G || st.scope !== 'day') return;
  m.marks += st.markHits;
}
/** Fades started by a render (the yoga's copy, a limb row's cross-fade) end in a plain render
    once they are over, so no fade class outlives its fade (the DOM equals a cold render's at rest); a motion's own end
    (rest) does the same. */
function fadeTidy() {
  const now = performance.now(); if (!(st.fadeEnd > now) || moving() || st.still || window.__perfRun) return;
  clearTimeout(st.fadeT); st.fadeT = setTimeout(() => { if (moving()) return; st.fadeEnd = 0; render({ still: true }); }, st.fadeEnd - now + 30);
}
const fadeUntil = (t) => { st.fadeEnd = Math.max(st.fadeEnd || 0, t); };
function drawDay(S, g, F, M) {
  st.yScreen = null; st.yDrawn = null; st.yXf = {}; // the Year's continuity starts afresh when it is next drawn
  const { sky, sun } = F; const sm = M.sm; const fz = K.bus.state.focus; const cur = M.cur || {}; const G = { cells: {}, bounds: {} };
  const sel = fz && fz.kind === 'limb' ? fz : null;
  const selIdx = sel ? (sel.cell !== null && sel.cell !== undefined ? sel.cell : cur[sel.limb] ? cur[sel.limb].index : null) : null;
  const E = sm.elong; const tLo = cur.tithi ? 12 * cur.tithi.index : 0; const elapsed = cur.tithi ? Math.max(0, Math.min(12, sdiff(E, tLo) < -6 ? 0 : sdiff(E, tLo))) : 0;
  // ---- fills: the sign band keeps the zodiac's alternation; on the Sun-locked bezels a fill change means pakṣa
  const sA = [], sB = [], nk = [], yg = [], tS = [], tK = [], kS = [], kK = [];
  for (let s = 0; s < 12; s++) (s % 2 ? sB : sA).push(K.sectorPath(sky, s * 30, s * 30 + 30, R.s, R.b));
  for (let n = 0; n < 27; n++) nk.push(K.sectorPath(sky, n * NAK_W, n * NAK_W + NAK_W, R.n, R.s));
  for (let j = 0; j < 54; j++) yg.push(K.sectorPath(sky, j * YOGA_W, j * YOGA_W + YOGA_W, R.yi, R.yo));
  for (let i = 0; i < 30; i++) (i < 15 ? tS : tK).push(K.sectorPath(sun, sm.sun + 12 * i, sm.sun + 12 * i + 12, R.ti, R.to));
  for (let i = 0; i < 60; i++) (i < 30 ? kS : kK).push(K.sectorPath(sun, sm.sun + 6 * i, sm.sun + 6 * i + 6, R.ki, R.ko));
  S.fill('fill', sA.join(''), 'bf-a'); S.fill('fill', sB.join(''), 'bf-b');
  // one path per frame and fill: a scrub turns one frame at a time (the Sun-locked bezels in the Sky view, the zodiac in
  // the Sun view), so the other frame's path keeps its markup and is neither re-written nor re-laid out
  S.fill('fill', nk.join('') + yg.join(''), 'pk-s'); S.fill('fill', tS.join('') + kS.join(''), 'pk-s'); S.fill('fill', tK.join('') + kK.join(''), 'pk-k');
  G.cells = { sign: subpaths(sA) + subpaths(sB), nakshatra: subpaths(nk), yoga: subpaths(yg), tithi: subpaths(tS) + subpaths(tK), karana: subpaths(kS) + subpaths(kK) };
  // selection wash (the focused ring's cell: the selected one, else the current one). Not on the current tithi:
  // there the elapsed share is the read, and a second wash under it would flatten it.
  const curTithiSel = sel && sel.limb === 'tithi' && cur.tithi && selIdx === cur.tithi.index;
  if (sel && selIdx !== null && !curTithiSel) {
    const w = { sign: [sky, 30, 0, R.s, R.b], nakshatra: [sky, NAK_W, 0, R.n, R.s], yoga: [sky, YOGA_W, 0, R.yi, R.yo], tithi: [sun, 12, sm.sun, R.ti, R.to], karana: [sun, 6, sm.sun, R.ki, R.ko] }[sel.limb];
    const cells = sel.limb === 'yoga' ? [selIdx, selIdx + 27] : [selIdx];
    for (const j of cells) S.sector('fill', w[0], w[2] + j * w[1], w[2] + (j + 1) * w[1], w[3], w[4], 'sel-w', ` data-sel="${sel.limb}:${selIdx}"`);
  }
  // the current tithi's elapsed share (cell start → the Moon hand, which is its edge): the wash, and a 2 px accent arc
  // on the bezel's outer edge (r 142) from the cell's start to the hand, its length the share (T-ANG: its end is λ☾)
  if (cur.tithi && elapsed > 0) S.fill('fill', sector6(sun, sm.sun + tLo, sm.sun + tLo + elapsed, R.ti, R.to), 'el-w');

  // ---- the ring labels
  /* every frame places its labels (labelRadii) clear of the pāda marks and the hand: in motion (a MORPH,
     Play, a drag, a held key) and on a discrete step from the places drawn last (hysteresis: a label stays while its
     place is clear, else it snaps to the cheapest clear one); a cold render, the end of a motion (rest) and a MORPH's
     landing from scratch, so those equal a cold render. No label is drawn between two solved places, so none crosses
     a mark in flight. */
  if (st.cold) { st.labTarget = null; // the ring labels' widths in one batch (the readout and the legend batch their own)
    const lab = []; const ct = cur.tithi ? cur.tithi.index : -1; for (let s = 0; s < 12; s++) lab.push([LBL.sign(s), `${s === M.sunSign ? 600 : 500} 10px Inter`]);
    for (let n = 0; n < 27; n++) lab.push([LBL.nak(n), '400 10px Inter']); for (let i = 0; i < 30; i++) lab.push([tithiLabel(i), `${i === ct ? 600 : 500} 10px Inter`]); twBatch(lab); }
  const LR = labelRadii(g, F, M, st.labTarget); st.labTarget = LR; st.labNow = LR;
  if (!st.morph) st.labUnresolved = LR.unresolved || 0;
  const texts = [];
  for (let s = 0; s < 12; s++) { const su = s === M.sunSign; const p = sky.pt(s * 30 + 15, R.sLab);
    texts.push(S.text('text', p[0], p[1], [[LBL.sign(s), `${su ? 600 : 500} 10px Inter`]], `sgn-t${su ? ' su' : ''}`, { anchor: 'middle', vc: true, title: `${SIGNS[s].iast} · ${SIGNS[s].en}${su ? ' · the Sun’s sign (bold)' : ''}`, lang: SIGN_LANG, data: { sign: s } })); }
  for (let n = 0; n < 27; n++) { const p = sky.pt(n * NAK_W + NAK_W / 2 + LR.nakshatra[n].dv, LR.nakshatra[n].r);
    texts.push(S.text('text', p[0], p[1], [[LBL.nak(n), '400 10px Inter']], 'nak-t', { anchor: 'middle', vc: true, title: `${NAK[n].iast}${isJanma(n) ? (JAN.undetermined ? ' · a janma candidate (birth time unknown)' : ' · janma (chart basis)') : ''}`, lang: LANG, data: { nak: n } })); }
  let chip = null;
  for (let i = 0; i < 30; i++) { const on = cur.tithi && cur.tithi.index === i; const font = `${on ? 600 : 500} 10px Inter`; const p = sun.pt(sm.sun + 12 * i + 6 + LR.tithi[i].dv, LR.tithi[i].r);
    const t = S.text('text', p[0], p[1], [[tithiLabel(i), font]], `ti-t${on ? ' cur' : ''}`, { anchor: 'middle', vc: true, title: `${tithiFull(i)} · tithi ${i + 1} of 30`, lang: 'sa-Latn', data: { tithi: i } }); texts.push(t);
    if (on) chip = t; }
  /* the current numeral stands clear of the Moon hand (labelRadii), so the hand crosses the whole bezel as the elapsed
     edge; only where no place in the cell clears it (the hand within about 1° of the cell's middle) does the numeral
     sit on a chip of its cell's own fill (DESIGN §4.7 rule 3, the knock-out chip), the hand passing behind it */
  if (chip && LR.tithi[cur.tithi.index].chip) { const b = grow(chip.box, 1); S.fill('fill', `M${r3(b[0] + 1.5)} ${r3(b[1])}H${r3(b[2] - 1.5)}Q${r3(b[2])} ${r3(b[1])} ${r3(b[2])} ${r3(b[1] + 1.5)}V${r3(b[3] - 1.5)}Q${r3(b[2])} ${r3(b[3])} ${r3(b[2] - 1.5)} ${r3(b[3])}H${r3(b[0] + 1.5)}Q${r3(b[0])} ${r3(b[3])} ${r3(b[0])} ${r3(b[3] - 1.5)}V${r3(b[1] + 1.5)}Q${r3(b[0])} ${r3(b[1])} ${r3(b[0] + 1.5)} ${r3(b[1])}Z`, cur.tithi.index < 15 ? 'pk-s ti-chip' : 'pk-k ti-chip'); }
  const av1all = texts.map((t) => grow(t.box, 1));
  // a radial in [r0, r1] can only meet boxes whose radial extent overlaps it: filter once per band (scrub cost)
  const rad = (b) => { const nx = Math.max(b[0], Math.min(g.cx, b[2])) - g.cx, ny = Math.max(b[1], Math.min(g.cy, b[3])) - g.cy;
    const fx = Math.max(Math.abs(b[0] - g.cx), Math.abs(b[2] - g.cx)), fy = Math.max(Math.abs(b[1] - g.cy), Math.abs(b[3] - g.cy)); return [Math.sqrt(nx * nx + ny * ny), Math.sqrt(fx * fx + fy * fy)]; };
  const ext1 = av1all.map(rad); const band = new Map();
  const b1 = (r0, r1) => { const k = `${r0}:${r1}`; if (!band.has(k)) band.set(k, av1all.filter((_, i) => ext1[i][1] >= r0 && ext1[i][0] <= r1)); return band.get(k); };

  // ---- furniture: boundaries (sign boundaries stay in the sign band: inside the nakṣatra band the pāda tick at the
  // same angle marks them, and a stub there would read as a tick), pāda ticks, ring circles. The two pakṣa
  // boundaries (E 0°, 180°) are 1 px --chart-frame across both bezels: the frame weight, never a hand's.
  const fr = [], fu = [], pd = [], fuS = []; // fuS: the Sun-locked karaṇa boundaries (their own path: see the fills)
  for (let s = 0; s < 12; s++) radial(sky, s * 30, R.s, R.b, b1(R.s, R.b), fr, STUB);
  for (let n = 0; n < 27; n++) radial(sky, n * NAK_W, R.n, R.s, b1(R.n, R.s), fu, STUB);
  /* pāda marks are drawn whole, always (the 108 the ring check counts are truth on every frame); the label solver keeps
     every label off them (labelRadii), and a label that meets one is a presentation failure, counted (st.markHits:
     audited on settled frames, reported for a motion's frames) */
  let markHits = 0;
  for (let q = 0; q < 108; q++) if (q % 4) { const v = q * PADA_W; const a = sky.pt(v, R.pd), b = sky.pt(v, R.s); const sg = [a[0], a[1], b[0], b[1]]; pd.push(sg);
    if (onRay(b1(R.pd, R.s), sky.cx, sky.cy, sky.theta(v)).some((bx) => segHit(sg, bx))) markHits++; }
  st.markHits = markHits;
  for (let j = 0; j < 54; j++) radial(sky, j * YOGA_W, R.yi, R.yo, b1(R.yi, R.yo), j % 27 ? fu : fr, STUB);
  // tithi boundaries cross both bezels; each is its own line carrying its Sun-frame value (E = 12° i: data-lon, the
  // Sun's λ + E, data-fr="sun"), so the Sun frame's turning reads from the drawing on every date (T-DIR), sunrise or none
  const ti = [];
  for (let i = 0; i < 30; i++) { const v = sm.sun + 12 * i; const at = ` data-lon="${r3(mod360(v))}" data-fr="sun"`; const o = []; radial(sun, v, R.ki, R.to, b1(R.ki, R.to), o, STUB);
    for (const s of o) { S.line('line', [s[0], s[1]], [s[2], s[3]], i % 15 ? 'fu' : 'fr', at); ti.push(s); } }
  for (let i = 1; i < 60; i += 2) radial(sun, sm.sun + 6 * i, R.ki, R.ko, b1(R.ki, R.ko), fuS, STUB);
  multi(S, 'line', fu, 'fu'); multi(S, 'line', fuS, 'fu'); multi(S, 'line', pd, 'pd-t'); multi(S, 'line', fr, 'fr');
  for (const [r, cls] of [[R.b, 'fr'], [R.s, 'fu'], [R.n, 'fr'], [R.yo, 'fu'], [R.yi, 'fu'], [R.to, 'fr'], [R.ti, 'fu'], [R.ki, 'fr']]) circle(S, 'line', g.cx, g.cy, r, cls);
  const all = fr.concat(fu, fuS, ti);
  const runs = radialRuns(g, all);
  G.bounds = { sign: boundaryCount(runs, R.s, R.b), nakshatra: boundaryCount(runs, R.n, R.s), yoga: boundaryCount(runs, R.yi, R.yo), tithi: boundaryCount(runs, R.ti, R.to), karana: boundaryCount(runs, R.ki, R.ko),
    padas: boundaryCount(runs.concat(radialRuns(g, pd)), R.pd, R.s) };
  for (const [k, v] of Object.entries(G.cells)) S.count(`${k}Cells`, Math.min(v, G.bounds[k])); S.count('padas', G.bounds.padas);
  // the fixed karaṇas (PA4 flags): a 1 px inner rule 2.5 px inside the cell's inner edge (a second line on that edge)
  const fx = O.karana.fixed; for (let i = 0; i < 60; i++) if (fx[i]) S.arc('line', sun, sm.sun + 6 * i + 0.4, sm.sun + 6 * i + 5.6, R.ki + 2.5, 'fx-r', ` data-fixed="${i}"`);
  S.count('fixedKarana', fx.filter(Boolean).length);
  // gaṇḍānta points under every outline; the janma nakṣatra (chart basis index) framed 1.5 px inside the cell's edges
  // (on them it would merge with the current-cell outline and the boundaries)
  { const gd = [0, 120, 240].map((v) => { const p = sky.pt(v, R.s); return dotD(p[0], p[1], 1.5); }); S.fill('line', gd.join(''), 'gd'); S.count('gandanta', gd.length); }
  // unknown birth time: every candidate the Moon held on the birth day, dashed (undetermined), never the noon value
  { const ins = INSET / R.n / RAD; for (const n of JAN.candidates) outline(S, 'ink', sky, n * NAK_W + ins, n * NAK_W + NAK_W - ins, R.n + INSET, R.s - INSET, `jan-o${JAN.undetermined ? ' und tx-dot' : ''}`, ` data-janma="${n}"`, janmaWords()); }
  S.count('janma', JAN.candidates.length);

  const now = performance.now(); const dq = motionMs('REVEAL_OUT');

  // ---- now: the current cell of every ring (1 px accent). The yoga's copy on the bisector of the hands; within 3° of
  // Pūrṇimā the hands are nearly opposite and both copies bisect them, so both are outlined (the copy that leaves
  // fades out, the one that arrives fades in)
  const mNear = nearMid(sm); const yNear = mod360(mNear) >= 180 ? 27 : 0; const both = Math.abs(sdiff(E, 180)) < YOGA_BOTH;
  const yKey = both ? 'both' : String(yNear);
  if (st.yKey !== undefined && st.yKey !== yKey) { if (st.still || now - st.yChg < Math.max(dq, motionMs('REVEAL_IN'))) { st.yAt = undefined; st.yWas = undefined; } else { st.yWas = st.yKey; st.yAt = now; fadeUntil(now + Math.max(dq, motionMs('REVEAL_IN'))); } st.yChg = now; } st.yKey = yKey;
  const yEl = st.yAt !== undefined ? now - st.yAt : Infinity;
  const curO = (limb, f, v0, w, rIn, rOut, i, cp = 0, title = '', extra = '') => { const a = v0 + (i + cp) * w; outline(S, 'top', f, a, a + w, rIn, rOut, `cur-c${extra}`, ` data-limb="${limb}" data-index="${i}" data-v0="${r3(mod360(a))}" data-w="${r3(w)}"${cp ? ` data-copy="${cp}"` : ''}`, title); };
  if (cur.sign) curO('sign', sky, 0, 30, R.s, R.b, cur.sign.index, 0, `The Moon’s sign now: ${SIGNS[cur.sign.index].iast} (outline); the Sun’s sign is the bold label`);
  if (cur.nakshatra) curO('nakshatra', sky, 0, NAK_W, R.n, R.s, cur.nakshatra.index);
  const copies = both ? [0, 27] : [yNear]; const yTitle = () => `${YOGA[cur.yoga.index]}: ${both ? 'within 3° of Pūrṇimā both copies bisect the opposed hands' : 'the copy on the bisector of the Sun and Moon hands'} (at Pūrṇimā the outline moves to the other copy)`;
  const fadeIn = (k) => (yEl < motionMs('REVEAL_IN') && (st.yWas === 'both' ? false : k !== st.yWas) ? ' fx-in' : '');
  if (cur.yoga) { for (const cp of copies) curO('yoga', sky, 0, YOGA_W, R.yi, R.yo, cur.yoga.index, cp, yTitle(), fadeIn(String(cp)));
    // the copy that just stopped being drawn fades out over dur-quick
    if (yEl < dq && st.yWas !== undefined) { const gone = (st.yWas === 'both' ? ['0', '27'] : [st.yWas]).filter((k) => !copies.includes(+k)); for (const k of gone) curO('yoga', sky, 0, YOGA_W, R.yi, R.yo, cur.yoga.index, +k, '', ' fx-out'); } }
  if (cur.tithi) curO('tithi', sun, sm.sun, 12, R.ti, R.to, cur.tithi.index);
  if (cur.tithi && elapsed > 0) S.arc('top', sun, sm.sun + tLo, sm.sun + tLo + elapsed, R.to, 'el-a', ` data-lon="${r3(mod360(sm.moon))}" data-fr="sky" data-share="${r3(elapsed / 12)}"`);
  if (cur.karana) curO('karana', sun, sm.sun, 6, R.ki, R.ko, cur.karana.index);
  if (yEl < Math.max(dq, motionMs('REVEAL_IN'))) S.add('defs', `<style>.inst .fx-in{animation-delay:-${Math.round(yEl)}ms}.inst .fx-out{animation-delay:-${Math.round(yEl)}ms}</style>`);

  // ---- yoga: index pointers at m and m + 180° on the ring (dash 2/2); the construction radial m = ½(λ☉ + λ☾) runs
  // from the hub to the bezels' inner edge, on the near copy (both within 3° of Pūrṇimā)
  // the far copy's pointer in text-3 (one reading dominates: the near copy carries the outline and the hub leader;
  // within 3° of Pūrṇimā both copies bisect the hands and both are drawn alike)
  for (const v of [mNear, mNear + 180]) S.line('top', sky.pt(v, R.yi), sky.pt(v, R.yo), `tx-cons yp${!both && v !== mNear ? ' far' : ''}`, ` data-lon="${r3(mod360(v))}" data-fr="sky"`);
  for (const v of both ? [mNear, mNear + 180] : [mNear]) S.broken('top', sky.pt(v, R.h0), sky.pt(v, R.ki), b1(R.h0, R.ki), 'tx-cons yp yc', ` data-lon="${r3(mod360(v))}" data-fr="sky"`);

  // ---- hands (F1): one stroke each from r 28 to the nakṣatra band, broken only for its glyph (and, on the Moon, the
  // current numeral's chip where one is needed). The Moon hand is the elapsed edge on the tithi bezel. The hub MoonDisc.
  const hand = (lon, gR, gHalf, cls) => {
    let r0 = R.h0; const a = gR - gHalf, b = gR + gHalf;
    S.broken('top', sky.pt(lon, r0), sky.pt(lon, a), b1(r0, a), cls, ` data-lon="${r3(lon)}" data-fr="sky"`); r0 = b;
    S.broken('top', sky.pt(lon, r0), sky.pt(lon, R.h1), b1(r0, R.h1), cls, ` data-lon="${r3(lon)}" data-fr="sky"`);
  };
  hand(sm.sun, R.sunG, 7, 'hand-su');
  hand(sm.moon, R.moonG, R.moonR + 2, 'hand-mo');
  { const p = sky.pt(sm.sun, R.sunG); S.circle('top', p[0], p[1], 5, 'su-g'); S.fill('top', dotD(p[0], p[1], 1.25), 'su-d'); }
  const thSun = sky.theta(sm.sun);
  { const p = sky.pt(sm.moon, R.moonG); S.fill('top', dotD(p[0], p[1], R.moonR), 'mo-g'); }
  moonGlyph(S, 'top', g.cx, g.cy, R.disc, sm, thSun, ' hub');
  S.add('hit', `<circle class="hit" cx="${r3(g.cx)}" cy="${r3(g.cy)}" r="${R.disc}"><title>${esc(`Moon phase: ${J.truncFixed(sm.k * 100, 1)} % lit${cur.tithi ? ` (${pakshaWord(cur.tithi.index)} pakṣa)` : ''}; its lit limb faces the Sun hand`)}</title></circle>`);
  S.count('hands', 2);
  // the Lagna (chart): a short --lagna tick outside the zodiac bezel (keyed in the legend); in Lagna east it stands on
  // the horizon
  // (unknown birth time: no Lagna is drawn, T-STATE)
  if (TIME_KNOWN) { S.line('top', sky.pt(ASC, R.b + 1), sky.pt(ASC, R.b + 6), 'lg-k', ` data-lon="${r3(ASC)}" data-fr="sky"`);
    S.add('top', `<path class="hit" d="${polyD([sky.pt(ASC - 1.5, R.b), sky.pt(ASC + 1.5, R.b), sky.pt(ASC + 1.5, R.b + 7), sky.pt(ASC - 1.5, R.b + 7)])}"><title>${esc(`Lagna (the chart's) ${SIGNS[c.lagna.sign].iast} ${J.dm(ASC)}`)}</title></path>`); S.count('lagna'); }

  // ---- the Moon hand's drag target: its whole length and the glyph (a press without movement still selects the cell)
  { const p = sky.pt(sm.moon, R.moonG); const a = sky.theta(sm.moon) * RAD; const u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]]; const w = 4;
    const pts = [[R.h0, -w], [R.h1, -w], [R.h1, w], [R.h0, w]].map(([r, d]) => [g.cx + r * u[0] + d * n[0], g.cy + r * u[1] + d * n[1]]);
    // one target, both subpaths wound the same way (dotD's disc runs screen-anticlockwise: the band is taken the same
    // sense), so nonzero filling unites them and the overlap stays a target (the audit tests the fill at the glyph and
    // on the hand inside the disc)
    const ar = pts.reduce((a, q, i) => { const r = pts[(i + 1) % pts.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0); const P = ar > 0 ? pts.slice().reverse() : pts;
    S.add('hit', `<path class="hit mo-hit" data-hit="moon" d="${polyD(P)}${dotD(p[0], p[1], 10)}"><title>Drag the Moon hand to move the instant</title></path>`); }
  readoutDay(S, g, M); legendDay(S, g);
  return G;
}
/** One centred line of tokens (keys in text-3). small: the ring legend's 10 px names (500) and formulas (400). A token
    { w, draw } is a mark the dial draws, set inline in a w px box (draw(x, y): x its left edge, y the line's middle);
    role: the line's data-role (a caption is hidden under ?bare=1, T-COMP). */
/** The words of a readout line's forms, measured in one batch (twBatch) before the forms are tried. */
const primeToks = (forms, small = false) => twBatch([[' ', small ? '400 10px Inter' : '500 12px Inter'], ...forms.flatMap((q) => q.filter((k) => !k.draw).map((k) => [nbs(String(k.t)), small ? (k.k ? '400 10px Inter' : '500 10px Inter') : '500 12px Inter']))]);
function readoutLine(S, g, y, toks0, small = false, role) {
  const toks = keyless(toks0); primeToks([toks], small);
  const fo = (k) => (small ? (k.k ? '400 10px Inter' : '500 10px Inter') : '500 12px Inter'); const gap = S.measure([[' ', small ? '400 10px Inter' : '500 12px Inter']]).w;
  const ws = toks.map((k) => (k.draw ? k.w : S.measure([[k.t, fo(k)]]).w));
  const gp = (i) => (i < toks.length - 1 && !toks[i + 1].ng ? gap : 0); // a token marked ng follows the one before with no space (a colon after a drawn mark)
  const W = ws.reduce((a, b, i) => a + b + gp(i), 0); let x = g.cx - W / 2;
  toks.forEach((k, i) => { if (k.draw) k.draw(x, y);
    else S.text('text', x, y, [[k.t, fo(k)]], `${small ? 'rn' : 'ro'}${k.k ? ' k' : ''}`, { vc: true, title: k.title, lang: k.sa ? (k.hi ? 'sa-Deva' : 'sa-Latn') : undefined, data: role ? { ...(k.d || {}), role } : k.d }); x += ws[i] + gp(i); });
  return W;
}
/** ?bare=1 (the blind read, I8): the key glyphs (the drawn tokens) are not set at all, so the words close up instead of
    standing round the gap a hidden glyph would leave; lineW measures the same tokens, so a line's form is chosen for
    what is drawn. */
const BARE = new URLSearchParams(location.search).get('bare') === '1';
const keyless = (toks) => (BARE ? toks.filter((k) => !k.draw) : toks);
/** A line's width before it is set (readoutLine's own measure), so a line that would not fit the body takes a shorter
    form instead (never an ellipsis). */
function lineW(S, toks0, small = false) { const toks = keyless(toks0); const fo = (k) => (small ? (k.k ? '400 10px Inter' : '500 10px Inter') : '500 12px Inter'); const gap = S.measure([[' ', small ? '400 10px Inter' : '500 12px Inter']]).w;
  return toks.reduce((a, k, i) => a + (k.draw ? k.w : S.measure([[k.t, fo(k)]]).w) + (i < toks.length - 1 && !toks[i + 1].ng ? gap : 0), 0); }
/** The limbs whose cycle at M has no udaya classification (a day in it has no sunrise at the place). */
const noUdaya = (M) => ['tithi', 'nakshatra', 'yoga'].filter((l) => M.cyc[l] && !udayaOk(M.cyc[l]));
/* The key's marks, each drawn as the dial draws it: the yoga's dashed index pointer (a radial, as on the ring), the
   current karaṇa's cell (its pakṣa fill, its inner rule when fixed, the accent outline of a current cell), a gaṇḍānta
   point on the band's edge. Every one is a key glyph (.lg-g): the readout and the legend set them beside the words
   they key, and ?bare=1 (the blind read, I8) does not set them at all, so the bare dial is read from its own marks and
   the readout's facts, never from a symbol key. */
const rEdge = (S, x, y, w) => S.line('line', [x, y], [x + w, y], 'fu lg-g');
const RG = {
  yoga: { w: 8, draw: (S) => (x, y) => S.line('ink', [x + 1.5, y + 6], [x + 6.5, y - 6], 'tx-cons yp lg-g') },
  karana: (i) => ({ w: 12, draw: (S) => (x, y) => { S.fill('fill', `M${x} ${y - 5}h12v10h-12Z`, `${i < 30 ? 'pk-s' : 'pk-k'} lg-g`);
    if (O.karana.fixed[i]) S.line('line', [x + 1, y + 2.5], [x + 11, y + 2.5], 'fx-r lg-g'); S.rect('ink', x, y - 5, 12, 10, 'cur-c lg-g'); } }),
  gandanta: { w: 12, draw: (S) => (x, y) => { rEdge(S, x, y, 12); S.fill('top', dotD(x + 6, y, 1.5), 'gd lg-g'); } },
};
const mark = (S, m) => ({ w: m.w, draw: m.draw(S) });
/** A flagged element by name: full (a tithi by its pakṣa and name, `Śukla Dvādaśī`; a nakṣatra by its name; a yoga by
    name), or short as the dial labels it (a tithi by its pakṣa and numeral, `Śu 12`; Pūrṇimā, Amāvāsyā whole; a
    nakṣatra by its ring label; a yoga by name, its ring has no labels). */
const flagName = (limb, i, full = false) => (limb === 'tithi' ? (i === 14 ? 'Pūrṇimā' : i === 29 ? 'Amāvāsyā' : full ? tithiFull(i) : `${i < 15 ? 'Śu' : 'Kṛ'} ${(i % 15) + 1}`)
  : limb === 'nakshatra' ? (full && !LBL.hi ? NAK[i].iast : LBL.nak(i)) : YOGA[i]);
/** The kṣaya and vṛddhi elements of the cycles at M (engine flags; cycles with udaya classification only), in cycle
    order (tithi, nakṣatra, yoga), each with past (its element has ended at the instant: the readout leaves it to the
    spoken list and the inspector). */
function flagsAt(M) { const fl = { kshaya: [], vriddhi: [] };
  for (const limb of ['tithi', 'nakshatra', 'yoga']) if (udayaOk(M.cyc[limb])) for (const e of M.cyc[limb].elements) if (e.kshaya || e.vriddhi) (e.kshaya ? fl.kshaya : fl.vriddhi).push({ limb, e, past: e.end <= M.t });
  return fl; }
/** The sunrises of the cycles at M within panchanga.nearBoundarySeconds of an element's end (the engine's nearBoundary,
    §9.4: that day's udaya element, and so a kṣaya or vṛddhi beside it, may flip), still to come or today's: one entry
    per sunrise, with the limbs it is near. */
function nearAhead(M) { const today = M.day ? M.day.date : null; const by = new Map();
  for (const limb of ['tithi', 'nakshatra', 'yoga']) if (udayaOk(M.cyc[limb])) for (const k of M.cyc[limb].sunrises) { const x = O.sunrises[k];
    if (x.near.includes(limb) && (x.jdUt > M.t || x.date === today)) { const q = by.get(x.jdUt) || { x, limbs: [] }; if (!q.limbs.includes(limb)) q.limbs.push(limb); by.set(x.jdUt, q); } }
  return [...by.values()].sort((p, q) => p.x.jdUt - q.x.jdUt); }
const PLURAL = { tithi: ['tithi', 'tithis'], nakshatra: ['nakṣatra', 'nakṣatras'], yoga: ['yoga', 'yogas'] };
/** The readout (T1-01, 500 12 px, label words text-3), four lines of facts:
    1. the instant, and the day's sunrise (a polar date: no sunrise);
    2. elongation, Sun and Moon;
    3. kṣaya and vṛddhi, in words only (ruling R-C: the dial's flags and ticks are Tier 2), for the elements still to
       come or now: "no sunrise (kṣaya): yoga Śiva, Indra · two sunrises (vṛddhi): Śravaṇa", full names in cycle order,
       a yoga always after the word yoga (its names Śukla, Vṛddhi, Siddhi, Śiva, Indra, Brahma would read as a pakṣa, a
       flag or a deity); shorter forms keep the words and take the ring labels (Kṛ 2, PBhā), then the short words
       (kṣaya:, vṛddhi:) with full names, then both short, then counts, each with its limb's noun (1 tithi, 2 yogas),
       never a bare number beside a bezel numbered 1–14 and never an ellipsis; a sunrise still to come (or today's) near
       an element's end is named after them (nearAhead: the flag beside it may flip);
    4. the limbs the rings carry no words for: the yoga (by its pointer) and the karaṇa (by its cell, "(Bhadrā)" when
       Viṣṭi).
    The pointer and the cell stand beside their words as key glyphs (.lg-g), not set at all under ?bare=1, so the bare
    view shows no symbol key (I8). Each kṣaya / vṛddhi token carries the engine element it names (data-flag, T-EQ). The
    calendar basis and the sunrise definition are rule-line tags. A cycle without udaya is named. */
function readoutDay(S, g, M) {
  const t = M.t; const isNow = K.bus.state.instant === 'now'; const cur = M.cur || {}; const d = M.day; const dot = { t: '·', k: 1 };
  const fit = (y, forms) => { const f = forms.filter((q) => q.length); primeToks(f.map(keyless)); if (f.length) readoutLine(S, g, y, f.find((q) => lineW(S, q) <= g.W - 2) || f[f.length - 1]); };
  const join = (...parts) => parts.filter((q) => q.length).reduce((a, q) => (a.length ? [...a, dot, ...q] : q), []);
  // line 1: the instant and the day's sunrise
  const srT = `The day's sunrise ${!d || noSun(d) ? '' : ftmz(d.sun.sunrise)} (${SRN}): the civil day runs from it to the next sunrise and takes the elements current at it (udaya rule)`;
  const sr = !d || noSun(d) ? [[{ t: 'No sunrise at this place on this date' }]] : [[{ t: 'today’s sunrise', k: 1, title: srT }, { t: ftm(d.sun.sunrise), title: srT }], [{ t: 'sunrise', k: 1, title: srT }, { t: ftm(d.sun.sunrise), title: srT }]];
  const head = [{ t: fdtz(t) }, dot, { t: isNow ? 'now' : 'instant', k: 1 }];
  fit(g.r1, [...sr.map((q) => join(head, q)), head]);
  const sign = (s) => ({ t: LBL.signName(s), sa: 1, hi: LBL.hi });
  const tx = said(M);
  readoutLine(S, g, g.r2, [{ t: 'Elongation', k: 1 }, { t: tx.elong }, dot, { t: 'Sun', k: 1 }, sign(M.sunSign), { t: tx.sun }, dot,
    { t: 'Moon', k: 1 }, cur.sign ? sign(cur.sign.index) : { t: '—' }, { t: tx.moon }]);
  // line 3: kṣaya and vṛddhi still to come, or now, in words
  const nu = noUdaya(M); const fl = flagsAt(M); const nr = nearAhead(M);
  const WORD = { kshaya: ['no sunrise (kṣaya):', 'kṣaya:'], vriddhi: ['two sunrises (vṛddhi):', 'vṛddhi:'] };
  const tag = (kind, x) => `${kind}:${x.limb}:${x.e.index}`;
  const named = (kind, a, full) => { const out = []; a.forEach((x, i) => { const last = i === a.length - 1; if (x.limb === 'yoga' && (i === 0 || a[i - 1].limb !== 'yoga')) out.push({ t: 'yoga', k: 1 });
    out.push({ t: `${flagName(x.limb, x.e.index, full)}${last ? '' : ','}`, sa: 1, hi: x.limb === 'nakshatra' && LBL.hi, title: `${limbCell(x.limb, x.e.index)}: ${flagWords(x.limb, x.e, false)}`, d: { flag: tag(kind, x) } }); }); return out; };
  const counted = (kind, a) => { const by = ['tithi', 'nakshatra', 'yoga'].map((l) => [l, a.filter((x) => x.limb === l)]).filter(([, q]) => q.length);
    return by.map(([l, q], i) => ({ t: `${q.length} ${PLURAL[l][q.length === 1 ? 0 : 1]}${i === by.length - 1 ? '' : ','}`, sa: 1, title: q.map((x) => limbCell(x.limb, x.e.index)).join(', '), d: { flag: q.map((x) => tag(kind, x)).join(' ') } })); };
  // forms: [long words, full names], [long, ring labels], [short, full], [short, ring labels], [long, counts], [short, counts]
  const FORMS = [[0, 'full'], [0, 'short'], [1, 'full'], [1, 'short'], [0, 'count'], [1, 'count']];
  const grp = (kind, [w, how]) => { const a = fl[kind].filter((x) => !x.past); if (!a.length) return [];
    return [{ t: WORD[kind][w], k: 1, sa: 1 }, ...(how === 'count' ? counted(kind, a) : named(kind, a, how === 'full'))]; };
  const nearT = `Within ${SET.nearBoundarySeconds} s of an element's end (panchanga.nearBoundarySeconds, §9.4): that day's udaya element, and so a kṣaya or vṛddhi beside it, may flip`;
  const near = (how) => (!nr.length ? [] : how === 'count' ? [{ t: `${nr.length} sunrise${nr.length === 1 ? '' : 's'} near an end`, k: 1, title: `${nearT}: ${nr.map((q) => `${fdtz(q.x.jdUt)} (${q.limbs.map((l) => LIMB[l][0].toLowerCase()).join(', ')})`).join('; ')}`, d: { near: nr.map((q) => q.x.jdUt).join(' ') } }]
    : [{ t: 'sunrise near an end:', k: 1, title: nearT }, ...nr.map((q, i) => ({ t: `${how === 'full' ? fdate(q.x.jdUt) : fdate(q.x.jdUt).slice(5)} (${q.limbs.map((l) => LIMB[l][0].toLowerCase()).join(', ')})${i === nr.length - 1 ? '' : ','}`, title: `${fdtz(q.x.jdUt)}: ${nearT}`, d: { near: `${q.x.jdUt}` } }))]);
  const ahead = fl.kshaya.some((x) => !x.past) || fl.vriddhi.some((x) => !x.past); const any = fl.kshaya.length || fl.vriddhi.length;
  const why = nu.length === 3 ? `no kṣaya or vṛddhi: a day of each cycle has no sunrise at ${PLACE}` : nu.length ? `no ${nu.map((l) => LIMB[l][0]).join(', ')} kṣaya or vṛddhi: a day of its cycle has no sunrise` : '';
  const none = nu.length < 3 && !ahead ? [{ t: any ? 'no kṣaya or vṛddhi still to come in these cycles' : 'one sunrise in every cell: no kṣaya or vṛddhi in these cycles', k: 1, sa: 1 }] : [];
  const tail = why ? [{ t: why, k: 1 }] : [];
  // the flags' names come before the near sunrises' dates: every named form (with the near dates, then with their
  // count) is tried before the counts
  const line = (f, nh) => join(grp('kshaya', f), grp('vriddhi', f), none, near(nh), tail); const NAMED = FORMS.filter((f) => f[1] !== 'count');
  fit(g.r3, [...NAMED.map((f) => line(f, f[1])), ...NAMED.map((f) => line(f, 'count')), ...FORMS.filter((f) => f[1] === 'count').map((f) => line(f, 'count')),
    join(grp('kshaya', FORMS[5]), grp('vriddhi', FORMS[5]), none, near('count')), tail]);
  // line 4: the yoga and the karaṇa
  const yo = cur.yoga ? [{ t: 'yoga', k: 1 }, mark(S, RG.yoga), { t: YOGA[cur.yoga.index], sa: 1 }] : [];
  const kr = cur.karana ? [{ t: 'karaṇa', k: 1, sa: 1 }, mark(S, RG.karana(cur.karana.index)), { t: `${kName(cur.karana.name)}${cur.karana.bhadra ? ' (Bhadrā)' : ''}`, sa: 1 }] : [];
  const kr2 = cur.karana ? [{ t: 'karaṇa', k: 1, sa: 1 }, mark(S, RG.karana(cur.karana.index)), { t: kName(cur.karana.name), sa: 1 }] : [];
  fit(g.r4, [join(yo, kr), join(yo, kr2), join(yo.slice(1), kr.slice(1)), join(yo.slice(1), kr2.slice(1))]);
}
/** Legend rows: each glyph in a gw-wide box, its word 5 px after the box; 16 px between items (12, then 8, where a row
    would not fit the body; then the items marked opt leave, the last first); centred. The words carry
    data-role="legend" and the glyphs .lg-g: both hidden under ?bare=1 (T-COMP blind read). */
function legendRow(S, g, y, items) {
  if (y === null) return; // a row geometry dropped (a short body)
  const font = '400 10px Inter'; twBatch(items.map((it) => [nbs(it.t), font])); let its = items.slice(); const wOf = (L, gap) => L.reduce((a, it) => a + it.gw + 5 + S.measure([[it.t, font]]).w, 0) + gap * (L.length - 1);
  let GAP = [16, 12, 8].find((q) => wOf(its, q) <= g.W - 2) || 8;
  while (wOf(its, GAP) > g.W - 2 && its.some((it) => it.opt)) { const k = its.map((it) => !!it.opt).lastIndexOf(true); its = its.filter((_, i) => i !== k); GAP = [16, 12, 8].find((q) => wOf(its, q) <= g.W - 2) || 8; }
  const ws = its.map((it) => it.gw + 5 + S.measure([[it.t, font]]).w); const W = ws.reduce((a, b) => a + b, 0) + GAP * (its.length - 1); let x = g.cx - W / 2;
  its.forEach((it, i) => { it.draw(x, y); S.text('text', x + it.gw + 5, y, [[it.t, font]], 'lg-t', { vc: true, lang: it.sa ? 'sa-Latn' : undefined, title: it.title, data: { role: 'legend' } }); x += ws[i] + GAP; });
}
/** The Day legend: two rows, the marks the dial draws for this state only (an unknown birth time: no Lagna, the janma
    undetermined). Row 1 the nakṣatra band and the chart: janma, Lagna, the gaṇḍānta points, the instant's outline;
    row 2 the Sun-locked bezels: the elapsed share, the pakṣa fills, the fixed karaṇas. Pāda ticks are the nakṣatra
    band's own quarters and need no key. */
function legendDay(S, g) {
  const gl = (m) => ({ gw: m.w, draw: m.draw(S) });
  const r1 = [];
  r1.push({ t: JAN.undetermined ? 'janma (undetermined)' : 'janma', sa: 1, gw: 12, title: janmaWords(), draw: (x, y) => S.rect('ink', x, y - 5, 12, 10, `jan-o${JAN.undetermined ? ' und' : ''} lg-g`) });
  if (TIME_KNOWN) r1.push({ t: 'Lagna', gw: 12, title: 'The chart’s Lagna, outside the zodiac bezel', draw: (x, y) => S.line('top', [x + 6, y + 2.5], [x + 6, y - 2.5], 'lg-k lg-g') });
  r1.push({ t: 'gaṇḍānta', sa: 1, ...gl(RG.gandanta), title: 'Gaṇḍānta: the three water–fire junctions of the zodiac (0°, 120°, 240°)' });
  r1.push({ t: 'instant', gw: 12, title: 'The current cell of each ring at the view instant', draw: (x, y) => S.rect('ink', x, y - 5, 12, 10, 'cur-c lg-g') });
  legendRow(S, g, g.lg, r1);
  const r2 = [];
  r2.push({ t: 'elapsed', gw: 12, title: 'The current tithi’s elapsed share: its cell washed from the start to the Moon hand, the 2 px accent arc on the bezel’s outer edge as long as the share', draw: (x, y) => { S.fill('fill', `M${x} ${y - 5}h7v10h-${7}Z`, 'el-w lg-g'); S.rect('ink', x, y - 5, 12, 10, 'cur-c lg-g'); S.line('top', [x, y - 5], [x + 7, y - 5], 'el-a lg-g'); } });
  // pakṣa: the bezels' two fills (Śukla the chart fill, Kṛṣṇa seg-b), split at the 1 px frame line E 0° / 180°
  r2.push({ t: 'Śukla · Kṛṣṇa', sa: 1, gw: 12, title: 'Pakṣa: the tithi and karaṇa cells of the bright fortnight (Śukla, E 0°–180°) and of the dark (Kṛṣṇa, E 180°–360°)', draw: (x, y) => { S.fill('fill', `M${x} ${y - 5}h6v10h-6Z`, 'pk-s lg-g'); S.fill('fill', `M${x + 6} ${y - 5}h6v10h-6Z`, 'pk-k lg-g'); S.rect('line', x, y - 5, 12, 10, 'fu lg-g'); S.line('line', [x + 6, y - 5], [x + 6, y + 5], 'fr lg-g'); } });
  // the fixed karaṇas: the setting's three (cells 58–60) in its order, then Kiṃstughna (cell 1)
  r2.push({ t: 'fixed karaṇa', sa: 1, gw: 12, title: `Fixed karaṇa: ${KO.join(' · ')} (cells 58–60, panchanga.karana.fixedOrder = ${SET.karanaFixedOrder}) and Kiṃstughna (cell 1)`, draw: (x, y) => { S.rect('line', x, y - 5, 12, 10, 'fu lg-g'); S.line('line', [x + 1, y + 2.5], [x + 11, y + 2.5], 'fx-r lg-g'); } });
  legendRow(S, g, g.lg2, r2);
}

/* ---------------------------------------------------------------------------------------------
   Year scope (PA3): the Sun's amānta year on r = 60 + 130·(t − t_start)/(t_end − t_start) at F1(λ☉)
   --------------------------------------------------------------------------------------------- */
const YR = (() => { const Y = O.year; const rOf = (t) => RY.r0 + (RY.span * (t - Y.start)) / (Y.end - Y.start); const tOf = (r) => Y.start + ((r - RY.r0) * (Y.end - Y.start)) / RY.span; return { rOf, tOf }; })();
const MONTH_FONT = (m, isCur) => `${m.adhika || isCur ? 600 : 500} 10px Inter`;
const H10 = (0.969 + 0.242) * 10; const LH10 = H10 + 1; // the kit's em box for a 10 px line; stacked lines 1 px apart
/** Year labels, placed in screen space for the frame drawn (the text stays upright while the frame turns, so a place
    clear of the spokes holds for one rotation only). Each māsa label (Adhika included) sits beside its own lunation's
    arc near its mid-angle, sliding along the arc at most ±40 % of it; hard rejects: a saṃkrānti spoke within 2 px (all
    12 stay whole), the spiral (4 px), the centre block, the sign band, another label (3 px) or the margin callout (8 px,
    and never in its column: more than 30 % of the narrower width shared within 1.5 line pitches, where the two would
    read as one block); each label is nearer its own arc than any other by ≥ 4 px; a place within 6 px of a spoke pays
    3 per px short (SPOKE_SOFT), so labels stand off the spokes where they can. The adhika margin ("new moon 4.48 h /
    before Mithuna") is a callout beside its saṃkrānti spoke (≥ 4 px off it, that spoke its nearest) with a leader to the
    junction new moon.
    Continuity: a frame change keeps every place that is still clear (hysteresis); one that is not moves to the nearest
    clear place in the frame's polar coordinates (its form first; the callout its form and its screen place), and a
    move over 8 px or a change of form cross-fades (the old copy out over dur-quick, the new in over dur-fast). A cold
    render places afresh. A MORPH eases every anchor from the drawn placement to the target's fresh one (what a cold
    render there draws); yearFlight says what yields in flight.
    Speed: the spiral's segments sit in a 16 px grid (a box asks only the cells it covers); candidates come lazily in
    cost order (a heap over the 66 places × offsets) or, near a previous place, by distance in rings. */
let YSP = null; // per dial scale (setScale clears it)
const ysp = () => YSP || (YSP = (() => { const Y = O.year; const pts = YS.jdUt.map((t, i) => ({ t, lon: YS.lon[i], r: YR.rOf(t) }));
  const ends = (a, b) => [{ t: a, lon: yearSunAt(a), r: YR.rOf(a) }, ...pts.filter((p) => p.t > a && p.t < b), { t: b, lon: yearSunAt(b), r: YR.rOf(b) }];
  return { arcs: Y.months.map((m) => ends(m.start, m.end)) }; })());
const SPOKE_CLEAR = 2, SPOKE_SOFT = 6; const GC = 16; const CO_GAP = 8;
const YG = new Map(); // yearGeom per frame: a MORPH's samples and a scrub's last frames reuse it
function yearGeom(sky, g) {
  const key = `${r6(sky.theta(0))}|${g.W}|${g.cx}|${g.cy}`; let G = YG.get(key); if (G) return G;
  const arcs = ysp().arcs.map((pp) => { const q = pp.map((p) => sky.pt(p.lon, p.r)); return q.slice(1).map((b, k) => [q[k][0], q[k][1], b[0], b[1]]); });
  const all = [], own = []; arcs.forEach((a, i) => { for (const s of a) { all.push(s); own.push(i); } });
  const grid = new Map(); all.forEach((s, k) => { const x0 = Math.floor(Math.min(s[0], s[2]) / GC), x1 = Math.floor(Math.max(s[0], s[2]) / GC), y0 = Math.floor(Math.min(s[1], s[3]) / GC), y1 = Math.floor(Math.max(s[1], s[3]) / GC);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const c = (x + 64) * 4096 + y + 64; const L = grid.get(c); if (L) L.push(k); else grid.set(c, [k]); } });
  const spokes = Array.from({ length: 12 }, (_, s) => { const a = sky.pt(s * 30, RY.r0), b = sky.pt(s * 30, RY.spoke1); return [s, a[0], a[1], b[0], b[1]]; });
  const cw = textW('Śaka 0000', '600 12px Inter'); const centre = [g.cx - cw / 2 - 4, g.cy - 7 - H10 / 2 - 4, g.cx + cw / 2 + 4, g.cy + 9 + H10 / 2 + 4];
  G = { arcs, all, own, grid, seen: new Uint32Array(all.length), tick: 0, th0: sky.theta(0), spokes, spk: spokes.map((x) => x.slice(1)), spkN: spokes.map(([, x1, y1, x2, y2]) => { const L = Math.hypot(x2 - x1, y2 - y1); return [-(y2 - y1) / L, (x2 - x1) / L]; }), centre, g, key };
  YG.set(key, G); if (YG.size > 24) YG.delete(YG.keys().next().value); return G;
}
/** The spiral segments (indices into G.all) whose grid cells meet box b, each once. */
function nearSegs(G, b) { const out = []; const t = ++G.tick; const x0 = Math.floor(b[0] / GC), x1 = Math.floor(b[2] / GC), y0 = Math.floor(b[1] / GC), y1 = Math.floor(b[3] / GC);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const L = G.grid.get((x + 64) * 4096 + y + 64); if (L) for (const k of L) if (G.seen[k] !== t) { G.seen[k] = t; out.push(k); } } return out; }
const dPtSeg = (p, [x1, y1, x2, y2]) => { const dx = x2 - x1, dy = y2 - y1; const L = dx * dx + dy * dy; const u = L ? Math.max(0, Math.min(1, ((p[0] - x1) * dx + (p[1] - y1) * dy) / L)) : 0; return Math.hypot(p[0] - x1 - u * dx, p[1] - y1 - u * dy); };
const dPtSegs = (p, segs) => segs.reduce((m, sg) => Math.min(m, dPtSeg(p, sg)), Infinity);
const segInBox = (sg, b) => Math.max(sg[0], sg[2]) >= b[0] && Math.min(sg[0], sg[2]) <= b[2] && Math.max(sg[1], sg[3]) >= b[1] && Math.min(sg[1], sg[3]) <= b[3] && segHit(sg, b);
const boxHitsSegs = (b, segs) => segs.some((sg) => segInBox(sg, b));
const boxHitsSpiral = (G, b) => { for (const k of nearSegs(G, b)) if (segInBox(G.all[k], b)) return true; return false; };
/** Whether box b meets a spoke. A spoke lies on a line through the centre: a box clear of that line (its support
    along the line's normal) is clear of the spoke, so only the few the line test leaves are clipped. */
function boxHitsSpoke(G, b) { const px = (b[0] + b[2]) / 2 - G.g.cx, py = (b[1] + b[3]) / 2 - G.g.cy, hw = (b[2] - b[0]) / 2, hh = (b[3] - b[1]) / 2;
  for (let s = 0; s < 12; s++) { const n = G.spkN[s]; if (Math.abs(n[0] * px + n[1] * py) <= hw * Math.abs(n[0]) + hh * Math.abs(n[1]) && segInBox(G.spk[s], b)) return true; } return false; }
const boxesMeet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const dPtBox = (p, b) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3]));
/** Box to segment: 0 when they meet, else the least of the segment's ends to the box and the box's corners to it. */
const dBoxSeg = (b, s) => (segHit(s, b) ? 0 : Math.min(dPtBox([s[0], s[1]], b), dPtBox([s[2], s[3]], b), dPtSeg([b[0], b[1]], s), dPtSeg([b[2], b[1]], s), dPtSeg([b[0], b[3]], s), dPtSeg([b[2], b[3]], s)));
/** A box's gap to the nearest spoke, up to SPOKE_SOFT (a spoke whose line is that far off is skipped unclipped). */
const spokeGap = (G, b) => { const px = (b[0] + b[2]) / 2 - G.g.cx, py = (b[1] + b[3]) / 2 - G.g.cy, hw = (b[2] - b[0]) / 2, hh = (b[3] - b[1]) / 2; let d = SPOKE_SOFT;
  for (let s = 0; s < 12; s++) { const n = G.spkN[s]; if (Math.abs(n[0] * px + n[1] * py) - hw * Math.abs(n[0]) - hh * Math.abs(n[1]) >= SPOKE_SOFT) continue; d = Math.min(d, dBoxSeg(b, G.spk[s])); } return d; };
/** The soft cost of a place near a spoke: 8 per px inside SPOKE_SOFT (a label slides or stands off a few px rather
    than hug a spoke); a kept label nearer than SPOKE_KEEP is re-placed (nearest place by distance + this cost). */
const SPOKE_KEEP = 4; const spokePen = (G, b) => 8 * (SPOKE_SOFT - spokeGap(G, b));
/** A label box against the margin callout's: 8 px apart, and not in its column (x-overlap over 30 % of the narrower
    within 1.5 line pitches), where the two read as one block: "before Mithuna" over "Jyeṣṭha" reads "Mithuna
    Jyeṣṭha". The two months the junction new moon divides may head the callout (above it, in its column): the Adhika's
    closing new moon and the nija month's opening one are that new moon, so "Jyeṣṭha / new moon 4.48 h before Mithuna"
    reads true; the Adhika label, which the callout explains, may stack 3 px off it. a.j: 2 Adhika, 1 nija, else 0. */
const coClash = (a, c) => { const j = a.j || 0; if (boxesMeet(grow(a, j === 2 ? 3 : CO_GAP), c)) return true; const xo = Math.min(a[2], c[2]) - Math.max(a[0], c[0]); const gap = Math.max(c[1] - a[3], a[1] - c[3]);
  return xo > 0.3 * Math.min(a[2] - a[0], c[2] - c[0]) && gap < 1.5 * LH10 && (j === 0 || a[1] > c[1]); };
/** Which side of the junction lunation i is (coClash): 2 the Adhika, 1 the month its closing new moon opens, else 0. */
const junctionOf = (i) => { const Y = O.year; const m = Y.months[i]; return m.adhika ? 2 : i > 0 && Y.months[i - 1].adhika ? 1 : 0; };
const tagJ = (box, i) => { box.j = junctionOf(i); return box; };
/** Why a box fails in this geometry (null when it is clear). own: the lunation index whose arc it labels (-1: none);
    co: the callout's box (coClash), when placed. */
function yBoxFail(G, box, own, others, extraSegs = [], co = null) {
  const { g } = G; if (Math.hypot(Math.max(Math.abs(box[0] - g.cx), Math.abs(box[2] - g.cx)), Math.max(Math.abs(box[1] - g.cy), Math.abs(box[3] - g.cy))) > R.s - 3) return 'band'; // the farthest corner
  if (boxesMeet(box, G.centre)) return 'centre';
  if (boxHitsSpoke(G, grow(box, SPOKE_CLEAR))) return 'spoke';
  if (boxHitsSpiral(G, grow(box, 4))) return 'spiral';
  if (extraSegs.length && boxHitsSegs(grow(box, 2), extraSegs)) return 'leader';
  if (others.some((o) => boxesMeet(grow(box, 3), o))) return 'label';
  if (co && coClash(own >= 0 ? tagJ(box, own) : box, co)) return 'callout';
  if (own >= 0) { const c = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]; const rad = dPtSegs(c, G.arcs[own]) + 4.25; // 4 px, + the ink's 0.1 px past the em box
    for (const k of nearSegs(G, [c[0] - rad, c[1] - rad, c[0] + rad, c[1] + rad])) if (G.own[k] !== own && dPtSeg(c, G.all[k]) < rad) return 'ambiguous'; }
  return null;
}
/** A month label's forms: one line; an Adhika label may also stack its two words (it lies inside one sign, between two
    spokes, where one line seldom fits). */
const yLabelForms = (m) => { const one = [{ t: `${m.adhika ? 'Adhika ' : ''}${MASA[m.name]}`, cls: `yr-t${m.adhika ? ' ad' : ''}`, masa: 1 }];
  return m.adhika ? [one, [{ t: 'Adhika', cls: 'yr-t ad', masa: 1 }, { t: MASA[m.name], cls: 'yr-t ad', masa: 2 }]] : [one]; };
/** The margin callout's forms: two lines; else three or four narrower ones (when the frame turns its sector upright,
    the chord between two spokes inside the band is narrower than the two-line block); last, three short lines without
    "new moon" (its leader ends on the new-moon dot, which the legend names), for the few weeks a year when the Sun view
    stands the junction's sector upright at the bottom and the nija month's label must also fit in it, out of the
    callout's column. */
const yCalloutForms = (A) => { const h = `${J.truncFixed(A.mg.hours, 2)} h`, sg = SIGNS[A.mg.sign].iast; const ln = (t, callout) => ({ t, font: '400 10px Inter', cls: 'yr-c', ...(callout === undefined ? {} : { callout }) });
  return [[ln(`new moon ${h}`), ln(`before ${sg}`, A.mg.sign)], [ln('new moon'), ln(`${h} before`), ln(sg, A.mg.sign)], [ln('new moon'), ln(h), ln('before'), ln(sg, A.mg.sign)], [ln(h), ln('before'), ln(sg, A.mg.sign)]]; };
/** The adhika margin in words, truncated (never rounded up): hours to 0.01, the Sun's arc to 0.1′. */
const mgWords = (mg) => `${J.truncFixed(mg.hours, 2)} h (${J.truncFixed(mg.arcmin, 1)}′ of the Sun's motion)`;
const formKey = (runs) => runs.map((x) => x.t).join('|');
const yBlock = (runs, fontOf) => ({ w: Math.max(...runs.map((x) => textW(x.t, fontOf(x)))), h: H10 + LH10 * (runs.length - 1) });
const boxAt = (c, B) => [c[0] - B.w / 2, c[1] - B.h / 2, c[0] + B.w / 2, c[1] + B.h / 2];
/** The 33 places along lunation i's arc a label may sit beside (frame-polar, so the same in every frame). */
const ARCP = new Map();
function yArcPlaces(i) { let P = ARCP.get(i); if (P) return P; const m = O.year.months[i]; const span = m.end - m.start; P = [];
  for (let k = -16; k <= 16; k++) { const t = (m.start + m.end) / 2 + (k / 40) * span; const lon = yearSunAt(t); if (lon === null) continue; const r = YR.rOf(t); P.push({ lon, r, slide: Math.abs(k / 40) * span * (360 / 365.25) * RAD * r }); }
  ARCP.set(i, P); return P; }
/** Label candidates in cost order (px slid along the arc + px off it + ½ inside + the form's penalty): each of the 66
    streams (place × side) is in order of its offset, merged on a heap, so a search pays only for what it reads. */
function* yCands(i, B) {
  const P = yArcPlaces(i); const off0 = B.h / 2 + 5; const pen = B.pen || 0; const H = []; let seq = 0;
  const less = (a, b) => a.key < b.key || (a.key === b.key && a.seq < b.seq);
  const push = (x) => { H.push(x); let j = H.length - 1; while (j > 0) { const p = (j - 1) >> 1; if (!less(x, H[p])) break; H[j] = H[p]; j = p; } H[j] = x; };
  const pop = () => { const top = H[0]; const x = H.pop(); if (H.length) { let j = 0; for (;;) { const l = 2 * j + 1, r = l + 1; let m = -1; if (l < H.length) m = l; if (r < H.length && less(H[r], H[l])) m = r; if (m < 0 || !less(H[m], x)) break; H[j] = H[m]; j = m; } H[j] = x; } return top; };
  const at = (q, side, off) => { const r = q.r + side * off; return r < 4 || off > 110 ? null : { key: q.slide + off + (side < 0 ? 0.5 : 0) + pen, seq: seq++, q, side, off, lon: q.lon, r }; };
  for (const q of P) for (const side of [1, -1]) { const c = at(q, side, off0); if (c) push(c); }
  while (H.length) { const c = pop(); yield c; const n = at(c.q, c.side, c.off + 1); if (n) push(n); }
}
/** Near-search radius: a label or callout re-placed nearer than this to its last place moves there; else it is placed
    afresh (cost order) and cross-fades. */
const NEAR_R = 48;
/** Items within NEAR_R of a place in order of their distance (pre: a cheap test that skips the far ones). */
function* nearOrder(items, dOf) { const d = new Float64Array(items.length); const ix = [];
  for (let k = 0; k < items.length; k++) { const v = dOf(items[k]); d[k] = v; if (v < NEAR_R) ix.push(k); } ix.sort((a, b) => d[a] - d[b]); for (const k of ix) yield { ...items[k], key: d[k] }; }
/** Label candidates nearest a previous anchor pv (frame-polar px): only the 33 places whose arc point lies within
    NEAR_R + 110 px of it are expanded. */
function yNear(i, B, pv) { const P = yArcPlaces(i); const off0 = B.h / 2 + 5; const items = [];
  for (const q of P) { if (Math.abs(sdiff(q.lon, pv.lon)) * RAD * Math.min(q.r, pv.r) > NEAR_R + 4) continue; for (const side of [1, -1]) { const lo = Math.max(off0, side * (pv.r - q.r) - NEAR_R), hi = Math.min(110, side * (pv.r - q.r) + NEAR_R);
    for (let off = Math.ceil(lo - off0) + off0; off <= hi; off++) { const r = q.r + side * off; if (r < 4) break; items.push({ lon: q.lon, r }); } } }
  return nearOrder(items, (c) => Math.hypot(sdiff(c.lon, pv.lon) * RAD * ((c.r + pv.r) / 2), c.r - pv.r)); }
/** A search's statically clear candidates (clear of the frame: band, centre, spokes, spiral; a label also
    unambiguous), memoized per frame as they are read: the passes of one placement (yearPack's tries) re-read them free
    and test only what the placed labels and callout add. */
function* memo(G, key, make, ok) { const M = G.memo || (G.memo = new Map()); let S = M.get(key); if (!S) { S = { out: [], gen: make(), done: false }; M.set(key, S); }
  for (let i = 0; ; i++) { while (i >= S.out.length) { if (S.done) return; const n = S.gen.next(); if (n.done) { S.done = true; return; } const v = ok(n.value); if (v) S.out.push(v); } yield S.out[i]; } }
/** Place the label of lunation i: the clear candidate of least key + spoke penalty (near: key = distance to pv). */
function ySolveLabel(G, sky, i, B, others, extra, n = 0, co = null, pv = null) {
  const stat = (c) => { const box = boxAt(sky.pt(c.lon, c.r), B); return yBoxFail(G, box, i, []) ? null : { lon: c.lon, r: c.r, key: c.key, box: tagJ(box, i), pen: spokePen(G, box) }; };
  const gen = pv ? (function* () { for (const c of yNear(i, B, pv)) { const v = stat(c); if (v) yield v; } })() : memo(G, `L${i}|${r3(B.w)}|${r3(B.h)}|${B.pen || 0}`, () => yCands(i, B), stat);
  const free = (c) => !((extra.length && boxHitsSegs(grow(c.box, 2), extra)) || others.some((o) => boxesMeet(grow(c.box, 3), o)) || (co && coClash(c.box, co)));
  if (!n) { let best = null; for (const c of gen) { if (best && c.key >= best.cost) break; if (!free(c)) continue; const cost = c.key + c.pen;
      if (!best || cost < best.cost) best = { lon: c.lon, r: c.r, cost, box: c.box }; if (!c.pen) break; } return best; }
  const found = []; // n > 0: up to n clear places, each ≥ 6 px from the ones before it
  for (const c of gen) { if (!free(c)) continue; const p = sky.pt(c.lon, c.r);
    if (found.every((f) => Math.hypot(f.p[0] - p[0], f.p[1] - p[1]) >= 6)) { found.push({ lon: c.lon, r: c.r, cost: c.key + c.pen, p }); if (found.length >= n) break; } }
  return found;
}
/** The spoke nearest a point: the one nearest in angle (a spoke is radial, r 60–202, so its distance from a point
    grows with the angle between them inside 90°, whether the point lies beside it or beyond either end). */
const nearestSpoke = (G, p) => Math.round(mod360(SENSE * (Math.atan2(p[1] - G.g.cy, p[0] - G.g.cx) / RAD - G.th0)) / 30) % 12;
/** Callout candidates round the junction J0 in cost order: d px out (6–130, every 4°), + 40 where the nearest spoke is
    not the margin's own (at equal cost those come first, as a stable sort would put them). */
function* yCoCands(G, A, J0) { const late = [];
  for (let D = 6; D <= 170; D++) { if (late[D - 40]) for (const p of late[D - 40]) yield { key: D, p };
    if (D <= 130) { const L = []; for (let b = 0; b < 360; b += 4) { const p = [J0[0] + D * Math.cos(b * RAD), J0[1] + D * Math.sin(b * RAD)]; if (nearestSpoke(G, p) === A.mg.sign) yield { key: D, p }; else L.push(p); } late[D] = L; } } }
/** Callout candidates within NEAR_R of a previous screen place P whose nearest spoke is the margin's own. */
function* yCoNear(G, A, J0, P) { const dP = Math.hypot(P[0] - J0[0], P[1] - J0[1]); const bP = Math.atan2(P[1] - J0[1], P[0] - J0[0]) / RAD; const items = [];
  for (let d = Math.max(6, Math.ceil(dP - NEAR_R)); d <= Math.min(130, dP + NEAR_R); d++) for (let b = 0; b < 360; b += 4) { if (Math.abs(sdiff(b, bP)) * RAD * Math.min(d, dP) > NEAR_R + 4) continue; items.push({ p: [J0[0] + d * Math.cos(b * RAD), J0[1] + d * Math.sin(b * RAD)] }); }
  for (const c of nearOrder(items, (x) => Math.hypot(x.p[0] - P[0], x.p[1] - P[1]))) if (nearestSpoke(G, c.p) === A.mg.sign) yield c; }
function ySolveCallout(G, sky, A, B, others, n = 0, near = null) {
  const J0 = sky.pt(A.nm.sunLon, YR.rOf(A.m.end)); const sp = G.spokes[A.mg.sign].slice(1); const found = []; // n > 0: up to n clear places, each ≥ 6 px from the ones before it
  const stat = (c) => { const box = boxAt(c.p, B); const ld = yCalloutStatic(G, A, J0, sp, box); return ld ? { ...c, box, ld } : null; };
  const gen = near ? (function* () { for (const c of yCoNear(G, A, J0, near)) { const v = stat(c); if (v) yield v; } })() : memo(G, `C${r3(B.w)}|${r3(B.h)}`, () => yCoCands(G, A, J0), stat);
  for (const c of gen) { if (n && !found.every((f) => Math.hypot(f.p[0] - c.p[0], f.p[1] - c.p[1]) >= 6)) continue; if (!yCalloutFree(c.box, c.ld, others)) continue;
    const r = { cx: c.p[0] - G.g.cx, cy: c.p[1] - G.g.cy, leader: [c.ld], box: c.box, cost: c.key, p: c.p }; if (!n) return r; found.push(r); if (found.length >= n) break; }
  return n ? found : null;
}
/** The callout box's leader when the box is clear of the frame (null when not): clear of band, centre, spokes and
    spiral, ≥ 4 px off its own spoke (the glyphs' ink runs up to 0.1 px past the em-box model, hence the 0.25 px
    margin), out of the hub inside the spiral's first turn (where it reads as the year's own line), and its leader
    crosses no spoke but its own (which it meets at the junction), no spiral beyond the junction and not the centre's
    year. yCalloutFree adds the labels placed before it: coClash, and the leader through none of them. */
function yCalloutStatic(G, A, J0, sp, box) {
  if (boxHitsSegs(grow(box, 4.25), [sp]) || yBoxFail(G, box, -1, [])) return null; // its own spoke first: the junction lies on it
  const { cx, cy } = G.g; if (Math.hypot(Math.max(box[0] - cx, 0, cx - box[2]), Math.max(box[1] - cy, 0, cy - box[3])) < RY.r0) return null;
  const ld = yLeader(J0, box); if (!ld || boxHitsSegs(G.centre, [ld])) return null;
  if (G.spokes.some(([s, ...sg]) => s !== A.mg.sign && segsCross(ld, sg))) return null;
  for (const k of nearSegs(G, [Math.min(ld[0], ld[2]), Math.min(ld[1], ld[3]), Math.max(ld[0], ld[2]), Math.max(ld[1], ld[3])])) { const sg = G.all[k];
    if (dPtSeg(J0, [sg[0], sg[1], sg[0], sg[1]]) > 4 && dPtSeg(J0, [sg[2], sg[3], sg[2], sg[3]]) > 4 && segsCross(ld, sg)) return null; }
  return ld;
}
const yCalloutFree = (box, ld, others) => !others.some((o) => coClash(o, box) || boxHitsSegs(grow(o, 2), [ld]));
function yCalloutLeader(G, A, J0, sp, box, others) { const ld = yCalloutStatic(G, A, J0, sp, box); return ld && yCalloutFree(box, ld, others) ? ld : null; }
const segsCross = ([a1, b1, a2, b2], [c1, d1, c2, d2]) => { const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px)); return o(a1, b1, a2, b2, c1, d1) * o(a1, b1, a2, b2, c2, d2) < 0 && o(c1, d1, c2, d2, a1, b1) * o(c1, d1, c2, d2, a2, b2) < 0; };
/** The leader: from 2.5 px off the junction dot to 2 px short of the callout box (STROKE_CLEAR), when that is ≥ 4 px. */
function yLeader(J0, box) {
  const b = grow(box, K.STROKE_CLEAR); const c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; const dx = c[0] - J0[0], dy = c[1] - J0[1]; const L = Math.hypot(dx, dy); if (!L) return null;
  const u = [dx / L, dy / L]; let tEnd = L; // the ray from J0 to the centre leaves the grown box at tEnd
  for (const [lo, hi, k] of [[b[0], b[2], 0], [b[1], b[3], 1]]) { if (Math.abs(u[k]) < 1e-12) continue; for (const e of [lo, hi]) { const t = (e - J0[k]) / u[k]; if (t <= 0) continue; const q = [J0[0] + t * u[0], J0[1] + t * u[1]]; const o = 1 - k; if (q[o] >= (o ? b[1] : b[0]) - 1e-9 && q[o] <= (o ? b[3] : b[2]) + 1e-9) tEnd = Math.min(tEnd, t); } }
  const t0 = 2.5; if (tEnd - t0 < 4) return null; return [J0[0] + t0 * u[0], J0[1] + t0 * u[1], J0[0] + tEnd * u[0], J0[1] + tEnd * u[1]];
}
/** The placement for frame sky (prev: the placement to keep where it is still valid). Labels as frame-polar anchors.
    A previous placement's labels are placed first (what stays, stays; the callout moves round it), then in the usual
    order (callout, then labels inner first). Where that leaves something without a clear place, it tries the adhika label before its callout, then that and the labels the tries dropped (kept places first,
    then afresh). When one label beside the junction is all that is lost (a few weeks a year in the Sun view, when the
    junction's two sectors stand upright and narrow at the bottom), the callout and that label are chosen as a pair from
    the clear places of each, form by form, before the fresh tries. The try that drops least wins. */
function yearPack(sky, g, prev = null, rest = false) {
  const A = adhikaInfo(); const lost = (p) => p.labels.filter((l) => l.dropped).length + (p.callout || !(A || {}).mg ? 0 : 1);
  const FS = A && A.mg ? yCalloutForms(A).map(formKey) : []; const fiOf = (p) => (p.callout ? FS.indexOf(formKey(p.callout.runs)) : -1);
  // a narrower callout form is a fallback, not a habit: where what stays leaves the callout only a narrower form, it
  // goes first in a wider form wherever that is clear and the labels move round it (when none is lost). In motion
  // (Play, drag, hold) that is tried at most once a degree of the frame's rotation and once a quarter second (upAt,
  // upMs); at rest (a step, a jump, the end of a motion: settleYear) every time, and when the labels cannot all move
  // round it, the fresh placement (what a cold render here draws) takes over if its callout is wider
  const upgrade = (p) => { const f = fiOf(p); if (!prev || f <= 0) return p; const now = performance.now();
    if (!rest && prev.upAt !== undefined && (Math.abs(sdiff(p.phi, prev.upAt)) < 1 || now - prev.upMs < 250)) { p.upAt = prev.upAt; p.upMs = prev.upMs; return p; }
    const q = yearPack1(sky, g, prev, [], {}, f); if (!lost(q) && fiOf(q) >= 0 && fiOf(q) < f) return Object.assign(q, { upAt: p.phi, upMs: now });
    if (rest) { const F = freshPack(sky, g); if (!lost(F) && fiOf(F) >= 0 && fiOf(F) < f) return { ...F, upAt: p.phi, upMs: now }; } return Object.assign(p, { upAt: p.phi, upMs: now }); };
  // with a previous placement its labels go first, so what moves (often the callout alone) moves round what stays
  let best = yearPack1(sky, g, prev, prev ? prev.labels.filter((l) => l && !l.dropped).map((l) => l.i) : []); if (!lost(best)) return upgrade(best);
  if (prev) { const p = yearPack1(sky, g, prev, []); if (!lost(p)) return upgrade(p); if (lost(p) < lost(best)) best = p; }
  const ai = A && A.mg ? [O.year.months.indexOf(A.m)] : []; const D = new Set(); const tried = new Set();
  const drops = (p) => p.labels.forEach((l) => { if (l.dropped && !ai.includes(l.i)) D.add(l.i); }); drops(best);
  const take = (p) => { if (!p) return false; drops(p); if (lost(p) < lost(best)) best = p; return !lost(best); };
  const pairStage = (pA) => { if (D.size !== 1 || !pA || !pA.callout || !ai.length || pA.labels[ai[0]].dropped) return null;
    const G = yearGeom(sky, g); const fontOf = (m, x) => (x.masa ? MONTH_FONT(m, true) : x.font);
    const La = pA.labels[ai[0]]; const aBox = tagJ(boxAt(sky.pt(La.lon, La.r), yBlock(La.runs, (x) => fontOf(La.m, x))), ai[0]);
    const d = [...D][0]; const key = `${d}|${r3(La.lon)}|${r3(La.r)}`; if (tried.has(key)) return null; tried.add(key);
    const m = O.year.months[d]; const f = yLabelForms(m)[0]; const Bl = yBlock(f, (x) => fontOf(m, x));
    const Ls = ySolveLabel(G, sky, d, Bl, [aBox], [], 40).map((l) => ({ ...l, box: tagJ(boxAt(sky.pt(l.lon, l.r), Bl), d) }));
    for (const runs of yCalloutForms(A)) { const B = yBlock(runs, (x) => x.font); const pairs = [];
      for (const c of ySolveCallout(G, sky, A, B, [aBox], 40)) for (const l of Ls) if (!coClash(l.box, c.box) && !boxHitsSegs(grow(l.box, 2), c.leader)) pairs.push({ c, l, cost: c.cost + l.cost });
      pairs.sort((x, y) => x.cost - y.cost);
      for (const { c, l } of pairs.slice(0, 3)) { const p = yearPack1(sky, g, { callout: { ...polarOf(sky, g, c.p), runs, B }, labels: [] }, [...ai, d], { [d]: { lon: l.lon, r: l.r, runs: f } }); if (take(p)) return p; } }
    return null; };
  if (prev) for (const first of [ai, [...ai, ...D]]) if (take(yearPack1(sky, g, prev, first))) return best; // kept places first: cheap
  if (pairStage(best)) return best;
  let pA = null; for (const k of [1, 2]) { const p = yearPack1(sky, g, null, k === 1 ? ai : [...ai, ...D]); if (k === 1) pA = p; if (take(p)) return best; }
  pairStage(pA); return best;
}
function yearPack1(sky, g, prev, first, pins = {}, upTo = undefined) { // first: the month labels placed before the callout; pins: label i at a given place;
  // upTo: the callout only in a form before that index, wherever it is clear (an upgrade try: yearPack)
  const Y = O.year; const G = yearGeom(sky, g); const A = adhikaInfo(); const out = { labels: new Array(Y.months.length), callout: null, phi: sky.theta(0) };
  const fontOf = (m, x) => (x.masa ? MONTH_FONT(m, true) : x.font); const placed = []; let extra = []; let coBox = null;
  const placeCallout = () => { if (!A || !A.mg) return; let co = null; const J0 = sky.pt(A.nm.sunLon, YR.rOf(A.m.end)); const sp = G.spokes[A.mg.sign].slice(1); const pc = prev && prev.callout; const forms = yCalloutForms(A);
    const fi0 = pc ? forms.findIndex((f) => formKey(f) === formKey(pc.runs)) : -1; const near = (fs) => { const P = sky.pt(pc.lon, pc.r);
      for (const runs of fs) { const B = yBlock(runs, (x) => x.font); const c = ySolveCallout(G, sky, A, B, placed, 0, P); if (c) return { box: c.box, leader: c.leader, ...polarOf(sky, g, c.p), runs, B }; } return null; };
    if (pc && upTo === undefined) { const box = boxAt(sky.pt(pc.lon, pc.r), pc.B); const ld = yCalloutLeader(G, A, J0, sp, box, placed); if (ld) co = { box, leader: [ld], lon: pc.lon, r: pc.r, runs: pc.runs, B: pc.B, kept: true }; }
    // where it was drawn is no longer clear: the nearest clear place in the widest form that has one, up to its own
    if (!co && pc && pc.lon !== undefined && upTo === undefined) co = near(fi0 < 0 ? forms : forms.slice(0, fi0 + 1));
    for (const runs of forms.slice(0, upTo)) { if (co) break; const B = yBlock(runs, (x) => x.font); const c = ySolveCallout(G, sky, A, B, placed);
      if (c) co = { box: c.box, leader: c.leader, ...polarOf(sky, g, c.p), runs, B }; }
    if (co) { out.callout = { ...co, sign: A.mg.sign }; coBox = co.box; extra = co.leader; } };
  const placeLabel = (i) => { const m = Y.months[i]; const forms = yLabelForms(m); let L = null; let runs = forms[0];
    const pv = pins[i] || (prev && prev.labels[i] && !prev.labels[i].dropped ? prev.labels[i] : null);
    if (pv) { const B = yBlock(pv.runs, (x) => fontOf(m, x)); const box = boxAt(sky.pt(pv.lon, pv.r), B); if (!yBoxFail(G, box, i, placed, extra, coBox) && (pins[i] || spokeGap(G, box) >= SPOKE_KEEP)) { L = { lon: pv.lon, r: pv.r, box, kept: !pins[i] }; runs = pv.runs; } }
    if (!L && pv && !pins[i]) for (const f of [pv.runs, ...forms.filter((x) => x.length !== pv.runs.length)]) { // the nearest clear place, its form first
      const c = ySolveLabel(G, sky, i, yBlock(f, (x) => fontOf(m, x)), placed, extra, 0, coBox, pv); if (c) { L = c; runs = f; break; } }
    if (!L) { let best = null; forms.forEach((f, fi) => { const B = { ...yBlock(f, (x) => fontOf(m, x)), pen: fi * 12 }; const c = ySolveLabel(G, sky, i, B, placed, extra, 0, coBox);
        if (c && (!best || c.cost < best.cost)) best = { ...c, runs: f }; });
      if (best) { L = best; runs = best.runs; } }
    const title = `${m.adhika ? 'Adhika ' : ''}${MASA[m.name]} · ${fdt(m.start)} → ${fdt(m.end)}${m.adhika && A && A.mg ? ` · no saṃkrānti: its closing new moon falls ${mgWords(A.mg)} before ${SIGNS[A.mg.sign].iast} saṃkrānti` : ''}${m.kshayaFollows ? ' · a kṣaya month follows' : ''}`;
    if (!L) { out.labels[i] = { m, i, runs, dropped: true }; return; } placed.push(tagJ(L.box, i)); out.labels[i] = { m, i, runs, lon: L.lon, r: L.r, title, kept: !!L.kept }; };
  let order = Y.months.map((m, i) => i).sort((a, b) => YR.rOf(Y.months[a].start) - YR.rOf(Y.months[b].start)); // inner (tighter) lunations first
  const pre = order.filter((i) => first.includes(i)); for (const i of pre) placeLabel(i); order = order.filter((i) => !first.includes(i));
  placeCallout(); for (const i of order) placeLabel(i);
  return out;
}
const G0spoke = (sky, s0) => { const a = sky.pt(s0 * 30, RY.r0), b = sky.pt(s0 * 30, RY.spoke1); return [a[0], a[1], b[0], b[1]]; };
const polarOf = (sky, g, p) => ({ lon: mod360(SENSE * (Math.atan2(p[1] - g.cy, p[0] - g.cx) / RAD - sky.theta(0))), r: Math.hypot(p[0] - g.cx, p[1] - g.cy) });
/** A fresh placement for a frame (what a cold render there draws), kept per frame: a MORPH's target is one, and the
    idle time after a settled render fills the others (prewarm), so a MORPH click finds its target ready. */
const PKC = new Map();
function freshPack(sky, g) { const k = `${r6(sky.theta(0))}|${g.W}|${g.cx}|${g.cy}`; let p = PKC.get(k);
  if (!p) { p = { ...yearPack(sky, g, null), key: r6(sky.theta(0)), w: g.W }; PKC.set(k, p); if (PKC.size > 12) PKC.delete(PKC.keys().next().value); } return p; }
/** The placement drawn now: a MORPH in flight (yearFlight); else the last placement kept where valid for this rotation
    (st.yp), or a fresh one on a cold render. */
function yearPlacement(sky, g, M) {
  const mo = st.morph; if (mo && mo.yp1 && mo.v < 1) return yearFlight(mo, sky, g, M);
  const key = r6(sky.theta(0)); const rest = !(window.__perfRun || st.play || st.drag || st.hold);
  // live: placed in motion, where a narrower callout form may stand until the motion ends (settleYear re-places it)
  if (!st.yp || st.yp.key !== key || st.yp.w !== g.W || (rest && st.yp.live)) st.yp = st.cold || !st.yp || st.yp.w !== g.W ? freshPack(sky, g) : { ...yearPack(sky, g, st.yp, rest), key, w: g.W, live: !rest };
  return st.yp;
}
/** A Year MORPH in flight at progress v: every anchor eases (frame-polar) from the drawn placement (mo.yp0: an
    interrupted MORPH's eased anchors and fades) to the target's fresh one (mo.yp1); a form changes at v = ½. The
    spiral breaks round every label drawn across it (§4.7 rule 1), and the leader round the current month and the
    adhika label. The current month, the adhika label and the margin callout never yield; any other label yields
    (fades) where it meets one of those, the centre, the sign band, the callout's leader, or another label (the one
    that travels further yields). Meetings are sampled at v = k/16: a label is out
    within 1/32 of a sampled meeting and fades over the next 3/32 (≈ 45 ms of a 480 ms MORPH), fully back at both
    ends; one that meets something at v itself is not drawn. A label faded at an interrupt returns over v ≤ ¼. */
const YN = 16;
function flightItems(mo, v, sky, g, M) {
  const fontOf = (m, x) => (x.masa ? MONTH_FONT(m, true) : x.font); const out = []; const A = adhikaInfo(); const Y = O.year;
  const curI = Y.months.findIndex((m) => m.start <= M.t && M.t < m.end); const ai = A ? Y.months.indexOf(A.m) : -1;
  const lerp = (a, b) => ({ lon: a.lon + sdiff(b.lon, a.lon) * v, r: a.r + (b.r - a.r) * v, d: Math.hypot(sdiff(b.lon, a.lon) * RAD * b.r, b.r - a.r) });
  mo.yp1.labels.forEach((b, i) => { const a = mo.yp0 ? mo.yp0.labels[i] : null; const okA = !!(a && !a.dropped), okB = !!(b && !b.dropped); if (!okA && !okB) return;
    const q = okA && okB ? lerp(a, b) : okB ? { lon: b.lon, r: b.r, d: 0 } : { lon: a.lon, r: a.r, d: 0 }; const src = okB ? b : a;
    const runs = okA && okB && v < 0.5 ? a.runs : src.runs;
    out.push({ key: i, i, m: src.m, runs, title: src.title, lon: q.lon, r: q.r, d: q.d, pri: i === curI || i === ai, o0: okA && a.o !== undefined ? a.o : okA ? 1 : 0, o: 1,
      box: boxAt(sky.pt(q.lon, q.r), yBlock(runs, (x) => fontOf(src.m, x))) }); });
  const c1 = mo.yp1.callout, c0 = mo.yp0 ? mo.yp0.callout : null;
  if (A && (c1 || c0)) { const q = c1 && c0 ? lerp(c0, c1) : { ...(c1 || c0), d: 0 }; const runs = c1 && c0 && v < 0.5 ? c0.runs : (c1 || c0).runs; const B = yBlock(runs, (x) => x.font);
    const box = boxAt(sky.pt(q.lon, q.r), B); out.push({ key: 'c', co: true, runs, B, lon: q.lon, r: q.r, d: q.d, pri: true, o0: 1, o: 1, box, ld: yLeader(sky.pt(A.nm.sunLon, YR.rOf(A.m.end)), box) }); }
  return out;
}
/** What yields at one frame of a flight (keys), and how many pairs of never-yielding items meet (pp, reported). */
function flightHits(items, sky, g) {
  const G = yearGeom(sky, g); const H = new Set(); const pri = items.filter((x) => x.pri);
  const band = (b) => [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].some(([x, y]) => Math.hypot(x - g.cx, y - g.cy) > R.s - 2);
  for (const x of items) { if (x.pri) continue; const b = x.box;
    if (band(b) || boxesMeet(grow(b, 1), G.centre) || pri.some((p) => boxesMeet(grow(b, 1.5), p.box) || (p.ld && boxHitsSegs(grow(b, 1), [p.ld])))) H.add(x.key); }
  const rest = items.filter((x) => !x.pri && !H.has(x.key));
  for (let a = 0; a < rest.length; a++) for (let b = a + 1; b < rest.length; b++) { const x = rest[a], y = rest[b]; if (H.has(x.key) || H.has(y.key)) continue; if (boxesMeet(grow(x.box, 1.5), y.box)) H.add(x.d >= y.d ? x.key : y.key); }
  let pp = 0; for (let a = 0; a < pri.length; a++) for (let b = a + 1; b < pri.length; b++) if (boxesMeet(grow(pri[a].box, 1), pri[b].box)) pp++;
  H.pp = pp; return H;
}
function yearFlight(mo, sky, g, M) {
  const v = mo.v; const items = flightItems(mo, v, sky, g, M); const H = flightHits(items, sky, g); const sun = M.sm.sun; mo.ys = mo.ys || [];
  const ends = Math.max(0, 1 - v * YN, 1 - (1 - v) * YN); // fully back at v = 0 and v = 1
  for (let k = 1; k < YN; k++) { const vk = k / YN; const dv = Math.abs(v - vk); if (dv >= 2 / YN) continue;
    if (!mo.ys[k]) { const sk = frames(g, mo.from + sdiff(phiTarget(mo.view, mo.orient, sun), mo.from) * vk, sun).sky; mo.ys[k] = flightHits(flightItems(mo, vk, sk, g, M), sk, g); }
    const o = Math.max(ends, Math.min(1, Math.max(0, (dv - 0.5 / YN) / (1.5 / YN)))); for (const it of items) if (mo.ys[k].has(it.key)) it.o = Math.min(it.o, o); }
  for (const it of items) { if (H.has(it.key)) it.o = 0; else if (it.o0 < 1) it.o = Math.min(it.o, it.o0 + (1 - it.o0) * Math.min(1, v / 0.25)); }
  mo.pp = Math.max(mo.pp || 0, H.pp);
  const labels = new Array(O.year.months.length); let callout = null;
  for (const it of items) { if (it.co) callout = { lon: it.lon, r: it.r, runs: it.runs, B: it.B, o: 1, sign: adhikaInfo().mg.sign }; else labels[it.i] = { m: it.m, i: it.i, runs: it.runs, title: it.title, lon: it.lon, r: it.r, o: it.o, pri: it.pri }; }
  return { labels, callout, inFlight: true, pri: items.filter((x) => x.pri).map((x) => x.box), drawn: items.filter((x) => x.o > 0).map((x) => x.box) };
}
function adhikaInfo() {
  const Y = O.year; const m = Y.months.find((x) => x.adhika); if (!m) return null;
  const nm = Y.newMoons.find((x) => Math.abs(x.jdUt - m.end) < 1e-6); return { m, nm, mg: nm && nm.after };
}
/** The spiral frame's own reading (T-ANG / T-TIME): a spiral does not turn as a circle does, so the kit reads its marks
    through this check (reader 'hook'; the frame has no sense). A new-moon dot or the instant's dot: its radius mapped
    back to its instant (r = rOf(t), within 1 s) and its angle to θ(its λ☉). A lunation run: every vertex on the Sun's
    path at the instant its radius gives (its angle θ(λ☉(tOf(r))), the oracle's daily samples through their Hermite; the
    adhika run's two strokes less their 1.5 px offset), and its two ends at the opening and closing new moons (their
    instants, and the engine's λ☉ there). A run broken round labels in flight (data-cut) drops whole daily segments, so
    every vertex it keeps is a sample and its angle is read at each; its ends are no longer the new moons, so it gives
    no time. → { ang: degrees off, time: seconds off } */
function spiralCheck(sky, g) {
  const polar = (x, y, dr) => ({ r: Math.hypot(x - g.cx, y - g.cy) - dr, th: Math.atan2(y - g.cy, x - g.cx) / RAD });
  const angAt = (p, lon) => Math.abs(sdiff(p.th, sky.theta(lon)));
  const onPath = (p) => { const lon = yearSunAt(YR.tOf(p.r)); return lon === null ? Infinity : angAt(p, lon); };
  return (el) => {
    const d = el.dataset; const tg = el.tagName.toLowerCase(); const dr = +(d.dr || 0);
    if (tg === 'circle') { const p = polar(+el.getAttribute('cx'), +el.getAttribute('cy'), 0); return { ang: angAt(p, +d.lon), time: Math.abs(YR.tOf(p.r) - +d.jd) * 86400 }; }
    if (tg !== 'path') return {};
    const nums = (el.getAttribute('d').match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number); const pts = []; for (let i = 0; i + 1 < nums.length; i += 2) pts.push(polar(nums[i], nums[i + 1], dr));
    if (!pts.length) return {};
    let ang = 0; for (const p of pts) ang = Math.max(ang, onPath(p));
    if (d.cut) return { ang };
    const a = pts[0], b = pts[pts.length - 1];
    if (d.lon0 !== undefined) ang = Math.max(ang, angAt(a, +d.lon0)); if (d.lon1 !== undefined) ang = Math.max(ang, angAt(b, +d.lon1));
    return { ang, time: Math.max(Math.abs(YR.tOf(a.r) - +d.jd0), Math.abs(YR.tOf(b.r) - +d.jd1)) * 86400 };
  };
}
function drawYear(S, g, F, M) {
  const { sky } = F; const Y = O.year; const G = { cells: {}, bounds: {} };
  const P = (t, lon, dr = 0) => sky.pt(lon, YR.rOf(t) + dr);
  const ysun = (t) => { const v = yearSunAt(t); if (v === null) S.count('spiralGaps'); return v; }; // a gap fails the lunation check
  S.frame({ name: 'spiral', kind: 'spiral', cx: g.cx, cy: g.cy, rOf: YR.rOf, tOf: YR.tOf, sky, check: spiralCheck(sky, g) }); // no sense: read through its check (hook)
  // sign band (stays): fills, labels, boundaries
  const fa = [], fb = []; for (let s = 0; s < 12; s++) (s % 2 ? fb : fa).push(K.sectorPath(sky, s * 30, s * 30 + 30, R.s, R.b));
  S.fill('fill', fa.join(''), 'bf-a'); S.fill('fill', fb.join(''), 'bf-b'); G.cells.sign = subpaths(fa) + subpaths(fb);
  const texts = [];
  for (let s = 0; s < 12; s++) { const su = s === M.sunSign; const p = sky.pt(s * 30 + 15, R.sLab);
    texts.push(S.text('text', p[0], p[1], [[LBL.sign(s), `${su ? 600 : 500} 10px Inter`]], `sgn-t${su ? ' su' : ''}`, { anchor: 'middle', vc: true, title: `${SIGNS[s].iast} · ${SIGNS[s].en}`, lang: SIGN_LANG, data: { sign: s } })); }
  // spiral polylines (the samples are the oracle's daily Sun; the ends of a span are Hermite on them)
  const pts = (a, b, dr = 0) => { const out = [P(a, ysun(a), dr)]; for (let i = 0; i < YS.jdUt.length; i++) if (YS.jdUt[i] > a && YS.jdUt[i] < b) out.push(P(YS.jdUt[i], YS.lon[i], dr)); out.push(P(b, ysun(b), dr)); return out; };
  const segsOf = (p) => p.slice(1).map((q, i) => [p[i][0], p[i][1], q[0], q[1]]);
  const curM = Y.months.find((m) => m.start <= M.t && M.t < m.end);
  // each lunation's run ends on its new moons: its ends carry their instants and the engine's λ☉ (T-TIME and T-ANG on
  // the spiral), at 1e-6 px like every time-bearing Year mark
  const nmAt = (jd) => Y.newMoons.find((x) => Math.abs(x.jdUt - jd) < 1e-6);
  const runA = (m, extra = '') => { const a = nmAt(m.start), b = nmAt(m.end); return ` data-jd0="${m.start}" data-jd1="${m.end}"${a ? ` data-lon0="${a.sunLon}"` : ''}${b ? ` data-lon1="${b.sunLon}"` : ''}${extra} data-fr="spiral"`; };
  // month labels at their placement for this frame (yearPlacement); the current month in the accent; the adhika
  // margin's callout with its leader to the junction new moon. At rest a label (or the callout) that was re-placed more
  // than 8 px off its last anchor, or in another form, cross-fades: its old copy leaves through the overlay (paintXf)
  // over dur-quick while the new one arrives over dur-fast. In a MORPH a yielding label carries its fade (yearFlight).
  const YPn = yearPlacement(sky, g, M); const fly = !!YPn.inFlight; const now = performance.now(); const qi = motionMs('REVEAL_IN');
  const prevScr = !st.cold && !st.still && st.yScreen ? st.yScreen : null; const scr = {}; let hidden = 0; const shown = [];
  const fade = (key, n0, L, p) => { const html = S.L.text.slice(n0).join(''); let style = '', cls = '';
    if (fly) { if (L.o !== undefined && L.o < 1) style = `opacity:${r3(L.o)}`; }
    else if (prevScr) { const q = prevScr[key];
      if (q && (q.hidden || Math.hypot(sdiff(L.lon, q.lon) * RAD * L.r, L.r - q.r) > 8 || q.form !== formKey(L.runs))) st.yXf[key] = { at: now, html: q.hidden ? '' : q.html, dx: q.hidden ? 0 : sky.pt(q.lon, q.r)[0] - q.p[0], dy: q.hidden ? 0 : sky.pt(q.lon, q.r)[1] - q.p[1] };
      const xf = st.yXf[key]; const age = xf ? now - xf.at : Infinity; if (age < qi) { cls = 'fx-in'; style = `animation-delay:-${Math.round(age)}ms`; } }
    scr[key] = { lon: L.lon, r: L.r, p, form: formKey(L.runs), html };
    if (style) S.L.text.splice(n0, S.L.text.length - n0, `<g${cls ? ` class="${cls}"` : ''} style="${style}">${html}</g>`); };
  for (const L of YPn.labels) { if (!L || L.dropped) { S.count('labelsDropped'); continue; } if (fly && L.o <= 0) { hidden++; scr[L.i] = { hidden: true }; continue; }
    const m = L.m; const isCur = m === curM; const p = sky.pt(L.lon, L.r); const n0 = S.L.text.length;
    L.runs.forEach((x, k) => { const font = MONTH_FONT(m, isCur); const y = p[1] + (k - (L.runs.length - 1) / 2) * LH10;
      S.text('text', p[0], y, [[x.t, font]], `${x.cls}${isCur ? ' cur' : ''}`, { anchor: 'middle', vc: true, lang: 'sa-Latn', title: L.title, data: x.masa === 1 ? { masa: m.name, adhika: m.adhika ? 1 : 0, i: L.i } : { i2: L.i } }); });
    fade(L.i, n0, L, p); shown.push({ i: L.i, box: boxAt(p, yBlock(L.runs, () => MONTH_FONT(m, true))) }); S.count('monthLabels'); }
  const CO = YPn.callout; const A0 = adhikaInfo();
  if (CO) { const p = sky.pt(CO.lon, CO.r); const n0 = S.L.text.length; CO.runs.forEach((x, k) => { const y = p[1] + (k - (CO.runs.length - 1) / 2) * LH10;
      S.text('text', p[0], y, [[x.t, x.font]], x.cls, { anchor: 'middle', vc: true, lang: 'sa-Latn', title: `Adhika ${MASA[A0.m.name]}: its closing new moon falls ${mgWords(A0.mg)} before ${SIGNS[A0.mg.sign].iast} saṃkrānti`, data: x.callout !== undefined ? { callout: x.callout, co: 1 } : { co: 1 } }); });
    fade('c', n0, CO, p);
    const J0 = sky.pt(A0.nm.sunLon, YR.rOf(A0.m.end)); const box = boxAt(p, CO.B); const ld = yLeader(J0, box);
    // in flight the leader breaks round the never-yielding labels it meets (the others yield to it)
    if (ld) { if (fly) for (const [a, b] of K.pieces([ld[0], ld[1]], [ld[2], ld[3]], YPn.pri.filter((q) => q !== null).map((q) => grow(q, K.STROKE_CLEAR)).filter((q) => !boxesMeet(q, grow(box, K.STROKE_CLEAR + 0.5))))) S.line('ink', a, b, 'yr-ld', ' data-leader="1"');
      else S.line('ink', [ld[0], ld[1]], [ld[2], ld[3]], 'yr-ld', ' data-leader="1"'); } }
  else if (A0 && A0.mg) S.count('calloutDropped');
  st.yScreen = scr; st.yHidden = hidden; st.yDrawn = YPn; st.yShown = shown;
  if (!fly) for (const k of Object.keys(st.yXf)) if (now - st.yXf[k].at >= Math.max(qi, motionMs('REVEAL_OUT'))) delete st.yXf[k];
  // centre: the year
  const yr = M.day ? M.day.year : null;
  if (yr) { S.text('text', g.cx, g.cy - 7, [[`Śaka ${yr.shaka}`, '600 12px Inter']], 'yr-y', { anchor: 'middle', vc: true, lang: 'sa-Latn' });
    S.text('text', g.cx, g.cy + 9, [['amānta year', '400 10px Inter']], 'lg-t', { anchor: 'middle', vc: true, lang: 'sa-Latn' }); }
  const avoid = S.boxes(K.STROKE_CLEAR);
  // saṃkrānti spokes at the sign boundaries; sign-band boundaries
  const frs = []; const spk = [];
  // each spoke is its own line (its pieces, where a label in flight breaks it) carrying its sign boundary in the sky
  // frame (data-lon, data-fr="sky"): T-ANG reads every spoke and T-DIR measures the Year's turning from them
  for (let s = 0; s < 12; s++) { const o = []; radial(sky, s * 30, RY.r0, RY.spoke1, avoid, o, STUB); for (const q of o) { S.line('line', [q[0], q[1]], [q[2], q[3]], 'fr yr-spk', ` data-lon="${s * 30}" data-fr="sky"`); spk.push(q); }
    radial(sky, s * 30, R.s, R.b, texts.map((t) => grow(t.box, 1)), frs, STUB); }
  multi(S, 'line', frs, 'fr');
  G.bounds.sign = boundaryAngles(g, frs, R.s, R.b); S.count('signCells', Math.min(G.cells.sign, G.bounds.sign));
  S.count('spokePieces', spk.length);
  { const cov = new Map(); for (const [x1, y1, x2, y2] of spk) { const a = Math.round(mod360(Math.atan2(y1 - g.cy, x1 - g.cx) / RAD) * 1e4); cov.set(a, (cov.get(a) || 0) + Math.hypot(x2 - x1, y2 - y1)); }
    S.count('spokes', [...cov.values()].filter((v) => v >= 0.25 * (RY.spoke1 - RY.r0)).length); } // a spoke broken round labels still counts; a missing one fails
  circle(S, 'line', g.cx, g.cy, R.b, 'fr'); circle(S, 'line', g.cx, g.cy, R.s, 'fu');
  // in flight the spiral breaks round every label drawn across it (DESIGN §4.7 rule 1: an upright label turning with
  // the frame crosses the arcs it stood clear of at rest): a daily segment (1–3 px) that meets a label is dropped whole,
  // so every vertex the run keeps is one of the Sun's samples (the spiral's check reads the angle at each); a run so cut
  // leaves the T-TIME read-back of its ends (data-cut)
  const brk = fly ? YPn.drawn.map((b) => grow(b, K.STROKE_CLEAR)) : [];
  const cutOf = (segs) => { if (!brk.length) return { segs, cut: false }; let cut = false; const out = [];
    for (const sg of segs) { if (brk.some((b) => segInBox(sg, b))) cut = true; else out.push(sg); }
    return { segs: out, cut }; };
  const fz = K.bus.state.focus; const selM = fz && fz.kind === 'masa' ? Y.months[fz.i] : null;
  // the selected lunation: an accent wash under its run (7 px), broken round the month labels and the callout so its
  // edge (and its round caps) keeps K.STROKE_CLEAR from their text, at rest and in flight alike
  if (selM) { const wb = [...shown.map((x) => x.box), ...(CO ? [boxAt(sky.pt(CO.lon, CO.r), CO.B)] : [])].map((b) => grow(b, K.STROKE_CLEAR + 3.5)); const ws = [];
    for (const sg of segsOf(pts(selM.start, selM.end))) { const hit = wb.filter((b) => segInBox(sg, b)); if (!hit.length) { ws.push(sg); continue; } for (const [a, b] of K.pieces([sg[0], sg[1]], [sg[2], sg[3]], hit)) ws.push([a[0], a[1], b[0], b[1]]); }
    multi(S, 'line', ws, 'yr-sel', ` data-sel="${fz.i}"`); }
  for (const m of Y.months) if (!m.adhika) { const c = cutOf(segsOf(pts(m.start, m.end))); multi(S, 'ink', c.segs, 'yr-sp', runA(m, c.cut ? ' data-cut="1"' : ''), r6); }
  // the adhika lunation: a double 1 px stroke, 2 px apart
  for (const m of Y.months) if (m.adhika) for (const dr of [-1.5, 1.5]) { const c = cutOf(segsOf(pts(m.start, m.end, dr))); multi(S, 'ink', c.segs, 'yr-ad', runA(m, ` data-dr="${dr}"${c.cut ? ' data-cut="1"' : ''}`), r6); }
  // new moons (3 px dots) and the view instant, each a circle carrying its instant and the engine's λ☉
  const nmEl = Y.newMoons.map((x) => { const p = P(x.jdUt, ysun(x.jdUt)); return `<circle class="yr-nm" cx="${r6(p[0])}" cy="${r6(p[1])}" r="1.5" data-jd="${x.jdUt}" data-lon="${x.sunLon}" data-fr="spiral"><title>${esc(`New moon ${fdtz(x.jdUt)} · Sun ${SIGNS[x.sunSign].iast} ${J.dm(x.sunLon)}`)}</title></circle>`; });
  S.add('top', nmEl.join('')); S.count('newMoons', nmEl.length);
  if (M.t >= Y.start && M.t <= Y.end) { const p = P(M.t, M.sm.sun); S.add('top', `<circle class="vi-d" cx="${r6(p[0])}" cy="${r6(p[1])}" r="3" data-jd="${M.t}" data-lon="${M.sm.sun}" data-fr="spiral"/>`); }
  readoutYear(S, g, M); legendYear(S, g);
  return G;
}
function readoutYear(S, g, M) {
  const Y = O.year; const yr = M.day ? M.day.year : null; const A = adhikaInfo(); const cm = Y.months.find((m) => m.start <= M.t && M.t < m.end);
  readoutLine(S, g, g.r1, [{ t: 'Amānta year', k: 1, sa: 1 }, ...(yr ? [{ t: `Śaka ${yr.shaka}`, sa: 1 }] : []), { t: '·', k: 1 }, { t: fdate(Y.start) }, { t: '→', k: 1 }, { t: fdate(Y.end) }, { t: '·', k: 1 }, { t: `${Y.months.length} lunations`, k: 1 }]);
  readoutLine(S, g, g.r2, A && A.mg ? [{ t: `Adhika ${MASA[A.m.name]}`, sa: 1 }, { t: 'new moon', k: 1 }, { t: `${J.truncFixed(A.mg.hours, 2)} h` }, { t: `(${J.truncFixed(A.mg.arcmin, 1)}′)` }, { t: 'before', k: 1 }, { t: `${SIGNS[A.mg.sign].iast} saṃkrānti`, sa: 1 }]
    : [{ t: 'No adhika month this year', k: 1 }]);
  readoutLine(S, g, g.r3, [{ t: 'instant', k: 1 }, { t: fdtz(M.t) }, { t: '·', k: 1 }, ...(cm ? [{ t: `${cm.adhika ? 'Adhika ' : ''}${MASA[cm.name]}`, sa: 1 }, { t: '·', k: 1 }] : []), { t: 'Sun', k: 1 }, { t: SIGNS[M.sunSign].iast, sa: 1 }, { t: said(M).sun }]);
}
function legendYear(S, g) {
  legendRow(S, g, g.lg, [
    { t: 'new moon', gw: 12, draw: (x, y) => { S.line('ink', [x, y + 1], [x + 12, y - 1], 'yr-sp'); S.fill('top', dotD(x + 6, y, 1.5), 'yr-nm'); } },
    { t: 'saṃkrānti spoke', sa: 1, gw: 12, draw: (x, y) => { S.line('ink', [x, y + 2], [x + 12, y], 'yr-sp'); S.line('line', [x + 6, y - 5], [x + 6, y + 5], 'fr'); } },
    { t: 'adhika lunation', sa: 1, gw: 12, draw: (x, y) => { S.line('ink', [x, y - 1.5], [x + 12, y - 1.5], 'yr-ad'); S.line('ink', [x, y + 1.5], [x + 12, y + 1.5], 'yr-ad'); } },
    { t: 'instant', gw: 12, draw: (x, y) => S.fill('top', dotD(x + 6, y, 3), 'vi-d') },
  ]);
}

/* ---------------------------------------------------------------------------------------------
   Checks (fail closed) and the rule line
   --------------------------------------------------------------------------------------------- */
/** The udaya rule held on the engine's own data (ruling R-C moved the sunrise ticks and flags to Tier 2; the dial draws
    no kṣaya / vṛddhi mark, the readout states them in words): each sunrise of a cycle has its value (E, λ☾, m) inside
    exactly one cell of its ring, that cell is the engine's udaya element of the sunrise, and per element 0 sunrises ⇔
    kṣaya, 2 ⇔ vṛddhi (panchanga §9.3). A cycle without udaya (a day with no sunrise here) carries no flag. The words
    the readout prints for these flags are held to them by the audit (T-EQ). ?fault=udaya (alias ticks) flips one engine
    flag: the fail-closed path. */
function udayaCheck(M) {
  const bad = []; let cells = 0, srs = 0; const none = []; const flip = FAULT === 'udaya' || FAULT === 'ticks';
  const ring = { tithi: { w: 12, n: 30, val: (x) => x.elong }, nakshatra: { w: NAK_W, n: 27, val: (x) => x.moonLon }, yoga: { w: YOGA_W, n: 27, val: (x) => x.yogaSum / 2 } };
  for (const limb of ['tithi', 'nakshatra', 'yoga']) {
    const y = M.cyc[limb]; if (!y) { bad.push(`${limb}: no cycle at the instant`); continue; } const G = ring[limb]; const n = new Array(G.n).fill(0);
    if (!udayaOk(y)) { none.push(limb); if (y.elements.some((e) => e.kshaya !== null || e.vriddhi !== null)) bad.push(`${LIMB[limb][0]}: an element of a cycle without udaya carries a flag`); continue; }
    for (const k of y.sunrises) { const x = O.sunrises[k]; const v = G.val(x); let cell = -1; srs++;
      for (let j = 0; j < G.n; j++) if (v >= j * G.w - 1e-12 && v < (j + 1) * G.w - 1e-12) { cell = j; break; }
      if (cell < 0) { bad.push(`the ${x.date} sunrise at ${r3(v)}° lies in no ${LIMB[limb][0]} cell`); continue; } n[cell]++;
      if (cell !== x.udaya[limb]) bad.push(`the ${x.date} sunrise lies in ${limbCell(limb, cell)}, the engine's udaya element is ${limbCell(limb, x.udaya[limb])}`); }
    for (const e0 of y.elements) { const e = flip && limb === 'tithi' && e0 === y.elements[3] ? { ...e0, kshaya: !e0.kshaya } : e0; cells++;
      const c0 = n[e.index]; if ((c0 === 0) !== !!e.kshaya || (c0 === 2) !== !!e.vriddhi || c0 > 2) bad.push(`${limbCell(limb, e.index)}: ${c0} sunrise${c0 === 1 ? '' : 's'}, the engine says ${e.kshaya ? 'kṣaya' : e.vriddhi ? 'vṛddhi' : 'one sunrise'}`); }
  }
  const noneW = none.length ? `; ${none.map((l) => LIMB[l][0]).join(', ')}: no udaya (a day of the cycle has no sunrise at ${PLACE}), no flag stated` : '';
  return K.rule.check('udaya ⇔ kṣaya/vṛddhi', !bad.length, bad.length ? `The engine's udaya data disagrees with its flags: ${bad.slice(0, 4).join('; ')}` : `${cells} elements, ${srs} sunrises: 0 sunrises ⇔ kṣaya, 2 ⇔ vṛddhi; every sunrise lies in its udaya element (panchanga §9.3); the readout states the flags still to come in words${noneW}`);
}
/** The raw series (Hermite on PA1) lies inside the engine's current cell of every ring, within 1e-4° (m = Y/2 on its
    180° circle, so Y's wrap at 360° is no disagreement); and every value the page states (the reconciled series)
    lies inside the cell it names: E in the tithi and karaṇa, the share in [0, 100 %), λ☾ in the nakṣatra and the
    Moon's sign, λ☉ in the Sun's sign, m in the yoga (textCheck). */
function nowCheck(M) {
  const sm = M.raw, cur = M.cur; if (!cur) return K.rule.check('Now = engine', false, 'No day record contains the instant');
  const TOL = 1e-4; const bad = [];
  const inCell = (v, i, w, name, P = 360) => { const a = (((v - i * w) % P) + P) % P; if (!(a < w + TOL) && !(a > P - TOL)) bad.push(`${name} ${r3(v)}° outside cell ${i}`); };
  if (cur.tithi) inCell(sm.elong, cur.tithi.index, 12, 'E'); if (cur.karana) inCell(sm.elong, cur.karana.index, 6, 'E (karaṇa)');
  if (cur.nakshatra) inCell(sm.moon, cur.nakshatra.index, NAK_W, 'λ☾'); if (cur.sign) inCell(sm.moon, cur.sign.index, 30, 'λ☾ (sign)');
  if (M.sunSign !== null) inCell(sm.sun, M.sunSign, 30, 'λ☉ (sign)');
  if (cur.yoga) inCell(sm.yogaSum / 2, cur.yoga.index, YOGA_W, 'm', 180);
  bad.push(...textCheck(M));
  return K.rule.check('Now = engine', !bad.length, bad.length ? bad.join('; ') : `Sun, Moon and midpoint lie in the engine's current cells (tolerance 1e-4°; series error ${SM.maxErrorDeg.toExponential(1)}°); every stated value lies in the cell it names`);
}
/** The stated values (M.sm, what the readout, the share, the hands and the spoken list use) inside the named cells,
    exactly (no tolerance): the words never contradict the element they name. The printed text itself is read back
    (said: the strings the readout, the spoken list and the inspector print) to whole arc-minutes and held to the
    named cells in integers (every cell edge here is a whole arc-minute: sign 1800′, nakṣatra 800′, pāda 200′, tithi
    720′, karaṇa 360′), so a degree that truncates to the previous cell's minute fails, whatever the floats say. The
    printed Moon is held to its sign, its nakṣatra and the pāda the page names (the engine's padaEnds). Returns the
    failures. */
const DM_RE = /^(\d+)°(\d\d)′$/; const SP_RE = /^(\d+) degrees (\d+) minutes$/;
const minOf = (t, re) => { const m = re.exec(t || ''); return m ? 60 * +m[1] + +m[2] : null; };
function textCheck(M) {
  const sm = M.sm, cur = M.cur, bad = []; if (!sm || !cur) return bad;
  { const tx = said(M); // [m, m + 1′) inside [lo, hi) in whole arc-minutes; cell edges are whole minutes, so m ∈ [lo, hi)
    const held = (what, txt, re, base, cells) => { const m0 = minOf(txt, re); if (m0 === null) { bad.push(`the printed ${what} “${txt}” does not parse`); return; } const m = base + m0;
      for (const [nm, lo, hi] of cells) if (!(m >= lo && m < hi)) bad.push(`the printed ${what} “${txt}” reads ${Math.floor(m / 60)}°${String(m % 60).padStart(2, '0')}′, outside ${nm} (${lo}′–${hi}′)`); };
    if (cur.sign && cur.nakshatra) { const q = padaOf(cur.nakshatra, M.t); const pl = 200 * (4 * cur.nakshatra.index + q - 1);
      const cs = [['the Moon’s sign', 1800 * cur.sign.index, 1800 * cur.sign.index + 1800], [`nakṣatra ${NAK[cur.nakshatra.index].iast}`, 800 * cur.nakshatra.index, 800 * cur.nakshatra.index + 800], [`${NAK[cur.nakshatra.index].iast} pāda ${q}`, pl, pl + 200]];
      if (!q) bad.push(`no pāda of ${NAK[cur.nakshatra.index].iast} holds the instant`);
      held('Moon', tx.moon, DM_RE, 1800 * cur.sign.index, cs); held('spoken Moon', tx.moonSp, SP_RE, 1800 * cur.sign.index, cs); }
    if (M.sunSign !== null) { const cs = [['the Sun’s sign', 1800 * M.sunSign, 1800 * M.sunSign + 1800]]; held('Sun', tx.sun, DM_RE, 1800 * M.sunSign, cs); held('spoken Sun', tx.sunSp, SP_RE, 1800 * M.sunSign, cs); }
    if (cur.tithi && cur.karana) { const cs = [[`tithi ${cur.tithi.index + 1}`, 720 * cur.tithi.index, 720 * cur.tithi.index + 720], [`karaṇa cell ${cur.karana.index + 1}`, 360 * cur.karana.index, 360 * cur.karana.index + 360]];
      held('elongation', tx.elong, DM_RE, 0, cs); held('spoken elongation', tx.elongSp, SP_RE, 0, cs);
      const p = +tx.pct; if (!(p >= 0 && p < 100)) bad.push(`the printed share ${tx.pct} % outside [0, 100)`); } }
  const inside = (v, lo, w, name, P = 360) => { const a = (((v - lo) % P) + P) % P; if (!(a < w)) bad.push(`stated ${name} ${v}° outside its named cell`); };
  if (cur.tithi) { inside(sm.elong, 12 * cur.tithi.index, 12, 'E'); const s = shareOf(M); if (!(s >= 0 && s < 1)) bad.push(`stated share ${s * 100} % outside [0, 100)`); }
  if (cur.karana) inside(sm.elong, 6 * cur.karana.index, 6, 'E (karaṇa)');
  if (cur.nakshatra) { inside(sm.moon, cur.nakshatra.index * NAK_W, NAK_W, 'λ☾'); const q = padaOf(cur.nakshatra, M.t); if (q) inside(sm.moon, (4 * cur.nakshatra.index + q - 1) * PADA_W, PADA_W, `λ☾ (pāda ${q})`); }
  if (cur.sign) { inside(sm.moon, 30 * cur.sign.index, 30, 'λ☾ (sign)'); if (Math.floor(mod360(sm.moon) / 30) % 12 !== cur.sign.index) bad.push(`the Moon's degree ${J.dm(sm.moon)} reads in another sign than ${SIGNS[cur.sign.index].iast}`); }
  if (M.sunSign !== null) { inside(sm.sun, 30 * M.sunSign, 30, 'λ☉ (sign)'); if (Math.floor(mod360(sm.sun) / 30) % 12 !== M.sunSign) bad.push(`the Sun's degree ${J.dm(sm.sun)} reads in another sign than ${SIGNS[M.sunSign].iast}`); }
  if (cur.yoga) inside(sm.yogaSum / 2, cur.yoga.index * YOGA_W, YOGA_W, 'm', 180);
  return bad;
}
const oracleCheck = () => { const n = O.meta.checks.length, ok = O.meta.checks.filter((x) => x.ok).length;
  return K.rule.check(`Oracle ${ok}/${n}`, O.meta.ok && ok === n, `tools/gen_01-pancanga-orrery.py cross-checks (Swiss Ephemeris, PANCH): ${O.meta.checks.filter((x) => !x.ok).map((x) => x.name).join('; ') || 'all pass'}`); };
function dayChecks(S, M, G) {
  const want = { sign: 12, nakshatra: 27, yoga: 54, tithi: 30, karana: 60 }; const bad = [];
  for (const [k, n] of Object.entries(want)) { if (G.cells[k] !== n) bad.push(`${k}: ${G.cells[k]} cells drawn`); if (G.bounds[k] !== n) bad.push(`${k}: ${G.bounds[k]} boundaries drawn`); }
  if (G.bounds.padas !== 108) bad.push(`${G.bounds.padas} pāda marks drawn`);
  const nv = visti().filter(Boolean).length; // the engine's names (PA4); the dial draws no Viṣṭi hatch (ruling R-C, Tier 2)
  return [K.rule.check('27 · 108 · 60', !bad.length, bad.length ? `Ring geometry: ${bad.join('; ')}` : `Counted from the drawn geometry (sector subpaths and distinct boundary angles per ring): 12 signs, 27 nakṣatras, 108 pāda marks, 54 yoga, 30 tithi and 60 karaṇa cells`),
    K.rule.check(`${nv} Viṣṭi`, nv === 8, `${nv} of the 60 karaṇa cells are Viṣṭi under the fixed order ${KO.join(' · ')} (engine names, PA4); expected 8`),
    udayaCheck(M), nowCheck(M), oracleCheck()];
}
function yearChecks(S, M) {
  const Y = O.year; const bad = [];
  Y.months.forEach((m, i) => { const n = Y.sankrantis.filter((s) => s.jdUt > m.start && s.jdUt <= m.end).length; const adh = FAULT === 'adhika' && i === 0 ? !m.adhika : m.adhika;
    if ((n === 0) !== !!adh || (n === 2) !== !!m.kshayaFollows) bad.push(`${MASA[m.name]}: ${n} saṃkrānti, engine ${adh ? 'adhika' : m.kshayaFollows ? 'kṣaya follows' : 'nija'}`);
    if (i && Math.abs(m.start - Y.months[i - 1].end) > 1e-6) bad.push(`${MASA[m.name]} does not start at the previous new moon`); });
  const nAd = Y.months.filter((m) => m.adhika).length, nKs = Y.months.filter((m) => m.kshayaFollows).length; const C = S.counts;
  return [K.rule.check(`${Y.months.length} lunations`, Y.months.length === 12 + nAd - nKs && C.newMoons === Y.months.length + 1 && C.spokes === 12 && !C.spiralGaps,
    `${Y.months.length} amānta months, ${nAd} adhika, ${nKs} kṣaya; drawn: ${C.newMoons} new moons, ${C.spokes} saṃkrānti spokes${C.spiralGaps ? `; ${C.spiralGaps} spiral instants outside the oracle's Sun series` : ''}`),
    K.rule.check('adhika ⇔ 0 saṃkrānti', !bad.length, bad.length ? bad.join('; ') : 'Every lunation holds the engine’s count of saṃkrāntis in (start, end]: 0 ⇔ adhika, 2 ⇔ kṣaya follows (panchanga §12.2)'),
    oracleCheck()];
}
/** The rule: `what` is HTML for the line and `whatText` plain text for the title (the kit escapes its title). */
function rule(cks) {
  const tags = [{ t: `calendar: ${AY}`, s: `calendar: ${AY}`, title: `panchanga.calendarAyanamsa = ${SET.calendarAyanamsa} (§2.5): tithi, nakṣatra, yoga and karaṇa are evaluated in this basis` },
    { t: `sunrise: ${SRN}`, s: `sunrise: ${SRN}`, title: `sunrise.definition = ${SET.sunriseDefinition} (astro-core §6.1): the udaya instants` }];
  if (st.scope === 'year') return { what: `${sa('adhika')}: an ${sa('amānta')} lunation with no ${sa('saṃkrānti')}`, whatText: 'adhika: an amānta lunation with no saṃkrānti', source: 'panchanga §12.2', tags: tags.slice(0, 1), checks: cks,
    short: [`${sa('adhika')}: a lunation with no ${sa('saṃkrānti')}`] };
  tags.push({ t: `karaṇa order: ${KO.join(' · ')}`, s: null, title: `panchanga.karana.fixedOrder = ${SET.karanaFixedOrder} (§6): the fixed karaṇas of cells 58–60 (${KO.join(' · ')}) and cell 1 (Kiṃstughna); named on the instrument in the legend` });
  return { what: `Tithi ⌊E/12°⌋ · Karaṇa ⌊E/6°⌋ · Yoga ⌊(λ☉ + λ☾)/13°20′⌋ · ${sa('udaya')} rule`, whatText: 'Tithi ⌊E/12°⌋ · Karaṇa ⌊E/6°⌋ · Yoga ⌊(λ☉ + λ☾)/13°20′⌋ · udaya rule', source: 'panchanga §9.3', tags, checks: cks,
    short: [`${sa('udaya')} rule`] };
}
/** The page's ladder (never an ellipsis): 0 everything; 1 the formula to its short form (the full rule stays in the
    title and the readout names the rings); 2 the checks to one item; 3 the tags to their keyed short forms; 4 a tag
    without a short form leaves the line (it stays in the title and on the instrument); 5 the source to the title.
    Measured at 488 px: formula 273 + three keyed tags 434 + checks cannot share one line; rung 4 keeps the source. */
/* The rung is found from the one this scope fitted last (RUNG; 4 for the Day at the card's fixed 488 px body): each try
   writes that rung's line whole and reads it once. Searching from the fitted end measures only the lines that can be
   drawn, never the full formula and check names (their ⌊ ⌋ ☉ ☾ ⇔ take a font-fallback search the first time they
   are shaped: ~19 ms of the first paint, for a line that is never shown). Fitting is monotonic in the rung (each
   rung only removes content), so the result is the forward ladder's. */
const RUNG = { day: 4, year: 0 };
function fitRule(el, rl, rh) {
  const fits = () => { const w = el.querySelector('.rl-what'); return el.scrollWidth <= el.clientWidth + 1 && (!w || w.scrollWidth <= w.clientWidth + 0.5); };
  const plain = `Rule · ${rl.whatText} · ${rl.source} · ${rl.tags.map((g) => `[${g.t}]`).join(' ')}`;
  const apply = (k) => { el.innerHTML = rh; const w = el.querySelector('.rl-what'); if (w) w.setAttribute('title', plain);
    if (k >= 1 && w) { const head = [...w.childNodes].slice(0, 2); const src = w.querySelector('.rl-src'); for (const alt of rl.short || []) { w.innerHTML = ''; w.append(...head); w.insertAdjacentHTML('beforeend', alt); if (src) w.append(src); } }
    if (k >= 2) { const cs = [...el.querySelectorAll('.rl-chk')]; const okAll = cs.every((x) => !x.classList.contains('fail')); const box = el.querySelector('.rl-checks');
      if (box) box.innerHTML = `<span class="rl-chk${okAll ? '' : ' fail'}" title="${esc(cs.map((x) => x.title).join('\n'))}"><b>${cs.length} checks</b>${J.ico(okAll ? 'check' : 'x', 's10')}</span>`; }
    const tg = k >= 3 ? [...el.querySelectorAll('.tag')] : []; if (k >= 3) tg.forEach((t, i) => { if (rl.tags[i] && rl.tags[i].s) t.textContent = rl.tags[i].s; });
    if (k >= 4) tg.forEach((t, i) => { if (rl.tags[i] && !rl.tags[i].s) t.remove(); });
    if (k >= 5) { const s2 = el.querySelector('.rl-src'); if (s2) s2.remove(); } };
  let k = RUNG[st.scope] === undefined ? 4 : RUNG[st.scope]; apply(k);
  if (k === 5 || fits()) { while (k > 0) { apply(k - 1); if (!fits()) { apply(k); break; } k--; } }
  else while (k < 5) { k++; apply(k); if (k === 5 || fits()) break; }
  RUNG[st.scope] = k; return k;
}

/* ---------------------------------------------------------------------------------------------
   Render (cold with audits, or a motion / scrub frame). The last MORPH frame renders the cold target.
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
/* ---- Keyed writes (the dial and the day scroll). A motion frame patches a drawing in place: each container's chunks
   of markup are matched to the nodes the same text made last time (the stroke index data-k aside, re-set where it
   moved), a mark that only moved keeps its nodes with their numbers set in place, so only the marks that changed are
   parsed, styled and laid out, and the DOM ends as the whole write would leave it (checked against whole writes of the
   same frame: the same serialisation of the dial, the day scroll and the slot at 41 scrub steps in ref, c2, polar,
   unknown, labels=hi, the Sun view, the Year scope, Lagna east with the kāla grid, and at 40 MORPH frames). A mark mid-fade (its negative delay would restart
   on a kept node) is always written fresh, as are the defs' timing styles. A cold render, a scope or size change, a
   roving target (tabindex) or a drawing its mount no longer holds writes the whole svg. */
const DK = / data-k="[^"]*"/g; const ANIM = /\b(?:fx-in|fx-out|sc-in|rv-o|yr-xo)\b|animation/; const SEP = '<!--§-->';
const PLAYERS = ['back', 'fill', 'line', 'ink', 'text', 'top', 'hit'];
/** The nodes of each marked chunk: the children between the SEP comments (which go; a parse fragment keeps them, as
    only the chunks' nodes leave it). */
function sepGroups(parent, drop = true) { const out = []; let cur = []; for (const x of [...parent.childNodes]) { if (x.nodeType === 8 && x.data === '§') { out.push(cur); cur = []; if (drop) x.remove(); } else cur.push(x); } return out; }
/** The entries of a container just written whole from chunks each followed by SEP. */
const keyedOf = (parent, chunks) => { const gs = sepGroups(parent); return chunks.map((raw, i) => ({ raw, s: raw.replace(DK, ''), anim: ANIM.test(raw), nodes: gs[i] || [] })); };
/** Match new chunks to old entries: the same markup first (the stroke index aside); then a chunk with the same
    elements and classes whose numbers or text changed (a Sun-locked numeral, boundary or tick as the Sun turns; a
    readout value; a day-scroll lane on another day) takes an unused entry of its skeleton, its attribute values and
    text set in place (no parse, no new node to style); the rest are collected for one parse. */
const TAGS = /<[a-zA-Z][^\s/>]*((?:\s+[^\s=/>]+="[^"]*")*)\s*\/?>/g; const ATTR = /([^\s=]+)="([^"]*)"/g;
/** One pass over a chunk's markup: its skeleton (the attribute values that hold a number, coordinates, angles,
    instants and indexes, and the text between two tags left out; classes and kinds stay) and those values and texts
    in markup order (what rePatch sets). */
const SKV = /="([^"]*\d[^"]*)"|>([^<]+)</g;
function skOf(raw) { const nv = [], nt = []; const sk = raw.replace(SKV, (m, a, b) => { if (a !== undefined) { nv.push(a); return '=""'; } nt.push(b); return '><'; }); return { sk, nv, nt }; }
const unEsc = (v) => (v.includes('&') ? v.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : v); // esc's four
function keyedPlan(old, chunks, fresh) {
  // a chunk whose markup equals that of the entry in its place last frame keeps it as it is (most of a frame: the frame
  // that does not turn): no scan of its markup, no pool entry
  const plan = new Array(chunks.length); const used = new Set(); const rest = [];
  for (let i = 0; i < chunks.length; i++) { const e = old[i]; if (e && !e.anim && e.raw === chunks[i]) { plan[i] = e; used.add(e); } else rest.push(i); }
  if (!rest.length) return plan;
  const pool = new Map(); for (const e of old) if (!e.anim && !used.has(e)) { const q = pool.get(e.s); if (q) q.push(e); else pool.set(e.s, [e]); }
  const miss = [];
  for (const i of rest) { const raw = chunks[i]; const s = raw.replace(DK, ''); const anim = ANIM.test(raw); const q = anim ? null : pool.get(s); const e = q && q.length ? q.shift() : null;
    if (e) { used.add(e); if (e.raw !== raw) { reKey(e.nodes, raw); e.raw = raw; e.vals = null; } plan[i] = e; continue; } const f = { raw, s, anim, nodes: [] }; plan[i] = f; if (!anim) miss.push(i); else fresh.push(f); }
  if (!miss.length) return plan;
  const sk = new Map(); for (const e of old) if (!e.anim && !used.has(e) && e.nodes.length) { if (!e.sk) { const p = skOf(e.raw); e.sk = p.sk; e.vals = p.nv; e.tvs = p.nt; } const k = e.sk; const q = sk.get(k); if (q) q.push(e); else sk.set(k, [e]); }
  for (const i of miss) { const f = plan[i]; if (!sk.size) { fresh.push(f); continue; } const p = skOf(f.raw); f.sk = p.sk; f.nv = p.nv; f.nt = p.nt; const q = sk.get(f.sk); const e = q && q.length ? q.shift() : null;
    if (e && rePatch(e, f)) plan[i] = e; else fresh.push(f); }
  return plan;
}
/** A skeleton's numbered values in markup order, each as [element index (document order = markup order), attribute
    name]: read once per skeleton (the marks a frame moves are few kinds). */
const SKMAP = new Map();
function skMap(sk, raw) { let m = SKMAP.get(sk); if (m) return m; m = []; let j = -1;
  for (const t of raw.matchAll(TAGS)) { j++; for (const a of t[1].matchAll(ATTR)) if (/\d/.test(a[2])) m.push([j, a[1]]); }
  m.n = j + 1; if (SKMAP.size > 4000) SKMAP.clear(); SKMAP.set(sk, m); return m; }
/** Entry e's nodes set to the markup of f (the same skeleton): the numbered values and the text f changes, set in
    place; e takes f's markup. False (nothing changed) if the nodes no longer have the skeleton's elements or text
    nodes. */
function rePatch(e, f) {
  const map = skMap(f.sk, f.raw); let els = e.els;
  if (!els) { els = []; for (const n of e.nodes) if (n.nodeType === 1) { els.push(n); for (const x of n.querySelectorAll('*')) els.push(x); } }
  if (els.length !== map.n) return false;
  const ov = e.vals || skOf(e.raw).nv; const nv = f.nv; if (ov.length !== map.length || nv.length !== map.length) return false;
  let tn = e.tns; if (!tn) { tn = []; for (const n of e.nodes) { if (n.nodeType === 3) { tn.push(n); continue; } if (n.nodeType !== 1) continue; const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let x; while ((x = w.nextNode())) tn.push(x); } }
  const ot = e.tvs || skOf(e.raw).nt; const nt = f.nt; if (ot.length !== tn.length || nt.length !== tn.length) return false;
  for (let i = 0; i < map.length; i++) if (nv[i] !== ov[i]) els[map[i][0]].setAttribute(map[i][1], unEsc(nv[i]));
  for (let i = 0; i < nt.length; i++) if (nt[i] !== ot[i]) tn[i].nodeValue = unEsc(nt[i]);
  e.raw = f.raw; e.s = f.s; e.sk = f.sk; e.vals = nv; e.els = els; e.tns = tn; e.tvs = nt; return true;
}
/** S.circle with its 360 registered segments kept per circle (the bezels' circles do not move from frame to frame);
    the same markup and the same register entry as the kit's. */
const CIRC = new Map(); const RD1 = Math.PI / 180; // the kit's RAD
function circle(S, layer, cx, cy, r, cls) { const key = `${cx}|${cy}|${r}`; let segs = CIRC.get(key);
  if (!segs) { segs = []; for (let i = 0; i < 360; i++) { const a = i * RD1, b = (i + 1) * RD1; segs.push([cx + r * Math.cos(a), cy + r * Math.sin(a), cx + r * Math.cos(b), cy + r * Math.sin(b)]); } if (CIRC.size > 64) CIRC.clear(); CIRC.set(key, segs); }
  const k = S._reg(segs, cls); S.add(layer, `<circle class="${cls}" data-k="${k}" cx="${r3(cx)}" cy="${r3(cy)}" r="${r3(r)}"/>`); return k; }
/** One parse for every fresh chunk, in the context of the svg that receives them. */
function keyedParse(ctx, fresh) { if (!fresh.length) return; const r = document.createRange(); r.selectNodeContents(ctx); const frag = r.createContextualFragment(fresh.map((f) => f.raw + SEP).join('')); sepGroups(frag, false).forEach((g, i) => { if (fresh[i]) fresh[i].nodes = g; }); }
/** The container's children become the entries' nodes, in order (a node the page added since, such as a REVEAL
    outline, goes: its painter puts it back). */
function keyedPlace(parent, next) {
  // mostly new (the day scroll on another day, a ring turning under its labels): one replacement, as a whole write
  // makes, rather than a removal and an insertion per mark
  let kept = 0, all = 0; for (const e of next) for (const n of e.nodes) { all++; if (n.parentNode === parent) kept++; }
  if (kept * 4 < all) { const ns = []; for (const e of next) ns.push(...e.nodes); parent.replaceChildren(...ns); return; }
  const own = new Set(); for (const e of next) for (const n of e.nodes) own.add(n);
  for (let x = parent.firstChild; x;) { const nx = x.nextSibling; if (!own.has(x)) x.remove(); x = nx; }
  let ref = parent.firstChild; for (const e of next) for (const n of e.nodes) { if (n === ref) ref = ref.nextSibling; else parent.insertBefore(n, ref); }
}
/** A kept mark whose strokes moved in the register: its data-k values, in document order, set to the new markup's. */
function reKey(nodes, raw) {
  const ks = [...raw.matchAll(/ data-k="([^"]*)"/g)].map((m) => m[1]); let i = 0;
  for (const n of nodes) { if (n.nodeType !== 1) continue; for (const x of n.hasAttribute('data-k') ? [n, ...n.querySelectorAll('[data-k]')] : n.querySelectorAll('[data-k]')) { const v = ks[i++]; if (v !== undefined && x.getAttribute('data-k') !== v) x.setAttribute('data-k', v); } }
}
function writeDial(el, S, o, cold) {
  const P = st.dial; const roving = PLAYERS.some((k) => S.L[k].some((s) => s.includes('tabindex=')));
  if (!cold && !roving && P && P.svg.parentNode === el && P.cls === o.cls && P.W === S.W && P.H === S.H) { patchDial(P, el, S, o); return; }
  const L0 = S.L; S.L = { ...L0 }; if (!roving) for (const k of PLAYERS) S.L[k] = L0[k].map((s) => s + SEP);
  el.innerHTML = S.svg(o); S.L = L0; st.dial = null; if (roving) return;
  const svg = el.querySelector('svg.inst'); const lay = {}; for (const k of PLAYERS) lay[k] = keyedOf(svg.querySelector(`:scope > g.l-${k}`), L0[k]);
  st.dial = { svg, cls: o.cls, W: S.W, H: S.H, label: o.label, defs: L0.defs.join(''), lay };
}
function patchDial(P, el, S, o) {
  const svg = P.svg; for (const n of [...el.childNodes]) if (n !== svg) n.remove(); // the overlays: paintGhosts puts them back
  if (o.label !== P.label) { svg.setAttribute('aria-label', o.label); P.label = o.label; }
  const defs = S.L.defs.join(''); if (defs !== P.defs) { const d = svg.querySelector(':scope > defs'); while (d.lastChild && d.lastChild !== d.firstElementChild) d.lastChild.remove(); if (defs) d.insertAdjacentHTML('beforeend', defs); P.defs = defs; }
  const fresh = []; const next = {}; for (const k of PLAYERS) next[k] = keyedPlan(P.lay[k], S.L[k], fresh);
  keyedParse(svg, fresh); for (const k of PLAYERS) keyedPlace(svg.querySelector(`:scope > g.l-${k}`), next[k]);
  P.lay = next;
}
function render(o = {}) {
  st.still = !!o.still; // the 60 s now tick: a plain render, no fade or ease starts (I5)
  st.cold = !!o.cold; // set before any early return: the collapsed card's companion fit reads it too
  if (o.cold) { MMS.clear(); VFIT.clear(); st.limbsW = 0; st.kcW = 0; st.kcSegW = 0; } const el = body(); if (!el) return; const t = tView(); const M = model(t);
  // a collapsed card draws nothing (I1); the companion, the traditional read, still follows the instant
  if (!K.card.open(ID)) { st.M = M; st.S = null; if (M.sm) { const fw = companion(M); fitCompanion(M, o.cold); if (fw) fw(); } if (!st.play && !st.hold && !st.drag && !window.__perfRun) speak(M); return; }
  const g = !o.cold && st.gEl === el && st.g && st.g.scope === st.scope ? st.g : geometry(el); st.gEl = el; // the card is a fixed track: measured on cold renders (and per scope: the two blocks differ)
  el.classList.toggle('orr-scroll', !!g.scroll); // shorter than the K_MIN block: the drawing scrolls (geometry)
  if (setScale(g.k)) { st.labTarget = null; st.yScreen = null; st.yXf = {}; } // placements in px of another scale
  if (!M.sm) { el.innerHTML = `<div class="empty err" role="alert">${J.ico('x', 's14')}<span><b>Instrument withheld:</b> the instant lies outside the engine series.</span></div>`; st.S = null; dialA11y(el, null, 'the instant lies outside the engine series'); speak(M); return; }
  const phi = o.phi !== undefined ? o.phi : phiNow(M.sm.sun); st.phi = phi;
  const S = new OrrScene(ID, g.W, g.H); const F = frames(g, phi, M.sm.sun); S.frame(F.sky); if (st.scope === 'day') S.frame(F.sun); // the Year draws no Sun-locked ring
  const G = st.scope === 'year' ? drawYear(S, g, F, M) : drawDay(S, g, F, M);
  const cks = st.scope === 'year' ? yearChecks(S, M) : dayChecks(S, M, G); const rl = rule(cks);
  const ruleEl = document.querySelector(`[data-rule="${ID}"]`); const rh = K.rule.line(rl); if (rh !== st.ruleHtml || o.cold || o.audit) { st.rung = fitRule(ruleEl, rl, rh); st.ruleHtml = rh; } // motion frames reuse the fitted line
  st.M = M; st.g = g; st.F = F;
  if (K.rule.withhold(ID, el, cks, 'beside it (the day scroll and limb list)')) { st.S = null;
    // a notice that can recur frame to frame (Play, a drag, a held key, a MORPH) is a status, never an alert per frame
    if (moving()) { const n = el.querySelector('.empty.err'); if (n) n.setAttribute('role', 'status'); motionFrame(null, window.__verify.instruments[ID].withheld); }
    const fw = companion(M); if (fw) fw(); dialA11y(el, null, window.__verify.instruments[ID].withheld); speak(M); return; }
  // every write first (the companion, then the dial), then the panel's rhythm (fitCompanion) and the companion's
  // one-line budgets read the panel: one layout serves them all, where reading between the writes would lay the page
  // out twice
  const fit = companion(M);
  writeDial(el, S, { label: `Pañcāṅga Orrery, ${st.scope === 'year' ? 'Year' : 'Day'} scope, ${caption()}, the zodiac turning ${DIR}`, cls: `orr-${st.scope}` }, !!o.cold); st.S = S; paintGhosts(el); fitCompanion(M, o.cold); if (fit) fit();
  if (o.force || o.cold) el.firstChild.getBoundingClientRect(); // first paint (kit-timed) and perf runs: style + layout in the timed region
  // the accessible name and the spoken list are rewritten at rest only (holdEnd, endDrag, pause): a live scrub speaks
  // through the live region
  if (!st.play && !st.hold && !st.drag && !window.__perfRun) { dialA11y(el, M); speak(M); } if (K.bus.state.reveal || st.rvKey || st.rvOut) dialReveal(); // a fresh drawing holds no REVEAL of its own
  if (moving()) motionFrame(G); else fadeTidy();
  if (o.audit) audit();
}
/** The dial's description: the limb list (Day) or the month table (Year), then the spoken list (K.a11y, = Copy as text). */
function mountA11y() { const m = body(); if (m) m.setAttribute('aria-describedby', st.scope === 'year' ? `orr-ymonths sl-${ID}` : `orr-limbs sl-${ID}`); }
/** The Today panel's rhythm: 12 px between its parts; where a state banner shortens the row (unknown birth time,
    polar: 46 px) and the panel would overflow, 6 px and tighter limb rows (.tight), so nothing is cut or scrolled.
    Measured on cold renders (one layout); the panel's height does not change with the instant. */
function tightCompanion() { const r = document.querySelector('.opan'); if (!r) return; r.classList.remove('tight', 'scroll'); if (r.scrollHeight > r.clientHeight + 1) r.classList.add('tight'); }
/** The panel's height changes with the kind of day it shows (no sunrise: a short header, the day scroll's note, two
    calendar lines; a sunrise; a partial day), the scope and the Kāla · Choghaḍiyā slot, never with the instant inside
    one kind: the rhythm is decided again whenever that kind changes (a step from a polar no-sunrise day into a day with
    a sunrise, ⇧← or [, would otherwise keep the loose rhythm and cut the calendar lines), and on cold renders. */
function fitCompanion(M, cold) { const d = M.day; const k = `${st.scope}|${!d ? '-' : noSun(d) ? 'n' : partial(d) ? `p${d.flags.unavailable.join(',')}` : 's'}|${st.kc}|${K.card.open(ID) ? 'o' : 'c'}|${innerWidth}x${innerHeight}`;
  if (!cold && k === st.tightKey) return; st.tightKey = k;
  // the kāla list (one a row) first, where the slot's width asks for it; if the panel cannot hold it even in its tighter
  // rhythm, two a row without the words
  const root = document.querySelector('.opan'); const rewrite = () => { const w = st.scope === 'day' && M.day && root && kcWrite(root, M); if (w) w(); };
  if (st.kcNoList) { st.kcNoList = false; rewrite(); }
  tightCompanion();
  if (root && st.scope === 'day' && st.kc === 'kala' && st.kcLayout === 'list' && root.scrollHeight > root.clientHeight + 1) { st.kcNoList = true; rewrite(); tightCompanion(); }
  // a window shorter than the design height (900; the app's least is 720): the panel scrolls, never cutting a row
  if (root && root.scrollHeight > root.clientHeight + 1) root.classList.add('scroll'); }
/** The spoken list (= Copy as text, T-A11Y), rewritten only when a line changes (T-IDLE). */
function speak(M) { const L = spokenLines(M); const k = L.join('\n'); if (k === st.spokenKey) return; st.spokenKey = k; K.a11y.set(ID, L); }
/** The dial's accessible name and role, refreshed with every render (not with the audit): withheld, it says so. */
function dialA11y(el, M, why) {
  if (M && !st.S && K.card.open(ID)) { const w = (window.__verify.instruments[ID] || {}).withheld; if (w) { M = null; why = w; } } // withheld: it says so
  if (!M) { el.setAttribute('aria-label', `Pañcāṅga dial withheld: ${why}`); el.removeAttribute('aria-roledescription'); return; }
  const a = ariaLabel(M); if (el.getAttribute('aria-label') !== a) { el.setAttribute('aria-roledescription', 'pañcāṅga dial'); el.setAttribute('aria-label', a); }
}
function scheduleAudit() { clearTimeout(st.auditT); st.auditT = setTimeout(() => { if (!st.play && !st.drag && !st.hold) audit(); }, 250); }
/** Idle time after a settled Year render: the fresh placements of the frames a MORPH could go to from here (Sky with
    either orientation, Sun at the instant's λ☉), so the MORPH click only reads them (freshPack keeps them). */
/** Every string the Year's label solver can measure (each month's label forms in both weights, each callout form),
    measured before the page is ready: the idle prewarm below then measures nothing new, so nothing writes the DOM
    after ready without input (T-IDLE: the text measurer's own element included). */
function warmYearText() {
  const A = adhikaInfo(); for (const m of O.year.months) for (const f of yLabelForms(m)) for (const cur of [true, false]) yBlock(f, (x) => (x.masa ? MONTH_FONT(m, cur) : x.font));
  if (A && A.mg) for (const runs of yCalloutForms(A)) yBlock(runs, (x) => x.font);
}
function prewarm() {
  if (st.scope !== 'year' || st.morph || !st.g || !st.M || !st.M.sm) return; const sun = st.M.sm.sun; const ric = window.requestIdleCallback || ((f) => setTimeout(f, 0));
  const todo = [['sky', 'aries-top'], ['sky', 'lagna-left'], ['sun', st.orient]].filter(([v, o]) => !(v === st.view && (v === 'sun' || o === st.orient)));
  const next = () => { const x = todo.shift(); if (!x || st.morph || st.scope !== 'year' || !st.g) return; freshPack(frames(st.g, phiTarget(x[0], x[1], sun), sun).sky, st.g); if (todo.length) ric(next); }; ric(next);
}
function expectCounts() {
  if (st.scope === 'year') { const yl = st.morph ? st.yHidden : 0; // yielding in flight (yearFlight)
    return { signCells: 12, spokes: 12, newMoons: O.year.months.length + 1, monthLabels: O.year.months.length - yl }; }
  return { signCells: 12, nakshatraCells: 27, padas: 108, yogaCells: 54, tithiCells: 30, karanaCells: 60, fixedKarana: 4, gandanta: 3, hands: 2, janma: JAN.candidates.length, lagna: TIME_KNOWN ? 1 : 0 };
}
function audit() {
  const el = body(); const svg = el && el.querySelector('svg.inst:not(.sc-ghost)'); if (!svg || !st.S) return; const M = st.M; const g = st.g; const err = K.util.err;
  K.audit.instrument(ID, svg, st.S, { expect: expectCounts() });
  const V = window.__verify.instruments[ID]; let n = 0; const comp = document.querySelector('.opan');
  if (st.scope === 'day') {
    // T-EQ: the current cell of every ring = the companion's element; the readout's kṣaya / vṛddhi words (data-flag,
    // every form: names or counts) = the engine's flags of the elements still to come or now, each once (ruling R-C:
    // the words are the only place the Orrery states them)
    const seen = new Set();
    for (const o of svg.querySelectorAll('.cur-c[data-limb]')) { const lm = o.dataset.limb;
      // the yoga may carry two outlines (both copies near Pūrṇimā, or a copy fading out): one index, never two
      if (seen.has(lm)) { const first = svg.querySelector(`.cur-c[data-limb="${lm}"]`); if (lm !== 'yoga' || first.dataset.index !== o.dataset.index || (first.dataset.copy || '0') === (o.dataset.copy || '0')) err(`instrument ${ID}: T-EQ ${lm} outlined twice`); continue; } seen.add(lm); n++;
      const row = comp.querySelector(`.limbs [data-limb="${lm}"][data-index], .calline [data-limb="${lm}"][data-index]`); if (!row) { err(`instrument ${ID}: T-EQ ${lm} has no companion row`); continue; }
      if (row.dataset.index !== o.dataset.index) err(`instrument ${ID}: T-EQ ${lm} ring ${o.dataset.index} ≠ companion ${row.dataset.index}`); }
    if (seen.size !== 5) err(`instrument ${ID}: T-EQ ${seen.size} current cells drawn, expected 5`);
    { const want = new Set(); for (const limb of ['tithi', 'nakshatra', 'yoga']) { const y = M.cyc[limb]; if (!y || !udayaOk(y)) continue;
        for (const e of y.elements) if ((e.kshaya || e.vriddhi) && e.end > M.t) want.add(`${e.kshaya ? 'kshaya' : 'vriddhi'}:${limb}:${e.index}`); }
      const said = []; for (const e of svg.querySelectorAll('text[data-flag]')) said.push(...e.dataset.flag.split(' ')); const sd = new Set(said); n += want.size;
      if (said.length !== sd.size || sd.size !== want.size || [...want].some((k) => !sd.has(k))) err(`instrument ${ID}: T-EQ the readout states [${said}] ≠ the engine's flags still to come [${[...want]}]`);
      // nearBoundary in words: the readout names exactly the sunrises still to come (or today's) of the cycles that the
      // engine flags near an element's end (O.sunrises[].near, panchanga §9.4; ?fixture=near holds them)
      const today = M.day ? M.day.date : null; const wn = new Set();
      for (const limb of ['tithi', 'nakshatra', 'yoga']) { const y = M.cyc[limb]; if (!y || !udayaOk(y)) continue; for (const k of y.sunrises) { const x = O.sunrises[k]; if (x.near.includes(limb) && (x.jdUt > M.t || x.date === today)) wn.add(String(x.jdUt)); } }
      const sn = new Set(); for (const e of svg.querySelectorAll('text[data-near]')) for (const j of e.dataset.near.split(' ')) sn.add(j); V.nearSaid = sn.size; n++;
      if (sn.size !== wn.size || [...wn].some((j) => !sn.has(j))) err(`instrument ${ID}: T-EQ the readout names ${sn.size} sunrise${sn.size === 1 ? '' : 's'} near an element's end, the engine flags ${wn.size} (nearBoundary)`); }
    // the presentation floor of a settled frame (motion frames: motionEnd): no ring label meets a pāda mark
    if (st.markHits) err(`instrument ${ID}: ${st.markHits} ring label${st.markHits === 1 ? '' : 's'} on a pāda mark`); n++;
    // T-ANG for the phase glyphs: the bright limb faces the Sun hand (within 1°)
    for (const p of svg.querySelectorAll('.lit[data-lit]')) { const m = /^M([-\d.]+) ([-\d.]+)A[-\d.]+ [-\d.]+ 0 0 1 ([-\d.]+) ([-\d.]+)/.exec(p.getAttribute('d'));
      const dir = Math.atan2(+m[4] - +m[2], +m[3] - +m[1]) / RAD - 90; const e = Math.abs(sdiff(dir, st.F.sky.theta(M.sm.sun))); V.litErrMax = Math.max(V.litErrMax || 0, e);
      if (e > 1) err(`instrument ${ID}: Moon glyph lit limb ${r3(e)}° off the Sun hand`); }
    // T-ANG for the elapsed share: the 2 px accent arc ends on the Moon hand (its end point's angle = θ(λ☾), ≤ 0.01°)
    // on the bezel's outer edge, and spans the share the readout and the inspector state
    for (const a of svg.querySelectorAll('path.el-a')) { const nums = a.getAttribute('d').match(/-?[\d.]+(e-?\d+)?/g).map(Number); const ex = nums[nums.length - 2], ey = nums[nums.length - 1];
      const e = Math.abs(sdiff(Math.atan2(ey - g.cy, ex - g.cx) / RAD, st.F.sky.theta(M.sm.moon))); const dr = Math.abs(Math.hypot(ex - g.cx, ey - g.cy) - R.to); V.elapsedArcErr = r3(e); n++;
      if (e > 0.01 || dr > 0.01) err(`instrument ${ID}: T-ANG the elapsed arc ends ${r3(e)}° from the Moon hand (${r3(dr)} px off r ${R.to})`);
      const share = shareOf(M); if (Math.abs(+a.dataset.share - share) > 1e-3) err(`instrument ${ID}: the elapsed arc's share ${a.dataset.share} ≠ ${r3(share)}`); }
    // the Moon hand's target is one filled region: the glyph's centre, the hand inside the glyph's disc and the hand
    // beyond it are all in its fill (a subpath wound against the other would cut a hole where they overlap)
    { const h = svg.querySelector('path.mo-hit[data-hit="moon"]'); const sky = st.F.sky; const pts = [sky.pt(M.sm.moon, R.moonG), sky.pt(M.sm.moon, R.moonG - 6), sky.pt(M.sm.moon, R.moonG + 6), sky.pt(M.sm.moon, (R.h0 + R.moonG) / 2)];
      if (!h) err(`instrument ${ID}: no Moon hand target`); else if (h.isPointInFill) for (const q of pts) { const P = svg.createSVGPoint(); P.x = q[0]; P.y = q[1]; if (!h.isPointInFill(P)) err(`instrument ${ID}: the Moon hand target has a hole at (${r3(q[0])}, ${r3(q[1])})`); } }
  } else {
    // T-EQ: the spiral's month labels = the companion's month table, row for row
    const labs = [...svg.querySelectorAll('text[data-masa]')]; const rows = [...comp.querySelectorAll('.ytable tbody tr[data-masa]')];
    const yl = st.morph ? st.yHidden : 0; // yielding in flight (yearFlight)
    if (labs.length + yl !== rows.length) err(`instrument ${ID}: T-EQ ${labs.length} month labels${yl ? ` (+${yl} yielding in flight)` : ''}, ${rows.length} table rows`);
    for (const l of labs) { const r = rows[+l.dataset.i]; n++; if (!r || r.dataset.masa !== l.dataset.masa || r.dataset.adhika !== l.dataset.adhika) err(`instrument ${ID}: T-EQ month ${l.dataset.i} spiral ${l.dataset.masa}/${l.dataset.adhika} ≠ table ${r ? `${r.dataset.masa}/${r.dataset.adhika}` : 'none'}`); }
    // T-TIME and T-ANG on the spiral: each mark's drawn radius maps back to its instant, its angle to the engine's λ☉
    let te = 0, ae = 0; const sky = st.F.sky; const f = st.S.frames.spiral;
    const chk = (x, y, jd, lon, dr = 0) => { const r = Math.hypot(x - g.cx, y - g.cy) - dr; te = Math.max(te, Math.abs(f.tOf(r) - jd) * 86400);
      if (lon !== null) ae = Math.max(ae, Math.abs(sdiff(Math.atan2(y - g.cy, x - g.cx) / RAD, sky.theta(lon)))); };
    for (const e of svg.querySelectorAll('circle[data-fr="spiral"]')) chk(+e.getAttribute('cx'), +e.getAttribute('cy'), +e.dataset.jd, +e.dataset.lon);
    // every lunation run (single and adhika double): its first point at the opening new moon, its last at the closing one
    for (const e of svg.querySelectorAll('path.yr-sp[data-fr="spiral"]:not([data-cut]), path.yr-ad[data-fr="spiral"]:not([data-cut])')) { const nums = e.getAttribute('d').match(/-?[\d.]+(e-?\d+)?/g).map(Number); const dr = +(e.dataset.dr || 0);
      const lon = (k) => (dr || e.dataset[k] === undefined ? null : +e.dataset[k]);
      chk(nums[0], nums[1], +e.dataset.jd0, lon('lon0'), dr); chk(nums[nums.length - 2], nums[nums.length - 1], +e.dataset.jd1, lon('lon1'), dr); }
    V.timeErrMax = Math.max(V.timeErrMax || 0, te); V.spiralAngleErrMax = ae;
    if (te > 1) err(`instrument ${ID}: T-TIME ${r3(te)} s on the spiral`); if (ae > 0.01) err(`instrument ${ID}: T-ANG ${r3(ae)}° on the spiral`);
    for (const k of ['labelsDropped', 'calloutDropped']) if (st.S.counts[k]) err(`instrument ${ID}: ${st.S.counts[k]} ${k === 'labelsDropped' ? 'month labels' : 'adhika margin'} found no clear place on the spiral`);
    // every saṃkrānti spoke whole (one piece r 60 → 202) and every māsa label nearer its own lunation's arc by ≥ 4 px;
    // a MORPH in flight may break a spoke round a label (the landing frame is held to both)
    if (!st.morph) { if (st.S.counts.spokePieces !== 12) err(`instrument ${ID}: ${st.S.counts.spokePieces} spoke pieces drawn, 12 whole spokes expected`);
      const G = yearGeom(sky, g); V.labelMargin = Infinity; const ubox = (els) => { const bs = els.map((e) => e.getBBox()); const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y)), x1 = Math.max(...bs.map((b) => b.x + b.width)), y1 = Math.max(...bs.map((b) => b.y + b.height)); return [x0, y0, x1, y1]; };
      for (const l of labs) { const bb = ubox([l, ...svg.querySelectorAll(`text[data-i2="${l.dataset.i}"]`)]); const c = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2]; const own = +l.dataset.i; const dOwn = dPtSegs(c, G.arcs[own]);
        let dOther = Infinity; G.arcs.forEach((a, j) => { if (j !== own) dOther = Math.min(dOther, dPtSegs(c, a)); }); V.labelMargin = r3(Math.min(V.labelMargin, dOther - dOwn));
        if (dOther - dOwn < 4) err(`instrument ${ID}: the ${l.textContent} label is ${r3(dOwn)} px from its arc and ${r3(dOther)} px from another`); } }
    // the adhika callout: its leader runs from the junction new moon (within 3 px) to the block (within 2.5 px)
    const cos = [...svg.querySelectorAll('text[data-co]')]; const A1 = adhikaInfo();
    if (cos.length && A1 && !st.morph) { const bs = cos.map((e) => e.getBBox()); const box = [Math.min(...bs.map((b) => b.x)), Math.min(...bs.map((b) => b.y)), Math.max(...bs.map((b) => b.x + b.width)), Math.max(...bs.map((b) => b.y + b.height))];
      const ld = svg.querySelector('[data-leader]'); const J0 = sky.pt(A1.nm.sunLon, YR.rOf(A1.m.end));
      if (!ld) err(`instrument ${ID}: the adhika callout has no leader`); else { const x1 = +ld.getAttribute('x1'), y1 = +ld.getAttribute('y1'), x2 = +ld.getAttribute('x2'), y2 = +ld.getAttribute('y2');
        const dJ = Math.hypot(x1 - J0[0], y1 - J0[1]); const dB = Math.hypot(Math.max(box[0] - x2, 0, x2 - box[2]), Math.max(box[1] - y2, 0, y2 - box[3]));
        if (dJ > 3 || dB > 2.5 + K.STROKE_CLEAR) err(`instrument ${ID}: the adhika leader is ${r3(dJ)} px from the junction and ${r3(dB)} px from its callout`); }
      if (boxHitsSegs(grow(box, 4 - 0.01), [G0spoke(sky, A1.mg.sign)])) err(`instrument ${ID}: the adhika callout lies within 4 px of its ${SIGNS[A1.mg.sign].iast} spoke`); }
  }
  // no title (attribute or <title>) holds markup
  for (const e of document.querySelectorAll('#root [title]')) if (/[<>]/.test(e.getAttribute('title'))) err(`title holds markup: ${e.getAttribute('title').slice(0, 60)}`);
  for (const e of document.querySelectorAll('#root svg title')) if (/[<>]/.test(e.textContent)) err(`<title> holds markup: ${e.textContent.slice(0, 60)}`);
  if (st.scope === 'day') {
    // the day scroll: the instant's line on floor(X(t)) + ½; every segment on its true span; the hour ticks on whole
    // wall-clock hours with their own labels; every lane flag = the engine's; the limb list's flags = the scroll's
    const ds = comp && comp.querySelector('svg.ds'); const D = st.dsNow;
    if (ds && D) { if (Math.floor(D.x) !== Math.floor(D.X)) err(`day scroll: the instant line at x ${D.x} is not on the instant's column ${Math.floor(D.X)}`);
      for (const p of D.pieces) if (p < STUB) err(`day scroll: a ${p} px piece of the instant line`);
      Object.assign(V, dsAudit(ds, M, D)); V.dsNow = { x: D.x, pieces: D.pieces.length }; }
    for (const f of st.dsFlags || []) { const x = cycOf(f.limb, f); const noUd = !!x && x.e.kshaya === null; // a cycle without udaya: the day record's own kṣaya, never a vṛddhi
      const want = noUd ? f.flag !== 'vriddhi' : f.flag === 'kshaya' ? !!(x ? x.e.kshaya : true) : f.flag === 'vriddhi' ? !!(x && x.e.vriddhi) : !(x && (x.e.vriddhi || x.e.kshaya));
      n++; if (!want) err(`day scroll: ${f.limb} ${f.index} flag "${f.flag}" ≠ the engine's cycle element`); }
    if (M.cur) for (const limb of ['tithi', 'nakshatra', 'yoga']) { const e = M.cur[limb]; const f = (st.dsFlags || []).find((q) => q.limb === limb && q.index === e.index && Math.abs(q.start - e.start) < SEC);
      const row = comp && comp.querySelector(`.limbs [data-limb="${limb}"]`); if (!f || !row) continue; const tags = [...row.querySelectorAll(':scope > .v .ltag')].map((t) => t.textContent); // not the outgoing copy (.xo) of a cross-fade
      const rowF = tags.includes('Kṣaya') ? 'kshaya' : tags.includes('Vṛddhi') ? 'vriddhi' : ''; n++; if (rowF !== f.flag) err(`T-EQ ${limb}: limb list "${rowF}" ≠ day scroll "${f.flag}"`); }
  }
  if (comp && comp.scrollHeight > comp.clientHeight + 1) err(`squeezed: .opan needs ${comp.scrollHeight} px, has ${comp.clientHeight}`);
  if (st.scope === 'day' && st.kc === 'chog' && st.kcBad && st.kcBad.length) err(`choghaḍiyā: ${st.kcBad.join(', ')} does not fit its cell at 10 px`);
  if (st.scope === 'day' && st.kcSumW > st.kcRoom + 0.5) err(`Kāla · Choghaḍiyā: the summary's shortest form is ${r3(st.kcSumW)} px for ${r3(st.kcRoom)} px`);
  // every choghaḍiyā cell is painted in its quality's texture (hatch avoid, outline favour, fill neutral), as computed:
  // a companion rule that reaches an svg cell (the kāla grid's display: contents once did) would hide it unseen
  // (a blind read, ?bare=1, hides the whole companion: nothing to read there)
  if (st.scope === 'day' && st.kc === 'chog' && comp && comp.getClientRects().length && getComputedStyle(comp).visibility !== 'hidden') for (const r of comp.querySelectorAll('.chs rect[data-chog]:not(.cur-o)')) { const cs = getComputedStyle(r); const k = r.classList.contains('kal') ? 'hatch' : r.classList.contains('fav') ? 'outline' : 'fill'; n++;
    const ok = cs.display !== 'none' && cs.visibility !== 'hidden' && r.getBBox().width > 0 && (k === 'hatch' ? cs.fill.includes('chhatch') && cs.stroke !== 'none' : k === 'outline' ? cs.fill === 'none' && cs.stroke !== 'none' : cs.fill !== 'none');
    if (!ok) err(`choghaḍiyā: the ${chName({ name: r.dataset.chog })} cell is not painted as ${k} (display ${cs.display}, fill ${cs.fill}, stroke ${cs.stroke})`); }
  for (const k of document.querySelectorAll('.opan .kgrid > .kal > *,.opan .kc-s, .opan .calline > div, .opan .why-step .eq, .opan .limbs > .limb > .v > .main, .opan .limbs > .limb > .v > .next, .opan .today-h .vara')) if (k.scrollWidth > k.clientWidth + 1 || k.scrollHeight > k.clientHeight + 1) err(`clipped companion text: ${k.textContent.trim().slice(0, 40)} (${k.scrollWidth}×${k.scrollHeight} in ${k.clientWidth}×${k.clientHeight})`);
  for (const k of document.querySelectorAll('.why-step .eq')) if (k.getBoundingClientRect().height > 18) err(`wrapped inspector line: ${k.textContent.trim().slice(0, 40)}`);
  // inspector values: a run of text (a date, a time, a number with its unit) never breaks across lines; .nw spans are
  // unbreakable boxes, so only bare text nodes are measured
  for (const dd of document.querySelectorAll('.inspector .kv dd')) { const wk = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT); let tn;
    while ((tn = wk.nextNode())) { if (!tn.nodeValue.trim() || tn.parentElement.closest('.nw')) continue; const rg = document.createRange(); rg.selectNodeContents(tn); const tops = new Set([...rg.getClientRects()].filter((q) => q.width > 0.5).map((q) => Math.round(q.top)));
      if (tops.size > 1) err(`wrapped inspector value: “${tn.nodeValue.trim().slice(0, 40)}”`); } }
  // the data's own probes, once per load: the day record holding each sampled instant (dayAt, the page's §15.14 lookup)
  // is the oracle's (vedic_day_panchanga: its date, and whether it has a sunrise); each printed instant around the
  // zone's transitions, the year's Sun events, new moons and saṃkrāntis reads the tz database's wall time (zoneinfo)
  if (!st.probed) { st.probed = true; let bad = 0;
    for (const p of O.dayProbe) { const d = dayAt(p.t); if (!d || d.date !== p.date || (d.sun.sunrise !== null) !== p.sunrise) { bad++; if (bad < 4) err(`day record at ${p.t}: the page holds ${d ? `${d.date}${d.sun.sunrise === null ? ' (no sunrise)' : ''}` : 'none'}, the oracle ${p.date}${p.sunrise ? '' : ' (no sunrise)'}`); } }
    for (const p of O.zoneProbe) { const t = `${fdt(p.t)} ${znAt(p.t)}`; if (t !== p.text) { bad++; if (bad < 8) err(`zone: ${p.t} prints ${t}, the tz database ${p.text}`); } }
    V.dayProbes = O.dayProbe.length; V.zoneProbes = O.zoneProbe.length; V.probeFails = bad; n += O.dayProbe.length + O.zoneProbe.length;
    setTimeout(boundarySweep, 0); setTimeout(morphScan, 0); } // after the first paint and its audit (none of it is timed), never writing the DOM
  setTimeout(twCheck, 0); // the widths batched since the last check held to J.tw's (deferred: the audit's own time counts in the first paint; the cold mount's are checked in K.boot's after, before data-ready)
  prewarm(); // idle: the MORPH targets' placements
  V.eqChecked = n; V.rung = st.rung; V.scope = st.scope; V.view = st.view; V.orient = st.orient; V.labUnresolved = st.scope === 'day' ? st.labUnresolved : undefined;
}
/** The MORPHs a user can start (the __motion triggers that turn the frame: Sky ⇄ Sun, and the orientation where the
    birth time is known), drawn dry once per load at 21 eased progress values each, as the user's run draws them
    (morphStart, then the same drawing and checks per frame, the landing frame cold), with no DOM write and the state
    restored after: a frame that would be withheld or a label on a pāda mark is an error (T-MOTION: a motion never withholds a frame; the gate scans no frames itself). */
function morphScan() {
  const V = window.__verify.instruments[ID]; if (!V || !st.g || !st.M || !st.M.sm || moving() || !K.card.open(ID)) return;
  const runs = [[st.view === 'sun' ? 'sky' : 'sun', st.orient]]; if (TIME_KNOWN) runs.push(['sky', st.orient === 'aries-top' ? 'lagna-left' : 'aries-top']);
  const ease = K.bezier(0.2, 0, 0, 1); const ric = window.requestIdleCallback || ((f) => setTimeout(f, 0)); const N = 20;
  V.morphScan = { frames: 0, fails: 0, ms: 0 };
  const one = () => { const r = runs.shift(); if (!r || moving() || !st.g || !st.M || !st.M.sm) return; const t0 = performance.now(); const bad = [];
    const keep = {}; for (const [k, v] of Object.entries(st)) keep[k] = v && v.constructor === Object ? { ...v } : v; // the run's state, its per-ring maps copied
    try { const M = st.M; const g = st.g; const mo = morphStart(r[0], r[1]); st.view = r[0]; st.orient = r[1];
      for (let i = 0; i <= N; i++) { const p = i / N; if (p < 1) { st.morph = mo; mo.v = ease(p); } else { st.morph = null; st.labTarget = null; if (mo.yp1) st.yp = mo.yp1; }
        const S = new OrrScene(ID, g.W, g.H); const F = frames(g, phiNow(M.sm.sun), M.sm.sun); S.frame(F.sky); if (st.scope === 'day') S.frame(F.sun);
        const G = st.scope === 'year' ? drawYear(S, g, F, M) : drawDay(S, g, F, M); const cks = st.scope === 'year' ? yearChecks(S, M) : dayChecks(S, M, G); V.morphScan.frames++;
        const f = cks.filter((c) => !c.ok); const at = `${r[0]}${TIME_KNOWN && r[0] === 'sky' ? ` ${r[1]}` : ''} at ${p.toFixed(2)}`;
        if (f.length) bad.push(`${at}: withheld (${f.map((c) => c.detail).join('; ')})`);
        else if (st.scope === 'day' && st.markHits) bad.push(`${at}: ${st.markHits} labels on a pāda mark`); } }
    finally { for (const k of Object.keys(st)) if (!(k in keep)) delete st[k]; Object.assign(st, keep); }
    V.morphScan.fails += bad.length; V.morphScan.ms += Math.round(performance.now() - t0); for (const x of bad.slice(0, 3)) K.util.err(`instrument ${ID}: MORPH ${x}`);
    if (runs.length) ric(one); };
  ric(one);
}
/** The boundaries, once per load: every element start the engine gives in the window (tithi, nakṣatra, yoga and karaṇa
    spans of the day records, every pāda end of each nakṣatra span, the Moon's sign changes, the saṃkrāntis) at 0,
    ±1e-9, ±2e-8 and ±1e-7 d, where the Hermite series and the engine's instants disagree by a few ms: the model names
    the engine's elements, every stated value and every printed degree (textCheck reads the printed text back in whole
    arc-minutes) lies in the cell it names, the pāda included, and the raw series stays within 1e-4° of it (nowCheck: no
    false withhold), and the share in the accessible name, the spoken list and the inspector lies in [0, 100). Data
    only (no DOM write). */
function boundarySweep() {
  const V = window.__verify.instruments[ID]; if (!V) return; const t0 = performance.now(); const T = new Set();
  for (const d of O.days) { for (const k of ['tithi', 'nakshatra', 'yoga', 'karana']) for (const e of listOf(d, k)) { T.add(e.start); if (k === 'nakshatra' && e.padaEnds) for (const x of e.padaEnds) T.add(x); } for (const m of d.moonRashi) T.add(m.start); }
  for (const x of O.year.sankrantis) T.add(x.jdUt);
  let n = 0; const bad = [];
  for (const b of T) for (const dt of [0, -1e-9, 1e-9, -2e-8, 2e-8, -1e-7, 1e-7]) { const t = b + dt; if (t < Wlo || t > Whi) continue; const M = model(t); if (!M.sm || !M.cur || !M.cur.tithi) continue; n++;
    const nc = nowCheck(M); if (!nc.ok) bad.push(`${t}: ${nc.detail}`);
    const pct = +J.truncFixed(shareOf(M) * 100, 1).replace('−', '-'); const a = st.scope === 'day' ? /, (-?[\d.]+) percent elapsed/.exec(ariaLabel(M)) : [null, String(pct)]; // the Year's name states no share
    if (!(pct >= 0 && pct < 100) || !a || +a[1] !== pct) bad.push(`${t}: the stated share ${a ? a[1] : '—'} % (${pct})`); }
  V.boundaryProbes = n; V.boundaryFails = bad.length; V.boundaryMs = Math.round(performance.now() - t0);
  for (const x of bad.slice(0, 4)) K.util.err(`instrument ${ID}: boundary ${x}`);
}
/** The day scroll read back (T-TIME): every span rect's edges ± ½ px map to its start and end within 1 s (a span
    under 2 px: its centre to the span's middle); every hour tick lies within 1 s of a whole wall-clock hour and every
    hour label is the wall hour of its tick (to the nearest second). */
function dsAudit(ds, M, D) {
  const err = K.util.err; const sr = D.a, nsr = D.b; const G = D.G, W = D.W; const spx = ((nsr - sr) * 86400) / (W - G - 1); // the axis: sunrise → next sunrise, or sunrise + 24 h
  const X = (jd) => G + ((Math.max(sr, Math.min(nsr, jd)) - sr) / (nsr - sr)) * (W - G - 1);
  let spanErr = 0, spans = 0; for (const r of ds.querySelectorAll('rect[data-s]')) { const x = +r.getAttribute('x'), w = +r.getAttribute('width'); const a = X(+r.dataset.s), b = X(+r.dataset.e); spans++;
    const e = b - a >= 2 ? Math.max(Math.abs(x - 0.5 - a), Math.abs(x + w + 0.5 - b)) : Math.abs(x + w / 2 - (a + b) / 2); spanErr = Math.max(spanErr, e * spx); }
  if (spanErr > 1) err(`day scroll: a segment edge lies ${r3(spanErr)} s off its instant`);
  let hourErr = 0, hours = 0, labels = 0; const tickAt = new Map();
  for (const tk of ds.querySelectorAll('line.tick[data-jd]')) { const jd = +tk.dataset.jd; const sec = (jd - 2440587.5) * 86400 + offAt(jd) * 60; const dev = Math.abs(sec - Math.round(sec / 3600) * 3600); hourErr = Math.max(hourErr, dev); hours++;
    const hh = J.wall(jd + 0.5 / 86400, offAt(jd)).hh; if (hh !== +tk.dataset.hh) err(`day scroll: the tick at ${fdt(jd)} carries hour ${tk.dataset.hh}`); tickAt.set(tk.getAttribute('x1'), hh); }
  if (hourErr > 1) err(`day scroll: an hour tick lies ${r3(hourErr)} s off a whole hour`);
  for (const t of ds.querySelectorAll('text.tick-t[data-hh]')) { labels++; const hh = tickAt.get(t.getAttribute('x')); if (hh === undefined || t.textContent !== String(hh).padStart(2, '0')) err(`day scroll: hour label ${t.textContent} at x ${t.getAttribute('x')} ≠ its tick's wall hour ${hh}`); }
  // no two of its labels meet (the axis's hour, sunrise, sunset and instant labels; the lanes' names, tags and initials)
  const bx = [...ds.querySelectorAll('text')].filter((t) => t.textContent.trim()).map((t) => { const b = t.getBBox(); return { t: t.textContent.trim(), b: [b.x, b.y, b.x + b.width, b.y + b.height] }; }); let overlaps = 0;
  for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) { const a = bx[i].b, c = bx[j].b; const ox = Math.min(a[2], c[2]) - Math.max(a[0], c[0]), oy = Math.min(a[3], c[3]) - Math.max(a[1], c[1]);
    if (ox > 0.01 && oy > 0.01) { overlaps++; if (overlaps < 4) err(`day scroll: “${bx[i].t}” and “${bx[j].t}” overlap by ${r3(ox)} px`); } }
  return { dsSpanErrS: r3(spanErr), dsSpans: spans, dsHourErrS: r3(hourErr), dsHours: hours, dsHourLabels: labels, dsTextOverlaps: overlaps };
}
function ariaLabel(M) {
  const cur = M.cur; const isNow = K.bus.state.instant === 'now';
  if (st.scope === 'year') { const A = adhikaInfo(); return `Amānta year on a spiral, ${O.year.months.length} lunations${A ? `; Adhika ${MASA[A.m.name]}, its closing new moon ${J.truncFixed(A.mg.hours, 2)} hours before ${SIGNS[A.mg.sign].iast} saṃkrānti` : ''}; ${caption()}`; }
  if (!cur) return 'Pañcāṅga dial: no day record at the instant';
  const pct = said(M).pct; const pada = padaOf(cur.nakshatra, M.t);
  const kr = `${kName(cur.karana.name)}${cur.karana.bhadra ? ' (Bhadrā)' : ''}`;
  const sun = cur.noSun ? '; no sunrise at this place on this date' : cur.partial ? `; ${partialWords(M.day)}` : '';
  return `Pañcāṅga at ${fdtz(M.t)}${isNow ? ' (now)' : ''}: ${tithiFull(cur.tithi.index)}, ${pct} percent elapsed; nakṣatra ${NAK[cur.nakshatra.index].iast} pāda ${pada}; yoga ${YOGA[cur.yoga.index]}; karaṇa ${kr}; Sun in ${SIGNS[M.sunSign].iast}${sun}; ${caption()}`;
}
K.MOUNTS[ID] = () => render({ audit: true, cold: true });

/* ---------------------------------------------------------------------------------------------
   Companion. Day scope: the Today panel's header, day scroll, limb list, kāla strip and calendar lines for the Hindu
   day containing the instant (panchanga §15.14), ported from screens.js todayPanel / renderDayScroll (screens.js
   runs its own main). Year scope: the amānta month table.
   --------------------------------------------------------------------------------------------- */
const ltag = (t, title) => `<span class="ltag" title="${esc(title)}">${t}</span>`;
/** A limb row's element change is a cross-fade (§1.6 REVEAL): the outgoing row content (as it was last fitted) stays
    over the new one and fades out over dur-quick (ease-exit) while the new content fades in over dur-fast (ease-enter),
    the sub-line included. Re-rendered rows resume their fades (animation-delay), never restart them. One fade at a
    time: a row whose element changes again within a fade of its last change (a drag, a held key, play over a short
    element) snaps to the newest, never a stack of ghosts; it fades again once a change finds it at rest. */
function xf(limb, key) { const now = performance.now(); const qi = motionMs('REVEAL_IN'), qo = motionMs('REVEAL_OUT');
  if (st.limbKey[limb] !== undefined && st.limbKey[limb] !== key) { const calm = !(now - st.limbChg[limb] < Math.max(qi, qo)); st.limbChg[limb] = now;
    if (calm && !st.still) { st.limbAt[limb] = now; st.limbOld[limb] = fitCopy(st.limbFit[limb]); fadeUntil(now + Math.max(qi, qo)); } else { delete st.limbAt[limb]; st.limbOld[limb] = null; } }
  st.limbKey[limb] = key;
  const el = st.limbAt[limb] !== undefined ? now - st.limbAt[limb] : Infinity;
  const old = el < qo && st.limbOld[limb] ? `<div class="xo" aria-hidden="true" style="animation-delay:-${Math.round(el)}ms"><span class="k"></span>${st.limbOld[limb].v}${st.limbOld[limb].end}</div>` : '';
  return { cls: el < qi ? ' xi' : '', sty: el < qi ? ` style="animation-delay:-${Math.round(el)}ms"` : '', old }; }
/** The civil date of a day record as a wall date (a polar day has no sunrise to read it from: its local noon). */
const civil = (d) => { const [y, m, dd] = d.date.split('-').map(Number); const noon = Date.UTC(y, m - 1, dd, 12) / 864e5 + 2440587.5; const o = offAt(noon - offAt(noon) / 1440); return J.wall(noon - o / 1440, o); };
function headerHtml(M) {
  const d = M.day;
  if (noSun(d)) { const w = civil(d);
    return `<div class="top">${headTop(M)}</div>
    <div class="date">${WEEKDAY[w.wd]}, ${w.d} ${MONTH[w.m - 1]} ${w.y}</div>
    <div class="vara" title="${esc(`No sunrise at ${PLACE} on this date (SUNRISE_POLAR, sunrise.definition = ${SET.sunriseDefinition}): the vāra, the elements at sunrise, kṣaya and vṛddhi, the kālas, horās, choghaḍiyā and the calendar by the udaya rule need one`)}"><b>No sunrise</b><span class="sep">·</span>${esc(PLACE)}<span class="sep">·</span><span class="t3">${sa(SRN)}</span></div>`; }
  // a full or partial day (a sunrise; PS §15.0.2: the vāra stands, what the record lacks is said where it would be)
  const w = J.wall(d.sun.sunrise, offAt(d.sun.sunrise)); const vara = VARA[d.vara.index];
  return `<div class="top">${headTop(M)}</div>
    <div class="date">${WEEKDAY[w.wd]}, ${w.d} ${MONTH[w.m - 1]} ${w.y}</div>
    <div class="vara">${deva(vara[1])}${sa(vara[0])}<span class="sep">·</span>${esc(PLACE)}<span class="sep">·</span><span title="${esc(`sunrise.definition = ${SET.sunriseDefinition} (${SRN})${partial(d) ? `; ${partialWords(d)}` : ''}`)}">sunrise <b class="num">${ftm(d.sun.sunrise)}</b><span class="srn"> ${sa(SRN)}</span></span></div>`;
}
/** The header's top line (the instant, minute by minute): updated on its own, the rest of the header only per day. */
function headTop(M) { const d = M.day; const isNow = K.bus.state.instant === 'now';
  return `${J.ico('sun', 's12')}<span>${isNow ? 'Today' : 'Day of the instant'} · ${sa('Pañcāṅga')}</span><span class="now"><span class="nowdot${isNow ? '' : ' off'}"></span><span class="num">${fpan(M.t, d.date)} ${znAt(M.t)}</span>${isNow ? '' : '<span class="t-at">instant</span>'}</span>`;
}
function limbsHtml(M) {
  const d = M.day, cur = M.cur, t = M.t; const ends = (jd, label = 'ends') => `<b class="num" title="${esc(fdtz(jd))}">${fpan(jd, d.date)}</b><span>${label}</span>`;
  const next = (k, e) => { const L = listOf(d, k); return L[L.findIndex((q) => q.start === e.start) + 1]; };
  const row = (limb, k, idx, main, sub, end, key) => { const x = limb ? xf(limb, key) : { cls: '', sty: '', old: '' };
    const mk = limb ? markCls(limb, idx, true) : '';
    return `<div class="limb${mk}" role="listitem"${limb ? ` data-limb="${limb}" data-index="${idx}" tabindex="${limb === limbStop() ? 0 : -1}"` : ''}${mk.includes('sel') ? ' aria-current="true"' : ''}>${k}<div class="v${x.cls}"${x.sty}><div class="main">${main}</div>${sub ? `<div class="next">${sub}</div>` : ''}</div><div class="end${x.cls}"${x.sty}>${end}</div>${x.old}</div>`; };
  const K0 = (t, title = '') => `<span class="k"${title ? ` title="${esc(title)}"` : ''}>${t}</span>`;
  // the fit ladder's parts: .nx a next element's name (data-short its abbreviation), .lord, .tg the flag chips, .opt a
  // clause that may leave the sub-line (fitLimbs)
  const nx = (full, short) => `<span class="nx" data-short="${esc(short)}" lang="sa-Latn">${esc(full)}</span>`;
  const ti = cur.tithi, na = cur.nakshatra, yo = cur.yoga, ka = cur.karana, ho = cur.hora;
  // the flags come from the engine's cycle element that is this span (cycOf), as on the dial and in the day scroll
  const cy = (limb, e) => { const x = cycOf(limb, e); return x ? x.e : null; }; const tv = cy('tithi', ti), nv = cy('nakshatra', na), yv = cy('yoga', yo);
  const flags = (e, ce, word) => { const f = `${e.kshaya ? ltag('Kṣaya', `${word} spans no sunrise (kṣaya)`) : ''}${!e.kshaya && ce && ce.vriddhi ? ltag('Vṛddhi', `${word} spans two sunrises (vṛddhi)`) : ''}`; return f ? `<span class="tg">${f}</span>` : ''; };
  const tN = J.tithiName(ti.index), tNext = next('tithi', ti); const pada = padaOf(na, t); const nNext = next('nakshatra', na);
  const prevYoga = listOf(d, 'yoga').filter((q) => q.end <= t).pop() || null;
  const kN = KAR[ka.name] || [ka.name, '']; const kNext = next('karana', ka); const kNext2 = kNext && next('karana', kNext);
  const hi = d.horas.indexOf(ho); const hK = K0('Horā', `Horā (${HORA_SYS}; panchanga.hora.system = ${SET.horaSystem})`);
  // no horā at the instant: no sunrise (they count from it), or a partial day's night (no next sunrise to divide it)
  const horaRow = !ho ? row(null, hK, '', '<span class="t3">none</span>', noSun(d) ? 'no sunrise: the horās count from sunrise' : `no next sunrise: no night horās · ${sa('vāra')} lord ${d.vara.lord}`, '') : null;
  // the horā after this one: the next in the record, else the next record's first (its sunrise), else none to name
  const hNext = ho && (d.horas[hi + 1] || (!unav(d, 'nightHoras') && (dayAt(d.span.end) || { horas: [] }).horas[0]) || null);
  return (horaRow || row(null, hK, '', `<b>${ho.lord}</b> ${sa(GR[ho.lord].iast)}<span class="t3" style="font-size:11px" title="${esc(`${HORA_SYS} (panchanga.hora.system = ${SET.horaSystem})`)}">${hi + 1} of 24</span>`, `then ${hNext ? hNext.lord : unav(d, 'nightHoras') ? 'none (no night horās)' : '—'} · ${sa('vāra')} lord ${d.vara.lord}`, ends(ho.end)))
    + row('tithi', K0('Tithi'), ti.index, `${sa(`${pakshaWord(ti.index)} ${tN[0]}`)}${deva(tN[1])}${flags(ti, tv, tN[0])}`, tNext ? `then ${nx(J.tithiName(tNext.index)[0], J.tithiName(tNext.index)[0])}` : '', ends(ti.end), ti.start)
    + row('nakshatra', K0('Nakṣatra'), na.index, `${sa(NAK[na.index].iast)}${deva(NAK[na.index].deva)}<span class="t3 lord" style="font-size:11px">· lord ${na.lord}</span>${flags(na, nv, NAK[na.index].iast)}`,
      `pāda ${pada}${pada > 1 ? `<span class="opt"> since <b class="num">${ftm(na.padaEnds[pada - 2])}</b></span>` : ''}${nNext ? ` · then ${nx(NAK[nNext.index].iast, NAK_SHORT[nNext.index])}` : ''}`, ends(na.end), na.start)
    + row('yoga', K0('Yoga'), yo.index, `${sa(YOGA[yo.index])}${deva(YOGA_DEVA[yo.index])}${flags(yo, yv, YOGA[yo.index])}`, prevYoga ? `${nx(YOGA[prevYoga.index], YOGA[prevYoga.index])} ended <b class="num">${ftm(prevYoga.end)}</b>` : '', ends(yo.end), yo.start)
    + row('karana', K0('Karaṇa'), ka.index, `${sa(kN[0])}${deva(kN[1])}${ka.bhadra ? `<span class="tg">${ltag('Bhadrā', 'Viṣṭi karaṇa is Bhadrā')}</span>` : ''}`,
      kNext ? `then ${sa(kName(kNext.name))}${kNext.kshaya ? ' ' + ltag('Kṣaya', `${kName(kNext.name)} spans no sunrise (kṣaya)`) : ''}${kNext2 ? `<span class="opt"> · ${sa(kName(kNext2.name))}</span>` : ''}` : '', ends(ka.end), ka.start);
}
/** A strict one-line budget per limb row (never a wrap, never an ellipsis): 1 a next element's name to its
    abbreviation (full name in the title); 2 the nakṣatra lord leaves the main line (into its title); 3 the flag chips
    move to the end of the sub-line; 4 an optional clause (pāda since, the karaṇa after next) leaves the sub-line.
    Each row's fitted content is kept for the cross-fade. */
/** A conservative width for a limb line from its text (no layout): every Latin run at the line's widest face (700),
    Devanagari at its own face, 10 px per chip, 6 px per flex gap or chip margin. A line this estimate shows clear by
    6 px is not measured in the DOM (a forced layout per frame while scrubbing); the rest are. */
let CW = null; const CWM = new Map();
/** Canvas text width (no layout, unlike the DOM measure): + 0.7 px per digit for the tabular figures canvas cannot set. */
function cw(t, font) { const k = `${font}|${t}`; let v = CWM.get(k); if (v !== undefined) return v; if (!CW) CW = document.createElement('canvas').getContext('2d');
  CW.font = font.replace(/Inter$/, 'Inter, sans-serif'); v = CW.measureText(t).width + 0.7 * (t.match(/\d/g) || []).length; CWM.set(k, v); return v; }
function lineEst(el, main) {
  if (!el) return 0; let w = 0; const lat = main ? '700 13px Inter' : '600 11px Inter';
  const wk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = wk.nextNode())) { const v = n.nodeValue; if (!v.trim()) continue; const p = n.parentElement;
    w += p.closest('.deva') ? cw(v, '400 11.5px "Noto Sans Devanagari"') : p.closest('.ltag') ? cw(v, '600 10px Inter') : cw(v, lat); }
  w += 10 * el.querySelectorAll('.ltag').length + 6 * (main ? el.children.length : el.querySelectorAll('.tg').length); return w;
}
/** A row's fitted value and end as markup for its outgoing copy (the cross-fade), read only when a row changes at
    rest: the fit keeps the elements, not their serialisation every frame. */
const fitCopy = (f) => { if (!f) return null; const strip = (e) => e.outerHTML.replace(/ class="(v|end) xi"/, ' class="$1"').replace(/ style="animation-delay:[^"]*"/, ''); return { v: strip(f.v), end: strip(f.end) }; };
function fitLimbs(root) {
  const over = (e) => !!e && e.scrollWidth > e.clientWidth + 0.5;
  if (!st.limbsW) st.limbsW = root.clientWidth; // the rows' content width: measured once per cold render
  const rows = [...root.querySelectorAll('.limbs > .limb')];
  const sure = (row) => { const end = row.querySelector(':scope > .end'); const eb = end && end.querySelector('b'); const ew = Math.max(eb ? cw(eb.textContent, '600 12px Inter') : 0, cw('ends', '400 11px Inter'));
    const avail = st.limbsW - 70 - 10 - 10 - ew - 6; return lineEst(row.querySelector(':scope > .v > .main'), true) <= avail && lineEst(row.querySelector(':scope > .v > .next'), false) <= avail; };
  // a cold render lays the panel out anyway (limbsW above): every row is measured in the DOM, exactly, at no further
  // layout (no write comes between the reads); a frame after it measures only the rows the estimate cannot clear
  const bad = new Set(rows.filter((row) => (st.cold || !sure(row)) && [...row.querySelectorAll(':scope > .v > .main, :scope > .v > .next')].some(over)));
  for (const row of rows) { if (!bad.has(row)) { const lm = row.dataset.limb; const v = row.querySelector(':scope > .v'), end = row.querySelector(':scope > .end'); if (lm && v && end) st.limbFit[lm] = { v, end }; continue; }
    const v = row.querySelector(':scope > .v'); const main = v && v.querySelector(':scope > .main'), next = v && v.querySelector(':scope > .next');
    if (over(next)) next.querySelectorAll('.nx[data-short]').forEach((e) => { if (e.textContent !== e.dataset.short) { e.title = e.textContent; e.textContent = e.dataset.short; } });
    if (over(main)) { const l = main.querySelector('.lord'); if (l) { main.title = `${main.textContent.replace(l.textContent, '').trim()} ${l.textContent.replace('·', '').trim()}`; l.remove(); } }
    if (over(main) && next) { const tg = main.querySelector('.tg'); if (tg) next.append(tg); }
    if (over(next)) next.querySelectorAll('.opt').forEach((e) => e.remove());
    const lm = row.dataset.limb; const end = row.querySelector(':scope > .end');
    if (lm && v && end) st.limbFit[lm] = { v, end };
  }
}
/* Kāla · Choghaḍiyā: one slot behind a segment (the panel's height holds one of the two at a time; the day scroll's
   Avoid / Favour lanes keep the kālas in view in either). Kāla: Home's kāla grid (2 × 2): each name and span, passed
   faded, the one at the instant in the accent. Choghaḍiyā: Home's block, the day and the night in eight periods each,
   full IAST names, hatched avoid, outlined favour, a plain cell neutral (the engine's quality), the instant's period
   outlined in the accent. The header names what holds at the instant, in either. */
/* the choghaḍiyā: the engine's names spelled (IAST display catalogue, PA4) and its own quality (q.quality) drawn in the
   day scroll's grammar: unfavourable hatched (avoid), favourable outlined (favour), neutral a plain cell */
const CHOG_NAME = { Amrit: 'Amṛta', Shubh: 'Śubha', Labh: 'Lābha', Chal: 'Cala', Rog: 'Roga', Kaal: 'Kāla', Udveg: 'Udvega' };
const CHOG_Q = { unfavourable: ['kal', 'avoid'], favourable: ['fav', 'favour'], neutral: ['seg', 'neutral'] };
const chName = (q) => CHOG_NAME[q.name] || q.name; const chKind = (q) => CHOG_Q[q.quality] || ['seg', q.quality];
const KALS = [['rahuKalam', 'Rāhu kāla', 'av'], ['yamaganda', 'Yamagaṇḍa', 'av'], ['gulikaKalam', 'Gulika kāla', 'av'], ['abhijit', 'Abhijit', 'fv']];
/** Why a day has no kālas (PS §15.0.2: they divide the daytime, sunrise → sunset), or null. */
const kalWhy = (d) => (noSun(d) ? 'no sunrise' : unav(d, 'rahuKalam') ? 'no sunset' : null);
const kalState = (x, t) => (t >= x.start && t < x.end ? 'now' : t >= x.end ? 'passed' : 'ahead');
function kalWords(M) {
  const d = M.day, t = M.t; const why = kalWhy(d);
  if (why) return `Kālas: none (${why} at ${PLACE}: the kālas divide the daytime, sunrise to sunset)`;
  return `Kālas: ${KALS.map(([k, nm]) => { const x = d[k]; if (!x) return `${nm} none on Wednesday (panchanga.abhijit.wednesday = ${SET.abhijitWednesday})`; const s = kalState(x, t);
    return `${nm} ${spanz(x.start, x.end, '–', ftm)}${s === 'now' ? ' (at the instant)' : s === 'passed' ? ' (passed)' : ''}`; }).join('; ')}`;
}
const chogAll = (d) => (d.choghadiya ? d.choghadiya.day.concat(d.choghadiya.night) : []);
/** The choghaḍiyā at t and the one after it (after the record's last: the next record's first, at its sunrise). */
function chogAt(d, t) {
  const L = chogAll(d); const i = L.findIndex((q) => q.start <= t && t < q.end); if (i < 0) return null; let nx = L[i + 1] || null;
  if (!nx && !unav(d, 'nightChoghadiya')) { const n = dayAt(d.span.end); nx = (n && n.choghadiya && n.choghadiya.day[0]) || null; }
  return { q: L[i], next: nx };
}
function chogWords(M) {
  const d = M.day, t = M.t; if (noSun(d)) return null; if (!d.choghadiya) return 'Choghaḍiyā off (panchanga.choghadiya.enabled = false)';
  const c = chogAt(d, t); const L = (list) => list.map((q) => `${chName(q)} (${chKind(q)[1]})`).join(', ');
  const head = c ? `${chName(c.q)}, ${chKind(c.q)[1]}, ${spanz(c.q.start, c.q.end, '–', ftm)}${c.next ? `, then ${chName(c.next)}` : ''}` : `none (${partialWords(d)})`;
  return `Choghaḍiyā at the instant: ${head}; day: ${L(d.choghadiya.day)}; night: ${d.choghadiya.night.length ? L(d.choghadiya.night) : `unavailable (${partialWords(d)})`}`;
}
/** The slot's header summary: the first form of the ladder whose width fits room (canvas widths, no layout; decided
    at the slot's fit width, so the open and the collapsed companion say the same). [text, bold] runs. */
function kcSummary(M, room) {
  // runs [text, kind]: 0 plain (text-3), 1 a name (bold, Sanskrit), 2 a time (bold, tabular), 3 a name (plain), 4 plain (text-2)
  const d = M.day, t = M.t; const pre = K.bus.state.instant === 'now' ? [['now ', 4]] : [];
  const N = (x) => [x, 1], H = (x) => [x, 2], T = (x) => [x, 0], S = (x) => [x, 3]; let forms;
  if (st.kc === 'chog') {
    if (noSun(d)) forms = [[T(`no sunrise at ${PLACE}`)], [T('no sunrise')]];
    else if (!d.choghadiya) forms = [[T('off (panchanga.choghadiya.enabled)')], [T('off')]];
    else { const c = chogAt(d, t);
      forms = c ? [[...pre, N(chName(c.q)), T(' until '), H(ftm(c.q.end)), ...(c.next ? [T(' · then '), S(chName(c.next))] : [T(' · then none (no next sunrise)')])], [...pre, N(chName(c.q)), T(' until '), H(ftm(c.q.end))]]
        : [[T('no next sunrise: the night unavailable')], [T('night unavailable')]]; }
  } else {
    const why = kalWhy(d);
    if (why) forms = [[T(`no kālas: ${why}`)], [T('none')]];
    else { const xs = KALS.map(([k, nm]) => [nm, d[k]]).filter(([, x]) => x); const cur = xs.filter(([, x]) => kalState(x, t) === 'now');
      const ahead = xs.filter(([, x]) => kalState(x, t) === 'ahead').sort((p, q) => p[1].start - q[1].start);
      forms = cur.length ? [[...pre, ...cur.flatMap(([nm, x], i) => [...(i ? [T(' · ')] : []), N(nm), T(' until '), H(ftm(x.end))])], [...pre, N(cur[0][0]), T(' until '), H(ftm(cur[0][1].end))]]
        : ahead.length ? [[T('next '), N(ahead[0][0]), T(' '), H(ftm(ahead[0][1].start)), T(` · in ${J.fHM((ahead[0][1].start - t) * 1440)}`)], [T('next '), N(ahead[0][0]), T(' '), H(ftm(ahead[0][1].start))]]
          : [[T("the day's kālas have passed")], [T('all passed')]]; }
  }
  // DOM widths in one batch (tabular figures, the real face; the canvas could set neither): read before the panel's writes
  const fk = (k) => (k === 1 || k === 2 ? '500 11px Inter' : '400 11px Inter'); twBatch(forms.flatMap((x) => x.map(([t, k]) => [t, fk(k)])));
  const wOf = (f) => f.reduce((w, [x, k]) => w + tw(x, fk(k)), 0);
  const f = forms.find((x) => wOf(x) <= room) || forms[forms.length - 1]; st.kcSumW = wOf(f); st.kcRoom = room;
  return f.map(([x, k]) => (k === 1 ? `<b>${sa(x)}</b>` : k === 2 ? `<b class="num">${esc(x)}</b>` : k === 3 ? sa(x) : k === 4 ? `<span class="t2">${esc(x)}</span>` : esc(x))).join('');
}
/** The four kālas at the instant: name, span and the §1.5 state word (Home's Today panel: `passed` in text-3, `now` in
    the accent, `in 2h 36m` ahead), each from the one time control. */
function kalItems(M) {
  const d = M.day, t = M.t; const why = kalWhy(d);
  return KALS.map(([k, nm, cls]) => { const x = why ? null : d[k];
    if (!x) return { nm, cls, none: why ? 'none' : 'none on Wednesday', none0: 'none', title: `${nm}: none (${why ? `${why} at ${PLACE}: the kālas divide the daytime, sunrise to sunset` : ABHIJIT_NONE})` };
    const s = kalState(x, t); const word = s === 'now' ? 'now' : s === 'passed' ? 'passed' : `in ${J.fHM((x.start - t) * 1440)}`;
    return { nm, cls, s, word, span: `${ftm(x.start)}–${ftm(x.end)}`, title: `${nm} ${spanz(x.start, x.end, '–', ftm)} · ${s === 'now' ? 'at the instant' : word}` }; });
}
/** The kāla slot's layout at the fit width (DOM widths, one batch read before the panel's writes; the open and the
    collapsed slot decide alike):
    'grid' two kālas a row, each name | span | state word (36 px, the choghaḍiyā's height); 'list' one a row (72 px:
    the panel takes its tighter rhythm, fitCompanion); 'grid0' two a row without the words (the state in the span's
    colour and the title; only where the list cannot fit the panel either: a narrow slot under a state banner). */
const KAL_F = { k: '400 11px Inter', v: '500 13px Inter', s: '400 11px Inter' }; const KAL_GAP = 6, KAL_PAIR = 14, KAL_SW = 16;
function kalLayout(items, W) {
  // the state word at its widest (passed, now, in 23h 59m), not the instant's: the slot keeps its layout, and the panel
  // its height, while the instant moves inside one kind of day (fitCompanion decides per kind)
  const SWS = ['passed', 'now', `in ${J.fHM(1439)}`]; twBatch([...SWS.map((w) => [w, KAL_F.s]), ...items.flatMap((x) => [[x.nm, KAL_F.k], x.span ? [x.span, KAL_F.v] : [x.none, KAL_F.s]])]);
  const SW = Math.max(...SWS.map((w) => tw(w, KAL_F.s)));
  const nw = (x) => KAL_SW + tw(x.nm, KAL_F.k), vw = (x) => (x.span ? tw(x.span, KAL_F.v) : tw(x.none, KAL_F.s)), sw = (x) => (x.span ? SW : 0);
  const col = (a, b, f) => Math.max(f(items[a]), f(items[b]));
  const grid = col(0, 2, nw) + KAL_GAP + col(0, 2, vw) + KAL_GAP + col(0, 2, sw) + KAL_PAIR + col(1, 3, nw) + KAL_GAP + col(1, 3, vw) + KAL_GAP + col(1, 3, sw);
  return grid <= W ? 'grid' : st.kcNoList ? 'grid0' : 'list';
}
function kalGrid(M, layout) {
  const items = kalItems(M);
  return `<div class="kgrid ${layout}">${items.map((x) => {
    // grid0 (a narrow slot under a state banner): 'none', the why in the title (and the vāra on the calendar line)
    if (x.none) return `<div class="kal" title="${esc(x.title)}"><span class="k"><i class="${x.cls}"></i>${sa(x.nm)}</span><span class="v t3">${layout === 'grid0' ? x.none0 : x.none}</span>${layout === 'grid0' ? '' : '<span class="st"></span>'}</div>`;
    return `<div class="kal${x.s === 'now' ? ' now' : x.s === 'passed' ? ' past' : ''}"${x.s === 'now' ? ' aria-current="true"' : ''} title="${esc(x.title)}"><span class="k"><i class="${x.cls}"></i>${sa(x.nm)}</span><span class="v num">${x.span}</span>${layout === 'grid0' ? '' : `<span class="st">${esc(x.word)}</span>`}</div>`; }).join('')}</div>`;
}
/** Choghaḍiyā (screens.js renderChog): two rows keyed by a 14 px Sun / Moon glyph (titled Day / Night), 8 equal cells
    each, full IAST names (never initials: each cell holds its name at 10 px from the designed 404 px panel up; the
    audit holds it), name, span, lord and quality in the title. A row the record lacks says why in its place. */
function chogSvg(W, M) {
  const d = M.day, t = M.t; const G = 22, LH = 16, GAP = 4; let y = 0; const r1 = J.r1;
  let g = '<defs><pattern id="chhatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" style="stroke:var(--text-3)"/></pattern></defs>'; const curO = []; const bad = [];
  const rows = d.choghadiya ? [['Day', d.choghadiya.day, 'sun'], ['Night', d.choghadiya.night, 'moon']] : [['Day', [], 'sun'], ['Night', [], 'moon']];
  for (const [name, list, ic] of rows) {
    g += `<g class="chog-i" transform="translate(0 ${y + 1}) scale(0.875)"><title>${name}</title><path d="${J.IC[ic]}"/></g>`;
    if (!list.length) { const why = noSun(d) ? (name === 'Day' ? `no sunrise at ${PLACE}: the day's eight count from sunrise` : 'no sunset: the night’s eight count from sunset') : !d.choghadiya ? 'off (panchanga.choghadiya.enabled = false)' : name === 'Night' ? 'no next sunrise: the night’s choghaḍiyā unavailable' : 'no sunset: the day’s choghaḍiyā unavailable';
      g += `<text class="k-t prev" x="${G + 2}" y="${y + 11.5}">${esc(why)}</text>`; y += LH + GAP; continue; }
    const cwid = (W - G - 1) / list.length;
    list.forEach((q, i) => { const a = G + i * cwid, b = a + cwid; const nm = chName(q); const [kind, word] = chKind(q); const cur = q.start <= t && t < q.end; const past = q.end <= t;
      const x0 = Math.round(a) + 0.5, w = Math.round(b) - Math.round(a) - 1;
      g += `<rect class="${kind === 'kal' ? 'kal ch' : kind}" x="${x0}" y="${y + 0.5}" width="${w}" height="${LH - 1}" rx="1.5" data-chog="${q.name}" data-s="${q.start}" data-e="${q.end}"><title>${esc(`${nm} (${name.toLowerCase()}) · ${spanz(q.start, q.end, '–', ftm)} · ${q.lord} · ${word}`)}</title></rect>`;
      if (cur) curO.push(`<rect class="cur-o" x="${x0 - 1}" y="${y - 0.5}" width="${w + 2}" height="${LH + 1}" rx="2" data-chog="${q.name}"/>`);
      const fnt = `${cur ? 600 : 500} 10px Inter`; if (tw(nm, fnt) > w - 4) bad.push(nm);
      g += `<text class="k-t${kind === 'kal' ? ' knock-ds' : ''}${past ? ' prev' : ''}${cur ? ' ch-cur' : ''}" x="${r1((a + b) / 2)}" y="${y + 11.5}" text-anchor="middle">${nm}</text>`; });
    y += LH + GAP; }
  const H = y - GAP;
  return { bad, html: `<svg class="ds chs" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Choghaḍiyā of ${d.date}: the day and the night each in eight periods; hatched avoid, outlined favour, filled neutral`)}">${g}${curO.join('')}</svg>` };
}
/** The slot's fit width: the open companion's content width (the row less the 520 px card, the 10 px gap and the
    panel's 40 px padding), at most the collapsed companion's side column (the open 570 px track less the 48 px rail,
    the gap, the padding and the 32 px column gap: 440): the open and the collapsed slot decide alike. */
const KC_SIDE = 570 - 48 - 10 - 40 - 32;
function kcFitW(el) { const row = el.closest('.irow'); return Math.min(KC_SIDE, Math.round(row.clientWidth) - 570); }
/** The slot: header summary and body, written (defer: built, the write returned) only when they change. */
const KCS = new WeakMap(); const KCB = new WeakMap(); // the summary's and the slot's last markup (never read back from the DOM)
function kcWrite(root, M) {
  const kc = root.querySelector('.kc'); if (!kc) return null; const bd = kc.querySelector('.kc-b'); const sm = kc.querySelector('.kc-s');
  if (!st.kcW || !bd.dataset.w) { st.kcW = kcFitW(kc); bd.dataset.w = Math.round(bd.clientWidth); } // measured on cold renders and remounts
  const segW = st.kcSegW || (st.kcSegW = kc.querySelector('.seg').getBoundingClientRect().width);
  const s = kcSummary(M, st.kcW - segW - 8); let b, bad = [];
  let lay = '';
  if (st.kc === 'chog') { const r = chogSvg(+bd.dataset.w, M); b = r.html; bad = r.bad; } else { lay = kalLayout(kalItems(M), st.kcW); b = kalGrid(M, lay); }
  st.kcBad = bad; st.kcLayout = lay; const key = `${st.kc}|${b}`;
  // the summary's last markup is kept beside it (reading innerHTML back would serialise the line every frame)
  return () => { if (kc.dataset.mode !== st.kc) kc.dataset.mode = st.kc; if ((bd.dataset.layout || '') !== lay) bd.dataset.layout = lay; if (KCS.get(sm) !== s) { sm.innerHTML = s; KCS.set(sm, s); } if (KCB.get(bd) !== key || !bd.firstElementChild) { if (bd.firstElementChild && KCB.get(bd) && KCB.get(bd).startsWith(`${st.kc}|`)) morphHtml(bd, b); else bd.innerHTML = b; KCB.set(bd, key); } };
}
K.MOUNTS.orrKc = (el) => { delete el.dataset.w; st.kcW = 0; st.kcSegW = 0; if (st.M && st.M.day && st.scope === 'day') { const w = kcWrite(document.querySelector('.opan'), st.M); if (w) w(); } };
function calHtml(M) {
  const d = M.day, t = M.t; const mo = M.cur.sign; const moPrev = d.moonRashi.filter((m) => m.end <= t).pop();
  const moonSpan = () => `<span${(() => { const c = markCls('sign', mo.index, true).trim(); return c ? ` class="${c}"${c.includes('sel') ? ' aria-current="true"' : ''}` : ''; })()} data-limb="sign" data-index="${mo.index}" title="${esc(`Moon in ${SIGNS[mo.index].iast} ${spanz(mo.start, mo.end)}`)}">Moon <b>${SIGNS[mo.index].abbr}</b> <span class="t3">since</span> <span class="num">${fpan(moPrev ? moPrev.end : mo.start, d.date)}</span></span>`;
  const sunSpan = () => `<span>Sun <b>${SIGNS[M.sunSign].abbr}</b>${d.sunRashi.sankrantiToday ? ` <span class="t3">${sa('saṃkrānti')} <span class="num">${ftm(d.sunRashi.sankrantiToday)}</span></span>` : ''}</span>`;
  // no sunrise (the app's Pañcāṅga hides its calendar panel): the Sun and Moon signs stand; the day's calendar by the
  // udaya rule needs a sunrise. A partial day keeps its calendar (PS §16.2); its night length needs a next sunrise.
  if (noSun(d)) return `<div>${moonSpan()}${sunSpan()}</div><div><span class="t3" title="${esc(`No sunrise at ${PLACE} on this date (SUNRISE_POLAR): the day's calendar is read at its sunrise (the udaya rule)`)}">māsa, pakṣa, ṛtu and year by the udaya rule need a sunrise</span></div>`;
  const ms = d.masa.amanta;
  const ay = AYANA_SYS[d.ayanaSystem] || [d.ayanaSystem, d.ayanaSystem]; const ri = RITU_SYS[d.rituSystem] || [d.rituSystem, d.rituSystem];
  return `<div><span>${sa(`${ms.adhika ? 'Adhika ' : ''}${MASA[ms.name]}`)} <span class="t3">amānta</span></span><span>${sa(d.paksha === 'krishna' ? 'Kṛṣṇa' : 'Śukla')} pakṣa</span><span title="${esc(`ṛtu by ${ri[1]} (panchanga.ritu.system = ${d.rituSystem})`)}">${sa(RITU[d.ritu] || d.ritu)} <span class="t3">(${ri[0]})</span></span></div>
    <div>${d.sun.sunset === null ? `<span>Sunset <span class="t3">none (the Sun does not set)</span></span>` : `<span>Sunset <b class="num">${ftm(d.sun.sunset)}</b></span><span>day <b class="num">${J.fHM((d.sun.sunset - d.sun.sunrise) * 1440)}</b></span>${d.sun.nextSunrise === null ? '<span>night <span class="t3">no next sunrise</span></span>' : `<span>night <b class="num">${J.fHM((d.sun.nextSunrise - d.sun.sunset) * 1440)}</b></span>`}`}</div>
    <div>${moonSpan()}${sunSpan()}</div>
    <div><span title="${esc(`ayana by the ${ay[1]} (panchanga.ayana.system = ${d.ayanaSystem})`)}">${sa(d.ayana === 'dakshinayana' ? 'Dakṣiṇāyana' : 'Uttarāyaṇa')} <span class="t3">(${ay[0]})</span></span><span>${sa('Śaka')} <b class="num">${d.year.shaka}</b></span><span>VS <b class="num">${d.year.vsChaitradi}</b></span><span>Kali <b class="num">${d.year.kali}</b></span></div>`;
}
/** Year scope: the amānta months as the traditional table (opening new moon, the saṃkrāntis each lunation holds in
    (start, end], adhika / kṣaya follows). The spiral's labels are held to it row for row (T-EQ). */
function yearTableHtml(M) {
  const Y = O.year; const cm = Y.months.find((m) => m.start <= M.t && M.t < m.end); const A = adhikaInfo();
  // the zone: in the header when the year keeps one (IST), on every time when it changes inside the year (CET / CEST)
  // (a zone on every time widens the opening column: the saṃkrānti dates then drop their year, which the row's opening
  // gives; the full instant stays in each one's title)
  const zs = new Set([...Y.months.map((m) => znAt(m.start)), znAt(Y.end)]); const z1 = zs.size === 1 ? [...zs][0] : null; const fo = (jd) => (z1 ? fdt(jd) : fdtz(jd));
  const sd = (jd) => (z1 ? fdate(jd) : fdate(jd).slice(5));
  const rows = Y.months.map((m, i) => { const sk = Y.sankrantis.filter((s) => s.jdUt > m.start && s.jdUt <= m.end); const isCur = m === cm;
    const sCell = sk.length ? sk.map((x) => `<span title="${esc(`${SIGNS[x.sign].iast} saṃkrānti ${fdtz(x.jdUt)}`)}">${sa(SIGNS[x.sign].iast)} <span class="num">${sd(x.jdUt)}</span></span>`).join(' · ')
      : `<span class="t3"${A && A.m === m ? ` title="${esc(`No saṃkrānti: the closing new moon falls ${mgWords(A.mg)} before ${SIGNS[A.mg.sign].iast} saṃkrānti`)}"` : ''}>none</span>`;
    const fz = K.bus.state.focus; const sel = fz && fz.kind === 'masa' && fz.i === i;
    return `<tr data-masa="${m.name}" data-adhika="${m.adhika ? 1 : 0}" data-i="${i}" tabindex="${sel || (!(fz && fz.kind === 'masa') && isCur) ? 0 : -1}"${isCur || sel ? ` class="${isCur ? 'cur' : ''}${sel ? `${isCur ? ' ' : ''}sel` : ''}"` : ''}${isCur ? ' aria-current="date"' : ''}${sel ? ' aria-selected="true"' : ''}><td class="nm">${sa(`${m.adhika ? 'Adhika ' : ''}${MASA[m.name]}`)}${m.kshayaFollows ? ltag('kṣaya follows', 'Two saṃkrāntis in this lunation: a kṣaya month follows') : ''}</td><td class="num">${fo(m.start)}</td><td>${sCell}</td></tr>`; });
  // the year in three lines under the table: its lunations, the adhika margin (truncated) and where the instant lies
  const nAd = Y.months.filter((m) => m.adhika).length, nKs = Y.months.filter((m) => m.kshayaFollows).length; const ci = Y.months.indexOf(cm);
  const foot = `<dl class="kv yfoot"><dt>Lunations</dt><dd>${J.num(`${Y.months.length}`)}<span class="t3">${J.num(` · ${nAd} adhika · ${nKs} kṣaya`)}</span></dd>`
    + (A && A.mg ? `<dt>Adhika</dt><dd>${sa(MASA[A.m.name])} <span class="t3 nw">${J.num(`closing new moon ${J.truncFixed(A.mg.hours, 2)} h (${J.truncFixed(A.mg.arcmin, 1)}′) before ${SIGNS[A.mg.sign].iast}`)}</span></dd>` : '')
    + (cm ? `<dt>Instant</dt><dd>${sa(`${cm.adhika ? 'Adhika ' : ''}${MASA[cm.name]}`)}<span class="t3">${J.num(` · month ${ci + 1} of ${Y.months.length} · Sun in ${SIGNS[M.sunSign].iast}`)}</span></dd>` : '') + '</dl>';
  return `<table class="ptable dense ytable" aria-label="Amānta months of the year (↑ ↓ move, Enter selects)"><thead><tr><th scope="col">${sa('Māsa')}</th><th scope="col">Opens (new moon${z1 ? `, ${z1}` : ''})</th><th scope="col">${sa('Saṃkrānti')} in it</th></tr></thead><tbody>${rows.join('')}</tbody>
    <tfoot><tr><td class="t3">year ends</td><td class="num">${fo(Y.end)}</td><td class="t3">next ${sa(MASA[Y.months[0].name])}</td></tr></tfoot></table>${foot}`;
}
/** The spoken list (K.a11y: the drawing's aria-describedby and Copy as text, T-A11Y), from the data at the instant
    (never from the drawing, so a collapsed card still copies): the place, instant and frame; the five limbs with their
    end times and flags; the Sun and Moon; janma and Lagna (as the state has them); the cycles' kṣaya / vṛddhi; a
    polar day's message. Year scope: the amānta year. */
function spokenLines(M) {
  // spoken degrees throughout (spokenDeg); a body's sign is the engine's (the Moon's rāśi, the Sun's saṃkrānti), its
  // degree the reconciled series inside it (reconcile), so the two always agree
  const deg = (lon, s) => `${SIGNS[s].iast} ${spokenIn(lon, s)}`; const L = [];
  if (!M || !M.sm) return ['Pañcāṅga Orrery withheld: the instant lies outside the engine series'];
  const isNow = K.bus.state.instant === 'now';
  L.push(`Pañcāṅga Orrery at ${PLACE}, ${fdtz(M.t)}${isNow ? ' (now)' : ''}; ${st.scope === 'year' ? 'Year' : 'Day'} scope, ${caption()}, the zodiac turning ${DIR}`);
  if (st.scope === 'year') { const Y = O.year; const A = adhikaInfo(); const yr = M.day ? M.day.year : null; const ci = Y.months.findIndex((m) => m.start <= M.t && M.t < m.end); const cm = Y.months[ci];
    const ks = Y.months.filter((m) => m.kshayaFollows).map((m) => MASA[m.name]);
    L.push(`Amānta year${yr ? ` Śaka ${yr.shaka}` : ''}: ${Y.months.length} lunations, ${spanz(Y.start, Y.end, ' to ')}`);
    L.push(A && A.mg ? `Adhika ${MASA[A.m.name]}: no saṃkrānti; its closing new moon falls ${J.truncFixed(A.mg.hours, 2)} hours, ${J.truncFixed(A.mg.arcmin, 1)} minutes of the Sun's arc, before ${SIGNS[A.mg.sign].iast} saṃkrānti` : 'No adhika month');
    L.push(ks.length ? `A kṣaya month follows ${ks.join(', ')}` : 'No kṣaya month');
    if (cm) L.push(`The instant lies in ${cm.adhika ? 'Adhika ' : ''}${MASA[cm.name]}, month ${ci + 1} of ${Y.months.length}; Sun in ${deg(M.sm.sun, M.sunSign)}`);
    return L; }
  const cur = M.cur; if (!cur) { L.push('No day record contains the instant'); return L; } const e = (x) => `, until ${fdtz(x.end)}`;
  // the engine's flag for the element: the cycle's (udaya), else the day record's own kṣaya (a cycle without udaya)
  const fl = (limb, x) => { const ce = cycOf(limb, x); const k = ce && udayaOk(M.cyc[limb]) ? ce.e.kshaya : x.kshaya; const v = ce && udayaOk(M.cyc[limb]) && ce.e.vriddhi;
    return k ? ', kṣaya (no sunrise in it)' : v ? ', vṛddhi (two sunrises in it)' : ''; };
  const pct = said(M).pct; const pada = padaOf(cur.nakshatra, M.t);
  L.push(`Tithi ${tithiFull(cur.tithi.index)}, ${pct} % of its 12° elapsed${e(cur.tithi)}${fl('tithi', cur.tithi)}`);
  L.push(`Nakṣatra ${NAK[cur.nakshatra.index].iast} pāda ${pada}${e(cur.nakshatra)}${fl('nakshatra', cur.nakshatra)}`);
  L.push(`Yoga ${YOGA[cur.yoga.index]}${e(cur.yoga)}${fl('yoga', cur.yoga)}`);
  L.push(`Karaṇa ${kName(cur.karana.name)}${e(cur.karana)}${cur.karana.bhadra ? ', Bhadrā' : ''}`);
  const tx = said(M); L.push(`Moon in ${cur.sign ? `${SIGNS[cur.sign.index].iast} ${tx.moonSp}` : '—'}, ${J.truncFixed(M.sm.k * 100, 1)} % lit; Sun in ${SIGNS[M.sunSign].iast} ${tx.sunSp}; elongation ${tx.elongSp}`);
  L.push(janmaWords());
  if (TIME_KNOWN) L.push(`Lagna (the chart's) ${deg(ASC, c.lagna.sign)}`);
  const nu = noUdaya(M); const d = M.day;
  if (cur.noSun) L.push(`No sunrise at ${PLACE} on ${d.date}: no vāra, horā, kāla, choghaḍiyā or calendar by the udaya rule, and no kṣaya or vṛddhi`);
  else { // the vāra: the day from its sunrise to the next, its lord
    const v = VARA[d.vara.index][0];
    L.push(partial(d) ? `${v}, sunrise ${ftmz(d.sun.sunrise)}, lord ${d.vara.lord} (${SRN}); ${partialWords(d)} at ${PLACE}`
      : `${v}, sunrise ${spanz(d.sun.sunrise, d.sun.nextSunrise, ' to next sunrise ', ftm)}, lord ${d.vara.lord} (${SRN})`);
    L.push(kalWords(M)); const cw = chogWords(M); if (cw) L.push(cw);
    if (nu.length) L.push(`No ${nu.map((l) => LIMB[l][0]).join(', ')} kṣaya or vṛddhi: a day of the cycle has no sunrise at ${PLACE}`); }
  // this cycle's kṣaya and vṛddhi elements (the readout names those still to come), each past, now or ahead of the instant
  const nm = { tithi: (i) => `tithi ${tithiFull(i)}`, nakshatra: (i) => `nakṣatra ${NAK[i].iast}`, yoga: (i) => `yoga ${YOGA[i]}` };
  const fls = ['tithi', 'nakshatra', 'yoga'].flatMap((limb) => (udayaOk(M.cyc[limb]) ? M.cyc[limb].elements.filter((x) => x.kshaya || x.vriddhi).map((x) => `${x.kshaya ? 'kṣaya' : 'vṛddhi'} ${nm[limb](x.index)} (${x.end <= M.t ? 'past' : x.start <= M.t ? 'now' : 'ahead'})`) : []));
  if (nu.length < 3) L.push(fls.length ? `In these cycles: ${fls.join('; ')}` : 'No kṣaya or vṛddhi element in these cycles');
  // sunrises within panchanga.nearBoundarySeconds of an element's end (the engine's nearBoundary flag)
  const nbl = ['tithi', 'nakshatra', 'yoga'].flatMap((limb) => (udayaOk(M.cyc[limb]) ? M.cyc[limb].sunrises.map((k) => O.sunrises[k]).filter((x) => x.near.includes(limb)).map((x) => `the ${fdtz(x.jdUt)} sunrise near a ${LIMB[limb][0].toLowerCase()} boundary`) : []));
  if (nbl.length) L.push(`Within ${SET.nearBoundarySeconds} s of an element's end, the udaya element may flip: ${nbl.join('; ')}`);
  return L;
}
let lastLimbs = '', lastCal = '', lastHead = '', lastTop = '', lastYear = '', lastScope = '';
/** The limb list re-written in place: each row keeps its element (same limb, same place) and takes the new row's
    attributes and content, so the keyboard focus, a screen reader's place and any reference to the row survive the
    instant moving under it (Play, a step, a held key); a row whose limb changes place is replaced. */
const ROWT = document.createElement('template');
/** Morph node o into n in place: the same tag keeps its element (attributes synced, children morphed pair by pair),
    a text node takes the new text; any other difference replaces the node. A scrub that moves the companion to
    another day then changes text and attributes, not elements: no element is created, restyled from scratch or
    collected, and a focused row stays the element that has the focus. */
function morph(o, n) {
  if (o.nodeType !== n.nodeType || (o.nodeType === 1 && o.tagName !== n.tagName)) { o.replaceWith(n); return; }
  if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
  const oa = o.attributes, na = n.attributes;
  for (let i = oa.length - 1; i >= 0; i--) if (!n.hasAttribute(oa[i].name)) o.removeAttribute(oa[i].name);
  for (let i = 0; i < na.length; i++) if (o.getAttribute(na[i].name) !== na[i].value) o.setAttribute(na[i].name, na[i].value);
  morphKids(o, n);
}
function morphKids(o, n) {
  const oc = o.childNodes, nc = [...n.childNodes];
  if (oc.length !== nc.length) { o.replaceChildren(...nc); return; }
  for (let i = nc.length - 1; i >= 0; i--) morph(oc[i], nc[i]);
}
/** Write html into box by morphing (the limb rows, the kāla grid, the calendar lines, the header's top line). */
function morphHtml(box, html) { ROWT.innerHTML = html; morphKids(box, ROWT.content); }
/** The limb rows: a row keeps its element while it names the same limb (the keyboard focus stays on it). */
function patchRows(box, html) {
  ROWT.innerHTML = html; const next = [...ROWT.content.children]; const old = [...box.children];
  if (old.length !== next.length || old.some((o, i) => (o.dataset.limb || '') !== (next[i].dataset.limb || ''))) { box.replaceChildren(...next); return; }
  old.forEach((o, i) => morph(o, next[i]));
}
/** The vāra line keeps one line: the sunrise definition's name goes first (it stays in the title and the rule line). */
/* Whether a vāra's line fits depends only on the vāra and the panel width (the sunrise time is tabular): measured once
   per vāra and width (cleared on cold renders), so a day change while scrubbing lays nothing out to decide it. */
const VFIT = new Map();
function fitVara(th, fit, key) { if (!fit) return; const v = th.querySelector('.vara'); if (!v) return; let over = VFIT.get(key);
  if (over === undefined) { over = v.scrollWidth > v.clientWidth + 0.5; VFIT.set(key, over); } if (over) { const sr = v.querySelector('.srn'); if (sr) sr.remove(); } }
function companion(M) {
  const root = document.querySelector('.opan'); if (!root) return;
  /* the caches below skip a write whose markup is unchanged; a part the kit rebuilt empty (the card collapsed and the
     page reloaded: the row is laid out anew) is written whatever its cache says */
  if (root.classList.contains('yr') !== (st.scope === 'year')) root.classList.toggle('yr', st.scope === 'year'); lastScope = st.scope;
  if (!M.day || !M.cur) { root.querySelector('.limbs').innerHTML = '<div class="empty">No day record contains the instant.</div>'; return; }
  // writes only; the measurements (the header's vāra line, the limb rows' one-line budgets) are returned as one batch
  // for the caller to run after its own writes
  let fitHead = false, fitL = null;
  const dsEl = st.scope === 'day' ? root.querySelector('[data-mount="orrDay"]') : null; const dsWrite = dsEl ? dayScroll(dsEl, M, true) : null; // measured before any write
  // the kāla slot's widths are read with the day scroll's, before any write (read after the header's, they forced a
  // layout of the half-written panel on every cold render)
  const kcW = st.scope === 'day' ? kcWrite(root, M) : null;
  const hk = `${M.day.date}|${K.bus.state.instant === 'now'}`; const th = root.querySelector('.today-h');
  if (hk !== lastHead || !th.firstElementChild) { const hh = headerHtml(M); if (th.firstElementChild) morphHtml(th, hh); else th.innerHTML = hh; lastHead = hk; lastTop = th.querySelector('.top').innerHTML; fitHead = true; }
  else { const tp = headTop(M); if (tp !== lastTop) { morphHtml(th.querySelector('.top'), tp); lastTop = tp; } }
  const cl = calHtml(M); const ce = root.querySelector('.calline'); if (cl !== lastCal || !ce.firstElementChild) { if (ce.firstElementChild) morphHtml(ce, cl); else ce.innerHTML = cl; lastCal = cl; }
  // a re-written list keeps the keyboard focus on the row that had it (the instant moves under a focused row)
  const keep = (box, sel, write) => { const a = document.activeElement; const k = a && box.contains(a) ? sel(a) : null; write(); if (k) { const n = box.querySelector(k); if (n) n.focus({ preventScroll: true }); } };
  if (st.scope === 'year') { const y = yearTableHtml(M); const ym = root.querySelector('.ymonths'); if (y !== lastYear || !ym.firstElementChild) { keep(ym, (a) => (a.dataset.i ? `tr[data-i="${a.dataset.i}"]` : null), () => { ym.innerHTML = y; }); lastYear = y; } marks(); return () => fitVara(th, fitHead, `${M.day.vara ? M.day.vara.index : 'p'}|${innerWidth}`); }
  const l = limbsHtml(M); const li = root.querySelector('.limbs'); if (l !== lastLimbs || !li.querySelector('[data-limb]')) { patchRows(li, l); lastLimbs = l; fitL = li; }
  if (kcW) kcW();
  if (dsWrite) dsWrite();
  marks();
  return () => { fitVara(th, fitHead, `${M.day.vara ? M.day.vara.index : 'p'}|${innerWidth}`); if (fitL) fitLimbs(fitL); }; // the reads, after the caller's last write (render)
}
/** Day scroll (screens.js renderDayScroll): the record's day on one axis, sunrise → next sunrise (a sunrise with none
    after it: to sunrise + 24 h, the record's window, PS §15.0.3); the Day band (the daytime on the lane fill, the night
    from sunset on the night fill), hour ticks under it, the limb lanes, the kāla lanes; the instant as its 1 px line.
    Text decisions (labels, short forms, tags) are taken at the fit width (the open companion's), the drawing at the
    element's own width: a collapsed companion draws the scroll wider with the same words. */
/** The day scroll's keyed state per mount (keyedPlan): its svg and the chunks that drew it. */
const DSK = new WeakMap(); const CH = '\u0001';
function dayScroll(el, M0, defer = false) { // defer: build only (its text measured before the caller writes), return the write
  const M = M0 || st.M; if (!M || !M.day || st.scope !== 'day') return; const d = M.day; const NOWT = M.t;
  if (noSun(d)) { const key = `polar|${d.date}`; st.dsNow = null; st.dsFlags = []; if (el.dataset.key === key && el.firstChild) return null; const w0 = civil(d);
    const html = `<div class="ds-polar" role="note"><b>No sunrise at ${esc(PLACE)} on ${w0.d} ${MONTH[w0.m - 1]}</b><span>The Sun does not rise: no day from sunrise to sunrise, so no horās, kālas or choghaḍiyā. The limbs below are the elements in force through the date.</span></div>`;
    const write = () => { el.dataset.key = key; el.innerHTML = html; }; if (defer) return write; write(); return null; }
  if (M0 === undefined || !el.dataset.w) { el.dataset.w = el.clientWidth; const row = el.closest('.irow'); el.dataset.fw = Math.min(el.clientWidth, Math.round(row.clientWidth) - 570 > 0 ? Math.round(row.clientWidth) - 570 : el.clientWidth); }
  const W = +el.dataset.w, FW = +el.dataset.fw; const key = `${d.date}|${NOWT}|${W}|${FW}|${document.documentElement.dataset.theme}`; if (el.dataset.key === key && el.firstChild) return null;
  const G = 54; const sr = d.sun.sunrise, ss = d.sun.sunset, nsr = d.sun.nextSunrise; const end = nsr !== null ? nsr : d.window.end; const r1 = J.r1; const p2 = (n) => (n < 10 ? '0' + n : String(n));
  const X = (jd) => G + ((Math.max(sr, Math.min(end, jd)) - sr) / (end - sr)) * (W - G - 1);
  const XF = (jd) => G + ((Math.max(sr, Math.min(end, jd)) - sr) / (end - sr)) * (FW - G - 1); // the fit width's axis: every text decision
  let g = '<defs><pattern id="dshatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" style="stroke:var(--text-3)"/></pattern></defs>';
  // the axis: labels on y 10, the Day band 16–22 (its night half from sunset, at its exact instant), hour ticks 22–26
  const yAx = 10, yDN = 16, hDN = 6; let y = 30; const LH = 16, GAP = 4;
  /* the instant's line: DESIGN §2.3 snapStroke, always floor(X(t)) + ½ (the column holding the instant), drawn over the
     lanes. Rule 11 (now is never an edge) concerns the current segment's outline (nowAudit); every other segment keeps
     its true span (the line passes through all the lanes, so it never reads as one segment's edge). */
  const fx = Math.floor(X(NOWT)); const nx = fx + 0.5; st.dsNow = { x: nx, X: X(NOWT) };
  /* a segment's rect lies inside its true span: inset 0.5 px each side (a 1 px gap centred on each boundary), and a
     span under 2 px keeps max(0.5, w − 1) px centred in it, never spilling into its neighbour's time. Coordinates
     carry 1e-6 px, so a boundary (the gap's centre) is exact in time; data-s / data-e carry the span (audited). */
  const segBox = (q) => { const a = X(q.start), b = X(q.end), w = b - a; if (w < 0.5) return null; const ww = w >= 2 ? w - 1 : Math.max(0.5, w - 1); const x0 = a + (w - ww) / 2; return [r6(x0), r6(x0 + ww)]; };
  const spanA = (q) => ` data-s="${q.start}" data-e="${q.end}"`;
  const spanRect = (q, cls, rx, inner) => { const bx = segBox(q); return bx ? `<rect class="${cls}"${spanA(q)} x="${bx[0]}" y="${y + 0.5}" width="${r6(bx[1] - bx[0])}" height="${LH - 1}" rx="${rx}">${inner}</rect>` : ''; };
  // hour labels keep 8 px from the sunrise, sunset and instant labels (Home's Today panel drops the ones that crowd)
  /* the axis's three event labels are boxes at the fit width (their drawn places only spread at a wider drawing): the
     instant's (centred on its line, 600) always stands; the sunrise's (from the axis start) and the sunset's (centred)
     stand only 6 px clear of every label kept before them (a polar day's short daytime, or an instant just after
     sunrise: the header and the calendar lines name them). Tabular figures: every HH:MM is as wide as 00:00. */
  const tf = (x) => tw(ftm(x), '500 10px Inter'); const tn = tw('00:00', '600 10px Inter'); const nxF = Math.floor(XF(NOWT)) + 0.5; const EVG = 6;
  const apart = (a, b) => a[1] + EVG <= b[0] || b[1] + EVG <= a[0];
  const nowB = [nxF - tn / 2, nxF + tn / 2]; const srB = [G, G + tf(sr)]; const ssB = ss !== null ? [XF(ss) - tf(ss) / 2, XF(ss) + tf(ss) / 2] : null;
  const showSr = apart(srB, nowB); const showSs = !!ssB && apart(ssB, nowB) && (!showSr || apart(ssB, srB));
  const reserved = [nowB]; if (showSr) reserved.push(srB); if (showSs) reserved.push(ssB);
  /* whole wall-clock hours, exactly: H is the hour count since 1970-01-01 00:00 wall time, so the k-th tick is the
     instant of whole hour h0 + k and its label is (h0 + k) mod 24 (never read back through a truncating clock) */
  /* per offset in force over the day (a DST change inside it: each offset's whole hours, kept where that offset is the
     one in force, so 02:00 can appear twice in autumn and not at all in spring, as the wall clock does) */
  const H0 = 2440587.5; const hours = []; const offs = [...new Set(ZT.filter((z, i) => (z.from === null || z.from < end) && (i === ZT.length - 1 || ZT[i + 1].from > sr)).map((z) => z.offset))];
  for (const o of offs) { const HOFF = o / 60; const hOf = (jd) => (jd - H0) * 24 + HOFF; const jdOf = (h) => H0 + (h - HOFF) / 24;
    for (let h = Math.ceil(hOf(sr) - 1e-9); jdOf(h) < end; h++) if (offAt(jdOf(h)) === o) hours.push([jdOf(h), h]); }
  hours.sort((a, b) => a[0] - b[0]);
  for (const [jd, h] of hours) { const hh = ((h % 24) + 24) % 24; const x = Math.floor(X(jd)) + 0.5; const xF = Math.floor(XF(jd)) + 0.5;
    g += CH + `<line class="tick" x1="${x}" x2="${x}" y1="${yDN + hDN}" y2="${yDN + hDN + (hh % 3 === 0 ? 4 : 2)}" data-jd="${jd}" data-hh="${hh}"/>`;
    const hw = tw(p2(hh), '400 10px Inter') / 2; if (hh % 3 === 0 && reserved.every(([a, b]) => xF + hw < a - 8 || xF - hw > b + 8)) g += CH + `<text class="tick-t" x="${x}" y="${yAx}" text-anchor="middle" data-hh="${hh}">${p2(hh)}</text>`; }
  // the Day band: daytime sunrise → sunset on the lane fill, the night (sunset → next sunrise, or the axis end when the
  // record has none: PS §15.0.3) on the night fill; no sunset, all daytime
  const xs = ss === null ? W - 1 : r6(X(ss)); const nightT = nsr !== null ? `night: sunset ${ftm(ss)} → next sunrise ${ftm(nsr)}` : `night from sunset ${ftm(ss)}; no next sunrise at ${PLACE} (the axis ends at sunrise + 24 h, ${ftm(end)})`;
  g += CH + `<text class="lane-n" x="0" y="${yDN + 6}">Day</text><rect class="bgl" x="${G}" y="${yDN}" width="${r6(xs - G)}" height="${hDN}" rx="1"><title>${esc(`day: sunrise ${ftm(sr)} → ${ss === null ? 'no sunset' : `sunset ${ftm(ss)}`}`)}</title></rect>`;
  if (ss !== null) g += CH + `<rect class="night" x="${xs}" y="${yDN}" width="${r6(W - 1 - xs)}" height="${hDN}" rx="1" data-jd="${ss}"><title>${esc(nightT)}</title></rect>`;
  if (showSr) g += CH + `<text class="tick-t b" x="${G}" y="${yAx}">${ftm(sr)}</text>`;
  if (showSs) g += CH + `<text class="tick-t b" x="${r1(X(ss))}" y="${yAx}" text-anchor="middle">${ftm(ss)}</text>`;
  const tbox = []; const flags = [];
  const lane = (name, limb, segs) => {
    let s = `<text class="lane-n" x="0" y="${y + 11}">${name}</text><rect class="bgl" x="${G}" y="${y}" width="${W - G - 1}" height="${LH}" rx="2"/>`;
    for (const sg of segs) { const a = X(sg.start); const bx = segBox(sg); if (!bx) continue; const isCur = sg.start <= NOWT && NOWT < sg.end;
      // a segment is one target: its rect and its label share the g that carries data-limb (hover and click); data-flag
      // is the engine's kṣaya / vṛddhi for the element whether or not its tag fits
      if (sg.flag !== undefined) flags.push({ limb, index: sg.index, start: sg.start, flag: sg.flag });
      s += `<g${(() => { const c = markCls(limb, sg.index, false, 'sel', 'hv').trim(); return c ? ` class="${c}"` : ''; })()} data-limb="${limb}" data-index="${sg.index}"${sg.flag !== undefined ? ` data-flag="${sg.flag}" data-start="${sg.start}"` : ''}><title>${esc(sg.title || sg.label)}</title><rect class="seg${isCur ? ' cur' : ''}"${spanA(sg)} x="${bx[0]}" y="${y + 0.5}" width="${r6(bx[1] - bx[0])}" height="${LH - 1}" rx="2"/>`;
      const font = '500 10px Inter'; const aF = XF(sg.start), bF = XF(sg.end); const room = bF - aF - 6; const lab = [sg.label, sg.short].filter(Boolean).find((l) => tw(l, font) <= room + 0.5); // a stub too short for the short form stays unlabelled (named in its title)
      if (lab) { s += `<text class="seg-t${sg.end <= NOWT ? ' prev' : ''}" x="${r1(a + 3.5)}" y="${y + 11.5}">${esc(lab)}</text>`; tbox.push([a + 2.5, y + 2, a + 4.5 + tw(lab, font), y + LH - 2]); }
      if (lab && sg.tag) { const tgw = tw(sg.tag, '600 10px Inter') + 8; const tx = a + 3.5 + tw(lab, font) + 5;
        if (aF + 3.5 + tw(lab, font) + 5 + tgw <= bF - 3) { s += `<rect class="tag-r" x="${r1(tx) + 0.5}" y="${y + 2.5}" width="${r1(tgw)}" height="11" rx="2"/><text class="tag-t" x="${r1(tx + 4.5)}" y="${y + 11}">${sg.tag}</text>`; tbox.push([tx, y + 2, tx + tgw + 1, y + LH - 2]); } }
      s += '</g>'; }
    y += LH + GAP; return s;
  };
  const abbr = (s) => (s.length <= 5 ? s : s.slice(0, 3) + '.'); const span = (q) => `${fpan(q.start, d.date)}–${fpan(q.end, d.date)}`;
  // the flags come from the engine's cycle element that is this span (cycOf: same index and start), as on the dial
  const flagOf = (limb, e) => { const x = cycOf(limb, e); return e.kshaya ? 'kshaya' : x && x.e.vriddhi ? 'vriddhi' : ''; };
  const tagOf = (f) => (f === 'kshaya' ? 'Kṣaya' : f === 'vriddhi' ? 'Vṛddhi' : '');
  g += CH + lane('Tithi', 'tithi', d.tithi.map((t) => { const n = J.tithiName(t.index)[0]; const pk = t.paksha === 'krishna' ? 'Kṛ' : 'Śu'; const whole = t.numberInPaksha === 15; const f = flagOf('tithi', t);
    return { ...t, label: whole ? n : `${pk} ${t.numberInPaksha} ${n}`, short: whole ? (t.index === 29 ? 'Amā' : 'Pūr.') : `${pk} ${t.numberInPaksha}`, tag: tagOf(f), flag: f,
      title: `${n} · ${t.paksha === 'krishna' ? 'Kṛṣṇa' : 'Śukla'} pakṣa ${t.numberInPaksha} · ${span(t)}${f ? ` · ${f === 'kshaya' ? 'kṣaya' : 'vṛddhi'}` : ''}` }; }));
  g += CH + lane('Nakṣatra', 'nakshatra', d.nakshatra.map((n) => { const f = flagOf('nakshatra', n); return { ...n, label: NAK[n.index].iast, short: abbr(NAK[n.index].iast), tag: tagOf(f), flag: f, title: `${NAK[n.index].iast} · ${span(n)}${f ? ` · ${f === 'kshaya' ? 'kṣaya' : 'vṛddhi'}` : ''}` }; }));
  g += CH + lane('Yoga', 'yoga', d.yoga.map((q) => { const f = flagOf('yoga', q); return { ...q, label: YOGA[q.index], short: abbr(YOGA[q.index]), tag: tagOf(f), flag: f, title: `${YOGA[q.index]} · ${span(q)}${f ? ` · ${f === 'kshaya' ? 'kṣaya' : 'vṛddhi'}` : ''}` }; }));
  g += CH + lane('Karaṇa', 'karana', d.karana.map((k) => { const n = kName(k.name); return { ...k, label: n, short: abbr(n), tag: k.bhadra ? 'Bhadrā' : k.kshaya ? 'Kṣaya' : '', title: `${n}${k.bhadra ? ' (Bhadrā)' : k.kshaya ? ' (kṣaya)' : ''} · ${span(k)}` }; }));
  st.dsFlags = flags;
  let s = `<text class="lane-n" x="0" y="${y + 11}">Avoid</text><rect class="bgl" x="${G}" y="${y}" width="${W - G - 1}" height="${LH}" rx="2"/>`;
  const kw = kalWhy(d); if (kw) { const t0 = `no kālas: ${kw}`; s += `<text class="k-t prev" x="${G + 4}" y="${y + 11.5}"><title>${esc(`No kālas at ${PLACE} on this date: ${kw} (they divide the daytime, sunrise to sunset)`)}</title>${t0}</text>`; tbox.push([G + 3, y + 2, G + 5 + tw(t0, '500 10px Inter'), y + LH - 2]); }
  for (const [k, x, nm] of kw ? [] : [['Rāhu', d.rahuKalam, 'Rāhu kāla'], ['Yama', d.yamaganda, 'Yamagaṇḍa'], ['Gulika', d.gulikaKalam, 'Gulika kāla']]) { const a = X(x.start), b = X(x.end);
    s += spanRect(x, 'kal', 1.5, `<title>${nm} · ${ftm(x.start)}–${ftm(x.end)}</title>`);
    // its initials where the span holds them with 2 px each side (a polar day's minutes-long kālas: named in the
    // kāla grid and the title)
    const ini = k.slice(0, 2); const iw = tw(ini, '600 10px Inter'); const ix = (a + b) / 2 - iw / 2; if (XF(x.end) - XF(x.start) < iw + 4) continue;
    s += `<text class="k-t knock-ds" x="${r1(ix)}" y="${y + 11.5}">${ini}</text>`; tbox.push([ix - 1.5, y + 2, ix + iw + 1.5, y + LH - 2]); }
  y += LH + GAP;
  s += `<text class="lane-n" x="0" y="${y + 11}">Favour</text><rect class="bgl" x="${G}" y="${y}" width="${W - G - 1}" height="${LH}" rx="2"/>`;
  if (!d.abhijit && kw) { const t0 = `no Abhijit: ${kw}`; s += `<text class="k-t prev" x="${G + 4}" y="${y + 11.5}">${t0}</text>`; tbox.push([G + 3, y + 2, G + 5 + tw(t0, '500 10px Inter'), y + LH - 2]); }
  else if (!d.abhijit) { const t0 = 'no Abhijit on Wednesday'; s += `<text class="k-t prev" x="${G + 4}" y="${y + 11.5}"><title>${esc(ABHIJIT_NONE)}</title>${t0}</text>`; tbox.push([G + 3, y + 2, G + 5 + tw(t0, '500 10px Inter'), y + LH - 2]); }
  else { const x = d.abhijit; const b = X(x.end); s += spanRect(x, 'fav', 1.5, `<title>Abhijit · ${ftm(x.start)}–${ftm(x.end)}</title>`) + `<text class="k-t" x="${r1(b + 4)}" y="${y + 11.5}">Abhijit</text>`; tbox.push([b + 3, y + 2, b + 5 + tw('Abhijit', '500 10px Inter'), y + LH - 2]); }
  y += LH + GAP;
  g += CH + s; const yEnd = y - GAP; y = yEnd;
  // the now-line breaks round the labels it crosses (Home's grammar); a piece shorter than STUB is dropped (it would
  // read as a tick); it ends on the last lane's bottom edge
  const cuts2 = []; let y0 = yAx + 3;
  for (const bx of tbox.filter((q) => nx > q[0] && nx < q[2]).sort((p, q) => p[1] - q[1])) { if (bx[1] > y0) cuts2.push([y0, bx[1]]); y0 = Math.max(y0, bx[3]); }
  cuts2.push([y0, yEnd]); const keep = cuts2.filter(([a, b]) => b - a >= STUB);
  keep.forEach(([a, b], i) => { g += CH + `<line class="now" x1="${nx}" x2="${nx}" y1="${a}" y2="${b}"${i === keep.length - 1 ? ` data-jd="${NOWT}"` : ''}/>`; });
  g += CH + `<text class="now-t" x="${nx}" y="${yAx}" text-anchor="middle">${ftm(NOWT)}</text>`;
  Object.assign(st.dsNow, { pieces: keep.map(([a, b]) => r3(b - a)), G, W, a: sr, b: end });
  const label = `${d.date} from sunrise ${ftm(sr)} to ${nsr !== null ? `next sunrise ${ftm(nsr)}` : `sunrise + 24 h, ${ftm(end)} (no next sunrise)`}: the day and night band, tithi, nakṣatra, yoga, karaṇa and kāla lanes; the instant at ${ftm(NOWT)}`; const chunks = g.split(CH);
  const write = () => { el.dataset.key = key; const P = DSK.get(el); const sv = el.firstElementChild;
    // a motion frame keeps every lane chunk whose markup is unchanged (only the instant's line and label move)
    if (P && sv && P.svg === sv && P.W === W && P.H === y) { if (P.label !== label) { sv.setAttribute('aria-label', label); P.label = label; } const fresh = []; const next = keyedPlan(P.e, chunks, fresh); keyedParse(sv, fresh); keyedPlace(sv, next); P.e = next; return; }
    el.innerHTML = `<svg class="ds" width="${W}" height="${y}" viewBox="0 0 ${W} ${y}" role="img" aria-label="${esc(label)}">${chunks.map((x) => x + SEP).join('')}</svg>`; const nv = el.firstElementChild; DSK.set(el, { svg: nv, W, H: y, label, e: keyedOf(nv, chunks) }); };
  if (defer) return write; write(); return null;
}
K.MOUNTS.orrDay = (el) => dayScroll(el);
/** The selection / REVEAL state of a companion element, rendered into its HTML so a row drawn anew shows its state
    settled (no transition from nothing); marks() then only changes what a pointer or key changes. */
function markIdx(o) { const M = st.M; return !o || o.kind !== 'limb' ? null : o.cell !== null && o.cell !== undefined ? o.cell : M && M.cur && M.cur[o.limb] ? M.cur[o.limb].index : null; }
function markCls(limb, index, isRow, selW = 'sel', rvW = 'rv') { const fz = K.bus.state.focus, rv = K.bus.state.reveal; let c = '';
  if (fz && fz.kind === 'limb' && fz.limb === limb && ((isRow && fz.cell === null) || +index === markIdx(fz))) c += ` ${selW}`;
  if (rv && rv.kind === 'limb' && rv.limb === limb && +index === markIdx(rv)) c += ` ${rvW}`; return c; }
/** The limb list's one Tab stop (roving): the row the user last reached in it (↑ ↓, a click, focus), else the selected
    limb's row, else the first. Written into the rows' markup, so a row re-written under the focus (the instant moved)
    can take the focus back at once (companion keep()). */
const LIMB_ROWS = ['tithi', 'nakshatra', 'yoga', 'karana'];
const limbStop = () => { const fz = K.bus.state.focus; return st.limbStop || (fz && fz.kind === 'limb' && LIMB_ROWS.includes(fz.limb) ? fz.limb : 'tithi'); };
/** Selection and REVEAL marks in the companion (classes only; nothing re-renders). */
function marks() {
  const root = document.querySelector('.opan'); if (!root) return; const fz = K.bus.state.focus, rv = K.bus.state.reveal; const M = st.M;
  const idxOf = (o) => (!o || o.kind !== 'limb' ? null : o.cell !== null && o.cell !== undefined ? o.cell : M && M.cur && M.cur[o.limb] ? M.cur[o.limb].index : null);
  root.querySelectorAll('.limb.sel, .limb.rv, .calline .sel, .calline .rv').forEach((e) => { e.classList.remove('sel', 'rv'); e.removeAttribute('aria-current'); });
  root.querySelectorAll('.ds g.sel, .ds g.hv').forEach((e) => e.classList.remove('sel', 'hv'));
  // the month table: the selected row (roving tab stop: the selection, else the instant's month) and the revealed one
  const rows = [...root.querySelectorAll('.ytable tbody tr[data-i]')]; if (rows.length) { const si = fz && fz.kind === 'masa' ? fz.i : null; const ri = rv && rv.kind === 'masa' ? rv.i : null; const ci = rows.findIndex((r) => r.classList.contains('cur'));
    rows.forEach((r, k) => { r.classList.toggle('sel', k === si); r.classList.toggle('rv', k === ri); if (k === si) r.setAttribute('aria-selected', 'true'); else r.removeAttribute('aria-selected'); r.tabIndex = k === (si !== null ? si : ci >= 0 ? ci : 0) ? 0 : -1; }); }
  { const stop = limbStop(); root.querySelectorAll('.limbs [data-limb]').forEach((e) => { const v = e.dataset.limb === stop ? 0 : -1; if (e.tabIndex !== v) e.tabIndex = v; }); } // one tab stop in the list
  if (fz && fz.kind === 'limb') { const i = idxOf(fz);
    root.querySelectorAll(`.limbs [data-limb="${fz.limb}"], .calline [data-limb="${fz.limb}"]`).forEach((e) => { if (fz.cell === null || +e.dataset.index === i) { e.classList.add('sel'); e.setAttribute('aria-current', 'true'); } });
    root.querySelectorAll(`.ds g[data-limb="${fz.limb}"][data-index="${i}"]`).forEach((e) => e.classList.add('sel')); }
  if (rv && rv.kind === 'limb') { const i = idxOf(rv);
    root.querySelectorAll(`.limbs [data-limb="${rv.limb}"][data-index="${i}"], .calline [data-limb="${rv.limb}"][data-index="${i}"]`).forEach((e) => e.classList.add('rv'));
    root.querySelectorAll(`.ds g[data-limb="${rv.limb}"][data-index="${i}"]`).forEach((e) => e.classList.add('hv')); }
}
/** REVEAL on the dial for a limb (hover in the companion or on the dial): the cell's outline, 1 px inside the cell and
    under the now outline, in --accent-line. One REVEAL grammar (§1.6): it fades in over dur-fast (ease-enter) when its
    target changes and out over dur-quick (ease-exit) when it leaves; a render in between re-inserts it at the same
    point of its fade (animation-delay), never restarting it. */
function revealD(limb, i) {
  const M = st.M; if (!st.F || !M || !M.sm) return '';
  if (limb === 'masa') { const q = (ysp().arcs[i] || []).map((p) => st.F.sky.pt(p.lon, p.r)); return q.length ? `M${q.map((p) => `${r3(p[0])} ${r3(p[1])}`).join('L')}` : ''; } // along the lunation's run
  const { sky, sun } = st.F; const sm = M.sm;
  const w = { sign: [sky, 30, 0, R.s, R.b], nakshatra: [sky, NAK_W, 0, R.n, R.s], yoga: [sky, YOGA_W, 0, R.yi, R.yo], tithi: [sun, 12, sm.sun, R.ti, R.to], karana: [sun, 6, sm.sun, R.ki, R.ko] }[limb]; if (!w) return '';
  return (limb === 'yoga' ? [i, i + 27] : [i]).map((j) => { const rIn = w[3] + 1, rOut = w[4] - 1; const ins = 1 / ((rIn + rOut) / 2) / RAD;
    return K.sectorPath(w[0], w[2] + j * w[1] + ins, w[2] + (j + 1) * w[1] - ins, rIn, rOut); }).join('');
}
function dialReveal() {
  const svg = body() && body().querySelector('svg.inst:not(.sc-ghost)'); if (!svg) return; svg.querySelectorAll('.rv-o').forEach((e) => e.remove());
  const rv = K.bus.state.reveal; const M = st.M; const now = performance.now();
  let key = null, limb = null, i = null;
  if (rv && rv.kind === 'limb' && st.scope === 'day' && st.F && M && M.cur) { i = rv.cell !== null && rv.cell !== undefined && !Number.isNaN(rv.cell) ? rv.cell : M.cur[rv.limb] ? M.cur[rv.limb].index : null; if (i !== null) { limb = rv.limb; key = `${limb}:${i}`; } }
  else if (rv && rv.kind === 'masa' && st.scope === 'year' && st.F) { limb = 'masa'; i = rv.i; key = `masa:${i}`; }
  svg.querySelectorAll('text.rv').forEach((e) => e.classList.remove('rv')); if (limb === 'masa') svg.querySelectorAll(`text[data-i="${i}"], text[data-i2="${i}"]`).forEach((e) => e.classList.add('rv'));
  if (key !== st.rvKey) { if (st.rvKey) st.rvOut = { limb: st.rvLimb, i: st.rvI, at: now }; st.rvKey = key; st.rvLimb = limb; st.rvI = i; st.rvAt = now; }
  // Day: 1 px inside the cell, under the now outline; Year: along the run, under the ink (the line layer)
  const top = svg.querySelector(st.scope === 'year' ? '.l-line' : '.l-top'); if (!top) return; const anchor = top.querySelector('.cur-c'); const put = (h) => (anchor ? anchor.insertAdjacentHTML('beforebegin', h) : top.insertAdjacentHTML('beforeend', h));
  const yc = st.scope === 'year' ? ' yr' : '';
  const qo = motionMs('REVEAL_OUT'), qi = motionMs('REVEAL_IN');
  if (st.rvOut && now - st.rvOut.at < qo && (st.rvOut.limb === 'masa') === (st.scope === 'year')) { const d = revealD(st.rvOut.limb, st.rvOut.i); if (d) put(`<path class="rv-o${yc} out" data-k="reveal" style="animation-delay:-${Math.round(now - st.rvOut.at)}ms" d="${d}"/>`); }
  else st.rvOut = null;
  if (key) { const d = revealD(limb, i); const el = now - st.rvAt; if (d) put(`<path class="rv-o${yc}${el < qi ? ' in' : ''}" data-k="reveal"${el < qi ? ` style="animation-delay:-${Math.round(el)}ms"` : ''} d="${d}"/>`); }
  if (st.rvOut) { clearTimeout(st.rvOutT); st.rvOutT = setTimeout(() => { if (st.rvOut && performance.now() - st.rvOut.at >= qo) { st.rvOut = null; const o = body() && body().querySelector('.rv-o.out'); if (o) o.remove(); } }, qo + 10); }
}

/* ---------------------------------------------------------------------------------------------
   Inspector for a limb focus (the kit's inspector handles graha / bhāva / period)
   --------------------------------------------------------------------------------------------- */
/** The inspector for a month (Year scope): its span, its saṃkrāntis, and the rule that names it (panchanga §12.2). */
function masaInspectorHtml(M, i) {
  const Y = O.year; const m = Y.months[i]; if (!m) return K.inspector.html(c, null); const A = adhikaInfo();
  const sk = Y.sankrantis.filter((x) => x.jdUt > m.start && x.jdUt <= m.end); const isCur = m.start <= M.t && M.t < m.end;
  const dt = (jd) => `<span class="nw">${J.num(`${fdate(jd)} ${ftm(jd)}`)}</span><span class="t3">${znAt(jd)}</span>`; const kv = [];
  kv.push(['Opens', `${dt(m.start)} <span class="t3 nw">new moon</span>`]); kv.push(['Closes', `${dt(m.end)} <span class="t3 nw">new moon</span>`]);
  { const t = Math.floor((m.end - m.start) * 1440 + 1e-9); kv.push(['Length', J.num(`${Math.floor(t / 1440)}d ${J.fHM(t % 1440)}`)]); } // a lunation: days, hours, minutes (truncated)
  kv.push(['Saṃkrānti', sk.length ? sk.map((x) => `${sa(SIGNS[x.sign].iast)} <span class="nw">${J.num(`${fdate(x.jdUt)} ${ftm(x.jdUt)}`)}</span>`).join('<span class="t3"> · </span>') : '<span class="t3 solo">none in it</span>']);
  if (m.adhika && A && A.mg) kv.push(['Margin', `<span class="nw">${J.num(`${J.truncFixed(A.mg.hours, 2)} h`)}</span><span class="t3 nw">${J.num(`${J.truncFixed(A.mg.arcmin, 1)}′ before ${SIGNS[A.mg.sign].iast}`)}</span>`]);
  if (isCur) kv.push(['Instant', '<span class="t3 solo">in this month</span>']);
  const n = sk.length; const word = m.adhika ? 'adhika' : m.kshayaFollows ? 'kṣaya follows' : 'nija'; const agree = (n === 0) === !!m.adhika && (n === 2) === !!m.kshayaFollows;
  const why = `<div class="why-step"><span class="n">1</span><div><div class="q">Saṃkrāntis between its new moons</div><div class="eq">${n}<span class="op">→</span><span class="res">${n === 0 ? sa('adhika') : n === 2 ? `${sa('kṣaya')} follows` : sa('nija')}</span></div></div></div>
    <div class="why-step"><span class="n">2</span><div><div class="q">An ${sa('amānta')} month takes the name of the sign the Sun enters in it</div><div class="eq">engine: ${sa(word)}<span class="op">${J.ico(agree ? 'check' : 'x', 's10')}</span></div></div></div>`;
  return `<aside class="inspector" aria-label="Inspector">${J.insHead('Māsa')}<div class="ins-body">
    <div class="ins-sec"><div class="hero"><div><div class="nm"><span lang="sa-Latn">${esc(`${m.adhika ? 'Adhika ' : ''}${MASA[m.name]}`)}</span></div><div class="pos">${sa(`Month ${i + 1} of ${Y.months.length} · amānta`)}</div><div class="pos-sub">${J.num(`new moon to new moon · ${m.adhika ? 'no saṃkrānti' : `${n} saṃkrānti`}`)}</div></div></div></div>
    <div class="ins-sec"><dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>
    ${K.inspector.section(`<span>${sa('Adhika')} rule</span>`, 'panchanga §12.2', `<div class="why">${why}</div>`)}</div></aside>`;
}
function inspectorHtml(M, fz) {
  if (fz && fz.kind === 'masa' && M) return masaInspectorHtml(M, fz.i);
  if (!fz || fz.kind !== 'limb' || !M || !M.cur) return K.inspector.html(c, null);
  const lm = fz.limb; const cur = M.cur[lm]; const i = fz.cell !== null && fz.cell !== undefined ? fz.cell : cur ? cur.index : 0; const isCur = cur && cur.index === i;
  const sm = M.sm; let name, dv, pos, sub; const kv = []; let why = '';
  const spanKv = (e) => { if (!e) return; kv.push(['Starts', `${J.num(fdt(e.start))}<span class="t3">${znAt(e.start)}</span>`]); kv.push(['Ends', `${J.num(fdt(e.end))}<span class="t3">${znAt(e.end)}</span>`]); kv.push(['Length', J.num(J.fHM((e.end - e.start) * 1440))]); };
  const udaya = (limb, ce) => { if (!ce) return;
    if (!udayaOk(M.cyc[limb])) { kv.push(['Status', `no ${sa('udaya')}<br><span class="t3 nw solo">a day of its cycle</span><br><span class="t3 nw solo">has no sunrise at ${esc(PLACE)}</span>`]); return; }
    const srs = M.cyc[limb].sunrises.map((k) => O.sunrises[k]).filter((x) => x.udaya[limb] === i);
    const dates = srs.map((x) => `${fdate(x.jdUt)} ${ftm(x.jdUt)}`); // ISO, as every date on the page
    // each date keeps its line; two (a vṛddhi) wrap between them, the second under the count
    kv.push(['Sunrises', `${J.num(srs.length)}${dates.map((d, k) => `${k ? ' ' : ''}<span class="t3 nw${k ? ' solo' : ''}">${k ? '' : '· '}${J.num(d)}${k < dates.length - 1 ? ',' : ''}</span>`).join('')}`]);
    kv.push(['Status', ce.kshaya ? `<b>${sa('Kṣaya')}</b><span class="t3">no day begins in it</span>` : ce.vriddhi ? `<b>${sa('Vṛddhi')}</b><span class="t3">two days begin in it</span>` : 'one sunrise']);
    const ticks = srs.length; const word = ce.kshaya ? 'Kṣaya' : ce.vriddhi ? 'Vṛddhi' : 'one sunrise'; const agree = (ticks === 0) === !!ce.kshaya && (ticks === 2) === !!ce.vriddhi;
    why = `<div class="why-step"><span class="n">1</span><div><div class="q">Sunrises inside the element</div><div class="eq">${J.num(String(ticks))}<span class="op">→</span><span class="res">${ticks === 0 ? sa('kṣaya') : ticks === 2 ? `${sa('vṛddhi')} (two days)` : `the ${sa('udaya')} element of ${J.num(srs[0].date)}`}</span></div></div></div>
      <div class="why-step"><span class="n">2</span><div><div class="q">A civil day takes the element current at its sunrise (${sa('udaya')} rule)</div><div class="eq">engine flag: ${ce.kshaya || ce.vriddhi ? sa(word) : word}<span class="op">${J.ico(agree ? 'check' : 'x', 's10')}</span></div></div></div>`; };
  if (lm === 'tithi') { const tn = J.tithiName(i); name = tithiFull(i); dv = tn[1]; pos = `Tithi ${i + 1} of 30`; sub = `elongation ${12 * i}°–${12 * i + 12}° on the Sun-locked bezel`;
    if (isCur) { const tx = said(M); kv.push(['Elapsed', `${J.num(`${tx.pct} % of 12°`)}<span class="t3 nw">elongation ${tx.elong}</span>`]); }
    const ce = cycEl(M, 'tithi', i); spanKv(ce); udaya('tithi', ce); kv.push(['Lunation', `${J.num(fdate(M.cyc.tithi.start))}<span class="t3 arr">→</span>${J.num(fdate(M.cyc.tithi.end))}`]); }
  else if (lm === 'nakshatra') { name = NAK[i].iast; dv = NAK[i].deva; pos = `Nakṣatra ${i + 1} of 27`; sub = `λ ${K.fmt.span('nak', i)} sidereal${isJanma(i) ? (JAN.undetermined ? ' · a janma candidate' : ' · janma (chart basis)') : ''}`;
    const ce = cycEl(M, 'nakshatra', i); spanKv(ce); udaya('nakshatra', ce); }
  else if (lm === 'yoga') { name = YOGA[i]; dv = YOGA_DEVA[i]; pos = `Yoga ${i + 1} of 27${AVOID_YOGA.includes(i) ? ' · avoided' : ''}`; sub = `½(Sun + Moon) ${K.fmt.bound(i * YOGA_SEC)}–${K.fmt.bound((i + 1) * YOGA_SEC)} and +180°`;
    const ce = cycEl(M, 'yoga', i); spanKv(ce); udaya('yoga', ce); }
  else if (lm === 'karana') { const nm = O.karana.names[i]; const kn = KAR[nm] || [nm, '']; name = kn[0]; dv = kn[1]; pos = `Karaṇa cell ${i + 1} of 60${O.karana.bhadra[i] ? ' · Bhadrā' : ''}`; sub = `elongation ${6 * i}°–${6 * i + 6}° · ${O.karana.fixed[i] ? 'fixed' : 'movable'} karaṇa`;
    // the fixed order on its own line (one value per row: it never wraps); the cells it names on the next
    spanKv(karanaSpan(M, i)); kv.push(['Name rule', `<span class="nw" title="${esc(`panchanga.karana.fixedOrder = ${SET.karanaFixedOrder}: the fixed karaṇas of cells 58–60 in the engine's order (PA4)`)}">${sa(KO.join(' · '))}</span>`]);
    kv.push(['Fixed cells', `${J.num('58–60')}<span class="t3"> and </span><span class="nw">${J.num('1')}<span class="t3"> (${sa('Kiṃstughna')})</span></span>`]); }
  else { name = SIGNS[i].iast; dv = SIGNS[i].deva; pos = `${SIGNS[i].en}`; sub = `λ ${30 * i}°–${30 * i + 30}°`;
    // each date-time is one unbreakable span: the arrow is the only break point
    const dt = (jd) => `<span class="nw">${J.num(`${fdate(jd)} ${ftm(jd)}`)}</span>`; const span2 = (a, b) => `<span class="t3">${dt(a)}<span class="arr">→</span>${dt(b)}</span>`;
    kv.push(['Moon', isCur ? `here ${span2(cur.start, cur.end)}` : `<span class="t3 solo">elsewhere</span>`]);
    // the Sun's sign span: saṃkrānti to saṃkrānti (engine instants, PA3)
    const sk = O.year.sankrantis; const s0 = sk.filter((x) => x.jdUt <= M.t).pop(), s1 = sk.find((x) => x.jdUt > M.t);
    kv.push(['Sun', M.sunSign === i ? `here ${s0 && s1 ? span2(s0.jdUt, s1.jdUt) : ''}` : '<span class="t3 solo">elsewhere</span>']); }
  return `<aside class="inspector" aria-label="Inspector">${J.insHead(LIMB[lm][0])}<div class="ins-body">
    <div class="ins-sec"><div class="hero"><div><div class="nm"><span lang="sa-Latn">${esc(name)}</span>${dv ? deva(dv) : ''}</div><div class="pos">${sa(pos)}</div><div class="pos-sub">${J.num(sub)}</div></div></div>
      ${(() => { const N = RING_N[lm]; const p = (i - 1 + N) % N, q = (i + 1) % N; // the ring's cells one at a time (24 px targets; ⌥ ← → on the dial)
        return `<div class="cellstep" role="group" aria-label="${esc(`${LIMB[lm][0]} cells`)}"><button class="ctl" data-cell-step="-1" title="${esc(`Previous ${LIMB[lm][0].toLowerCase()} cell (⌥←)`)}" aria-label="${esc(`Previous ${LIMB[lm][0].toLowerCase()} cell: ${cellName(lm, p)}`)}"><span class="arr">←</span>${sa(cellName(lm, p))}</button><button class="ctl" data-cell-step="1" title="${esc(`Next ${LIMB[lm][0].toLowerCase()} cell (⌥→)`)}" aria-label="${esc(`Next ${LIMB[lm][0].toLowerCase()} cell: ${cellName(lm, q)}`)}">${sa(cellName(lm, q))}<span class="arr">→</span></button></div>`; })()}</div>
    <div class="ins-sec"><dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>
    ${why ? K.inspector.section(`<span>${sa('Udaya')} rule</span>`, 'panchanga §9.3', `<div class="why">${why}</div>`) : ''}</div></aside>`;
}
function drawInspector() { const el = document.querySelector('[data-mount="inspector"]'); if (el) el.innerHTML = inspectorHtml(st.M, K.bus.state.focus); }

/* ---------------------------------------------------------------------------------------------
   Motion: MORPH (Sky ⇄ Sun, Meṣa top ⇄ Lagna east), SCRUB (keys, held keys, drag, play)
   --------------------------------------------------------------------------------------------- */
/** The MORPH's last frame: the cold target, drawn without the audit (it runs after the frame, scheduleAudit); a
    frozen ?frame= strip audits in the frame. */
function landMorph() { const mo = st.morph; st.labTarget = null; if (mo && mo.yp1) st.yp = mo.yp1; st.morph = null; if (K.motion.frame !== null) render({ audit: true }); else { render(); scheduleAudit(); } motionEnd(); }
/** A MORPH to (view, orient) from the frame drawn now: the user's (morphTo) and the perf hook's (window.__perf.morph)
    one path. Day: every frame places its labels (drawDay); Year: the labels fly from the drawn placement to the
    target's fresh one (yearFlight), placed once here (prewarm has usually placed it already). */
function morphStart(view, orient) {
  const M = st.M || model(tView()); const from = st.phi !== null ? st.phi : phiTarget(st.view, st.orient, M.sm.sun);
  const mo = { from, view, orient, v: 0 };
  if (st.g && M.sm && st.scope === 'year') { const F1 = frames(st.g, phiTarget(view, orient, M.sm.sun), M.sm.sun); mo.yp0 = st.yDrawn || st.yp || null; mo.yp1 = freshPack(F1.sky, st.g); }
  return mo;
}
function morphTo(view, orient) {
  const mo = morphStart(view, orient); st.view = view; st.orient = orient; syncControls(); st.morph = mo;
  K.motion.run(`${ID}:morph`, 'MORPH', 0, 1, (v) => { if (st.morph !== mo) return; if (v >= 1) landMorph(); else { mo.v = v; render({ audit: K.motion.frame !== null }); } },
    () => { if (st.morph === mo) st.morph = null; });
}
function syncControls() {
  const set = (label, val) => document.querySelectorAll(`[aria-label="${label}"] button`).forEach((b) => { const on = b.dataset.v === val; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  set('Frame', st.view); set('Scope', st.scope); set('Wheel orientation', st.orient); set('Kāla or choghaḍiyā', st.kc);
  const og = document.querySelector('[aria-label="Wheel orientation"]'); if (og) { const off = st.view === 'sun'; og.setAttribute('aria-disabled', String(off)); og.title = off ? 'Sun at top: the wheel orientation applies to the Sky frame' : ''; }
  const cap = document.querySelector(`[data-inst="${ID}"] .ic-h .h-note`); if (cap) cap.textContent = caption();
}
function setInstant(t, src) { K.bus.setInstant(clampT(t), src); }
function step(days, src = 'key') { setInstant(tView() + days, src); }
/** [ / ]: land 1 s after the new moon (the generator's one instant for the cycle start and every day record's tithi 0
    start), so the readout's elongation is already past 0°. */
const NM_LAND = O.newMoons.map((nm) => nm + SEC);
function newMoon(dir) {
  const t = tView(); const target = dir > 0 ? NM_LAND.find((x) => x > t + 1e-7) : NM_LAND.filter((x) => x < t - 1e-7).pop();
  if (target === undefined || target > Whi) { announce(dir > 0 ? 'No later new moon in the data window' : 'No earlier new moon in the data window'); return; }
  const M = model(target); if (!(M.cur && M.cur.tithi && M.cur.tithi.index === 0 && M.cyc.tithi && M.cyc.tithi.start <= target && M.sm && M.sm.elong < 12)) K.util.err(`new moon landing ${fdt(target)}: tithi ${M.cur && M.cur.tithi ? M.cur.tithi.index : '—'}, E ${M.sm ? r3(M.sm.elong) : '—'}`);
  setInstant(target, 'key'); announce(`New moon ${fdtz(target)}: ${tithiFull(0)} begins`);
}
/** The end of a motion in the Year: the placement made in motion is re-placed at rest (yearPack's upgrade), so a callout
    left in a narrower form widens where it can. */
function settleYear() { if (st.scope === 'year' && st.yp && st.yp.live && !st.morph) render(); }
function togglePlay() {
  if (st.play) { cancelAnimationFrame(st.play.raf); clearInterval(st.play.iv); st.play = null; settleYear(); rest(); dialA11y(body(), st.M); speak(st.M); audit(); drawInspector(); syncPlay(); speakPaused('Paused'); return; }
  st.play = { last: null, raf: 0, iv: 0 }; syncPlay(); announce('Playing, 1 day per second');
  // R18: under reduced motion Play advances in whole-day steps once per second (no continuous sweep)
  if (K.motion.reduced()) { st.play.iv = setInterval(() => { if (!st.play) return; const t = Math.min(Whi, tView() + 1); setInstant(t, 'play');
    if (t >= Whi) { clearInterval(st.play.iv); st.play = null; syncPlay(); settleYear(); rest(); dialA11y(body(), st.M); speak(st.M); audit(); drawInspector(); speakPaused('Paused at the end of the data window'); } }, 1000); return; }
  const loop = (ts) => { if (!st.play) return; if (st.play.last !== null) { const t = tView() + (ts - st.play.last) / 86400 / 1000 * 86400; setInstant(t, 'play'); if (t >= Whi) { st.play = null; syncPlay(); settleYear(); rest(); dialA11y(body(), st.M); speak(st.M); audit(); drawInspector(); speakPaused('Paused at the end of the data window'); return; } }
    st.play.last = ts; st.play.raf = requestAnimationFrame(loop); };
  st.play.raf = requestAnimationFrame(loop);
}
function syncPlay() { const b = document.querySelector('.orr-play'); if (b) { b.setAttribute('aria-pressed', String(!!st.play)); b.querySelector('.lbl').textContent = st.play ? 'Pause' : 'Play'; } }
/** A held ←/→: after the first discrete step, the instant runs with held time at ≤ 1 day per second (⇧) or 6 h per
    second, until the key is released (§1.6: scrubbing plays at most 1 day per second). */
function holdStart(dir, shift) {
  if (st.hold) return; const rate = (shift ? 1 : 0.25) * dir; st.hold = { last: null, raf: 0 };
  const loop = (ts) => { if (!st.hold) return; if (st.hold.last !== null) setInstant(tView() + (rate * (ts - st.hold.last)) / 1000, 'hold'); st.hold.last = ts; st.hold.raf = requestAnimationFrame(loop); };
  st.hold.raf = requestAnimationFrame(loop);
}
function holdEnd() { if (!st.hold) return; cancelAnimationFrame(st.hold.raf); st.hold = null; settleYear(); rest(); dialA11y(body(), st.M); speak(st.M); scheduleAudit(); drawInspector(); speakChanges(true); }
/** The polite live region, written in the step that caused it (no timer: once a step lands nothing in the page
    changes, T-REDUCED); a repeated key rewrites it each step and a screen reader speaks the latest. */
function announce(msg) { const el = document.getElementById('orr-live'); if (el && el.textContent !== msg) el.textContent = msg; }
/** Pause: where the instant landed, and what changed since the last spoken state (st.spoken is brought up to date). */
function speakPaused(word) {
  const M = st.M; if (!M || !M.cur) { announce(word); return; } const was = st.spoken; speakChanges(false, true); const ch = st.lastSpoken || '';
  announce(`${word} at ${fdtz(M.t)}${ch ? `; ${ch}` : ''}`); if (!was) st.lastSpoken = '';
}
/** After a step: speak only the elements that changed (and a new Hindu day), debounced. */
function speakChanges(force, quiet = false) {
  const M = st.M; if (!M || !M.cur) return; const cur = M.cur; st.lastSpoken = '';
  const now = { tithi: cur.tithi && cur.tithi.index, nakshatra: cur.nakshatra && cur.nakshatra.index, yoga: cur.yoga && cur.yoga.index, karana: cur.karana && cur.karana.index, date: M.day && M.day.date };
  const was = st.spoken; st.spoken = now; if (!was) return; const out = [];
  if (now.date !== was.date) out.push(`Hindu day ${now.date}`);
  if (now.tithi !== was.tithi) out.push(`tithi now ${tithiFull(now.tithi)}`); if (now.nakshatra !== was.nakshatra) out.push(`nakṣatra now ${NAK[now.nakshatra].iast}`);
  if (now.yoga !== was.yoga) out.push(`yoga now ${YOGA[now.yoga]}`); if (now.karana !== was.karana) out.push(`karaṇa now ${kName(cur.karana.name)}`);
  st.lastSpoken = out.join('; '); if (quiet) return;
  if (out.length) announce(out.join('; ')); else if (force) announce(fdtz(M.t));
}
/** Name, span and status of a ring cell (the selected one, else the current one): what a click or Enter announces. */
function masaWords(i) { const Y = O.year; const m = Y.months[i]; if (!m) return null; const A = adhikaInfo(); const n = Y.sankrantis.filter((x) => x.jdUt > m.start && x.jdUt <= m.end).length;
  return `Māsa: ${m.adhika ? 'Adhika ' : ''}${MASA[m.name]}, month ${i + 1} of ${Y.months.length}, ${spanz(m.start, m.end, ' to ')}, ${m.adhika && A && A.mg ? `no saṃkrānti: its closing new moon falls ${J.truncFixed(A.mg.hours, 2)} hours before ${SIGNS[A.mg.sign].iast} saṃkrānti` : `${n} saṃkrānti`}${m.kshayaFollows ? ', a kṣaya month follows' : ''}`; }
function cellWords(fz) {
  if (fz && fz.kind === 'masa') return masaWords(fz.i);
  const M = st.M; if (!fz || fz.kind !== 'limb' || !M || !M.cur) return null; const cur = M.cur[fz.limb]; const i = fz.cell !== null && fz.cell !== undefined ? fz.cell : cur ? cur.index : null; if (i === null) return null;
  const status = (ce) => (!ce ? '' : ce.kshaya ? ', kṣaya: no sunrise' : ce.vriddhi ? ', vṛddhi: two sunrises' : ', one sunrise');
  const span = (e) => (e ? `, ${spanz(e.start, e.end, ' to ')}` : '');
  if (fz.limb === 'tithi') { const ce = cycEl(M, 'tithi', i); return `Tithi: ${tithiFull(i)}${span(ce)}${status(ce)}`; }
  if (fz.limb === 'nakshatra') { const ce = cycEl(M, 'nakshatra', i); return `Nakṣatra: ${NAK[i].iast}${span(ce)}${status(ce)}`; }
  if (fz.limb === 'yoga') { const ce = cycEl(M, 'yoga', i); return `Yoga: ${YOGA[i]}${span(ce)}${status(ce)}`; }
  if (fz.limb === 'karana') return `Karaṇa: ${kName(O.karana.names[i])}${span(karanaSpan(M, i))}`;
  return `Rāśi: ${SIGNS[i].iast}${cur && cur.index === i ? `, the Moon's sign${span(cur)}` : ''}${M.sunSign === i ? ', the Sun is here' : ''}`;
}
const announceCell = () => { const w = cellWords(K.bus.state.focus); if (w) announce(w); };
const RING_N = { sign: 12, nakshatra: 27, yoga: 27, tithi: 30, karana: 60 };
/** The selected ring's cell i of the instant (or of the selection), and the one dir steps from it (mod the ring). */
function cellOf(fz) { const limb = fz && fz.kind === 'limb' ? fz.limb : 'tithi'; const i0 = markIdx(fz && fz.kind === 'limb' ? fz : { kind: 'limb', limb, cell: null }); return { limb, i0 }; }
/** ⌥← / ⌥→ and the inspector's cell buttons: select the previous / next cell of the selected ring (no REVEAL: the
    selection is the mark). */
function stepCell(dir) { const { limb, i0 } = cellOf(K.bus.state.focus); if (i0 === null) return; const N = RING_N[limb]; K.bus.select({ kind: 'limb', limb, cell: (i0 + dir + N) % N }, 'key'); announceCell(); }
/** A cell's name for the inspector's step buttons. */
const cellName = (limb, i) => (limb === 'tithi' ? tithiFull(i) : limb === 'nakshatra' ? NAK[i].iast : limb === 'yoga' ? YOGA[i] : limb === 'karana' ? kName(O.karana.names[i]) : SIGNS[i].iast);
/** Pointer → ring and cell by inverting the drawn frames (geometry only). */
function cellAt(clientX, clientY) {
  const svg = body() && body().querySelector('svg.inst:not(.sc-ghost)'); if (!svg || !st.F || !st.M) return null; const b = svg.getBoundingClientRect();
  const x = clientX - b.left, y = clientY - b.top; const g = st.g;
  if (st.scope === 'year') { // a month label (its box, 2 px round) or the nearest lunation run within 8 px
    for (const q of st.yShown || []) if (x >= q.box[0] - 2 && x <= q.box[2] + 2 && y >= q.box[1] - 2 && y <= q.box[3] + 2) return { kind: 'masa', i: q.i };
    const G = yearGeom(st.F.sky, g); let best = null, bd = 8; for (const k of nearSegs(G, [x - 8, y - 8, x + 8, y + 8])) { const d = dPtSeg([x, y], G.all[k]); if (d < bd) { bd = d; best = G.own[k]; } }
    return best === null ? null : { kind: 'masa', i: best }; } const r = Math.hypot(x - g.cx, y - g.cy); const th = Math.atan2(y - g.cy, x - g.cx) / RAD;
  const lonOf = (f) => mod360(SENSE * (th - f.theta(0))); const eOf = () => mod360(SENSE * (th - st.F.sky.theta(st.M.sm.sun)));
  if (r >= R.s && r <= R.b) return { kind: 'limb', limb: 'sign', cell: Math.floor(lonOf(st.F.sky) / 30) % 12 };
  if (r >= R.n && r < R.s) return { kind: 'limb', limb: 'nakshatra', cell: Math.floor(lonOf(st.F.sky) / NAK_W) % 27 };
  // yoga and karaṇa cells are under 24 px (6°40′ × 16 px, 6° × 15 px): hover REVEALs them and a click does nothing;
  // the limb list selects the ring and the inspector's 24 px buttons (⌥ ← → on the dial) step its cells (WCAG 2.5.8)
  if (r >= R.yi && r <= R.yo) return { kind: 'limb', limb: 'yoga', cell: Math.floor(lonOf(st.F.sky) / YOGA_W) % 27, small: true };
  if (r >= R.ti && r <= R.to) return { kind: 'limb', limb: 'tithi', cell: Math.floor(eOf() / 12) % 30 };
  if (r >= R.ki && r < R.ko) return { kind: 'limb', limb: 'karana', cell: Math.floor(eOf() / 6) % 60, small: true };
  return null;
}
/** Drag the Moon: Newton on the engine series (λ☾ in the sky frame, E in the Sun frame), from the current instant. */
function dragTo(clientX, clientY) {
  const svg = body().querySelector('svg.inst:not(.sc-ghost)'); const b = svg.getBoundingClientRect(); const g = st.g;
  const thp = Math.atan2(clientY - b.top - g.cy, clientX - b.left - g.cx) / RAD; let t = tView();
  for (let k = 0; k < 12; k++) { const s = skyAt(t); if (!s) break; const phi = st.view === 'sun' ? phiTarget('sun', st.orient, s.sun) : st.phi;
    const th = st.view === 'sun' ? -90 + SENSE * s.elong : phi + SENSE * s.moon; const rate = st.view === 'sun' ? s.elongRate : s.moonRate;
    const e = sdiff(th, thp); if (Math.abs(e) < 1e-6) break; t = clampT(t - e / (SENSE * rate)); }
  K.motion.scrub(`${ID}:drag`, () => setInstant(t, 'drag'));
}

/* ---------------------------------------------------------------------------------------------
   Wiring: the kit links selection (inspector); the page adds limb focus, REVEAL, keys, drag, play and controls
   --------------------------------------------------------------------------------------------- */
function wire(root) {
  K.companion.link(root, c, () => { render(); scheduleAudit(); });
  K.bus.on((type) => {
    if (type === 'focus') { drawInspector(); marks(); }
    else if (type === 'reveal') { marks(); dialReveal(); }
    else if (type === 'instant') {
      const live = !!window.__perfRun || !!st.play || !!st.drag || !!st.hold;
      K.motion.scrub(`${ID}:scrub`, () => render({ force: !!window.__perfRun })); if (!live) { drawInspector(); scheduleAudit(); speakChanges(); }
    }
  });
  const mount = body(); mount.classList.add('orr-b'); mount.tabIndex = 0; mount.setAttribute('role', 'group'); mountA11y();
  // the kit's root handler clears any reveal that is not a graha: events the page handles stop here
  mount.addEventListener('pointerover', (e) => e.stopPropagation());
  mount.addEventListener('pointermove', (e) => {
    if (st.dragPending && !st.drag && Math.hypot(e.clientX - st.dragPending.x, e.clientY - st.dragPending.y) >= 3) { st.drag = true; mount.classList.add('dragging'); if (st.play) togglePlay(); }
    if (st.drag) { dragTo(e.clientX, e.clientY); return; } const f = cellAt(e.clientX, e.clientY); mount.classList.toggle('on-cell', !!f && !f.small); K.bus.reveal(f && (f.kind === 'masa' ? f : { kind: f.kind, limb: f.limb, cell: f.cell }), 'hover'); });
  mount.addEventListener('pointerleave', () => { if (!st.drag) K.bus.reveal(null, 'hover'); });
  mount.addEventListener('pointerdown', (e) => { if (!e.target.closest('[data-hit="moon"]')) return; e.preventDefault(); st.dragPending = { x: e.clientX, y: e.clientY }; mount.setPointerCapture(e.pointerId); });
  const endDrag = () => { const was = st.drag; st.dragPending = null; if (!was) return; st.drag = false; st.dragEndAt = performance.now(); mount.classList.remove('dragging'); settleYear(); rest(); dialA11y(body(), st.M); speak(st.M); scheduleAudit(); drawInspector(); speakChanges(true); };
  mount.addEventListener('pointerup', endDrag); mount.addEventListener('pointercancel', endDrag);
  // a press on the Moon hand that never moved 3 px is a click: it selects the cell under it; the click that ends a drag
  // does not
  mount.addEventListener('click', (e) => { if (st.dragEndAt && performance.now() - st.dragEndAt < 400) return; const f = cellAt(e.clientX, e.clientY); if (!f || f.small) return; // yoga / karaṇa cells: hover only
    K.bus.select(f.kind === 'masa' ? f : { kind: 'limb', limb: f.limb, cell: f.cell }, 'click'); announceCell(); });
  const comp = root.querySelector('.opan');
  const rowObj = (r) => (r.matches('tr') ? { kind: 'masa', i: +r.dataset.i } : { kind: 'limb', limb: r.dataset.limb, cell: r.tagName.toLowerCase() === 'g' ? +r.dataset.index : null });
  comp.addEventListener('keydown', (e) => { // the limb list and the month table: one tab stop each, ↑ ↓ move (REVEAL), Enter / Space select
    const row = e.target.closest && e.target.closest('.limbs > [data-limb], .ytable tbody tr[data-i]'); if (!row) return; const list = [...row.parentElement.querySelectorAll(row.matches('tr') ? 'tr[data-i]' : ':scope > [data-limb]')];
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const j = Math.max(0, Math.min(list.length - 1, list.indexOf(row) + (e.key === 'ArrowUp' ? -1 : 1))); list.forEach((x, k) => { x.tabIndex = k === j ? 0 : -1; }); if (list[j].dataset.limb) st.limbStop = list[j].dataset.limb; list[j].focus(); K.bus.reveal(rowObj(list[j]), 'key'); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); K.bus.select(rowObj(row), 'key'); announceCell(); } });
  comp.addEventListener('focusout', (e) => { if (!comp.contains(e.relatedTarget)) K.bus.reveal(null, 'key'); });
  comp.addEventListener('focusin', (e) => { const r = e.target.closest && e.target.closest('.limbs > [data-limb]'); if (r) st.limbStop = r.dataset.limb; });
  comp.addEventListener('click', (e) => { const tr = e.target.closest('.ytable tbody tr[data-i]'); if (tr) { K.bus.select(rowObj(tr), 'click'); announceCell(); return; } const r = e.target.closest('[data-limb]'); if (!r) return; const isSeg = r.tagName.toLowerCase() === 'g'; K.bus.select({ kind: 'limb', limb: r.dataset.limb, cell: isSeg ? +r.dataset.index : null }, 'click'); announceCell(); });
  comp.addEventListener('pointerover', (e) => { e.stopPropagation(); const tr = e.target.closest('.ytable tbody tr[data-i]'); if (tr) { K.bus.reveal(rowObj(tr), 'hover'); return; } const r = e.target.closest('[data-limb]'); K.bus.reveal(r ? { kind: 'limb', limb: r.dataset.limb, cell: r.dataset.index !== undefined ? +r.dataset.index : null } : null, 'hover'); });
  comp.addEventListener('pointerleave', () => K.bus.reveal(null, 'hover'));
  root.addEventListener('click', (e) => {
    const cs = e.target.closest('[data-cell-step]'); if (cs) { const d0 = +cs.dataset.cellStep; stepCell(d0); const nb = document.querySelector(`[data-cell-step="${d0}"]`); if (nb) nb.focus({ preventScroll: true }); return; }
    const b = e.target.closest('.seg button'); if (b) { const grp = b.closest('.seg').getAttribute('aria-label'); const v = b.dataset.v; chooseSeg(grp, v); }
    if (e.target.closest('.orr-play')) togglePlay();
  });
  // segmented controls are radio groups: one Tab stop, ←/→ move and select inside the group
  root.addEventListener('keydown', (e) => {
    const rb = e.target.closest && e.target.closest('.seg [role="radio"]'); if (!rb || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation(); const grp = rb.closest('.seg'); if (grp.getAttribute('aria-disabled') === 'true') return; const bs = [...grp.querySelectorAll('[role="radio"]')];
    const j = (bs.indexOf(rb) + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + bs.length) % bs.length; chooseSeg(grp.getAttribute('aria-label'), bs[j].dataset.v); bs[j].focus();
  });
  // the dial's keys act on the dial (its one Tab stop): ← → step the time bar's instant (K.time, the same steps; held,
  // the instant runs), ⌥ ← → cells, ↑ ↓ rings, Enter, Space (Play), Escape. Off the dial the kit owns ← → ⇧ N (the
  // time bar) and [ ] (the New moon stepper, while the card is open).
  mount.addEventListener('keydown', (e) => {
    const k = e.key; const drawn = !!st.M; // a withheld drawing keeps its keys: the instant, Play and the rings still move (the companion follows)
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && !e.altKey) { e.preventDefault(); if (!drawn) return; const dir = k === 'ArrowLeft' ? -1 : 1;
      if (!e.repeat) step(dir * (e.shiftKey ? 1 : 1 / 24)); else holdStart(dir, e.shiftKey); }
    else if (st.scope === 'year' && (k === 'ArrowUp' || k === 'ArrowDown' || ((k === 'ArrowLeft' || k === 'ArrowRight') && e.altKey))) { e.preventDefault(); if (!drawn) return; // Year: the months, in order
      const fz = K.bus.state.focus; const n = O.year.months.length; const ci = O.year.months.findIndex((m) => m.start <= st.M.t && st.M.t < m.end); const i = fz && fz.kind === 'masa' ? fz.i : ci;
      const j = Math.max(0, Math.min(n - 1, i + (k === 'ArrowUp' || k === 'ArrowLeft' ? -1 : 1))); K.bus.select({ kind: 'masa', i: j }, 'key'); announceCell(); }
    else if ((k === 'ArrowLeft' || k === 'ArrowRight') && e.altKey) { e.preventDefault(); if (!drawn) return; stepCell(k === 'ArrowLeft' ? -1 : 1); } // ⌥←/→: the previous / next cell of the selected ring
    else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); if (!drawn) return; const fz = K.bus.state.focus; const i = fz && fz.kind === 'limb' ? ORDER.indexOf(fz.limb) : -1;
      const j = Math.max(0, Math.min(ORDER.length - 1, i < 0 ? 0 : i + (k === 'ArrowUp' ? -1 : 1))); K.bus.select({ kind: 'limb', limb: ORDER[j], cell: null }, 'key'); announceCell(); }
    else if (k === 'Enter' && st.scope === 'year') { e.preventDefault(); if (!drawn) return; const ci = O.year.months.findIndex((m) => m.start <= st.M.t && st.M.t < m.end); if (ci >= 0) { K.bus.select({ kind: 'masa', i: ci }, 'key'); announceCell(); } }
    else if (k === 'Enter') { e.preventDefault(); if (!drawn) return; const fz = K.bus.state.focus; const limb = fz && fz.kind === 'limb' ? fz.limb : 'tithi'; const cur = st.M && st.M.cur && st.M.cur[limb];
      if (cur) { K.bus.select({ kind: 'limb', limb, cell: cur.index }, 'key'); announceCell(); } }
    else if (k === ' ') { e.preventDefault(); togglePlay(); }
    else if (k === 'Escape') { K.bus.select(null, 'key'); K.bus.reveal(null, 'key'); announce('Selection cleared'); }
  });
  mount.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Shift') holdEnd(); });
  mount.addEventListener('blur', () => { holdEnd(); if (K.bus.state.reveal && !mount.matches(':hover')) K.bus.reveal(null, 'key'); });
  /* a held ← / → off the dial: the kit steps the time bar once per key repeat (each a full render, ~30 a second); the
     page takes the repeats instead and runs the instant as the dial's held keys do (holdStart: ≤ 1 day per second),
     until the key is released (the first press stays the kit's one step). Fields, radio groups and the dial keep their
     own keys. (Kit request: the same throttle in K.time, for every page.) */
  document.addEventListener('keydown', (e) => {
    if (!e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const tg = e.target; if (tg.closest && tg.closest('input, textarea, select, [contenteditable], [role="slider"], [role="radiogroup"], [role="tablist"], [role="listbox"], svg.inst')) return;
    e.preventDefault(); holdStart(e.key === 'ArrowLeft' ? -1 : 1, e.shiftKey); });
  document.addEventListener('keyup', (e) => { if (st.hold && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Shift')) holdEnd(); });
  addEventListener('blur', holdEnd);
  // geometry, the day scroll's width and the fitted rule line are measured on cold renders: a resize makes one
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const ds = root.querySelector('[data-mount="orrDay"]'); if (ds) { delete ds.dataset.w; delete ds.dataset.key; } render({ cold: true, audit: true }); }, 100); });
  // I5: the time bar is the one time control; it steps 1 h (⇧ 1 day) inside the data window
  K.time.configure({ step: 1 / 24, bigStep: 1, stepLabel: '1 h', bigLabel: '1 day', min: Wlo, max: Whi });
  // I5: following now, the dial updates at most once a minute and without motion (a plain render; under the frozen
  // clock of the prototype and the tests the minute never changes, so nothing runs)
  let lastMin = Math.floor(K.bus.instantJd() * 1440);
  setInterval(() => { if (K.bus.state.instant !== 'now') return; const m = Math.floor(K.bus.instantJd() * 1440); if (m === lastMin) return; lastMin = m; render({ still: true }); scheduleAudit(); }, 60000);
}
function chooseSeg(grp, v) {
  if (grp === 'Frame' && v !== st.view) morphTo(v, st.orient);
  else if (grp === 'Wheel orientation' && v !== st.orient && st.view !== 'sun') morphTo('sky', v);
  else if (grp === 'Scope' && v !== st.scope) switchScope(v);
  else if (grp === 'Kāla or choghaḍiyā' && v !== st.kc) { st.kc = v; syncControls(); const w = st.M && st.M.day && kcWrite(document.querySelector('.opan'), st.M); if (w) w(); if (st.M) fitCompanion(st.M); if (!st.play && !st.hold && !st.drag) scheduleAudit(); }
}
/** Day ⇄ Year (a REVEAL, §1.6): the sign band and frame stay; the outgoing scope's layers fade out over dur-quick (a
    copy of the old drawing over the new, ease-exit) while the incoming ones fade in over dur-fast (ease-enter). The
    audit runs after the fade (scheduleAudit). Reduced motion: the tokens are 0 and the switch is a cut. */
function switchScope(v) {
  const el = body(); const old = el && el.querySelector('svg.inst:not(.sc-ghost)'); const ghost = old ? old.cloneNode(true) : null;
  if (st.scGhost) { st.scGhost.node.remove(); st.scGhost = null; } el.querySelectorAll('svg.sc-ghost').forEach((e) => e.remove());
  st.scope = v; syncControls();
  // the other scope's selection means nothing here: Year selects the instant's month, Day the tithi limb (the load's)
  const M0 = st.M || model(tView()); const ci = O.year.months.findIndex((m) => m.start <= M0.t && M0.t < m.end);
  K.bus.reveal(null, 'scope'); K.bus.select(v === 'year' ? (ci >= 0 ? { kind: 'masa', i: ci } : null) : { kind: 'limb', limb: 'tithi', cell: null }, 'scope');
  render(); scheduleAudit(); mountA11y();
  const nu = el && el.querySelector('svg.inst:not(.sc-ghost)'); const qo = motionMs('REVEAL_OUT'), qi = motionMs('REVEAL_IN');
  const root = document.querySelector('.opan'); if (root && qi > 0) { root.querySelectorAll('.dayscroll, .limbs, .kc, .ymonths').forEach((b) => { b.classList.remove('sc-in'); void b.offsetWidth; b.classList.add('sc-in'); });
    setTimeout(() => root.querySelectorAll('.sc-in').forEach((b) => b.classList.remove('sc-in')), qi + 20); }
  if (!ghost || !nu || qo <= 0) return;
  // the old drawing goes under the new one (DOM order; both are absolutely placed), without its hub disc (which the
  // Year's centre text would overprint) and the layers that stay; it leaves on animationend (a timer if none fires)
  ghost.classList.add('sc-ghost', 'sc-out'); ghost.setAttribute('aria-hidden', 'true'); ghost.querySelectorAll('.bf-a, .bf-b, .sgn-t, .l-hit > *, .mdisc.hub, .lit, .rv-o').forEach((e) => e.remove());
  el.insertBefore(ghost, nu); const gh = (st.scGhost = { node: ghost, at: performance.now(), ms: qo });
  const done = () => { if (st.scGhost === gh) st.scGhost = null; ghost.remove(); }; ghost.addEventListener('animationend', done, { once: true }); setTimeout(done, qo + 50);
  // the incoming layers fade in; its text waits for the old text to leave (never two labels printed over each other)
  for (const e of nu.querySelectorAll('.l-fill > *, .l-line > *, .l-ink > *, .l-text > *, .l-top > *')) if (!e.matches('.bf-a, .bf-b, .sgn-t')) e.classList.add('sc-in');
  for (const e of nu.querySelectorAll('.l-text > .sc-in')) e.style.animationDelay = `${qo}ms`;
  setTimeout(() => { const n2 = el.querySelector('svg.inst:not(.sc-ghost)'); if (n2) n2.querySelectorAll('.sc-in').forEach((e) => { e.classList.remove('sc-in'); e.style.animationDelay = ''; }); }, qo + qi + 20);
}
/** Overlays that outlive one drawing: the Day ⇄ Year ghost (under the new drawing) and the Year labels' outgoing
    copies (over it, each moved with the frame to its old anchor). A render replaces the body's svg: each is put back at
    the same point of its fade. */
function paintGhosts(el) {
  const now = performance.now(); const nu = el.querySelector('svg.inst:not(.sc-ghost)'); if (!nu) return;
  const gh = st.scGhost; if (gh) { if (now - gh.at < gh.ms) { gh.node.style.animationDelay = `-${Math.round(now - gh.at)}ms`; el.insertBefore(gh.node, nu); } else st.scGhost = null; }
  const qo = motionMs('REVEAL_OUT'); const live = st.scope === 'year' ? Object.values(st.yXf).filter((x) => x.html && now - x.at < qo) : []; if (!live.length) return;
  el.insertAdjacentHTML('beforeend', `<svg class="inst sc-ghost yr-xf" aria-hidden="true" width="${nu.getAttribute('width')}" height="${nu.getAttribute('height')}" viewBox="${nu.getAttribute('viewBox')}"><g class="l-text">${live.map((x) => `<g class="yr-xo" style="animation-delay:-${Math.round(now - x.at)}ms" transform="translate(${r3(x.dx)} ${r3(x.dy)})">${x.html.replace(/ data-(masa|adhika|i|i2|co|callout)="[^"]*"/g, '').replace(/<title>[^<]*<\/title>/g, '')}</g>`).join('')}</g></svg>`);
  clearTimeout(st.xfT); st.xfT = setTimeout(() => { const o = body() && body().querySelector('svg.yr-xf'); if (o && !Object.values(st.yXf).some((x) => x.html && performance.now() - x.at < qo)) o.remove(); }, qo + 10);
}

/* ---------------------------------------------------------------------------------------------
   Page
   --------------------------------------------------------------------------------------------- */
function segHtml(label, items, cur) { let i = 0; return J.seg(label, items, cur).replace(/<button /g, () => { const v = items[i++][0]; return `<button data-v="${v}" tabindex="${v === cur ? 0 : -1}" `; }); }
function page() {
  /* I5: the view instant has one control, the time bar (← → 1 h, ⇧ 1 day, N now). The view bar carries the page's
     scope (Day ⇄ Year also switches the companion), the wheel orientation (none without a Lagna: unknown birth time)
     and Play (it runs the time bar's instant); the card header the dial's own Frame and its one event stepper. */
  const orient = TIME_KNOWN ? `${segHtml('Wheel orientation', [['aries-top', 'Meṣa top'], ['lagna-left', 'Lagna east']], st.orient)}<span class="vdiv"></span>` : '';
  const right = `${segHtml('Scope', [['day', 'Day'], ['year', 'Year']], st.scope)}<span class="vdiv"></span>${orient}
    <button class="ctl orr-play" aria-pressed="false" title="Play: the time bar's instant runs at 1 day per second (whole days once a second under reduced motion); Space on the dial"><span class="lbl">Play</span>${J.kbds('Space')}</button>`;
  const controls = `${segHtml('Frame', [['sky', 'Sky'], ['sun', 'Sun']], st.view)}${K.stepper({ id: 'orr-nm', card: ID, event: 'new moon', label: 'New moon', keys: ['[', ']'], onStep: (d) => newMoon(d) })}`;
  speak(st.M); // the spoken list exists before the card (Copy as text works on a collapsed card)
  // no header caption: the Frame segment beside the title names the frame, the view bar the orientation; the drawing's
  // label and the spoken list carry both (a caption here would be cut: the header holds the title, Frame, the stepper)
  const card = K.card({ id: ID, title: 'Pañcāṅga Orrery', deva: 'पञ्चाङ्ग', controls, aria: 'Pañcāṅga Orrery instrument', minW: 520 });
  const comp = `<section class="panel opan" data-min-w="404" aria-label="Pañcāṅga of the Hindu day containing the instant"><div class="today-h"></div><div class="dayscroll" data-mount="orrDay"></div>
    <div class="limbs" id="orr-limbs" role="list" aria-label="Horā and the limbs at the instant: tithi, nakṣatra, yoga, karaṇa (the vāra heads the panel; ↑ ↓ move, Enter selects)"></div><div class="kc" role="group" aria-label="Kālas and choghaḍiyā of the day"><div class="kc-h">${segHtml('Kāla or choghaḍiyā', [['kala', 'Kāla'], ['chog', sa('Choghaḍiyā')]], st.kc)}<span class="kc-s" aria-live="off"></span></div><div class="kc-b" data-mount="orrKc"></div></div><div class="ymonths" id="orr-ymonths"></div><div class="calline"></div>
    <div id="orr-live" class="sr-only" aria-live="polite"></div></section>`;
  return K.shell({ canvas: `<div class="irow orr">${card}${comp}</div>`, right, label: 'Pañcāṅga', section: 'Pañcāṅga' });
}
K.boot(() => { st.M = model(tView()); return page(); }, (root) => {
  wire(root); syncControls();
  // a card that loads collapsed (the kit keeps the choice) mounts no drawing, so nothing else writes the companion: the
  // traditional read is drawn here (render's collapsed branch), whole, before the page is ready
  if (!K.card.open(ID)) render({ cold: true });
  if (st.scope === 'year') warmYearText();
  drawInspector(); marks(); st.spoken = null; speakChanges();
  // ?at= set the instant before the page was drawn: one instant event, so the time bar's cursor pill names it ("At …")
  if (QA && isFinite(QA)) K.bus.setInstant(K.bus.state.instant, 'query');
  window.__orr = { render, morphTo, st, audit, model, togglePlay, dragTo, cellAt, newMoon, yearPack, yearPack1, yearGeom, yBoxFail, yCalloutLeader, yLeader, adhikaInfo, yCalloutForms, yBlock, boxAt, YR, NM_LAND, phiNow, ySolveLabel, ySolveCallout, coClash, yLabelForms, MONTH_FONT, freshPack, yearFlight, flightItems, flightHits, polarOf, boxHitsSegs, _cold: () => { YG.clear(); PKC.clear(); ARCP.clear(); TW.clear(); st.yp = null; st.yDrawn = null; st.yScreen = null; } };
  // tools/gate.cjs reduced motion: each trigger runs one real user motion; under reduced motion it lands at once
  window.__motion = { frame: () => morphTo(st.view === 'sun' ? 'sky' : 'sun', st.orient), scope: () => switchScope(st.scope === 'day' ? 'year' : 'day') };
  if (TIME_KNOWN) window.__motion.orient = () => morphTo('sky', st.orient === 'aries-top' ? 'lagna-left' : 'aries-top');
  const ease = K.bezier(0.2, 0, 0, 1);
  window.__perf = { id: ID,
    scrub: (i, n) => setInstant(Wlo + ((Whi - Wlo) * i) / n, 'perf'),
    // the Sky → Sun MORPH as the user's runs (morphStart: the same state, the same per-frame path), at eased progress
    // p; p = 1 is the landing frame (landMorph: the cold target); the view is the load's again after it
    morph: (p) => { if (p <= 0 || !st.pmo) { if (st.pmo) { st.view = st.pmo.was; st.morph = null; } const was = st.view; st.pmo = morphStart(was === 'sun' ? 'sky' : 'sun', st.orient); st.pmo.was = was; st.view = st.pmo.view; }
      const mo = st.pmo; if (p >= 1) { st.morph = null; st.labTarget = null; if (mo.yp1) st.yp = mo.yp1; render({ force: true }); motionEnd(); st.view = mo.was; st.pmo = null; clearTimeout(st.auditT); return; }
      st.morph = mo; mo.v = ease(p); render({ force: true }); },
    reset: () => { K.bus.setInstant('now', 'perf'); render({ audit: true }); } };
  if (K.motion.frame !== null) { const mq = qs.get('morph') || 'sun'; // ?frame=f: the MORPH frozen at f (T-MOTION strips)
    if (mq === 'orient' && TIME_KNOWN) morphTo('sky', st.orient === 'aries-top' ? 'lagna-left' : 'aries-top'); else morphTo(st.view === 'sun' ? 'sky' : 'sun', st.orient); }
  // the gate loads the Sun-locked view as well (its own ring geometry, label solve and T-DIR), and in the full gate the
  // Year scope (the third drawing: the spiral, read through its own check) and the choghaḍiyā slot as gate modes
  // the first paint's batched widths held to J.tw's here, before data-ready and outside the timed first paint: J.tw
  // writes its measuring text, so after ready it would be a DOM write with no input (T-IDLE)
  twCheck();
}, { states: ['ref', 'c2', 'polar', 'unknown'], instrumentView: { view: 'sun' }, gateModes: [{ scope: 'year' }, { scope: 'year', view: 'sun' }, { kc: 'chog' }, { fixture: 'near' }, { fixture: 'near', view: 'sun' }] });
})();
