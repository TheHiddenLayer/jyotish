/* =============================================================================================
   04 Varga Strata (INSTRUMENTS.md T1-04, proposal I10). The Viṃśopaka rule drawn as its own computation: one stratum
   per graha, a skyline whose column widths are the scheme's weights (S·weight/20) and whose heights are the graha's
   viśva in that varga (h·viśva/20), so each column's area is its points and the filled area IS Σ weight × viśva / 20
   (the score); the level line is the score as a height, run out of the strip to its numeral ("──── 9.82": one mark);
   a step top under 1.5 px of clear gap from it is left unstroked, so the two never double (nearLevel; the geometry
   audit holds it from the drawn widths). Frame: the instrument's own (weights × viśva). The
   header reads first: each varga's key and, under it, its weight (width = weight).

   Tradition first (§1.1, I1, T-TRAD): the Vargas view keeps `Grid · Matrix · Strata` with Grid the default; Grid and
   Matrix are the traditional views, built here from the engine and linked by selection. In the Strata view the row is
   the instrument card and, beside it, the traditional Viṃśopaka table (the side card, data-min-w 310: every graha's
   score and grade, then the focus graha's table varga · rāśi · lord · viśva · weight · points, R9), engine values, in
   the docked inspector's place (the Grid has no inspector either). Collapsed to its rail (I1), the instrument gives the
   canvas to the side card, which takes its wide form: every graha's viśva in every varga, score and grade. Numerals use the app's formats (vargaView.ts
   truncFixed: scores 2 decimals, points 3, never rounded up). The strata read the oracle (K.state.page('strata'),
   tools/gen_04-varga-strata.py, one file per gate state); the column order, method and grade are the engine's; the
   Matrix's arrows, relation words and vargottama are the engine's records. T-EQ holds the strata's marks to the side
   card (K.audit.eq) and every cell, mark and numeral to the Matrix and the side card's table (the page's own T-EQ).

   States (I7): ?chart=c2 | polar | unknown, from the page's generated data per state. Unknown birth time (T-STATE,
   R19): no Lagna and no bhāva anywhere. The Matrix's As is "undetermined". The Grid's and the dialog's charts carry
   no As, no bhāva number, no degree, no Lagna mark and no Lagna-lord underline (chart.js draws one whatever its option:
   stripped, and audited); South and East stay sign-fixed, a North diamond is counted from the Moon's varga sign where
   the whole day fixes it ("from Mo": Candra lagna, as the kit's companion), else the varga is listed by sign; a graha
   whose varga sign the time decides is in no house, named with its candidates. The Grid's "Same sign as D1" counts are
   the generator's, per interval of the day (not a sum of per-cell bounds), held to the engine at every midpoint. The
   Matrix's inspector shows only what the day fixes (the longitude range, the rāśi and nakṣatra or their candidates). A cell the birth time decides (the engine's indeterminate `vargas.<V>.<P>` and
   `.dignity`, checked equal to the generator's day walk) is drawn as what the whole birth day allows: the solid step
   is the floor (the lowest viśva of the day, a fact whatever the time), and above it a dotted --caution band up to the
   highest; its label names the candidate signs by one rule in every view (formsOf: a run of three or more "Sc→Pi",
   any other set "Sc/Sg", else their count, "any sign" for all twelve), dotted underline;
   a lord or arrow that changes is not drawn (its title lists them). The score is its day range: two level lines and
   "12.57–16.52", the span of grades under it ("bands 3–4 of 4") or the grade the whole day keeps. The solid area is then Σ of the day's lowest points, not
   the score, and the rule line, the caption, the legend and the drawing's name say so. Nothing at the noon working
   value is drawn.

   Grades: the app's words (VimshopakaPlanet.grade, BPHS 7.26–27; vargaView.ts GRADE_WORDS: Not auspicious, Some good
   effects, Middling, Wholly favourable, which rank in their order) and the app's band text (gradeBandsTitle, every
   Grade title here). Under a Grade head (side card, wide table) the word alone, as the app's table; a day's span
   "bands 3–4 of 4" (its words in the title). In the strata's and the Matrix's numeral columns, which have no Grade
   head, the grade's band (R9: "band k of 4", lowest first; a bare "3 of 4" beside a score read as the graha's rank in
   the round-4 blind read): "9.82 band 2 of 4" with the word on the next line (rankBeside), a day's range
   "12.57–16.52" with its word and then "band 3 of 4" (gradeLines); the band in every title and spoken name; the band
   edges are ticks on each stratum's right side (an app convention, UNVERIFIED: the rule line's tag says so). The
   score column's lines stay inside their stratum's row
   (scoreZone, scorePlace): under the numeral, over it where a low score leaves no room under (a Saturn of 6.85 on
   the polar chart's Ṣaḍvarga), else the word over and the rest under; each set's column is proved in every load,
   the sets not shown laid out unseen (scoreAudit).

   Marks: every lord (D2 Parāśara, D30) and dignity arrow sits on one annotation line per stratum, centred 6.2 px above
   the band base inside its own step (every step covers the band's lowest quarter: viśva ≥ 5). A mark that cannot be placed is an
   error, never a silent omission, and T-COUNT expects the engine's number of lords, arrows and outlines.

   Motion (R6 / R12: tokens only, no step over --dur-morph): the scheme switch (Ṣaḍ · Sapta · Daśa · Ṣoḍaśa) is a
   MORPH (--dur-morph, --ease-standard, interruptible): columns present in both orders keep their identity and change
   width, the others shrink to 0 or grow from 0; one scalar curve moves them all, so the strip stays a partition and the
   drawn area is the interpolated score at every frame. Labels ride their columns and fade by fit, an entering one at
   full ink by its target width; the score numerals on screen fade out over the first --dur-quick and the new ones in
   over the last --dur-fast (a value never tweens), so everything lands at full ink inside --dur-morph and nothing
   animates after it. A second key retargets from the frame on screen with the same token curve. Under reduced motion
   the switch lands in one frame. Hover is a REVEAL (the column wash, opacity only). window.__motion.scheme starts it.

   Keyboard (T-A11Y, R2, R13): the drawing is one Tab stop (roving tabindex on its cells: an ARIA grid, one row per
   scored graha); ← → move the column, ↑ ↓ the graha (the row's graha becomes the focus object), Home / End, Ctrl+Home /
   Ctrl+End, PageUp / PageDown; Enter opens the cell's varga chart enlarged (a dialog, as the Grid's header does; [ ]
   or its buttons step in place, focus staying put, each step announced in the dialog's own live region; Esc closes);
   Space selects. The cursor's outline shows only once the user has moved or picked it (or it has keyboard focus): the
   default focus is no finding. G Grid · M Matrix · ⇧S Strata, focus moving into the view shown; s cycles the chart style (North · South · East:
   the Grid's and the dialog's charts; ?style=). With a focus that is not a scored graha the stop stands on the
   nearest stratum and the first arrow key lands there.
   Pointer targets ≥ 24 px (I6): a ½-weight column is narrower than 24 px, so the cells of a stratum interlock: each
   narrow column owns a 24 px tab in one half of the stratum (alternating halves along a run of narrow columns) and
   gives its neighbours its edges in the other half, so every cell holds a 24 × 24 square and the stratum is tiled.
   The node rows (not scored) are drawing only; their signs are in the Matrix and the spoken list.

   Views: only the shown view is laid out, drawn and audited, except the Strata beside the Grid (same canvas geometry:
   drawn unseen, so the switch is instant); in the Matrix view the others are display none and drawn on show.

   Kit extensions kept in this file (the kit is shared and not edited): a registered polyline (skyline), a registered
   multi-segment glyph (dignity arrow), a 1-D label packer, the Strata segment icon, the side card, a geometry audit
   (the T1-04 tests), a cell-level T-EQ, the enlarged-varga dialog, the unknown-time chart frame (chart.js on a derived
   object, its packing report read back), a rule-line fit that keeps the source, and a clip / no-touch audit for this
   page's HTML companions. Fail closed: ?fault=weights (D9 weight + ½), ?fault=points (Ju Σ points + 0.05), ?fault=area (Ju D9
   step drawn 1 px tall) each fail one rule-line check and withhold the strata.
   ============================================================================================= */
(function () {
'use strict';
const { J, K } = window;
const { r3, qs } = K.util;
const ST = K.state; const c = ST.c; const RC = ST.raw(c); const D = ST.page('strata');
const UNK = !ST.timeKnown;
if (D.state !== ST.key || D.timeKnown !== ST.timeKnown) window.__errors.push(`strata: the page data is for state ${D.state}, the page is in state ${ST.key} (run tools/gen_04-varga-strata.py --state ${ST.key})`);
const ENG = RC.vargas.vimshopaka; const VS = RC.settings.vargas; const EN = D.engine;
const IND = new Set(RC.indeterminate || []);
const LB = K.label;
const { esc, sa, deva, SIGNS, GR, PLANETS, VARGA, SHODASHA, truncFixed } = J;
const ID = 'strata'; const MKEY = `${ID}:morph`;
// the Strata segment's icon: a skyline on its baseline (16 px grid, 1.5 stroke like the prototype's icons)
J.IC.strata = 'M2 13.25h12M3 13.25V8h3.25V3.75h3.5v6h3.25v3.5';

/* ---------------------------------------------------------------------------------------------
   Schemes, engine order, formats, engine marks
   --------------------------------------------------------------------------------------------- */
const SCHEMES = { shadvarga: ['Ṣaḍ', 'Ṣaḍvarga', 'षड्वर्ग'], saptavarga: ['Sapta', 'Saptavarga', 'सप्तवर्ग'], dasavarga: ['Daśa', 'Daśavarga', 'दशवर्ग'], shodasavarga: ['Ṣoḍaśa', 'Ṣoḍaśavarga', 'षोडशवर्ग'] };
const SCH = Object.keys(SCHEMES);
const ALIAS = { shad: 'shadvarga', sapta: 'saptavarga', dasa: 'dasavarga', shodasa: 'shodasavarga' };
const schemeParam = (k) => { const v = qs.get(k); return SCH.includes(v) ? v : ALIAS[v] || null; };
/** Grade words for the engine's bphs4 keys, the app's own (src/renderer/src/model/vargaView.ts GRADE_WORDS; BPHS
    7.26–27): the third grade (10 to 15) is "Middling", the verse's sense (R. Santhanam's "mediocre" in its older
    meaning, "of middle quality"), so the four words rank in their order. */
const GRADE = { notAuspicious: 'Not auspicious', someGood: 'Some good effects', mediocre: 'Middling', whollyFavourable: 'Wholly favourable' };
const gradeWord = (g) => GRADE[g] || 'Not graded';
/** Grade bands as the engine draws them (vimshopakaGrade scanned by the generator): the edges carry the ticks. */
const GB = EN.gradeBands; const EDGES = GB.edges.map((e) => e.x);
const nf = (x) => String(+x.toFixed(3));
/** Band k's range (titles, spoken), with the edge side the engine puts it on, in the app's words (vargaView.ts
    gradeBandsTitle): "under 5", "5 to under 10", "10 to 15", "over 15". */
function bandRange(k) { const lo = GB.edges[k - 1], hi = GB.edges[k];
  const long = !lo ? `${hi.upperIncl ? 'under' : 'up to'} ${nf(hi.x)}` : !hi ? `${lo.upperIncl ? `${nf(lo.x)} and over` : `over ${nf(lo.x)}`}` : `${lo.upperIncl ? '' : 'over '}${nf(lo.x)} to ${hi.upperIncl ? 'under ' : ''}${nf(hi.x)}`;
  return { long }; }
const bandOf = (grade) => GB.bands.findIndex((b) => b.grade === grade);
const NB = GB.bands.length;
const rankOf = (grade) => bandOf(grade) + 1;
/** The grade's band, counted lowest first (R9: "band k of 4"; the band edges are the ticks on each stratum's right). */
const rankText = (grade) => `band ${rankOf(grade)} of ${NB}`;
/** A list of grades (lowest first; one unless the birth time is unknown): "band 2 of 4" or "bands 2 to 3 of 4". */
const rankSpan = (gs) => { const a = rankOf(gs[0]), b = rankOf(gs[gs.length - 1]); return a === b ? `band ${a} of ${NB}` : `bands ${a} to ${b} of ${NB}`; };
/** The grade under a Grade head (the side card, the wide table): the app's Viṃśopaka table writes the word alone
    (vargaView.ts gradeText; its head's title lists the bands lowest first, gradeBandsTitle), and so does this one; a
    day's span of grades (unknown time) "bands 3–4 of 4", its words in the title. The numeral columns (the strata's and
    the Matrix's), which have no Grade head, carry the band beside the numeral (R9, rankBeside) and the word on its own
    line (gradeLines); the same lines for a time-known chart and an unknown one alike. */
const spanLabel = (gs) => `bands ${rankOf(gs[0])}–${rankOf(gs[gs.length - 1])} of ${NB}`;
const gradeLabel = (gs) => (gs.length === 1 ? gradeWord(gs[0]) : spanLabel(gs));
const gradeWords = (gs) => gs.map(gradeWord).join(' or ');
const EDGE_CONV = `edges at ${EDGES.map(nf).join(', ')}: app convention, UNVERIFIED (vargas §7.3)`;
/** The bands in words, exactly as the app's Grade column title (vargaView.ts gradeBandsTitle, bphs4). */
const BAND_TEXT = `Grades of BPHS 7.26–27, lowest first: ${GB.bands.map((b, k) => `${gradeWord(b.grade)} ${bandRange(k).long}`).join(' · ')}`;
const bandText = () => BAND_TEXT;
/** Saptavarga weight tables (vargas §7.1): the tag names the one in force, from the setting, in the app's words. */
const SAPTA = { santhanamTable: ['Santhanam’s weights · disputed', 'unv', 'Santhanam’s printed table (DISPUTED: the verse names no varga per weight)', 'by Santhanam’s printed table (DISPUTED, vargas §7.1)'],
  chapter6Order: ['BPHS ch. 6 order weights', 'unv', 'the vargas in BPHS ch. 6 order (UNVERIFIED)', 'in BPHS ch. 6 order (UNVERIFIED, vargas §7.1)'] };
/** Where each scheme's weights come from (vargas §7.1). */
function weightSource(sc) {
  if (sc === 'saptavarga') { const s = SAPTA[VS.vimshopaka.saptavargaWeights]; return `numbers of BPHS 7.18–19, assigned to vargas ${s ? s[3] : 'by an unknown table (vargas §7.1)'}`; }
  return `BPHS ${{ shadvarga: '7.17', dasavarga: '7.20', shodasavarga: '7.21–25' }[sc]} (vargas §7.1)`;
}
/** What ↑ / ↓ do to the score under the dignity mode in force (vargas §7.2). */
const MODE = VS.vimshopaka.dignityMode;
const arrowScoring = () => (MODE === 'ownOrRelationship' ? 'shown, not scored' : MODE === 'exaltMtOwnFull' ? 'exaltation 20, debilitation 0' : `scored by ${MODE}`);
/** The engine's column order per scheme (`contributions` order; the order never depends on the birth time). */
const ORDER = {}; for (const sc of SCH) { const first = PLANETS.find((p) => ENG[sc][p]); ORDER[sc] = ENG[sc][first].contributions.map((x) => x.varga); }
const STRATA = (sc) => PLANETS.filter((p) => ENG[sc][p]);   // scored grahas (Su … Sa; the nodes only under includeNodes)
const GLYPH = (sc) => PLANETS.filter((p) => !ENG[sc][p]);   // unscored: 18 px glyph rows (sign abbreviations only)
const engW = (sc, v) => { const x = ENG[sc][STRATA(sc)[0]].contributions.find((q) => q.varga === v); return x ? x.weight : null; };
/** Weight as the texts state it (BPHS 7.21–25: "Rasi 3½ … the rest each a half"). */
function wFrac(w) { const i = Math.floor(w + 1e-9), f = w - i; if (Math.abs(f) < 1e-9) return String(i); if (Math.abs(f - 0.5) < 1e-9) return `${i || ''}½`; return String(w); }
/** The app's formats (vargaView.ts / Vargas.tsx): scores truncated to 2 decimals, points to 3; never rounded up. */
const fScore = (x) => truncFixed(x, 2);
const fPts = (x) => truncFixed(x, 3);
const method = (v) => (RC.vargas.charts[v] ? RC.vargas.charts[v].method : 'parashara');
/** D2 under Parāśara and D30 read their dignity by lord (INSTRUMENTS T1-04): the column shows VargaPosition.lord. */
const lordCol = (v) => (v === 'D2' && method('D2') === 'parashara') || v === 'D30';
const REL = { own: 'own sign', greatFriend: 'great friend', friend: 'friend', neutral: 'neutral', enemy: 'enemy', greatEnemy: 'great enemy' };
/** The viśva of each relation (the engine's VISHWA_POINTS as the generator emits and checks them; never typed here). */
const VT = D.vishwaTable;
const MK = EN.markers;   // the display markers in force (DEFAULT_DISPLAY_SETTINGS.markers: arrows on, node dignity off)

/* ---------------------------------------------------------------------------------------------
   Cells over the birth day. A known time: one record per graha × varga. An unknown time: a cell the birth time
   decides is "open" (the generator's day walk, checked equal to the engine's indeterminate keys): its candidates in
   day order with the share of the day each holds. A fact that is the same for every candidate is still a fact;
   `undefined` marks one that varies (never the noon working value).
   --------------------------------------------------------------------------------------------- */
const arrowOf = (d) => (d === 'exalted' ? 'up' : d === 'debilitated' ? 'down' : '');
const one = (xs) => { const u = [...new Set(xs)]; return u.length === 1 ? u[0] : undefined; };
const CELL = {};
function cellOf(p, v) {
  const k = `${p}|${v}`; if (CELL[k]) return CELL[k]; const r = D.cells[p][v];
  const cs = r.open ? r.cands : [r]; const sigs = r.open ? r.signs : [r.sign];
  const o = { open: !!r.open, signVaries: !!(r.open && r.signVaries), signs: sigs, sign: sigs.length === 1 ? sigs[0] : null, key: sigs.join('|'),
    vmin: r.open ? (r.vishwaMin ?? null) : (r.vishwa ?? null), vmax: r.open ? (r.vishwaMax ?? null) : (r.vishwa ?? null),
    lord: one(cs.map((x) => x.lord || null)), same: one(cs.map((x) => !!x.same)), rel: one(cs.map((x) => x.relation)), display: one(cs.map((x) => x.display)),
    signLord: one(cs.map((x) => x.signLord)), arrow: MK.exaltDebil ? one(cs.map((x) => arrowOf(x.display))) : '', cands: cs };
  o.vVaries = o.vmin !== o.vmax;
  return (CELL[k] = o);
}
const rng = (x) => (typeof x === 'number' ? { min: x, max: x } : x);
const isR = (r) => r.max - r.min > 1e-12;
const ptsOf = (sc, p, v) => rng(D.points[sc][p][v]);
const scoreOf = (sc, p) => rng(D.score[sc][p]);
/** The grades over the day (lowest first): the engine's, at every interval of the birth day when the time is unknown. */
const gradesOf = (sc, p) => (UNK ? D.grades[sc][p] : [ENG[sc][p].grade]);
/** Whether a single grade's band (R9, "band 3 of 4") sits beside the score's numeral, in the strata and the Matrix
    alike: where the numeral, the 3 px gap and the band fit both columns (the strata's 96 px score column; the
    Matrix's 106 px column less its 6 px edge, its numeral 400 12 px): every single score ("17.70 band 4 of 4"); a
    day's range ("12.57–16.52") has no room for it, and its band takes a line of its own (gradeLines). */
const MTX_COL = 106; const MTX_VS = MTX_COL - 6;
function rankBeside(sc, p) { const gs = gradesOf(sc, p); if (gs.length !== 1) return false; const t = fR(scoreOf(sc, p), fScore); const rk = rankText(gs[0]);
  return J.tw(t, F.sc) + G.rkGap + J.tw(rk, F.gr) <= G.scoreW && twS(t, '400 12px Inter') + G.rkGap + J.tw(rk, '400 10px Inter') <= MTX_VS; }
/** The lines a score's numeral carries after it (the strata's and the Matrix's numeral columns alike): a single
    grade with its band beside the numeral, the word; a day's span of grades, "bands 3–4 of 4" (the words in its
    title); a single grade over a day's range, the word and then "band 3 of 4". */
function gradeLines(sc, p) { const gs = gradesOf(sc, p); if (gs.length > 1) return [gradeLabel(gs)]; return rankBeside(sc, p) ? [gradeWord(gs[0])] : [gradeWord(gs[0]), rankText(gs[0])]; }
const fR = (r, f) => (isR(r) ? `${f(r.min)}–${f(r.max)}` : f(r.min));
const kR = (r) => (isR(r) ? `${r.min}..${r.max}` : String(r.min));
const fV = (cl) => (cl.vmin === null ? '' : cl.vVaries ? `${cl.vmin}–${cl.vmax}` : String(cl.vmin));
const pct = (f) => (f < 0.005 ? 'under 1%' : `${Math.round(f * 100)}%`);
/** What an open cell takes during the birth day, in day order, each with its share of the day. */
function varyText(cl) {
  return cl.cands.map((x) => { const b = [];
    if (cl.signVaries) b.push(SIGNS[x.sign].iast);
    if (cl.lord === undefined && x.lord) b.push(`lord ${GR[x.lord].en}`);
    if (cl.rel === undefined || cl.vVaries) b.push(`${REL[x.relation] || x.relation}${x.vishwa !== undefined ? ` (viśva ${x.vishwa})` : ''}`);
    if (cl.arrow === undefined && arrowOf(x.display)) b.push(x.display);
    return `${b.join(', ')} for ${pct(x.dayFrac)} of the day`; }).join('; ');
}
const signWords = (cl) => (cl.signVaries ? `${cl.signs.map((s) => SIGNS[s].iast).join(' or ')} (varies with birth time)` : SIGNS[cl.sign].iast);
/** The label forms of a cell, longest first: its sign; an open sign's candidates by one rule in every view (the
    strata, the Grid's lists and the dialog, the side card's and the inspector's tables): a run of three or more
    consecutive signs as "Sc→Pi" (zodiacal order, every sign between), any other set as "Sc/Sg"; then their number in
    words ("4 signs", "any sign"), which no reader takes for a sign. The drawing shows the first that fits; where none
    fits, the label rule (T1-04) holds: the sign is in the cell's title and the Matrix, and an open cell keeps its dotted
    underline (the "varies" mark) alone. lab: the script's abbreviation (K.label in the strata and tables; the Grid's
    charts are Latin). */
const countWords = (cl) => (cl.signs.length >= 12 ? 'any sign' : `${cl.signs.length} signs`);
const isRun = (cl) => cl.signs.length >= 3 && cl.signs.every((s, i) => !i || s === (cl.signs[i - 1] + 1) % 12);
function formsOf(cl, lab) {
  if (!cl.signVaries) return [lab(cl.sign)];
  // every sign a candidate: "any sign" (a run's endpoints would be arbitrary and read like a move between two signs)
  if (cl.signs.length >= 12) return [countWords(cl)];
  const ab = cl.signs.map(lab); return [isRun(cl) ? `${ab[0]}→${ab[ab.length - 1]}` : ab.join('/'), countWords(cl)];
}
const labelForms = (cl) => formsOf(cl, (s) => LB.sign(s));
const DEVA = /[\u0900-\u097F]/;
const langOf = (t) => (DEVA.test(t) ? LB.lang : undefined);
/** The strata's arrow, from the oracle's dignity words: '' none, 'up' / 'down', undefined when it varies. */
const oArrow = (p, v) => cellOf(p, v).arrow;
/** The Matrix's arrow, as the app draws it from the engine (vargaView.ts vargaArrow): D1 from DignityResult.dignity,
    every other varga from VargaPosition.dignity's inExaltSign / inDebilSign; nodes only under markers.nodesDignity.
    Unknown time: the engine's records over the day (undefined when they differ). */
function engArrow(p, v) {
  if (p === 'As' || !MK.exaltDebil || ((p === 'Ra' || p === 'Ke') && !MK.nodesDignity)) return '';
  // D1: DignityResult.dignity in every state (an unknown time: the engine's record over the day, the generator's walk)
  const d1 = (d) => (d === 'exalted' ? 'up' : d === 'debilitated' ? 'down' : '');
  if (v === 'D1') return UNK ? one(EN.d1Dignity[p].map(d1)) : d1(RC.dignity.dignity[p]);
  const d = EN.dignity[p] && EN.dignity[p][v]; if (!d) return '';
  const recs = d.open ? d.cands : [d]; return one(recs.map((x) => (x.exalt ? 'up' : x.debil ? 'down' : '')));
}
/** The engine's relation word (VargaPosition.dignity: inOwnSign, else the compound relation); undefined if it varies. */
const engRel = (p, v) => { const d = EN.dignity[p] && EN.dignity[p][v]; if (!d) return ''; const recs = d.open ? d.cands : [d];
  if (recs.some((x) => typeof x.own !== 'boolean')) throw new Error(`strata: engine dignity of ${p} ${v} has no inOwnSign (regenerate the data)`);
  return one(recs.map((x) => (x.own ? REL.own : REL[x.compound] || ''))); };
/** Engine varga signs (J.vargaPos on the engine object; the As row only with a known time) and "same sign as D1" as the
    app's Matrix computes it (vargaView.ts matrixRows). Unknown time: a cell the engine lists as open has no one sign. */
const VP = Object.fromEntries(SHODASHA.map((v) => [v, J.vargaPos(RC, v)]));
const engOpen = (p, v) => IND.has(`vargas.${v}.${p}`);
const engSame = (p, v) => { if (v === 'D1') return false; if (UNK && (engOpen(p, v) || engOpen(p, 'D1'))) { const cl = cellOf(p, v); return cl.same; } return VP[v][p].sign === VP.D1[p].sign; };
/** Vargottama as the records state it, for the charts of the setting (vargas.vargottama.charts; vargas §6): the
    engine's for the Matrix, the oracle's for the strata (checked equal by the generator); undefined if it varies. */
const VG_CHARTS = VS.vargottama.charts;
const engVg = (p, v) => (!VG_CHARTS.includes(v) ? false : IND.has(`vargas.vargottama.${v}.${p}`) ? undefined : !!(RC.vargas.vargottama[v] && RC.vargas.vargottama[v][p]));
const oraVg = (p, v) => { if (!VG_CHARTS.includes(v) || !D.vargottama[v]) return false; const x = D.vargottama[v][p]; return typeof x === 'object' && x ? undefined : !!x; };
/** The outline's name in a title: vargottama where the records say so; elsewhere "same sign as D1", which beyond the
    vargottama charts is a modern usage (vargas §6). */
const sameNote = (vg, v) => (vg ? 'same sign as D1 (vargottama)' : VG_CHARTS.includes(v) ? 'same sign as D1' : 'same sign as D1 (beyond the vargottama charts a modern usage, UNVERIFIED as classical: vargas §6)');

/* ---------------------------------------------------------------------------------------------
   State (page-local; the focus object is on K.bus)
   --------------------------------------------------------------------------------------------- */
const VIEWS = ['grid', 'matrix', 'strata'];
const BARE = qs.get('bare') === '1';
const STYLES = [['north', 'North'], ['south', 'South'], ['east', 'East']];
const st = { sc: schemeParam('vim') || 'shodasavarga', view: BARE ? 'strata' : VIEWS.includes(qs.get('view')) ? qs.get('view') : 'grid', col: 'D9', hov: null, style: STYLES.some(([v]) => v === qs.get('style')) ? qs.get('style') : 'north',
  disp: null, dispScore: null, numSc: null, numT0: 0, numA0: 1, lastP: null, numA: 1, keyOff: null, alphas: null, S: null, ptr: null, perfDir: 1, perfRow: 1, perfMorph: false, refocus: false, booted: false, usel: false };
/** The cursor's outline (and its key's accent) marks a cell the user chose: not drawn for the default focus and column
    at load (it would read as the instrument's finding), shown from the first user selection or keyboard focus on. */
function userSel() { if (st.usel) return; st.usel = true; const svg = svgOf(); if (svg) svg.classList.add('usel'); for (const t of document.querySelectorAll('table.mtx')) t.classList.add('usel'); }
K.bus.state.focus = { kind: 'graha', id: 'Ju' };
const focusId = () => { const f = K.bus.state.focus; return f && f.kind === 'graha' ? f.id : null; };

/* ---------------------------------------------------------------------------------------------
   Geometry (INSTRUMENTS T1-04): row keys 64 (keys and names inset 8, as the Matrix's selected row) · axis 20 · strip S ·
   12 · score 96; keys 24 (centre 12), leaders (a fallback: with a 4 px key gap no scheme needs one), then per graha a
   14 px label band, a 52 px stratum (2.6 px a viśva point) and a 6 px gap (pitch 72); glyph rows 18; the weights row
   16; the key row 15 (607 px in all). Marks centre 6.2 px above the band base (a 10 px text's box then ends inside the base: 1x and 2x). Where the card body is shorter (the
   polar and unknown states carry the warning banners under the header) the furniture gives way first, never the
   scale: the leader band (36 → 28), the gaps (6 → 4.5), the header and the node rows, then h down to hMin (every
   lord and arrow still inside its own step). Below that (a short window: 1440 × 820, 1280 × 760) the drawing keeps
   hMin and the card body scrolls, never squeezed, as the Grid scrolls (the keyboard's cell is scrolled into view).
   A sign label's em centre is yL + 3.4; a same-sign outline holds its whole em box and keeps ≥ 1 px of white to the
   ink on every side (audited from the canvas ink box). A glyph row (18) centres its outline: label centre y + 8.38.
   --------------------------------------------------------------------------------------------- */
const G = { keyW: 64, keyX: 8, axW: 20, gapS: 12, scoreW: 96, keyY: 7, wY: 20, fan0: 28, fan1: 32, top0: 36, labH: 14, h: 52, gap: 6, pitch: 72, glyphH: 18, legH: 15, legGap: 8, legGapMin: 3, lift: 0, legGapNow: 8, pad: 2, markC: 6.2, keyGap: 4, tick: 5,
  fitRamp: 2, enterRamp: 8, labC: 3.4, boxT: -6.45, boxB: 7.4, inkPad: 1.75, advPad: 0.8, boxRx: 2, glyphC: 8.48, uY: 7.1, hit: 24, grOff: 7.6, lvlEnd: 2, lvlClear: 1.5, legX: 8, rkGap: 3, clr: 4 };
const F = { key: '600 10px Inter', sg: '500 10px Inter', lord: '600 10px Inter', g: '600 12px Inter', gn: '400 10px Inter', ax: '400 10px Inter', sc: '600 12px Inter', gr: '400 10px Inter', bd: '400 10px Inter', w: '500 10px Inter', wk: '400 10px Inter', hd: '500 10px Inter', lg: '400 10px Inter' };
const keyC = (cy) => cy - (0.969 - 0.242) / 2 * (12 - 10);
/** The step edge's and the level line's stroke widths as the page's CSS sets them (--st-e-w, --st-l-w on the mount:
    1.5 and 1, the edge 2 under Increase Contrast). */
function strokeW() { const el = document.querySelector(`[data-mount="${ID}"]`) || document.documentElement; const cs = getComputedStyle(el);
  const e = parseFloat(cs.getPropertyValue('--st-e-w')), l = parseFloat(cs.getPropertyValue('--st-l-w'));
  if (!(e > 0) || !(l > 0)) window.__errors.push('strata: the stroke widths --st-e-w / --st-l-w are not set'); return [e || 1.5, l || 1]; }
/** A step top and a level line read as one doubled rule when the clear gap between their strokes is under 1.5 px:
    |Δy| − edge/2 − level/2 < 1.5 (Δy < 2.75 px; 3 px under Increase Contrast). Then the top is not stroked (its fill
    still ends there) and the level line alone marks it; the geometry audit holds the same rule from the drawn widths. */
const nearLevel = (dy, eW, lW) => Math.abs(dy) - eW / 2 - lW / 2 < G.lvlClear - 1e-9;   // a 12 px row key on the baseline of 10 px labels centred at cy
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const snap = (v) => Math.round(v * 2) / 2;   // the 2x device grid
/** The card's designed width (I1): the strip at its 1280 width (S = 714, every label fits) and its furniture. */
const MIN_S = 714; const CARD_MIN = MIN_S + G.keyW + G.axW + G.gapS + G.scoreW + 32;
/** A 10 px text's box as Chromium lays it out, about its em centre: [base − 10, base + 2] at 1x, [base − 9.5,
    base + 2.5] at 2x (the metrics round to the device pixel); a mark must sit inside its step on both. */
const EM_UP = 10 - 3.635, EM_DN = 2.5 + 3.635;
/** A Latin same-sign outline about the label's em centre (its em box at 1x and 2x and 1 px of white). */
const BOX_T = G.boxT, BOX_B = G.boxB;
/** The lowest stratum height at which every mark the scheme draws sits inside its own floor step (a lord centred
    6.2 px above the base, its box as laid out at 1x and 2x; an arrow, 10 px tall from 1.5 below that centre), and
    never under 2.2 px a viśva point. */
/** How far a lord's box reaches below its em centre: the Latin box at 2x (EM_DN), or under ?labels=hi the Devanagari
    abbreviations' boxes as the kit lays them out (सू's ū-mātrā reaches 6.41 px); the lords then centre that far plus
    0.05 above the base (6.2 for Latin, 6.5 for Devanagari), so no lord touches the base or leaves its step. */
let OUTL = null;
function outlEnv() { if (!OUTL) { let t = BOX_T, b = BOX_B; for (let k = 0; k < 12; k++) { const [, , asc, dsc] = inkX(LB.sign(k)); t = Math.min(t, 3.635 - asc - G.inkPad - 0.01); b = Math.max(b, 3.635 + dsc + G.inkPad + 0.01); } OUTL = [t, b]; } return OUTL; }
let MARK_DN = null;
function markDn() { if (MARK_DN === null) { const S = new K.Scene(ID, 10, 10); MARK_DN = Math.max(EM_DN, ...PLANETS.map((p) => S.text('text', 0, 0, [[LB.graha(p), F.lord]], 'm', { vc: true }).box[3])); } return MARK_DN; }
function hMin(sc) {
  G.markC = Math.max(6.2, Math.ceil((markDn() + 0.05) * 10) / 10);
  let m = 44;
  for (const p of STRATA(sc)) for (const v of ORDER[sc]) { const cl = cellOf(p, v); if (!cl.vmin) continue;
    if (lordCol(v) && cl.lord && cl.arrow !== undefined) m = Math.max(m, ((G.markC + EM_UP + 0.05) * 20) / cl.vmin);
    if (cl.arrow && (!lordCol(v) || cl.lord)) m = Math.max(m, ((G.markC + 5 + 0.05) * 20) / cl.vmin); }
  return Math.ceil(m * 2) / 2;
}
/** The vertical layout for a card body H px tall. The header is two rows, as the Matrix's column heads: each varga's
    key and, under it, its weight (so width = weight is read first), then a 4 px band for a key's leader (a key pushed
    off its column; no scheme needs one: audited). The furniture gives way first, never the scale: the leader band
    (36 → 32 → 31), the gaps (6 → 4.5; a label then centres between the previous base and its stratum's top, ≥ 1 px clear of
    a skyline edge, 1.5 px wide, on either), the node rows (18 → 16), the legend row (15 → 13); then the scale, down
    to hMin. At hMin two pieces of furniture are left to give, in turn, before the body scrolls: the node rows' lead
    (their labels rise to the clearance every stratum's labels keep under the base above) and then the key's gap
    (8 → 3; the banner states at 900 px: the key 4.4 px clear of the Ke row's text, its outline sample inside the
    drawing). Every row is always drawn (the Rāhu and Ketu sign rows too); below that the body scrolls, the
    drawing never squeezed. */
const LAYOUTS = [[36, 6, 18, 15], [32, 6, 18, 15], [31, 4.5, 18, 15], [31, 4.5, 16, 15], [31, 4.5, 16, 13]];
function vLayout(H, lead) {
  const nR = STRATA(st.sc).length, nG = GLYPH(st.sc).length; const hm = hMin(st.sc);
  // a key pushed off its column (a narrow window) keeps the leader band: then only the other furniture gives way
  // the gap never closes past what the script's outline needs: 2¼ px either side of it to the base above and the top
  // (or a skyline edge) below (Latin 4.35 ≤ 4.5; Devanagari, whose outline is taller, 5.75). A wider gap raises a
  // label in its band, so the header grows by as much (the first row's key stays clear of the weights)
  [G.boxT, G.boxB] = outlEnv(); const gMin = Math.ceil((G.boxB - G.boxT + 4.5 - G.labH) * 4) / 4;
  const LAYS = (lead ? LAYOUTS.map((c) => [36, ...c.slice(1)]) : LAYOUTS).map(([t, gp, gh, lg]) => [t + Math.max(0, gMin - gp), Math.max(gp, gMin), gh, lg]);
  const fixed = ([t, gp, gh, lg]) => t + nR * (G.labH + gp) + nG * gh + G.legGap + lg;   // the key keeps 8 px clear of the last row
  // the node rows' lead: their labels' outline from the base above, down to what a stratum's labels keep (glyphC − labC)
  const liftOf = ([, gp, gh]) => { const mid = (G.boxB + G.boxT) / 2; const lc = gp >= 6 && !LB.hi ? 3.4 : (G.labH - gp) / 2 - mid; return Math.max(0, gh / 2 - mid - lc); };
  const tryAt = (cfg, shrink) => { const f = fixed(cfg); let h = 52, lift = 0, lgp = G.legGap;
    if (f + nR * 52 > H) { if (!shrink) return null; h = Math.min(52, Math.floor(((H - f) / nR) * 2) / 2);
      if (h < hm) { h = hm; let over = f + nR * hm - H; lift = Math.min(liftOf(cfg), over); over -= lift;
        if (over > G.legGap - G.legGapMin + 1e-9) return null; lgp = G.legGap - over; } }
    return { top0: cfg[0], gap: cfg[1], glyphH: cfg[2], legH: cfg[3], h, lift, liftMax: liftOf(cfg), legGap: lgp }; };
  const last = LAYS[LAYS.length - 1];
  let L = null;
  for (const cfg of LAYS) if ((L = tryAt(cfg, false))) break;
  if (!L) L = tryAt(last, true);
  if (!L) L = { top0: last[0], gap: last[1], glyphH: last[2], legH: last[3], h: hm, lift: 0, liftMax: liftOf(last), legGap: G.legGap, short: true, need: Math.ceil(fixed(last) + nR * hm) };   // scrolling: the furniture whole again
  G.lift = L.lift; G.liftMax = L.liftMax; G.legGapNow = L.legGap; G.top0 = L.top0; G.h = L.h; G.gap = L.gap; G.glyphH = L.glyphH; G.legH = L.legH; G.pitch = G.labH + L.h + L.gap; G.fan1 = L.top0 - 4;
  // the keys centre 6.5 px down (their box top 0.1 px clear of the drawing's top at 1x); the weights 13.5 px under them,
  // their boxes 1.5 px apart at 1x and 2x (the kit's overlap test grows each by 0.5); without the leader band the
  // weights rise ¼ px more, 1 px clear of the first row's 12 px key
  G.keyY = 6.5; G.wY = L.top0 < 36 ? 19.75 : 20;
  // every row centres the outline envelope of the script's twelve sign abbreviations (Latin: the em box; Devanagari:
  // its ink rises and falls past it), never only the Latin one
  G.glyphC = L.glyphH / 2 - (G.boxB + G.boxT) / 2;
  G.labC = L.gap >= 6 && !LB.hi ? 3.4 : (G.labH - L.gap) / 2 - (G.boxB + G.boxT) / 2; return L;
}
/** The body is measured after the scroll mode is set (a classic scrollbar's gutter takes width): whether the body
    scrolls depends on its height and the scheme only, so a re-measure never flips it (no resize loop). */
function geometry(el) {
  const x0 = G.keyW + G.axW; const at = (W) => ({ W, x0, S: W - x0 - G.gapS - G.scoreW, x1: W - G.gapS - G.scoreW, xs: W - G.scoreW });
  const was = el.classList.contains('vscroll'); let W = Math.floor(el.clientWidth + (was ? el.offsetWidth - el.clientWidth : 0));
  let H = Math.floor(el.clientHeight); let L = vLayout(H, leads(at(W))); const scroll = !!L.short;
  if (scroll !== was) el.classList.toggle('vscroll', scroll);
  if (scroll) { W = Math.floor(el.clientWidth); const lead = leads(at(W)); H = vLayout(H, lead).need; L = vLayout(H, lead); }
  return { ...at(W), H, short: !!L.short, scroll, need: L.need }; }
/** Whether the scheme's keys, packed at this width, push one off its column (it then needs the leader band). */
const LEADS = new Map();
function leads(g) { const k = `${st.sc}|${g.W}`; if (!LEADS.has(k)) LEADS.set(k, packKeys(new K.Scene(ID, g.W, 10), layout(g, coldCols(st.sc)), g).some((q) => q.moved)); return LEADS.get(k); }
/** In a scrolling body the keyboard's cell is kept in view (6 px for its ring): the body scrolls just enough. */
function reveal(node) { const el = body(); if (!node || !el || !el.classList.contains('vscroll')) return; const a = el.getBoundingClientRect(), b = node.getBoundingClientRect();
  if (b.top < a.top + 6) el.scrollTop -= a.top + 6 - b.top; else if (b.bottom > a.bottom - 6) el.scrollTop += b.bottom - (a.bottom - 6); }
/** Column x positions from the weights (exact: weights are multiples of ½). */
function layout(g, cols) { let acc = 0; return cols.map((col) => { const xa = g.x0 + (g.S * acc) / 20; acc += col.wt; const xb = g.x0 + (g.S * acc) / 20; return { ...col, xa, xb, cx: (xa + xb) / 2, w: xb - xa }; }); }
/** The cold column set: each column an entity (id = varga; a MORPH keeps an entity's id while it is on screen). */
const coldCols = (sc) => ORDER[sc].map((v) => ({ v, id: v, wt: D.weights[sc][v], w0: D.weights[sc][v], wB: D.weights[sc][v], wtxt: wFrac(D.weights[sc][v]), a: 1, a0: 1, kind: 'stay' }));
/** A column-bound label in a MORPH frame: full ink while its column holds it, fading out only once the column is
    narrower than it needs; gone 2 px later. */
const fitA = (w, need) => clamp01(1 + (w - need) / G.fitRamp);
/** An entering column's label: appears once its column holds it, full ink 8 px later, and at full ink by the time its
    column reaches its target width wt (so every label lands at full ink inside the MORPH, R6). */
const enterA = (w, need, wt = Infinity) => clamp01((w - need) / Math.max(1e-6, Math.min(G.enterRamp, wt - need)));

/* ---------------------------------------------------------------------------------------------
   MORPH between column sets. Columns are matched by varga along the longest common subsequence of the two orders,
   so a column keeps its identity wherever the orders agree; one whose place differs (Sapta's D7 is last in
   Santhanam's table, fourth in the Daśavarga) leaves where it was and enters where it goes, so the strip stays a
   partition and the drawn area is the interpolated score at every frame. Widths interpolate; the strip sums to 20.
   --------------------------------------------------------------------------------------------- */
function lcsMerge(a, b) {
  const n = a.length, m = b.length; const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i].v === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i].v === b[j]) { out.push({ from: a[i], v: b[j], kind: 'stay' }); i++; j++; }
    else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { out.push({ from: a[i], v: a[i].v, kind: 'leave' }); i++; }
    else { out.push({ from: null, v: b[j], kind: 'enter' }); j++; }
  }
  return out;
}
/** Frame e ∈ [0, 1] from a displayed column set (cold or mid-morph) to scheme B. a is the outline's alpha. A varga that
    leaves one place and enters another (Sapta's D7) is two entities: the one entering takes a fresh id (D7′). */
function morphCols(from, B, e) {
  const list = lcsMerge(from, ORDER[B]).filter((m) => !(m.kind === 'leave' && m.from.wt === 0));
  const held = new Set(list.filter((m) => m.from).map((m) => m.from.id));
  return list.map((m) => {
    const wA = m.from ? m.from.wt : 0, wB = m.kind === 'leave' ? 0 : D.weights[B][m.v]; const aA = m.from ? m.from.a : 0;
    let id = m.from ? m.from.id : m.v; while (!m.from && held.has(id)) id += '′'; if (!m.from) held.add(id);
    return { v: m.v, id, kind: m.kind, w0: wA, wB, a0: aA, wt: wA + (wB - wA) * e, wtxt: m.from ? m.from.wtxt : wFrac(wB), a: m.kind === 'leave' ? aA * (1 - e) : aA + (1 - aA) * e }; });
}

/* ---------------------------------------------------------------------------------------------
   Scene helpers the kit does not have (registered, so the crossing audit sees them)
   --------------------------------------------------------------------------------------------- */
function poly(S, layer, pts, cls, attrs = '') {
  const q = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-9);
  const segs = []; for (let i = 1; i < q.length; i++) segs.push([q[i - 1][0], q[i - 1][1], q[i][0], q[i][1]]);
  const k = S._reg(segs, cls); S.add(layer, `<path class="${cls}" data-k="${k}" d="M${q.map((p) => `${r3(p[0])} ${r3(p[1])}`).join('L')}"${attrs}/>`); return k;
}
/** A MORPH frame's skyline (the fill under it is opaque and exact at every frame: the outline only decides what ink
    to put on it). A fading column keeps solid what lies inside the envelope of the riser the cold render will draw
    across its run of fading columns; what sticks out takes the column's alpha. That solidity fades with the column's
    width (1 at ≥ 10 px, 0 under 4 px), so shrinking slivers never draw full-ink teeth; each run of narrow fading
    columns gets the collapsed outline it is heading for, cross-faded in as the run narrows. With every a = 1 this is
    the cold skyline. Returns the drawn segments with their alphas (the frame audit). */
const SOLID = [4, 10];
function skylineFrame(S, cols, top, yB, p) {
  const n = cols.length; const y = cols.map(top); const A = cols.map((col) => clamp01(col.a)); const groups = new Map(); const drawn = [];
  const add = (a, sg) => { const k = r3(Math.min(1, a)); if (k <= 0.001 || Math.hypot(sg[2] - sg[0], sg[3] - sg[1]) < 1e-6) return; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(sg); drawn.push({ a: k, sg }); };
  const steady = (j) => j < 0 || j >= n || A[j] >= 1; const yOf = (j) => (j < 0 || j >= n ? yB : y[j]); const aOf = (j) => (j < 0 || j >= n ? 1 : A[j]);
  const sol = cols.map((col, j) => (steady(j) ? 1 : clamp01((col.w - SOLID[0]) / (SOLID[1] - SOLID[0])))); const sOf = (j) => (j < 0 || j >= n ? 1 : sol[j]);
  const env = (j) => { let L = j - 1; while (!steady(L)) L--; let R = j + 1; while (!steady(R)) R++; return [Math.min(yOf(L), yOf(R)), Math.max(yOf(L), yOf(R))]; };
  const inEnv = (j) => { const [i0, i1] = env(j); return y[j] >= i0 - 1e-9 && y[j] <= i1 + 1e-9; };
  const topA = (j) => (j < 0 || j >= n ? 0 : steady(j) ? 1 : inEnv(j) ? Math.max(A[j], sol[j]) : A[j]);
  const riser = (x, l, r, k) => {
    const yl = yOf(l), yr = yOf(r);
    if (steady(l) && steady(r)) { add(k, [x, yl, x, yr]); return; }
    const [i0, i1] = env(steady(l) ? r : l); const lo = Math.min(yl, yr), hi = Math.max(yl, yr);
    const up = yl < yr ? aOf(l) : aOf(r), down = yl < yr ? aOf(r) : aOf(l);
    const base = steady(l) ? aOf(r) : steady(r) ? aOf(l) : Math.min(aOf(l), aOf(r)); const mid = Math.max(base, Math.min(sOf(l), sOf(r)));
    const parts = [];
    if (lo < i0) parts.push([up, lo, Math.min(hi, i0)]);
    if (Math.min(hi, i1) > Math.max(lo, i0)) parts.push([mid, Math.max(lo, i0), Math.min(hi, i1)]);
    if (hi > i1) parts.push([down, Math.max(lo, i1), hi]);
    for (const [a, ya, yb] of yl <= yr ? parts : parts.reverse().map(([a, ya, yb]) => [a, yb, ya])) add(a * k, [x, ya, x, yb]);
  };
  for (let b = 0; b <= n; b++) { riser(b < n ? cols[b].xa : cols[n - 1].xb, b - 1, b, 1); if (b < n) add(topA(b), [cols[b].xa, y[b], cols[b].xb, y[b]]); }
  for (let j0 = 0; j0 < n; j0++) {
    if (steady(j0) || cols[j0].w >= SOLID[1]) continue; let j1 = j0; while (j1 + 1 < n && !steady(j1 + 1) && cols[j1 + 1].w < SOLID[1]) j1++;
    const wRun = cols[j1].xb - cols[j0].xa; const k = 1 - clamp01((wRun - SOLID[0]) / (SOLID[1] - SOLID[0]));
    const P = j0 - 1, Q = j1 + 1;
    if (k > 0.001) { const xc = (cols[j0].xa + cols[j1].xb) / 2;
      if (P >= 0) add(topA(P) * k, [cols[j0].xa, yOf(P), xc, yOf(P)]);
      riser(xc, P, Q, k);
      if (Q < n) add(topA(Q) * k, [xc, yOf(Q), cols[j1].xb, yOf(Q)]); }
    const runLow = Math.max(yOf(P), yOf(Q));
    for (let j = j0; j <= j1; j++) { const t = Math.min(runLow, Math.max(yOf(j - 1), yOf(j + 1))); if (y[j] <= t + 1e-6 || cols[j].w <= 1e-6) continue;
      const wgt = Math.max(k, 1 - sol[j]);
      if (cols[j].w < SOLID[0] && y[j] > Math.max(yOf(j - 1), yOf(j + 1)) + 0.5 && wgt < 0.999) S.notches++;
      if (wgt > 0.001) S.add('fill', `<path class="st-f st-patch" d="M${r3(cols[j].xa)} ${r3(t)}H${r3(cols[j].xb)}V${r3(y[j])}H${r3(cols[j].xa)}Z"${wgt < 0.999 ? ` style="opacity:${r3(wgt)}"` : ''}/>`); }
    j0 = j1;
  }
  for (const [a, segs] of groups) { const kk = S._reg(segs, 'st-e'); let d = '', end = null;
    for (const q of segs) { if (!end || Math.hypot(q[0] - end[0], q[1] - end[1]) > 1e-6) d += `M${r3(q[0])} ${r3(q[1])}`; d += `L${r3(q[2])} ${r3(q[3])}`; end = [q[2], q[3]]; }
    S.add('ink', `<path class="st-e" data-k="${kk}" data-g="${p}" d="${d}"${a < 1 ? ` style="opacity:${a}"` : ''}/>`); }
  return drawn;
}
/** Full-ink teeth: two vertical skyline segments at full alpha closer than 4 px whose spans overlap (frame audit). */
function needles(drawn) {
  const v = drawn.filter((d) => d.a >= 0.999 && Math.abs(d.sg[0] - d.sg[2]) < 1e-6 && Math.abs(d.sg[1] - d.sg[3]) > 0.5); const out = [];
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) { const a = v[i].sg, b = v[j].sg; const dx = Math.abs(a[0] - b[0]);
    const ov = Math.min(Math.max(a[1], a[3]), Math.max(b[1], b[3])) - Math.max(Math.min(a[1], a[3]), Math.min(b[1], b[3]));
    if (dx >= 0.5 && dx < 4 && ov > 0.5) out.push([r3(a[0]), r3(b[0]), r3(ov)]); }
  return out;
}
/** Dignity arrow (shape only, neutral ink: chart.js arrowGlyph / components.js arrowSvg geometry), box 8 × 10 at (x, y). */
function arrow(S, x, y, dir, attrs, count = true) {
  const P = dir === 'up' ? [[[4, 9], [4, 1.5]], [[1.5, 4], [4, 1.5]], [[4, 1.5], [6.5, 4]]] : [[[4, 1], [4, 8.5]], [[1.5, 6], [4, 8.5]], [[4, 8.5], [6.5, 6]]];
  const segs = P.map(([a, b]) => [x + a[0], y + a[1], x + b[0], y + b[1]]); const k = S._reg(segs, 'st-arw');
  S.add('ink', `<path class="st-arw" data-k="${k}" d="${segs.map((s) => `M${r3(s[0])} ${r3(s[1])}L${r3(s[2])} ${r3(s[3])}`).join('')}"${attrs}/>`);
  S.ink.push([x + 1, y + 0.5, x + 7, y + 9.5]); if (count) S.count('arrows');
}
/** Opacity of what was just drawn (S.L[layer] from index i0): a MORPH frame writes its alpha and records it under the
    label key lk (a retarget starts from what is on screen). The cold render that lands a MORPH draws everything at
    full ink: nothing animates after the landing. */
let ALPHAS = null;
function mark(S, layer, i0, lk, a) {
  if (ALPHAS && lk) ALPHAS.set(lk, Math.max(a, ALPHAS.get(lk) || 0));
  if (a >= 1) return; const style = `opacity:${r3(a)}`;
  const arr = S.L[layer]; for (let i = i0; i < arr.length; i++) arr[i] = arr[i].replace(/<(text|path|rect|line|g) class="([^"]*)"/, (m0, t, c0) => `<${t} class="${c0}" style="${style}"`);
}
const LK = (t, p, id) => `${t}|${p || ''}|${id || ''}`;
/** Header keys over their true column centres; keys that would collide form clusters spread about their columns'
    mean (4 px apart). A key pushed past its column's edge would get an elbow leader (no scheme needs one: audited). */
function packKeys(S, cols, g) {
  const it = cols.map((col) => ({ col, w: S.measure([[col.v, F.key]]).w, x: col.cx }));
  let cl = it.map((k) => ({ ks: [k], c: k.x }));
  const span = (q) => q.ks.reduce((s, k) => s + k.w, 0) + G.keyGap * (q.ks.length - 1);
  const place = (q) => { let x = q.c - span(q) / 2; x = Math.max(g.x0, Math.min(g.x1 - span(q), x)); for (const k of q.ks) { k.x = x + k.w / 2; x += k.w + G.keyGap; } };
  for (let guard = 0; guard < 64; guard++) {
    cl.forEach(place); let merged = false;
    for (let i = 1; i < cl.length; i++) { const a = cl[i - 1], b = cl[i]; const ar = a.ks[a.ks.length - 1], bl = b.ks[0];
      if (bl.x - bl.w / 2 < ar.x + ar.w / 2 + G.keyGap - 1e-9) { const ks = a.ks.concat(b.ks); cl.splice(i - 1, 2, { ks, c: ks.reduce((s, k) => s + k.col.cx, 0) / ks.length }); merged = true; break; } }
    if (!merged) break;
  }
  for (const k of it) k.moved = Math.abs(k.x - k.col.cx) > k.col.w / 2 + 1e-6;
  return it;
}
const keyOffsets = (S, cols, g) => Object.fromEntries(packKeys(S, cols, g).map((k) => [k.col.id, k.x - k.col.cx]));

/* ---------------------------------------------------------------------------------------------
   Pointer targets (I6): interlocking cells. In each half (lane) of a stratum the cells partition the strip: a column
   narrower than 24 px claims a 24 px tab centred on itself in one lane (alternating lanes along a run of narrow
   columns) and keeps the rest of its own width in the other; every other column keeps its own width minus the claims.
   So every cell holds a 24 × 24 square, no two cells overlap and no point of the stratum is outside a cell.
   --------------------------------------------------------------------------------------------- */
function laneCells(cols, g) {
  const n = cols.length; const lane = new Array(n).fill(-1);
  for (let j = 0; j < n; j++) if (cols[j].w < G.hit) lane[j] = j > 0 && lane[j - 1] === 0 ? 1 : 0;
  const claims = [[], []];
  for (let j = 0; j < n; j++) if (lane[j] >= 0) { let a = cols[j].cx - G.hit / 2, b = cols[j].cx + G.hit / 2; if (a < g.x0) { b += g.x0 - a; a = g.x0; } if (b > g.x1) { a -= b - g.x1; b = g.x1; } claims[lane[j]].push({ j, a, b }); }
  return cols.map((col, j) => [0, 1].map((L) => {
    if (lane[j] === L) { const q = claims[L].find((x) => x.j === j); return [[q.a, q.b]]; }
    let segs = [[col.xa, col.xb]];
    for (const q of claims[L]) segs = segs.flatMap(([s, e]) => (q.b <= s + 1e-9 || q.a >= e - 1e-9 ? [[s, e]] : [[s, Math.max(s, q.a)], [Math.min(e, q.b), e]].filter(([u, v]) => v - u > 1e-6)));
    return segs; }));
}
const cellPath = (lanes, y0, y1) => { const ym = (y0 + y1) / 2; return lanes.map((segs, L) => segs.map(([a, b]) => `M${r3(a)} ${r3(L ? ym : y0)}H${r3(b)}V${r3(L ? y1 : ym)}H${r3(a)}Z`).join('')).join(''); };

/* ---------------------------------------------------------------------------------------------
   Build: o = { sc, cols, e (null = cold), p, scoreOf?, numSc?, numA?, keyOff?, cap?, prev? }
   --------------------------------------------------------------------------------------------- */
const easeExit = K.bezier(0.4, 0, 1, 1);
const tokenMs = (n) => { const v = getComputedStyle(document.documentElement).getPropertyValue(`--dur-${n}`).trim(); return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : parseFloat(v) || 0; };
/** The cross-fade of a value that changes in a MORPH (a score numeral, a weight; §1.6 "a label that changes value
    cross-fades"): the old one out over the first --dur-quick (--ease-exit), the new one in over the last --dur-fast
    (--ease-enter), at full ink when the MORPH lands. p is the tween's progress (time). */
const outAt = (p) => { const q = tokenMs('morph') > 0 ? Math.min(1, tokenMs('quick') / tokenMs('morph')) : 1; return 1 - easeExit(Math.min(1, Math.max(0, p || 0) / q)); };
const inAt = (p) => { const md = tokenMs('morph'); const f = md > 0 ? Math.min(1, tokenMs('fast') / md) : 1; const q = clamp01((Math.max(0, p || 0) - (1 - f)) / f); return q >= 1 ? 1 : cssEase('enter', [0.16, 1, 0.3, 1])(q); };
/** Ink box of a label: [left, right] from the start of its advance and [ascent, descent] from its baseline (canvas
    actualBoundingBox in the font the SVG draws with: --font-ui 500 10 px), cached. */
const INKX = new Map(); let inkCtx = null;
function inkX(ab) {
  let v = INKX.get(ab); if (v) return v;
  // the font is set once, with the context (the only one this canvas ever measures in)
  if (!inkCtx) { inkCtx = document.createElement('canvas').getContext('2d'); inkCtx.font = `500 10px ${getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() || 'Inter'}`; }
  const m = inkCtx.measureText(ab); v = [-m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent]; INKX.set(ab, v); return v;
}
function outlineX(x0, w, ab) { const [l, r] = inkX(ab); return [Math.min(x0 + l - G.inkPad, x0 - G.advPad), Math.max(x0 + r + G.inkPad, x0 + w + G.advPad)]; }
/** A same-sign outline: around the label's em box (as laid out at 1x and 2x) and ≥ 1 px of white beyond its ink on
    every side (a Devanagari label's ink rises above the Latin em box). */
const sameBox = (S, x0, w, ab, cy, attrs = '') => { const [a, b] = outlineX(x0, w, ab); const [, , asc, dsc] = inkX(ab); const base = cy + 3.635;
  const t = Math.min(cy + G.boxT, base - asc - G.inkPad - 0.01), bt = Math.max(cy + G.boxB, base + dsc + G.inkPad + 0.01);
  (S.outl || (S.outl = [])).push({ x0, ab, c: cy, box: [a, t, b, bt] });
  return S.rect('line', a, t, b - a, bt - t, 'st-same', G.boxRx, attrs); };
/** The room a label needs, centred in its column: 2 px each side of the text, and for an outlined one the outline. */
function needOf(ab, same) { const w = J.tw(ab, F.sg); if (!same) return w + 2 * G.pad; const [a, b] = outlineX(-w / 2, w, ab); return Math.max(w + 2 * G.pad, 2 * Math.max(0.5 - a, b + 0.5)); }
/** A cell's label for a column w px wide: the first form that fits. None fits: the label rule (T1-04) hides it (the
    sign is in the cell's title and the Matrix). `ok` says whether hiding is allowed here: an open cell (its dotted
    "varies" underline stays, `mark`), or a Devanagari abbreviation; a Latin Ṣoḍaśa abbreviation always fits at 1280
    and up, so a hidden one is an audit error. */
function pickLabel(cl, w) { const outl = cl.same === true; for (const t of labelForms(cl)) { const need = needOf(t, outl); if (need <= w + 1e-9) return { t, need, outl }; }
  const t = labelForms(cl)[0]; return { t, need: needOf(t, outl), outl, none: true, ok: cl.signVaries || LB.hi, mark: cl.signVaries }; }
/** The spoken row name (T1-04 Accessibility `Jupiter: 9.82, <grade>`, then the band R9 draws beside the score and its
    range): `Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under 10)`; the scale (of 20) is the spoken list's
    first line. An unknown time: the day's range and its grades, `Moon: 12.57 to 16.52 over the birth day …`. */
function rowName(p, sc) { const r = scoreOf(sc, p); const gs = gradesOf(sc, p);
  if (!isR(r) && gs.length === 1) return `${GR[p].en}: ${fScore(r.min)}, ${gradeWord(gs[0])}, ${rankText(gs[0])} (${bandRange(bandOf(gs[0])).long})`;
  return `${GR[p].en}: ${fScore(r.min)} to ${fScore(r.max)} over the birth day (the birth time is unknown), ${gradeWords(gs)}, ${rankSpan(gs)}`; }
/** A cell's spoken name and its tooltip. */
function cellName(p, v, sc) { const cl = cellOf(p, v); const pr = ptsOf(sc, p, v); const vg = oraVg(p, v);
  if (!cl.open) return `${GR[p].en} in ${v}: ${SIGNS[cl.sign].iast}, viśva ${cl.vmin} of 20 (${REL[cl.rel] || cl.rel}), weight ${wFrac(D.weights[sc][v])}, ${fPts(pr.min)} points${cl.lord ? `, lord ${GR[cl.lord].en}` : ''}${cl.arrow ? `, ${cl.display}` : ''}${cl.same ? `, ${vg ? 'same sign as D1 (vargottama)' : 'same sign as D1'}` : ''}`;
  return `${GR[p].en} in ${v}: varies with birth time: ${varyText(cl)}; viśva ${cl.vVaries ? `${cl.vmin} to ${cl.vmax}` : cl.vmin} of 20, weight ${wFrac(D.weights[sc][v])}, ${isR(pr) ? `${fPts(pr.min)} to ${fPts(pr.max)}` : fPts(pr.min)} points${cl.lord ? `, lord ${GR[cl.lord].en}` : ''}${cl.arrow ? `, ${cl.display}` : ''}${cl.same === true ? ', same sign as D1' : ''}`; }
function cellTitle(p, v, sc) { const cl = cellOf(p, v); const pr = ptsOf(sc, p, v);
  if (!cl.open) return `${v} ${VARGA[v][0]} · ${SIGNS[cl.sign].iast}${cl.lord ? ` · lord ${cl.lord}` : ''} · viśva ${cl.vmin} (${REL[cl.rel] || cl.rel}) × weight ${wFrac(D.weights[sc][v])} / 20 = ${fPts(pr.min)}${cl.arrow ? ` · ${cl.display}` : ''}${cl.same ? ` · ${sameNote(oraVg(p, v), v)}` : ''}`;
  return `${v} ${VARGA[v][0]} · varies with birth time (dotted): ${varyText(cl)} · viśva ${fV(cl)} × weight ${wFrac(D.weights[sc][v])} / 20 = ${fR(pr, fPts)}. The solid step is the day's lowest viśva, a fact whatever the birth time; the dotted band above it reaches the highest`; }
function build(g, o) {
  const S = new K.Scene(ID, g.W, g.H); const cold = o.e === null; const sc = o.sc; const e = cold ? 1 : o.e; const SW = strokeW(); S.sw = SW;
  ALPHAS = cold ? null : new Map();
  const cols = layout(g, o.cols); const n = cols.length; const fid = focusId(); const rows = STRATA(sc), glyphs = GLYPH(sc);
  S.rows = []; S.cols = cols; S.sc = sc; S.scoreCol = []; S.edges = {}; S.leaders = []; S.notches = 0; S.bands = []; S.hid = new Set(); S.knock = [];
  const yNodes = G.top0 + G.pitch * rows.length - G.lift; const bottom = yNodes + G.glyphH * glyphs.length;
  const scoreAt = (p) => (o.scoreOf ? o.scoreOf[p] : scoreOf(sc, p));
  const out = cold ? 1 : outAt(o.p);
  const cap = cold ? null : o.cap || null;
  const prev = cold ? null : o.prev || null;
  const capped = (a, lk, kind) => { let x = clamp01(a); if (cap) { const c0 = cap.get(lk) ?? 0; x = Math.min(x, kind === 'leave' ? c0 * out : c0 + (1 - c0) * e); }
    return kind === 'leave' && prev ? Math.min(x, prev.get(lk) ?? 0) : x; };
  const leaveOut = new Map(); if (!cold) for (const col of cols) if (col.kind === 'leave') leaveOut.set(col.v, Math.max(leaveOut.get(col.v) || 0, out * col.a0));
  const xfade = (col) => (col.kind === 'enter' ? 1 - (leaveOut.get(col.v) || 0) : 1);
  const colA = (col, need, lk, kind = col.kind) => (cold ? 1 : capped(kind === 'leave' ? fitA(col.w, need) * out * col.a0 : kind === 'enter' ? enterA(col.w, need, wT(col)) * xfade(col) : fitA(col.w, need) * Math.min(1, col.a), lk, kind));
  const inA = cold ? 1 : inAt(o.p);   // a value that changes (a weight, a score numeral) cross-fades in at the landing
  const err = (m) => { if (cold) window.__errors.push(`strata: ${m}`); };
  const wT = (col) => (g.S * col.wB) / 20;   // a column's width in the scheme it is heading to
  /** The width a column's label is chosen for: its cold width (in a MORPH frame, the scheme it is heading to). */
  const wFor = (col) => (cold ? col.w : (g.S * (col.kind === 'leave' ? col.w0 : col.wB)) / 20);
  const curCols = cols.filter((col) => col.v === st.col); const curMain = curCols.find((col) => col.kind !== 'leave') || curCols[0] || null;
  /** A cell's sign label centred in its column (T1-04 label rule): the first form that fits; an outline when it is the
      D1 sign; a dotted --caution underline when the birth time decides it. None fits: hidden (the cell's title and the
      Matrix name it), an open cell keeping its underline alone, 2 px in from the column's edges. */
  const signLabel = (p, col, cl, cy, title) => {
    const lb = pickLabel(cl, wFor(col)); const uAttr = ` data-g="${p}" data-v="${col.v}" data-sign="${cl.key}"`;
    if (cold && lb.none) { S.hid.add(`${p}:${col.v}`); if (!lb.ok) { S.count('labelsHidden'); err(`${lb.t} (${p} ${col.v}) needs ${r3(lb.need)} px, column ${r3(col.w)} px`); } else S.count(lb.mark ? 'varyMarks' : 'labelsRuled'); }
    if (lb.none) { if (!lb.mark) return; const uw = Math.min(14, wFor(col) - 2 * G.pad); const a = cold ? 1 : colA(col, uw + 2 * G.pad, LK('u', p, col.id)); if (a <= 0.001) return;
      const i1 = S.L.line.length; S.line('line', [col.cx - uw / 2, cy + G.uY], [col.cx + uw / 2, cy + G.uY], 'st-uu', `${uAttr} data-alone="1"`); mark(S, 'line', i1, LK('u', p, col.id), a); if (cold) S.count('openLabels'); return; }
    const a = cold ? 1 : colA(col, lb.need, LK('sg', p, col.id)); if (a <= 0.001) return;
    const i0 = S.L.text.length; const t = S.text('text', col.cx, cy, [[lb.t, F.sg]], `st-sg${lb.outl ? ' sm' : ''}${cl.signVaries ? ' vy' : ''}`, { anchor: 'middle', vc: true, data: { g: p, v: col.v, sign: cl.key }, lang: langOf(lb.t), title }); mark(S, 'text', i0, LK('sg', p, col.id), a); if (cold) S.count('signLabels');
    if (isRun(cl) && lb.t === labelForms(cl)[0]) (S.runs || (S.runs = [])).push(cl);   // a run the drawing writes "a→b": the key's example
    if (lb.outl) { const i1 = S.L.line.length; sameBox(S, t.box[0], t.w, lb.t, cy, uAttr); mark(S, 'line', i1, LK('o', p, col.id), a); if (cold) S.count('sameOutlines'); }
    if (cl.signVaries) { const i1 = S.L.line.length; S.line('line', [t.box[0] - 0.5, cy + G.uY], [t.box[2] + 0.5, cy + G.uY], 'st-uu', ` data-g="${p}" data-v="${col.v}"`); mark(S, 'line', i1, LK('u', p, col.id), a); if (cold) S.count('openLabels'); }
  };

  // header: each varga's key over its column (packed where keys would collide; in a MORPH frame each key glides from
  // its offset on screen to its offset in the target, so the landing moves nothing) and its weight under it (the
  // Matrix's column heads: "D9 / 3"); left, the two rows' names; right, the score column's head
  const keyW = (col) => S.measure([[col.v, F.key]]).w;
  let placed;
  if (cold || !o.keyOff) placed = packKeys(S, cols, g).map((k) => ({ ...k, a: 1 }));
  else {
    const { A, B } = o.keyOff;
    const all = cols.map((col) => { const oB = col.kind === 'leave' ? undefined : B[col.v]; const oa = A[col.id] ?? oB ?? 0, ob = oB ?? oa;
      const lk = LK('k', '', col.id); const base = col.kind === 'leave' ? out * col.a0 : col.kind === 'enter' ? enterA(col.w, keyW(col), wT(col)) * xfade(col) : Math.min(1, col.a);
      const hw = Math.max(0, col.w / 2); const off = Math.max(-hw, Math.min(hw, oa + (ob - oa) * e));
      return { col, w: keyW(col), x: col.cx + off, a0: capped(base, lk, col.kind) }; });
    S.keyOff = Object.fromEntries(all.map((k) => [k.col.id, k.x - k.col.cx]));
    const rank = { stay: 0, enter: 1, leave: 2 };
    const order = all.filter((k) => k.a0 > 0.001).sort((a, b) => b.a0 - a.a0 || rank[a.col.kind] - rank[b.col.kind] || a.x - b.x);
    placed = [];
    for (const k of order) { let f = 1; for (const q of placed) { const gap = Math.max(q.x - q.w / 2 - (k.x + k.w / 2), k.x - k.w / 2 - (q.x + q.w / 2)); f = Math.min(f, clamp01((gap - 1) / (G.keyGap - 1))); }
      k.a = k.a0 * f; if (k.col.kind === 'leave' && prev) k.a = Math.min(k.a, prev.get(LK('k', '', k.col.id)) ?? 0); if (k.a > 0.001) placed.push(k); }
    placed.sort((a, b) => a.x - b.x); for (const k of placed) k.moved = Math.abs(k.x - k.col.cx) > k.col.w / 2 + 1e-6;
  }
  if (cold || !o.keyOff) S.keyOff = Object.fromEntries(placed.map((k) => [k.col.id, k.x - k.col.cx]));
  for (const k of placed) {
    const i0 = S.L.text.length;
    S.text('text', k.x, G.keyY, [[k.col.v, F.key]], `st-key${k.col === curMain ? ' on' : ''}`, { anchor: 'middle', vc: true, data: { v: k.col.v }, title: cold ? `${k.col.v} ${VARGA[k.col.v][0]} · weight ${wFrac(k.col.wt)} of 20 in the ${SCHEMES[sc][1]}` : undefined });
    mark(S, 'text', i0, LK('k', '', k.col.id), k.a);
    if (k.moved && cold && G.top0 < 36) err(`the key ${k.col.v} needs a leader and this height leaves no leader band`);
    if (k.moved) { const i1 = S.L.line.length; poly(S, 'line', [[k.col.cx, G.fan1], [k.x, G.fan1], [k.x, G.fan0]], 'st-fan', ` data-v="${k.col.v}"`); mark(S, 'line', i1, LK('f', '', k.col.id), k.a);
      S.count(cold ? 'leaders' : 'frameLeaders'); if (cold) S.leaders.push({ v: k.col.v, dx: r3(k.x - k.col.cx), halfCol: r3(k.col.w / 2) }); }
  }
  // the weights as the texts state them (BPHS 7.17–25: "3½", "½"), centred on their own columns (the weight is the
  // column's width: it never follows a key packed off its centre into a neighbour); a weight that changes with the
  // scheme cross-fades at the landing (a value never tweens)
  for (const col of cols) {
    const tA = col.kind === 'enter' ? null : cold ? wFrac(col.wt) : col.wtxt; const tB = cold || col.kind === 'leave' ? null : wFrac(col.wB);
    const forms = tA !== null && tB !== null && tA === tB ? [[tA, 1, 'stay']] : [...(tA !== null ? [[tA, cold ? 1 : out, 'leave']] : []), ...(tB !== null ? [[tB, inA, 'stay']] : [])];
    for (const [t, k0, kind] of forms) { const need = S.measure([[t, F.w]]).w + 2 * G.pad;
      if (cold && need > col.w + 1e-9) { S.count('labelsHidden'); err(`weight ${t} of ${col.v} needs ${r3(need)} px, column ${r3(col.w)} px`); continue; }
      const lk = LK('w', t, col.id); const a = cold ? 1 : capped((kind === 'leave' ? fitA(col.w, need) * col.a0 : col.kind === 'enter' ? enterA(col.w, need, wT(col)) : fitA(col.w, need) * Math.min(1, col.a)) * k0, lk, kind); if (a <= 0.001) continue;
      const i0 = S.L.text.length; S.text('text', col.cx, G.wY, [[t, F.w]], 'st-w', { anchor: 'middle', vc: true, data: cold ? { v: col.v, weight: col.wt } : undefined }); mark(S, 'text', i0, lk, a); if (cold) S.count('weights'); }
  }
  S.text('text', G.keyX, G.keyY, [['Varga', F.wk]], 'st-wk', { vc: true, title: `The ${ORDER[sc].length} vargas of the ${SCHEMES[sc][1]}, in the engine's order` });
  S.text('text', G.keyX, G.wY, [['Weight', F.wk]], 'st-wk', { vc: true, title: `${SCHEMES[sc][1]} weights, each column's width: ${weightSource(sc)}` });
  S.text('text', g.xs, G.keyY, [['Score', F.hd]], 'st-hd', { vc: true, title: 'Viṃśopaka score, of 20 (Σ weight × viśva / 20)' });
  S.text('text', g.xs, G.wY, [['of 20', F.wk]], 'st-wk', { vc: true, title: 'The weights of every scheme sum to 20, so the score is out of 20' });
  const lanes = cold ? laneCells(cols, g) : null;

  // strata
  rows.forEach((p, i) => {
    const yL = G.top0 + G.pitch * i, yT = yL + G.labH, yB = yT + G.h; const cy = yL + G.labC;
    const vy = (vis) => yB - (G.h * vis) / 20;
    const top = (col) => vy(cellOf(p, col.v).vmin) - (FAULT_AREA && p === 'Ju' && col.v === 'D9' ? 1 : 0);   // the floor; ?fault=area: a 1 px tall step
    for (let j = 1; j < n; j++) { const a = Math.min(1, cols[j - 1].a, cols[j].a); if (a <= 0.001) continue; const i0 = S.L.back.length; S.line('back', [cols[j].xa, yT], [cols[j].xa, yB], 'st-div'); mark(S, 'back', i0, null, a); }
    // the area: one opaque path (the floor: a leaving or entering column is carried by its width alone)
    let d = `M${r3(cols[0].xa)} ${r3(yB)}`; for (const col of cols) d += `V${r3(top(col))}H${r3(col.xb)}`; d += `V${r3(yB)}Z`;
    S.fill('fill', d, 'st-f', ` data-g="${p}" data-yb="${yB}"`);
    S.rows.push({ p, d, yB, yT, yL });
    // the birth day's band above the floor (unknown time): --caution wash, dotted outline (conditional texture)
    for (const col of cols) { const cl = cellOf(p, col.v); if (!cl.vVaries || col.w <= 1e-6) continue; const a = cold ? 1 : clamp01(col.a);
      const y0 = vy(cl.vmax), y1 = top(col); const f0 = S.L.fill.length; S.add('fill', `<path class="st-u" data-g="${p}" data-v="${col.v}" data-vmin="${cl.vmin}" data-vmax="${cl.vmax}" d="M${r3(col.xa)} ${r3(y0)}H${r3(col.xb)}V${r3(y1)}H${r3(col.xa)}Z"/>`); mark(S, 'fill', f0, null, a);
      const k0 = S.L.ink.length; poly(S, 'ink', [[col.xa, y1], [col.xa, y0], [col.xb, y0], [col.xb, y1]], 'st-ud', ` data-g="${p}" data-v="${col.v}"`); mark(S, 'ink', k0, null, a);
      if (cold) { S.count('openBands'); S.bands.push({ p, v: col.v, y0, y1 }); } }
    // the skyline's edge. Where a column's top is under 1.5 px of clear gap from a level line (the score as a height)
    // the two would read as one doubled rule: that top is not stroked (its fill still ends there) and the level line
    // alone marks it (nearLevel)
    const sr0 = scoreAt(p); const lvY = [sr0.min, ...(isR(sr0) ? [sr0.max] : [])].map((v) => (cold ? snap(vy(v)) : vy(v)));
    const nearLvl = (y) => lvY.some((ly) => nearLevel(ly - y, SW[0], SW[1]));
    if (cols.every((col) => col.a >= 1)) { const runs = [[[cols[0].xa, yB]]]; let cur = runs[0];
      for (const col of cols) { const y = top(col); cur.push([col.xa, y]); if (cold && nearLvl(y)) { cur = [[col.xb, y]]; runs.push(cur); if (cold) S.knock.push({ p, v: col.v, w: col.w }); } else cur.push([col.xb, y]); }
      cur.push([cols[n - 1].xb, yB]); S.edges[p] = [];
      for (const pts of runs) { const q = pts.filter((pt, i) => i === 0 || Math.hypot(pt[0] - pts[i - 1][0], pt[1] - pts[i - 1][1]) > 1e-9); if (q.length < 2) continue;
        poly(S, 'ink', q, 'st-e', ` data-g="${p}"`); for (let j = 1; j < q.length; j++) S.edges[p].push({ a: 1, sg: [q[j - 1][0], q[j - 1][1], q[j][0], q[j][1]] }); } }
    else S.edges[p] = skylineFrame(S, cols, top, yB, p);
    // row key and name, on the label baseline, inset 8 px as the Matrix's rows (K.label: Devanagari under ?labels=hi)
    S.text('text', G.keyX, keyC(cy), [[LB.graha(p), F.g]], `st-g${p === fid ? ' on' : ''}`, { vc: true, data: { g: p, id: p, name: GR[p].en }, lang: LB.hi ? LB.lang : undefined });
    S.text('text', G.keyX, keyC(cy) + 16, [[LB.grahaName(p), F.gn]], 'st-gn', { vc: true, lang: LB.lang });
    if (i === 0) for (const [t, y] of [['20', yT], ['10', (yT + yB) / 2], ['0', yB]]) S.text('text', g.x0 - 3, y, [[t, F.ax]], 'st-ax', { anchor: 'end', vc: true, title: 'viśva (of 20)' });
    // label band and marks, column by column
    const my = yB - G.markC;
    for (const col of cols) {
      const cl = cellOf(p, col.v); signLabel(p, col, cl, cy);
      // the mark: inside the floor step (every step covers the band's lowest quarter), clear of its edge and of the
      // base. D2 (Parāśara) and D30 show the lord, and beside it the arrow when the sign is the graha's exaltation or
      // debilitation sign. A lord or arrow the birth time decides is not drawn (the cell's title lists them).
      const stepH = yB - top(col); const dir = cl.arrow;
      if (lordCol(col.v) && cl.lord !== undefined && dir !== undefined) { const lt = LB.graha(cl.lord); const lw = S.measure([[lt, F.lord]]).w; const tot = lw + (dir ? 2 + 8 : 0); const needM = tot + 2 * G.pad;
        const okV = my - EM_UP > yB - stepH + 1e-9 && my + markDn() < yB - 1e-9 && (!dir || my - 5 > yB - stepH + 1e-9);
        if (cold && (!okV || needM > col.w + 1e-9)) err(`the ${col.v} lord ${cl.lord}${dir ? ` and its ${dir} arrow` : ''} of ${p} cannot be placed (column ${r3(col.w)} px, step ${r3(stepH)} px)`);
        const am = !okV ? 0 : cold ? (needM > col.w + 1e-9 ? 0 : 1) : colA(col, needM, LK('m', p, col.id));
        if (am > 0.001) { const x0 = col.cx - tot / 2; const i0 = S.L.text.length; S.text('text', x0, my, [[lt, F.lord]], 'st-lord', { vc: true, data: { g: p, v: col.v, lord: cl.lord }, lang: langOf(lt) }); mark(S, 'text', i0, LK('m', p, col.id), am); if (cold) S.count('lords');
          if (dir) { const i1 = S.L.ink.length; arrow(S, x0 + lw + 2, my - 5, dir, ` data-g="${p}" data-v="${col.v}" data-arrow="${dir}"`, cold); mark(S, 'ink', i1, LK('ma', p, col.id), am); } } }
      else if (!lordCol(col.v) && dir) { const needM = 8 + 2 * G.pad; const okV = my - 5 > yB - stepH + 1e-9;
        if (cold && (!okV || needM > col.w + 1e-9)) err(`the ${col.v} ${dir} arrow of ${p} cannot be placed (column ${r3(col.w)} px, step ${r3(stepH)} px)`);
        const am = !okV ? 0 : cold ? (needM > col.w + 1e-9 ? 0 : 1) : colA(col, needM, LK('m', p, col.id));
        if (am > 0.001) { const i0 = S.L.ink.length; arrow(S, col.cx - 4, my - 5, dir, ` data-g="${p}" data-v="${col.v}" data-arrow="${dir}"`, cold); mark(S, 'ink', i0, LK('m', p, col.id), am); } }
    }
    // the score: its numeral at its own height, where its level line ends (the line runs out of the strip, through the
    // tick column, and stops 2 px short of it: one mark, "──── 9.82 band 2 of 4"), a single grade's band beside it (R9)
    // and the grade word on the next line (gradeLines). An unknown time: the day's range "12.57–16.52" between its two
    // level lines (the day's lowest and highest score), then the span of grades ("bands 3–4 of 4"; the words in its
    // title), or a grade the whole day keeps: its word, then "band 3 of 4". The lines stay inside the stratum's own
    // zone of the column (scorePlace: under the numeral, over it where a low score leaves no room under, else the word
    // over and the rest under), never reaching the next row's text. In a MORPH frame the numerals on screen fade out at
    // the start (--dur-quick) and the target's fade in over the last --dur-fast, landing at full ink: a value never
    // tweens, and no frame prints a number at a height that encodes another.
    const sr = scoreAt(p); const ys = [sr.min, ...(isR(sr) ? [sr.max] : [])].map((v) => ({ v, y: vy(v) }));
    const zone = scoreZone(i, rows.length, glyphs.length, g.H);
    const nums = cold ? [[sc, 1]] : o.numSc === sc ? [[sc, Math.max(o.numA, inA)]] : [[o.numSc, o.numA], [sc, inA]];
    for (const [nsc, na] of nums) { if (!nsc || na <= 0.001 || !ENG[nsc][p]) continue;
      const b = scoreBlock(S, g, nsc, p, yB, zone, cold, (i0, key, txt) => mark(S, 'text', i0, LK(key, p, txt), na));
      if (!b.mode) err(`the score column of ${p} (${b.txt}, ${b.lines.join(' / ')}) does not fit its zone ${r3(zone[0])}–${r3(zone[1])}`);
      if (cold) S.scoreCol.push({ p, i, mode: b.mode, zone, boxes: b.boxes, texts: b.texts });
    }
    // the band furniture, then the level line(s): from the strip's left edge out to the numeral, broken 1 px clear of
    // every text and mark, on the 2x device grid when cold, straight on the fill (no casing: a step top under 1.5 px of
    // clear gap from it is not stroked, above, so the two never double)
    S.line('line', [g.x0, yT], [g.x1, yT], 'st-top');
    S.line('line', [g.x0, yB], [g.x1, yB], 'st-base');
    S.line('line', [g.x0, yT], [g.x0, yB], 'st-side'); S.line('line', [g.x1, yT], [g.x1, yB], 'st-side');
    for (const t of EDGES) S.line('line', [g.x1, vy(t)], [g.x1 + G.tick, vy(t)], 'st-tick', ` data-g="${p}" data-x="${t}"`);
    const bx = S.boxes(1); const xEnd = g.xs - G.lvlEnd;
    for (const { v, y } of ys) { S.broken('ink', [g.x0, cold ? snap(y) : y], [xEnd, cold ? snap(y) : y], bx, 'st-lvl', ` data-g="${p}" data-score="${v}" data-yb="${yB}"`); S.count('levelLines'); }
    // the grid (§1.7, T1-04 Accessibility): one row per graha, a cell per column with every fact in its name (and in
    // data-* for T-EQ); the cells interlock (laneCells). A MORPH frame has no cells: the keyboard cursor rides the
    // frames and lands on its cell.
    if (cold) {
      S.add('hit', `<g role="row" aria-label="${esc(rowName(p, sc))}">`);
      cols.forEach((col, j) => { const cl = cellOf(p, col.v); const pr = ptsOf(sc, p, col.v);
        const data = ` data-sign="${cl.key}" data-weight="${col.wt}" data-vmin="${cl.vmin}" data-vmax="${cl.vmax}" data-points="${kR(pr)}" data-ptext="${fR(pr, fPts)}" data-arrow="${cl.arrow === undefined ? '?' : cl.arrow}" data-same="${cl.same === undefined ? '?' : cl.same ? 1 : 0}" data-open="${cl.signVaries ? 1 : 0}"${cl.lord ? ` data-lord="${cl.lord}"` : ''}`;
        S.add('hit', `<path class="hit" role="gridcell" tabindex="-1" data-hit="graha" data-gid="${p}" data-key="${p}:${col.v}" data-g="${p}" data-v="${col.v}"${data} aria-label="${esc(cellName(p, col.v, sc))}" aria-haspopup="dialog" d="${cellPath(lanes[j], yL, yB)}"><title>${esc(cellTitle(p, col.v, sc))}</title></path>`); });
      S.add('hit', '</g>');
    }
  });
  // unscored grahas (the nodes unless includeNodes): sign abbreviations only, no strata, "not scored" in the score
  // column; drawing only (the Matrix and the spoken list carry them)
  glyphs.forEach((p, k) => {
    const y = yNodes + G.glyphH * k, cy = y + G.glyphC;
    const kt = S.text('text', G.keyX, keyC(cy), [[LB.graha(p), F.g]], `st-g${p === fid ? ' on' : ''}`, { vc: true, data: { g: p, id: p, name: GR[p].en }, lang: LB.hi ? LB.lang : undefined });
    S.text('text', kt.box[2] + 6, cy, [[LB.grahaName(p), F.gn]], 'st-gn', { vc: true, lang: LB.lang });
    S.text('text', g.xs, cy, [['not scored', F.gr]], 'st-ns', { vc: true, title: `${GR[p].iast}: not scored: the Viṃśopaka setting excludes the nodes (vargas §7.2)` });
    S.count('glyphRows');
    for (const col of cols) { const cl = cellOf(p, col.v); signLabel(p, col, cl, cy, cold ? `${GR[p].iast} in ${col.v} ${VARGA[col.v][0]}: ${cl.open ? `varies with birth time: ${varyText(cl)}` : SIGNS[cl.sign].iast}${cl.same === true ? ` · ${sameNote(oraVg(p, col.v), col.v)}` : ''}` : undefined); }
  });
  // REVEAL washes (accent, above the fill) and the selection cursor, drawn whole and last; the cursor sits on the 2x
  // device grid (a keyboard focus thickens it: 1.5 → 3 px, a ring of whole device pixels)
  const fy = rowBox(fid, sc);
  if (fy) S.add('top', `<rect class="st-wash" x="0" y="${fy[0]}" width="${g.W}" height="${fy[1]}"/>`);
  for (const col of cols) S.add('top', `<rect class="cw${col.v === st.hov ? ' on' : ''}" data-v="${col.v}" x="${r3(col.xa)}" y="0" width="${r3(Math.max(0, col.w))}" height="${bottom}"/>`);
  if (fy) for (const cc of curCols) { if (cc.w <= 0.001) continue;
    const a = cold ? 1 : cc.kind === 'leave' ? out * cc.a0 : Math.min(1, cc.a); if (a <= 0.001) continue;
    const x = cold ? snap(cc.xa) : cc.xa, w = cold ? snap(cc.xb) - x : cc.w;
    const i0 = S.L.top.length; S.rect('top', x, fy[0], w, fy[1], 'st-cur', 0, ` data-g="${fid}" data-v="${cc.v}"${cc === curMain ? ' data-main="1"' : ''}`); mark(S, 'top', i0, LK('cur', '', cc.id), a); }
  // the key: its own row at the foot of the drawing (just above the rule line), from the instrument's left edge
  // (8 px clear of the last glyph row at least, so it never reads as a third node row; at the foot where there is room)
  // its centre sits so the outline sample's lower edge (stroke and all) meets the row's foot: the whole key inside the drawing
  legend(S, g, Math.max(bottom + G.legGapNow, g.H - G.legH) + G.legH - G.boxB - 0.5, sc); S.yNodes = yNodes;
  if (bottom + G.legGapNow + G.legH > g.H + 0.01) err(`the drawing needs ${bottom + G.legGapNow + G.legH} px, the card body has ${g.H}`);
  S.count('columns', n); S.count('strata', rows.length);
  return S;
}
/** One numeral's block in the score column, drawn into S (build; scoreAudit draws the unseen varga sets into a scratch
    scene the same way): the numeral at its level line's height (a day's range between its two), a single grade's
    "band k of 4" beside it where it fits (rankBeside, R9), then its lines (gradeLines) placed in the stratum's zone
    (scorePlace). mk(i0, key, txt) fades a MORPH frame's texts. Returns { mode, txt, lines, boxes, texts }. */
function scoreBlock(S, g, nsc, p, yB, zone, cold, mk) {
  const vy = (vis) => yB - (G.h * vis) / 20;
  const r = scoreOf(nsc, p); const gs = gradesOf(nsc, p); const txt = fR(r, fScore); const one1 = !isR(r) && gs.length === 1;
  const ttl = cold ? `${GR[p].iast}: ${txt} of 20${isR(r) ? ' over the birth day (the birth time is unknown): its lowest and highest score, the two level lines' : ', the level line'}, ${gradeWords(gs)}, ${rankSpan(gs)}. ${bandText()} (${EDGE_CONV})` : undefined;
  const data = cold ? { g: p, id: p, name: GR[p].en, score: kR(r), text: txt, grade: gs.join('|') } : { g: p };
  const yN = one1 ? vy(r.min) : (vy(r.min) + vy(r.max)) / 2; const texts = [];
  const put = (key, x, y, t, font, cls, oo) => { const i0 = S.L.text.length; const m = S.text('text', x, y, [[t, font]], cls, oo); mk(i0, key, txt); texts.push({ t, cls, box: m.box }); return m; };
  const ts = put('n', g.xs, yN, txt, F.sc, `st-sc${one1 ? '' : ' vy'}`, { vc: true, data, title: ttl });
  if (rankBeside(nsc, p)) put('rk', ts.box[2] + G.rkGap, ts.base, rankText(gs[0]), F.gr, 'st-gr st-rk', { data: cold ? { g: p, rank: rankOf(gs[0]) } : undefined });
  const lines = gradeLines(nsc, p); const pl = scorePlace(ts.box, lines.length, zone);
  lines.forEach((t, k) => put(`gr${k}`, g.xs, pl.cy[k], t, F.gr, 'st-gr', { vc: true, data: cold ? { g: p, grade: gs.join('|'), line: k } : undefined, title: cold && gs.length > 1 ? gradeWords(gs) : undefined }));
  return { mode: pl.mode, txt, lines, boxes: texts.map((x) => x.box), texts };
}
/** The score column's rows (T1-04 score column; round 4): a text's vertical box about its centre y, as the kit lays a
    centred (vc) Latin text out (font metrics only: every numeral and grade line is Latin), per font. */
const VBOX = new Map();
function vbox(font) { if (!VBOX.has(font)) { const b = new K.Scene(ID, 10, 10).text('text', 0, 0, [['0', font]], 'm', { vc: true }).box; VBOX.set(font, [b[1], b[3]]); } return VBOX.get(font); }
/** Stratum i's zone of the score column, [top, bottom]: its own row, from the top of its label band to its base, so
    its numeral and lines never stand nearer another row's than the gap between strata (4.5 or 6 px, ≥ G.clr; under
    the head the leader band and the label band); for the last stratum also G.clr above the first node row's "not
    scored" (or, with no node rows, the key's row). From G alone (vLayout), so a varga set the card does not show is
    laid out the same way unseen (scoreAudit). */
function scoreZone(i, nR, nG, H) {
  const yL = G.top0 + G.pitch * i; const yB = yL + G.labH + G.h; const [t10] = vbox(F.gr);
  if (i < nR - 1) return [yL, yB];
  const yNodes = G.top0 + G.pitch * nR - G.lift; const bottom = yNodes + G.glyphH * nG;
  const next = nG ? yNodes + G.glyphC + t10 : Math.max(bottom + G.legGapNow, H - G.legH) + G.legH - G.boxB - 0.5 + vbox(F.lg)[0];
  return [yL, Math.min(yB, next - G.clr)];
}
/** Where a numeral's n lines go (centres), given its box [x0, y0, x1, y1] and the stratum's zone: under it (each line's
    centre G.grOff below the box above it, the Matrix's order), else over it (the same order, the last line G.grOff
    above the numeral: a low score), else the first line over and the rest under; mode null when none fits (an error,
    never a collision). The numeral itself must lie inside the zone. */
function scorePlace(nb, n, zone) {
  const [t10, b10] = vbox(F.gr); const step = b10 + G.grOff; const inZ = (a, b) => a >= zone[0] - 1e-6 && b <= zone[1] + 1e-6;
  const under = (m) => Array.from({ length: m }, (_, k) => nb[3] + G.grOff + k * step);
  const over = (m) => Array.from({ length: m }, (_, k) => nb[1] - G.grOff - (m - 1 - k) * step);
  const u = under(n); if (!inZ(nb[1], nb[3])) return { mode: null, cy: u };
  if (!n || inZ(nb[1], u[n - 1] + b10)) return { mode: 'under', cy: u };
  const ov = over(n); if (inZ(ov[0] + t10, nb[3])) return { mode: 'over', cy: ov };
  if (n > 1) { const a = over(1), b = under(n - 1); if (inZ(a[0] + t10, b[n - 2] + b10)) return { mode: 'split', cy: [...a, ...b] }; }
  return { mode: null, cy: u };
}
/** The key, drawn with the marks themselves (bare: hidden, data-role legend): ↑ ↓ (ucca, nīca), the lord of D2 /
    D30, an outlined sample label, the level line (the score as a height: the skyline's mean height), the right edge's
    grade ticks; with an unknown time the two level lines (the day's lowest and highest score) and the dotted band.
    Where the drawing is narrower than the full key (an unknown time at 1280) the words take their short forms; each
    title keeps the whole. */
function legend(S, g, y, sc) {
  const lim = g.W - 1;
  const short = legendRun(S, g, y, sc, false, true) > lim; const x = legendRun(S, g, y, sc, short, false);
  if (x > lim) window.__errors.push(`strata: the key needs ${r3(x - G.legX)} px, the drawing has ${r3(lim - G.legX)}`);
}
/** The key's outline sample: the sign of a cell the drawing outlines (its first, in the script in force), else Simha. */
function sameSample(sc) { for (const p of STRATA(sc)) for (const v of ORDER[sc]) { const cl = cellOf(p, v); if (v !== 'D1' && cl.same === true && !cl.signVaries) return cl.sign; } return 4; }
/** The key's example of a run of candidate signs (unknown time): the first label the drawing itself writes as "a→b"
    (never one too narrow to be drawn), or null. */
function runSample(S) { const cl = (S.runs || [])[0]; return cl ? { t: labelForms(cl)[0], a: LB.sign(cl.signs[0]), b: LB.sign(cl.signs[cl.signs.length - 1]) } : null; }
/** One pass of the key: dry (measure only, nothing drawn) or drawn; returns its right end. */
function legendRun(S, g, y, sc, short, dry) {
  let x = G.legX; const gap = UNK ? 10 : 12; const LR = ' data-role="legend"';
  const t = (s, cls = 'st-lg', font = F.lg, lang, title) => { if (dry) { x += S.measure([[s, font]]).w; return null; } const m = S.text('text', x, y, [[s, font]], cls, { vc: true, lang, title, role: 'legend' }); x = m.box[2]; return m; };
  const scoring = `vargas.vimshopaka.dignityMode = ${MODE} (vargas §7.2): ${arrowScoring()}`;
  if (!dry) arrow(S, x, y - 5, 'up', LR, false); x += 10; t('ucca', 'st-lg', F.lg, 'sa-Latn', `ucca: exalted (the arrow the Matrix and the charts draw)${short ? `; ${scoring}` : ''}`); x += 6;
  if (!dry) arrow(S, x, y - 5, 'down', LR, false); x += 10; t('nīca', 'st-lg', F.lg, 'sa-Latn', `nīca: debilitated${short ? `; ${scoring}` : ''}`); x += 4;
  if (!short) t(`(${arrowScoring()})`, 'st-lg', F.lg, undefined, scoring); x += gap;
  const lc = ORDER[sc].filter(lordCol); if (lc.length) { const lt = LB.graha('Su'); t(lt, 'st-lord', F.lord, langOf(lt), `${GR.Su.iast}: a lord as the D2 and D30 columns show it`); x += 4; t(short ? `${lc.join(' · ')} lord` : `${lc.join(' · ')}: dignity by its lord`, 'st-lg', F.lg, undefined, `In ${lc.join(' and ')} the varga's dignity is read by the lord of the part (VargaPosition.lord: the horā lord, the triṃśāṃśa lord), so the column shows that lord; ↑ or ↓ beside it when the sign is also the graha's exaltation or debilitation sign`); x += gap; }
  const s0 = sameSample(sc); const sl = LB.sign(s0); const sw = S.measure([[sl, F.sg]]).w; const [ox0, ox1r] = outlineX(0, sw, sl);
  if (dry) x += ox1r - ox0 + 1 + 5;
  else { const sm = S.text('text', x - ox0 + 0.5, y, [[sl, F.sg]], 'st-sg sm', { vc: true, role: 'legend', lang: langOf(sl) }); const [, ox1] = outlineX(sm.box[0], sw, sl); sameBox(S, sm.box[0], sw, sl, y, ` data-legend="1" data-sign="${s0}"${LR}`); x = ox1 + 0.5 + 5; }
  t('same sign as D1', 'st-lg', F.lg, undefined, `Outline: the varga sign equals the D1 sign (DESIGN §5 Matrix, vargaView.ts matrixRows). In ${VG_CHARTS.join(', ')} that is vargottama (vargas.vargottama.charts, vargas §6); in the other vargas it is a modern usage, UNVERIFIED as classical (vargas §6).`); x += gap;
  if (!dry) S.line('ink', [x, y], [x + 16, y], 'st-lvl', LR); x += 20;
  t(UNK ? (short ? 'levels = the day’s score range' : 'levels: the day’s lowest and highest score') : 'level = score (mean height)', 'st-lg', F.lg, undefined, UNK
    ? 'Birth time unknown: the two level lines of a stratum are its lowest and highest Viṃśopaka score over the birth day, each ending at the range they span. The solid skyline is each varga\'s lowest viśva of the day, so its area is Σ of the lowest points, at or under the lowest score.'
    : 'The level line ends at its score: the column widths sum to 20, so the score as a height is the mean height of the skyline, the level its fill would settle to if flattened. Columns above it lift the score, columns below it cost it.'); x += gap;
  t(`${short ? 'bands' : 'band edges'} ${EDGES.map(nf).join(', ')}`, 'st-lg', F.lg, undefined, `Ticks on each stratum's right edge: the edges of the four grade bands of BPHS 7.26–27 as the engine draws them (${EDGE_CONV}). ${bandText()}. Beside each score, "band k of 4" counts the bands lowest first, and the grade's word is under the score, or over it where a low score leaves no room under.`);
  if (UNK) { x += gap; if (!dry) { S.add('fill', `<path class="st-u"${LR} d="M${r3(x)} ${r3(y - 4)}H${r3(x + 14)}V${r3(y + 4)}H${r3(x)}Z"/>`); poly(S, 'ink', [[x, y + 4], [x, y - 4], [x + 14, y - 4], [x + 14, y + 4]], 'st-ud', LR); } x += 18;
    t('varies with birth time', 'st-lg', F.lg, undefined, 'Birth time unknown (R19): dotted, a value the birth time decides. The solid step is the lowest viśva of the birth day (a fact whatever the time), the dotted band above it reaches the highest. A dotted underline marks a sign the time decides: its label lists the signs the day allows ("Sc/Pi": either; "Sc→Pi": every sign from the first to the last) or says how many ("4 signs", "any sign"); in a column too narrow for either the underline stands alone, and the cell\'s title and the Matrix list them.');
    const rs = runSample(S); if (rs) { x += gap; t(rs.t, 'st-sg', F.sg, langOf(rs.t), 'A run of candidate signs: every sign from the first to the last, in zodiacal order'); x += 4; t(short ? `every sign ${rs.a} to ${rs.b}` : `every sign from ${rs.a} to ${rs.b}`, 'st-lg', F.lg, langOf(rs.a), `Every sign from ${rs.a} to ${rs.b} in zodiacal order; "a/b" lists each candidate`); } }
  return x;
}
/** [y, height] of a scored graha's row (the cursor and wash: its stratum with its label band, from the previous
    stratum's base), or null (a node row is drawing only). */
function rowBox(p, sc) { if (!p) return null; const i = STRATA(sc).indexOf(p); return i >= 0 ? [G.top0 + G.pitch * i - G.gap, G.gap + G.labH + G.h] : null; }

/* ---------------------------------------------------------------------------------------------
   Checks (fail closed, §1.9) and the rule line
   --------------------------------------------------------------------------------------------- */
/** Area under each drawn skyline (the floor), from the path as written (M x y V y H x … Z), over S·h. */
function drawnAreas(S, g) {
  const out = {};
  for (const r of S.rows) { let x = 0, y = 0, a = 0;
    for (const m of r.d.matchAll(/([MVHZ])\s*([-\d.]*)\s*([-\d.]*)/g)) { const k = m[1];
      if (k === 'M') { x = +m[2]; y = +m[3]; } else if (k === 'V') y = +m[2]; else if (k === 'H') { const x2 = +m[2]; a += (x2 - x) * (r.yB - y); x = x2; } }
    out[r.p] = a / (g.S * G.h); }
  return out;
}
const FAULT_AREA = qs.get('fault') === 'area';
const num = (x) => (x < 1e-6 ? '0' : x < 0.01 ? x.toFixed(4) : x.toFixed(3));
function checks(sc, S, g) {
  const fault = qs.get('fault'); const rows = STRATA(sc);
  const w = ORDER[sc].map((v) => ({ weight: D.weights[sc][v] + (fault === 'weights' && v === 'D9' ? 0.5 : 0) }));
  const ckW = K.rule.STD.vimshopaka(w);
  const orderOk = rows.every((p) => { const con = ENG[sc][p].contributions; return con.length === ORDER[sc].length && con.every((x, j) => x.varga === ORDER[sc][j] && x.weight === D.weights[sc][x.varga]); });
  if (!orderOk) { ckW.ok = false; ckW.detail += '; the engine contributions do not list the drawn columns and weights in one order'; }
  else ckW.detail += `; ${rows.length} grahas list the same ${ORDER[sc].length} vargas in the engine's order`;
  // Σ points = score (a known time, exact); an unknown time: per interval the generator holds it exactly, and here the
  // day's bounds: Σ of the cells' lowest points ≤ the lowest score ≤ the highest ≤ Σ of their highest. The engine's own
  // score (its working instant) lies in the day's range.
  let eP = 0, eE = 0; for (const p of rows) { const r = scoreOf(sc, p); const lo = ORDER[sc].reduce((s, v) => s + ptsOf(sc, p, v).min, 0) + (fault === 'points' && p === 'Ju' ? 0.05 : 0); const hi = ORDER[sc].reduce((s, v) => s + ptsOf(sc, p, v).max, 0) + (fault === 'points' && p === 'Ju' ? 0.05 : 0);
    if (!isR(r) && !UNK) eP = Math.max(eP, Math.abs(lo - r.min)); else eP = Math.max(eP, r.min - lo > 0 ? 0 : !isR(r) && Math.abs(lo - hi) < 1e-12 ? Math.abs(lo - r.min) : Math.max(0, lo - r.min), Math.max(0, r.max - hi));
    const es = ENG[sc][p].score; eE = Math.max(eE, UNK ? Math.max(0, r.min - es, es - r.max) : Math.abs(r.min - es)); }
  const ckP = K.rule.check('Σ points', eP <= 1e-9 && eE <= 1e-9, `Σ points = score failed: the points differ from the score by ${num(eP)} and the oracle's score from the engine's by ${num(eE)} (limit 0.000000001), over ${rows.length} grahas`);
  if (ckP.ok) ckP.detail = UNK ? `Over the birth day, Σ of the lowest points ≤ the lowest score ≤ the highest ≤ Σ of the highest, for ${rows.length} grahas (exact on every interval: the generator), and the engine's working-instant score lies in each range` : `Σ points = score for ${rows.length} grahas, and the oracle's scores equal the engine's (within 0.000000001)`;
  const ar = drawnAreas(S, g); let eA = 0; for (const p of rows) { const lo = ORDER[sc].reduce((s, v) => s + ptsOf(sc, p, v).min, 0); eA = Math.max(eA, Math.abs(ar[p] - lo / 20)); }
  const ckA = K.rule.check(UNK ? 'Area = floor' : 'Area = score', eA <= 1e-4, eA <= 1e-4 ? (UNK ? 'The solid area of every stratum equals Σ of its lowest points over the birth day (read from the drawn path; within 0.0001 of the strip); the dotted bands add the rest' : 'The drawn area of every stratum equals its score (read from the drawn path; within 0.0001 of the strip)') : `${UNK ? 'Area = floor' : 'Area = score'} failed: a drawn area differs by ${num(eA)} of the strip (limit 0.0001), read from the drawn path`);
  const n = D.checks.length, ok = D.checks.filter((x) => x.ok).length;
  const ckO = K.rule.check(`Oracle ${ok}/${n}`, D.ok && ok === n, `Swiss Ephemeris oracle cross-checked against the engine: ${D.checks.filter((x) => !x.ok).map((x) => `fails: ${x.name}`).join('; ') || `all ${n} pass`}`);
  const out = [ckW, ckP, ckA, ckO];
  if (UNK) { let m = 0, bad = 0; for (const p of [...rows, ...GLYPH(sc)]) for (const v of SHODASHA) { m++; if (cellOf(p, v).signVaries !== engOpen(p, v)) bad++; }
    out.push(K.rule.check(`Open ${m - bad}/${m}`, !bad, `The cells drawn dotted (a sign the birth time decides) equal the engine's indeterminate vargas.<V>.<P> keys: ${bad} of ${m} differ`)); }
  return out;
}
/** The rule line at a fit step: in full; the tags in their short words (each tag's title keeps the whole); then
    without the formula's tail (“area = score”, or under an unknown time “solid = Σ of the day’s lowest points”: the
    caption and the title keep it). */
function rule(sc, cks, o = {}) {
  const vim = VS.vimshopaka; const W = ORDER[sc].map((v) => `${v} ${wFrac(D.weights[sc][v])}`).join(' · ');
  const tags = [{ t: `scheme ${SCHEMES[sc][1]}`, s: SCHEMES[sc][1], xs: SCHEMES[sc][0], title: `${SCHEMES[sc][1]}: ${ORDER[sc].length} vargas, weights: ${weightSource(sc)}: ${W}` }];
  if (sc === 'saptavarga') { const s = SAPTA[vim.saptavargaWeights] || [vim.saptavargaWeights, 'unv', 'an unknown table'];
    tags.push({ t: s[0], s: s[0].replace(/[’']s weights/, '').replace(/ weights/, ''), kind: s[1], title: `vargas.vimshopaka.saptavargaWeights = ${vim.saptavargaWeights}: ${s[2]}; vargas §7.1. Weights: ${W}. D7's place differs from the Daśavarga's, so on a scheme change it leaves and re-enters rather than crossing columns.` }); }
  tags.push(vim.dignityMode === 'ownOrRelationship'
    ? { t: 'viśva by relation', s: 'by relation', title: `vargas.vimshopaka.dignityMode = ownOrRelationship (vargas §7.2): viśva ${VT.own} in an own sign, else the compound relation to the sign lord (${['greatFriend', 'friend', 'neutral', 'enemy', 'greatEnemy'].map((k) => `${REL[k]} ${VT[k]}`).join(', ')}; the engine's VISHWA_POINTS, checked by the generator). Exaltation and debilitation are shown (↑ ↓), not scored.` }
    : { t: vim.dignityMode, kind: 'unv', title: `vargas.vimshopaka.dignityMode = ${vim.dignityMode} (UNVERIFIED, vargas §7.2)` });
  tags.push({ t: 'grades BPHS 7.26–27 · edges unverified', s: 'grade edges unverified', xs: 'edges unverified', kind: 'unv', title: `vargas.vimshopaka.grading = ${vim.grading}: the ${NB} grade words of BPHS 7.26–27 (vargas §7.3), display only. ${bandText()} (${EDGE_CONV}).` });
  tags.push({ t: 'same sign as D1', xs: 'same as D1', kind: 'modern', title: `Outline: the varga sign equals the D1 sign, in every varga, as the Matrix outlines it (DESIGN §5 Vargas, vargaView.ts matrixRows). In ${VG_CHARTS.join(', ')} this is vargottama (vargas §6); in the other vargas it is a modern usage, UNVERIFIED as classical (vargas §6).` });
  if (UNK) tags.push({ t: 'birth time unknown', s: 'time unknown', kind: 'unv', title: 'The engine computes the chart for local noon as a working assumption and lists what the birth time decides (indeterminate). The strata draw the whole birth day instead (tools/gen_04-varga-strata.py walks it: every varga sign change, the oracle on every interval, the engine at every midpoint): dotted, what the time decides; the score, its range over the day. The engine gives no Viṃśopaka range itself (request VA2).' });
  for (const v of ORDER[sc]) if (method(v) !== 'parashara') tags.push({ t: `${v} ${method(v)}`, title: `${v} method (VargaPosition.method)` });
  if (o.short) for (const g of tags) { const w = (o.xs && g.xs) || g.s; if (w) { g.title = `${g.t}: ${g.title}`; g.t = w; } }
  const tail = UNK ? (o.xs ? 'solid = Σ lowest points' : 'solid = Σ of the day’s lowest points') : 'area = score';
  return { what: `${sa('Viṃśopaka')} = Σ weight × ${sa('viśva')} / 20${o.noTail ? '' : ` · ${tail}`}`, whatText: `Viṃśopaka = Σ weight × viśva / 20 · ${tail}`, source: 'vargas §7.2–7.3', tags, checks: cks };
}
/** Fit the rule line (§1.1.5, §1.9: the rule and its source stay on the instrument): the tags take their short words
    first, then their shortest ("Ṣoḍaśa", "edges unverified", "same as D1"; the long words in each tag's title), then
    the checks collapse into one "n checks" item, and only then the formula's tail goes ("area = score": held at 1280
    and up, pageAudit; an unknown time's "solid = Σ lowest points" may go, the card's caption says it); the source goes only if even that does not fit (never at 1280 and up: the gate's
    spill test). The kit's own ladder drops the
    source first, so this page runs its own, with the gate's strict fit test (no ½ px of overflow). */
function setRule(sc, cks) {
  const ruleEl = document.querySelector(`[data-rule="${ID}"]`); if (!ruleEl) return;
  const over = (el) => { const f = el && K.audit.textFit(el); return f ? f.over : 0; };
  const strict = () => ruleEl.scrollWidth <= ruleEl.clientWidth && over(ruleEl) <= 0.05 && over(ruleEl.querySelector('.rl-what')) <= 0.05;
  const collapse = () => { const cs = [...ruleEl.querySelectorAll('.rl-chk')]; const box = ruleEl.querySelector('.rl-checks'); if (!box || cs.length < 2) return; const ok = cs.every((x) => !x.classList.contains('fail'));
    box.innerHTML = `<span class="rl-chk${ok ? '' : ' fail'}" title="${esc(cs.map((x) => x.title).join('\n'))}"><b>${cs.length} checks</b>${J.ico(ok ? 'check' : 'x', 's10')}</span>`; };
  const put = (lvl, chk) => { const rl = rule(sc, cks, lvl); ruleEl.innerHTML = K.rule.line(rl); const w = ruleEl.querySelector('.rl-what'); if (w) w.setAttribute('title', `Rule · ${rl.whatText} · ${rl.source}`); if (chk) collapse(); };
  for (const [lvl, chk] of [[{}, false], [{ short: true }, false], [{ short: true, xs: true }, false], [{ short: true, xs: true }, true], [{ short: true, xs: true, noTail: true }, true]]) { put(lvl, chk); if (strict()) return; }
  const src = ruleEl.querySelector('.rl-src'); if (src) src.remove();
}

/* ---------------------------------------------------------------------------------------------
   Render (cold with audits, or a MORPH frame) into one persistent <svg>
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
const svgOf = () => { const el = body(); return el && el.querySelector(':scope > svg.inst.strata'); };
const morphing = () => K.motion.active.has(MKEY);
/** The keyboard's cell: the cursor's (focus graha × column), else the stop the kit picked. */
function cursorCell(svg) { const f = focusId(); return (f && svg.querySelector(`.hit[data-key="${CSS.escape(`${f}:${st.col}`)}"]`)) || null; }
/** The stratum nearest a focus that is not one (the Lagna: the first; Rāhu, Ketu: the last; a house or nothing: the
    first): where the roving stop stands and the first arrow key lands. */
const nearRow = (f, rows) => (rows.includes(f) ? f : f === 'Ra' || f === 'Ke' ? rows[rows.length - 1] : rows[0]);
/** Roving tabindex (one Tab stop): the cursor's cell holds it; with a focus that is not a scored graha, the nearest
    stratum's cell in the cursor's column (never a stop left from an earlier drawing). */
function roveCursor(svg) { const cur = cursorCell(svg) || svg.querySelector(`.hit[data-key="${CSS.escape(`${nearRow(focusId(), STRATA(st.sc))}:${st.col}`)}"]`) || svg.querySelector('.hit[data-key]'); if (!cur) return null;
  for (const h of svg.querySelectorAll('.hit[tabindex]')) { const t = h === cur ? '0' : '-1'; if (h.getAttribute('tabindex') !== t) h.setAttribute('tabindex', t); }
  svg.querySelectorAll('.hit[aria-selected]').forEach((h) => { if (h !== cur) h.removeAttribute('aria-selected'); }); if (cursorCell(svg)) cur.setAttribute('aria-selected', 'true'); return cur; }
const kbdIn = (svg) => { const a = document.activeElement; return !!(svg && a && a !== svg && svg.contains(a)); };
function paint(el, S, label, cold) {
  let svg = svgOf(); const had = kbdIn(svg);
  const html = S.svg({ label, cls: 'strata', role: 'grid' }).replace(/<g class="l-(back|fill|line|ink|text|top)">/g, '<g class="l-$1" aria-hidden="true">');
  if (!svg) { el.innerHTML = `${html}<div class="sr-only" aria-live="polite" data-live></div>`; svg = svgOf(); svg.setAttribute('aria-roledescription', 'Viṃśopaka strata'); if (st.usel) svg.classList.add('usel'); }
  else { svg.setAttribute('width', S.W); svg.setAttribute('height', S.H); svg.setAttribute('viewBox', `0 0 ${S.W} ${S.H}`); svg.setAttribute('aria-label', label);
    svg.innerHTML = html.slice(html.indexOf('>') + 1, html.lastIndexOf('</svg>')); }
  if (!cold) { if (had) st.refocus = true; return svg; }
  const cur = roveCursor(svg);
  const a = document.activeElement; if (cur && (had || (st.refocus && (!a || a === document.body)))) { cur.focus({ preventScroll: true }); reveal(cur); } st.refocus = false;
  return svg;
}
const cssEase = (name, dflt) => { const v = getComputedStyle(document.documentElement).getPropertyValue(`--ease-${name}`); const m = /cubic-bezier\(([^)]+)\)/.exec(v); return K.bezier(...(m ? m[1].split(',').map(parseFloat) : dflt)); };
/** Only the shown view is laid out, drawn and audited, with one exception: while the Grid shows, the Strata view keeps
    its exact layout box, unseen (the Grid and the Strata share the canvas geometry: no inspector), so the strata are
    drawn there as they will show and switching is instant. The Matrix view docks the inspector and narrows the canvas:
    there the Strata and the Grid are not laid out at all (display none) and are drawn again, at their real size, when
    shown. */
const preStrata = () => st.view === 'grid';
const drawable = (el) => !!el && K.card.open(ID) && (st.view === 'strata' || preStrata()) && !!el.getClientRects().length && el.clientWidth >= 200;
/** J.tw (chart.js) measures one text per call on a probe whose font it sets each time: a change of font re-resolves
    the probe's style, and a cold drawing alternates fonts text by text (key, weight, label, numeral …). So before the
    first drawing of a varga set, the texts it measures are measured here, grouped by font: the same calls into the
    same cache (J.tw's own), in a cheaper order. Only the order changes: a text not listed here is measured where it is
    drawn, as before. */
const WARM = new Set();
function warmTw(sc) {
  if (WARM.has(sc)) return; WARM.add(sc);
  const rows = STRATA(sc), cells = [...rows, ...GLYPH(sc)].flatMap((p) => ORDER[sc].map((v) => cellOf(p, v))); const by = new Map();
  const add = (f, ts) => { let m = by.get(f); if (!m) by.set(f, (m = new Set())); for (const t of ts) if (t) m.add(String(t)); };
  add(F.key, ORDER[sc]); add(F.lord, PLANETS.map((p) => LB.graha(p)));
  add(F.w, ORDER[sc].map((v) => wFrac(D.weights[sc][v]))); add(F.hd, ['Score']); add(F.sg, cells.flatMap(labelForms));
  add(F.g, PLANETS.map((p) => LB.graha(p))); add(F.sc, rows.map((p) => fR(scoreOf(sc, p), fScore)));
  add(F.gn, PLANETS.map((p) => LB.grahaName(p))); add(F.wk, ['Varga', 'Weight', 'of 20']); add(F.ax, ['20', '10', '0']);
  add(F.gr, ['not scored', ...GB.bands.flatMap((b) => [gradeWord(b.grade), rankText(b.grade)]), ...rows.filter((p) => gradesOf(sc, p).length > 1).map((p) => spanLabel(gradesOf(sc, p)))]);
  add('400 12px Inter', rows.map((p) => fR(scoreOf(sc, p), fScore).replace(/[0-9]/g, '0')));
  for (const [f, ts] of by) for (const t of ts) J.tw(t, f);
}
function render(o = {}) {
  const el = body(); if (!drawable(el)) return;
  if (morphing() && !o.final) return;
  warmTw(st.sc); const g = geometry(el); const t0 = performance.now();
  const S = build(g, { sc: st.sc, cols: coldCols(st.sc), e: null });
  const cks = checks(st.sc, S, g); setRule(st.sc, cks);
  if (K.rule.withhold(ID, el, cks, 'beside it')) { st.S = null; return cks; }
  paint(el, S, UNK
    ? `Varga Strata, ${SCHEMES[st.sc][1]}, birth time unknown: for each graha a skyline, column width the varga's weight; the solid height is the lowest viśva the birth day allows in that varga and the dotted band above it reaches the highest; the two level lines are the day's lowest and highest score, ending at the range`
    : `Varga Strata, ${SCHEMES[st.sc][1]}: for each graha a skyline, column width the varga's weight, height its viśva; the filled area is the score, and the level line, the skyline's mean height, ends at it`, true);
  st.S = S;
  kitAudit(); scheduleAudit(); rehover();
  return cks;
}
/** The spoken list (§1.7 Proof, "Copy as text"; T-A11Y): the scheme and its weights, then one line per graha (its
    score and grade, then every cell in column order), then the unscored nodes. */
function spokenLines(sc) {
  const out = [`Varga Strata, ${SCHEMES[sc][1]}: ${ORDER[sc].length} vargas; weights ${ORDER[sc].map((v) => `${v} ${wFrac(D.weights[sc][v])}`).join(', ')}; Σ 20. Each score is out of 20; its band counts the grades of BPHS 7.26–27 lowest first.${UNK ? ' The birth time is unknown: a value it decides is given over the whole birth day.' : ''}`];
  for (const p of STRATA(sc)) out.push(`${rowName(p, sc)}. ${ORDER[sc].map((v) => { const cl = cellOf(p, v); const pr = ptsOf(sc, p, v);
    return `${v} ${signWords(cl)}, viśva ${cl.vVaries ? `${cl.vmin} to ${cl.vmax}` : cl.vmin}, weight ${wFrac(D.weights[sc][v])}, ${isR(pr) ? `${fPts(pr.min)} to ${fPts(pr.max)}` : fPts(pr.min)} points${cl.lord && lordCol(v) ? `, lord ${GR[cl.lord].en}` : ''}${cl.arrow ? `, ${cl.display}` : ''}${cl.same === true && v !== 'D1' ? ', same sign as D1' : ''}`; }).join('; ')}.`);
  for (const p of GLYPH(sc)) out.push(`${GR[p].en}, not scored: ${ORDER[sc].map((v) => `${v} ${signWords(cellOf(p, v))}`).join('; ')}.`);
  return out;
}
/** The kit's audits (instrument, T-EQ against the side card), on every cold render; their time is the kit's, not the
    first paint's. */
function kitAudit() {
  // at boot the side card is drawn in after(), whose setView render draws this same drawing again and audits it with
  // its companion: the mount's own drawing is not audited twice
  const side = document.querySelector('.vside'); if (!side || !side.querySelector('table.vst')) return;
  const svg = svgOf(); if (!svg || !st.S) return; const sc = st.sc; const rows = STRATA(sc), glyphs = GLYPH(sc); const all = rows.concat(glyphs);
  // what the label rule (T1-04) hides, from the cold widths, independently of the drawing: a label no form of which
  // fits its column (allowed for an open cell, whose underline stays, and for a Devanagari abbreviation)
  const wOf = Object.fromEntries(st.S.cols.map((col) => [col.v, col.w])); const shown = (p, v) => !pickLabel(cellOf(p, v), wOf[v]).none;
  const lords = rows.reduce((s, p) => s + ORDER[sc].filter((v) => lordCol(v) && cellOf(p, v).lord !== undefined && cellOf(p, v).arrow !== undefined).length, 0);
  const arrows = rows.reduce((s, p) => s + ORDER[sc].filter((v) => { const a = engArrow(p, v); return a && (!lordCol(v) || cellOf(p, v).lord !== undefined); }).length, 0);
  const outlines = all.reduce((s, p) => s + ORDER[sc].filter((v) => engSame(p, v) === true && shown(p, v)).length, 0);
  const expect = { columns: ORDER[sc].length, strata: rows.length, glyphRows: glyphs.length, levelLines: rows.reduce((s, p) => s + (isR(scoreOf(sc, p)) ? 2 : 1), 0), lords, arrows, sameOutlines: outlines, weights: ORDER[sc].length,
    signLabels: all.reduce((s, p) => s + ORDER[sc].filter((v) => shown(p, v)).length, 0) };
  if (UNK) { expect.openBands = rows.reduce((s, p) => s + ORDER[sc].filter((v) => cellOf(p, v).vVaries).length, 0); expect.openLabels = all.reduce((s, p) => s + ORDER[sc].filter((v) => engOpen(p, v)).length, 0); }
  K.audit.instrument(ID, svg, st.S, { expect });
  K.audit.eq(ID, svg, side, ['score', 'text', 'grade']);
  const V = window.__verify.instruments[ID]; V.eqKit = V.eqChecked || 0; V.leaders = st.S.leaders; V.layout = { top0: G.top0, gap: G.gap, h: G.h, glyphH: G.glyphH, legH: G.legH, lift: r3(G.lift), legGap: r3(G.legGapNow) }; V.labelsRuled = st.S.hid.size;
  if (V.counts.labelsHidden) window.__errors.push(`strata: ${V.counts.labelsHidden} labels do not fit their columns`);
}
/** The page's own audits (after the keys rest): the T1-04 geometry, the outline clearances, the frame teeth, the cell
    T-EQ against the Matrix and the side card's table, the companions' clip test. */
function audit() {
  const el = body(); const svg = svgOf(); if (!svg || !st.S || !drawable(el)) return; const g = geometry(el); const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {});
  geomAudit(svg, g, V); clearAudit(st.S, V, 'strata geometry'); V.needles = needleAudit(st.S, 'strata geometry'); hierAudit(svg, V); scoreAudit(el, g, V);
  V.eqPage = eqAudit(svg); V.eqChecked = (V.eqKit || 0) + V.eqPage;
}
/** The score column, proved for every varga set (round 4: on the polar chart the Ṣaḍvarga set, one click away, ran
    Saturn's grade word into Rāhu's "not scored"): the set drawn, from the drawing's own boxes (S.scoreCol), and all
    four laid out unseen at this card's size (vLayout for the set, then scoreZone and scoreBlock into a scratch scene,
    as build draws them: dlgProbe does the same for the dialog's steps), so every load proves every set. Each block
    has a place and lies inside its stratum's zone and inside the column; any two texts of different rows (the head's
    "Score / of 20" and the node rows' "not scored" with them) are ≥ G.clr apart where they share x; and in each set
    every score from 5 to 20, not only this chart's, has a place (the sweep).
    V.scoreCol[set] = { minGap, placed: the blocks set over or split, sweep: { tried, miss } }. */
function scoreAudit(el, gNow, V) {
  const bad = (m) => window.__errors.push(`strata score column: ${m}`); const R = {};
  const check = (tag, g, blocks, others) => {
    const all = [...blocks.flatMap((b) => b.boxes.map((x) => ({ r: b.p, x }))), ...others]; let min = Infinity;
    for (const b of blocks) { if (!b.mode) bad(`${tag}: ${b.p}'s block has no place in its zone ${r3(b.zone[0])}–${r3(b.zone[1])}`);
      for (const x of b.boxes) { if (x[1] < b.zone[0] - 1e-6 || x[3] > b.zone[1] + 1e-6) bad(`${tag}: a text of ${b.p} at ${r3(x[1])}–${r3(x[3])} leaves its zone ${r3(b.zone[0])}–${r3(b.zone[1])}`);
        if (x[0] < g.xs - 1e-6 || x[2] > g.W + 1e-6) bad(`${tag}: a text of ${b.p} at x ${r3(x[0])}–${r3(x[2])} leaves the column ${r3(g.xs)}–${g.W}`); } }
    for (let a = 0; a < all.length; a++) for (let c = a + 1; c < all.length; c++) { const A = all[a], C = all[c]; if (A.r === C.r || (A.fixed && C.fixed) || Math.min(A.x[2], C.x[2]) - Math.max(A.x[0], C.x[0]) <= 0) continue;
      const gap = Math.max(C.x[1] - A.x[3], A.x[1] - C.x[3]); min = Math.min(min, gap);
      if (gap < G.clr - 1e-6) bad(`${tag}: texts of ${A.r} and ${C.r} ${r3(gap)} px apart (≥ ${G.clr} px)`); }
    return { minGap: min === Infinity ? null : r3(min), placed: Object.fromEntries(blocks.filter((b) => b.mode !== 'under').map((b) => [b.p, b.mode])) };
  };
  // the head's two texts and the node rows' "not scored", as build places them (fixed furniture: their spacing among
  // themselves is vLayout's; each keeps G.clr from every score block)
  const othersOf = (S, g, nR, nG) => { const o = [];
    for (const [t, y, f] of [['Score', G.keyY, F.hd], ['of 20', G.wY, F.wk]]) o.push({ r: 'head', fixed: true, x: S.text('text', g.xs, y, [[t, f]], 'm', { vc: true }).box });
    const yNodes = G.top0 + G.pitch * nR - G.lift; for (let k = 0; k < nG; k++) o.push({ r: `node ${k + 1}`, fixed: true, x: S.text('text', g.xs, yNodes + G.glyphH * k + G.glyphC, [['not scored', F.gr]], 'm', { vc: true }).box });
    return o; };
  if (st.S && st.S.scoreCol) R.drawn = check(`drawn ${SCHEMES[st.S.sc][0]}`, gNow, st.S.scoreCol, othersOf(new K.Scene(ID, gNow.W, gNow.H), gNow, STRATA(st.S.sc).length, GLYPH(st.S.sc).length));
  const G0 = { ...G }; const sc0 = st.sc;
  try {
    for (const sc of SCH) { st.sc = sc; const x0 = G.keyW + G.axW; const at = (W) => ({ W, x0, S: W - x0 - G.gapS - G.scoreW, x1: W - G.gapS - G.scoreW, xs: W - G.scoreW });
      // the body as geometry() measures it, without touching it: a set whose strata would not fit scrolls at the height it needs
      const W = Math.floor(el.clientWidth + (el.classList.contains('vscroll') ? el.offsetWidth - el.clientWidth : 0)); let H = Math.floor(el.clientHeight);
      let L = vLayout(H, leads(at(W))); if (L.short) { H = L.need; L = vLayout(H, leads(at(W))); } const g = { ...at(W), H };
      const S0 = new K.Scene(ID, g.W, g.H); const rows = STRATA(sc), nG = GLYPH(sc).length;
      const blocks = rows.map((p, i) => { const zone = scoreZone(i, rows.length, nG, g.H); const yB = G.top0 + G.pitch * i + G.labH + G.h;
        const b = scoreBlock(S0, g, sc, p, yB, zone, false, () => {}); return { p, i, mode: b.mode, zone, boxes: b.boxes }; });
      R[sc] = check(`${SCHEMES[sc][0]} (unseen)`, g, blocks, othersOf(S0, g, rows.length, nG));
      // every score a graha can have, not only this chart's (Viṃśopaka 5 to 20: viśva is never under 5): each
      // stratum's numeral at every ½ px of its band from 20 down to 5, with one line and with two, has a place in its
      // zone (inside it, it keeps G.clr from every other row by construction)
      const [t12, b12] = vbox(F.sc); let tried = 0, miss = 0;
      rows.forEach((p, i) => { const zone = scoreZone(i, rows.length, nG, g.H); const yB = G.top0 + G.pitch * i + G.labH + G.h;
        for (let y = yB - G.h; y <= yB - G.h / 4 + 1e-9; y += 0.5) for (const n of [1, 2]) { tried++; if (scorePlace([0, y + t12, 0, y + b12], n, zone).mode) continue;
          if (++miss <= 3) bad(`${SCHEMES[sc][0]} (unseen): a score of ${r3((20 * (yB - y)) / G.h)} in row ${i + 1} would have no place for ${n} line${n > 1 ? 's' : ''} in its zone ${r3(zone[0])}–${r3(zone[1])}`); } });
      R[sc].sweep = { tried, miss }; }
  } finally { st.sc = sc0; Object.assign(G, G0); }
  V.scoreCol = R;
}
/** The data leads the furniture (§1.5; I6 under Increase Contrast): the step edge's contrast on --chart-fill is ≥
    1.75 × that of every furniture stroke drawn (dividers, band top, base and sides, grade ticks, leaders), and its
    width ≥ theirs + 0.5 px, in both schemes and under prefers-contrast: more (colours as rendered, with opacity). */
const HIER = 1.75; const FURN = ['st-div', 'st-top', 'st-base', 'st-side', 'st-tick', 'st-fan'];
const rgbOf = (t) => { t = String(t).trim(); let m = /^#([0-9a-f]{6})$/i.exec(t); if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).concat(1);
  m = /^rgba?\(([^)]+)\)$/.exec(t); if (m) { const v = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; } return null; };
const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function hierAudit(svg, V) {
  const bad = (m) => window.__errors.push(`strata hierarchy: ${m}`); const bg = rgbOf(getComputedStyle(svg).getPropertyValue('--chart-fill'));
  if (!bg) { bad('--chart-fill is not a colour this audit reads'); return; }
  const ink = (el) => { const c = getComputedStyle(el); const col = rgbOf(c.stroke); if (!col) return null; let a = col[3] * parseFloat(c.strokeOpacity || 1); for (let e = el; e && e !== svg; e = e.parentElement) a *= parseFloat(getComputedStyle(e).opacity);
    return { r: ratio(col.slice(0, 3).map((x, i) => x * a + bg[i] * (1 - a)), bg), w: parseFloat(c.strokeWidth) }; };
  const edge = svg.querySelector('path.st-e'); const E = edge && ink(edge); if (!E) { bad('no step edge to read'); return; }
  const H = { edge: +E.r.toFixed(2), edgeW: E.w, furniture: {} };
  for (const cls of FURN) { const el = svg.querySelector(`.${cls}`); if (!el) continue; const f = ink(el); if (!f) { bad(`.${cls}: its stroke is not a colour this audit reads`); continue; }
    H.furniture[cls] = [+f.r.toFixed(2), f.w];
    if (E.r < HIER * f.r - 1e-9) bad(`the step edge (${E.r.toFixed(2)} : 1) does not lead .${cls} (${f.r.toFixed(2)} : 1): it needs ≥ ${HIER} × its contrast`);
    if (E.w < f.w + 0.5 - 1e-9) bad(`the step edge (${E.w} px) is not wider than .${cls} (${f.w} px) by 0.5 px`); }
  V.hier = H;
}
/** MORPH frames (?frame=, __setFrame): the instrument audit without the cold-only counts, the outline clearances, the
    full-ink teeth test and the white-slit test. */
function auditFrame(S) { const svg = svgOf(); if (!svg || !S) return; K.audit.instrument(ID, svg, S, {}); const V = window.__verify.instruments[ID];
  clearAudit(S, V, 'strata frame'); V.frameNeedles = needleAudit(S, 'strata frame'); V.frameNotches = S.notches; V.frameLeaders = S.counts.frameLeaders || 0;
  if (S.notches) window.__errors.push(`strata frame: ${S.notches} white slits under 4 px wide left in the fill`); }
function needleAudit(S, tag) { let n = 0; for (const [p, drawn] of Object.entries(S.edges || {})) for (const q of needles(drawn)) { n++; window.__errors.push(`${tag}: ${p} full-ink skyline segments ${q[1] > q[0] ? q[1] - q[0] : q[0] - q[1]} px apart at x ${q[0]} / ${q[1]} (overlap ${q[2]} px; ≥ 4 px)`); } return n; }
/** Every same-sign outline keeps ≥ 1 px of clear space from the band top, the base, the side edges, the skyline edge,
    the leaders and the level line, and ≥ 1 px of white between its stroke and the letters' ink on every side. */
const CLEAR = { 'st-top': 0.5, 'st-base': 0.5, 'st-side': 0.5, 'st-e': 0.75, 'st-fan': 0.5, 'st-lvl': 0.5 };
function clearAudit(S, V, tag) {
  if (S.sw) { CLEAR['st-e'] = S.sw[0] / 2; CLEAR['st-lvl'] = S.sw[1] / 2; }
  const O = S.outl || []; const boxes = O.map((o) => [o.box[0] - 0.5, o.box[1] - 0.5, o.box[2] + 0.5, o.box[3] + 0.5]);
  const gapOf = (sb, b) => { const dx = Math.max(0, sb[0] - b[2], b[0] - sb[2]), dy = Math.max(0, sb[1] - b[3], b[1] - sb[3]); return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy); };
  let min = Infinity, cur = Infinity;
  for (const s of S.strokes) { const hw = s.cls === 'st-cur' ? 0.75 : CLEAR[s.cls]; if (hw === undefined) continue;
    for (const q of s.segs) { const sb = [Math.min(q[0], q[2]) - hw, Math.min(q[1], q[3]) - hw, Math.max(q[0], q[2]) + hw, Math.max(q[1], q[3]) + hw];
      for (const b of boxes) { const gap = gapOf(sb, b);
        if (s.cls === 'st-cur') { cur = Math.min(cur, gap); continue; }
        if (gap < min) min = gap; if (gap < 1 - 1e-6) window.__errors.push(`${tag}: a same-sign outline at ${r3(b[0])}, ${r3(b[1])} is ${r3(gap)} px from .${s.cls} (≥ 1 px)`); } } }
  let ink = Infinity;
  for (const o of O) { const [l, r, asc, dsc] = inkX(o.ab); const base = o.c + 3.635; const ib = [o.x0 + l, base - asc, o.x0 + r, base + dsc];
    const gs = [ib[0] - (o.box[0] + 0.5), (o.box[2] - 0.5) - ib[2], ib[1] - (o.box[1] + 0.5), (o.box[3] - 0.5) - ib[3]]; const gg = Math.min(...gs); ink = Math.min(ink, gg);
    if (gg < 1 - 1e-6) window.__errors.push(`${tag}: the outline of “${o.ab}” at ${r3(o.box[0])}, ${r3(o.box[1])} keeps ${r3(gg)} px of white to its ink (≥ 1 px; left, right, top, bottom ${gs.map(r3).join(', ')})`); }
  let adj = Infinity; const rows = new Map(); for (const o of O) { const k = r3(o.c); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(o.box); }
  for (const bs of rows.values()) { bs.sort((a, b) => a[0] - b[0]); for (let i = 1; i < bs.length; i++) adj = Math.min(adj, (bs[i][0] - 0.5) - (bs[i - 1][2] + 0.5)); }
  V.outlineClearMin = min === Infinity ? null : r3(min); V.outlineInkMin = ink === Infinity ? null : r3(ink); V.outlineGapMin = adj === Infinity ? null : r3(adj); V.cursorOutlineMin = cur === Infinity ? null : r3(cur);
}
/** T1-04 tests, read back from the drawn SVG: the columns from the drawn area path (its H edges and V tops): Σ w = S ±
    0.5 px; w_j = S·weight/20 ± 0.25 px; step = h·viśva/20 ± 0.25 px (the floor); area / (S·h) = Σ points / 20 ±
    1e-4; every level line at its data-score ± 0.25 px and the set of them the score (or its range); every dotted band
    from the floor to the day's highest viśva ± 0.25 px; columns = contributions.length; every lord and arrow inside
    its own step; a step top stroked unless its clear gap to a level line is under 1.5 px (nearLevel, from the drawn
    stroke widths: then the level alone marks it); the grade-band ticks at the engine's edges; the
    cells tile each stratum (Σ of their areas = the stratum's) and each holds a 24 × 24 square. */
function geomAudit(svg, g, V) {
  const sc = st.sc; const R = { wSumErr: 0, wErrMax: 0, stepErrMax: 0, areaErrMax: 0, levelErrMax: 0, bandErrMax: 0, tickErrMax: 0, cellTileErrMax: 0, cellMinSq: Infinity, cols: {}, levelKnockPx: {}, marksOutside: 0 }; const bad = (m) => window.__errors.push(`strata geometry: ${m}`);
  for (const p of STRATA(sc)) {
    const path = svg.querySelector(`path.st-f[data-g="${p}"]`); const yB = +path.dataset.yb; const d = path.getAttribute('d');
    const x0 = +/^M([-\d.]+)/.exec(d)[1]; const cols = []; let xa = x0;
    for (const m of d.matchAll(/V([-\d.]+)H([-\d.]+)/g)) { cols.push({ xa, xb: +m[2], top: +m[1] }); xa = +m[2]; }
    R.cols[p] = cols.length; if (cols.length !== ENG[sc][p].contributions.length) bad(`${p}: ${cols.length} columns drawn, contributions ${ENG[sc][p].contributions.length}`);
    R.wSumErr = Math.max(R.wSumErr, Math.abs(cols.reduce((s, q) => s + q.xb - q.xa, 0) - g.S));
    cols.forEach((q, j) => { const v = ORDER[sc][j]; const cl = cellOf(p, v); R.wErrMax = Math.max(R.wErrMax, Math.abs(q.xb - q.xa - (g.S * D.weights[sc][v]) / 20)); R.stepErrMax = Math.max(R.stepErrMax, Math.abs(yB - q.top - (G.h * cl.vmin) / 20)); });
    const ar = drawnAreas({ rows: [{ p, d, yB }] }, g)[p]; const lo = ORDER[sc].reduce((s, v) => s + ptsOf(sc, p, v).min, 0); R.areaErrMax = Math.max(R.areaErrMax, Math.abs(ar - lo / 20));
    const r = scoreOf(sc, p); const lv = [...svg.querySelectorAll(`line.st-lvl[data-g="${p}"]`)];
    const want = new Set([String(r.min), ...(isR(r) ? [String(r.max)] : [])]); const got = new Set(lv.map((ln) => ln.dataset.score));
    if (want.size !== got.size || [...want].some((x) => !got.has(x))) bad(`${p}: level lines at ${[...got].join(', ')}, the score is ${[...want].join(' to ')}`);
    for (const ln of lv) R.levelErrMax = Math.max(R.levelErrMax, Math.abs(+ln.getAttribute('y1') - (yB - (G.h * +ln.dataset.score) / 20)));
    // the stroked skyline, read back: a column's top is stroked exactly when no level line lies within 2 px of it
    const segs = []; for (const e of svg.querySelectorAll(`path.st-e[data-g="${p}"]`)) { let a = null; for (const m of e.getAttribute('d').matchAll(/([ML])([-\d.]+) ([-\d.]+)/g)) { const q = [+m[2], +m[3]]; if (m[1] === 'L' && a) segs.push([a[0], a[1], q[0], q[1]]); a = q; } }
    const lvY = [...new Set(lv.map((ln) => +ln.getAttribute('y1')))]; let knock = 0;
    const eEl = svg.querySelector(`path.st-e[data-g="${p}"]`); const eW = eEl ? parseFloat(getComputedStyle(eEl).strokeWidth) : NaN; const lW = lv.length ? parseFloat(getComputedStyle(lv[0]).strokeWidth) : NaN;
    if (!(eW > 0) || !(lW > 0)) bad(`${p}: the step edge's or the level line's drawn width is unknown`); R.strokeW = [eW, lW];
    for (const q of cols) { const near = lvY.some((y) => nearLevel(q.top - y, eW, lW)); const drawn = segs.some((sg) => Math.abs(sg[1] - q.top) < 1e-3 && Math.abs(sg[3] - q.top) < 1e-3 && Math.min(sg[0], sg[2]) <= q.xa + 1e-3 && Math.max(sg[0], sg[2]) >= q.xb - 1e-3);
      if (near) knock += q.xb - q.xa; if (near === drawn) bad(`${p}: a step top at ${r3(q.top)} is ${drawn ? `stroked under ${G.lvlClear} px of clear gap from a level line (a doubled rule)` : `not stroked, though every level line is ${G.lvlClear} px clear of it`}`); }
    R.levelKnockPx[p] = r3(knock);
    for (const b of svg.querySelectorAll(`path.st-u[data-g="${p}"]`)) { const m = /^M([-\d.]+) ([-\d.]+)H([-\d.]+)V([-\d.]+)/.exec(b.getAttribute('d')); R.bandErrMax = Math.max(R.bandErrMax, Math.abs(+m[2] - (yB - (G.h * +b.dataset.vmax) / 20)), Math.abs(+m[4] - (yB - (G.h * +b.dataset.vmin) / 20))); }
    for (const tk of svg.querySelectorAll(`line.st-tick[data-g="${p}"]`)) { R.tickErrMax = Math.max(R.tickErrMax, Math.abs(+tk.getAttribute('y1') - (yB - (G.h * +tk.dataset.x) / 20)), Math.abs(+tk.getAttribute('x1') - g.x1)); }
    for (const m of svg.querySelectorAll(`.st-lord[data-g="${p}"], path.st-arw[data-g="${p}"]`)) { const b = m.getBBox(); const j = ORDER[sc].indexOf(m.dataset.v); const q = cols[j];
      if (!q || b.y < q.top - 1e-6 || b.y + b.height > yB + 1e-6 || b.x < q.xa || b.x + b.width > q.xb) { R.marksOutside++; bad(`${p} ${m.dataset.v}: its mark leaves its step`); } }
    // the cells: their rectangles tile the stratum (no gap, no overlap) and each holds a 24 × 24 square
    const cells = [...svg.querySelectorAll(`path.hit[data-g="${p}"]`)]; let area = 0; const rects = [];
    for (const h of cells) { let sq = 0; for (const m of h.getAttribute('d').matchAll(/M([-\d.]+) ([-\d.]+)H([-\d.]+)V([-\d.]+)H/g)) { const w = +m[3] - +m[1], hh = +m[4] - +m[2]; area += w * hh; rects.push([+m[1], +m[2], +m[3], +m[4]]); sq = Math.max(sq, Math.min(w, hh)); } R.cellMinSq = Math.min(R.cellMinSq, sq); }
    const yL = yB - G.h - G.labH; R.cellTileErrMax = Math.max(R.cellTileErrMax, Math.abs(area - g.S * (yB - yL)));
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i], b = rects[j]; if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.01 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.01) bad(`${p}: two cells overlap`); }
  }
  if (R.wSumErr > 0.5) bad(`Σ widths off by ${R.wSumErr} px`); if (R.wErrMax > 0.25) bad(`a width is off by ${R.wErrMax} px`);
  if (R.stepErrMax > 0.25) bad(`a step is off by ${R.stepErrMax} px`); if (R.areaErrMax > 1e-4) bad(`area off by ${R.areaErrMax}`); if (R.levelErrMax > 0.25) bad(`a level line is off by ${R.levelErrMax} px`);
  if (R.bandErrMax > 0.25) bad(`a dotted band is off by ${R.bandErrMax} px`); if (R.tickErrMax > 0.25) bad(`a grade-band tick is off by ${R.tickErrMax} px`);
  if (R.cellTileErrMax > 0.5) bad(`the cells do not tile a stratum (area off by ${r3(R.cellTileErrMax)} px²)`); if (R.cellMinSq < G.hit - 0.01) bad(`a cell holds no ${G.hit} × ${G.hit} square (largest ${r3(R.cellMinSq)} px)`);
  // the key's row stands ≥ 8 px clear of the last row above it (text boxes as drawn), never read as another node row;
  // only at the floor (the scale at hMin, the last furniture stage, the node rows' lead all given) may its gap give
  // way, and then to ≥ 4 px, its outline sample ≥ 2 px clear of every text above; the whole key (strokes and all)
  // inside the drawing
  const lgE = [...svg.querySelectorAll('[data-role="legend"]')].filter((e) => e.getClientRects().length);
  const ext = (e) => { const b = e.getBBox(); const sw = e.tagName === 'text' ? 0 : parseFloat(getComputedStyle(e).strokeWidth) / 2 || 0; return [b.y - sw, b.y + b.height + sw, b.height]; };
  const lg = lgE.filter((e) => e.tagName === 'text').map((e) => e.getBBox()).filter((b) => b.height > 0);
  const floorNow = G.h === hMin(st.sc) && G.glyphH === LAYOUTS[LAYOUTS.length - 1][2] && G.legH === LAYOUTS[LAYOUTS.length - 1][3];
  if (G.lift > 0.001 && !floorNow) bad(`the node rows rose ${r3(G.lift)} px off the floor`);
  if (G.legGapNow < G.legGap - 0.001 && !(floorNow && G.lift >= G.liftMax - 0.001)) bad(`the key's gap gave way (${r3(G.legGapNow)}) before the rest of the furniture`);
  if (lg.length) { const top = Math.min(...lg.map((q) => q.y)); const above = [...svg.querySelectorAll('text:not([data-role="legend"])')].map((e) => e.getBBox()).filter((b) => b.height > 0 && b.y < top);
    const low = above.length ? Math.max(...above.map((b) => b.y + b.height)) : NaN; const gapK = top - low; R.keyGap = r3(gapK);
    const needK = G.legGapNow < G.legGap - 0.001 ? 4 : G.legGap;
    if (!(gapK >= needK - 0.01)) bad(`the key's row is ${r3(gapK)} px below the last row's text (≥ ${needK})`);
    const oT = Math.min(...lgE.map((e) => ext(e)[0])), oB = Math.max(...lgE.map((e) => ext(e)[1])); R.keyOutGap = r3(oT - low); R.keyFoot = r3(g.H - oB);
    if (!(oT - low >= 2 - 0.01)) bad(`the key's marks reach ${r3(oT - low)} px under the last row's text (≥ 2)`);
    if (oB > svg.viewBox.baseVal.height + 0.01) bad(`the key's marks reach ${r3(oB - svg.viewBox.baseVal.height)} px past the drawing's foot`); }
  R.cellMinSq = r3(R.cellMinSq); V.geom = R;
}
/** T-EQ (§1.14): every instrument cell equals its companion cell. Strata (oracle) vs the Matrix (engine): sign (an open
    cell: its candidates), the open flag against the engine's indeterminate keys, arrow and same-as-D1 outline per graha
    × varga (both directions), the lord, the score, its printed string, its grade(s); the focus graha's cells vs the
    side card's table: sign, viśva, weight, points (value and printed string), and the total. Returns the count. */
function eqAudit(svg) {
  let n = 0; const bad = (m) => window.__errors.push(`instrument ${ID}: T-EQ ${m}`);
  const same = (a, b) => a === b || (a !== '' && a !== undefined && b !== undefined && isFinite(+a) && isFinite(+b) && Math.abs(+a - +b) <= 1e-9);
  const mtx = document.querySelector('table.mtx'); const vt = document.querySelector('.vside table.vtab'); const fid = focusId();
  const vt0 = document.querySelector('.vside table.vst');
  for (const h of svg.querySelectorAll('path.hit[data-v]')) {
    const { g, v } = h.dataset; const td = mtx && mtx.querySelector(`td[data-g="${g}"][data-v="${v}"]`); if (!td) { bad(`${g} ${v} has no Matrix cell`); continue; }
    n++; if (!same(h.dataset.sign, td.dataset.sign)) bad(`${g} ${v} sign ${h.dataset.sign} ≠ Matrix ${td.dataset.sign}`);
    if (UNK) { n++; if ((h.dataset.open === '1') !== engOpen(g, v)) bad(`${g} ${v}: drawn ${h.dataset.open === '1' ? 'open' : 'determined'}, the engine ${engOpen(g, v) ? 'lists it indeterminate' : 'does not'}`); }
    n++; if (h.dataset.same !== td.dataset.same) bad(`${g} ${v} same-as-D1 ${h.dataset.same} ≠ Matrix ${td.dataset.same}`);
    // the outline sits around the label: where the label rule hides the label (T1-04) the Matrix alone outlines it
    const drawnO = !!svg.querySelector(`rect.st-same[data-g="${g}"][data-v="${v}"]`); n++; const ruled = st.S && st.S.hid.has(`${g}:${v}`);
    if (ruled ? drawnO : drawnO !== (td.dataset.same === '1')) bad(`${g} ${v} outline drawn ${drawnO}, Matrix ${td.dataset.same}${ruled ? ' (its label is hidden by the label rule)' : ''}`);
    n++; if (h.dataset.arrow !== td.dataset.arrow) bad(`${g} ${v} arrow “${h.dataset.arrow}” ≠ Matrix “${td.dataset.arrow}”`);
    const drawnA = svg.querySelector(`path.st-arw[data-g="${g}"][data-v="${v}"]`); const lord = svg.querySelector(`text.st-lord[data-g="${g}"][data-v="${v}"]`); n++;
    if (lordCol(v)) { n++; if (h.dataset.lord && h.dataset.arrow !== '?' && (!lord || lord.dataset.lord !== h.dataset.lord)) bad(`${g} ${v}: the lord ${h.dataset.lord} is not drawn`); if (!h.dataset.lord && lord) bad(`${g} ${v}: a lord drawn where it varies`); }
    else if (lord) bad(`${g} ${v}: a lord drawn outside D2 / D30`);
    const wantA = td.dataset.arrow === '?' || (lordCol(v) && !h.dataset.lord) ? '' : td.dataset.arrow;
    if ((drawnA ? drawnA.dataset.arrow : '') !== wantA) bad(`${g} ${v}: drawn arrow “${drawnA ? drawnA.dataset.arrow : ''}” ≠ Matrix “${td.dataset.arrow}”`);
    if (vt && g === fid) { const tr = vt.querySelector(`tr[data-v="${v}"]`); if (!tr) { bad(`${v} has no row in the side card's table`); continue; }
      for (const k of ['sign', 'vmin', 'vmax', 'weight', 'points', 'ptext']) { n++; if (!same(h.dataset[k], tr.dataset[k])) bad(`${g} ${v} ${k} ${h.dataset[k]} ≠ side card ${tr.dataset[k]}`); }
      n++; if (tr.querySelector('td.pt').textContent !== h.dataset.ptext) bad(`${g} ${v} points “${h.dataset.ptext}” ≠ side card “${tr.querySelector('td.pt').textContent}”`); }
  }
  for (const t of svg.querySelectorAll('text.st-sc[data-score]')) { const td = mtx && mtx.querySelector(`td.vs[data-g="${t.dataset.g}"]`); n += 3;
    if (!td || !same(t.dataset.score, td.dataset.score)) bad(`${t.dataset.g} score ${t.dataset.score} ≠ Matrix ${td && td.dataset.score}`);
    if (!td || t.textContent !== td.dataset.text || td.querySelector('.sv').textContent !== t.textContent) bad(`${t.dataset.g} score “${t.textContent}” ≠ Matrix “${td && td.querySelector('.sv').textContent}”`);
    if (!td || td.dataset.grade !== t.dataset.grade) bad(`${t.dataset.g} grade ${t.dataset.grade} ≠ Matrix ${td && td.dataset.grade}`);
    // the grade, one rule in every view: under the tables' Grade head the word, as the app's table (gradeLabel; a
    // day's span "bands a–b of 4"); in the strata's and the Matrix's numeral columns (the same in both) a single
    // grade's "band k of 4" beside the numeral where it fits there (R9) and the word on the next line, a day's span
    // "bands a–b of 4", a single grade over a day's range its word and then "band k of 4" (gradeLines)
    { const gs = (t.dataset.grade || '').split('|'); const g = t.dataset.g; const line = gradeLabel(gs);
      const rk = svg.querySelector(`text.st-rk[data-g="${g}"]`); const mr = td && td.querySelector('.rk'); n += 4;
      const under = [...svg.querySelectorAll(`text.st-gr[data-g="${g}"]:not(.st-rk)`)].map((e) => e.textContent); const mg = td ? [...td.querySelectorAll('.grd')].map((e) => e.textContent) : [];
      if ((rk ? rk.textContent : null) !== (mr ? mr.textContent : null)) bad(`${g} rank beside the score: the strata “${rk && rk.textContent}”, the Matrix “${mr && mr.textContent}”`);
      if (rk && (gs.length !== 1 || rk.textContent !== rankText(gs[0]))) bad(`${g} rank beside the score “${rk.textContent}”, want “${gs.length === 1 ? rankText(gs[0]) : 'none (a span of grades)'}” (R9: the bands of BPHS 7.26–27, lowest first)`);
      const wantU = gs.length > 1 ? [line] : rk ? [gradeWord(gs[0])] : [gradeWord(gs[0]), rankText(gs[0])];
      if (under.join(' | ') !== wantU.join(' | ')) bad(`${g} grade lines of the score “${under.join(' | ')}”, want “${wantU.join(' | ')}”`);
      if (mg.join(' | ') !== wantU.join(' | ')) bad(`${g} Matrix grade “${mg.join(' | ')}”, want “${wantU.join(' | ')}”`);
      const sr = vt0 && vt0.querySelector(`tr[data-id="${g}"] td.grd`);
      n++; if (vt0 && (!sr || sr.textContent !== line)) bad(`${g} side card grade “${sr && sr.textContent}”, want “${line}”`);
      const wr = document.querySelector(`table.vwt tr[data-wrow="${g}"] td.grd`);
      n++; if (wr && wr.textContent !== line) bad(`${g} wide table grade “${wr.textContent}”, want “${line}”`); }
    if (vt && t.dataset.g === fid) { const tot = vt.querySelector('tr.tot'); n += 2; if (!tot || !same(t.dataset.score, tot.dataset.score)) bad(`${t.dataset.g} score ≠ side card total ${tot && tot.dataset.score}`);
      if (!tot || tot.querySelector('td.pt').textContent !== t.textContent) bad(`${t.dataset.g} score “${t.textContent}” ≠ side card total “${tot && tot.querySelector('td.pt').textContent}”`); } }
  if (UNK) n += spellAudit(svg, bad);
  return n;
}
/** T-EQ of a cell's candidate signs (unknown time): one spelling rule in every view (formsOf: a run of three or more
    "Sc→Pi", any other set "Sc/Sg", else the count): the strata's labels, the Matrix's cells, the focus graha's table
    (side card, inspector), the Grid's and the dialog's lists; and the rule itself on every open cell. */
function spellAudit(svg, bad) {
  let n = 0; const ok = (cl, t, extra = []) => labelForms(cl).concat(extra).includes(t);
  for (const t of svg.querySelectorAll('text.st-sg.vy[data-g]')) { n++; const cl = cellOf(t.dataset.g, t.dataset.v); if (!ok(cl, t.textContent)) bad(`${t.dataset.g} ${t.dataset.v}: the strata write “${t.textContent}”, the rule ${labelForms(cl).join(' or ')}`); }
  for (const td of document.querySelectorAll('table.mtx td.vary[data-g][data-v]')) { n++; const cl = cellOf(td.dataset.g, td.dataset.v); const t = td.querySelector('.cell').textContent; if (!ok(cl, t, ['varies'])) bad(`${td.dataset.g} ${td.dataset.v}: the Matrix writes “${t}”, the rule ${labelForms(cl).join(' or ')}`); }
  const fid = focusId();
  for (const tr of document.querySelectorAll('table.vtab tr.vary[data-v]')) { if (!fid || !ENG[st.sc][fid]) break; const cl = cellOf(fid, tr.dataset.v); if (!cl.signVaries) continue; n++; const t = tr.children[1].textContent;
    if (!ok(cl, t, ['varies'])) bad(`${fid} ${tr.dataset.v}: the Viṃśopaka table writes “${t}”, the rule ${labelForms(cl).join(' or ')}`); }
  for (const li of document.querySelectorAll('.vfit li')) { const b = li.querySelector('b.vg'); if (!b) continue; const v = li.closest('[data-v]') ? li.closest('[data-v]').dataset.v : DLG && DLG.v; if (!v) continue;
    for (const sp of li.querySelectorAll('.gs > span')) { n++; const cl = cellOf(sp.textContent, v); if (candText(cl) !== b.textContent) bad(`${sp.textContent} ${v}: the list writes “${b.textContent}”, the rule ${candText(cl)}`); } }
  for (const p of PLANETS) for (const v of SHODASHA) { const cl = cellOf(p, v); if (!cl.signVaries || cl.signs.length >= 12) continue; n++; const f = labelForms(cl)[0];
    if (isRun(cl) !== f.includes('→') || isRun(cl) === f.includes('/')) bad(`${p} ${v}: “${f}” breaks the rule (a run of three or more consecutive signs “a→b”, any other set “a/b”)`); }
  return n;
}
/** Audits after the keys rest. Never over a MORPH frame (the perf harness paints frames without a tween). */
let auditT = 0;
function scheduleAudit() { clearTimeout(auditT); auditT = setTimeout(runAudits, 120); }
/** kit: false at boot, where K.boot runs the kit's page audit itself right after (its probes touch the DOM: never after ready unasked, T-IDLE). */
function runAudits(kit = true) { clearTimeout(auditT); if (morphing() || st.perfMorph) return; const svg = svgOf(); if (st.S && svg && svg.querySelector('path.hit')) audit(); pageAudit(document.getElementById('root'), kit); }

/* ---------------------------------------------------------------------------------------------
   MORPH driver (interruptible): from whatever is on screen to scheme B
   --------------------------------------------------------------------------------------------- */
function cancelMorph() { const tw = K.motion.active.get(MKEY); if (tw) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(MKEY); }
  st.disp = null; st.dispScore = null; st.numSc = null; st.alphas = null; st.keyOff = null; }
const scoreMap = (sc) => Object.fromEntries(STRATA(sc).map((p) => [p, scoreOf(sc, p)]));
/** MORPH to scheme B (--dur-morph, --ease-standard: R12, the tokens only). Interruptible: a second key retargets from
    the frame on screen (its column widths, level lines, key offsets and label alphas) with the same token curve, as
    K.motion.run's keyed restart does. The numerals: those on screen fade out over the first --dur-quick (on a retarget
    from the alpha they had), the target's fade in over the last --dur-fast. */
function morphTo(B) {
  if (!SCH.includes(B)) return;
  const A = st.sc; const mid = morphing(); if (B === A && !mid) return;
  if (!ORDER[B].includes(st.col)) st.col = stepCol(ORDER[B], st.col, -1);
  const prevTarget = st.sc; const prevIn = mid && st.lastP !== null ? inAt(st.lastP) : 0;
  st.sc = B; syncSchemeSegs(); K.a11y.set(ID, spokenLines(B)); drawInspector(); drawSide(); drawMatrix(); applyHover();
  const el = body(); if (!drawable(el)) { cancelMorph(); return; }
  const g0 = geometry(el);
  const S0 = build(g0, { sc: B, cols: coldCols(B), e: null }); const cks = checks(B, S0, g0); setRule(B, cks);
  if (K.rule.withhold(ID, el, cks, 'beside it')) { cancelMorph(); st.S = null; return; }
  const from = st.disp || coldCols(A); const fromScore = st.dispScore || scoreMap(A);
  const ko = { A: st.keyOff || keyOffsets(S0, layout(g0, coldCols(A)), g0), B: S0.keyOff };
  const cap = mid && st.alphas ? new Map(st.alphas) : null;
  // the numerals that fade out: the source's (a fresh MORPH), or on a retarget whichever shows more ink now
  const t0 = performance.now(); const md = tokenMs('morph');
  if (!mid) { st.numSc = A; st.numA0 = 1; }
  else { const oldA = st.numSc ? st.numA0 * outAt((t0 - st.numT0) / (md || 1)) : 0; if (prevIn >= oldA) { st.numSc = prevTarget; st.numA0 = prevIn; } else st.numA0 = oldA; }
  st.numT0 = t0; st.lastP = 0;
  const h = cssEase('standard', [0.2, 0, 0, 1]);
  const live = el.querySelector('[data-live]'); if (live) live.textContent = '';
  st.S = null;
  K.motion.run(MKEY, 'MORPH', 0, 1, (v, p0) => {
    if (!drawable(body())) { cancelMorph(); return; }
    if (p0 >= 1) { finishMorph(B); return; }
    const p = Math.max(0, p0); const frozen = K.motion.frame !== null; st.lastP = p;
    const e = h(p); const g = geometry(body()); const cols = morphCols(from, B, e);
    st.disp = cols;
    st.numA = (st.numSc === B ? 0 : st.numA0) * (frozen || !(md > 0) ? outAt(p) : outAt((performance.now() - st.numT0) / md));
    const S = frameRender(g, { sc: B, cols, e, p, numSc: st.numSc, numA: st.numA, keyOff: ko, cap, prev: frozen ? null : st.alphas }, fromScore, e);
    window.__lastFrameScene = S; if (K.motion.frame !== null) auditFrame(S);
  });
}
/** The last frame is the cold render, everything at full ink (the labels and numerals reached it inside the MORPH);
    the result announced. Nothing animates after it. */
function finishMorph(B) {
  const frozen = K.motion.frame !== null;
  st.disp = null; st.dispScore = null; st.numSc = null; st.alphas = null; st.keyOff = null; st.lastP = null; window.__lastFrameScene = null;
  render({ final: true }); if (frozen) runAudits();
  const live = body() && body().querySelector('[data-live]'); if (live) live.textContent = `${SCHEMES[B][1]}: ${STRATA(B).map((p) => `${GR[p].en} ${fR(scoreOf(B, p), fScore)}`).join(', ')}, of 20`;
}
/** A MORPH frame: the level lines interpolate from the scores on screen (a retarget starts from the frame shown). */
function frameRender(g, frame, fromScore, e) {
  const sc = frame.sc; const sAt = Object.fromEntries(STRATA(sc).map((p) => { const a = fromScore[p], b = scoreOf(sc, p); return [p, { min: a.min + (b.min - a.min) * e, max: a.max + (b.max - a.max) * e }]; })); st.dispScore = sAt;
  const S = build(g, { ...frame, scoreOf: sAt }); st.alphas = ALPHAS; st.keyOff = S.keyOff;
  paint(body(), S, `Varga Strata, changing to the ${SCHEMES[sc][1]}`, false);
  if (window.__perfRun) body().firstChild.getBoundingClientRect();
  return S;
}

/* ---------------------------------------------------------------------------------------------
   Companions: the side card (every graha's score; the focus graha's Viṃśopaka table, R9), the Matrix, the Grid, the
   inspector (Matrix view). Engine values, the app's formats; with an unknown time the day's ranges (the engine gives
   none: VA2), from the same generated walk the strata read.
   --------------------------------------------------------------------------------------------- */
/** A score cell's printed string and data: the engine's score (a known time) or the day's range. */
const engScore = (sc, p) => (UNK ? scoreOf(sc, p) : rng(ENG[sc][p].score));
/** A label that fits w px at the table's font (12 px 400), the strata's forms in the same order, then “varies” (the
    cell's title and spoken name list the signs). */
function fitForm(cl, w, font = '400 12px Inter') { const fs = labelForms(cl).concat(cl.signVaries ? ['varies'] : []); return fs.find((t) => J.tw(t, font) <= w) || fs[fs.length - 1]; }
/** The focus graha's Viṃśopaka table (R9): varga · rāśi · lord · viśva · weight · points, the total; engine values
    (a known time: VimshopakaPlanet.contributions) or the day's ranges. */
/** The focus table's fixed columns (px): Varga, Rāśi, Lord, Viśva, Weight, each from the widest of its texts over
    every scored graha of the scheme (so a focus change never cuts one; the designed widths are the floor); Points
    takes the rest (its need: the widest value plus its padding and the table's 8 px edge). A known time: 12 px text,
    6 px of padding a side (8 at the table's edges) and a pixel. An unknown time (.unk): the day's ranges in five of
    the six columns would need 329 px of the 292 the inspector's place has (the side card's 294), so the table is set
    in the kit's 11 px (--fs-xs), its headers 10 px, with 4 px of padding inside (as the wide table's numerals); the
    Rāśi column takes what is left (its candidate signs in the first form that fits, fitForm: "Sc→Pi", "6 signs") and
    the Lord column keeps its place: the lord where the day keeps one, a dotted dash where it varies (the candidates
    in its title). */
const VCOLS = new Map();
/** A text's width measured by its shape: every digit read as 0. Exact under the tabular figures J.tw measures with
    (Inter's tnum digits share one advance and kern with nothing, so a digit-for-digit swap changes no width; the
    companion audit, pageAudit, measures every text whole and holds the side card's widths to it), and a cold page
    measures a table's many numerals as a handful of shapes. */
const twS = (t, f) => J.tw(String(t).replace(/[0-9]/g, '0'), f);
const thW = (t) => J.tw(t, '500 11px Inter'); const tdW = (t, w = 400) => J.tw(t, `${w} ${UNK ? 11 : 12}px Inter`);
const VTAB_W = 292;   // the narrower of the focus table's two places: the inspector's 292 px (the side card's 294)
function vimCols(sc) {
  const k = `${sc}|${LB.hi ? 'hi' : 'la'}`; if (VCOLS.has(k)) return VCOLS.get(k);
  const o = vimColsBy(sc, twS); VCOLS.set(k, o); return o;
}
/** vimCols with the measure m (twS on the page; J.tw, every text whole, in the audit). */
function vimColsBy(sc, m) {
  const thV = (t) => m(t, `500 ${UNK ? 10 : 11}px Inter`); const tdW = (t, w = 400) => m(t, `${w} ${UNK ? 11 : 12}px Inter`);
  const all = STRATA(sc).flatMap((p) => ENG[sc][p].contributions.map((x) => ({ p, x, cl: cellOf(p, x.varga) })));
  const pin = UNK ? 4 : 6; const fit = (floor, edge, ...ws) => Math.max(floor, Math.ceil(Math.max(...ws) + pin + (edge ? 8 : pin) + 1));
  const o = { varga: fit(UNK ? 36 : 40, true, thV('Varga') + 2, ...all.map((q) => tdW(q.x.varga, 600) + 2)),
    lord: fit(UNK ? 30 : 36, false, thV('Lord'), ...PLANETS.map((g) => tdW(LB.graha(g))), ...(UNK ? [tdW('—')] : [])),
    vishwa: fit(UNK ? 36 : 42, false, thV('Viśva'), ...all.map((q) => tdW(UNK ? fV(q.cl) : String(q.x.vishwa)))),
    weight: fit(UNK ? 44 : 52, false, thV('Weight'), ...all.map((q) => tdW(wFrac(q.x.weight)))) };
  // what the Points column and the total row need (the audit holds the rendered table to these)
  o.points = Math.ceil(Math.max(thV('Points'), ...all.map((q) => tdW(fR(UNK ? ptsOf(sc, q.p, q.x.varga) : rng(q.x.points), fPts), 500)), ...STRATA(sc).map((p) => tdW(fR(engScore(sc, p), fScore), 500))) + pin + 8 + 1);
  o.rasi = UNK ? Math.floor(VTAB_W - o.varga - o.lord - o.vishwa - o.weight - o.points) : fit(40, false, thV('Rāśi'), ...[...Array(12).keys()].map((s) => tdW(LB.sign(s))));
  o.pin = pin;
  return o;
}
const TOTAL_UNK = 'Total over the day';
/** The focus graha's Viṃśopaka table (R9): varga · rāśi · lord · viśva · weight · points, the total; engine values
    (a known time: VimshopakaPlanet.contributions) or the day's ranges; signs and lords in the script in force. */
function vimTable(p, sc, aria) {
  const rec = ENG[sc][p]; const nm = SCHEMES[sc][1]; const W = vimCols(sc);
  const lab = (t) => { const l = langOf(t); return l ? `<span lang="${l}">${esc(t)}</span>` : esc(t); };
  const rows = rec.contributions.map((x) => { const cl = cellOf(p, x.varga); const pr = UNK ? ptsOf(sc, p, x.varga) : rng(x.points);
    const sg = UNK ? cl.key : String(x.sign); const vmin = UNK ? cl.vmin : x.vishwa, vmax = UNK ? cl.vmax : x.vishwa;
    const sgT = UNK ? fitForm(cl, W.rasi - 2 * W.pin - 1, '400 11px Inter') : LB.sign(x.sign); const lord = UNK ? cl.signLord : x.signLord;
    const lords = UNK && lord === undefined ? [...new Set(cl.cands.map((c) => c.signLord))] : null;
    const lordTd = lords ? `<td><span class="vg" title="${esc(`The lord varies with birth time: ${lords.map((g) => GR[g].en).join(', ')}`)}">—</span></td>` : `<td>${lab(LB.graha(lord))}</td>`;
    const t = UNK && cl.open ? `${x.varga} ${VARGA[x.varga][0]}: varies with birth time: ${varyText(cl)}${lords ? `; the sign's lord ${lords.map((g) => GR[g].en).join(' or ')}` : ''}` : `${x.varga} ${VARGA[x.varga][0]}: ${SIGNS[UNK ? cl.sign : x.sign].iast}, lord ${GR[lord].en} (${engRel(p, x.varga)}), viśva ${vmin}`;
    return `<tr class="${x.varga === st.col ? 'sel' : ''}${x.varga === st.hov ? ' rv' : ''}${cl.open ? ' vary' : ''}" data-v="${x.varga}" data-sign="${sg}" data-weight="${x.weight}" data-vmin="${vmin}" data-vmax="${vmax}" data-points="${kR(pr)}" data-ptext="${fR(pr, fPts)}" title="${esc(t)}">`
      + `<td class="k"><b>${x.varga}</b></td><td>${cl.signVaries ? `<span class="vg">${lab(sgT)}</span>` : lab(sgT)}</td>${lordTd}<td class="r num">${cl.vVaries ? `<span class="vg">${vmin}–${vmax}</span>` : vmin}</td><td class="r num">${wFrac(x.weight)}</td><td class="r t1 num pt">${fR(pr, fPts)}</td></tr>`; }).join('');
  const r = engScore(sc, p);
  const tot = `<tr class="tot" data-score="${kR(r)}"${isR(r) ? ' title="Total over the birth day: the lowest and highest score of any birth time that day"' : ''}><td colspan="4">${isR(r) ? TOTAL_UNK : 'Total'}</td><td class="r num">20</td><td class="r num pt">${fR(r, fScore)}</td></tr>`;
  const cols = [W.varga, W.rasi, W.lord, W.vishwa, W.weight].map((w) => `<col style="--w:${w}px">`).join('') + '<col>';
  return `<table class="ptable dense vtab${UNK ? ' unk' : ''}" aria-label="${esc(aria || `Viṃśopaka of ${GR[p].en}, ${nm}`)}"><colgroup>${cols}</colgroup>
    <thead><tr><th scope="col">Varga</th><th scope="col">${sa('Rāśi')}</th><th scope="col">Lord</th><th class="r" scope="col">${sa('Viśva')}</th><th class="r" scope="col">Weight</th><th class="r" scope="col">Points</th></tr></thead><tbody>${rows}${tot}</tbody></table>`;
}
/** The focus graha's grade under its table: the word (a day's span: "bands 3–4 of 4"), then its band and the source. */
const gradeLine = (sc, p) => { const gs = gradesOf(sc, p); const t = `${gradeWords(gs)}: ${rankSpan(gs)}${gs.length > 1 ? ' over the birth day' : ''}. ${bandText()}`;
  return `<div class="vgrade" title="${esc(t)}"><b>${esc(gradeLabel(gs))}</b><span>${gs.length > 1 ? 'over the birth day' : rankText(gs[0])} · BPHS 7.26–27</span></div>`; };
/** A graha's abbreviation and name in a companion table's row header, in the script in force (as the strata's key). */
const gcell = (p) => (LB.hi ? `<span class="gab" lang="${LB.lang}">${esc(LB.graha(p))}</span><span class="gname" lang="${LB.lang}">${esc(LB.grahaName(p))}</span>` : `<span class="gab">${p}</span><span class="gname">${sa(GR[p].iast)}</span>`);
/** The Strata view's traditional companion (T-TRAD; R9's table, the inspector's place): every graha's score and
    grade, then the focus graha's table. Its rows carry data-id / score / text / grade (K.audit.eq). Not interactive:
    selection is the strata's and the Matrix's (a 20 px row is no pointer target, I6). */
const VST_G = 86;   // the graha column with its name (Su Sūrya … Ke Ketu, 12 px, and the edge)
function sideHtml() {
  const sc = st.sc; const fid = focusId(); const nm = SCHEMES[sc][1];
  const rows = STRATA(sc).map((p) => { const r = engScore(sc, p); const gs = gradesOf(sc, p); const vary = isR(r) || gs.length > 1;
    // the grade as the app's table writes it (gradeLabel: the word; a day's span "bands 3–4 of 4")
    const gt = gradeLabel(gs);
    return `<tr class="${p === fid ? 'sel' : ''}${vary ? ' vary' : ''}" data-id="${p}" data-score="${kR(r)}" data-text="${fR(r, fScore)}" data-grade="${gs.join('|')}" title="${esc(`${GR[p].en}: ${fR(r, fScore)} of 20${isR(r) ? ' over the birth day' : ''}, ${gradeWords(gs)}, ${rankSpan(gs)}`)}">`
      + `<td>${gcell(p)}</td><td class="r t1 num">${isR(r) ? `<span class="vg">${fR(r, fScore)}</span>` : fR(r, fScore)}</td><td class="grd">${esc(gt)}</td></tr>`; }).join('');
  const nodes = GLYPH(sc).map((p, i) => `<tr class="dim${i ? '' : ' divider'}" data-id="${p}" data-node="1" title="${esc(`${GR[p].en}: not scored (the Viṃśopaka setting excludes the nodes)`)}"><td>${gcell(p)}</td><td class="r">—</td><td class="grd">not scored</td></tr>`).join('');
  // columns: the score from its widest numeral, the grade whole (gradeLabel); the graha's name beside
  // its abbreviation where the 294 px table (the card's 278 and its 8 px edges) still has room, else the abbreviation
  // alone (.nn, as the short card's .narrow; the name in the row's title)
  const { scW, grW } = sideCols(sc, twS); const nn = 294 - scW - grW < VST_G;
  const sub = fid && ENG[sc][fid] ? `<div class="vs-sub"><b>${esc(GR[fid].en)}</b><span>${sa(GR[fid].iast)} · its ${ORDER[sc].length} vargas</span></div>${vimTable(fid, sc)}${gradeLine(sc, fid)}`
    : `<div class="vs-sub"><b>${fid ? esc(GR[fid].en) : 'No graha'}</b><span>${fid ? 'not scored: the setting excludes the nodes (vargas §7.2)' : 'select a graha in the strata'}</span></div>`;
  return `<div class="vs-h"><span class="vs-t">${sa('Viṃśopaka')}${deva('विंशोपक')}</span><span class="grow"></span><span class="h-note">${sa(nm)} · of 20</span></div>
    <div class="vs-body"><div class="vs-a"><table class="ptable dense vst${nn ? ' nn' : ''}" aria-label="${esc(`Viṃśopaka of every graha, ${nm}`)}"><colgroup><col style="--w:${nn ? 44 : VST_G}px"><col style="--w:${scW}px"><col></colgroup>
      <thead><tr><th scope="col">Graha</th><th class="r" scope="col">Score</th><th scope="col" title="${esc(bandText())}">Grade</th></tr></thead><tbody>${rows}${nodes}</tbody></table>${wideHtml(sc)}</div><div class="vs-b">${sub}</div></div>`;
}
/** The score table's Score and Grade columns (px) with the measure m (twS on the page; J.tw in the audit). */
function sideCols(sc, m) { return { scW: Math.ceil(Math.max(thW('Score'), ...STRATA(sc).map((p) => m(fR(engScore(sc, p), fScore), '500 12px Inter'))) + 13),
  grW: Math.ceil(Math.max(thW('Grade'), ...STRATA(sc).map((p) => m(gradeLabel(gradesOf(sc, p)), '400 11px Inter'))) + 15) }; }
/** The side card's wide form (I1: the instrument collapsed to its rail, the traditional companion takes the canvas):
    every graha's viśva in every varga of the set, the weights under the keys, the score and the grade (the Viṃśopaka
    table in full: the strata's heights as numbers), beside the focus graha's table. In the document in both forms
    (shown only while the instrument is collapsed), so collapsing changes the companion's layout, never its content.
    A row's graha is a button: it selects the graha, whose table follows. */
/** The wide table's natural width (px, with its 8 px edges): equal varga columns, each as wide as the widest of
    their keys, weights and viśva texts needs (th 6 px a side, td.num 4); the stacked form sets the table to it. Only
    the wide form reads it (--natw, set by fitWide as it takes that form), so it is measured then, not on every draw;
    m: twS, or J.tw in the audit. */
function wideNat(sc, m = twS) { const V = ORDER[sc];
  const col = Math.ceil(Math.max(...V.map((v) => Math.max(m(v, '600 11px Inter'), m(wFrac(D.weights[sc][v]), '400 10px Inter')) + 12),
    ...STRATA(sc).flatMap((p) => V.map((v) => m(fV(cellOf(p, v)), '400 12px Inter') + 8))) + 1);
  return 112 + V.length * col + (UNK ? 92 : 64) + 156; }
function wideHtml(sc) {
  const fid = focusId(); const nm = SCHEMES[sc][1]; const V = ORDER[sc];
  const head = `<tr><th scope="col">Graha</th>${V.map((v) => `<th class="r${v === st.col ? ' cur' : ''}" scope="col" data-v="${v}" title="${esc(`${v} ${VARGA[v][0]} · weight ${wFrac(D.weights[sc][v])} of 20`)}">${v}<span class="wt">${wFrac(D.weights[sc][v])}</span></th>`).join('')}<th class="r" scope="col">Score</th><th scope="col" title="${esc(bandText())}">Grade</th></tr>`;
  const rows = STRATA(sc).map((p) => { const r = engScore(sc, p); const gs = gradesOf(sc, p);
    const cells = V.map((v) => { const cl = cellOf(p, v); const t = fV(cl);
      return `<td class="r num${v === st.col ? ' cur' : ''}" data-wid="${p}" data-v="${v}" data-vmin="${cl.vmin}" data-vmax="${cl.vmax}" title="${esc(cellTitle(p, v, sc))}">${cl.vVaries ? `<span class="vg">${t}</span>` : t}</td>`; }).join('');
    return `<tr class="${p === fid ? 'sel' : ''}" data-wrow="${p}"><th scope="row"><button class="wg" type="button" data-hit="graha" data-gid="${p}" aria-pressed="${p === fid}" title="${esc(`${GR[p].en}: show its table`)}">${gcell(p)}</button></th>${cells}`
      + `<td class="r t1 num" data-wid="${p}" data-score="${kR(r)}">${isR(r) ? `<span class="vg">${fR(r, fScore)}</span>` : fR(r, fScore)}</td><td class="grd" title="${esc(`${gradeWords(gs)}, ${rankSpan(gs)}`)}">${esc(gradeLabel(gs))}</td></tr>`; }).join('');
  const nodes = GLYPH(sc).map((p, i) => `<tr class="dim${i ? '' : ' divider'}" data-wrow="${p}"><th scope="row">${gcell(p)}</th><td colspan="${V.length}"></td><td class="r">—</td><td class="grd">not scored</td></tr>`).join('');
  return `<div class="vwide"><table class="ptable vwt" aria-label="${esc(`Viśva of every graha in every varga of the ${nm}, with the weights, the score and the grade`)}"><colgroup><col class="g">${V.map(() => '<col>').join('')}<col class="sc" style="width:${UNK ? 92 : 64}px"><col class="gr"></colgroup>
    <thead>${head}</thead><tbody>${rows}${nodes}</tbody></table><p class="vw-foot">${sa('Viśva')} of 20 in each varga · the weight under its key · score = Σ weight × ${sa('viśva')} / 20${UNK ? ' · dotted: the lowest and highest over the birth day' : ''}</p></div>`;
}
/** The wide form while the instrument is collapsed: the focus table beside the full table where both fit, else under
    it. The kit's row class (.ic-has-collapsed) is watched by a MutationObserver, so the form switches in the same
    task as the collapse, before any frame or audit sees the card at its new width in its old form; a ResizeObserver
    re-fits it on a resize. */
let sideRO = null; let sideMO = null;
function fitWide() {
  const el = document.querySelector('.vside'); if (!el || !el.getClientRects().length) return;
  const wide = !!el.closest('.ic-has-collapsed'); el.classList.toggle('wide', wide); el.classList.remove('stack'); if (!wide) return;
  const vb = el.querySelector('.vs-body'); if (vb) vb.style.setProperty('--natw', `${wideNat(st.sc)}px`);
  const over = () => [...el.querySelectorAll('.vwt th, .vwt td')].some((e) => e.scrollWidth > e.clientWidth + 0.5);
  if (over()) el.classList.add('stack');
}
function drawSide() { const el = document.querySelector('.vside'); if (!el) return; el.innerHTML = sideHtml(); fitSide(); fitWide();
  // a width change (the collapse, a resize) re-fits the form on the next frame and re-audits; the observer's first
  // delivery (the width it was given) does nothing, so nothing mutates after ready unasked (T-IDLE)
  if (!sideRO && window.ResizeObserver) { let w0 = Math.round(el.clientWidth); sideRO = new ResizeObserver(() => requestAnimationFrame(() => { const x = document.querySelector('.vside'); const w = x ? Math.round(x.clientWidth) : 0; if (w && w !== w0) { w0 = w; fitWide(); fitSide(); if (st.booted) scheduleAudit(); } })); sideRO.observe(el); }
  const row = el.closest('.irow'); if (!sideMO && row && window.MutationObserver) { let c0 = row.classList.contains('ic-has-collapsed');
    sideMO = new MutationObserver(() => { const c1 = row.classList.contains('ic-has-collapsed'); if (c1 === c0) return; c0 = c1; fitWide(); fitSide(); });
    sideMO.observe(row, { attributes: true, attributeFilter: ['class'] }); } }
/** The side card's rows: 20 px, 18 where the card is shorter (the warning banners of the polar and unknown states);
    shorter still it scrolls, and as the kit's graha table in its compact tier the names step back into the rows'
    titles (the abbreviations stay), so a scroll bar never cuts the grade words. */
function fitSide() { const el = document.querySelector('.vside'); if (!el || !el.getClientRects().length) return; el.classList.remove('compact', 'narrow'); el.style.paddingRight = '';
  if (el.scrollHeight > el.clientHeight + 1) el.classList.add('compact'); if (el.scrollHeight > el.clientHeight + 1) el.classList.add('narrow');
  // a short window: the card scrolls; its scrollbar takes its width from the right padding, so the tables keep their
  // designed width (the focus table's columns are fixed: vimCols)
  const cs = getComputedStyle(el); const sb = el.offsetWidth - el.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
  if (sb > 0.5) el.style.paddingRight = `${Math.max(0, parseFloat(cs.paddingRight) - sb)}px`; }
/** The Matrix view's inspector: the kit's (state-aware: a graha the birth time moves gets its day range) with the
    Viṃśopaka table (R9) after its first section. */
function vimSection(p) {
  const sc = st.sc; const rec = ENG[sc][p]; const nm = SCHEMES[sc][1];
  if (!rec) return K.inspector.section(sa('Viṃśopaka'), sa(nm), `<p class="vns">${sa(GR[p].iast)} is not scored: the Viṃśopaka setting excludes the nodes (vargas §7.2). Its varga signs are in the strata's glyph row and the Matrix.</p>`);
  return K.inspector.section(sa('Viṃśopaka'), `${sa(nm)} · of 20`, `${vimTable(p, sc, `Viṃśopaka of ${GR[p].en}, ${nm} (inspector)`).replace('class="ptable dense vtab', 'class="ptable dense vtab ins')}${gradeLine(sc, p)}`);
}
/** The Matrix view's graha inspector under an unknown birth time: only what the whole birth day fixes, for every
    graha (the kit's range form, as it draws the Moon and Mars): the day's arc (unknownTime.arcs), the rāśi and
    nakṣatra (a candidate list where the engine lists them indeterminate), Bhāva undetermined. The workspace
    inspector's noon facts (one longitude, daily motion, distance from the Sun, kāraka, Mahādaśā, avasthā, tārā,
    dignity: the engine lists them indeterminate, or they hang on the noon instant) are not shown. */
const UNDET = '<span class="conf-c">undetermined</span><span class="t3">the birth time is unknown</span>';
const DAY_DT = ['Graha', 'Range', 'Rāśi', 'Nakṣatra', 'Bhāva'];
function dayInspector(p) {
  const b = RC.bodies[p]; const U = RC.unknownTime; const a = U.arcs[p]; const f = (k) => IND.has(`bodies.${p}.${k}`);
  const cands = (xs, T) => (xs && xs.length ? [...new Set(xs.map((x) => x.value))].map((x) => sa(T[x].iast)).join(' or ') : UNDET);
  const rasi = f('sign') ? cands(p === 'Mo' ? U.moonSigns : null, SIGNS) : sa(SIGNS[b.sign].iast);
  const nak = f('nakshatra') ? cands(p === 'Mo' ? U.moonNakshatras : null, J.NAK) : `${sa(J.NAK[b.nakshatra.index].iast)}<span class="t3">${f('pada') ? 'pāda undetermined' : `pāda ${b.nakshatra.pada}`}</span>`;
  // retrograde as the charts draw it: the day walk's flag (all day, or for part of it), through chart.js's own rule
  const retro = J.isRetro({ settings: RC.settings, bodies: { [p]: { retrograde: allDay(DAY.retro, p) } } }, p); const rPart = partDay(DAY.retro, p) ? ` · retrograde for part of the day, ${spanWords(DAY.retro[p])}` : '';
  return `<aside class="inspector" aria-label="Inspector">${J.insHead('Graha')}<div class="ins-body"><div class="ins-sec" data-day="1"><dl class="kv">
    <dt>Graha</dt><dd>${sa(GR[p].iast)}${GR[p].en !== GR[p].iast ? `<span class="t3">${esc(GR[p].en)}</span>` : ''}</dd><dt>Range</dt><dd>${a ? J.num(`${J.dms(a.lo)} to ${J.dms(a.hi)}`) : UNDET}<span class="t3">during the birth day${retro ? ' · retrograde all day' : ''}${rPart}</span></dd>
    <dt>Rāśi</dt><dd>${rasi}</dd><dt>Nakṣatra</dt><dd>${nak}</dd><dt>Bhāva</dt><dd>${UNDET}</dd></dl></div></div></aside>`;
}
/** The Lagna selected under an unknown time (the Matrix's As row): undetermined, said as such (the kit's inspector
    would read "Focus None"). */
const lagnaInspector = () => `<aside class="inspector" aria-label="Inspector">${J.insHead('Lagna')}<div class="ins-body"><div class="ins-sec" data-day="1" data-lagna="1"><dl class="kv">
    <dt>Lagna</dt><dd>${UNDET}</dd><dt>Bhāva</dt><dd>${UNDET}</dd></dl><p class="vns">No Lagna and no bhāva: the birth time is unknown, and every varga's Lagna turns with it. The Matrix's As row is undetermined for that reason.</p></div></div></aside>`;
/** The workspace inspector prints "orb null°" for a graha with no combustion orb (the Sun, the nodes): read-only
    components.js, so the page drops the orb where it has none (kit request filed). */
const noNullOrb = (html) => html.replace(/ · orb <span class="num ?">null°<\/span>/g, '').replace(/clear of null° orb/g, 'no combustion orb');
function drawInspector() {
  const el = document.querySelector('[data-mount="vins"]'); if (!el) return;
  if (st.view !== 'matrix') { el.innerHTML = ''; return; }
  const fz = K.bus.state.focus; const g = UNK && fz && fz.kind === 'graha';
  let html = g ? (fz.id === 'As' ? lagnaInspector() : dayInspector(fz.id)) : noNullOrb(K.inspector.html(c, fz));
  // the hero's English name only where it differs from the IAST (Ketu is Ketu: not "Ketu केतु Ketu"), as dayInspector
  if (!g && fz && fz.kind === 'graha' && GR[fz.id] && GR[fz.id].en === GR[fz.id].iast) html = html.replace(`<span class="en">${GR[fz.id].en}</span>`, '');
  if (fz && fz.kind === 'graha' && fz.id !== 'As') { const a = html.indexOf('<div class="ins-sec">'); const b = a < 0 ? -1 : html.indexOf('<div class="ins-sec">', a + 1); const sec = vimSection(fz.id);
    html = b >= 0 ? html.slice(0, b) + sec + html.slice(b) : html.replace(/<\/div><\/aside>\s*$/, `${sec}</div></aside>`); }
  el.innerHTML = html;
}
/** The weights a scheme uses, in the app's words (vargaView.ts weightsLabel). */
const wLabel = (sc) => (sc === 'saptavarga' ? (SAPTA[VS.vimshopaka.saptavargaWeights] || ['an unknown table’s weights'])[0] : 'Parāśara weights');
/** A Matrix cell's name: its tooltip and its accessible name (the app's VargaMatrix cell label). */
function cellText(p, v) {
  if (p === 'As' && UNK) return `Lagna in ${v} ${VARGA[v][0]}: undetermined, the birth time is unknown`;
  if (p !== 'As' && UNK && cellOf(p, v).open) { const cl = cellOf(p, v); return `${GR[p].en} in ${v} ${VARGA[v][0]}: varies with birth time: ${varyText(cl)}`; }
  const s = VP[v][p].sign; const ar = engArrow(p, v); const sm = engSame(p, v); const rel = p === 'As' ? '' : engRel(p, v);
  return `${GR[p].en} in ${v} ${VARGA[v][0]}: ${SIGNS[s].iast}${rel ? `, ${rel}` : ''}${ar ? (ar === 'up' ? ', exalted' : ', debilitated') : ''}${sm ? `, same sign as D1${engVg(p, v) ? ' (vargottama)' : ''}` : ''}`;
}
/** The Matrix (DESIGN §5 Vargas "Matrix view"), an ARIA grid as the app's VargaMatrix: one Tab stop (the table), the
    arrows move the cell and aria-activedescendant names it, Enter opens its varga enlarged. Its Viṃśopaka column is
    ADAPTED: the app's Matrix scores the Ṣoḍaśavarga only; here the column follows the varga set above. */
function matrixHtml() {
  const sc = st.sc; const inS = new Set(ORDER[sc]); const fid = focusId(); const nm = SCHEMES[sc][1];
  const head = `<tr><th scope="col">Graha</th>${SHODASHA.map((v) => `<th scope="col" class="${inS.has(v) ? '' : 'out'}${v === st.hov ? ' colh' : ''}" data-v="${v}" title="${esc(`${v} ${VARGA[v][0]} · ${inS.has(v) ? `weight ${wFrac(engW(sc, v))} of 20 in the ${nm}` : `not in the ${nm}`}`)}">${v}<span class="wt">${inS.has(v) ? wFrac(engW(sc, v)) : '–'}</span></th>`).join('')}<th class="vs" scope="col" title="${esc(`Viṃśopaka in the ${nm}, ${wLabel(sc)}. Adapted: the app's Matrix scores the Ṣoḍaśavarga only; here the column follows the varga set`)}">${sa('Viṃśopaka')}<span class="wt">${sa(SCHEMES[sc][0])}</span></th></tr>`;
  const row = (p) => {
    const lagnaU = p === 'As' && UNK;
    const cells = SHODASHA.map((v) => { const cur = v === st.col && p === fid; const t = esc(cellText(p, v)); const cls = `${inS.has(v) ? '' : 'out'}${cur ? ' cur' : ''}${v === st.hov ? ' colh' : ''}`;
      if (lagnaU) return `<td id="mx-${p}-${v}" role="gridcell" class="${cls} indet-c" data-g="${p}" data-v="${v}" aria-label="${t}" title="${t}"><span class="cell">—</span></td>`;
      const cl = p === 'As' ? null : cellOf(p, v); const open = UNK && cl && cl.signVaries;
      const ar = engArrow(p, v); const sm = engSame(p, v); const sg = open ? cl.key : String(VP[v][p].sign);
      const lab = open ? fitForm(cl, MTXW, '500 11px Inter') : SIGNS[VP[v][p].sign].abbr;
      return `<td id="mx-${p}-${v}" role="gridcell"${cur ? ' aria-selected="true"' : ''} class="${cls}${open ? ' vary' : ''}" data-hit="graha" data-gid="${p}" data-g="${p}" data-v="${v}" data-sign="${sg}" data-arrow="${ar === undefined ? '?' : ar}" data-same="${sm === undefined ? '?' : sm ? 1 : 0}" aria-label="${t}" title="${t}"><span class="cell${sm === true ? ' same' : ''}${open ? ' vg' : ''}">${esc(lab)}${ar ? J.arrowSvg(ar) : ''}</span></td>`; }).join('');
    const r = ENG[sc][p];
    let vs;
    if (r) { const s = engScore(sc, p); const gs = gradesOf(sc, p); const g1 = gs.length === 1 && !isR(s); const bes = rankBeside(sc, p);
      const gl = gradeLines(sc, p);
      vs = `<td class="vs${isR(s) ? ' vary' : ''}${gl.length > 1 ? ' l3' : ''}" role="gridcell" data-g="${p}" data-score="${kR(s)}" data-text="${fR(s, fScore)}" data-grade="${gs.join('|')}" aria-label="${esc(`Viṃśopaka, ${SCHEMES[sc][0]}: ${fR(s, fScore)} of 20${isR(s) ? ' over the birth day' : ''}, ${gradeWords(gs)}, ${rankSpan(gs)}${g1 ? ` (${bandRange(bandOf(gs[0])).long})` : ''}`)}" title="${esc(`${fR(s, fScore)} of 20 · ${gradeWords(gs)}, ${rankSpan(gs)}. ${bandText()}`)}"><span class="sv">${fR(s, fScore)}</span>${bes ? `<span class="rk">${rankText(gs[0])}</span>` : ''}${gl.map((t) => `<span class="grd">${esc(t)}</span>`).join('')}</td>`; }
    else vs = `<td class="vs" role="gridcell"${p === 'As' ? '' : ' aria-label="Viṃśopaka: not scored (the Viṃśopaka setting excludes the nodes)"'}><span class="grd">${p === 'As' ? '' : 'not scored'}</span></td>`;
    return `<tr class="${p === 'As' ? 'lagna' : ''}${lagnaU ? ' indet' : ''}${p === fid ? ' sel' : ''}${p === 'Ra' ? ' divider' : ''}" data-row="${p}"><td role="rowheader"${lagnaU ? '' : ` data-hit="graha" data-gid="${p}"`} title="${esc(lagnaU ? 'Lagna undetermined: the birth time is unknown' : GR[p].en)}" aria-label="${esc(lagnaU ? 'Lagna, undetermined' : GR[p].en)}"><span class="gab">${p}</span></td>${cells}${vs}</tr>`; };
  const ad = fid && ['As', ...PLANETS].includes(fid) ? ` aria-activedescendant="mx-${fid}-${st.col}"` : '';
  return `<table class="mtx${st.usel ? ' usel' : ''}" role="grid" tabindex="0"${ad} aria-label="Varga matrix: the sign of every graha in the 16 vargas"><colgroup><col class="g">${SHODASHA.map(() => '<col>').join('')}<col class="vs"></colgroup><thead>${head}</thead><tbody>${['As', ...PLANETS].map(row).join('')}</tbody></table>`;
}
/** The room an open cell's label has in a Matrix column (the table's 16 varga columns share its width less the graha
    and Viṃśopaka columns; the cell pads 5 px a side), measured where the Matrix is laid out. */
let MTXW = 30;
function drawMatrix() { const el = document.querySelector('.mtx-b'); if (!el) return; const had = document.activeElement && document.activeElement.matches && document.activeElement.matches('table.mtx');
  if (el.clientWidth) MTXW = Math.max(24, Math.floor((el.clientWidth - 72 - MTX_COL) / 16) - 12);
  el.innerHTML = matrixHtml(); if (had) el.firstChild.focus({ preventScroll: true }); }
/* ---- The Grid's and the dialog's charts: chart.js on the engine object.
   A known time: the engine's chart as the prototype draws it.
   An unknown time (T-STATE): there is no Lagna, so no bhāva and no first house. South and East are sign-fixed: they
   keep their layout and lose the bhāva numbers and the Lagna mark. A North diamond needs a first house, so it is
   counted from a sign the whole birth day fixes, named on the card: the Moon's varga sign (Candra lagna, as the kit's
   companion), else the Sun's; where both vary the varga is listed by sign. A graha whose varga sign the birth time
   decides is in no house: the card names it ("varies") with its candidates. Nothing at the noon working value is drawn
   or spoken: no As, no degree (these charts are under 324 px, where chart.js prints none, and the houses' spoken names
   are rewritten without them). R and C (D1 only, as chart.js marks them) stand where the whole birth day holds them:
   the generator walks the day (the oracle's retrogression and combustion with the chart's own orbs, held to the
   engine at every midpoint); a flag that changes during the day is on no token and the note and the house's spoken
   name say when it holds. */
const openIn = (v) => (UNK ? PLANETS.filter((p) => cellOf(p, v).signVaries) : []);
/** The D1 chart's R and C over the birth day (unknown time; tools/gen_04-varga-strata.py: true or false all day, or
    null with the spans that hold it), and their words: "from about 15:18 to the end of the day (36% of the day)". */
const DAY = UNK ? D.unknownTime : null;
const allDay = (rec, p) => !!(rec && rec[p] && rec[p].all === true);
const partDay = (rec, p) => !!(rec && rec[p] && rec[p].all === null);
const atClock = (jd) => J.fTime(jd, DAY.window.offsetMinutes);
const spanWords = (x) => `${x.spans.map(([a, b]) => `${Math.abs(a - DAY.window.start) < 1e-9 ? 'from the start of the day' : `from about ${atClock(a)}`} ${Math.abs(b - DAY.window.end) < 1e-9 ? 'to the end of the day' : `to about ${atClock(b)}`}`).join(' and ')} (${pct(x.dayFrac)} of the day)`;
/** A graha's marks that the birth time decides in varga v, in words (for its house's spoken name and the note). */
function partWords(v, p) { const w = [];
  if (v === 'D1' && partDay(DAY.combustion, p)) w.push(`combust for part of the day, ${spanWords(DAY.combustion[p])}`);
  if (partDay(DAY.retro, p)) w.push(`retrograde for part of the day, ${spanWords(DAY.retro[p])}`);
  return w; }
/** The dialog's sentence on the marks (unknown time): the grahas combust all day (D1: their C is drawn), and each
    mark the time decides (not drawn), with when it holds. */
function markNote(v) { if (!UNK) return ''; const out = []; const open = openIn(v);
  if (v === 'D1') { const all = PLANETS.filter((p) => !open.includes(p) && allDay(DAY.combustion, p)); if (all.length) out.push(`Combust all day (C): ${all.map((p) => `<b>${p}</b>`).join(' ')}.`); }
  for (const p of PLANETS) for (const w of partWords(v, p)) out.push(`<b>${p}</b> ${esc(w)}: not marked.`);
  return out.join(' '); }
const STYLE_NAME = Object.fromEntries(STYLES);
const FRAME = { Mo: { en: 'Moon', t: 'from the Moon’s sign (Candra lagna)' } };
/** The North frame under an unknown time: the Moon's varga sign where the birth day fixes it (Candra lagna, the
    tradition's frame without a Lagna); where it varies the varga is listed by sign (never another graha's frame). */
function frameOf(v) { if (!UNK) return null; const cl = cellOf('Mo', v); return cl.signVaries ? null : { id: 'Mo', sign: cl.sign }; }
const ORD = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
/** A candidate-sign list in the Grid's Latin abbreviations, by the strata's rule (formsOf): "Sc/Sg", "Sc→Pi", "any sign". */
const candText = (cl) => formsOf(cl, (s) => SIGNS[s].abbr)[0];
/** The chart object chart.js draws under an unknown time, and the tokens taken out of it. The kept grahas stand in
    their varga signs (determined: the same all day) at a placeholder in-sign order (no degree is drawn or spoken);
    chart.js counts its first house from c.bodies.Mo ('Chandra'). As and the open grahas each wait alone in a sign no
    kept graha holds, so no house they leave was packed around them. The arrows are the engine's (engArrow: the
    Matrix's); R where the whole birth day is retrograde, and in D1 C where it is combust all day (the day walk's). */
const UOBJ = new Map();
function unkObj(v, f) {
  const k = `${v}|${f ? f.id : '-'}`; if (UOBJ.has(k)) return UOBJ.get(k);
  const open = openIn(v); const keep = PLANETS.filter((p) => !open.includes(p)); const sg = {}; const deg = {};
  keep.forEach((p) => { sg[p] = VP[v][p].sign; deg[p] = 0.01 * (PLANETS.indexOf(p) + 1); });
  const free = [...Array(12).keys()].filter((s) => !keep.some((p) => sg[p] === s)); const wait = ['As', ...open];
  wait.forEach((id, i) => { sg[id] = free[i % free.length]; deg[id] = 0.005; });
  const dig = Object.fromEntries(PLANETS.map((p) => { const a = engArrow(p, v); return [p, a === 'up' ? 'exalted' : a === 'down' ? 'debilitated' : 'neutral']; }));
  const comb = v === 'D1' ? Object.fromEntries(PLANETS.map((p) => [p, { combust: allDay(DAY.combustion, p) }])) : {};
  const obj = { ...RC, lagna: { ...RC.lagna, sign: sg.As, degInSign: deg.As }, bodies: Object.fromEntries(PLANETS.map((p) => [p, { ...RC.bodies[p], sign: sg[p], degInSign: deg[p], retrograde: allDay(DAY.retro, p) }])),
    dignity: { ...RC.dignity, dignity: dig, combustion: comb } };
  const o = { obj, strip: ['As', ...open], keep, sg };
  UOBJ.set(k, o); return o;
}
/** chart.js options: no Moon ring without a birth time, and no centre caption (South and East print the Lagna there).
    The Lagna-lord underline has no option in chart.js (its rows read their own layout's flag): relayout strips it. */
const chartOpts = (o = {}) => ({ pad: 1, dark: J.isDark(), ...(UNK ? { ring: false, caption: false } : {}), ...o });
const WANT = ['As', ...PLANETS].sort().join(',');
const drewAll = (A) => !!A && !A.chips && A.drawn.filter((x) => !x.startsWith('(')).sort().join(',') === WANT;
/** One chart.js call with its packing report captured (J.audit is chart.js's report hook). file: hand the report on to
    chart.js's own verify (a chart that is shown) or not (a dry run, whose markup is discarded). */
function chartCall(style, v, s, o, file) {
  const f = UNK && style === 'north' ? frameOf(v) : null; const U = UNK ? unkObj(v, f) : null;
  let A = null; const report = J.audit; J.audit = (a) => { A = a; if (file) report(a); };
  try { return { html: J.chart(style, U ? U.obj : RC, U ? 'Chandra' : v, s, chartOpts(o)), A, U, f }; } finally { J.audit = report; }
}
/** How a varga is shown at size s: 'chart', 'crowded' (a house holds more than chart.js places at this size: it would
    fold grahas into a chip or drop them; the drawn set is compared with the full set, as chart.js's verify does) or
    'unframed' (North, unknown time, the Moon's varga sign not fixed by the birth day). */
const FIT = new Map();
function chartMode(style, v, s) {
  if (UNK && style === 'north' && !frameOf(v)) return 'unframed';
  const k = `${style}|${v}|${s}`; if (!FIT.has(k)) FIT.set(k, drewAll(chartCall(style, v, s, {}, false).A)); return FIT.get(k) ? 'chart' : 'crowded';
}
const TOK = (ids) => new RegExp(`<text class="tk [^"]*"[^>]*>(${ids.join('|')})</text>(?:<line class="ll"[^>]*/>)?(?:<text class="mk[^"]*"[^>]*>[^<]*</text>)?(?:<path class="arw"[^>]*/>)?(?:<text class="dg[^"]*"[^>]*>[^<]*</text>)?`, 'g');
const DG = /<text class="dg[^"]*"[^>]*>[^<]*<\/text>/g;
/** Unknown time: take tokens out (As, the open grahas), the degrees (placeholders: chart.js prints them from 324 px)
    and the Lagna-lord underline (no Lagna: chart.js would underline the lord of its frame sign, or of the sign an open
    graha waits in), and re-centre each row that changed (from chart.js's own boxes: the row keeps its centre and its
    gap; a token without its degree is its box less the degree's advance and its 2.5 px lead). */
function relayout(html, A, ids) {
  const S = new Set(ids); const dx = {}; const dgW = {};
  for (const m of html.matchAll(TOK(['As', ...PLANETS]))) { const d = /<text class="dg[^"]*"[^>]*data-w="([-\d.]+)"/.exec(m[0]); if (d) dgW[m[1]] = 2.5 + +d[1]; }
  const wOf = (b) => b.x1 - b.x0 - (dgW[b.id] || 0);
  for (const r of A.regions) { const rows = new Map(); for (const b of r.boxes) { const k = Math.round(b.y0 * 100); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(b); }
    for (const bs of rows.values()) { const kept = bs.filter((b) => !S.has(b.id)); if (!kept.length || (kept.length === bs.length && !kept.some((b) => dgW[b.id]))) continue;
      bs.sort((a, b) => a.x0 - b.x0); const gap = bs.length > 1 ? bs[1].x0 - bs[0].x1 : 0; const mid = (bs[0].x0 + bs[bs.length - 1].x1) / 2;
      let x = Math.round(mid - (kept.reduce((s, b) => s + wOf(b), 0) + gap * (kept.length - 1)) / 2);
      for (const b of kept) { if (Math.abs(x - b.x0) > 1e-6) dx[b.id] = x - b.x0; x += wOf(b) + gap; } } }
  return (ids.length ? html.replace(TOK(ids), '') : html).replace(DG, '').replace(/<line class="ll"[^>]*\/>/g, '')
    .replace(TOK(PLANETS), (m, id) => (dx[id] ? `<g transform="translate(${r3(dx[id])} 0)">${m}</g>` : m));
}
/** A house's spoken name under an unknown time: its sign and, in a North chart, its place from the frame; its fixed
    grahas with the marks the chart draws (retrograde all day; in D1 combust all day: chart.js's own test on the
    object it drew) and, in parentheses, a mark the birth time decides; never a bhāva or a degree. */
function houseName(v, U, f, sign) {
  const occ = U.keep.filter((p) => U.sg[p] === sign).map((p) => { const pw = partWords(v, p);
    return `${GR[p].en}${J.isRetro(U.obj, p) ? ' retrograde' : ''}${v === 'D1' && J.isCombust(U.obj, p) ? ' combust' : ''}${pw.length ? ` (${pw.join('; ')})` : ''}`; });
  return `${SIGNS[sign].iast} (${SIGNS[sign].en})${f ? `, ${ORD(((sign - f.sign + 12) % 12) + 1)} from the ${FRAME[f.id].en}` : ''}: ${occ.length ? occ.join(', ') : openIn(v).length ? 'no fixed graha' : 'empty'}`;
}
/** A varga chart, or null where the cell shows a list (chartMode). Unknown time: the tokens taken out (As, the open
    grahas), the degrees, the Lagna-lord underline, the bhāva numbers, the Lagna mark (North's two rules, South's
    corner, East's edge) and every house's spoken name rewritten (houseName). */
function vargaChart(style, v, s, o = {}, probe = false) {
  if (chartMode(style, v, s) !== 'chart') return null;
  const { html, A, U, f } = chartCall(style, v, s, o, !probe); if (!UNK) return html;
  let i = 0;
  return relayout(html, A, U.strip)
    .replace(/<text class="bnum"[^>]*>[^<]*<\/text>|<tspan class="bnum"[^>]*>[^<]*<\/tspan>|<line class="lagna-mark"[^>]*\/>|<clipPath id="lc-[^"]*"><polygon[^>]*\/><\/clipPath><polygon class="lagna-edge"[^>]*\/>/g, '')
    .replace(/(<(?:polygon|rect) class="hit"[^>]*aria-label=")[^"]*(")/g, (m, a, b) => { const sign = f ? (f.sign + i) % 12 : i; i++; return `${a}${esc(houseName(v, U, f, sign))}${b}`; });
}
/** The frame's name for a card header, a title and a label. */
function frameWords(style, v) {
  if (!UNK) return null; const f = style === 'north' ? frameOf(v) : null;
  if (style !== 'north') return { short: 'no Lagna', long: `signs fixed (${STYLE_NAME[style]} Indian); no Lagna, the birth time is unknown` };
  return f ? { short: `from ${f.id}`, long: `counted ${FRAME[f.id].t}; no Lagna, the birth time is unknown` }
    : { short: 'by sign', long: 'listed by sign: the Moon’s sign varies with birth time, so no house is counted from it; no Lagna' };
}
/** The chart's spoken list: a known time, chart.js's (one line per bhāva from the Lagna); an unknown time, one line
    per sign holding a fixed graha (North: in the frame's order), then each open graha with its candidates. */
function chartSr(v, style = st.style) {
  if (!UNK) return J.srList(RC, v);
  const f = style === 'north' ? frameOf(v) : null; const U = unkObj(v, f); const fw = frameWords(style, v);
  const signs = [...Array(12).keys()].map((i) => (f ? (f.sign + i) % 12 : i)).filter((s) => U.keep.some((p) => U.sg[p] === s));
  const li = [`No Lagna: the birth time is unknown. ${fw.long[0].toUpperCase()}${fw.long.slice(1).replace(/; no Lagna.*$/, '')}.`, ...signs.map((s) => houseName(v, U, f, s)),
    ...openIn(v).map((p) => `${GR[p].en}: varies with birth time, ${cellOf(p, v).signs.map((x) => SIGNS[x].iast).join(' or ')}`)];
  return `<ol class="sr-only">${li.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>`;
}
/** A varga shown as its signs and their grahas (chartMode 'crowded' or 'unframed'), worded as data: the house that
    holds too many, or why no house is counted. Crowded: the chart enlarged on Enter or the button (R13). */
function listHtml(v, s, mode, enlarge = true) {
  const by = new Map(); const add = (sg, id) => { if (!by.has(sg)) by.set(sg, []); by.get(sg).push(id); };
  if (!UNK) add(VP[v].As.sign, 'As'); for (const p of PLANETS) if (!openIn(v).includes(p)) add(VP[v][p].sign, p);
  const li = [...by].sort((a, b) => a[0] - b[0]).map(([sg, ids]) => `<li><b>${SIGNS[sg].abbr}</b><span class="gs">${ids.map((id) => `<span${id === 'As' ? ' class="lg"' : ''}>${id}</span>`).join(' ')}</span></li>`);
  const og = new Map(); for (const p of openIn(v)) { const t = candText(cellOf(p, v)); if (!og.has(t)) og.set(t, []); og.get(t).push(p); }
  for (const [t, ps] of og) li.push(`<li><b class="vg">${esc(t)}</b><span class="gs">${ps.map((p) => `<span>${p}</span>`).join(' ')}</span></li>`);
  let head;
  if (mode === 'crowded') { const [sg, ids] = [...by].sort((a, b) => b[1].length - a[1].length)[0]; const n = ids.filter((x) => x !== 'As').length;
    head = `${ids.includes('As') ? 'Lagna and ' : ''}${n} ${n === 1 ? 'graha' : 'grahas'} in ${sa(SIGNS[sg].iast)}`; }
  else head = enlarge ? null : 'Listed by sign';   // the Grid states the North frame once (gridNote), its cell header "by sign"; the dialog's box says it
  const btn = enlarge && mode === 'crowded' ? `<button class="btn small" data-enlarge="${v}" aria-label="${esc(`Enlarge ${v} ${VARGA[v][0]}`)}" title="Enlarge (Enter on the list)">${J.ico('focus', 's12')}Enlarge</button>` : '';
  // a list with no Enlarge button (unframed) is itself the varga's keyboard stop (Enter enlarges it, as on a chart)
  return `<div class="vfit${enlarge ? '' : ' dl'}" style="width:${s + 2}px;height:${s + 2}px" role="group"${enlarge && mode !== 'crowded' ? ' tabindex="0" aria-keyshortcuts="Enter"' : ''} aria-label="${esc(`${v} ${VARGA[v][0]}, by sign${mode === 'crowded' ? '' : ': the Moon’s sign varies with birth time, so no house is counted'}`)}">${head ? `<p>${head}</p>` : ''}<ul>${li.join('')}</ul>${btn}</div>`;
}
/** The Grid: the prototype's Vargas grid (screens.js vargasScreen): 16 charts and its two side cards, the Viṃśopaka
    card on the Ṣoḍaśavarga with Parāśara's weights whatever the varga set (as the app's Grid card). */
const GJOBS = [];
function gridHtml(s) {
  const style = st.style; GJOBS.length = 0;
  const cells = SHODASHA.map((key, i) => { const nm = VARGA[key]; const op = openIn(key); const fw = frameWords(style, key);
    const lg = UNK ? fw.long : `Lagna ${SIGNS[VP[key].As.sign].en}`;
    const vary = op.length ? `varies with birth time: ${op.map((p) => `${GR[p].en} (${cellOf(p, key).signs.map((x) => SIGNS[x].iast).join(' or ')})`).join(', ')}` : '';
    GJOBS.push({ style, key, s, label: `${key} ${nm[0]}, ${STYLE_NAME[style]} Indian, ${lg}${op.length ? `; varies with birth time: ${op.map((p) => GR[p].en).join(', ')}` : ''}` });
    const fr = UNK && style === 'north' ? `<span class="fr">${fw.short}</span>` : '';
    const sch = UNK ? `<span class="sch">${fr}${op.length ? `${fr ? ' · ' : ''}<span class="vgn">${op.join(' ')} ${op.length === 1 ? 'varies' : 'vary'}</span>` : ''}</span>` : `<span class="sch">${sa(nm[2])}</span>`;
    return `<div class="vcell" data-v="${key}" role="group" aria-label="${esc(`${key} ${nm[0]}, chart ${i + 1} of 16`)}"><div class="vcell-h" title="${esc(`${key} ${nm[0]} — ${J.METHOD[method(key)]} · ${nm[2]}${UNK ? ` · ${fw.long}` : ''}${vary ? ` · ${vary}` : ''}`)}"><span class="k">${key}</span><span class="n">${sa(nm[0])}</span>${sch}</div>
      <div class="vchart" data-gchart="${i}"></div>${chartSr(key, style)}</div>`; }).join('');
  const shd = 'shodasavarga';
  const xs = ` style="height:${s + 2}px"`; const xc = `${UNK ? ' rng' : ''}${s < 200 ? ' short' : ''}`;
  // the numerals' column: the widest of them, the same in every row (so every bar has one length and its ticks align)
  const nw = Math.ceil(Math.max(...STRATA(shd).map((id) => J.tw(fR(engScore(shd, id), fScore), '400 11px Inter'))) + 1);
  const card = `<div class="vcell extra"><div class="vcell-h"><span class="k">${sa('Viṃśopaka')}</span><span class="sch">16 vargas · of 20</span></div><div class="xcard${xc}" style="height:${s + 2}px;--nw:${nw}px">
      ${STRATA(shd).map((id) => { const r = engScore(shd, id); return `<div class="vb" title="${esc(`${GR[id].en}: ${fR(r, fScore)} of 20${isR(r) ? ' over the birth day' : ''}`)}"><b>${id}</b><span class="bar">${[5, 10, 15].map((t) => `<s style="left:${t * 5}%"></s>`).join('')}<i style="width:${K.util.r1((r.min / 20) * 100)}%"></i>${isR(r) ? `<u style="left:${K.util.r1((r.min / 20) * 100)}%;width:${K.util.r1(((r.max - r.min) / 20) * 100)}%"></u>` : ''}</span><span class="r num">${isR(r) ? `<span class="vg">${fR(r, fScore)}</span>` : fR(r, fScore)}</span></div>`; }).join('')}
      <div class="foot">${sa('Parāśara')} weights · ticks every 5</div></div></div>`;
  // the count: the generator's (oracle, checked equal to the engine; under an unknown time the lowest and highest count
  // of any instant of the birth day, never a sum of the cells' bounds); T-EQ holds it to the engine's (gridEq)
  const sameCount = (id) => { if (id === 'As') { const n = J.sameAsD1(RC, 'As'); return { lo: n, hi: n }; } const x = D.sameCount[id]; return typeof x === 'number' ? { lo: x, hi: x } : { lo: x.min, hi: x.max }; };
  const same = `<div class="vcell extra" title="How many of the 16 vargas put the graha in its D1 sign, D1 itself included (the prototype Grid card's count, components.js sameAsD1). The Strata and the Matrix outline the other 15 only.${UNK ? ' Birth time unknown: a hollow mark is a varga whose sign the time decides; the count is the lowest and highest of any birth time that day.' : ''}"><div class="vcell-h"><span class="k">Same sign as D1</span><span class="sch">of 16</span></div><div class="xcard${xc}"${xs}>
      ${['As', ...PLANETS].map((id) => { if (id === 'As' && UNK) return `<div class="sd" title="Lagna undetermined: the birth time is unknown"><b class="lg">As</b><span class="dots und">undetermined</span><span class="r num">—</span></div>`;
        const s0 = id === 'As' ? VP.D1.As.sign : VP.D1[id].sign; const k = sameCount(id);
        return `<div class="sd" data-id="${id}" data-same="${k.lo === k.hi ? k.lo : `${k.lo}..${k.hi}`}"><b class="${id === 'As' ? 'lg' : ''}">${id}</b><span class="dots" aria-hidden="true">${SHODASHA.map((v) => { const x = id === 'As' ? VP[v].As.sign === s0 : v === 'D1' ? true : UNK ? cellOf(id, v).same : VP[v][id].sign === s0; return `<i class="${x === undefined ? 'vary' : x ? 'on' : ''}" title="${v}"></i>`; }).join('')}</span><span class="r num">${k.lo === k.hi ? k.lo : `<span class="vg">${k.lo}–${k.hi}</span>`}</span></div>`; }).join('')}
      <div class="foot"><kbd>M</kbd> matrix · <kbd>⇧S</kbd> strata</div></div></div>`;
  const note = !UNK ? '' : `<p class="vgnote">${style === 'north' ? 'Birth time unknown, so no Lagna: each North chart counts its houses from the Moon’s sign where the birth day fixes it (Candra lagna), else lists the varga by sign.' : `Birth time unknown, so no Lagna: the ${STYLE_NAME[style]} Indian signs stand fixed and no bhāva is numbered.`} A graha whose varga sign varies stands in no house; its cell’s header names it.</p>`;
  return `${note}<div class="vgrid">${cells}${card}${same}</div>`;
}
/** The Grid's keyboard stop for the cursor's varga: its chart (a Tab stop; Enter enlarges it) or its list. */
function gridStop() { const cell = document.querySelector(`.vview[data-view="grid"] .vcell[data-v="${st.col}"]`); return cell && (cell.querySelector('svg.chart') || cell.querySelector('.vfit [data-enlarge]') || cell.querySelector('.vfit[tabindex]')); }
/** A Grid chart mount (components.js mountChart's sizing: the cell's width less the pad, never over the designed
    200 px; never at a width it is not shown at). */
function mountGridChart(el) {
  const j = GJOBS[+el.dataset.gchart]; if (!j || !el.getClientRects().length) return; const w = el.getBoundingClientRect().width; if (!(w > 40)) return;
  const s = Math.min(j.s, Math.floor(w - 2)); if (el.dataset.s === String(s)) return; el.dataset.s = s;
  el.innerHTML = vargaChart(j.style, j.key, s, { label: j.label }) || listHtml(j.key, s, chartMode(j.style, j.key, s));
}
let gridRO = null;
/** A cell header's notes, fitted by a fixed ladder, never an ellipsis (the header's title has the whole): the open
    grahas by name, then their count, then (a list, which shows them itself) no count, then the varga's name steps
    back into the title (its key stays). */
function fitVary(root) {
  for (const h of root.querySelectorAll('.vcell-h')) { const n = h.querySelector('.vgn'); const nm = h.querySelector('.n'); if (!n) continue; if (!n.dataset.full) n.dataset.full = n.textContent;
    const over = () => { const f = K.audit.textFit(h); return h.scrollWidth > h.clientWidth || !!(f && f.over > 0.05); };
    const list = !!h.parentNode.querySelector('.vfit'); const dot = n.previousSibling && n.previousSibling.nodeType === 3 ? n.previousSibling : null;
    n.textContent = n.dataset.full; n.hidden = false; if (dot) dot.nodeValue = ' · '; if (nm) nm.hidden = false;
    if (over()) { const k = n.dataset.full.split(' ').length - 1; n.textContent = `${k} ${k === 1 ? 'varies' : 'vary'}`; }
    if (over() && list) { n.hidden = true; if (dot) dot.nodeValue = ''; }
    if (over() && nm) nm.hidden = true; }
}
/** The Grid: three rows of six cells, every chart at its designed 200 px (less only where a cell is narrower); where
    the view is shorter (the warning banners of the polar and unknown states) the Grid scrolls, the charts never
    shrink. Drawn only while shown, at the size it shows at. */
const GRID_S = 200;
function drawGrid() {
  const el = document.querySelector('.vview[data-view="grid"]'); if (!el || st.view !== 'grid' || !el.getClientRects().length) return;
  el.innerHTML = gridHtml(GRID_S);
  const charts = [...el.querySelectorAll('[data-gchart]')]; const mount = () => { let n = 0; charts.forEach((x) => { const w = Math.round(x.clientWidth); if (w !== +x.dataset.mw) { n++; x.dataset.mw = w; mountGridChart(x); } }); return n; };
  el.classList.remove('gscroll'); mount(); if (gridScroll(el)) mount();
  fitVary(el);
  if (gridRO) gridRO.disconnect(); if (!window.ResizeObserver) return;
  // a width change re-mounts on the next frame (never inside the observer's delivery: no resize loop); a height change
  // of the view re-decides its scroll gutter. The first delivery finds nothing changed (T-IDLE).
  let h0 = Math.round(el.clientHeight);
  gridRO = new ResizeObserver(() => requestAnimationFrame(() => { if (st.view !== 'grid') return; const h = Math.round(el.clientHeight);
    let n = 0; if (h !== h0) { h0 = h; gridScroll(el); } n += mount(); if (n) fitVary(el); }));
  charts.forEach((x) => gridRO.observe(x)); gridRO.observe(el);
}
/** The Grid scrolls only where the view is shorter than its three rows (the polar and unknown states' banners): only
    then is the scroll gutter reserved, and below 1440 the column gap closes 8 → 6 so the 1280 cell keeps s = 200 beside
    it; a Grid that fits keeps the gap and no blank gutter. Returns whether the class changed. */
function gridScroll(el) { const was = el.classList.contains('gscroll'); el.classList.remove('gscroll'); const need = el.scrollHeight > el.clientHeight + 0.5; el.classList.toggle('gscroll', need); return need !== was; }

/* ---------------------------------------------------------------------------------------------
   R13: Enter on a cell (the strata or the Matrix) opens its varga chart enlarged, as the Grid's header does in the
   app (a modal dialog: [ ] step through the vargas, Esc or Close returns to the cell).
   --------------------------------------------------------------------------------------------- */
let DLG = null;
/** The dialog's parts for varga v in a chart style (its chart at 420 px in every time state: under an unknown time
    chart.js would print placeholder degrees from 324 px, and relayout takes them out). probe: an unseen measuring copy
    (dlgProbe), whose charts are not reported to chart.js's verify. */
function dlgParts(v, style = st.style, probe = false) {
  const nm = VARGA[v]; const i = SHODASHA.indexOf(v); const prev = SHODASHA[(i + 15) % 16], next = SHODASHA[(i + 1) % 16]; const s = 420; const op = openIn(v);
  const fw = frameWords(style, v);
  const ch = vargaChart(style, v, s, { label: `${v} ${nm[0]}, ${STYLE_NAME[style]} Indian, ${UNK ? fw.long : `Lagna ${SIGNS[VP[v].As.sign].en}`}` }, probe) || listHtml(v, s, chartMode(style, v, s), false);
  const frame = UNK ? `No Lagna (the birth time is unknown): ${style === 'north' ? (frameOf(v) ? `counted ${FRAME[frameOf(v).id].t}` : 'the Moon’s sign varies, so no house is counted; listed by sign') : 'the signs stand fixed, no house is numbered'}. ` : '';
  const note = UNK ? `${frame}${op.length ? `Varies with birth time, in no house: ${op.map((p) => `<b>${p}</b> ${esc(candText(cellOf(p, v)))}`).join(' · ')}. ` : ''}${markNote(v)}`.trim() : '';
  return { i, prev, next, title: `${v} <span lang="sa-Latn">${nm[0]}</span>${deva(nm[1])}`, method: `${sa(J.METHOD[method(v)])} · ${sa(nm[2])}`, chart: `${ch}${chartSr(v, style)}`, note,
    step: (w, d) => [`${d < 0 ? 'Previous' : 'Next'}: ${w} ${VARGA[w][0]}`, d < 0 ? `${J.ico('arrowl', 's12')}${w}<kbd aria-hidden="true">[</kbd>` : `${w}${J.ico('arrowr', 's12')}<kbd aria-hidden="true">]</kbd>`] };
}
function dlgHtml(v, style = st.style, probe = false) {
  const P = dlgParts(v, style, probe); const [pl, ph] = P.step(P.prev, -1), [nl, nh] = P.step(P.next, 1); const Q = probe ? null : dlgProbe(style); const nh0 = Q ? Q.noteH : 0;
  const bw = Q ? ` style="min-width:${Q.btnW}px"` : '';
  return `<div class="vd-h"><h2${probe ? '' : ' id="vdlg-t"'} tabindex="-1">${P.title}</h2><span class="h-note">${P.method}</span><span class="grow"></span><button class="ic-btn vd-x" aria-label="Close (Esc)" title="Close (Esc)">${J.ico('x', 's12')}</button></div>
    <div class="vd-chart">${P.chart}</div><p class="vd-note"${P.note || nh0 ? '' : ' hidden'}${nh0 ? ` style="min-height:${nh0}px"` : ''}>${P.note}</p>
    <div class="vd-f"><button class="btn small" data-step="${P.prev}" data-dir="-1" aria-label="${esc(pl)}" aria-keyshortcuts="["${bw}>${ph}</button><span class="grow"></span><button class="btn small" data-step="${P.next}" data-dir="1" aria-label="${esc(nl)}" aria-keyshortcuts="]"${bw}>${nh}</button></div>
    <div class="sr-only" aria-live="polite" data-dlive></div>`;
}
/** A step ([ ], Previous, Next) updates the dialog in place: heading, chart, note and the step buttons' targets; focus
    stays where it was (on the step button a second Enter steps again), and the dialog's own live region says where
    it is (the page's is inert behind the modal). */
function dlgFill(v) {
  const d = DLG.d; const P = dlgParts(v); DLG.v = v; const Q = dlgProbe(st.style); const nh0 = Q.noteH;
  d.querySelector('#vdlg-t').innerHTML = P.title; d.querySelector('.vd-h .h-note').innerHTML = P.method; d.querySelector('.vd-chart').innerHTML = P.chart;
  const n = d.querySelector('.vd-note'); n.innerHTML = P.note; n.hidden = !P.note && !nh0; n.style.minHeight = nh0 ? `${nh0}px` : '';
  for (const b of d.querySelectorAll('[data-step]')) { const dir = +b.dataset.dir; const w = dir < 0 ? P.prev : P.next; const [l, h] = P.step(w, dir); b.dataset.step = w; b.setAttribute('aria-label', l); b.innerHTML = h; b.style.minWidth = `${Q.btnW}px`; }
}
/** The dialog measured unseen, once per chart style and script: every varga's note at its natural height and its step
    buttons at their natural widths (the tallest note and the widest button are then reserved, so the dialog's height,
    and with it the step buttons a centred modal places, never move as the vargas step, nor does a button's edge as its
    label changes "D2" → "D60"), then every varga with both held: the dialog's box and both step buttons' boxes within
    it, which the page audit requires identical for all 16. */
const DLGP = new Map();
function dlgProbe(style) {
  const k = `${style}|${LB.hi ? 'hi' : 'la'}`; if (DLGP.has(k)) return DLGP.get(k);
  const d = document.createElement('dialog'); d.className = 'vdlg'; d.setAttribute('aria-hidden', 'true'); d.inert = true;
  d.style.cssText = 'visibility:hidden;position:fixed;left:0;top:0;margin:0;pointer-events:none'; d.open = true; document.body.appendChild(d);
  let noteH = 0, btnW = 0; for (const v of SHODASHA) { d.innerHTML = dlgHtml(v, style, true); const n = d.querySelector('.vd-note'); if (!n.hidden) noteH = Math.max(noteH, Math.ceil(n.getBoundingClientRect().height));
    for (const b of d.querySelectorAll('[data-step]')) btnW = Math.max(btnW, Math.ceil(b.getBoundingClientRect().width)); }
  const rects = SHODASHA.map((v) => { d.innerHTML = dlgHtml(v, style, true); const n = d.querySelector('.vd-note'); if (noteH) { n.hidden = false; n.style.minHeight = `${noteH}px`; }
    for (const b of d.querySelectorAll('[data-step]')) b.style.minWidth = `${btnW}px`;
    const b = d.getBoundingClientRect(); return [b.width, b.height, ...[...d.querySelectorAll('[data-step]')].flatMap((x) => { const r = x.getBoundingClientRect(); return [r.left - b.left, r.top - b.top, r.width, r.height]; })].map((x) => Math.round(x * 100) / 100); });
  d.remove(); const o = { noteH, btnW, rects }; DLGP.set(k, o); return o;
}
function dlgSay(msg) { const el = DLG && DLG.d.querySelector('[data-dlive]'); if (!el) return; el.textContent = ''; requestAnimationFrame(() => { el.textContent = msg; }); }
function openVarga(v, opener) {
  if (!SHODASHA.includes(v)) return;
  const pos = `chart ${SHODASHA.indexOf(v) + 1} of 16`;
  if (DLG) { const step = v !== DLG.v; dlgFill(v); dlgCheck(); if (step) dlgSay(`${v} ${VARGA[v][0]}, ${pos}`); return; }
  const d = document.createElement('dialog'); d.className = 'vdlg'; d.setAttribute('aria-labelledby', 'vdlg-t'); d.innerHTML = dlgHtml(v);
  document.body.appendChild(d); DLG = { d, v, opener: opener || document.activeElement };
  d.addEventListener('close', () => { const o = DLG && DLG.opener; d.remove(); DLG = null; if (o && o.isConnected) o.focus({ preventScroll: true }); else { const svg = svgOf(); const cc = svg && cursorCell(svg); if (cc) cc.focus({ preventScroll: true }); } });
  d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('vd-x')) d.close(); else if (b.dataset.step) openVarga(b.dataset.step); });
  d.showModal(); d.querySelector('.vd-x').focus(); dlgCheck();
  dlgSay(`${v} ${VARGA[v][0]} enlarged, ${pos}`);
}

/* The kit's page audit covers its own classes only; this page's HTML companions (side card, Matrix, inspector table,
   Grid cards) get the same clip test here, plus a no-touch test between a header's two halves. */
function pageAudit(root, kit = true) {
  if (kit) K.audit.page(root);
  const V = (window.__verify.companions = { checked: 0, clipped: 0, touching: 0 }); const bad = (m) => window.__errors.push(`instrument ${ID} companions: ${m}`);
  for (const e of root.querySelectorAll('.mtx th, .mtx td, .mtx-foot > *, .vtab th, .vtab td, .vst th, .vst td, .vs-h > *, .vs-sub > *, .vgrade, .vcell-h > span, .xcard .foot, .xcard .vb > *, .xcard .sd > *, .seg-l')) {
    if (!e.textContent.trim() || !e.getClientRects().length || getComputedStyle(e).display === 'inline' || getComputedStyle(e).visibility === 'hidden') continue; V.checked++;
    if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) { V.clipped++; bad(`clipped “${e.textContent.trim().slice(0, 40)}” (${e.scrollWidth}×${e.scrollHeight} in ${e.clientWidth}×${e.clientHeight})`); } }
  for (const h of root.querySelectorAll('.vcell-h, .mtx-foot, .ic-h, .vs-h, .vs-sub')) { const kids = [...h.children].filter((k) => k.getClientRects().length && k.textContent.trim()).map((k) => [k, k.getBoundingClientRect()]);
    for (let i = 1; i < kids.length; i++) if (kids[i][1].left < kids[i - 1][1].right + 3 && kids[i][1].top < kids[i - 1][1].bottom && kids[i][1].bottom > kids[i - 1][1].top) { V.touching++; bad(`“${kids[i - 1][0].textContent.trim().slice(0, 24)}” touches “${kids[i][0].textContent.trim().slice(0, 24)}”`); } }
  // the Grid: a cell header, a card row or a list box never cuts or wraps its text (each holds one line)
  for (const e of root.querySelectorAll('.vcell-h, .xcard .vb, .xcard .sd, .xcard .foot, .vfit')) { if (!e.getClientRects().length) continue; V.checked++; const f = K.audit.textFit(e);
    if (e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight + 0.5 || (f && f.over > 0.05)) { V.clipped++; bad(`clipped “${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)}” (${f ? f.need : e.scrollWidth} px in ${f ? f.have : e.clientWidth}; ${e.scrollHeight} px tall in ${e.clientHeight})`); } }
  for (const e of root.querySelectorAll('.xcard .vb > *, .xcard .sd > *, .vfit li > b, .vfit li .gs > span')) { if (!e.getClientRects().length || !e.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(e);
    const tops = new Set([...rg.getClientRects()].filter((q) => q.width > 0.01).map((q) => Math.round(q.top))); if (tops.size > 1) { V.clipped++; bad(`“${e.textContent.trim().slice(0, 40)}” wraps onto ${tops.size} lines`); } }
  // the focus graha's Viṃśopaka table, wherever it is shown (side card, inspector): its Points column and its total row
  // hold the widest value of every scored graha (vimCols), so selecting another graha never cuts one (the gate's
  // sweeps keep the default focus)
  const W = vimCols(st.sc);
  for (const tb of document.querySelectorAll('table.vtab')) { if (!tb.getClientRects().length) continue; V.vtabs = (V.vtabs || 0) + 1;
    const pt = tb.querySelector('tbody tr:not(.tot) td.pt'); const w = pt ? pt.getBoundingClientRect().width : 0; if (pt && w + 0.01 < W.points) bad(`the Viṃśopaka table's Points column is ${r3(w)} px; the widest value of any graha needs ${W.points}`);
    const tt = tb.querySelector('tr.tot td'); const need = tdW(UNK ? TOTAL_UNK : 'Total', 500) + 14; if (tt && tt.getBoundingClientRect().width + 0.01 < need) bad(`the total's label needs ${r3(need)} px, has ${r3(tt.getBoundingClientRect().width)}`); }
  // the side card's widths are measured by shape on the page (twS: every digit read as 0); every text measured whole
  // (J.tw) must give the same widths, or the shapes are not exact in the font as laid out
  { const sc = st.sc; const a = vimCols(sc), b = vimColsBy(sc, J.tw), c = sideCols(sc, twS), d = sideCols(sc, J.tw), nA = wideNat(sc), nB = wideNat(sc, J.tw);
    // and rankBeside's Matrix half (the numeral at 400 12 px, by shape)
    const mx = SCH.flatMap((s2) => STRATA(s2).map((p) => fR(scoreOf(s2, p), fScore))).filter((t) => twS(t, '400 12px Inter') !== J.tw(t, '400 12px Inter'));
    const diff = [...Object.keys(b).filter((k) => a[k] !== b[k]).map((k) => `${k} ${a[k]} ≠ ${b[k]}`), ...['scW', 'grW'].filter((k) => c[k] !== d[k]).map((k) => `${k} ${c[k]} ≠ ${d[k]}`), ...(nA !== nB ? [`natural width ${nA} ≠ ${nB}`] : []), ...mx.map((t) => `the Matrix numeral “${t}” by shape ${twS(t, '400 12px Inter')} ≠ ${J.tw(t, '400 12px Inter')}`)];
    V.widthsByShape = diff.length ? `differ: ${diff.join(', ')}` : 'exact'; if (diff.length) bad(`the side card's widths measured by shape differ from every text measured whole: ${diff.join(', ')}`); }
  if (UNK) unknownAudit(bad);
  { const rl = document.querySelector(`[data-rule="${ID}"] .rl-what`); V.checked++;
    if (rl && rl.getClientRects().length && !UNK && window.innerWidth >= 1280 && !/area = score/.test(rl.textContent)) bad(`the rule line dropped “area = score” at ${window.innerWidth} px (the tags shorten and the checks collapse first)`); }
  gridEq(bad); wideEq(bad); dlgAudit(bad);
}
/** T-STATE for this page's own companions (the gate's T-STATE scans text and the Lagna mark; these are the marks it
    does not know): no Lagna-lord underline, bhāva number, Lagna mark or edge, degree or As token in any Grid or dialog
    chart; the Matrix inspector shows the day's facts only (no row the engine lists indeterminate or the noon instant
    decides: one longitude, motion, kāraka, daśā, avasthā, tārā, dignity). */
function unknownAudit(bad) {
  const SEL = 'line.ll, line.lagna-mark, polygon.lagna-edge, text.bnum, tspan.bnum, text.dg';
  for (const svg of document.querySelectorAll('.vview[data-view="grid"] svg.chart, dialog.vdlg svg.chart')) {
    const m = svg.querySelector(SEL); if (m) bad(`birth time unknown: a ${m.tagName}.${m.getAttribute('class')} (a Lagna or noon mark) in the ${svg.closest('dialog') ? 'enlarged' : 'Grid'} chart ${svg.closest('[data-v]') ? svg.closest('[data-v]').dataset.v : DLG && DLG.v}`);
    for (const t of svg.querySelectorAll('text.tk')) if (t.textContent === 'As') bad('birth time unknown: an As token in a varga chart');
    marksAudit(svg, bad); }
  // a chart's note never says what the engine does not give: no sentence that claims no combustion
  for (const e of document.querySelectorAll('.vd-note, .vgnote, .vcell-h, ol.sr-only')) if (/gives none|no combustion/i.test(e.textContent)) bad(`birth time unknown: “${e.textContent.trim().slice(0, 60)}” claims no combustion; the day walk has the grahas combust all day`);
  const ins = document.querySelector('[data-mount="vins"] .inspector'); if (!ins) return; const f = K.bus.state.focus; if (!f || f.kind !== 'graha') return;
  if (f.id === 'As') { if (!ins.querySelector('[data-lagna]') || !/undetermined/.test(ins.textContent) || /Focus\s*None/.test(ins.textContent)) bad('birth time unknown: the Lagna selected, the inspector does not say it is undetermined'); return; }
  const sec = ins.querySelector('.ins-sec'); const dts = sec ? [...sec.querySelectorAll('dt')].map((d) => d.textContent.trim()) : [];
  const extra = dts.filter((d) => !DAY_DT.includes(d)); if (!sec || !sec.dataset.day || extra.length) bad(`birth time unknown: the inspector of ${f.id} shows ${extra.length ? extra.join(', ') : 'the workspace inspector'}, not the day's facts only`);
  for (const k of ['Kāraka', 'Avasthā', 'Motion', 'From Sun', 'Dignity', 'Why']) if (ins.textContent.includes(k)) bad(`birth time unknown: the inspector of ${f.id} prints “${k}”, a value the birth time decides`);
}
/** R13's dialog never moves its step buttons as the vargas step: for every chart style, the 16 vargas measured unseen
    (dlgProbe) give one dialog box and one place for each step button. */
function dlgAudit(bad) {
  const V = (window.__verify.dialog = { styles: {} });
  for (const [sty] of STYLES) { const P = dlgProbe(sty); const r0 = P.rects[0]; let moved = 0;
    const off = []; P.rects.forEach((r, i) => { if (r.length !== r0.length || r.some((x, j) => Math.abs(x - r0[j]) > 0.01)) { moved++; off.push(`${SHODASHA[i]} ${r[0]} × ${r[1]}, buttons ${r.slice(2).join(' ')}`); } });
    if (moved) bad(`stepping the enlarged varga (${sty}) moves its step buttons: ${SHODASHA[0]} ${r0[0]} × ${r0[1]}, buttons ${r0.slice(2).join(' ')}; ${off.slice(0, 3).join('; ')}${off.length > 3 ? `; and ${off.length - 3} more` : ''}`);
    V.styles[sty] = { noteH: P.noteH, btnW: P.btnW, box: r0.slice(0, 2), moved }; }
}
/** The open dialog, after each open and step: the step buttons stay where they were in this style, and (unknown time)
    its chart's marks are the day's. */
function dlgCheck() {
  if (!DLG) return; const b = DLG.d.getBoundingClientRect(); const r = [b.left, b.top, b.width, b.height, ...[...DLG.d.querySelectorAll('[data-step]')].flatMap((x) => { const q = x.getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; })].map((x) => Math.round(x * 100) / 100);
  if (!DLG.r0 || DLG.sty !== st.style) { DLG.r0 = r; DLG.sty = st.style; }
  else if (r.some((x, j) => Math.abs(x - DLG.r0[j]) > 0.01)) window.__errors.push(`instrument ${ID}: the dialog moved on stepping to ${DLG.v}: ${r.join(', ')} (was ${DLG.r0.join(', ')})`);
  if (UNK) { const svg = DLG.d.querySelector('svg.chart'); if (svg) marksAudit(svg, (m) => window.__errors.push(`instrument ${ID} companions: ${m}`)); }
}
/** The marks on a varga chart's tokens under an unknown time (the generator's day walk): an R only on a graha
    retrograde the whole birth day, a C only in D1 and only on one combust the whole day; in the enlarged chart (420 px,
    where chart.js prints both) every such mark is drawn, and the house names say the same. */
function tokMarks(svg) { const o = {}; let cur = null; for (const t of svg.querySelectorAll('text.tk, text.mk')) { if (t.classList.contains('tk')) { cur = t.textContent; o[cur] = ''; } else if (cur) o[cur] += t.textContent; } return o; }
function marksAudit(svg, bad) {
  const dlg = !!svg.closest('dialog.vdlg'); const v = dlg ? DLG && DLG.v : svg.closest('[data-v]') && svg.closest('[data-v]').dataset.v; if (!v) return; const mk = tokMarks(svg); const where = `${dlg ? 'the enlarged' : 'the Grid'} ${v} chart`;
  const U = unkObj(v, st.style === 'north' ? frameOf(v) : null);
  for (const [id, m] of Object.entries(mk)) {
    if (m.includes('C') && (v !== 'D1' || !allDay(DAY.combustion, id))) bad(`birth time unknown: ${where} marks ${id} combust, which the birth day does not hold all day${v !== 'D1' ? ' (C is a D1 mark)' : ''}`);
    if (m.includes('R') && !allDay(DAY.retro, id)) bad(`birth time unknown: ${where} marks ${id} retrograde, which the birth day does not hold all day`); }
  if (dlg) for (const p of U.keep) { const m = mk[p] || '';
    if (v === 'D1' && J.isCombust(U.obj, p) !== m.includes('C')) bad(`birth time unknown: ${where}: ${p} is ${J.isCombust(U.obj, p) ? '' : 'not '}combust all day, its token ${m.includes('C') ? 'has' : 'has no'} C`);
    if (J.isRetro(U.obj, p) !== m.includes('R')) bad(`birth time unknown: ${where}: ${p} is ${J.isRetro(U.obj, p) ? '' : 'not '}retrograde all day, its token ${m.includes('R') ? 'has' : 'has no'} R`); }
  for (const h of svg.querySelectorAll('.hit[aria-label]')) { const t = h.getAttribute('aria-label');
    for (const p of PLANETS) { const n = GR[p].en; if (!new RegExp(`\\b${n}\\b`).test(t)) continue; const said = new RegExp(`\\b${n}( retrograde)? combust\\b`).test(t);
      if (said !== (v === 'D1' && allDay(DAY.combustion, p))) bad(`birth time unknown: ${where}: the house name “${t.slice(0, 60)}” ${said ? 'says' : 'does not say'} ${n} combust`); } }
}
/** T-EQ for the Grid's "Same sign as D1" card: each count is the generator's (a known time: equal to the engine's,
    components.js sameAsD1; an unknown time: within what the cells allow, at least the fixed matches and at most those
    plus the cells that vary). */
function gridEq(bad) {
  for (const r of document.querySelectorAll('.vview[data-view="grid"] .sd[data-id]')) { if (!r.getClientRects().length) continue; const id = r.dataset.id; const got = r.dataset.same; const txt = r.querySelector('.r').textContent;
    if (id === 'As') { if (String(J.sameAsD1(RC, 'As')) !== got) bad(`Grid same-sign count As ${got} ≠ the engine's ${J.sameAsD1(RC, 'As')}`); continue; }
    const x = D.sameCount[id]; const want = typeof x === 'number' ? String(x) : `${x.min}..${x.max}`;
    if (got !== want || txt !== want.replace('..', '–')) bad(`Grid same-sign count ${id} “${txt}” (${got}) ≠ the generator's ${want}`);
    if (!UNK) { if (x !== J.sameAsD1(RC, id)) bad(`Grid same-sign count ${id}: the generator's ${x} ≠ the engine's ${J.sameAsD1(RC, id)}`); continue; }
    let fixed = 1, vary = 0; for (const v of SHODASHA) { if (v === 'D1') continue; const c0 = cellOf(id, v).same; if (c0 === true) fixed++; else if (c0 === undefined) vary++; }
    if (x.min < fixed || x.max > fixed + vary) bad(`Grid same-sign count ${id}: the day's ${x.min}–${x.max} lies outside what its cells allow (${fixed}–${fixed + vary})`); }
}
/** T-EQ for the side card's wide form (shown while the instrument is collapsed): every viśva cell equals the engine's
    contribution (a known time) or the day's range the strata draw, and every score the side card's own. */
function wideEq(bad) {
  const tb = document.querySelector('.vside.wide table.vwt'); if (!tb || !tb.getClientRects().length) return; const sc = st.sc;
  for (const td of tb.querySelectorAll('td[data-v]')) { const p = td.dataset.wid, v = td.dataset.v; const cl = cellOf(p, v);
    const eng = UNK ? [cl.vmin, cl.vmax] : [ENG[sc][p].contributions.find((x) => x.varga === v).vishwa, ENG[sc][p].contributions.find((x) => x.varga === v).vishwa];
    if (+td.dataset.vmin !== eng[0] || +td.dataset.vmax !== eng[1] || td.textContent !== fV(cl)) bad(`wide table ${p} ${v}: “${td.textContent}” ≠ the engine's viśva ${eng.join('–')}`); }
  for (const td of tb.querySelectorAll('td[data-score]')) { const tr = document.querySelector(`.vside .vst tr[data-id="${td.dataset.wid}"]`); if (!tr || tr.dataset.score !== td.dataset.score || tr.dataset.text !== td.textContent) bad(`wide table ${td.dataset.wid} score “${td.textContent}” ≠ the side card's`); }
}

/* ---------------------------------------------------------------------------------------------
   Selection (incremental), view switching, hover REVEAL, keys
   --------------------------------------------------------------------------------------------- */
function syncSeg(kind, cur) { document.querySelectorAll(`[data-seg="${kind}"]`).forEach((g) => { const off = g.getAttribute('aria-disabled') === 'true';
  g.querySelectorAll('button').forEach((b) => { const on = b.dataset.val === cur; b.setAttribute('aria-checked', String(on)); b.tabIndex = on && !off ? 0 : -1; }); }); }
function syncSchemeSegs() { syncSeg('sc', st.sc); }
/** Reflect st.col and the focus graha without re-drawing: the cursor and row wash move, classes toggle in the strata,
    the Matrix and the side card, the roving stop and aria-selected follow. A cursor or wash that must appear or vanish
    falls back to a cold render. */
function applySel() {
  const fid = focusId();
  document.querySelectorAll('.mtx tr.sel').forEach((tr) => { if (tr.dataset.row !== fid) tr.classList.remove('sel'); });
  if (fid) { const tr = document.querySelector(`.mtx tr[data-row="${fid}"]`); if (tr) tr.classList.add('sel'); }
  document.querySelectorAll('.mtx td.cur').forEach((td) => { td.classList.remove('cur'); td.removeAttribute('aria-selected'); });
  const td = fid && document.querySelector(`.mtx td[data-g="${fid}"][data-v="${st.col}"]`); const mt = document.querySelector('table.mtx');
  if (td) { td.classList.add('cur'); td.setAttribute('aria-selected', 'true'); if (st.view === 'matrix') td.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  if (mt) { if (td) mt.setAttribute('aria-activedescendant', td.id); else mt.removeAttribute('aria-activedescendant'); }
  document.querySelectorAll('.vtab tr[data-v]').forEach((tr) => tr.classList.toggle('sel', tr.dataset.v === st.col));
  const svg = svgOf(); if (!svg || !st.S || morphing()) return;
  const S = st.S; const fy = rowBox(fid, st.sc); const col = S.cols.find((x) => x.v === st.col);
  const wash = svg.querySelector('rect.st-wash'), cur = svg.querySelector('rect.st-cur[data-main]'); const want = !!(fy && col && col.w > 0.001);
  if (!!fy !== !!wash || want !== !!cur) { render(); return; }
  svg.querySelectorAll('.st-key').forEach((t) => t.classList.toggle('on', t.dataset.v === st.col));
  svg.querySelectorAll('.st-g').forEach((t) => t.classList.toggle('on', t.dataset.g === fid));
  if (wash) { wash.setAttribute('y', fy[0]); wash.setAttribute('height', fy[1]); }
  if (cur) { const x = snap(col.xa), y = fy[0], w = snap(col.xb) - x, h = fy[1];
    cur.setAttribute('x', r3(x)); cur.setAttribute('y', r3(y)); cur.setAttribute('width', r3(w)); cur.setAttribute('height', r3(h)); cur.dataset.g = fid; cur.dataset.v = col.v;
    S.strokes[+cur.dataset.k].segs = [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]]; }
  const had = kbdIn(svg); const cc = roveCursor(svg); if (had && cc && document.activeElement !== cc) { cc.focus({ preventScroll: true }); reveal(cc); }
}
/** Switch view. o.user: a key or a click asked for it; keyboard focus inside the outgoing view moves to the incoming
    view's one control (the strata's cursor cell, the Matrix grid, or the Grid chart of the cursor's varga). o.key (G,
    M, ⇧S): focus moves into the incoming view wherever it was, unless it is already there, so it never stays on a
    radio the switch has unchecked (APG radio group) and the view's own keys act on what is shown. */
const SVN = { node: null, mark: null };
function setView(v, o = {}) {
  if (!VIEWS.includes(v)) return; if (v === 'matrix' && morphing()) cancelMorph();
  const prev = st.view; const act = document.activeElement; const inOld = act && act.closest && act.closest('.vview');
  const inNew = !!(act && act.closest && act.closest(`.vview[data-view="${v}"]`));
  const refocus = !!o.user && (o.key ? !inNew : prev !== v && (!act || act === document.body || (inOld && inOld.dataset.view === prev)));
  st.view = v;
  if (v === 'strata' && !ORDER[st.sc].includes(st.col)) st.col = stepCol(ORDER[st.sc], st.col, -1);
  syncSeg('vw', v); syncSeg('cs', st.style);
  // the Matrix view: the Strata view (the instrument card and its table) leaves the document until it is shown again,
  // so it is neither laid out at the Matrix's narrower canvas nor audited there (the kit audits every open card); it
  // is drawn again, at its own size, when it returns
  const svn = SVN.node || document.querySelector('.vview[data-view="strata"]');
  if (v === 'matrix' && svn && svn.isConnected) { SVN.mark = document.createComment(' strata view: shown with ⇧S '); svn.replaceWith(SVN.mark); SVN.node = svn; }
  else if (v !== 'matrix' && SVN.node) { SVN.mark.replaceWith(SVN.node); SVN.node = null; SVN.mark = null; drawSide(); }
  // the shown view; the Strata's unseen layout box only beside the Grid (preStrata); every other view not laid out
  document.querySelectorAll('.vview').forEach((x) => { const on = x.dataset.view === v; x.hidden = !on; x.classList.toggle('off', !on && !(x.dataset.view === 'strata' && preStrata())); });
  // I1 / T-TRAD: the Strata view's row is an instrument row (the card and its traditional companion) only when shown
  const sv = document.querySelector('.vview[data-view="strata"]'); if (sv) sv.classList.toggle('irow', v === 'strata');
  const main = document.querySelector('.main'); if (main) main.classList.toggle('noinspector', v !== 'matrix');
  const ins = document.querySelector('[data-mount="vins"]'); if (ins) ins.style.display = v === 'matrix' ? 'contents' : 'none';
  const root = document.getElementById('root'); K.layout.rows(root);
  drawInspector(); drawMatrix();
  if (v === 'grid') drawGrid();          // at the size it shows at (never kept from a layout it was not shown in)
  if (v === 'strata') fitSide();
  if (v !== 'matrix') render();
  // the card caption: fitted whenever the Strata view is laid out (shown, or unseen beside the Grid): a Matrix load
  // keeps the view out of the document until ⇧S, so the boot fit never saw it
  if (v !== 'matrix') for (const e of document.querySelectorAll('.vview[data-view="strata"] .icard .ic-h .h-note')) if (e.getClientRects().length) K.rule.fitCaption(e);
  if (refocus) { const svg = svgOf(); const t = v === 'strata' ? svg && (cursorCell(svg) || svg.querySelector('.hit[tabindex="0"]')) : v === 'matrix' ? document.querySelector('table.mtx') : gridStop();
    if (t) { t.focus({ preventScroll: true }); if (v === 'strata') reveal(t); else if (v === 'grid') t.scrollIntoView({ block: 'nearest' }); } }
  if (st.booted) runAudits();
}
function announce(msg) { const el = document.querySelector('[data-plive]'); if (!el) return; el.textContent = ''; requestAnimationFrame(() => { el.textContent = msg; }); }
function applyHover() {
  const v = st.hov;
  document.querySelectorAll('.inst.strata .cw').forEach((r) => r.classList.toggle('on', r.dataset.v === v));
  document.querySelectorAll('.mtx [data-v]').forEach((t) => t.classList.toggle('colh', t.dataset.v === v));
  document.querySelectorAll('.vtab tr[data-v]').forEach((t) => t.classList.toggle('rv', t.dataset.v === v));
}
function setHover(v) { if (v === st.hov) return; st.hov = v; applyHover(); }
const HOV = '.inst.strata [data-v], .mtx [data-v], .vtab tr[data-v]';
function rehover() { if (!st.ptr) return; const u = document.elementFromPoint(st.ptr[0], st.ptr[1]); const h = u && u.closest(HOV); setHover(h ? h.dataset.v : null); }
function rowsFor(view) { return view === 'matrix' ? ['As', ...PLANETS] : STRATA(st.sc); }
function colsFor(view) { return view === 'matrix' ? SHODASHA : ORDER[st.sc]; }
/** One column step; a column outside the scheme steps to its nearest neighbour in Ṣoḍaśavarga order. */
function stepCol(cols, cur, d) {
  const i = cols.indexOf(cur); if (i >= 0) return cols[Math.max(0, Math.min(cols.length - 1, i + d))];
  const k = SHODASHA.indexOf(cur); const ix = (v) => SHODASHA.indexOf(v);
  const before = cols.filter((v) => ix(v) < k).sort((a, b) => ix(b) - ix(a)), after = cols.filter((v) => ix(v) > k).sort((a, b) => ix(a) - ix(b));
  return d < 0 ? before[0] || cols[0] : after[0] || cols[cols.length - 1];
}
/** The grid keys (APG grid; the key handler and __perf.scrub call this one function): ← → a cell, ↑ ↓ a row, Home / End
    the first / last cell of the row, Ctrl+Home / Ctrl+End the first / last cell of the grid, PageUp / PageDown the
    first / last row. */
function keyStep(k, ctrl = false) {
  userSel();
  K.motion.scrub(`${ID}:key`, () => {
    const view = st.view === 'matrix' ? 'matrix' : 'strata'; const cols = colsFor(view), rows = rowsFor(view); const f = focusId(); let nx = st.col, row = null;
    // the focus is not a scored graha (the Lagna, a node, a house, nothing): the first key lands on the roving stop
    // (the nearest stratum in the cursor's column) and selects its row; it does not move past it
    if (view === 'strata' && !rows.includes(f)) { if (!cols.includes(st.col)) st.col = stepCol(cols, st.col, -1); K.bus.select({ kind: 'graha', id: nearRow(f, rows) }, 'key'); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') nx = stepCol(cols, st.col, k === 'ArrowLeft' ? -1 : 1);
    else if (k === 'Home' || k === 'End') { nx = k === 'Home' ? cols[0] : cols[cols.length - 1]; if (ctrl) row = k === 'Home' ? rows[0] : rows[rows.length - 1]; }
    else if (k === 'PageUp' || k === 'PageDown') row = k === 'PageUp' ? rows[0] : rows[rows.length - 1];
    else { const i = rows.indexOf(f); row = rows[i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + (k === 'ArrowUp' ? -1 : 1)))]; }
    const moved = nx !== st.col; st.col = nx;
    if (row && row !== f) K.bus.select({ kind: 'graha', id: row }, 'key');   // its companion link re-applies the selection
    else if (moved) { applySel(); scheduleAudit(); }
  });
}
const NAV = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
/** The chart style (R2: `s` cycles North · South · East; the Grid's and the dialog's charts). */
function setStyle(nx) { if (nx === st.style) return; st.style = nx; syncSeg('cs', nx); drawGrid(); if (DLG) openVarga(DLG.v); if (st.booted) runAudits(); }
function cycleStyle() { const i = STYLES.findIndex(([v]) => v === st.style); const nx = STYLES[(i + 1) % STYLES.length][0]; setStyle(nx); announce(`Chart style ${STYLE_NAME[nx]} Indian`); }
function wire(root) {
  // a click on a cell sets the column first (capture), then the kit selects its graha (bubble)
  root.addEventListener('click', (e) => {
    const en = e.target.closest('[data-enlarge]'); if (en) { openVarga(en.dataset.enlarge, en); return; }
    const cell = e.target.closest('.inst.strata .hit[data-v], .mtx td[data-v]'); if (cell) userSel();
    if (cell && cell.dataset.v !== st.col) { st.col = cell.dataset.v; applySel(); scheduleAudit(); }
    const b = e.target.closest('[data-seg] button'); if (!b) return; const g = b.parentNode; const val = b.dataset.val;
    if (g.getAttribute('aria-disabled') === 'true' || b.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; }
    if (g.dataset.seg === 'sc') { if (val !== st.sc) morphTo(val); }
    else if (g.dataset.seg === 'vw') setView(val, { user: true });
    else if (g.dataset.seg === 'cs' && val !== st.style) setStyle(val);
  }, true);
  // the radiogroups (varga set, view, chart style): one Tab stop, the arrows / Home / End move the choice and the focus
  root.addEventListener('keydown', (e) => {
    const rb = e.target.closest && e.target.closest('[data-seg] button'); if (!rb) return;
    const k = e.key; const d = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 0; if (!d && k !== 'Home' && k !== 'End') return;
    e.preventDefault(); e.stopPropagation(); const g = rb.parentNode; if (g.getAttribute('aria-disabled') === 'true') return;
    const bs = [...g.querySelectorAll('button')].filter((x) => x === rb || x.getAttribute('aria-disabled') !== 'true'); const i = bs.indexOf(rb); const j = k === 'Home' ? 0 : k === 'End' ? bs.length - 1 : (i + d + bs.length) % bs.length;
    if (j !== i) bs[j].click(); bs[j].focus();
  }, true);
  // the strata's cells and the Matrix (their one Tab stop): the grid keys (taken before the kit's roving handler) and
  // Enter (R13: the cell's varga, enlarged); Space is the kit's (select)
  root.addEventListener('keydown', (e) => {
    const t = e.target; const gc = t.closest && t.closest('.vcell[data-v] svg.chart, .vcell[data-v] .vfit[tabindex]');
    if (gc && e.key === 'Enter' && !e.metaKey && !e.altKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); openVarga(gc.closest('.vcell').dataset.v, gc); return; }
    const cell = t.closest && t.closest('svg.inst.strata .hit[data-key], table.mtx'); if (!cell || e.metaKey || e.altKey) return;
    if (e.key === 'Enter' && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); if (cell.dataset.key) { const [p, v] = cell.dataset.key.split(':'); st.col = v; if (focusId() !== p) K.bus.select({ kind: 'graha', id: p }, 'key'); } openVarga(st.col, cell.dataset.key ? cell : t); return; }
    if (!NAV.includes(e.key) || (e.ctrlKey && e.key !== 'Home' && e.key !== 'End') || e.shiftKey) return;
    e.preventDefault(); keyStep(e.key, e.ctrlKey);
  }, true);
  K.companion.link(root, c, () => { userSel(); drawInspector(); drawSide(); applySel(); scheduleAudit(); });
  root.addEventListener('pointermove', (e) => { st.ptr = [e.clientX, e.clientY]; });
  root.addEventListener('pointerover', (e) => { st.ptr = [e.clientX, e.clientY]; let h = e.target.closest(HOV); if (!h) { const u = document.elementFromPoint(e.clientX, e.clientY); h = u && u.closest(HOV); } setHover(h ? h.dataset.v : null); });
  root.addEventListener('pointerleave', () => { st.ptr = null; setHover(null); });
  addEventListener('keydown', (e) => {
    if (DLG) { if ((e.key === '[' || e.key === ']') && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); const i = SHODASHA.indexOf(DLG.v); openVarga(SHODASHA[(i + (e.key === ']' ? 1 : 15)) % 16]); } return; }
    const t = e.target; const k = e.key;
    if (e.defaultPrevented || (t.closest && t.closest('input, textarea, select, [contenteditable]')) || e.metaKey || e.altKey || (e.ctrlKey && k !== 'Home' && k !== 'End')) return;
    if (!e.ctrlKey) {
      if (k === 'g' || k === 'G') { e.preventDefault(); return setView('grid', { user: true, key: true }); }
      if (k === 'm' || k === 'M') { e.preventDefault(); return setView('matrix', { user: true, key: true }); }
      if (k === 'S' && e.shiftKey) { e.preventDefault(); return setView('strata', { user: true, key: true }); }   // R2: ⇧S Strata
      if (k === 's' && !e.shiftKey) { e.preventDefault(); return cycleStyle(); }                       // R2: s the chart style
    }
    if (k === 'Escape') return K.bus.select(null, 'key');
    if (st.view === 'grid' || !NAV.includes(k)) return;
    // arrows move cells from the page itself (nothing focused); a radio group, a tab list, the inspector keep their own
    const a = document.activeElement; if (!(!a || a === document.body || a === document.documentElement)) return;
    e.preventDefault(); keyStep(k, e.ctrlKey);
  });
}

/* ---------------------------------------------------------------------------------------------
   Page
   --------------------------------------------------------------------------------------------- */
/** A segmented radiogroup as the prototype draws one (components.js seg), plus the roving tabindex and data-val. */
function seg(kind, label, items, cur, extra = () => '') {
  return `<div class="seg" role="radiogroup" data-seg="${kind}" aria-label="${esc(label)}">${items.map(([v, html, icon, key, title]) => `<button role="radio" data-val="${v}"${extra(v)} aria-checked="${v === cur}" tabindex="${v === cur ? 0 : -1}"${title || key ? ` title="${esc(title || `${html} (${key})`)}"` : ''}${key ? ` aria-keyshortcuts="${key === '⇧S' ? 'Shift+S' : key}"` : ''}>${icon ? J.ico(icon, 's12') : ''}${html}</button>`).join('')}</div>`;
}
function page() {
  K.a11y.set(ID, spokenLines(st.sc));   // from data, not from the drawing: a collapsed or hidden card still copies
  const schemeSeg = () => `<span class="seg-l" aria-hidden="true">varga set</span>${seg('sc', 'Viṃśopaka varga set', SCH.map((k) => [k, sa(SCHEMES[k][0]), null, null, `${SCHEMES[k][1]} · ${ORDER[k].length} vargas`]), st.sc, (k) => ` data-sc="${k}"`)}`;
  const right = `${seg('cs', 'Chart style', STYLES.map(([v, n]) => [v, n, v, null, `${n} Indian: the Grid’s and the enlarged charts (s cycles the styles)`]), st.style)}<span class="vdiv"></span>
    ${seg('vw', 'Vargas view', [['grid', 'Grid', 'grid', 'G'], ['matrix', 'Matrix', 'matrix', 'M'], ['strata', 'Strata', 'strata', '⇧S']], st.view)}<span class="vdiv"></span>
    <button class="ctl" title="Varga calculation scheme (settings · vargas)"><span class="lbl">Scheme</span>${sa(J.METHOD[method('D2')])}${J.ico('chevd', 's12')}</button>`;
  const card = K.card({ id: ID, title: 'Varga Strata', deva: 'विंशोपक', minW: CARD_MIN, caption: UNK ? `${sa('Viṃśopaka')} · width = weight · solid = the day’s lowest ${sa('viśva')} · dotted = varies with birth time · levels = the day’s lowest and highest score` : `${sa('Viṃśopaka')} · width = weight · height = ${sa('viśva')} · each area = points · total = score`, controls: schemeSeg(), aria: 'Varga Strata instrument' });
  // the side card's box (310 px: .srow's grid column, so the instrument's width never waits on it); its tables are
  // drawn once, by drawSide in the boot's after(), before the first frame and before any audit reads them
  const side = '<section class="vside" data-min-w="310" data-companion="vimshopaka" aria-label="Viṃśopaka table"></section>';
  const mcard = `<section class="mcard" aria-label="Varga matrix"><div class="ic-h"><span class="ic-t">${sa('Ṣoḍaśavarga')}${deva('षोडशवर्ग')}</span><span class="h-note" title="${esc(`↑ ucca: exalted, ↓ nīca: debilitated (the engine's VargaPosition.dignity). Outline: the varga sign equals the D1 sign (DESIGN §5). In ${VG_CHARTS.join(', ')} that is vargottama; in the other vargas a modern usage, UNVERIFIED as classical (vargas §6).${UNK ? ' Dotted: varies with birth time.' : ''}`)}">every varga sign · ↑ ${sa('ucca')} (exalted) · ↓ ${sa('nīca')} (debilitated) · outline = same sign as D1${UNK ? ' · dotted = varies with birth time' : ''}</span><span class="grow"></span>${schemeSeg()}</div>
    <div class="mtx-b"></div><div class="mtx-foot"><span>Signs and dignity from the engine${UNK ? '; what the birth time decides, over the birth day' : ''}</span><span>·</span><span>${sa('Viṃśopaka')} column follows the varga set · dimmed columns are outside it</span><span class="grow"></span><span>${J.kbds('←', '→', '↑', '↓')} move · <kbd>↵</kbd> enlarge · <kbd>⇧S</kbd> strata</span></div></section>`;
  // each view as setView leaves it from the first layout on: the shown one, the Strata's unseen box beside the Grid
  // (preStrata), every other view display none (.off), so the boot's layout never lays out a view it does not show
  const vOff = (v) => (st.view !== v && !(v === 'strata' && preStrata()) ? ' off' : ''); const vHid = (v) => (st.view === v ? '' : ' hidden');
  const canvas = `<div class="vview srow${st.view === 'strata' ? ' irow' : ''}${vOff('strata')}" data-view="strata"${vHid('strata')}>${card}${side}</div>
    <div class="vview mrow${vOff('matrix')}" data-view="matrix"${vHid('matrix')}>${mcard}</div>
    <div class="vview${vOff('grid')}" data-view="grid"${vHid('grid')}></div><div class="sr-only" aria-live="polite" data-plive></div>`;
  return K.shell({ canvas, right, section: 'Vargas', label: 'Vargas', chart: c, tab: ST.tab }).replace('data-mount="inspector"', 'data-mount="vins"').replace('<div class="main">', `<div class="main${st.view === 'matrix' ? '' : ' noinspector'}">`);
}
K.MOUNTS[ID] = () => render();
K.MOUNTS.vins = () => drawInspector();
K.boot(page, (root) => {
  drawSide(); drawMatrix(); wire(root); setView(st.view); addEventListener('resize', fitSide); st.booted = true;
  // Increase Contrast switched while the page is open: the edge's width changes, so the near-level rule is re-drawn
  matchMedia('(prefers-contrast: more)').addEventListener('change', () => { if (!morphing()) render(); });
  // audit now, before ready (the captions fitted as K.boot fits them next): nothing is left to run after ready
  for (const e of root.querySelectorAll('.icard .ic-h .h-note')) if (e.getClientRects().length) K.rule.fitCaption(e);
  runAudits(false);
  window.__strata = { render, morphTo, st, setView, audit, keyStep, applySel, openVarga, cellOf };
  // R6 / R12: the one MORPH a user can start (the varga set), for the gate's reduced-motion and perf runs
  window.__motion = { scheme: () => morphTo(SCH[(SCH.indexOf(st.sc) + SCH.length - 1) % SCH.length]) };
  // the perf harness (tools/perf.cjs, gate perf) reads window.__perf: SCRUB is the arrow keys' own path (keyStep) on
  // the drawn strata, MORPH one frame of the varga-set switch exactly as morphTo paints it
  let perfKo = null;
  window.__perf = { id: ID,
    scrub: (i) => { const o = ORDER[st.sc]; let k;
      if (i % 4 === 3) { const rows = rowsFor('strata'); const j = rows.indexOf(focusId()); if (j <= 0) st.perfRow = 1; else if (j >= rows.length - 1) st.perfRow = -1; k = st.perfRow > 0 ? 'ArrowDown' : 'ArrowUp'; }
      else { const j = o.indexOf(st.col); if (j <= 0) st.perfDir = 1; else if (j >= o.length - 1) st.perfDir = -1; k = st.perfDir > 0 ? 'ArrowRight' : 'ArrowLeft'; }
      keyStep(k); document.documentElement.getBoundingClientRect(); },
    morph: (p) => { clearTimeout(auditT); st.perfMorph = true; const el = body(); if (!drawable(el)) return; const A = 'shodasavarga', B = 'dasavarga'; const g = geometry(el);
      if (!perfKo) { const S0 = build(g, { sc: B, cols: coldCols(B), e: null }); perfKo = { A: keyOffsets(S0, layout(g, coldCols(A)), g), B: S0.keyOff }; }
      const e = K.bezier(0.2, 0, 0, 1)(p);
      frameRender(g, { sc: B, cols: morphCols(coldCols(A), B, e), e, p, numSc: A, numA: outAt(p), keyOff: perfKo }, scoreMap(A), e); },
    reset: () => { clearTimeout(auditT); st.perfMorph = false; perfKo = null; st.col = 'D9'; st.dispScore = null; st.disp = null; st.alphas = null; st.keyOff = null; K.bus.state.focus = { kind: 'graha', id: 'Ju' };
      drawInspector(); drawSide(); drawMatrix(); render(); runAudits(); } };
  if (K.motion.frame !== null && st.view !== 'matrix') { const to = schemeParam('to') || SCH[(SCH.indexOf(st.sc) + SCH.length - 1) % SCH.length]; morphTo(to); }
}, { states: ['ref', 'c2', 'polar', 'unknown'], instrumentView: { view: 'strata' },
  // the other varga sets drawn (the Ṣoḍaśa is the instrument view's own) and the traditional Grid on a set other than
  // its default; every set of every state is also proved in every load by scoreAudit, unseen. Not the Matrix view: it
  // takes the instrument card out of the document (setView), and the gate's Copy-as-text check has no waiver for a
  // mode without one (its grade lines are held to the strata's in every load by eqAudit)
  gateModes: [{ view: 'strata', vim: 'shadvarga' }, { view: 'strata', vim: 'saptavarga' }, { view: 'strata', vim: 'dasavarga' }, { vim: 'shadvarga' }] });
})();
