/* =============================================================================================
   T1-05 Kakṣyā Field (INSTRUMENTS.md §2 T1-05; proposal I06). Frame F1 (sky).
   Question: where in the zodiac does each graha carry points, slot by slot, and when a graha transits a sign, is
   the 3°45′ kakṣyā it is in one that gave it a point?
   Glance: strokes are points (rekhā) at their true place in the sky, each in the slot of the contributor that gave
   it; a dense band of strokes is a strong stretch for that graha; the transit's slot is washed and its pin (a
   triangle at the ring's outer edge, tip inward) is solid over a stroke and hollow over an empty slot; a dashed pin
   marks the next slot with a point it will enter (AV1).

   Rings (radii at F = 600, × k = F/600; text is never scaled):
     SAV track 232·k–266·k: one 8 px bar per sign from r 232·k, length 34·k·SAV/56 (the spec's formula at every
       size), on a lane 34·k long (SAV 56); the mean circle dashed; with display.av.savBands the 25–31 zone filled;
     sign band 270·k–300·k, abbreviation over the SAV numeral at the sign's mid-angle (one layout for all twelve
       signs). The two unscaled 10 px lines need 30 px; where 270·k–300·k is narrower (F = 520: 26 px) the band also
       takes the 4·k gap above the track, 266·k–300·k (29.5 px at F = 520). Below F = 520 (a short window) the band
       keeps 29.5 px at the rim F/2 and the disc inside it scales by k = (F/2 − 29.5)/266 instead of F/600
       (scaleOf), so the track still ends on the band.
     BAV rings 130–228 (Field: 7 × 14, outer → inner Sa Ju Ma Su Ve Me Mo) or 150–228 (Graha: the focus graha);
       marks (rekhā, --text-1) from r_in + 3·k to r_out − 3·k, each over its point cell; sign spokes from the
       field's inner rim to 300·k (130·k in Field; see the deviations) and the Lagna from 126·k in both modes (to
       300·k, or to the sign band's inner edge where the band's labels stand in its way: D3); both break 3 px clear
       of text and 1 px of pins, and the Lagna 1 px of the ink of every rekhā stroke and bar beside it (D3); in
       Graha the ring's name at 12 o'clock just inside it;
     hub < 126: the loupe (a fan of × M, M the smallest magnification ≥ 3 whose slot lords clear on one radius:
       3 at F = 600, 4 at F = 520; see lpR), or the Stamp's offset ring, or the Śodhana readout (the step, its Σ,
       and what the step did to this row, from the oracle's trace: A4).
   Pins: 10 × 9 on the Graha ring, 6 × 4.5 on a 14 px Field ring (the size follows the ring's width through a MORPH),
   base 2 (1.5) px inside the ring's outer edge, the tip at the transit's longitude in every mode, at every size and
   in every frame (T-ANG; the audit holds data-lon to the oracle's record). A stroke that would come within 1.5 px of
   a pin stops short of it, so a pin reads as pointing at its stroke, never fused with it (the audit holds the 1.5
   px). On a thinner Field ring (k < 1) a pin is scaled so that every stroke keeps ≥ 1 px clear of it and its tip
   stays in its ring (transitPin): 0.72 of its size at 1366, 0.98 at 1440; Field is omitted where that is under half
   (fieldScale: 1280).
   Target: the focus graha, or the Sun when the focus is none or has no aṣṭakavarga (T1-05).
   Companions (first-class, linked by selection, hover and the keyboard cursor): the Aṣṭakavarga grid and the prastāra
   of the target exactly as the app ships them (AvGrid: the D27 ramp, 13 px figures, 30 × 24 cells, 34 × 28 where the
   panel has 580 px, 2 px spacing; the row heads toggle the selection; the SAV row banded with its legend when the
   display setting shows the bands; the foot line; under an unknown birth time the working chart's values with the
   "varies with birth time" tag), all the engine's (K.state.c); the kakṣyā of each transit is the oracle's
   (tools/gen_05-kakshya-field.py: the engine has no transit series yet, requests GO4 and AV1), and the page says so.
   The shipped strings, ramp steps, bands and ink tokens are generated from the app's sources (KX.shipped).
   I1: the card 392–634 px beside the companion column, which never narrows under the grid's 488 px with its insets
   (520) and its scrollbar's gutter: side by side at every DESIGN width, as the other instruments (1280: 399 + 531,
   F = 365; 1366: 485, F = 451; 1440: 559, F = 525; 1512: 631, F = 583; 1600 and 1728: 634, F = 585, the corner
   captions' worst case holding it under 600; under an unknown birth time the state banner leaves F = 483 at 1440 and
   505 from 1512; at 900 px high). The column scrolls when its panels are taller than the row; no table row is ever cut. F is also held under
   capLayout: the largest field whose rim clears the worst case of every corner caption row (every graha, sign, lord,
   point state and date width, measured as ink: a Devanagari name by its drawn glyphs), so no caption ever crosses
   the frame at any instant; where the two bottom (top) corners' rows would meet across the width, the right stack
   rises by whole rows (offB), and the stacks move toward the rim until they are 10 px from it (dT, dB), so on a
   tall card (1280, 1366) the captions sit by the drawing rather than at the card's edges; the drawing is then
   top-aligned (the field and its captions rise together, the slack below them, not above the wheel: I05 r1). Below F = 520 the sign band, the
   loupe's text rings and the Stamp's ring keep the sizes their unscaled text needs (scaleOf, lpR, patR). What cannot
   be legible at a size is omitted there, never drawn cramped or disabled: Field where its pins, at their
   longitudes, would be under half their size (fieldScale: F under about 400, the 1280 card; the switch goes and
   `Graha only` stands in its place, why in its title, G marking it as it says why aloud; where only its
   ring cells are under 24 px pointer targets, fieldCellMin, Field stays and the sign columns take the pointer: 1366), the loupe's fan where its mark band
   would be under 16 px (LOUPE_BAND; the readout stays: the 1280 card, short windows), Stamp and Śodhana under
   F = 320 (HUB_F; 1280 × 720 under a state's banner; the Śodhana readout has a layout at every F from it, its
   compact forms below about 365, A4). The title row gives way in order (fitTitle): the Devanagari gloss, an idle stepper's 0/n,
   then while one runs the other stepper.
   The field reads the oracle (K.state.page('kakshya').av, written per state by the generator and cross-checked there
   against the engine and tools/gen.py); every Aṣṭakavarga cell it draws is checked against the engine's before
   drawing (fail closed, at rest), and T-EQ holds the drawing to the tables. The transit's point is also held to the
   engine's prastāra cell, which the prastāra outlines.
   States (I7): the reference chart, the second chart, the polar birthplace, and the reference chart with its birth
   time unknown. Unknown time: the Lagna takes every sign over the birth date, so its kakṣyā (slot 8 of each sign)
   is open in every ring: drawn as a dotted --caution stroke ("may hold a point"), each BAV cell and SAV numeral as
   its range, no Lagna radial, no Lagna sign; the Stamp stamps the seven grahas and names the Lagna's row open;
   Śodhana (which reduces whole rows) says why it has no row to reduce.
   Motion: Graha ⇄ Field MORPH (rings re-radius along r; incoming marks fade with their band, no thresholds) ·
   focus cross-fade (--dur-fast; per slot: a slot both grahas mark stays whole) · loupe SHIFT on arrows, selection
   and Esc only (hover and SCRUB snap it) · Stamp (R6): three user-advanced steps per contributor, each ≤ 480 ms:
   appear (REVEAL_OUT 80 + REVEAL_IN 120), rotate (MORPH 480), drop (DERIVE 480) · Śodhana DERIVE · SCRUB: the view
   instant, from the time bar (I5: K.time, ← → one day, ⇧ ten) and the event stepper `Kakṣyā entry [ ]` (the
   target's previous / next slot entry).
   Ring geometry and whose marks each ring carries are a function of the drawn weights W and the morph p only.
   Rendering: one persistent <svg role="grid">; motion frames replace only its visual layer; the hit layer (one
   gridcell per ring × sign; where a Field cell is under 24 px, twelve sign columns take the pointer) is rebuilt
   only at rest when its geometry changes, so focus and clicks survive every frame; hover reads the slot from the
   pointer's angle and radius (no hit area thinner than 24 px). Keyboard focus
   shows as a 2 px --accent ring on the sign band's rim and the cursor cell. Checks that withhold the field run at
   rest only; the full audit runs once the interaction settles (or synchronously in test mode: ?frame= or
   ?audit=sync) and never writes the DOM.
   D24: the page maps oracle/engine numbers to angles and radii, looks records up and sums them for display; the
   kakṣyā of a transit, its point, the next point kakṣyā and its longitude are oracle records.

   Spec amendments (proposed for INSTRUMENTS.md T1-05; the blind read, I8, found the ring unnamed and runs of points
   hard to see as mass):
     A1  point cells: each point's slot across its ring's band is filled (--text-1 at 12 %, 18 % under Increase
         Contrast) under its stroke, consecutive slots merged into one sector, so a dense stretch reads as a band;
         empty and open slots stay bare; the cells recede to half during Śodhana and come in with each drop of the
         Stamp.
     A2  the ring's name on the geometry (Graha): `Su · 48 points` (or `Su · 48` where the long form does not fit) at
         12 o'clock just inside the ring, 10 px --text-2 with the graha in 600 --text-1, no plate; it cross-fades
         with the focus, leaves over the first half of a MORPH to Field (whose key names seven rings), and gives way
         to the Stamp's offset ring where the two would meet (1280).
     A3  each sign's SAV lane (0–56) is outlined 1 px --line-strong (--chart-line under Increase Contrast) over its
         pale fill, so the lane reads as the bar's track and the bar as its filled share (I05 r1: the blind read saw
         the bars as blocks); the key's lane chip is drawn the same.
     A4  Śodhana's hub says what the step did to the row on screen, not the settings in force (I05 r2: `trikoṇa no
         change` stood over a row whose four trines all had their least subtracted): from the oracle's trace
         (tools/gen_05: the branch each trine and pair took, checked there against strength.trikona_shodhana /
         ekadhipatya_shodhana and here against the drawn rows), step 1 `4 trines: least subtracted` or a line per
         trine that took another branch (`Ar Le Sg: equal → all 0`, `… : a 0, kept`), step 2 a line per node whose
         counting as an occupant decided a pair (`Ke in Vi counts (unverified)`, --caution) and one per pair the step
         changed or a node or convention decided (`Ge 3 → 0: empty, smaller`; the equal case with one sign occupied,
         a convention, sets its condition in the rule line's outlined chip); fewer lines merge the node lines, then
         count a branch's pairs. Each numeral's title names its trine or pair, the branch, the occupants and (where a
         node decided it) the value without the nodes. The rule line keeps the settings, as conditions
         (`two zeros: no change`, `empty greater: make equal`, `equal, one occupied: empty → 0`).
         On the small hubs where Śodhana is offered (HUB_F = 320 to about 365: a 1366 × 700 laptop window, the 1280
         card under a banner) the readout keeps a line of what fired in its compact forms, never none (I05 r3: there
         the full trace did not fit and the hub drew nothing): `4 trines reduced` / `3 reduced, 1 kept`;
         `Ke counts (unverified)` or `nodes count (unverified)` (`nodes (unverified)` at the least), then the signs
         changed, `Ge 3 → 1 · Sg 3 → 1`, a convention's change in its chip, then `2 pairs reduced`; each line's
         title is the step's whole account, and the spoken list and announcement keep the full trace. extraAudits
         holds the envelope: a layout at HUB_F (so at every larger field) and at the size drawn, else the page errs.
         Under ?labels=hi a line's Devanagari names and its Latin words are separate texts, each in its own lang.
   Deviations from T1-05 (deliberate; each for the spec's owner to accept or revert):
     D1  the SAV bar is 8 px wide (spec: 8, R7); the mean prints `mean 28.0`, floored to one place as the shipped
         Inspector prints the SAV mean (Inspector.tsx:1629–1633, read by tools/gen_05: KX.shipped.meanFmt; spec: 28.0, R-I).
     D2  in Graha the sign spokes start at the ring's inner edge (150·k), not 130·k: twelve 20·k stubs in the empty
         hub read as stray ticks; the two edges of the loupe's sign keep 130·k, where its construction lines end
         3 px short of them. In Field (and through a MORPH) they start at the field's inner rim, 130·k.
     D3  the Lagna radial ends at the sign band's inner edge where its way to the rim meets the band's labels (it
         ended 1 px from the SAV numeral's ink); elsewhere it runs to the rim 3 px clear of text. It drops a piece
         under 6 px, and one under 12 px that ends on the rim: cut around a numeral it left a stub (`—23`). Where
         its longitude lies near a slot middle (a stroke) or a sign's mid-angle (a bar), it is broken beside that
         stroke or bar, keeping 1 px of background from their ink (I05 r1: at polar 96.136° it lay
         0.03 px from the Graha ring's stroke at 95.625°; on c2, Ge 16°20′, over Ge's bar): the stroke and the bar
         are facts and stay whole, and the radial reads as passing beneath them. The audit measures the clearance
         from the DOM (lagnaInkMin).
     D4  in the loupe and on a thin Field ring, a stroke under its own slot's pin is left out where under 1 px of it
         would remain (on a ring, under three stroke widths: 4.5 px in Field, 6 px in Graha, as a shorter stub reads
         as a bindu dot; elsewhere every stroke stops 1.5 px short of a pin): the solid pin is the point there, the
         --caution outline the open place; the pin records it (data-cover) and T-COUNT and T-EQ count it. A pin never
         hides a neighbouring slot's stroke (audited), and never leaves its longitude to make room.
     D5  under ?labels=hi the sign band and the readout use the chart's Devanagari abbreviations (K.label: मे, मि,
         कुं, as the chart wheel), while the companion heads are the AvGrid's own as shipped (मेष, मिथुन): two 10 px
         lines must fit a 30° sector of a 30 px band at F = 365, which the full names do not.
     D6  at 1280 and 1366 the field stays beside the tables (F = 365, 451) rather than becoming a Traditional ·
         Instrument segment: the gate's collapse round-trip requires the instrument drawn after expand with the
         companion unchanged, which a solo row cannot give (kit request 4). At 1366 Field is offered; its rings'
         cells are under 24 px, so the pointer targets are the sign columns and a ring is chosen with ↑ ↓ or the
         grid's row heads. At 1280 Graha is the only form (Field's pins at their longitudes would be specks: the
         switch is omitted, `Graha only` stands in its place with the reason in its title, and G marks that note
         (outlined, --text-1, until the next key or press) as it says why aloud: I05 r2 found G changed nothing on
         screen); the grid beside it gives every ring's counts.
     D7  under an unknown birth time the companion's AvGrid and prastāra do not mark the working (noon) Lagna's
         sign column in --lagna, as the shipped view does (Ashtakavarga.tsx passes chart.lagna.sign for every chart):
         T-STATE (nothing time-dependent is shown as known) takes precedence; an AvGrid change request.
   ============================================================================================= */
(function () {
'use strict';
const { J, K } = window;
const c = K.state.c; const N = K.state.natal; const KX = K.state.page('kakshya'); const LB = K.label;
const TK = K.state.timeKnown;                        // unknown birth time: no Lagna; its kakṣyā is open (KX.av ranges)
const { esc, sa, SIGNS, GR } = J;
const { sdiff, mod360, qs, r3, grow } = K.util;
const RAD = Math.PI / 180;
const ID = 'kakshya';
const SEVEN = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'];
const ORDER = KX.order;                              // kakṣyā lords from 0° of a sign (oracle, transits §6.1)
const RINGS = ORDER.filter((x) => x !== 'As');      // BAV rings outer → inner, orbit order like the kakṣyā order
const NS = ORDER.length; const SLOT = 30 / NS;         // slots per sign and their width (geometry: 3°45′)
const OFF = J.APP.now.offsetMinutes; const ZN = J.zabbr(J.APP.now.zone);
const AE = c.ashtakavarga; const AVS = c.settings.strength.ashtakavarga; // engine: the companions and the settings
// oracle: the instrument (fault seeds below only touch this copy). Under unknown time the Lagna's cells are null
// (open) and bav / sav / trikona / ekadhipatya are null: every row is a range, bavLo … bavHi, savLo … savHi.
const AV = JSON.parse(JSON.stringify(KX.av));
const FAULT = qs.get('fault');
if (FAULT === 'sav') for (const k of ['sav', 'savLo', 'savHi']) if (AV[k]) AV[k][3] -= 2; // T-FAIL: Σ SAV no longer 337
if (FAULT === 'prastara') AV.prastara.Ju.Sa[0] = 1 - AV.prastara.Ju.Sa[0]; // T-FAIL: marks ≠ BAV total, cells ≠ engine
if (FAULT === 'trikona' && AV.trikona) AV.trikona.Ju[0] += 1;  // T-FAIL: a Śodhana row ≠ engine
const SHOD = [AV.bav, AV.trikona, AV.ekadhipatya];             // oracle (drawn); null rows under unknown time
const SHOD_E = [AE.bav, AE.trikona, AE.ekadhipatya];           // engine (the grid)
const SHOD_OK = TK;                                            // Śodhana reduces whole rows: none is determined without the Lagna
/** A BAV cell and a SAV sign as [lo, hi] (one value when the chart's time is known); printed `lo–hi`, keyed `lo..hi`. */
const BV = (g, s) => [AV.bavLo[g][s], AV.bavHi[g][s]];
const SV = (s) => [AV.savLo[s], AV.savHi[s]];
const rngT = ([a, b]) => (a === b ? String(a) : `${a}–${b}`);
const rngK = ([a, b]) => (a === b ? String(a) : `${a}..${b}`);
const rngW = ([a, b]) => (a === b ? String(a) : `${a} to ${b}`);
/** An open cell: the Lagna's kakṣyā under unknown time (prastāra null). */
const OPEN = (g, lord, s) => AV.prastara[g][lord][s] === null;
const bavSum = (g) => AV.expectedTotals.bav[g];               // a row's total is fixed in every state (the Lagna gives its points somewhere)
const lagnaPts = (g) => KX.offsets[g].As.length;              // the points the Lagna gives a graha's row (AV3 offsets)
const SHOD_NAME = ['raw BAV', 'after trikoṇa', 'after ekādhipatya'];
const SHOD_SRC = ['', 'BPHS ch. 67', 'BPHS ch. 68'];
/** Śodhana's trace (tools/gen_05, from the oracle: strength §A4–A5): the branch each trine (tri) and each pair of
    one lord's signs (ek) took, the settings it ran under and each sign's occupants; null under unknown time. The hub
    and the numerals' titles name what each step did from it (never the settings alone: a setting in force may not
    have fired). traceCheck() holds it to the drawn rows, the engine's settings and the natal signs (fail closed). */
const TRC = AV.shodTrace;
const PAIR_LORD = ['Ma', 'Ve', 'Me', 'Ju', 'Sa'];             // strength.EKADHIPATYA_PAIRS (0,7) (1,6) (2,5) (8,11) (9,10)
const bodyEn = (b) => (b === 'As' ? 'the Lagna' : GR[b].en);
const nodeSign = (n) => TRC.occupants.findIndex((o) => o.includes(n));
function traceCheck() {
  if (!TRC) { if (TK) K.util.err(`instrument ${ID}: no Śodhana trace for a chart whose birth time is known (tools/gen_05)`); return; }
  const E = AVS.ekadhipatya; const want = { twoZerosRule: AVS.trikona.twoZerosRule, emptyGreaterRule: E.emptyGreaterRule, equalOneOccupied: E.equalOneOccupied, occupants: E.occupants };
  for (const k of Object.keys(want)) if (TRC.settings[k] !== want[k]) K.util.err(`instrument ${ID}: the Śodhana trace ran under ${k} = ${TRC.settings[k]}, the engine's is ${want[k]}`);
  let bad = 0; const sign = (b) => (b === 'Ra' || b === 'Ke' ? c.bodies[b].sign : KX.natalSigns[b]);
  TRC.occupants.forEach((o, s) => { for (const b of o) bad += sign(b) !== s; });
  for (const g of SEVEN) { const R = TRC.rows[g]; if (!R || R.tri.length !== 4 || R.ek.length !== 5) { bad++; continue; }
    const n1 = new Array(12).fill(0), n2 = new Array(12).fill(0);
    for (const x of R.tri) x.s.forEach((s, i) => { n1[s]++; bad += (x.b[i] !== SHOD[0][g][s]) + (x.a[i] !== SHOD[1][g][s]); });
    R.ek.forEach((x, i) => { bad += x.s.join() !== [[0, 7], [1, 6], [2, 5], [8, 11], [9, 10]][i].join();
      x.s.forEach((s, j) => { n2[s]++; bad += (x.b[j] !== SHOD[1][g][s]) + (x.a[j] !== SHOD[2][g][s]) + (x.occ[j] !== TRC.occupants[s].length > 0); });
      for (const n of x.nodes) bad += !x.s.includes(nodeSign(n)); });
    bad += n1.some((v) => v !== 1) + n2.some((v, s) => v !== (s === 3 || s === 4 ? 0 : 1));
    for (const s of [3, 4]) bad += SHOD[1][g][s] !== SHOD[2][g][s]; }  // Karka and Siṃha are never reduced (BPHS ch. 68)
  if (bad) K.util.err(`instrument ${ID}: the Śodhana trace disagrees with the drawn rows, the occupants or the natal signs in ${bad} place(s) (tools/gen_05)`);
}
traceCheck();
const DAV = (c.settings.display && c.settings.display.av) || {};
/** The traditional companion as the app ships it (generated from its sources by tools/gen_05: the AvGrid ramp step of
    each BAV value, the SAV band of each value and the band legend, the Aṣṭakavarga view's unknown-time tag and foot
    lines, the prastāra's head note, and the data-ink ramp tokens, which the prototype's stylesheet lacks). */
const SHIP = KX.shipped;
{ const el = document.createElement('style'); el.dataset.kx = 'ink'; el.textContent = SHIP.inkCss; document.head.appendChild(el); }
const STEP = (v) => SHIP.bavStep[Math.max(0, Math.min(8, v))];
const GLYPH = qs.get('glyph') === 'rekha-bindu' ? 'rekha-bindu' : DAV.pointGlyph || 'digit';
const SAV_BANDS = qs.get('savBands') === '1' || !!DAV.savBands;
const STYLE = K.frame.chartStyle('north'); const W0 = K.frame.wheelSetting(c, STYLE); // I2: the direction follows the chart style
const QW = qs.get('wheel'); const ORIENT0 = QW === 'aries-top' || QW === 'lagna-left' ? QW : W0.orientation;
const ORIENT = TK ? ORIENT0 : 'aries-top';                 // no Lagna to put east when the birth time is unknown
const LAGNA_SIGN = TK ? c.lagna.sign : null; const LAGNA_LON = TK ? N.lagna.lon : null;
const SYNC = K.motion.frame !== null || qs.get('audit') === 'sync'; // test mode: audit every rest frame at once
const R0 = { signOut: 300, signIn: 270, signW: 30, savIn: 232, savOut: 266, savMax: 56, bavMax: 8, fieldIn: 130, fieldOut: 228, ringW: 14, grahaIn: 150,
  hub: 126, lpIn: 44, lpMarkIn: 48, lpMarkOut: 92, lpLab: 106, lpOut: 117, patIn: 100, patOut: 122, lineStep: 13.5, barW: 8, inset: 3,
  consGap: 3, pinClear: 1.5 };
/** Pin sizes (px, unscaled like text): on the Graha ring and on a 14 px Field ring; between, by the ring's width. The
    Graha pin is 10 × 9 (I05 r1, the blind read: at 8 × 7 the transit read weaker than the bars and the Lagna; T1-05
    draws 6 × 5); the loupe keeps 8 × 7 (lp), its own sub-bands being the limit there. */
const PIN = { g: { w: 10, h: 9, inset: 2, ow: 0.75 }, f: { w: 6, h: 4.5, inset: 1.5, ow: 0.5 }, lp: { w: 8, h: 7 } };
const GHOST = 0.3; // the loupe's SHIFT: marks of a sign the axis passes through, at this share of their opacity
/** The sign band's least width: its two lines of 10 px text (never scaled) as the spec draws them at F = 520. */
const BAND_MIN = (34 * 520) / 600;
/** The sign band's text at each sign's mid-angle: its two lines (abbreviation over numeral; em boxes 1.211 × 10 px,
    as the kit measures them; baselines 13.5 apart) projected on the radius. shift[s]: the pair's anchor moves along
    the radius so that this projection is centred on the band's mid radius (a wide numeral under a narrow
    abbreviation reaches further one way: inward on the upper half, outward on the lower); need: the widest
    projection with 0.75 px clear each side. Two-digit SAV numerals need ≤ 28.5 and shift ≤ 0.2 px (the spec's band
    and placement); an unknown birth time's ranges (34–40) need about 34.6. Computed once from the SAV numerals
    (Śodhana's BAV digits are narrower), so the band and the labels never move when the numerals change. */
let BAND = null;
function bandGeom() {
  if (BAND) return BAND;
  const f = skyFrame({ cx: 0, cy: 0 }); const hb = (1.211 * 10) / 2; const dy = R0.lineStep / 2; let need = 0; const shift = [];
  for (let s = 0; s < 12; s++) { const t = f.theta(30 * s + 15) * RAD; const ux = Math.abs(Math.cos(t)), uy = Math.sin(t);
    const lines = [[J.tw(LB.sign(s), `${s === LAGNA_SIGN ? 600 : 500} 10px Inter`), -dy], [J.tw(rngT(SV(s)), R600), dy]];
    let lo = Infinity, hi = -Infinity; for (const [w, c] of lines) { const e = (w / 2) * ux + hb * Math.abs(uy); lo = Math.min(lo, c * uy - e); hi = Math.max(hi, c * uy + e); }
    shift.push(-(lo + hi) / 2); need = Math.max(need, hi - lo + 1.5); }
  return (BAND = { need, shift });
}
const bandNeed = () => bandGeom().need;
/** The scale of a field of side F: k = F/600 (the spec's), except that the sign band (F/2 at its rim) never narrows
    under BAND_MIN or under what its text needs (bandNeed): below that the rim stays at F/2 and the disc inside the
    band (the SAV track, the rings, the hub, the loupe) scales by (F/2 − band)/266, so the track still ends on the band
    (F = 440 at 1280 beside the 454 px grid: k 0.716 against F/600 = 0.733). */
function scaleOf(F) { return Math.min(F / 600, (F / 2 - Math.max(BAND_MIN, bandNeed())) / R0.savOut); }
/** Radii (px) at scale k, the rim at rO (F/2). The SAV track is the spec's at every size: 232·k to 266·k, bars
    34·k·value/max. The sign band is 270·k–rO, but never under the 30 px its two lines of 10 px text need: below that
    it also takes the 4·k gap above the track (F = 520: 266·k–300·k, 29.47 px), down to the track's end and no further. */
function radii(k, rO = k * R0.signOut) {
  const signOut = rO, savIn = k * R0.savIn, savOut = k * R0.savOut, span = savOut - savIn;
  const signIn = Math.min(k * R0.signIn, Math.max(savOut, signOut - Math.max(R0.signW, bandNeed())));
  return { k, signOut, signIn, mid: (signIn + signOut) / 2, savIn, savOut, span, spokeIn: k * R0.fieldIn, lagnaIn: k * R0.hub };
}
/** SAV / Śodhana bar length by the spec's formula alone (T1-05: 34·SAV/56 px at F = 600, × k: scaleOf), for the audit. */
const specBar = (F, value, max) => 34 * scaleOf(F) * value / max;
const nm = (g) => GR[g].iast;
const ptKey = (p) => (p === null ? 'open' : String(p));
/** A slot's point in words: a point, no point, or open (the Lagna's kakṣyā under unknown time). */
const ptWords = (p, pre = '') => `${pre}${p === 1 ? 'a point' : p === null ? 'open' : 'no point'}`;
/** The tspan class of a kakṣyā lord in a caption: the Lagna's in --lagna, or in --caution when it is open. */
const lordCls = (x) => (x === 'As' ? (TK ? 'l' : 'c') : 'k');
const ab = (s) => SIGNS[s].abbr;
const normTheta = (t) => mod360(t + 180) - 180;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const lerpP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const fixed1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
/** The SAV mean as the app prints it beside the same SAV (the bhāva inspector, Inspector.tsx: floored to one place,
    337 / 12 → 28.0; KX.shipped.meanFmt, matched in that source by the generator), so the two never disagree on one
    screen (D1; the spec writes the same 28.0, ruling R-I). */
const MF = SHIP.meanFmt;
const meanText = (x) => (Math.floor(x * MF.scale) / MF.scale).toFixed(MF.places);
/** display §9.6.3 formatCountdown for the next point (always after the view instant), as the app's one implementation
    (src/shared/format.ts, SCOPE ruling 12): under 24 h of elapsed time the clock form, truncated, across midnight too
    (`in 5h 49m`, `in 49m`, `in <1m`); from 24 h on, the civil days in the chart's clock (`in 9 d`); `exact` for the
    title. Held at boot to the app's own output (KX.shipped.countdown, generated: every case boundary from four times
    of day), so the caption reads as the app's countdowns do. */
const CD_EPS = 1e-6; const pad2 = (x) => String(x).padStart(2, '0');
function countdown(now, target) {
  const d = target - now; const S = Math.floor((Math.abs(d) + CD_EPS) * 86400); const c = J.civilDays(now, target, OFF); const fut = d > 0;
  const clock = S >= 3600 ? `${Math.floor(S / 3600)}h ${pad2(Math.floor((S % 3600) / 60))}m` : S >= 60 ? `${Math.floor(S / 60)}m` : '<1m';
  const text = S < 86400 || c === 0 || c > 0 !== fut ? (fut ? `in ${clock}` : `${clock} ago`) : fut ? `in ${Math.abs(c)} d` : `${Math.abs(c)} d ago`;
  const exact = `${Math.floor(S / 86400)}d ${Math.floor((S % 86400) / 3600)}h ${pad2(Math.floor((S % 3600) / 60))}m ${pad2(S % 60)}s ${fut ? 'from now' : 'ago'}`;
  return { text, exact };
}
{ const bad = SHIP.countdown.filter(([a, b, t, x]) => { const r = countdown(a, b); return r.text !== t || r.exact !== x; });
  if (!SHIP.countdown.length || bad.length) K.util.err(`instrument kakshya: the next-point countdown differs from the app’s formatCountdown in ${bad.length} of ${SHIP.countdown.length} vectors (${bad.slice(0, 2).map(([a, b, t]) => `${b - a} d: ${countdown(a, b).text} ≠ ${t}`).join('; ')})`); }
const num = (s) => `<span class="num">${s}</span>`;
const dmIn = (d) => { const deg = Math.trunc(d); const m = Math.trunc((d - deg) * 60 + 1e-9); return `${deg}°${String(m).padStart(2, '0')}′`; }; // truncated, in-sign
const EASE = {}; const easeTok = (name) => EASE[name] || (EASE[name] = (() => { const v = getComputedStyle(document.documentElement).getPropertyValue(`--ease-${name}`); const m = /cubic-bezier\(([^)]+)\)/.exec(v); return K.bezier(...(m ? m[1].split(',').map(parseFloat) : [0.2, 0, 0, 1])); })());
const easeStd = easeTok('standard');
/** Each verb's easing (§1.6; the kit's VERB table): REVEAL_IN enters, REVEAL_OUT exits, the rest are standard. */
const easeOf = (verb) => easeTok(verb === 'REVEAL_IN' ? 'enter' : verb === 'REVEAL_OUT' ? 'exit' : 'standard');
/** A label's opacity for a cross-fade weight w (0 … 1): out in the first half, in in the second (§1.6), so two values
    of one label never show at once. */
const labA = (w) => clamp01(2 * w - 1);
/** The Lagna's kakṣyā is named "the Lagna" in prose (cells, the spoken list, titles), as the tables' As. */
const lordEn = (x) => (x === 'As' ? 'the Lagna' : GR[x].en);
/** A stroke between two colour tokens (a tween of emphasis): the class's own colour at t = 0, `to` at t = 1. */
const mixCss = (to, from, t) => `stroke:color-mix(in srgb, var(${to}) ${r3(100 * clamp01(t))}%, var(${from}))`;
const KEY = (k) => `${ID}:${k}`;
/** Setting values as the Settings view names them (generated from src/renderer/src/model/settingsMeta/strength.ts:
    the labels of each option); a value without a label prints as itself. */
const SET_LABEL = SHIP.setLabel;
const setLabel = (key, v) => (SET_LABEL[key] && SET_LABEL[key][v]) || String(v);
const R400 = '400 10px Inter', R500 = '500 10px Inter', R600 = '600 10px Inter';
const RULE_CONV = 'BPHS (this edition) Ch.66 v.13-15 marks the places that give a point with small vertical lines (rekhā) and the empty places with dots (bindu); many modern programs call the points “bindus”. This app calls a point a point (rekhā) (display §8.4).';

/* ---------------------------------------------------------------------------------------------
   State. Bus: the focus object (graha) and the view instant are the tab's; the rest is this instrument's.
   --------------------------------------------------------------------------------------------- */
const qSign = qs.get('sign'); const qStamp = qs.get('stamp'); const qShod = qs.get('shodhana');
const st = {
  mode: qs.get('mode') === 'field' ? 'field' : 'graha', mp: qs.get('mode') === 'field' ? 1 : 0,
  W: null,                                            // the drawn target as weights {graha: w}, Σ w = 1: a focus change tweens
                                                      // them (REVEAL_IN), so a change during a change continues from the mix
  geomBlend: false,                                   // a focus change during a MORPH: ring geometry blends by W until it settles
  preview: null,                                      // Graha mode: the ring ↑/↓ shows before Enter makes it the focus (§1.7)
  pin: qSign !== null && isFinite(+qSign) ? ((+qSign % 12) + 12) % 12 : null, // the sign chosen with ←/→
  hover: null,                                        // {s, g?, k?, src}
  lp: { ax: null, from: null, to: null, fa: 1, tw: null, sw: null }, // loupe: axis λ, the sign it leaves (null: none
                                                      // showing) and the sign it heads to; fa: the whole fan's opacity
                                                      // (hover swaps it out and in); sw: the swap's phase ('out' | 'in')
  cur: { i: null }, kbd: false,                       // keyboard cursor (ring index); kbd = draw the cursor
  stamp: null,                                        // {tg, step, ph, prev, o, i, qr, qd, exit}: see stepStamp
  shod: null,                                         // {tg, from, to, q}: views 'sav' | 0 | 1 | 2
  S: null, g: null, tgDrawn: null, pendMode: null, rendering: false, raf: 0, inv: null, auditT: 0,
  hitKey: '', lblKey: '', ruleKey: '', ad: '', live: '', shodQ: 0, stampQ: 0, keyReveal: false, a11y: '',
  rvd: Object.fromEntries(SEVEN.map((g) => [g, 0])), // REVEAL: how far each graha's marks are dimmed (0 … 1), tweened here
};
if (SEVEN.includes(qs.get('graha'))) K.bus.state.focus = { kind: 'graha', id: qs.get('graha') }; // else none: the Sun (T1-05)
const qi = qs.get('instant'); if (qi !== null && isFinite(+qi)) K.bus.state.instant = +qi;
/** The target graha: the focus graha when it has an aṣṭakavarga, else the Sun (§2 T1-05). */
function target() { const f = K.bus.state.focus; return f && f.kind === 'graha' && SEVEN.includes(f.id) ? f.id : 'Su'; }
/** The graha whose ring is drawn: the focus, or in Graha mode the ring ↑/↓ previews (Enter selects it). */
function drawnTarget() { return st.preview && st.mode === 'graha' ? st.preview : target(); }
const onehot = (g) => Object.fromEntries(SEVEN.map((x) => [x, x === g ? 1 : 0]));
st.tgDrawn = target(); st.W = onehot(st.tgDrawn);
/** The contributors the Stamp stamps: all eight, or under unknown time the seven grahas (the Lagna's row is open). */
const NST = TK ? NS : ORDER.filter((x) => x !== 'As').length;
if (qStamp !== null && isFinite(+qStamp)) { const n = Math.max(0, Math.min(NST, +qStamp)); st.stamp = { tg: st.tgDrawn, step: n, ph: 2, prev: n >= 2 ? 'pat' : 'zero', o: 1, i: 1, qr: 1, qd: 1, exit: null }; }
else if (qShod !== null && isFinite(+qShod) && SHOD_OK) { const n = Math.max(0, Math.min(2, +qShod)); st.shod = { tg: st.tgDrawn, from: n, to: n, q: 1 }; }
st.active = st.stamp ? 'stamp' : st.shod ? 'shodhana' : null;
if (st.active) { st.mode = 'graha'; st.mp = 0; }
const tIdx = (g) => RINGS.indexOf(g);
/** REVEAL (§1.6) on the marks, as an opacity this page tweens (REVEAL_IN 120 ms / REVEAL_OUT 80 ms): a CSS transition
    would restart on every motion frame, because frames replace the marks. 1 → .38 like the kit's .rv. */
const rvA = (g) => 1 - 0.62 * (st.rvd[g] || 0);
function instant() { return K.bus.instantJd(); }
const shodView = () => (st.shod ? (st.shod.q < 0.5 ? st.shod.from : st.shod.to) : 'sav'); // the view whose labels show
const isNum = (vw) => typeof vw === 'number';
/** Śodhana's cross-fade: the alpha of the view on screen (out, then in), and of the two kinds of content: SAV (the
    loupe, the SAV key) and a reduced row (the hub's readout, the dimmed strokes). Between two reduced views the
    numeric kind holds at 1, so only what changes value fades. */
function shodAlphas(sv) {
  if (!sv) return { view: 'sav', a: 1, sav: 1, num: 0 };
  const q = sv.q; const a = q < 0.5 ? 1 - 2 * q : 2 * q - 1; const view = q < 0.5 ? sv.from : sv.to;
  const kind = (k) => { const f = k(sv.from), t = k(sv.to); return f && t ? 1 : f ? (q < 0.5 ? 1 - 2 * q : 0) : t ? (q < 0.5 ? 0 : 2 * q - 1) : 0; };
  return { view, a: sv.from === sv.to ? 1 : a, sav: kind((x) => x === 'sav'), num: kind(isNum), dim: lerp(isNum(sv.from) ? 1 : 0, isNum(sv.to) ? 1 : 0, clamp01(q)) };
}
const gridRed = () => { const v = shodView(); return typeof v === 'number' ? v : null; };    // the grid's reduction: the view the
                                                                                                // numerals show (it flips with them)

/* ---------------------------------------------------------------------------------------------
   Transit records (oracle): longitude from the Hermite series, kakṣyā and the next point kakṣyā from the slot
   entries (each a transits.kakshya_row record with its motion and the oracle longitude at the crossing). Lookups only.
   --------------------------------------------------------------------------------------------- */
const TR_C = new Map(); // (g, instant) → record: a render, its companions and the a11y lines read the same records
function transitOf(g, t) { const key = `${g}|${t}`; if (TR_C.has(key)) return TR_C.get(key); const r = transitRec(g, t); if (TR_C.size > 256) TR_C.clear(); TR_C.set(key, r); return r; }
function transitRec(g, t) {
  const lon = K.series.atUniform(KX.series[g], t); if (lon === null) return null;
  const E = KX.slots[g].events; let lo = -1, hi = E.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (E[m][0] <= t) lo = m; else hi = m; }
  const cur = lo < 0 ? KX.slots[g].initial : { sign: E[lo][1], index: E[lo][2], lord: E[lo][3], bindu: E[lo][4] };
  // the next entry into a slot with a point (AV1); under unknown time an open slot (the Lagna's kakṣyā) entered first
  // is named beside it, never counted as a point
  let next = null, open = null; const rec = (j) => ({ jd: E[j][0], sign: E[j][1], index: E[j][2], lord: E[j][3], motion: E[j][5], lon: E[j][6] });
  for (let j = lo + 1; j < E.length; j++) { if (E[j][4] === 1) { next = rec(j); break; } if (E[j][4] === null && !open) open = rec(j); }
  return { g, lon, sign: cur.sign, index: cur.index, lord: cur.lord, point: cur.bindu, next, open, entry: lo };
}
/** The target's slot entries around the view instant, for the event stepper (oracle records). */
function entryNear(g, t, dir) {
  const E = KX.slots[g].events; const w = KX.window;
  if (dir > 0) { for (const e of E) if (e[0] > t + 1e-7 && e[0] <= w.endJdUt) return e[0]; return null; }
  for (let j = E.length - 1; j >= 0; j--) if (E[j][0] < t - 1e-7 && E[j][0] >= w.startJdUt) return E[j][0]; return null;
}
const transits = (t) => Object.fromEntries(SEVEN.map((g) => [g, transitOf(g, t)]));
/** The keyboard cursor's sign: the ←/→ sign, else the sign the target transits at the view instant. */
function cursorSign() { if (st.pin !== null) return st.pin; const tr = transitOf(drawnTarget(), instant()); return tr ? tr.sign : 0; }
/** The loupe's sign: hover, else the cursor's sign. */
function loupeSign() { return st.hover && st.hover.s !== undefined ? st.hover.s : cursorSign(); }

/* ---------------------------------------------------------------------------------------------
   Kit extensions (local): registered polylines and multi-segment paths, the annulus fill, the loupe frame
   --------------------------------------------------------------------------------------------- */
function poly(S, layer, pts, cls, attrs = '', closed = true) {
  const segs = []; for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; segs.push([a[0], a[1], b[0], b[1]]); }
  const k = S._reg(segs, cls); S.add(layer, `<path class="${cls}" data-k="${k}" d="M${pts.map((p) => `${r3(p[0])} ${r3(p[1])}`).join('L')}${closed ? 'Z' : ''}"${attrs}/>`); return k;
}
function multi(S, layer, segs, cls, attrs = '') {
  if (!segs.length) return -1; const k = S._reg(segs, cls);
  S.add(layer, `<path class="${cls}" data-k="${k}" d="${segs.map(([x1, y1, x2, y2]) => `M${r3(x1)} ${r3(y1)}L${r3(x2)} ${r3(y2)}`).join('')}"${attrs}/>`); return k;
}
function annulus(S, layer, cx, cy, rIn, rOut, cls, attrs = '') {
  const ring = (r) => `M${r3(cx + r)} ${r3(cy)}A${r3(r)} ${r3(r)} 0 1 0 ${r3(cx - r)} ${r3(cy)}A${r3(r)} ${r3(r)} 0 1 0 ${r3(cx + r)} ${r3(cy)}Z`;
  S.fill(layer, ring(rOut) + (rIn > 0 ? ring(rIn) : ''), cls, ` fill-rule="evenodd"${attrs}`);
}
/** The slot a transit stands in, outlined by its two radial edges (1 px --accent): an outline, so an empty slot never
    reads as a filled one. */
/** The slot a transit stands in: a short --accent tick at each of its two edges on both rims of the band (a
    bracket, open in the middle), broken around the pins. Full-depth edges read as two more strokes (I06 r3). */
function slotEdges(S, F, lo, rIn, rOut, attrs, avoid = [], layer = 'line2') { const L = Math.min(5, 0.28 * (rOut - rIn));
  for (const e of [lo, lo + SLOT]) for (const [a, z] of [[rIn, rIn + L], [rOut - L, rOut]]) S.broken(layer, F.pt(e, a), F.pt(e, z), avoid, 'kx-tw', attrs); }
/** A closed polygon whose class may stroke it (the SAV lane and its key chip are outlined: a track): its edges are
    registered with the scene, so the kit's crossing and unregistered-stroke audits see them. */
function outlined(S, layer, P, cls, attrs = '') { const k = S._reg(P.map((q, i) => { const z = P[(i + 1) % P.length]; return [q[0], q[1], z[0], z[1]]; }), cls);
  S.L[layer].push(`<path class="${cls}" data-k="${k}" d="M${P.map((q) => `${r3(q[0])} ${r3(q[1])}`).join('L')}Z"${attrs}/>`); }
const opG = (S, layer, a) => { if (a < 1) S.add(layer, `<g opacity="${r3(a)}">`); };
const opE = (S, layer, a) => { if (a < 1) S.add(layer, '</g>'); };
/** The loupe: F1 magnified × mag about the middle of sign `s`, its axis drawn at sky λ `ax` (= the middle at rest). */
function loupeFrame(f, ax, s, mag) {
  const mid = 30 * s + 15; const L = { kind: 'loupe', name: 'loupe', cx: f.cx, cy: f.cy, sense: f.sense, direction: f.direction, ax, mid, mag };
  L.theta = (v) => normTheta(f.theta(ax) + mag * f.sense * sdiff(v, mid));
  L.at = (th) => mid + sdiff(th, f.theta(ax)) / (mag * f.sense);           // the inverse: screen angle → sky λ
  L.pt = (v, r) => { const t = L.theta(v) * RAD; return [L.cx + r * Math.cos(t), L.cy + r * Math.sin(t)]; };
  return L;
}
/** A pin's size on a ring band w px wide (k: the scale): the Graha size on a wide ring, the Field size on a 14 px one,
    by the band's width between (so a MORPH resizes it smoothly). */
function pinSize(w, k) { const t = clamp01((w / k - R0.ringW) / 40); const L = (a, b) => lerp(a, b, t);
  return { w: L(PIN.f.w, PIN.g.w), h: L(PIN.f.h, PIN.g.h), inset: L(PIN.f.inset, PIN.g.inset), ow: L(PIN.f.ow, PIN.g.ow) }; }
/** A triangle sz.w wide × sz.h deep, base on radius rb, tip toward the centre; the first point is the tip (T-ANG). */
function triPts(F, lon, rb, sz) {
  const t = F.theta(lon) * RAD; const ux = Math.cos(t), uy = Math.sin(t); const h = -sz.h, w2 = sz.w / 2;
  return [[F.cx + (rb + h) * ux, F.cy + (rb + h) * uy], [F.cx + rb * ux - w2 * uy, F.cy + rb * uy + w2 * ux], [F.cx + rb * ux + w2 * uy, F.cy + rb * uy - w2 * ux]];
}
/** Draw a pin polygon P: kind 'on' (solid: a point), 'off' (outline: no point) or 'nx' (dashed outline: the next
    point, construction). The outline width rides on data-ow (its half) for the clearance audit. */
function drawPin(S, P, kind, attrs, ow) {
  const d = `M${P.map((q) => `${r3(q[0])} ${r3(q[1])}`).join('L')}Z`;
  if (kind === 'on') S.fill('top', d, 'tri', ` data-tip="1" data-ow="0"${attrs}`);
  else poly(S, 'top', P, kind === 'nx' ? 'kx-nx' : kind === 'unk' ? 'tri unk' : 'tri off', ` data-tip="${kind === 'nx' ? 'nx' : 1}" data-ow="${r3(ow)}" style="stroke-width:${r3(2 * ow)}"${attrs}`);
  S.ink.push([Math.min(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[0])), Math.max(...P.map((q) => q[1]))]);
}
/** Shortest distance from segment [a, b] to polygon P (0 when it touches or enters it). */
function polyDist(a, b, P) {
  if (inPoly(a, P) || inPoly(b, P)) return 0; let d = Infinity;
  for (let i = 0; i < P.length; i++) d = Math.min(d, segDist(a, b, P[i], P[(i + 1) % P.length]));
  return d;
}
/** The least stroke a pin may leave (px): a stroke the clearance would cut shorter is left out, and the pin standing
    over it is that slot's mark there (D4, in the field as in the loupe): a solid pin is the point, the --caution
    outline the open place. Never a zero-length line counted as drawn. */
const MARK_MIN = 1;
/** Under its own slot's solid (or open) pin a stroke shorter than three stroke widths reads as a dot, a bindu (I05 r2:
    at 1366 and 1440 a pin near its slot's middle left 1.6–2.8 px of a 1.5 px Field stroke): there the stroke is left
    out under STUB_MIN and the pin is the slot's mark (D4). A neighbour's stroke keeps MARK_MIN (a pin never hides it). */
const STUB_MIN = (hw) => 6 * hw;
/** The outer end of a radial stroke at λ lon (ra → rz on frame F, half width hw) that clears every pin in `pins` by
    R0.pinClear px of background, edge to edge. A pin's `amt` (0 … 1, its opacity on screen) eases the cut in.
    Returns {end, gone, by}: where the full cut would leave under MARK_MIN (STUB_MIN under the slot's own solid or open
    pin), `gone` (0 … 1, on the same ease) is how far the stroke has faded out under the pin `by` (it shortens as it
    fades, so it never shows inside the clearance). */
function clearEnd(F, lon, ra, rz, hw, pins) {
  const own = Math.floor(lon / SLOT + 1e-9);
  let end = rz, gone = 0, by = null; const A = F.pt(lon, ra);
  for (const pn of pins) {
    if (pn.amt <= 0.001) continue; const need = R0.pinClear + hw + pn.ow; const B = F.pt(lon, end);
    const bx = pn.box; if (Math.max(A[0], B[0]) < bx[0] - need || Math.min(A[0], B[0]) > bx[2] + need || Math.max(A[1], B[1]) < bx[1] - need || Math.min(A[1], B[1]) > bx[3] + need) continue;
    const gap = (r) => polyDist(A, F.pt(lon, r), pn.P);
    if (gap(end) >= need) continue;
    let lo = ra, hi = end; if (gap(ra) < need) hi = lo = ra; else for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (gap(m) >= need) lo = m; else hi = m; }
    const least = pn.slot === own && (pn.kind === 'on' || pn.kind === 'unk') ? STUB_MIN(hw) : MARK_MIN;
    const t = Math.min(1, 2 * pn.amt); if (lo - ra < least && t > gone) { gone = t; by = pn; }
    end = lerp(end, lo, t);
  }
  return { end, gone, by };
}
/** Both ends of a radial stroke r0 → r1 cleared of pins (R0.pinClear px of background, edge to edge): a pin lying
    toward the outer end pulls that end in, one toward the inner end pushes the start out (a pin at a Field sub-band's
    outer edge sits under the start of the next band's stroke). Eased in by each pin's amt, as clearEnd. */
function clearSpan(F, lon, r0, r1, hw, pins) {
  for (const pn of pins) { if (pn.amt <= 0.001) continue; const need = R0.pinClear + hw + pn.ow; const seg = (a, z) => polyDist(F.pt(lon, a), F.pt(lon, z), pn.P);
    if (seg(r0, r1) >= need) continue; const t = Math.min(1, 2 * pn.amt);
    const pr = pn.P.reduce((a, q) => a + Math.hypot(q[0] - F.cx, q[1] - F.cy), 0) / pn.P.length;
    if (pr >= (r0 + r1) / 2) { if (seg(r0, r0) < need) return [r0, r0]; let lo = r0, hi = r1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (seg(r0, m) >= need) lo = m; else hi = m; } r1 = lerp(r1, lo, t); }
    else { if (seg(r1, r1) < need) return [r1, r1]; let lo = r1, hi = r0; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (seg(m, r1) >= need) lo = m; else hi = m; } r0 = lerp(r0, lo, t); } }
  return [r0, r1];
}
const pinBox = (P) => [Math.min(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[0])), Math.max(...P.map((q) => q[1]))];
function inPoly(pt, P) { let inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside; }
function boxHitsPoly(b, P) {
  const corners = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; if (corners.some((q) => inPoly(q, P))) return true;
  if (P.some((q) => q[0] > b[0] && q[0] < b[2] && q[1] > b[1] && q[1] < b[3])) return true;
  for (let i = 0; i < P.length; i++) { const a = P[i], q = P[(i + 1) % P.length]; if (K.audit.segHitsBox(a[0], a[1], q[0], q[1], b)) return true; }
  return false;
}
/** Shortest distance between segments [a, b] and [c, d] (0 when they cross). */
function segDist(a, b, c2, d) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = cross(c2, d, a), d2 = cross(c2, d, b), d3 = cross(a, b, c2), d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  const pd = (p, s0, s1) => { const vx = s1[0] - s0[0], vy = s1[1] - s0[1]; const L2 = vx * vx + vy * vy; const t = L2 ? clamp01(((p[0] - s0[0]) * vx + (p[1] - s0[1]) * vy) / L2) : 0; return Math.hypot(p[0] - s0[0] - t * vx, p[1] - s0[1] - t * vy); };
  return Math.min(pd(a, c2, d), pd(b, c2, d), pd(c2, a, b), pd(d, a, b));
}

/* ---------------------------------------------------------------------------------------------
   Geometry
   --------------------------------------------------------------------------------------------- */
/** The field's size: the largest F the body holds (min(W, H) − 2) that keeps every corner row clear of the sign band's
    rim (capLayout: the widest content each row can take, so no caption meets the field or another caption at any
    instant or in any state). The body's size is read once per mount (the kit re-mounts on every resize), never in a
    motion or SCRUB frame, so no frame forces a layout before it writes. */
function bodySize(el) { if (!st.size || st.size.el !== el || !st.size.W) st.size = { el, W: Math.floor(el.clientWidth), H: Math.floor(el.clientHeight) }; return st.size; }
function geometry(el) { const { W, H } = bodySize(el); const cap = capLayout(W, H); const F = cap.F; return { W, H, F, k: scaleOf(F), cx: W / 2, cy: cap.cy, cap }; }
function skyFrame(g) { const f = K.frame.circle('sky', { cx: g.cx, cy: g.cy, orientation: ORIENT, direction: W0.direction, asc: TK ? LAGNA_LON : 0, name: 'sky' });
  f.at = (th) => mod360(f.sense * sdiff(th, f.theta(0))); return f; }               // the inverse: screen angle → sky λ
/** Ring bands (F = 600 units) at morph progress p (0 Graha, 1 Field): the focus ring 150–228 ⇄ its field band;
    the others collapse onto the Graha ring's edges (outer ones to 228, inner ones to 150). */
function bands(p, fi) {
  return RINGS.map((g, i) => { const fo = R0.fieldOut - R0.ringW * i, fin = fo - R0.ringW;
    const [go, gi] = i === fi ? [R0.fieldOut, R0.grahaIn] : i < fi ? [R0.fieldOut, R0.fieldOut] : [R0.grahaIn, R0.grahaIn];
    return { g, i, rOut: lerp(go, fo, p), rIn: lerp(gi, fin, p) }; });
}
/** The loupe's sub-bands (px), the same morph inside the fan (Graha: one band markIn–markOut; Field: 7 equal bands). */
function subBands(p, fi, LR) {
  const sub = (LR.markOut - LR.markIn) / RINGS.length;
  return RINGS.map((g, i) => { const fo = LR.markOut - sub * i, fin = fo - sub;
    const [go, gi] = i === fi ? [LR.markOut, LR.markIn] : i < fi ? [LR.markOut, LR.markOut] : [LR.markIn, LR.markIn];
    return { g, i, rOut: lerp(go, fo, p), rIn: lerp(gi, fin, p), sub }; });
}
/** Loupe radii (px) and its magnification. The slot lords (10 px text, never scaled) sit on one radius 11 px inside the
    fan's rim (106 at F = 600, 90.4 at F = 520); two neighbours a chord c apart clear at every angle the fan can take
    when c ≥ hypot((w₁ + w₂)/2 + 1, h + 1) (w: each label's ink across, either of the pair in the transit lane's 600;
    h: the taller ink, 12.11 for a Latin name), so the fan's magnification is the smallest M ≥ 3 at which the chord
    2·r·sin(M·3°45′/2) clears every pair: Latin needs 20.8 px (× 4 at 1440, F = 525; × 5 at 1366), Devanagari 16.3
    (× 3 at 1440, × 4 at 1440 under an unknown birth time, F = 483, where × 3 gives 15.5). The fan prints `× M`. */
/** The loupe's least mark band (px): 3 px insets leave 10 px strokes, legible as strokes rather than dots. */
const LOUPE_BAND = 16;
const LORD_FONT = (lord) => `${lord === 'As' ? 600 : 500} 10px Inter`;
const LR_CACHE = new Map();
/** The centre readout's room (px from the centre, the kit's em boxes, 1 px clear) over every sign and graha: one
    line `Le · SAV 25` over `Ju 5` over `loupe × 3`, or split, `Le` over `SAV 23–29` (unknown birth time: the ranges
    widen the head line past the fan's inner arc). The split is used only when the one-line head does not fit. */
let RO = null;
const RO_F = '600 11px Inter';
function roLayout() {
  if (RO) return RO;
  const w = (runs) => runs.reduce((a, r) => a + J.tw(r[0], r[1]), 0);
  const fit = (lines) => Math.max(...lines.map(([wd, y, fs]) => Math.hypot(wd / 2, Math.abs(y) + (1.211 * fs) / 2))) + 1;
  const lx = w([['loupe × ', R400], ['6', R400]]); let one = 0, two = 0;
  for (let s = 0; s < 12; s++) for (const gg of SEVEN) { const g2 = lineW(roGraha(gg, s));
    one = Math.max(one, fit([[lineW([[LB.sign(s), RO_F], [' · SAV ', R400], [rngT(SV(s)), RO_F]]), RO_Y.one[0], 11], [g2, RO_Y.one[1], 10], [lx, RO_Y.one[2], 10]]));
    two = Math.max(two, fit([[lineW([[LB.sign(s), RO_F]]), RO_Y.two[0], 11], [lineW([['SAV ', R400], [rngT(SV(s)), RO_F]]), RO_Y.two[1], 11], [g2, RO_Y.two[2], 10], [lx, RO_Y.two[3], 10]])); }
  return (RO = { one, two, fit, w: lineW });
}
/** The readout's line centres (px below the centre): one-line head, and split head. Each step clears the two em boxes
    (1.211 × size, as the kit measures them) by ≥ 1.3 px, so the audit's 1 px never rests on a rounding: 11 over 11 px
    15 (needs 14.32), 11 over 10 px 14.5 (13.72), 10 over 10 px 14 (13.11); a Devanagari sign name's vowel signs reach
    below its em box (1.5 px more). */
const RO_Y = { one: [-12, 3, 17], two: [LB.hi ? -22 : -20.5, -5.5, 9, 23] };
function lpR(k) {
  if (LR_CACHE.has(k)) return LR_CACHE.get(k);
  // each lord's ink, centred: a Latin name's em box, a Devanagari one's drawn glyphs (सू's vowel sign reaches past
  // its advance), at its rest weight and at 600 (the lane the target transits; one lane at rest), so a pair clears
  // with either of the two in 600
  const ink = (l, fnt) => { const t = LB.graha(l); const adv = J.tw(nbE(t), fnt); const [a, b] = runInk(t, fnt); const bx = DEV.test(t) ? rnBox([[t, fnt]]) : null;
    return { w: 2 * Math.max(adv / 2 - a, b - adv / 2), h: bx ? Math.max(12.11, bx[3] - bx[1]) : 12.11 }; };
  const I = ORDER.map((l) => [ink(l, LORD_FONT(l)), ink(l, R600)]);
  const pair = (p, q) => Math.hypot((p.w + q.w) / 2 + 1, Math.max(p.h, q.h) + 1);
  let need = 0; for (let i = 0; i + 1 < NS; i++) need = Math.max(need, pair(I[i][0], I[i + 1][0]), pair(I[i][1], I[i + 1][0]), pair(I[i][0], I[i + 1][1]));
  const lab = k * R0.lpOut - (R0.lpOut - R0.lpLab); // 11 px inside the fan's rim at every size (10 px text)
  let mag = 3; while (mag < 6 && 2 * lab * Math.sin((mag * SLOT * RAD) / 2) < need) mag++;
  // below F = 520 the parts that hold unscaled text keep their F = 520 sizes: the inner arc around the centre
  // readout (38.1 px), the mark band's start 3.5 px outside it, and the 10.7 px between the mark band and the lords
  const k5 = 520 / 600; const base = Math.max(k * R0.lpIn, k5 * R0.lpIn); const ro = roLayout(); const split = ro.one > base && ro.two < ro.one;
  const lin = Math.max(base, split ? ro.two : ro.one);
  const markIn = Math.max(k * R0.lpMarkIn, lin + k5 * (R0.lpMarkIn - R0.lpIn));
  const markOut = Math.min(k * R0.lpMarkOut, lab - (k5 * (R0.lpOut - R0.lpMarkOut) - (R0.lpOut - R0.lpLab)));
  const LR = { in: lin, split, markIn, markOut, out: k * R0.lpOut, lab, mag, need, chord: 2 * lab * Math.sin((mag * SLOT * RAD) / 2), chord3: 2 * lab * Math.sin((3 * SLOT * RAD) / 2) };
  LR_CACHE.set(k, LR); return LR;
}
function fanPoly(L, lo, LR) { const P = []; for (let i = 0; i <= 12; i++) P.push(L.pt(lo + (30 * i) / 12, LR.out)); for (let i = 12; i >= 0; i--) P.push(L.pt(lo + (30 * i) / 12, LR.in)); return P; }
/* ---------------------------------------------------------------------------------------------
   Build one frame (cold or motion). v: the view to draw.
   --------------------------------------------------------------------------------------------- */
function view() {
  return { p: st.mp, tg: st.tgDrawn, W: st.W, blend: st.geomBlend, t: instant(), stamp: st.stamp, shod: st.shod, hover: st.hover, lp: st.lp, kbd: st.kbd, cur: st.cur, rv: K.bus.state.reveal };
}
/** The grahas a focus cross-fade draws, with their weights (one entry at rest). */
const mixOf = (v) => SEVEN.filter((g) => v.W[g] > 0.001).map((g) => [g, v.W[g]]);
/** Ring bands blended by weights: during a MORPH a focus change moves the rings from one target's geometry to the
    other's along r (at p = 1 every target's geometry is the same). */
function bandsMix(p, mix) {
  const sets = mix.map(([g, w]) => [bands(p, tIdx(g)), w]);
  return RINGS.map((g, i) => ({ g, i, rOut: sets.reduce((a, [B, w]) => a + w * B[i].rOut, 0), rIn: sets.reduce((a, [B, w]) => a + w * B[i].rIn, 0) }));
}
function subBandsMix(p, mix, LR) {
  const sets = mix.map(([g, w]) => [subBands(p, tIdx(g), LR), w]); const sub = (LR.markOut - LR.markIn) / RINGS.length;
  return RINGS.map((g, i) => ({ g, i, sub, rOut: sets.reduce((a, [B, w]) => a + w * B[i].rOut, 0), rIn: sets.reduce((a, [B, w]) => a + w * B[i].rIn, 0) }));
}
/** What the loupe shows: the sign its axis points into. The sign it heads to shows in full at an opacity that rises
    from 0 at the sign's edge to 1 at its middle; a sign the axis only passes through shows its marks ghosted (GHOST)
    and nothing else, so a SHIFT shows the sky passing under the fan. The sign it leaves fades on a timed clock
    (REVEAL_OUT, over the first 80 ms of the SHIFT, linear), not with the eased axis, so the departure is never a
    two-frame cut; it rides with the fan meanwhile. ca: the marks' opacity; ra: the sign's washes, transits,
    construction lines and readout. */
function loupeView(v) {
  const lp = v.lp; const ax = lp.ax; const sAx = Math.floor(mod360(ax) / 30) % 12; const moving = lp.from !== lp.to;
  if (moving && lp.from !== null && lp.u !== undefined) { const dep = K.motion.ms('REVEAL_OUT') / Math.max(1, K.motion.ms('SHIFT'));
    if (lp.u < dep) { const a = 1 - lp.u / dep; return { ax, sAx, s: lp.from, ca: a, ra: a }; }
    if (sAx === lp.from) return { ax, sAx, s: sAx, ca: 0, ra: 0 }; }
  const prof = moving ? clamp01(1 - Math.abs(sdiff(ax, 30 * sAx + 15)) / 15) : 1; const ends = sAx === lp.to;
  return { ax, sAx, s: sAx, ca: (ends ? 1 : GHOST) * prof, ra: ends ? prof : 0 };
}
/** How much of each hub layer shows. rest: what the Stamp clears (the loupe, the transits, their pins, washes and
    captions, the next point): out on entry, back on exit; stamp: the Stamp's hub; capS: the Stamp's running caption
    (in with the first pattern, out on exit); shod: Śodhana's alphas. */
function hubAlphas(v) {
  const sp = v.stamp; const rest = !sp ? 1 : sp.exit ? sp.exit.i : sp.step === 1 && sp.prev === 'rest' ? 1 - sp.o : 0;
  const capS = !sp ? 0 : sp.exit ? 1 - sp.exit.o : sp.step === 1 && sp.prev === 'rest' ? sp.i : 1;
  const SA = shodAlphas(v.shod);
  return { rest, capS, loupe: v.lp.fa * (sp ? rest : 1) * SA.sav, stamp: sp ? (sp.exit ? 1 - sp.exit.o : 1) : 0, shod: SA };
}
/** The pin a graha's transit draws on ring band b (geometry only; drawn after the marks, which stop short of it).
    Its tip stands at the transit's longitude in every mode, at every size and in every frame of a MORPH (T1-05: "at
    its longitude"; T-ANG holds the tip to 0.01°): a MORPH changes its size with its ring's width, never its place.
    On a thin band (I06 r3: at F = 365 a full-size pin hid the neighbouring slots' strokes and reached into the next
    ring) it is scaled (tR, its shape kept) until every stroke of its band keeps ≥ MARK_MIN clear of it radially, so
    it never hides a neighbour's stroke wherever in its slot it stands. Where that would leave a Field pin under
    PIN_LEGIBLE of its size, Field is omitted (fieldScale): at 1280 (F = 365) a pin at its longitude would be 2 × 1.5
    px, where solid and hollow cannot be told apart. */
/** The marks' half width at morph p (2 px in Graha, 1.5 px in Field: marksLayer). */
const markHw = (p) => lerp(2, 1.5, p) / 2;
/** A pin's base stays inside its ring by enough that the outer ring's strokes (from 3·k past the edge) keep
    R0.pinClear of background from it: its inset never goes under that, however small the pin. */
const pinInsetMin = (D, k, z, hw) => Math.max(0, R0.pinClear + hw + z.ow + 0.05 - Math.min(k * R0.inset, D * 0.25));
/** The scale at which a pin of depth z.h·t and inset max(z.inset·t, pinInsetMin) fits a depth `room`. */
const pinFitIn = (room, D, k, z, hw) => clamp01(Math.min(room / (z.h + z.inset), (room - pinInsetMin(D, k, z, hw)) / z.h));
const pinFitR = (D, k, z, hw) => pinFitIn(D - Math.min(k * R0.inset, D * 0.25) - MARK_MIN - (R0.pinClear + hw + z.ow), D, k, z, hw);
/** The size and scale of a pin on a band D px deep, standing at the transit's longitude (tR). */
function pinScale(D, k, hw) { const z = pinSize(D, k); return { z, t: pinFitR(D, k, z, hw) }; }
/** Field is drawn where its pins, at their longitudes, keep at least PIN_LEGIBLE of their size (3 × 2.25 px): 1366
    (F = 451, 0.72), 1440 (0.98) and wider, and 1440 × 800. Below that (1280: F = 365, 0.33) a pin small enough to
    clear its neighbours' strokes is a speck, so Field is omitted there (the switch goes, `Graha only` says so), as the Stamp
    and Śodhana are under HUB_F: never drawn cramped, never a pin moved off its longitude. */
const PIN_LEGIBLE = 0.5;
const fieldScale = (k) => pinScale(k * R0.ringW, k, markHw(1)).t;
function transitPin(f, k, b, gg, tr, a, hw) {
  const D = b.rOut - b.rIn; const { z, t } = pinScale(D, k, hw);
  const sz = { w: z.w * t, h: z.h * t, inset: Math.max(z.inset * t, pinInsetMin(D, k, z, hw)), ow: z.ow };
  const P = triPts(f, tr.lon, b.rOut - sz.inset, sz); const on = tr.point === 1;
  return { b, gg, P, box: pinBox(P), kind: on ? 'on' : tr.point === null ? 'unk' : 'off', ow: on ? 0 : sz.ow, a, amt: a, tr, lon: tr.lon, slot: NS * tr.sign + tr.index, covers: [] };
}
function build(g, v) {
  const S = new K.Scene(ID, g.W, g.H); const f = S.frame(skyFrame(g)); const k = g.k; const G = radii(k, g.F / 2); const RW = k * R0.ringW;
  for (const l of VIS) if (!S.L[l]) S.L[l] = []; S.MK = new Array(NCHUNK);   // the page's own layers (render: VIS)
  const p = v.p; const field = p > 0.5; const tg = v.tg;
  const TR = transits(v.t); const HA = hubAlphas(v); const mix = mixOf(v);
  // ring geometry and whose marks each ring carries follow the drawn weights W and the morph p only: the heaviest
  // graha holds the Graha ring, so a tween whose first frame still draws the old W draws the old geometry with it
  const gt = mix.reduce((x, y) => (y[1] > x[1] + 1e-9 ? y : x), mix[0])[0]; const fi = tIdx(gt);
  const blendOn = (p > 0 || v.blend) && mix.length > 1;
  S.kx = { ticks: [], bars: [], barQ: [], marks: {}, open: {}, covered: {}, tri: [], field, p, tg, gt, G, TR, pat: [], HA, mix, nextKey: 0, pins: [] };
  const bd = (blendOn ? bandsMix(p, mix) : bands(p, fi)).map((b) => ({ ...b, rIn: k * b.rIn, rOut: k * b.rOut }));
  const vis = bd.filter((b) => b.rOut - b.rIn > 0.25);
  const rInner = Math.min(...vis.map((b) => b.rIn)); const rOuter = Math.max(...vis.map((b) => b.rOut)); // the field's rims
  // a ring's opacity: the target's ring is whole; a ring opening or closing in a MORPH fades with its width
  // (smoothstep, no threshold); while a focus change blends the geometry, a graha's weight holds its ring up
  const ringAlpha = (b) => { if (p >= 1) return 1; const sw = smooth((b.rOut - b.rIn) / RW); if (!blendOn) return b.i === fi ? 1 : sw; const w = v.W[b.g] || 0; return w + (1 - w) * sw; };
  // whose marks and transit a ring shows: the Graha ring carries the focus cross-fade (each graha at its weight)
  const who = (b) => (!blendOn && b.i === fi ? mix : [[b.g, 1]]);
  const tb = (gg) => (blendOn ? bd[tIdx(gg)] : bd[fi]);              // the ring a graha's next point is drawn on
  const LPv = HA.loupe > 0.001 ? loupeView(v) : null; S.kx.lpv = LPv;

  /* -- fills: sign band, rings, the SAV lanes (under every wash); then washes: the loupe's sign, the focus ring
        (Field), the transit slots, the hovered slot, the Stamp's columns ------------------------------------- */
  for (let s = 0; s < 12; s++) S.sector('fill', f, s * 30, (s + 1) * 30, G.signIn, G.signOut, s % 2 ? 'bf-b' : 'bf-a', ` data-sign="${s}"`);
  vis.forEach((b) => annulus(S, 'fill', g.cx, g.cy, b.rIn, b.rOut, b.i % 2 ? 'bf-b' : 'bf-a'));
  lanes(S, f, G);
  if (LPv && LPv.ra * HA.loupe > 0.001) { const a = LPv.ra * HA.loupe; opG(S, 'fill', a); S.sector('fill', f, LPv.s * 30, LPv.s * 30 + 30, rInner, G.signOut, 'kx-wash', ` data-wash="${LPv.s}"`); opE(S, 'fill', a); }
  if (p > 0) for (const [gg, w] of mix) { const b = bd[tIdx(gg)]; const a = p * w; if (b.rOut - b.rIn > 0.25 && a > 0.001) { opG(S, 'fill', a); annulus(S, 'fill', g.cx, g.cy, b.rIn, b.rOut, 'kx-wash'); opE(S, 'fill', a); } }
  if (v.hover && v.hover.k !== undefined && v.hover.s !== undefined) { const b = bd[tIdx(v.hover.g || gt)];
    if (b && b.rOut - b.rIn > 0.25) S.sector('fill', f, 30 * v.hover.s + SLOT * v.hover.k, 30 * v.hover.s + SLOT * (v.hover.k + 1), b.rIn, b.rOut, 'kx-hov'); }
  if (v.stamp) stampWashes(S, f, v, bd, HA);

  /* -- sign band: abbreviation over numeral; the SAV bars and mean (or Śodhana's BAV bars) -------------------- */
  // each into its own layer (sl, trk: a SCRUB never changes them); the kit's layer names stay, so the text plan holds
  { const keep = S.L.text; S.L.text = S.L.sl; signLabels(S, f, G, v); S.L.sl = S.L.text; S.L.text = keep; }
  { const keep = S.L.ink; S.L.ink = S.L.trk; track(S, f, G, v); S.L.trk = S.L.ink; S.L.ink = keep; }
  /* -- rings: edges, slot ticks ------------------------------------------------------------------------------ */
  // an edge fades with the widest ring it bounds (a ring collapsing in a morph takes its edges with it, so the stack
  // of near-coincident circles never reads as a heavy band)
  const edges = []; for (const b of vis) for (const r of [b.rIn, b.rOut]) { const e = edges.find((x) => Math.abs(x.r - r) < 0.01);
    if (e) e.a = Math.max(e.a, ringAlpha(b)); else edges.push({ r, a: ringAlpha(b) }); }
  for (const e of edges) { if (e.a <= 0.001) continue; opG(S, 'line', e.a); S.circle('line', g.cx, g.cy, e.r, 'fu'); opE(S, 'line', e.a); }
  // slot boundaries: 4 px ticks at the field's two rims only (the Graha ring's edges; in Field the outer edge of Sa's
  // ring and the inner edge of the Moon's). Every mark sits on its slot's mid-angle, so the inner rings need none;
  // ticks at each of seven rings' edges would stitch the field into crosses as long as the marks
  { const tl = 4 * k; const segs = [], lons = [];
    for (let s = 0; s < 12; s++) for (let j = 1; j < NS; j++) { const lon = 30 * s + SLOT * j;
      for (const [r0, r1] of [[rInner, rInner + tl], [rOuter - tl, rOuter]]) { const p0 = f.pt(lon, r0), p1 = f.pt(lon, r1); segs.push([p0[0], p0[1], p1[0], p1[1]]); lons.push(lon); } }
    const kk = multi(S, 'line', segs, 'kx-tk', ' data-ring="rim"'); S.kx.ticks.push({ k: kk, lons, fr: 'sky' }); }

  /* -- pins (geometry first: a stroke stops 1.5 px short of a pin). Transits at the view instant on each drawn
        ring; the target's next point kakṣyā (AV1) as a dashed pin at that slot's middle, Graha only: it comes in
        over the second half of a MORPH to Graha (smoothstep on p), and gives way (fades) when the transit's own pin
        comes within 1.5 px of it. A next point in the slot the graha is in now (it leaves and re-enters, a station
        between) draws nothing there: the caption says "re-enters". ------------------------------------------- */
  const pins = S.kx.pins;
  for (const b of vis) { const ra = ringAlpha(b); for (const [gg, wa] of who(b)) { const tr = TR[gg]; const a = ra * wa * HA.rest; if (!tr || a <= 0.001) continue; pins.push(transitPin(f, k, b, gg, tr, a, markHw(p))); } }
  const aMorph = smooth((0.5 - p) / 0.4);
  for (const [gg, w] of mix) { const tr = TR[gg]; const nx = tr && tr.next; if (!nx || (nx.sign === tr.sign && nx.index === tr.index)) continue;
    const b = tb(gg); const a0 = aMorph * w * HA.rest; if (a0 <= 0.001 || b.rOut - b.rIn <= 0.25) continue;
    // the key's "next point" entry follows the pin's motion (the MORPH, the focus, the Stamp), not its giving way to
    // the transit's pin: a key entry is never faded by an overlap
    if (gg === tg) S.kx.nextKey = Math.max(S.kx.nextKey, a0);
    const sz = pinSize(b.rOut - b.rIn, k); const lon = 30 * nx.sign + SLOT * (nx.index + 0.5); const P = triPts(f, lon, b.rOut - sz.inset, sz);
    let gap = Infinity; for (const pn of pins) if (pn.b === b) for (let i = 0; i < 3; i++) gap = Math.min(gap, polyDist(P[i], P[(i + 1) % 3], pn.P) - 0.5 - pn.ow);
    const a = a0 * smooth((gap - R0.pinClear) / 2); if (a <= 0.001) continue;
    pins.push({ b, gg, P, box: pinBox(P), kind: 'nx', ow: 0.5, a, amt: a, tr, lon, nx, gap, covers: [] }); }
  for (const pn of pins) S.ink.push(grow(pn.box, 0));   // strokes and spokes break around pins as around text

  /* -- the sign band's two rims, then the marks (registered before anything whose count follows the instant, so
        the layer line and a mark keep their stroke keys and markup through a SCRUB); the ring's name (Graha); then
        what moves with the instant: the transit slots' edges and the sign spokes (layer line2) ---------------- */
  S.circle('line', g.cx, g.cy, G.signOut, 'fr'); S.circle('line', g.cx, g.cy, G.signIn, 'fr');
  marksLayer(S, f, k, v, bd, ringAlpha, who, pins);
  ringName(S, g, v, G, rInner, mix, HA);
  /* -- hub: the loupe, the Stamp's offset ring, Śodhana's readout (they cross-fade on entry and exit); drawn before
        the instant's strokes, so the loupe's marks keep their stroke keys while only the field's pins move ------- */
  if (v.stamp && HA.stamp > 0.001) stampHub(S, f, g, v, HA);
  if (v.shod) shodHub(S, g, v, HA);
  // the loupe's strokes go to line2 (they follow the instant: its transit slots, its construction lines), so the layer
  // line keeps only what a SCRUB never changes
  if (LPv) { const keep = S.L.line; S.L.line = S.L.line2; loupe(S, f, g, v, TR, G.spokeIn - R0.consGap, LPv, HA, blendOn, mix, fi); S.L.line2 = S.L.line; S.L.line = keep; }
  // the slot each transit stands in: rim ticks at its two edges, broken 1.5 px clear of the pins on its ring
  for (const b of vis) { const ra = ringAlpha(b); for (const [gg, wa] of who(b)) { const tr = TR[gg]; const a = ra * wa * HA.rest; if (!tr || a <= 0.001) continue;
    opG(S, 'line2', a); slotEdges(S, f, 30 * tr.sign + SLOT * tr.index, b.rIn, b.rOut, ` data-tw="${gg}"`, pins.filter((pn) => pn.b === b).map((pn) => grow(pn.box, R0.pinClear))); opE(S, 'line2', a); } }
  // the sign spokes (the facts' boundaries) from the field's inner rim (Field: 130·k) to the rim, broken 3 px clear of
  // text and 1 px of pins (radialBoxes). In Graha the two edges of the loupe's sign start at 130·k, where its construction lines end: the
  // rest would be stubs in the empty hub (deviation from T1-05's 130·k for every spoke, recorded in the header)
  const avoid = radialBoxes(S); const cs = LPv && LPv.ra * HA.rest * HA.loupe > 0.001 && fanAlpha(k, p) > 0.001 ? LPv.s : null;
  for (let s = 0; s < 12; s++) { const r0 = cs !== null && (s === cs || s === (cs + 1) % 12) ? G.spokeIn : Math.max(G.spokeIn, rInner);
    { const a = f.pt(s * 30, r0), z = f.pt(s * 30, G.signOut); S.broken('line2', a, z, onSeg(a, z, avoid), 'fr', ` data-lon="${s * 30}" data-fr="sky"`); } }

  /* -- the pins themselves (accent: the view instant; dashed --text-2: the next point, construction) ---------- */
  for (const pn of pins) { const tr = pn.tr;
    if (pn.kind === 'nx') { const nx = pn.nx; opG(S, 'top', pn.a);
      drawPin(S, pn.P, 'nx', ` data-fr="sky" data-next="1" data-lon="${r3(pn.lon)}" data-g="${pn.gg}" data-sign="${nx.sign}" data-lord="${nx.lord}" data-index="${nx.index}" data-entry="${nx.lon}" data-motion="${nx.motion}"`, pn.ow); opE(S, 'top', pn.a); continue; }
    // the slot marks this pin stands over as their mark (g|lord|sign|p or o: a point, an open place), for T-COUNT and T-EQ
    const cov = pn.covers.length ? ` data-cover="${pn.covers.map((x) => `${x.g}|${x.c}|${x.s}|${x.open ? 'o' : 'p'}`).join(' ')}"` : '';
    const attrs = ` data-lon="${r3(pn.lon)}" data-fr="sky" data-id="tr-${pn.gg}" data-g="${pn.gg}" data-sign="${tr.sign}" data-lord="${tr.lord}" data-index="${tr.index}" data-point="${ptKey(tr.point)}"${cov}`;
    opG(S, 'top', pn.a); drawPin(S, pn.P, pn.kind, attrs, pn.ow); opE(S, 'top', pn.a);
    if (pn.gg === pn.b.g && pn.a >= 0.999) { S.kx.tri.push(tr); S.count('triangles'); } }
  /* -- keyboard focus: a 2 px --accent ring on the sign band's rim (the drawing's focus ring) and the cursor: the
        cell (ring × sign) Enter acts on (hidden while a stepper runs) ---------------------------------------- */
  if (v.kbd) { S.circle('top', g.cx, g.cy, G.signOut, 'kx-ring'); S.count('focusRing'); }
  if (v.kbd && !v.stamp && !v.shod) { const b = bd[p > 0.5 && v.cur.i !== null ? v.cur.i : fi]; const s = cursorSign();
    if (b && b.rOut - b.rIn > 0.25) { const lo = 30 * s, hi = lo + 30; for (const r of [b.rIn, b.rOut]) S.arc('top', f, lo, hi, r, 'kx-cur'); for (const e of [lo, hi]) S.line('top', f.pt(e, b.rIn), f.pt(e, b.rOut), 'kx-cur'); S.count('cursor'); } }


  /* -- corners: frame caption and the ring key (TL), the key to the marks and the Lagna (TR), the view instant and
        the pin legend (BL), the target's next point (BR) ---------------------------------------------------- */
  // their own layer (they change with the instant): text and swatches, in the kit's order
  { const CL = ['fill', 'line', 'text', 'top']; const keep = CL.map((l) => S.L[l]); CL.forEach((l) => { S.L[l] = []; }); captions(S, g, v, TR, HA);
    S.L.cap = CL.flatMap((l) => S.L[l]); CL.forEach((l, i) => { S.L[l] = keep[i]; }); }

  /* -- the Lagna: one 1.5 px --lagna radial from 126·k in both modes, to the rim where the sign band's labels let
        it and to the band's inner edge where they do not, broken 3 px clear of text, 1 px of pins and 1 px of
        the ink of every rekhā stroke and bar beside it (none when the birth time is unknown: T-STATE) ---------- */
  if (TK) { S.kx.lgObs = lgObstacles(S); for (const [a, z] of lgPieces(f, G, radialBoxes(S), S.kx.lgObs).pcs) S.line('lg', a, z, 'lg-l w15', ` data-lon="${LAGNA_LON}" data-fr="sky" data-id="As"`); S.count('lagnaLine'); }
  S.kx.bd = bd; S.kx.f = f; S.kx.rInner = rInner;
  return S;
}
/** The loupe draws its fan (and its construction lines) only where its mark band is a band (LOUPE_BAND). */
const fanOn = (k) => { const LR = lpR(k); return LR.markOut - LR.markIn >= LOUPE_BAND; };
/** In Field the fan's seven sub-bands must each hold a loupe pin (3 px) and its clearance (LOUPE_SUB): where they
    would be thinner (a small field: 1366, 1440 under 860 px) the fan fades out over the MORPH to Field and the
    readout stays, as on a field too small for any fan (at 1440 × 800 a 2.3 px sub-band's pin came 1.2 px from the
    strokes two bands out). The fan's opacity at morph p. */
const LOUPE_SUB = 4.5;
const fanAlpha = (k, p) => { if (!fanOn(k)) return 0; const LR = lpR(k); return (LR.markOut - LR.markIn) / RINGS.length >= LOUPE_SUB ? 1 : clamp01(1 - p); };
/** What a radial (a sign spoke, the Lagna) breaks around: every text box grown by LBL_CLEAR (a radial ending 1 px
    from a numeral's ink reads as touching it: I06 r3 measured the Lagna 1 px from the band's SAV numeral) and every
    pin (registered ink) by INK_CLEAR. */
const LBL_CLEAR = 3, INK_CLEAR = 1;
const radialBoxes = (S) => S.texts.map((t) => grow(t.box, LBL_CLEAR)).concat(S.ink.map((b) => grow(b, INK_CLEAR)));
/** The boxes a segment's bounding box meets (touching included): the only ones K.pieces can cut it with (a box apart
    from it clips nothing), so the pieces are the same and a radial is not clipped against every label on the card. */
const onSeg = (p0, p1, boxes) => { const x0 = Math.min(p0[0], p1[0]), x1 = Math.max(p0[0], p1[0]), y0 = Math.min(p0[1], p1[1]), y1 = Math.max(p0[1], p1[1]);
  return boxes.filter((b) => !(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1)); };
const piecesOn = (p0, p1, boxes) => K.pieces(p0, p1, onSeg(p0, p1, boxes));
/** The Lagna radial's pieces from 126·k, broken around radialBoxes. It runs to the rim only where its way through
    the sign band is clear of the band's labels (the abbreviation, the numeral: 3 px); where it would meet them it
    ends at the band's inner edge (G.signIn, on the band's circle), and the band's abbreviation in 600 --lagna names
    the sign there (D3). A piece under LG_MIN, or one under LG_RIM that ends on the rim, is left out: beside a label
    it reads as a dash (`—23`), not as the Lagna. Returns {end, pcs}. */
const LG_MIN = 6, LG_RIM = 12;
function lgPieces(f, G, boxes, obs = []) { const a = f.pt(LAGNA_LON, G.signIn), z = f.pt(LAGNA_LON, G.signOut); const c = piecesOn(a, z, boxes);
  const open = c.length === 1 && Math.hypot(c[0][0][0] - a[0], c[0][0][1] - a[1]) < 0.01 && Math.hypot(c[0][1][0] - z[0], c[0][1][1] - z[1]) < 0.01;
  const end = open ? G.signOut : G.signIn; const z0 = f.pt(LAGNA_LON, end); const s0 = f.pt(LAGNA_LON, G.lagnaIn);
  // the pieces between the labels and pins, as r-intervals on the ray, less the stretches beside a stroke or a bar
  let iv = piecesOn(s0, z0, boxes).map(([p, q]) => [G.lagnaIn + Math.hypot(p[0] - s0[0], p[1] - s0[1]), G.lagnaIn + Math.hypot(q[0] - s0[0], q[1] - s0[1])]);
  for (const [u, w] of lgCuts(f, G.lagnaIn, end, obs)) iv = iv.flatMap(([p, q]) => (w <= p || u >= q ? [[p, q]] : [[p, Math.min(q, u)], [Math.max(p, w), q]].filter(([x, y]) => y > x)));
  return { end, pcs: iv.filter(([p, q]) => { const L = q - p; return L >= LG_MIN && (!open || L >= LG_RIM || Math.abs(q - end) > 0.01); }).map(([p, q]) => [f.pt(LAGNA_LON, p), f.pt(LAGNA_LON, q)]) }; }
/** What else the Lagna keeps clear of (I05 r1: at the polar chart's 96.136° the radial lay over the Graha ring's
    stroke at 95.625°, 0.03 px of background between the inks; on c2 over Ge's SAV bar): every rekhā stroke (rk,
    rk-o, any frame, any opacity; taken at its widest, 2 px) and every SAV / Śodhana bar (savb, savx: the quad) keeps
    LG_INK px of background from the Lagna's 1.5 px ink. The radial is broken there (the stroke, a fact, is never
    the one moved or cut), and the audit checks the same clearance from the DOM. */
const LG_INK = 1, LG_HW = 0.75, RK_HW = 1;
function lgObstacles(S) { const o = [];
  for (const st of S.strokes) if (/^rk(-o)?(\s|$)/.test(st.cls)) for (const g of st.segs) o.push({ P: [[g[0], g[1]], [g[2], g[3]]], hw: RK_HW });
  for (const Q of S.kx.barQ) o.push({ P: Q, hw: 0 });
  return o; }
/** The r-intervals of the Lagna's ray (r0 … r1) where its ink would come within LG_INK of an obstacle's: the
    distance from a point on a line to a convex set is convex along it, so each is one interval, found by a ternary
    search for the nearest r and bisection for the two crossings (a 0.01 px margin outside). */
function lgCuts(f, r0, r1, obs) { if (!obs.length) return []; const at = (r) => f.pt(LAGNA_LON, r); const A = at(r0), Z = at(r1); const out = [];
  const m = LG_HW + RK_HW + LG_INK + 0.01; const x0 = Math.min(A[0], Z[0]) - m, x1 = Math.max(A[0], Z[0]) + m, y0 = Math.min(A[1], Z[1]) - m, y1 = Math.max(A[1], Z[1]) + m;
  for (const o of obs) { if (o.P.every((q) => q[0] < x0) || o.P.every((q) => q[0] > x1) || o.P.every((q) => q[1] < y0) || o.P.every((q) => q[1] > y1)) continue; // too far to matter
    const C = LG_HW + o.hw + LG_INK + 0.01; if (polyDist(A, Z, o.P) >= C) continue;
    const d = (r) => { const q = at(r); return polyDist(q, q, o.P); };
    let lo = r0, hi = r1; for (let i = 0; i < 60 && hi - lo > 1e-4; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (d(m1) <= d(m2)) hi = m2; else lo = m1; }
    const rm = (lo + hi) / 2; if (d(rm) >= C) continue;
    const cross = (a, b, inAtB) => { for (let i = 0; i < 50 && b - a > 1e-5; i++) { const m = (a + b) / 2; if ((d(m) < C) === inAtB) b = m; else a = m; } return inAtB ? a : b; };
    out.push([d(r0) < C ? r0 : cross(r0, rm, true), d(r1) < C ? r1 : cross(rm, r1, false)]); }
  return out; }
/** Graha: the ring's name on the geometry (spec amendment, I8's blind read: the ring is named where it is drawn, not
    only in the corner key): `Su · 48 points` at 12 o'clock just inside the ring's inner edge (10 px, --text-2 with the
    graha in 600 --text-1, no plate), cross-fading with the focus (out, then in) and fading out over the first half of
    a MORPH to Field (where the key names seven rings). Its box stays 1.5 px inside the ring's inner edge and 1 px
    outside everything the hub can draw (the loupe's construction lines end at 127·k; the Stamp's ring at 122·k; the
    readout alone where there is no fan). Spokes and the Lagna break around it like any label. Where the long form
    does not fit, `Su · 48`; where neither does (no field that small is drawn), nothing. */
const RN_C = new Map();
function rnBox(runs) { const key = runs.map((r) => `${r[1]}|${r[0]}`).join('|'); let b = RN_C.get(key);
  if (!b) { b = lineText(INK_S, 'text', 0, 0, runs, 'kx-own', { anchor: 'middle', vc: true }); INK_S.texts.length = 0; INK_S.L.text.length = 0; RN_C.set(key, b); } return b; }
const rnRuns = (gg, long) => [[G_(gg), R600, 'k'], [` · ${bavTotal(gg)}${long ? ' points' : ''}`, R400]];
function rnHub(k, stamp) { const G = radii(k); return Math.max(fanOn(k) ? G.spokeIn - R0.consGap : lpR(k).in, stamp ? patR(k).rOut : 0) + 1; }
/** The ring name's centre radius for runs inside an inner edge rIn, clear of the hub (the margin ≥ 0 when it fits;
    stamp: clear of the Stamp's offset ring too). */
function rnPlace(k, runs, rIn, stamp = false) { const b = rnBox(runs); const hw = Math.max(-b[0], b[2]); const rc = Math.sqrt(Math.max(0, (rIn - 1.5) ** 2 - hw * hw)) + b[1];
  return { rc, margin: rc - b[3] - rnHub(k, stamp) }; }
/** During the Stamp the stamped ring's name says what the ring holds so far, `Su · 20 of 48` (the running count,
    cross-fading step to step on the caption's clock), in place of its total: the total over a half-drawn ring
    contradicted it (I06 r3). Where the name and the Stamp's offset ring would meet (a small field: 1280), the name
    gives way to the ring on the Stamp's entry clock and returns on its exit. */
const rnStampRuns = (gg, n) => [[G_(gg), R600, 'k'], [` · ${stampRun(gg, n)} of ${bavTotal(gg)}`, R400]];
function ringName(S, g, v, G, rInner, mix, HA) {
  const gl = v.p < 0.5 ? 1 - 2 * v.p : 0; if (gl <= 0) return; const k = g.k; const rest = k * R0.grahaIn;
  for (const [gg, w] of mix) { const a0 = gl * labA(w); if (a0 <= 0.001) continue;
    const long = rnPlace(k, rnRuns(gg, true), rest).margin >= 0; const runs = rnRuns(gg, long); if (!long && rnPlace(k, runs, rest).margin < 0) continue;
    const sp = v.stamp && v.stamp.tg === gg ? v.stamp : null;
    const forms = [[runs, sp ? HA.rest : 1, `The Graha ring: ${GR[gg].en}’s bhinnāṣṭakavarga, ${bavTotal(gg)} points in its 96 slots (one stroke each)`]];
    if (sp) for (const [m, wa] of sp.step > 0 ? [[sp.step - 1, labA(1 - sp.qd)], [sp.step, labA(sp.qd)]] : [[0, 1]])
      forms.push([rnStampRuns(gg, m), wa * HA.capS, `The Stamp: ${GR[gg].en}’s ring so far, the strokes of its first ${m} contributor${m === 1 ? '' : 's'} in kakṣyā order: ${stampRun(gg, m)} of ${bavTotal(gg)} points`]);
    for (const [rr, fa, title] of forms) { if (fa <= 0.001 || rnPlace(k, rr, rest).margin < 0) continue;
      const P = rnPlace(k, rr, rInner); let a = a0 * fa * clamp01(1 + P.margin / 2);
      if (v.stamp && rnPlace(k, rr, rInner, true).margin < 0) a *= 1 - HA.stamp; if (a <= 0.001) continue;
      opG(S, 'text', a);
      lineText(S, 'text', g.cx, g.cy - P.rc, rr, 'kx-own', { anchor: 'middle', vc: true, lang: 'sa-Latn', title, data: { ring: gg } });
      opE(S, 'text', a); S.count('ringName'); } }
}
/** The sky between the view instant and the next point entry, as [min, max] longitude, unwrapped from the transit's
    longitude: the transit (series), every station before the entry and the entry (oracle records). A lookup (D24):
    between two stations the motion is monotonic, so the extremes are among these. */
function nextSpan(tr, t) {
  const nx = tr.next; if (!nx || nx.jd <= t) return null;
  let lo = 0, hi = 0; const add = (x) => { const d = sdiff(x, tr.lon); lo = Math.min(lo, d); hi = Math.max(hi, d); };
  for (const [jd, lon] of KX.slots[tr.g].stations) if (jd > t && jd < nx.jd) add(lon);
  add(nx.lon);
  return [tr.lon + lo, tr.lon + hi];
}

/** Sign band: the abbreviation (500 10, the Lagna's sign 600 --lagna) over its numeral (600 10), both centred on the
    sign's mid-angle, the pair's radial extent centred on the band's mid radius (bandGeom); baselines 13.5 apart (line box ≥ 1.35 × size). The
    numeral is SAV, or during Śodhana the target's BAV row at the step: it cross-fades in place (out, then in), and a
    step marks the numerals it changed (600 --text-1) against those it kept (400 --text-3). */
function signLabels(S, f, G, v) {
  const sv = v.shod; const rows = [];
  if (sv) { const a = sv.q < 0.5 ? 1 - 2 * sv.q : 0, b = sv.q < 0.5 ? 0 : 2 * sv.q - 1; if (a > 0) rows.push({ view: sv.from, a, prev: null }); if (b > 0) rows.push({ view: sv.to, a: b, prev: sv.from }); if (sv.q >= 1 || !rows.length) rows.length = 0, rows.push({ view: sv.to, a: 1, prev: sv.from }); }
  else rows.push({ view: 'sav', a: 1 });
  const dy = R0.lineStep / 2; const tg = sv ? sv.tg : v.tg;
  const sh = bandGeom().shift;
  for (let s = 0; s < 12; s++) { const lg = s === LAGNA_SIGN; const pt = f.pt(s * 30 + 15, G.mid + sh[s]);
    S.text('text', pt[0], pt[1] - dy, [[LB.sign(s), `${lg ? 600 : 500} 10px Inter`]], `kx-sgn${lg ? ' lg' : ''}`, { anchor: 'middle', vc: true, lang: LB.hi ? LB.lang : undefined, title: `${SIGNS[s].iast}${lg ? ' (Lagna)' : ''}`, data: { sgn: s } });
    S.count('signLabels'); }
  for (const row of rows) {
    opG(S, 'text', row.a);
    for (let s = 0; s < 12; s++) { const pt = f.pt(s * 30 + 15, G.mid + sh[s]); let runs, cls = 'kx-num', title, data;
      if (row.view === 'sav') { const r = SV(s); runs = r[0] === r[1] ? [[String(r[0]), R600]] : [[String(r[0]), R600], [`–${r[1]}`, R600, 'cau']];
        title = `${SIGNS[s].iast}: Sarvāṣṭakavarga ${rngW(r)} (all seven grahas)${r[0] === r[1] ? '' : `; the birth time is unknown, so the Lagna’s ${r[1] - r[0]} possible point${r[1] - r[0] === 1 ? '' : 's'} here ${r[1] - r[0] === 1 ? 'is' : 'are'} open`}`;
        data = { id: `sav${s}`, sign: s, s, sav: rngK(r) }; }
      else { const val = SHOD[row.view][tg][s]; const before = row.view > 0 ? SHOD[row.view - 1][tg][s] : null; let font = R600;
        if (before !== null) { if (before !== val) cls += ' chg'; else { cls += ' same'; font = R400; } }
        title = `${SIGNS[s].iast}: ${GR[tg].en}’s bhinnāṣṭakavarga ${SHOD_NAME[row.view]} ${val}${before !== null ? (before !== val ? ` (was ${before})` : ' (unchanged)') : ''}${numWhy(tg, row.view, s)}`;
        runs = [[String(val), font]]; data = { s, shod: val, step: row.view }; }
      S.text('text', pt[0], pt[1] + dy, runs, cls, { anchor: 'middle', vc: true, title, data }); }
    opE(S, 'text', row.a);
  }
}
/** A radial bar quad at λ lon from r0 outward, L long, R0.barW wide. */
function barQuad(f, lon, r0, L, w = R0.barW) { const hw = w / 2; const t = f.theta(lon) * RAD; const ux = Math.cos(t), uy = Math.sin(t);
  return [[f.cx + r0 * ux - hw * uy, f.cy + r0 * uy + hw * ux], [f.cx + (r0 + L) * ux - hw * uy, f.cy + (r0 + L) * uy + hw * ux], [f.cx + (r0 + L) * ux + hw * uy, f.cy + (r0 + L) * uy - hw * ux], [f.cx + r0 * ux + hw * uy, f.cy + r0 * uy - hw * ux]]; }
const quadD = (P) => `M${P.map((q) => `${r3(q[0])} ${r3(q[1])}`).join('L')}Z`;
/** The SAV lanes, painted with the band fills and under every wash: per sign a faint full-length lane (SAV 56, or 8
    during Śodhana: the same 34·k) at the mid-angle, so a bar reads as a share of it; with display.av.savBands band B
    (BPHS Ch.72 v.3-5, display §8.4: 25 to 30, medium) as one filled annulus under the lanes (no strokes), from the
    SAV 25 mark to the SAV 31 mark (the spec's two band circles): a bar ending inside it is band B, one reaching its
    outer edge band A, one short of it band C. The band of each value is the shipped model's (generated). */
function lanes(S, f, G) {
  if (SAV_BANDS) { const r = (x) => G.savIn + (G.span * x) / R0.savMax; const B = SHIP.savBand; const lo = B.indexOf('B'), hi = B.lastIndexOf('B') + 1; annulus(S, 'fill', f.cx, f.cy, r(lo), r(hi), 'kx-zone', ` data-zone="B" data-from="${lo}" data-to="${hi}"`); }
  for (let s = 0; s < 12; s++) outlined(S, 'fill', barQuad(f, s * 30 + 15, G.savIn, G.span), 'savl');
}
/** The track's ink: per sign one 8 px radial bar at the mid-angle from r 232·k, length 34·k·value/max (SAV of 56, or
    during Śodhana the target's BAV of 8); the SAV mean (dash 2/2). The bars' bases on the lanes' inner ends are the
    zero (no circle: the ring's outer edge is 4·k inside it). The two views cross-fade (out, then in), like the
    numerals. */
function track(S, f, G, v) {
  const sv = v.shod; const views = []; const tg = sv ? sv.tg : v.tg;
  if (sv) { const a = sv.q < 0.5 ? 1 - 2 * sv.q : 0, b = sv.q < 0.5 ? 0 : 2 * sv.q - 1; if (a > 0) views.push([sv.from, a]); if (b > 0) views.push([sv.to, b]); if (sv.q >= 1) views.length = 0, views.push([sv.to, 1]); }
  else views.push(['sav', 1]);
  for (const [vw, a] of views) {
    const sav = vw === 'sav'; const max = sav ? R0.savMax : R0.bavMax;
    opG(S, 'ink', a);
    for (let s = 0; s < 12; s++) { const lon = s * 30 + 15; const r = sav ? SV(s) : [SHOD[vw][tg][s], SHOD[vw][tg][s]]; const L = (G.span * r[0]) / max; const P = barQuad(f, lon, G.savIn, L);
      if (L > 0) { S.fill('ink', quadD(P), 'savb', ` data-s="${s}" data-${sav ? 'sav' : 'shod'}="${rngK(r)}" data-len="${r[0]}" data-max="${max}" data-lon="${lon}"`); S.kx.barQ.push(P); }
      // unknown time: the Lagna's open points extend the bar, half its width, in --caution (birth-time uncertainty)
      if (r[1] > r[0]) { const Q = barQuad(f, lon, G.savIn + L, (G.span * (r[1] - r[0])) / max, R0.barW / 2); S.fill('ink', quadD(Q), 'savx', ` data-s="${s}" data-from="${r[0]}" data-to="${r[1]}" data-lon="${lon}"`); S.kx.barQ.push(Q); }
      if (a >= 1) { S.kx.bars.push({ s, P, want: L, lon, v: r[0], max }); S.count('savBars'); } }
    opE(S, 'ink', a);
    if (sav) { opG(S, 'line', a);
      S.circle('line', f.cx, f.cy, G.savIn + (G.span * savTotal()) / 12 / R0.savMax, 'mean', ' data-mean="1"');
      opE(S, 'line', a); }
  }
}
/** The Stamp's marks for its target, contributor by contributor: [{d (drop progress, 1 = in its slot), a, cur (the
    --text-1 emphasis, 0 … 1)}]. Contributors already stamped stay; the one before the current fades from --text-1
    on the hand-over's clock; the current one drops from the offset ring; contributors still to come are absent. The
    ring's whole set fades out on entry (step 1 from rest) and back in on exit, so neither end cuts. */
function stampPlan(sp) {
  const out = Array.from({ length: NS }, () => []); const xo = sp.exit ? sp.exit.o : 0; const cur = sp.step - 1;
  const restIn = sp.exit ? sp.exit.i : sp.step === 1 && sp.prev === 'rest' ? 1 - sp.o : 0;
  for (let kk = 0; kk < NS; kk++) {
    if (kk < cur) { out[kk].push({ d: 1, a: 1, cur: kk === cur - 1 ? (1 - sp.o) * (1 - xo) : 0 }); continue; }
    if (kk === cur && sp.qd >= 1) { out[kk].push({ d: 1, a: 1, cur: 1 - xo }); continue; }
    if (kk === cur && sp.qd > 0) out[kk].push({ d: sp.qd, a: 1 - xo, cur: 1 - xo });
    if (restIn > 0.001) out[kk].push({ d: 1, a: restIn, cur: 0 });
  }
  return out;
}
/** A registered radial stroke as markup (the kit's S.line, without pushing it to a layer): the marks go to chunks. */
function lineHtml(S, p0, p1, cls, attrs) { const k = S._reg([[p0[0], p0[1], p1[0], p1[1]]], cls); return `<line class="${cls}" data-k="${k}" x1="${r3(p0[0])}" y1="${r3(p0[1])}" x2="${r3(p1[0])}" y2="${r3(p1[1])}"${attrs}/>`; }
/** The marks' chunks: one per ring and sign (S.MK[ring × 12 + sign], each its items grouped by opacity). A SCRUB moves
    only the pins, so only the chunks whose strokes a pin cuts change; the rest keep their markup and the DOM keeps
    their nodes (render writes a chunk only when it changed). */
const NCHUNK = 7 * 12;
function mkPut(S, i, s, o, html) { const c = S.MK[i * 12 + s] || (S.MK[i * 12 + s] = new Map()); const key = o >= 0.999 ? '' : r3(o); let a = c.get(key); if (!a) c.set(key, (a = [])); a.push(html); }
function mkChunks(S) { const out = new Array(NCHUNK); for (let j = 0; j < NCHUNK; j++) { const c = S.MK[j]; if (!c) { out[j] = ''; continue; } let h = ''; for (const [o, items] of c) h += o === '' ? items.join('') : `<g opacity="${o}">${items.join('')}</g>`; out[j] = h; } return out; }
/** A point cell's fill (spec amendment: the mark grammar): the slots `idx` (sign × 8 + kakṣyā) of one band, merged
    into runs (consecutive slots, across a sign's edge too) so that a run is one sector with no seams. */
function pfPath(f, idx, rIn, rOut) {
  const on = new Uint8Array(96); for (const j of idx) on[j] = 1; if (!idx.length) return '';
  let start = 0; while (start < 96 && on[(start + 95) % 96]) start++; if (start === 96) start = 0; // begin after a gap
  let d = ''; for (let n = 0; n < 96;) { const j = (start + n) % 96; if (!on[j]) { n++; continue; } let m = 0; while (m < 96 - n && on[(start + n + m) % 96]) m++;
    d += K.sectorPath(f, SLOT * j, SLOT * (j + m), rIn, rOut); n += m; }
  return d;
}
/** Marks (rekhā): one radial stroke per point at the slot's mid-angle from r_in + 3·k to r_out − 3·k (on a band
    narrower than 12·k, mid-MORPH, a quarter of its width), stopping 1.5 px short of any pin on its ring (clearEnd);
    --text-1, 2 px in Graha and 1.5 px in Field (the width follows the morph; T1-05), each over its point cell
    (.kx-pf, its slot across the band: runs of points read as mass). Incoming rings fade with their band's width
    (smoothstep, no threshold). Under rekha-bindu an empty slot shows a 2 px --text-3 dot (none where a pin stands over
    it: the pin says it). A focus cross-fade on one band composes per slot: a slot both grahas mark keeps its stroke and
    cell whole, only the slots that differ fade. During Śodhana the strokes (raw points, never reduced) turn
    --chart-line on the numerals' clock and their cells recede to half, so the reduced numbers lead. During the Stamp
    the target's rows appear as they are stamped (the contributor's column washed: one ink for every point; its cells
    come in with its drop), and under rekha-bindu a stamped row's empty slots show their dots as it lands. */
function marksLayer(S, f, k, v, bd, ringAlpha, who, pins) {
  const p = v.p; const width = lerp(2, 1.5, p); const hw = markHw(p); const style = p > 0 && p < 1 ? `stroke-width:${r3(width)}` : '';
  const dim = v.shod ? shodAlphas(v.shod).dim : 0; const gCls = p < 0.5 ? ' g' : '';
  const sty1 = style ? ` style="${style}"` : '';
  const PF = []; // [band, alpha, slots]
  const pfAdd = (b, a, j) => { if (a <= 0.001) return; const key = r3(a); let e = PF.find((x) => x[0] === b && x[1] === key); if (!e) PF.push((e = [b, key, []])); e[2].push(j); };
  const dotHtml = (q) => `<circle class="rk-d" cx="${r3(q[0])}" cy="${r3(q[1])}" r="1"/>`;
  const dotFree = (bp, q) => !bp.some((pn) => pn.amt > 0.001 && polyDist(q, q, pn.P) < 1 + pn.ow + R0.pinClear);
  // a stroke at opacity o from r0 to r1, cleared of the band's pins; one a pin leaves under MARK_MIN fades out under
  // it (the pin is the slot's mark there) and, once gone at rest, is recorded on that pin (T-COUNT, T-EQ count it)
  const put = (b, s, o, lon, r0, r1, bp, cls, attrs, rec) => { const e = bp.length ? clearEnd(f, lon, r0, r1, hw, bp) : { end: r1, gone: 0, by: null };
    if (e.gone >= 0.999) { if (rec) e.by.covers.push(rec); return !!rec; }
    mkPut(S, b.i, s, o * (1 - e.gone), lineHtml(S, f.pt(lon, r0), f.pt(lon, e.end), cls, attrs)); return false; };
  for (const b of bd) {
    const w = b.rOut - b.rIn; if (w <= 0.25) continue; const ra = ringAlpha(b); const gs = who(b).filter(([g, wa]) => ra * wa * rvA(g) > 0.001); if (!gs.length) continue;
    const inset = Math.min(k * R0.inset, w * 0.25); const a = b.rIn + inset, z = b.rOut - inset; const bp = pins.filter((pn) => pn.b === b);
    if (gs.length > 1) {
      // focus cross-fade on one band, per slot: a stroke (and its cell) at the summed weight of the grahas that mark it
      for (let kk = 0; kk < NS; kk++) for (let s = 0; s < 12; s++) { const lord = ORDER[kk]; const lon = 30 * s + SLOT * (kk + 0.5);
        let wp = 0, we = 0, wo = 0, top = null, tw0 = -1, topO = null; for (const [g, wa] of gs) { const x = wa * rvA(g); const v0 = AV.prastara[g][lord][s];
          if (v0 === 1) { wp += x; if (wa > tw0) { tw0 = wa; top = g; } } else if (v0 === null) { wo += x; topO = topO || g; } else we += x; }
        if (wp * ra > 0.001) { pfAdd(b, ra * wp * (1 - 0.5 * dim), 8 * s + kk);
          put(b, s, ra * wp, lon, a, z, bp, `rk${gCls}`, ` data-id="${top}" data-g="${top}" data-c="${lord}" data-s="${s}" data-lon="${r3(lon)}" data-fr="sky"${sty1}`, null); }
        if (wo * ra > 0.001) put(b, s, ra * wo, lon, a, z, bp, `rk-o${gCls}`, ` data-g="${topO}" data-c="${lord}" data-s="${s}" data-lon="${r3(lon)}" data-fr="sky" data-open="1"${sty1}`, null);
        if (GLYPH === 'rekha-bindu' && we * ra > 0.001) { const q = f.pt(lon, (b.rIn + b.rOut) / 2); if (dotFree(bp, q)) mkPut(S, b.i, s, ra * we, dotHtml(q)); } }
      continue;
    }
    const [g, wa] = gs[0]; const alpha = ra * wa; const A = alpha * rvA(g);
    const pr = AV.prastara[g]; let n = 0, no = 0, nc = 0; const shod = v.shod && g === v.shod.tg ? dim : 0;
    const plan = v.stamp && g === v.stamp.tg ? stampPlan(v.stamp) : null; const k0 = k * R0.patOut + 2;
    const cls = `rk${gCls}${shod >= 0.999 ? ' sh' : ''}`; const whole = alpha >= 1 && !plan; // a ring drawn whole: its covers are recorded
    const mx = shod > 0.001 && shod < 0.999 ? mixCss('--chart-line', '--text-1', shod) : '';
    const sty = [style, mx].filter(Boolean).join(';'); const sa_ = sty ? ` style="${sty}"` : '';
    for (let kk = 0; kk < NS; kk++) {
      const lord = ORDER[kk]; const draws = plan ? plan[kk] : [{ d: 1, a: 1, cur: 0 }];
      for (const dr of draws) { if (dr.a <= 0.001) continue; const o = A * dr.a;
        const r0 = dr.d >= 1 ? a : lerp(k0, a, dr.d), r1 = dr.d >= 1 ? z : lerp(k0 + 4, z, dr.d);
        for (let s = 0; s < 12; s++) {
          const lon = 30 * s + SLOT * (kk + 0.5);
          const bq = dr.d >= 1 ? bp : [];      // a dropping stroke is never cut (no pin is drawn during the Stamp)
          if (pr[lord][s] === 1) { pfAdd(b, o * (dr.d >= 1 ? 1 : smooth(dr.d)) * (1 - 0.5 * shod), 8 * s + kk);
            if (put(b, s, o, lon, r0, r1, bq, cls, ` data-id="${g}" data-g="${g}" data-c="${lord}" data-s="${s}" data-lon="${r3(lon)}" data-fr="sky"${sa_}`, whole ? { g, c: lord, s, open: false } : null)) nc++; n++; }
          // an open cell (the Lagna's kakṣyā, birth time unknown): a dotted --caution stroke, "may hold a point"
          else if (pr[lord][s] === null) { if (put(b, s, o, lon, r0, r1, bq, `rk-o${gCls}`, ` data-g="${g}" data-c="${lord}" data-s="${s}" data-lon="${r3(lon)}" data-fr="sky" data-open="1"${sty1}`, whole ? { g, c: lord, s, open: true } : null)) nc++; no++; }
          else if (GLYPH === 'rekha-bindu') { const da = plan ? labA(dr.d) : 1; const q = f.pt(lon, (b.rIn + b.rOut) / 2); if (da > 0.001 && dotFree(bp, q)) mkPut(S, b.i, s, o * da, dotHtml(q)); }
        } }
    }
    // a ring's marks: its strokes and the slots a pin stands over as their mark (counted as drawn: the pin is the mark)
    if (whole) { S.count(`marks:${g}`, n); S.count(`slots:${g}`, 12 * NS); S.kx.marks[g] = n; S.kx.covered[g] = nc; if (!TK) { S.count(`open:${g}`, no); S.kx.open[g] = no; } }
  }
  for (const [b, o, idx] of PF) { const d = pfPath(f, idx, b.rIn, b.rOut); if (!d) continue; const on = +o < 0.999; if (on) S.add('pf', `<g opacity="${o}">`); S.fill('pf', d, 'kx-pf', ` data-ring="${b.g}"`); if (on) S.add('pf', '</g>'); }
}

/* ---------------------------------------------------------------------------------------------
   The loupe (hub): a fan of 30°·M toward the loupe's sign; 8 slots, the slot lords on one radius (11 px inside the rim), marks
   48–92 (Graha one band; Field 7 sub-bands), the transits inside it, the lane the target transits washed and its
   lord set 600 --text-1, and the readout `Le · SAV 25` / `Ju 5` / `loupe × 3`.
   SHIFT: the fan rotates along its arc (--dur-shift). The fan itself (frame, slot shading, ticks, slot lords) is the
   same for every sign and stays; the content is the sign under the axis (loupeView), fading at its edges.
   --------------------------------------------------------------------------------------------- */
function loupe(S, f, g, v, TR, consEnd, LPv, HA, blendOn, mix, fi) {
  // the fan only where its mark band is a band (LOUPE_BAND): on a smaller field (the 1280 card, a short window) the
  // readout stays alone at the centre: a fan whose sub-bands are under 3 px cannot carry a stroke and a pin
  const LR = lpR(g.k); const fA = fanAlpha(g.k, v.p); const fan = fA > 0.001; S.kx.LR = fan ? LR : null; const A = HA.loupe; const tg = v.tg;
  const ax = LPv.ax; const s = LPv.s; const ca = LPv.ca, ra = LPv.ra * HA.rest; const p = v.p;
  const L = loupeFrame(f, ax, s, LR.mag); const lo = 30 * s, hi = lo + 30;
  const LY = ['back', 'fill', 'line', 'ink', 'text', 'top']; for (const ly of LY) opG(S, ly, A);
  if (fan) { S.frames.loupe = L; for (const ly of LY) opG(S, ly, fA);
  S.sector('back', L, lo, hi, LR.in, LR.out, 'lp-bg');
  const sb = (blendOn ? subBandsMix(p, mix, LR) : subBands(p, fi, LR)).filter((b) => b.rOut - b.rIn > 0.25);
  const bandA = (b) => { if (p >= 1) return 1; const sw = smooth((b.rOut - b.rIn) / b.sub); if (!blendOn) return b.i === fi ? 1 : sw; const w = v.W[b.g] || 0; return w + (1 - w) * sw; };
  const gsOf = (b) => (!blendOn && b.i === fi ? mix : [[b.g, 1]]);
  if (p > 0) for (const [gg, w] of mix) { const b = sb.find((x) => x.i === tIdx(gg)); const a = p * w; if (b && a > 0.001) { opG(S, 'fill', a); S.sector('fill', L, lo, hi, b.rIn, b.rOut, 'kx-wash'); opE(S, 'fill', a); } }
  // slot boundaries: 4 px ticks at the band's edges, as on the rings (a full divider reads as a mark); no zebra: the
  // ticks part the slots, and the field's alternate fill means "alternate sign"
  { const segs = [], lons = []; for (let kk = 1; kk < NS; kk++) { const lon = lo + SLOT * kk;
      for (const [a, z] of [[LR.markIn, LR.markIn + 4], [LR.markOut - 4, LR.markOut]]) { const p0 = L.pt(lon, a), p1 = L.pt(lon, z); segs.push([p0[0], p0[1], p1[0], p1[1]]); lons.push(lon); } }
    const kk0 = multi(S, 'line', segs, 'kx-tk', ' data-ring="loupe"'); S.kx.ticks.push({ k: kk0, lons, fr: 'loupe' }); }
  // the mark band's edges (closed in both modes, as the field's ring stack) and, in Field, the sub-bands between
  const edges = [{ r: LR.markIn, a: 1 }, { r: LR.markOut, a: 1 }]; for (const b of sb) { const ea = bandA(b);
    for (const r of [b.rIn, b.rOut]) { const e = edges.find((x) => Math.abs(x.r - r) < 0.01); if (e) e.a = Math.max(e.a, ea); else edges.push({ r, a: ea }); } }
  for (const e of edges) { if (e.a <= 0.001) continue; opG(S, 'line', e.a); S.arc('line', L, lo, hi, e.r, 'fu'); opE(S, 'line', e.a); }
  // the sign's content: transit slots, the hovered slot, marks per sub-band (--text-1: the loupe is the sign in
  // focus; 2 px Graha, 1.5 px Field), each transit in this sign as a pin sized to its sub-band; strokes stop 1.5 px
  // short of a pin (in a 6 px Field sub-band a stroke under a pin can vanish: the solid pin is the point)
  if (ra > 0.001 && v.hover && v.hover.k !== undefined && v.hover.s === s) { opG(S, 'fill', ra); S.sector('fill', L, lo + SLOT * v.hover.k, lo + SLOT * (v.hover.k + 1), LR.markIn, LR.markOut, 'kx-hov'); opE(S, 'fill', ra); }
  const lpins = [];
  for (const b of sb) { const w = b.rOut - b.rIn; const al = bandA(b); if (al <= 0.001) continue;
    for (const [gg, w0] of gsOf(b)) { const tr = TR[gg]; const a = al * w0 * ra; if (!tr || tr.sign !== s || a <= 0.001) continue;
      const h = Math.max(3, Math.min(PIN.lp.h, w - 1.5)); const sz = { h, w: (h * PIN.lp.w) / PIN.lp.h }; const P = triPts(L, tr.lon, b.rOut - Math.min(1, (w - h) / 2), sz);
      const on = tr.point === 1; lpins.push({ b, gg, P, box: pinBox(P), kind: on ? 'on' : tr.point === null ? 'unk' : 'off', ow: on ? 0 : h < 6 ? 0.5 : 0.75, a, amt: a, tr }); } }
  for (const b of sb) { const w = b.rOut - b.rIn; const al = bandA(b); if (al <= 0.001) continue;
    const inset = Math.min(p < 0.5 ? 2 : 1, w * 0.2); const hw = p < 0.5 ? 1 : 0.75; const bp = lpins.filter((pn) => pn.b === b || Math.abs(pn.b.rOut - b.rIn) < 0.5 || Math.abs(pn.b.rIn - b.rOut) < 0.5);
    for (const [gg, w0] of gsOf(b)) { const ga = al * w0 * ca * rvA(gg); if (ga <= 0.001) continue; const pr = AV.prastara[gg];
      // A1 point cells, as on the rings: each run of point slots one --text-1 wash across the sub-band
      { let d = ''; for (let kk = 0; kk < NS;) { if (pr[ORDER[kk]][s] !== 1) { kk++; continue; } let m = 1; while (kk + m < NS && pr[ORDER[kk + m]][s] === 1) m++;
          d += K.sectorPath(L, lo + SLOT * kk, lo + SLOT * (kk + m), b.rIn, b.rOut); kk += m; }
        if (d) { opG(S, 'fill', ga); S.fill('fill', d, 'kx-pf', ` data-ring="${gg}" data-loupe="1"`); opE(S, 'fill', ga); } }
      opG(S, 'ink', ga);
      for (let kk = 0; kk < NS; kk++) { const lon = lo + SLOT * (kk + 0.5);
        if (pr[ORDER[kk]][s] === 1 || pr[ORDER[kk]][s] === null) { const [r0, r1] = bp.length ? clearSpan(L, lon, b.rIn + inset, b.rOut - inset, hw, bp) : [b.rIn + inset, b.rOut - inset]; if (r1 - r0 < 1) continue;
          if (pr[ORDER[kk]][s] === null) S.line('ink', L.pt(lon, r0), L.pt(lon, r1), `rk-o${p < 0.5 ? ' g' : ''}`, ` data-g="${gg}" data-c="${ORDER[kk]}" data-s="${s}" data-lon="${r3(lon)}" data-fr="loupe" data-loupe="1" data-open="1"`);
          else S.line('ink', L.pt(lon, r0), L.pt(lon, r1), `rk lp${p < 0.5 ? ' g' : ''}`, ` data-id="${gg}" data-g="${gg}" data-c="${ORDER[kk]}" data-s="${s}" data-lon="${r3(lon)}" data-fr="loupe" data-loupe="1"`); }
        else if (GLYPH === 'rekha-bindu') { const q = L.pt(lon, (b.rIn + b.rOut) / 2); const rr = w >= 6 ? 1.5 : 1; if (!bp.some((pn) => polyDist(q, q, pn.P) < rr + pn.ow + R0.pinClear)) S.add('ink', `<circle class="rk-d" cx="${r3(q[0])}" cy="${r3(q[1])}" r="${rr}"/>`); } }
      opE(S, 'ink', ga); } }
  for (const pn of lpins) { opG(S, 'top', pn.a); drawPin(S, pn.P, pn.kind, ` data-lon="${r3(pn.tr.lon)}" data-fr="loupe" data-loupe="1" data-g="${pn.gg}"`, pn.ow); S.ink.push(pinBox(pn.P)); opE(S, 'top', pn.a); if (pn.a >= 0.999) S.count('loupeTriangles'); }
  S.kx.lpins = lpins;
  for (const b of sb) { const al = bandA(b); if (al <= 0.001) continue; for (const [gg, w] of gsOf(b)) { const tr = TR[gg]; const a = al * w * ra; if (!tr || tr.sign !== s || a <= 0.001) continue;
    opG(S, 'line', a); slotEdges(S, L, lo + SLOT * tr.index, b.rIn, b.rOut, ' data-loupe="1"', lpins.filter((pn) => pn.b === b).map((pn) => grow(pn.box, R0.pinClear)), 'line'); opE(S, 'line', a); } }
  // the slot lords on one radius (the Lagna's kakṣyā in --lagna); the lane the target transits in 600 --text-1,
  // cross-fading with the sign's content and with the focus
  const laneA = Array(NS).fill(0); for (const [gg, w] of mix) { const tr = TR[gg]; if (tr && tr.sign === s) laneA[tr.index] = Math.min(1, laneA[tr.index] + w * ra); }
  for (let kk = 0; kk < NS; kk++) { const lord = ORDER[kk]; const pt = L.pt(lo + SLOT * (kk + 0.5), LR.lab); const on = laneA[kk];
    const title = `Kakṣyā ${kk + 1} of ${SIGNS[s].iast}: ${GR[lord].iast}, ${K.fmt.span(NS, kk, { inSign: true })} of the sign${lord === 'As' && !TK ? ' (open: the birth time is unknown, so whether the Lagna gives a point here is undetermined)' : ''}`;
    const lang = LB.hi ? LB.lang : undefined; const lcls = `lp-t${lord === 'As' ? ` lgk${TK ? '' : ' cau'}` : ''}`;
    // the lane's two weights cross-fade as one label's two values (§1.6: out in the first half, in in the second),
    // so the two never show at once
    const aOff = on <= 0.001 ? 1 : labA(1 - on), aOn = on >= 0.999 ? 1 : labA(on);
    if (aOff > 0.001) { opG(S, 'text', aOff); S.text('text', pt[0], pt[1], [[LB.graha(lord), LORD_FONT(lord)]], lcls, { anchor: 'middle', vc: true, lang, title, data: { lord, s } }); opE(S, 'text', aOff); }
    if (aOn > 0.001) { opG(S, 'text', aOn); S.text('text', pt[0], pt[1], [[LB.graha(lord), R600]], `${lcls} on`, { anchor: 'middle', vc: true, lang, title: `${title} (${nm(tg)} transits it)`, data: { lord, s } }); opE(S, 'text', aOn); } }
  // frame: two arcs and two radial edges (1 px --chart-frame)
  for (const r of [LR.in, LR.out]) S.arc('line', L, lo, hi, r, 'fr');
  for (const e of [lo, hi]) S.line('line', L.pt(e, LR.in), L.pt(e, LR.out), 'fr', ` data-lon="${e}" data-fr="loupe"`);
  // construction lines (dash 2/2 --chart-line), a detail callout: from the fan's rim toward the content sign's edges,
  // ending 3 px inside the spokes' inner end (130·k): each leaves the rim at the fan's corner, or at the tangent
  // point when the corner is farther round (γ = acos(r_fan / r_end) from the edge), so it never passes back over the
  // fan. A construction line yields to the Lagna: it is broken 3.5 px either side of the Lagna radial. They fade with
  // the sign's content.
  if (ra > 0.001) { opG(S, 'line', ra); const gam = Math.acos(Math.min(1, LR.out / consEnd)) / RAD;
    const ends = [lo, hi].map((e) => { const tT = f.theta(e); const d = sdiff(L.theta(e), tT); const tS = (tT + Math.sign(d) * Math.min(Math.abs(d), gam)) * RAD;
      return [[g.cx + LR.out * Math.cos(tS), g.cy + LR.out * Math.sin(tS)], f.pt(e, consEnd)]; });
    for (const [a, z] of ends) for (const [a1, z1] of awayFromLagna(f, g, a, z)) { const kk = S.line('line', a1, z1, 'cons'); S.kx.cons = (S.kx.cons || []).concat([[a1, z1, kk]]); }
    opE(S, 'line', ra); }
  for (const ly of LY) opE(S, ly, fA); } // fan
  // readout at the centre, inside the fan's inner arc: `Le · SAV 25` over `Ju 5` (Field: the ring the keyboard or a
  // hover in the grid reveals; Graha: a graha revealed from the grid is added, `Ju 5 · Ma 6`), and the fan's caption
  if (ra > 0.001) {
    const lg = s === LAGNA_SIGN; const rv = v.rv && v.rv.kind === 'graha' && SEVEN.includes(v.rv.id) ? v.rv.id : null;
    const ringF = p >= 0.5 ? (rv || (v.kbd && v.cur.i !== null ? RINGS[v.cur.i] : null)) : null;
    opG(S, 'text', ra); const Y = LR.split ? RO_Y.two : RO_Y.one; const roT = `${SIGNS[s].iast}${lg ? ' (Lagna)' : ''}: Sarvāṣṭakavarga ${rngW(SV(s))}`;
    if (!LR.split) lineText(S, 'text', g.cx, g.cy + Y[0], [[S_(s), RO_F, lg ? 'lg' : ''], [' · SAV ', R400, 'u'], [rngT(SV(s)), RO_F]], 'kx-ro', { anchor: 'middle', vc: true, title: roT, data: { loupe: s } });
    else { lineText(S, 'text', g.cx, g.cy + Y[0], [[S_(s), RO_F, lg ? 'lg' : '']], 'kx-ro', { anchor: 'middle', vc: true, title: roT, data: { loupe: s } });
      S.text('text', g.cx, g.cy + Y[1], [['SAV ', R400, 'u'], [rngT(SV(s)), RO_F]], 'kx-ro', { anchor: 'middle', vc: true, title: roT }); }
    const yG = Y[Y.length - 2]; const rows = ringF ? [[ringF, 1]] : mix;
    for (const [gg, w] of rows) { const a = ringF ? 1 : labA(w); if (a <= 0.001) continue; opG(S, 'text', a);
      // a graha revealed from the grid is added beside the ring's own when the line still fits inside the fan
      let extra = rv && rv !== gg && p < 0.5 ? [[' · ', R400], ...roGraha(rv, s, R500, 'r')] : [];
      const runs = roGraha(gg, s); if (extra.length && roLayout().fit([[roLayout().w([...runs, ...extra]), yG, 10]]) > LR.in) extra = [];
      lineText(S, 'text', g.cx, g.cy + yG, [...runs, ...extra], 'kx-ro2', { anchor: 'middle', vc: true, title: `${GR[gg].en}’s bhinnāṣṭakavarga in ${SIGNS[s].iast}: ${rngW(BV(gg, s))} of 8${extra.length ? `; ${GR[rv].en}’s: ${rngW(BV(rv, s))}` : ''}`, data: { ro: gg } });
      opE(S, 'text', a); }
    opE(S, 'text', ra);
  }
  if (fan) opG(S, 'text', fA);
  if (fan) S.text('text', g.cx, g.cy + (LR.split ? RO_Y.two : RO_Y.one).slice(-1)[0], [['loupe × ', R400], [String(LR.mag), R400]], 'lp-x', { anchor: 'middle', vc: true, role: 'caption', title: `The loupe: the sign under its axis magnified ${LR.mag} times (30° of sky drawn as ${30 * LR.mag}°)${LR.mag > 3 ? `; × 3 would set the slot lords ${r3(LR.chord3)} px apart on their radius, under the ${r3(LR.need)} px two labels need` : ''}` });
  if (fan) opE(S, 'text', fA);
  for (const ly of LY) opE(S, ly, A);
  if (fan) { S.count('loupe'); S.kx.loupe = { s, L, sF: s }; }
}
/** A construction segment [a, z] without the part within 3.5 px of the Lagna radial (126·k → rim): 0, 1 or 2 pieces.
    The signed distance to the radial's line is affine along the segment, so the cut is one interval. */
function awayFromLagna(f, g, a, z) {
  if (!TK) return [[a, z]];
  const G = radii(g.k, g.F / 2); const t = f.theta(LAGNA_LON) * RAD; const ux = Math.cos(t), uy = Math.sin(t); const C = 3.5;
  const sd = (q) => (q[0] - f.cx) * uy - (q[1] - f.cy) * ux; const pr = (q) => (q[0] - f.cx) * ux + (q[1] - f.cy) * uy;
  const da = sd(a), dz = sd(z); const at = (u) => lerpP(a, z, u);
  let u0, u1; if (Math.abs(dz - da) < 1e-9) { if (Math.abs(da) >= C) return [[a, z]]; u0 = 0; u1 = 1; }
  else { const x = (-C - da) / (dz - da), y = (C - da) / (dz - da); u0 = clamp01(Math.min(x, y)); u1 = clamp01(Math.max(x, y)); }
  if (u1 - u0 < 1e-9) return [[a, z]];
  // only where the segment is alongside the radial (projection past its inner end, minus the clearance)
  if (Math.max(pr(at(u0)), pr(at(u1))) < G.lagnaIn - C) return [[a, z]];
  const out = []; if (u0 > 1e-6 && Math.hypot(...[0, 1].map((i) => at(u0)[i] - a[i])) >= 1) out.push([a, at(u0)]);
  if (u1 < 1 - 1e-6 && Math.hypot(...[0, 1].map((i) => z[i] - at(u1)[i])) >= 1) out.push([at(u1), z]);
  return out;
}

/* ---------------------------------------------------------------------------------------------
   Stamp (DERIVE, AV3): for the target, the 8 contributors in kakṣyā order; each one's offset pattern (houses from
   its natal sign that give a point) appears as a 12-cell ring at the hub edge with house 1 on Meṣa, rotates (MORPH,
   --dur-morph, the shorter way) until house 1 sits on the contributor's natal sign, then its points drop (DERIVE,
   --dur-explain) into slot k of every sign; the count accumulates to the BAV total. Point houses are washed with
   --text-1 numerals (empty houses bare, --text-3), so the dropping marks stay the strongest ink; the column just
   stamped is washed and its prastāra row revealed.
   --------------------------------------------------------------------------------------------- */
function stampRot(cc) { const t = 30 * KX.natalSigns[cc]; return t > 180 ? t - 360 : t; }
/** The Stamp's column washes: the current contributor's column comes in with its drop; the previous one's goes out on
    the hand-over's clock; both go out when the Stamp ends. */
function stampWashes(S, f, v, bd, HA) {
  const sp = v.stamp; const b = bd[tIdx(sp.tg)]; if (!b || b.rOut - b.rIn <= 0.25) return; const X = HA.stamp;
  const col = (kk, a) => { if (kk < 0 || a <= 0.001) return; opG(S, 'fill', a); for (let s = 0; s < 12; s++) S.sector('fill', f, 30 * s + SLOT * kk, 30 * s + SLOT * (kk + 1), b.rIn, b.rOut, 'kx-wash', ` data-col="${kk}"`); opE(S, 'fill', a); };
  if (sp.step > 0) col(sp.step - 1, sp.qd * X);
  if (sp.step > 1 && sp.prev === 'pat') col(sp.step - 2, (1 - sp.o) * X);
}
/** The Stamp's hub. A step hands over in sequence, each phase on its own verb's clock: the previous contributor's
    pattern and readout fade out in place (REVEAL_OUT 80 ms), the new pattern fades in with house 1 on Meṣa
    (REVEAL_IN 120 ms), turns to the contributor's natal sign (MORPH 480 ms) and drops (DERIVE 480 ms); its Σ
    cross-fades to the new count with the drop. ⇧D runs the same phases backwards. */
/** The Stamp's offset ring (px): 100·k–122·k, but never thinner than its house numerals need at any angle (the
    pattern turns): the widest numeral's em box (1.211 × 10 px) across its diagonal, 0.5 px clear each side; below
    F = 520 the ring grows inward (1280: 18.8 px against 15.8). */
let PAT_NEED = null;
function patR(k) {
  if (PAT_NEED === null) { let w = 0; for (let h = 1; h <= 12; h++) w = Math.max(w, J.tw(String(h), R600)); PAT_NEED = 2 * Math.hypot(w / 2, (1.211 * 10) / 2) + 1; }
  const rOut = k * R0.patOut; return { rIn: Math.min(k * R0.patIn, rOut - PAT_NEED), rOut };
}
function stampHub(S, f, g, v, HA) {
  const k = g.k; const sp = v.stamp; const tg = sp.tg; const step = sp.step; const X = HA.stamp;
  const placed = (j) => KX.stamp[tg][ORDER[j]].length;
  const runTo = (n) => { let r = 0; for (let j = 0; j < n; j++) r += placed(j); return r; };
  const total = bavTotal(tg);
  const { rIn, rOut } = patR(k); const rm = (rIn + rOut) / 2;
  for (const ly of ['fill', 'line', 'text']) opG(S, ly, X);
  const pattern = (cc, rot, a, live) => { if (a <= 0.001) return; const offs = new Set(KX.offsets[tg][cc]);
    opG(S, 'fill', a); opG(S, 'text', a); opG(S, 'line', a);
    const cellTexts = [];
    for (let h = 1; h <= 12; h++) { const lo = 30 * (h - 1) + rot; const on = offs.has(h);
      if (on) S.sector('fill', f, lo, lo + 30, rIn, rOut, 'pat pt', ` data-h="${h}" data-on="1"`); if (live) S.kx.pat.push({ h, lo, on });
      const pt = f.pt(lo + 15, rm); cellTexts.push(S.text('text', pt[0], pt[1], [[String(h), on ? R600 : R400]], `pat-t${on ? ' pt' : ''}`, { anchor: 'middle', vc: true, title: `House ${h} from ${GR[cc].iast}${on ? ': a point' : ''}`, data: { h, on: on ? 1 : 0 } })); }
    const avoid = cellTexts.map((t) => grow(t.box, 1));
    for (let h = 0; h < 12; h++) S.broken('line', f.pt(30 * h + rot, rIn), f.pt(30 * h + rot, rOut), avoid, 'fu');
    S.circle('line', g.cx, g.cy, rIn, 'fu'); S.circle('line', g.cx, g.cy, rOut, 'fu');
    opE(S, 'fill', a); opE(S, 'text', a); opE(S, 'line', a); };
  const readout = (n, a, qd) => { if (a <= 0.001) return; opG(S, 'text', a);
    if (n === 0) {
      lineText(S, 'text', g.cx, g.cy - 7, [['Stamp', '600 11px Inter'], [' · ', R400, 'u'], [G_(tg), '600 11px Inter']], 'kx-ro', { anchor: 'middle', vc: true });
      S.text('text', g.cx, g.cy + 8, [['D', R600, 'k'], [' next contributor', R400]], 'kx-ro2', { anchor: 'middle', vc: true });
    } else { const cc = ORDER[n - 1]; const natal = KX.natalSigns[cc];
      lineText(S, 'text', g.cx, g.cy - 7, [[G_(cc), '600 11px Inter', cc === 'As' ? 'lg' : ''], [' from ', R400, 'u'], [S_(natal), '600 11px Inter', natal === LAGNA_SIGN ? 'lg' : '']], 'kx-ro',
        { anchor: 'middle', vc: true, title: `${GR[cc].iast} in ${SIGNS[natal].iast}: houses ${KX.offsets[tg][cc].join(', ')} from it give ${nm(tg)} a point` });
      // the running count changes value with the drop: it cross-fades (out, then in) on the drop's clock
      const sums = [[runTo(n - 1), labA(1 - qd)], [runTo(n), labA(qd)]];
      for (const [run, b] of sums) { if (b <= 0.001) continue; const done = run === total && n === NS; opG(S, 'text', b);
        // unknown time, all seven stamped: the Lagna's points are counted (AV3) but their places are open
        const tail = done ? [[` = BAV ${total}`, R400]] : !TK && n === NST && run + lagnaPts(tg) === total ? [[' + ', R400], [String(lagnaPts(tg)), R600, 'cau'], [` open = ${total}`, R400]] : [[` of ${total}`, R400]];
        S.text('text', g.cx, g.cy + 8, [['Σ ', R400], [String(run), R600, 'k'], ...tail], 'kx-ro2', { anchor: 'middle', vc: true, title: !TK && n === NST ? `${run} points from the seven grahas; the Lagna gives ${lagnaPts(tg)} more, in signs the birth time would decide (open)` : undefined }); opE(S, 'text', b); } }
    opE(S, 'text', a); };
  if (step === 0) readout(0, 1, 1);
  else {
    if (sp.prev === 'pat') { const pc = ORDER[step - 2]; pattern(pc, stampRot(pc), 1 - sp.o, false); readout(step - 1, 1 - sp.o, 1); }
    else if (sp.prev === 'zero') readout(0, 1 - sp.o, 1);
    const cc = ORDER[step - 1];
    pattern(cc, stampRot(cc) * sp.qr, sp.i, true); readout(step, sp.i, sp.qd);
  }
  for (const ly of ['fill', 'line', 'text']) opE(S, ly, X);
  S.count('stampStep', step);
  S.kx.stampCheck = step > 0 && sp.qr >= 1 && sp.i >= 1 ? { cc: ORDER[step - 1], signs: KX.stamp[tg][ORDER[step - 1]] } : null;
}
/** Śodhana (DERIVE): the sign band's numerals and the track's bars show the target's BAV row at the step (raw →
    after trikoṇa → after ekādhipatya); the hub names the step, its sum and what that step did to this row (from the
    oracle's trace, TRC: the branch each trine or pair took, never the settings alone), cross-fading with them. On entry
    the loupe fades out before the readout fades in; on exit the readout fades out before the loupe fades in. */
const SH_T = (tg) => [['Śodhana', '600 11px Inter'], [' · ', R400, 'u'], [G_(tg), '600 11px Inter']];
const SH_S = (vw, sum) => [[SHOD_NAME[vw], R400], [' · Σ ', R400], [String(sum), R600, 'k']];
const SG = (s) => LB.sign(s);                         // the hub names signs as the sign band does
const SGI = (s) => SIGNS[s].iast;
const UNV = ['(unverified)', '600 10px Inter', 'cau']; // §1.9, in --caution as the rule line's [unverified]
const NODES_W = 'whether Rāhu and Ketu count as occupants is UNVERIFIED (strength §A5: PYJ counts them, a secondary source does not; PVR’s data does not discriminate)';
const zeros = (b) => b.filter((v) => v === 0).length;
/** A trine's branch in words: short (the hub) and long (titles, the announcement); BPHS ch. 67, strength §A4. */
const TRI_SHORT = (x) => ({ eq0: 'equal → all 0', zero: zeros(x.b) === 3 ? 'all 0, kept' : 'a 0, kept', z2keep: 'two 0s, kept', z2zero: 'two 0s → all 0' })[x.r];
function triLong(x) {
  const w = { sub: `least ${x.m} subtracted from each`, eq0: `all three equal (${x.b[0]}): each → 0`, zero: zeros(x.b) === 3 ? 'all three 0: no change' : 'one is 0: no change',
    z2keep: `two are 0: no change (two zeros: ${setLabel('twoZerosRule', 'noChange')})`, z2zero: `two are 0: the third → 0 (two zeros: ${setLabel('twoZerosRule', 'zeroThird')})` }[x.r];
  return `trine ${x.s.map(SGI).join(', ')} (${x.b.join(', ')}): ${w}${x.r === 'sub' || x.r === 'eq0' ? ` → ${x.a.join(', ')}` : ''}`;
}
/** A pair's branch: the empty sign (emp) against the occupied one, or both; BPHS ch. 68, strength §A5. The equal case
    with one sign occupied is a convention (BPHS does not state it): its line carries the rule line's convention mark. */
const EK_W = { zero: 'a 0', both: 'both occupied', none: 'neither occupied', noneEq: 'neither occupied, equal', less: 'the empty sign smaller', eq1: 'equal, one occupied', greater: 'the empty sign greater' };
function ekShort(x) {
  const [p, q] = x.s; const both = `${SG(p)} ${SG(q)}`;
  if (x.emp === null) return { zero: `${both} kept: a 0`, both: `${both} kept: both occupied`, none: `${both} → ${x.a[0]}: both empty`, noneEq: `${both} → 0: both empty, equal` }[x.r];
  const e = SG(x.s[x.emp]), be = x.b[x.emp], ae = x.a[x.emp];
  return { less: `${e} ${be} → 0: empty, smaller`, eq1: be === ae ? `${e} ${be} kept: equal, empty` : `${e} ${be} → ${ae}: equal, empty`, greater: `${e} ${be} → ${ae}: empty, greater` }[x.r];
}
function ekLong(x, i, bare) {
  const [p, q] = x.s; const occ = (s) => (TRC.occupants[s].length ? `occupied (${TRC.occupants[s].map(bodyEn).join(', ')})` : 'empty');
  let w;
  if (x.emp === null) w = { zero: 'one is 0: no change', both: 'both occupied: no change', none: `neither occupied, unequal: both take the smaller, ${x.a[0]}`, noneEq: 'neither occupied, equal: both → 0' }[x.r];
  else { const e = SGI(x.s[x.emp]), f = SGI(x.s[1 - x.emp]), ae = x.a[x.emp];
    w = { less: `${e} is empty and smaller than ${f}: ${e} → 0`,
      eq1: `equal, ${f} occupied: ${e} ${ae === x.b[x.emp] ? 'kept' : `→ ${ae}`} (convention: equal, one occupied = ${setLabel('equalOneOccupied', TRC.settings.equalOneOccupied)}; BPHS does not state this case)`,
      greater: `${e} is empty and greater than ${f}: ${e} ${TRC.settings.emptyGreaterRule === 'makeEqual' ? 'made equal' : `less ${f}’s ${x.b[1 - x.emp]}`}, ${ae} (empty sign greater = ${setLabel('emptyGreaterRule', TRC.settings.emptyGreaterRule)})` }[x.r]; }
  const nodes = x.nodes.length && !bare ? `; ${x.nodes.map((n) => `${GR[n].en} in ${SGI(nodeSign(n))}`).join(' and ')} count${x.nodes.length === 1 ? 's' : ''} as an occupant (${NODES_W}); without the nodes: ${SGI(p)} ${x.alt.a[0]}, ${SGI(q)} ${x.alt.a[1]} (${EK_W[x.alt.r]})` : '';
  return `${SGI(p)} and ${SGI(q)}, ${GR[PAIR_LORD[i]].en}’s signs (${x.b.join(', ')}): ${SGI(p)} ${occ(p)}, ${SGI(q)} ${occ(q)}; ${w}${nodes}`;
}
/** A hub string as runs that change script only at a space: under ?labels=hi a Devanagari sign or graha name and the
    Latin words beside it are set as separate <text>s, each in its own lang (segments()), never one sa-Deva text. */
function TS(t, f = R400) {
  if (!LB.hi || !DEV.test(t)) return [[t, f]];
  const out = []; for (const w of t.split(/(?= )/)) { const d = DEV.test(w); const l = out[out.length - 1]; if (l && l.d === d) l.t += w; else out.push({ t: w, d }); }
  return out.map((r) => [r.t, f]);
}
const changed = (x) => x.a.some((v, j) => v !== x.b[j]);
/** What step vw did to graha tg's row, as hub lines {runs, title, conv}: the forms in order of detail (the hub takes
    the first that fits; titles keep every pair's and trine's whole account). Step 1: one line for the trines whose
    least was subtracted, one per other trine. Step 2: a line per node whose counting as an occupant decided a pair
    (unverified, §1.9), then a line per pair the step changed or a convention or a node decided; fewer lines merge the
    node lines, then count the pairs of one branch. The compact forms close each list, for the small hubs (from HUB_F,
    a 1366 × 700 window): step 1 counts the trines reduced and kept; step 2 keeps the nodes' flag (unverified) and
    names the node without its sign, then what changed, sign and before → after, a convention's change in its chip
    (its condition in the title), then only counts the pairs changed, a convention's condition on a line of its own. */
const SH_FORMS = new Map();
function shodForms(tg, vw) {
  const key = `${tg}|${vw}`; if (SH_FORMS.has(key)) return SH_FORMS.get(key);
  const R = TRC.rows[tg]; const out = [];
  // a convention's line: its condition (after the colon) set in the chip
  const L = (t, title, conv) => { const runs = Array.isArray(t) ? t : TS(t); if (!conv) return { runs, title, conv: false }; const at = t.indexOf(': ') + 1;
    return { runs, head: TS(t.slice(0, at)), tail: TS(t.slice(at + 1)), title, conv: true }; };
  if (vw === 1) {
    const sub = R.tri.filter((x) => x.r === 'sub'); const other = R.tri.filter((x) => x.r !== 'sub');
    const subL = sub.length ? [L(`${sub.length} trine${sub.length === 1 ? '' : 's'}: least subtracted`, `Trikoṇa (BPHS ch. 67; strength §A4): ${sub.map(triLong).join('; ')}`)] : [];
    out.push([...subL, ...other.map((x) => L(`${x.s.map(SG).join(' ')}: ${TRI_SHORT(x)}`, `Trikoṇa (BPHS ch. 67; strength §A4): ${triLong(x)}`))]);
    const kinds = [...new Set(other.map((x) => x.r))];
    out.push([...subL, ...kinds.map((r) => { const xs = other.filter((x) => x.r === r); return L(xs.length === 1 ? `${xs[0].s.map(SG).join(' ')}: ${TRI_SHORT(xs[0])}` : `${xs.length} trines: ${TRI_SHORT(xs[0])}`, `Trikoṇa (BPHS ch. 67; strength §A4): ${xs.map(triLong).join('; ')}`); })]);
    // compact: the trines this step reduced and those it kept
    const nR = R.tri.filter(changed).length, nK = R.tri.length - nR; const triT = `Trikoṇa (BPHS ch. 67; strength §A4): ${R.tri.map((x) => triLong(x)).join('; ')}`;
    if (!nK || !nR) out.push([L(nR ? `${nR} trines reduced` : 'every trine kept', triT)]);
    else out.push([L(`${nR} trine${nR === 1 ? '' : 's'} reduced, ${nK} kept`, triT)], [L(`${nR} reduced, ${nK} kept`, triT)]);
  } else {
    const shown = R.ek.map((x, i) => ({ x, i })).filter(({ x }) => x.r !== 'zero' && (x.r !== 'both' || x.nodes.length));
    const nodes = [...new Set(shown.flatMap(({ x }) => x.nodes))].sort();
    const pairT = ({ x, i }) => `Ekādhipatya (BPHS ch. 68; strength §A5): ${ekLong(x, i)}`;
    const pairs = shown.map((o) => L(ekShort(o.x), `${o.x.r === 'eq1' ? 'Convention. ' : ''}${pairT(o)}`, o.x.r === 'eq1'));
    const nodeT = (ns) => `Unverified. ${ns.map((n) => `${GR[n].en} in ${SGI(nodeSign(n))}`).join(' and ')} count${ns.length === 1 ? 's' : ''} as an occupant (occupants = ${setLabel('occupants', TRC.settings.occupants)}): ${NODES_W}. Counted, ${shown.filter(({ x }) => x.nodes.some((n) => ns.includes(n))).map(({ x, i }) => `${ekLong(x, i, true)}; without the nodes ${SGI(x.s[0])} ${x.alt.a[0]}, ${SGI(x.s[1])} ${x.alt.a[1]} (${EK_W[x.alt.r]})`).join('; ')}`;
    const each = nodes.map((n) => L([...TS(`${LB.graha(n)} in ${SG(nodeSign(n))} counts `), UNV], nodeT([n])));
    const merged = nodes.length ? [L([['nodes count ', R400], UNV], nodeT(nodes))] : [];
    if (!shown.length) out.push([L('every pair kept', `Ekādhipatya (BPHS ch. 68; strength §A5): no pair changed: ${R.ek.map((x, i) => ekLong(x, i)).join('; ')}`)]);
    else {
      out.push([...each, ...pairs]); if (nodes.length > 1) out.push([...merged, ...pairs]);
      const KN = { both: 'both occupied, kept', none: 'both empty → smaller', noneEq: 'both empty, equal → 0', less: 'empty, smaller → 0', eq1: TRC.settings.equalOneOccupied === 'emptyToZero' ? 'equal, empty → 0' : 'equal, empty kept', greater: TRC.settings.emptyGreaterRule === 'makeEqual' ? 'empty, greater → equal' : 'empty, greater → less' };
      const kinds = [...new Set(shown.map(({ x }) => x.r))];
      if (kinds.length < shown.length) out.push([...merged, ...kinds.map((r) => { const os = shown.filter(({ x }) => x.r === r);
        return os.length === 1 ? L(ekShort(os[0].x), `${r === 'eq1' ? 'Convention. ' : ''}${pairT(os[0])}`, r === 'eq1') : L(`${os.length} pairs: ${KN[r]}`, `${r === 'eq1' ? 'Convention. ' : ''}Ekādhipatya (BPHS ch. 68; strength §A5): ${os.map(({ x, i }) => ekLong(x, i)).join('; ')}`, r === 'eq1'); })]);
      // compact: the nodes' flag (one node named; two merged; then shortest), what changed as sign before → after
      // (a convention's change last, in the chip), then the number of pairs changed (a convention's condition on its
      // own line, in the chip); every line's title is the step's whole account
      const conv = shown.filter(({ x }) => x.r === 'eq1'); const ekT = `${conv.length ? 'Convention. ' : ''}Ekādhipatya (BPHS ch. 68; strength §A5): ${R.ek.map((x, i) => ekLong(x, i)).join('; ')}`;
      const nodeC = !nodes.length ? [] : nodes.length === 1 ? [L([...TS(`${LB.graha(nodes[0])} counts `), UNV], nodeT(nodes))] : merged;
      const nodeS = !nodes.length ? [] : [L(nodes.length === 1 ? [...TS(`${LB.graha(nodes[0])} `), UNV] : [['nodes ', R400], UNV], nodeT(nodes))];
      const item = (x) => { if (x.emp !== null) { const e = SG(x.s[x.emp]), be = x.b[x.emp], ae = x.a[x.emp]; return be === ae ? `${e} ${be} kept` : `${e} ${be} → ${ae}`; }
        if (x.r === 'noneEq') return `${SG(x.s[0])} ${SG(x.s[1])} → 0`; const j = x.a[0] !== x.b[0] ? 0 : 1; return `${SG(x.s[j])} ${x.b[j]} → ${x.a[j]}`; };
      const plain = shown.filter(({ x }) => x.r !== 'eq1' && changed(x)).map(({ x }) => item(x)); const cv = conv.map(({ x }) => item(x));
      const chg = !cv.length ? L(plain.join(' · ') || 'every pair kept', ekT)
        : { runs: TS([...plain, ...cv].join(' · ')), head: plain.length ? TS(`${plain.join(' · ')} ·`) : [], tail: TS(cv.join(' · ')), title: ekT, conv: true };
      const nC = shown.filter(({ x }) => changed(x)).length;
      const cnt = [L(nC ? `${nC} pair${nC === 1 ? '' : 's'} reduced` : 'every pair kept', ekT), ...(conv.length ? [L(`${conv.map(({ x }) => SG(x.s[x.emp])).join(' ')}: equal, empty`, ekT, true)] : [])];
      const seen = new Set(out.map((f) => JSON.stringify(f.map((ln) => ln.runs))));
      for (const f of [[...nodeC, ...pairs], [...nodeC, chg], [...nodeS, chg], [...nodeC, ...cnt], [...nodeS, ...cnt]]) { const k = JSON.stringify(f.map((ln) => ln.runs)); if (!seen.has(k)) { seen.add(k); out.push(f); } } }
  }
  SH_FORMS.set(key, out); return out;
}
/** The branch the step took for one numeral, for its title: its trine (step 1) or its pair (step 2); Karka and Siṃha
    are never reduced by ekādhipatya (one lord each). */
const NUM_WHY = new Map();
function numWhy(tg, vw, s) {
  if (!vw || !TRC) return ''; const key = `${tg}|${vw}|${s}`; let v = NUM_WHY.get(key); if (v !== undefined) return v; const R = TRC.rows[tg];
  if (vw === 1) v = `; ${triLong(R.tri.find((x) => x.s.includes(s)))} (BPHS ch. 67; strength §A4)`;
  else { const i = R.ek.findIndex((x) => x.s.includes(s));
    v = i < 0 ? `; ${SGI(s)} has one lord and is never reduced by ekādhipatya (BPHS ch. 68; strength §A5)` : `; ${R.ek[i].r === 'eq1' ? 'by convention, ' : ''}${ekLong(R.ek[i], i)} (BPHS ch. 68; strength §A5)`; }
  NUM_WHY.set(key, v); return v;
}
/** What step vw did, as spoken (the announcement and the spoken list read the hub's most detailed form). */
const plainLine = (ln) => ln.runs.map((r) => r[0]).join('') + (ln.conv ? ' (a convention)' : '');
const shodSaid = (tg, vw) => (vw > 0 && TRC ? `; ${shodForms(tg, vw)[0].map(plainLine).join('; ')}` : '');
/** The convention mark (the rule line's outlined chip, .tag.conv): a line a convention decided sets its condition in
    a 1 px --line-strong outline, CV_PAD inside it and CV_V beyond its em box (above and below: 14 px baselines leave
    ≥ 1.4 px to the next line's em box), a space after the line's head (a compact line may be the chip alone). */
const CV_PAD = 3, CV_V = 0.5;
const cvHead = (ln) => (ln.head.length ? lineW(ln.head) + SPACE() : 0);
const shLineW = (ln) => (ln.conv ? cvHead(ln) + 2 * CV_PAD + lineW(ln.tail) : lineW(ln.runs));
const shHalf = (ln) => (1.211 * 10) / 2 + (ln.conv ? CV_V + 0.5 : 0);   // the line's half height, a chip's stroke included
/** The readout's layout at scale k, one for every step and graha (no line moves between steps): `Śodhana · Su`
    (11 px) over the step and its sum (10 px), then n lines of what the step did (10 px), centred on the hub,
    baselines 14.5 and then 14 apart (each em box ≥ 1.5 px clear of the next); every line's em box inside the Lagna's
    start (126·k) by LBL_CLEAR, so the readout never breaks the Lagna. n is the one that lets the most rows keep their
    most detailed form (fewest lines on a tie); each row and step then takes its first form that fits. null where some
    row has no form that fits (under HUB_F no Śodhana is offered). */
const SH_LAY = new Map();
function shodLay(k) {
  if (SH_LAY.has(k)) return SH_LAY.get(k);
  const R = k * R0.hub - LBL_CLEAR - 0.5; const fitH = (w, y, h) => Math.hypot(w / 2, Math.abs(y) + h) <= R; const fit = (w, y, fs) => fitH(w, y, (1.211 * fs) / 2);
  const tW = Math.max(...SEVEN.map((gg) => lineW(SH_T(gg)))); let sW = 0;
  for (const gg of SEVEN) for (const vw of [0, 1, 2]) sW = Math.max(sW, lineW(SH_S(vw, SHOD[vw][gg].reduce((a, b) => a + b, 0))));
  let best = null;
  for (let n = 1; n <= 6; n++) {
    const ys = [-(14.5 + 14 * n) / 2]; ys.push(ys[0] + 14.5); for (let i = 1; i <= n; i++) ys.push(ys[1] + 14 * i);
    if (!fit(tW, ys[0], 11) || !fit(sW, ys[1], 10)) break;
    const pick = {}; let cost = 0;
    for (const gg of SEVEN) { pick[gg] = [null];
      for (const vw of [1, 2]) { const j = shodForms(gg, vw).findIndex((ls) => ls.length <= n && ls.every((ln, i) => fitH(shLineW(ln), ys[2 + i], shHalf(ln))));
        if (j < 0) { cost = Infinity; break; } pick[gg][vw] = j; cost += j; }
      if (cost === Infinity) break; }
    if (cost < (best ? best.cost : Infinity)) best = { ys, n, pick, cost };
    if (best && best.cost === 0) break; }
  SH_LAY.set(k, best); return best;
}
function shodHub(S, g, v, HA) {
  const sv = v.shod; const tg = sv.tg; const SA = HA.shod; const L = shodLay(g.k);
  if (!L) { K.util.err(`instrument ${ID}: the Śodhana readout and what each step did do not fit the hub at F = ${g.F}`); return; }
  const Y = L.ys;
  if (SA.num > 0.001) { opG(S, 'text', SA.num); lineText(S, 'text', g.cx, g.cy + Y[0], SH_T(tg), 'kx-ro', { anchor: 'middle', vc: true, lang: 'sa-Latn' }); opE(S, 'text', SA.num); }
  const vw = SA.view; const a = isNum(sv.from) || isNum(sv.to) ? SA.a : 0;
  if (isNum(vw) && a > 0.001) { const row = SHOD[vw][tg]; const sum = row.reduce((x, y) => x + y, 0);
    opG(S, 'text', a); opG(S, 'line', a);
    S.text('text', g.cx, g.cy + Y[1], SH_S(vw, sum), 'kx-ro2', { anchor: 'middle', vc: true, lang: 'sa-Latn',
      title: `${GR[tg].en}’s bhinnāṣṭakavarga ${SHOD_NAME[vw]}${vw ? ` (${SHOD_SRC[vw]}; strength §A${vw === 1 ? 4 : 5})` : ''}: Σ ${sum}` });
    // what this step did to this row: the branch each trine or pair took (the oracle's trace)
    if (vw > 0) shodForms(tg, vw)[L.pick[tg][vw]].forEach((ln, i) => { const w = shLineW(ln); const x0 = g.cx - w / 2; const y = g.cy + Y[2 + i];
      if (!ln.conv) lineText(S, 'text', x0, y, ln.runs, 'kx-ro2', { anchor: 'start', vc: true, lang: 'sa-Latn', title: ln.title, data: { shl: vw } });
      else { const tx = x0 + cvHead(ln) + CV_PAD; const tw = lineW(ln.tail); const h = (1.211 * 10) / 2 + CV_V;
        if (ln.head.length) lineText(S, 'text', x0, y, ln.head, 'kx-ro2', { anchor: 'start', vc: true, lang: 'sa-Latn', title: ln.title, data: { shl: vw } });
        lineText(S, 'text', tx, y, ln.tail, 'kx-ro2', { anchor: 'start', vc: true, lang: 'sa-Latn', title: ln.title, data: { shl: vw, conv: 1 } });
        outlined(S, 'line', [[tx - CV_PAD, y - h], [tx + tw + CV_PAD, y - h], [tx + tw + CV_PAD, y + h], [tx - CV_PAD, y + h]], 'kx-cv'); }
      S.count('shodRules'); });
    opE(S, 'line', a); opE(S, 'text', a); }
  S.count('shodStep', isNum(sv.to) ? sv.to : 0);
}

/* ---------------------------------------------------------------------------------------------
   Corner captions. Each corner's rows are placed from the corner inward (14 px apart); a row holds one or more items
   (a swatch, then its text). Every text carries its role (?bare=1 hides them: `caption` for the readouts of the
   state, `legend` for the key and its swatches and glyphs). Text never meets the field: geometry() shrinks F until
   the sign band's rim clears the widest content each row can take (capFit), at every instant and in every state.
   --------------------------------------------------------------------------------------------- */
const CAP_Y0 = 7, CAP_DY = 14, CAP_GAP = 12, CAP_CLEAR = 4;
/** A swatch's width before its text: a 13 px line or chip and 5 px; a pin glyph 8 px and 4 px. */
const SWW = { line: 18, chip: 18, pin: 12 };
const DEV = /[ऀ-ॿ]/;
const nbE = (t) => t.replace(/^ /, ' ').replace(/ $/, ' ');
/** A run list as script segments: under ?labels=hi a Devanagari name and the Latin words beside it never share a
    <text> (each Devanagari segment carries lang="sa-Deva", T-LABELS); a boundary always falls on a space, which
    becomes the gap between the two texts (its advance, over the 1 px the overlap audit needs). */
function segments(runs) {
  if (!LB.hi || !runs.some((r) => DEV.test(r[0]))) return [{ runs, dev: false }];
  const out = []; let cur = null;
  for (const r of runs.filter((x) => x[0].length)) { const dev = DEV.test(r[0]); if (!cur || cur.dev !== dev) { cur = { runs: [], dev }; out.push(cur); } cur.runs.push([...r]); }
  // every boundary falls on a space (checked on the runs as built, before the spaces at the boundaries are taken out)
  for (let i = 1; i < out.length; i++) { const f = out[i].runs[0][0], p = out[i - 1].runs[out[i - 1].runs.length - 1][0];
    if (!/^\s/.test(f) && !/\s$/.test(p)) K.util.err(`instrument ${ID}: “${f}” abuts a ${out[i].dev ? 'Latin' : 'Devanagari'} run with no space between`); }
  out.forEach((sg, i) => { if (i > 0) sg.runs[0][0] = sg.runs[0][0].replace(/^\s+/, ''); if (i < out.length - 1) { const l = sg.runs[sg.runs.length - 1]; l[0] = l[0].replace(/\s+$/, ''); }
    sg.runs = sg.runs.filter((r) => r[0].length); });
  return out.filter((sg) => sg.runs.length);
}
const SPACE = () => J.tw(' ', R400);
/** Width of a line as lineText sets it (its segments and the spaces between). */
function lineW(runs) { const sg = segments(runs); return sg.reduce((a, x) => a + x.runs.reduce((b, [t, f]) => b + J.tw(nbE(t), f), 0), 0) + SPACE() * (sg.length - 1); }
/** Set one line of runs at (x, y), anchored start, middle or end, as one <text> or (Devanagari beside Latin) one per
    script; o as S.text's (title, role, data on the first). Returns the line's box. */
function lineText(S, layer, x, y, runs, cls, o = {}) {
  const sg = segments(runs); if (sg.length === 1) { const t = S.text(layer, x, y, runs, cls, { ...o, lang: sg[0].dev ? 'sa-Deva' : o.lang }); return t.box; }
  const ws = sg.map((x0) => S.measure(x0.runs).w); const total = ws.reduce((a, b) => a + b, 0) + SPACE() * (sg.length - 1);
  let x0 = o.anchor === 'middle' ? x - total / 2 : o.anchor === 'end' ? x - total : x; let box = null;
  sg.forEach((seg, i) => { const t = S.text(layer, x0, y, seg.runs, cls, { ...o, anchor: 'start', lang: seg.dev ? 'sa-Deva' : o.lang, data: i ? undefined : o.data });
    box = box ? [Math.min(box[0], t.box[0]), Math.min(box[1], t.box[1]), Math.max(box[2], t.box[2]), Math.max(box[3], t.box[3])] : t.box.slice(); x0 += ws[i] + SPACE(); });
  return box;
}
const itemW = (it) => lineW(it.runs) + (it.sw ? SWW[it.sw[0]] : 0);
/** One item: its swatch (role legend), then its text. */
function drawItem(S, x, y, it, a) {
  for (const ly of ['fill', 'line', 'text', 'top']) opG(S, ly, a);
  const role = ` data-role="${it.role || 'legend'}"`;
  if (it.sw) { const [kind, cls] = it.sw;
    if (kind === 'line') S.line('line', [x, y], [x + 13, y], cls, role);
    else if (kind === 'chip') outlined(S, 'fill', [[x, y - 3.5], [x + 13, y - 3.5], [x + 13, y + 3.5], [x, y + 3.5]], cls, role);
    else { const P = [[x + 4, y + 3.5], [x, y - 3.5], [x + 8, y - 3.5]];
      if (cls === 'on') S.fill('top', `M${P.map((q) => `${r3(q[0])} ${r3(q[1])}`).join('L')}Z`, 'tri', role); else poly(S, 'top', P, cls === 'next' ? 'kx-nx' : cls === 'unk' ? 'tri unk' : 'tri off', role); } }
  lineText(S, 'text', x + (it.sw ? SWW[it.sw[0]] : 0), y, it.runs, 'kx-cap', { anchor: 'start', vc: true, lang: 'sa-Latn', title: it.title, role: it.role || 'legend' });
  for (const ly of ['fill', 'line', 'text', 'top']) opE(S, ly, a);
}
/** The ink of one run as the kit's audits measure it, [left, right] from its pen position: a Latin run's em box is its
    advance; a Devanagari run's box is its drawn glyphs (K.Scene measures it, cached per text and font), whose vowel
    signs may reach past the advance (सू: about 1.3 px). */
const INK_S = new K.Scene(`${ID}-ink`, 1, 1); const INK_C = new Map();
function runInk(t, f) {
  if (!DEV.test(t)) return [0, J.tw(nbE(t), f)];
  const k = `${f}|${t}`; let v = INK_C.get(k);
  if (!v) { const b = INK_S.text('text', 0, 0, [[t, f]], 'kx-cap', {}).box; INK_S.texts.length = 0; INK_S.L.text.length = 0; v = [Math.min(0, b[0]), Math.max(J.tw(nbE(t), f), b[2])]; INK_C.set(k, v); }
  return v;
}
/** A row's ink, [left, right] from x = 0, laid out as corner() and drawItem() draw it (swatches, the segments of each
    item, the gaps): the left row is set 1 px in from the drawing's edge by its ink, the right row ends 1 px in by its
    ink (an advance-anchored Devanagari name would end 0.3 px outside the drawing). */
const ROW_C = new Map();
const SW_INK = { line: 13, chip: 13, pin: 8 };
function rowInk(items) {
  const key = items.map((it) => `${it.sw ? it.sw[0] : ''}\u0002${it.runs.map((r) => `${r[0]}\u0001${r[1]}`).join('\u0003')}`).join('\u0004');
  let v = ROW_C.get(key); if (v) return v;
  let x = 0, l = 0, r = 0;
  for (const it of items) { const sw = it.sw ? SWW[it.sw[0]] : 0; if (it.sw) r = Math.max(r, x + SW_INK[it.sw[0]]); let xs = x + sw;
    segments(it.runs).forEach((sg, i) => { if (i) xs += SPACE(); for (const [t, f] of sg.runs) { const k = runInk(t, f); l = Math.min(l, xs + k[0]); r = Math.max(r, xs + k[1]); xs += J.tw(nbE(t), f); } });
    x += itemW(it) + CAP_GAP; }
  v = [l, r]; if (ROW_C.size > 4000) ROW_C.clear(); ROW_C.set(key, v); return v;
}
/** The widest ink (rowInk's r − l) of a one-item row over every combination of its slots' candidates (slots: one list
    of runs per run of the row), from each candidate's own advance and ink. Every combination splits into the same
    script segments when, slot by slot, the candidates share their script and their leading and trailing space and none
    is empty (else each combination is measured by rowInk). Then a run's pen position is the advances before it plus the
    spaces at the segment boundaries, and r − l is the largest of (a right end) − (a left end, or 0), each pair of runs
    maximised slot by slot. The widest combination is measured by rowInk (the value returned, so the result is rowInk's
    own); a difference from the slot sums fails closed. */
function maxRowInk(slots) {
  const full = () => { let m = 0; const rec = (j, acc) => { if (j === slots.length) { const [l, r] = rowInk([{ runs: acc }]); m = Math.max(m, r - l); return; } for (const c of slots[j]) rec(j + 1, acc.concat([c])); }; rec(0, []); return m; };
  const lw = (t) => /^\s*/.exec(t)[0], tw = (t) => /\s*$/.exec(t)[0];
  if (!slots.every((cs) => cs.length && cs.every((c) => c[0].length && DEV.test(c[0]) === DEV.test(cs[0][0]) && lw(c[0]) === lw(cs[0][0]) && tw(c[0]) === tw(cs[0][0])))) return full();
  // the segments of the first combination, each run tagged with its slot: where each slot's run falls, and which of
  // its spaces the segment boundary takes
  const sg = segments(slots.map((cs, j) => [cs[0][0], cs[0][1], cs[0][2], j])); const seg = [], lead = [], trail = [];
  sg.forEach((x, si) => x.runs.forEach((r, ri) => { seg[r[3]] = si; lead[r[3]] = si > 0 && ri === 0; trail[r[3]] = si < sg.length - 1 && ri === x.runs.length - 1; }));
  if (slots.some((cs, j) => seg[j] === undefined)) return full();
  const M = slots.map((cs, j) => cs.map((c) => { let t = c[0]; if (lead[j]) t = t.replace(/^\s+/, ''); if (trail[j]) t = t.replace(/\s+$/, ''); return t.length ? { adv: J.tw(nbE(t), c[1]), k0: runInk(t, c[1])[0], k1: runInk(t, c[1])[1] } : null; }));
  if (M.some((cs) => cs.some((x) => !x))) return full();
  const n = slots.length; const sp = SPACE();
  // per slot, the candidate that maximises f (its index)
  const arg = (j, f) => { let b = 0; for (let i = 1; i < M[j].length; i++) if (f(M[j][i]) > f(M[j][b])) b = i; return b; };
  const aMax = M.map((cs, j) => arg(j, (m) => m.adv)), aMin = M.map((cs, j) => arg(j, (m) => -m.adv));
  // the pair (right end of slot j or 0, left end of slot i or 0): its best value and the choice of each slot it fixes
  let best = 0, pick = M.map(() => 0);
  const consider = (v, ch) => { if (v > best) { best = v; pick = M.map((cs, m) => (ch[m] === undefined ? 0 : ch[m])); } };
  for (let j = -1; j < n; j++) for (let i = -1; i < n; i++) { if (j < 0 && i < 0) continue; const ch = []; let v = 0;
    if (j >= 0) { // the right end x_j + k1_j less the left end x_i + k0_i (or 0): the advances and spaces between them
      if (i < 0 || i < j) { for (let m = i < 0 ? 0 : i + 1; m < j; m++) { ch[m] = aMax[m]; v += M[m][ch[m]].adv; } v += sp * (seg[j] - (i < 0 ? 0 : seg[i])); }
      else if (i > j) { for (let m = j + 1; m < i; m++) { ch[m] = aMin[m]; v -= M[m][ch[m]].adv; } v -= sp * (seg[i] - seg[j]); } }
    else { for (let m = 0; m < i; m++) { ch[m] = aMin[m]; v -= M[m][ch[m]].adv; } v -= sp * seg[i]; }
    // the two ends' own slots (one candidate when they are the same slot)
    if (i === j) { const f = (m) => m.k1 - m.k0; ch[j] = arg(j, f); v += f(M[j][ch[j]]); }
    else { if (j >= 0) { const g = i >= 0 && i > j ? (m) => m.k1 - m.adv : (m) => m.k1; ch[j] = arg(j, g); v += g(M[j][ch[j]]); }
      if (i >= 0) { const h = j >= 0 && i < j ? (m) => m.adv - m.k0 : (m) => -m.k0; ch[i] = arg(i, h); v += h(M[i][ch[i]]); } }
    consider(v, ch); }
  const [l, r] = rowInk([{ runs: pick.map((i, j) => slots[j][i]) }]);
  if (Math.abs(r - l - best) > 1e-6) K.util.err(`instrument ${ID}: a corner row's widest form measures ${(r - l).toFixed(3)} px, its slots add to ${best.toFixed(3)}`);
  return r - l;
}
/** The widest ink of a one-item row build(...args) over every value of each parameter (doms: one list each). Where
    each parameter changes one run and each run follows one parameter at most (found by varying each parameter
    alone), the runs are independent slots (maxRowInk); otherwise every combination is measured. */
function widestRow(build, doms) {
  const base = doms.map((d) => d[0]); const r0 = build(...base); const own = r0.map(() => -1); const slots = r0.map((run) => [run]); let sep = true;
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  doms.forEach((d, p) => { const rs = d.map((v) => { const a = base.slice(); a[p] = v; return build(...a); }); const ch = new Set();
    for (const r of rs) { if (r.length !== r0.length) sep = false; else r.forEach((run, i) => { if (!same(run, r0[i])) ch.add(i); }); }
    if (ch.size > 1 || [...ch].some((i) => own[i] !== -1)) sep = false;
    for (const i of ch) { own[i] = p; slots[i] = rs.map((r) => r[i]); } });
  if (sep) return maxRowInk(slots);
  let m = 0; const rec = (p, args) => { if (p === doms.length) { const [l, r] = rowInk([{ runs: build(...args) }]); m = Math.max(m, r - l); return; } for (const v of doms[p]) rec(p + 1, args.concat([v])); }; rec(0, []); return m;
}
/** A corner's rows; row i stands on line i from the corner (the right-hand stacks on line i + off, capLayout: a left
    and a right row on one line never meet), and the stacks sit as near the field as their clearance allows (capLayout:
    dT, dB). A row is an item or {items: [...]}, laid out by every item's width whatever its opacity (a fading item keeps
    its place: nothing reflows). */
function corner(S, g, where, rows, alpha = 1) {
  const right = where[1] === 'R', bottom = where[0] === 'B'; const L = g.cap; const off = right ? (bottom ? L.offB : L.offT) : 0;
  rows.forEach((row, i) => { if (!row) return; const items = row.items || [row]; const n = i + off; const y = bottom ? g.H - CAP_Y0 - L.dB - CAP_DY * n : CAP_Y0 + L.dT + CAP_DY * n;
    const ws = items.map(itemW); const [l, r] = rowInk(items); let x = right ? g.W - 1 - r : 1 - l;
    items.forEach((it, j) => { const a = (it.a === undefined ? 1 : it.a) * (row.a === undefined || row.items === undefined ? 1 : row.a) * alpha; if (a > 0.001) drawItem(S, x, y, it, a); x += ws[j] + CAP_GAP; }); });
}
/** Where an entry record crosses into its slot, as a grid boundary formatted from whole arc-seconds (R-D: K.fmt, never
    the float, which sits up to 1e-5° either side of the boundary and truncated to 3°44′): a forward entry crosses the
    slot's lower edge, a retrograde one its upper (a sign's end reads 30°00′). The record's longitude is held to that
    boundary within the generator's 1e-5°. */
const entryAt = (nx) => { const kk = nx.index + (nx.motion === 'r' ? 1 : 0);
  if (!(Math.abs(sdiff(nx.lon, 30 * nx.sign + SLOT * kk)) <= 1e-5)) K.util.err(`instrument ${ID}: the entry at λ ${nx.lon} is not the ${nx.motion === 'r' ? 'upper' : 'lower'} edge of ${ab(nx.sign)} kakṣyā ${nx.index + 1}, which it names`);
  return K.fmt.at(NS, kk, { inSign: true, end: kk === NS }); };
/** The Stamp's running count after n contributors (oracle: the signs each contributor's houses give). */
const stampRun = (tg, n) => { let r = 0; for (let j = 0; j < n; j++) r += KX.stamp[tg][ORDER[j]].length; return r; };
/** A row's total: its points (known time), or its determined points plus the points the Lagna gives (unknown time:
    where they land is open, how many is not). */
const bavTotal = (gg) => (AV.bav ? AV.bav[gg].reduce((a, b) => a + b, 0) : AV.bavLo[gg].reduce((a, b) => a + b, 0) + lagnaPts(gg));
/** Σ SAV the same way (337 under the BPHS tables in every state; under unknown time a sign's SAV range is the
    candidates' least and most, so Σ SAV is the rows' totals, not Σ of the ranges' ends). */
const savTotal = () => (AV.sav ? AV.sav.reduce((a, b) => a + b, 0) : SEVEN.reduce((a, g) => a + bavTotal(g), 0));

/* -- the lines' content: one builder per line, used to draw it and (with every value it can take) to size the corners */
const G_ = (g) => LB.graha(g); const S_ = (s) => LB.sign(s);
/** The hub's count line for a graha in a sign: `Su 3 of 8` (its points there out of the eight contributors; a bare
    `Su 3` read as 3°). */
const roGraha = (g, s, font = R600, cls = 'k') => [[G_(g), font, cls], [` ${rngT(BV(g, s))} of 8`, R400]];
const frameRuns = () => [[`Sky · ${K.frame.ORIENT_CAP[ORIENT]} · ${W0.direction}`, R400]];
const ringRuns = (gg, raw, tot) => [[`strokes: ${raw ? 'raw ' : ''}BAV of `, R400], [G_(gg), R600, 'k'], [` · Σ ${tot}`, R400]];
const fieldKeyRuns = (gg) => { const r = [['outer → inner:', R400]]; for (const x of RINGS) r.push([` ${G_(x)}`, x === gg ? R600 : R400, x === gg ? 'k' : '']); return r; };
const strokeRuns = () => [[GLYPH === 'rekha-bindu' ? SHIP.prNote['rekha-bindu'].words : 'stroke = a point from the slot’s lord', R400]];
const openRuns = () => [['dotted = ', R400], ['open', R600, 'c'], [' (Lagna’s kakṣyā)', R400]];
const savRuns = () => [['numeral, bar = SAV, all grahas', R400]];
const shodRuns = (gg, vw) => [['bar, numeral = ', R400], [G_(gg), R600, 'k'], [` · ${SHOD_NAME[vw]}`, R400]];
const meanRuns = (m) => [['mean ', R400], [m, R600, 'k']];
const laneRuns = (n) => [['lane = ', R400], [String(n), R600, 'k']];
const bandRuns = () => [[`SAV ${SHIP.bandRange.B} (${SHIP.bandWord.B})`, R400]];
const lagnaRuns = (ls, d) => [['Lagna ', R400], [S_(ls), R600, 'l'], [` ${d}`, R400]];
const stateRuns = (gg, sign, lord, pt) => [[G_(gg), R600, 'k'], [' in ', R400], [S_(sign), R600, sign === LAGNA_SIGN ? 'l' : 'k'], [' · kakṣyā of ', R400], [G_(lord), R600, lordCls(lord)], [ptWords(pt, ' · '), R400]];
const instRuns = (now, when) => (now ? [['transits ', R400], ['now', R600, 'a']] : [['transits at ', R400], [when, R600, 'a']]);
const entersRuns = (re, sign, lord, retro) => [[re ? 're-enters ' : 'enters ', R400], [S_(sign), R600, sign === LAGNA_SIGN ? 'l' : 'k'], [' · kakṣyā of ', R400], [G_(lord), R600, lordCls(lord)], [retro ? ' · retrograde' : '', R400]];
const nextRuns = (gg, date, cd) => [[G_(gg), R600, 'k'], [' next point ', R400], [date, R600, 'k'], [` · ${cd}`, R400]];
const noNextRuns = (gg) => [[G_(gg), R600, 'k'], [' · no point kakṣyā in the data window', R400]];
/** Unknown time: before its next point the graha passes through a Lagna kakṣyā (whether it holds a point is open). */
const openFirstRuns = (date) => [['first enters the ', R400], ['open', R600, 'c'], [' Lagna kakṣyā ', R400], [date, R600]];
/** The pin key: one row in every state (point, no point, open under an unknown birth time, the next point). */
const pinItems = (a, nextKey) => [{ sw: ['pin', 'on'], runs: [['point', R400]], a, title: `A solid pin: the transit stands in a kakṣyā with a point. It stands at the transit’s longitude, in that slot; where it covers the slot’s own stroke (the loupe, a thin Field ring), the pin itself is the point` },
  { sw: ['pin', 'off'], runs: [['no point', R400]], a, title: 'A hollow pin: the transit stands in a kakṣyā without a point' },
  ...(TK ? [] : [{ sw: ['pin', 'unk'], runs: [['open', R400]], a, title: 'A --caution outline pin: the transit stands in the Lagna’s kakṣyā, open with the birth time unknown. Where it covers that slot’s dotted stroke (the loupe, a thin Field ring), the pin itself is the open place' }]),
  { sw: ['pin', 'next'], runs: [['next point', R400]], a: nextKey, title: 'The dashed pin: the next kakṣyā with a point the focus graha will enter (construction: a future event)' }];

/** The widest content each corner row can take (px, swatches included): every graha, sign, kakṣyā lord and point
    state, the instant and the next-point dates with the widest digit, the Stamp's and Śodhana's lines. Computed once
    (text is never scaled). */
let CAPS = null;
function capRows() {
  if (CAPS) return CAPS;
  const wd = (f) => { let best = '0', bw = -1; for (const d of '0123456789') { const w = J.tw(d, f); if (w > bw) { bw = w; best = d; } } return best; };
  const wide = (str, f) => str.replace(/\d/g, wd(f));
  const date = wide(J.fDate(KX.window.endJdUt, OFF), R600), dt = wide(J.fDT(KX.window.endJdUt, OFF), R600), days = wide('8888', R400), two = wide('88', R400);
  const rows = { TL: [], TR: [], BL: [], BR: [] }; const put = (c, i, w) => { rows[c][i] = Math.max(rows[c][i] || 0, w); };
  // each row's ink width (rowInk: a Devanagari name's overhang included), as corner() sets it
  const inkW = (its) => { const [l, r] = rowInk(its); return r - l; };
  const W_ = (runs) => inkW([{ runs }]); const items = (its) => inkW(its); const itemW = (it) => inkW([it]);
  put('TL', 0, W_(frameRuns()));
  for (const gg of SEVEN) { put('TL', 1, W_(ringRuns(gg, true, two))); put('TL', 1, W_([...ringRuns(gg, false, two).slice(0, 2), [` · Σ ${two} of ${two}`, R400]])); put('TL', 1, W_(fieldKeyRuns(gg))); }
  let r = 0; put('TR', r++, W_(strokeRuns())); if (!TK) put('TR', r++, itemW({ sw: ['line'], runs: openRuns() }));
  put('TR', r, W_(savRuns())); for (const gg of SEVEN) for (const vw of [0, 1, 2]) put('TR', r, W_(shodRuns(gg, vw))); r++;
  put('TR', r, items([{ sw: ['line'], runs: meanRuns(wide(meanText(savTotal() / 12), R600)) }, { sw: ['chip'], runs: laneRuns(R0.savMax) }])); put('TR', r, itemW({ sw: ['chip'], runs: laneRuns(R0.bavMax) })); r++;
  if (SAV_BANDS) put('TR', r++, itemW({ sw: ['chip'], runs: bandRuns() }));
  if (TK) for (let s = 0; s < 12; s++) put('TR', r, itemW({ sw: ['line'], runs: lagnaRuns(s, wide('29°59′', R400)) }));
  put('BL', 0, items(pinItems(1, 1))); put('BL', 1, W_(instRuns(false, dt)));
  const S12 = [...Array(12).keys()];
  put('BL', 2, widestRow(stateRuns, [SEVEN, S12, ORDER, [1, 0, null]]));
  // bottom-up: (unknown time) the open place it first enters, where the next point is, the next point (the subject on
  // the top line, beside the bottom-left's state line)
  const b0 = TK ? 0 : 1; if (!TK) put('BR', 0, W_(openFirstRuns(date)));
  put('BR', b0, widestRow(entersRuns, [[false, true], S12, ORDER, [true]]));
  // the countdown's widest forms: civil days (four digits) and the clock form (23h 59m, the widest digits)
  for (const gg of SEVEN) { for (const cd of [`in ${days} d`, `in ${two}h ${two}m`, 'in <1m']) put('BR', b0 + 1, W_(nextRuns(gg, date, cd))); put('BR', b0 + 1, W_(noNextRuns(gg))); }
  return (CAPS = rows);
}
/** The least room between a left-hand and a right-hand corner row on one line (px of background, ink to ink). */
const CAP_PAIR = 16;
/** Where the corner stacks may come in toward the field: their worst-case rows keep this much background from the
    sign band's rim (CAP_CLEAR is the least the field's size is held to). */
const CAP_HUG = 10;
/** The corner rows' layout for a body W × H (every row at its worst case, capRows; computed once per size):
    - offT, offB: the right-hand stacks stand this many lines further in, the least that keeps every line's left and
      right rows CAP_PAIR apart (at 1280 under an unknown birth time the bottom-left pin key has four items and the
      bottom-right row can read `enters Le · kakṣyā of Ma · retrograde`: together wider than the drawing);
    - F: the largest field (≤ min(W, H) − 2) whose sign band rim clears every row's box by CAP_CLEAR;
    - dT, dB: how far the top and bottom stacks then move in from the body's edges toward the field while every row
      keeps CAP_HUG from the rim (a body taller than the field, as the 1280 and 1440 cards are: the captions stay with
      the drawing instead of the card's corners; 0 where the rows already stand beside the wheel);
    - cy: the field's centre. The drawing is top-aligned: the field and both stacks rise by the top stack's shift,
      which leaves dT = 0 and adds it to dB, so the slack of a tall body is below the bottom rows. */
const CAPL = new Map();
function capLayout(W, H) {
  const key = `${W}x${H}`; if (CAPL.has(key)) return CAPL.get(key);
  const rows = capRows(); const avail = W - 2;
  const offOf = (Lw, Rw) => { for (let off = 0; off < 6; off++) if (Rw.every((w, i) => !w || !Lw[i + off] || Lw[i + off] + CAP_PAIR + w <= avail)) return off; return 6; };
  const offT = offOf(rows.TL, rows.TR), offB = offOf(rows.BL, rows.BR);
  const cx = W / 2, cy = H / 2; const hb = (1.211 * 10) / 2 + 0.5;
  // the least distance from the field's centre to any row's box, the stacks moved in by dT and dB (sel: which stacks)
  const near = (dT, dB, sel = 'TB') => { let m = Infinity;
    for (const [c, ws] of Object.entries(rows)) { if (!sel.includes(c[0])) continue; const right = c[1] === 'R', bottom = c[0] === 'B'; const off = right ? (bottom ? offB : offT) : 0;
      ws.forEach((w, i) => { if (!w) return; const n = i + off; const y = bottom ? H - CAP_Y0 - dB - CAP_DY * n : CAP_Y0 + dT + CAP_DY * n;
        const x0 = right ? W - 1 - w : 1, x1 = right ? W - 1 : 1 + w;
        const dx = Math.max(x0 - cx, 0, cx - x1), dy = Math.max(y - hb - cy, 0, cy - (y + hb)); m = Math.min(m, Math.hypot(dx, dy)); }); }
    return m; };
  const F = Math.min(Math.min(W, H) - 2, Math.floor(2 * (Math.min(Math.min(W, H) / 2 - 1, near(0, 0) - CAP_CLEAR))));
  const shift = (sel) => { const ok = (d) => near(sel === 'T' ? d : 0, sel === 'B' ? d : 0, sel) - F / 2 >= CAP_HUG; if (!ok(0)) return 0;
    let lo = 0, hi = Math.max(0, Math.floor((H - F) / 2)); while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (ok(m)) lo = m; else hi = m - 1; } return lo; };
  // top-aligned: the field and both stacks rise together by dT (the top rows back at the body's top edge, every row
  // where it stood relative to the field), so a body taller than the drawing keeps its slack below the bottom rows,
  // not as an empty band over the field (I05 r1: about 100 px above the wheel at 1280)
  const dT = shift('T'), dB = shift('B');
  const L = { key, F, offT, offB, dT: 0, dB: dB + dT, cy: cy - dT }; CAPL.set(key, L); return L;
}

function captions(S, g, v, TR, HA) {
  const p = v.p; const mix = S.kx.mix;
  const SA = HA.shod; const shTg = v.shod ? v.shod.tg : null; const sp = v.stamp;
  // TL: the frame; Graha: whose BAV the strokes are (cross-fading with the focus, to "raw" during Śodhana, and to the
  // running count during the Stamp, as the hub's); Field: the ring key, one inline line, the focus ring in 600
  const gl = p < 0.5 ? 1 - 2 * p : 0;
  const ringLine = (gg, a, raw) => ({ runs: ringRuns(gg, raw, bavTotal(gg)), a, role: 'caption',
    title: `Each stroke is a point (rekhā) in ${GR[gg].en}’s bhinnāṣṭakavarga${raw ? ', before śodhana (śodhana reduces sign totals, not the points)' : ''}; Σ ${bavTotal(gg)} of 96 slots` });
  const stampLine = (gg, n, a) => ({ runs: [...ringRuns(gg, false, '').slice(0, 2), [` · Σ ${stampRun(gg, n)} of ${bavTotal(gg)}`, R400]], a, role: 'caption',
    title: `The Stamp: the strokes of ${GR[gg].en}’s first ${n} contributor${n === 1 ? '' : 's'} in kakṣyā order, ${stampRun(gg, n)} of ${bavTotal(gg)} points` });
  corner(S, g, 'TL', [{ runs: frameRuns(), role: 'caption', title: `The sidereal zodiac (frame F1): ${K.frame.ORIENT_CAP[ORIENT]}, signs run ${W0.direction} (I2: as the chart style)` }]);
  if (gl > 0) for (const [gg, w] of mix) { const a = gl * labA(w); if (a <= 0.001) continue; const sh = gg === shTg;
    if (sp && sp.tg === gg) { corner(S, g, 'TL', [null, ringLine(gg, a * HA.rest, false)]);
      const n = sp.step; const sums = n > 0 ? [[n - 1, labA(1 - sp.qd)], [n, labA(sp.qd)]] : [[0, 1]];
      for (const [m, b] of sums) corner(S, g, 'TL', [null, stampLine(gg, m, a * HA.capS * b)]); continue; }
    corner(S, g, 'TL', [null, ringLine(gg, a * (sh ? SA.sav : 1), false)]); if (sh) corner(S, g, 'TL', [null, ringLine(gg, a * SA.num, true)]); }
  const fl = p > 0.5 ? 2 * p - 1 : 0;
  if (fl > 0) for (const [gg, w] of mix) { const a = fl * labA(w); if (a <= 0.001) continue;
    corner(S, g, 'TL', [null, { runs: fieldKeyRuns(gg), a, title: `Field: seven rings of 14 px at F = 600, outer to inner ${RINGS.map((x, i) => `${x} ${R0.fieldOut - R0.ringW * (i + 1)}–${R0.fieldOut - R0.ringW * i}`).join(', ')} (orbit order, as the kakṣyā order); ${GR[gg].en}’s ring is the focus (washed)` }]); }
  // TR: the key to the marks, the track and the Lagna; the SAV rows and a reduced view's rows cross-fade with
  // Śodhana's views. Rows keep their places (no reflow when a row fades).
  const sum = savTotal(); const mean = sum / 12; const sv = v.shod; const savA = SA.sav;
  const rows = []; rows.push({ runs: strokeRuns(), title: RULE_CONV });
  if (!TK) rows.push({ sw: ['line', 'rk-o kx-sw'], runs: openRuns(), title: 'The birth time is unknown: the Lagna takes every sign over the birth date, so whether its kakṣyā (the eighth slot of each sign) holds a point is undetermined. Each such slot is drawn as a dotted --caution stroke; a range (24–30) is the least and most over the day' });
  const rSav = rows.length; rows.push({ a: savA, runs: savRuns(), title: `Under each sign: its Sarvāṣṭakavarga (the sum of the seven grahas’ rows, Σ ${sum}) as a numeral and as a bar from r 232·k, ${fixed1(34 * g.k)} px for SAV 56 (34·SAV/56 at F = 600)` });
  const rMean = rows.length; rows.push({ a: savA, items: [{ sw: ['line', 'mean'], runs: meanRuns(meanText(mean)), title: `Dashed circle: mean Sarvāṣṭakavarga, Σ ${sum} ÷ 12 = ${mean.toFixed(4)}, printed as the bhāva inspector prints it (floored to ${MF.places} place${MF.places === 1 ? '' : 's'})` },
    { sw: ['chip', 'savl'], runs: laneRuns(R0.savMax), title: `The pale lane behind each bar is SAV ${R0.savMax}, the most a sign can hold (8 contributors × 7 grahas)` }] });
  if (SAV_BANDS) rows.push({ a: savA, sw: ['chip', 'kx-zone'], runs: bandRuns(), title: `display.av.savBands: the shaded zone runs from the SAV 25 mark to the SAV 31 mark on each lane. BPHS Ch.72 v.3-5 (display §8.4): ${SHIP.bandLegend.A}, ${SHIP.bandLegend.B}, ${SHIP.bandLegend.C}; a bar that ends inside the zone is ${SHIP.bandRange.B}, one that reaches its outer edge ${SHIP.bandRange.A}, one short of it ${SHIP.bandRange.C} (interpretive; off by default)` });
  if (TK) { const ls = Math.floor(LAGNA_LON / 30) % 12;
    rows.push({ sw: ['line', 'kx-lgs'], runs: lagnaRuns(ls, dmIn(LAGNA_LON - 30 * ls)), title: `The 1.5 px --lagna radial: the Lagna at ${dmIn(LAGNA_LON - 30 * ls)} ${SIGNS[ls].iast} (oracle; engine ${J.dm(c.lagna.lon)})` }); }
  corner(S, g, 'TR', rows);
  if (sv) for (const [vw, a] of [[sv.from, sv.from === sv.to ? 1 : sv.q < 0.5 ? 1 - 2 * sv.q : 0], [sv.to, sv.from === sv.to ? 0 : sv.q < 0.5 ? 0 : 2 * sv.q - 1]]) {
    if (!isNum(vw) || a <= 0.001) continue; const r2 = Array(rSav + 1).fill(null);
    r2[rSav] = { a, runs: shodRuns(shTg, vw), title: `During Śodhana the bars (length ∝ points, 8 fills the lane) and the numerals show ${GR[shTg].en}’s bhinnāṣṭakavarga ${SHOD_NAME[vw]}` }; corner(S, g, 'TR', r2); }
  if (sv && 1 - savA > 0.001) { const r2 = Array(rMean + 1).fill(null); r2[rMean] = { a: 1 - savA, sw: ['chip', 'savl'], runs: laneRuns(R0.bavMax), title: `During Śodhana the pale lane behind each bar is ${R0.bavMax}, the most a BAV cell can hold (8 contributors)` }; corner(S, g, 'TR', r2); }
  // BL: the pin key (one row), the view instant, the target's transit. BR: whose next point, when, and where it
  // enters (AV1). The instant prints without its zone (the view bar's chip carries it). Every line that names a
  // graha cross-fades with the focus; the Stamp clears them.
  const R = HA.rest; const now = K.bus.state.instant === 'now';
  const stateLine = (gg, a) => { const t0 = TR[gg]; if (!t0) return null;
    return { a, role: 'caption', runs: stateRuns(gg, t0.sign, t0.lord, t0.point),
      title: `${GR[gg].en} at ${J.dm(t0.lon)} ${SIGNS[t0.sign].iast}: kakṣyā ${t0.index + 1} of 8 (${lordEn(t0.lord)}), ${ptWords(t0.point)} in ${GR[gg].en}’s prastāra (Swiss Ephemeris, tools/gen_05)` }; };
  // bottom-up as capRows: under an unknown birth time the bottom row is the open place it first enters (or empty),
  // so the next point, the subject, is always the top line
  const nextLines = (gg, a) => { const t0 = TR[gg]; if (!t0) return []; const pre = TK ? [] : [null];
    const nx = t0.next; if (!nx) return [...pre, null, { a, role: 'caption', runs: noNextRuns(gg) }];
    const cd = countdown(v.t, nx.jd); const re = nx.sign === t0.sign && nx.index === t0.index;
    const op = t0.open && t0.open.jd < nx.jd ? t0.open : null;
    return [op ? { a, role: 'caption', runs: openFirstRuns(J.fDate(op.jd, OFF)), title: `Before it, on ${J.fDate(op.jd, OFF)}, ${GR[gg].en} enters the Lagna’s kakṣyā of ${SIGNS[op.sign].iast}: with the birth time unknown, whether that slot holds a point is undetermined (open)` } : null,
      { a, role: 'caption', runs: entersRuns(re, nx.sign, nx.lord, nx.motion === 'r'),
      title: `The next kakṣyā with a point for ${GR[gg].en}: ${SIGNS[nx.sign].iast}, kakṣyā ${nx.index + 1} of 8 (${lordEn(nx.lord)}), entered ${nx.motion === 'r' ? 'moving back (retrograde)' : 'moving forward'} at ${entryAt(nx)} ${SIGNS[nx.sign].iast}${re ? `: the kakṣyā ${GR[gg].en} is in now, which it leaves and re-enters (a station between), so no second pin is drawn` : ''} (Swiss Ephemeris, tools/gen_05)` },
      { a, role: 'caption', runs: nextRuns(gg, J.fDate(nx.jd, OFF), cd.text), title: `${GR[gg].en}’s next kakṣyā with a point: ${J.fDT(nx.jd, OFF)} ${ZN}, ${cd.exact} (display §9.6.3)` }].slice(TK ? 1 : 0); };
  for (const [gg, w] of mix) { const a = labA(w) * R; if (a <= 0.001) continue; corner(S, g, 'BL', [null, null, stateLine(gg, a)]); corner(S, g, 'BR', nextLines(gg, a)); }
  corner(S, g, 'BL', [{ items: pinItems(R, S.kx.nextKey) }, { a: R, role: 'caption', runs: instRuns(now, J.fDT(v.t, OFF)), title: now ? 'The view instant is now' : `The view instant: ${J.fDT(v.t, OFF)} ${ZN} (N returns to now)` }]);
}

/* ---------------------------------------------------------------------------------------------
   Hit layer (persistent; rebuilt only at rest when its geometry changes): role="row" per drawn ring with one
   role="gridcell" per sign, each a single sector. Where a Field ring's 30° cell is under 24 px across either axis
   (fieldCellMin: 1280, 1366 under a state's banner, short windows) the cells take no pointer and the targets are
   the twelve sign columns (.hit.col, the field's inner rim to its outer, ≥ 24 px both ways): a click pins the sign;
   the ring is chosen by ↑ / ↓ and Enter, or by the grid's row heads, and the pointer still reveals the ring under it. Hover reads the slot, the sign and the
   loupe's slot from the pointer's angle and radius (hoverAt), so no target is thinner than 24 px (I6).
   --------------------------------------------------------------------------------------------- */
function hitKey(g, v) { return `${g.W}x${g.H}|${v.p > 0.5 ? (st.cols ? 'C' : 'F') : `G${v.tg}`}`; }
function hitMarkup(g, v, S) {
  const f = S.kx.f; const field = v.p > 0.5; const fi = tIdx(v.tg); const bd = S.kx.bd; let h = '';
  const rows = field ? bd.filter((b) => b.rOut - b.rIn > 1) : [bd[fi]]; const cols = field && st.cols;
  // with sign columns the grid keeps its rows and cells for the keyboard and the screen reader (the drawing's
  // active descendant; the cursor is drawn), but a cell has no shape to point at: the columns take the pointer
  for (const b of rows) {
    h += `<g role="row" aria-label="${esc(`${GR[b.g].en} (${b.g})`)}">`;
    for (let s = 0; s < 12; s++) h += `<g role="gridcell" id="kx-c-${b.g}-${s}" data-hit="graha" data-gid="${b.g}" data-s="${s}"><title></title>${cols ? '' : `<path class="hit" d="${K.sectorPath(f, 30 * s, 30 * s + 30, b.rIn, b.rOut)}"/>`}</g>`;
    h += '</g>'; }
  if (cols) { const ri = Math.min(...rows.map((b) => b.rIn)), ro = Math.max(...rows.map((b) => b.rOut));
    for (let s = 0; s < 12; s++) h += `<path class="hit col" aria-hidden="true" data-s="${s}" d="${K.sectorPath(f, 30 * s, 30 * s + 30, ri, ro)}"/>`; }
  return h;
}
/** What the pointer is over, from its angle and radius on the drawn frames: a loupe slot, a ring's slot, or a sign
    (the sign band, the SAV track and the gaps). */
function hoverAt(e, svg) {
  const S = st.S; if (!S || !svg) return null; const R = svg.getBoundingClientRect(); const f = S.kx.f; const G = S.kx.G;
  const dx = e.clientX - R.left - f.cx, dy = e.clientY - R.top - f.cy; const rr = Math.hypot(dx, dy); const th = Math.atan2(dy, dx) / RAD;
  const lp = S.kx.loupe; const LR = S.kx.LR;
  if (lp && LR && rr >= LR.markIn && rr <= LR.out) { const off = lp.L.at(th) - 30 * lp.s; if (off >= 0 && off < 30) return { s: lp.s, k: Math.min(NS - 1, Math.floor(off / SLOT)), g: st.tgDrawn, src: 'loupe' }; }
  if (rr > G.signOut) return null;
  // the hub (inside the loupe's rim, off its slots): the pointer is reading the loupe, so the hover holds; between
  // the loupe's rim and the rings (no dead band): the sign under the pointer's angle
  if (LR ? rr < LR.out : rr < S.kx.rInner * 0.5) return st.hover && st.hover.src !== 'grid' && st.hover.src !== 'prastara' ? st.hover : null;
  const lon = f.at(th); const s = Math.floor(lon / 30) % 12;
  for (const b of S.kx.bd) if (b.rOut - b.rIn > 1 && rr >= b.rIn && rr <= b.rOut) return { s, g: b.g, k: Math.min(NS - 1, Math.floor((lon - 30 * s) / SLOT)), src: 'cell' };
  return { s, src: 'sign' };
}
/** Grid cell names (aria-label and title): written with the hit layer and when the view instant changes (in the same
    frame as the drawing, never by the deferred audit). */
function cellLabels(svg, S) {
  const key = `${st.hitKey}|${instant()}`; if (key === st.lblKey) return; st.lblKey = key;
  for (const cell of svg.querySelectorAll('[role="gridcell"]')) { const t = cellName(cell.dataset.gid, +cell.dataset.s, S.kx.TR[cell.dataset.gid]); cell.setAttribute('aria-label', t); cell.firstElementChild.textContent = t; }
}
function cellName(g, s, tr) {
  const pr = AV.prastara[g]; const lords = ORDER.filter((x) => pr[x][s] === 1).map(lordEn); const r = BV(g, s); const open = ORDER.some((x) => pr[x][s] === null);
  let t = `${GR[g].en}’s bhinnāṣṭakavarga in ${SIGNS[s].iast}: ${rngW(r)} point${r[1] === 1 ? '' : 's'}; kakṣyās with a point: ${lords.join(', ') || 'none'}`;
  if (open) t += '; the Lagna’s kakṣyā open (birth time unknown)';
  if (tr && tr.sign === s) t += `. Transit ${GR[g].en} in ${SIGNS[s].iast}, kakṣyā of ${lordEn(tr.lord)}, ${ptWords(tr.point)}`;
  return t;
}

/* ---------------------------------------------------------------------------------------------
   Checks (fail closed) and the rule line
   --------------------------------------------------------------------------------------------- */
/** Every Aṣṭakavarga cell the field draws (oracle) against the engine's, before drawing: prastāra, BAV, SAV and the
    two Śodhana rows. A swapped pair that keeps every total still fails here. Unknown birth time: the engine computed
    one working Lagna (local noon), so its cells are one candidate's: every determined cell must equal it, every open
    cell is the Lagna's (and only the Lagna's), and its BAV and SAV must lie inside the field's ranges. */
const CELLS = (() => { let n = 0, open = 0; const bad = []; const cmp = (name, a, b) => { n++; if (a !== b) bad.push(`${name} ${a} ≠ ${b}`); };
  const inR = (name, [lo, hi], v) => { n++; if (!(v >= lo && v <= hi)) bad.push(`${name} ${v} outside ${lo}–${hi}`); };
  for (const g of SEVEN) { for (const lord of ORDER) for (let s = 0; s < 12; s++) { const v = AV.prastara[g][lord][s];
      if (v === null) { n++; open++; if (lord !== 'As' || TK) bad.push(`prastāra ${g}·${lord} ${ab(s)} open`); } else cmp(`prastāra ${g}·${lord} ${ab(s)}`, v, AE.prastara[g][lord][s]); }
    for (let s = 0; s < 12; s++) { if (TK) { cmp(`BAV ${g} ${ab(s)}`, AV.bav[g][s], AE.bav[g][s]); cmp(`trikoṇa ${g} ${ab(s)}`, AV.trikona[g][s], AE.trikona[g][s]); cmp(`ekādhipatya ${g} ${ab(s)}`, AV.ekadhipatya[g][s], AE.ekadhipatya[g][s]); }
      else inR(`BAV ${g} ${ab(s)}`, BV(g, s), AE.bav[g][s]); } }
  for (let s = 0; s < 12; s++) { if (TK) cmp(`SAV ${ab(s)}`, AV.sav[s], AE.sav[s]); else inR(`SAV ${ab(s)}`, SV(s), AE.sav[s]); }
  return { n, bad, open }; })();
function drawnLagnaErr(S) {
  const f = S.frames.sky; let e = 0; const want = f.theta(LAGNA_LON);
  for (const s0 of S.strokes) if (s0.cls.startsWith('lg-l')) for (const [x1, y1, x2, y2] of s0.segs) { const [x, y] = Math.hypot(x1 - f.cx, y1 - f.cy) > Math.hypot(x2 - f.cx, y2 - f.cy) ? [x1, y1] : [x2, y2]; e = Math.max(e, Math.abs(sdiff(Math.atan2(y - f.cy, x - f.cx) / RAD, want))); }
  return e;
}
function checks(S) {
  const sumS = savTotal(); const exp = AV.expectedTotals; const variant = AVS.bavVariant; const who = K.state.label;
  const sav = K.rule.check(`Σ SAV ${sumS}`, sumS === exp.sav, `SAV sums to ${sumS}, expected ${exp.sav} under bavVariant ${variant}${TK ? '' : ' (each row’s determined points plus the points the Lagna gives, AV3: the birth time leaves where they land open, not how many)'}`);
  const badB = SEVEN.filter((g) => bavTotal(g) !== exp.bav[g]);
  const bav = K.rule.check(`BAV ${SEVEN.map((g) => exp.bav[g]).join('/')}`, !badB.length, badB.length ? `BAV totals differ for ${badB.join(', ')} (expected ${SEVEN.map((g) => `${g} ${exp.bav[g]}`).join(', ')})` : `BAV row totals ${SEVEN.map((g) => `${g} ${exp.bav[g]}`).join(', ')} (expectedTotals, bavVariant ${variant})`);
  // marks are counted only where a ring is drawn whole (alpha 1): a ring's marks are its points (known time), or its
  // determined points with one open stroke in each sign's Lagna kakṣyā (unknown time)
  const want = (g) => (TK ? exp.bav[g] : AV.bavLo[g].reduce((a, b) => a + b, 0));
  const drawn = Object.keys(S.kx.marks); const badS = drawn.filter((g) => S.counts[`slots:${g}`] !== 96 || S.kx.marks[g] !== want(g) || (!TK && S.kx.open[g] !== 12));
  const covd = drawn.filter((g) => S.kx.covered[g]).map((g) => `${g} ${S.kx.covered[g]}`);
  const slots = K.rule.check('96 slots', drawn.length > 0 ? !badS.length : true, badS.length ? `Ring ${badS.map((g) => `${g}: ${S.counts[`slots:${g}`]} slots, ${S.kx.marks[g]} marks${TK ? '' : `, ${S.kx.open[g]} open`}; expected 96 and ${want(g)}${TK ? '' : ' and 12'}`).join('; ')}` : drawn.length ? `${NS} kakṣyās × 12 signs = 96 slots per ring; marks per ring = ${TK ? 'BAV total' : 'its determined points, and 12 open slots (the Lagna’s kakṣyā)'} (${drawn.map((g) => `${g} ${S.kx.marks[g]}`).join(', ')})${covd.length ? `; where a transit pin stands over its own slot’s stroke the pin is the mark (${covd.join(', ')})` : ''}`
    : st.stamp ? `${NS} kakṣyās × 12 signs = 96 slots per ring; the Stamp draws the ring contributor by contributor: ${st.stamp.tg} ${stampRun(st.stamp.tg, stampShown())} of ${bavTotal(st.stamp.tg)} so far`
      : `${NS} kakṣyās × 12 signs = 96 slots per ring; no ring is drawn whole in this frame (it is counted at rest)`);
  const cells = K.rule.check(`Cells ${CELLS.n - CELLS.bad.length}/${CELLS.n}`, !CELLS.bad.length, CELLS.bad.length ? `The field’s Aṣṭakavarga (oracle) differs from the engine’s in ${CELLS.bad.length} cell${CELLS.bad.length === 1 ? '' : 's'}: ${CELLS.bad.slice(0, 4).join('; ')}` : TK ? `Every cell the field draws equals the engine’s (${who}): prastāra 672, BAV 84, trikoṇa 84, ekādhipatya 84, SAV 12` : `Every determined cell equals the engine’s (${who}, computed for a working noon Lagna): prastāra ${672 - CELLS.open}; ${CELLS.open} open cells, all the Lagna’s; the engine’s BAV 84 and SAV 12 inside the field’s ranges`);
  const lg = TK ? K.rule.STD.lagna(Math.max(Math.abs(sdiff(LAGNA_LON, c.lagna.lon)), drawnLagnaErr(S))) : null;
  const n = KX.checks.length, ok = KX.checks.filter((x) => x.ok).length;
  const data = K.rule.check(`Kakṣyā data ${ok}/${n}`, KX.ok && ok === n, `tools/gen_05-kakshya-field.py cross-checks (oracle vs the engine, series, slot entries${TK ? '' : ', Lagna candidates over the birth date'}): ${KX.checks.filter((x) => !x.ok).map((x) => x.name).join('; ') || 'all pass'}`);
  const inv = K.rule.check('Invariants', AE.invariantsOk === true, `ashtakavarga.invariantsOk = ${AE.invariantsOk} (${who})`);
  return [sav, bav, slots, cells, lg, K.rule.STD.oracle(), data, inv].filter(Boolean);
}
/** The rule, its source and the variant tags for the state the field shows. Every state carries the BAV table, the
    glyph and the rekhā convention (the field and its tables draw a point and an empty place the same way in every
    state). A tag's short form keeps "name value" (never a bare value, never a dangling = or :). `keep`: a tag the
    ladder never merges (the BAV table in force, and under Śodhana the unverified occupants rule, §1.9). The kakṣyā
    order is written in the labels' script (LB.graha). */
const ORDER_HTML = LB.hi ? `<span lang="${LB.lang}">${esc(ORDER.map((x) => LB.graha(x)).join(' '))}</span>` : ORDER.join(' ');
/** The three reduction rules in force for Śodhana (the settings, not what fired: the hub and the numerals' titles say
    what each step did to the row on screen), each in the rule line's tags as its condition and the value the Settings
    view gives it: long `trikoṇa, two zeros: no change`, short `two zeros: no change` (never a bare value or a
    condition dropped); the title keeps `setting = value` and the rule's source. The equal case with one sign occupied
    is a convention (BPHS does not state it), marked as the rule line marks one. */
const SHOD_RULES = () => { const tz = AVS.trikona.twoZerosRule, ek = AVS.ekadhipatya; const lc = (x) => x.charAt(0).toLowerCase() + x.slice(1);
  const EQ = { emptyToZero: 'empty → 0', noChange: 'kept' }; const eqW = EQ[ek.equalOneOccupied] || lc(setLabel('equalOneOccupied', ek.equalOneOccupied));
  return {
    tz: { t: `trikoṇa, two zeros: ${lc(setLabel('twoZerosRule', tz))}`, short: `two zeros: ${lc(setLabel('twoZerosRule', tz))}`, title: `Setting in force. Trikoṇa: two zeros (strength.ashtakavarga.trikona.twoZerosRule) = ${setLabel('twoZerosRule', tz)} (${tz}): BPHS ch. 67 vv. 1–5; strength §A4` },
    eg: { t: `ekādhipatya, empty sign greater: ${lc(setLabel('emptyGreaterRule', ek.emptyGreaterRule))}`, short: `empty greater: ${lc(setLabel('emptyGreaterRule', ek.emptyGreaterRule))}`, title: `Setting in force. Ekādhipatya: empty sign greater (strength.ashtakavarga.ekadhipatya.emptyGreaterRule) = ${setLabel('emptyGreaterRule', ek.emptyGreaterRule)} (${ek.emptyGreaterRule}): BPHS ch. 68; PVR §12.7.2 rule 3(b); strength §A5` },
    eq: { t: `ekādhipatya, equal, one occupied: ${eqW}`, short: `equal, one occupied: ${eqW}`, title: `Convention, setting in force. Ekādhipatya: equal, one occupied (strength.ashtakavarga.ekadhipatya.equalOneOccupied) = ${setLabel('equalOneOccupied', ek.equalOneOccupied)} (${ek.equalOneOccupied}): BPHS ch. 68 does not state the equal case with one sign occupied; this is a secondary-reference rule (PYJ), required to reproduce PVR’s Exercise 22 (strength §A5)` } }; };
function ruleSpec(i) {
  const variant = AVS.bavVariant; const ek = AVS.ekadhipatya;
  const glyphTag = { grp: 'disp', t: GLYPH === 'digit' ? 'empty = blank' : 'empty = dot', short: GLYPH === 'digit' ? 'empty blank' : 'empty dot', title: `display.av.pointGlyph = ${GLYPH}: the field draws a stroke for a point and ${GLYPH === 'digit' ? 'nothing' : 'a dot'} for an empty slot; the tables print ${GLYPH === 'digit' ? '1 and leave the empty place blank' : 'a stroke and a dot'}${st.active === 'stamp' ? '; during the Stamp a row’s empty slots show as it is stamped' : ''}` };
  const conv = { grp: 'disp', t: 'rekhā = point', short: 'rekhā point', kind: 'conv', title: `Convention. ${RULE_CONV}` };
  const bavTag = { t: `BAV ${setLabel('bavVariant', variant)}`, keep: true, title: `BAV tables (strength.ashtakavarga.bavVariant) = ${setLabel('bavVariant', variant)} (${variant}): BPHS ch. 66 tables, strength §A1–A2; oracle strength.bav_houses` };
  if (st.active === 'shodhana') {
    const what = [
      `${sa('Śodhana')} of each BAV row: ${sa('trikoṇa')} (BPHS ch. 67), then ${sa('ekādhipatya')} (BPHS ch. 68); never of SAV`,
      `${sa('Śodhana')}: ${sa('trikoṇa')} BPHS ch. 67, ${sa('ekādhipatya')} BPHS ch. 68`,
      `${sa('Śodhana')}: BPHS ch. 67–68`,
      `${sa('Śodhana')}`][i];
    const nodes = /Nodes/i.test(setLabel('occupants', ek.occupants));
    // the reduction rules lead (they decide the numerals on screen), the occupants rule with them; then the BAV
    // variant and the display tags
    const R = SHOD_RULES();
    return { what, source: 'strength §A4–A5', n: 4, tags: [
      { grp: 'shod', t: R.tz.t, short: R.tz.short, title: R.tz.title },
      { grp: 'shod', t: R.eg.t, short: R.eg.short, title: R.eg.title },
      { grp: 'shod', t: R.eq.t, short: R.eq.short, kind: 'conv', title: R.eq.title },
      // §1.9: an UNVERIFIED engine component carries [unverified] on the line, the component in its title (--caution,
      // as the app's Unverified badge: the word says which)
      { t: `nodes ${nodes ? 'occupy' : 'do not occupy'}: unverified`, short: 'unverified', kind: 'unv', keep: true, title: `Unverified. Ekādhipatya occupants (strength.ashtakavarga.ekadhipatya.occupants) = ${setLabel('occupants', ek.occupants)} (${ek.occupants}): whether Rāhu and Ketu occupy a sign for ekādhipatya is UNVERIFIED (strength §A5: PYJ counts them, a secondary source does not; PVR’s data does not discriminate)` },
      bavTag, glyphTag, conv] };
  }
  if (st.active === 'stamp') {
    const what = [
      `Stamp: each contributor’s houses from its natal sign give a point; it lands in that contributor’s ${sa('kakṣyā')} (slot k of 8) of the sign`,
      `Stamp: houses from the contributor’s natal sign → its ${sa('kakṣyā')} in each sign`,
      `Stamp: houses from the contributor → its ${sa('kakṣyā')}`,
      'Stamp'][i];
    return { what, source: 'strength §A1, §A3 · transits §6.1', n: 4, tags: [bavTag, glyphTag, conv] };
  }
  // the wording gives way in order: the phrases the corner key already says (ring, stroke), then the order list
  const what = [
    `${sa('Kakṣyā')} 8 × 3°45′ in the order ${ORDER_HTML} · ring = whose BAV · stroke = a point from the slot’s lord`,
    `${sa('Kakṣyā')} 8 × 3°45′ · order ${ORDER_HTML}`,
    `${sa('Kakṣyā')} 8 × 3°45′`,
    `${sa('Kakṣyā')}`][i];
  const tags = [bavTag, glyphTag, conv];
  if (SAV_BANDS) tags.push({ grp: 'disp', t: 'SAV bands on', short: 'bands on', kind: 'conv', title: `display.av.savBands = true: band B (${SHIP.bandLegend.B}) shaded on each lane, from the SAV 25 mark to the SAV 31 mark · BPHS Ch.72 v.3-5 (display §8.4): ${SHIP.bandLegend.A}, ${SHIP.bandLegend.B}, ${SHIP.bandLegend.C} · interpretive (off by default)` });
  return { what, source: 'transits §6.1', n: 4, tags };
}
/** The rule line at the longest form that fits, by a ladder per view; what gives way first is what is said elsewhere:
    the checks collapse into one "n checks" item (each stays in its title), the source goes (it stays in the title),
    the wording drops the phrases the corner key repeats, then the order list (the prastāra's rows and the loupe give
    it), all while every tag keeps its full form ("empty = blank", "rekhā = point"); only then do the tags take their
    short forms ("name value"), the display tags (the point glyph, the rekhā convention, the SAV bands: display §8.4)
    merge into one "display (n)" chip, and last the wording is the bare noun (Kakṣyā, Stamp, Śodhana).
    During Śodhana the reduction rules decide the numerals on screen, so they lead the line and the display tags merge
    first; the three rules then stay on the line in short form wherever they fit, ahead of the display chip: measured,
    "Śodhana | 3 short rules | unverified | BAV BPHS | display (2) | 8 checks" needs 656 px and the card's line is at
    most 602, so the display chip gives way (the field's corner key says what a stroke is, the prastāra's head what
    a 1 or a rekhā is, and the line's title keeps both tags). Only below that do the rules group, as their own
    "Śodhana rules (3)" chip ("rules (3)" right after the bare word Śodhana), never folded with the display tags.
    A merged chip counts the rules it holds (each in its title, the strongest flag kept); the `keep` tags (BAV
    <variant>, and under Śodhana the unverified occupants rule, §1.9) never merge or go. A line that still does not
    fit is an error, never a cut. The full rule stays in the title. Re-laid only when its content or width changes. */
function ruleLine(el, cks) {
  // its width is read once per mount (st.ruleW), so a SCRUB or motion frame never forces a layout here
  if (!el) return; const RW0 = st.ruleW || (st.ruleW = el.clientWidth); if (!RW0) return; // not laid out (a collapsed card, a hidden side): nothing to fit
  const key = `${RW0}|${st.active || '-'}|${cks.map((x) => `${x.label}${x.ok}`).join(',')}`; if (key === st.ruleKey) return; st.ruleKey = key;
  const fits = () => { const w = el.querySelector('.rl-what'); return el.scrollWidth <= el.clientWidth + 1 && (!w || w.scrollWidth <= w.clientWidth + 0.5); };
  const full = ruleSpec(0);
  for (const t of full.tags) if (t.short && /[=:]\s*$/.test(t.short)) K.util.err(`instrument ${ID}: rule tag short form “${t.short}” ends in “${t.short.trim().slice(-1)}”`);
  const collapse = () => { const cs = [...el.querySelectorAll('.rl-chk')]; const ok = cs.every((x) => !x.classList.contains('fail')); const box = el.querySelector('.rl-checks');
    if (box) box.innerHTML = `<span class="rl-chk${ok ? '' : ' fail'}" title="${esc(cs.map((x) => x.title).join('\n'))}"><b>${cs.length} checks</b>${J.ico(ok ? 'check' : 'x', 's10')}</span>`; };
  const strongest = (m) => (m.some((t) => t.kind === 'unv') ? 'unv' : m.some((t) => t.kind === 'conv') ? 'conv' : undefined);
  // merge the tags of group `grp` into one chip named `name (n)` at the first one's place, n the rules it holds (a
  // chip already merged counts its members), each rule in its title and the strongest flag kept: never a bare word
  const merge = (tags, grp, name) => { const m = tags.filter((t) => t.grp === grp && !t.keep); if (m.length < 2) return tags; const at = tags.indexOf(m[0]);
    const n = m.reduce((a, t) => a + (t.n || 1), 0); const one = { t: `${name} (${n})`, n, grp, kind: strongest(m), title: m.map((t) => t.title).join('\n') };
    const rest = tags.filter((t) => !m.includes(t)); rest.splice(at, 0, one); return rest; };
  const line = (o) => { const r = ruleSpec(o.i); let tags = o.short ? r.tags.map((t) => (t.short ? { ...t, t: t.short } : t)) : r.tags;
    const gone = o.nodisp ? tags.filter((t) => t.grp === 'disp') : []; if (o.nodisp) tags = tags.filter((t) => t.grp !== 'disp');
    if (o.disp) tags = merge(tags, 'disp', 'display'); if (o.grp) tags = merge(tags, 'shod', o.i === r.n - 1 ? 'rules' : 'Śodhana rules');
    el.innerHTML = K.rule.line({ what: r.what, source: r.source, tags, checks: cks }); if (o.col) collapse(); if (o.nosrc) { const src = el.querySelector('.rl-src'); if (src) src.remove(); }
    const wt = el.querySelector('.rl-what'); wt.title = `Rule · ${full.what.replace(/<[^>]+>/g, '')} · ${full.source}${st.active ? '' : ` (${SHIP.kakshyaCite.text}, ${SHIP.kakshyaCite.edition}, as ${SHIP.kakshyaCite.source} states it for KAKSHYA_ORDER)`}${gone.map((t) => `\nDisplay · ${t.title}`).join('')}`; return fits(); };
  const S0 = (i, x = {}) => ({ i, col: 1, nosrc: 1, ...x });
  const head = [{ i: 0 }, { i: 0, col: 1 }, S0(0), S0(1), S0(2)];
  const steps = st.active === 'shodhana'
    ? [...head, S0(2, { disp: 1 }), S0(2, { disp: 1, short: 1 }), S0(3, { disp: 1, short: 1 }), S0(2, { short: 1, nodisp: 1 }), S0(3, { short: 1, nodisp: 1 }),
      S0(2, { disp: 1, short: 1, grp: 1 }), S0(3, { disp: 1, short: 1, grp: 1 }), S0(3, { short: 1, grp: 1, nodisp: 1 })]
    : [...head, S0(2, { short: 1 }), S0(2, { short: 1, disp: 1 }), S0(3, { short: 1, disp: 1 })];
  for (const o of steps) if (line(o)) { st.ruleStep = [o.i, o.col, o.nosrc, o.short, o.disp, o.grp, o.nodisp].map((x) => x || 0).join(''); return; }
  K.util.err(`instrument ${ID}: the rule line does not fit in ${RW0} px even as “${ruleSpec(full.n - 1).what.replace(/<[^>]+>/g, '')}” with its kept tags`);
}

/* ---------------------------------------------------------------------------------------------
   Render: one persistent svg; motion frames replace its visual layer only
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
/** The visual layers, back to front: the kit's six, with the page's own between them, split by what changes when:
    pf (the point cells), line (rings, rims, ticks, the SAV mean), trk (the SAV bars), sl (the sign band's labels)
    and mk (the marks, in NCHUNK chunks) follow the chart and the view, not the instant; line2 (transit slot edges,
    spokes, the loupe's strokes), ink (the loupe's marks), lg (the Lagna radial), text (the hub) and cap (the corner
    captions) follow the instant too. A SCRUB rewrites only the layers and chunks whose markup changed. */
const VIS = ['back', 'fill', 'pf', 'line', 'line2', 'trk', 'ink', 'mk', 'lg', 'sl', 'text', 'cap', 'top'];
const MKI = VIS.indexOf('mk');
/** The visual layers as markup, one string per layer (mk: its chunks, written apart; this page draws no defs). */
function layers(S) { return VIS.map((l) => (l === 'mk' ? '' : S.L[l].join(''))); }
function ensureSvg(el, g) {
  let svg = el.querySelector(':scope > svg.kx-svg');
  if (!svg) {
    // the spoken list (= Copy as text) is the kit's: K.a11y.set writes #sl-kakshya in the card (I6, T-A11Y)
    el.innerHTML = `<svg class="inst kx-svg" role="grid" tabindex="0" data-inst="${ID}" aria-describedby="sl-${ID}"><g class="kx-vis" aria-hidden="true">${VIS.map((l) => `<g class="l-${l}">${l === 'mk' ? '<g></g>'.repeat(NCHUNK) : ''}</g>`).join('')}</g><g class="kx-hit"><g class="kx-hb"></g></g></svg>`;
    svg = el.querySelector('svg'); st.parts = []; st.mk = []; st.hitKey = ''; st.lblKey = ''; st.ad = ''; st.label = '';
    svg.addEventListener('focus', () => { if (svg.matches(':focus-visible') && !st.kbd) { st.kbd = true; render(); } });
    // focus the reader moved out to the page (a click on no control): the kit's restore must not pull it back into
    // the field on the next bus event (it restores focus that a re-draw took; this field's svg is never replaced).
    // A focusin from the row (no hit, no label) clears the kit's memory; a window blur (document.hasFocus false) is
    // left alone, as the browser returns focus itself. (Kit request: restore only when the focused node was removed.)
    svg.addEventListener('focusout', (e) => { if (e.relatedTarget) return;
      setTimeout(() => { const a = document.activeElement; if (!svg.isConnected || !document.hasFocus() || (a && a !== document.body)) return;
        (svg.closest('.irow') || svg.parentElement).dispatchEvent(new FocusEvent('focusin', { bubbles: true })); }, 0); });
  }
  if (+svg.getAttribute('width') !== g.W || +svg.getAttribute('height') !== g.H) { svg.setAttribute('width', g.W); svg.setAttribute('height', g.H); svg.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`); }
  return svg;
}
const tweening = () => { for (const k of K.motion.active.keys()) if (String(k).startsWith(`${ID}:`)) return true; return false; };
function render(o = {}) {
  if (st.rendering) return; st.rendering = true;
  try {
    const el = body(); if (!el) return; const g = geometry(el); st.g = g;
    // Field is drawn wherever its pins stay legible (fieldScale); where a ring's 30° cell would be under 24 px to
    // point at (fieldCellMin) the pointer targets are the twelve sign columns instead (hitMarkup). Below that size
    // the field shows Graha at once (no MORPH: the window changed, not the reader's choice), and the gate's motion
    // trigger for it goes with it
    st.cols = fieldCellMin(g) < K.HIT_MIN;
    const fits = fieldScale(g.k) >= PIN_LEGIBLE;
    if (fits !== st.fieldFits) { const was = st.fieldFits; st.fieldFits = fits; if (window.__motion) { if (fits) window.__motion.mode = modeMotion; else delete window.__motion.mode; }
      if (!fits && (st.mode === 'field' || st.mp > 0)) { stopTween(KEY('mode')); st.mode = 'graha'; st.mp = 0; syncA11y(); if (was !== undefined) announce(`Graha: ${FIELD_WHY}.`); }
      modeButtons(); }
    // the hub's steppers at this size (HUB_F): below it they are omitted and a running one ends at once (no motion:
    // the window changed, not the reader's choice), and their gate triggers go with them
    const hub = g.F >= HUB_F;
    if (hub !== st.hubFits) { const was = st.hubFits; st.hubFits = hub;
      if (window.__motion) { if (hub) Object.assign(window.__motion, MOTION_HUB); else { delete window.__motion.stamp; delete window.__motion.shodhana; } }
      if (!hub && (st.stamp || st.shod)) { for (const k of ['stamp', 'stampx', 'shod']) stopTween(KEY(k)); st.stamp = null; st.shod = null; st.active = null; st.stampQ = 0; st.shodQ = 0; companions(); syncA11y(); if (was !== undefined) announce(HUB_WHY); }
      const ctl = document.querySelector('.kx-ctl'); if (ctl) ctl.classList.toggle('nohub', !hub); stepButtons(); onlyNote(); }
    if (st.lp.ax === null) initLoupe();
    const v = view(); const S = build(g, v); const busy0 = tweening(); const cks = checks(S);
    ruleLine(document.querySelector(`[data-rule="${ID}"]`), cks);
    // fail closed at rest only: a motion frame never replaces the field (focus, the live region and the hit layer
    // stay); a check that fails mid-flight is logged and the frame still draws (its rest frame will withhold)
    if (!busy0 && K.rule.withhold(ID, el, cks, 'beside it')) { st.S = null; withheldText(el); return; }
    if (busy0) for (const ck0 of cks) if (!ck0.ok) K.util.err(`instrument ${ID}: mid-motion check ${ck0.label} failed: ${ck0.detail}`);
    const svg = ensureSvg(el, g);
    // only the layers whose markup changed are replaced: on SCRUB the marks, ticks and bars (static) stay in place
    const parts = layers(S); const vis = svg.firstElementChild.children; for (let i = 0; i < parts.length; i++) if (i !== MKI && parts[i] !== st.parts[i]) { vis[i].innerHTML = parts[i]; st.parts[i] = parts[i]; }
    const ch = mkChunks(S); const mk = vis[MKI].children; for (let j = 0; j < NCHUNK; j++) if (ch[j] !== st.mk[j]) { mk[j].innerHTML = ch[j]; st.mk[j] = ch[j]; }
    // the hit layer: rebuilt only at rest (no tween of this page) and only when its geometry changed, so a press and
    // its release land on the same node and keyboard focus is never on a node that goes away
    const busy = tweening(); const hb = svg.querySelector('.kx-hb');
    const hk = hitKey(g, v); if (hk !== st.hitKey && (!busy || !st.hitKey)) { hb.innerHTML = hitMarkup(g, v, S); st.hitKey = hk; }
    if (!busy) cellLabels(svg, S);
    const field = v.p > 0.5; const tg = v.tg;
    const label = `Kakṣyā field, ${field ? 'all seven bhinnāṣṭakavargas' : `${GR[tg].en}’s (${nm(tg)}) bhinnāṣṭakavarga`} on the sidereal zodiac, ${K.frame.ORIENT_CAP[ORIENT]}${TK ? '' : ', birth time unknown (the Lagna’s kakṣyā open)'}. Arrows move by sign and ring, Enter selects, G switches Graha and Field, D steps, C copies as text`;
    if (label !== st.label) { svg.setAttribute('aria-label', label); st.label = label; }
    const curG = field ? RINGS[st.cur.i !== null ? st.cur.i : tIdx(tg)] : tg; const cell = svg.querySelector(`#kx-c-${curG}-${cursorSign()}`);
    const ad = cell ? cell.id : ''; if (ad !== st.ad) { if (ad) svg.setAttribute('aria-activedescendant', ad); else svg.removeAttribute('aria-activedescendant'); st.ad = ad; }
    st.S = S;
    if (o.force || o.cold) svg.getBoundingClientRect();
    reveal();
    if (o.audit) scheduleAudit(o.cold);
  } finally { st.rendering = false; }
}
/** REVEAL on this field is drawn (rvA: the marks' opacity, tweened by revealTo); the kit's .revealing class on the svg
    has nothing to dim here (no .rv nodes), and is kept in step for the page's other listeners. */
function reveal() { K.companion.applyReveal(); }
function withheldText(el) {
  const m = el.querySelector('.empty.err span'); if (!m) return; const V = window.__verify.instruments[ID];
  m.innerHTML = `<b>Instrument withheld:</b> ${esc(V.withheld)}. The ${sa('Aṣṭakavarga')} grid and the ${sa('prastāra')} beside it are the engine’s output; the transit table is the oracle’s (Swiss Ephemeris).`;
}
/** Coalesce motion frames into one render per animation frame (several tweens may run together). */
function invalidate(o = {}) {
  if (K.motion.frame !== null) { render(o); return; } // test mode (?frame=, __setFrame): every frame is drawn at once
  st.inv = st.inv || {}; if (o.audit) st.inv.audit = true; if (st.raf) return;
  st.raf = requestAnimationFrame(() => { const o2 = st.inv; st.inv = null; st.raf = 0; const t0 = performance.now(); render(o2); recordMs(performance.now() - t0); });
}
function recordMs(ms) { const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); (V.frameMs || (V.frameMs = [])).push(Math.round(ms * 1000) / 1000); if (V.frameMs.length > 600) V.frameMs.shift(); }
/** The full audit runs once the interaction settles (150 ms after the last rest frame, with no tween of this page
    running), never per scrub or hover frame; at once on a cold mount and in test mode. The page's first mount is
    audited in K.boot's after(root), first thing: the same drawing (nothing is drawn between), before data-ready, so
    every finding is in by the time the gate reads it. The audit is a test cost, which the kit takes out of first
    paint for its own audits (K.audit.instrument, K.audit.eq: AUDIT_MS) but has no hook for a page's (kit request);
    run inside the timed mount it counted 4–5 ms of checks as paint. */
function scheduleAudit(now) {
  clearTimeout(st.auditT); st.auditT = 0;
  if (now) { if (!st.booted) { st.coldAudit = true; return; } audit(); return; }
  // test mode: __setFrame(f) moves every tween in turn and each renders; audit once, after the last (a microtask), so
  // a frame is never audited with one tween at f and another still at the previous frame
  if (SYNC) { if (!st.auditQ) { st.auditQ = true; queueMicrotask(() => { st.auditQ = false; audit(); }); } return; }
  st.auditT = setTimeout(() => { st.auditT = 0; if (tweening() || st.raf) { scheduleAudit(); return; } audit(); }, 150);
}
function settle() { if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; const o = st.inv || {}; st.inv = null; render(o); } if (st.auditT) { clearTimeout(st.auditT); st.auditT = 0; audit(); } }
/** Expected counts of the drawing as it stands (T-COUNT). */
function expected(S) {
  const e = { signLabels: 12, lagnaLine: TK ? 1 : 0, focusRing: st.kbd ? 1 : 0 };
  if (S.kx.bars.length) e.savBars = 12;
  if (!st.stamp) for (const g of Object.keys(S.kx.marks)) { e[`marks:${g}`] = TK ? AV.expectedTotals.bav[g] : AV.bavLo[g].reduce((a, b) => a + b, 0); e[`slots:${g}`] = 96; if (!TK) e[`open:${g}`] = 12; }
  if (!st.stamp && Object.values(st.W).every((w) => w === 0 || w === 1)) { if (st.mp >= 1 && !st.shod) e.triangles = SEVEN.filter((g) => S.kx.TR[g]).length; else if (st.mp === 0) e.triangles = S.kx.TR[target()] ? 1 : 0; }
  return e;
}
function audit() {
  const el = body(); const svg = el && el.querySelector('svg.kx-svg'); const S = st.S; if (!svg || !S) return;
  // the audit reads the DOM and never writes it (under reduced motion nothing may change after a motion lands)
  K.audit.instrument(ID, svg, S, { expect: expected(S) }); const V = window.__verify.instruments[ID]; // the kit merges its V into this record
  extraAudits(svg, S, V);
  // T-EQ: the kit's (the SAV numerals, text[data-id], against the grid's SAV row), then this page's own, added to it
  // (known time only: under an unknown birth time the field's SAV is a range and the grid's the working chart's, which
  // eqAudit checks by containment; a reduced grid has no SAV row, and the field then shows no SAV numerals at rest)
  const grid = document.querySelector('.kx-avg'); if (grid && TK && grid.querySelector('tr.sav')) K.audit.eq(ID, svg, grid, ['sav', 'sign']); else V.eqChecked = 0;
  eqAudit(svg, S, V);
  companionRowsAudit();
  const sum = S.kx.p >= 1 ? Object.values(S.kx.marks).reduce((a, b) => a + b, 0) : null; const want = TK ? AV.expectedTotals.sav : SEVEN.reduce((a, g) => a + AV.bavLo[g].reduce((x, y) => x + y, 0), 0);
  if (sum !== null && !st.stamp && Object.keys(S.kx.marks).length === 7 && sum !== want) K.util.err(`instrument ${ID}: T-COUNT Σ marks ${sum} ≠ ${TK ? 'SAV' : 'Σ determined points'} ${want}`);
  V.audits = (V.audits || 0) + 1;
}
/** I1 (the companions kept whole): every row of the three tables lies inside its panel, and every table inside its
    panel's width (never squeezed under its designed columns); the column scrolls when the page leaves it less height
    than its panels (a state's banner, a short window), so no row is ever cut or hidden. */
function companionRowsAudit() {
  const col = document.querySelector('.irow.kx > .icol'); if (!col || !col.getClientRects().length) return;
  if (col.scrollWidth > col.clientWidth + 0.5) K.util.err(`instrument ${ID}: the companion column overflows its width by ${(col.scrollWidth - col.clientWidth).toFixed(1)} px (I1)`);
  for (const sec of col.querySelectorAll('[data-kx-sec]')) { const pb = sec.getBoundingClientRect(); const nm = sec.dataset.kxSec;
    for (const tb of sec.querySelectorAll('table')) { const b = tb.getBoundingClientRect(); if (b.right > pb.right + 2.5 || b.left < pb.left - 2.5) K.util.err(`instrument ${ID}: the ${nm} table (${b.width.toFixed(1)} px) leaves its ${pb.width.toFixed(1)} px panel (I1)`); }
    for (const tr of sec.querySelectorAll('tr')) { const b = tr.getBoundingClientRect(); if (b.bottom > pb.bottom + 0.5) { K.util.err(`instrument ${ID}: the ${nm} table's row “${tr.textContent.trim().slice(0, 12)}” is cut off at its panel's foot (I1)`); break; } } }
}
/** Bars: length 34·k·value/max ± 0.25 px by the spec's formula alone (k = scaleOf(F), not the page's radii), from r 232·k,
    at the mid-angle; slot ticks at multiples of 3°45′ (parsed from the paths); marks from r_in + 3·k (and to
    r_out − 3·k unless a pin stops them); spokes from 130·k and the Lagna from 126·k; every pin ≥ 1.5 px of
    background from every stroke on its frame (edge to edge) and the next point's pin ≥ 1.5 px from the transit's;
    the next point's pin in the slot its record names; the Stamp's pattern (each sign the oracle lists for the
    contributor lies under a drawn point cell); the Lagna radial ≥ 3 px from every construction line. */
function extraAudits(svg, S, V) {
  const f = S.frames.sky; let lenErr = 0, ang = V.angleErrMax || 0; const F = capLayout(S.W, S.H).F; const k = scaleOf(F);
  // every corner text clears the sign band's rim (CAP_CLEAR), whatever it says now
  { const R = F / 2; let m = Infinity; for (const el of svg.querySelectorAll('text.kx-cap')) { const b = el.getBBox(); const dx = Math.max(b.x - f.cx, 0, f.cx - b.x - b.width), dy = Math.max(b.y - f.cy, 0, f.cy - b.y - b.height); m = Math.min(m, Math.hypot(dx, dy) - R); }
    V.capRimMin = m === Infinity ? null : r3(m); if (m < 1) K.util.err(`instrument ${ID}: a corner caption comes ${m.toFixed(2)} px from the sign band's rim (≥ 1; the corners are sized for ${CAP_CLEAR})`); }
  // the hub's envelope (HUB_F): wherever Śodhana is offered its readout has a layout, every row and both steps in a
  // form that fits (I05 r3: from F = 320 to about 360 the full trace did not, and the hub drew nothing)
  if (SHOD_OK) { const L0 = shodLay(scaleOf(HUB_F)); V.shodLinesAtHubF = L0 ? L0.n : 0;
    if (!L0) K.util.err(`instrument ${ID}: the Śodhana readout has no layout at HUB_F = ${HUB_F}: some row's most compact form does not fit the hub, so Śodhana would be offered with no readout`);
    if (F >= HUB_F && !shodLay(k)) K.util.err(`instrument ${ID}: Śodhana is offered at F = ${r3(F)} but its readout has no layout there`); }
  // the SAV bands (display §8.4, as the app names them): the zone is band B's, SAV 25 to the SAV 31 mark, and its key
  // reads band B's range and word as the Aṣṭakavarga view's legend prints them (both generated from the app's source)
  if (SAV_BANDS && S.kx.bars.length) { const z = svg.querySelector('[data-zone="B"]'); const want = `SAV ${SHIP.bandRange.B} (${SHIP.bandWord.B})`;
    const B = SHIP.savBand; const lo = B.indexOf('B'), hi = B.lastIndexOf('B') + 1;
    if (!z || +z.dataset.from !== lo || +z.dataset.to !== hi || lo !== 25 || hi !== 31) K.util.err(`instrument ${ID}: the SAV band zone is ${z ? `${z.dataset.from}–${z.dataset.to}` : 'missing'}, expected band B from 25 to the 31 mark (display §8.4)`);
    const key = [...svg.querySelectorAll('text.kx-cap')].map((el) => el.textContent.replace(/\u00a0/g, ' '));
    if (!st.shod && !st.stamp && !key.some((x) => x.includes(want))) K.util.err(`instrument ${ID}: the SAV band key does not read “${want}” (display §8.4)`); }
  const pts = (d) => [...d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]); const rr = (q) => Math.hypot(q[0] - f.cx, q[1] - f.cy);
  const whole = (el) => !el.closest('g[opacity]');
  for (const el of svg.querySelectorAll('path.savb')) {
    if (!whole(el)) continue;
    const P = pts(el.getAttribute('d')); const a = lerpP(P[0], P[3], 0.5), b = lerpP(P[1], P[2], 0.5);
    const val = +el.dataset.len; const want = specBar(F, val, +el.dataset.max); const got = Math.hypot(b[0] - a[0], b[1] - a[1]);
    lenErr = Math.max(lenErr, Math.abs(got - want)); if (Math.abs(got - want) > 0.25) K.util.err(`instrument ${ID}: bar ${el.dataset.s} ${got.toFixed(2)} px, expected 34·k·${val}/${el.dataset.max} = ${want.toFixed(2)}`);
    if (Math.abs(rr(a) - 232 * k) > 0.25) K.util.err(`instrument ${ID}: bar ${el.dataset.s} starts at r ${rr(a).toFixed(2)}, expected 232·k = ${(232 * k).toFixed(2)}`);
    const e = Math.abs(sdiff(Math.atan2(b[1] - f.cy, b[0] - f.cx) / RAD, f.theta(+el.dataset.lon))); ang = Math.max(ang, e); if (e > 0.01) K.util.err(`instrument ${ID}: bar ${el.dataset.s} off by ${e.toFixed(4)}°`); }
  let nt = 0;
  for (const tk of S.kx.ticks) { const el = svg.querySelector(`[data-k="${tk.k}"]`); if (!el) { K.util.err(`instrument ${ID}: tick path ${tk.k} missing`); continue; }
    const segs = [...el.getAttribute('d').matchAll(/M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)/g)];
    segs.forEach((m, i) => { const x1 = +m[1], y1 = +m[2], x2 = +m[3], y2 = +m[4]; const [x, y] = Math.hypot(x1 - f.cx, y1 - f.cy) > Math.hypot(x2 - f.cx, y2 - f.cy) ? [x1, y1] : [x2, y2];
      const F0 = S.frames[tk.fr] || f; const e = Math.abs(sdiff(Math.atan2(y - F0.cy, x - F0.cx) / RAD, F0.theta(tk.lons[i]))); ang = Math.max(ang, e); nt++; if (e > 0.01) K.util.err(`instrument ${ID}: slot tick off by ${e.toFixed(4)}° at λ ${tk.lons[i]}`); }); }
  // spokes from the field's inner rim (130·k in Field; in Graha the loupe sign's two edges, where its construction
  // lines end 3 px short, from 130·k), the Lagna from 126·k: the innermost piece of each, where the labels and pins
  // drawn over it (1 px clear) and the least piece (the kit's; the Lagna's LG_MIN) let it start
  const inner = {}; for (const el of svg.querySelectorAll('line.fr[data-fr="sky"][data-lon], line.lg-l[data-fr="sky"]')) { const key = el.classList.contains('lg-l') ? 'As' : el.dataset.lon;
    const r = Math.min(rr([+el.getAttribute('x1'), +el.getAttribute('y1')]), rr([+el.getAttribute('x2'), +el.getAttribute('y2')])); inner[key] = Math.min(inner[key] === undefined ? Infinity : inner[key], r); }
  const G0 = radii(k, F / 2); const cons = S.kx.cons && S.kx.cons.length && S.kx.loupe ? S.kx.loupe.s : null; const bx = radialBoxes(S);
  for (const [key, r] of Object.entries(inner)) { const lon = key === 'As' ? LAGNA_LON : +key; const sg = Math.round(lon / 30) % 12;
    const r0 = key === 'As' ? 126 * k : cons !== null && (sg === cons || sg === (cons + 1) % 12) ? 130 * k : Math.max(130 * k, S.kx.rInner);
    const pc = key === 'As' ? lgPieces(f, G0, bx, S.kx.lgObs || []).pcs : piecesOn(f.pt(lon, r0), f.pt(lon, G0.signOut), bx);
    const want = pc.length ? rr(pc[0][0]) : NaN;
    if (!(Math.abs(r - want) <= 0.01)) K.util.err(`instrument ${ID}: ${key === 'As' ? 'the Lagna radial' : `spoke ${key}°`} starts at r ${r.toFixed(2)}, expected ${want.toFixed(2)} (from ${r0.toFixed(2)})`); }
  // independently of K.pieces: every piece of every radial (sky) keeps ≥ LBL_CLEAR px from every text box (the
  // registered box holds the ink) and ≥ INK_CLEAR px from every pin, and each of its ends is explained: the radial's
  // start (r0) or its end (the rim; for the Lagna the band's inner edge, only where the band's labels stand in its
  // way), or the edge of a box it breaks around (the point 0.01 px beyond lies in one)
  { const TB = S.texts.map((t) => t.box), IB = S.ink; let rmin = Infinity, ends = 0;
    const bd = (a, z, B) => { const P = [[B[0], B[1]], [B[2], B[1]], [B[2], B[3]], [B[0], B[3]]]; return polyDist(a, z, P); };
    // the Lagna's other obstacles, read from the DOM: every rekhā stroke (any frame, any opacity; its own width) and
    // every bar quad. Each Lagna piece keeps LG_INK px of background from their ink (I05 r1: polar 96.136°, c2 Ge)
    const LGs = [...svg.querySelectorAll('line.lg-l')]; let lgInk = Infinity; const sgn = (el) => (el.dataset.s === undefined ? '' : ` ${ab(+el.dataset.s)}`);
    const OB = !LGs.length ? [] : [...svg.querySelectorAll('line.rk, line.rk-o')].map((el) => ({ P: [[+el.getAttribute('x1'), +el.getAttribute('y1')], [+el.getAttribute('x2'), +el.getAttribute('y2')]],
      hw: (parseFloat(el.style.strokeWidth) || (el.classList.contains('g') ? 2 : 1.5)) / 2, nm: el.dataset.g ? `the stroke ${el.dataset.g}·${el.dataset.c}${sgn(el)} (${el.dataset.fr})` : 'a key swatch' }))
      .concat([...svg.querySelectorAll('path.savb, path.savx')].map((el) => ({ P: pts(el.getAttribute('d')).slice(0, 4), hw: 0, nm: `the ${el.classList.contains('savx') ? 'open-points extension of the ' : ''}bar of${sgn(el)}` })));
    for (const el of LGs) { const a = [+el.getAttribute('x1'), +el.getAttribute('y1')], z = [+el.getAttribute('x2'), +el.getAttribute('y2')]; const hw = el.classList.contains('w15') ? 0.75 : 0.5;
      const x0 = Math.min(a[0], z[0]) - 4, x1 = Math.max(a[0], z[0]) + 4, y0 = Math.min(a[1], z[1]) - 4, y1 = Math.max(a[1], z[1]) + 4;
      for (const o of OB) { if (o.P.every((q) => q[0] < x0) || o.P.every((q) => q[0] > x1) || o.P.every((q) => q[1] < y0) || o.P.every((q) => q[1] > y1)) continue;
        const d = polyDist(a, z, o.P) - hw - o.hw; lgInk = Math.min(lgInk, d);
        if (d < LG_INK - 0.02) K.util.err(`instrument ${ID}: the Lagna radial comes ${d.toFixed(2)} px from ${o.nm}'s ink (≥ ${LG_INK})`); } }
    V.lagnaInkMin = Number.isFinite(lgInk) ? +lgInk.toFixed(3) : null;
    // an end the build cut beside a stroke (taken there at its widest, RK_HW) or a bar
    const nearOb = (q) => OB.some((o) => polyDist(q, q, o.P) < LG_HW + (o.hw ? RK_HW : 0) + LG_INK + 0.05);
    const inside = (q, isL) => TB.some((B) => q[0] >= B[0] - LBL_CLEAR - 0.05 && q[0] <= B[2] + LBL_CLEAR + 0.05 && q[1] >= B[1] - LBL_CLEAR - 0.05 && q[1] <= B[3] + LBL_CLEAR + 0.05)
      || IB.some((B) => q[0] >= B[0] - INK_CLEAR - 0.05 && q[0] <= B[2] + INK_CLEAR + 0.05 && q[1] >= B[1] - INK_CLEAR - 0.05 && q[1] <= B[3] + INK_CLEAR + 0.05) || (isL && nearOb(q));
    for (const el of svg.querySelectorAll('line.fr[data-fr="sky"][data-lon], line.lg-l[data-fr="sky"]')) { if (!whole(el)) continue; const isL = el.classList.contains('lg-l');
      const lon = isL ? LAGNA_LON : +el.dataset.lon; const nm = isL ? 'the Lagna radial' : `spoke ${lon}°`; const sg = Math.round(lon / 30) % 12;
      let a = [+el.getAttribute('x1'), +el.getAttribute('y1')], z = [+el.getAttribute('x2'), +el.getAttribute('y2')]; if (rr(a) > rr(z)) [a, z] = [z, a];
      for (const B of TB) { const d = bd(a, z, B); rmin = Math.min(rmin, d); if (d < LBL_CLEAR - 0.02) K.util.err(`instrument ${ID}: ${nm} comes ${d.toFixed(2)} px from a text box (≥ ${LBL_CLEAR})`); }
      for (const B of IB) { const d = bd(a, z, B); if (d < INK_CLEAR - 0.02) K.util.err(`instrument ${ID}: ${nm} comes ${d.toFixed(2)} px from a pin (≥ ${INK_CLEAR})`); }
      const r0 = isL ? 126 * k : cons !== null && (sg === cons || sg === (cons + 1) % 12) ? 130 * k : Math.max(130 * k, S.kx.rInner);
      const ra = rr(a), rz = rr(z); const at = (r) => f.pt(lon, r);
      if (Math.abs(ra - r0) > 0.01 && !inside(at(ra - 0.01), isL)) K.util.err(`instrument ${ID}: ${nm} starts at r ${ra.toFixed(2)} (from ${r0.toFixed(2)}) with nothing there to clear`);
      const bandHit = isL && TB.some((B) => bd(at(G0.signIn), at(G0.signOut), grow(B, LBL_CLEAR)) < 1e-6);
      const atRim = Math.abs(rz - G0.signOut) <= 0.01, atBand = isL && Math.abs(rz - G0.signIn) <= 0.01;
      if (atRim && bandHit) K.util.err(`instrument ${ID}: the Lagna radial runs to the rim through the sign band's labels`);
      if (!atRim && !(atBand && bandHit) && !inside(at(rz + 0.01), isL)) K.util.err(`instrument ${ID}: ${nm} ends at r ${rz.toFixed(2)} with nothing there to clear`);
      ends++; }
    V.radialTextMin = +rmin.toFixed(3); V.radialPieces = ends; }
  if (S.kx.cons) for (const [, z] of S.kx.cons) { const e = Math.abs(rr(z) - (130 * k - R0.consGap)); if (e > 0.01 && !(TK && Math.abs(sdiff(f.at(Math.atan2(z[1] - f.cy, z[0] - f.cx) / RAD), LAGNA_LON)) < 3)) K.util.err(`instrument ${ID}: a construction line ends at r ${rr(z).toFixed(2)}, expected 130·k − ${R0.consGap} = ${(130 * k - R0.consGap).toFixed(2)}`); }
  // pins: in the slot their record names; ≥ 1.5 px of background from every stroke (and pin) on their frame
  for (const el of svg.querySelectorAll('[data-fr="sky"][data-tip="1"][data-index]')) { const lon = +el.dataset.lon; const mid = 30 * +el.dataset.sign + SLOT * (+el.dataset.index + 0.5); // data-lon is rounded to 1e-3°
    if (Math.abs(sdiff(lon, mid)) > SLOT / 2 + 0.002) K.util.err(`instrument ${ID}: ${el.dataset.id} at λ ${lon} is outside the slot it names (${ab(+el.dataset.sign)} ${el.dataset.index})`);
    // the value the kit's T-ANG reads (data-lon, at the tip) is the transit's own longitude (the oracle's record at the
    // view instant), in every mode and every frame: a pin is never placed, nor labelled, anywhere else
    const tr0 = S.kx.TR[el.dataset.g]; if (!tr0) { K.util.err(`instrument ${ID}: ${el.dataset.id} drawn with no transit record`); continue; }
    if (Math.abs(sdiff(lon, tr0.lon)) > 0.0006) K.util.err(`instrument ${ID}: ${el.dataset.id} carries λ ${lon}, the transit is at ${r3(tr0.lon)} (a pin stands at its longitude)`); }
  const strokesOf = (fr) => [...svg.querySelectorAll(`line.rk[data-fr="${fr}"], line.rk-o[data-fr="${fr}"]`)].filter(whole).map((el) => { const sw = parseFloat(el.style.strokeWidth) || (el.classList.contains('g') ? 2 : 1.5);
    return { a: [+el.getAttribute('x1'), +el.getAttribute('y1')], b: [+el.getAttribute('x2'), +el.getAttribute('y2')], hw: sw / 2, el }; });
  let pinMin = Infinity, ghostMin = Infinity, inset = 0; const pinsOn = { sky: [], loupe: [] };
  for (const fr of ['sky', 'loupe']) { const SK = strokesOf(fr);
    for (const el of svg.querySelectorAll(`[data-tip][data-fr="${fr}"]`)) { if (!whole(el)) continue; const P = pts(el.getAttribute('d')).slice(0, 3); const ow = +el.dataset.ow || 0; pinsOn[fr].push({ P, ow, el });
      for (const sk of SK) { const d = polyDist(sk.a, sk.b, P) - sk.hw - ow; pinMin = Math.min(pinMin, d);
        if (d < R0.pinClear - 0.02) K.util.err(`instrument ${ID}: a ${el.dataset.tip === 'nx' ? 'next-point' : 'transit'} pin (${el.dataset.g}, ${fr}) comes ${d.toFixed(2)} px from the stroke ${sk.el.dataset.g}·${sk.el.dataset.c} ${ab(+sk.el.dataset.s)} (≥ ${R0.pinClear})`); } }
    const nxs = pinsOn[fr].filter((x) => x.el.dataset.tip === 'nx'), trs = pinsOn[fr].filter((x) => x.el.dataset.tip !== 'nx');
    for (const gq of nxs) for (const tq of trs) { let d = Infinity; for (let i = 0; i < 3; i++) d = Math.min(d, polyDist(gq.P[i], gq.P[(i + 1) % 3], tq.P) - gq.ow - tq.ow); ghostMin = Math.min(ghostMin, d);
      if (d < R0.pinClear - 0.02) K.util.err(`instrument ${ID}: the next-point pin comes ${d.toFixed(2)} px from a transit pin (≥ ${R0.pinClear})`); } }
  // a pin stands as a mark only over its own slot, saying what that slot holds (D4): a solid pin over a point, the
  // --caution outline over an open place; never over a neighbour's stroke, never a hollow (no point) pin
  let covN = 0;
  for (const el of svg.querySelectorAll('[data-fr="sky"][data-cover]')) { if (!whole(el)) { K.util.err(`instrument ${ID}: a pin standing as a mark (${el.dataset.g}) is not drawn whole`); continue; }
    for (const x of el.dataset.cover.split(' ')) { const [g, c0, s, t] = x.split('|'); covN++;
      if (g !== el.dataset.g || +s !== +el.dataset.sign || c0 !== el.dataset.lord || (t === 'p' ? el.dataset.point !== '1' : el.dataset.point !== 'open'))
        K.util.err(`instrument ${ID}: the ${el.dataset.point === '1' ? 'solid' : el.dataset.point === 'open' ? 'open' : 'hollow'} pin of ${el.dataset.g} in ${ab(+el.dataset.sign)} (kakṣyā of ${el.dataset.lord}) hides the ${t === 'p' ? 'point' : 'open'} stroke ${g}·${c0} ${ab(+s)}`); } }
  V.pinMarks = covN;
  // marks (sky, drawn whole): from r_in + 3·k; to r_out − 3·k unless a pin stops them short
  let stubMin = Infinity;
  for (const sk of strokesOf('sky')) { const b = S.kx.bd[tIdx(sk.el.dataset.g)]; if (!b || b.rOut - b.rIn < 12 * k) continue; const r0 = Math.min(rr(sk.a), rr(sk.b)), r1 = Math.max(rr(sk.a), rr(sk.b));
    const e0 = Math.abs(r0 - (b.rIn + R0.inset * k)); inset = Math.max(inset, e0); if (e0 > 0.01) K.util.err(`instrument ${ID}: mark ${sk.el.dataset.g}·${sk.el.dataset.c} ${ab(+sk.el.dataset.s)} starts at r ${r0.toFixed(2)}, expected r_in + 3·k = ${(b.rIn + R0.inset * k).toFixed(2)}`);
    const full = b.rOut - R0.inset * k; if (r1 > full + 0.01) K.util.err(`instrument ${ID}: mark ${sk.el.dataset.g}·${sk.el.dataset.c} ${ab(+sk.el.dataset.s)} ends past r_out − 3·k`);
    else if (r1 < full - 0.01) { const t = f.theta(+sk.el.dataset.lon) * RAD; const B = [f.cx + full * Math.cos(t), f.cy + full * Math.sin(t)];
      if (!S.kx.pins.some((q) => q.amt > 0.001 && polyDist(sk.a, B, q.P) - sk.hw - q.ow < R0.pinClear + 0.05)) K.util.err(`instrument ${ID}: mark ${sk.el.dataset.g}·${sk.el.dataset.c} ${ab(+sk.el.dataset.s)} is cut short with no pin in its way`);
      // D4: what its own slot's pin leaves of a stroke is never a dot (≥ three stroke widths)
      const own = Math.floor(+sk.el.dataset.lon / SLOT + 1e-9); const len = r1 - r0;
      if (S.kx.pins.some((q) => q.amt >= 0.999 && q.slot === own && (q.kind === 'on' || q.kind === 'unk') && q.b === b)) { stubMin = Math.min(stubMin, len);
        if (len < STUB_MIN(sk.hw) - 0.01) K.util.err(`instrument ${ID}: mark ${sk.el.dataset.g}·${sk.el.dataset.c} ${ab(+sk.el.dataset.s)} is a ${len.toFixed(2)} px stub under its own pin (D4: ≥ ${STUB_MIN(sk.hw).toFixed(2)} or left out)`); } } }
  V.ownStubMin = stubMin === Infinity ? null : r3(stubMin);
  if (S.kx.stampCheck) { const { cc, signs } = S.kx.stampCheck; for (const s of signs) { const mid = 30 * s + 15; const cell = S.kx.pat.find((x) => mod360(mid - x.lo) < 30);
    if (!cell || !cell.on) K.util.err(`instrument ${ID}: Stamp ${cc}: sign ${ab(s)} is not under a drawn point cell`); } }
  let lgCons = Infinity; const lgs = S.strokes.filter((x) => x.cls.startsWith('lg-l')); for (const [a, z] of (S.kx.cons || [])) for (const l0 of lgs) for (const sg of l0.segs) lgCons = Math.min(lgCons, segDist(a, z, [sg[0], sg[1]], [sg[2], sg[3]]));
  if (lgCons < 3) K.util.err(`instrument ${ID}: the Lagna radial comes ${lgCons.toFixed(2)} px from a construction line (≥ 3)`);
  // the next point (AV1): its pin at the middle of the slot the record names (T-ANG reads its tip), the lord the
  // slot's (kakṣyā order), the entry longitude on the edge it enters by (forward: the slot's start; retrograde: its
  // end); never drawn for the slot the graha is in now (a re-entry), never on a Field ring
  let nxN = 0;
  for (const el of svg.querySelectorAll('[data-tip="nx"][data-next]')) { nxN++; const g0 = el.dataset.g; const tr = S.kx.TR[g0]; const nx = tr && tr.next;
    if (!nx) { K.util.err(`instrument ${ID}: next point ${g0} drawn without a record`); continue; }
    const lo = 30 * nx.sign + SLOT * nx.index; const mid = lo + SLOT / 2;
    if (+el.dataset.sign !== nx.sign || +el.dataset.index !== nx.index || el.dataset.lord !== nx.lord || ORDER[nx.index] !== nx.lord) K.util.err(`instrument ${ID}: next point ${g0} names ${el.dataset.sign}/${el.dataset.index}/${el.dataset.lord}, record ${nx.sign}/${nx.index}/${nx.lord}`);
    if (Math.abs(sdiff(+el.dataset.lon, mid)) > 2e-3) K.util.err(`instrument ${ID}: next point ${g0} pin at λ ${el.dataset.lon}, not the slot's middle ${mid}`);
    if (nx.sign === tr.sign && nx.index === tr.index) K.util.err(`instrument ${ID}: next point ${g0} drawn on the slot it is in now (a re-entry)`);
    if (S.kx.p >= 1) K.util.err(`instrument ${ID}: next point ${g0} drawn in Field`);
    const edge = lo + (nx.motion === 'r' ? SLOT : 0); if (Math.abs(sdiff(nx.lon, edge)) > 1e-6) K.util.err(`instrument ${ID}: next point ${g0} entry λ ${nx.lon} is not on the slot's ${nx.motion === 'r' ? 'end' : 'start'} (${edge})`); }
  V.nextChecked = nxN; V.pinStrokeMin = pinMin === Infinity ? null : r3(pinMin); V.ghostPinMin = ghostMin === Infinity ? null : r3(ghostMin); V.markInsetErrMax = r3(inset);
  V.angleErrMax = ang; V.savLenErrMax = lenErr; V.slotTicks = nt; V.lagnaConsMin = lgCons === Infinity ? null : r3(lgCons);
}
/** T-EQ: the field (oracle) against the companions cell by cell, and the transit's point against the engine. Adds to
    the kit's count (K.audit.eq, which compared the SAV numerals). Unknown time: a cell is `lo..hi`, an open
    prastāra cell `open`, and the engine (one working noon Lagna) is never the reference for an open cell. */
function eqAudit(svg, S, V) {
  let n = 0; const bad = (m) => K.util.err(`instrument ${ID}: T-EQ ${m}`); const grid = document.querySelector('.kx-avg'), pr = document.querySelector('.kx-pr'), now = document.querySelector('.kx-now');
  if (!grid || !pr || !now) { bad('a companion table is missing'); return; }
  const red = gridRed(); const tg = target();
  const marksAt = (sel) => svg.querySelectorAll(`line.rk[data-fr="sky"]${sel}`).length; const openAt = (sel) => svg.querySelectorAll(`line.rk-o[data-fr="sky"]${sel}`).length;
  // a slot whose stroke a pin stands over (D4: the pin is its mark there) counts as drawn, by the pin's record
  const COV = []; for (const el of svg.querySelectorAll('[data-fr="sky"][data-cover]')) for (const x of el.dataset.cover.split(' ')) { const [g, c0, s, t] = x.split('|'); COV.push({ g, c: c0, s: +s, t }); }
  const covAt = (g, s, c0, t) => COV.filter((x) => x.g === g && x.s === s && (c0 === null || x.c === c0) && x.t === t).length;
  // (a) marks per ring × sign = the grid's BAV cell (engine). Known time: equal. Unknown time: the field draws the
  //     determined strokes and the open ones (the oracle's range lo..hi, checked here too) and the grid prints the
  //     engine's working value, which must lie inside that range. During Śodhana the grid is reduced: the target's raw
  //     row is the prastāra's BAV sum row.
  const inR = (v, lo, hi) => isFinite(v) && v >= lo && v <= hi;
  if (!st.stamp) for (const g of Object.keys(S.kx.marks)) for (let s = 0; s < 12; s++) { const m = marksAt(`[data-g="${g}"][data-s="${s}"]`) + covAt(g, s, null, 'p'), o = openAt(`[data-g="${g}"][data-s="${s}"]`) + covAt(g, s, null, 'o');
    const td = red === null || red === 0 ? grid.querySelector(`td[data-g="${g}"][data-s="${s}"]`) : g === tg ? pr.querySelector(`tr.sum td[data-s="${s}"]`) : null; if (!td && red) continue; n += 2;
    if (rngK([m, m + o]) !== rngK(BV(g, s))) bad(`${g} ${ab(s)}: ${rngK([m, m + o])} marks drawn, oracle ${rngK(BV(g, s))}`);
    if (!td || (TK ? o !== 0 || td.dataset.v !== String(m) : !inR(+td.dataset.v, m, m + o))) bad(`${g} ${ab(s)}: ${rngK([m, m + o])} marks, table ${td && td.dataset.v}`); }
  // (b) the target's marks ↔ its prastāra (every 1 drawn, every open cell drawn open, nothing else); during the Stamp,
  //     the rows stamped so far
  const rowsDone = st.stamp ? (st.stamp.qd >= 1 ? st.stamp.step : st.stamp.step - 1) : NS;
  if (S.kx.marks[tg] !== undefined || st.stamp) for (let j = 0; j < rowsDone; j++) { const lord = ORDER[j]; for (let s = 0; s < 12; s++) { const sel = `[data-g="${tg}"][data-c="${lord}"][data-s="${s}"]`; const m = marksAt(sel) + covAt(tg, s, lord, 'p'), o = openAt(sel) + covAt(tg, s, lord, 'o');
    // an open place (the Lagna's, unknown time) holds whatever the working chart gives it, 0 or 1
    const td = pr.querySelector(`td[data-c="${lord}"][data-s="${s}"]`); n++; const got = o ? 'open' : String(m);
    if (!td || (got === 'open' ? TK || lord !== 'As' || m !== 0 || !/^[01]$/.test(td.dataset.v) : td.dataset.v !== got)) bad(`prastāra ${tg} ${lord} ${ab(s)}: drawn ${got}, table ${td && td.dataset.v}`); } }
  // (c) the numerals and bars ↔ the grid: SAV ↔ its SAV row; Śodhana ↔ the target's row at the grid's reduction
  //     (unknown time: the engine's working SAV inside the drawn range, and that range the oracle's)
  for (const el of svg.querySelectorAll('[data-sav]')) { if (el.closest('g[opacity]')) continue; const td = grid.querySelector(`tr.sav td[data-s="${el.dataset.s}"]`); n++;
    const ends = el.dataset.sav.split('..').map(Number); const lo = ends[0], hi = ends[ends.length - 1];
    if (!td || (TK ? td.dataset.v !== el.dataset.sav : el.dataset.sav !== rngK(SV(+el.dataset.s)) || !inR(+td.dataset.v, lo, hi))) bad(`SAV ${el.dataset.s}: field ${el.dataset.sav}, grid ${td && td.dataset.v}`); }
  for (const el of svg.querySelectorAll('[data-shod]')) { if (el.closest('g[opacity]')) continue; const td = grid.querySelector(`td[data-g="${tg}"][data-s="${el.dataset.s}"]`); n++;
    if (!td || td.dataset.v !== el.dataset.shod || String(red) !== (el.dataset.step || String(red))) bad(`Śodhana ${tg} ${ab(+el.dataset.s)}: field ${el.dataset.shod}, grid ${td && td.dataset.v} (${SHOD_NAME[red]})`); }
  // (d) the next-point marker's slot must be one the engine's prastāra gives a point (a determined cell)
  for (const el of svg.querySelectorAll('[data-tip="nx"][data-next]')) { const g = el.dataset.g; n++; if (AE.prastara[g][el.dataset.lord][+el.dataset.sign] !== 1 || OPEN(g, el.dataset.lord, +el.dataset.sign)) bad(`next point ${g}: ${el.dataset.lord} in ${ab(+el.dataset.sign)} has no point in the engine’s prastāra`); }
  // (e) every graha's next point record (oracle) against the engine: its slot has a point, and no slot the graha
  //     passes through before it (the sky from the transit to the entry, stations included) has one, except the
  //     slot it is in now (and, under unknown time, the Lagna's open slots, which the caption names)
  for (const g of SEVEN) { const tr = S.kx.TR[g]; const nx = tr && tr.next; if (!nx) continue; n++;
    if (AE.prastara[g][nx.lord][nx.sign] !== 1) bad(`next point ${g}: ${nx.lord} in ${ab(nx.sign)} has no point in the engine’s prastāra`);
    const sp = nextSpan(tr, instant()); if (!sp) continue; const cur = 8 * tr.sign + tr.index, ent = 8 * nx.sign + nx.index;
    // the span's ends are the series longitude (held to maxErrorDeg against the oracle) and the entry record: at an
    // entry instant the series may sit that far on the near side of the boundary it has just crossed
    const tol = KX.series[g].maxErrorDeg + 1e-6;
    for (let k0 = Math.floor((sp[0] + tol) / SLOT); k0 <= Math.floor((sp[1] - tol) / SLOT); k0++) { const kk = ((k0 % 96) + 96) % 96; if (kk === cur || kk === ent) continue; const lord = ORDER[kk % 8], sg = Math.floor(kk / 8);
      if (OPEN(g, lord, sg)) continue; n++;
      if (AE.prastara[g][lord][sg] !== 0) bad(`next point ${g}: it passes ${lord} in ${ab(sg)} (a point in the engine’s prastāra) before ${nx.lord} in ${ab(nx.sign)}`); } }
  // (f) the prastāra marks the cell the target's transit stands in (its lord's row, its sign's column)
  { const t0 = S.kx.TR[tg]; const cells = [...pr.querySelectorAll('td.tr')]; n++;
    if (t0 && (cells.length !== 1 || cells[0].dataset.c !== t0.lord || +cells[0].dataset.s !== t0.sign)) bad(`prastāra marks ${cells.map((c) => `${c.dataset.c}·${c.dataset.s}`).join(' ') || 'nothing'}, transit ${tg} is in ${t0.lord}·${t0.sign}`); }
  for (const el of svg.querySelectorAll('[data-fr="sky"][data-tip="1"][data-g]')) { const g = el.dataset.g;
    for (const key of ['sign', 'lord', 'point']) { const td = now.querySelector(`td[data-g="${g}"][data-key="${key}"]`); n++; if (!td || td.dataset.v !== el.dataset[key]) bad(`transit ${g}.${key}: field ${el.dataset[key]}, table ${td && td.dataset.v}`); }
    const sg = +el.dataset.sign; n++;
    if (el.dataset.point === 'open' ? !OPEN(g, el.dataset.lord, sg) : AE.prastara[g][el.dataset.lord][sg] !== +el.dataset.point) bad(`transit ${g}: point ${el.dataset.point}, engine prastāra ${g}·${el.dataset.lord} ${ab(sg)} = ${AE.prastara[g][el.dataset.lord][sg]}`);
    const cell = grid.querySelector(`td.tr[data-g="${g}"]`); n++; if (!cell || cell.dataset.s !== el.dataset.sign) bad(`transit ${g}: grid outlines ${cell && cell.dataset.s}, field ${el.dataset.sign}`); }
  V.eqChecked = (V.eqChecked || 0) + n;
}
/** The spoken list (§1.7 Proof, T-A11Y) and what Copy as text copies: one list (K.a11y.set), from the data and the
    page's state, not from the drawing (a collapsed card still copies). Set when the mode, the focus or the view
    instant changes, in the same task as the change (never by the deferred audit). */
function spokenLines() {
  const field = st.mode === 'field'; const tg = target(); const TR = transits(instant()); const rows = field ? RINGS : [tg]; const out = [];
  out.push(`Kakṣyā field, ${K.frame.ORIENT_CAP[ORIENT]}, ${W0.direction}. ${field ? 'Seven rings, outer to inner Sa Ju Ma Su Ve Me Mo.' : `${GR[tg].en}’s ring, ${bavTotal(tg)} points.`}${TK ? '' : ' The birth time is unknown: the Lagna’s kakṣyā in each sign is open, so each count is a range.'}`);
  for (const g of rows) for (let s = 0; s < 12; s++) out.push(cellName(g, s, TR[g]));
  out.push(`Sarvāṣṭakavarga by sign: ${SIGNS.map((x, s) => `${x.iast} ${rngT(SV(s))}`).join(', ')}; mean ${meanText(savTotal() / 12)}.`);
  const sv = st.shod; if (sv && isNum(sv.to) && SHOD_OK) out.push(`Śodhana of ${GR[sv.tg].en}’s bhinnāṣṭakavarga, ${SHOD_NAME[sv.to]} (step ${sv.to} of 2): ${SIGNS.map((x, s) => `${x.iast} ${SHOD[sv.to][sv.tg][s]}`).join(', ')}; Σ ${SHOD[sv.to][sv.tg].reduce((a, b) => a + b, 0)}${shodSaid(sv.tg, sv.to)}.`);
  const tr = TR[tg];
  if (tr) out.push(`Transit ${GR[tg].en} at ${K.bus.state.instant === 'now' ? 'now' : `${J.fDT(instant(), OFF)} ${ZN}`}: ${SIGNS[tr.sign].iast}, kakṣyā of ${lordEn(tr.lord)}, ${ptWords(tr.point)}${tr.next ? `; next kakṣyā with a point ${J.fDate(tr.next.jd, OFF)}, ${SIGNS[tr.next.sign].iast}, kakṣyā of ${lordEn(tr.next.lord)}${tr.next.motion === 'r' ? ', entered retrograde' : ''}` : ''}${tr.open && (!tr.next || tr.open.jd < tr.next.jd) ? `; before it, ${J.fDate(tr.open.jd, OFF)}, the Lagna’s kakṣyā of ${SIGNS[tr.open.sign].iast}, open` : ''}.`);
  return out;
}
function syncA11y() { const lines = spokenLines(); const key = lines.join('\n'); if (key === st.a11y) return; st.a11y = key; K.a11y.set(ID, lines); }
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** The live region, outside #root (an announcement is not a change of the page). Every sentence starts with a
    capital; `force` re-reads text identical to the last (cleared, then set on the next task, so it is announced). */
function liveEl() { let el = document.querySelector('[data-kx-live]'); if (!el) { el = document.createElement('div'); el.className = 'sr-only'; el.setAttribute('aria-live', 'polite'); el.dataset.kxLive = ''; document.body.appendChild(el); } return el; }
function announce(t, force) { const el = liveEl(); t = cap(t);
  if (t !== st.live) { clearTimeout(st.liveT); el.textContent = t; st.live = t; } else if (force) { el.textContent = ''; clearTimeout(st.liveT); st.liveT = setTimeout(() => { el.textContent = t; }, 30); } }
// a (re)mount re-reads the body's and the rule line's size and re-places the loupe for its size; companions first: T-EQ
// reads them
K.MOUNTS[ID] = () => { st.lp.ax = null; st.size = null; st.ruleW = null; companions(); render({ audit: true, cold: true }); };

/* ---------------------------------------------------------------------------------------------
   Companions: the BAV/SAV grid and the prastāra (engine), the kakṣyā of each transit (oracle). Rebuilt on focus and
   Śodhana steps; on the instant only the cells that carry it change (in place).
   --------------------------------------------------------------------------------------------- */
/** The companions as the Aṣṭakavarga view ships them (src/renderer/src/components/AvGrid.tsx, views/Ashtakavarga.tsx
    Prastara and BandLegend): the engine's values in every state. Under an unknown birth time they are the working
    chart's (one candidate Lagna), marked "varies with birth time" as the app marks them; the ranges over the birth
    date are the instrument's alone, and T-EQ checks that each engine value lies inside its range. */
const LANG = LB.hi ? ` lang="${LB.lang}"` : '';
/** A label in the selected script: a Devanagari label carries its lang (the gate's labels check). */
const lab = (t) => (LB.hi && DEV.test(t) ? `<span lang="${LB.lang}">${esc(t)}</span>` : esc(t));
/** A total's check symbol (AvGrid): the check when it matches, the warning in --negative with its message when not;
    a reduced row keeps the empty slot so the figures' right edges line up. */
const ckHtml = (ok, msg) => (ok ? `<span class="ck ok" role="img" aria-label="matches the expected total">${J.ico('check', 's12')}</span>` : `<span class="ck ko" role="img" aria-label="${esc(msg)}">${J.ico('warn', 's12')}</span>`);
const CK_SLOT = '<span class="ck" aria-hidden="true"></span>';
const VARIES = TK ? '' : `<span class="tag varies" title="${esc(SHIP.varies.title)}">${esc(SHIP.varies.text)}</span>`;
const EXP = AE.expectedTotals;
/** A sign column's head as AvGrid sets it: the two-letter abbreviation (Latin), the name (Devanagari); the Lagna's in
    --lagna under its 2 px bar. Under an unknown birth time no column is the Lagna's (the instrument has none). */
function signHeads() {
  return Array.from({ length: 12 }, (_, s) => { const lg = s === LAGNA_SIGN; const t = LB.hi ? LB.signName(s) : LB.sign(s);
    return `<th scope="col" data-s="${s}"${lg ? ' class="lg"' : ''} title="${esc(`${SIGNS[s].iast} · ${SIGNS[s].en}${lg ? ' (Lagna)' : ''}`)}"><span class="hl"><span class="h1"${LANG}>${esc(t)}</span></span></th>`; }).join('');
}
const trTitle = (g, s) => `transit ${GR[g].en} in ${SIGNS[s].iast} at the view instant (oracle)`;
/** A grid cell's title: the transit standing in it, the Śodhana step that changed it, and under an unknown birth time
    the range the field draws for it. */
function gridTitle(g, s, here) {
  const red = gridRed(); const v = (red === null ? AE.bav : SHOD_E[red])[g][s]; const prev = red ? SHOD_E[red - 1][g][s] : null; const r = BV(g, s);
  return [here ? trTitle(g, s) : '', prev !== null && prev !== v ? `${SHOD_NAME[red]}: ${prev} → ${v}` : '', !TK && r[0] !== r[1] ? `the working chart’s ${v}; ${rngW(r)} over the birth date (the field draws the range)` : ''].filter(Boolean).join('; ');
}
const setTitle = (el, t) => { if (t) { if (el.title !== t) el.title = t; } else el.removeAttribute('title'); };
/** The shipped band legend (BandLegend): three swatches drawn as the SAV row draws its bands, each with its own pattern. */
function bandLegendHtml() {
  return `<ul class="av-legend" aria-label="${esc(SHIP.bandListLabel)}">${['A', 'B', 'C'].map((b) => { const id = `kx-bl-${b.toLowerCase()}`;
    const defs = b === 'B' ? `<defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" class="pat-line"/></pattern></defs>`
      : b === 'C' ? `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" class="pat-dot"/></pattern></defs>` : '';
    return `<li title="${esc(SHIP.bandLegend[b])}"><svg width="18" height="12" aria-hidden="true">${defs}<rect x="0.5" y="0.5" width="17" height="11" class="fill-band fill-band-${b}"/>${b !== 'A' ? `<rect x="0.5" y="0.5" width="17" height="11" fill="url(#${id})"/>` : ''}<rect x="0.5" y="0.5" width="17" height="11" class="sw-ring"/></svg><span>${esc(SHIP.bandRange[b])}<span class="lg-w"> (${esc(SHIP.bandWord[b])})</span></span></li>`; }).join('')}</ul>`;
}
function avGridHtml(TR) {
  const tg = target(); const f = K.bus.state.focus; const selG = f && f.kind === 'graha' ? f.id : null;
  const red = gridRed(); const raw = !red;                                // Śodhana at 0 is the raw table (its totals hold)
  const rows = SEVEN.map((g) => { const vals = (red === null ? AE.bav : SHOD_E[red])[g]; const prev = red ? SHOD_E[red - 1][g] : null; const ts = TR[g] ? TR[g].sign : -1;
    const tot = vals.reduce((a, b) => a + b, 0); const ok = tot === EXP.bav[g]; const msg = `Expected ${EXP.bav[g]}: data integrity error`;
    const totCell = raw ? `<td class="avg-total${ok ? '' : ' bad'}"${ok ? '' : ` title="${esc(msg)}"`}><span class="t">${tot}</span>${ckHtml(ok, msg)}</td>` : `<td class="avg-total"><span class="t">${tot}</span>${CK_SLOT}</td>`;
    return `<tr data-g="${g}"${g === tg ? ' class="on"' : ''}><th scope="row"><button type="button" class="avg-row" data-g="${g}" aria-pressed="${selG === g}"${g === tg ? ' aria-current="true"' : ''} title="${esc(`${GR[g].iast} · ${GR[g].en}: select it and show its prastāra`)}">${lab(LB.graha(g))}</button></th>`
      + vals.map((v, s) => { const t = gridTitle(g, s, s === ts);
        return `<td data-g="${g}" data-s="${s}" data-v="${v}" class="k${STEP(v)}${s === LAGNA_SIGN ? ' lg' : ''}${s === ts ? ' tr' : ''}${prev && prev[s] !== v ? ' chg' : ''}"${t ? ` title="${esc(t)}"` : ''}>${v}</td>`; }).join('')
      + `${totCell}</tr>`; }).join('');
  // the SAV row on the raw table only (a reduced table has none, as the view's Śodhana segment); banded when the
  // display setting (or ?savBands=1) shows the bands, plain figures otherwise
  let savRow = '';
  if (raw) { const tot = AE.sav.reduce((a, b) => a + b, 0); const ok = tot === EXP.sav; const msg = `Expected ${EXP.sav}: data integrity error`;
    savRow = `<tr class="sav"><th scope="row" title="Sarvāṣṭakavarga"><span class="avg-row">SAV</span></th>${AE.sav.map((v, s) => { const b = SAV_BANDS ? SHIP.savBand[v] : null; const r = SV(s);
      const t = [b ? SHIP.bandLegend[b] : '', !TK && r[0] !== r[1] ? `the working chart’s ${v}; ${rngW(r)} over the birth date (the field draws the range)` : ''].filter(Boolean).join('; ');
      return `<td data-s="${s}" data-v="${v}" data-id="sav${s}" data-sav="${v}" data-sign="${s}" class="${b ? `b${b}` : 'pl'}${s === LAGNA_SIGN ? ' lg' : ''}"${t ? ` title="${esc(t)}"` : ''}>${b ? `<span class="kv">${v}</span>` : v}</td>`; }).join('')}<td class="avg-total${ok ? '' : ' bad'}"${ok ? '' : ` title="${esc(msg)}"`}><span class="t">${tot}</span>${ckHtml(ok, msg)}</td></tr>`; }
  const table = `<table class="avg kx-avg" aria-label="Bhinnāṣṭakavarga points by sign${red ? `, after ${red === 1 ? 'trikoṇa' : 'trikoṇa and ekādhipatya'} śodhana` : ''}"><thead><tr><th scope="col" class="avg-corner"><span class="sr-only">Graha</span></th>${signHeads()}<th scope="col" class="avg-total">Total</th></tr></thead><tbody>${rows}${savRow}</tbody></table>`;
  // the foot line (one line in every state), or with the bands on the raw table, the band legend in its place
  const foot = SAV_BANDS && raw ? bandLegendHtml() : `<p class="h-note kx-foot">${esc(red ? (TK ? SHIP.foot.reduced : SHIP.foot.reducedVaries) : TK ? SHIP.foot.checked : SHIP.foot.unknown)}</p>`;
  return table + foot;
}
/** A place in the prastāra as PointMark draws it in a cell: digit 1 and a blank (spoken 0), or a stroke and a dot. */
const prMark = (on) => (GLYPH === 'digit' ? (on ? '<span class="pmark">1</span>' : '<span class="sr-only">0</span>')
  : on ? '<svg class="pmark" width="4" height="12" viewBox="0 0 4 12" role="img" aria-label="a point (rekhā)"><line x1="2" y1="1" x2="2" y2="11" class="rekha"/></svg>'
    : '<svg class="pmark" width="5" height="5" viewBox="0 0 5 5" role="img" aria-label="no point (bindu)"><circle cx="2.5" cy="2.5" r="2.5" class="bindu"/></svg>');
const prTitle = (g, tr) => `transit ${GR[g].en} at the view instant: ${SIGNS[tr.sign].iast}, kakṣyā of ${GR[tr.lord].iast} (oracle)`;
/** A prastāra cell's title: the target's transit standing in it; under an unknown birth time the Lagna's row is the
    working chart's, which the field draws open. */
function prCellTitle(tg, lord, s, t0) {
  const here = t0 && t0.lord === lord && t0.sign === s;
  return [here ? prTitle(tg, t0) : '', !TK && lord === 'As' ? 'the working chart’s Lagna; over the birth date this place is open (the field draws it open)' : ''].filter(Boolean).join('; ');
}
function prastaraHtml(TR) {
  const tg = target(); const P = AE.prastara[tg]; const t0 = TR[tg];
  const stp = st.active === 'stamp' && st.stamp ? stampShown() : 0; const rowCls = (j) => (!stp ? '' : j === stp - 1 ? 'rv' : j >= stp ? 'pend' : '');
  const rows = ORDER.map((lord, j) => { const marks = P[lord]; const tot = marks.reduce((a, b) => a + b, 0); const rc = rowCls(j);
    return `<tr data-c="${lord}"${rc ? ` class="${rc}"` : ''}><th scope="row" title="${esc(lord === 'As' ? 'Lagna' : `${GR[lord].iast} · ${GR[lord].en}`)}">${lab(LB.graha(lord))}</th>`
      + marks.map((m, s) => { const here = t0 && t0.lord === lord && t0.sign === s; const t = prCellTitle(tg, lord, s, t0);
        return `<td data-c="${lord}" data-s="${s}" data-v="${m}" class="${m ? 'on' : 'off'}${here ? ' tr' : ''}"${t ? ` title="${esc(t)}"` : ''}>${prMark(m === 1)}</td>`; }).join('')
      + `<td class="tot"><span class="t">${tot}</span>${CK_SLOT}</td></tr>`; }).join('');
  const sums = Array.from({ length: 12 }, (_, s) => ORDER.reduce((a, l) => a + P[l][s], 0)); const okAll = sums.every((v, s) => v === AE.bav[tg][s]);
  const sumRow = `<tr class="sum"><th scope="row" title="${esc(`Column sums; each equals the bhinnāṣṭakavarga of ${GR[tg].iast}`)}">BAV</th>${sums.map((v, s) => `<td data-s="${s}" data-v="${v}"${v === AE.bav[tg][s] ? '' : ` class="bad" title="BAV shows ${AE.bav[tg][s]}: data integrity error"`}>${v}</td>`).join('')}`
    + `<td class="tot${okAll ? '' : ' bad'}"><span class="t">${sums.reduce((a, b) => a + b, 0)}</span><span class="ck ${okAll ? 'ok' : 'ko'}" role="img" aria-label="${okAll ? 'every column equals the BAV row' : 'a column differs from the BAV row'}">${J.ico(okAll ? 'check' : 'warn', 's12')}</span></td></tr>`;
  return `<table class="pr pr-${GLYPH} kx-pr" aria-label="${esc(`Prastāra of ${GR[tg].iast}: contributors in kakṣyā order by sign`)}"><thead><tr><th scope="col"><span class="sr-only">Contributor</span></th>${signHeads()}<th scope="col" class="tot">Total</th></tr></thead><tbody>${rows}${sumRow}</tbody></table>`;
}
/** A transit's place in its graha's prastāra, in the glyphs of the Transits view's Kakṣyā column (1 or blank; rekhā
    and bindu). One difference, deliberate: in the Lagna's kakṣyā under an unknown birth time the shipped column prints
    the working (noon) chart's 0 or 1 under its "varies with birth time" tag, where this table (the oracle's, labelled
    so) prints the place open, as the field draws it (a dotted --caution stroke): which it is depends on the Lagna. */
const openMark = '<span class="op" role="img" aria-label="open: the birth time is unknown"></span>';
const mark = (v) => (v === null ? openMark : GLYPH === 'digit' ? (v ? '1' : '<span class="sr-only">0</span>') : v ? '<span class="pmk" role="img" aria-label="a point (rekhā)"></span>' : '<span class="bdk" role="img" aria-label="no point (bindu)"></span>');
function nowHtml(TR) {
  const tg = target();
  const head = SEVEN.map((g) => `<th scope="col" data-g="${g}" class="${g === tg ? 'sel' : ''}" title="${esc(`${GR[g].iast} · ${GR[g].en}`)}">${lab(LB.graha(g))}</th>`).join('');
  const cell = (g, key, v, html, title) => `<td data-g="${g}" data-key="${key}" data-v="${v}" class="${[key === 'point' ? (v === '1' ? 'pt' : v === 'open' ? 'op' : 'no') : '', g === tg ? 'sel' : ''].filter(Boolean).join(' ')}"${title ? ` title="${esc(title)}"` : ''}>${html}</td>`;
  const row = (key, label, fn) => `<tr data-row="${key}"><th scope="row">${label}</th>${SEVEN.map((g) => { const tr = TR[g]; return tr ? fn(g, tr) : `<td data-g="${g}" data-key="${key}" class="${g === tg ? 'sel' : ''}">–</td>`; }).join('')}</tr>`;
  return `<table class="kxt r20 kx-now" aria-label="Kakṣyā of each transit at the view instant (oracle)">${`<colgroup><col style="width:60px">${'<col>'.repeat(7)}</colgroup>`}<thead><tr><th scope="col"><span class="sr-only">Fact</span></th>${head}</tr></thead><tbody>`
    + row('sign', 'Rāśi', (g, tr) => cell(g, 'sign', String(tr.sign), `<span class="${tr.sign === LAGNA_SIGN ? 'lg' : ''}"${LANG}>${esc(LB.sign(tr.sign))}</span>`, `${GR[g].en} at ${J.dm(tr.lon)} ${SIGNS[tr.sign].iast}`))
    + row('lord', sa('Kakṣyā'), (g, tr) => cell(g, 'lord', tr.lord, `<span class="${tr.lord === 'As' ? (TK ? 'lg' : 'cau') : ''}"${LANG}>${esc(LB.graha(tr.lord))}</span>`, `kakṣyā ${tr.index + 1} of 8: ${GR[tr.lord].iast} (${lordEn(tr.lord)})`))
    + row('point', 'Point', (g, tr) => cell(g, 'point', ptKey(tr.point), mark(tr.point === null ? null : tr.point === 1),
      `${ptWords(tr.point)} in ${GR[g].en}’s prastāra${tr.next ? `; next kakṣyā with a point: ${J.fDT(tr.next.jd, OFF)} ${ZN} (${SIGNS[tr.next.sign].iast}, ${GR[tr.next.lord].iast}${tr.next.motion === 'r' ? ', retrograde' : ''})` : ''}`))
    + '</tbody></table>';
}
/** The grid's head note: the convention (raw), or the Śodhana step the grid shows. */
const NOTE_GRID = () => { const red = gridRed();
  return red === null ? `<span title="${esc(RULE_CONV)}">points (rekhā) by sign</span>` : red === 0 ? `<span title="${esc('Śodhana, before its first step: each row is the bhinnāṣṭakavarga as computed, so the fixed totals still hold')}">${esc(SHOD_NAME[0])}</span>`
    : `<span title="${esc(`Each row ${SHOD_NAME[red]} (${SHOD_SRC[red]}); a reduced table has no SAV row and no fixed totals, as the Aṣṭakavarga view’s Śodhana segment`)}">${esc(SHOD_NAME[red])} · ${esc(SHOD_SRC[red])}</span>`; };
/** Write a panel's new markup over its old one in place: the same elements keep their identity (a row head with
    keyboard focus stays the focused node, whatever the moment the table is rewritten), only what changed is touched. */
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b); return; }
  if (a.nodeType === 3) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.nodeType !== 1) return;
  for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
  for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  const A = [...a.childNodes], B = [...b.childNodes];
  if (A.length !== B.length) { a.replaceChildren(...B); return; }
  for (let i = 0; i < A.length; i++) morph(A[i], B[i]);
}
function writePanel(el, html) {
  if (!el) return; const t = document.createElement('div'); t.innerHTML = html;
  if (el.childNodes.length !== t.childNodes.length) { el.replaceChildren(...t.childNodes); return; }
  const A = [...el.childNodes], B = [...t.childNodes]; for (let i = 0; i < A.length; i++) morph(A[i], B[i]);
}
function companions() {
  const TR = transits(instant()); const tg = target(); st.gridView = shodView();
  writePanel(document.querySelector('[data-kx-panel="grid"]'), avGridHtml(TR));
  const gn = document.querySelector('.kx-gnote'); if (gn) { const h = NOTE_GRID(); if (gn.innerHTML !== h) gn.innerHTML = h; }
  writePanel(document.querySelector('[data-kx-panel="prastara"]'), prastaraHtml(TR));
  const n = document.querySelector('[data-kx-panel="now"]'); if (n) { st.nowH = nowHtml(TR); writePanel(n, st.nowH); }
  const who = document.querySelector('.kx-who'); if (who) { const h = `<b${LANG}>${esc(LB.graha(tg))}</b> <span${LB.hi ? LANG : ' lang="sa-Latn"'}>${esc(LB.grahaName(tg))}</span>`; if (who.innerHTML !== h) who.innerHTML = h; who.title = `${GR[tg].iast} · ${GR[tg].en}`; }
  instantNote();
  companionHover();
}
function instantNote() { const when = document.querySelector('.kx-when'); if (when) { const h = K.bus.state.instant === 'now' ? 'now' : num(`${J.fDT(instant(), OFF)} ${ZN}`); if (when.innerHTML !== h) when.innerHTML = h; } }
/** The view instant changed: move the transit outline in the grid and the prastāra, rewrite the transit table. */
function companionsInstant(TR) {
  const grid = document.querySelector('.kx-avg');
  if (grid) for (const g of SEVEN) { const s = TR[g] ? TR[g].sign : -1; const old = grid.querySelector(`td.tr[data-g="${g}"]`);
    if (old && +old.dataset.s === s) continue; if (old) { old.classList.remove('tr'); setTitle(old, gridTitle(g, +old.dataset.s, false)); }
    const td = s >= 0 && grid.querySelector(`td[data-g="${g}"][data-s="${s}"]`); if (td) { td.classList.add('tr'); setTitle(td, gridTitle(g, s, true)); } }
  const pr = document.querySelector('.kx-pr'); const tg = target(); const t0 = TR[tg];
  if (pr) { const old = pr.querySelector('td.tr'); const td = t0 && pr.querySelector(`td[data-c="${t0.lord}"][data-s="${t0.sign}"]`);
    if (old !== td) { if (old) { old.classList.remove('tr'); setTitle(old, prCellTitle(tg, old.dataset.c, +old.dataset.s, null)); } if (td) td.classList.add('tr'); }
    if (td) setTitle(td, prCellTitle(tg, t0.lord, t0.sign, t0)); }
  const n = document.querySelector('[data-kx-panel="now"]'); if (n) { const h = nowHtml(TR); if (st.nowH !== h) { writePanel(n, h); st.nowH = h; } }
  instantNote();
}
/** REVEAL in the companions: a sign → its column (head and cells) in both tables; a ring (graha) → its grid row; a
    slot → its prastāra cell. */
function companionHover() {
  // the keyboard cursor links as hover does (its sign's column; in Field its ring's row comes by the REVEAL)
  const h = st.hover || (st.kbd && !st.active ? { s: cursorSign() } : null); const rv = K.bus.state.reveal; const rg = rv && rv.kind === 'graha' ? rv.id : null;
  document.querySelectorAll('.kx-p .hc, .kx-p .hx, .kx-avg tr.rv').forEach((e) => e.classList.remove('hc', 'hx', 'rv'));
  if (rg) document.querySelectorAll(`.kx-avg tr[data-g="${rg}"]`).forEach((e) => e.classList.add('rv'));
  if (!h || h.s === undefined) return;
  document.querySelectorAll(`.kx-avg [data-s="${h.s}"], .kx-pr [data-s="${h.s}"]`).forEach((e) => e.classList.add('hc'));
  if (h.k !== undefined && (h.g || target()) === target()) { const td = document.querySelector(`.kx-pr td[data-c="${ORDER[h.k]}"][data-s="${h.s}"]`); if (td) td.classList.add('hx'); }
}

/* ---------------------------------------------------------------------------------------------
   Motion: MORPH (mode), REVEAL cross-fade (focus, hover swap of the loupe), SHIFT (loupe), DERIVE (Stamp, Śodhana),
   SCRUB (instant). Every tween is keyed with the kit (so ?frame= and __setFrame freeze it) and interruptible: a new
   input continues from what is on screen.
   --------------------------------------------------------------------------------------------- */
/** A tween of several phases on one clock, each with its verb's duration and easing (§1.6). apply(q[], p) gets each
    phase's eased progress. */
function phased(key, verbs, apply, done) {
  stopTween(key); const ds = verbs.map((vb) => K.motion.ms(vb)); const es = verbs.map(easeOf); const T = ds.reduce((a, b) => a + b, 0);
  const tw = { key, verb: verbs.join('+'), cancelled: false, value: 0 };
  const at = (p) => { const t = p * T; let s0 = 0; const q = ds.map((d, j) => { const r = d <= 0 ? (t >= s0 ? 1 : 0) : es[j](clamp01((t - s0) / d)); s0 += d; return p >= 1 ? 1 : r; }); tw.value = p; apply(q, p); };
  return drive(tw, T, at, done);
}
/** Run a registered tween (tw.applyAt) over T ms; in test mode (?frame=) it is frozen at the frame. */
function drive(tw, T, at, done) {
  tw.applyAt = at; K.motion.active.set(tw.key, tw);
  if (K.motion.frame !== null) { at(K.motion.frame); return tw; }
  if (T <= 0) { at(1); K.motion.active.delete(tw.key); if (done) done(); return tw; }
  // a tween started from an input event can see a frame stamped before it began: p never goes below 0. tw.t0 (a
  // retarget) starts the clock at the frame the tween it replaces last painted, where its start value was drawn
  const t0 = tw.t0 != null ? tw.t0 : performance.now();
  const step = (now) => { if (tw.cancelled) return; tw.ts = now; const p = clamp01((now - t0) / T); at(p); if (p < 1) tw.raf = requestAnimationFrame(step); else { K.motion.active.delete(tw.key); if (done) done(); } };
  tw.raf = requestAnimationFrame(step); return tw;
}
/** Stop a tween of this page (the kit's run() cancels only when the same key starts again). */
function stopTween(key) { const tw = K.motion.active.get(key); if (tw) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(key); } }
/** Field mode draws seven 14·k rings; a ring's 30° cell is a pointer target where its bounding box is 24 × 24 px
    (I6; k ≥ 0.765, F ≥ 466). Smaller fields (1280 beside the 488 px grid, F 365; 1366 under an unknown birth time,
    whose state banner takes height from the card; short windows) still draw Field: their pointer targets are the
    twelve sign columns (hitMarkup). Each cell's box is exact: its four corners and the points where its outer arc
    meets a screen axis (the arc's extremes; the inner arc's lie inside the outer's), once per size. */
function fieldCellMin(g) {
  const key = `${g.W}x${g.H}`; if (st.fcm && st.fcm.key === key) return st.fcm.v;
  const f = skyFrame(g); let m = Infinity;
  for (let i = 0; i < RINGS.length; i++) { const ro = g.k * (R0.fieldOut - R0.ringW * i), ri = ro - g.k * R0.ringW;
    for (let s = 0; s < 12; s++) { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      const P = [f.pt(30 * s, ri), f.pt(30 * s, ro), f.pt(30 * s + 30, ri), f.pt(30 * s + 30, ro)]; const th0 = f.theta(30 * s);
      for (let a = 0; a < 360; a += 90) { const d = mod360(f.sense * (a - th0)); if (d < 30) P.push(f.pt(30 * s + d, ro)); }
      for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      m = Math.min(m, x1 - x0, y1 - y0); } }
  st.fcm = { key, v: m }; return m;
}
const FIELD_WHY = 'Field needs a larger window: its seven rings would be too thin to read here. Graha shows one ring at a time (↑ ↓ or the grid’s row heads)';
const modeMotion = () => setMode(st.mode === 'field' ? 'graha' : 'field');
const loupeMotion = () => { st.pin = (loupeSign() + 3) % 12; loupeShift(); };
/** The MORPH __perf times: the mode switch, or the loupe's SHIFT where Field is not offered. [tween name, start]. */
const perfMotion = () => (st.fieldFits === false ? ['loupe', loupeMotion] : ['mode', modeMotion]);
function setMode(mode) {
  if (mode === 'field' && st.fieldFits === false) { announce(`${FIELD_WHY}.`, true); sayOnly(); return; }
  // a focus cross-fade on the Graha ring finishes first (≤ 120 ms): its marks share one band, a MORPH needs one ring each
  if (K.motion.active.has(KEY('fade')) && st.mp === 0 && !st.geomBlend) { st.pendMode = mode; return; }
  if (mode === 'field' && st.active) endSteppers();          // the stepper fades out alongside the MORPH
  if (st.mode === mode && !K.motion.active.has(KEY('mode'))) return;
  if (mode === 'field' && st.preview) { st.cur.i = tIdx(st.preview); st.preview = null; K.bus.reveal(null, 'key'); }
  st.mode = mode; const to = mode === 'field' ? 1 : 0;
  K.motion.run(KEY('mode'), 'MORPH', st.mp, to, (v, p) => { st.mp = p >= 1 ? to : v; invalidate({ audit: p >= 1 }); });
  // the focus follows at once (its weights tween with the MORPH); the loupe SHIFTs to the sign the cursor now names
  // (a ↓ preview committed by G moves it off the previewed graha's sign)
  modeButtons(); applyFocus(true); if (!st.active) loupeShift(); syncA11y();
  announce(mode === 'field' ? 'Field: seven rings, outer to inner Sa Ju Ma Su Ve Me Mo.' : `Graha: ${GR[drawnTarget()].en}’s ring.`);
}
/** The mode switch. Where Field cannot be drawn legibly (fieldScale) the switch is omitted (.nofield), never shown
    disabled: Graha is then the only form, and a note in the switch's place says so (`Graha only`, why in its title;
    under HUB_F also that Stamp and Śodhana are off). G (or D there) says why aloud and marks the note (.said) until
    the next key or press, so the answer is on screen too (I05 r2: it went to the live region only). */
function modeButtons() {
  const sw = document.querySelector('.kx-sw'); if (sw) sw.classList.toggle('nofield', st.fieldFits === false); onlyNote();
  document.querySelectorAll('[aria-label="Kakṣyā mode"] button').forEach((b) => { const on = b.dataset.v === st.mode; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); }
function onlyNote() {
  const el = document.querySelector('.kx-only'); if (!el) return; const hub = st.hubFits !== false;
  const t = st.fieldFits === false ? (hub ? 'Graha only' : 'Graha only · no Stamp, Śodhana') : ''; if (el.textContent !== t) el.textContent = t;
  const ti = st.fieldFits === false ? `${FIELD_WHY}.${hub ? '' : ` ${HUB_WHY}`}` : ''; if (el.title !== ti) el.title = ti;
  if (!t) el.classList.remove('said'); }
/** G or D where what it asks for is not offered: the note says so on screen as the live region does aloud. */
function sayOnly() { const el = document.querySelector('.kx-only'); if (el && el.textContent) el.classList.add('said'); }
function unsay() { const el = document.querySelector('.kx-only.said'); if (el) el.classList.remove('said'); }
function forceGraha() { if (st.mode === 'field' || st.mp > 0) { st.mode = 'graha'; K.motion.run(KEY('mode'), 'MORPH', st.mp, 0, (v, p) => { st.mp = p >= 1 ? 0 : v; invalidate({ audit: p >= 1 }); }); modeButtons(); syncA11y(); } }

/* -- the loupe ---------------------------------------------------------------------------------------------- */
function initLoupe() { if (st.lp.ax === null) { const s = loupeSign(); st.lp = { ax: 30 * s + 15, from: s, to: s, fa: 1, pend: s, sw: null }; } }
const axisRunning = () => K.motion.active.has(KEY('loupe'));
/** SCRUB: the loupe follows the transit's sign at once (a SCRUB is never tweened). */
function loupeSnap() { const s = loupeSign(); if (s === st.lp.to && !axisRunning()) return false; stopTween(KEY('loupe')); Object.assign(st.lp, { ax: 30 * s + 15, from: s, to: s, pend: s, u: 1 }); return true; }
/** The whole fan's opacity back to full (REVEAL_IN 120 ms); it replaces a swap in flight. */
function fanFade(to, done) {
  if (st.lp.fa === to && !K.motion.active.has(KEY('lpfa'))) { if (done) done(); return; }
  st.lp.sw = null;
  K.motion.run(KEY('lpfa'), to > st.lp.fa ? 'REVEAL_IN' : 'REVEAL_OUT', st.lp.fa, to, (v, p) => { st.lp.fa = p >= 1 ? to : v; invalidate({ audit: p >= 1 && to === 1 }); }, done);
}
/** Hover: REVEAL, opacity only (§1.6): one tween, out (REVEAL_OUT 80 ms) where the fan is, then in (REVEAL_IN 120 ms)
    at the hovered sign, the axis moving while the fan is invisible. A pointer sweeping across signs during the out
    phase only retargets the pending sign, so the fan never spins; back on the sign it is leaving, it fades back in. */
function loupeSwap() {
  const s = loupeSign(); st.lp.pend = s;
  if (axisRunning()) return loupeShift();
  if (s === st.lp.to) { if (st.lp.fa < 1) fanFade(1); return false; }
  if (K.motion.active.has(KEY('lpfa')) && st.lp.sw === 'out') return true;
  const f0 = st.lp.fa; st.lp.sw = 'out';
  phased(KEY('lpfa'), ['REVEAL_OUT', 'REVEAL_IN'], ([a, b], p) => {
    if (st.lp.sw === 'out' && (a >= 1 || b > 0)) {
      // a frame that skips past the out phase's end still paints the fan at 0 before the axis moves (real time only)
      if (st.lp.fa > 0 && p < 1 && K.motion.frame === null) { st.lp.fa = 0; invalidate(); return; }
      const t = st.lp.pend; Object.assign(st.lp, { ax: 30 * t + 15, from: t, to: t }); st.lp.sw = 'in'; }
    st.lp.fa = p >= 1 ? 1 : st.lp.sw === 'in' ? b : f0 * (1 - a); invalidate({ audit: p >= 1 });
  }, () => { st.lp.sw = null; });
  return true;
}
/** SHIFT (arrows, selection, Esc): from the drawn axis along the shorter arc. The first SHIFT eases in (standard);
    a retarget continues at the fan's present speed (a cubic from that speed to rest), so tapping → never stalls.
    A sign the axis is crossing stays the "from" sign only if it was already showing in full. */
function loupeShift() {
  const s = loupeSign(); if (st.lp.fa < 1) fanFade(1); st.lp.pend = s; if (s === st.lp.to) return false;
  const ax0 = st.lp.ax; const sAx = Math.floor(mod360(ax0) / 30) % 12; const ax1 = ax0 + sdiff(30 * s + 15, ax0);
  const prev = K.motion.active.get(KEY('loupe')); const v0 = prev && prev.vel ? prev.vel() : 0;
  st.lp.from = sAx === st.lp.from || sAx === st.lp.to ? sAx : null; st.lp.to = s;
  stopTween(KEY('loupe')); const T = K.motion.ms('SHIFT'); const D = ax1 - ax0;
  let m0 = v0 * T; m0 = Math.sign(m0) === Math.sign(D) ? Math.sign(D) * Math.min(Math.abs(m0), 3 * Math.abs(D)) : Math.max(-Math.abs(D), Math.min(Math.abs(D), m0));
  const herm = Math.abs(m0) > 1e-9;
  const pos = (u) => (herm ? (2 * u ** 3 - 3 * u ** 2 + 1) * ax0 + (u ** 3 - 2 * u ** 2 + u) * m0 + (-2 * u ** 3 + 3 * u ** 2) * ax1 : ax0 + D * easeStd(u));
  const tw = { key: KEY('loupe'), verb: 'SHIFT', cancelled: false, value: 0, t0: prev && prev.ts != null ? prev.ts : null };
  tw.vel = () => { const u = tw.value, a = Math.max(0, u - 1e-3), b = Math.min(1, u + 1e-3); return b > a && T > 0 ? (pos(b) - pos(a)) / ((b - a) * T) : 0; };
  st.lp.u = 0;
  drive(tw, T, (u) => { tw.value = u; st.lp.u = u; st.lp.ax = u >= 1 ? ax1 : pos(u); if (u >= 1) st.lp.from = s; invalidate({ audit: u >= 1 }); });
  return true;
}

/* -- the focus: weights tween (REVEAL_IN), so every focus-dependent mark and label shares one clock ------------ */
function onFocus() {
  endSteppers();
  st.preview = null; st.cur.i = tIdx(target()); companions(); stepButtons(); syncA11y(); // companions first: the frame's audit (T-EQ) reads them
  applyFocus();
}
/** The drawn ring follows the focus (or the ↑/↓ preview): its marks, transit, next point, the loupe's content and
    every label naming the graha cross-fade by weight; in Field the washes and labels do. During a MORPH the ring
    geometry blends by the same weights. The loupe SHIFTs to the new target's sign. */
function applyFocus(quiet) {
  const tg = drawnTarget(); st.tgDrawn = tg; if (st.mode === 'graha') st.cur.i = tIdx(tg);
  if (SEVEN.some((g) => Math.abs(st.W[g] - (g === tg ? 1 : 0)) > 1e-9)) {
    if (K.motion.active.has(KEY('mode'))) st.geomBlend = true;
    const from = SEVEN.map((g) => st.W[g]), to = SEVEN.map((g) => (g === tg ? 1 : 0));
    K.motion.run(KEY('fade'), 'REVEAL_IN', from, to, (v, p) => { SEVEN.forEach((g, i) => { st.W[g] = p >= 1 ? to[i] : Math.max(0, v[i]); }); if (p >= 1) st.geomBlend = false; invalidate({ audit: p >= 1 }); },
      () => { if (st.pendMode) { const m = st.pendMode; st.pendMode = null; setMode(m); } });
  }
  if (quiet) return;
  if (!loupeShift()) invalidate({ audit: true });
}
function clearPreview() { if (!st.preview) return; st.preview = null; K.bus.reveal(null, 'key'); applyFocus(); }
function commitPreview() { if (!st.preview) return; const g = st.preview; st.preview = null; K.bus.reveal(null, 'key'); K.bus.select({ kind: 'graha', id: g }, 'key'); }

/* -- steppers ----------------------------------------------------------------------------------------------- */
/** End the stepper: both fade back to rest (Stamp: its hub and colouring out, then the ring's marks, the loupe and
    the next point in; Śodhana: from the view on screen back to SAV), so the last frame equals a cold render. */
function endSteppers(fast) {
  const was = st.active; if (!was) return;
  st.active = null; st.shodQ = 0; st.stampQ = 0; st.stampRestart = false;
  if (was === 'stamp') stampExit(); else shodExit(fast);
  loupeSnap(); stepButtons(); companions();
}
function endActive() { endSteppers(); }
/** Stamp (R6): every contributor takes three user-advanced steps, each one verb of ≤ 480 ms: appear (its pattern
    fades in with house 1 on Meṣa while the previous one fades out: REVEAL_OUT 80 + REVEAL_IN 120), rotate (MORPH 480:
    house 1 turns to the contributor's natal sign), drop (DERIVE 480: its points fall into its kakṣyā of every sign).
    D runs the next step (a step in flight lands at once first); ⇧D runs the last one backwards. Unknown birth time:
    the seven grahas are stamped; the Lagna's row is open (its points are counted, their places are not known). */
const PHASE = ['appear', 'rotate', 'drop'];
function stepStamp(dir = 1) {
  if (st.hubFits === false) { if (dir > 0) { announce(HUB_WHY, true); sayOnly(); } return; }
  if (st.active !== 'stamp') {
    if (dir < 0) return;
    // D while the last Stamp's exit runs: the new Stamp starts when the exit lands (≤ 200 ms), so the marks it had
    // stamped never cut from whole to the exit's fade (test mode, a frozen clock: at once, from the exit's frame)
    if (st.stamp && st.stamp.exit && K.motion.active.has(KEY('stampx')) && K.motion.frame === null) { st.stampRestart = true; return; }
    commitPreview(); endSteppers(true); // Śodhana hands over in the Stamp's first phase (REVEAL_OUT)
    const ex = st.stamp && st.stamp.exit ? st.stamp.exit : null; stopTween(KEY('stampx'));
    st.active = 'stamp'; st.lastStep = 'stamp'; forceGraha();
    st.stamp = { tg: target(), step: 1, ph: 0, prev: 'rest', o: ex ? 1 - ex.i : 0, i: 0, qr: 0, qd: 0, exit: null };
    stepButtons(); companions(); runPhase(0); return;
  }
  // a step in flight: a press the same way queues behind it (each press counted: three D run three steps); the other
  // way turns it round from the frame on screen (⇧D mid-drop lifts the marks from where they are). In test mode
  // (?frame=, a frozen clock) the step lands at once instead.
  if (stampRunning()) { const tw = K.motion.active.get(KEY('stamp')); const back = !!(tw && tw.back);
    if (K.motion.frame !== null) landPhase();
    else if ((dir < 0) === back) { st.stampQ += dir; return; }
    else { stopTween(KEY('stamp')); st.stampQ = 0; const sp0 = st.stamp;
      if (dir < 0) { stampBack(); return; }
      sp0.back = false; stepButtons(); companions(); runPhase(sp0.ph); return; } }
  const sp = st.stamp;
  if (dir < 0) { stampBack(); return; }
  if (sp.ph < 2) { sp.ph++; stepButtons(); companions(); runPhase(sp.ph); return; }
  if (sp.step >= NST) { endSteppers(); return; }
  st.stamp = { tg: sp.tg, step: sp.step + 1, ph: 0, prev: sp.step === 0 ? 'zero' : 'pat', o: 0, i: 0, qr: 0, qd: 0, exit: null }; stepButtons(); companions(); runPhase(0);
}
const stampRunning = () => K.motion.active.has(KEY('stamp'));
/** Run one phase of the current contributor (forward). */
function runPhase(ph) {
  const sp = st.stamp;
  if (ph === 0) { const o0 = sp.o, i0 = sp.i; phased(KEY('stamp'), ['REVEAL_OUT', 'REVEAL_IN'], ([a, b], p) => { if (st.stamp !== sp) return; sp.o = o0 + (1 - o0) * a; sp.i = i0 + (1 - i0) * b; invalidate({ audit: p >= 1 }); }, () => { stampAnnounce(); stampQueued(); }); return; }
  const key = ph === 1 ? 'qr' : 'qd';
  K.motion.run(KEY('stamp'), ph === 1 ? 'MORPH' : 'DERIVE', sp[key], 1, (v, p) => { if (st.stamp !== sp) return; sp[key] = p >= 1 ? 1 : v; invalidate({ audit: p >= 1 }); }, () => { stampAnnounce(); stampQueued(); });
}
/** A D pressed while a Stamp step ran: it acts now that the step has landed. */
function stampQueued() { const d = Math.sign(st.stampQ); if (!d || st.active !== 'stamp') { st.stampQ = 0; return; } st.stampQ -= d; stepStamp(d);
}
/** A phase in flight lands where it was heading (its values set, no motion). */
function landPhase() {
  const sp = st.stamp; const tw = K.motion.active.get(KEY('stamp')); const back = !!(tw && tw.back); stopTween(KEY('stamp'));
  if (back) { if (sp.ph === 2) sp.qd = 0; else if (sp.ph === 1) sp.qr = 0; else { sp.i = 0; sp.o = 0; } stampBackDone(); return; }
  if (sp.ph === 0) { sp.o = 1; sp.i = 1; } else if (sp.ph === 1) sp.qr = 1; else sp.qd = 1; invalidate({ audit: true });
}
/** ⇧D: the last phase backwards (drop lifts, rotation turns back, the pattern hands back to the previous one). */
function stampBack() {
  const sp = st.stamp; if (sp.step === 0) return;
  sp.back = true; stepButtons(); companions(); // the counter and the prastāra row name the step it heads to
  if (sp.ph === 2 || sp.ph === 1) { const key = sp.ph === 2 ? 'qd' : 'qr'; const tw = K.motion.run(KEY('stamp'), sp.ph === 2 ? 'DERIVE' : 'MORPH', sp[key], 0, (v, p) => { if (st.stamp !== sp) return; sp[key] = p >= 1 ? 0 : v; invalidate({ audit: p >= 1 }); }, () => stampBackDone()); if (tw) tw.back = true; return; }
  sp.prev = sp.step >= 2 ? 'pat' : 'zero'; const i0 = sp.i, o0 = sp.o;
  const tw = phased(KEY('stamp'), ['REVEAL_OUT', 'REVEAL_IN'], ([a, b]) => { if (st.stamp !== sp) return; sp.i = i0 * (1 - a); sp.o = o0 * (1 - b); invalidate(); }, () => stampBackDone()); if (tw) tw.back = true;
}
function stampBackDone() {
  const sp = st.stamp; if (!sp || !sp.back) return; sp.back = false;
  if (sp.ph > 0) sp.ph--; else { const n = sp.step - 1; st.stamp = { tg: sp.tg, step: n, ph: 2, prev: n <= 1 ? 'zero' : 'pat', o: 1, i: 1, qr: 1, qd: 1, exit: null }; }
  stepButtons(); companions(); invalidate({ audit: true }); stampAnnounce(true); stampQueued();
}
/** The step the Stamp's counter and prastāra name: during ⇧D of an appear phase, the step it heads back to. */
function stampShown() { const sp = st.stamp; return sp.step - (sp.back && sp.ph === 0 ? 1 : 0); }
function stampExit() {
  const sp = st.stamp; if (!sp || sp.exit) return; stopTween(KEY('stamp')); sp.exit = { o: 0, i: 0 };
  phased(KEY('stampx'), ['REVEAL_OUT', 'REVEAL_IN'], ([a, b], p) => { if (st.stamp !== sp) return; sp.exit.o = a; sp.exit.i = b; invalidate({ audit: p >= 1 }); },
    () => { if (st.stamp === sp) st.stamp = null; companions(); invalidate({ audit: true }); if (st.stampRestart) { st.stampRestart = false; if (!st.active) stepStamp(1); } });
  announce('Stamp ended: the ring shows all its points again.');
}
function stampAnnounce(back) { const s = st.stamp; if (!s || st.active !== 'stamp') return; const tg = s.tg; const pre = back ? `Back to ${s.step ? `step ${s.step} of ${NST}, ${PHASE[s.ph]}` : 'the start'}: ` : '';
  if (s.step === 0) { announce(`${pre}Stamp for ${GR[tg].en}: press D for the first contributor.`, back); return; }
  const cc = ORDER[s.step - 1]; const run = stampRun(tg, s.step); const total = bavTotal(tg); const sign = SIGNS[KX.natalSigns[cc]].iast;
  const what = s.ph === 0 ? `${cap(lordEn(cc))}’s houses ${KX.offsets[tg][cc].join(', ')} give ${GR[tg].en} a point; D turns house 1 to its sign, ${sign}.`
    : s.ph === 1 ? `House 1 on ${sign}; D drops its ${KX.stamp[tg][cc].length} points into the kakṣyā of ${lordEn(cc)}.`
      : `${KX.stamp[tg][cc].length} points into the kakṣyā of ${lordEn(cc)}: ${run} of ${total}${!TK && s.step === NST ? `; the Lagna’s ${lagnaPts(tg)} are open (birth time unknown)` : ''}.`;
  announce(`${pre}${what}`, back); }
/** Śodhana: D steps raw → trikoṇa → ekādhipatya (DERIVE, numerals and bars cross-fade in place; the grid follows the
    step); D at the last step, esc, G or a new focus fade back to SAV from the view on screen; ⇧D steps back. */
function stepShod(dir = 1) {
  if (!SHOD_OK) { if (dir > 0) announce(SHOD_WHY, true); return; }
  // never a Śodhana without its readout: the envelope audit proves a layout from HUB_F up (it errs if not), and a
  // press where there is none is refused as under HUB_F
  if (st.hubFits === false || (st.g && st.active !== 'shodhana' && !shodLay(st.g.k))) { if (dir > 0) { announce(HUB_WHY, true); sayOnly(); } return; }
  if (st.active !== 'shodhana') { if (dir < 0) return; commitPreview(); endSteppers(); st.active = 'shodhana'; st.lastStep = 'shodhana'; forceGraha();
    const sv = st.shod; if (sv && sv.to === 'sav') { const SA = shodAlphas(sv); const n = isNum(sv.from) ? sv.from : 0; shodRun({ tg: sv.tg, from: 'sav', to: n, q: isNum(SA.view) ? (1 + SA.a) / 2 : (1 - SA.a) / 2 }); return; }
    shodRun({ tg: target(), from: 'sav', to: 0, q: 0 }); return; }
  if (K.motion.active.has(KEY('shod'))) { st.shodQ = dir; return; } // a step in flight finishes; the press queues
  const cur = st.shod.to;
  if (dir > 0) { if (cur === 2) { endSteppers(); return; } shodRun({ tg: st.shod.tg, from: cur, to: cur + 1, q: 0 }); }
  else { if (cur === 0) { endSteppers(); return; } shodRun({ tg: st.shod.tg, from: cur, to: cur - 1, q: 0 }); }
}
/** Back to SAV from what is on screen: a reduced view keeps its opacity and fades out, then the SAV view (and the
    loupe) fade in; if SAV is already partly back, it continues in. */
function shodExit(fast) {
  const sv = st.shod; if (!sv || (sv.to === 'sav' && K.motion.active.has(KEY('shod')) && !fast)) return;
  const SA = shodAlphas(sv); const vb = fast ? 'REVEAL_OUT' : 'DERIVE'; // fast: the Stamp takes the hub over
  if (isNum(SA.view)) shodRun({ tg: sv.tg, from: SA.view, to: 'sav', q: (1 - SA.a) / 2 }, vb);
  else shodRun({ tg: sv.tg, from: isNum(sv.from) ? sv.from : isNum(sv.to) ? sv.to : 0, to: 'sav', q: (1 + SA.a) / 2 }, vb);
}
function shodRun(o, verb = 'DERIVE') {
  stopTween(KEY('shod')); st.shod = o; stepButtons(); companions();
  K.motion.run(KEY('shod'), verb, o.q, 1, (v, p) => { if (st.shod !== o) return; o.q = p >= 1 ? 1 : v; if (shodView() !== st.gridView) companions(); invalidate({ audit: p >= 1 }); }, () => {
    if (st.shod !== o) return;
    if (o.to === 'sav') { st.shod = null; if (st.active === 'shodhana') st.active = null; stepButtons(); companions(); render({ audit: true }); announce('Śodhana ended: the sign band shows Sarvāṣṭakavarga again.'); return; }
    o.from = o.to; announce(`${GR[o.tg].en}, ${SHOD_NAME[o.to]} (step ${o.to} of 2): Σ ${SHOD[o.to][o.tg].reduce((a, b) => a + b, 0)}${shodSaid(o.tg, o.to)}.`, true);
    if (st.shodQ) { const d = st.shodQ; st.shodQ = 0; stepShod(d); } });
}
/** The field's least size for the hub's steppers: the Stamp's offset ring and the Śodhana readout keep their unscaled
    10–11 px text inside the Lagna radial's start (126·k). The Stamp's clears it from F ≈ 300 px; the Śodhana readout,
    in its compact forms (shodForms: the trines or pairs reduced, sign before → after, the nodes' flag), from F = 318
    (Latin) and 320 (?labels=hi) over the three known-time states (2 lines under its title and sum), its full forms
    from F ≈ 350–365. Below HUB_F (1366 × 660: F 303; under the polar state's banner 1280 × 800: F 313) both are omitted.
    extraAudits holds this envelope (fail closed): a Śodhana layout at HUB_F, so at every larger F (shodLay only gains
    room as k grows, and k grows with F), and at the size drawn; a page that broke it errs in every gate load. */
const HUB_F = 320;
const HUB_WHY = 'Stamp and Śodhana need a larger field than this window leaves: the hub is too small for their counts.';
const SHOD_WHY = 'Śodhana reduces each graha’s whole row; with the birth time unknown the Lagna’s kakṣyā leaves every row open, so there is no row to reduce.';
function stepButtons() {
  const sb = document.querySelector('.kx-step[data-step="stamp"]'), hb = document.querySelector('.kx-step[data-step="shodhana"]'); const nav = document.querySelector('.kx-nav');
  if (sb) { const sp = st.active === 'stamp' && st.stamp; const n = sp ? stampShown() : 0; sb.setAttribute('aria-pressed', String(!!sp)); sb.querySelector('.n').textContent = `${n}/${NST}`;
    sb.setAttribute('aria-label', `Stamp, contributor ${n} of ${NST}${sp && n ? `, ${PHASE[sp.back && sp.ph === 0 ? 2 : sp.ph]}` : ''}`); sb.classList.toggle('dkey', st.active !== 'shodhana'); }
  if (hb) { const n = st.active === 'shodhana' && st.shod && isNum(st.shod.to) ? st.shod.to : 0; hb.setAttribute('aria-pressed', String(st.active === 'shodhana')); hb.querySelector('.n').textContent = `${n}/2`; hb.setAttribute('aria-label', `Śodhana, step ${n} of 2`); hb.classList.toggle('dkey', st.active === 'shodhana'); }
  if (nav) {
    // a stepper that ends while the keyboard is in its nav hands focus to its own button, so focus never falls to body
    if (!st.active && nav.contains(document.activeElement)) { const b = document.querySelector(`.kx-step[data-step="${st.lastStep || 'stamp'}"]`); if (b) b.focus(); }
    // while a stepper runs its back / esc take the mode switch's place in the title row (one cell, never over the title)
    const sw = nav.closest('.kx-sw'); if (sw) sw.classList.toggle('on', !!st.active);
    const seg = sw && sw.querySelector('.seg'); if (seg) { if (st.active) { if (seg.contains(document.activeElement)) { const b0 = nav.querySelector('button'); if (b0) b0.focus(); } seg.setAttribute('aria-hidden', 'true'); seg.querySelectorAll('button').forEach((b) => { b.tabIndex = -1; }); } else { seg.removeAttribute('aria-hidden'); modeButtons(); } }
    nav.setAttribute('aria-hidden', String(!st.active)); nav.querySelectorAll('button').forEach((b) => { b.tabIndex = st.active ? 0 : -1; }); }
  fitTitle();
}
/** The title row at the card's width (the 1280 card is 399 px): the full row; else the title's Devanagari gloss gives
    way (kx-t1); else an idle stepper's count, which reads 0 (kx-t2: its label and title keep "0 of 8"); else, while a
    stepper runs, the other stepper (kx-t3: esc ends the run and brings it back). Measured as the kit's spill audit
    measures it; only these classes are written. */
function fitTitle() {
  const h = document.querySelector(`.icard[data-inst="${ID}"]:not(.ic-collapsed) > .ic-h`); if (!h || !h.clientWidth) return;
  const ladder = ['kx-t1', 'kx-t2', 'kx-t3']; const fits = () => h.scrollWidth <= h.clientWidth + 0.5;
  h.classList.remove(...ladder); for (const c of ladder) { if (fits()) return; h.classList.add(c); }
}
function setHover(h) {
  const key = (x) => (x ? `${x.s}|${x.g || ''}|${x.k === undefined ? '' : x.k}` : '');
  if (key(h) === key(st.hover)) return; st.hover = h; companionHover();
  if (!st.active) loupeSwap(); invalidate({ audit: true });
}
/** REVEAL: in Field, every other graha's marks tween toward dimmed (one clock). Graha mode draws one ring, so it
    never dims (revealing another graha would dim the only ring on screen); the loupe's readout names the revealed
    graha's count instead. */
function revealTo() {
  const rv = K.bus.state.reveal; const id = rv && rv.kind === 'graha' ? rv.id : null; const dimOthers = !!id && st.mode === 'field';
  const to = SEVEN.map((g) => (dimOthers && g !== id ? 1 : 0)); const from = SEVEN.map((g) => st.rvd[g]);
  // already there: a tween still running toward another target (a reveal undone within one pointerover) stops here
  if (from.every((x, i) => x === to[i])) { if (K.motion.active.has(KEY('rv'))) { stopTween(KEY('rv')); SEVEN.forEach((g, i) => { st.rvd[g] = to[i]; }); } invalidate({ audit: true }); return; }
  K.motion.run(KEY('rv'), dimOthers ? 'REVEAL_IN' : 'REVEAL_OUT', from, to, (v, p) => { SEVEN.forEach((g, i) => { st.rvd[g] = v[i]; }); invalidate({ audit: p >= 1 }); });
}
function setInstant(jd) {
  const w = KX.window; const v = jd === 'now' ? 'now' : Math.min(w.endJdUt, Math.max(w.startJdUt, jd));
  K.bus.setInstant(v, 'key');
}
/** The transit sentence for the live region once the instant settles (outside #root: a held key reads once). */
function announceInstant() {
  clearTimeout(st.annT); st.annT = setTimeout(() => { const tg = drawnTarget(); const tr = transitOf(tg, instant()); if (!tr) return;
    announce(`${K.bus.state.instant === 'now' ? 'Now' : `At ${J.fDT(instant(), OFF)} ${ZN}`}: ${GR[tg].en} in ${SIGNS[tr.sign].iast}, kakṣyā of ${lordEn(tr.lord)}, ${ptWords(tr.point)}.`); }, 250);
}
/** The event stepper (I5: an instrument's own event, never a second instant): the view instant to the target's
    previous / next kakṣyā entry inside the data window (oracle records). */
function stepEntry(dir) {
  const g = drawnTarget(); const t = entryNear(g, instant(), dir);
  if (t === null) { announce(`No ${dir > 0 ? 'later' : 'earlier'} kakṣyā entry of ${GR[g].en} in the data window.`, true); return; }
  setInstant(t);
}

/* ---------------------------------------------------------------------------------------------
   Wiring: kit selection (click / Enter on [data-hit], hover REVEAL), the field's own pointer and keys, the
   companions' hover, the view instant (SCRUB: the time bar and the event stepper), the title-row controls. Copy as
   text is the card's (K.a11y.copy); C in the field does the same.
   --------------------------------------------------------------------------------------------- */
function wire(root) {
  K.companion.link(root, c, () => onFocus());
  st.cur.i = tIdx(target());
  K.bus.on((type) => {
    if (type === 'reveal') { companionHover(); revealTo(); }
    if (type !== 'instant') return;
    // SCRUB: never tweened; the companions' transit cells, the frame and the spoken list in one timed step
    // the field first (it measures text), then the companions and the spoken list (they only write), so no frame
    // reads layout after a write
    K.motion.scrub(KEY('scrub'), () => { const TR = transits(instant()); if (!st.active && !st.hover && st.pin === null) loupeSnap(); render({ audit: true }); companionsInstant(TR); syncA11y(); const el = body(); if (el) el.getBoundingClientRect(); });
    announceInstant();
  });
  const mount = body();
  mount.addEventListener('pointermove', (e) => { const svg = mount.querySelector('svg.kx-svg'); setHover(hoverAt(e, svg)); });
  mount.addEventListener('pointerleave', () => setHover(null));
  const kbdOff = () => { if (!st.kbd && !st.preview) return; st.kbd = false; if (st.preview) clearPreview();
    if (st.keyReveal) { st.keyReveal = false; K.bus.reveal(null, 'key'); } companionHover(); invalidate({ audit: true }); };
  mount.addEventListener('pointerdown', kbdOff);
  // a click on a cell is an explicit choice: the keyboard cursor continues from it (hover never moves it)
  mount.addEventListener('click', (e) => { if (!e.target.closest) return; const col = e.target.closest('.hit.col'); if (col) { st.pin = +col.dataset.s; return; }
    const cell = e.target.closest('[role="gridcell"]'); if (!cell) return; st.pin = +cell.dataset.s; st.cur.i = tIdx(cell.dataset.gid); });
  mount.addEventListener('focusout', (e) => { if (st.rendering) return; if (!mount.contains(e.relatedTarget)) kbdOff(); });
  mount.addEventListener('keydown', (e) => {
    if (!e.target.closest || !e.target.closest('svg.kx-svg')) return; if (e.metaKey || e.ctrlKey || e.altKey) return;
    const field = st.mode === 'field'; let used = true;
    // a stepper hides the cursor: the arrows are consumed (no hidden state change) and say how to go on
    if (st.active && /^Arrow/.test(e.key)) { e.preventDefault(); announce('Stepping: D for the next step, Escape to leave.', true); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const s = cursorSign(); st.pin = (s + (e.key === 'ArrowRight' ? 1 : 11)) % 12; st.hover = null; }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { const d = e.key === 'ArrowUp' ? -1 : 1;
      if (field) { st.cur.i = Math.max(0, Math.min(RINGS.length - 1, (st.cur.i === null ? tIdx(target()) : st.cur.i) + d)); const g = RINGS[st.cur.i];
        st.keyReveal = true; K.bus.reveal({ kind: 'graha', id: g }, 'key');   // its grid row, the other rings dimmed (as hover)
        announce(`${GR[g].en}’s ring, ${bavTotal(g)} points.${g === target() ? '' : ' Enter selects it.'}`); }
      else { // Graha: ↑/↓ REVEAL the next ring (drawn, its grid row highlighted); Enter makes it the focus (§1.7, §1.8)
        e.preventDefault(); const i = Math.max(0, Math.min(RINGS.length - 1, tIdx(drawnTarget()) + d)); const g = RINGS[i];
        st.kbd = true; st.preview = g === target() ? null : g; st.cur.i = i; K.bus.reveal(st.preview ? { kind: 'graha', id: g } : null, 'key'); applyFocus();
        announce(st.preview ? `${GR[g].en}’s ring. Enter selects ${GR[g].en}; Escape returns to ${GR[target()].en}.` : `${GR[g].en}’s ring.`); return; } }
    else if (e.key === 'Enter' || e.key === ' ') { const g = field ? RINGS[st.cur.i !== null ? st.cur.i : tIdx(target())] : drawnTarget(); e.preventDefault(); e.stopPropagation(); st.kbd = true;
      if (st.preview) { st.preview = null; K.bus.reveal(null, 'key'); } K.bus.select({ kind: 'graha', id: g }, 'key'); invalidate({ audit: true });
      const tr = transitOf(g, instant());
      announce(`${GR[g].en} selected: ${bavTotal(g)} points${tr ? `; transit in ${SIGNS[tr.sign].iast}, kakṣyā of ${lordEn(tr.lord)}, ${ptWords(tr.point)}` : ''}.`, true); return; }
    else if (e.key === 'c' || e.key === 'C') { e.preventDefault(); K.a11y.copy(ID).then(() => announce('The field was copied as text.')); return; }
    else used = false;
    if (!used) return; e.preventDefault(); st.kbd = true; companionHover(); if (st.active || !loupeShift()) invalidate({ audit: true });
  });
  // companions → field: a grid cell → its sign (+ ring REVEAL by the kit's row head); a prastāra cell → its slot
  root.addEventListener('pointerover', (e) => {
    const rb = e.target.closest('.kx-avg .avg-row[data-g]'); if (rb) { setHover(null); K.bus.reveal({ kind: 'graha', id: rb.dataset.g }, 'hover'); return; }
    const td = e.target.closest('.kx-avg td[data-s], .kx-pr td[data-s], .kx-p thead th[data-s]'); if (!td || !root.querySelector('.irow.kx > .icol').contains(td)) return;
    const s = +td.dataset.s; const lord = td.dataset.c; setHover(lord ? { s, k: ORDER.indexOf(lord), g: target(), src: 'prastara' } : { s, src: 'grid' });
    if (td.dataset.g) K.bus.reveal({ kind: 'graha', id: td.dataset.g }, 'hover');
  });
  root.querySelector('.irow.kx > .icol').addEventListener('pointerleave', () => setHover(null));
  root.addEventListener('click', (e) => {
    // a grid row head toggles the graha selection, as AvGrid's (a second press clears it; the ring and the prastāra
    // then show the Sun, T1-05's default)
    const rb = e.target.closest('.kx-avg button.avg-row[data-g]'); if (rb) { const g = rb.dataset.g; const f = K.bus.state.focus; K.bus.select(f && f.kind === 'graha' && f.id === g ? null : { kind: 'graha', id: g }, 'click'); return; }
    const m = e.target.closest('[aria-label="Kakṣyā mode"] button'); if (m) { setMode(m.dataset.v); return; }
    const b = e.target.closest('.kx-step'); if (b) { if (b.dataset.step === 'stamp') stepStamp(1); else stepShod(1); return; }
    const nv = e.target.closest('.kx-nav button'); if (nv) { if (nv.dataset.act === 'back') { if (st.active === 'shodhana') stepShod(-1); else stepStamp(-1); } else endActive(); }
  });
  // the mode radiogroup: one Tab stop, ←/→ move and select (roving tabindex, as a native radio group)
  const rg = root.querySelector('[aria-label="Kakṣyā mode"]');
  rg.addEventListener('keydown', (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); e.stopPropagation();
    const next = st.mode === 'graha' ? 'field' : 'graha'; setMode(next); const btn = rg.querySelector(`button[data-v="${st.mode}"]`); if (btn) btn.focus(); });
  // page keys (the view instant is the time bar's: ← → ⇧ and N are the kit's, [ ] the event stepper's)
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || (e.target.closest && e.target.closest('input, textarea'))) return; if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (!K.card.open(ID) && e.key !== 'Escape') return;
    if (!/^[gGdD]$/.test(e.key) && e.key !== 'Shift') unsay();
    if (e.key === 'g' || e.key === 'G') setMode(st.mode === 'field' ? 'graha' : 'field');
    else if (e.key === 'd' || e.key === 'D') { const dir = e.shiftKey ? -1 : 1; if (st.active === 'shodhana') stepShod(dir); else stepStamp(dir); }
    else if (e.key === 'Escape') { if (st.preview) { clearPreview(); announce(`${GR[target()].en}’s ring.`); } else if (st.active) endActive(); else if (st.pin !== null) { st.pin = null; if (!loupeShift()) invalidate({ audit: true }); } }
  });
  addEventListener('pointerdown', unsay, true);
  const w = KX.window; K.time.configure({ step: 1, bigStep: 10, stepLabel: '1 day', bigLabel: '10 days', min: w.startJdUt, max: w.endJdUt });
}

/* ---------------------------------------------------------------------------------------------
   Page
   --------------------------------------------------------------------------------------------- */
/** I1: the shipped grid's compact tier (46 + 12 × 30 + 56 and 15 × 2 px spacing, less its −2 px margins: 488 px)
    inside the 16 px insets is 520: the companion column never narrows under it (K.layout sets the row solo first). The card's least
    width keeps the field's sign band and its corner captions clear at the solo widths (capFit). */
const TABLE_MIN = 520, CARD_MIN = 392;
/** The prastāra's head note as the Aṣṭakavarga view ships it: the digit key, or the cells' own marks as the key
    (stroke = a point, dot = none) with the words a screen reader gets and the BPHS title (generated strings). */
function prNoteHtml() {
  if (GLYPH === 'digit') return esc(SHIP.prNote.digit); const P = SHIP.prNote['rekha-bindu'];
  return `<span title="${esc(P.title)}">${esc(P.lead)}<span class="pkey" aria-hidden="true">${prMark(true)}${esc(P.on)}${prMark(false)}${esc(P.off)}</span><span class="sr-only">${esc(P.words)}</span></span>`;
}
function page() {
  // I5: the header carries the instrument's own event stepper only (the view instant is the time bar's)
  const right = K.stepper({ id: 'kx-entry', card: ID, event: 'kakṣyā entry', label: `${sa('Kakṣyā')} entry`, keys: ['[', ']'], onStep: stepEntry });
  const seg = `<div class="seg" role="radiogroup" aria-label="Kakṣyā mode">${[['graha', 'Graha'], ['field', 'Field']].map(([v, t]) => `<button role="radio" data-v="${v}" aria-checked="${st.mode === v}" tabindex="${st.mode === v ? 0 : -1}" title="${v === 'graha' ? 'One ring: the focus graha' : 'Seven rings, outer → inner Sa Ju Ma Su Ve Me Mo'} (G)">${t}</button>`).join('')}</div>`;
  const steps = `<button class="ctl kx-step dkey" data-step="stamp" aria-pressed="false" aria-label="Stamp, contributor 0 of ${NST}" aria-keyshortcuts="D Shift+D Escape" title="Stamp: each contributor’s points into its kakṣyā in three steps (appear, rotate, drop; D; ⇧D back; esc ends)${TK ? '' : '. The birth time is unknown: the seven grahas are stamped; the Lagna’s row is open'}"><span class="lbl">Stamp</span><span class="n num" aria-hidden="true">0/${NST}</span><kbd class="kx-k" aria-hidden="true">D</kbd></button>`
    + `<button class="ctl kx-step" data-step="shodhana" aria-pressed="false"${SHOD_OK ? '' : ' aria-disabled="true"'} aria-label="Śodhana, step 0 of 2${SHOD_OK ? '' : ', unavailable: the birth time is unknown'}" aria-keyshortcuts="D Shift+D Escape" title="${SHOD_OK ? 'Śodhana: the sign numerals and bars step raw BAV → trikoṇa → ekādhipatya (D while active; ⇧D back; esc ends)' : esc(SHOD_WHY)}"><span class="lbl" lang="sa-Latn">Śodhana</span><span class="n num" aria-hidden="true">0/2</span><kbd class="kx-k" aria-hidden="true">D</kbd></button>`;
  const nav = `<span class="kx-nav" aria-hidden="true"><button class="ctl kx-b" data-act="back" tabindex="-1" title="Back one step (⇧D)" aria-label="Back one step">${J.ico('arrowl', 's14')}</button><button class="ctl kx-b" data-act="end" tabindex="-1" title="End the steps (esc)" aria-label="End the steps">End <kbd>esc</kbd></button></span>`;
  syncA11y(); // the spoken list exists before the card is drawn (Copy as text works collapsed)
  // the mode switch and, while a stepper runs, its back / esc share one cell of the title row (.kx-sw)
  const card = K.card({ id: ID, title: 'Kakṣyā Field', deva: 'कक्ष्या', controls: `<span class="kx-ctl"><span class="kx-sw">${seg}<span class="kx-only" role="note"></span>${nav}</span>${steps}</span>`, aria: 'Kakṣyā Field instrument', minW: CARD_MIN });
  const panel = (key, title, deva, note, o = {}) => `<section class="panel kx-p ${o.cls || ''}" data-kx-sec="${key}" aria-label="${esc(title.replace(/<[^>]+>/g, ''))}"><div class="slot-h"><div class="r1"><span class="vname">${title}${deva ? J.deva(deva) : ''}${o.extra || ''}</span>${o.tag || ''}<span class="grow"></span><span class="h-note">${note}</span></div></div><div class="lower" data-kx-panel="${key}"${o.minW ? ` data-min-w="${o.minW}"` : ''}></div></section>`;
  const oracleNote = `<span class="kx-when"></span> · <span title="Transit positions and kakṣyās from the oracle (tools/gen_05-kakshya-field.py: Swiss Ephemeris via oracle/py transits.kakshya_row) until the engine supplies a transit series (GO4) and the next point kakṣyā (AV1)">Swiss Ephemeris</span>`;
  // the column keeps its scrollbar's gutter (stable): measured here, before the kit sizes the row (K.layout.rows), and
  // added to the column's least width, so a scrolling column never takes it from the tables (0 with overlay scrollbars)
  const gut = (() => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;visibility:hidden;width:100px;height:50px;overflow-y:scroll'; document.body.appendChild(d); const w = d.offsetWidth - d.clientWidth; d.remove(); return w; })();
  const col = `<div class="icol" data-min-w="${TABLE_MIN + gut}"><div class="kx-cols">${panel('grid', sa('Aṣṭakavarga'), 'अष्टकवर्ग', '<span class="kx-gnote"></span>', { cls: 'first', minW: TABLE_MIN, tag: VARIES })}`
    + `${panel('prastara', sa('Prastāra'), 'प्रस्तार', prNoteHtml(), { extra: '<span class="who kx-who"></span>', cls: 'grow-y', minW: TABLE_MIN, tag: VARIES })}`
    + `${panel('now', `${sa('Kakṣyā')} of each transit`, 'गोचर कक्ष्या', oracleNote)}</div></div>`;
  return K.shell({ canvas: `<div class="irow kx" style="--kx-gut:${gut}px">${card}${col}</div>`, right, section: 'Strength', label: 'Strength · Aṣṭakavarga' });
}
const MOTION_HUB = { stamp: () => stepStamp(1), shodhana: () => (SHOD_OK ? stepShod(1) : stepStamp(1)) };
K.boot(() => page(), (root) => {
  st.booted = true; if (st.coldAudit) { st.coldAudit = false; audit(); } // the first mount's audit (scheduleAudit)
  companions(); stepButtons(); wire(root);
  { const h = root.querySelector(`.icard[data-inst="${ID}"] > .ic-h`); if (h && window.ResizeObserver) { let w = h.clientWidth; new ResizeObserver(() => { if (h.clientWidth !== w) { w = h.clientWidth; requestAnimationFrame(fitTitle); } }).observe(h); } } // after the observer's delivery: its writes never re-enter it
  window.__kx = { build, layers, view, geometry, render, st, audit, settle, setMode, stepStamp, stepShod, endSteppers, setHover, hoverAt, loupeShift, loupeSwap, loupeSnap, setInstant, stepEntry, transitOf, nextSpan, spokenLines, shodLay, shodForms, shLineW, scaleOf, HUB_F };
  // tools/gate.cjs reduced motion: one trigger per motion a user can start; under reduced motion each lands at once
  window.__motion = {
    ...(st.fieldFits === false ? {} : { mode: modeMotion }),
    loupe: loupeMotion,
    focus: () => K.bus.select({ kind: 'graha', id: target() === 'Sa' ? 'Ju' : 'Sa' }, 'key'),
    ...(st.hubFits === false ? {} : MOTION_HUB),
  };
  window.__perf = { id: ID,
    // SCRUB through the real path (bus → companions in place → frame → layout), audit deferred as for a user
    scrub: (i, n) => { const w = KX.window; setInstant(w.startJdUt + ((w.endJdUt - w.startJdUt) * i) / n); },
    // MORPH through the user's own path: the mode switch (setMode: its tween, the focus, the loupe, the hit layer and
    // the announcement as for a user), or where Field is not offered (fieldScale: 1280) the loupe's SHIFT, the
    // motion a user starts there; the gate steps the tween in place of rAF, each step renders at once, and p = 1
    // lands it where the user would be (mode and mp agree: I05 r1 found mp = 1 left under Graha)
    morph: (p) => { const [nm, start] = perfMotion(); let tw = K.motion.active.get(KEY(nm));
      if (p <= 0 || !tw) { settle(); start(); tw = K.motion.active.get(KEY(nm)); if (tw && tw.raf) { cancelAnimationFrame(tw.raf); tw.raf = 0; } }
      if (tw) { tw.applyAt(p); if (p >= 1) K.motion.active.delete(KEY(nm)); }
      if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; const o = st.inv || {}; st.inv = null; render(o); } },
    reset: () => { endSteppers(); for (const nm of ['mode', 'loupe']) { const tw = K.motion.active.get(KEY(nm)); if (tw) { tw.applyAt(1); stopTween(KEY(nm)); } }
      st.mp = st.mode === 'field' ? 1 : 0; K.bus.setInstant('now', 'perf'); settle(); } };
  // ?frame=f: freeze one motion at f for T-MOTION strips (?motion= mode | loupe | swap | focus | stamp | rotate |
  // drop | stampback | stampend | shodhana | shodend); the end states start from ?stamp= / ?shodhana=
  if (K.motion.frame !== null) {
    const m = qs.get('motion') || 'mode';
    if (m === 'mode') setMode(st.mode === 'field' ? 'graha' : 'field');
    else if (m === 'loupe') { st.pin = (loupeSign() + 3) % 12; loupeShift(); }
    else if (m === 'swap') setHover({ s: (loupeSign() + 3) % 12, src: 'sign' });
    else if (m === 'focus') K.bus.select({ kind: 'graha', id: qs.get('to') || 'Sa' }, 'key');
    else if (m === 'stamp') stepStamp(1);
    else if (m === 'rotate' || m === 'drop') { if (st.stamp) { st.active = 'stamp'; st.stamp.ph = m === 'rotate' ? 0 : 1; st.stamp.qr = m === 'rotate' ? 0 : 1; st.stamp.qd = 0; stepStamp(1); } }
    else if (m === 'stampback') { if (st.stamp) st.active = 'stamp'; stepStamp(-1); }
    else if (m === 'stampend' || m === 'shodend') { if (st.stamp) st.active = 'stamp'; else if (st.shod) st.active = 'shodhana'; endSteppers(); }
    else if (m === 'shodhana') stepShod(1);
  }
}, { states: ['ref', 'c2', 'polar', 'unknown'],
  // the user's other modes, each loaded by the full gate (reference chart, 1440 and 1280, both schemes): Field (at
  // 1280, where Field is not offered, the query falls back to Graha), the Stamp part-way and complete (NS: the same
  // declaration in every state; ?stamp= clamps to the contributors there), both Śodhana steps
  gateModes: [{ mode: 'field' }, { stamp: 3 }, { stamp: NS }, { shodhana: 1 }, { shodhana: 2 }] });
})();
