/* =============================================================================================
   T1-07 Kāraka Ladder (INSTRUMENTS.md §2 T1-07, frame F6). Tradition first (I1): the Cara kāraka table (Kāraka ·
   Graha · Advanced) stands on its own panel at the left of the row, and the Kāraka Ladder card beside it shares its
   rows: the table's header sits on the card's title row, so each rank row is the same 28 px in both. The ladder puts
   each graha's tick at its degrees advanced in sign on one 0–30° ruler, so the ranks read as a staircase from AK down;
   its gutter names each row (kāraka, graha), so the drawing reads alone (I8). How fragile a rank is depends on the
   margin AND the speeds, so the card's last column ("Changes") is a time line per kāraka boundary (between one kāraka
   name and the next, drawn ON that row boundary, where the ladder's margin step is): birth ±6 h, with one birth rule
   (labelled "birth ±U" at its head) and one ±U zone for the whole column, and a diamond at every instant the boundary
   changes (JA1: every change of the kāraka map, typed by the generator; the page words each record from its kind and
   never infers who passed whom). The nearest diamond is labelled in the drawing with its offset and its passer
   ("+1h 24m Mo"); a diamond inside ±U reads "may swap" in the Margin cell; the header names the nearest change. A pair
   that may swap within ±U gets a magnifier beside it. Below, the Observatory's lower panel: its graha table
   (components.js planetTable) at the canvas width, the Kāraka column following the scheme on screen (a test vector
   shows that instant's grahas instead, beside the vector's facts). The D1 and D9 charts are not on this surface: under
   the 376 px ladder card the row is about 300 px high, and DESIGN's chart card (s 324 at 1440, 270 below) does not
   fit there, so by I1 they leave this surface rather than shrink (the Overview and Vargas tabs draw them).
   Birth time unknown (?chart=unknown, I7): the rows stay the kārakas in the scheme's order (as the app's panel), each
   that rank over the birth day: its holders in turn (one graha all day, or “Sa → Mo”), its day range as one caution
   wash per holder's stretch, the times it changes hands (a ◆ on its 0h–24h line); the kārakāṃśa strip shows each AK's
   day range. All from the generator's ranks (JA1 / JA2 over the day), never assumed. The graha view (a graha's range
   and the kārakas it holds) is the inspector's and the graha table's; the graha table keeps its designed track and the
   day's changes of holder sit beside it as a list in local time (each a JA1 record). Show how needs a birth time.

   Data (D24: the page maps values to space and formats; it never ranks, counts or assigns):
     instrument  K.state.page('karaka'): INST.karaka (reference), INST.karakaC2 / Polar / Unknown (the gate states),
                 all from tools/gen_07-karaka-ladder.py (the oracle, standing in for karakas + JA1/JA2/JA3 and the
                 core.nodes.type alternate; every instant × scheme × node type checked against the TS engine through
                 scripts/dump-ts.mjs). The navāṃśa bounds are whole arcminutes from the generator (navamsaArcmin).
     companion   K.state.c.karakas and .warnings (engine) for the scheme in force; the checked data for the rest
     tolerance   U from the intake record (“Time ±15m”; CHART2 “exact”), or the engine's own setting (polar:
                 sensitivity.uncertaintySec), its facts from K.state.sens (tools/gen.py)
   Motion (§1.6), every change staged on the tokens: what leaves fades in REVEAL_OUT (80 ms, exit), the marks move
   (SHIFT, or DERIVE's --dur-explain, ease-standard), what arrives fades in REVEAL_IN (120 ms, enter); a label that
   changes value fades out from what is on screen, then in (an interrupted swap hands over its text and opacity). Both verbs run through K.motion, so ?frame= and __setFrame capture them
   (?motion=shift[&to=<scheme>], ?motion=derive&step=0..5[&dir=back][&from=k]), and both retarget from the frame on
   screen when interrupted. D / ⇧D / esc act only while the instrument holds the keyboard focus (R3).
   Cold states: ?karaka=<scheme>, ?derive=1..5, ?case=golden|tie|aktie (test vectors), ?u=5|15|30|60, ?fault=rank.
   ============================================================================================= */
(function () {
'use strict';
const { J, K } = window;
const c = K.state.c; const KD = K.state.page('karaka'); const UNK = K.state.key === 'unknown';
const { esc, sa, GR, SIGNS, KARAKA } = J;
const { qs, r3, grow, err } = K.util;
const ID = 'karaka';
const SCHEMES = ['eight', 'sevenMatruPutraSame', 'sevenNoPitri'];
const SCHEME_SEG = { eight: '8', sevenMatruPutraSame: '7 · MK = PK', sevenNoPitri: '7 · no PiK' };
const SCHEME_TITLE = {
  eight: 'Eight kārakas, Rāhu included (BPHS 32.13-17, PVR §8.2)',
  sevenMatruPutraSame: 'Seven kārakas, Mātṛ- and Putrakāraka one kāraka (BPHS 32.13-17 “some consider”; as a 7-kāraka scheme UNVERIFIED)',
  sevenNoPitri: 'Seven kārakas without Pitṛkāraka (attributed to B.V. Raman via secondary sources; UNVERIFIED)',
};
const KNAME = { ...KARAKA, 'MK/PK': 'Mātṛkāraka and Putrakāraka (one kāraka)' };
const SETTING = c.settings.jaimini.karaka;          // the engine settings in force: scheme, tiePrecision
const CASE = !UNK && qs.get('case') && KD.cases[qs.get('case')] ? qs.get('case') : 'chart';
const D = UNK ? null : CASE === 'chart' ? KD.chart : KD.cases[CASE];
/** What the chart's own data was checked against (the generator types every check). */
const CHART_KIND = { ref: 'CHART1', c2: 'CHART2' }[K.state.key] || 'state';
const CHART_NAME = { ref: 'CHART1', c2: 'CHART2', polar: 'the polar chart (tools/engine.mjs)', unknown: 'the unknown-time chart (tools/engine.mjs)' }[K.state.key];
const FAULT = qs.get('fault');
const NMAX = UNK ? Math.max(...SCHEMES.map((s) => KD.schemes[s].ranks.length)) : Math.max(...SCHEMES.map((s) => D.schemes[s].assignments.length)); // rows the card holds (any scheme)
const NV = KD.navamsaArcmin;                         // the ten navāṃśa bounds of a sign, whole arcminutes (generator)
const WMS = KD.wMs;                                  // the JA1 window ±W (6 h)
/* One tolerance per chart (§1.8): U is the birth time's recorded accuracy (the intake record, “Time ±15m”; CHART2's
   “exact” is none), or, for a chart with no intake record (polar), the engine's own setting (sensitivity); its facts
   are K.state.sens.U<min> (uncertaintySec, uncertaintySource), and the two must agree. ?u= stands in for the Sandhi
   ladder, the only editor of U. The birth time unknown has no U: the whole day is the range. */
const CONF = (J.APP.library.timeConfidence || {})[K.state.tab] || '';
const U_ENG = !UNK && K.state.key === 'polar' && c.sensitivity ? c.sensitivity : null;
const U_FIX = (() => { const m = /±(\d+)m/.exec(CONF); return m ? +m[1] : U_ENG ? U_ENG.uncertaintySec / 60 : null; })();
const SENSALL = K.state.has('sens') ? K.state.sens : null;
const SENS = U_FIX && SENSALL ? SENSALL[`U${U_FIX}`] || null : null;
if (U_FIX && !SENS) err(`instrument ${ID}: no sensitivity U${U_FIX} for ${CONF ? `the recorded “Time ${CONF}”` : 'the engine setting'}`);
if (SENS && SENS.uncertaintySec !== U_FIX * 60) err(`instrument ${ID}: sensitivity U${U_FIX}.uncertaintySec ${SENS.uncertaintySec} ≠ ${U_FIX * 60} s`);
const U_REC = SENS ? SENS.uncertaintySec / 60 : null;
const UQ = Number(qs.get('u'));
const UMIN = UNK ? null : KD.uMinutes.includes(UQ) ? UQ : KD.uMinutes.includes(U_REC) ? U_REC : null;
const UMS = UMIN ? UMIN * 60000 : 0;
/* The instant the ±W split lines and the ±U zone are drawn about (T0), and where U comes from. A test vector
   (?case=) is a synthetic instant, not a birth: it has no intake record, so every word says so (the reference
   chart's U is applied to it), and vecWordsAudit fails any “birth” or “recorded at intake” in what the page prints. */
const VEC = CASE !== 'chart';
const T0 = VEC ? 'the test vector\'s instant' : 'the birth';          // the rule on the split lines
const T0T = VEC ? 'the test vector\'s instant' : 'the birth time';    // what an offset is measured from
const T0W = VEC ? 'instant' : 'birth';                                 // the rule's head label and the window's name
const U_SRC = KD.uMinutes.includes(UQ) && !UNK ? 'a trial value (?u=)'
  : VEC ? (SENS ? `the reference chart's U, from its intake record (“Time ${CONF || `±${U_REC}m`}”; sensitivity U${U_REC}: ${SENS.uncertaintySec} s, source ${SENS.uncertaintySource}), as the vector has no intake record of its own`
    : `none: the reference chart's intake record ${CONF === 'exact' ? 'says exact' : 'gives none'}, and the vector has no intake record of its own`)
  : SENS ? (CONF ? `recorded at intake (“Time ${CONF}”; sensitivity U${U_REC}: ${SENS.uncertaintySec} s, source ${SENS.uncertaintySource})`
    : `the engine's setting (no intake record; sensitivity.uncertaintySec ${SENS.uncertaintySec} s, source ${U_ENG.uncertaintySource})`) : CONF === 'exact' ? 'recorded at intake as exact' : 'none recorded';
/** The tolerance in words: the birth time's, or (a test vector) the reference chart's U about the vector's instant. */
const uSay = () => (UMIN ? (VEC ? `Tolerance ±${UMIN}m about the test vector's instant: ${U_SRC}` : `Birth-time tolerance ±${UMIN}m, ${U_SRC}`)
  : `${VEC ? 'Tolerance about the test vector\'s instant' : 'Birth-time tolerance'}: ${U_SRC}`);
K.bus.state.U = UMIN ? UMIN * 60 : 0;
/* ?scheme= is the colour scheme (light | dark); the kāraka scheme is ?karaka= (a kāraka enum in ?scheme= is still read,
   but then the colour scheme falls back to the system's) */
const SQ = qs.get('karaka') || qs.get('scheme');
const st = { scheme: SCHEMES.includes(SQ) ? SQ : SETTING.scheme, derive: 0 };
const DQ = Number(qs.get('derive')); if (!UNK && DQ >= 1 && DQ <= 5) st.derive = DQ;
K.bus.state.focus = { kind: 'graha', id: UNK ? KD.schemes[st.scheme].order[0] : D.schemes[st.scheme].assignments.find((a) => a.planet).planet };

/* ---------------------------------------------------------------------------------------------
   Formatting (truncated angles and times, DESIGN I2; U+2212 minus). No arithmetic is printed as an equation: two
   truncated operands need not reproduce a truncated result, so values are stated, never summed on screen.
   --------------------------------------------------------------------------------------------- */
const FIG = ' ';
const p2 = (n) => String(n).padStart(2, '0');
/** An advancement in [0, 30] as D°MM′SS″, figure-space padded (J.dms would fold 30° to 0°: Rāhu at 0° of a sign). */
const fAdv = (a) => (a < 10 ? FIG : '') + J.absDms(a);
/** An angle as printed, in whole arcseconds: exactly the degrees, minutes and seconds fAdv and J.absDms print (their
    J.splitAbs), so a value computed from it closes with the printed text. */
const secOf = (a) => { const q = J.splitAbs(Math.abs(a)); return q.deg * 3600 + q.min * 60 + q.sec; };
/** A whole number of arcseconds, formatted by integer division only (never back through a float: n/3600 truncated by
    J.absDms can read 1″ low). fSec D°MM′SS″, fSecDm D°MM′ (truncated), fSmall without leading zero units. */
const fSec = (n) => `${Math.floor(n / 3600)}°${p2(Math.floor((n % 3600) / 60))}′${p2(n % 60)}″`;
const fSecDm = (n) => `${Math.floor(n / 3600)}°${p2(Math.floor((n % 3600) / 60))}′`;
const fSmallS = (n) => (n >= 3600 ? fSec(n) : n >= 60 ? `${Math.floor(n / 60)}′${p2(n % 60)}″` : `${n}″`);
/** A margin: the difference of the two printed (truncated) values, in whole arcseconds, so it closes with them exactly
    (the engine values' own difference can read 1″ off the printed pair). */
const mSec = (a, b) => secOf(a) - secOf(b);
/** A margin in the Δ column: truncated to the arcminute from 1′ up, else to the arcsecond. */
const fDeltaS = (n) => (n >= 60 ? fSecDm(n) : fSec(n));
/** Arcseconds in units of 1/10^k (an integer) as D°MM′SS.s″ (k decimals). */
const fSecK = (n, k) => { const p = 10 ** k; const deg = Math.floor(n / (3600 * p)), r = n - deg * 3600 * p; const mi = Math.floor(r / (60 * p)), s = r - mi * 60 * p;
  return `${deg}°${p2(mi)}′${p2(Math.floor(s / p))}.${String(s % p).padStart(k, '0')}″`; };
/** Rāhu's actual degree d, truncated to the first precision (0.1″, then 0.01″, 0.001″) at which 30° − d, truncated to
    the arcsecond, is his printed advancement. His advancement is the engine's floor(30° − d) (the truncation comes
    after the reversal), so 30° minus d truncated to the whole arcsecond reads 1″ high; at this precision the printed
    pair adds up. Every place that prints d beside his advancement uses it (rahuDAudit holds it). */
function fRaD(d, adv) {
  for (const k of [1, 2, 3]) { const p = 10 ** k; const n = Math.floor(d * 3600 * p + 1e-6); if (Math.floor(108000 - n / p + 1e-9) === secOf(adv)) return fSecK(n, k); }
  err(`instrument ${ID}: Rāhu's d ${d} and advancement ${adv} do not close at any printed precision`); return J.absDms(d);
}
/** A navāṃśa bound from whole arcminutes (R-D: a grid boundary, exact through the kit's one formatter, K.fmt: 23°20′,
    never the float 23.333… truncated to 23°19′). */
const fArcmin = (am) => K.fmt.bound(am * 60, { sec: false });
/** A signed offset from T0 (the birth time; a test vector's instant), truncated: +1h 24m, −3m 05s, +0.803 s (JA1 is solved to the millisecond). */
const fOff = (ms) => { const a = Math.abs(ms); const sg = ms < 0 ? J.MINUS : '+'; if (a < 60000) return `${sg}${(Math.floor(a) / 1000).toFixed(3)} s`;
  const s = Math.floor(a / 1000); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return `${sg}${h ? `${h}h ${p2(m)}m` : `${m}m ${p2(x)}s`}`; };
const fOffExact = (ms) => { const a = Math.abs(ms); const sg = ms < 0 ? J.MINUS : '+'; if (a < 60000) return `${sg}${(Math.floor(a) / 1000).toFixed(3)} s`;
  const s = Math.floor(a / 1000); return `${sg}${Math.floor(s / 3600)}h${p2(Math.floor((s % 3600) / 60))}m${p2(s % 60)}s`; };
const uTxt = () => (UMIN ? `±${UMIN}m` : '±0');
const plain = (h) => String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const clamp = (v) => Math.max(0, Math.min(1, v)); const lerp = (a, b, t) => a + (b - a) * t;

/* ---------------------------------------------------------------------------------------------
   Model: one scheme's rows. Instrument values from the checked data; the companion's from the engine where it has
   them. JA1 records are typed by the generator (kind cross | tieStart | tieEnd | tieChange | wrap; moves = who changes
   kāraka; grahas = whose kāraka or tie partners change; bounds = the kāraka boundaries whose upper set changes), and
   are read two ways: per graha (its own assignment changes: the inspector's Holds / Since) and per kāraka boundary
   (between names[b] and names[b + 1], whatever rows a tie or a vacancy puts there: the split line's diamonds).
   --------------------------------------------------------------------------------------------- */
function model(s) {
  const I = D.schemes[s]; const eng = CASE === 'chart' && s === SETTING.scheme;
  const table = eng ? c.karakas.assignments : I.assignments;
  const ties = eng ? c.warnings.filter((w) => w.code === 'KARAKA_TIE') : I.ties;
  const rng = UMIN ? D.range[`U${UMIN}`][s] : null; const events = D.swaps ? D.swaps[s].events : null;
  const inst = FAULT === 'rank' ? faulted(I.assignments) : I.assignments; const names = I.names;
  const rows = inst.map((a, i) => ({ i, karaka: a.karaka, planet: a.planet, adv: a.advancement, deg: a.planet ? D.bodies[a.planet].deg : null,
    sign: a.planet ? D.bodies[a.planet].sign : null, range: rng && a.planet ? rng[a.planet] : null, b: names.indexOf(a.karaka) }));
  const P = rows.filter((r) => r.planet); P.forEach((r, k) => { r.k = k; });
  const nearest = (es, sgn) => es.filter((e) => Math.sign(e.atMs) === sgn).sort((a, b) => Math.abs(a.atMs) - Math.abs(b.atMs))[0] || null;
  const nearAbs = (es) => es.slice().sort((a, b) => Math.abs(a.atMs) - Math.abs(b.atMs))[0] || null;
  // the kāraka boundaries: boundary b sits under the last row named names[b] (a tie's rows share a name; a vacant name
  // keeps its own row), and its upper set changes exactly at the records whose bounds hold b
  const B = [];
  for (let b = 0; b < names.length - 1; b++) {
    let i = -1; rows.forEach((r, k) => { if (r.karaka === names[b]) i = k; });
    const ev = events ? events.filter((e) => e.bounds.includes(b)).sort((x, y) => x.atMs - y.atMs) : [];
    const bd = { b, i, up: names[b], dn: names[b + 1], events: ev, near: nearAbs(ev) }; bd.inU = ev.filter((e) => !!UMIN && Math.abs(e.atMs) <= UMS); B.push(bd);
  }
  const inU = (e) => !!UMIN && Math.abs(e.atMs) <= UMS; const moves = (e, p) => e.moves.some((x) => x.p === p);
  for (const r of P) {
    const j = rows.findIndex((q, k) => k > r.i && q.planet); r.next = j >= 0 ? j : null;
    const u = rows.slice(0, r.i).reverse().find((q) => q.planet); r.up = u ? u.i : null;
    r.tieNext = r.next !== null && rows[r.next].karaka === r.karaka;               // the engine grouped them (one kāraka)
    r.tiePrev = r.up !== null && rows[r.up].karaka === r.karaka;
    // the margin to the next rank in whole arcseconds: the difference of the two values the traditional table prints
    // (its own source: the engine's karakas for the setting in force), so it closes with them exactly
    r.tadv = table[r.i].advancement; r.delta = r.next !== null ? mSec(r.tadv, table[r.next].advancement) : null;
    r.bnds = B.filter((bd) => bd.i >= r.i && bd.i < (r.next !== null ? r.next : rows.length)); // the boundaries under this row
    if (!events) continue;
    const own = events.filter((e) => e.grahas.includes(r.planet));
    r.after = nearest(own, 1); r.before = nearest(own, -1);
    const n = r.next !== null ? rows[r.next] : null;
    // what the Margin cell answers for: a tie cell, any change of its graha (the tie can start, end or change); a margin
    // cell, a change on the boundaries under the row that moves the next graha (or this one, when it holds its kāraka alone)
    const mine = r.tieNext ? own : r.bnds.flatMap((bd) => bd.events).filter((e) => (n && moves(e, n.planet)) || (!r.tiePrev && moves(e, r.planet)));
    r.flag = nearAbs(mine.filter(inU)); r.swapU = !!r.flag;
    // a magnifier only for a plain crossing of this row's graha and the next one, within ±U
    r.pairU = r.swapU && !r.tieNext && !!n && r.flag.kind === 'cross' && r.flag.moves.length === 2 && r.flag.moves.every((mv) => mv.p === r.planet || mv.p === n.planet);
  }
  if (events) events.forEach((e) => { e.names = names; });                        // each record words itself in its own scheme
  return { s, I, names, tie: I.tiePrecision, rows, P, B, table, ties, eng, kk: I.karakamsha, wMs: D.swaps ? D.swaps[s].wMs : null, near: events ? nearAbs(events) : null };
}
const MODELS = {}; const MODEL = (s) => MODELS[s] || (MODELS[s] = UNK ? umodel(s) : model(s));
/** ?fault=rank: the second and third advancements trade places in the instrument's copy (T-FAIL). */
function faulted(a) { const b = a.map((x) => ({ ...x })); if (b.length > 2) { const t = b[1].advancement; b[1].advancement = b[2].advancement; b[2].advancement = t; } return b; }
/** The kāraka rank of a row: its name's place in the scheme (a tie shares one; the vacant names after it count). */
const rankOf = (m, r) => m.names.indexOf(r.karaka) + 1;
const tieMates = (m, r) => m.P.filter((q) => q !== r && q.karaka === r.karaka);
const hasRa = (m) => m.P.some((r) => r.planet === 'Ra');
/** Show how's steps under a scheme: the reflection (step 4) only where Rāhu takes part (a 7-scheme counts 3 steps
    before the ladder: 1 longitude, 2 fold, 3 collapse, then rank), so no step is a frame where nothing moves. */
const STEPS = (m) => (hasRa(m) ? [1, 2, 3, 4, 5] : [1, 2, 3, 5]);
const stepNo = (m, k) => STEPS(m).indexOf(k) + 1;
const nextStep = (m, k) => (k >= 5 ? 0 : STEPS(m).find((x) => x > k));
const prevStep = (m, k) => { const p = [0, ...STEPS(m)].filter((x) => x < k); return p.length ? p[p.length - 1] : -1; };
const fixStep = (m, k) => (k === 4 && !hasRa(m) ? 3 : k);
/** A kāraka boundary by name: “AK | AmK” (two names, never read as three kārakas: “BK | MK/PK”). */
const bName = (bd) => `${bd.up} | ${bd.dn}`;
const bSay = (bd) => `the split between ${bd.up} and ${bd.dn}`;
const mvTxt = (mv) => `${mv.p} ${mv.from} → ${mv.to}`;
const list = (xs) => (xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** A JA1 record in words, from its kind and its moves only (the generator's typing; nothing is inferred from positions).
    p: word it from that graha's side (the inspector). */
function evWords(e, p, nm = (x) => x) {
  const past = e.atMs < 0; const v = (now, was) => (past ? was : now); const mv = e.moves; const mine = p ? mv.find((x) => x.p === p) : null;
  const L = (xs) => list(xs.map(nm)); const mt = (x) => `${nm(x.p)} ${x.from} → ${x.to}`;   // nm: a graha's name on screen
  const rank = (k) => e.names.indexOf(k);
  if (e.kind === 'wrap') return `${L(e.wrapped)} ${v('changes', 'changed')} sign${mine ? `: ${mt(mine)}` : ''}`;
  if (e.kind === 'cross') { const up = mv.filter((x) => rank(x.to) < rank(x.from)).map((x) => x.p), dn = mv.filter((x) => rank(x.to) > rank(x.from)).map((x) => x.p);
    return `${L(up)} ${v('passes', 'passed')} ${L(dn)}`; }
  if (e.kind === 'tieStart') { const [k, ps] = e.tiesStarted[0]; const movers = mv.map((x) => x.p); const mates = ps.filter((q) => !movers.includes(q));
    return `${L(movers)} ${v('ties', 'tied')} ${L(mates)} at ${k}`; }
  if (e.kind === 'tieEnd') { const [k] = e.tiesEnded[0]; return `${k} tie ${v('ends', 'ended')}: ${mv.map((x) => `${nm(x.p)} → ${x.to}`).join(', ')}`; }
  return `ties ${v('change', 'changed')}: ${mv.map(mt).join(', ')}`;
}
/** evWords on screen (HTML): the grahas in the labels' script (Devanagari with its lang). */
const evWordsHtml = (e, p = null) => esc(evWords(e, p, (x) => `\u0001${x}\u0002`)).replace(/\u0001(\w+)\u0002/g, (_, x) => LBL(esc(K.label.graha(x))));
/** The record with its kāraka changes spelled out (titles): “Mo passes Ra (Mo BK → AmK, Ra AmK → BK)”. */
const evFull = (e) => `${evWords(e)}${e.kind === 'tieChange' ? '' : ` (${e.moves.map(mvTxt).join(', ')})`}`;
/** A boundary's records for a title, runs closer than 1 px on the split line (W/32 ≈ 11 min) told as one run, worded
    by their count: “tie, then part” (two records), “tie 3 times and part twice”; a run of other kinds lists each. */
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
function runWords(r) {
  const nT = r.filter((e) => e.kind === 'tieStart').length, nP = r.filter((e) => e.kind === 'tieEnd').length;
  if (nT + nP !== r.length) return `${r.length} changes: ${r.map((e) => evWords(e)).join('; then ')}`;
  const who = list([...new Set(r.flatMap((e) => e.grahas))]);
  if (r.length === 2) return `${who} ${r[0].kind === 'tieStart' ? 'tie, then part' : 'part, then tie'}`;
  return `${who} tie ${times(nT)} and part ${times(nP)}`;
}
function bEvents(bd) {
  const out = []; let run = null; const px = WMS / 32;
  for (const e of bd.events) { if (run && e.atMs - run[run.length - 1].atMs < px) run.push(e); else { run = [e]; out.push(run); } }
  return out.map((r) => (r.length === 1 ? `${fOffExact(r[0].atMs)} ${evFull(r[0])}` : `${fOffExact(r[0].atMs)} to ${fOffExact(r[r.length - 1].atMs)}: ${runWords(r)}`));
}

/* ---------------------------------------------------------------------------------------------
   Checks (fail closed, §1.9)
   --------------------------------------------------------------------------------------------- */
function checks(m) {
  const why = [];
  m.P.forEach((r, k) => { if (k && r.adv > m.P[k - 1].adv) why.push(`${r.planet} ${fAdv(r.adv)} ranks below ${m.P[k - 1].planet} ${fAdv(m.P[k - 1].adv)}`); });
  const seq = m.rows.map((r) => r.karaka).filter((k, i, a) => i === 0 || k !== a[i - 1]);
  if (seq.join() !== m.names.join()) why.push(`kāraka names ${seq.join(' ')} do not follow ${m.names.join(' ')}`);
  if (m.table.length !== m.rows.length || m.table.some((a, i) => a.karaka !== m.rows[i].karaka || a.planet !== m.rows[i].planet)) why.push('the table and the ladder list different rows');
  const ranks = K.rule.check('Rank order', !why.length, why.length ? why.join('; ') : `${m.P.length} grahas, advancement non-increasing from AK down; ${m.names.length} names, in order (scheme ${SCHEME_SEG[m.s]}): ${m.names.join(', ')}; table rows = ladder rows`);
  // ties: every group the engine formed (one kāraka, several grahas) has its KARAKA_TIE warning, and no other warning exists
  const key = (a) => (m.tie === 'arcsecond' ? Math.floor(a * 3600) : a);
  const groups = []; for (const r of m.P) { const g = groups[groups.length - 1]; if (g && g.karaka === r.karaka) g.planets.push(r); else groups.push({ karaka: r.karaka, planets: [r] }); }
  const bad = [];
  for (const g of groups) { const w = m.ties.find((t) => t.data.karaka === g.karaka); const ps = g.planets.map((r) => r.planet).sort().join();
    if (g.planets.length > 1 && (!w || w.data.planets.split(',').sort().join() !== ps)) bad.push(`${g.karaka} is shared by ${ps} but not flagged`);
    if (g.planets.length > 1 && new Set(g.planets.map((r) => key(r.adv))).size > 1) bad.push(`${g.karaka} group advancements differ under ${m.tie}`);
    if (g.planets.length === 1 && w) bad.push(`${g.karaka} flagged but held by one graha`); }
  for (let k = 1; k < groups.length; k++) if (key(groups[k].planets[0].adv) === key(groups[k - 1].planets[0].adv)) bad.push(`${groups[k - 1].karaka} and ${groups[k].karaka} have equal advancement under ${m.tie} but are not one group`);
  const ties = K.rule.check('Ties', !bad.length, bad.length ? bad.join('; ') : `${m.ties.length} KARAKA_TIE warning${m.ties.length === 1 ? '' : 's'}; ${groups.length} groups under tiePrecision ${m.tie}`);
  // the data's own cross-checks: two generators, each check counted by what it was checked against (the generator types
  // every check: the chart's engine JSON, the TS engine, internal consistency, or an independent re-derivation)
  return [ranks, ties, oracleCheck()];
}
/** The data's own cross-checks: two generators, each check counted by what it was checked against (the generator types
    every check: the chart's engine JSON, the TS engine, internal consistency, or an independent re-derivation of an
    oracle stand-in). */
function oracleCheck() {
  const MT = K.state.meta; const A = MT.checks, B = KD.checks; const okA = A.filter((x) => x.ok).length, okB = B.filter((x) => x.ok).length; const failed = [...A, ...B].filter((x) => !x.ok).map((x) => x.name);
  const by = (k) => B.filter((x) => x.against === k).length; const untyped = B.filter((x) => ![CHART_KIND, 'engine', 'internal', 'standin'].includes(x.against));
  if (untyped.length) err(`instrument ${ID}: generator checks without a kind: ${untyped.map((x) => x.name).join('; ')}`);
  return K.rule.check(`Oracle ${okA + okB}/${A.length + B.length}`, MT.ok && KD.ok && !failed.length && !untyped.length,
    `tools/gen.py: ${okA}/${A.length} cross-checks against the engine JSON.\ntools/gen_07-karaka-ladder.py: ${okB}/${B.length}: ${by(CHART_KIND)} against ${CHART_NAME}, ${by('engine')} against the TS engine (scripts/dump-ts.mjs: every instant × scheme × node type), ${by('internal')} internal consistency, ${by('standin')} independent re-derivations of the oracle stand-ins (a second scan at another step; a finer resample). JA1 and JA2 are oracle stand-ins for engine requests, so there is no engine to check them against${failed.length ? `.\nFailed: ${failed.join('; ')}` : '. All pass'}`);
}
/** The node-type variant (jaimini-misc §6.1, test C-C): Rāhu's advancement, and with it the AK, can change with
    core.nodes.type. Named on the rule line whenever Rāhu takes part; the alternate is the oracle's, checked against
    the engine run with the other node type. */
function nodeTag(m) {
  if (!hasRa(m)) return null;
  const A = D.nodeAlt; const alt = A.schemes[m.s]; const ra = m.P.find((r) => r.planet === 'Ra');
  const akOf = (as, nm) => as.filter((a) => a.karaka === nm && a.planet).map((a) => a.planet);
  const ak0 = akOf(m.table, m.names[0]), ak1 = akOf(alt.assignments, alt.names[0]);
  const kk = (cs) => cs.map((k) => `${k.planet} → ${SIGNS[k.d9Sign].abbr}`).join(', ');
  const kk0 = kk(m.kk.candidates), kk1 = kk(alt.karakamsha.candidates); const moves = ak0.join() !== ak1.join() || kk0 !== kk1;
  return { t: `nodes ${D.nodes}`, title: `core.nodes.type = ${D.nodes}${CASE === 'chart' ? ', the chart\'s setting' : ''}: Rāhu ${fAdv(ra.adv).trim()} advanced; AK ${ak0.join(', ')}, kārakāṃśa ${kk0}.\nUnder ${A.nodes} nodes Rāhu is at d ${fRaD(A.Ra.deg, A.Ra.advancement)} of ${SIGNS[A.Ra.sign].iast}, ${fAdv(A.Ra.advancement).trim()} advanced (30° − d): AK ${ak1.join(', ')}, kārakāṃśa ${kk1}${moves ? `. The node type changes ${CASE === 'chart' ? 'this chart' : 'this instant'}'s AK or kārakāṃśa.` : '. The AK and kārakāṃśa are unchanged.'}\n(oracle, checked against the engine run with core.nodes.type = ${A.nodes}; jaimini-misc §6.1, test C-C)` };
}
/** The rule line at a level of compactness L = { w, t }, each part keeping its full text in its title. w, the rule's
    words: 0 in full; 2 without “counted”; 3 without “in sign” (the ruler's title says 0–30° in sign); 4 “Rank by
    advancement · Rāhu 30° − d · no Ketu”; 5 “By advancement · …”; 6 without “no Ketu” (the ladder has no Ketu row), or
    under a 7-kāraka scheme “no Rāhu or Ketu”. t, the tags: 0 in full; 1 the ids shortened (karakamsha.rath-pvr →
    rath-pvr, tie arcsecond → tie 1″); 2 a 7-kāraka scheme without the word “scheme” (as the scheme control names it).
    An UNVERIFIED scheme says “unverified” at every level (§1.9: never shed, schemeTag), and putRule never drops the
    source: it sheds every other word first. */
const ruleIdTag = (id, t) => (t >= 1 ? id.split('.').pop() : id);
const schemeTag = (s, t) => (s === 'eight' ? `scheme ${SCHEME_SEG[s]}` : `${t >= 2 ? '' : 'scheme '}${SCHEME_SEG[s]} · unverified`);
/** A scheme as the spoken list and the first line name it: “7 · MK = PK (unverified)”. */
const schemeSay = (s) => `${SCHEME_SEG[s]}${s === 'eight' ? '' : ' (unverified)'}`;
const ruleL = (L) => (typeof L === 'number' ? { w: L, t: Math.min(L, 1) } : L);
function ruleWhat(m, w) {
  const dot = '<span class="rl-dot">·</span>'; const by = w >= 5 ? 'By advancement' : w >= 4 ? 'Rank by advancement' : w >= 3 ? 'Rank by degrees advanced' : 'Rank by degrees advanced in sign';
  if (m.s !== 'eight') return `${by}${dot}${w >= 6 ? `no ${sa('Rāhu')} or ${sa('Ketu')}` : `${sa('Rāhu')} and ${sa('Ketu')} excluded`}`;
  return `${by}${dot}${sa('Rāhu')} ${w >= 2 ? '' : 'counted '}30° − d${w >= 6 ? '' : `${dot}${w >= 4 ? `no ${sa('Ketu')}` : `${sa('Ketu')} excluded`}`}`;
}
function rule(m, cks, L0 = 0) {
  const L = ruleL(L0); if (UNK) return urule(m, cks, L);
  // spec tags: [scheme] [ruleId] [nodes] (the node type can change the AK); a tie precision other than the setting is a variant in force
  const tieT = `karaka.tiePrecision = ${m.tie}${m.tie === 'full' ? ' (float64 equality)' : ' (whole arcseconds, BPHS 32.3-8)'}`;
  const src = m.eng ? 'the setting in force; the engine\'s karakas' : `${m.s === SETTING.scheme ? 'the setting in force' : 'an alternate (engine request JA3)'}; values checked against the engine (scripts/dump-ts.mjs)`;
  const tags = [{ t: schemeTag(m.s, L.t), kind: m.s === 'eight' ? '' : 'unv', title: `karaka.scheme = ${m.s}: ${SCHEME_TITLE[m.s]} · ${src}\n${tieT}` }];
  tags.push({ t: ruleIdTag(m.kk.ruleId, L.t), title: `${m.kk.ruleId} · Kārakāṃśa: the navāṃśa sign of the AK from its actual longitude (jaimini-misc §6.2; PVR §7.3.6, BPHS 33.1)` });
  const nt = nodeTag(m); if (nt) tags.push(nt);
  if (m.tie !== SETTING.tiePrecision) tags.push({ t: L.t >= 1 ? `tie ${m.tie === 'arcsecond' ? '1″' : m.tie}` : `tie ${m.tie}`, kind: 'conv', title: `${tieT}: this test vector's variant; the chart's setting is ${SETTING.tiePrecision}, under which these advancements do not tie.${m.tie === 'arcsecond' ? `\nConvention: each advancement is truncated to the whole arcsecond as computed; for Rāhu that is floor(30° − d), the truncation after the reversal, not 30° minus his truncated degree.${[...new Set(m.ties.map((w) => w.data.karaka))].map((k) => raTieNote(m, k)).join('')}` : ''}` });
  return { what: ruleWhat(m, L.w), source: 'jaimini-misc §6.1', tags, checks: cks };
}

/* ---------------------------------------------------------------------------------------------
   Geometry (F6 in a measured body: 790 × 300 at 1440, 630 × 300 at 1280; the traditional table takes 268 + 10)
   Columns: gutter 60 (each row's kāraka and graha) · 10 · plot P · Δ to next 72 · Changes 80, so P = W − 222 (550 at
   1440, 18.33 px/°; 390 at 1280, 13 px/°; birth time unknown, the third column 84: P = W − 234, 538 and 378; the
   spec's 726 / 566 assumed the table inside the card, an I1 deviation filed with the report). Rows: header 28, NMAX × 28, kārakāṃśa 28, axis 20. The table's 1 px rules straddle the row
   boundaries (border-collapse), so a row's centre is top + 14 and a drawn rule sits ON the boundary. The split line:
   birth ±W over 72 px at the right of the last column (6 px per hour, so ±15m is the 3 px the zone needs).
   --------------------------------------------------------------------------------------------- */
const COL = { gut: 60, gap: 10, delta: UNK ? 84 : 72, tl: 80 }; const HEAD = 28, ROW = 28, AXIS = 20, TLW = 72;   // unknown time: the third column says “3 changes” (84)
const CARD_H = 376 + (NMAX - 8) * ROW;
function geom(el) {
  const W = Math.floor(el.clientWidth), H = Math.floor(el.clientHeight); const x0 = COL.gut + COL.gap; const P = W - x0 - COL.delta - COL.tl;
  const g = { W, H, x0, P, xr: x0 + P, ppd: P / 30, kkTop: HEAD + NMAX * ROW, axTop: HEAD + NMAX * ROW + ROW, tl0: W - TLW - 1, tlW: TLW };
  g.f = K.frame.ruler({ x0, P, name: 'ruler' }); g.X = g.f.x;
  g.T = (ms) => g.tl0 + (g.tlW * (ms + WMS)) / (2 * WMS);
  if (UNK) g.TD = (ms) => g.tl0 + (g.tlW * ms) / KD.day.dayMs;   // the birth day, 0h–24h local
  g.top = (i) => HEAD + i * ROW; g.yc = (i) => HEAD + i * ROW + 14; g.bnd = (i) => HEAD + (i + 1) * ROW;
  return g;
}
const guideEnd = (m) => HEAD + m.table.length * ROW;   // the 5° guides stop at the last rank (a 7-scheme's spare slot stays bare)

/* ---------------------------------------------------------------------------------------------
   The companion table (HTML: the structure, keyboard, screen reader). Cells read the table's own source. Every cell
   that can change with the scheme holds a stack (.kl-st) of entries, so a SHIFT can show the outgoing and incoming
   values one after the other in the same place. Every row holds one line at the table's size.
   --------------------------------------------------------------------------------------------- */
/** A Margin cell's content: [cls, html, title]. A change within ±U is worded by its kind: “may swap” for a crossing
    of the two grahas, “may tie” / “may change” otherwise (JA1's typed records). */
const MAYW = { cross: 'may swap', tieStart: 'may tie', tieEnd: 'may part', tieChange: 'may change', wrap: 'may change' };
const evAt = (e) => `${fOffExact(e.atMs)}: ${evFull(e)}`;
/** A tie group that holds Rāhu under whole-arcsecond ties: his key is the truncation of his advancement,
    floor(30° − d), not 30° minus his truncated degree. The note states both keys and the group the other order would
    form, all from the generator (raAlt: the engine's grouping, and the alternate's, re-derived and checked). */
function raTieNote(m, k) {
  const g = m.P.filter((q) => q.karaka === k); const ra = g.find((q) => q.planet === 'Ra'); const A = m.I.raAlt; if (!ra || g.length < 2 || m.tie !== 'arcsecond') return '';
  if (!A) { err(`instrument ${ID}: a whole-arcsecond tie holds Rāhu but the data has no raAlt for ${m.s}`); return ''; }
  if (A.group.slice().sort().join() !== g.map((q) => q.planet).sort().join()) err(`instrument ${ID}: raAlt's group ${A.group.join(', ')} is not the ${k} tie ${g.map((q) => q.planet).join(', ')}`);
  const mates = A.altGroup.filter((p) => p !== 'Ra');
  const res = A.tieHolds ? 'the same tie' : mates.length ? `a tie with ${list(mates.map((p) => GR[p].iast))} instead` : 'no tie: Rāhu would rank alone';
  return `\nRāhu: d ${fRaD(ra.deg, ra.adv)} of ${SIGNS[ra.sign].iast}; his whole-arcsecond key is floor(30° − d), ${fSec(A.key)}, truncated after the reversal (the engine's order). Truncating d first and reversing gives ${fSec(A.altKey)}, and ${res}: a rounding convention (engine request: name it as a variant).`;
}
/** A margin's statement (titles; the margin audit parses it): both printed values and their difference. */
const mgTitle = (r, n, T) => `${r.karaka} ${r.planet} ${fAdv(T[r.i].advancement).trim()} above ${n.karaka} ${n.planet} ${fAdv(T[n.i].advancement).trim()}: margin ${fSec(mSec(T[r.i].advancement, T[n.i].advancement))} to the next rank (the difference of the two printed values)`;
function dlOf(m, r) {
  if (!r.planet || r.next === null) return ['', '', ''];
  const n = m.rows[r.next]; const T = m.table;
  if (r.tieNext) { const w = m.ties.find((t) => t.data.karaka === r.karaka); let t = (w ? `${w.code} (${w.severity}): ${w.message}` : 'tie') + raTieNote(m, r.karaka);
    if (r.swapU) t += `\nwithin ${uTxt()}: ${evAt(r.flag)} (JA1, kāraka map under tiePrecision ${m.tie})`; return [r.swapU ? 'cau' : '', 'tie', t]; }
  const d = r.delta; let title = mgTitle(r, n, T);
  if (r.swapU) { title += `\nwithin ${uTxt()}: ${evAt(r.flag)} (JA1)`; return ['cau', MAYW[r.flag.kind], title]; }
  return ['', `<span class="num" data-mg="${d}">${fDeltaS(d)}</span>`, title];   // (the column's header says Δ to next)
}
/** The split line's title: every change of this kāraka boundary within ±W (runs under 1 px told as one). */
function tlTitle(bd) {
  if (!bd || !D.swaps) return '';
  return `${bSay(bd)} (${bName(bd)}), ${T0W} ±${WMS / 3600000}h (JA1, solved to 0.05 ms): ${bd.events.length ? bEvents(bd).join('; ') : 'holds the whole window'}`;
}
const dlKey = (m, r) => { const [cl, h] = dlOf(m, r); return `${cl}|${h}`; };
const entry = (k, a = 1) => { const i = k.indexOf('|'); const cl = k.slice(0, i), h = k.slice(i + 1); return h ? `<span class="kl-e${cl ? ` ${cl}` : ''}"${a < 1 ? ` style="opacity:${r3(a)}"` : ''}>${h}</span>` : ''; };
const stack = (lst, cls = '') => `<span class="kl-st${cls ? ` ${cls}` : ''}">${lst.filter((e) => e.a > 0.001).map((e) => entry(e.k, e.a)).join('')}</span>`;
const keyKey = (name) => `kx|${esc(name)}`;
const VAC = `t3|vacant · use ${sa('sthira kāraka')}`;
function rowLabel(m, r) {
  const g = GR[r.planet]; const mates = tieMates(m, r);
  const parts = [`${r.karaka} ${KNAME[r.karaka] || r.karaka}${mates.length ? `, shared with ${mates.map((q) => GR[q.planet].en).join(' and ')}` : ''}`, `${g.en} ${g.iast}`, `advancement ${fAdv(r.tadv).trim()}`];
  if (r.tieNext) parts.push(`tie with ${GR[m.rows[r.next].planet].en}`);
  else if (r.next !== null) parts.push(`margin to the next rank ${fSec(r.delta)}`);
  if (r.swapU) parts.push(`within ${uTxt()}: ${evWords(r.flag)}`);
  return parts.join(', ');
}
const TL_HEAD_T = `Changes: a split line per kāraka boundary, drawn on the row boundary between the two kārakas (the ladder's margin step), over ${T0W} ±${WMS / 3600000}h (${TLW / (2 * WMS / 3600000)} px per hour). The vertical rule is ${T0}, the caution zone ±U (drawn when at least 3 px wide), and each ◆ an instant at which the boundary changes: a graha passes another, a tie starts or ends, or a sign is entered (JA1, solved to 0.05 ms; caution inside ±U). The nearest ◆ carries its offset and the graha that moves.`;
const selOf = () => { const fz = K.bus.state.focus; return fz && fz.kind === 'graha' ? fz.id : null; };
/** The traditional Cara kāraka table (its own panel, I1): Kāraka · Graha · Advanced, the kārakāṃśa below. The rows are
    the keyboard's (roving tabindex: ↑ / ↓ preview, Enter / Space select); their 28 px are the ladder's rows. */
function tradHtml(m) {
  const selId = selOf(); const T = m.table; const tabRow = Math.max(0, T.findIndex((a) => a.planet === selId));
  let body = '';
  for (let i = 0; i < NMAX; i++) {
    const a = T[i];
    if (!a) { body += `<tr class="gap" data-slot="${i}" aria-hidden="true"><td class="key">${stack([])}</td><td colspan="2"></td></tr>`; continue; }
    const r = m.rows[i]; const ak = a.karaka === m.names[0];
    const keyTd = `<td class="key" title="${esc(KNAME[a.karaka] || a.karaka)}">${stack([{ k: keyKey(a.karaka), a: 1 }])}</td>`;
    if (!a.planet) { body += `<tr class="vac" data-slot="${i}" data-rank="${i}" data-karaka="${esc(a.karaka)}" aria-label="${esc(`${a.karaka} ${KNAME[a.karaka]}: vacant, use the sthira kāraka`)}">${keyTd}<td colspan="2" class="vt">${stack([{ k: VAC, a: 1 }])}</td></tr>`; continue; }
    const sel = a.planet === selId; const lab = rowLabel(m, r);
    body += `<tr class="${ak ? 'ak' : ''}${sel ? ' sel' : ''}" data-slot="${i}" data-id="${a.planet}" data-rank="${i}" data-karaka="${esc(a.karaka)}" data-adv="${a.advancement}" tabindex="${i === tabRow ? 0 : -1}"${sel ? ' aria-current="true"' : ''} data-al="${esc(lab)}" aria-label="${esc(lab + (sel ? ', selected' : ''))}">`
      + keyTd + `<td class="gc" title="${esc(GR[a.planet].en)}"><span class="gab">${a.planet}</span><span class="gname">${sa(GR[a.planet].iast)}</span></td>`
      + `<td class="r"><span class="num lon adv">${fAdv(a.advancement)}</span></td></tr>`;
  }
  const cs = m.kk.candidates; const lab = `Kārakāṃśa: ${cs.map((k) => `${m.names[0]} ${GR[k.planet].en}, navāṃśa ${SIGNS[k.d9Sign].en}`).join('; ')}`;
  return `<table class="ptable ktable ctable kl-tt" data-s="${m.s}" aria-label="Cara kārakas, scheme ${esc(SCHEME_SEG[m.s])}">${TT_COLS}`
    + `<thead><tr><th scope="col">Kāraka</th><th scope="col">Graha</th><th class="r" scope="col">Advanced</th></tr></thead>`
    + `<tbody>${body}<tr class="kk" data-kk="1" aria-label="${esc(lab)}"><td colspan="3" class="kkt" title="${esc(kkProv(m))}">${stack([{ k: kkKey(m), a: 1 }])}</td></tr></tbody></table>`;
}
const TT_COLS = '<colgroup><col style="width:72px"><col style="width:96px"><col style="width:100px"></colgroup>';
/** The ladder's own table (aria-hidden: the drawing, its gutter and its spoken list carry what it shows): the rows'
    rules and washes, the Margin column and the split line's cells. */
function tableHtml(m, g) {
  const selId = selOf(); const T = m.table;
  let body = '';
  for (let i = 0; i < NMAX; i++) {
    const a = T[i];
    if (!a) { body += `<tr class="gap" data-slot="${i}"><td colspan="4"></td></tr>`; continue; }
    const r = m.rows[i]; const ak = a.karaka === m.names[0]; const bd = m.B.find((x) => x.i === i); const tlT = tlTitle(bd);
    const tlTd = `<td class="tl"${tlT ? ` title="${esc(tlT)}"` : ''}></td>`;
    if (!a.planet) { body += `<tr class="vac" data-slot="${i}" data-rank="${i}" data-karaka="${esc(a.karaka)}"><td class="g"></td><td class="plot"></td><td></td>${tlTd}</tr>`; continue; }
    const [, , dlT] = dlOf(m, r);
    body += `<tr class="${ak ? 'ak' : ''}${a.planet === selId ? ' sel' : ''}" data-slot="${i}" data-id="${a.planet}" data-rank="${i}" data-karaka="${esc(a.karaka)}" data-adv="${a.advancement}">`
      + `<td class="g"></td><td class="plot"></td><td class="r dl"${dlT ? ` title="${esc(dlT)}"` : ''}>${stack([{ k: dlKey(m, r), a: 1 }])}</td>${tlTd}</tr>`;
  }
  const strip = kkStrip(m.kk);
  return `<table class="ptable ktable ctable kl-lt" aria-hidden="true" style="width:${g.W + 16}px">${colgroup(g)}`
    + `<thead><tr><th></th><th title="F6 in-sign ruler, 0–30°: x = x₀ + ${g.P}·d/30° (${(g.P / 30).toFixed(3)} px per degree, linear)">0–30° in sign</th><th class="r" title="Δ to next: the row's advancement minus the next rank's, as printed (the difference of the two truncated values, so it closes with them); “may swap” when the two may change places within ±U">Δ to next</th>`
    + `<th class="tlh" title="${esc(TL_HEAD_T)}">Changes</th></tr></thead>`
    + `<tbody>${body}<tr class="kk" data-kk="1"><td class="g"></td><td class="plot${strip ? '' : ' kkm'}" title="${esc(kkProv(m))}">${strip ? '' : stack([{ k: kkKey(m, true), a: 1 }])}</td><td colspan="2" class="kkr" title="${esc(kkrTitle(m))}">${stack([{ k: kkrKey(m), a: 1 }])}</td></tr>`
    + `<tr class="axis"><td colspan="4"></td></tr></tbody></table>`;
}
const colgroup = (g) => `<colgroup><col style="width:${COL.gut + COL.gap + 8}px"><col style="width:${g.P}px"><col style="width:${COL.delta}px"><col style="width:${COL.tl + 8}px"></colgroup>`;
/** The strip draws when every candidate's sign has the same nine navāṃśas (one candidate, or a shared AK whose signs
    agree: Cn and Sc both run Cn … Pi). */
const kkStrip = (kk) => kk.candidates.every((k) => k.navamsaParts.join() === kk.candidates[0].navamsaParts.join());
const kkProv = (m) => { const cs = m.kk.candidates; const many = cs.length > 1;
  return `karakas.karakamsha (jaimini-misc §6.2): the navāṃśa sign of the AK from its actual longitude${many ? `; the AK is shared, so every candidate is shown${new Set(cs.map((k) => k.d9Sign)).size === 1 ? ` (all give ${SIGNS[cs[0].d9Sign].iast})` : ' (they differ: the kārakāṃśa is ambiguous)'}` : ''}; checked against ${CHART_NAME}'s D9 and the engine dump`; };
/** The kārakāṃśa in words: the traditional table's row (in full), or the ladder's plot cell (short: no label). */
const kkKey = (m, short) => { const cs = m.kk.candidates; const ak = m.names[0]; const one = new Set(cs.map((k) => k.d9Sign)).size === 1; const lead = short ? '' : `<span class="kk-k">${sa('Kārakāṃśa')}</span><span class="sep">·</span>`;
  if (one) { const k = cs[0]; return `|${lead}${esc(ak)} <b>${cs.map((x) => x.planet).join(', ')}</b> → D9 <b>${SIGNS[k.d9Sign].abbr}</b>${cs.length === 1 ? ` ${sa(SIGNS[k.d9Sign].iast)}` : ''}`; }
  return `|${lead}${cs.map((k) => `<b>${k.planet}</b> → <b>${SIGNS[k.d9Sign].abbr}</b>`).join('<span class="sep">·</span>')}`; };
/** The ladder's kārakāṃśa row, right of the strip: the AK and its D9 sign, as the spec's row text (“AK Sa → D9 Cp”;
    the strip's own label is in the gutter), in the labels' script (K.label). */
const LBL = (h) => (K.label.hi ? `<span lang="sa-Deva">${h}</span>` : h);
const kkrKey = (m) => { const cs = m.kk.candidates; if (!kkStrip(m.kk)) return '|'; const one = new Set(cs.map((k) => k.d9Sign)).size === 1;
  return one ? `|${esc(m.names[0])} ${LBL(cs.map((x) => K.label.graha(x.planet)).join(', '))} → D9 <b>${LBL(K.label.sign(cs[0].d9Sign))}</b>`
    : `|${cs.map((k) => `${LBL(K.label.graha(k.planet))} → <b>${LBL(K.label.sign(k.d9Sign))}</b>`).join('<span class="sep">·</span>')}`; };
const kkrTitle = (m) => { const cs = m.kk.candidates; if (!kkStrip(m.kk)) return ''; const signs = [...new Set(cs.map((k) => SIGNS[k.sign].iast))];
  return `The nine navāṃśas of ${signs.join(' and of ')}${signs.length > 1 ? ' (the same nine)' : ''}, the sign of the AK ${cs.map((k) => k.planet).join(', ')}, on the same 0–30° ruler: they apply to the AK's sign only, not to the other grahas above them`; };

/* ---------------------------------------------------------------------------------------------
   Drawing helpers
   --------------------------------------------------------------------------------------------- */
/** 1-D label spreader: centres c_i with neighbours ≥ (w_i + w_j)/2 + gap apart, each cluster centred on the mean of its
    true positions, the whole run kept inside [lo, hi]. items [{x, w}] → centres in input order. */
function spread1d(items, gap, lo, hi) {
  const idx = items.map((it, k) => k).sort((a, b) => items[a].x - items[b].x); const cl = [];
  const span = (cs) => { const o = [0]; for (let k = 1; k < cs.length; k++) o.push(o[k - 1] + (items[cs[k - 1]].w + items[cs[k]].w) / 2 + gap); return o; };
  const place = (cs) => { const o = span(cs); const mo = o.reduce((s, v) => s + v, 0) / o.length; const mx = cs.reduce((s, k) => s + items[k].x, 0) / cs.length; return o.map((v) => v - mo + mx); };
  for (const k of idx) {
    cl.push({ cs: [k], at: [items[k].x] });
    for (;;) { const a = cl[cl.length - 2], b = cl[cl.length - 1]; if (!a) break;
      const la = a.cs[a.cs.length - 1], fb = b.cs[0]; if (b.at[0] - a.at[a.at.length - 1] >= (items[la].w + items[fb].w) / 2 + gap - 1e-9) break;
      const cs = a.cs.concat(b.cs); cl.splice(cl.length - 2, 2, { cs, at: place(cs) }); }
  }
  const out = new Array(items.length);
  const all = cl.flatMap((q) => q.cs.map((k, j) => ({ k, x: q.at[j] })));
  const first = all[0], last = all[all.length - 1]; let sh = 0;
  if (first && first.x - items[first.k].w / 2 < lo) sh = lo - (first.x - items[first.k].w / 2);
  if (last && last.x + items[last.k].w / 2 + sh > hi) sh = hi - (last.x + items[last.k].w / 2);
  for (const a of all) out[a.k] = a.x + sh;
  return out;
}
const LAB_FONT = '600 11px Inter';
/** Draw fn's marks at opacity a (a group per layer); nothing at all below 0.001, so invisible marks are never audited. */
function alpha(S, a, fn) {
  if (a >= 0.999) return fn(); if (a <= 0.001) return undefined;
  const L = ['back', 'fill', 'line', 'ink', 'text', 'top']; L.forEach((l) => S.add(l, `<g opacity="${r3(a)}">`)); const v = fn(); L.forEach((l) => S.add(l, '</g>')); return v;
}
const rectD = (x, y, w, h) => `M${r3(x)} ${r3(y)}H${r3(x + w)}V${r3(y + h)}H${r3(x)}Z`;
/** A rounded rectangle as one path (a fill and its frame share it, so no corner leaks). */
const rrectD = (x, y, w, h, r) => `M${r3(x + r)} ${r3(y)}H${r3(x + w - r)}A${r} ${r} 0 0 1 ${r3(x + w)} ${r3(y + r)}V${r3(y + h - r)}A${r} ${r} 0 0 1 ${r3(x + w - r)} ${r3(y + h)}H${r3(x + r)}A${r} ${r} 0 0 1 ${r3(x)} ${r3(y + h - r)}V${r3(y + r)}A${r} ${r} 0 0 1 ${r3(x + r)} ${r3(y)}Z`;
/** The axis: baseline and 5° ticks 5 px in --chart-line, 1° ticks 3 px in their own lighter class. */
function axis(S, g) {
  const y = g.axTop; S.line('line', [g.x0, y], [g.xr, y], 'kl-ax');
  for (let d = 0; d <= 30; d++) { const x = g.X(d); S.line('line', [x, y], [x, y + (d % 5 ? 3 : 5)], d % 5 ? 'kl-ax1' : 'kl-ax', ` data-d="${d}"`);
    if (d % 5 === 0) { S.text('text', x, y + 12.5, [[`${d}°`, '400 10px Inter']], 'kl-ax-t', { anchor: 'middle', vc: true }); S.count('axisLabels'); } }
}
/** 5° guides over the rank rows (furniture), to y1. Strokes stay in the drawing (the under-layer holds fills only, so
    every stroke is in svg.inst and the Increase Contrast audit measures it). */
function guides(S, g, y1, avoid) { for (let d = 0; d <= 30; d += 5) S.broken('line', [g.X(d), HEAD], [g.X(d), y1], avoid, 'kl-gd', ` data-d="${d}"`); }
/** The gutter (I8: the drawing reads alone): each rank row's kāraka at the left (the AK bold), its graha at the right
    of the gutter (K.label: Devanagari under ?labels=hi), the kārakāṃśa row's name. The graha label carries the row's
    values (data-adv, data-karaka), held equal to the traditional table's row by K.audit.eq. */
const GG_FONT = '600 11px Inter'; const gkFont = (ak) => `${ak ? 600 : 500} 10px Inter`;
const LANG = () => (K.label.hi ? K.label.lang : undefined);
function gutterKaraka(S, k, y, a, ak) { if (!k) return; alpha(S, a, () => S.text('text', 0, y, [[k, gkFont(ak)]], `kl-gk${ak ? ' ak' : ''}`, { vc: true, title: KNAME[k] || k })); }
function gutterGraha(S, r, y, a, leaving) {   // leaving (a SHIFT's leaving row): no data-id, it has no table row now
  alpha(S, a, () => S.text('text', COL.gut, y, [[K.label.graha(r.planet), GG_FONT]], `kl-gg${leaving ? '' : ' rv'}`, { anchor: 'end', vc: true, lang: LANG(),
    data: leaving ? { leaving: r.planet } : UNK ? { id: r.planet, holds: r.holds.join(' '), lo: r.lo, hi: r.hi } : { id: r.planet, adv: r.adv, karaka: r.karaka, rank: r.i }, title: `${GR[r.planet].iast} (${GR[r.planet].en})` }));
}
function gutterKk(S, g, a = 1) { alpha(S, a, () => S.text('text', 0, g.kkTop + 14, [[K.label.hi ? 'कारकांश' : 'Kārakāṃśa', '400 10px Inter']], 'kl-gk kk', { vc: true, lang: LANG(), title: 'Kārakāṃśa: the navāṃśa sign of the Ātmakāraka (jaimini-misc §6.2)' })); }
function gutter(S, g, m, a = 1) {
  for (let i = 0; i < m.table.length; i++) { const t = m.table[i]; gutterKaraka(S, t.karaka, g.yc(i), a, t.karaka === m.names[0] && !!t.planet); }
  for (const r of m.P) gutterGraha(S, r, g.yc(r.i), a);
  gutterKk(S, g, a);
}
/** A pointer target (≥ 24 px, kit S.hit) that names a thin mark on hover: its <title> is the mark's spoken line. */
function titledHit(S, box, attrs, title) { const b = S.hit(box, attrs); const L = S.L.hit; L[L.length - 1] = L[L.length - 1].replace(/\/>$/, `><title>${esc(title)}</title></rect>`); return b; }
/** A graha row's target box (26 px high). Its keyboard ring is the target's own 2 px stroke (the kit's .hit.kr), so
    the box sits off the text: from x = −RING_OUT, in the card's 8 px bleed, so the ring's left stroke (x −8 … −6) lies
    on the row's own left edge, exactly over the selected row's 2 px accent bar (td:first-child, from x = −8) rather
    than beside it (the gutter's kāraka key starts at x = 0), to RING_END past the plot's end, between a label that
    can end on it (Rāhu's “d …” at the sign's end) and the Δ column's widest words (“may swap”, from 8 px past it);
    ringAudit holds every glyph ≥ 2 px clear of the ring. During Show how's steps the plot is the derivation's, not
    the rows' (a tick there is not on its rank row), so the targets keep to the gutter (narrow). */
const RING_OUT = 7, RING_END = 4;
const rowBox = (g, i, narrow) => [-RING_OUT, g.top(i) + 1, (narrow ? COL.gut : g.xr) + RING_END, g.top(i) + ROW - 1];
/** One pointer and keyboard target per graha row (gutter and plot, 26 px high): one Tab stop for the drawing, ↑ / ↓
    between the rows (the kit's roving tabindex; each move REVEALs that row's graha, as hover does: keyReveal), Enter /
    Space select. */
function rowHits(S, g, m, narrow = false) {
  const sel = selOf();
  // birth time unknown: a row is a graha's target only when one graha holds it all day (a row that changes hands has
  // no single graha to select; its holders are named in its label, its table row and the spoken list)
  for (const r of m.P) { if (!r.planet) continue; S.hit(rowBox(g, r.i, narrow), ` data-hit="graha" data-gid="${r.planet}" role="button" tabindex="-1" aria-pressed="${r.planet === sel}" aria-label="${esc(UNK ? uLabel(m, r) : rowLabel(m, r))}"`); }
}

/* ---------------------------------------------------------------------------------------------
   The ladder's parts. A graha's marks follow its row (y, a); a pair's marks (its margin step or tie join) follow the
   two rows; the split column, the magnifier and the kārakāṃśa strip are sets, each at its own opacity.
   --------------------------------------------------------------------------------------------- */
const CAP_MIN = 6;    // a band's caution end caps where the band is ≥ 4 px wider than the 2 px tick
const BAND_MIN = 2.5; // a range under 2.5 px sits under the tick: not drawn (anywhere, the magnifier included)
const BAND_H = 8;     // a band is the tick's height (16), so it never rims the tick
/** How the ±U range [lo, hi] of a row draws at ruler width w: 'band' (wash and caps), 'bracket' (a 1 px caution
    bracket: under CAP_MIN a capless wash would only rim the tick), or null (under BAND_MIN). */
const bandKind = (w) => (w >= CAP_MIN ? 'band' : w >= BAND_MIN ? 'bracket' : null);
/** The ±U advancement band(s) of row r at centre y on the ruler: the wash under the guides (the 'back' layer, so the
    guides stay on it and the row wash tints it), solid caution end caps over it; a narrow range as a bracket. */
function band(S, g, r, y, extra = '') {
  if (!r.range) return; const id = ` data-id="${r.planet}"`; const y0 = y - BAND_H, y1 = y + BAND_H;
  for (const [lo, hi] of r.range.intervals) {
    const xa = g.X(lo), xb = g.X(hi); const kind = bandKind(xb - xa); const iv = ` data-iv="${lo},${hi}"`;
    if (!kind) { S.count('bandsUnderTick'); continue; }
    if (kind === 'band') {
      S.fill('back', rectD(xa, y0, xb - xa, y1 - y0), 'kl-band rv', `${id}${iv}${extra}`);
      S.line('line', [xa, y0], [xa, y1], 'kl-band-e rv', `${id} data-edge="${lo}"${extra}`); S.line('line', [xb, y0], [xb, y1], 'kl-band-e rv', `${id} data-edge="${hi}"${extra}`);
    } else { // two 4 px caps joined at the tick's mid-height (the tick covers the middle of the join)
      S.line('line', [xa, y], [xb, y], 'kl-band-e rv', `${id} data-a="${lo}" data-b="${hi}"${iv}${extra}`);
      S.line('line', [xa, y - 2], [xa, y + 2], 'kl-band-e rv', `${id} data-edge="${lo}"${extra}`); S.line('line', [xb, y - 2], [xb, y + 2], 'kl-band-e rv', `${id} data-edge="${hi}"${extra}`);
    }
    S.count(kind === 'band' ? 'bands' : 'brackets');
  }
}
/** Rāhu's reversal marks: the open circle at his actual degree d, labelled “d 10°25′16.6″” (d to the precision at
    which the printed pair adds up, fRaD), the construction line to his tick ending in a 3 px arrowhead (the direction
    of the count) with “30° − d” just before it (what the line does), and, on his REVEAL only, a short dashed mirror at
    15° where the line crosses it (d ↦ 30° − d is a reflection about 15°). */
function rahuMarks(S, g, r, y, avoid, leaving) {
  const x = g.X(r.adv), xd = g.X(r.deg); const id = ` data-id="${r.planet}"`; const s = Math.sign(x - xd) || 1;
  S.circle('ink', xd, y, 2.5, 'kl-ra rv', `${id} data-deg="${r.deg}"`); S.count('rahuCircle');
  const dT = fRaD(r.deg, r.adv); const lab = [[`d ${dT}`, '400 10px Inter']]; const w = S.measure(lab).w;
  // the label sits beyond the circle, away from the tick; where the plot ends it sits between, and the line yields
  const far = s > 0 ? xd - 6.5 - w >= g.x0 : xd + 6.5 + w <= g.xr;
  const lx = far ? (s > 0 ? xd - 6.5 : xd + 6.5) : (s > 0 ? xd + 6.5 : xd - 6.5);
  const t = S.text('text', lx, y, lab, 'kl-ra-t rv', { anchor: (s > 0) === far ? 'end' : 'start', vc: true, data: leaving ? { rad: dT } : { id: r.planet, rad: dT },
    title: `${GR.Ra.iast} at d = ${dT} of ${SIGNS[r.sign].iast} (the open circle, printed to the precision at which 30° − d gives the advancement printed beside it). He moves backward through the signs, so he is ranked from the sign's end: his advancement, ${fAdv(r.adv).trim()} (the tick), is 30° − d truncated to the whole arcsecond (the engine's order: reverse, then truncate).` });
  const av = avoid.concat([grow(t.box, 2)]); const boxes = [grow(t.box, 1)];
  if (Math.abs(x - xd) > 12) {
    const xe = x - s * 2.5, xh = xe - s * 3; // the arrowhead: tip 2.5 px short of the tick's centre, 3 px long, 4 px wide
    // “30° − d” just before the arrowhead, where the line has room for it (else the words stay in the titles)
    const rl = [[`30° ${J.MINUS} d`, '400 10px Inter']]; const rw = S.measure(rl).w; const ra = xh - s * 4; const rb = ra - s * rw;
    const nb = [Math.min(ra, rb) - 2, y - 7, Math.max(ra, rb) + 2, y + 7];   // its box, clear of every mark already drawn (a loupe, a label)
    const clear = !avoid.some((q) => q[0] < nb[2] && nb[0] < q[2] && q[1] < nb[3] && nb[1] < q[3]);
    const room = clear && (s > 0 ? rb >= Math.max(xd + 4.5, t.box[2]) + 10 : rb <= Math.min(xd - 4.5, t.box[0]) - 10);
    if (room) { const tr = S.text('text', ra, y, rl, 'kl-ra-t rv', { anchor: s > 0 ? 'end' : 'start', vc: true, data: leaving ? {} : { id: r.planet }, title: `The tick is at 30° − d: ${fAdv(r.adv).trim()} advanced (floor(30° − d), truncated to the arcsecond after the reversal)` });
      av.push(grow(tr.box, 2)); boxes.push(grow(tr.box, 1)); S.count('rahuNote'); }
    S.broken('line', [xd + s * 4.5, y], [xh, y], av, 'kl-cons rv', id);
    S.fill('line', `M${r3(xe)} ${r3(y)}L${r3(xh)} ${r3(y - 2)}L${r3(xh)} ${r3(y + 2)}Z`, 'kl-arw rv', id); S.count('rahuArrow');
    const xm = g.X(15); if (Math.abs(xm - xd) > 6 && Math.abs(xm - x) > 6) { S.broken('line', [xm, y - 5], [xm, y + 5], av, 'kl-cons kl-mir rv', `${id} data-d="15"`); S.count('mirrorTick'); }
  }
  return boxes;
}
/** The tick of row r at y. */
function tick(S, g, r, y) {
  const x = g.X(r.adv);
  S.line('ink', [x, y - 8], [x, y + 8], 'kl-tk rv', ` data-id="${r.planet}" data-adv="${r.adv}" data-rank="${r.i}" data-karaka="${esc(r.karaka)}"`); S.count('ticks');
  return [x - 3, y - 10, x + 3, y + 10];
}
/** The pairs of consecutive participants: the margin step (or tie join) between them. A pair's marks are the same in
    every scheme it appears in, so a SHIFT keeps it on screen and moves it with its rows. */
function pairsOf(m) {
  const out = [];
  for (const r of m.P) { if (r.next === null) continue; const q = m.rows[r.next]; out.push({ m, r, q, key: [r.planet, q.planet, r.tieNext ? 't' : ''].join('|') }); }
  return out;
}
const diamond = (x, y, s) => `M${r3(x)} ${r3(y - s)}L${r3(x + s)} ${r3(y)}L${r3(x)} ${r3(y + s)}L${r3(x - s)} ${r3(y)}Z`;
/** A pair's marks with its upper row at yr and its lower row at yq. */
function pairMarks(S, g, pr, yr, yq, avoid = []) {
  const { r, q } = pr; const xa = g.X(r.adv), xb = g.X(q.adv);
  if (r.tieNext) { S.line('line', [xa, yr + 8], [xa, yq - 8], 'kl-mg rv', ` data-id="${r.planet}" data-tie="${q.adv}" data-d="${r.adv}"`); S.count('tieJoins'); return; }
  const yb = yr + 14;
  S.line('line', [xa, yr + 8], [xa, yb], 'kl-mg rv', ` data-id="${r.planet}" data-d="${r.adv}"`);
  S.broken('line', [xb, yb], [xb, yq - 8], avoid, 'kl-mg rv', ` data-id="${q.planet}" data-d="${q.adv}"`);   // across a vacant row, around its words
  if (xa - xb > 0.25) S.line('line', [xb, yb], [xa, yb], 'kl-mg rv', ` data-id="${r.planet}" data-a="${q.adv}" data-b="${r.adv}"`);
  S.count('margins');
}
/** The split column: one hairline per kāraka boundary ON its row boundary (yOf(bd)), a diamond at every change of
    that boundary within ±W, and once for the whole column the birth rule and the ±U zone (wash under the table's row
    washes, two full-height caution caps; drawn when ≥ 3 px wide). The nearest change is labelled in the drawing, just
    under its diamond, with its offset and its passer (“+1h 24m Mo”: from the record's kind and moves, never inferred),
    so the fragility reads without the caption (I8). Rules and caps break 1 px around the diamonds and the label; one
    record on adjacent boundaries is joined by a short vertical (one event). */
const TL_U_MIN = 3;
const tlU = (g) => !!UMS && g.T(UMS) - g.T(-UMS) >= TL_U_MIN - 1e-6;
/** Who a record names on the split line: the graha(s) that rise (a crossing), that join a tie, whose tie ends, or
    that change sign (the generator's typing). */
function evWho(e) {
  const rank = (k) => e.names.indexOf(k);
  const ids = e.kind === 'cross' ? e.moves.filter((x) => rank(x.to) < rank(x.from)).map((x) => x.p) : e.kind === 'wrap' ? e.wrapped : e.moves.map((x) => x.p);
  return [...new Set(ids)];
}
const whoTxt = (ids) => `${ids.slice(0, 2).map((p) => K.label.graha(p)).join(' ')}${ids.length > 2 ? ` +${ids.length - 2}` : ''}`;
function splitColumn(S, g, m, yOf, hits = false) {
  if (!D.swaps || !m.B.length) return;
  const ys = m.B.map((bd) => yOf(bd)); const yA = Math.min(...ys) - 7, yB = Math.max(...ys) + 7; const x0 = g.tl0, x1 = g.tl0 + g.tlW;
  const dms = []; for (const bd of m.B) for (const e of bd.events) dms.push({ e, bd, x: g.T(e.atMs), y: yOf(bd) });
  const knock = dms.map((d) => [d.x - 4, d.y - 4, d.x + 4, d.y + 4]);
  // the nearest change's label: under the top diamond of the record nearest the birth, inside the column
  const nd = m.near ? dms.filter((d) => d.e === m.near).sort((p, q) => p.y - q.y)[0] : null;
  if (nd) { const inU = !!UMIN && Math.abs(nd.e.atMs) <= UMS; const lab = [[`${fOff(nd.e.atMs)} ${whoTxt(evWho(nd.e))}`, '500 10px Inter']]; const w = S.measure(lab).w;
    const cx = Math.min(x1 - w / 2, Math.max(x0 + w / 2, nd.x)); const ly = nd.y + 11;
    const t = S.text('text', cx, ly, lab, `kl-evt${inU ? ' cau' : ''}`, { anchor: 'middle', vc: true, lang: LANG(),
      title: `The nearest change of any kāraka boundary: ${evAt(nd.e)}, on ${bSay(nd.bd)} (JA1, solved to 0.05 ms)${inU ? `; within ${uTxt()}` : ''}` });
    knock.push(grow(t.box, 1.5)); S.count('splitLabels'); }
  const lb = nd ? knock[knock.length - 1] : null;   // the label's box: the ±U zone's wash stops at it, as the rules do
  m.B.forEach((bd, k) => S.line('line', [x0, ys[k]], [x1, ys[k]], 'kl-tl', ` data-b="${bd.b}"`));
  if (tlU(g)) { const xa = g.T(-UMS), xb = g.T(UMS);
    const cut = lb && lb[0] < xb && xa < lb[2] && lb[1] < yB && yA < lb[3] ? [[yA, lb[1]], [lb[3], yB]].filter(([a, b]) => b - a > 0.5) : [[yA, yB]];
    for (const [a, b] of cut) S.fill('back', rectD(xa, a, xb - xa, b - a), 'kl-band', ' data-tlu="1"'); S.count('tlBands');
    // caps the column's height where the zone is wide enough to read between them; narrower (3 px at ±15m on 72 px
    // for ±6h), full-height caps and the birth rule between them would read as one thick bar, so the caps are 4 px
    // stubs at the zone's ends (a bracket, as on the ticks) and the wash carries its extent
    const cap = (x, ms) => (xb - xa >= CAP_MIN ? S.broken('line', [x, yA], [x, yB], knock, 'kl-band-e', ` data-ms="${ms}"`)
      : [[yA, yA + 4], [yB - 4, yB]].forEach(([y0, y1]) => S.line('line', [x, y0], [x, y1], 'kl-band-e', ` data-ms="${ms}"`)));
    cap(xa, -UMS); cap(xb, UMS); }
  S.broken('line', [g.T(0), yA], [g.T(0), yB], knock, 'kl-tl0', ' data-ms="0"');
  for (const d of dms) { const nb = m.B.find((q) => q.b === d.bd.b + 1); if (nb && d.e.bounds.includes(nb.b)) S.broken('line', [d.x, d.y + 3.5], [d.x, yOf(nb) - 3.5], knock.slice(dms.length), 'kl-tlc', ` data-ms="${d.e.atMs}"`); }
  for (const d of dms) { S.fill('ink', diamond(d.x, d.y, 3), `kl-ev${Math.abs(d.e.atMs) <= UMS ? ' cau' : ''}`, ` data-ms="${d.e.atMs}" data-b="${d.bd.b}"`); S.count('splitEvents'); }
  // each ◆ names itself on hover (I6: a 24 px target over the 6 px mark, titled with its spoken line)
  if (hits) for (const d of dms) { titledHit(S, [d.x - 3, d.y - 3, d.x + 3, d.y + 3], ` data-ev="${d.e.atMs}" data-b="${d.bd.b}"`, `${evAt(d.e)}, on ${bSay(d.bd)}`); S.count('evHits'); }
}
/** The split column's own axis (scheme-free, drawn once): its baseline and ticks at the window's ends and T0, the
    birth (the birth day's 0h, 12h and 24h when the time is unknown), the ends labelled; and the head of the rule at T0
    named “birth ±U” (U from the intake record; a test vector: “instant ±U”, the reference chart's U applied to the
    vector's instant), so the rule and the zone read without the caption. */
function tlAxis(S, g) {
  if (!D && !UNK) return; if (!UNK && !D.swaps) return;
  const y = g.axTop; const x0 = g.tl0, x1 = g.tl0 + g.tlW; S.line('line', [x0, y], [x1, y], 'kl-ax');
  const T = UNK ? g.TD : g.T; const ends = UNK ? [0, KD.day.dayMs / 2, KD.day.dayMs] : [-WMS, 0, WMS]; const key = UNK ? 'data-dms' : 'data-ms';
  for (const ms of ends) S.line('line', [T(ms), y], [T(ms), y + (ms === ends[1] ? 3 : 5)], ms === ends[1] ? 'kl-ax1' : 'kl-ax', ` ${key}="${ms}"`);
  const lo = UNK ? '0h' : `${J.MINUS}${WMS / 3600000}h`, hi = UNK ? '24h' : `+${WMS / 3600000}h`;
  S.text('text', x0, y + 12.5, [[lo, '400 10px Inter']], 'kl-ax-t', { anchor: 'start', vc: true, title: UNK ? 'Local midnight at the start of the birth day' : `${WMS / 3600000} hours before ${T0}` });
  S.text('text', x1, y + 12.5, [[hi, '400 10px Inter']], 'kl-ax-t', { anchor: 'end', vc: true, title: UNK ? 'Local midnight at the end of the birth day' : `${WMS / 3600000} hours after ${T0}` });
  S.count('tlAxisLabels', 2);
  if (!UNK) { const t = UMIN ? `${T0W} ${uTxt()}` : T0W;
    S.text('text', g.T(0), HEAD + 10, [[t, '400 10px Inter']], 'kl-tlh-t', { anchor: 'middle', vc: true,
      title: `The vertical rule is ${T0}; ${UMIN ? `the caution zone about it is ±U = ${UMIN}m (${U_SRC})${tlU(g) ? '' : `, ${r3(g.T(UMS) - g.T(-UMS))} px wide here, so it is not drawn`}` : `no tolerance: ${U_SRC}`}. A ◆ inside the zone is a change within the tolerance.` }); }
}
/** The magnifier for a pair that may swap within ±U (JA1 crossing of rank k and k + 1): the two rows' ticks, bands
    and step at ×Z on a local ruler centred on the pair, framed beside the pair's span in the same two rows (the pair's
    own bands stay on the ruler: the magnifier only adds). */
const ZOOMS = [10, 20, 30, 60, 120, 240, 600, 1200, 3600];
function loupeOf(m, g) {
  const r = m.P.find((q) => q.pairU); if (!r) return null; const n = m.rows[r.next];
  const gap = r.adv - n.adv; const Z = ZOOMS.find((z) => gap * g.ppd * z >= 16) || ZOOMS[ZOOMS.length - 1];
  const LW = 112; const dc = (r.adv + n.adv) / 2; const k = g.ppd * Z;
  const span = (q) => { const iv = q.range ? q.range.intervals.find(([a, b]) => q.adv >= a - 1e-12 && q.adv <= b + 1e-12) : null; return iv || [q.adv, q.adv]; };
  const lo = Math.min(span(r)[0], span(n)[0]), hi = Math.max(span(r)[1], span(n)[1]);
  const left = g.X(lo) - g.x0 > g.xr - g.X(hi); const bx = Math.round(left ? g.X(lo) - 12 - LW : g.X(hi) + 12) + 0.5;  // on the pixel grid
  if (bx < g.x0 - 0.5 || bx + LW > g.xr + 0.5) err(`instrument ${ID}: the magnifier leaves the plot (${r3(bx)}–${r3(bx + LW)})`);
  const lx = (d) => bx + LW / 2 + (d - dc) * k;
  const win = [dc - (LW / 2 - 1) / k, dc + (LW / 2 - 1) / k];
  return { s: m.s, r, n, Z, LW, dc, k, bx, lx, win, gap, key: `${m.s}|${r.planet}|${n.planet}|${Z}|${r3(bx)}` };
}
const loupeBox = (L, yr, yn) => [L.bx, yr - 10.5, L.bx + L.LW, yn + 10.5];
/** A row's band inside the magnifier: the same wash and caps at ×Z; an end beyond the window stays open, with a small
    caution chevron at the window's edge (the range continues), never a lighter wash. */
function loupeBand(S, L, q, y) {
  if (!q.range) return []; const id = ` data-id="${q.planet}"`; const y0 = y - BAND_H, y1 = y + BAND_H; const occ = [];
  for (const [lo0, hi0] of q.range.intervals) {
    const lo = Math.max(lo0, L.win[0]), hi = Math.min(hi0, L.win[1]); if (hi <= lo) continue; const xa = L.lx(lo), xb = L.lx(hi);
    if (xb - xa < BAND_MIN) { S.count('loupeBandsUnderTick'); continue; }
    S.fill('fill', rectD(xa, y0, xb - xa, y1 - y0), 'kl-band', `${id} data-lp="1"`);
    const end = (x, inside, d, side) => { if (inside) { S.line('line', [x, y0], [x, y1], 'kl-band-e', `${id} data-lx="${d}"`); occ.push(x); return; }
      const xi = x - side * 2.5; S.line('line', [xi, y - 3], [xi + side * 3, y], 'kl-band-e', id); S.line('line', [xi + side * 3, y], [xi, y + 3], 'kl-band-e', id); occ.push(xi, xi + side * 3); S.count('loupeOpenEnds'); };
    end(xa, lo0 >= L.win[0], lo0, -1); end(xb, hi0 <= L.win[1], hi0, 1);
  }
  return occ;
}
function drawLoupe(S, g, L, yr, yn) {
  const { r, n, lx } = L; const box = loupeBox(L, yr, yn); const id = ` data-id="${r.planet}"`; const R = 3; // --r-xs
  const d = rrectD(box[0], box[1], box[2] - box[0], box[3] - box[1], R);
  S.fill('fill', d, 'kl-lp-bg');   // its own surface: no row wash shows through; the frame is the same path
  const fk = S._reg([[box[0], box[1], box[2], box[1]], [box[2], box[1], box[2], box[3]], [box[2], box[3], box[0], box[3]], [box[0], box[3], box[0], box[1]]], 'kl-lp');
  S.fill('line', d, 'kl-lp', ` data-k="${fk}"`);   // the frame: a registered stroke (the crossing audit holds it)
  S.count('loupes'); (S.loupes || (S.loupes = [])).push(L); // the audit holds each mark to its loupe's map
  const occR = loupeBand(S, L, r, yr); const occN = loupeBand(S, L, n, yn);
  const xa = lx(r.adv), xb = lx(n.adv); const yb = yr + 14;
  // the zoom label: the spot nearest a side of the frame (the upper row first on a tie) that keeps 4 px clear of that
  // row's tick, band caps and chevrons; none free is an error (a mark would cut it)
  const zl = [[`×${L.Z}`, '400 10px Inter']]; const zw = S.measure(zl).w; const x0 = box[0] + 5, x1 = box[2] - 5;
  const rowMk = [[yr, [xa, ...occR]], [yn, [xb, ...occN]]];
  const clearOf = (x, w, mk, pad) => x >= x0 - 1e-6 && x + w <= x1 + 1e-6 && mk.every((q) => q < x - pad || q > x + w + pad);
  const zc = [[x0, 0], [x0, 1], [x1 - zw, 0], [x1 - zw, 1], ...[0, 1].flatMap((j) => rowMk[j][1].flatMap((q) => [[q + 5, j], [q - 5 - zw, j]]))];
  const zp = zc.filter(([x, j]) => clearOf(x, zw, rowMk[j][1], 4)).map(([x, j]) => [x, j, Math.min(x - x0, x1 - zw - x) + j * 0.5]).sort((p, q) => p[2] - q[2])[0];
  if (!zp) err(`instrument ${ID}: the magnifier ×${L.Z} has no spot clear of its marks`);
  const [zx, zj] = zp || zc[0]; const zy = rowMk[zj][0];
  // the gap: on the upper row, else on the lower, at least 6 px clear of that row's tick, caps and chevrons and of the
  // zoom label; where neither row has room (wide ±U bands fill the window) it is not drawn, and the zoom label's title
  // and the Δ column carry it
  const gp = r.delta; const gl = [[fSmallS(gp), '500 10px Inter']]; const gw = S.measure(gl).w;
  const place = (x0t, marks) => { const free = (c) => c >= x0 && c + gw <= x1 && marks.every(([a, b]) => b < c - 6 || a > c + gw + 6);
    for (const c of [x0t + 6, ...marks.map(([, b]) => b + 6.5)].sort((p, q) => p - q)) if (c >= x0t && free(c)) return c;
    for (const c of [x0t - 6 - gw, ...marks.map(([a]) => a - 6.5 - gw)].sort((p, q) => q - p)) if (c + gw <= x0t && free(c)) return c;
    return null; };
  const iv = (j) => [...rowMk[j][1].map((q) => [q, q]), ...(zj === j ? [[zx, zx + zw]] : [])];
  let gx = place(xa, iv(0)), gy = yr;
  if (gx === null) { gx = place(xb, iv(1)); gy = yn; }
  const zt = S.text('text', zx, zy, zl, 'kl-lp-t', { vc: true,
    title: `Magnifier ×${L.Z} around ${J.absDms(L.dc)} (1° = ${r3(L.k)} px): ${r.karaka} ${r.planet} ${fAdv(r.adv).trim()} and ${n.karaka} ${n.planet} ${fAdv(n.adv).trim()} are ${fSmallS(r.delta)} apart (as printed${gx === null ? '; the ±U bands leave no room to label the gap here' : ''})${r.flag ? `; JA1 ${evAt(r.flag)}, within ${uTxt()}` : ''}. A band end beyond the window is open, marked by a chevron.` });
  const gt = gx === null ? null : S.text('text', gx, gy, gl, 'kl-lp-t v', { vc: true, data: { mg: gp }, title: `${mgTitle(r, n, MODEL(L.s).table)}; drawn at the engine values' exact gap` });
  if (gt) S.count('loupeGapLabel');
  const av = [grow(zt.box, 2), ...(gt ? [grow(gt.box, 2)] : [])];
  S.broken('ink', [xa, yr - 8], [xa, yr + 8], av, 'kl-tk', `${id} data-lx="${r.adv}"`);
  S.broken('ink', [xb, yn - 8], [xb, yn + 8], av, 'kl-tk', ` data-id="${n.planet}" data-lx="${n.adv}"`);
  S.broken('line', [xa, yr + 8], [xa, yb], av, 'kl-mg', ` data-lx="${r.adv}"`); S.broken('line', [xb, yb], [xb, yn - 8], av, 'kl-mg', ` data-lx="${n.adv}"`);
  if (Math.abs(xa - xb) > 0.5) S.broken('line', [xb, yb], [xa, yb], av, 'kl-mg', ` data-la="${n.adv}" data-lb="${r.adv}"`);
}
/** The kārakāṃśa strip: the nine navāṃśas of the AK's sign on the same 0–30° ruler, frameless (the ninth dividers
    only; the row rule above and the axis below are its frame), every ninth named at its centre. The ninth under the
    AK's ACTUAL degree (for a Rāhu AK his open circle, not his 30° − d tick: jaimini-misc §6.2, PVR Chart 29) is the
    kārakāṃśa: filled, and indexed by a 2 px ink line at that degree (one per candidate when the AK is shared), full
    height, or as stubs above and below where it would come within 6 px of a name. The pointer from each candidate
    down to its index shows only while that graha is revealed. */
function kkMarks(S, g, kk, ptr, akYs) {
  if (!kkStrip(kk)) return; const cs = kk.candidates; const k0 = cs[0]; const yc = g.kkTop + 14; const X = (am) => g.X(am / 60);
  for (const q of [...new Set(cs.map((k) => k.part))]) S.fill('fill', rectD(X(NV[q]), yc - 7, X(NV[q + 1]) - X(NV[q]), 14), 'kl-nv-on rv', ` data-id="${cs.find((k) => k.part === q).planet}"`);
  for (let q = 0; q <= 9; q++) S.line('line', [X(NV[q]), yc - 7], [X(NV[q]), yc + 7], 'kl-nv', ` data-d="${NV[q] / 60}"`);
  const boxes = [];
  for (let q = 0; q < 9; q++) { const on = cs.some((k) => k.part === q); const sg = SIGNS[k0.navamsaParts[q]]; const at = cs.filter((k) => k.part === q);
    const t = S.text('text', X((NV[q] + NV[q + 1]) / 2), yc, [[K.label.sign(k0.navamsaParts[q]), `${on ? 600 : 400} 10px Inter`]], `kl-nv-t${on ? ' on' : ''}`,
      { anchor: 'middle', vc: true, lang: LANG(), data: { q, b0: NV[q], b1: NV[q + 1] }, title: `Navāṃśa ${q + 1} of ${[...new Set(cs.map((k) => SIGNS[k.sign].iast))].join(' and of ')} (${fArcmin(NV[q])}–${fArcmin(NV[q + 1])}): ${sg.iast}${at.length ? ` · ${at.map((k) => `${k.planet} at ${k.planet === 'Ra' ? `d ${raDText(k.deg)}` : J.absDms(k.deg)} of ${SIGNS[k.sign].iast}`).join(', ')} · the kārakāṃśa` : ''}` });
    boxes.push(t.box); }
  S.count('navamsaCells', 9);
  for (const k of cs) { const xi = g.X(k.deg); const id = ` data-id="${k.planet}" data-d="${k.deg}"`;
    const near = boxes.some((b) => xi > b[0] - 6 && xi < b[2] + 6);
    if (near) { S.line('ink', [xi, yc - 12], [xi, yc - 7], 'kl-ix rv', id); S.line('ink', [xi, yc + 7], [xi, yc + 12], 'kl-ix rv', id); }
    else S.line('ink', [xi, yc - 7], [xi, yc + 7], 'kl-ix rv', id);
    S.count('kkIndex');
    const ay = akYs && akYs[k.planet]; if (ptr && ay !== undefined) S.broken('line', [xi, ay], [xi, yc - (near ? 13.5 : 8.5)], ptr, 'kl-ptr rv', id); }
}
/** The whole ladder at rest (or its furniture only, for Show how's frames: o.ticks = false). */
function drawLadder(S, g, m, o = {}) {
  const L = loupeOf(m, g); const tickBoxes = [];
  for (const r of m.P) { band(S, g, r, g.yc(r.i)); if (o.ticks !== false) tickBoxes.push(tick(S, g, r, g.yc(r.i))); }
  const vac = vacantMarks(S, g, m);
  for (const pr of pairsOf(m)) pairMarks(S, g, pr, g.yc(pr.r.i), g.yc(pr.q.i), vac);
  splitColumn(S, g, m, (bd) => g.bnd(bd.i), o.hits !== false);
  if (L) drawLoupe(S, g, L, g.yc(L.r.i), g.yc(L.n.i));
  const avoid = L ? [grow(loupeBox(L, g.yc(L.r.i), g.yc(L.n.i)), 1)] : [];
  const ra = m.P.find((r) => r.planet === 'Ra'); const raBox = ra ? rahuMarks(S, g, ra, g.yc(ra.i), avoid.concat(S.boxes(2))) : [];
  const akYs = {}; for (const k of m.kk.candidates) { const r = m.P.find((q) => q.planet === k.planet); if (r) akYs[k.planet] = g.yc(r.i) + (r.planet === 'Ra' ? 4.5 : 10); }
  kkMarks(S, g, m.kk, tickBoxes.concat(avoid, S.boxes(2)), akYs);
  if (o.axis !== false) axis(S, g);
  tlAxis(S, g);                                 // the split column's own axis goes with the ladder (Show how fades it)
  if (o.gutter !== false) gutter(S, g, m);
  guides(S, g, guideEnd(m), avoid.concat(raBox, S.boxes(2)));
  if (o.hits !== false) rowHits(S, g, m);
}
/** A vacant kāraka (a tie leaves the next name without a graha): its row says so in the drawing too (the spec's
    “vacant · use sthira kāraka”), so the ladder reads alone (I8, ?bare=1). */
function vacantMarks(S, g, m) {
  const out = [];
  m.table.forEach((t, i) => { if (t.planet) return; const x = S.text('text', g.xr, g.yc(i), [['vacant · use sthira kāraka', '400 10px Inter']], 'kl-vac',
    { anchor: 'end', vc: true, title: `${t.karaka} ${KNAME[t.karaka] || t.karaka}: no graha holds it (the tie above takes its place); the sthira kāraka is used` }); out.push(grow(x.box, 2)); S.count('vacant'); });
  return out;
}

/* ---------------------------------------------------------------------------------------------
   DERIVE ("Show how", §1.7): five steps (four under a 7-scheme, where Rāhu takes no part and step 4 is skipped: STEPS),
   each a pose, and the ladder (0) they come from and return to. The traditional
   table stays as it is (selectable, keyboard-active); while a step owns the plot the ladder's own rows (gutter, Margin,
   Changes, kārakāṃśa) leave (TB_DIM, REVEAL_OUT) and return with the ladder (REVEAL_IN), so no step mark sits beside a
   row it does not belong to; the derivation runs in the plot column, and its caption takes the rule-line slot. Between poses, labels leave (REVEAL_OUT), the marks move (ease-standard), the next
   labels arrive (REVEAL_IN). 0 → 1 slides each tick along its own row to its longitude, then drops it onto the 0–360°
   strip (its row names it on the way; the reverse rises first, then slides); 1 → 2 drops each sign's cell into its row,
   then stretches it to 30° (no two cells ever overlap); 2 → 3 lets the rows fall onto one ruler; 3 → 4 lifts Rāhu above
   the labels and sets him down at 30° − d, across the 15° mirror, his label riding above him; 4 → 5 sorts the ticks into
   rank rows. Ticks closer than 3 px are one cluster with one label (“Ve Su Ma”), its leader on the cluster's top.
   --------------------------------------------------------------------------------------------- */
/** A graha's or a sign's name in the labels' script (HTML: IAST in sa(), Devanagari with its lang). */
const gName = (p) => (K.label.hi ? `<span lang="sa-Deva">${K.label.grahaName(p)}</span>` : sa(GR[p].iast));
const sName = (x) => (K.label.hi ? `<span lang="sa-Deva">${K.label.signName(x)}</span>` : sa(SIGNS[x].iast));
const STEP_TXT = [null,
  (m, lv = 0) => `Each ${sa('graha')} at its sidereal longitude, 0°–360°${lv ? '' : m.s === 'eight' ? ` (${gName('Ke')} never takes part)` : ` (${gName('Ra')} and ${gName('Ke')} take no part)`}`,
  (m, lv = 0) => (lv ? 'Fold: twelve rows of 30°, one per sign' : 'Fold: the zodiac becomes twelve rows of 30°, one per sign'),
  (m, lv = 0) => (lv ? `Collapse: the rows fall onto one 0–30° ruler${hasRa(m) ? ` (${gName('Ra')} still from the start)` : ''}`
    : `Collapse: the rows fall onto one 0–30° ruler, each graha at its degree in its sign${hasRa(m) ? ` (${gName('Ra')} still from the start)` : ''}`),
  (m, lv = 0) => { const ra = m.P.find((r) => r.planet === 'Ra'); if (!ra) return `${SCHEME_SEG[m.s]}: ${gName('Ra')} takes no part, nothing reflects`;
    return lv ? `${gName('Ra')} at d ${fRaD(ra.deg, ra.adv)} of ${sName(ra.sign)}, from the sign's end: 30° ${J.MINUS} d = ${fAdv(ra.adv).trim()}`
      : `${gName('Ra')} at ${fRaD(ra.deg, ra.adv)} of ${sName(ra.sign)} is counted from the sign's end: ${fAdv(ra.adv).trim()} advanced, 30° ${J.MINUS} d truncated after the reversal`; },
  (m, lv = 0) => (lv ? `Rank: the furthest advanced is the ${m.names[0]}, then ${m.names[1]} … ${m.names[m.names.length - 1]}`
    : `Rank: the furthest advanced is the ${m.names[0]}; the rest follow in order: ${m.names.slice(1).join(', ')}`)];
const TB_DIM = 0;      // steps 1–4 own the plot: the ladder's own rows (gutter, Margin, Changes, kārakāṃśa) leave
                       // (REVEAL_OUT) and come back on the way to the ladder (REVEAL_IN); the traditional table stays
const PHI = 0.65;      // the fold: the drop takes the first 65 % of the eased progress, the stretch (the long leg) the
const PHI_B = 0.85;    // slow tail; back, the squeeze (the long leg) comes first, at the ease's peak, so it takes 85 %
                       // and the lift the tail: both directions peak at the same speed (ease-standard peak slope 4.05)
const PHI_L = 0.6;     // 0 → 1 (and k → 0): the strip (or the rows) come and go over the last (first) 60 % of the move
const RA_LIFT = 56;    // Rāhu's flip rises above the label row (tick top 70 px over the ruler, labels end 40 px over it)
const RA_LAB_Y = (g) => g.axTop - 46;
const CELL_H = 16;
/** Pose of step k (0 and 5: the ladder's rows). The field is the plot column between the header row and the axis. */
function derivePose(k, g, m) {
  const rowsTop = HEAD + 10, h12 = (g.axTop - 8 - rowsTop) / 11.5; const rowY = (s) => rowsTop + (s + 0.5) * h12; // Mīna's row is the step-3 ruler
  const stripY = Math.round((HEAD + g.axTop) / 2 + 10.5);   // step 1's strip and labels centred in the field
  const ticks = {};
  for (const r of m.P) { const b = D.bodies[r.planet]; let t;
    if (k === 1) t = { x: g.x0 + (g.P * b.lon) / 360, y: stripY - 6, h: 10 };
    else if (k === 2) t = { x: g.X(r.deg), y: rowY(r.sign), h: 12 };
    else if (k === 3) t = { x: g.X(r.deg), y: g.axTop - 8, h: 12 };
    else if (k === 4) t = { x: g.X(r.adv), y: g.axTop - 8, h: 12 };
    else t = { x: g.X(r.adv), y: g.yc(r.i), h: 16 };
    ticks[r.planet] = { ...t, a: 1 }; }
  const cells = [];
  for (let s = 0; s < 12; s++) {
    if (k === 1) cells.push({ x: g.x0 + (g.P * s) / 12, y: stripY, w: g.P / 12, h: CELL_H, a: 1 });
    else if (k === 2) cells.push({ x: g.x0, y: rowY(s) - CELL_H / 2, w: g.P, h: CELL_H, a: 1 });
    else cells.push({ x: g.x0, y: g.axTop - 8 - CELL_H / 2, w: g.P, h: CELL_H, a: (k === 3 || k === 4) && s === 11 ? 1 : 0 }); }
  return { ticks, cells, rowsTop, h12, stripY, rowY };
}
/** The fold at drop progress v and stretch progress w: each cell drops into its row first (cells side by side never overlap), then stretches
    from its 30° slice of the strip to the whole ruler (rows apart never overlap); a tick stays at its place in its cell. */
function foldPose(g, m, v, w) {
  const A = derivePose(1, g, m), B = derivePose(2, g, m);
  const cells = A.cells.map((a, s) => { const b = B.cells[s]; return { x: lerp(a.x, b.x, w), y: lerp(a.y, b.y, v), w: lerp(a.w, b.w, w), h: lerp(a.h, b.h, v), a: 1 }; });
  const ticks = {}; for (const r of m.P) { const a = A.ticks[r.planet], b = B.ticks[r.planet]; const cc = cells[r.sign];
    ticks[r.planet] = { x: cc.x + (r.deg / 30) * cc.w, y: lerp(a.y, b.y, v), h: lerp(a.h, b.h, v), a: 1 }; }
  return { ticks, cells };
}
/** The collapse at forward progress u: every row falls onto Mīna's row, the ruler, with its ticks; a row fades as the
    rows close up on it (fully drawn while 12 px apart, gone at 4 px). */
function collapsePose(g, m, u) {
  const A = derivePose(2, g, m), B = derivePose(3, g, m); const sp = A.h12 * (1 - u);
  const cells = A.cells.map((a, s) => { const b = B.cells[s]; const al = s === 11 ? 1 : clamp((sp - 4) / 8); return { x: a.x, y: lerp(a.y, b.y, u), w: a.w, h: a.h, a: al, ol: al }; });
  const ticks = {}; for (const r of m.P) { const a = A.ticks[r.planet], b = B.ticks[r.planet]; ticks[r.planet] = { x: a.x, y: lerp(a.y, b.y, u), h: lerp(a.h, b.h, u), a: 1 }; }
  return { ticks, cells };
}
/** Rāhu's flip path from x_a to x_b over the 15° mirror: straight up RA_LIFT (clear of the label row, so his tick never
    passes through another graha's label), across, straight down, the corners rounded (r 12); by arc length, so one
    ease runs the whole path at one speed profile. path(u) → {x, y}; an interrupted flip runs it back from its u. */
function flipPath(xa, xb, y0) {
  const sg = Math.sign(xb - xa) || 1, r = Math.min(12, Math.abs(xb - xa) / 2), yT = y0 - RA_LIFT; const pts = [];
  const add = (x, y) => { const q = pts[pts.length - 1]; const p = [x, y]; p.L = q ? q.L + Math.hypot(x - q[0], y - q[1]) : 0; pts.push(p); };
  const arc = (cx, cy, a0, a1) => { for (let i = 1; i <= 12; i++) { const t = a0 + ((a1 - a0) * i) / 12; add(cx + r * Math.cos(t), cy + r * Math.sin(t)); } };
  add(xa, y0); add(xa, yT + r);
  arc(xa + sg * r, yT + r, sg > 0 ? Math.PI : 0, sg > 0 ? 1.5 * Math.PI : -0.5 * Math.PI);
  add(xb - sg * r, yT);
  arc(xb - sg * r, yT + r, sg > 0 ? 1.5 * Math.PI : -0.5 * Math.PI, sg > 0 ? 2 * Math.PI : -Math.PI);
  add(xb, y0);
  const L = pts[pts.length - 1].L; const N = pts.length - 1;
  return (u) => { const want = clamp(u) * L; let i = 1; while (i < N && pts[i].L < want) i++; const a = pts[i - 1], b2 = pts[i]; const t = b2.L > a.L ? (want - a.L) / (b2.L - a.L) : 0;
    return { x: lerp(a[0], b2[0], t), y: lerp(a[1], b2[1], t) }; };
}
/** An L path from (xa, ya) to (xb, yb): along the row first (hv) or up / down to it first (vh), the corner rounded
    (r ≤ 12), by arc length, so one ease runs the whole path at one speed profile (each leg no faster than it must be). */
function lPath(xa, ya, xb, yb, hv) {
  const cx = hv ? xb : xa, cy = hv ? ya : yb; const r = Math.min(12, Math.abs(xb - xa) / 2, Math.abs(yb - ya) / 2); const pts = [];
  const add = (x, y) => { const q = pts[pts.length - 1]; const p = [x, y]; p.L = q ? q.L + Math.hypot(x - q[0], y - q[1]) : 0; pts.push(p); };
  const toward = (x0, y0, x1, y1, d) => { const L = Math.hypot(x1 - x0, y1 - y0) || 1; return [x0 + ((x1 - x0) * d) / L, y0 + ((y1 - y0) * d) / L]; };
  add(xa, ya);
  if (r >= 0.5) { const [p0x, p0y] = toward(cx, cy, xa, ya, r), [p1x, p1y] = toward(cx, cy, xb, yb, r); add(p0x, p0y);
    for (let i = 1; i <= 12; i++) { const t = i / 12, w = 1 - t; add(w * w * p0x + 2 * w * t * cx + t * t * p1x, w * w * p0y + 2 * w * t * cy + t * t * p1y); } }
  add(xb, yb);
  const L = pts[pts.length - 1].L; const N = pts.length - 1;
  return (u) => { const want = clamp(u) * L; let i = 1; while (i < N && pts[i].L < want) i++; const a = pts[i - 1], b2 = pts[i]; const t = b2.L > a.L ? (want - a.L) / (b2.L - a.L) : 0;
    return { x: lerp(a[0], b2[0], t), y: lerp(a[1], b2[1], t) }; };
}
const capEntry = (k, m, a) => ({ key: `${k}|${m.s}`, k, s: m.s, a });
/** A rest state of Show how (0 = the ladder). tb: the companion table's opacity; rl: the rule line's (the caption
    takes its slot from step 1 to step 5). */
function deriveRest(k, g, m) {
  const P = derivePose(k, g, m); const ra = hasRa(m) && k === 4; const on = k >= 1;
  return { k, s: m.s, rest: true, ticks: P.ticks, cells: P.cells, cap: on ? [capEntry(k, m, 1)] : [], kh: on ? 1 : 0, rl: on ? 0 : 1,
    ax: k === 1 ? 0 : 1, lad: k === 0 || k === 5 ? 1 : 0, tb: k >= 1 && k <= 4 ? TB_DIM : 1, frz: null,
    labs: k >= 1 && k <= 4 ? [{ k, s: m.s, a: 1 }] : [], items: [], ride: [], mir: ra ? 1 : 0, circ: ra ? 1 : 0, cons: ra ? 1 : 0, fl: null };
}
/** Tick clusters: ticks whose centres are under 3 px apart touch; a cluster has one label, in x order. */
function clusters(ts) {
  const s = ts.slice().sort((a, b) => a.x - b.x); const out = [];
  for (const t of s) { const q = out[out.length - 1]; if (q && t.x - q.x1 < 3) { q.ps.push(t.p); q.x1 = t.x; q.yTop = Math.min(q.yTop, t.yTop); } else out.push({ ps: [t.p], x0: t.x, x1: t.x, yTop: t.yTop }); }
  return out.map((q) => ({ ...q, x: (q.x0 + q.x1) / 2, text: q.ps.join(' '), disp: q.ps.map((p) => K.label.graha(p)).join(' ') }));
}
/** The tick labels of step k (1, 3 or 4), placed inside the plot column: [{text, ps, x (cluster centre), yTop, cx, y}]. */
function labelItems(S, g, m, k) {
  const P = derivePose(k, g, m); const ts = m.P.map((r) => ({ p: r.planet, x: P.ticks[r.planet].x, yTop: P.ticks[r.planet].y - P.ticks[r.planet].h / 2 }));
  const cl = clusters(ts); const cx = spread1d(cl.map((q) => ({ x: q.x, w: S.measure([[q.disp, LAB_FONT]]).w + 2 * K.SEL_PAD })), 3, g.x0, g.xr);
  const y = k === 1 ? P.stripY - 30 : RA_LAB_Y(g);
  return cl.map((q, i) => ({ ...q, cx: cx[i], y, key: `${q.text}@${r3(cx[i])}` }));
}
/** Labels over ticks, each joined to its tick (or its cluster's top) by a leader that ends 2 px short of the label. */
function drawItems(S, g, lst, avoid) {
  const lbl = (it) => it.ps.map((p) => `${p} ${GR[p].iast}`).join(' · ');
  const placed = lst.filter((q) => q.a > 0.001).map((q) => ({ q, lab: alpha(S, q.a, () => S.text('text', q.it.cx, q.it.y, [[q.it.disp || q.it.text, LAB_FONT]], `kl-gl${q.it.ps.length === 1 ? ' rv' : ''}`,
    { anchor: 'middle', vc: true, lang: LANG(), data: q.it.ps.length === 1 ? { id: q.it.ps[0] } : { ps: q.it.text }, title: lbl(q.it) })) })).filter((p) => p.lab);
  const boxes = placed.map((p) => grow(p.lab.box, 1)).concat(avoid || []);
  placed.forEach((p, i) => { const a = [p.q.it.x, p.q.it.yTop - 1.5], b = [(p.lab.box[0] + p.lab.box[2]) / 2, p.lab.box[3] + K.STROKE_CLEAR];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= 1.5) alpha(S, p.q.a, () => S.broken('ink', a, b, boxes.filter((x, j) => j !== i), `ld${p.q.it.ps.length === 1 ? ' rv' : ''}`, ` data-ps="${p.q.it.text}"${p.q.it.ps.length === 1 ? ` data-id="${p.q.it.ps[0]}"` : ''}`)); });
  return placed;
}
/** Step 2's labels inside each sign's row: each tick cluster's grahas beside it (right, else left), never over a tick
    or another label; then the sign in the first gap from the cell's left end (a graha at 0° pushes it right). */
function step2Labels(S, g, m) {
  const P = derivePose(2, g, m); const lo = g.x0 + 4, hi = g.xr - 4; const out = [];
  const fits = (occ, a, b) => a >= lo && b <= hi && occ.every(([p, q]) => b <= p || a >= q);
  for (let s = 0; s < 12; s++) {
    const y = P.rowY(s); const here = m.P.filter((r) => r.sign === s); const occ = here.map((r) => [g.X(r.deg) - 3, g.X(r.deg) + 3]);
    for (const q of clusters(here.map((r) => ({ p: r.planet, x: g.X(r.deg), yTop: 0 })))) {
      const gl = [[q.disp, '600 10px Inter']]; const gw = S.measure(gl).w; const title = q.ps.map((p) => { const r = m.P.find((x) => x.planet === p); return `${p} ${p === 'Ra' ? `d ${fRaD(r.deg, r.adv)}` : J.absDms(r.deg)}`; }).join(' · ');
      const cand = [[q.x1 + 4, 'start'], [q.x0 - 4, 'end']].find(([x, an]) => (an === 'start' ? fits(occ, x, x + gw) : fits(occ, x - gw, x)));
      if (!cand) { err(`instrument ${ID}: no room for “${q.text}” in ${SIGNS[s].iast}'s row`); continue; }
      out.push({ x: cand[0], y, runs: gl, cls: 'kl-gl2', anchor: cand[1], title, lang: LANG() }); occ.push(cand[1] === 'start' ? [cand[0] - 3, cand[0] + gw + 3] : [cand[0] - gw - 3, cand[0] + 3]); }
    const sl = [[K.label.signName(s), '400 10px Inter']]; const sw = S.measure(sl).w;
    const starts = [lo, ...occ.map(([, q]) => q + 1)].sort((p, q) => p - q); const sx = starts.find((x) => fits(occ, x, x + sw));
    if (sx === undefined) { err(`instrument ${ID}: no room for ${SIGNS[s].iast} in its row`); continue; }
    out.push({ x: sx, y, runs: sl, cls: 'kl-sg', anchor: 'start', title: SIGNS[s].iast, lang: K.label.lang });
  }
  return out;
}
/** The labels and marks that belong to rest step k (drawn at opacity a by the caller). */
function stepMarks(S, g, m, k, o = {}) {
  const P = derivePose(k, g, m);
  if (k === 1) for (let s = 0; s < 12; s++) S.text('text', g.x0 + (g.P * (s + 0.5)) / 12, P.stripY + CELL_H / 2, [[K.label.sign(s), '500 10px Inter']], 'sgn-t', { anchor: 'middle', vc: true, lang: LANG(), title: SIGNS[s].iast });
  if (k === 2) for (const it of step2Labels(S, g, m)) S.text('text', it.x, it.y, it.runs, it.cls, { anchor: it.anchor, vc: true, title: it.title, lang: it.lang });
  if (k === 1 || k === 3 || k === 4) drawItems(S, g, labelItems(S, g, m, k).map((it) => ({ it, a: 1 })), o.avoid);
}
/** The 15° mirror of step 4 (and of the 3 ⇄ 4 flip): a dashed line at 15° with its label. */
function mirror(S, g) {
  const x = g.X(15); const t = S.text('text', x + 4, g.axTop - 24, [['mirror 15°', '400 10px Inter']], 'kl-mi', { vc: true, title: 'Rāhu moves backward through the signs, so his degrees are counted from the sign\'s end: d ↦ 30° − d, a reflection about 15°' });
  S.line('line', [x, g.axTop - 30], [x, g.axTop - 1], 'kl-cons', ' data-d="15"'); return grow(t.box, 2);
}
/** The caption and the key hint in the rule-line slot (HTML), cross-faded against the rule line's own content. */
const HINT = 'D next · ⇧D back · esc ends'; const CAP_LV = new Map();
function paintCap(V) {
  const ruleEl = document.querySelector(`[data-rule="${ID}"]`); if (!ruleEl) return;
  let cap = ruleEl.querySelector('.kl-cap'); if (!cap) { cap = document.createElement('div'); cap.className = 'kl-cap'; ruleEl.appendChild(cap); }
  const ents = V.cap.filter((e) => e.a > 0.001);
  const H = (lv, op = true) => `<span class="kl-cap-st">${ents.map((e) => `<span class="kl-cap-e"${op && e.a < 0.999 ? ` style="opacity:${r3(e.a)}"` : ''}${lv ? ` title="${esc(plain(STEP_TXT[e.k](MODEL(e.s))))}"` : ''}><b>Show how</b><span class="num kl-cap-n">${stepNo(MODEL(e.s), e.k)}/${STEPS(MODEL(e.s)).length}</span>${STEP_TXT[e.k](MODEL(e.s), lv)}</span>`).join('')}</span><span class="grow"></span>`
    + (V.kh > 0.001 && lv < 2 ? `<span class="kl-cap-k"${op && V.kh < 0.999 ? ` style="opacity:${r3(V.kh)}"` : ''}>${HINT}</span>` : '');
  // a step's words in full where they fit, else its short form (the full words in its title), else without the key
  // hint (the button's title keeps the keys); measured once per steps on screen and width, never per frame. The
  // steps' grid may shrink under its words, so the need is measured from the words themselves.
  const key = `${ents.map((e) => `${e.k}${e.s}`).join()}|${V.kh > 0.001}|${ruleEl.clientWidth}`;
  const over = () => { const k = cap.querySelector('.kl-cap-k'); const gap = parseFloat(getComputedStyle(cap).columnGap) || 0;
    return Math.max(0, ...[...cap.querySelectorAll('.kl-cap-e')].map((e) => e.getBoundingClientRect().width)) + (k ? k.getBoundingClientRect().width + 2 * gap : 0) > cap.clientWidth + 0.5; };
  if (!CAP_LV.has(key)) { let lv = 0; for (; lv <= 2; lv++) { cap.innerHTML = H(lv, false); if (!over()) break; } cap.dataset.h = '';
    if (lv > 2) { lv = 2; err(`instrument ${ID}: the Show how caption does not fit at ${cap.clientWidth} px`); } CAP_LV.set(key, lv); }
  const h = H(CAP_LV.get(key));
  if (cap.dataset.h !== h) { cap.innerHTML = h; cap.dataset.h = h; }
  cap.style.visibility = ents.length || V.kh > 0.001 ? '' : 'hidden';
  for (const ch of ruleEl.children) if (ch !== cap) { ch.style.opacity = V.rl >= 0.999 ? '' : r3(V.rl); ch.style.visibility = V.rl <= 0.001 ? 'hidden' : ''; }
}
/** One frame of Show how from a live state V (see makeDerive). */
function drawDeriveFrame(S, g, m, V) {
  V.cells.forEach((c0, s) => { if (c0.a <= 0.001) return; const op = c0.a < 1 ? ` opacity="${r3(c0.a)}"` : ''; const ol = c0.ol === undefined ? c0.a : c0.ol;
    S.fill('fill', `M${r3(c0.x)} ${r3(c0.y)}h${r3(c0.w)}v${r3(c0.h)}h${r3(-c0.w)}Z`, s % 2 ? 'bf-b' : 'bf-a', op);
    if (ol > 0.001) S.rect('fill', c0.x, c0.y, c0.w, c0.h, 'kl-cell', 0, ol < 1 ? ` opacity="${r3(ol)}"` : ''); });
  alpha(S, V.ax, () => axis(S, g));
  if (V.frz && V.frz.a > 0.001) alpha(S, V.frz.a, () => V.frz.draw(S));          // a SHIFT's frame, taken over by Show how
  if (V.lad > 0.001) alpha(S, V.lad, () => drawLadder(S, g, m, { ticks: false, axis: false, gutter: false, hits: false })); // the axis is Show how's own (V.ax)
  gutter(S, g, m, V.tb);   // the gutter goes and comes with the ladder's table (the row targets stay, selectable)
  const mb = alpha(S, V.mir, () => mirror(S, g)); const av = mb ? [mb] : [];
  for (const e of V.labs) alpha(S, e.a, () => stepMarks(S, g, MODEL(e.s), e.k, { avoid: av }));
  // a label that is leaving (a retarget moves from its first frame) yields to a tick that comes within 9 px of it
  const tk = Object.values(V.ticks).filter((t) => t.a > 0.001);
  const yieldA = (text, cx, y, a) => { const w = S.measure([[text, LAB_FONT]]).w / 2 + K.SEL_PAD + 1; const b = [cx - w, y - 7, cx + w, y + 7];
    const d = Math.min(99, ...tk.map((t) => Math.hypot(Math.max(b[0] - t.x, 0, t.x - b[2]), Math.max(b[1] - (t.y + t.h / 2), 0, (t.y - t.h / 2) - b[3])))); return a * clamp((d - 1) / 8); };
  if (V.items.length) drawItems(S, g, V.items.map((q) => (q.gone ? { ...q, a: yieldA(q.it.disp || q.it.text, q.it.cx, q.it.y, q.a) } : q)), av);
  for (const rd of V.ride.map((r) => (r.gone ? { ...r, a: yieldA(K.label.graha('Ra'), r.x, r.y, r.a) } : r))) alpha(S, rd.a, () => S.text('text', rd.x, rd.y, [[K.label.graha('Ra'), LAB_FONT]], 'kl-gl rv', { anchor: 'middle', vc: true, lang: LANG(), data: { id: 'Ra' }, title: GR.Ra.iast }));
  const ra = m.P.find((r) => r.planet === 'Ra');
  if (ra) { const y = g.axTop - 8; const xd = g.X(ra.deg), xt = g.X(ra.adv);
    alpha(S, V.circ, () => S.circle('ink', xd, y, 2.5, 'kl-ra', ` data-deg="${ra.deg}"`));
    if (Math.abs(xt - xd) > 9.5) alpha(S, V.cons, () => { const avoid = m.P.filter((r) => r.planet !== 'Ra').map((r) => [g.X(r.adv) - 3, y - 9, g.X(r.adv) + 3, y + 9]);
      S.broken('line', [xd + Math.sign(xt - xd) * 4.5, y], [xt - Math.sign(xt - xd) * 2.5, y], avoid, 'kl-cons'); }); }
  for (const [p, t] of Object.entries(V.ticks)) { if (t.a <= 0.001) continue; const r = MODEL(V.s).P.find((q) => q.planet === p) || m.P.find((q) => q.planet === p) || { planet: p };
    alpha(S, t.a, () => S.line('ink', [t.x, t.y - t.h / 2], [t.x, t.y + t.h / 2], 'kl-tk rv', ` data-id="${p}"${D.bodies[p] ? ` data-lon="${D.bodies[p].lon}"` : ''}${V.rest && r.adv !== undefined ? ` data-adv="${V.k === 1 ? D.bodies[p].lon / 12 : V.k === 2 || V.k === 3 ? r.deg : r.adv}"${V.k === 5 || V.k === 0 ? ` data-rank="${r.i}" data-karaka="${esc(r.karaka)}"` : ''}` : ''}`));
    if (V.rest) S.count('ticks'); }
  rowHits(S, g, MODEL(st.scheme), true);   // Show how owns the plot: the row targets keep to the gutter
}

/* ---------------------------------------------------------------------------------------------
   Motion stages (§1.6). One tween of the verb's duration D; at elapsed t = p·D:
     out  1 → 0 over REVEAL_OUT (80 ms, --ease-exit): what leaves
     mv   0 → 1 over the step's movement window, --ease-standard: what moves
     in   0 → 1 over the last REVEAL_IN (120 ms, --ease-enter): what arrives
     cin  0 → 1 over REVEAL_IN right after REVEAL_OUT: a label that changes value (out, then in; never both at once)
   A cross-fade list [{k, a}] keeps whatever is on screen: a retarget starts from it, never from a rest state.
   --------------------------------------------------------------------------------------------- */
const EZ = {}; const ease = (n) => EZ[n] || (EZ[n] = (() => { const m = /cubic-bezier\(([^)]+)\)/.exec(getComputedStyle(document.documentElement).getPropertyValue(`--ease-${n}`)); return K.bezier(...(m ? m[1].split(',').map(parseFloat) : [0.2, 0, 0, 1])); })());
function stages(p, verb, win) {
  const Dm = K.motion.ms(verb), q = K.motion.ms('REVEAL_OUT'), f = K.motion.ms('REVEAL_IN'); if (Dm <= 0 || p >= 1) return { out: 0, mv: 1, lin: 1, in: 1, cin: 1, up: 1, lv: 1, ar: 1, p: 1 };
  const t = p * Dm; const [w0, w1] = win ? win(Dm, q, f) : [q, Dm]; const lin = clamp((t - w0) / Math.max(1, w1 - w0));
  return { out: 1 - ease('exit')(clamp(t / Math.max(1, q))), mv: ease('standard')(lin), lin, in: ease('enter')(clamp((t - (Dm - f)) / Math.max(1, f))), cin: ease('enter')(clamp((t - q) / Math.max(1, f))), up: ease('enter')(clamp(t / Math.max(1, f))),
    lv: ease('standard')(clamp(t / Math.max(1, Dm - f))), ar: ease('standard')(clamp((t - q) / Math.max(1, Dm - q))), p };
}
/** Cross-fade a keyed list to a target key list: kept keys hold (or finish arriving), gone keys leave, new keys arrive. */
function xfSet(list, keys, inKey = 'in') {
  const L = (list || []).filter((e) => e.a > 0.001); const K0 = new Set(keys);
  return (Sg) => L.filter((e) => !K0.has(e.k)).map((e) => ({ ...e, a: e.a * Sg.out }))
    .concat(keys.map((k) => { const b = L.find((e) => e.k === k); const a0 = b ? b.a : 0; return { ...(b || {}), k, a: a0 + (1 - a0) * Sg[inKey] }; })); }
const nx = (a0, to) => (Sg) => (to >= 1 ? a0 + (1 - a0) * Sg.in : a0 * Sg.out);
function stop(key) { const tw = K.motion.active.get(key); if (!tw) return false; tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(key); return true; }
const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 200 }) : setTimeout(fn, 0));

/* ---------------------------------------------------------------------------------------------
   Render. cold(): table + drawing + checks + audits. A focus change never rebuilds (it restyles the rows in place),
   so the keyboard focus and a running motion survive it. putTable() lays the table alone (a SHIFT that rides under
   Show how ends there); putRule() the rule line (Show how's caption sits in its slot).
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
const tradHost = () => document.querySelector('.kl-trad .kl-tb');
const tradTable = () => document.querySelector('.kl-tt');
let cur = null; // { m, g, S }
function scene(g) { const S = new K.Scene(ID, g.W, g.H); S.frame(g.f); return S; }
const svgLabel = (m) => (UNK ? `Kāraka Ladder, birth time unknown: ${m.rows.length} kārakas, each with its holders and its degrees advanced in sign over the birth day, scheme ${SCHEME_SEG[m.s]}`
  : `Kāraka Ladder: ${m.P.length} grahas ranked by degrees advanced in sign, scheme ${SCHEME_SEG[m.s]}`);
/** The drawing: the overlay (svg.inst: every stroke, text and target) and the under-layer (fills only: the ±U washes,
    under the table's row washes). A focused row target is focused again in the new drawing (a re-render never drops
    the keyboard to <body>). */
const hitSig = (g) => g.innerHTML.replace(/\s(tabindex|aria-pressed)="[^"]*"/g, '');
function attach(el, S, m) {
  const back = S.L.back.splice(0); const un = el.querySelector('.kl-under'); const ov = el.querySelector('.kl-ov-host'); if (!ov) return;
  un.innerHTML = back.length ? `<svg class="klx kl-un" width="${S.W}" height="${S.H}" viewBox="0 0 ${S.W} ${S.H}" aria-hidden="true">${back.join('')}</svg>` : '';
  const html = S.svg({ label: svgLabel(m || MODEL(st.scheme)), cls: 'kl-ov' }); const old = ov.querySelector('svg.inst');
  // the row targets persist while they are the same (a motion frame, a re-render at rest): the keyboard focus, its ring
  // and the roving tab stop stay on the same element; only the marks are replaced
  const tmp = document.createElement('div'); tmp.innerHTML = html; const nsv = tmp.firstElementChild; const oh = old && old.querySelector(':scope > .l-hit'), nh = nsv.querySelector(':scope > .l-hit');
  if (old && oh && nh && old.getAttribute('width') === nsv.getAttribute('width') && old.getAttribute('height') === nsv.getAttribute('height') && hitSig(oh) === hitSig(nh)) {
    for (const ch of [...old.children]) if (ch !== oh) ch.remove();
    for (const ch of [...nsv.children]) if (ch !== nh) old.insertBefore(ch, oh);
    for (const at of ['aria-label', 'class']) old.setAttribute(at, nsv.getAttribute(at));
  } else {
    const a = document.activeElement; const gid = a && ov.contains(a) && a.dataset ? a.dataset.gid : FG.gid;
    ov.replaceChildren(nsv);
    if (gid) { const h = ov.querySelector(`.hit[data-gid="${gid}"]`); if (h) { ov.querySelectorAll('.hit[tabindex]').forEach((x) => x.setAttribute('tabindex', x === h ? '0' : '-1')); h.focus({ preventScroll: true }); } }
  }
  FG.gid = null; K.companion.applyReveal(); revealFix(); // a REVEAL survives every re-render
}
/** The row target that held the keyboard focus before a cold re-render replaced the body (attach focuses it again). */
const FG = { gid: null };
const holdFocus = () => { const a = document.activeElement; FG.gid = a && a.closest && a.closest('.kl-ov-host') && a.dataset ? a.dataset.gid || null : null; };
/** The card body: built once, then reused (the drawing's row targets survive a re-render at rest). */
function bodyShell(el, tableH) {
  let kb = el.querySelector('.kl-body');
  if (!kb || !kb.querySelector('.kl-ov-host')) { holdFocus(); el.innerHTML = `<div class="kl-body"><div class="kl-under"></div><div class="kl-selband"></div>${tableH}<div class="kl-ov-host"></div><div class="kl-held"></div></div>`; return el.querySelector('.kl-body'); }
  kb.querySelectorAll('table.ktable').forEach((t) => t.remove()); kb.classList.remove('shifting');
  kb.querySelector('.kl-selband').insertAdjacentHTML('afterend', tableH); if (!kb.querySelector('.kl-held')) kb.insertAdjacentHTML('beforeend', '<div class="kl-held"></div>');
  return kb;
}
/** The traditional table's keyboard row (by graha), and its return after the table is rebuilt. */
function focusedRow() { const a = document.activeElement; const tr = a && a.closest && a.closest('.kl-tt tbody tr[data-id][tabindex]'); return tr ? tr.dataset.id : null; }
function restoreFocus(id) {
  if (!id) return; const tt = tradTable(); if (!tt) return; const trs = [...tt.querySelectorAll('tbody tr[tabindex]')]; const t = trs.find((x) => x.dataset.id === id) || trs.find((x) => x.getAttribute('tabindex') === '0') || trs[0];
  if (!t) return; trs.forEach((x) => x.setAttribute('tabindex', x === t ? '0' : '-1')); t.focus({ preventScroll: true });
}
/** The ladder table's opacity during Show how (its body and its header row, whose column names describe the ladder, not a step). The traditional table
    never dims: it is the chart's answer, whatever the instrument shows. */
function tableState(tb, a) { if (!tb) return; const v = a !== undefined ? a : st.derive >= 1 && st.derive <= 4 ? TB_DIM : 1; tb.tBodies[0].style.opacity = v >= 0.999 ? '' : r3(v);
  if (tb.tHead) tb.tHead.style.opacity = v >= 0.999 ? '' : r3(v);   // its header (0–30° in sign · Δ to next · Changes) names the ladder's columns: it goes with them
  // collapsed borders are the table's to paint, not the body's: its row rules take the same opacity through a variable
  if (v >= 0.999) tb.style.removeProperty('--kl-rule-a'); else tb.style.setProperty('--kl-rule-a', r3(v)); }
/** The traditional panel: its table and its note follow the scheme on screen (also while the card is collapsed). */
const tradNote = (m, lv = 0) => (UNK ? `<span class="cau">birth time unknown</span>`
  : `${lv % 2 ? '' : 'scheme '}${esc(SCHEME_SEG[m.s])}${m.s === SETTING.scheme || lv >= 4 ? '' : ' · alternate'}`);
/** The panel's header on one line at 268 px, never clipped: the note sheds “scheme ”, then the title's Devanagari
    gloss goes (it stays in the title attribute), then “scheme ” again, then “ · alternate” (the rule line's tag and the
    scheme control's title still say so). Every step keeps the full words in the note's title. */
function fitTradHead(m) {
  const th = document.querySelector('.kl-trad .kl-th'); const n = th && th.querySelector('.h-note'); if (!n) return;
  const full = UNK ? 'The birth time is unknown: each kāraka over the birth day'
    : `karaka.scheme = ${m.s}: ${SCHEME_TITLE[m.s]}${m.s === SETTING.scheme ? ', the setting in force' : `; an alternate (the setting in force is scheme ${SCHEME_SEG[SETTING.scheme]})`}`;
  const over = () => !fitsFrac(n) || !fitsFrac(th);
  for (const [lv, dv] of [[0, true], [1, true], [0, false], [1, false], [5, false]]) {
    th.classList.toggle('nodeva', !dv); n.innerHTML = tradNote(m, lv); if (!over()) break; }
  n.title = full; const it = th.querySelector('.ic-t'); if (th.classList.contains('nodeva')) it.title = 'Cara Kāraka (चर कारक)'; else it.removeAttribute('title');
  if (over()) err(`instrument ${ID}: the traditional panel's header does not fit at ${th.clientWidth} px`);
}
function putTrad(m, force) {
  const host = tradHost(); if (!host) return; host.classList.remove('shifting'); host.querySelectorAll('table.kl-ghost').forEach((t) => t.remove());
  fitTradHead(m); const old = host.querySelector('table.kl-tt');
  if (old && !force && old.dataset.s === m.s) return; const had = focusedRow();
  host.querySelectorAll('table.ktable').forEach((t) => t.remove()); host.insertAdjacentHTML('beforeend', UNK ? utradHtml(m) : tradHtml(m));
  host.classList.remove('shifting'); restoreFocus(had); K.companion.applyReveal();
}
function putTable(m, g) {
  const el = body(); const kb = el && el.querySelector('.kl-body'); if (!kb) return;
  kb.querySelectorAll('table.ktable').forEach((t) => t.remove()); kb.classList.remove('shifting');
  const tmp = document.createElement('div'); tmp.innerHTML = tableHtml(m, g); const tb = tmp.firstElementChild; kb.insertBefore(tb, kb.querySelector('.kl-ov-host'));
  tableState(tb); putTrad(m, true); K.companion.applyReveal(); selBand();
}
/** The rule line by the page's own ladder (§1.9: Rule · what · source stays on screen), walked from the widest form
    on every call (a resize, a scheme, a case: never only shrinking): the full line; the tags shortened; the checks
    collapsed into one "n checks ✓" item (each check stays in its title: the rule's words matter more than the checks'
    names); the rule's words shortened (the full rule stays in its title); a 7-kāraka scheme's tag without the word
    “scheme”. The source is never dropped: a line that does not fit at the last step stays whole and is an error.
    K.rule.fit drops the source first, so it is not used. */
const RULE_LADDER = [{ w: 0, t: 0, col: false }, { w: 0, t: 1, col: false }, { w: 0, t: 1, col: true }, { w: 2, t: 1, col: true }, { w: 3, t: 1, col: true },
  { w: 4, t: 1, col: true }, { w: 4, t: 2, col: true }, { w: 5, t: 2, col: true }, { w: 6, t: 2, col: true }];
/** Fits, measured as the gate measures (fractional: each text run's extent against the content box of the element and
    of every clipping element inside it, 0.01 px), never by the integer scrollWidth alone. */
function fitsFrac(el) {
  if (el.scrollWidth > el.clientWidth + 1) return false; const f0 = K.audit.textFit(el); if (f0 && f0.over > 0.01) return false;
  for (const x of el.querySelectorAll('*')) { if (!/hidden|clip/.test(getComputedStyle(x).overflowX)) continue; const f = K.audit.textFit(x); if (f && f.over > 0.01) return false; }
  return true;
}
const ruleFits = (el) => fitsFrac(el);
function collapseChecks(el) {
  const cs = [...el.querySelectorAll('.rl-chk')]; const ok = cs.every((x) => !x.classList.contains('fail')); const box = el.querySelector('.rl-checks'); if (!box || cs.length < 2) return;
  box.innerHTML = `<span class="rl-chk${ok ? '' : ' fail'}" title="${esc(cs.map((x) => x.title).join('\n'))}"><b>${cs.length} checks</b>${J.ico(ok ? 'check' : 'x', 's10')}</span>`;
}
function putRule(m, cks) {
  const ruleEl = document.querySelector(`[data-rule="${ID}"]`); if (!ruleEl) return; ruleEl.style.opacity = ''; let step = 0, fit = true;
  const full = rule(m, cks, 0);
  for (step = 0; step < RULE_LADDER.length; step++) { const L = RULE_LADDER[step]; const R = rule(m, cks, L); ruleEl.innerHTML = K.rule.line(R);
    const w = ruleEl.querySelector('.rl-what'); if (w) w.title = `Rule · ${plain(full.what)} · ${R.source}`; // the kit's title escapes the markup
    if (L.col) collapseChecks(ruleEl);
    if (!ruleEl.getClientRects().length || ruleFits(ruleEl)) break; }
  if (step >= RULE_LADDER.length) { step = RULE_LADDER.length - 1; fit = false;
    err(`instrument ${ID}: the rule line does not fit at ${innerWidth} px even with the checks collapsed and every word shortened; its source (${full.source}) stays (§1.9)`); }
  // §1.9: the source on the line, and an UNVERIFIED scheme's tag saying so, at every width
  if (!ruleEl.querySelector('.rl-src')) err(`instrument ${ID}: the rule line has no source`);
  for (const t of ruleEl.querySelectorAll('.tag.unv')) if (!/unverified/.test(t.textContent)) err(`instrument ${ID}: the scheme tag “${t.textContent}” does not say unverified`);
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.ruleStep = step; V.ruleFit = fit;
  V.ruleSource = !!ruleEl.querySelector('.rl-src') || !ruleEl.getClientRects().length; V.ruleUnv = ruleEl.querySelectorAll('.tag.unv').length;
}
function cold(o = {}) {
  const el = body(); if (!el) return; speak(); clearSwaps(); lowerTable(document);   // the graha table's Kāraka column follows the scheme
  if (!K.card.open(ID)) { putTrad(MODEL(st.scheme)); syncControls(); return; }   // collapsed: nothing is drawn (I1)
  if (UNK) { ucold(el, o); return; }
  const m = MODEL(st.scheme); const g = geom(el); const cks = checks(m); st.derive = fixStep(m, st.derive);
  if (g.H !== g.axTop + AXIS) err(`instrument ${ID}: body ${g.H} px, the rows need ${g.axTop + AXIS}`);
  bodyShell(el, tableHtml(m, g));
  putTrad(m, !!o.fresh); const tb = el.querySelector('table.kl-lt'); tableState(tb);
  putRule(m, cks); const R0 = deriveRest(st.derive, g, m); paintCap(R0);
  const held = el.querySelector('.kl-held'); held.style.cssText = `left:${g.x0}px;top:${HEAD}px;width:${g.W - g.x0 + 8}px;height:${NMAX * ROW}px`;
  if (K.rule.withhold(ID, held, cks, 'beside it')) { // the Margin column and the split lines are the instrument's, so they go with the drawing
    tb.classList.add('held'); cur = { m, g, S: null }; el.querySelector('.kl-ov-host').remove(); syncControls(); inspectorSection(); return; }
  held.remove();
  const S = scene(g);
  if (st.derive && st.derive < 5) drawDeriveFrame(S, g, m, R0); else drawLadder(S, g, m);
  attach(el, S, m); cur = { m, g, S }; selBand();
  syncControls(); swatchAlpha(R0.lad); inspectorSection(); // the inspector's Cara kāraka section follows the scheme in force
  if (o.audit === 'idle') idle(() => { if (cur && cur.S === S) audit(m, g, S); }); else if (o.audit !== false) audit(m, g, S);
}
/** atRest: the drawing is the ladder at rest (counts, the tick T-EQ and the row alignment apply); a motion frame passes
    false (geometry audits, and the gutter's T-EQ against the traditional table). */
function audit(m, g, S, atRest = !st.derive || st.derive === 5) {
  const el = body(); const svg = el.querySelector('.kl-ov-host svg.inst'); if (!svg) return;
  const n = m.P.length; const L = loupeOf(m, g); const kk = kkStrip(m.kk); const bk = m.P.map((r) => (r.range ? r.range.intervals.map(([lo, hi]) => bandKind(g.X(hi) - g.X(lo))) : [])).flat();
  const tlUz = tlU(g) && !!D.swaps && m.B.length > 0;
  const expect = atRest ? { ticks: n, margins: m.P.filter((r) => r.next !== null && !r.tieNext).length, tieJoins: m.P.filter((r) => r.tieNext).length || undefined, axisLabels: 7,
    rahuCircle: hasRa(m) ? 1 : undefined, navamsaCells: kk ? 9 : undefined, kkIndex: kk ? m.kk.candidates.length : undefined, loupes: L ? 1 : undefined,
    bands: bk.filter((x) => x === 'band').length || undefined, brackets: bk.filter((x) => x === 'bracket').length || undefined, tlBands: tlUz ? 1 : undefined,
    splitEvents: m.B.reduce((s0, bd) => s0 + bd.events.length, 0) || undefined } : {};
  for (const k of Object.keys(expect)) if (expect[k] === undefined) delete expect[k];
  K.audit.instrument(ID, svg, S, { expect }); const V = window.__verify.instruments[ID];
  const un = el.querySelector('.kl-under svg'); rulerAudit([svg, un].filter(Boolean), g, V, S.loupes || []);
  let nT = 0; if (atRest) { nT = eqAudit(svg, el.querySelector('table.kl-lt'), m, g, V); bandAudit([svg, un].filter(Boolean), m, g, V); } else nT = deriveEqAudit(svg, V);
  commonAudits(el, svg, V, atRest, nT);
  if (!atRest && !DV.live) printAudit(V);   // a Show-how step at rest: its titles (Rāhu's d among them) are held as the ladder's are
  navAudit(svg, V); leaderAudit(svg, V);
}
/** The audits every drawing state shares: the gutter's T-EQ against the traditional table (K.audit.eq: graha,
    advancement, kāraka; held, under the unknown time, to the kārakas and the day range), the two tables' rows on one
    grid, no SVG text over the ladder table's text, no clipped cell, no printed sum that does not close, the node budget. */
function commonAudits(el, svg, V, atRest, nT) {
  const tt = tradTable(); const nE = tt ? K.audit.eq(ID, svg, tt, UNK ? ['k', 'holders', 'lo', 'hi'] : ['adv', 'karaka']) + (UNK ? uEqAudit(svg, tt) : 0) : 0;
  if (!tt) err(`instrument ${ID}: T-EQ: no traditional table beside the drawing`); V.eqGutter = nE; V.eqTicks = nT; V.eqChecked = nE + nT;
  alignAudit(el, tt, V); tableTextAudit(el, svg, V); if (!DV.live && !SH.live) ringAudit(el, svg, V); if (atRest) { cellClipAudit(el, V); printAudit(V); inspectorAudit(V); vecWordsAudit(V); }
  V.equations = equationAudit([el.closest('.icard'), document.querySelector('.kl-trad'), document.querySelector('.kl-ins')].filter(Boolean));
  const un = el.querySelector('.kl-under svg'); const nodes = V.nodes + (un ? un.querySelectorAll('*').length : 0) + el.querySelectorAll('table *').length; V.nodesAll = nodes;
  if (nodes > 2500) err(`instrument ${ID}: ${nodes} SVG + table nodes over 2500`);
}
/** What the page prints, read back as text (the card, the traditional panel, the inspector's section, the lower row,
    the spoken list; text nodes one by one, titles, accessible names): no NaN, undefined, Infinity or null°; clock
    times 00:00–23:59 or 24:00; every margin statement (“A above … B: margin C”) closes, C = A − B to the arcsecond;
    each [data-mg] prints its margin truncated at its own precision; consecutive row labels close (advancement −
    the next rank's advancement = the margin printed between them); every “d …” is fRaD of a Rāhu on this page, and
    his d is never printed at whole arcseconds where his advancement is. */
const ANG = String.raw`(\d+)°(\d\d)′(\d\d)″`; const angS = (m, i) => +m[i] * 3600 + +m[i + 1] * 60 + +m[i + 2];
function printAudit(V) {
  const roots = [document.querySelector(`.icard[data-inst="${ID}"]`), document.querySelector('.kl-trad'), document.querySelector('[data-mount="inspector"] .inspector'), document.querySelector('.kl-lower'), document.querySelector('.kl-tv')].filter(Boolean);   // the inspector: the shared sections and the ladder's own (.kl-ins)
  const T = []; const push = (t, where) => { if (t && t.trim()) T.push({ t: t.replace(/[  ]/g, ' '), where }); };
  for (const r of roots) { const nm = r.className.split(' ').slice(-1)[0]; const wk = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n; while ((n = wk.nextNode())) if (!(n.parentElement && n.parentElement.closest('title'))) push(n.nodeValue, nm);
    r.querySelectorAll('[title], [aria-label], [data-al]').forEach((e) => { for (const a of ['title', 'aria-label', 'data-al']) push(e.getAttribute(a), `${nm} @${a}`); }); r.querySelectorAll('title').forEach((e) => push(e.textContent, `${nm} svg title`)); }
  const spoken = SPOKEN.split('\n'); spoken.forEach((l) => push(l, 'spoken'));
  let n = 0; const bad = (m) => err(`instrument ${ID}: printed ${m}`);
  for (const x of T) {
    const z = /NaN|undefined|Infinity|null°|\[object/.exec(x.t); if (z) bad(`“${z[0]}” in ${x.where}: “${x.t.slice(0, 80)}”`);
    for (const m of x.t.matchAll(/(?<![\d.:])(\d+(?:\.\d+)?):(\d\d)(?::(\d\d))?(?![\d:])/g)) { n++; if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$|^24:00$/.test(m[0])) bad(`clock “${m[0]}” in ${x.where}`); }
    for (const m of x.t.matchAll(new RegExp(`${ANG} above \\S+ \\S+ ${ANG}: margin ${ANG}`, 'g'))) { n++; if (angS(m, 1) - angS(m, 4) !== angS(m, 7)) bad(`margin “${m[0]}” in ${x.where}: ${angS(m, 1) - angS(m, 4)}″ ≠ ${angS(m, 7)}″`); }
  }
  // the Δ cells and the inspector's margins: the text is data-mg truncated at the precision it prints
  for (const r of roots) for (const e of r.querySelectorAll('[data-mg]')) { n++; const mg = +e.dataset.mg; const t = e.textContent.replace(/[  ]/g, ' ');
    const a = /(\d+)°(\d\d)′(?:(\d\d)″)?|(\d+)′(\d\d)″|(\d+)″/.exec(t); if (!a || !(mg >= 0)) { bad(`margin cell “${t}” (data-mg ${e.dataset.mg})`); continue; }
    const [sec, u] = a[1] !== undefined ? [+a[1] * 3600 + +a[2] * 60 + (a[3] !== undefined ? +a[3] : 0), a[3] !== undefined ? 1 : 60] : a[4] !== undefined ? [+a[4] * 60 + +a[5], 1] : [+a[6], 1];
    if (Math.floor(mg / u) * u !== sec) bad(`margin cell “${t}” for ${mg}″ (truncated to ${u === 60 ? 'the arcminute' : 'the arcsecond'}: ${Math.floor(mg / u) * u}″)`); }
  // row labels in order (the spoken list; the traditional rows' names): each margin = its advancement − the next one's
  const seq = (lines, where) => { const L = lines.map((l) => ({ a: new RegExp(`advancement ${ANG}`).exec(l), g: new RegExp(`margin to the next rank ${ANG}`).exec(l) }));
    L.forEach((q, k) => { if (!q.g) return; const nx = L.slice(k + 1).find((w) => w.a); n++; if (!q.a || !nx) { bad(`a margin without both advancements in ${where}`); return; }
      if (angS(q.a, 1) - angS(nx.a, 1) !== angS(q.g, 1)) bad(`row labels in ${where}: ${q.a[0]} then ${nx.a[0]}, margin ${q.g[0]} (${angS(q.a, 1) - angS(nx.a, 1)}″)`); }); };
  seq(spoken, 'the spoken list'); const tt = tradTable(); if (tt) seq([...tt.querySelectorAll('tbody tr')].map((tr) => tr.dataset.al || ''), 'the traditional table');
  // Rāhu's d: every one printed is the fRaD of a Rāhu on this page; never J.absDms(d) where his advancement is printed
  // (“30° − d = X” prints his advancement: X must be the advancement printed for a Rāhu on this page)
  if (!UNK) { const ok = new Set(); const raw = new Set(); const okA = new Set();
    for (const x of SCHEMES) { const ra = MODEL(x).P.find((r) => r.planet === 'Ra'); if (ra) { ok.add(fRaD(ra.deg, ra.adv)); raw.add(J.absDms(ra.deg)); okA.add(fAdv(ra.adv).trim()); } }
    if (D.nodeAlt && D.nodeAlt.Ra) { ok.add(fRaD(D.nodeAlt.Ra.deg, D.nodeAlt.Ra.advancement)); okA.add(fAdv(D.nodeAlt.Ra.advancement).trim()); }
    for (const x of T) { for (const m of x.t.matchAll(/(30° [−-] )?\bd (?:= )?(\d+°\d\d′\d\d(?:\.\d+)?″)/g)) { n++;
        if (m[1]) { if (!okA.has(m[2])) bad(`Rāhu “30° − d = ${m[2]}” in ${x.where}: not his advancement as printed (${[...okA].join(', ')})`); }
        else if (!ok.has(m[2])) bad(`Rāhu “d ${m[2]}” in ${x.where}: not his d as printed beside his advancement (${[...ok].join(', ')})`); }
      if (!/kl-lower|kl-tv/.test(x.where)) for (const w of raw) if (new RegExp(`(?<![\\d.])${w}`).test(x.t)) bad(`Rāhu's d at whole arcseconds (${w}) in ${x.where}, where his advancement is printed: “${x.t.slice(0, 80)}”`); } }
  V.printChecked = n;
}
/** A test vector (?case=) is a synthetic instant, not a birth (T0): nothing the page prints for it says “birth” or
    “recorded at intake” (its U is the reference chart's, applied to the vector's instant). Read: the card (header, rule
    line, drawing, its titles and labels), the traditional panel, the ±U chip, the lower row, the vector's facts, the
    inspector's section for every graha (not only the focus) and its vector section, the live region and the spoken
    list; text nodes, titles, accessible names. The kit's own chrome (the header's reference-chart facts) is not the
    instrument's. */
const VEC_BAD = /\bbirth\b|recorded at intake/i;
function vecWordsAudit(V) {
  if (!VEC) return; let n = 0; const bad = new Map();
  const scan = (t, where) => { if (!t) return; n++; const m = VEC_BAD.exec(t); if (!m) return; const q = String(t).replace(/\s+/g, ' '); const i = q.search(VEC_BAD);
    bad.set(`${where}|${q}`, `“${m[0]}” in ${where}: “${q.slice(Math.max(0, i - 48), i + 48)}”`); };
  const roots = [[`.icard[data-inst="${ID}"]`, 'the card'], [`[data-rule="${ID}"]`, 'the rule line'], ['.kl-trad', 'the traditional panel'], ['.kl-uchip', 'the ±U chip'],
    ['.kl-lower', 'the lower row'], ['.kl-tv', 'the test vector\'s facts'], ['.kl-ins', 'the inspector\'s Cara Kāraka section'], ['.kl-vec', 'the inspector\'s vector section'], ['#kl-live', 'the live region']];
  let found = 0;
  for (const [sel, where] of roots) for (const r of document.querySelectorAll(sel)) { found++;
    const wk = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let t; while ((t = wk.nextNode())) scan(t.nodeValue, where);
    for (const e of [r, ...r.querySelectorAll('*')]) for (const a of ['title', 'aria-label', 'data-al']) scan(e.getAttribute(a), `${where} @${a}`); }
  if (!found) err(`instrument ${ID}: test vector ${CASE}: none of the page's text was found to read`);
  for (const p of [...J.PLANETS, 'As']) scan(insSectionHtml(p), `the inspector's Cara Kāraka section for ${p}`);
  SPOKEN.split('\n').forEach((l) => scan(l, 'the spoken list'));
  for (const msg of bad.values()) err(`instrument ${ID}: test vector ${CASE} is not a birth: ${msg}`);
  if (V) V.vecWordsChecked = n;
}
/** I1 rows: the traditional table's rows and the ladder's are one grid (each traditional row within 0.5 px of the
    ladder row of the same slot), whenever both are on screen. */
function alignAudit(el, tt, V) {
  if (!tt || !tt.getClientRects().length || !el.getClientRects().length) { V.rowsAligned = 0; return; }
  const a = [...tt.querySelectorAll('tbody tr[data-slot]')], b = [...el.querySelectorAll('table.kl-lt tbody tr[data-slot]')]; let n = 0;
  a.forEach((tr, i) => { const q = b[i]; if (!q) { err(`instrument ${ID}: traditional row ${i} has no ladder row`); return; } n++; const d = tr.getBoundingClientRect().top - q.getBoundingClientRect().top;
    if (Math.abs(d) > 0.5) err(`instrument ${ID}: traditional row ${i} sits ${d.toFixed(1)} px off the ladder's row`); });
  V.rowsAligned = n;
}
/** Every JA2 interval ≥ BAND_MIN wide on the ruler has its band (or bracket) on the main ruler, magnifier or not. */
function bandAudit(svgs, m, g, V) {
  let n = 0;
  for (const r of m.P) for (const [lo, hi] of (r.range ? r.range.intervals : [])) { if (!bandKind(g.X(hi) - g.X(lo))) continue; n++;
    const hit = svgs.some((sv) => [...sv.querySelectorAll(`[data-iv][data-id="${r.planet}"]`)].some((e) => !e.dataset.lp && e.dataset.iv === `${lo},${hi}`));
    if (!hit) err(`instrument ${ID}: ${r.planet}'s ±U range ${J.absDms(lo)}–${J.absDms(hi)} (${r3(g.X(hi) - g.X(lo))} px) has no band on the ruler`); }
  V.bandsChecked = n;
}
/** T-ANG for F6: every mark that carries an engine degree sits within 0.01° (× P/30 px) of x₀ + P·d/30; the
    magnifier's marks within 0.01 px of its own linear map (×Z about its centre); T-TIME for the split lines and the
    day lines: every mark with an instant (data-ms, data-dms) within 1 s of it, measured in time (the drawn x mapped
    back through the column's scale: 600 s per px on the ±6 h line, 1200 s per px on the day line), reported in the
    kit's unit, seconds, as V.timeErrMax (V.timeErrPx keeps the pixel figure). */
function rulerAudit(svgs, g, V, Ls) {
  let e = 0; const chk = (x, d, what) => { const dd = Math.abs(((x - g.x0) * 30) / g.P - d); e = Math.max(e, dd); if (dd > 0.01) err(`instrument ${ID}: T-ANG ${what} drawn ${dd.toFixed(4)}° off`); };
  let le = 0; const lchk = (x, d, what) => { if (!Ls.length) { err(`instrument ${ID}: magnifier ${what} without a magnifier`); return; } const dd = Math.min(...Ls.map((L) => Math.abs(x - L.lx(d)))); le = Math.max(le, dd); if (dd > 0.01) err(`instrument ${ID}: magnifier ${what} drawn ${dd.toFixed(3)} px off`); };
  let te = 0, ts = 0; const tsec = (dd, T) => (dd * T) / g.tlW / 1000;   // px → s on a column spanning T ms
  const tchk = (x, ms, what, day) => { const dd = Math.abs(x - (day ? g.TD(ms) : g.T(ms))); const sec = tsec(dd, day ? KD.day.dayMs : 2 * WMS); te = Math.max(te, dd); ts = Math.max(ts, sec);
    if (sec > 1) err(`instrument ${ID}: T-TIME ${what} at ${ms} ms drawn ${sec.toFixed(3)} s (${dd.toFixed(4)} px) off; tolerance 1 s`); };
  for (const svg of svgs) {
    for (const l of svg.querySelectorAll('line[data-adv]')) { chk(+l.getAttribute('x1'), +l.dataset.adv, `${l.dataset.id} tick`); chk(+l.getAttribute('x2'), +l.dataset.adv, `${l.dataset.id} tick`); }
    for (const l of svg.querySelectorAll('line[data-edge]')) chk(+l.getAttribute('x1'), +l.dataset.edge, `${l.dataset.id} ±U edge`);
    for (const l of svg.querySelectorAll('line[data-d]')) { chk(+l.getAttribute('x1'), +l.dataset.d, 'ruler mark'); chk(+l.getAttribute('x2'), +l.dataset.d, 'ruler mark'); }
    for (const l of svg.querySelectorAll('line[data-tie]')) chk(+l.getAttribute('x1'), +l.dataset.tie, 'tie join');
    for (const l of svg.querySelectorAll('line[data-a]')) { chk(Math.min(+l.getAttribute('x1'), +l.getAttribute('x2')), +l.dataset.a, 'margin'); chk(Math.max(+l.getAttribute('x1'), +l.getAttribute('x2')), +l.dataset.b, 'margin'); }
    for (const cEl of svg.querySelectorAll('circle[data-deg]')) chk(+cEl.getAttribute('cx'), +cEl.dataset.deg, 'Rāhu actual degree');
    for (const l of svg.querySelectorAll('line[data-lx]')) { lchk(+l.getAttribute('x1'), +l.dataset.lx, 'mark'); lchk(+l.getAttribute('x2'), +l.dataset.lx, 'mark'); }
    for (const l of svg.querySelectorAll('line[data-la]')) { lchk(Math.min(+l.getAttribute('x1'), +l.getAttribute('x2')), +l.dataset.la, 'step'); lchk(Math.max(+l.getAttribute('x1'), +l.getAttribute('x2')), +l.dataset.lb, 'step'); }
    for (const l of svg.querySelectorAll('line[data-ms]')) { tchk(+l.getAttribute('x1'), +l.dataset.ms, 'split mark'); tchk(+l.getAttribute('x2'), +l.dataset.ms, 'split mark'); }
    for (const p of svg.querySelectorAll('path[data-ms]')) { const mm = /^M\s*([-\d.]+)/.exec(p.getAttribute('d')); tchk(+mm[1], +p.dataset.ms, 'split event'); }
    if (g.TD) for (const el of svg.querySelectorAll('[data-dms]')) { const x = el.tagName === 'path' ? +/^M\s*([-\d.]+)/.exec(el.getAttribute('d'))[1] : +el.getAttribute('x1'); tchk(x, +el.dataset.dms, 'day mark', true);
      if (el.tagName === 'line') tchk(+el.getAttribute('x2'), +el.dataset.dms, 'day mark', true); }
  }
  V.angleErrMax = Math.max(V.angleErrMax || 0, e); V.loupeErrPx = le; V.timeErrPx = te; V.timeErrMax = Math.max(V.timeErrMax || 0, ts); V.timeErrUnit = 's';
}
/** The navāṃśa strip prints exact bounds: each cell's title states q·200′ and (q + 1)·200′ (whole arcminutes). */
function navAudit(svg, V) {
  let n = 0;
  for (const t of svg.querySelectorAll('text.kl-nv-t[data-q]')) { const q = +t.dataset.q; const ti = t.parentNode.querySelector('title'); const mm = ti && /\((\d+)°(\d\d)′–(\d+)°(\d\d)′\)/.exec(ti.textContent); n++;
    const a = mm ? +mm[1] * 60 + +mm[2] : NaN, b = mm ? +mm[3] * 60 + +mm[4] : NaN;
    if (a !== 200 * q || b !== 200 * (q + 1) || NV[q] !== 200 * q) err(`instrument ${ID}: navāṃśa ${q + 1} bounds read ${mm ? mm[0] : '(none)'}, expected ${fArcmin(200 * q)}–${fArcmin(200 * (q + 1))}`); }
  V.navBounds = n;
}
/** No SVG text over visible table text (the overlay sits on the table): every SVG text box against every text run of
    the table's header and cells, each at its effective opacity (> 0.02 counts as visible). */
function tableTextAudit(el, svg, V) {
  const base = el.getBoundingClientRect(); const html = []; let n = 0;
  const op = (e, stopAt) => { let a = 1; for (let x = e; x && x !== stopAt; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.visibility === 'hidden' || cs.display === 'none') return 0; a *= parseFloat(cs.opacity); } return a; };
  for (const tb of el.querySelectorAll('table.ktable')) for (const cell of tb.querySelectorAll('th, td')) {
    const wk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); let t;
    while ((t = wk.nextNode())) { if (!t.nodeValue.trim()) continue; const a = op(t.parentElement, el); if (a <= 0.02) continue; const rg = document.createRange(); rg.selectNodeContents(t);
      for (const q of rg.getClientRects()) if (q.width > 0.5) html.push({ s: t.nodeValue.trim(), box: [q.left - base.left, q.top - base.top + 2, q.right - base.left, q.bottom - base.top - 2] }); } }
  const sop = (e) => { let a = 1; for (let x = e; x && x !== svg; x = x.parentNode) if (x.getAttribute && x.getAttribute('opacity') !== null) a *= +x.getAttribute('opacity'); return a; };
  for (const t of svg.querySelectorAll('text')) { if (sop(t) <= 0.02) continue; const b = t.getBBox(); const box = [b.x, b.y, b.x + b.width, b.y + b.height];
    for (const h of html) { n++; if (box[0] < h.box[2] - 0.5 && h.box[0] < box[2] - 0.5 && box[1] < h.box[3] - 0.5 && h.box[1] < box[3] - 0.5) err(`instrument ${ID}: SVG text “${t.textContent}” over table text “${h.s}”`); } }
  V.tableTextPairs = n;
}
/** The keyboard ring of every focusable target (the kit's .hit.kr: the target's own 2 px stroke, centred on its edge)
    clears every glyph by ≥ 2 px: a glyph lies inside the ring (≥ 2 px from its inner edge) or outside it (≥ 2 px from
    its outer edge), never under it. Per glyph (SVG getExtentOfChar), so a holder's ring around its name in “Sa → Mo” is
    held against the arrow beside it; the drawing's glyphs and the ladder table's text (Range rects) under the overlay.
    At rest only (a SHIFT's riding rows pass through any ring for 250 ms). */
const RING_CLEAR = 2;
function ringAudit(el, svg, V) {
  const half = 1; const box0 = svg.getBoundingClientRect(); const G = [];
  const sop = (e) => { let a = 1; for (let x = e; x && x !== svg; x = x.parentNode) if (x.getAttribute && x.getAttribute('opacity') !== null) a *= +x.getAttribute('opacity'); return a; };
  for (const t of svg.querySelectorAll('text')) { if (sop(t) <= 0.02 || getComputedStyle(t).visibility === 'hidden' || !t.getClientRects().length) continue; const s = t.textContent;
    for (let i = 0; i < t.getNumberOfChars(); i++) { if (!s[i] || !s[i].trim()) continue; const b = t.getExtentOfChar(i); if (!(b.width > 0)) continue; G.push({ s, ch: s[i], b: [b.x, b.y, b.x + b.width, b.y + b.height] }); } }
  for (const tb of el.querySelectorAll('table.ktable')) for (const cell of tb.querySelectorAll('th, td')) { const wk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); let t;
    while ((t = wk.nextNode())) { if (!t.nodeValue.trim()) continue; let a = 1; for (let x = t.parentElement; x && x !== el; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.visibility === 'hidden' || cs.display === 'none') a = 0; a *= parseFloat(cs.opacity); } if (a <= 0.02) continue;
      const rg = document.createRange(); rg.selectNodeContents(t); for (const q of rg.getClientRects()) if (q.width > 0.5) G.push({ s: t.nodeValue.trim(), ch: '', b: [q.left - box0.left, q.top - box0.top, q.right - box0.left, q.bottom - box0.top] }); } }
  let n = 0; const bad = new Map();
  for (const h of svg.querySelectorAll('.hit.kr[tabindex]')) { const x = +h.getAttribute('x'), y = +h.getAttribute('y'), w = +h.getAttribute('width'), hh = +h.getAttribute('height');
    const inn = [x + half + RING_CLEAR, y + half + RING_CLEAR, x + w - half - RING_CLEAR, y + hh - half - RING_CLEAR], out = [x - half - RING_CLEAR, y - half - RING_CLEAR, x + w + half + RING_CLEAR, y + hh + half + RING_CLEAR];
    for (const q of G) { n++; const b = q.b; const inside = b[0] >= inn[0] && b[1] >= inn[1] && b[2] <= inn[2] && b[3] <= inn[3]; const apart = b[2] <= out[0] || b[0] >= out[2] || b[3] <= out[1] || b[1] >= out[3];
      if (!inside && !apart) bad.set(`${h.dataset.key || h.dataset.gid}|${q.s}|${q.ch}`, `the keyboard ring of “${h.getAttribute('aria-label').slice(0, 40)}” (${[x, y, x + w, y + hh].map(r3).join(', ')}) runs within ${RING_CLEAR} px of “${q.ch || q.s}” in “${q.s.slice(0, 30)}” (${b.map(r3).join(', ')})`); } }
  for (const m of bad.values()) err(`instrument ${ID}: ${m}`);
  V.ringGlyphPairs = n;
}
/** A leader ends on its own tick's (or cluster's) free top, never inside another tick. */
function leaderAudit(svg, V) {
  const ticks = [...svg.querySelectorAll('line.kl-tk')].map((l) => ({ id: l.dataset.id, x: +l.getAttribute('x1'), y0: Math.min(+l.getAttribute('y1'), +l.getAttribute('y2')), y1: Math.max(+l.getAttribute('y1'), +l.getAttribute('y2')) }));
  let n = 0; const seen = new Set();
  for (const l of svg.querySelectorAll('line.ld[data-ps]')) { const ps = l.dataset.ps.split(' '); const k = ps.join(); if (seen.has(k)) continue; seen.add(k); n++;
    const x = +l.getAttribute('x1'), y = +l.getAttribute('y1');
    for (const t of ticks) if (!ps.includes(t.id) && Math.abs(x - t.x) <= 1 && y >= t.y0 - 0.01 && y <= t.y1 + 0.01) err(`instrument ${ID}: the leader of “${l.dataset.ps}” ends inside ${t.id}'s tick`); }
  V.leaders = n;
}
/** Table cells hold their text (nowrap, overflow hidden would cut it silently). */
function cellClipAudit(el, V) {
  const tb = el.querySelector('table.ktable:not(.kl-ghost)'); let n = 0;
  for (const td of tb.querySelectorAll('td, th')) { n++; if (td.scrollWidth > td.clientWidth + 1) err(`instrument ${ID}: clipped cell “${td.textContent.trim().slice(0, 40)}” (${td.scrollWidth} in ${td.clientWidth})`); }
  V.cellsChecked = n;
}
/** T-EQ for the ticks: each tick's graha, rank and advancement equal its ladder row (the engine's), the traditional
    row of that rank names the same graha and prints that advancement; the tick sits on its row (the drawing and the
    tables share rows). Returns the number of ticks checked. */
/** T-EQ for Show how's ticks (steps 1–4, at rest or in motion): each tick's longitude is the graha table's row for the
    same graha (its data-lon, its sign and its printed degree in sign), and at rest its ruler value is that longitude's
    value on the step's ruler (step 1: λ/12 on the 0–360° strip; 2 and 3: the degree in sign; 4: the advancement, the
    traditional table's). Returns the values checked. */
function deriveEqAudit(svg, V) {
  let n = 0; const lo = document.querySelector('.kl-lower table'); const tt = tradTable();
  for (const t of svg.querySelectorAll('line.kl-tk[data-lon]')) { const p = t.dataset.id; const lon = +t.dataset.lon;
    const row = lo && lo.querySelector(`tbody tr[data-id="${p}"]`); if (!row || row.dataset.lon === undefined) { err(`instrument ${ID}: T-EQ Show how's ${p} tick has no graha-table row with a longitude`); continue; }
    n++; if (Math.abs(+row.dataset.lon - lon) > 1e-9) err(`instrument ${ID}: T-EQ ${p} longitude ${lon} on Show how's tick ≠ ${row.dataset.lon} in the graha table`);
    const sg = row.querySelector('td b'), tx = row.querySelector('.lon'); n += 2;
    if (!sg || sg.textContent !== SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)].abbr) err(`instrument ${ID}: T-EQ ${p} sign ${sg ? sg.textContent : 'missing'} in the graha table, ${SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)].abbr} on Show how's tick`);
    if (!tx || tx.textContent !== J.dms(lon, { pad: true })) err(`instrument ${ID}: T-EQ ${p} reads “${tx ? tx.textContent : ''}” in the graha table, ${J.dms(lon, { pad: true })} on Show how's tick`);
    if (t.dataset.adv === undefined) continue; const k = st.derive; const a = +t.dataset.adv; n++;
    const want = k === 1 ? lon / 12 : k === 2 || k === 3 ? ((lon % 30) + 30) % 30 : null;
    if (want !== null && Math.abs(a - want) > 1e-9) err(`instrument ${ID}: T-EQ ${p} on step ${k}'s ruler at ${a}, its longitude gives ${want}`);
    if (k === 4) { const q = tt && tt.querySelector(`tbody tr[data-id="${p}"]`); if (!q || Math.abs(+q.dataset.adv - a) > 1e-9) err(`instrument ${ID}: T-EQ ${p} advancement ${a} on step 4, ${q ? q.dataset.adv : 'no row'} in the traditional table`); } }
  return n;
}
function eqAudit(svg, table, m, g, V) {
  let n = 0; const rows = [...table.querySelectorAll('tbody tr[data-rank]')]; const top = table.getBoundingClientRect().top; const tt = tradTable();
  const trows = tt ? [...tt.querySelectorAll('tbody tr[data-rank]')] : [];
  for (const t of svg.querySelectorAll('line.kl-tk[data-rank]')) {
    const tr = rows[+t.dataset.rank]; n++; if (!tr) { err(`instrument ${ID}: T-EQ no row ${t.dataset.rank}`); continue; }
    if (tr.dataset.id !== t.dataset.id) err(`instrument ${ID}: T-EQ row ${t.dataset.rank} is ${tr.dataset.id} in the table, ${t.dataset.id} on the ladder`);
    if (tr.dataset.karaka !== t.dataset.karaka) err(`instrument ${ID}: T-EQ ${t.dataset.id} kāraka ${t.dataset.karaka} ≠ ${tr.dataset.karaka}`);
    if (Math.abs(+tr.dataset.adv - +t.dataset.adv) > 1e-9) err(`instrument ${ID}: T-EQ ${t.dataset.id} advancement ${t.dataset.adv} ≠ ${tr.dataset.adv}`);
    const q = trows[+t.dataset.rank]; if (!q || q.dataset.id !== t.dataset.id) err(`instrument ${ID}: T-EQ the traditional row ${t.dataset.rank} is ${q ? q.dataset.id : 'missing'}, the ladder's ${t.dataset.id}`);
    else { const txt = q.querySelector('.adv').textContent; if (txt !== fAdv(+t.dataset.adv)) err(`instrument ${ID}: T-EQ ${t.dataset.id} reads “${txt}” in the traditional table, drawn at ${fAdv(+t.dataset.adv)}`); }
    const rb = tr.getBoundingClientRect(); const y = (+t.getAttribute('y1') + +t.getAttribute('y2')) / 2;
    if (Math.abs(rb.top - top - g.top(+t.dataset.rank)) > 0.5 || Math.abs(rb.height - ROW) > 0.5) err(`instrument ${ID}: row ${t.dataset.rank} at ${(rb.top - top).toFixed(1)} (${rb.height.toFixed(1)} tall), drawing assumes ${g.top(+t.dataset.rank)}`);
    if (Math.abs(y - g.yc(+t.dataset.rank)) > 0.01) err(`instrument ${ID}: ${t.dataset.id} tick off its row`);
  }
  const kk = table.querySelector('tr.kk'); if (kk && Math.abs(kk.getBoundingClientRect().top - top - g.kkTop) > 0.5) err(`instrument ${ID}: kārakāṃśa row at ${(kk.getBoundingClientRect().top - top).toFixed(1)}, drawing assumes ${g.kkTop}`);
  return n;
}
/** Printed arithmetic: any “a − b = c” or “a + b = c” of angles in the card, the rule line or the inspector's kāraka
    section (visible text and titles) must close to the arcsecond as printed. There should be none; this holds it. */
function equationAudit(roots) {
  const A = String.raw`(\d+)°(?:(\d\d)′)?(?:(\d\d)″)?`; const re = new RegExp(`${A}\\s*([−+])\\s*${A}\\s*=\\s*${A}`, 'g');
  const sec = (m, i) => +m[i] * 3600 + +(m[i + 1] || 0) * 60 + +(m[i + 2] || 0); let n = 0;
  for (const root of roots) { const texts = [root.textContent]; root.querySelectorAll('[title]').forEach((e) => texts.push(e.getAttribute('title'))); root.querySelectorAll('title').forEach((e) => texts.push(e.textContent));
    for (const t of texts) for (const m of t.replace(/[  ]/g, ' ').matchAll(re)) { n++; const a = sec(m, 1), b = sec(m, 5), r = sec(m, 8); const want = m[4] === '+' ? a + b : a - b;
      if (want !== r) err(`instrument ${ID}: printed “${m[0]}” does not close (${want} ″ ≠ ${r} ″)`); } }
  return n;
}
/** The kit dims the whole drawing while a graha is revealed; a graha with no marks here (Ketu, the Lagna) dims nothing.
    Its marks may lie in the underlay alone (birth time unknown: Rāhu's, Guru's, Śukra's and Sūrya's day stretches). */
function revealFix() {
  const rv = K.bus.state.reveal; const id = rv && rv.kind === 'graha' ? rv.id : null; const svg = document.querySelector('.kl-ov-host svg.inst'); if (!svg) return;
  const un = document.querySelector('.kl-under svg'); const has = (e) => !!(e && e.querySelector(`.rv[data-id="${id}"]`));
  if (id && !has(svg) && !has(un)) svg.classList.remove('revealing');
  if (!un) return; const on = svg.classList.contains('revealing'); un.classList.toggle('revealing', on);
  un.querySelectorAll('.rv-on').forEach((e) => e.classList.remove('rv-on')); if (on) un.querySelectorAll(`.rv[data-id="${id}"]`).forEach((e) => e.classList.add('rv-on'));
}
/** Selection in place: both tables' rows (.sel; the traditional rows' aria-current and name) and the drawing's row
    targets (aria-pressed) follow the focus; the traditional table's roving tab stop follows the row that holds the
    keyboard focus, else the selected row. Nothing is rebuilt. */
function applyFocus() {
  const id = selOf();
  document.querySelectorAll('.kl-body table.kl-lt tbody tr[data-id]').forEach((tr) => tr.classList.toggle('sel', tr.dataset.id === id));
  document.querySelectorAll('.kl-ov-host .hit[data-gid]').forEach((h) => h.setAttribute('aria-pressed', String(h.dataset.gid === id)));
  const tt = tradTable();
  if (tt) { const trs = [...tt.querySelectorAll('tbody tr[tabindex]')]; const act = document.activeElement; const fr = act && tt.contains(act) ? act.closest('tr[tabindex]') : null;
    trs.forEach((tr) => { const on = tr.dataset.id === id; tr.classList.toggle('sel', on); if (on) tr.setAttribute('aria-current', 'true'); else tr.removeAttribute('aria-current');
      tr.setAttribute('aria-label', `${tr.dataset.al}${on ? ', selected' : ''}`); });
    const t = fr || trs.find((tr) => tr.dataset.id === id) || trs.find((tr) => tr.getAttribute('tabindex') === '0') || trs[0]; trs.forEach((tr) => tr.setAttribute('tabindex', tr === t ? '0' : '-1')); }
  selBand();
}
/** The selection wash as one band per table (SHIFT only; at rest the row's own cells carry it). */
function selBand(y, a) {
  const id = selOf(); const v = SH.live && id && SH.live.g[id];
  const el = body(); const b = el && el.querySelector('.kl-body > .kl-selband'); const tb = document.querySelector('.kl-tb > .kl-selband');
  if (b) b.style.width = `${cur ? cur.g.W + 16 : 0}px`;
  for (const x of [b, tb]) { if (!x) continue;
    if (y !== undefined) { x.style.top = `${r3(y - 14)}px`; x.style.opacity = a < 1 ? r3(a) : ''; continue; }
    if (v) { x.style.top = `${r3(v.y - 14)}px`; x.style.opacity = v.a < 1 ? r3(v.a) : ''; } else x.style.opacity = '0'; }
}

/* ---------------------------------------------------------------------------------------------
   SHIFT: the scheme changes (7 ⇄ 8). The table is laid out for the new scheme at once; each graha's cells ride from
   where they are on screen to their new row, the drawing's rows with them, over the whole --dur-shift. A pair whose
   marks are the same in both schemes rides with its rows; a pair, a kāraka name, a Margin value, a leaving row (Rāhu),
   the split column or a magnifier that changes leaves first and its successor arrives last (never two values in one
   place at once). The kārakāṃśa strip holds still when the AK is the same; a slot's rule fades with the row that
   leaves it. The header caption and the rule line change value out, then in. The last frame is the cold render.
   Interrupted, it retargets from the frame on screen (SH.live). Under Show how it rides the table only (T.svg false):
   the drawing is Show how's, and its end lays the table alone.
   --------------------------------------------------------------------------------------------- */
const SH = { live: null, T: null }; const PAIRS = new Map(), LOUPES = new Map(), KKS = new Map(), SPL = new Map();
const kkSig = (m) => { const k = `kk:${JSON.stringify(m.kk.candidates.map((x) => [x.planet, x.part, x.sign, x.deg]))}`; KKS.set(k, m.kk); return k; };
const splSig = (m) => { const k = `spl:${m.s}:${m.B.map((bd) => `${bd.b}@${bd.i}:${bd.events.map((e) => e.atMs).join(',')}`).join('|')}`; SPL.set(k, m); return k; };
const rowOf = (p) => { for (const s0 of [st.scheme, ...SCHEMES]) { const r = MODEL(s0).P.find((x) => x.planet === p); if (r) return r; } return null; };
/** The rest state of a scheme as a visual state. */
function restVS(m, g) {
  const prs = pairsOf(m); prs.forEach((p) => PAIRS.set(p.key, p)); const L = loupeOf(m, g); if (L) LOUPES.set(L.key, L);
  return { g: Object.fromEntries(m.P.map((r) => [r.planet, { y: g.yc(r.i), a: 1 }])),
    dl: Object.fromEntries(m.P.map((r) => [r.planet, [{ k: dlKey(m, r), a: 1 }]])),
    key: Array.from({ length: NMAX }, (_, i) => (m.table[i] ? [{ k: keyKey(m.table[i].karaka), a: 1 }] : [])),
    vac: Array.from({ length: NMAX }, (_, i) => (m.table[i] && !m.table[i].planet ? [{ k: VAC, a: 1 }] : [])),
    rule: Array.from({ length: NMAX }, (_, i) => (m.table[i] ? 1 : 0)),
    kk: [{ k: kkKey(m), a: 1 }], kkr: [{ k: kkrKey(m), a: 1 }], kkm: kkStrip(m.kk) ? [] : [{ k: kkKey(m, true), a: 1 }], pairs: prs.map((p) => ({ k: p.key, a: 1 })), loupe: L ? [{ k: L.key, a: 1 }] : [], kks: [{ k: kkSig(m), a: 1 }],
    spl: [{ k: splSig(m), a: 1 }], gEnd: guideEnd(m) };
}
/** A leaving row's ghosts (Rāhu between the 8- and 7-kāraka schemes), from any scheme it takes part in: its graha and
    advancement in the traditional table, its Margin cell in the ladder's. */
function ghostRows(p, g) {
  const s0 = SCHEMES.find((x) => D.schemes[x].assignments.some((a) => a.planet === p)); const a = D.schemes[s0].assignments.find((x) => x.planet === p);
  const tt = document.createElement('table'); tt.className = 'ptable ktable kl-ghost'; tt.setAttribute('aria-hidden', 'true'); const tw = tradTable(); tt.style.width = `${tw ? tw.offsetWidth : 268}px`;
  tt.innerHTML = `${TT_COLS}<tbody><tr><td></td><td class="gc"><span class="gab">${p}</span><span class="gname">${sa(GR[p].iast)}</span></td><td class="r"><span class="num lon adv">${fAdv(a.advancement)}</span></td></tr></tbody>`;
  const lt = document.createElement('table'); lt.className = 'ptable ktable kl-ghost'; lt.setAttribute('aria-hidden', 'true'); lt.style.width = `${g.W + 16}px`;
  lt.innerHTML = `${colgroup(g)}<tbody><tr><td class="g"></td><td class="plot"></td><td class="r dl">${stack([])}</td><td class="tl"></td></tr></tbody>`;
  return { tt, lt };
}
/** A label as it is on screen (its text and inline opacity): what a SHIFT starts from, so an interrupted swap hands
    over the text and the opacity it had reached. The trad header also carries its gloss state (nodeva). */
const grab = (elx) => (elx ? { h: elx.innerHTML, a: elx.style.opacity === '' ? 1 : +elx.style.opacity } : null);
/** A label that changes value during a SHIFT (the h-notes, the rule line), from what was on screen: the same text
    fades up from where it was (REVEAL_IN, at once); another text fades out from there (REVEAL_OUT), then the new one
    fades in. Every exit clears the inline opacity (the end, a stop, a re-layout: clearSwaps in cold). */
function swapLabel(elx, cap, newH) {
  if (!elx || !cap) return null; const a0 = cap.a; let shown = null;
  if (cap.h === newH) return a0 >= 0.999 ? null : (Sg) => { if (shown !== newH) { elx.innerHTML = newH; shown = newH; } elx.style.opacity = Sg.p >= 1 ? '' : r3(a0 + (1 - a0) * Sg.up); };
  return (Sg) => { const t = Sg.p >= 1 || Sg.cin > 0 || Sg.out <= 0.001; const h = t ? newH : cap.h; if (shown !== h) { elx.innerHTML = h; shown = h; }
    elx.style.opacity = Sg.p >= 1 ? '' : r3(t ? Sg.cin : a0 * Sg.out); };
}
/** The traditional panel's header in one swap: its note and the title's Devanagari gloss (fitTradHead drops the gloss
    when a long note needs the room). The old note keeps the old gloss state until the crossover, so it never clips;
    a gloss that comes or goes fades with its note. */
function swapTradHead(th, cap, newH, newNodeva) {
  const n = th && th.querySelector('.h-note'); const dv = th && th.querySelector('.ic-t .deva'); if (!n || !cap) return null;
  const f = swapLabel(n, cap, newH); const gloss = cap.nodeva !== newNodeva;
  if (!f && !gloss) return null;
  return (Sg) => { if (f) f(Sg); const t = Sg.p >= 1 || Sg.cin > 0 || Sg.out <= 0.001; th.classList.toggle('nodeva', t ? newNodeva : cap.nodeva);
    if (dv) dv.style.opacity = !gloss || Sg.p >= 1 ? '' : r3(t ? Sg.cin : Sg.out); };
}
/** A frozen SHIFT frame (?frame=): every swapping label that is visible fits its box (the gate measures the same). */
function swapAudit() {
  for (const e of document.querySelectorAll(`[data-rule="${ID}"] .rl-what, .icard[data-inst="${ID}"] .ic-h .h-note, .kl-trad .kl-th .h-note, .kl-trad .kl-th`)) {
    let a = 1; for (let x = e; x && x !== document.body; x = x.parentElement) a *= parseFloat(getComputedStyle(x).opacity);
    if (a > 0.02 && !fitsFrac(e)) err(`instrument ${ID}: SHIFT frame ${K.motion.frame}: “${e.textContent.trim().slice(0, 40)}” clips while visible (opacity ${r3(a)})`); }
}
/** No swap's inline state outlives a render (cold): the labels' opacity, the gloss's. */
function clearSwaps() {
  for (const e of document.querySelectorAll(`[data-rule="${ID}"], .icard[data-inst="${ID}"] .ic-h .h-note, .kl-trad .kl-th .h-note, .kl-trad .kl-th .ic-t .deva, .kl-lower td.kl-kc`)) e.style.opacity = '';
}
/** The rows ride for the whole token; when a row leaves (Rāhu, 8 → 7) it goes first (REVEAL_OUT) and the rows ride
    after it (§1.6: nothing rides into a slot that is still held); what arrives fades in last. */
const SHIFT_WIN = (leave) => (leave ? (Dm, q) => [q, Dm] : (Dm) => [0, Dm]);
function makeShift(V0, mB, g, swaps, svg = true) {
  const el = body(); const kb = el.querySelector('.kl-body'); const th = tradHost(); kb.classList.add('shifting'); if (th) th.classList.add('shifting'); const VB = restVS(mB, g);
  const tb = kb.querySelector('table.kl-lt'); const tt = tradTable(); const trL = {}, trT = {};
  tb.querySelectorAll('tbody tr[data-id][data-rank]').forEach((x) => { trL[x.dataset.id] = x; }); if (tt) tt.querySelectorAll('tbody tr[data-id][data-rank]').forEach((x) => { trT[x.dataset.id] = x; });
  const slotsL = [...tb.querySelectorAll('tbody tr[data-slot]')], slotsT = tt ? [...tt.querySelectorAll('tbody tr[data-slot]')] : [];
  const ov = kb.querySelector('.kl-ov-host');
  // what moves, what leaves, what arrives
  const G = {}; for (const p of new Set([...Object.keys(V0.g), ...Object.keys(VB.g)])) {
    const a0 = V0.g[p] ? V0.g[p].a : 0; if (!VB.g[p] && a0 <= 0.001) continue;
    G[p] = VB.g[p] ? { y0: V0.g[p] ? V0.g[p].y : VB.g[p].y, y1: VB.g[p].y, a: nx(a0, 1), dl: xfSet(V0.dl[p], [VB.dl[p][0].k]) }
      : { y0: V0.g[p].y, y1: V0.g[p].y, a: nx(a0, 0), dl: xfSet(V0.dl[p], []), leaving: true }; }
  const keys1 = (l) => (l[0] ? [l[0].k] : []);
  const KEY = slotsL.map((x, i) => xfSet(V0.key[i], keys1(VB.key[i]))); const VACX = slotsL.map((x, i) => xfSet(V0.vac[i], keys1(VB.vac[i])));
  const KK = xfSet(V0.kk, [VB.kk[0].k]), KKR = xfSet(V0.kkr, [VB.kkr[0].k]), KKM = xfSet(V0.kkm, VB.kkm.map((e) => e.k)), PR = xfSet(V0.pairs, VB.pairs.map((e) => e.k)), LP = xfSet(V0.loupe, VB.loupe.map((e) => e.k)), KKS_ = xfSet(V0.kks, [VB.kks[0].k]), SP = xfSet(V0.spl, [VB.spl[0].k]);
  const ghosts = {}; for (const p of Object.keys(G)) if (G[p].leaving) { const gr = ghostRows(p, g); kb.insertBefore(gr.lt, ov); if (th) th.appendChild(gr.tt); ghosts[p] = gr; }
  // the vacant text of a slot that stops being vacant rides in a one-cell ghost at that slot (traditional table)
  const vghost = slotsL.map((x, i) => { if (!th || !(V0.vac[i] || []).some((e) => e.a > 0.001) || (VB.vac[i] || []).length) return null; const t = document.createElement('table');
    t.className = 'ptable ktable kl-ghost'; t.setAttribute('aria-hidden', 'true'); t.style.width = `${tt ? tt.offsetWidth : 268}px`; t.style.top = `${g.top(i)}px`;
    t.innerHTML = `${TT_COLS}<tbody><tr class="vac"><td></td><td colspan="2" class="vt"></td></tr></tbody>`; th.appendChild(t); return t; });
  const kkT = tt ? tt.querySelector('tr.kk td.kkt') : null, kkR = tb.querySelector('tr.kk td.kkr'), kkM = tb.querySelector('tr.kk td.plot');
  const leavingRows = Object.keys(G).filter((pp) => G[pp].leaving).map((pp) => rowOf(pp)).filter(Boolean);
  const T = { svg };
  /** The drawing of a live state (the rows where they ride): bands, ticks, pairs, split column, magnifier, Rāhu, strip,
      the gutter (each slot's kāraka cross-fading in place, each graha's label riding with its row). */
  T.draw = (S, live, o = {}) => {
    const tickBoxes = []; const yOf = (pp) => (live.g[pp] ? live.g[pp].y : null);
    const lps = live.loupe.filter((e) => e.a > 0.001).map((e) => ({ L: LOUPES.get(e.k), a: e.a }));
    let raQ = null;
    for (const r of [...mB.P, ...leavingRows]) { const v = live.g[r.planet]; if (!v || v.a <= 0.001) continue;
      alpha(S, v.a, () => { band(S, g, r, v.y); if (o.ticks !== false) tickBoxes.push(tick(S, g, r, v.y)); }); if (r.planet === 'Ra') raQ = { r, y: v.y, a: v.a }; }
    for (const e of live.pairs) { const pr = PAIRS.get(e.k); const yr = yOf(pr.r.planet), yq = yOf(pr.q.planet); if (yr === null || yq === null) continue; alpha(S, e.a, () => pairMarks(S, g, pr, yr, yq)); }
    for (const e of live.spl) alpha(S, e.a, () => splitColumn(S, g, SPL.get(e.k), (bd) => g.bnd(bd.i)));
    const boxes = []; for (const e of lps) { const yr = yOf(e.L.r.planet), yn = yOf(e.L.n.planet); if (yr === null || yn === null) continue; boxes.push(grow(loupeBox(e.L, yr, yn), 1)); alpha(S, e.a, () => drawLoupe(S, g, e.L, yr, yn)); }
    const ra = raQ ? alpha(S, raQ.a, () => rahuMarks(S, g, raQ.r, raQ.y, boxes.concat(S.boxes(2)), !mB.P.some((q) => q.planet === 'Ra'))) || [] : [];
    for (const e of live.kks) alpha(S, e.a, () => kkMarks(S, g, KKS.get(e.k), null));
    if (o.axis !== false) axis(S, g);
    tlAxis(S, g);                                 // once: the split column's axis is the same in every scheme
    if (o.gutter !== false) {
      live.key.forEach((l, i) => l.forEach((e) => { const nm = e.k.slice(e.k.indexOf('|') + 1); gutterKaraka(S, nm, g.yc(i), e.a, nm === 'AK'); }));
      for (const r of [...mB.P, ...leavingRows]) { const v = live.g[r.planet]; if (v && v.a > 0.001) gutterGraha(S, r, v.y, v.a, !mB.P.includes(r)); }
      gutterKk(S, g); }
    guides(S, g, live.gEnd, boxes.concat(ra, S.boxes(2)));
    if (o.hits !== false) rowHits(S, g, mB);
  };
  T.frame = (p) => {
    const Sg = stages(p, 'SHIFT', SHIFT_WIN(leavingRows.length > 0)); const live = { g: {}, dl: {}, key: [], vac: [] };
    const ride = (tds, dy, a) => { for (const td of tds) { td.style.transform = Math.abs(dy) > 1e-3 ? `translateY(${r3(dy)}px)` : ''; td.style.opacity = a < 0.999 ? r3(a) : ''; } };
    for (const [pp, q] of Object.entries(G)) {
      const y = lerp(q.y0, q.y1, Sg.mv), a = q.a(Sg), dl = q.dl(Sg); live.g[pp] = { y, a }; live.dl[pp] = dl;
      if (q.leaving) { for (const t of [ghosts[pp].lt, ghosts[pp].tt]) { t.style.top = `${r3(y - 14)}px`; t.style.opacity = r3(a); } ghosts[pp].lt.querySelector('td.dl').innerHTML = stack(dl); continue; }
      const dy = y - q.y1; const rl = trL[pp], rt = trT[pp];
      if (rl) { const d = rl.querySelector('td.dl'); ride([d], dy, a); d.innerHTML = stack(dl); }
      if (rt) ride([...rt.children].slice(1), dy, a);
    }
    slotsL.forEach((x, i) => { const kl = KEY[i](Sg); live.key[i] = kl; const xt = slotsT[i]; if (xt) { const k = xt.querySelector('td.key'); if (k) k.innerHTML = stack(kl); }
      const vl = VACX[i](Sg); live.vac[i] = vl; const vt = xt && xt.querySelector('td.vt'); if (vt) vt.innerHTML = stack(vl); else if (vghost[i]) vghost[i].querySelector('td.vt').innerHTML = stack(vl);
      // a slot whose rule comes or goes: it fades with the row that leaves or reaches it (in both tables)
      const r0 = V0.rule ? V0.rule[i] : VB.rule[i]; const r1 = VB.rule[i]; const ra = lerp(r0, r1, Sg.mv); (live.rule || (live.rule = []))[i] = ra;
      for (const row of [x, xt]) { if (!row || !(r0 !== r1 || row.dataset.rf)) continue; row.dataset.rf = '1'; for (const td of row.children) td.style.borderBottomColor = ra >= 0.999 ? '' : `color-mix(in srgb, var(--line-faint) ${r3(100 * ra)}%, transparent)`; } });
    live.kk = KK(Sg); live.kkr = KKR(Sg); live.kkm = KKM(Sg); live.pairs = PR(Sg); live.loupe = LP(Sg); live.kks = KKS_(Sg); live.spl = SP(Sg); live.gEnd = lerp(V0.gEnd, VB.gEnd, Sg.mv);
    if (kkT) kkT.innerHTML = stack(live.kk); kkR.innerHTML = stack(live.kkr); if (kkM) kkM.innerHTML = stack(live.kkm);
    for (const f of swaps) if (f) f(Sg);
    SH.live = live; let S = null;
    if (T.svg) { S = scene(g); T.draw(S, live); attach(el, S, mB); cur = { m: mB, g, S }; }
    const sv = live.g[selOf()]; if (sv) selBand(sv.y, sv.a); else selBand(0, 0);
    return S;
  };
  return T;
}
/** The end of a SHIFT is the cold render (§1.6): no ride state survives it (the class, the ghost tables, the band,
    the cells' inline transforms), whatever the tables' own early returns decide. */
function shiftTeardown() {
  document.querySelectorAll('table.kl-ghost').forEach((t) => t.remove());
  for (const h of [tradHost(), document.querySelector('.kl-body')]) if (h) h.classList.remove('shifting');
  selBand();
}
function endShift(T, g, swaps) {
  SH.live = null; SH.T = null; for (const f of swaps) if (f) f({ p: 1 });
  shiftTeardown();
  if (T.svg || !K.motion.active.has(`${ID}:derive`)) cold({ audit: K.motion.frame !== null ? true : 'idle', fresh: true });
  else putTable(MODEL(st.scheme), g);   // Show how holds the drawing: lay the table alone (both tables fresh)
}
function shiftTo(scheme) {
  if (scheme === st.scheme || !body()) return;
  // collapsed (I1), or the birth time unknown (no rank rows ride: each graha's row keeps its place), the scheme changes in one step
  if (!K.card.open(ID) || !cur || UNK) { stop(`${ID}:shift`); st.scheme = scheme; cold(); say(`Scheme ${SCHEME_SEG[scheme]}`); return; }
  const el = body(); const g = geom(el);
  const deriving = (st.derive >= 1 && st.derive <= 4) || K.motion.active.has(`${ID}:derive`);
  const V0 = SH.live || restVS(MODEL(st.scheme), g);
  const ruleEl = document.querySelector(`[data-rule="${ID}"]`); const noteEl = document.querySelector(`.icard[data-inst="${ID}"] .ic-h .h-note`);
  const thEl = document.querySelector('.kl-trad .kl-th'); const tnEl = thEl && thEl.querySelector('.h-note');
  const old = [grab(ruleEl), grab(noteEl), tnEl ? { ...grab(tnEl), nodeva: thEl.classList.contains('nodeva') } : null];
  const kc0 = {}; document.querySelectorAll('.kl-lower tr[data-id] td.kl-kc').forEach((td) => { kc0[td.parentNode.dataset.id] = grab(td); });
  // the graha table's Kāraka cells that change with the scheme swap as the other labels do
  const kcSwaps = () => [...document.querySelectorAll('.kl-lower tr[data-id] td.kl-kc')].map((td) => swapLabel(td, kc0[td.parentNode.dataset.id], td.innerHTML));
  stop(`${ID}:shift`); SH.live = null; SH.T = null; const mB = MODEL(scheme); let swaps; let T;
  if (deriving) { // Show how holds the drawing: it retargets the step under the new scheme; the table rides on its own
    putTable(mB, g); deriveTo(st.derive, scheme);
    st.scheme = scheme; lowerTable(document);
    swaps = [swapLabel(noteEl, old[1], noteEl ? noteEl.innerHTML : ''), swapTradHead(thEl, old[2], tnEl ? tnEl.innerHTML : '', !!thEl && thEl.classList.contains('nodeva')), ...kcSwaps()]; T = makeShift(V0, mB, g, swaps, false);
  } else {
    st.scheme = scheme; cold({ audit: false });
    // at step 5 the rule line is hidden under the caption, which cold() has already set for the new scheme
    swaps = [st.derive === 5 ? null : swapLabel(ruleEl, old[0], ruleEl ? ruleEl.innerHTML : ''), swapLabel(noteEl, old[1], noteEl ? noteEl.innerHTML : ''), swapTradHead(thEl, old[2], tnEl ? tnEl.innerHTML : '', !!thEl && thEl.classList.contains('nodeva')), ...kcSwaps()];
    T = makeShift(V0, mB, g, swaps, true);
  }
  SH.T = T;
  if (K.motion.frame === null) T.frame(0); // the frame on screen now, before the first animation frame: the cold layout never paints
  say(`Scheme ${SCHEME_SEG[scheme]}: ${mB.P.map((r) => `${r.karaka} ${r.planet}`).join(', ')}`);
  K.motion.run(`${ID}:shift`, 'SHIFT', 0, 1, (v, p) => {
    if (p >= 1) { endShift(T, g, swaps); return; }
    const S = T.frame(p); if (S && K.motion.frame !== null) { audit(mB, g, S, false); swapAudit(); }
  });
}

/* ---------------------------------------------------------------------------------------------
   DERIVE driver: D next, ⇧D back, esc ends (from any step, back to the ladder). Every change of step is one staged
   tween of --dur-explain through K.motion that retargets from the frame on screen (the marks then move from its first
   frame, over the whole token; an interrupted flip runs back along its own path); a scheme change during a step
   retargets that step under the new scheme (a leaving Rāhu fades out with what leaves). D during a SHIFT takes the
   drawing from the SHIFT's frame on screen (it fades as the ladder does), and the SHIFT rides on in the table.
   --------------------------------------------------------------------------------------------- */
const DV = { live: null };
/** A SHIFT's frame on screen as Show how's starting state. */
function fromShift(T, live, g) {
  const m = MODEL(st.scheme); const ticks = {};
  for (const [p, v] of Object.entries(live.g)) { if (v.a <= 0.001) continue; const r = rowOf(p); if (r) ticks[p] = { x: g.X(r.adv), y: v.y, h: 16, a: v.a }; }
  return { k: 0, s: st.scheme, rest: false, ticks, cells: derivePose(0, g, m).cells, cap: [], kh: 0, rl: 1, ax: 1, lad: 0, tb: 1,
    frz: { a: 1, draw: (S) => T.draw(S, live, { ticks: false, axis: false, gutter: false, hits: false }) }, labs: [], items: [], ride: [], mir: 0, circ: 0, cons: 0, fl: null };
}
function makeDerive(V0, k, g, m) {
  const B = deriveRest(k, g, m); const from = V0.k; const same = V0.rest && V0.s === m.s; const fwd = k > from; const retarget = !V0.rest;
  const fold = same && ((from === 1 && k === 2) || (from === 2 && k === 1));
  const sq = same && ((from === 2 && k === 3) || (from === 3 && k === 2));
  const flip = same && ((from === 3 && k === 4) || (from === 4 && k === 3)); const raFlip = flip && hasRa(m);
  // 0 → 1: along the row first (the row names the tick), then down to the strip; to the ladder from a step: back up to
  // the row first, then along it
  const Lp = !same ? null : from === 0 && k === 1 ? 'hv' : k === 0 && from >= 1 && from <= 4 ? 'vh' : null;
  // an interrupted flip that goes back (or on): Rāhu runs along the same lifted path from where he is
  const fl0 = retarget && V0.fl && V0.fl.s === m.s && (k === V0.fl.from || k === V0.fl.to) && B.ticks.Ra ? V0.fl : null;
  // a flip (from rest) draws the step's labels as these items only: a label in the same place in both steps holds, one
  // whose cluster only changes place slides with the motion, a stationary cluster that Rāhu joins holds until he is
  // overhead and then yields (the reverse: it emerges as he leaves), the rest leave or arrive; Rāhu's label rides
  let items = [], ride = null;
  if (flip) { const S0 = scene(g); const A = labelItems(S0, g, m, from), Bi = labelItems(S0, g, m, k);
    const raA = raFlip ? A.find((it) => it.text === 'Ra') : null, raB = raFlip ? Bi.find((it) => it.text === 'Ra') : null;
    const minus = (it) => it.ps.filter((p) => p !== 'Ra').join(' ');
    items = A.filter((it) => it !== raA).map((it) => { const b = Bi.find((q) => q !== raB && q.text === it.text); if (b) return { it, to: b, kind: b.key === it.key ? 'hold' : 'slide' };
      if (raFlip && !it.ps.includes('Ra') && Bi.some((q) => q.ps.includes('Ra') && minus(q) === it.text)) return { it, kind: 'yield' };
      return { it, kind: 'out' }; })
      .concat(Bi.filter((b) => b !== raB && !A.some((a) => a !== raA && a.text === b.text)).map((it) => ({ it, kind: raFlip && !it.ps.includes('Ra') && A.some((q) => q.ps.includes('Ra') && minus(q) === it.text) ? 'emerge' : 'in' })));
    if (raFlip) { const ta = V0.ticks.Ra, tb2 = B.ticks.Ra; ride = { path: flipPath(ta.x, tb2.x, ta.y), offA: raA ? raA.cx - ta.x : 0, offB: raB ? raB.cx - tb2.x : 0, inA: !!raA, inB: !!raB, from, to: k, s: m.s, u0: 0, u1: 1 }; } }
  if (fl0) ride = { ...fl0, u0: fl0.u, u1: k === fl0.to ? 1 : 0 };
  // movement windows: from rest, the marks move between the labels that leave and the labels that arrive (no mark ever
  // crosses a label, at any opacity: the audit holds every frame); Rāhu's flip moves for the whole step (his path is
  // above the labels), after the out-fade if he starts inside a cluster; a retarget moves from its first frame (no hitch
  // where it turns; a leaving label yields to a tick that comes near) and lands before the step's labels arrive
  const win = retarget ? (Dm, q, f) => [0, Dm - f] : flip ? (Dm, q) => [ride && !ride.inA ? q : 0, Dm] : (Dm, q, f) => [q, Dm - f];
  const CAP = xfSet(V0.cap.map((e) => ({ k: e.key, a: e.a })), B.cap.map((e) => e.key), 'cin'); const capMeta = Object.fromEntries([...V0.cap, ...B.cap].map((e) => [e.key, e]));
  const KH = B.kh >= 1 ? (Sg) => V0.kh + (1 - V0.kh) * Sg.cin : (Sg) => V0.kh * Sg.out;
  const AX = nx(V0.ax, B.ax), LAD = nx(V0.lad, B.lad), RL = nx(V0.rl, B.rl); const TB = nx(V0.tb, B.tb);
  const LABS = flip ? () => [] : xfSet(V0.labs.map((e) => ({ ...e, k: `${e.k}|${e.s}` })), B.labs.map((e) => `${e.k}|${e.s}`));
  const ITEMS0 = V0.items.filter((e) => e.a > 0.001), RIDE0 = fl0 ? [] : V0.ride.filter((e) => e.a > 0.001); const rideA0 = fl0 && V0.ride.length ? V0.ride[V0.ride.length - 1].a : 1;
  const three = (Sg, x0, to) => (to >= 1 ? x0 + (1 - x0) * Sg.in : x0 * Sg.out);
  const MIR = raFlip ? (Sg) => (k === 4 ? 1 - Sg.out : 1 - Sg.in) : (Sg) => three(Sg, V0.mir, B.mir);
  const CIRC = raFlip ? (Sg) => (k === 4 ? 1 - Sg.out : 1 - Sg.in) : (Sg) => three(Sg, V0.circ, B.circ);
  const CONS = raFlip ? (Sg) => (k === 4 ? Sg.in : Sg.out) : (Sg) => three(Sg, V0.cons, B.cons);
  const ez = ease('standard'); const LP = {};
  const pose = (Sg) => {
    if (fold) { const u = Sg.mv; return fwd ? foldPose(g, m, clamp(u / PHI), clamp((u - PHI) / (1 - PHI)))
      : foldPose(g, m, 1 - clamp((u - PHI_B) / (1 - PHI_B)), 1 - clamp(u / PHI_B)); }
    if (sq) return collapsePose(g, m, fwd ? Sg.mv : 1 - Sg.mv);
    const ticks = {};
    for (const p of new Set([...Object.keys(V0.ticks), ...Object.keys(B.ticks)])) { const a = V0.ticks[p], b = B.ticks[p];
      if (!b) { ticks[p] = { ...a, a: a.a * Sg.out }; continue; } if (!a || a.a <= 0.001) { ticks[p] = { ...b, a: Sg.in }; continue; }
      if (ride && p === 'Ra') { const u = lerp(ride.u0, ride.u1, Sg.mv); const q0 = ride.path(u); ticks.Ra = { x: q0.x, y: q0.y, h: b.h, a: 1, u }; continue; }
      if (Lp) { const L = LP[p] || (LP[p] = lPath(a.x, a.y, b.x, b.y, Lp === 'hv')); const q0 = L(Sg.mv); ticks[p] = { x: q0.x, y: q0.y, h: lerp(a.h, b.h, Sg.mv), a: 1 }; continue; }
      ticks[p] = { x: lerp(a.x, b.x, Sg.mv), y: lerp(a.y, b.y, Sg.mv), h: lerp(a.h, b.h, Sg.mv), a: a.a + (1 - a.a) * Sg.in }; }
    // the strip (or the rows) come late on the way to them, and go early on the way from them
    const cu = Lp === 'hv' ? ez(clamp((Sg.lin - (1 - PHI_L)) / PHI_L)) : Lp === 'vh' ? ez(clamp(Sg.lin / PHI_L)) : Sg.mv;
    // in a retarget (moving from its first frame) a row or the strip that leaves is gone before the step's labels arrive,
    // and one that arrives waits until the leaving labels are gone
    const cells = V0.cells.map((a, s) => { const b = B.cells[s]; const c = !retarget ? cu : b.a < a.a ? Sg.lv : b.a > a.a ? Sg.ar : cu;
      const al = lerp(a.a, b.a, c); const src = a.a <= 0.001 ? b : b.a <= 0.001 ? a : null;
      return src ? { ...src, a: al, ol: al } : { x: lerp(a.x, b.x, Sg.mv), y: lerp(a.y, b.y, Sg.mv), w: lerp(a.w, b.w, Sg.mv), h: lerp(a.h, b.h, Sg.mv), a: al, ol: al }; });
    return { ticks, cells }; };
  const frame = (p) => {
    const Sg = stages(p, 'DERIVE', win); const P = pose(Sg); const raT = P.ticks.Ra;
    const dist = (it) => (raT ? Math.min(Math.abs(raT.x - it.x0), Math.abs(raT.x - it.x1)) : 99);
    const V = { k, s: m.s, rest: false, ticks: P.ticks, cells: P.cells, cap: CAP(Sg).map((e) => ({ ...capMeta[e.k], a: e.a })), kh: KH(Sg), rl: RL(Sg), ax: AX(Sg), lad: LAD(Sg), tb: TB(Sg),
      frz: V0.frz ? { a: V0.frz.a * Sg.out, draw: V0.frz.draw } : null,
      labs: flip ? LABS(Sg) : LABS(Sg).map((e) => { const [kk, ss] = String(e.k).split('|'); return { k: +kk, s: ss, a: e.a }; }), mir: MIR(Sg), circ: CIRC(Sg), cons: CONS(Sg),
      items: ITEMS0.map((e) => ({ ...e, a: e.a * Sg.out, gone: true })).concat(items.map((q) => (q.kind === 'slide'
        ? { it: { ...q.it, cx: lerp(q.it.cx, q.to.cx, Sg.mv), x: lerp(q.it.x, q.to.x, Sg.mv), yTop: lerp(q.it.yTop, q.to.yTop, Sg.mv) }, kind: 'slide', a: 1 }
        : { it: q.it, kind: q.kind, a: q.kind === 'hold' ? 1 : q.kind === 'out' ? Sg.out : q.kind === 'yield' ? clamp((dist(q.it) - 12) / 20) : q.kind === 'emerge' ? Sg.cin * clamp((dist(q.it) - 12) / 20) : Sg.in }))),
      ride: RIDE0.map((e) => ({ ...e, a: e.a * Sg.out, gone: true })), fl: null };
    // Rāhu's riding label: it fades in as he leaves a cluster; landing in a cluster (or back where a label waits), it
    // leaves (REVEAL_OUT) just before the step's labels arrive (the last REVEAL_IN), never both at once
    if (ride && raT) { const s = raT.u; const Dm = K.motion.ms('DERIVE'), q = K.motion.ms('REVEAL_OUT'), f = K.motion.ms('REVEAL_IN');
      const land = 1 - ease('exit')(clamp((Sg.p * Dm - (Dm - f - q)) / Math.max(1, q)));
      const ra = fl0 ? rideA0 * land : (ride.inA ? 1 : clamp(Sg.mv / 0.2)) * (ride.inB ? 1 : land);
      V.ride.push({ x: raT.x + lerp(ride.offA, ride.offB, s), y: RA_LAB_Y(g) - (g.axTop - 8 - raT.y), a: ra });
      V.fl = { path: ride.path, offA: ride.offA, offB: ride.offB, inA: ride.inA, inB: ride.inB, from: ride.from, to: ride.to, s: ride.s, u: s }; }
    V.items = V.items.filter((e) => e.a > 0.001);
    DV.live = V; return V; };
  return { frame, B };
}
/** The ±U legend follows the ladder's marks (it fades with them during Show how). */
const SWA = { a: 1 };   // kept, so a caption rebuilt mid-step (syncControls) keeps the legend's opacity
function swatchAlpha(a = SWA.a) { SWA.a = a; const sw = document.querySelector(`.icard[data-inst="${ID}"] .ic-h .kl-swh`); if (sw) sw.style.opacity = a >= 0.999 ? '' : r3(a); }
/** Go to step k (0 = the ladder). scheme: retarget the step under another kāraka scheme. */
function deriveTo(k, scheme) {
  const el = body(); if (!el || !cur || UNK || !K.card.open(ID)) return; const from = st.derive;
  if (!(k >= 0 && k <= 5)) return; k = fixStep(MODEL(scheme || st.scheme), k); if (k === from && !scheme && !K.motion.active.has(`${ID}:derive`)) return;
  const g = geom(el); const mOld = MODEL(st.scheme);
  // where the marks are now: the frame on screen (Show how's own, or a SHIFT's), or the rest pose of the step in force
  let V0 = DV.live;
  if (!V0 && SH.T && SH.T.svg && SH.live && K.motion.active.has(`${ID}:shift`)) { V0 = fromShift(SH.T, SH.live, g); SH.T.svg = false; }
  if (!V0) V0 = deriveRest(from, g, mOld);
  stop(`${ID}:derive`); if (scheme) st.scheme = scheme; st.derive = k;
  const m = MODEL(st.scheme); if (scheme) putRule(m, checks(m));
  const T = makeDerive(V0, k, g, m);
  const paint = (V) => { tableState(el.querySelector('table.ktable:not(.kl-ghost)'), V.tb); paintCap(V); swatchAlpha(V.lad + (V.frz ? V.frz.a : 0));
    const S = scene(g); drawDeriveFrame(S, g, m, V); attach(el, S); cur = { m, g, S }; return S; };
  syncControls(); inspectorSection();
  if (K.motion.frame === null) paint(T.frame(0)); // never paint the cold target pose
  say(k ? `Show how ${stepNo(m, k)} of ${STEPS(m).length}: ${plain(STEP_TXT[k](m))}` : 'Show how ended');
  K.motion.run(`${ID}:derive`, 'DERIVE', 0, 1, (v, p) => {
    if (p >= 1) { DV.live = null;
      if (K.motion.active.has(`${ID}:shift`)) { paint(deriveRest(k, g, m)); return; } // the table still rides: the SHIFT's end lays the rest
      cold({ audit: K.motion.frame !== null ? true : 'idle' }); return; }
    const S = paint(T.frame(p));
    if (K.motion.frame !== null) audit(m, g, S, false);
  });
}

/* ---------------------------------------------------------------------------------------------
   Inspector: the focus graha's place on the ladder, appended to the workspace graha inspector (kit §8). In a test
   vector the CHART1 sections are replaced by the vector's own position, so the panel states one place per graha.
   --------------------------------------------------------------------------------------------- */
const num = (s) => J.num(esc(s));
function inspectorSection() {
  const fz = K.bus.state.focus; const ins = document.querySelector('[data-mount="inspector"] .inspector .ins-body'); if (!ins || !fz || fz.kind !== 'graha') return;
  const old = ins.querySelector('.kl-ins'); if (old) old.remove();
  patchInspector(ins, fz.id); if (UNK) { uInspector(ins, fz.id); return; }
  const sec = document.createElement('div'); sec.className = 'ins-sec kl-ins'; sec.innerHTML = insSectionHtml(fz.id);
  const first = ins.querySelector('.ins-sec'); if (first && first.nextSibling) ins.insertBefore(sec, first.nextSibling); else ins.appendChild(sec);
}
/** The ladder's own inspector section for graha p (known time), as HTML: what inspectorSection shows for the focus, and
    what vecWordsAudit reads for every graha. */
function insSectionHtml(p) {
  const m = MODEL(st.scheme); const r = m.P.find((q) => q.planet === p);
  let html; const held = (window.__verify.instruments[ID] || {}).withheld;
  const alt = m.s !== SETTING.scheme && CASE === 'chart' ? `<dt>Setting</dt><dd>${esc(c.karakas.byPlanet[p] || '—')}<span class="t3">scheme ${esc(SCHEME_SEG[SETTING.scheme])}, the setting in force</span></dd>` : '';
  const rng = ([a, b]) => (J.absDms(a) === J.absDms(b) ? `stays at ${num(J.absDms(a))}<span class="t3">moves under 1″</span>` : num(`${J.absDms(a)}–${J.absDms(b)}`));
  if (held) html = `<dl class="kv"><dt>Ladder</dt><dd>withheld<span class="t3">a check failed; the table is the engine's output</span></dd></dl>`;
  else if (!r) html = `<dl class="kv"><dt>Rank</dt><dd>—<span class="t3">${p === 'Ke' ? `${sa('Ketu')} never takes part` : p === 'As' ? 'the Lagna takes no part' : `no part in ${esc(SCHEME_SEG[m.s])}`}</span></dd>${alt}</dl>`;
  else { const up = r.up !== null ? m.rows[r.up] : null; const dn = r.next !== null ? m.rows[r.next] : null; const mates = tieMates(m, r);
    const ch = (e) => (e ? `${num(fOff(e.atMs))}<span class="t3" title="${esc(`${fOffExact(e.atMs)} from ${T0T}: ${evFull(e)} (JA1, solved to 0.05 ms)`)}">${evWordsHtml(e, r.planet)}</span>` : `none<span class="t3">within ±${WMS / 3600000}h</span>`);
    const T = m.table; const mg = (a, b) => `${num(`Δ ${fSec(mSec(T[a.i].advancement, T[b.i].advancement))}`)}`;
    const tieW = (w) => (w ? `tie at ${w.data.tiePrecision === 'arcsecond' ? '1″' : 'full precision'}${w.data.vacant ? ` · ${esc(list(w.data.vacant.split(',')))} vacant, use the ${sa('sthira kāraka')}` : ''}` : '');
    html = `<dl class="kv"><dt>Rank</dt><dd title="${esc(`${r.karaka}: ${KNAME[r.karaka] || r.karaka}`)}">${num(`${rankOf(m, r)} of ${m.names.length}`)}<span class="t3">${esc(r.karaka)} · ${r.karaka === 'MK/PK' ? 'one kāraka' : sa(KNAME[r.karaka] || r.karaka)}</span></dd>
      ${mates.length ? (() => { const w = m.ties.find((t) => t.data.karaka === r.karaka); return `<dt>Tie</dt><dd title="${esc(w ? `${w.code} (${w.severity}): ${w.message} · tiePrecision ${m.tie}` : '')}">with ${esc(mates.map((q) => q.planet).join(', '))}<span class="t3">${tieW(w)}</span></dd>`; })() : ''}
      <dt>Advanced</dt><dd>${num(fAdv(r.tadv).trim())}<span class="t3">${r.planet === 'Ra' ? `30° ${J.MINUS} d, d ${num(fRaD(r.deg, r.adv))} of ${sa(SIGNS[r.sign].iast)}` : `in ${sa(SIGNS[r.sign].iast)}`}</span></dd>
      <dt>Above</dt><dd${up && !r.tiePrev ? ` title="${esc(mgTitle(up, r, T))}"` : ''}>${!up ? '—<span class="t3">furthest advanced</span>' : r.tiePrev ? `tie<span class="t3">with ${esc(up.karaka)} ${up.planet}</span>` : `<span data-mg="${up.delta}">${mg(up, r)}</span><span class="t3">to ${esc(up.karaka)} ${up.planet}</span>`}</dd>
      <dt>Below</dt><dd${dn && !r.tieNext ? ` title="${esc(mgTitle(r, dn, T))}"` : ''}>${!dn ? '—<span class="t3">last rank</span>' : r.tieNext ? `tie<span class="t3">with ${esc(dn.karaka)} ${dn.planet}</span>` : `<span data-mg="${r.delta}">${mg(r, dn)}</span><span class="t3">to ${esc(dn.karaka)} ${dn.planet}</span>`}</dd>
      ${r.range ? `<dt>${num(uTxt())}</dt><dd>${r.range.intervals.map(rng).join(', ')}</dd>` : ''}
      ${D.swaps ? `<dt>Holds</dt><dd>${ch(r.after)}</dd><dt>Since</dt><dd>${ch(r.before)}</dd>` : ''}${alt}</dl>`; }
  return `<h3>${sa('Cara Kāraka')}<span class="grow"></span><span class="h-note" title="${esc(`${CASE !== 'chart' ? `Test vector: ${D.label}. ` : ''}karaka.scheme = ${m.s}${m.s !== SETTING.scheme ? `, an alternate; the setting in force is ${SETTING.scheme}` : ', the setting in force'}`)}">${CASE !== 'chart' ? `test vector · ${esc(SCHEME_SEG[m.s])}` : `scheme ${esc(SCHEME_SEG[m.s])}${m.s !== SETTING.scheme ? ' · alternate' : ''}`}</span></h3>${html}`;
}
/** Test vector: the CHART1 sections (position, bhāva, nakṣatra, relations, derivation, notes) describe another instant;
    they are replaced by the vector's own position of the graha. */
function vectorSections(ins, p) {
  ins.querySelectorAll('.ins-sec').forEach((s) => s.remove()); const b = D.bodies[p] || null; const g = GR[p];
  const sec = document.createElement('div'); sec.className = 'ins-sec kl-vec';
  sec.innerHTML = `<div class="hero"><div><div class="nm">${sa(g.iast)}${J.deva(g.deva)}<span class="en">${esc(g.en)}</span></div>`
    + (b ? `<div class="pos"><span class="sg">${SIGNS[b.sign].abbr}</span>${num(p === 'Ra' ? raDText(b.deg) : J.absDms(b.deg))}</div>` : '')
    + `<div class="pos-sub" title="${esc(`${D.label} · JD ${D.jdUt} (UT)`)}">test vector · ${num(esc(D.local))}</div></div></div>`;
  ins.prepend(sec);
}
/** The shared inspector (components.js inspectorGraha) prints a combustion orb for every graha, and the Sun (the
    reference) and the nodes (never combust) have none: “orb null°”, “clear of null° orb”, “combustion orb null
    degrees”, and the Sun's dial mark at NaN. Until its owner fixes it (requested), this page states it instead, in
    every state. */
const NODE_NOTE = 'a node is never combust';
function fixNullOrb(ins, p) {
  if (!(p === 'Su' || p === 'Ra' || p === 'Ke')) return;
  const sub = ins.querySelector('.hero .pos-sub');
  if (sub && /null/.test(sub.textContent)) sub.innerHTML = p === 'Su' ? 'the reference of combustion' : sub.innerHTML.replace(/\s*·\s*orb\s*(<span[^>]*>)?null°(<\/span>)?/, ` · ${NODE_NOTE}`);
  for (const dt of ins.querySelectorAll('dl.kv > dt')) { const dd = dt.nextElementSibling; if (dt.textContent.trim() !== 'From Sun' || !dd || !/null/.test(dd.textContent)) continue;
    dd.innerHTML = p === 'Su' ? '—<span class="t3">the reference</span>' : dd.innerHTML.replace(/clear of null° orb/, NODE_NOTE); }
  for (const o of ins.querySelectorAll('svg.orb')) { const al = o.getAttribute('aria-label') || '';
    if (/null/.test(al)) o.setAttribute('aria-label', p === 'Su' ? 'Sun: the reference of combustion' : al.replace(/;?\s*combustion orb null degrees/, `; ${NODE_NOTE}`));
    for (const ci of o.querySelectorAll('circle')) if (!isFinite(parseFloat(ci.getAttribute('cx')))) ci.remove(); }
}
/** Known time: Rāhu's longitude in the shared hero is his d, printed where his advancement is: at the precision at
    which 30° − d closes with it (fRaD), never at whole arcseconds (printAudit's raw-d rule). */
function raHero(ins, p) {
  if (p !== 'Ra' || UNK || CASE !== 'chart') return; const pos = ins.querySelector('.hero .pos'); const b = c.bodies.Ra; if (!pos || !b) return;
  const deg = ((b.lon % 30) + 30) % 30; const t = raDText(deg); const sg = pos.querySelector('.sg');
  pos.innerHTML = `${sg ? sg.outerHTML : ''}${num(t)}`;
}
/** Shared inspector, known time (the chart): an alternate scheme on the ladder: the shared Kāraka row states the
    engine's kāraka under the setting in force. */
function patchShared(ins, p) {
  const dt = [...ins.querySelectorAll('.ins-sec:not(.kl-ins) dl.kv dt')].find((x) => x.textContent === 'Kāraka');
  if (dt && dt.nextElementSibling) { const dd = dt.nextElementSibling; const old = dd.querySelector('.kl-set'); if (old) old.remove();
    if (st.scheme !== SETTING.scheme && dd.textContent.trim() !== '—') { const s = document.createElement('span'); s.className = 't3 kl-set'; s.textContent = ` · scheme ${SCHEME_SEG[SETTING.scheme]}, the setting`; dd.appendChild(s); } }
}
/** Birth time unknown: the shared inspector of a graha the kit does not range (all but the Moon and Mars) holds the
    engine's noon working values, never a fact of the birth. Each is replaced (as the Sūryāntara dial does): λ by the
    engine's day arc (unknownTime.arcs, start → end), the distance from the Sun, the motion and the latitude by the
    generator's day ranges (KD.inspector: least and greatest, sampled every 60 s, turns bisected; its working-instant
    values equal the engine's), the Kāraka row by the kārakas the graha holds over the day under the setting in force
    (the ladder's own section, beside it, follows the scheme on screen), a row whose fact the engine lists as
    indeterminate (c.indeterminate) says “undetermined”, the daśā chip too, and the derivation (it takes one longitude)
    is withdrawn. inspectorAudit holds the result for every graha (kit request: honour c.indeterminate). */
const INDET = new Set(c.indeterminate || []);
const indet = (k) => { const a = k.split('.'); for (let i = 1; i <= a.length; i++) if (INDET.has(a.slice(0, i).join('.'))) return true; return false; };
const KIT_KEYS = { Dignity: (p) => [`dignity.dignities.${p}`], Yuddha: () => ['dignity.yuddha'], 'Avasthā': (p) => [`avasthas.baladi.${p}`, 'avasthas.jagradadi', `tara.${p}`] };
const UNDET_DD = (keys) => `<span class="conf-c">undetermined</span><span class="t3" title="${esc(`the engine lists ${keys.filter(indet).join(', ')} as indeterminate`)}">the birth time is unknown</span>`;
const sgAbbr = (lon) => SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)].abbr;
/** A day value: [text, one] (one: the two ends print alike). */
const dayPair = (lo, hi, f, sep = '–') => { const a = f(lo), b = f(hi); return a === b ? [a, true] : [`${a}${sep}${b}`, false]; };
/** The day arc, start → end, at the precision at which its ends differ (arcminutes, else arcseconds). */
function arcHtml(p) {
  const A = c.unknownTime.arcs[p]; const s0 = sgAbbr(A.startLon), s1 = sgAbbr(A.endLon);
  const f = s0 !== s1 || J.dm(A.startLon) !== J.dm(A.endLon) ? J.dm : J.dms; const a = f(A.startLon), b = f(A.endLon);
  if (s0 === s1 && a === b) return { h: `<span class="sg">${s0}</span>${num(a)}`, t: `${s0} ${a}`, one: true };
  return { h: `<span class="sg">${s0}</span>${num(a)} → ${s1 !== s0 ? `<span class="sg">${s1}</span>` : ''}${num(b)}`, t: `${s0} ${a} → ${s1 !== s0 ? `${s1} ` : ''}${b}`, one: false };
}
const sgnDms = (x) => J.signed(x, J.absDms);
function unknownKit(ins, p) {
  const I = KD.inspector && KD.inspector[p]; if (!I) { err(`instrument ${ID}: no day values for ${p} (KD.inspector)`); return; }
  const node = p === 'Ra' || p === 'Ke'; const cb = c.dignity.combustion[p] || {}; const orb = !node && p !== 'Su' && I.retro !== 'changes' && cb.orbDeg != null ? cb.orbDeg : null;
  const A = arcHtml(p); const [sepDm] = dayPair(I.sep[0], I.sep[1], J.absDm); const [sepDms, sep1] = dayPair(I.sep[0], I.sep[1], J.absDms);
  const orbW = node ? NODE_NOTE : orb !== null ? `orb ${num(`${orb}°`)}` : 'the orb changes in the day';
  const hero = ins.querySelector('.hero');
  if (hero) { const pos = hero.querySelector('.pos'); if (pos) { pos.innerHTML = A.h; pos.dataset.day = A.one ? 'one' : 'arc'; pos.title = `${GR[p].iast} through the birth day, its start → its end (the engine's day arc): the birth time is unknown`; }
    const sub = hero.querySelector('.pos-sub'); if (sub) { sub.innerHTML = p === 'Su' ? 'the reference of combustion' : `${num(sepDm)} from the Sun · ${orbW}`;
      sub.title = p === 'Su' ? '' : `${sep1 ? 'The distance from the Sun all day' : 'The least and greatest distance from the Sun during the birth day'} (Swiss Ephemeris, sampled every 60 s, its turns bisected)`; }
    const sv = hero.querySelector('svg.orb'); if (sv && p !== 'Su') { const cs = sv.querySelectorAll('circle'); if (cs.length >= 4) cs[cs.length - 1].remove();   // the noon separation's mark
      sv.setAttribute('aria-label', `${GR[p].en} ${sepDm} from the Sun during the birth day; ${node ? NODE_NOTE : orb !== null ? `combustion orb ${orb} degrees` : 'the orb changes in the day'}`); } }
  const kv = [...ins.querySelectorAll(':scope > .ins-sec')].find((x) => !x.classList.contains('kl-ins') && x.querySelector('dl.kv dt'));
  if (kv) {
    for (const dt of [...kv.querySelectorAll('dl.kv > dt')]) { const k = dt.textContent.trim(); const dd = dt.nextElementSibling; if (!dd || dd.tagName !== 'DD') continue;
      if (k === 'Kāraka') { const m8 = MODEL(SETTING.scheme); const r = m8.G.find((q) => q.planet === p); const alt = st.scheme !== SETTING.scheme ? ` · scheme ${SCHEME_SEG[SETTING.scheme]}, the setting` : '';
        dd.innerHTML = r ? `${esc(holdsTxt(r.holds, m8.names))}<span class="t3">${r.holds.length > 1 ? 'in turn during the birth day' : 'all day'}${alt}</span>` : `—<span class="t3">${p === 'Ke' ? `${sa('Ketu')} never takes part` : `no part in ${esc(SCHEME_SEG[m8.s])}`}${alt}</span>`;
        dd.dataset.holds = r ? r.holds.join(' ') : ''; dd.title = r ? `${r.holds.map((x) => KNAME[x] || x).join(', ')}: ${uRuns(r)} local` : ''; continue; }
      if (k === 'Motion') { const [v, one] = dayPair(I.speed[0], I.speed[1], sgnDms, ' to ');
        dd.innerHTML = `${num(v)}<span class="t3">per day${one ? ', all day' : ', over the birth day'}${I.retro === 'all' ? ' · retrograde' : I.retro === 'changes' ? ' · stationary in the day' : ''}</span>`; dd.dataset.day = 'speed'; continue; }
      if (k === 'Latitude') { const [v, one] = dayPair(I.lat[0], I.lat[1], sgnDms, ' to ');
        dd.innerHTML = `${num(v)}<span class="t3">${I.lat[0] >= 0 ? 'north of ecliptic' : I.lat[1] < 0 ? 'south of ecliptic' : 'crosses the ecliptic'}${one ? ', all day' : ', over the birth day'}</span>`; dd.dataset.day = 'lat'; continue; }
      if (k === 'From Sun') { dd.innerHTML = p === 'Su' ? '—<span class="t3">the reference</span>' : `${num(sepDms)}<span class="t3">${sep1 ? 'all day' : 'least to greatest in the day'} · ${node ? NODE_NOTE : orb !== null ? `orb ${orb}°` : 'the orb changes in the day'}</span>`; dd.dataset.day = 'sep'; continue; }
      const keys = KIT_KEYS[k] && KIT_KEYS[k](p); if (keys && keys.some(indet)) { dd.innerHTML = UNDET_DD(keys); dd.dataset.undet = keys.join(' '); } }
    if (!kv.querySelector('h3.kl-atb')) kv.insertAdjacentHTML('afterbegin', '<h3 class="kl-atb">Graha<span class="grow"></span><span class="h-note">through the birth day</span></h3>');
  }
  if (indet('dashas.vimshottari')) for (const ch of ins.querySelectorAll('.rchip')) { const k = ch.querySelector('.k'); if (k && k.textContent.trim() === 'MD') { const n = ch.querySelector('.num'); if (n) n.outerHTML = '<span class="conf-c">undetermined</span>'; ch.title = 'Viṃśottarī: the engine lists the daśā as indeterminate (the birth time is unknown)'; } }
  for (const sec of ins.querySelectorAll(':scope > .ins-sec')) { const h = sec.querySelector('h3'); if (!h || !/^Why /.test(h.textContent.trim())) continue;
    const w = sec.querySelector('.why'); if (w) w.innerHTML = `<div class="empty">${J.ico('clock', 's14')}<span>The derivation takes one longitude, which would assume a birth time. Through the birth day ${sa(GR[p].iast)} runs ${esc(A.t)} (the engine's day arc).</span></div>`; }
}
/** Every page patch of the shared inspector, for graha p (live, and detached for inspectorAudit). */
function patchInspector(ins, p) {
  fixNullOrb(ins, p);
  if (UNK) { if (!K.state.undetermined()[p] && FAULT !== 'noon') unknownKit(ins, p); return; }   // (?fault=noon: the noon values stay, inspectorAudit must fail)
  if (CASE !== 'chart') { vectorSections(ins, p); return; }
  raHero(ins, p); patchShared(ins, p);
}
/** The shared inspector of every graha, rendered detached and patched as the live one is: no null, NaN or undefined
    in its text, titles or labels; known time, Rāhu's d at its closing precision; unknown time, no noon value of the
    graha (λ, its 0–360° form, the distance from the Sun, the motion, the latitude) unless it is a day range's printed
    end, the hero's λ is the day arc, the Kāraka row is the day's holds, every row the engine lists as indeterminate
    says so, the daśā chip and the derivation are withdrawn. Memoized per scheme and label script. */
const INS_AUD = { key: null };
function inspectorAudit(V) {
  const key = `${st.scheme}|${K.label.hi}`; if (INS_AUD.key === key) { V.inspectorChecked = INS_AUD.n; return; } INS_AUD.key = key;
  let n = 0; const bad = (m) => err(`instrument ${ID}: inspector ${m}`);
  for (const p of J.PLANETS) {
    const box = document.createElement('div'); box.innerHTML = K.inspector.html(c, { kind: 'graha', id: p }); const ins = box.querySelector('.ins-body'); if (!ins) continue;
    patchInspector(ins, p);
    const T = [ins.textContent]; ins.querySelectorAll('[title], [aria-label]').forEach((e) => { for (const a of ['title', 'aria-label']) if (e.getAttribute(a)) T.push(e.getAttribute(a)); });
    const all = T.join('\n').replace(/[  ]/g, ' ');
    n++; const z = /NaN|undefined|Infinity|null/.exec(all); if (z) bad(`${p}: “${z[0]}” printed (“${all.slice(Math.max(0, z.index - 40), z.index + 20).replace(/\s+/g, ' ')}”)`);
    if (!UNK && CASE === 'chart' && p === 'Ra' && MODEL(SETTING.scheme).P.some((r) => r.planet === 'Ra')) { n++; const pos = ins.querySelector('.hero .pos'); const deg = ((c.bodies.Ra.lon % 30) + 30) % 30;
      if (!pos || !pos.textContent.includes(raDText(deg))) bad(`Ra: the hero does not print d ${raDText(deg)}`); }
    if (!UNK) continue;
    if (K.state.undetermined()[p]) { n++; if ([...ins.querySelectorAll('dl.kv > dt')].some((d) => d.textContent.trim() === 'Kāraka')) bad(`${p}: a Kāraka row in the range inspector`); continue; }
    const b = c.bodies[p]; const I = KD.inspector[p]; const A = c.unknownTime.arcs[p]; const cb = c.dignity.combustion[p] || {};
    const ends = new Set([J.dms(A.startLon), J.dms(A.endLon), J.dm(A.startLon), J.dm(A.endLon), ...I.sep.flatMap((x) => [J.absDm(x), J.absDms(x)]), ...I.speed.map(sgnDms), ...I.lat.map(sgnDms)]);
    const noon = [['λ', J.dms(b.lon)], ['λ (0–360°)', J.absDms(((b.lon % 360) + 360) % 360)], ['motion', sgnDms(b.speedLon)], ['latitude', sgnDms(b.lat)],
      ...(cb.distanceDeg != null && p !== 'Su' ? [['distance from the Sun', J.absDms(cb.distanceDeg)], ['distance from the Sun', J.absDm(cb.distanceDeg)]] : [])];
    for (const [what, s] of noon) { n++; if (ends.has(s)) continue; const re = new RegExp(`(?<![\\d.])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d])`);
      if (re.test(all)) bad(`${p}: the noon ${what} ${s} is printed`); }
    const pos = ins.querySelector('.hero .pos'); n++; if (!pos || !pos.dataset.day) bad(`${p}: the hero's λ is not the day arc`);
    const m8 = MODEL(SETTING.scheme); const r = m8.G.find((q) => q.planet === p); const kd = [...ins.querySelectorAll('dl.kv > dt')].find((d) => d.textContent.trim() === 'Kāraka');
    n++; if (!kd || kd.nextElementSibling.dataset.holds !== (r ? r.holds.join(' ') : '')) bad(`${p}: the Kāraka row is not the day's holds (${r ? r.holds.join(', ') : 'none'})`);
    for (const dt of ins.querySelectorAll('dl.kv > dt')) { const k = dt.textContent.trim(); const keys = KIT_KEYS[k] && KIT_KEYS[k](p); if (!keys || !keys.some(indet)) continue; n++; if (!dt.nextElementSibling.dataset.undet) bad(`${p}: ${k} is printed though the engine lists it as indeterminate`); }
    if (indet('dashas.vimshottari')) for (const ch of ins.querySelectorAll('.rchip')) { const k = ch.querySelector('.k'); if (k && k.textContent.trim() === 'MD') { n++; if (ch.querySelector('.num')) bad(`${p}: the MD chip prints a daśā the engine lists as indeterminate`); } }
    n++; if (ins.querySelector('.why-step .eq')) bad(`${p}: the derivation from one longitude is shown`);
  }
  INS_AUD.n = n; V.inspectorChecked = n;
}
/* ---------------------------------------------------------------------------------------------
   Birth time unknown (I7, T-STATE). The rows stay the traditional ones, one per kāraka in the scheme's order (as the
   app's Cara kāraka panel): each row is that rank over the birth day, 0h–24h local, from the generator's ranks (JA1
   and JA2 over the day). A rank one graha holds all day names it (gutter, table); a rank that changes hands lists its
   holders in turn beside its day range. On the ruler each holder's stretch of the rank is its own caution wash
   (REVEAL: a graha's stretches light up in every row it passes through, so the Moon is seen climbing the ranks); the
   third column says “all day” or how many times the holder changes; the day line puts a ◆ at each change. The
   kārakāṃśa strip shows each AK's day range and the ninths it passes. Nothing is read at the noon working instant.
   The graha view (a graha's range and the kārakas it holds) is the inspector's and the graha table's.
   --------------------------------------------------------------------------------------------- */
const DAY_MS = 86400000;
/** A clock time of the birth day (local, truncated to the minute): the day runs from midnight, 00:00, to the next
    midnight, written 24:00 (never 23:59). The generator states every instant in civil ms from local midnight (its
    dayMs is 86 400 000, checked: the window's UT1 length within 5 ms of it); umodel holds dayMs to it. */
const fClock = (ms) => { if (ms >= DAY_MS) return '24:00'; const mm = Math.floor(ms / 60000); return `${p2(Math.floor(mm / 60))}:${p2(mm % 60)}`; };
/** The kārakas a graha holds over the day: a run of consecutive ranks as its ends (“AK–BK”), any other set listed
    (a graha that changes sign can drop from the top rank to the bottom one). */
/** The kārakas a graha holds over the day, in rank order, as a list (one notation everywhere: “AK, AmK, BK”). */
const holdsTxt = (h, names) => h.slice().sort((a, b) => names.indexOf(a) - names.indexOf(b)).join(', ');
/** A day range in full, at the precision at which its ends differ: 16°28′–28°23′, else 6°01′15″–6°01′56″, else one
    value (truncated; the same form in every table, the inspector and the titles' prose). */
const dayRangeTxt = (lo, hi) => { const a = J.absDm(lo), b = J.absDm(hi); if (a !== b) return `${a}–${b}`; const x = J.absDms(lo), y = J.absDms(hi); return x === y ? x : `${x}–${y}`; };
const uRange = dayRangeTxt;
const runWho = (q) => q.ps.join('/');
function umodel(s) {
  const I = KD.schemes[s];
  if (KD.day.dayMs !== DAY_MS) err(`instrument ${ID}: the birth day is ${KD.day.dayMs} ms, not 24 h of civil time: its clock labels (fClock) would not hold`);
  I.events.forEach((e) => { e.names = I.names; });                                 // evWords reads the record's own scheme
  // the graha view: each graha's day range, the kārakas it holds and the instants they change
  const G = I.order.map((p, i) => { const iv = I.range[p].intervals; const lo = Math.min(...iv.map((x) => x[0])), hi = Math.max(...iv.map((x) => x[1]));
    const own = I.events.filter((e) => e.grahas.includes(p)).sort((a, b) => a.atMs - b.atMs);
    const runs = []; for (const sg of I.segments) { const k = sg.byPlanet[p]; const q = runs[runs.length - 1]; if (q && q.k === k) q.toMs = sg.toMs; else runs.push({ k, fromMs: sg.fromMs, toMs: sg.toMs }); }
    return { i, planet: p, holds: I.holds[p], range: I.range[p], lo, hi, events: own, runs }; });
  // the kāraka rows: each rank's holders in turn (runs), its day range, the instants it changes hands
  const rows = I.ranks.map((rk, i) => { const runs = rk.runs; const ps = [...new Set(runs.flatMap((q) => q.ps))];
    const iv = runs.flatMap((q) => q.intervals); const lo = Math.min(...iv.map((x) => x[0])), hi = Math.max(...iv.map((x) => x[1]));
    return { i, karaka: rk.karaka, runs, holders: ps, planet: ps.length === 1 ? ps[0] : null, lo, hi, at: runs.slice(1).map((q) => q.fromMs) }; });
  return { s, I, names: I.names, rows, P: rows, G, table: rows, kkSegs: I.kk, kkRule: I.ruleId, tie: I.tiePrecision, B: [], m: null };
}
/** The kārakāṃśa over the day: the D9 signs it takes, and whether one strip (the same nine navāṃśas) holds them all. */
const ukkSigns = (m) => [...new Set(m.kkSegs.flatMap((k) => k.candidates.map((x) => x.d9Sign)))];
const ukkStrip = (m) => { const all = m.kkSegs.flatMap((k) => k.candidates); return all.every((k) => k.navamsaParts.join() === all[0].navamsaParts.join()); };
const orList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);
const ukkWords = (m) => m.kkSegs.map((k) => `${k.candidates.map((x) => `${m.names[0]} ${x.planet} → ${SIGNS[x.d9Sign].abbr}`).join(', ')}${k.ambiguous ? ' (shared AK)' : ''} ${fClock(k.fromMs)}–${fClock(k.toMs)}`).join('; ');
/** A graha's kārakas over the day (the graha view), in clock times. */
const uRuns = (r) => r.runs.map((q) => `${q.k} ${fClock(q.fromMs)}–${fClock(q.toMs)}`).join(', ');
/** A kāraka's holders in turn, in clock times. */
const uRunsK = (r) => `${r.karaka} over the birth day: ${r.runs.map((q) => `${runWho(q)} ${fClock(q.fromMs)}–${fClock(q.toMs)}`).join(', ')} local`;
function uchecks(m) {
  const bad = []; const segs = m.I.segments; const T = KD.day.dayMs;
  const tiles = (xs) => xs.length && xs[0].fromMs === 0 && xs[xs.length - 1].toMs === T && xs.every((q, k) => q.fromMs < q.toMs && (!k || q.fromMs === xs[k - 1].toMs));
  if (!tiles(segs)) bad.push('the day segments do not tile 0h–24h');
  if (m.rows.map((r) => r.karaka).join() !== m.names.join()) bad.push(`the rows ${m.rows.map((r) => r.karaka).join(' ')} are not the scheme's ${m.names.join(' ')}`);
  for (const r of m.rows) {
    if (!tiles(r.runs)) bad.push(`${r.karaka}'s holders do not tile 0h–24h`);
    for (const q of r.runs) { const inside = segs.filter((sg) => sg.fromMs >= q.fromMs && sg.toMs <= q.toMs);
      if (!inside.length || inside[0].fromMs !== q.fromMs || inside[inside.length - 1].toMs !== q.toMs) bad.push(`${r.karaka} ${runWho(q)} ${fClock(q.fromMs)}–${fClock(q.toMs)} is not a run of day segments`);
      for (const sg of inside) { const h = Object.keys(sg.byPlanet).filter((p) => sg.byPlanet[p] === r.karaka).sort().join(); if (h !== q.ps.slice().sort().join()) bad.push(`${r.karaka} at ${fClock(sg.fromMs)}: ${h || 'vacant'} in the day segment, ${q.ps.join(', ')} in the row`); } }
    for (const t of r.at) if (!m.I.events.some((e) => e.atMs === t)) bad.push(`${r.karaka} changes hands at ${fClock(t)} with no JA1 record there`); }
  for (const e of m.I.events) if (!m.rows.some((r) => r.at.includes(e.atMs))) bad.push(`the JA1 record at ${fClock(e.atMs)} changes no kāraka's holder`);
  for (const g of m.G) { const ks = m.rows.filter((r) => r.holders.includes(g.planet)).map((r) => r.karaka); if (ks.join() !== g.holds.join()) bad.push(`${g.planet} holds ${g.holds.join(', ')}; the rows list it under ${ks.join(', ') || 'none'}`); }
  const one = m.rows.filter((r) => r.planet).length; const nCh = m.rows.reduce((n, r) => n + r.at.length, 0);
  const holds = K.rule.check('Day holds', !bad.length, bad.length ? bad.join('; ') : `${m.rows.length} kārakas: each one's holders tile 0h–24h and equal the ${segs.length} day segments; its ${nCh} changes of holder are the ${m.I.events.length} JA1 records; each graha's Holds = the rows that list it; ${one} kāraka${one === 1 ? '' : 's'} held by one graha all day`);
  return [holds, oracleCheck()];
}
function urule(m, cks, L) {
  const what = ruleWhat(m, L.w);
  const tags = [{ t: schemeTag(m.s, L.t), kind: m.s === 'eight' ? '' : 'unv', title: `karaka.scheme = ${m.s}: ${SCHEME_TITLE[m.s]}` },
    { t: ruleIdTag(m.kkRule, L.t), title: `${m.kkRule}: Kārakāṃśa, the navāṃśa sign of the AK from its actual longitude (jaimini-misc §6.2)` },
    { t: L.t >= 1 ? 'day' : 'birth day 0h–24h', kind: 'var', title: 'The birth time is unknown: every value is its range over the birth day (local midnight to midnight); nothing is read at the noon working instant' }];
  return { what, source: 'jaimini-misc §6.1', tags, checks: cks };
}
/** The ranks one graha holds all day (the rows that name one holder), as the day's summary sentence. */
function daySummary(m) {
  const h = m.rows.filter((r) => r.planet); if (!h.length) return 'No kāraka has one holder all day: every rank changes hands during it.';
  const who = list(h.map((r) => `${r.karaka} (${GR[r.planet].iast})`));
  return h.length === m.rows.length ? `Every kāraka has one holder all day: ${who}.` : `${who} ${h.length === 1 ? 'has its holder' : 'have their holders'} all day; the other kārakas change hands.`;
}
const uAdvWords = (lo, hi) => (J.dmIn(lo) === J.dmIn(hi) ? `advanced ${J.dmIn(lo)} all day` : `advanced ${J.dmIn(lo)} to ${J.dmIn(hi)} over the day`);
function uLabel(m, r) {
  const k = `${r.karaka} ${KNAME[r.karaka] || r.karaka}`;
  if (r.planet) return `${k}: ${GR[r.planet].en} ${GR[r.planet].iast} all day, ${uAdvWords(r.lo, r.hi)}`;
  return `${k}: held in turn by ${r.runs.map((q) => `${q.ps.map((p) => GR[p].en).join(' and ')} ${fClock(q.fromMs)} to ${fClock(q.toMs)}`).join(', ')} local; ${uAdvWords(r.lo, r.hi)}`;
}
/** The traditional table over the day: Kāraka · Graha (the holders, in turn; caution when more than one) · Advanced (the
    rank's day range), the kārakāṃśa below. A row with one holder all day is that graha's (data-id: select, REVEAL). */
function utradHtml(m) {
  const selId = selOf(); const tabRow = Math.max(0, m.rows.findIndex((r) => r.planet && r.planet === selId)); let body = '';
  for (let i = 0; i < NMAX; i++) { const r = m.rows[i];
    if (!r) { body += `<tr class="gap" data-slot="${i}" aria-hidden="true"><td colspan="3"></td></tr>`; continue; }
    const sel = !!r.planet && r.planet === selId; const lab = uLabel(m, r);
    const who = r.planet ? `<span class="gab">${r.planet}</span><span class="gname">${sa(GR[r.planet].iast)}</span>` : `<span class="kl-e cau">${esc(r.holders.join(', '))}</span>`;
    body += `<tr class="${i === 0 ? 'ak' : ''}${sel ? ' sel' : ''}" data-slot="${i}" data-k="${esc(r.karaka)}"${r.planet ? ` data-id="${r.planet}"` : ''} data-holders="${r.holders.join(' ')}" data-lo="${r.lo}" data-hi="${r.hi}" tabindex="${i === tabRow ? 0 : -1}"${sel ? ' aria-current="true"' : ''} data-al="${esc(lab)}" aria-label="${esc(lab + (sel ? ', selected' : ''))}">`
      + `<td class="key" title="${esc(KNAME[r.karaka] || r.karaka)}">${esc(r.karaka)}</td>`
      + `<td class="gc" title="${esc(uRunsK(r))}">${who}</td>`
      + `<td class="r" title="${esc(`${r.karaka} during the birth day: ${J.absDms(r.lo)} to ${J.absDms(r.hi)} advanced`)}"><span class="num lon">${uRange(r.lo, r.hi)}</span></td></tr>`; }
  const ks = ukkSigns(m); const kk = `<span class="kk-k">${sa('Kārakāṃśa')}</span><span class="sep">·</span><span class="${ks.length > 1 ? 'cau' : ''}">${ks.map((x) => `<b>${SIGNS[x].abbr}</b>`).join(ks.length > 2 ? ', ' : ' or ').replace(/, (<b>[^<]*<\/b>)$/, ' or $1')}</span>`;
  return `<table class="ptable ktable ctable kl-tt" data-s="${m.s}" aria-label="Cara kārakas over the birth day (birth time unknown), scheme ${esc(SCHEME_SEG[m.s])}">${TT_COLS}`
    + `<thead><tr><th scope="col">Kāraka</th><th scope="col" title="The grahas that hold the kāraka during the birth day, in the order they first hold it (a set, commas between; the drawing's label and the row's title give them in turn, → between)">Graha</th><th class="r" scope="col">Advanced</th></tr></thead>`
    + `<tbody>${body}<tr class="kk" data-kk="1" aria-label="${esc(`Kārakāṃśa over the birth day: ${ukkWords(m)}`)}"><td colspan="3" class="kkt" title="${esc(ukkWords(m))}">${kk}</td></tr></tbody></table>`;
}
const UTL_HEAD_T = 'Changes: each kāraka\'s line over the birth day, 0h–24h local (local midnight to midnight); a ◆ at each instant the kāraka changes hands (JA1 over the day, solved to 1 ms)';
function utableHtml(m, g) {
  const selId = selOf(); let body = '';
  for (let i = 0; i < NMAX; i++) { const r = m.rows[i];
    if (!r) { body += `<tr class="gap" data-slot="${i}"><td colspan="4"></td></tr>`; continue; }
    const n = r.at.length; const dl = n ? `<span class="kl-e cau">${n} change${n === 1 ? '' : 's'}</span>` : '<span class="kl-e">all day</span>';
    const tlT = n ? `${r.karaka}, 0h–24h local: ${r.at.map((t, k) => `${fClock(t)} ${runWho(r.runs[k])} → ${runWho(r.runs[k + 1])}`).join('; ')} (JA1 over the day)` : `${r.karaka}: ${GR[r.planet].en} all day (no change, JA1 over the day)`;
    body += `<tr class="${i === 0 ? 'ak' : ''}${r.planet && r.planet === selId ? ' sel' : ''}" data-slot="${i}" data-k="${esc(r.karaka)}"${r.planet ? ` data-id="${r.planet}"` : ''}><td class="g"></td><td class="plot"></td><td class="r dl" title="${esc(uRunsK(r))}"><span class="kl-st">${dl}</span></td>`
      + `<td class="tl" title="${esc(tlT)}"></td></tr>`; }
  const strip = ukkStrip(m); const ks = ukkSigns(m);
  return `<table class="ptable ktable ctable kl-lt" aria-hidden="true" style="width:${g.W + 16}px">${colgroup(g)}`
    + `<thead><tr><th></th><th title="F6 in-sign ruler, 0–30°: x = x₀ + ${g.P}·d/30° (${(g.P / 30).toFixed(3)} px per degree, linear); each kāraka's range over the birth day">0–30° in sign over the birth day</th><th class="r" title="Whether the kāraka keeps one holder all day, or how many times it changes hands">Holder</th><th class="tlh" title="${esc(UTL_HEAD_T)}">Changes</th></tr></thead>`
    + `<tbody>${body}<tr class="kk" data-kk="1"><td class="g"></td><td class="plot${strip ? '' : ' kkm'}" title="${esc(ukkWords(m))}">${strip ? '' : `<span class="kl-st"><span class="kl-e cau">${esc(ukkWords(m))}</span></span>`}</td>`
    + `<td colspan="2" class="kkr" title="${esc(ukkWords(m))}"><span class="kl-st"><span class="kl-e${ks.length > 1 ? ' cau' : ''}">${esc(m.names[0])} → D9 ${LBL(ks.map((x) => K.label.sign(x)).join(', '))}</span></span></td></tr>`
    + `<tr class="axis"><td colspan="4"></td></tr></tbody></table>`;
}
/** A kāraka's day range on the ruler: one caution wash per holder's stretch (each pixel once: a later stretch draws only
    what the earlier ones left), REVEAL by that holder; the range's two ends as caution caps. A range under 1 px draws
    as its one end. */
function uband(S, g, r, y) {
  const cov = []; const k = ` data-kar="${esc(r.karaka)}"`;   // (data-kar: the kit's S.line writes its own data-k)
  for (const q of r.runs) { const id = q.ps.length === 1 ? ` data-id="${q.ps[0]}"` : '';
    for (const [lo, hi] of q.intervals) { let pcs = [[lo, hi]];
      for (const [a, b] of cov) pcs = pcs.flatMap(([u, v]) => (b <= u || a >= v ? [[u, v]] : [[u, Math.min(v, a)], [Math.max(u, b), v]].filter(([p, w]) => w > p)));
      for (const [u, v] of pcs) { const xa = g.X(u), xb = g.X(v); if (xb - xa < 0.25) continue; S.fill('back', rectD(xa, y - BAND_H, xb - xa, 2 * BAND_H), 'kl-band rv', `${id}${k} data-iv="${u},${v}"`); S.count('dayBands'); }
      cov.push([lo, hi]); } }
  S.line('line', [g.X(r.lo), y - BAND_H], [g.X(r.lo), y + BAND_H], 'kl-band-e', `${k} data-edge="${r.lo}"`);
  if (g.X(r.hi) - g.X(r.lo) >= 0.5) S.line('line', [g.X(r.hi), y - BAND_H], [g.X(r.hi), y + BAND_H], 'kl-band-e', `${k} data-edge="${r.hi}"`);
}
/** A kāraka that changes hands: its holders in turn (“Sa → Mo”) beside its range, right of it where the plot has room,
    else left. Its values (data-k, holders, lo, hi) are held equal to the traditional row by uEqAudit. Each name is a
    target (holderHits: the name ± HOLD_PAD, at least 24 px wide) whose keyboard ring is its own stroke, so the
    separators (→ in turn, / a joint holding) sit off the rings: each is set dx past the ring of the name before it and
    the name after it dx past it, ≥ RING_CLEAR from either ring (ringAudit, per glyph). */
const HOLD_PAD = 3;
const holdRing = (w) => Math.max(HOLD_PAD, (24 - w) / 2) + 1 + RING_CLEAR + 0.5;   // a name's edge → the ring's outer edge + the clearance
function uHolders(S, g, r, y) {
  const runs = []; const who = [];   // who[j]: the graha run j names (a joint holding is one run per graha, “/” between)
  let wPrev = 0;
  r.runs.forEach((q, k) => q.ps.forEach((p, i) => { const lab = K.label.graha(p); const wn = S.measure([[lab, GG_FONT]]).w;
    if (k || i) { runs.push(i ? ['/', GG_FONT, undefined, r3(holdRing(wPrev))] : ['→', '400 10px Inter', 'kl-hs-a', r3(holdRing(wPrev))]); who.push(null); }
    runs.push([lab, GG_FONT, undefined, k || i ? r3(holdRing(wn)) : 0]); who.push({ p, q }); wPrev = wn; }));
  const w = S.measure(runs).w; const xr = g.X(r.hi) + 6, xl = g.X(r.lo) - 6; const right = xr + w <= g.xr;
  if (!right && xl - w < g.x0) err(`instrument ${ID}: ${r.karaka}'s holders (${Math.round(w)} px) fit neither side of its range`);
  S.text('text', right ? xr : xl, y, runs, 'kl-gg kl-hs', { anchor: right ? 'start' : 'end', vc: true, lang: LANG(), data: { k: r.karaka, holders: r.holders.join(' '), lo: r.lo, hi: r.hi }, title: uRunsK(r) });
  // each holder's name: its x extent on the label (for its own target), after its dx
  const x0 = right ? xr : xl - w; const out = []; let x = x0;
  runs.forEach((ru, j) => { const wj = S.measure([ru]).w; const dx = ru[3] || 0; if (who[j]) out.push({ p: who[j].p, q: who[j].q, x0: x + dx, x1: x + wj }); x += wj; });
  return out;
}
/** A row that changes hands: a target per holder's name on its label (I6, ≥ 24 px), selecting that graha. */
function holderHits(S, r, y, names, sel) {
  for (const h of names) { const when = r.runs.filter((q) => q.ps.includes(h.p)).map((q) => `${fClock(q.fromMs)}–${fClock(q.toMs)}`).join(', ');
    S.hit([h.x0 - HOLD_PAD, y - 8, h.x1 + HOLD_PAD, y + 8], ` data-hit="graha" data-gid="${h.p}" data-key="${esc(`${r.karaka}:${h.p}:${h.q.fromMs}`)}" role="button" tabindex="-1" aria-pressed="${h.p === sel}" aria-label="${esc(`${GR[h.p].iast} (${GR[h.p].en}), ${r.karaka} ${when} local`)}"`); S.count('holderHits'); }
}
/** A kāraka's day line in the split column: the hairline at its row's centre, a ◆ at each change of holder. */
function udayLine(S, g, r, y) {
  const x0 = g.tl0, x1 = g.tl0 + g.tlW; const knock = r.at.map((t) => [g.TD(t) - 4, y - 4, g.TD(t) + 4, y + 4]); const k = ` data-kar="${esc(r.karaka)}"`;
  S.broken('line', [x0, y], [x1, y], knock, 'kl-tl', k);
  r.at.forEach((t, j) => { S.fill('ink', diamond(g.TD(t), y, 3), 'kl-ev cau', `${k} data-dms="${t}" data-to="${runWho(r.runs[j + 1])}"`); S.count('dayEvents'); });
}
/** The day line's ◆ name themselves on hover (24 px targets titled with the change: its local time, the kāraka's
    holder before → after, and the JA1 record). */
function udayHits(S, g, m, r, y) {
  r.at.forEach((t, j) => { const e = m.I.events.find((x) => x.atMs === t);
    titledHit(S, [g.TD(t) - 3, y - 3, g.TD(t) + 3, y + 3], ` data-ev="${t}" data-kar="${esc(r.karaka)}"`, `${clockS(t)} local: ${r.karaka} ${runWho(r.runs[j])} → ${runWho(r.runs[j + 1])}${e ? ` (${evFull(e)})` : ''}`); S.count('evHits'); });
}
/** The kārakāṃśa strip over the day: the nine navāṃśas of the AK's sign (when every AK of the day shares them), each
    AK's day range as a caution bar on the strip (under its labels), the ninths it passes filled. */
function ukkMarks(S, g, m) {
  if (!ukkStrip(m)) return; const all = m.kkSegs.flatMap((k) => k.candidates); const k0 = all[0]; const yc = g.kkTop + 14; const X = (am) => g.X(am / 60);
  for (const q of [...new Set(all.map((k) => k.part))]) S.fill('fill', rectD(X(NV[q]), yc - 7, X(NV[q + 1]) - X(NV[q]), 14), 'kl-nv-on', ` data-q="${q}"`);
  // each AK's day range, one bar per graha (its pieces are contiguous), over the filled ninths
  const span = {}; for (const k of all) { const a = Math.min(k.degA, k.degB), b = Math.max(k.degA, k.degB); const q = span[k.planet]; span[k.planet] = q ? [Math.min(q[0], a), Math.max(q[1], b)] : [a, b]; }
  for (const [p, [a, b]] of Object.entries(span)) { const xa = g.X(a), xb = g.X(b); if (xb - xa >= 1) S.fill('fill', rectD(xa, yc - 7, xb - xa, 14), 'kl-band rv', ` data-id="${p}"`); }
  for (let q = 0; q <= 9; q++) S.line('line', [X(NV[q]), yc - 7], [X(NV[q]), yc + 7], 'kl-nv', ` data-d="${NV[q] / 60}"`);
  const boxes = [];
  // the AK's range ends: a ninth's name keeps 3 px clear of them, moved within its ninth when one falls on its centre
  // (an end's stubs would read as a stroke through the name)
  const ends = []; for (const [p, e2] of Object.entries(span)) for (const d of e2) { const xi = g.X(d); if (!ends.some((e) => Math.abs(e.x - xi) < 1)) ends.push({ p, d, x: xi }); }
  for (let q = 0; q < 9; q++) { const at = all.filter((k) => k.part === q); const on = at.length > 0; const sg = SIGNS[k0.navamsaParts[q]];
    const lab = [[K.label.sign(k0.navamsaParts[q]), `${on ? 600 : 400} 10px Inter`]]; const w = S.measure(lab).w; const c0 = X((NV[q] + NV[q + 1]) / 2);
    const on3 = (cx) => ends.some((e) => e.x > cx - w / 2 - 3 && e.x < cx + w / 2 + 3); let cx = c0;
    if (on3(c0)) { const lo = X(NV[q]) + w / 2 + 2, hi = X(NV[q + 1]) - w / 2 - 2;
      const alt = ends.flatMap((e) => [e.x - w / 2 - 4, e.x + w / 2 + 4]).filter((x) => x >= lo && x <= hi && !on3(x)).sort((a, b) => Math.abs(a - c0) - Math.abs(b - c0));
      if (alt.length) cx = alt[0]; }
    const t = S.text('text', cx, yc, lab, `kl-nv-t${on ? ' on' : ''}`,
      { anchor: 'middle', vc: true, lang: LANG(), data: { q, b0: NV[q], b1: NV[q + 1] }, title: `Navāṃśa ${q + 1} (${fArcmin(NV[q])}–${fArcmin(NV[q + 1])}): ${sg.iast}${on ? `; the kārakāṃśa while ${[...new Set(at.map((k) => k.planet))].join(', ')} is AK here` : ''}` });
    boxes.push(t.box); }
  S.count('navamsaCells', 9);
  for (const { p, d, x: xi } of ends) {
    if (boxes.some((b) => xi > b[0] - 2 && xi < b[2] + 2)) { S.line('line', [xi, yc - 12], [xi, yc - 7], 'kl-band-e rv', ` data-id="${p}" data-edge="${d}"`); S.line('line', [xi, yc + 7], [xi, yc + 12], 'kl-band-e rv', ` data-id="${p}" data-edge="${d}"`); }
    else S.line('line', [xi, yc - 7], [xi, yc + 7], 'kl-band-e rv', ` data-id="${p}" data-edge="${d}"`); }
}
/** The gutter of a kāraka row: its name at the left (the AK bold); its graha at the right when one holds it all day. */
function ugutter(S, g, r, y) {
  gutterKaraka(S, r.karaka, y, 1, r.i === 0); if (!r.planet) return;
  S.text('text', COL.gut, y, [[K.label.graha(r.planet), GG_FONT]], 'kl-gg rv', { anchor: 'end', vc: true, lang: LANG(), data: { id: r.planet, k: r.karaka, holders: r.planet, lo: r.lo, hi: r.hi }, title: `${GR[r.planet].iast} (${GR[r.planet].en}), ${r.karaka} all day` });
}
function udraw(S, g, m) {
  const hn = {}; for (const r of m.rows) { const y = g.yc(r.i); uband(S, g, r, y); udayLine(S, g, r, y); ugutter(S, g, r, y); if (!r.planet) hn[r.karaka] = uHolders(S, g, r, y); }
  ukkMarks(S, g, m); gutterKk(S, g); axis(S, g); tlAxis(S, g);
  guides(S, g, HEAD + m.rows.length * ROW, S.boxes(2));
  // the targets in row order (the keyboard's ↑ / ↓): a row one graha holds all day is that graha's; a row that changes
  // hands has one per holder's name; then each ◆ of the day lines
  const sel = selOf();
  for (const r of m.rows) { const y = g.yc(r.i); if (r.planet) S.hit(rowBox(g, r.i), ` data-hit="graha" data-gid="${r.planet}" role="button" tabindex="-1" aria-pressed="${r.planet === sel}" aria-label="${esc(uLabel(m, r))}"`); else holderHits(S, r, y, hn[r.karaka] || [], sel); }
  for (const r of m.rows) udayHits(S, g, m, r, g.yc(r.i));
}
function ucold(el, o) {
  const m = MODEL(st.scheme); const g = geom(el); const cks = uchecks(m);
  bodyShell(el, utableHtml(m, g));
  putTrad(m); putRule(m, cks);
  const held = el.querySelector('.kl-held'); held.style.cssText = `left:${g.x0}px;top:${HEAD}px;width:${g.W - g.x0 + 8}px;height:${NMAX * ROW}px`;
  if (K.rule.withhold(ID, held, cks, 'beside it')) { el.querySelector('table.kl-lt').classList.add('held'); cur = { m, g, S: null }; el.querySelector('.kl-ov-host').remove(); syncControls(); inspectorSection(); return; }
  held.remove();
  const S = scene(g); udraw(S, g, m); attach(el, S, m); cur = { m, g, S };
  syncControls(); inspectorSection();
  if (o.audit === 'idle') idle(() => { if (cur && cur.S === S) uaudit(m, g, S); }); else if (o.audit !== false) uaudit(m, g, S);
}
/** T-EQ for the rows that change hands (their holders' label carries data-k, not a graha id): holders and day range
    equal the traditional row of that kāraka. */
function uEqAudit(svg, tt) {
  let n = 0; for (const t of svg.querySelectorAll('text[data-k]')) { const row = tt.querySelector(`tr[data-k="${t.dataset.k}"]`); if (!row) { err(`instrument ${ID}: T-EQ ${t.dataset.k} has no traditional row`); continue; }
    for (const k of ['holders', 'lo', 'hi']) { n++; const a = t.dataset[k], b = row.dataset[k]; if (!(a === b || (isFinite(+a) && isFinite(+b) && Math.abs(+a - +b) <= 1e-9))) err(`instrument ${ID}: T-EQ ${t.dataset.k}.${k} drawn ${a}, the table ${b}`); } }
  return n;
}
function uaudit(m, g, S) {
  const el = body(); const svg = el.querySelector('.kl-ov-host svg.inst'); if (!svg) return; const strip = ukkStrip(m);
  const expect = { axisLabels: 7, dayEvents: m.rows.reduce((n, r) => n + r.at.length, 0) || undefined, navamsaCells: strip ? 9 : undefined };
  for (const k of Object.keys(expect)) if (expect[k] === undefined) delete expect[k];
  K.audit.instrument(ID, svg, S, { expect }); const V = window.__verify.instruments[ID];
  const un = el.querySelector('.kl-under svg'); rulerAudit([svg, un].filter(Boolean), g, V, []);
  // every kāraka's range has its wash on the ruler, from its first holder's stretch on
  for (const r of m.rows) if (g.X(r.hi) - g.X(r.lo) >= 1 && !(un || svg).querySelector(`.kl-band[data-kar="${CSS.escape(r.karaka)}"]`)) err(`instrument ${ID}: ${r.karaka}'s day range has no wash`);
  // every kāraka's day range has both its end caps, and its day line, by name
  for (const r of m.rows) { const e = [...svg.querySelectorAll(`line.kl-band-e[data-kar="${CSS.escape(r.karaka)}"]`)].map((l) => +l.dataset.edge);
    if (!e.some((x) => Math.abs(x - r.lo) <= 1e-9) || (g.X(r.hi) - g.X(r.lo) >= 0.5 && !e.some((x) => Math.abs(x - r.hi) <= 1e-9))) err(`instrument ${ID}: ${r.karaka}'s day range lacks an end cap`);
    if (!svg.querySelector(`.kl-tl[data-kar="${CSS.escape(r.karaka)}"]`)) err(`instrument ${ID}: ${r.karaka} has no day line`);
    if (svg.querySelectorAll(`path.kl-ev[data-kar="${CSS.escape(r.karaka)}"]`).length !== r.at.length) err(`instrument ${ID}: ${r.karaka}'s ◆ are not its ${r.at.length} changes of holder`); }
  commonAudits(el, svg, V, true, 0); navAudit(svg, V);
}
function uInspector(ins, p) {
  const m = MODEL(st.scheme); const r = m.G.find((q) => q.planet === p);
  const html = !r ? `<dl class="kv"><dt>Kāraka</dt><dd>—<span class="t3">${p === 'Ke' ? `${sa('Ketu')} never takes part` : p === 'As' ? 'no Lagna: the birth time is unknown' : `no part in ${esc(SCHEME_SEG[m.s])}`}</span></dd></dl>`
    : `<dl class="kv"><dt>Holds</dt><dd>${esc(r.holds.join(', '))}<span class="t3">${r.holds.length > 1 ? 'during the birth day' : 'all day'}</span></dd>
      <dt>Advanced</dt><dd>${J.num(esc(uRange(r.lo, r.hi)))}<span class="t3">over the birth day</span></dd>
      <dt>Changes</dt><dd>${r.events.length ? J.num(esc(r.events.map((e) => fClock(e.atMs)).join(', '))) : 'none'}<span class="t3">local time</span></dd></dl>`;
  const sec = document.createElement('div'); sec.className = 'ins-sec kl-ins';
  sec.innerHTML = `<h3>${sa('Cara Kāraka')}<span class="grow"></span><span class="h-note">birth time unknown</span></h3>${html}`;
  const first = ins.querySelector('.ins-sec'); if (first && first.nextSibling) ins.insertBefore(sec, first.nextSibling); else ins.appendChild(sec);
}

/* ---------------------------------------------------------------------------------------------
   The spoken list (I6, T-A11Y): one list of lines from the data, both what a screen reader reads for the drawing
   (aria-describedby) and what Copy as text copies; set at boot and on every scheme change, collapsed or not.
   --------------------------------------------------------------------------------------------- */
function spokenLines() {
  const m = MODEL(st.scheme); const L = [];
  if (UNK) {
    L.push(`Kāraka Ladder, birth time unknown: each kāraka over the birth day, 0h to 24h local; scheme ${schemeSay(m.s)}. ${daySummary(m)}`);
    for (const r of m.rows) L.push(`${uLabel(m, r)}.`);
    L.push(`Kārakāṃśa over the birth day: ${ukkWords(m)}.`);
    return L;
  }
  L.push(`Kāraka Ladder, scheme ${schemeSay(m.s)}${m.s === SETTING.scheme ? ', the setting in force' : ', an alternate'}: ${plain(rule(m, [], 0).what).replace(/\s*·\s*/g, '; ')}${CASE !== 'chart' ? `; test vector ${D.label}` : ''}.`);
  for (const r of m.rows) { if (!r.planet) { L.push(`${r.karaka} ${KNAME[r.karaka] || r.karaka}: vacant, use the sthira kāraka.`); continue; }
    let t = rowLabel(m, r);
    if (r.planet === 'Ra') t += `; Rāhu at d ${fRaD(r.deg, r.adv)} of ${SIGNS[r.sign].iast}, counted from the sign's end: 30° − d, truncated after the reversal`;
    // the ±U range at the first precision where its ends differ (equal to the arcsecond: it stays there)
    if (r.range) t += `; over ${uTxt()} ${r.range.intervals.map(([a, b]) => (J.dmIn(a) !== J.dmIn(b) ? `${J.dmIn(a)} to ${J.dmIn(b)}` : J.absDms(a) !== J.absDms(b) ? `${J.absDms(a)} to ${J.absDms(b)}` : `stays at ${J.absDms(a)}`)).join(' and ')}`;
    L.push(`${t}.`); }
  const cs = m.kk.candidates; L.push(`Kārakāṃśa: ${cs.map((k) => `${m.names[0]} ${GR[k.planet].en}, navāṃśa ${SIGNS[k.d9Sign].iast}`).join('; ')}.`);
  if (D.swaps) for (const bd of m.B) if (bd.events.length) L.push(`${bName(bd)} within ±${WMS / 3600000}h: ${bEvents(bd).join('; ')}.`);
  L.push(`${uSay()}.`);
  return L;
}
let SPOKEN = '';
function speak() { const L = spokenLines(); const k = L.join('\n'); if (k === SPOKEN) return; SPOKEN = k; K.a11y.set(ID, L); }

/* ---------------------------------------------------------------------------------------------
   Controls, keys, page
   --------------------------------------------------------------------------------------------- */
const say = (t) => { const l = document.getElementById('kl-live'); if (l) l.textContent = t; };
/** The ±U legend, drawn with the marks' own classes in the form the ruler draws it: a wash with caution caps, or the
    bracket about a tick (a range under CAP_MIN); its width is reserved when nothing on the ruler is drawn. (Class klx:
    a key in the header, not a drawing.) */
const SWATCH = (kind) => (kind === 'bracket'   // at the drawing's own scale: the tick (16 px), a 4 px bracket about it
  ? `<svg class="klx kl-sw" width="12" height="16" viewBox="0 0 12 16" aria-hidden="true"><line class="kl-band-e" x1="3.5" y1="8" x2="8.5" y2="8"/><line class="kl-band-e" x1="3.5" y1="6" x2="3.5" y2="10"/><line class="kl-band-e" x1="8.5" y1="6" x2="8.5" y2="10"/><line class="kl-tk" x1="6" y1="0" x2="6" y2="16"/></svg>`
  : `<svg class="klx kl-sw" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><path class="kl-band" d="M1.5 0H20.5V16H1.5Z"/><line class="kl-band-e" x1="1.5" y1="0" x2="1.5" y2="16"/><line class="kl-band-e" x1="20.5" y1="0" x2="20.5" y2="16"/><line class="kl-tk" x1="11" y1="0" x2="11" y2="16"/></svg>`);
/** The split line's ◆, drawn with its own class (the header's key to the column). */
const DMD = (cau) => `<svg class="klx kl-dmd" width="8" height="8" viewBox="0 0 8 8" aria-hidden="true"><path class="kl-ev${cau ? ' cau' : ''}" d="M4 0.5L7.5 4L4 7.5L0.5 4Z"/></svg>`;
function headerCaption() {
  if (UNK) return `<span class="cau" title="The birth time is unknown: each kāraka's holders and advancement over the birth day, local midnight to midnight">birth time unknown</span><span class="sep">·</span><span class="kl-near" title="Each ◆ on a kāraka's day line is an instant its holder changes (JA1 over the day)">${DMD(true)}holder changes 0h–24h</span>`;
  const m = MODEL(st.scheme); const V = window.__verify.instruments[ID] || {}; const g = cur ? cur.g : null;
  const kinds = g ? m.P.flatMap((r) => (r.range ? r.range.intervals.map(([lo, hi]) => bandKind(g.X(hi) - g.X(lo))) : [])) : [];
  const kind = kinds.includes('band') ? 'band' : kinds.includes('bracket') ? 'bracket' : null;
  const bU = m.B.filter((bd) => bd.inU.length);
  let verdict = '';
  if (!V.withheld && D.swaps) {
    if (bU.length) { const allX = bU.every((bd) => bd.inU.every((e) => e.kind === 'cross'));
      verdict = `<span class="sep">·</span><span class="cau" title="${esc(bU.map((bd) => `${bName(bd)}: ${bd.inU.map(evAt).join('; ')}`).join('\n'))} (JA1, within ±${UMIN}m)">${DMD(true)}${esc(bU.map(bName).join(', '))} ${allX ? 'may swap' : 'may change'}</span>`; }
    else { const n = m.near; const nb = n ? m.B.find((bd) => bd.events.includes(n)) : null;
      verdict = (UMIN ? `<span class="sep">·</span><span class="kl-ok" title="No kāraka boundary changes within ±${UMIN}m of ${T0T} (JA1, solved to 0.05 ms)">ranks hold${J.ico('check', 's10')}</span>` : '')
        + (n ? `<span class="sep">·</span><span class="kl-near" title="${esc(`The nearest change of any kāraka boundary within ±${WMS / 3600000}h: ${nb ? `${bSay(nb)}, ` : ''}${evAt(n)} (JA1). Each ◆ on the split lines is one.`)}">${DMD(false)}<span class="kl-nw">nearest </span>${esc(fOff(n.atMs))}<span class="kl-nv"> ${evWordsHtml(n).replace(/ at (\S+)$/, '<span class="kl-nx"> at $1</span>')}</span></span>`
          : `<span class="sep">·</span><span class="kl-near" title="No kāraka boundary changes within ±${WMS / 3600000}h (JA1)">${DMD(false)}none ±${WMS / 3600000}h</span>`); }
  }
  const swT = `The ±U band: a graha's advancement over ${T0T} ±${UMIN}m (JA2), as wide as the tick is tall. Where it is at least ${CAP_MIN} px wide, a wash with caution caps; narrower, a caution bracket about the tick; under ${BAND_MIN} px it sits under the tick and is not drawn. On the split lines the ±U zone is drawn where it is at least ${TL_U_MIN} px wide${UMS && g && !tlU(g) ? ` (at ±${UMIN}m it is ${r3(g.T(UMS) - g.T(-UMS))} px, so it is not drawn)` : ''}.`;
  // the swatch keys what is drawn: none when no ±U mark is wide enough to draw; no ±U at all while the instrument is withheld
  const u = UMIN && !V.withheld ? `<span class="sep">·</span>${kind ? `<span class="kl-swh" title="${esc(swT)}">${SWATCH(kind)}</span>` : ''}<span title="${esc(swT)}">±U ${UMIN}m</span>` : (!V.withheld ? `<span class="sep">·</span><span title="${esc(uSay())}">±U none</span>` : '');
  // the ruler's own title says 0–30° in sign; the caption starts with the instrument's state
  return `${u}${V.withheld ? '' : verdict}${CASE !== 'chart' ? `<span class="kl-tvc"><span class="sep">·</span><span title="${esc(D.label)}">test vector</span></span>` : ''}`.replace(/^(<span class="kl-tvc">)?<span class="sep">·<\/span>/, '$1');
}
function syncControls() {
  document.querySelectorAll('[aria-label="Kāraka scheme"] button').forEach((b, i) => { b.setAttribute('aria-checked', String(SCHEMES[i] === st.scheme)); b.setAttribute('tabindex', SCHEMES[i] === st.scheme ? '0' : '-1'); b.title = `${SCHEME_TITLE[SCHEMES[i]]}${SCHEMES[i] === SETTING.scheme ? '; the setting in force' : '; alternate (JA3)'}`; });
  const h = document.querySelector('.kl-how'); if (h) h.setAttribute('aria-pressed', String(!!st.derive));
  const cap = document.querySelector(`.icard[data-inst="${ID}"] .ic-h .h-note`);
  // one line, never an ellipsis: the nearest change sheds “at AK”, then “nearest”, then a test vector's “test vector”
  // (the lower row names it), then the change's words (all stay in their titles); the kit's caption fit then finds
  // nothing to shed (no “ · ” runs), so it keeps this
  if (cap) { cap.innerHTML = headerCaption().replace(/ · /g, '; '); swatchAlpha(); const shed = [];
    const over = () => !fitsFrac(cap); for (const sel of ['.kl-nx', '.kl-nw', '.kl-tvc', '.kl-nv']) if (over()) { const x = cap.querySelector(sel); if (x) { shed.push(x.textContent.replace(/^·/, '').trim()); x.remove(); } }
    cap.dataset.full = cap.innerHTML; if (shed.includes('test vector')) cap.title = `Test vector: ${D.label}`; else cap.removeAttribute('title'); }
}
const REV = { src: null };   // who set the REVEAL: 'hover' (the pointer) or 'key' (a keyboard row); Esc clears only the keyboard's
const inCard = (t) => !!(t && t.closest && t.closest(`.icard[data-inst="${ID}"]`));
function wire(root) {
  K.companion.link(root, c, () => applyFocus());
  K.bus.on((type, state, src) => { if (type === 'focus') { lowerTable(root); inspectorSection(); } if (type === 'reveal') { REV.src = state.reveal ? src : null; revealFix(); } });
  inspectorSection();
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[aria-label="Kāraka scheme"] button'); if (b) { shiftTo(SCHEMES[[...b.parentNode.children].indexOf(b)]); return; }
    if (e.target.closest('.kl-how')) { deriveTo(st.derive ? 0 : 1); return; }
  });
  // §1.7 (Focus: hover, arrows, click): the arrows REVEAL as hover does, in the drawing and in the traditional table
  // alike: the row's graha is revealed (the drawing dims to its marks, Rāhu's mirror and the AK's pointer included) and
  // its companion rows highlight. The drawing's row targets are the kit's roving stop (↑ / ↓ / ← / → / Home / End move
  // it, kit.js); a move it makes (KEYMOVE, set by the key that makes it) REVEALs the target it lands on. Enter / Space
  // select (kit) and end the REVEAL; Esc ends it; leaving the drawing or the table ends it.
  const KEYMOVE = { on: false };
  const rowTarget = (t) => (t && t.closest ? t.closest('.kl-ov-host svg.inst [data-gid][tabindex]') : null);
  root.addEventListener('focusin', (e) => {
    const h = rowTarget(e.target); if (h) { if (KEYMOVE.on) { KEYMOVE.on = false; K.bus.reveal({ kind: 'graha', id: h.dataset.gid }, 'key'); } return; }
    // the traditional table's roving tab stop follows the row that takes the keyboard focus
    const tr = e.target.closest && e.target.closest('.kl-tt tbody tr[tabindex]'); if (!tr) return;
    tr.parentNode.querySelectorAll('tr[tabindex]').forEach((x) => x.setAttribute('tabindex', x === tr ? '0' : '-1')); });
  // Leaving the drawing or the table ends a keyboard REVEAL once the focus has landed, never during the move: in a
  // focusout the active element is <body>, and a bus event then makes the kit's restoreFocus (kit.js: it gives back the
  // focus a re-draw took) put the focus back on the row, so a Tab or ⇧Tab would only end the REVEAL and a second press
  // would be needed to leave. A move to another element (relatedTarget) ends it at that element's focusin (the active
  // element is then that element). A move to no element while the window keeps the focus (a click on no control, a
  // script's blur()) is the reader leaving: the kit's memory of the drawing's target is cleared first, by a focusin from the
  // card, which is no hit (as 05 does), so that neither this REVEAL's end nor a later bus event (the next hover) pulls
  // the focus back; then the REVEAL ends. A window blur (the row stays the active element) and a re-draw that replaced
  // the row (no longer connected: the kit restores the focus) end nothing. (Kit request: restoreFocus should restore
  // only a focused node that a re-draw removed, never across a focus move.)
  const AREA = { draw: '.kl-ov-host svg.inst', trad: '.kl-tt' }; const LEAVE = { sel: null };
  const keyRev = () => !!(K.bus.state.reveal && REV.src === 'key');
  root.addEventListener('focusout', (e) => {
    const t = e.target.closest && e.target.closest(`${AREA.draw}, ${AREA.trad}`); if (!t) return; const to = e.relatedTarget;
    if (to && t.contains(to)) return;
    if (to) { LEAVE.sel = t.matches(AREA.trad) ? AREA.trad : AREA.draw; return; }
    const from = e.target;
    queueMicrotask(() => { if (!from.isConnected || !document.hasFocus() || document.activeElement !== document.body) return; LEAVE.sel = null;
      const cd = document.querySelector(`.icard[data-inst="${ID}"]`); if (cd) cd.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      if (keyRev()) K.bus.reveal(null, 'key'); });
  });
  document.addEventListener('focusin', (e) => { const sel = LEAVE.sel; if (!sel) return; LEAVE.sel = null;
    if (e.target && e.target.closest && e.target.closest(sel)) return;   // back in (a re-draw's restore included)
    if (keyRev()) K.bus.reveal(null, 'key'); }, true);
  root.addEventListener('keydown', (e) => {
    // the drawing's row targets: a roving move REVEALs where it lands (focusin); Enter / Space select (kit) and end it
    const h = rowTarget(e.target);
    if (h && !(e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)) {
      if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { KEYMOVE.on = true; setTimeout(() => { KEYMOVE.on = false; }, 0); }
      else if ((e.key === 'Enter' || e.key === ' ') && K.bus.state.reveal && REV.src === 'key') K.bus.reveal(null, 'key');
    }
    // Esc ends a keyboard REVEAL anywhere in the card (birth time unknown too: it has no Show how)
    if (e.key === 'Escape' && inCard(e.target) && K.bus.state.reveal && REV.src === 'key') { K.bus.reveal(null, 'key'); return; }
    // radio groups: roving focus; the arrows move and choose (WAI-ARIA radiogroup)
    const rb = e.target.closest && e.target.closest('.seg[role="radiogroup"] button');
    if (rb && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { const all = [...rb.parentNode.children]; const k = (all.indexOf(rb) + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + all.length) % all.length;
      e.preventDefault(); all[k].focus(); all[k].click(); return; }
    // R3: Show how's keys are bound to the instrument: D next, ⇧D back, esc ends, only while the card holds the focus
    if (inCard(e.target) && !UNK && !(e.metaKey || e.ctrlKey || e.altKey)) {
      if (e.key === 'd' || e.key === 'D') { e.preventDefault(); const m = MODEL(st.scheme); deriveTo(e.shiftKey ? prevStep(m, st.derive) : nextStep(m, st.derive)); return; }
      if (e.key === 'Escape') { if (st.derive || K.motion.active.has(`${ID}:derive`)) { e.preventDefault(); deriveTo(0); } return; }
    }
    // the traditional table's rows: ↑ / ↓ (Home / End: the first / the last row) move the keyboard focus (REVEAL);
    // Enter / Space select (kit), which ends the REVEAL; Esc ends a keyboard REVEAL
    const tr = e.target.closest && e.target.closest('.kl-tt tbody tr[tabindex]'); if (!tr) return;
    if (e.key === 'Enter' || e.key === ' ') { K.bus.reveal(null, 'key'); return; }
    if (e.key === 'Escape') { if (K.bus.state.reveal && REV.src === 'key') K.bus.reveal(null, 'key'); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const all = [...tr.parentNode.querySelectorAll('tr[tabindex]')];
    const k = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : all.indexOf(tr) + (e.key === 'ArrowDown' ? 1 : -1); if (k < 0 || k >= all.length || all[k] === tr) return;
    // a row held in turn (birth time unknown: no one graha, no data-id) REVEALs nothing, as hover on it does (kit focusOf)
    e.preventDefault(); all.forEach((x, j) => x.setAttribute('tabindex', j === k ? '0' : '-1')); all[k].focus(); const gid = all[k].dataset.id; K.bus.reveal(gid ? { kind: 'graha', id: gid } : null, 'key');
  });
}
/** A test vector's own graha table (the oracle's positions for that instant): the traditional companion stays. */
function vecTable() {
  const fz = K.bus.state.focus; const id = fz && fz.kind === 'graha' ? fz.id : null;
  const rows = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'].filter((p) => D.bodies[p]).map((p) => { const b = D.bodies[p];
    return `<tr class="${p === id ? 'sel' : ''}${p === 'Ra' ? ' divider' : ''}" data-id="${p}" data-lon="${b.lon}" title="${esc(GR[p].en)}"${p === id ? ' aria-selected="true"' : ''}><td><span class="gab">${p}</span><span class="gname">${sa(GR[p].iast)}</span></td><td><b>${SIGNS[b.sign].abbr}</b> ${sa(SIGNS[b.sign].iast, 't3')}</td><td class="r"><span class="num lon">${J.dms(b.lon, { pad: true })}</span></td></tr>`; }).join('');
  return `<table class="ptable dense ctable kl-vt" aria-label="Grahas at the test vector's instant"><colgroup><col style="--w:120px;--wc:112px"><col style="--w:100px;--wc:92px"><col></colgroup>`
    + `<thead><tr><th scope="col">Graha</th><th scope="col">Rāśi</th><th class="r" scope="col">Longitude</th></tr></thead><tbody>${rows}</tbody></table>`;
}
/** A graha's day range in its table cell, in sign, in full (dayRangeTxt: 16°28′–28°23′, 6°01′15″–6°01′56″); across a
    sign boundary each end carries its sign. The cell's title holds both ends to the arcsecond. */
const dayCell = (lo, hi) => { const z = (x) => ((x % 360) + 360) % 360; const s0 = Math.floor(z(lo) / 30), s1 = Math.floor(z(hi) / 30);
  return s0 === s1 ? dayRangeTxt(z(lo) % 30, z(hi) % 30) : `${SIGNS[s0].abbr} ${J.absDm(z(lo) % 30)}–${SIGNS[s1].abbr} ${J.absDm(z(hi) % 30)}`; };
/** The lower panel's graha table (I1: the Observatory's own). Known time: components.js planetTable in its dense
    companion form, every row a focus target, its Kāraka column the scheme on screen (the setting's is the engine's,
    held equal to the data's by lowerAudit). Unknown time: the kit's table (no Lagna, no bhāva) with every graha's
    Longitude as its day range (no noon value of any graha is printed: unknownTime.arcs) and a Kāraka column of what
    it holds over the day. A test vector: that instant's grahas. */
function lowerHtml() {
  if (CASE !== 'chart') return vecTable();
  const fz = K.bus.state.focus; const sel = fz && fz.kind === 'graha' ? fz.id : null; const m = MODEL(st.scheme);
  const kcell = (id) => { if (UNK) { const r = m.G.find((q) => q.planet === id); if (!r) return '<span class="t3">—</span>'; const many = r.holds.length > 1;
      return `<span class="${many ? 'cau' : ''}" title="${esc(`${GR[id].en} over the birth day, scheme ${SCHEME_SEG[m.s]}: ${uRuns(r)} local`)}">${esc(holdsTxt(r.holds, m.names))}</span>`; }
    const ks = m.P.filter((q) => q.planet === id).map((q) => q.karaka); return ks.length ? `<span title="${esc(ks.map((k) => KNAME[k] || k).join(', '))}">${esc(ks.join(', '))}</span>` : ''; };
  if (UNK) {
    const arcs = (c.unknownTime || {}).arcs || {}; let h = K.companion.grahaTable(c);
    h = h.replace('<col style="--w:92px;--wc:88px">', '<col style="--w:140px;--wc:138px">').replace('<col style="--w:48px;--wc:44px"></colgroup>', '<col style="--w:48px;--wc:46px"><col style="--w:92px;--wc:88px"></colgroup>')
      .replace('<th class="r" scope="col">Bhāva</th></tr>', `<th class="r" scope="col">Bhāva</th><th scope="col" title="${esc(`The kārakas each graha holds during the birth day, scheme ${SCHEME_SEG[m.s]}`)}">Kāraka</th></tr>`);
    const tb = h.indexOf('<tbody>'); let body = h.slice(tb);
    body = body.replace(/<tr class="([^"]*)" data-id="(\w\w)"([^>]*)>([\s\S]*?)<\/tr>/g, (all, cls, id, attrs, cells) => {
      if (id === 'As') return `<tr class="${cls}" data-id="${id}"${attrs}>${cells}<td class="indet-c">—</td></tr>`;
      const a = arcs[id]; if (!a) { err(`instrument ${ID}: the graha table has no day range for ${id} (unknownTime.arcs)`); return all; }
      const ttl = `${GR[id].en} during the birth day: ${J.dms(a.lo)} to ${J.dms(a.hi)}`;
      const cs = cells.replace(/<td class="r"><span class="num lon">[^<]*<\/span><\/td>/, `<td class="r" title="${esc(ttl)}"><span class="num lon">${dayCell(a.lo, a.hi)}</span></td>`);
      return `<tr class="${cls}${cls.includes('indet') ? '' : ' indet'}" data-id="${id}"${attrs.replace(/ data-lon="[^"]*"/, ` data-lon="${a.lo}..${a.hi}"`)}>${cs}<td class="kl-kc">${kcell(id)}</td></tr>`; });
    return h.slice(0, tb) + body;
  }
  let h = J.planetTable(c, sel).replace('<table class="ptable ', '<table class="ptable dense ctable ');
  if (m.s !== SETTING.scheme) h = h.replace('<th class="" scope="col">Kāraka</th>', `<th class="" scope="col" title="${esc(`Scheme ${SCHEME_SEG[m.s]}, as the ladder shows it; the setting in force is ${SCHEME_SEG[SETTING.scheme]}`)}">Kāraka</th>`);
  const ids = ['As', ...J.PLANETS]; let i = 0; const tb = h.indexOf('<tbody>');
  return h.slice(0, tb) + h.slice(tb).replace(/<tr class="/g, () => { const id = ids[i++]; return `<tr data-id="${id}"${id !== 'As' && c.bodies[id] ? ` data-lon="${c.bodies[id].lon}"` : ''} data-k="${id === 'As' ? '' : esc(m.P.filter((q) => q.planet === id).map((q) => q.karaka).join(' '))}" class="`; })
    .replace(/(<tr data-id="(\w\w)"[^>]*>(?:\s*<td[\s\S]*?<\/td>){8}\s*)<td>[\s\S]*?<\/td>/g, (all, pre, id) => `${pre}<td class="kl-kc">${id === 'As' ? '' : kcell(id)}</td>`);
}
/** Birth time unknown: the lower row's second track, the day's changes of holder in local time (the Changes column's
    ◆ as a list a reader can scan for a birth time) and the kārakas that keep one holder all day. Every row is a JA1
    record of the generator (atMs, moves); a kāraka's holder before and after is read from the moves only. */
const clockS = (ms) => { const s = Math.floor(ms / 1000); return `${p2(Math.floor(s / 3600))}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`; };
function udayHtml() {
  const m = MODEL(st.scheme); const ev = m.I.events.slice().sort((a, b) => a.atMs - b.atMs);
  // the kāraka view of a record (“AmK Ra → Mo”) when each rank it touches has one holder before and one after; else the graha view
  const gl = (p) => LBL(esc(K.label.graha(p)));   // a graha in the labels' script, as the Change column words it
  const kView = (e) => { const ks = m.names.filter((k) => e.moves.some((x) => x.from === k || x.to === k));
    const one = ks.every((k) => e.moves.filter((x) => x.from === k).length === 1 && e.moves.filter((x) => x.to === k).length === 1);
    return one ? ks.map((k) => `${esc(k)} ${gl(e.moves.find((x) => x.from === k).p)} → ${gl(e.moves.find((x) => x.to === k).p)}`) : e.moves.map((x) => `${gl(x.p)} ${esc(x.from)} → ${esc(x.to)}`); };
  const rows = ev.map((e) => { const kv = kView(e);
    return `<tr data-ms="${e.atMs}" data-moves="${esc(e.moves.map(mvTxt).join(', '))}" title="${esc(`${clockS(e.atMs)} local, JA1 record: ${evFull(e)}`)}">`
      + `<td><span class="num t1">${fClock(e.atMs)}</span></td><td>${evWordsHtml(e)}</td><td>${kv.map((x) => `<span class="kl-dk">${x}</span>`).join('<span class="kl-ds">, </span>')}</td></tr>`; }).join('');
  const none = '<tr><td colspan="3" class="t3">no kāraka changes hands during the day</td></tr>';
  return `<table class="ptable ctable kl-dt" aria-label="${esc(`Changes of holder over the birth day, local time, scheme ${SCHEME_SEG[m.s]}`)}"><colgroup><col style="--w:84px;--wc:76px"><col style="--w:132px;--wc:124px"><col></colgroup>`
    + `<thead><tr><th scope="col" title="Local civil time on the birth date, truncated to the minute (each row's title has the second)">Local time</th><th scope="col">Change</th><th scope="col" title="Each kāraka the change moves: its holder before → after">Kārakas</th></tr></thead>`
    + `<tbody>${rows || none}</tbody></table><p class="kl-dn">${esc(daySummary(m))}</p>`;
}
/** A test vector's facts (the lower row, beside its graha table): the instant in local time (its JD in the title),
    where it comes from, the tie precision it runs at, the engine's own tie message (its code in the title) and what it
    is checked against. Every value is the generator's. */
function vecFacts() {
  const I = D.schemes[st.scheme] || D.schemes.eight; const ties = I.ties || [];
  const tp = I.tiePrecision === 'arcsecond' ? 'whole arcseconds: each advancement truncated before ranking' : 'full precision';
  const msg = ties.length ? ties.map((w) => `<span title="${esc(`${w.code} (${w.severity}, ${w.source}): ${w.message}`)}">${esc(w.message)}</span>`).join(' ') : '<span class="t2">none: no two advancements tie</span>';
  return `<section class="panel kl-tv" aria-label="Test vector"><h3 class="kl-tvh">Test vector<span class="grow"></span><span class="h-note">not the chart's instant</span></h3><dl class="kv">`
    + `<dt>Instant</dt><dd><span class="num" title="${esc(`JD ${D.jdUt} (UT)`)}">${esc(D.local)}</span></dd>`
    + `<dt>Source</dt><dd>${esc(D.label.replace(/^JD [\d.]+ · /, '').replace(/ · tiePrecision \w+$/, ''))}</dd>`
    + `<dt>Ties</dt><dd>${tp}</dd>`
    + `<dt>Engine</dt><dd class="kl-tvm">${msg}</dd>`
    + `<dt>Checked</dt><dd>kārakas, kārakāṃśa and ties equal the engine's dump for this instant (scripts/dump-ts.mjs); the positions beside are this instant's, not the chart's</dd></dl></section>`;
}
/** The lower panel: rebuilt when its content changes (a focus, a scheme). */
function lowerTable(root = document) {
  const lo = root.querySelector('.kl-lower'); if (!lo) return; const h = lowerHtml();
  if (lo.__h !== h) { lo.__h = h; lo.innerHTML = h;
    // the Observatory's row height (24, header 28) where the panel holds it; the dense rows (22, 24) under the D22 banners
    const t = lo.querySelector('table'); const over = () => lo.scrollHeight > lo.clientHeight + 0.5;
    if (t && lo.clientHeight) { t.classList.remove('dense'); if (over()) t.classList.add('dense'); if (over()) err(`instrument ${ID}: the graha table (${lo.scrollHeight} px) overflows its panel (${lo.clientHeight} px)`); } }
  const ud = root.querySelector('.kl-ud'); if (ud) { const f = udayHtml(); if (ud.__h !== f) { ud.__h = f; ud.innerHTML = f; }
    // its rows on the graha table's row grid (the same density), its header level with the table's
    const t = lo.querySelector('table'), d = ud.querySelector('table'); if (t && d) d.classList.toggle('dense', t.classList.contains('dense'));
    if (ud.scrollHeight > ud.clientHeight + 0.5) err(`instrument ${ID}: the birth day's changes (${ud.scrollHeight} px) overflow their panel (${ud.clientHeight} px)`); }
  const tv = root.querySelector('.kl-tv'); if (tv) { const f = vecFacts(); if (tv.__h !== f) { tv.outerHTML = f; root.querySelector('.kl-tv').__h = f; } }
}
function page() {
  const m0 = MODEL(st.scheme);
  const how = UNK ? '' : `<button class="ctl kl-how" aria-pressed="false" aria-label="Show how" aria-keyshortcuts="D Shift+D Escape" title="Show how the ranks arise, step by step: D next, ⇧D back, esc ends (while the ladder holds the keyboard focus)"><span class="lbl">Show how</span><kbd>D</kbd></button>`;
  const card = K.card({ id: ID, title: 'Kāraka Ladder', deva: 'कारक', caption: headerCaption().replace(/ · /g, '; '), controls: how, aria: 'Kāraka Ladder', minW: 640, style: `height:${CARD_H}px` }).replace(/class="icard/, 'class="icard kl-card');
  const trad = `<section class="panel kl-trad" data-min-w="284" aria-label="Cara Kāraka, the traditional table"><div class="kl-th"><span class="ic-t">${sa('Cara Kāraka')}${J.deva('चर कारक')}</span><span class="h-note">${tradNote(m0)}</span></div>`
    + `<div class="kl-tb"><div class="kl-selband"></div>${UNK ? utradHtml(m0) : tradHtml(m0)}</div></section>`;
  const uT = UMIN ? `±${UMIN}m, ${U_SRC}` : U_SRC;   // (a test vector: U_SRC says it is the reference chart's U, applied to the vector's instant)
  const chip = UNK ? '' : `<span class="chip kl-uchip" title="${VEC ? 'Tolerance U (§1.8) about the test vector&#39;s instant' : 'Birth-time tolerance U (§1.8)'}: ${esc(uT)}; the Sandhi ladder is its only editor">${J.ico('clock', 's12')}<span>±U</span><b class="num">${UMIN ? `${UMIN}m` : '0'}</b></span>`;
  const right = `${J.seg('Kāraka scheme', SCHEMES.map((s) => [s, SCHEME_SEG[s]]), st.scheme)}${chip ? `<span class="vdiv"></span>${chip}` : ''}`;
  // the lower row (I1): the Observatory's lower panel, its graha table at the canvas width (lowerHtml); birth time
  // unknown, the kit's shorter table at its designed track with the day's changes of holder beside it (udayHtml); a test
  // vector, that instant's grahas beside the vector's facts. The D1 and D9 charts are not on this surface (DESIGN's
  // chart card needs s 324 at 1440 and 270 below; the row under the ladder card is about 280 px high: by I1 they leave
  // rather than shrink)
  // data-min-w: the table's designed width + the panel's 17 px insets less the table's 8 px bleeds (components.js
  // planetTable: its columns sum to 966 at ≥ 1440, 912 below; the unknown-time table's fixed columns + 140 for its
  // nakṣatras, Uttarabhādrapadā 3 and “Puṣya or Āśleṣā” (the page CSS's 594 / 514 track); the vector's 120 + 100 + 96)
  const wide = innerWidth >= 1440; const minW = CASE !== 'chart' ? 332 : UNK ? (wide ? 436 : 356) + 140 + 18 : (wide ? 966 : 912) + 16;
  const lower = CASE === 'chart' && UNK
    ? `<div class="irow kl-low ud"><section class="panel lower kl-lower" data-min-w="${minW}" aria-label="Grahas over the birth day"></section><section class="panel kl-ud" data-min-w="${wide ? 440 : 400}" aria-label="Changes of holder over the birth day"></section></div>`
    : CASE === 'chart'
    ? `<div class="irow kl-low"><section class="panel lower kl-lower" data-min-w="${minW}" aria-label="Grahas"></section></div>`
    : `<div class="irow kl-low tv"><section class="panel lower kl-lower" data-min-w="${minW}" aria-label="Grahas at the test vector's instant"></section>${vecFacts()}</div>`;
  return K.shell({ canvas: `<div class="kl-canvas"><div class="irow kl-top">${trad}${card}</div>${lower}<div class="sr-only" role="status" aria-live="polite" id="kl-live"></div></div>`, right, label: 'Jaimini', section: 'Jaimini' });
}
/** Rāhu's d as printed beside his advancement (fRaD), from whichever scheme ranks him (a 7-scheme excludes him). */
function raDText(deg) {
  const ra = SCHEMES.map((x) => MODEL(x).P.find((r) => r.planet === 'Ra')).find(Boolean);
  return ra && Math.abs(ra.deg - deg) < 1e-9 ? fRaD(ra.deg, ra.adv) : J.absDms(deg);
}
/* A size change re-lays the instrument; a motion in flight cannot survive it, so it lands first. */
K.MOUNTS[ID] = () => { if (stop(`${ID}:shift`)) { SH.live = null; SH.T = null; } if (stop(`${ID}:derive`)) DV.live = null; cold({ cold: true }); };
K.boot(page, (root) => {
  wire(root); lowerTable(root); speak(); syncControls();
  vecWordsAudit(window.__verify.instruments[ID]);   // a test vector: again with the inspector mounted (its vector section), open or collapsed
  window.__kl = { st, cold, shiftTo, deriveTo, model: MODEL, SH, DV, geom: () => geom(body()) };
  const nextScheme = () => (st.scheme === 'eight' ? 'sevenMatruPutraSame' : 'eight');
  // the real motions a user can start (gate: reduced motion lands each in one step): the scheme SHIFT and a Show-how step
  window.__motion = UNK ? { scheme: () => shiftTo(nextScheme()) } : { scheme: () => shiftTo(nextScheme()), derive: () => { const m = MODEL(st.scheme); deriveTo(st.derive >= 5 ? prevStep(m, 5) : nextStep(m, st.derive)); } };
  // tools/perf.cjs: SCRUB = the Show-how replay scrubbed through every step change 0 → 5 (the real transitions);
  // MORPH = the real scheme SHIFT (8 → 7 · MK = PK), its own frame function on the tables and the drawing
  const PF = { T: null, D: {} };
  window.__perf = UNK ? { id: ID, reset: () => { st.scheme = SCHEMES.includes(SQ) ? SQ : SETTING.scheme; cold(); } } : { id: ID,
    scrub: (i, n) => { const el = body(); const m = MODEL(st.scheme); const g = geom(el); const s = (5 * i) / n; const k = Math.min(4, Math.floor(s)); const p = Math.min(0.9999, s - k);
      const T = PF.D[k] || (PF.D[k] = makeDerive({ ...deriveRest(k, g, m) }, k + 1, g, m));
      const t0 = performance.now(); const V = T.frame(p); const S = scene(g); drawDeriveFrame(S, g, m, V); attach(el, S, m); el.getBoundingClientRect();
      const W = window.__verify.instruments[ID]; (W.frameMs || (W.frameMs = [])).push(Math.round((performance.now() - t0) * 1000) / 1000); },
    morph: (p) => { const el = body(); if (!PF.T) { st.scheme = 'eight'; cold({ audit: false }); const g = geom(el); const V0 = restVS(MODEL('eight'), g); st.scheme = 'sevenMatruPutraSame'; cold({ audit: false }); PF.T = makeShift(V0, cur.m, g, []); }
      PF.T.frame(Math.min(0.9999, p)); el.getBoundingClientRect(); },
    reset: () => { stop(`${ID}:shift`); stop(`${ID}:derive`); PF.T = null; PF.D = {}; SH.live = null; SH.T = null; DV.live = null; st.scheme = SCHEMES.includes(SQ) ? SQ : SETTING.scheme; st.derive = 0; cold(); } };
  // ?frame=f: a motion frozen at f (tools/shoot.cjs strips): ?motion=shift[&to=…] (default) or ?motion=derive&step=0..5
  // (from step − 1; &dir=back: from step to step − 1; &from=k: from k)
  if (K.motion.frame !== null && !UNK) {
    if (qs.get('motion') === 'derive') { const k = Math.max(0, Math.min(5, Number(qs.get('step')) || 0)); const back = qs.get('dir') === 'back';
      const fq = qs.get('from'); const from = fq !== null ? Math.max(0, Math.min(5, +fq)) : back ? k : k - 1; const to = fq !== null ? k : back ? k - 1 : k;
      const m = MODEL(st.scheme); const f1 = fixStep(m, from), t1 = fixStep(m, to);
      if (f1 >= 0 && t1 >= 0 && f1 !== t1) { st.derive = f1; cold({ audit: false }); deriveTo(t1); } }
    else { const to = SCHEMES.includes(qs.get('to')) ? qs.get('to') : nextScheme(); shiftTo(to); }
  }
}, { states: ['ref', 'c2', 'polar', 'unknown'],
  // the modes the full gate loads besides the default (each at the reference chart, 1440 and 1280, both schemes): the
  // three test vectors (a synthetic instant, worded as one: vecWordsAudit), the two 7-kāraka schemes, a Show-how step
  // at rest (3: the collapse onto one ruler, Rāhu still from the start) and the widest trial ±U (60m: bands, magnifier)
  gateModes: [{ case: 'golden' }, { case: 'tie' }, { case: 'aktie' }, { karaka: 'sevenMatruPutraSame' }, { karaka: 'sevenNoPitri' }, { derive: 3 }, { u: 60 }] });
})();
