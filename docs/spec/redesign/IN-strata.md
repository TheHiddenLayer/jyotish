# IN-strata: T1-04 Varga Strata as built (S9)

Status: written by Wave 2A package S9 (phase 2A-2, `docs/plan/INSTRUMENTS-PORT.md` §6.1) before the code it
describes. It is the display-spec delta of the Varga Strata instrument for INT to fold into `docs/plan/DESIGN.md` §5
Vargas and `docs/spec/display.md` (2B). It builds INSTRUMENTS.md T1-04 as amended by R2, R9, R13, R19, R-K, R-P, R-Q
and R-R; where this file says more, it records a decision the spec left open. Phase 2A-4 adds the VA2 layer (the
unknown-time day range, §4) and the VA1 layer (the signs' birth-time sensitivity, §4a) on the same files.

| What | File |
|---|---|
| Pure layout: geometry, labels, header keys, score column, hit cells, checks, spoken lines, MORPH frames | `src/renderer/src/instruments/strata/layout.ts` |
| Element keys: the cell cursor, Home / End, Enter | `src/renderer/src/instruments/strata/keys.ts` |
| The card: InstrumentCard, MeasuredMount, the set control, Withheld, MORPH, linking, persistence | `src/renderer/src/instruments/strata/Strata.tsx` |
| The inspector section (the Viṃśopaka table, R9) | `src/renderer/src/instruments/strata/inspector.tsx` |
| The host view: the third segment, `⇧S`, the palette command, the unknown-time note, the rules note (§5), the table's graha buttons | `src/renderer/src/views/Vargas.tsx` |
| Band words and the unknown-time words | `src/renderer/src/model/vargaView.ts` |
| Styles (scoped `.view-vargas`) | `src/renderer/src/styles/views/vargas.css` |
| Unit tests | `test/ui/instruments/strata.test.ts` |
| e2e | `test/e2e/steps/instruments/strata.mjs`, `strata.motion.mjs` |

## 1. Placement

- The card's title is the instrument's name in title case, **Varga Strata** (ruling I9, as `Kakṣyā Field` and
  `Sandhi Ladder`), with the Devanagari gloss `वर्ग` (Updated, S9 fix round 1: it read "Viṃśopaka strata", neither
  the name nor in title case). The drawing's accessible name and the section's are `Varga Strata` too.
- The Vargas view's segmented control reads `Grid · Matrix · Strata`. Grid stays the default. The layout is kept per
  tab on the tab's bus, as the strata's `segment` (`matrix`, `strata`, absent for Grid; kit/bus, R-Q), as the Yoga
  figure's and the river's segments are, read alone so the strata's other writes do not render the view again. So the
  e2e's cold view switch presets it before the view first shows (SCOPE C59, IK.md §13 `window.__verify.prepare`), and
  the view's key mounts the strata afresh (§11) (Updated, S9 wave 3: the layout was the shell's `ChartTab.sub`, which
  no preset reaches, so the switch timed a view an `<Activity>` showed again). Strata is chosen by the segment, by `⇧S`
  (R2; single-key shortcuts on, D29), and by the palette command `vargas.layout.strata`, "Vargas: Varga Strata
  (Viṃśopaka)": the instrument's name as its card and drawing say it (I9), and what it weighs (Updated, S9 fix round 2:
  it read "Vargas: Viṃśopaka strata", the name fix round 1 took off the card).
  `s` keeps cycling the chart style. `G`, `M` and `⇧S` move focus that was in the replaced layout into the new one, on
  the same varga column (from a strata cell, an SVG element, too); into the strata it lands on the cursor's graha.
  The Matrix (`views/VargaMatrix.tsx`) is unchanged.
- `v` and a varga's number (the shell's varga sequence) open that varga enlarged in the strata, as they do in the
  Matrix (the Grid scrolls to its tile instead). Every varga the chart has opens, also one the shown set does not
  weigh (Updated, S9 fix round 1: in the strata the sequence looked for a Grid tile and did nothing, with no message).
- The three segment labels are words alone, as Strength's three are (Updated, S9): DESIGN's Grid and Matrix glyphs
  (12 px and a 5 px gap each) made the third segment 82 px wide where the 1440 view bar had 55 px left, so the bar
  wrapped the Inspector toggle onto a second line and the sixteen tiles no longer fit 1440 × 900 (U8 §1.3, e2e). The
  chart style keeps its glyphs, as the Overview's style does beside its word-only Density.
- The card is the canvas's width and **683 px** tall (body 607 px: card − 76), as T1-04 sizes it for 1440 × 900. It is
  not shrunk to a shorter window: the canvas scrolls, as the Grid does. Collapsed, it is one 28 px control row at the
  canvas's full width (its title, Copy as text and Expand, set as the open card's title row), as the Sandhi Ladder's
  stacked layout, not the kit's 48 px vertical rail, and it gives its height back, so the table below moves up
  (`vargas.css`; Updated, S9 lane review 1: this line still named the rail the build had replaced in fix round 3).
  The Viṃśopaka bala section stays below the card in every layout (the "wide table"), and the inspector stays docked
  beside the canvas.
- Body columns: row keys 64 · axis 20 · strip S · 12 · score 96, so S = body width − 192. T1-04's S = 874 at 1440 and
  714 at 1280 belong to a canvas with no scroll bar (bodies 1066 and 906). In the app the canvas scrolls (the card
  and the Viṃśopaka bala table below it are taller than the window), and its classic scroll bar takes 9 px: with the
  inspector docked the body is 1057 at 1440 (S = 865) and 897 at 1280 (S = 705), as the e2e measures them. The geometry and
  the label rule are tested at all four bodies. The narrowest Ṣoḍaśavarga column (weight ½) is S/40: 17.85 px at the
  nominal 1280 body, 17.625 px at the measured one.
  The card's least width (`data-min-w`) is the 1280 card as the app gives it: body 897 + 32 = **929 px** (S = 705)
  (Updated, S9 fix round 2: it was T1-04's 938, the 1280 card with no scroll bar, wider than the card the app shows at
  1280, so the kit read the card as too narrow for its own drawing).

## 2. Geometry (from the body top)

| y | h | Row |
|---|---|---|
| 0 | 24 | header keys `D1` … 600 10 px, packed over the true column centres (`pack1d`, 4 px apart, R9) |
| 24 | 12 | leaders, 1 px `--chart-line` (`.inst-leader`), from under a key packed off its column to its true centre |
| 36 + p·i | 17 | label band of graha i |
| 53 + p·i | h | stratum of graha i |
| 53 + p·i + h | g | gap |
| after the strata | 16 each (17 under Devanagari labels) | unscored grahas (the nodes unless `includeNodes`): glyph rows, sign abbreviations with the Matrix's arrows (under `markers.nodesDignity`, §3) |

- p = 17 + h + g. With seven strata: h = 52 (2.6 px a viśva point), g = 6, p = 75, the node rows at 561 and 577
  (561 and 578 under Devanagari labels, whose glyph rows are 17 px: the taller Devanagari ring, §3, would stand
  0.36 px from the ring of the row under it in 16 px; Rāhu and Ketu, always opposite, often stand in their D1 signs in
  the same vargas (most vargas keep the 7th sign), so two rings often stand in one column of the node rows; in 17 px
  they stand 1.36 px apart, the Latin rings 1.5 in 16 px). The seven strata and the node rows end at 593 (595 under
  Devanagari labels), 14 px (12) short of the 607 px body.
- The label band is 17 px: the sign's em centre stands 6.665 px under its top (§3), so the band's top 3 px hold the
  focus ring's top line, which is the gap's middle, clear of the base of the stratum above and of the row's same-sign
  rings (§7). (Updated, S9 wave 3 review 2: the band was 14 px and the rings stood 3.335 px over it, 3.66 under
  Devanagari labels, 2.165 and 1.84 px under the base ink of the stratum above, so no 2 px focus ring fitted between
  them: it overlapped the rings' tops by 0.5 px and stood 0.665 and 0.34 px from that base ink.)
- With nine strata (`vargas.vimshopaka.includeNodes`), 36 + 9·75 = 711 > 607: h is the largest ½ px step that fits,
  and the label band and the gap keep their 17 and 6 px (they hold the labels, their rings and the focus ring's line).
  With no glyph rows under them the content ends at the last row's pitch foot (the gap's middle under its base, §7)
  and the 1 px of the focus ring's ink under it, 2 px short of the gap: 36 + 9·(23 + h) − 2 ≤ 607, so h = 40.5 in the
  607 px body (2.025 px a point), the content ending at 605.5. The body never scrolls (its height is fixed). SCOPE C98
  accepts this geometry, opt-in and off by default, with the lords it leaves listed (§4 Marks, C21). Every geometry
  rule below holds at any h. (Updated, S9 fix round 3: the gap went to 4 and h to 45; with the label line
  raised, a 4 px gap would put a ring's ink on the base of the stratum above. Updated, S9 wave 3 review 2: h was 43
  under the 14 px band; under the 17 px band, counting the last gap whole gave h = 40, where 23 August 1987's Sun D45
  arrow (open, viśva 5 to 10, the Ṣoḍaśavarga) found no place: over the upper level line its ink stood 0.01 px short of
  1.5 px under the stratum's top, and the Matrix draws it; at 40.5 it stands 0.15 px inside that, unit test T-EQ.)
- Column j, in the engine's `contributions` order, has width w_j = S·weight_j/20 and starts at the sum of the
  previous widths (exact: weights are multiples of ½). Its step rises h·viśva_j/20 from the band base. A column of no
  width (a MORPH's leaving or entering column at its end) is no column: it neither draws nor cuts the skyline.
- Header keys (`keyLeader`): a key whose centre still stands over its own column, less than max(1.5, w/2) px from
  its true centre, reads as that column's and has no leader (a tick under it would read as a mark on the varga). A key
  `pack1d` packed further off has one: a straight slant from 2 px under the key's centre to the column's true centre
  at y 30, 6 px over the first label band, so the corners of its butt end (at most 0.5 px over y 30) stand 1.5 px or
  more over the ink of the first row's focus ring (its line at y 33, the gap's middle over the band, §7) and 5.3 px over
  the first row's same-sign rings (their ink from y 35.34 under Devanagari labels, 35.665 under Latin), so its two
  ends differ in x by the key's displacement (Updated, S9 green-up fix: it ended at y 31.5, 1.165 px clear of the
  Latin ring and 0.84 px of the taller Devanagari ring §3 now draws. Updated, S9 wave 3 review 2: it ended at y 31,
  where its end's corners came within 0.6 px of the first row's focus ring's ink). Which keys leave their columns depends on the
  measured key widths: with the bundled face at the 1280 body the D20 key of the Ṣoḍaśavarga stands more than half its
  17.6 px column left of the column's centre and has a leader (e2e shot `strata-card-1280-*`); the rest stand over their columns; at a
  600 px body several keys leave theirs (unit test).
  (Updated, S9 fix round 2: every moved key had a leader, so a key 0.2 px off its centre drew a 2 px tick under it,
  read as a mark; the leader started 2 px under the key with the kit's `leader1d` clamped to the key, and ended at
  y 34, 0.75 px from a ring's ink.) The prototype draws an elbow from the column up and across; the slant is one stroke
  whose ends name both places, and leaves the 12 px band free for the next key's. (Kept, S9 fix round 3, against the
  review's request for the elbow at the lone 1280 D20 leader: elbows run at one height in the 12 px band, so where
  `pack1d` moves a run of keys more than a column off, as along the narrow D20 to D45 columns of a 600 px body, their
  runs overlap and read as one rule; slants keep the keys' order, so no two meet.)
- The fill is one closed skyline path per stratum (`--strata-fill`, unstroked); its area is Σ w_j·h·viśva_j/20 =
  S·h·score/20. The step edge is the skyline's top as one stroked path, 1.5 px `--chart-frame`, every piece drawn.
  Where a step top's clear gap to the level line is under 3 px (|Δy| < 4.25 px, `levelBreaks`), the level line breaks
  over that column and the step's edge stands for it there, so the two never read as a doubled rule and the fill never
  ends under a white hairline. (Updated, S9 fix round 3: a near edge was left out while the fill ran up to where it had
  been, so a 1 to 2 px white gap stood under the level line and the step's sides ended in the air, and a step top
  3.5 px under the level line read as a doubled rule.)
- Band top: dash 2/2 1 px `--chart-line` (viśva 20). Base: 1 px `--chart-line` (viśva 0).
- Level line: 1 px at h·score/20 above the base, `--text-1` in the light themes and `--text-2` in the dark ones (the
  frozen prototype's dark rule: a 1 px `--text-1` line is 2.35 times the 1.5 px step edge's contrast on
  `--bg-surface`, 15.78 : 6.72, and outranked the data; `--text-2`, 9.02 : 6.72, keeps it above the edge as in light,
  17.93 : 9.64, not over it), and `--text-1` under Increase Contrast (§3a). It runs from the strip's start to 3 px
  short of the score column, where the score's numeral stands on it ("──── 9.82": one mark). It breaks only over each
  column whose step top it would double (above; `levelPieces`); no dignity mark breaks it, since the marks keep clear
  of it (§3). Where the last column breaks, the 9 px left between it and the score column is not drawn: alone at the
  numeral's middle it read as a minus sign (`−11.35`), and the last column's step edge, which stands for the line
  there, leads to the numeral instead. So a row whose every step top stands that near its score (a node at viśva 10
  in every varga of the set) draws no level line: its edges are the line, the numeral at their end. Nor is a piece
  drawn that would close a box: one between two breaks whose step edges touch it (their ink under 1 px from its ink,
  |Δy| < 2.25 px), over columns that all rise over it. Inside their fill and in line with the edges either side, it
  closed the tall columns' feet, so they read as a box standing on the skyline, not as the score's line (nine strata,
  the reference chart's Ṣoḍaśavarga: Rāhu's D10 and D20 at viśva 20, its line at 10.50 1.0125 px over the viśva-10
  edges either side at h = 40.5; Ketu's D40, 0.51 px); the edges either side stand for the line there, as over the columns they
  break. Its mirror is not drawn either: a piece under 48 px long (two 24 px pointer targets) between two such breaks,
  over columns that all fall under it. In line with the step tops either side, it closed the notch under it into a
  small box with a lid (the reference chart's Ṣoḍaśavarga: Mars's D45, a 21.63 px notch between edges 1.82 px under
  its line; the Moon's D4); the edges either side stand for the line there. A longer piece over a notch, a piece over
  columns some over and some under the line, or one between edges 1 px or more clear of it, reads as the line and is
  drawn. Over the reference, second and polar charts and seven unknown-time charts of the unit tests, the four sets,
  the default settings, `includeNodes` and `exaltMtOwnFull`, at 1057 and 897, 152 of 4440 pieces close a box over tall
  columns and 78 lid a narrow notch, and are left out, and 44 of 2536 lines keep no piece (none for want of a notch's
  lid) (Rāhu's and Ketu's rows above; 15 March 1980's Moon's lower line in
  the Daśavarga and the Ṣoḍaśavarga). The marks keep clear of the line only where it is drawn (§3). A MORPH frame
  draws it so too, one mark per row at most. (Updated, S9 green-up review 2: a lid closed a narrow notch. Updated, S9 green-up fix: the box's lid was drawn. Updated, S9 lane review 1:
  the line broke round every mark it crossed, so a lord standing on a low step under it read as a label set into the
  score's line, `———— Su ————`; fix round 3's break over the last column left a 9 px stub before the score; the dark
  rule of the prototype was not carried.)
- Axis labels `20`, `10`, `0`, 400 10 px `--text-3`, right-aligned 4 px left of the strip, beside the first stratum
  only.

## 3. Labels and marks

- **Column label**: the varga sign's abbreviation in the label script, 500 10 px `--text-1`, centred in the column,
  its em centre 6.665 px below the label band's top (10.335 px over the stratum's top), so a Devanagari sign's varies
  rule ends 1 px over the band top's ink (below), and the band's top 3 px hold the focus ring's line (§2, §7) (Updated,
  S9 fix round 3: at 6.25 px the ring's foot and the varies rule lay on the band top's ink, with no clear row between
  them. Updated, S9 wave 3 review 2: 3.665 px under a 14 px band's top). **Label rule**: it shows iff its measured width + 4 ≤ w_j;
  otherwise the sign is in the cell's accessible name (and the Matrix, one key away), and the scene counts it
  (`labelsLeft`, in the registry). At 1280 every Latin Ṣoḍaśavarga abbreviation fits the 17.85 px column (the unit
  test holds it with the DOM-less 0.6 em measure, which is wider than the bundled face); a Devanagari abbreviation
  wider than the column less 4 px (`कन्या`, `वृश्चि`, `कर्क` in a ½-weight column) is left to the name. T1-04 says every
  sign is drawn; under the Devanagari script that does not hold at 1280, and its amendment is requested (§10).
- **Same sign as D1** (the Matrix's outline, `sameAsD1`): a 1 px rectangle in the Matrix's ring ink, `--line-strong`
  (`.vm-c.same .vm-s`; T1-04 names `--text-1`, which the Matrix does not use: an amendment of T1-04 is requested, §10),
  from 6.5 px over the label's em centre (clear of its em box, 6.055 px) to 7 px under it, 2 px wider than the label
  each side, its corners rounded 2 px as the Matrix's ring is, drawn only with the label. Its ink ends 2.335 px over
  the band top's ink and starts 5.165 px under the base ink of the stratum above, 2.665 px under the row's pitch top
  (the gap's middle, §7). Under
  Devanagari labels the em box does not hold the ink: the twelve abbreviations in the bundled Noto Sans Devanagari 500
  reach 8.96 px over the baseline (the ि of मि, सिं and वृश्चि, the े of मे, the ी of मी, the reph of कर्क) and 2.68 px
  under it (the ृ of वृष and वृश्चि, the ु of तु and कुं; Chromium's `actualBoundingBox` at 1x), against the em box's
  9.69 over and 2.42 under. There the ring is fitted to that ink box, centred on it, each stroke's ink 1 px clear of
  it: from 6.825 px over the em centre to 7.815 px under it (`RING.deva`), one ring for every sign, so the rings of a
  row, which hold the D1 sign, stand alike. Its ink ends 1.52 px over the band top's ink and starts 4.84 px under the
  base ink of the stratum above, 2.34 px under the row's pitch top. (Updated, S9 green-up fix: the em-box ring stood 0.675 px over the ि of सिं, 1 device
  row at 2x, and 0.185 px under the ृ of वृष, with 2.7 px clear under a sign with no lower mark; a ring centred on each
  sign's own ink would jog between a row's D1 sign and a dotted ring's other sign, and the asymmetric pad the review
  offered, 1 px more over and 1 px less under, would cut the ृ and ु.) On D9 it is the engine's vargottama
  (`vargas.vargottama`, the default charts); elsewhere it is the Matrix's own comparison, as the Matrix draws it.
  The words name the fact as the tradition does where it has a name: on the D9 the ring says `vargottama`, as the
  D9's enlarged dialog heads its column `Vargottama`; in every other varga it says `same sign as D1` (`sameWords`). The
  cell's name, the spoken list, the list of what the drawing leaves out and the Matrix's cells say it alike (W17):
  `, vargottama`, `, vargottama (varies with birth time)`, `, whether it is vargottama varies with birth time` on the
  D9, `, same sign as D1` and its two varying forms elsewhere (Updated, S9 wave 3 review 2: every varga said `same
  sign as D1`, the D9 too, under the dialog's `Vargottama` column in the same view). One fact, one form: a sign that
  is the D1 sign at the working moment, where the day decides whether it stays so (`same` and `outlineOpen`), is said
  `same sign as D1` with its varies words on every surface, never `whether it is the D1 sign varies …`, which is the
  form of a sign that is not the D1 sign at the working moment. Inside a sign's parenthesis (an unscored line, an item
  of what was left out, §8) the varies words follow a comma, as an arrow's do there: `D40 Siṃha (sign varies with
  birth time; same sign as D1, varies with birth time)` (Updated, S9 wave 4 review 2: those two said `whether it is
  the D1 sign varies with birth time` for such a sign, while its cell's name and the Matrix said `same sign as D1
  (varies with birth time)`, two forms of one fact on one screen; the T-EQ compared cell names only).
  Where that comparison changes within the birth day (`outlineVaries`) the rectangle is dotted `--text-3`, said by its
  cell's target (§7: `same sign as D1 (varies with birth time)` where it is D1's sign at the working moment, else
  `whether it is the D1 sign varies with birth time`; on the D9 `vargottama (varies with birth time)` and `whether it
  is vargottama varies with birth time`; a glyph row's ring titled with the shared unknown-time title), as the Matrix's
  dotted outline. The
  unscored grahas' glyph rows carry the same
  outline, and the same grey sign over a dotted rule where the sign changes within the day, since the Matrix marks
  every row it draws (Updated, S9 fix round 1: Rāhu's D24 and D45 Pisces and Ketu's D30 Virgo, the D1 signs, were
  plain in the strata and outlined in the Matrix).
- **The varies rule** (W18) under a sign or a lord the birth day decides: a dotted 1 px `--text-3`
  rule at the shared depth under the text's baseline, 3 px under Latin and 0.42 em (4.2 px at 10 px) under Devanagari,
  so it clears the ु and ू matras (base.css `.vy`). In a ring the rule is the ring's foot: a dotted ring's foot is
  dotted already, and a solid ring around a sign the day decides (its sameness with D1 held over the day) draws its
  foot dotted and its other three sides solid. (Updated, S9 fix round 3: one Latin depth, 0.6 px under the em box,
  served every script, and the rule ran into the Devanagari matras.)
- **Dignity annotation** (R9): one line per stratum, inside each column's own step. A column's marks are facts of its
  varga sign (`StrataCell.marks`): the arrow (exalted up, debilitated down; the Matrix's `vargaArrow`, so the display
  markers settings apply), drawn as the Matrix's own arrow (`Icon`'s `arrowu` / `arrowd` path at 10 px: a 6.25 px
  shaft, a head 4.69 px wide, a 0.8125 px stroke with round caps, `--text-2` as `.vm-arrow`; the bundled faces have no
  arrow glyph; Updated, S9 fix round 3: a 10 px arrow of the strata's own, 1 px, `--text-1`); and, for
  D2 under the Parāśara method and for D30, the lord's abbreviation (`VargaPosition.lord`) 600 10 px `--text-2`, the
  ink of the arrow beside it, so the annotation line reads as one tier under the 500 `--text-1` sign labels, in the
  label script and tagged with its language (Updated, S9 lane review 1: the lord was `--text-1`, the heaviest text in
  each stratum, and the bold `Su` and `Sa` in every stratum read as a second column of row keys; the prototype's
  `--text-3` is the varies grey here, which a lord the birth day decides takes). Where a column has both, they stand **side by side**, the lord first, the arrow
  2 px after it, the pair centred in the column (Updated, S9 fix round 2: the lord replaced the arrow, so a D2 or D30
  in its exaltation or debilitation sign lost the mark the Matrix draws; T-EQ skipped those columns). A mark the
  column cannot hold within w − 4 px is left to the cell's name and counted (`marksLeft`); at the app's bodies every
  Latin mark fits.
- **The marks and the level line.** No mark breaks the score's level line, and none stands within 1.5 px of it
  (`markClear`), where it is drawn over the mark's column: a mark over the line keeps its ink and its em box 1.5 px
  clear above the line's ink; a mark under it keeps its ink 1.5 px clear under the line's ink and its box clear of that
  ink, as a mark under a band top does (Updated, S9 green-up review 2: the box under the line was held 1.5 px clear
  as well, so under Devanagari labels Venus's D2 `सू` on the reference chart's viśva-5 step, its ink 2.58 px under
  the line and its box 1.3, went 21 px over the line, where it read as a label of the score; unit test); over a column whose step top it would double the line
  is broken (§2) and the step's edge stands for it, so the marks there keep clear of the edge alone (Updated, S9-VA
  review 1: the marks kept clear of a line not drawn over their column, and a lord with room was left). A column's marks stand inside their step on their line (below), under the step's edge with their
  ink 1.5 px clear of its ink, where that keeps them clear of the line too (a viśva-0 column has no step to hold them:
  its marks stand on the base); else standing on the step (below); else over the level line, the lower of their ink and box 1.5 px
  clear above its ink, inside the band (1 px clear of the band top's ink); and where no place is clear they are left
  to the cell's name and counted (`marksLeft`), as a mark too wide for its column is. With nine strata (h = 40.5) a lord
  standing on a low step under the line goes over it: on the reference chart Venus's D2 `Su` (unit test). (Added, S9
  lane review 1: the line broke round the lord 1 px over its ink.)
- **One line per stratum.** Every mark a stratum stands inside its step stands on the row's one line, whatever its
  reach (`placeRowMarks`): of the lines its marks need (`markLine`, below), the one at which the most arrows are
  drawn, then the most marks, then the most stand inside, the lowest on a tie (an arrow is the Matrix's fact the
  strata must show, §3; a lord left is named in its cell). A mark whose line is higher than the row's, or that its step cannot hold at the row's line,
  stands on its step or over a level line instead (Updated, S9-VA review 1: each mark stood on its own line, so the
  varies rule of a lord the birth day decides raised that lord 2.6 px over the row's other lords, `Su` and `Sa` of
  one Moon row on two baselines; and a Devanagari lord stood 1.4 px over the arrows of its row). One exception: a
  column whose marks the step cannot hold on the row's line, but can on their own line (the highest `markLine` of the
  column's marks) where that is under 1 px lower, stands inside on their own line. Two baselines under 1 px apart do
  not show, and the marks stay in their step (Updated, S9-VA review 3: the row's line was raised 0.53 px, to 7.03 px,
  for the open arrows' rules, and a Latin lord that stood inside on 6.5 px then missed the step edge's clearance by
  0.026 px and went over both of the day's level lines, 24.6 px over its step, where it read as a label of the score:
  23 August 1987, Venus's D2 `Su`; 15 March 1980, Mercury's D2 `Su` and Saturn's D2 `Mo`). Ruling C8 (the lead,
  2026-12-12) confirms this as built: a row may show two baselines at most 1 px apart, and marks stay nearest their
  value.
- **The marks' line, by their ink.** A mark's line is the em centre's height over the band base: 6.5 px (R9), raised where
  a mark's ink would come nearer the base's ink than 1 px (`markLine`). The ink is measured in the bundled faces
  (Chromium's `actualBoundingBox` at 1x, `LORD_REACH`): Inter's Latin abbreviations reach 7.37 px over the baseline
  and 0.11 under it, so a Latin lord stands on the 6.5 px line as the arrow does; Noto Sans Devanagari's reach 8.41
  over (the anusvāra of चं) and 2.77 under (the ू of सू), so a Devanagari lord's line is 7.905 px. A mark stands on
  its line inside its step where its ink stays 1.5 px under the step edge's ink and the edge's line clears its box
  (`markFits`; Updated, S9 fix round 3: the ink could touch the edge's); at h = 52 a viśva-5 step (13 px) holds the arrow and a Latin lord, and a Devanagari lord stands on it.
  Both marks of a column stand alike: inside where both fit, else both on the step, else both over a line, on one em
  centre. Inside it is the row's line; on the step or over a line it is set by the pair's joint reach (`pairReach`:
  the lower of the pair's ink and boxes 1.5 px clear), so the lord and the arrow beside it never stand on two centres
  (Updated, S9-VA review 3: each was centred by its own reach, the lord by its em box and the arrow by its ink, 2.1 px
  apart: 15 March 1980, Saturn's D30). Where no
  place holds the two, the arrow is placed alone (centred in the column; the lord is left to the cell's name, counted),
  and only where the arrow has no place either, the lord alone (Updated, S9-VA review 1: both were left, so an arrow
  the Matrix draws was lost with a lord too tall for the place, Saturn's D30 under nine strata in Devanagari). A step too low to hold its marks
  stands them on it: the lower of their ink and box 1.5 px clear above the step edge's ink (`markCentre`). This is the
  debilitated column under `vargas.vimshopaka.dignityMode = exaltMtOwnFull`, which scores viśva 0 (vargas §7.2: T1-04's
  "the step is ≥ 13 px because vishwa ≥ 5" holds only under the default mode), a viśva-5 column at h = 40.5 (nine
  strata), and a Devanagari lord on a viśva-5 step (the reference chart's Venus D2 `सू` under the Ṣoḍaśavarga stands on its step under
  the level line, unit test). So every mark the Matrix draws for a scored graha is drawn, and the
  drawn reason for a zero column stays (Updated, S9 fix round 1). (Updated, S9 fix round 2: marks were placed by their
  em boxes, so a Devanagari lord's ू touched the base's ink and the step edge's.) Under Increase Contrast the edge is
  2 px (§3a), which takes 0.25 px from each clearance to it; no mark's ink meets it at h = 52.
- An arrow the birth day decides while its sign holds (vargaView `arrowVaries`: D1 only, the engine's
  `dignity.<P>.exalted` listed, IR-BT §6.3, the Matrix's dotted arrow) is `--text-3` over a dotted 1 px rule 1 px
  under its ink, said by its cell's target (`exalted (varies with birth time)`, §7); its line is raised to keep the
  rule 1 px over the base's ink. (Updated, S9 close-out, SCOPE C98: the rule read the D1 dignity key while the graha
  stood in its exaltation sign, a key that also lists a change between two dignities short of exaltation; IR-BT's key
  for the exaltation alone has landed.)
- **No arrow at the working moment, while the day decides it** (the Matrix's third arrow case, `exaltOpen`: the D1
  cell, its sign held, the graha not exalted at the working moment, `arrowVaries`: the engine's `dignity.<P>.exalted`
  says it is exalted for part of the day, e.g. the Moon in Taurus, exalted in its first 3° and mūlatrikoṇa past them).
  Both surfaces draw the open exaltation arrow, `up`, with its Varies mark: `--text-3` over its dotted rule, titled
  `VARIES_TITLE`, as `arrowVaries` on a held sign (the Matrix's `.avar` cell, its arrow in `.vm-at`; the strata's
  `st-ar st-arv` over `st-ul`, placed, raised and left out as any arrow of the column, `ARROW_OPEN_REACH`). Its words
  are the Matrix's, `, whether it is exalted varies with birth time`, never `exalted`: the arrow is the day's
  exaltation, not the working moment's. They stand where the arrow's words stand, in the cell's name (so its target's
  title, its spoken row and Copy as text) and in a glyph row's spoken sign (`; whether it is exalted varies with birth
  time`). Only where that key is listed (SCOPE C98): on 6 March 1987 at Chennai, time unknown, the Moon is exalted at
  0:00 and mūlatrikoṇa from 3:00; on 13 September 1987 the Moon is exalted at 0:00 and 3:00 and mūlatrikoṇa from
  6:00, and Mercury exalted to 6:00 and mūlatrikoṇa from 9:00 (the day's known-time charts every 3 hours; unit test,
  with T-EQ against the Matrix's `matrixRows`; the e2e's T-EQ with the Matrix's words and arrows on 6 March 1987). On
  16 September 1987 Mercury, in Virgo but past its exaltation degrees all day (mūlatrikoṇa, then own), is never
  exalted: no key, so neither surface marks or says its exaltation (unit test, the negative case; IR-BT §10.5
  EX-D-02). (Added, S9 wave 3 review 2: the strata said nothing where the Matrix said the exaltation varies, so they
  asserted the working moment's "not exalted" as known, R-K, and their words disagreed, W17.) (Updated, S9 close-out,
  SCOPE C98: until IR-BT's key landed both surfaces said it in words and drew nothing, and the rule read the D1
  dignity key, so 16 September 1987's Mercury was said to vary, a "may vary" the key now removes.)
- Where the day decides the sign itself, its marks are the working moment's sign's, as the Matrix draws that sign
  and greys its arrow: the arrow as above; each is named `(varies with birth time)` in the cell's name, as the
  Matrix's cell names its grey arrow (SCOPE C107) (Updated, S9 fix round 3: a sign the day decides drew no marks
  while the Matrix drew its arrow grey; one rule now holds on both surfaces, and T-EQ has no exemption). The lord is marked as varying only where the engine says the lord varies: its
  part key `vargas.<K>.<P>.amsa` (unknown-time UT-7.2, the walk of the part's deity and lord over the day; vargaView
  `amsaVaries`). In the D2 and the D30 that key is the lord's own fact: the D2 has no deity, and each D30 deity
  belongs to one lord (Agni to Mars, Vāyu to Saturn, Indra to Jupiter, Kubera to Mercury, Varuṇa to Venus, vargas
  §2.1). There the lord is `--text-3` over the varies rule at its script's depth, and named `(varies with birth
  time)`; elsewhere it is plain under a grey sign. A sign the day decides can keep its lord: in Parāśara's triṃśāṃśa
  the last 5° of an odd rāśi and the first 5° of an even one are both Venus's (Libra, Taurus), and the last 5° of an
  even rāśi and the first 5° of an odd one are both Mars's (Scorpio, Aries). So a graha that crosses a rāśi junction in
  the day keeps its D30 lord. On 15 March 1980 at Chennai Saturn's D30 is Libra or Taurus, Venus's all day: its sign
  and its arrow are grey (Libra exalts it, Taurus does not), and its lord `Ve` is plain, named `lord Venus` (unit
  test). The Viṃśopaka bala table's contributions disclosure marks its Lord cell the same way in these two vargas (its
  lord is the sign's lord, which in the D2 and the D30 is this lord), and elsewhere by the engine's sign-lord key
  `vargas.<K>.<P>.signLord` (unknown-time UT-7.2; `vargaView` `signLordVaries`), listed only where the day gives the
  sign more than one lord: a graha whose day's signs share a lord keeps its lord plain beside its grey sign. On 7
  January 1987 at Chennai, time unknown, the Sun's D4 and D24 each change sign within the day between two signs of one
  lord: the signs are marked and the lords plain (unit test against the day's known-time charts; e2e) (Updated, S9-VA
  review 3: the lord was inferred from the sign, so 15 March 1980's Saturn D30, and the Sun's on 15 January, 14 March,
  14 May and 15 June 2024, read `lord Venus (varies with birth time)` while the lord held, W8 and W14; S9 wave 3:
  outside the D2 and the D30 the lord was marked with its sign, a shared lord too, until the engine's key landed).
- Each mark is named in its cell's accessible name after the sign: `Jupiter in D2: Karka, lord Moon, exalted, viśva …`,
  an open arrow's `exalted (varies with birth time)`.
- **Row key**: the graha's abbreviation 600 12 px and its name 400 10 px `--text-3` under it, 8 px from the card
  body's left, centred on the stratum (the name only where it fits the 64 px key column). The name is the one the
  tables' graha cell writes (`grahaCellName`: `Guru`, not `Guru (Bṛhaspati)`, which is 73 px and never fitted, so
  Jupiter's row alone had no name; Updated, S9), tagged in its own script. The focus
  graha's key is `--accent` (bold already) and its row (its pitch, `rowPitch`: the label band, the stratum and the
  halves of the gaps over and under them, so the rows' pitches tile the strata, each ending in the middle of a gap,
  3 px under the base ink's middle of the stratum above it; its same-sign rings stand inside it, their ink 2.665 px
  under its top under Latin labels and 2.34 under Devanagari, §2, §7)
  takes `--accent-wash-2` with a 2 px `--accent` edge at the body's left (the tables' selected-row edge: selection
  never rests on colour alone). A hovered graha's row (not the focus) and a hovered column take `--bg-hover`, over
  the same pitch and from the first row's pitch's top (Updated, S9 green-up review 2: the pitch was the gaps' halves
  alone, and the ring's ink stood 0.335 px over the wash and the targets under Latin labels, 0.66 under Devanagari, in
  the targets of the row over. Updated, S9 wave 3 review 2: the pitch was raised over the rings and cut short over
  the next row's labels, so the focus ring, which is its box, touched the base lines and the rings, §7; the 3 px over
  each row's labels, §2, give back the plain halves of the gaps).
  T1-04 names `--accent-wash-2` for the hovered column; that wash is the focus row's here, so a hovered column in it
  would read as a second focus (amendment requested, §10).
- **Score block** (R9, as amended R-P): the score `truncFixed(score, 2)` 600 12 px `--text-1`, its em box centred on
  the level line, at the score column's left. Beside it, 3 px on and on the score's baseline, `band k of N` 400 10 px
  `--text-3` where it fits the 96 px; else it takes its own line after the word (Updated, S9 fix round 3: the two
  were em-centred apart, their baselines 0.73 px apart). The grade word (`gradeWords`: Not auspicious, Some good effects,
  Middling, Wholly favourable; the Santhanam names under `santhanam8`) 400 10 px `--text-3`, broken at its spaces
  where it is wider than the 96 px column. The lines stand under the score where they fit the row's zone; else over
  it; else the fewest over it that let the rest fit under. The zone is the label band's top to the base, widened into
  the gaps between rows to 1 px short of their middles (so two rows' blocks stay 1 px apart); the first row's top
  stays on its label band, and the last stratum's foot 4 px clear of the first node row. A row's zone also starts
  4 px under the foot of the block over it where that block reaches into the gap (`G.blockGap`, about three times the
  1.39 px between two lines of one block), so two rows' blocks never stand as near as one block's lines and read as
  one (Updated, S9 green-up review 2: under nine strata Jupiter's `band 2 of 4` stood 3.07 px over Venus's
  `Middling`, 2.37 px for Venus and Saturn on 1 January 1987). Where no placement fits (nine strata, 40 px, and a
  three-line block, or a zone so started), a band on a line of its own is left to the row's name, the score's title
  and the spoken list (counted `bandsLeft`, listed in words, §3 C21); with the bundled face every block is one line
  beside the score and one under it.
  Pitch: 14.5 px from the score to a 10 px line, 13.5 px between 10 px lines. N is the grading's band count
  (`GRADE_BANDS`: 4 under `bphs4`, 8 under `santhanam8`); k counts the grade's band lowest first. Every score text's
  title is `gradeBandsTitle(grading)`.
- **Left out for want of room** (SCOPE C21): every sign label (`labelsLeft`), dignity mark (`marksLeft`), header key
  (`keysDropped`) and band line (`bandsLeft`) the drawing leaves out is listed in words, once each, in drawing order
  (`leftWords`): the header's keys first (`the D45 key`), then each row's signs (`Sun D4 Siṃha (same sign as D1)`,
  the sign's name with its ring's and varies rule's words), marks (`Venus D2 lord Sun`, `Saturn D45 debilitated
  arrow`) and band (`Jupiter band 2 of 4`), then the unscored rows' signs. The line `Not drawn for want of room: …`
  (`leftLine`) ends the drawing's accessible name, stands in the spoken list before the checks (§8) and so in Copy as
  text, and is the card's note after the caption or that note's title (§5). Its words are the sign's name, not the
  abbreviation the column could not hold (Added, S9 green-up review 2: the items were counted, and named only in
  their own cells' names, which no list gathered).
- **Unscored rows**: the abbreviation and name, then each column's sign abbreviation (the label rule, with its
  same-sign outline and varies mark as above) on a 16 px row, and `not scored` 400 10 px `--text-3` in the score
  column. Every sign of these rows is in the spoken list (§8), so one a narrow column leaves out under the label rule
  is still named. The row keys and glyph keys are in the label script and tagged with its language (`sa-Deva` under
  Devanagari), as the sign labels are (Updated, S9 fix round 2: they were untagged).
- **An unscored row's arrows.** A glyph cell carries the Matrix's arrow of its sign (`GlyphCell.marks`, the Matrix's
  `vargaArrow`, so the display markers settings apply: a node's arrow only under `markers.nodesDignity`, which is off
  by default; none where it is off), grey where the birth day decides it (`arrowOpen`, as a scored cell's). Beside
  its sign it follows the Matrix's cell, which it copies: an arrow whose sign the day decides is grey over the sign's
  own dotted rule (or its ring's dotted foot) and takes no rule of its own; only an arrow the day decides while its sign
  holds (`arrowVaries`) takes its own dotted rule, 1 px under its ink, as the Matrix's `.avar` arrow does. So a glyph
  cell has one dotted rule at most, at one depth (Updated, S9 wave 3 review 2: an open sign's arrow drew a rule of its
  own 1 px under its ink beside the sign's rule at the script's depth, a 2.1 px step under Latin labels and 3.3 under
  Devanagari in what read as one underline: 23 January 2001, the nodes' D16; a scored cell's arrow stands in its step,
  far from its sign's rule, and keeps its own). It is drawn as a scored row's arrow (`arrowPieces`, `.st-ar`), on the sign's em centre, its ink
  3.5 px after the sign's box (`G.labPad` + `G.ringW` / 2 + `G.ringClear`: 1 px clear of where a same-sign ring's ink
  ends, so it stands alike beside a ringed sign and a plain one), titled with its cell's words (`Rāhu in D16: Vṛṣabha,
  exalted`; a glyph row has no target, §7). It is drawn only where its ink ends `labPad` (2 px) or more inside the
  column's right side, so with the 5.5 px arrow a sign of width `tw` needs `tw + 22 ≤ w`: a ½-weight column holds
  none at the app's bodies, a weight-1 column and wider hold every Latin sign's. An arrow its column cannot hold is
  left out for want of room, counted (`marksLeft`) and listed (`Rāhu D7 debilitated arrow`, SCOPE C21); where the
  label rule leaves the sign out, its arrow goes with it, named in that sign's item (`Rāhu D7 Vṛścika
  (debilitated)`, counted once, `labelsLeft`). The spoken list names every arrow (§8). On the reference chart with
  node dignity markers on, the Ṣoḍaśavarga draws Rāhu's D16 ↑ and D60 ↓ and Ketu's D16 ↓ and D60 ↓ and lists the four
  in the ½-weight D7 and D40; on 23 January 2001 at Chennai, time unknown, the nodes' D16 signs change within the day
  and their D16 arrows are grey, each over its sign's one rule (unit test, T-EQ with `matrixRows`, and every glyph
  cell's rules at one depth; e2e T-EQ with the Matrix's cells, and on 23 January 2001 under Latin and Devanagari labels
  each node cell's `st-ul` rules at one depth and each arrow over an open sign grey with no rule of its own, shots
  `strata-nodes-open-en` and `strata-nodes-open-hi`). (Added, S9 wave 3
  review 1: under `markers.nodesDignity` the Matrix drew Rāhu's and Ketu's arrows and the strata's node rows drew,
  titled and spoke none, and the T-EQ compared the scored cells' arrows only.)

### 3a. Increase Contrast (I6)

Under `prefers-contrast: more` and the High contrast themes (`data-contrast="more"`) the tokens make `--chart-line`
the frame's ink and `--chart-frame` `--text-1`, so the band top and base would take the step edge's ink and the
skyline would no longer read as the one heavy line. As the prototype's contrast block does, the strata's band top,
base and leaders take `--line-control` and the step edge is 2 px (`vargas.css`, both blocks; the selector keeps the
`.view-vargas` scope). The e2e reads the computed strokes under both High contrast themes and the OS setting, and
shoots the card in each (Updated, S9 fix round 2: under contrast the furniture and the edge were one ink).

The day's marks stand at 3:1 or over against the card's paper in the light, the dark and both High contrast themes:
the open column's dotted outline (`--caution`; at 55 % over the paper in dark), the level lines and the VA1 caution
rule. The e2e reads each computed stroke on the unknown chart (outline, level lines) and the reference chart's
Ṣoḍaśavarga (caution rule, level lines), lays it over the paper as the browser composites it, and shoots the unknown
card under High contrast dark (Added, S9 VA fix round 2).

## 4. Unknown birth time: the day's range (VA2; R-K, R19)

Under an unknown time the chart carries VA2, `unknownTime.vimshopakaDayRange[set][P]` (IR-BT §6.1, the engine's own
unknown-time Viṃśopaka walk over `unknownTime.window`): the score's lowest and highest over the day (`score.lo`,
`score.hi`), every grade the score takes (`grades`, in band order) and each contribution's lowest and highest viśva
(`contributions[j].vishwa.lo`, `.hi`), in the record's order. The strata draw the day from it, by lookup (D24), and
no noon value stands in for a value the day changes (R-K) (Updated, S9 phase 2A-4: before VA2 drew, a score the
engine listed read `undetermined` with no level line, and a column whose viśva VA2 gave as a range drew no step, only
a dotted band over its full height; T1-04's VA2 layer now draws the range itself):

- **Steps.** Every column's step stands at its lowest viśva of the day, h·`vishwa.lo`/20, so the fill is the day's
  lowest points, Σ weight·`vishwa.lo`/20, at or under `score.lo` (IR-BT §6.1: equality needs every lowest viśva at one
  instant, which the day need not give). A column whose viśva holds (`lo` = `hi`, the record's viśva) draws its known
  step, as under a known time. So the filled area is not the score, and the frame says so: the rule line reads
  `Viṃśopaka = sum of weight × viśva / 20 · area = the day’s lowest points` (§5) and the caption `width = weight ·
  height = lowest viśva · area = lowest points` (Updated, S9-VA review 1: both kept the known time's `area = score`
  and `area = points`, a geometric identity the unknown-time drawing does not hold, as the frozen prototype's rule,
  caption and legend say). The caption names no level: the view's unknown-time note says the score is its range over
  the day between two level lines, and the caption must stand whole on its line at 1280 (`… · levels = score range`
  took 460 px of the 385 the header leaves there).
- **The caution band.** A column whose viśva the day changes (`lo < hi`, an *open* column) draws a band from its step
  top up to h·`vishwa.hi`/20: `--caution-wash` (`st-cau`, unstroked) with a dotted 1 px `--caution` outline (`st-cauo`:
  its two sides and its top; R-K's conditional texture), the outline at 55 % `--caution` in the dark themes and full
  `--caution` under Increase Contrast (§3a); the step edge (1.5 px) is drawn over the band's foot. Its cell's target
  says it (§7): `Jupiter in D45: Karka, exalted, viśva 10 to 18 over the birth day, weight 0.5`. The band's dotted top is left out only where
  its ink would touch the ink of a line drawn over the column (a clear gap under 1 px, `bandEnd`): a level line not
  broken there nor left out as a lid (§2, `levelsOver`: where the line is not drawn the band draws its own top), or
  the stratum's dashed top at viśva 20. That line is then the band's top: a dotted rule on a solid one
  reads as one thick rule, and on the dashed top the two dash patterns interleave into a near-solid two-colour line.
  A dotted top 1 px or more clear of a line reads as a mark of its own, and is drawn. The wash and the sides never pass
  h·`vishwa.hi`/20, the datum: a band drawn higher reads as a higher viśva. Only where a line just over the band's
  highest viśva stands for its top do they close on it, at the line's near edge, never its centre (at most 1.5 px
  over the highest viśva; SCOPE C67 amends the contract's ±0.25 px band top to this rule), so neither a false height
  nor a sliver of paper stands between them. Under a line that
  stands for its top they keep their height, so the band never ends under the day's highest viśva (R-K) (Updated,
  S9-VA review 1: a band top 0 to 1 px from a level line drew one thick or doubled rule, as at Mars's and Venus's D60
  of 23 August 1987; S9-VA review 2: the wash stopped 2 px under the line, a paper sliver between, and a band open to
  20 drew its dotted top on the stratum's dashed top; S9-VA review 3: the top was left out within 3 px of a line, and
  the wash rose to the centre of a line over it, so 94 bands of the four unknown charts stood up to 3.97 px, 1.53 viśva,
  over their highest viśva (23 August 1987, the Moon's D9 to 16.52 for 15), and 88 kept up to 3.83 px of wash over a
  line under them with no edge, beside bands of the same height that kept theirs). Where it is broken under a mark standing across it (Marks, below), the piece within
  1.5 px of the mark's ink box is left out. Two open columns side by side share one side: the left one draws it, over
  both bands' spans (their union, one piece where they meet or overlap), and the right one draws no left side, so no
  x carries two dash phases (S9-VA review 2: each band drew both its sides, and a shared side's two dotted strokes,
  begun at different heights, drifted into a denser dash than a single side's).
- **The score.** Where the day changes the score (`score.lo < score.hi`), two level lines, at h·`score.lo`/20 and
  h·`score.hi`/20, each drawn and broken as §2's one line is (over a column whose step top it would double); the
  score column prints `lo–hi` (each `truncFixed` 2, an en dash, no spaces: `9.15–14.00`), 600 12 px, its em centre
  midway between the two lines, so the lines lead into the numeral from above and below, titled `Over the birth day:
  9.15 to 14.00 (the birth time is unknown).` before the grades' `gradeBandsTitle` (`scoreRangeTitle`; Updated, S9-VA
  review 2: the title gave the grades alone, so hovering the range never said it was the day's). Where the score holds
  (`lo` = `hi`) it is drawn as known: one level line, the numeral on it. Where the two lines' centres are under 3 px
  apart, two 1 px strokes rasterise as one line, which would read as a score that holds; there a 1 px vertical join
  in the level line's ink (`st-lvj`) spans both, at least 5 px (centred on them), flush with the last x at which both
  lines still run, so the pair reads as a range closed by a bracket; each line stays at its own height. That x is
  their ends by the numeral where both run to it; where each is broken over the last column (its step edge leads to the
  numeral, §2), the end they share at that column's left side; where only one is, the end of the shorter (`levelJoin`)
  (Added, S9-VA review 1: 4 May 1987's Saptavarga Sun had its lines 0.2 px apart; Updated, S9-VA review 3: a pair
  either of whose lines was broken over the last column had no join and read as one heavier line: 4 May 1987's
  Saptavarga Venus, 0.78 px apart, and 23 August 1987's Saptavarga Mercury, 1.30 px).
- **The grade.** Where the day takes one grade (`grades` has one), its word and `band k of 4` stand as a known grade's
  do (W8, W14: a value that does not vary is shown plain). Where it takes several, the block reads `bands a–b of 4`
  (a and b the bands of the first and last grades the day takes; under `santhanam8`, `of 8`) on its own line, 400
  10 px `--text-3`, titled with the grades' words, then `gradeBandsTitle`: `Over the birth day: Some good effects
  and Middling. Bands of BPHS 7.26–27; …`. No grade word is printed there: none holds.
- **Marks.** A column's marks stand inside its step at `vishwa.lo`, on it, or over a level line (§3's places, tried
  in that order), their ink and box 1.5 px clear of every level line, and over an open column's band top or under it:
  their ink 1.5 px clear of its ink, their box clear of the band's outline (the audit's crossing rule; the em box over
  a Latin lord's ink is empty). Where no place keeps them clear of the band top too, they are placed as if it were not
  there and stand across it, and its dotted top outline breaks under them (above): the band top is the caution
  outline, not a line the score reads by, so it yields where a level line never does (Added, S9-VA review 1: under
  nine strata, h = 43, the grey down arrow of 15 March 1980's Saturn D45, viśva 5 to 15 under level lines at 6.3 and
  11.625, had no place clear of the four lines and was left while the Matrix draws it). Where no height keeps a
  column's marks clear of the day's level lines even so, they are left to the cell's name and counted (§3), as a mark
  too wide for its column is. Swept over the reference chart and the eleven unknown-time charts of the unit tests, the
  four sets, the default settings, `includeNodes` and `exaltMtOwnFull`, Latin and Devanagari and the four bodies, every
  arrow the Matrix draws for a scored graha is drawn, and the lords left are those `MARKS_LEFT` lists in
  `strata.test.ts` (T-EQ, each worked from the drawn lines alone, at the row's one line, §3), the same at all four
  bodies. Counted by chart, set and script: none under the default settings, 6 under `exaltMtOwnFull` and 129 under
  `includeNodes` (h = 40.5); as a chart's graha and varga, 0, 5 and 34 (Updated, S9 wave 3 review 2: 73 and 14 at
  h = 43, before the 17 px label band §2 the focus ring needs took 2.5 px of each of the nine strata; Updated, S9 green-up review 2: 12 and 85, and
  6 and 20, while a mark under a level line kept its box 1.5 px clear of the line as well as its ink, §3. Updated, S9
  green-up fix: 93 under
  `includeNodes` while the lower level line closed a box over 15 March 1980's Moon's D2, §2; with that piece left out
  its lord stands inside its step in the Daśavarga and the Ṣoḍaśavarga, under Parāśara's horā and the horā rule, in
  both scripts). Under the seven strata (h = 52) all are lords the engine says vary (grey, §3; the unit test holds each
  one's `lordOpen`). Under nine strata (h = 40.5) 43 of the 129 are lords that hold all day (`HELD_LEFT`), 42 of them
  Devanagari: a Devanagari lord reaches 12.68 px over the base on its 7.905 px line, and a viśva-7 step holds it inside
  from h = 42.66 (14.93 px), so at 40.5 it stands on the step or over a level line, and where the day's two lines stand
  under 13 px apart neither place is clear (15 March 1980, Venus's D30 `गु` in the Daśavarga: lines 19.64 and 26.22 px
  over the base). Each is named in its cell's target and listed (SCOPE C21); every arrow the Matrix draws is still
  drawn. No geometry with the focus ring 1 px or more clear of the bases and the rings (§7) reaches h = 42.66 in the
  607 px body: that needs the inter-strata furniture (band and gap) under 21 px, and the focus ring's line, its 1 px
  clearances and the Devanagari ring need 22.16. SCOPE C98 accepts nine strata so, with what is left out listed (C21):
  the state is opt-in and off by default, and the body does not scroll (Updated, S9 wave 4: a ruling was asked). (Updated, S9
  green-up review 2: five held, 7 January 1987's Mercury D2 under `exaltMtOwnFull` in the Daśavarga and 15 March
  1980's Saturn D2 and D30 under the horā rule and `includeNodes`, all in Devanagari; none is left now. Updated, S9-VA
  review 3:
  16 and 106, and 9 and 21, before a column stood inside on its own line under 1 px lower and a lord that holds lost
  its varies rule, §3). Their sign's facts (§3) are unchanged: a sign the day decides is grey over the varies rule,
  named in its cell's target, and its arrow too.
- **Names.** The row name reads `Moon: 9.15 to 14.00 over the birth day (the birth time is unknown), Some good effects
  and Middling, bands 2 to 3 of 4` where the grade changes, and `Mars: 7.70 to 8.95 over the birth day (the birth time
  is unknown), Some good effects, band 2 of 4 (5 to under 10)` where it holds (IR-BT VA2-D-03, 16 March 1980, the
  Ṣoḍaśavarga); a score that holds reads as known. An
  open column's cell name reads `Jupiter in D45: Karka, exalted, viśva 10 to 18 over the birth day, weight 0.5`:
  no points, since the engine gives no range of them, and the renderer computes none (D24).
- **The order of reading** (SCOPE C120). R9 as amended by R-P stands: the score's em box is centred on its level
  line or lines, and the block's other lines (the grade's words, a band on a line of its own) go under it where they
  fit, else over. The order of reading is fixed in words: the row name, and so each cell's description, the spoken
  list and Copy as text, gives the score, or the day's range, before those lines' words, wherever the block draws
  them (unit test `SCOPE C120: the row name, the spoken list and so Copy as text give each row’s score before …`:
  over the eleven unknown-time charts and six known ones, the four sets and the two measured bodies, 510 rows whose
  block stands over its score, 92 of them a range under an unknown time; the e2e step holds Copy as text to the
  spoken list line for line).
- **The inspector and the table.** The inspector's section prints the same score text, titled as the strata's
  (`scoreRangeTitle`) and said with a visually hidden ` over the birth day`, as the table and the Matrix say it
  (Updated, S9 green-up: a screen reader, which reads no title, heard the bare `11.12–13.72`), and grade (`bands a–b of 4`
  with the grades' words, each grade's name tagged with its own language and the joining `and` untagged), and each
  open contribution as `viśva 10–18 over the birth day`. The Viṃśopaka bala table's
  contributions disclosure, beside the strata, reads each contribution as the strata do (`strataData`'s cells): an
  open column's viśva `10–18`, plain as the strata and the inspector print it (a range is already the honest figure,
  W8, W17), titled `Lowest and highest viśva over the birth day (the birth time is unknown)`, and
  its points `undetermined` (titled `UNDETERMINED_TITLE`; the engine gives no range of them, R-U); a sign the day
  decides and its lord in the varies mark; its weights as the strata write them (`weightText`: `3`, `0.5`), a whole
  weight padding an invisible `.0` (in the Numerals setting's digits) so the decimal points line up. Its Total reads
  the strata's score (`scoreWords`): the day's `lo–hi`, plain, where the day changes the score, `undetermined` where
  the engine gave no day range, the score where it holds (Updated, S9-VA review 1: the disclosure's viśva range wore
  the varies mark the strata and the inspector do not, and its Total printed the working moment's score in the
  varies mark under a column of ranges and undetermined points).
- **The host surfaces** read the same day (INSTRUMENTS T1-04 Tests: no noon score or grade in the Matrix cell or the
  side card; INSTRUMENTS-PORT §6.1 States: the Matrix score cell, the side card, the row name and Copy as text read
  the same), each graha's from one lookup (`vargaView` `vimshopakaDay`, the strata's own: VA2 where it is of the
  record, `dayRangeOf`). The Viṃśopaka bala table's Score prints the strata's score text (`scoreWords`): `9.15–14.00`,
  plain, titled `scoreRangeTitle`, with a visually hidden ` over the birth day`, where the day changes the score;
  `undetermined` in the varies mark (`UNDETERMINED_TITLE`) where the engine gave no day range of a listed score; the
  score where it holds. Its bar draws the day as the strata do: solid to `score.lo`, then to `score.hi` a
  `--caution-wash` span in a dotted 1 px `--caution` outline (`.vg-span`), the solid's right corners square where the
  span follows it so the two meet flush (Updated, S9 green-up: the solid's rounded end let the track show through its
  corners at the day's lowest score, a pinch in the bar); no fill where the score is undetermined.
  Its Grade prints the word where the day takes one grade, `bands a–b of 4` (titled `Over the birth day: <the
  grades' words>. <gradeBandsTitle>`, `gradesDayTitle`, as the strata's band) where it takes several, and
  `undetermined` where the engine gave no grades of a listed grade. The Matrix's score cell prints the same score text
  (in the container under 760 px, whose 64 px column cannot hold `12.57–16.52` at 12 px, the range breaks after its en
  dash onto two lines, the rows there being 42 px). The Grid's Viṃśopaka card prints the same score text and bar; its
  score column is as wide as the widest score text the card prints (measured, at least its 34 px), so every bar of the
  card keeps one length. The aṃśa group, which no engine day range covers and no instrument draws, keeps the shared
  varies mark (W16) over the working moment's group. The top note (Grid and Matrix) opens with "A Viṃśopaka score the
  birth time decides is shown as its range over the day, and a grade it decides as the bands the range spans.", and
  the table's note says "Values in grey with a dotted underline change within the birth day." only where the table
  draws such a mark (W9) (Updated, S9-VA review 2: the host surfaces printed the working moment's score and grade in
  the varies mark beside the strata's range: two readings of one quantity on one screen).
- **The view's note** in the strata layout is the Matrix's note with one sentence of the strata's own after it: "A
  Viṃśopaka score the birth time decides is shown as its range over the day, and a grade it decides as the bands the
  range spans. Values in grey with a dotted underline change within the birth day. In the strata, a score's range
  stands between two level lines, and a varga whose viśva the birth time decides rises from its lowest viśva to its
  highest in a dotted band." Where the strata draw a dotted same-sign outline in some set (§3, vargaView
  `outlineVaries`), the Matrix's sentence for that mark follows the first two, word for word: "So does a dotted
  outline: whether the sign is the D1 sign." One mark, one name and one sentence on both layouts (W17): the mark is
  the Matrix's dotted outline, which the strata copy (§3), and neither note adds a D9 clause, the D9's vargottama being
  its D1 sign. It stands exactly where a dotted outline is drawn in some set at the card's body width and label script
  as they are (`strataRingDrawn`: a cell of a scored row or a glyph row whose sameness with D1 the day decides and
  whose sign the label rule draws, `dottedRingDrawn` over the four sets). A sign left out for want of room takes its
  outline with it, and the list of what was left out says it in words (§3, §8), so under Devanagari labels at a
  narrow body a chart whose rings all fall in columns too narrow for their signs has no such sentence. The card
  reports its body's width to the view from the mount's own box (`onBodyWidth`), in the commit that draws it; before
  it has measured, the note keys the outlines of the data. It is one text for the chart, whichever set is shown, as
  §4a's note is, so a set change never adds or takes away a line above the card (Added, S9 wave 4 review 1: the strata
  drew a dotted ring on 119 of 120 sample days of 1987 at Chennai, time unknown, and their note never said what it
  meant, while the Matrix's keyed the same mark. Updated, S9 wave 4 review 2: the note called the mark a `dotted ring`
  where the Matrix's calls it a `dotted outline`, added a D9 clause the Matrix's does not, and keyed the data, so on 8
  September 1987 under Devanagari labels at the 897 and 1057 px bodies it explained an outline no set drew.)
  The paragraph opens with the badge `Birth time unknown`, then a visually hidden `. `, so a copy of the note and a
  screen reader read two sentences (Updated, S9 wave 4 review 2: the badge ran into the note, `Birth time unknownA
  Viṃśopaka score …`).
- **No day range** (fail closed). Where the chart has no day range for a scored graha, or one that is not the
  record's (its columns not the record's, in its order; a viśva range not holding the record's viśva; a score range
  not holding the record's score; a score range that is a range where `vargas.vimshopaka.<set>.<P>` is not listed in
  `indeterminate`, or not one where it is; several grades where `.grade` is not listed, or one where it is; or grades
  without the record's grade), the `viśva day range` check withholds the card (§5); the renderer's mock engine fills
  no VA2. The spoken list, the inspector and the table then read each contribution's viśva and points
  `undetermined`, and the score `undetermined` where its key is listed (its grade plain where `.grade` is not).
- **Which column is open** is VA2's lookup alone, never the `indeterminate` keys: `vargas.<K>.<P>.dignity` is the
  dignity label shown (vargas §1.5.2 `display`), which puts partition, debilitated, exalted, mūlatrikoṇa and own ahead
  of the compound relation to the sign's lord that decides the viśva (vargas §7.2), and under
  `jaimini.dignity.relationshipMode = naisargika` never shows that relation: 4 May 1987 at Chennai, time unknown,
  Jupiter's D45 is Cancer, exalted, all day, its viśva 18 while the Moon is in Gemini and 10 once it is in Cancer
  (VA2 10–18: open); 1 January 1987, the Moon's D1 moves from Sagittarius, Jupiter's, into Capricorn, Saturn's, viśva
  15 at every hour (VA2 15–15: a grey sign over a known step). Under the UNVERIFIED horā rule the D2 viśva is the
  horā's (vargas §7.2), and VA2's walk scores it so under every D2 method: the part keys open nothing. (S9 lane
  review 1: a key rule drew varying viśva as known, 48 cells over 120 dates of 1987 at Chennai and 521 under
  `naisargika`.)

## 4a. Birth-time sensitivity of the signs (VA1)

Under a known time the chart's `sensitivity.vargaCells` (IR-BT §5.1, computed with the chart at its uncertainty U)
lists, per varga and graha, the sign's changes inside (−U, U]; a cell with no entry holds over ±U. The strata read it
by lookup (D24), for the scored rows and the unscored grahas' glyph rows alike (VA1's bodies are the nine grahas):

- A sign label whose cell has changes takes a dotted 1 px `--caution` rule at the varies rule's depth (§3: 3 px under
  a Latin baseline, 0.42 em under Devanagari); in a ring the rule is the ring's foot (its three other sides solid), as
  the varies rule is. A known time has no varies rule, so the two never meet. Colour is not the only signal: the rule
  is dotted, and the cell's target is titled and named with the change (§7); an unscored graha's glyph label, which no
  target covers, carries the title itself.
- The change in words, in a glyph label's title and after `sign changes within` in a cell's name: `D27 sign changes
  within the assumed ±5 min: Vṛṣabha to Mithuna (Bhaga to Pitṛ) 57 s after the
  recorded time`: the varga, then each change, `<from> to <to>`, the BT2 part names where the engine gives them, in
  the label script as every surface writes a part (SCOPE C37, `partName(varga, name, mode)` in `model/vargaNames.ts`):
  IAST under Latin labels (ruling 14: the engine's `Pitara`, `Vishnu`, `Maheswara` are Santhanam's spellings), and
  Devanagari under the Devanagari labels, every varga's part (`भग to पितृ`), the D60's agreeing with
  `SHASHTIAMSA_SPELLED` (`विष्णु`); the Vargas view's deity column writes them so too, so one name is spelled one way
  on the view (W17; Updated, S9 green-up review 2: under Devanagari only a D60 part was Devanagari, every other part
  IAST inside a phrase of Devanagari signs, as the deity column wrote them; S9-VA review 3: the D60 parts were IAST
  beside the D60 table's Devanagari), and the instant as the intake's stability sheet writes it
  (`fromRecordedTimeText`: whole seconds, truncated, `before` or `after the recorded time`), joined by `; `. U is
  written as the Sandhi Ladder writes it after `within` (W9, sandhi `uWithin`): `the assumed ±5 min` where U is the
  Settings default the chart does not record, `±15 min` where the chart records it, each in the intake's accuracy
  chips' form (W11's no-break space). T1-04's `D60 Sg → Cp at +3:12` is written in words: W3 forbids a text arrow,
  and the app's other surfaces say an instant from the birth so. (Updated, S9-VA review 1: the part names were the
  engine's ASCII and an assumed U read as if recorded.)
- The cell name carries `, sign changes within the assumed ±5 min: Vṛṣabha to Mithuna (Bhaga to Pitṛ) 57 s after the
  recorded time` after the sign's facts, so a label the label rule leaves out (§3) is still said. The label lies under
  the cell's pointer target, which takes the pointer, so each target carries its cell's name as its own `<title>`: the
  pointer's tooltip over any cell says the cell's facts, a VA1 change and an open column's day range among them (§7;
  Updated, S9-VA review 1: the titles of the labels and bands were under the transparent targets, so no pointer
  reached them).
- The view's note, under a known time in the strata layout where a cell of any of the four sets changes within ±U,
  names the mark and the sets that draw it: "In the strata, a sign over a dotted rule in the caution colour changes
  within the assumed ±5 min of the recorded time; this chart has such a sign in the Ṣoḍaśavarga. The cell's tooltip
  and name say when." (`such signs` where the sets hold more than one graha's varga; the sets in their order, `the
  Daśavarga and the Ṣoḍaśavarga`, or `every set`). Its lines are balanced (`text-wrap: balance`), so no line holds
  one or two words alone (Updated, S9 green-up: at 1440 `say when.` stood alone on the second line, which `pretty`
  leaves, avoiding a single word only). It is one text for the chart, whichever set is shown, so a set
  change never adds or takes away a line above the card, and the card, the drawing and the table never move under
  the pointer (U as above; Added, S9-VA review 1: nothing on screen said what the dotted caution rule meant; Updated,
  S9-VA review 2: drawn only while the shown set had such a cell, the note and the view's 16 px gap came and went
  with the set, moving the card and the table's own set control 32 px after the MORPH).
- The spoken list (= Copy as text) gains one line after the unscored grahas': `Sign changes within the assumed ±5 min:
  Moon D27 Vṛṣabha to Mithuna (Bhaga to Pitṛ) 57 s after the recorded time` (every drawn cell with changes, rows in
  order, columns in order, joined by `; `), or `Sign changes within the assumed ±5 min: none`.
- No `sensitivity` (an unknown time) or no `vargaCells` on it (an engine without VA1): no rule, no title, no line
  (T1-04: nothing until VA1 ships). The reference chart (U = 300 s) has one such cell in the Ṣoḍaśavarga, the Moon's
  D27 (IR-BT VA1-D-01: Taurus to Gemini, Bhaga to Pitara, 57 972 ms after the birth).

## 5. Checks (INSTRUMENTS §1.9; fail closed)

- `Viṃśopaka` (`checkVimshopaka`): every scored graha's weights sum to 20, and all share one column order and set of
  weights (the strip is one partition). Label `weights sum to 20` (Updated, S9 lane review 1: `weights 20`, before the
  kit's label was reworded).
- `Points` (new, in `strata/layout.ts`): every scored graha's Σ points equals its score within 1e-9. Label
  `points sum to score`; withheld words `Jupiter's points sum to 9.875000, its score is 9.825000` (6 decimals,
  truncated, so a difference under 1e-3 still shows).
- `Day range` (`checkDayRange`, under an unknown time only): every scored graha has the engine's day range (VA2)
  of its record (§4: the record's columns in their order, each range holding the record's viśva; a score range holding
  the record's score that is a range iff the score's key is listed; grades holding the record's grade, several iff
  the grade's key is listed). Label `viśva day range`;
  withheld words `the engine gave no day range of Jupiter's viśva, so no varga's viśva can be shown as fixed over the
  birth day` (Added, S9 lane review 1).
- `Open score` (`checkOpenScores`, under an unknown time only): every graha whose score the day changes has a
  column whose viśva the day changes (VA2, §4). Otherwise every step would be drawn as known, and the filled area would
  show one score as the day's when the day has a range of them (R-K). Label `no noon area`; withheld words `Moon's score varies
  with the birth time, but no varga's viśva does, so its strata would draw the working moment's score as known`
  (Added, S9 fix round 3: the T-FAIL tested a helper of the test's own; the product had no such check).
- Every check has its own name (the rule line keys its checks and `Withheld` its `data-withheld` by it) (Updated, S9
  green-up: the two unknown-time checks were both named `Unknown time`, and the rule line's duplicate keys left a stale
  check in the DOM; IK-green's request).
- **The unit tests' unknown-time oracle, shown failing (SCOPE C85).** No noon value under an unknown time is a check
  the card runs; the unit tests hold it with `dayShown`, which reads the scene, the cells' names and the spoken list
  against the known-time charts of the birth day every 3 hours (§4), and which every other test calls on a right
  rendering. C85 asks a check that claims a T-FAIL case to show it failing. On the unknown chart (23 August 1987 at
  Chennai, time unknown), Ṣoḍaśavarga, the Moon (12.57–16.52 over the day, two grades) and its D7 (viśva 15 to 20,
  the record's 18), seven wrong renderings are each named: the record's score printed, one of the two level lines
  unmarked, the D7's band taken out, its step at the record's viśva, its cell named with one viśva, a grade word
  drawn, and the row drawn and spoken as held at the record's score and grade (unit test `SCOPE C85: dayShown names
  each noon value …`; Added, S9 wave 3 review 1).
- A failed check replaces the drawing with `Withheld`; the Grid, the Matrix and the Viṃśopaka bala table are left as
  they are. The rule line: `Viṃśopaka = sum of weight × viśva / 20 · area = score · BPHS 7.17–27`
  (under an unknown time `· area = the day’s lowest points`, §4, in the line, its title and its spoken text)
  (the bundled faces have no Σ; the source is the text's ślokas, as the Kakṣyā and Kāraka cards cite theirs: the
  weights, the viśva of each relation, the sum and its grades; the tags' titles cite the book's verses or page too,
  never a section of the app's spec, SCOPE C31, C46), short
  form `Viṃśopaka = sum of weight × viśva / 20`. Its tags, boxed by the kit without brackets as the other cards' are:
  `set <name>`, `grading <BPHS 7.26–27 | Santhanam>`, `<varga> <method>` for each varga of the set charted by a method
  other than Parāśara's, and each Viṃśopaka setting in force that changes the drawn values and that vargas §7 marks
  disputed, UNVERIFIED or the app's own (INSTRUMENTS §1.9; `settingTags`): under the Saptavarga its weights' order,
  `weights Santhanam’s table` (`[convention]`, disputed) or `weights BPHS ch. 6 order` (UNVERIFIED); `exalted,
  mūlatrikoṇa or own: full` (UNVERIFIED) under `dignityMode = exaltMtOwnFull`; `special horā` (UNVERIFIED) under
  `horaSpecial`; `Rāhu and Ketu scored` (`[convention]`, the app's rule) under `includeNodes`. Each setting tag's
  title says why, citing the book's verses or page (`BPHS 7.18–19`, `BPHS-S p. 97`), never a section of the app's
  spec (SCOPE C31, C46: no developer id in a visible string; Updated, S9 close-out: the titles had read `Disputed
  (vargas section 7.1): …`, a section of the spec); the spoken list says them in a line after the head, `Rules in force:
  weights Santhanam’s table (disputed)`. An UNVERIFIED setting's tag is a setting tag, the kit's kind `variant`: its
  words drawn in a solid ring and heard `in force: special horā`, its title saying that it is unverified and why, and
  the spoken list saying `(unverified)` after it. **The rule line carries no Unverified Badge** (SCOPE C118): the kit
  draws `Rule · <what> · <source>` as one box before every tag, so a Badge on the line stood after the citation or after
  another tag (`grading BPHS 7.26–27 [Unverified]`, read as the grading unverified), its subject heard (`Unverified:
  special horā`) and drawn nowhere. The Badge stands beside drawn words of its own in the view's rules note (next
  bullet) (Updated, S9 freeze pass, C118: the three were the kit's unverified tags, each drawn as the Badge alone).
  A tag's words are joined by no-break spaces (`set Ṣoḍaśavarga`), which also
  keeps them apart in the kit's inline-flex tag (§10). The source names the work as the grading tag beside it does,
  `BPHS`, as the Kāraka Ladder's and the River's rule lines cite theirs (`RULE_SOURCE`; IK.md's request, §10)
  (Updated, S9 green-up review 2: the line read `Bṛhat Parāśara Horā Śāstra 7.17–27` beside `grading BPHS 7.26–27`,
  one work named two ways. Updated, S9 fix round 3: the source was the spec's own `vargas sections 7.2–7.3`; the tags
  printed literal brackets inside their boxes; no setting was tagged.)
- **The rules note** (SCOPE C118, C138, C142; `unverifiedRules`, Vargas.tsx `RulesNote`). In every layout, where an
  UNVERIFIED Viṃśopaka setting is in force, the view draws one paragraph directly above the layout (the strata's card,
  the Grid's tiles, the Matrix), after §4's and §4a's notes: `Viṃśopaka rules in force:`, then each such setting's
  words followed by the shared Unverified Badge (W6),
  separated by ` · `, in the rule line's order: `Saptavarga weights BPHS ch. 6 order [Unverified] · exalted,
  mūlatrikoṇa or own: full [Unverified] · special horā [Unverified]`. Each item (its words and its Badge) is titled
  with its tag's title. The note is one text for the chart, whichever set is shown, as §4's and §4a's notes are, so a
  set change never adds or takes away a line above the card; the Saptavarga's weights are therefore named with their
  set, and listed under every set while that setting is in force (the rule line tags them under the Saptavarga only,
  where `set Saptavarga` stands beside the tag). Its figures follow the Numerals setting, its citations in Latin
  digits (C23). Under the defaults no note is drawn. The Badge stands outside the card because the card has no room
  for a row of words and a Badge in every state: the body is 607 px, and the seven strata and the node rows end at
  593 (595 under Devanagari labels) and nine strata at 605.5 (§2), so a row holding a Badge 13 px tall (the River's
  and the Kakṣyā's size in a drawing) would take height from every stratum and drop marks the strata now hold; the
  title row leaves about 63 px beside the caption at 1280 (e2e shot `strata-card-1280-*`). The note stands where the
  view already keys the strata's marks in words (§4, §4a), in view with the card. SCOPE C138 confirms this placement
  as built (S9's question of the freeze pass). **The other surfaces** (SCOPE C142, amending C138): the Grid's
  Viṃśopaka card, the Matrix's Viṃśopaka column and the Viṃśopaka bala table print the same scores, and under an
  UNVERIFIED setting they had printed them with nothing on screen to say so (detail-QA round 1: `dignityMode =
  exaltMtOwnFull` alone moved the Moon's Ṣoḍaśavarga score from 7.75 to 6.12 on all three, with no Badge and no word).
  So the note above is drawn in the Grid and the Matrix layouts too, in the same words, whenever the strata would draw
  it. The Viṃśopaka bala table names the same rules in its note, after the set's count and weights: `Rules in force:`,
  then the same items, each its words and the Badge, titled as above, separated by ` · ` (`RuleItems`, the note's own
  items). A setting is named once in the note (SCOPE C152): while an item names the Saptavarga weights (the Saptavarga
  shown, `saptavargaWeights = chapter6Order`), the count phrase drops its weights clause, `7 vargas. Rules in force:
  Saptavarga weights BPHS ch. 6 order [Unverified] · …` (the fix pass's note read `7 vargas, BPHS ch. 6 order weights.
  Rules in force: Saptavarga weights BPHS ch. 6 order …`, one setting in two word orders). Under the other sets the
  clause names Parāśara's weights, which no item names, and stays; elsewhere each surface keeps its form (prose
  `<name> weights`, a tag `weights <name>`). Strength's Viṃśopaka bala panel names the same items in its note (U6 §2.3,
  SCOPE C151). The Grid card's one-line foot keeps its words (`Parāśara · ticks at 5, 10 and 15`: it has no room for a
  Badge), and its title names the rules in force after the weights and ticks, `Unverified rules in force: <the items'
  words, separated by semicolons>.`. Under the defaults none of these is drawn and the foot's title is as before. The
  e2e reads the rules on every surface that prints a score (the Grid with its card's title, the Matrix, the table in
  each set with its count phrase, the strata), under `dignityMode` alone and under all three settings, and shoots the
  table's note under the Saptavarga with all three. The e2e reads the note in
  both themes at 1440 and 1280 in its longest form, all three settings in force, each Badge 4 to 8 px after its words
  and level with them within 2 px (land pass; S9's verify of the freeze pass: the dark note and the three-item form
  had not been drawn).
- **Caption** (INSTRUMENTS §1.2, the card's note): `width = weight · height = viśva · area = points · level = score`,
  the frame named; under an unknown time `width = weight · height = lowest viśva · area = lowest points` (§4), whole
  on its line at 1280 as at 1440 (the kit's chrome audit). No runtime check reads the drawn area (the unit tests hold
  it, §2 and §4), so no check is named for it. No legend row is drawn: T1-04 has none, nine strata leave no row for one, and each mark is named
  where it stands (the cells' names, which are their targets' titles, the glyph rows' titles, the spoken list) (Added,
  S9 fix round 3). Where the drawing leaves something out for want of room (§3, SCOPE C21) the note goes on, 12 px
  after the caption, with what was left (`LeftNote`, a fit ladder over the title row's free room, the note's width and
  the spacer's after it; `leftNoteRungs`, the caption's rungs on the kit's `leftOutRungs`, read by its `leftOutAt`, the
  lead and the words the kit's `LEFT_LEAD` and `leftOutText`, as every instrument's, SCOPE C64; Updated, S9 wave 4: the
  strata kept a lead and a ladder of their own): `Not drawn for want of room: Saturn D7 Kanyā; …` in words where the list is
  Latin and fits, else `3 not drawn for want of room`, else `3 not drawn`, else that after the caption's first three
  terms, else, last, the compact `+3` after those three terms (SCOPE C64), which stands also where nothing fits, so
  what was left out is never invisible; its words are said to a screen reader as `3 not drawn for want of room`. The
  full words are the note's title wherever a shorter form stands (prefixed by the caption where that is cut), and the
  note is never clipped (the kit's chrome audit). A list with Devanagari words is measured in no face of the kit's,
  so it is only ever the title. (Updated, S9 wave 3: where none fitted the note was the caption alone, and what was
  left out showed only in the drawing's name, the spoken list and Copy as text.)
- **Numerals.** The Numerals setting's digits are used for every figure the card states (`StrataData.figs`): the
  rule line, its tags and their titles, the checks' labels and words (the withheld card's too), the set control's
  counts (`१६ vargas`), the header keys' titles, the cells' and rows' names and the spoken list, as the
  score, the band and the axis already were; a varga's key (`D9`, `D60`) stays as every surface writes it
  (Updated, S9 fix round 2: the rule line, its tags, the titles, the names and the spoken list ignored the setting,
  so `Jupiter: ९.८२` stood over `vargas sections 7.2–7.3`). A citation keeps its Latin digits everywhere (ruling
  C23: it names an edition's verse, chapter or page, and is copied and searched as
  printed): `BPHS 7.17–27`, `grading BPHS 7.26–27`, `BPHS-S p. 101`, `BPHS 47`,
  `the chapter 6 order`, in the rule line, its tags, every title and the spoken list, while the figures around
  them follow the setting (`Grades of BPHS 7.26–27, lowest first: Not auspicious under ५ …`); the Vargas view's titles
  (the Grade head's, a grade span's) the same, through C23's one shared helper (`@shared/format` `citedNumerals`)
  (Updated, S9 green-up: the setting's digits replaced a citation's, `Bṛhat Parāśara Horā Śāstra ७.१७–२७`; S9 wave 3:
  `vargaView`'s own `citedFigures`, kept until the shared helper landed, is gone).
- The grading tag's title says what is the app's under the grading shown (`gradingTag`): under `bphs4` `Bands of BPHS
  7.26–27; which band a score of exactly 5, 10 or 15 takes is an app convention`, since vargas
  §7.3 marks the thresholds VERIFIED from BPHS 7.26–27 ("below 5 … above 5 but below 10 … up to 15 … above 15") and
  only the handling of a score exactly at 5, 10 or 15 UNVERIFIED (Updated, S9 lane review 1: the title read `Band
  edges 5, 10 and 15 are an app convention`, which denied the text the tag cites; the amendment of T1-04's sentence
  is requested, §10); under `santhanam8` `Bands of R. Santhanam’s own assignment (BPHS-S p. 101); boundary handling
  is an app convention`, since there the eight bands of 2.5 points are Santhanam's numerical
  assignment (vargas §7.3: "The percentages given by me are numerical assignments") and only the edges' handling is
  the app's (Updated, S9 fix round 1: the `bphs4` title stood over the Santhanam tag).
- The `Rāhu and Ketu scored` tag's title words the nodes' rule as the engine scores them under the settings in force
  (vargas §7.2; `nodeRuleWords`), after `The app’s rule: BPHS gives no Viṃśopaka rule for the
  nodes.`: under the default dignity mode `A node scores 20 in its own signs and 10 in any other, its own signs those
  of the node dignity scheme.`; under `exaltMtOwnFull` `A node scores 20 in its exaltation, mūlatrikoṇa or own signs,
  0 in its debilitation sign and 10 in any other, its signs those of the node dignity scheme.`; under the node
  dignity scheme `none` `This node dignity scheme gives a node no signs of its own, so a node scores 10 in every
  sign.`; each then `Setting in force. Node dignity scheme: BPHS 47.` in the Settings view's words, as the other
  cards' setting titles name a setting (Updated, S9 lane review 1: the title said a node scores 20 in its own sign and
  10 in any other while, beside the `exalted, mūlatrikoṇa or own: full` tag, the strata drew Rāhu's viśva-0 steps in
  its debilitation sign and 20 in its exaltation and mūlatrikoṇa signs, and it did not name the scheme that decides a
  node's signs).
- **Vocabulary.** The four Viṃśopaka groups of vargas (Ṣaḍ-, Sapta-, Daśa- and Ṣoḍaśavarga, vargas §7.1) are the
  varga **set** on screen: the card's control is named `Varga set`, its tag `set Ṣoḍaśavarga`, and the Viṃśopaka bala
  table's control and words say the same. The view bar's `Scheme Parāśara ⌄` names the varga calculation methods
  (U8; `steps/vargas.mjs` holds its wording), and "group" names the table's aṃśa group (Pārijāta, Uttama, …), so
  neither word is used for the set (Updated, S9 fix round 1: the card read `[scheme Ṣoḍaśavarga]` beside the view
  bar's `Scheme Parāśara`, two meanings of one word on one screen). The specs keep "scheme" (vargas §7.1).

## 6. Motion

- The set control in the title row, one option list with the Viṃśopaka bala table's control (`setOptions`):
  `Ṣaḍvarga · Saptavarga · Daśavarga · Ṣoḍaśavarga`, each option's count spoken after its name and in its `title`
  (`16 vargas`): the drawn name is `aria-hidden`, and one visually hidden run says the name and the count together, so
  the radio's accessible name is `Ṣoḍaśavarga, 16 vargas` (Updated, S9 fix round 3: the card's options read
  `Ṣaḍ · Sapta · Daśa · Ṣoḍaśa`, the table's the full names, and the count was only in a title no screen reader says;
  Updated, S9 green-up: the name and a separate hidden `, 16 vargas` computed `Ṣoḍaśavarga , 16 vargas`, the hidden
  run positioned out of flow and joined with a space), changes the set with a MORPH over `--dur-morph` (`layerTween`): the two column orders are matched along their longest common
  subsequence; a matched column keeps its identity and changes width, an unmatched one leaves (shrinks to 0 and fades)
  or enters (grows from 0); all move on one eased progress, so the strip stays a partition at every frame
  (Σ widths = S) and each step height interpolates (an entering column from its target height). The level line
  moves with the drawn skyline's mean height where every column holds at both ends; otherwise (under an unknown time,
  §4) the lines move with the lerped `score.lo` and `score.hi`, and an open column's caution band with its lerped
  `vishwa.lo` and `vishwa.hi` (Updated, S9 phase 2A-4: a score open at either end had no line between the ends). Labels, the score block and the
  annotations are not drawn in the frames before the last; they come back with the cold layout at p = 1. The row keys, names, axis
  labels and the rows' washes stay. A leaving column shrinks to 0 and fades (the kit's motion marks carry an opacity,
  `MotionMark`): the skyline of the staying and entering columns is one fill and one edge at full ink, and in it a
  leaving column's height eases from its own to the drawn height of the column before
  it (after it at the strip's start; `morphHeights`), so as it narrows it joins its neighbours by one riser, never a
  spike or a notch whose two edges close into a needle; its own shape where the skyline's differs (its fill above the
  skyline's top, its outline, an open one's caution band) is drawn apart at opacity 1 − p. At p = 0 the frame is the
  cold layout of the set left. The frame at p = 1 is the reached set's cold scene itself (`restFrame`: its marks, the
  dynamic layer's under the state on screen, and its texts, labels and score block included), so the tween's last
  frame and the commit one frame later raster alike, pixel for pixel (ruling C24; Updated, S9 green-up: the p = 1
  frame was the in-between frame at 1, unlabelled, and the kit's `frameStrip` found 40 000 to 58 000 pixels apart from
  the cold render in every strip). (Updated, S9 lane review 1: a leaving column was drawn in the skyline at full ink to
  the end, a dark double-stroked needle as it narrowed, its two 1.5 px edges about 1 px apart.) Under reduced motion
  (`--dur-morph` 0) the change commits at once.
- The end: the tween's last step settles the motion layer (`MotionLayer.settle`) and commits the set reached as the
  card's own React state, so one render both draws the reached set's cold scene and empties the motion layer (the two
  are updates of one priority from the one frame); that render's layout effect then writes the set to the tab's bus,
  before the frame is painted. The reached set stands for the bus record it was reached over, so the bus's next
  record (that write, or any other) supersedes it. A bus write is an update of another priority (`useSyncExternalStore`), so written from
  the frame itself it drew the new scene under the hidden layers in a render of its own, and the screen kept the last
  in-between frame until a later task settled it (Updated, S9 fix round 1).
- A set written to the bus by anything but the MORPH (the Viṃśopaka bala table's control, §7) while a MORPH runs
  cancels it: the motion layer settles with nothing committed and the strata show the bus's set at once.
- From its start a MORPH's target is card state: the set control shows it checked, and a choice of any other set
  during the MORPH, the one being left included, is a new choice. The MORPH stops; the set being left is shown at once
  (nothing changed on the bus), and another set MORPHs from the set last committed. (Updated, S9 fix round 3: the
  control showed the set being left until the end, so a click back on it never fired, and the card, the table and
  the bus landed on the set the user had just left.)
- A MORPH under way when the card is hidden (its view or tab put in `<Activity mode="hidden">`, whose hiding runs the
  card's effect cleanups) or unmounted (a switch to Grid or Matrix) stops there, and the set it was going to is
  written to the tab's bus at once, as under reduced motion: the choice stands, and the card, the set control and the
  table agree on it when the view is shown again. (Updated, S9-VA review 2: the cleanup cancelled the MORPH but kept
  its target as card state, so the control showed the set chosen checked over the strata of the set left, and a click
  on that set did nothing.)
- The column wash on hover and the focus row's wash are state, drawn at once (no tween); nothing animates at rest.

## 7. Keys, linking and persistence

- One Tab stop in the drawing (roving `tabindex` on its cells). ← → move the column, ↑ ↓ the scored graha; Home / End
  the row's ends; Enter opens the cell's varga enlarged (the Grid's dialog, R13); Space selects. The cursor's own
  moves (the keys), a click and Space make the row's graha the tab's focus object (`ChartTab.selection`), so the
  inspector follows; focus alone moves the cursor and selects nothing, so Tab through the drawing leaves the focus
  object as it was (the Matrix's cells too). While a cell holds focus the keys act from that cell, even where the
  focus object is another graha's (a cell focused by a pointer or by Tab after a pick in the table), so Space selects
  the focused cell's graha and → moves from it (Updated, S9 green-up review 2: the keys acted from the focus row's
  cell, so Space on the Moon's focused D3 under Saturn's focus selected Saturn again). The Tab stop is on the focus graha's row where it is scored (T1-04:
  graha row = focus object), in the cursor's column. (Updated, S9 fix round 3: focus selected, so Tab through the
  card replaced the tab's focus object, and the Tab stop ignored a graha chosen in the table.)
- Cell hit areas (I6, `hitBoxes`): along a row the cells' targets partition the strip over the row's pitch (`rowPitch`,
  §3: the label band, the stratum and the halves of the gaps, so every ring is in its cell's target and the rows'
  targets tile the strata, with no strip between two rows in no target): the row is cut at the column boundaries and
  each boundary moved as little as it can (least squares, by isotonic regression) so every cell is at least 24 px
  wide. Wide columns keep their sides; a run of narrow ones spreads into its wide neighbours. So no two targets
  overlap, none leaves a gap, each is at least 24 × 24 px, and every label's and mark's centre lies in its own
  cell's target. IK.md §4 (IN-karaka §12) keeps a ring's line more than 2 px clear of every text of the drawing but
  the ones it holds whole: a target's top and foot, the gaps' middles, stand 3.61 px over the em box of the next row's
  labels and 3.445 px under the em box of the row over's lowest marks (Updated, S9 wave 3 review 2: under the 14 px
  label band the targets ended 2.5 px over the next row's labels, `ringTextClear`, and a 1.055 px strip, 0.73 under
  Devanagari, was in no target).
- **The focus ring is the cell's column over its target's height** (`cellRing`: the column's two sides each moved
  `G.ringIn` (1 px, half the ring's 2 px stroke) into the column, over the target's top and foot, the gaps' middles).
  The drawing draws one ring, `path.st-ring` in the mount's overlay (one node; a ring per
  target, the kit's `hitOutlined`, took the heaviest drawing, nine strata under an unknown time, from 762 nodes to 906,
  over §6.1's 900), at the cursor's cell, which a focused cell is (§7 above), stroked 2 px `--accent` while a cell has
  keyboard focus (`:focus-visible`); the targets draw no ring of their own (`vargas.css`; the kit's `overlay`, IK.md
  §4, and its focus sweep's `ring` option, IK.md §16). Its ink and the drawing's:
  - Its top and foot stand in the gaps' middles: their ink 1.5 px clear of the base ink of the stratum over and of its
    own row's base ink, 1.665 px over the next row's same-sign rings' ink (1.34 under Devanagari labels) and 1.665 px
    under its own row's (1.34), and the first row's top 1.5 px under the corners of the header leaders' ends (§2).
  - Its sides are its column's edges, 1 px in: their ink covers the inner 0.75 px of a step riser on the edge (the
    riser is that edge, and the ring marks the column). It cannot stand on the edge, as the frozen prototype's cursor
    does: the label rule lets a neighbour's sign stand exactly `labPad` (2 px) off the edge, so a line on the edge is
    within IK.md §4's 2 px (run `S9-w3r1fix-r1`, below). Nor can its ink keep 1 px off the riser: that needs every
    label 4.75 px inside its column, which leaves no sign in a ½-weight column at the app's bodies (17.6 and 21.6 px).
  - **It never hides a mark.** Where a same-sign ring's ink would come within 1 px of its ink (a ringed sign in a
    narrow column, whose ring stands on the column's edge: the label rule lets the ring's ink reach 0.5 px past it; a
    neighbour's ring reaching over the edge), its side stops 1 px short of that ink, over and under, so the ringed
    sign keeps its whole ring while its cell has focus, and the focus ring's side runs on below it (`focusRing`: the
    ring's path, its pieces cut at those stretches; a rectangle with no ring near stays one closed path). Swept over
    every cell of five charts, the four sets, both scripts and the 897, 906, 983, 1057 and 1066 px bodies, every focus
    ring's ink stands 1 px or more clear of every same-sign ring's ink, and its top and foot 1.5 px of the bases' (unit
    test; the control: at the 1280 bodies the whole rectangle comes within 1 px of a ring), and the e2e focuses the
    Sun's D4 at 1280, a ringed sign in a ½-weight column, checks the drawn path's ink 1 px or more from the ring's and
    shoots it (`strata-focus-ring-same-1280`)
    (Updated, S9 wave 3 review 2: the ring's sides were drawn whole over the column's edges, so in a ½-weight column
    they covered both sides of a focused cell's same-sign ring, which read as an underline: shot
    `strata-card-1280-parchment-light`, the Sun's D4; and its top overlapped every ring's top by 0.5 px).
  The label rule and the marks' room keep every label and mark
  `labPad` (2 px) or more inside its own column, so the ring holds its cell's label and marks whole (1 px or more
  inside its line) and stands `labPad` + 1 = 3 px or more from its neighbours' (the label rule allows a label exactly
  `labPad` from its column's sides, so a ring on the column's sides stood exactly 2 px from a neighbour's sign, not
  more than 2); at the strip's ends it stands 5 px from the axis labels and 13 px from the score column. It stands on
  its target as the kit's sweep reads it: the column's centre lies in the target, and the target's centre in the ring,
  a side standing on the target's centre where that centre lies less than 1 px inside the column (0.42 px at the
  897 px body's D20, whose neighbour there, the wide D16, holds its texts far off; unit test). So every ring passes
  more than 2 px clear of every text of its own row and of the rows over and under it (unit test: five charts, every
  set, both scripts, five bodies, and every sign as wide as the label rule allows in the set's narrowest column), and the e2e's
  T-A11Y walk steps every column of the shown set's first row at 1280 × 720, 1280 × 800, 1366 × 768 and 1440 × 800,
  with the kit's focus sweep reading `.st-ring`. It starts on the Sun's D1, which the step's switch back to the view
  clicks, and every key moves the cursor, as the sweep requires: `End`, `Home`, one `→` for each column after the
  first (the set's count, read from the drawing), `↓`, `Home`, `↑`, so it ends on the Sun's D1 and each height starts
  where the one before did (Updated, S9 close-out: the walk was `Home`, fifteen `→`, `↓`, `End`, `Home` in every set
  and from wherever the cursor stood, so in run `IK-w4-r2fix-r1` `Home` at a row's D1, a `→` past the last column of
  the Ṣaḍ, Sapta and Daśa sets, `↓` on Saturn's row and `End` after the fifteenth `→` did nothing, 88 failures of the
  kit's check that each key acts) (Updated, S9 wave 3 review 1
  fix: the ring on the column's sides failed run `S9-w3r1fix-r1` at 1366 × 768 under Devanagari labels, “the ring
  through 1 texts of the drawing (“कर्क” 508–523 × 371–383; ring 525–604 …)”, three of Saturn's cells, where the
  browser's Devanagari signs fill a ½-weight column, 19.77 px at the 983 px body, to its `labPad`, a width the unit
  test's measure, wider, never drew. Updated, S9 wave 3 review 1:
  the ring was the target's box, and a narrow column's 24 px target reaches into its neighbours. At the app's 1280
  body, 897 px (S = 705; and at 906), the Ṣoḍaśavarga's D20 column is 524.63–542.25 px and the Sun's D20 target
  513.05–537.05, so in every scored row the D20 and D24 rings ran through the D20 sign and the D40 ring touched the
  D45 sign: 264 findings over the reference, nodes, unknown, second and polar charts, the four sets and both
  scripts, 137 of them with the ring's line inside the text's box, and 3 at the 1057 px body under Devanagari (the
  Moon's D4 ring through the D3's `वृश्चि`). The unit sweep left out the ring's own row and the e2e walk pressed four
  keys from the first cell, so neither saw them. Option (a) of the earlier request, a strict 2 px, would have
  cleared none: every finding stood strictly inside 2 px.)
- **The pointer** keeps the least-squares targets, so a label's and a mark's centre is in its own cell's target, but
  in a run of narrow columns a label's outer 1–2 px can fall in a neighbour's target (the D20 sign's right edge, in
  the D24's target, at 897). No partition of 24 px targets holds each label whole there: the D24's target, held clear
  of the D20's and the D27's labels, has 35.25 − `tw` px between them at the 897 px body (three ½-weight columns of
  17.63 px), under 24 for a sign wider than 11.25 px (the unit test's measure gives every Latin abbreviation 12 px).
  The hovered cell's column wash and the cell's name in the target's title say which cell the pointer is on.
  (Updated, S9 fix round 3: a narrow column had a 24 px tab over half the row, alternating along a run, so the labels
  of D7, D12, D24 and D45 and the lower halves of D4 to D40 were in no target, and the focus ring jumped between the
  halves. Updated, S9 wave 3: a target's foot was the next row's pitch top, 1.45 px over that row's label boxes, so
  the kit's focus sweep at 1280 × 720 and 1280 × 800 failed, "the ring through 1 texts of the drawing (“Vi” …)".)
  Each target carries its
  cell's name (§8) as its `<title>`, the pointer's tooltip, given in the scene (the kit's `titleHit`, IK.md §4), and
  the unit tests read it rendered: every `rect.inst-hit` holds one `<title>` equal to its name (Updated, S9 wave 4
  review 1: the card passed the title as the target's `hitProps` children, which the kit's mount had begun to replace
  with its own; no target was titled, and the unit tests, which supplied their own children, never saw it). **No
  title under a target**: in a scored row every mark
  (the sign labels, the same-sign rings, the caution bands, the lords and the arrows) lies under its cell's target,
  which takes the pointer, inside the drawing's `aria-hidden` group, so no pointer and no screen reader reaches a title
  of its own; those marks carry none, and the target's title (the cell's name) says each fact they would: a sign the
  day decides, a dotted ring, a lord or an arrow the day decides (`(varies with birth time)`), an open column's day
  range, a VA1 change. The unscored grahas' glyph rows have no targets, and their labels and rings keep their titles;
  the header keys and the score column lie outside every target and keep theirs (Updated, S9 green-up: on an
  unknown-time chart with Rāhu and Ketu scored the scored rows' unreachable titles, up to 140, took the drawing over
  §6.1's 900 nodes, 979 on 17 December 1987 at Chennai; a unit test sweeps a year of such charts in the four sets).
- Linking: the companion on screen is the Viṃśopaka bala table below the card, whose graha column is now a quiet
  24 px button per row (`.vg-gsel`, Strength's graha cell; its box starts at the text, so the name keeps the
  column's edge under `Graha`, and its focus ring stands 1 px outside it): a hover on a cell washes its column across every stratum
  and marks the graha in the app's hover store, so the table's row takes `--bg-hover`; a hover on the table's button
  marks the graha's cells (`data-linked`) and greys its stratum. A click on a cell or a table button, or Space or Enter
  on either, selects the graha in both and in the inspector; the selected row of the table takes the accent wash and
  the tables' 2 px accent edge. The Matrix is not on screen with the strata, so it shares no hover or cursor (T1-04's
  "column hover shared with Matrix" has no screen to show it on); it shares the focus graha and every sign (T-EQ).
- One set per tab: the Viṃśopaka bala table below shows the set the strata show (§2.2 of INSTRUMENTS-PORT: one value,
  the same engine object), in every layout. Its own control (`Varga set`, under its heading) and the card's control
  both write the tab's one value (the bus's `strata` mode); a change from the card MORPHs and the table follows at its
  end; a change from the table commits at once (no MORPH: the verb was not the instrument's) and the strata snap.
  The inspector's section (§10) reads the same value. (Updated, S9 fix round 1: the table kept a scheme of its own,
  Ṣoḍaśavarga on every mount, so a hover on a Ṣaḍvarga stratum lit the table's row with its Ṣoḍaśavarga score, and
  the e2e set the table's control by hand before comparing them.)
- Per tab (R-Q, `kit/bus.ts` `setView(tab, 'strata', …)`): the set (`mode`) and the cursor cell (`reference`,
  `Ju:D9`); a view or tab switch and back restores them; a new tab opens at Ṣoḍaśavarga and the first cell.

## 8. Accessibility and the spoken list

- The drawing: `role="group"`, accessible name `Varga Strata, <set>` (followed by `. Not drawn for want of room: …`
  where the drawing leaves something out, §3, SCOPE C21) and `aria-roledescription="viṃśopaka strata"`
  (the kit's `SceneSvg`, through MeasuredMount's `roleDescription`); the e2e step asserts both (Updated, S9 lane review
  1: the kit's prop had landed and the strata did not pass it).
- Cell name `Jupiter in D9: Vṛṣabha, viśva 5 of 20, weight 3, 0.750 points`: the sign in the label mode, then, in the
  Matrix's cell's order (W17), `sign varies with birth time` where the day decides the sign, the column's lord and the
  arrow's words, and the same-sign ring's words (§3); then a VA1 change (§4a), the viśva, the weight and the points
  (`Sun in D9: Siṃha, vargottama, viśva 20 of 20, …`, `Moon in D1: Vṛṣabha, whether it is exalted varies with birth
  time, viśva 7 of 20, …`; 15 March 1980 at Chennai, time unknown: `Moon in D30: Kumbha, sign varies with birth time,
  lord Saturn (varies with birth time), same sign as D1 (varies with birth time), viśva 7 of 20, …`; points
  `truncFixed` 3). The sign is named in the label mode, as every name the strata draw or speak is (the
  glyph lines, the list of what is left out); the Matrix's cell names keep the English sign they had before the
  strata (INSTRUMENTS-PORT §2 principle 1: the host's names stay). The two surfaces differ there alone. On a sign the
  day decides both grey the arrow and both name it `exalted (varies with birth time)` or `debilitated (varies with
  birth time)` (§3: the day's other signs are not the exaltation sign, so the exaltation does vary; SCOPE C107:
  VargaMatrix `cellWords` says the arrow open where `arrowVaries`, or where `signVaries` and an arrow is drawn).
  Nothing else differs, in phrase or place, and both T-EQ tests compare the words as said, with no case read as
  another (unit test over every chart of the suite; the e2e's T-EQ on four charts) (Updated, S9 wave 4 review 1: the
  strata said the ring's words before the arrow's, the Matrix after them; the e2e compared only whether each phrase
  was present. Updated, S9 close-out, C107: the Matrix said such an arrow `exalted` plain, a working-moment fact
  stated as known, R-K, and both T-EQ tests read the strata's words as the Matrix's on such a cell). Row name `Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under 10)` (score `truncFixed` 2, the
  band range as `gradeBandsTitle` words it). Under an unknown time the row name and an open column's cell name are
  §4's; a cell whose sign changes within ±U names it (§4a). Every cell carries its row's
  name as its `aria-description`, so ↑ ↓ through the strata says each graha's score, grade and band (Updated, S9 fix
  round 3: the row name was only in the hidden spoken list, so the keyboard path said cell names only).
- T-A11Y's record for IQ's VoiceOver pass (INSTRUMENTS-PORT §4.12, §7.1): the e2e step logs the card's
  accessibility tree (`axTree`, `S9 axTree <state>`) on the reference chart and under the unknown time, and holds the
  drawing as Chromium computes it: a group named `Varga Strata, <set>`, its role description `viṃśopaka strata`, its
  details the spoken list and no description; one Tab stop, a cell named by its cell name and described by its row's
  name, which is a line of the spoken list (Added, S9 wave 4 review 1: the step recorded no tree, §11).
- T-STATE (INSTRUMENTS §1.14, ruling I7, IK.md §16): the e2e step covers each of the four sets under the kit's five
  states, the second chart (test/fixtures/instrument-states.json `secondChart`, Delhi 2000, saved under the step's
  own name and opened afresh on the Vargas view), Devanagari labels, the unknown time, the polar place and reduced
  motion. In each set and state the kit audits the card, holds Copy as text to the spoken list, measures it and,
  under the unknown time, scans the card, the inspector and the companion for noon values; the companion is the
  Viṃśopaka bala table (`.vg-vim`), shown in every state, and the inspector is scanned at a focus, the Moon (the
  graha the day moves most) selected by a click on its D1 cell (Updated, S9 close-out: the step gave the kit no
  inspector focus, so its check failed, `no inspector focus given`). The step's own T-EQ runs in each set and state: every scored
  graha's score text and grade as the strata and the table write them (`bands a–b of 4` where the day takes several
  grades), and, in the Ṣoḍaśavarga, the whole T-EQ with the Matrix (`teqMatrix`: every sign, same-sign mark, arrow,
  lord, the shared phrases of every cell, glyph line and left-out item, and the scores) on that state's chart (Added,
  S9 wave 4 review 2: the kit's T-STATE gained the second chart, the companion and the T-EQ after the strata's runs,
  and the step gave none of the three).
- The spoken list's second line, where a setting tag is in force (§5): `Rules in force: <tag> (<disputed |
  unverified | app convention>); …`.
- The spoken list (= Copy as text): the drawing name, one row name per scored graha, one line per unscored graha with
  every sign it holds in the set, the line of what the drawing left out for want of room where it left something
  (`Not drawn for want of room: Saturn D7 Kanyā; …`, §3, SCOPE C21; the e2e step reads it at every width and in both
  scripts, and Copy as text equals it), and the checks line. An unscored line reads
  `Rāhu, not scored in the Ṣoḍaśavarga: D1 Mīna, D2 Karka, …` (signs in the label mode); a sign that varies over the
  birth day carries ` (sign varies with birth time)`; the Matrix's arrow of the sign (§3, An unscored row's arrows)
  `exalted` or `debilitated` (`, varies with birth time` after it where the day decides it), or the Matrix's `whether
  it is exalted varies with birth time` where no arrow is drawn and the day decides one (§3); a sign that is D1's sign
  ` (same sign as D1)` (` (vargottama)` on the D9, §3), and one whose sameness with D1 the day decides (the dotted
  ring) ` (same sign as D1, varies with birth time)` where it is D1's sign at the working moment and ` (whether it is
  the D1 sign varies with birth time)` where it is not (on the D9 `vargottama, varies with birth time` and `whether it
  is vargottama varies with birth time`), each the cell's name's and the Matrix's phrase (§3, One fact, one form);
  the notes of one sign in the Matrix's cell's order, as a cell's name has them, joined by `; `
  (`D16 Vṛṣabha (exalted)`, `D3 Kanyā (sign varies with birth time; whether it is the D1 sign varies with birth
  time)`; Updated, S9 wave 4 review 1: the ring's note came first and the arrow's last; Updated, S9 wave 4 review 2:
  a working-moment D1 sign under a dotted ring was said `whether it is the D1 sign varies …`). The list of what the
  drawing left out says a sign so too (`Sun D40 सिंह (sign varies with birth time; same sign as D1, varies with birth
  time)`). Its T-EQ (unit test and e2e) compares each glyph line's and each left-out item's notes with the Matrix's
  cell, phrase by phrase in order, the comma before `varies` read as the cell's parenthesis. So the same-sign outline, the varies marks and the arrows of §3 are spoken
  as well as drawn, also for a sign or an arrow a narrow column leaves out (Updated, S9 fix round 1: the line
  read `Rāhu: not scored in the Ṣoḍaśavarga`, with no sign; S9 wave 3 review 1: it named no arrow). Under a known time with VA1, the line of the signs that
  change within ±U follows (§4a).

## 9. Not in this package

- The Matrix's score cell keeps its score text (the day's range under an unknown time, §4), with the grade in the
  Viṃśopaka bala table under it; the Grid's Viṃśopaka card keeps its score text and bar, with the grades in each row's
  title (`cardTitle`). T1-04 names grade lines in both; the 40 px Matrix row has no height for them that
  `steps/vargas.mjs`'s unchanged fit checks allow, and the amendment of T1-04 is requested (§10).
- Strength's Viṃśopaka panel (S16's file) under an unknown time: it shows the same quantity, read from
  `vimshopakaDay` as the Vargas view's are (ruling C7 names it among the host surfaces; S16 adopted it, §10). Its bar
  draws the day's span as the Vargas view's does, the `--caution-wash` span in its dotted `--caution` outline (ruling
  C65: one quantity, one drawing; S16's wave). S16 had drawn it as a dotted ink outline with no fill, since Strength's
  bars are ink only (D27); C65 rules the caution wash for this span. The Vargas view's own surfaces read the day (§4, The host surfaces), as ruling C7 settles (the lead,
  2026-12-12: the host surfaces print VA2's range, the score alone where `lo = hi`, `undetermined` where VA2 gives
  none, never the working moment's score under a varies mark). `steps/vargas.mjs`'s unknown-time Viṃśopaka assertions
  hold the day's range where they held the varies-marked noon numeral, read against the engine's VA2 values and,
  independently of both the engine's range and the renderer's rule, against the known-time charts of the birth day
  (every 3 hours and its last minute, the strata step's times): a printed range holds every score of the day, a plain
  score is the day's only one, in the Viṃśopaka bala table, the Grid's card and the Matrix (Updated, S9 green-up: the
  step read VA2 alone; C7 asks for both).

## 10. Requests

Open (S9 lane review 1 took off the ones that landed: S1's inspector sections and its Birth block under an unknown
time, S2's keymap rows, and IK's `roleDescription`, motion-mark opacity, `weights sum to 20` label, `idle()` caret and
`frameStrip` raster settle; the engine horā key is answered by VA2, §4. S9's green-up took off IK's `frameStrip`
`-end` shot (`instruments.mjs` 847), its `scrubKeys` and the rule line's fit alike in light and dark (the strata
step's `the rule line is set alike in light and dark` passes at every set), its `RuleLine` rung that cut `Rule` to a
0 px box (no `cut by its box` in `$EV/port/c/runs/S9-green-base.log` or `S9-green-final.log`; the chrome clean at
every width), the lead's `vargaNames.test.ts` amendment, S16's Viṃśopaka panel (`Strength.tsx` now reads each score
from `vimshopakaDay`, ruling C7; its unit test still expects the old mark, below), and the §6.1 Files confirmation,
which ruling C7 answers. S9's green-up fix (review 1) took off IK's two requests that IK.md now answers: `settle`
with a commit that writes an external store (IK.md §8, `settle(commit)`: React 19 renders the store's sync-lane update
and the mount's default-lane re-render in one pass, so they are one commit), and the motion captures that never
settled (IK.md §16, Deterministic raster, rulings C16 and C25: the harness rasters on the CPU, so two captures of an
unchanged card are byte-identical, and every failed pixel check names C25's diagnostics; `instruments/strata.motion`
passes, §11). S9's green-up review 2 took off IK.md's four requests to the strata: the header keys `pack1d` leaves
out listed in words, with every other sign, mark and band left out for want of room (SCOPE C21, §3, §5, §8); `noonScan(chart,
angleFmt(display), script, mode)` (`Strata.tsx`); `busyHostB: () => hostBLoad(ctx, REF)` (`strata.mjs`, whose old
body fired requests the validator refused, so its busy-host-B figures were never busy); and one form of the work's
name, `BPHS 7.17–27` beside `grading BPHS 7.26–27` (§5). It also applied SCOPE C37 (`partName` in
`model/vargaNames.ts`, every part in the label script, the Vargas view's deity column too, §4a) and IR-SKY's R23
(`views/Vargas.tsx` takes a sign's house through `houseOfSign`; IR-SKY.md marks it Applied). S9's wave 3 took off
what landed since: the lead's or U8's `vargaNames.test.ts` reads none of the Viṃśopaka rows' working-moment fields,
so `model/vargaView.ts` drops them (`MatrixRow.vimshopakaVaries`; `VimshopakaRow.text`, `pct`, `varies`,
`gradeVaries`); C23's one shared helper, `@shared/format` `citedNumerals`, which the strata and the Vargas view now
write through (`vargaView`'s `citedFigures` gone, §5); IK's `CopyAsText` timer, now an effect on the state, so a
section hidden within 1.2 s of a press comes back at rest; IR-BT's sign-lord key `vargas.<K>.<P>.signLord`
(unknown-time UT-7.2), which the contributions' Lord column reads (§3); the `charts.mjs` owner's `spoken()`, which now
reads the live region once its text settles (two equal reads a frame apart after the announcer's 250 ms debounce), not
after a fixed 450 ms; and the band-top amendment, which SCOPE C67
rules (below, the lead's); and four amendments the plan now carries: INSTRUMENTS T1-04's unknown-time paragraph (VA2
shipped, the card withheld without it, the marks, names, rule line and caption under an unknown time), its band
sentence (the bands BPHS 7.26–27's, only a score exactly at 5, 10 or 15 an app convention), its host surfaces' grade
(the Matrix's score text alone, the side card's grades in each row's title), and PORT §6.1's unit tests without VA2
(the card withheld, `undetermined` in the spoken list, the inspector and the table). S9's wave 4 took off IK's
`kit/leftOut.ts` (`LEFT_LEAD`, `leftOutText`, `leftOutRungs`, `leftOutAt`), which the card note's ladder now builds on
(§5, SCOPE C64), and the lead's two rulings asked in wave 3, both answered by SCOPE C98: the exaltation the day decides
stays in words until IR-BT's engine key lands, and both surfaces then draw it (§3; landed at the close-out); nine strata are accepted as
built, with what is left out listed (§2, C21). S9's wave 4 review 1 took off two that landed: the lead's or U8's
`test/ui/vargaNames.test.ts` (its lines 581–587 hold the D9 ring's `vargottama` forms, `, vargottama (varies with
birth time)` and `, whether it is vargottama varies with birth time`, and `not.toMatch(/same sign as D1|the D1 sign/)`
on the D9; the file passes 48 of 48), and S12's `partName` (`instruments/sandhi/SandhiLadder.tsx` imports it from
`model/vargaNames`, line 39, and `sandhi/model.ts` keeps no copy). It filed one to IK, below, for the kit's mount, which
dropped the titles the strata gave their targets as `hitProps` children; the strata now title each target through the
scene, `titleHit` (§7). S9's wave 4 review 2 took that one off: IK answered it another way, so the request no longer
describes the kit. `ui/MeasuredMount.tsx` `SceneSvg` (lines 203–224) keeps the `children` a host's `hitProps` returns
where the scene gives the target no title (`{h.title !== undefined ? <title>{h.title}</title> : own}`) and throws
`SceneSvg: hit target … is titled twice` where both give one, and IK.md §4 records that contract; the strata title
their targets through the scene alone and need no type change. S9's close-out took off six that landed: IR-BT's key
for the D1 exaltation alone, `dignity.<P>.exalted` (IR-BT §6.3, UT-7.2, `src/engine/unknownTime.ts`; SCOPE C98), which
vargaView `arrowVaries` now reads and with which both surfaces draw the open exaltation arrow (§3); the lead's
W17 ruling, SCOPE C107 (the Matrix's cell says an arrow on a sign the day decides `exalted (varies with birth time)`,
as the strata do, §8; VargaMatrix `cellWords` and `steps/vargas.mjs` change with it, U8's `vargaNames.test.ts` and
U8.md §3 with the shell); IK's two on T-STATE (`stateCoverage` words each mode × state line by what ran, `no T-EQ
(none given)` where no `eq` was given, `test/e2e/lib/instruments.mjs`; and `window.__verify.activeChart` gives the
active tab's `jdUt` and `place`, `ui/InstrumentStatus.tsx`); and the lead's two plan amendments, ruling C67's band
top in `docs/plan/INSTRUMENTS.md` T1-04 Tests and INSTRUMENTS-PORT §6.1, and the glyph rows' cell of T1-04's
Geometry table, `16 px glyph rows (17 under Devanagari labels): sign abbreviations with the Matrix's same-sign ring
and, under markers.nodesDignity, its arrows; no strata`):

- **Orchestrator** (`docs/plan/INSTRUMENTS.md` T1-04, Data, the VA1 sentence): "`D60 Sg → Cp at +3:12` in `title`"
  becomes "`D60 sign changes within the assumed ±5 min: Dhanus to Makara (Garala to Kulaghna) 3 min 12 s after the recorded time`
  in `title` and the cell's name, and one line of the spoken list (IN-strata §4a)": W3 forbids a text arrow, and the
  app says an instant from the birth so elsewhere (`fromRecordedTimeText`). The span reads `the assumed ±5 min` where
  the Settings supply it and `±15 min` where the chart records it (W9, as the Sandhi Ladder's `uWithin`), and the
  part names are in the label script (ruling 14's IAST, Pitṛ, Maheśvara, Viṣṇu, Brahmā, under Latin labels; Devanagari
  under Devanagari labels, SCOPE C37, `partName`).
- **IK** (`styles/instruments.css`, `ui/InstrumentCard.tsx`, `ui/RuleLine.tsx`): `.inst-t` and `.inst-tag` are
  `inline-flex`, so each `Txt` run is a flex item and the space at its edge is dropped: the set tag read
  "[setṢoḍaśavarga]". The strata join each tag's words by no-break spaces (§5), which is one run; any other card's tag
  with a space between runs still loses it. Wrap the runs in one inline span, or lay these out inline.
- **S16** (`test/ui/strength.test.ts`, its line 597, the test `titles every mark with the shared unknown-time title,
  after the host's own words where it has them (W16)`): it still expects a Viṃśopaka score in the varies mark,
  `st-varies vy` titled `Saptavarga: x.xx of 20, …`, which ruling C7 took off the panel (`Strength.tsx` prints an open
  score as `st-rng` titled `scoreRangeTitle`, a held one plain), so the test fails. Its expectation becomes
  C7's: an open Saptavarga score's `st-rng` titled `scoreRangeTitle(vimshopakaDay(chart, 'saptavarga', p, vr))`, a held
  score plain with no mark, a score with no day range `st-undet` titled `UNDETERMINED_TITLE`, the `vb` wrapper's title
  (`${label}: ${said}, ${grades}`) still first. The file fails 2 of 53 (2026-12-14): this one, and its own line 194,
  `no bar rule uses --caution`, which finds the three `.view-strength .st-vst .mb > i.mb-span` rules that ruling C65's
  caution wash put there; that one is S16's alone (C65 rules the caution wash for the Viṃśopaka span, so the test, not
  the rules, is S16's to bring in line). The lead routes both; SCOPE C98 rules that the failing line 597 belongs to S16
  and does not gate S9's acceptance.
- **IK** (IK.md §4; the focus sweep in `test/e2e/lib/instruments.mjs`): taken off. It asked whether a text exactly
  2 px from a ring's line is clear (the sweep's closed interval fails it); run `S9-w3r1fix-r1` found such signs in the
  browser at 1366 × 768, and the strata's ring now stands `labPad` + `ringIn` = 3 px or more from a neighbour's sign
  (§7), so the strata need no ruling. The earlier request, one moving ring per grid mount, is taken off too: the strata
  draw their one ring in the mount's `overlay` and the sweep reads it through its `ring` option, both the kit's
  already (S9 wave 3 review 1).
- **Orchestrator** (`docs/plan/INSTRUMENTS.md` T1-04 Geometry, S9 wave 3 review 2): the label band is 17 px, the sign's
  em centre 6.665 px under its top, so the rows run `36 + 75·i | 17 | label band`, `53 + 75·i | 52 | stratum`, `105 +
  75·i | 6 | gap`, the node rows at `561 | 32` (34 under Devanagari labels), "Seven strata end at 561; the node rows at
  593 (595); 14 px spare (12)", nine strata at h = 40.5 (the content ending at the last row's pitch foot and the focus
  ring's ink, 605.5), and the leaders end at y 30 (§2, §7: the band's top 3 px hold the 2 px focus ring's line in the
  gap's middle, its ink 1.34 px or more clear of every base line and same-sign ring; under the 14 px band no line
  fitted).
- **Orchestrator** (T1-04 amendments, recorded here first): the hovered column in `--bg-hover`, not
  `--accent-wash-2`, which is the focus row's (§3); the caption, and no legend row (§5); the marks of a sign the day
  decides drawn grey, as the Matrix's (§3); the same-sign outline in `--line-strong` (§3); the grade
  word and band printed plain under `undetermined` where the grade is fixed (§4); dignity marks standing on too-low
  steps under exaltMtOwnFull (§3), and over the level line where it would cross them (§3); the `[set …]` tag and the
  word "set" (§5); S measured at the bodies the gate shows, 1057 and 897, and the least width 929 (§1); the lord and
  the arrow side by side in the D2 and D30, by their ink, the lord in `--text-2` (§3); a leader only for a key packed
  off its column, a slant (§2); the Devanagari signs and marks a column cannot hold left to the cell's name, counted
  (§3); an open column keeping its sign's marks (§4); Increase Contrast's strokes (§3a); the level line `--text-2` in
  the dark themes, no stub before the score, and none where every step top meets it (§2); a column open where VA2's
  day range is a range (§4); T-LINK with the Viṃśopaka bala table in place of the Matrix's column hover, the Matrix not
  being on screen with the strata (§7); under Devanagari labels the same-sign ring fitted to the script's ink (§3), the leaders ending at y 30 (§2); no level-line piece that would close a box, nor one that would lid a
  notch under 48 px (§2); the row's washes and targets over its rings, the gaps' halves under the 17 px label band (`rowPitch`, §3, §7); two rows' score blocks 4 px
  or more apart (§3); what the drawing leaves out for want of room listed in words (SCOPE C21, §3), the note's last
  rung the compact `+N` (C64, §5); the Vargas layout kept on the tab's bus as the strata's segment, so the cold view
  switch is a first mount (C59, §1).

## 11. Acceptance evidence (copied from `$EV`, which is not durable)

**S09-A1.** Source: `$EV/inst-close-result.json`, the critic's finding as recorded:

> **P2-4 — 04's Matrix view is never loaded by the gate (0 loads), although the page changed its Viṃśopaka cell.**
> The kit request for a waiver for a gate mode with no instrument card (PAGE_COPY) is not in §9.2.

and `INSTRUMENTS-PORT.md` §9.2 (T1-04 row): "(2) Its Matrix gate mode was loaded 0 times (critic P2-4)". The port
answers it with tests named `S09-A1`:

- `steps/vargas.mjs` loads the Matrix with its own checks (unchanged but for its unknown-time Viṃśopaka checks, which
  read the day's range, §4 The host surfaces), and `steps/instruments/strata.mjs`, step
  "Varga Strata: S09-A1, the Matrix layout loaded and waived from the instrument audits", loads the Matrix layout and
  names it waived from the instrument audits (`matrixWaiver`: no strata card on screen there). The strata step also
  reads the Matrix for T-EQ (every sign, same-sign mark and score), so the Matrix is loaded and compared, not only
  waived.
- `test/ui/instruments/strata.test.ts`, "S09-A1: every row reads score, grade word and `band k of 4` with the band range
  of gradeBandsTitle(bphs4)" and "S09-A1: Jupiter on the reference chart reads the engine’s 9.825 as “Jupiter: 9.82,
  Some good effects, band 2 of 4 (5 to under 10)”": the score column and row name are T1-04's as amended (R9, R-P).

**S9 fix round 1.** Source: `$EV/port/b/S9-fix1-r1.log` (E2E_STEPS `vargas,instruments/strata,instruments/strata.motion`)
and `$EV/port/b/S9-fix1-diag2.log` with `$EV/s9fix/diag/*.json` (a diagnostic copy of `frameStrip` in the motion step,
since removed). As recorded:

- Passed in the strata step: "one set per tab: the card's control reads Ṣaḍ, the table's Ṣaḍvarga" (and Sapta, Daśa,
  Ṣoḍaśa), "T-EQ with the Viṃśopaka bala table under Ṣoḍaśa (scores and grades): the instrument and its companion
  agree on 14 facts", "the table's control sets the strata too: the card reads Daśa, the table Daśavarga, the header
  keys D1 D2 D3 D7 D9 D10 D12 D16 D30 D60", "T-EQ with the Matrix: 112 cells' signs and same-sign marks, 144 drawn
  signs (the nodes' rows too) with 20 rings, 16 arrows and 7 scores", "at 1440 the card's body is 1057 px wide
  (IN-strata §1: S = 865)", "at 1280 the card's body is 897 px wide (IN-strata §1: S = 705)", "v 9 Enter opens D9
  enlarged from the strata (“D9 Navāṃśa नवांश”)", and "unknown time: Ṣaḍ: 2 undetermined, 5 open cells; Sapta: 3
  undetermined, 7 open cells; Daśa: 5 undetermined, 20 open cells; Ṣoḍaśa: 5 undetermined, 44 open cells; 7 grades
  fixed under an open score shown plain; the rest drawn as known".
- Failed, each on another package's file (§10): "the inspector's section shows the strata's set and Jupiter's
  contributions (null; under Daśa null)" (S1: no section rendered); the R-K scan with nothing selected, "Mo D°MM′ in
  sign 22°25′ … Ma D°MM′ in sign 6°35′", and with the Moon the focus, "Mo D°MM′SS″ in sign 22°25′09″ … Mo motion
  D°MM′SS″ +11°54′51″" (S1: the inspector's Birth block and graha block); "strata: idle for 3 s (16 mutations, 0
  frames)" (IK: `idle()`'s caret).
- The motion diagnostic: eight set changes, each captured at the last frame, 500 ms later, after the drawing was
  hidden and shown for a frame, and after the cold remount. The serialisations were byte-identical (but for the
  diagnostic's own emptied `style` attribute), and the captures of that one DOM differed: `pxLastLater` false in 5 of
  8, `pxLastCold` false in 3 of 8; the largest difference 55 levels in one pixel row of a stroke. The reduced-motion
  strip failed the pixel check in the same run. Across the port's logs in `$EV/port/b` the check reads FAIL for
  kakshya 5 times and ok 31, karaka 27 and 145, strata 6 and 18 (sandhi ok 6).

**S9 fix round 2.** Source: `$EV/port/b/S9-fix2-r1.log` (E2E_STEPS `vargas,instruments/strata,instruments/strata.motion`;
1098 checks, 5 failures, 154 screenshots in `$EV/port/b/S9-fix2-r1/`), and `npx vitest run
test/ui/instruments/strata.test.ts test/ui/css-scope.test.ts` (2 files, 214 tests passed). As recorded:

- Passed in the strata step: "the card is 683 px tall, its body 607 × 1057, its least width 929"; "the palette command
  “Vargas: Varga Strata (Viṃśopaka)” shows the strata"; "T-EQ with the Matrix on E2E Strata Chennai 1987: 112 cells'
  signs and same-sign marks, 144 drawn signs (the nodes' rows too) with 20 rings, 16 arrows, 14 lords and 7 scores";
  "T-EQ with the Matrix on E2E Strata Chennai, time unknown: … 18 rings, 6 arrows, 13 lords and 2 scores"; "T-EQ with
  the Matrix on E2E Strata Tromso 1995: … 11 rings, 14 arrows, 14 lords and 7 scores"; "unknown time: Ṣaḍ: 2
  undetermined, 5 open cells; … Ṣoḍaśa: 5 undetermined, 44 open cells; 7 grades fixed under an open score shown
  plain".
- Increase Contrast: "at the standard contrast the band lines take --chart-line (rgb(132, 143, 165)) and the edge
  --chart-frame at 1.5 px (rgb(59, 69, 88), 1.5px)"; "the High contrast light theme: the band top and base on
  --line-control (rgb(79, 89, 108), rgb(79, 89, 108)), the edge 2 px on --chart-frame (rgb(0, 0, 0), 2px), told apart";
  the High contrast dark theme (rgb(140, 154, 184); rgb(255, 255, 255), 2px) and "Increase Contrast in the OS
  (prefers-contrast: more) under the light theme" likewise; "back at the standard contrast (rgb(132, 143, 165), 1.5px)".
- Devanagari labels: "1440 Ṣaḍ: 0 signs, 0 marks left; … 1440 Ṣoḍaśa: 12 signs, 0 marks left; … 1280 Ṣoḍaśa: 32 signs,
  0 marks left; each named in its cell".
- State coverage: the four sets under `labels=hi`, unknown time, polar place and reduced motion each "audited,
  measured …, 0 failures" (first paint 5.8 to 7.8 ms).
- Failed, each on another package's file (§10), as in round 1: the inspector's section (S1), the two R-K scans of
  the inspector's Birth and graha blocks (S1: "Mo D°MM′ in sign 22°25′ …", "Mo motion D°MM′SS″ +11°54′51″"), "strata:
  idle for 3 s (16 mutations, 0 frames)" (IK: `idle()`'s caret), and in the motion step "strata
  scheme-shodasa-to-dasa: the last frame's pixels are the cold render's" with "the last frame's DOM is the cold
  render's" passing beside it (IK: `frameStrip`'s raster noise).
- The shots, looked at: `strata-card-1440-parchment-light` (the D2 and D30 lords on the marks' line beside the
  arrows, no leader), `strata-card-1280-parchment-dark` (one leader, the D20 key's slant to its column), the unknown
  time at both widths (open columns' bands; a lord in each lord column whose sign holds, none in the Moon's D30), `strata-contrast-1440-hc-light`,
  `strata-contrast-1280-hc-dark` and `strata-contrast-1440-os-light` (grey band lines, a 2 px edge), and
  `strata-hi-1440` and `strata-hi-1280` (the Devanagari lords on their raised line, standing on a viśva-5 step; the
  wide signs left to the names).

**S9 fix round 3.** Sources: `$EV/port/c/runs/S9-r3b.log` (E2E_STEPS `vargas,instruments/strata,instruments/strata.motion`,
stopped in the state coverage; its shots in `$EV/port/c/runs/S9-r3b/`), `$EV/port/c/runs/S9-r3c.log` (the same steps
after `freshMount` waited for the audits), and `npx vitest run test/ui/instruments/strata.test.ts` (1 file, 91 tests
passed; then the level line's breaks, "every step top is edged, and the level line breaks over a column whose top it
would double", at the four widths, 4 passed). As recorded in run b:

- The set and the table: "both set controls read one option list, each set's full name with its count spoken (card:
  - radiogroup "Varga set": - radio "Ṣaḍvarga , 6 vargas" …)"; "one set per tab: the card's control reads
  Ṣoḍaśavarga, the table's Ṣoḍaśavarga"; "the card is 683 px tall …; collapsed it gives its height back (28.0 px)".
- T-EQ: "T-EQ with the Matrix on E2E Strata Chennai 1987: … 20 rings, 16 arrows, 14 lords (0 cells' marks grey on a
  sign the day decides) and 7 scores"; "… Chennai, time unknown: … 18 rings, 12 arrows, 14 lords (7 cells' marks grey
  on a sign the day decides) and 2 scores".
- Keys and linking: "the inspector's section shows the strata's set and Jupiter's contributions" (S1 landed); "Tab in
  lands on the focus graha's row (Sa:D9) and Tab through selects nothing (selected: Sa); the cell's description is its
  row's name, as the spoken list says it"; R-Q "Strata, Daśavarga at Ju:D9 after a view switch; … back on this tab
  Strata, Daśavarga at Ju:D9" (no re-pick).
- Unknown time: "the contributions table under an unknown time (5 grahas): 44 vargas' viśva and points undetermined,
  44 signs and lords marked as varying"; "a cell of Sun's row, whose score the day decides, is described “Sun:
  undetermined over the birth day (the birth time is unknown), Middling, band 3 of 4 (10 to 15)”"; "Copy as text is
  the spoken list, line for line (11 lines)"; the noon scans pass.
- Audits and T-PERF: "strata at 1440 light: 218 texts, 94 strokes, 0 overlaps / clipped / crossings / small" (and
  dark, 1280, the four reduced heights); "idle for 3 s (0 mutations, 0 frames)" (IK landed); "120 scrub presses
  recorded 6 frame times" (§10: one key reaches the edge in 6 moves; run c measures the 120 steps, ↓ and ↑ in turn);
  that scrub's p95 5.60 ms at 1440 and 5.30 ms at 1280;
  MORPH p95 1.20 ms and 1.40 ms; first paint 19.6 ms and 20.7 ms over fresh mounts; "the drawing at 1440 has 449
  nodes".
- The new step: the caption whole at 1440 and 1280; nine strata (Rāhu and Ketu scored) 144 cells, 503 and 504 DOM
  nodes, audited clean, the convention tag on the rule line; Copy as text under Devanagari numerals equal to the
  spoken list.
- Failed in run b: the state coverage's "the drawing at 1440 has 0 nodes (≤ 2500)" in each state (`perf` read the
  node count of a fresh mount before its audits ran; `freshMount` now waits for them, as kakshya's `segmentMount`
  does, and §10 asks IK to settle in `perf`); in the vargas step "Vargottama charts: 23 boxes clicked in a row stay
  ticked and are all saved (23 ticked, 16 saved)", which passed in run a of this round under a lighter load (Settings'
  save queue, not this package's).
- Run c (1143 checks, 3 failures, 157 screenshots in `$EV/port/c/runs/S9-r3c/`): every state of the state coverage
  "audited, measured …, 0 failures", its node figures the drawing's at rest ("the drawing at 1440 has 245 nodes" for
  Ṣaḍ under `labels=hi`, 630 for Ṣoḍaśa under an unknown time); "a scrub of 120 steps at 1440 (↓ and ↑ in turn, each
  moving the focus row) recorded 120, 120, 120 frame times (≥ 120 each); the p95 (the median of 3 runs) 6.60 ms (≤
  8)" and at 1280 8.00 ms, at the 1-minute load average of 31 to 34 on 11 cores; "Vargottama charts: 23 boxes clicked
  in a row stay ticked and are all saved (23 ticked, 23 saved)"; "collapsed, the card is a 1100 px row 28 px tall (≤
  32), its host's width (1100)". Failed: the motion step's click back, whose set landed ("card Ṣaḍvarga, table
  Ṣaḍvarga, … the motion layer empty (0)") but whose header keys were read with each key's `<title>` ("D1D1 Rāśi,
  weight 6 …"; the step now reads the key's own text node, as the strata step does); and twice "main error log:
  [engine-host] The background calculation engine did not start within 20 s" in the motion step's tab close (the
  host's start under that load, not this package's).
- Run d (`$EV/port/c/runs/S9-r3d.log`, E2E_STEPS `instruments/strata.motion`): "E2E PASSED (partial: boot, new-chart,
  instruments/strata.motion): 186 checks, 0 failures"; "a click back on Ṣaḍ half-way through Ṣaḍ → Ṣoḍaśa (the
  control on Ṣoḍaśavarga) lands on it: card Ṣaḍvarga, table Ṣaḍvarga, header keys D1 D2 D3 D9 D12 D30, the motion
  layer empty (0)"; the three strips' last frames the cold render's, DOM and pixels.
- The shots, looked at: `strata-card-1440-parchment-light` (rings rounded over the band, no brackets in the tags, the
  caption, one level line per row broken where a step top meets it, the grey Matrix arrows), `strata-unknown-1280-
  parchment-dark` (the D20 key's slant, dotted rules under open signs, a grey ruled lord, the caution bands' muted
  outline), `strata-unknown-1440` (the open arrow's dotted rule), `strata-hi-1280` (the rule line fitted to its title
  at 1280 by RuleLine's ladder: the source stays in the title), `strata-nine-1440` and `strata-nine-1280` (nine rows,
  the nodes' lords Mo and Me, the convention tag), and from run c `strata-collapsed-1440` (the card a full-width 28 px
  header row; run b's shot framed the table under it) and `strata-card-1440-parchment-dark` (the level line broken
  over the D10 notch, the D24 step and the D60 column, whose step tops stand within 4.25 px of it).

**S9 lane review 1.** Sources: `npx vitest run test/ui/instruments/strata.test.ts` through `check.sh` (109 tests
passed; typecheck and lint passed); `$EV/port/c/runs/s9-lrev1-fix1.log` (E2E_STEPS `vargas,instruments/strata,
instruments/strata.motion`; 1143 checks, 11 failures, 157 screenshots in `$EV/port/c/runs/s9-lrev1-fix1/`) and
`$EV/port/c/runs/s9-lrev1-fix2.log` (E2E_STEPS `instruments/strata`, after the decimal-point check was made per
table; 713 checks, 12 failures, 53 screenshots). As recorded:

- Unit tests (the oracle independent of the strata's rule and of VA2: the known-time charts of each birth day every
  3 hours): "a listed score reads “undetermined”, a column whose viśva the day changes is a full dotted band, the rest
  draw as known" at each width, over the eleven unknown-time charts (a column open iff VA2 gives its viśva as a range,
  and no score, grade or viśva the day changes drawn, named or spoken); "S9 lane review 1: 4 May 1987, Jupiter’s D45 stays
  Cancer and exalted all day, and its viśva changes with the Moon: open" (the day's viśva 10 and 18, VA2 10–18, the
  cell `Jupiter in D45: Karka, exalted, viśva undetermined over the birth day, weight 0.5`); "7 January 1987, Mars’s
  Ṣaḍvarga score and its D2 viśva change with no D2 key listed: drawn open, not withheld"; "1 January 1987, the Moon’s D1 sign changes
  from Jupiter’s Dhanus to Saturn’s Makara and its viśva holds: a grey sign over a known step"; "under
  relationshipMode = naisargika …, 1 January 1987, the Sun’s D2 is open"; "T-FAIL: an unknown time with no day range
  of the viśva (or one not of the record) leaves every column open and withholds the card"; the
  level line "breaks only over a column whose step top it would double, never for a mark, and leaves no stub before
  the score" (a flat node row at viśva 10 draws none); "nine strata (h = 43): a lord the level line would cross on its
  low step stands over the line (the reference chart, Venus’s D2)"; the MORPH "a leaving column fades at 1 − p, and
  the skyline closes over it by one riser (no needle)".
- Passed in the e2e: "the drawing's role description is “viṃśopaka strata” (IN-strata §8)"; "T-COUNT: 112 cells
  (7 grahas × 16 vargas), 7 fills, 7 level lines (of 7 rows not flat at their score)"; "unknown time on E2E Strata
  Chennai, time unknown: Ṣaḍ: 2 undetermined, 4 open cells; Sapta: 3 undetermined, 6 open cells; Daśa: 5
  undetermined, 19 open cells; Ṣoḍaśa: 5 undetermined, 37 open cells; 7 grades fixed under an open score shown plain;
  against the day's known-time charts every 3 hours, 207 steps drawn at the day's one viśva and 66 open columns whose
  viśva the day changes"; on 4 May 1987 "164 steps drawn at the day's one viśva and 109 open columns …; Jupiter in
  D45: Karka, exalted, viśva undetermined over the birth day, weight 0.5 (the day's viśva 10, 18, its sign holds)";
  on 7 January 1987 "183 steps … and 86 open columns …; Mars in D2: Karka, lord Moon, debilitated, viśva undetermined
  over the birth day, weight 2 (the day's viśva 10, 18, its sign holds)"; T-EQ with the Matrix on the three charts;
  "nine strata …: 1440: 144 cells, 9 fills, 9 level lines (of 9 rows not flat at their score) …, 503 DOM nodes";
  the three motion strips' last frames the cold render's, DOM and pixels; and in run fix2 "the contributions
  tables' weights (5 tables, 80 weights, whole and half) stand on one decimal point in each table: their whole parts
  end within 0.01 px (≤ 0.5)" (run fix1 compared across tables, whose columns each table sizes to its own signs:
  0.64 px).
- Failed, each another package's or the load's: the kit's chrome audit "clipped: “Rule” is cut by its box (21 px of
  text in 0 px)" at 1280, 1366 and, under an unknown time, 1440 × 800 (IK RuleLine, §10; kakshya's too); and in run
  fix2 only, under a load average of 34 to 36 on 11 cores, "a scrub of 120 steps at 1440 … the p95 (the median of 3
  runs) 8.30 ms (≤ 8)" and at 1280 8.20 ms, where run fix1, with the drawing code the same, read 6.20 and 5.70 ms.
- The shots, looked at: `strata-card-1440-parchment-light` and `strata-card-1280-parchment-dark` (the lords lighter
  than the signs, the dark level line under the edges, no stub before 11.35), `strata-unknown-1440-parchment-light`
  (Mo's D1 to D3 known, the rest open; the rule line's `viśva day range ✓`), `strata-nine-1440` (Venus's D2 `Su` over
  the level line, the line whole under it; the node rows' line crossing only their D10, D20 and D40 boxes), and
  `strata-scheme-shodasa-to-dasa-50` (the six leaving columns half-width, their own shapes faded to half ink, the
  skyline closed by one riser).

**2A-4: VA2's day range and VA1's sign changes (§4, §4a).** Source: `$EV/port/c/runs/s9-va-e2e1.log` (E2E_STEPS
`vargas,instruments/strata`) and `npx vitest run test/ui/instruments/strata.test.ts` (115 passed). As recorded:

- Passed in the unit tests: "steps at the lowest viśva, caution bands to the highest, two level lines and `lo–hi`
  where the score varies, `bands a–b of 4` where the grade does" (four bodies, against the known-time charts of each
  birth day); "VA2-D-02 (IR-BT §10.4, derived): 15 March 1980 at Chennai, Saturn’s Ṣaḍvarga reads 5.75–12.00, bands
  2–3 of 4, its viśva D1 5–10, D2 5, D3 5–10, D9 7–20, D12 5–10, D30 10"; "MORPH under an unknown time: each open
  column’s band from its lerped lowest viśva to its lerped highest, the lines at the lerped lowest and highest score";
  "VA1-D-01 (IR-BT §10.2, derived): on the reference chart (U = 300 s) the Moon’s D27 alone changes in the
  Ṣoḍaśavarga, underlined in caution, titled and named"; "VA1-D-02 …: at U = 3600 s every changing Ṣoḍaśavarga cell
  is ruled, with every change of the cell in its title (the Moon’s D45 and D60 twice)"; "a known time with VA1 and no
  change says so; an unknown time and a chart without VA1 rule nothing and speak no line"; "a ruled sign in a same-sign
  ring: the ring’s three sides solid, its foot the caution rule"; the T-FAIL corruptions of VA2 (flat, wide, graded)
  withheld; and T-EQ under an unknown time ("every mark the Matrix draws …"), its marks clear of both level lines and
  of the band top, with one column left by no height clear of its lines, worked from the drawn lines alone: Devanagari
  `सू` of March 1980's Mercury D2 (§4).
- Passed in the e2e: "VA1 at ±300 s: the engine's changing cells drawn (Mo:D27) each carry the caution rule (Mo:D27),
  titled (Mo:D27 “D27 sign changes within ±5 min: Vṛṣabha to Mithuna (Bhaga to Pitara) 57 s after the recorded
  time”), named in the cell (Mo:D27)"; "unknown time on E2E Strata Chennai, time unknown: Ṣaḍ: 2 scores the day
  decides, 4 open cells; Sapta: 3 …, 6 open cells; Daśa: 5 …, 19 open cells; Ṣoḍaśa: 5 …, 37 open cells; 15 scores
  the day decides between two level lines, 7 grades the day keeps under them shown plain, 8 spanning bands; against
  the day's known-time charts every 3 hours, 207 steps drawn at the day's one viśva and 66 dotted bands whose viśva the
  day changes, every value within the range drawn"; on 4 May 1987 "Jupiter in D45: Karka, exalted, viśva 10 to 18 over
  the birth day, weight 0.5 (the day's viśva 10, 18, VA2's 10–18, its sign holds)"; on 7 January 1987 "Mars in D2:
  Karka, lord Moon, debilitated, viśva 10 to 18 over the birth day, weight 2 (the day's viśva 10, 18, VA2's 10–18,
  its sign holds)"; "the contributions table under an unknown time (5 grahas): 37 vargas' viśva the day's range (VA2)
  and points undetermined, 44 signs and lords marked as varying, the rest the engine's"; "a cell of Sun's row, whose
  score the day decides, is described “Sun: 11.12 to 13.72 over the birth day (the birth time is unknown), Middling,
  band 3 of 4 (10 to 15)” (the spoken list's line; VA2's 11.125 to 13.725)"; "strata: no single noon value of a
  moving graha or a lagna in the instrument, its companion, inspector, spoken list or Copy as text".
- Failed, as in run fix2 before VA2 (12 then, 12 now), each another package's or the load's: the kit's chrome audit
  "clipped: “Rule” is cut by its box (21 px of text in 0 px)" (IK RuleLine, §10); and, under a load average of 13.84,
  the scrub's p95 9.50 ms at 1440 and 8.80 ms at 1280 (≤ 8; run fix2 8.30 and 8.20).
- The shots, looked at (2x crops too): `strata-unknown-1440-parchment-light` and `-1280-parchment-dark` (each open
  column's step at its lowest viśva and its dotted band to the highest; Mo's upper line broken over D2, D3 and D7,
  whose step tops it would double; Ve's lines 4.5 px apart, `9.62–11.35` midway; `bands 3–4 of 4` with no grade
  word), `strata-card-1440-parchment-light` and `-dark` (Mo's D27 `Ta` over its dotted caution rule, clear of the
  band top's ink), `strata-hi-1440` (`वृष` over the rule at the Devanagari depth, its ृ clear of it).

**S9-VA review 1 (fix).** Sources: `npx vitest run test/ui/instruments/strata.test.ts` through `check.sh` (1 file, 130
tests passed; lint passed; the typecheck's only errors in other lanes' `river.test.ts` and `suryantara.test.ts`), a
scratch sweep of `layoutStrata` over the reference chart and the eleven unknown-time charts × {default,
`includeNodes`, `exaltMtOwnFull`} × the four sets × Latin and Devanagari × the four bodies, and
`$EV/port/c/runs/S9-varev1-b.log` (E2E_STEPS `vargas,instruments/strata,instruments/strata.motion`; 1135 checks,
30 failures, 167 screenshots in `$EV/port/c/runs/S9-varev1-b/`). As recorded:

- The sweep: every arrow the Matrix draws drawn (0 left; the review's probe found 3 left), 0 audit failures, 172 marks
  standing across a band top, 848 pairs of level lines joined, 4704 band tops left out under a level line; the lords
  left as `MARKS_LEFT` counts them (§4, Marks).
- Unit tests named for this round: "under an unknown time, default | includeNodes | exaltMtOwnFull, <body>: in every
  set and script every arrow the Matrix draws is drawn, … a lord left only where no height keeps it clear" (12);
  "one line per stratum: 23 August 1987, the Moon’s D2 lord `Su` stands on the line of its D30 lord `Sa` …"; "default
  | includeNodes | exaltMtOwnFull: no band top within 3 px of a level line drawn over its column, the two lines joined
  where they stand under 3 px apart, every row’s steps and bands at the day’s viśva (the nodes’ rows too)"; "MORPH
  under an unknown time: p = 1 is the cold layout of the set reached in its bands, their outlines’ sides and tops, its
  lines and their joins"; "under an unknown time the frame says the area is the day’s lowest points …"; "W9: a span
  the chart records is written plainly (`±15 min`), the Settings default as `the assumed ±5 min`"; the VA1 titles in
  IAST ("(Bhaga to Pitṛ)", "(Maheśvara to Viṣṇu)", "(Viṣṇu to Brahmā)"); the inspector's santhanam8 grades each tagged
  `sa-Latn`, the joining words not; each open row's two level lines, one `lo` and one `hi`, each drawn unless every
  step top stands for it (§2).
- Passed in the e2e: "VA1 at ±300 s: … titled (Mo:D27 “D27 sign changes within the assumed ±5 min: Vṛṣabha to Mithuna
  (Bhaga to Pitṛ) 57 s after the recorded time”)"; "each of the 112 cells' targets is titled with its name (Mo:D27:
  “Moon in D27: Vṛṣabha, exalted, sign changes within the assumed ±5 min: …”)"; under the unknown time "37 caution
  bands: each a wash (stroke none) under a dotted outline (1px, 1.5px, 1px, rgb(110, 100, 0) for --caution rgb(110,
  100, 0)); 11 tops left out under a level line" and "each of the 112 cells' targets is titled with its name, 37 with
  the day's viśva range (Su:D10: “Sun in D10: Kanyā, sign varies with birth time, viśva 5 to 7 over the birth day,
  weight 0.5”)"; "T-EQ with the Matrix on E2E Strata Chennai, time unknown: … 12 arrows, 14 lords (7 cells' marks grey
  on a sign the day decides)"; in the motion step "MORPH Ṣoḍaśa → Sapta under the unknown time, half-way: 50 caution
  bands, 50 dotted outlines, 13 level lines for 7 strata" and "strata scheme-unknown-shodasa-to-sapta: the last
  frame's DOM is the cold render's" and "… pixels are the cold render's" (and back). The `vargas` step passed whole.
- Failed, and fixed after the run: the view's VA1 note (its text right; the check collapsed the no-break space of
  `±5 min`), and the kit's chrome audit at 1280 under an unknown time, "clipped: “width = weight · height = lowest
  viśva · area = lowest points · levels = score range” is cut by its box (460 px of text in 385 px)" (the caption
  shortened, §4, §5). Failed on other packages' files: the intake preview at 1280 (2) and "“Rule” is cut by its box
  (21 px of text in 0 px)" at 1366 and 1440 × 800 under an unknown time (IK RuleLine, §10).
- The rerun after those fixes, `$EV/port/c/runs/S9-varev1-c.log` (the same steps; 1154 checks, 12 failures, 168
  screenshots): "the view keys the caution rule: “In the strata, a sign over a dotted rule in the caution colour
  changes within the assumed ±5 min of the recorded time; the cell’s tooltip and name say when.”" and "the note is
  shown whole above the card (16.0 px tall …)"; "under the unknown time the caption reads “width = weight · height =
  lowest viśva · area = lowest points” and the rule “Rule · Viṃśopaka = sum of weight × viśva / 20 · area = the day’s
  lowest points …”"; the caption whole at 1280 in every unknown-time state (no `clipped` on it). The 12 failures are
  the 2 intake previews and the kit's `Rule` label (8, with the 2 state lines that count them), as many as before this
  round.
- The shots, looked at: `strata-unknown-1440-parchment-light` and `-1280-parchment-dark` (the Moon's `Su` and `Sa` on
  one baseline; band tops left out where a level line runs within 3 px, the Mercury D10 band's top among them; the
  caption cut at 1280, whole in run c's `strata-unknown-1280-parchment-dark`), `strata-sens-note-1440` (the note on one
  line), `strata-scheme-unknown-shodasa-to-sapta-100` (4 May 1987's Saptavarga: the Sun's
  lines 0.2 px apart closed by their join, Jupiter's too), `strata-card-1440-parchment-light` (the Moon's D27 over its
  caution rule).
- VA fix round 2, `$EV/port/c/runs/S9-VA-fix2-b.log` (`vargas`, `instruments/strata`, `instruments/strata.motion`;
  1158 checks, 22 failures, 169 screenshots). Passed: the host surfaces, "Viṃśopaka (Ṣoḍaśavarga) over the birth day,
  in the table and the Grid's card: 7 of 7 scores the day changes read VA2's range (Su 11.92–12.85, not the noon 11.97;
  …), plain and titled, each bar a dotted span to the highest; grades the day changes read their bands" and "the
  Matrix's Viṃśopaka column reads the score over the birth day as the table does: VA2's range, plain, titled and said";
  "the view keys the caution rule in one note at every set (Ṣaḍvarga: 0 ruled; … Ṣoḍaśavarga: 1 ruled)" and "a set
  change never moves the card or the table's control (tops 222 936 | 222 936 | 222 936 | 222 936)"; "37 caution bands
  … 26 tops left out under a level line"; the contrast reads, e.g. "E2E Strata Chennai, time unknown under
  parchment-dark: path.st-cauo oklab(0.849039 -0.0213769 0.128443 / 0.55) at 4.32:1, path.st-lvl rgb(169, 179, 199) at
  9.02:1 on the paper rgb(12, 16, 25)" (the lowest of the eight reads); "nine strata under the unknown time at 1440: 37
  open bands, 851 DOM nodes in the drawing (≤ 900)" (852 at 1280); "a VA2 MORPH at 1440 … the p95 (the median of 3
  runs) 1.90 ms (≤ 8)" (2.00 at 1280); "a MORPH half-way when the card is hidden lands on its set: the Overview view
  during → Ṣaḍ: card Ṣaḍvarga, table Ṣaḍvarga, header keys D1 D2 D3 D9 D12 D30, the motion layer empty; another chart
  tab during → Daśa: …". The 22 failures: the intake preview (2, another lane) and the kit's "“Rule” is cut by its box
  (21 px of text in 0 px)" (20 with the state lines that count them: Ṣaḍ, Sapta and Daśa under the unknown time; IK,
  §10). Shots looked at: `vargas-unknown-time` and `-matrix` (ranges in the card, table and Matrix; the table's dotted
  spans), `strata-unknown-1440-parchment-light` (one dotted side where open columns meet; the Moon's D60 top at 20 the
  stratum's dashed top alone), `strata-contrast-unknown-1440-hc-dark`, `strata-sens-note-1440` (two lines at 1440).

**S9-VA review 3 (fix).** Sources: `npx vitest run test/ui/instruments/strata.test.ts` through `check.sh` (1 file, 141
tests, all passed), and the probes of the review, re-run on the fix (`$EV/s9va-fix3/`):
- The lord (§3): "S9-VA review 3: 15 March 1980, Saturn’s D30 is Libra or Taurus, Venus’s all day: its sign and its
  arrow grey, its lord plain and named `lord Venus`" (the day's known-time charts give D30 signs 1 and 6 and the lord
  `Ve` at every sample; in each set the cell reads `, sign varies with birth time, lord Venus, exalted (varies with
  birth time)`, the lord `st-lord` untitled with no varies rule, the arrow `st-ar st-arv`); "a lord the day’s samples
  see change is marked as varying, in every unknown-time chart, set and lord column; some sign the day decides keeps
  its lord plain". The review's probe over ten days sampled every 10 minutes (`lord.out`): "lord marked varying while
  it holds: 0; truly varying: 20; varying but plain: 0; sign open, lord plain: 5" (the review's 5: Saturn on 15 March
  1980, the Sun on 15 January, 14 March, 14 May and 15 June 2024).
- The band (§4): `bandEnd`'s vectors (a line 2 or 4 px over the highest viśva, or 2 px under it: the top drawn, the
  wash at the highest viśva; a line 1.5 px over it, 0.5 px clear: the top left out, the wash to the line's near edge,
  1 px over; 0.25 px over: the wash at the highest viśva; 1.5 px under: the top left out, the wash kept); the sweep of
  the eleven unknown charts, four sets and three variants at the 1057 body: every top left out only where a line's
  ink would touch it, every other top drawn 1 px or more clear of each line, no wash over the highest viśva but to a
  touching line's near edge (`bandEndOff`). The review's probe (`geo.txt`, four charts, four sets, 1057 and 897):
  32 washes over their highest viśva, 0.28 to 1.45 px, each closing on a line just over it (before: 94, up to 3.97 px).
- The marks (§3): T-EQ at the four bodies, every set and script, the default settings and both variants: both marks
  of a column on one em centre; a column inside on the row's line or on its own under 1 px lower; each mark left
  found to have no room by `roomFor` (12 under `exaltMtOwnFull`, 93 under `includeNodes`). "S9-VA review 3, 1440
  measured (and 1280 measured): 23 August 1987, Venus’s D2 `Su` stands inside its step on its own line, 0.53 px under
  the row’s". The probe: 48 lord-and-arrow pairs, each 0.00 px apart (before: 6 of them 2.10 px apart); 12 marks
  over a level line at the two bodies (before: 26), 6 a body: 15 March 1980's Mercury D2 `Su` in the four sets, grey
  over its varies rule, whose 13 px step and level line at 27.3 px leave 13.05 px between their inks where the mark
  needs 14.38 (its ink 11.38 px with its rule, 1.5 clear each side); and Saturn's D30 pair in the Ṣaḍvarga, whose
  open arrow needs the 7.03 px line, where the lord's em box comes 0.14 px nearer the low level line than 1.5 px.
- The join (§4): "S9-VA review 3: may1987, the saptavarga, Ve" and "unknown, the saptavarga, Me": two lines under
  3 px apart, one broken over the last column, joined where both still run; the sweep: every pair under 3 px apart
  joined at the last x both run to, some (under the default settings) short of the score column. The probe: 30 pairs
  under 3 px apart, every one joined (before: 8 of them not).
- The D60 names (§4a): VA1-D-02 under the Devanagari labels reads the Moon's D60 `(महेश्वर to विष्णु) 46 min 6 s
  before the recorded time; … (विष्णु to ब्रह्मा) 14 min 24 s after`, and its D27 `(Bhaga to Pitṛ)` in IAST.
- `test/ui/vargaNames.test.ts` (U8's; request to the lead, §10) still fails at 580 (`Su: expected false to be true`); a
  copy with the requested change passes (`$EV/s9va-fix3/vn.probe.test.ts`, the matrix test: 1 passed, the range
  branch taken for Su, Mo, Ma, Me and Ve).
- E2E, `$EV/port/c/runs/S9-VA-fix3-a.log` (`vargas`, `instruments/strata`; 1142 checks, 22 failures, 144 screenshots).
  Passed: "T-EQ with the Matrix on E2E Strata Chennai, time unknown: 112 cells' signs and same-sign marks, … 12 arrows,
  14 lords (7 cells' marks grey on a sign the day decides)" (each lord grey iff the engine's lord key is listed); "37
  caution bands: each a wash (stroke none) under a dotted outline (1px, 1.5px, 1px, rgb(110, 100, 0) for --caution
  rgb(110, 100, 0)); 18 tops left out where a line would touch them" (before: 26 within 3 px); the unknown-time
  drawings of 23 August 1987, 4 May 1987 and 7 January 1987 against the day's known-time charts, each band's top at
  its highest viśva or at most 1.5 px over it where a line touches it; "the contributions table under an unknown time
  (5 grahas): 37 vargas' viśva the day's range (VA2) and points undetermined, 44 signs and lords marked as varying".
  The 22 failures are the review's: the intake preview (2, another lane) and the kit's `Rule` label (20 with the state
  lines that count them; IK, §10). Shots looked at: `strata-unknown-1440-parchment-light` (Venus's D2 `Su` inside its
  step under the two level lines; the Moon's D9 and D30 bands end at viśva 15 under their dotted tops, clear of the
  16.52 line; Venus's D60 leaves its top to the 9.62 line that touches it).

**S9 green-up.** Sources: `check.sh` over the changed files (`$EV/s9green/check2.log`: lint and the given tests pass,
`strata.test.ts` 144 tests; the typecheck's errors are in `river.test.ts` and `strands.test.ts`, and `vitest
related`'s failures in `kakshya.test.ts` and `strands.test.ts`, other lanes' files; again after the last edits,
`$EV/s9green/check3.log`: lint and the given tests pass, 4 files and 582 tests with `strata.test.ts`, the typecheck's
errors in `instruments/sandhi/open.ts` and `vitest related`'s failures in `suryantara.test.ts`); the node probe `$EV/s9green/nodes.rev.test.ts` (one
unknown-time chart every 10 days of 1987 at Chennai, the nodes scored, the Ṣoḍaśavarga at 1057 × 607, each target
titled as the card titles it: before, "SWEEP 36 dates; over 900: 8; max 979"; after, "over 900: 0; max 835", 17
December 1987 the heaviest); E2E `$EV/port/c/runs/S9-green-base.log` (before, the build of the round's start: 1218
checks, 6 failures) and `$EV/port/c/runs/S9-green-final.log` (`vargas`, `instruments/strata`,
`instruments/strata.motion`; 1222 checks, 4 failures, 178 screenshots).
- No title under a target (§7): "nine strata under the unknown time at 1440: 37 open bands, 764 DOM nodes in the
  drawing" (before: 851); "VA1 at ±300 s: the engine's changing cells drawn (Mo:D27) each carry the caution rule
  (Mo:D27), named in the cell (Mo:D27) and its target titled with the change (Mo:D27); no label under a target titled
  (none)"; "the pointer at Mo:D27's label meets its cell's target (Mo:D27), its tooltip saying the change (“Moon in D27:
  Vṛṣabha, exalted, sign changes within the assumed ±5 min: Vṛṣabha to Mithuna (Bhaga to Pitṛ) 57 s after the
  recorded time, …”)".
- The set control (§6): "radio "Ṣaḍvarga, 6 vargas" … radio "Ṣoḍaśavarga, 16 vargas" [checked]" in both controls
  (before: `Ṣaḍvarga , 6 vargas`).
- Ruling C7 (§9): "Viṃśopaka (Ṣoḍaśavarga) over the birth day, in the table and the Grid's card: 7 of 7 scores the day
  changes read VA2's range (Su 11.92–12.85, not the noon 11.97; …), plain and titled, each holding the day's known-time
  scores (Su 11.92/11.97/12.85, Mo 10.05/10.02/7.75/10.27/9.10/9.30/10.65/11.87/9.70, …) and each other score the
  day's only one (ruling C7), each bar a dotted span to the highest, the solid meeting it flush"; the Matrix's column
  the same. The bar's join at 8× (`98-vargas-unknown-time-matrix`, the Moon's row): the solid's right end square,
  flush with the span's dotted left side (before: the track through its rounded corners).
- Ruling C24 (§6): "the frame at p = 1's pixels are the cold render's" now passes for `shad-to-shodasa` and
  `unknown-shodasa-to-sapta` (before: 41 736 to 58 476 pixels apart, up to 236, the p = 1 frame unlabelled); the shot
  `strata-scheme-shad-to-shodasa-p1` shows the labels, marks and score block. That run's 4 failures were captures
  that never settled (`settled: … cold false`): two consecutive captures of the cold render at rest, with no DOM
  change, differed on single device rows of horizontal 1 px lines, over part of their length only
  (`shodasa-to-dasa`: row 131, 578 pixels by 1 of 255, and row 440, 257 pixels by up to 13;
  `reduced-sapta-to-shodasa`: row 134, 154 pixels by up to 15; `unknown-sapta-to-shodasa`: the level lines' rows,
  the same 1 109 pixels in both runs). They settle since the kit's deterministic raster (IK.md §16, rulings C16 and
  C25): every capture pair in `strata.motion` passed in the green-up fix's run (below).
- C23 (§5): the Devanagari card reads `Bṛhat Parāśara Horā Śāstra 7.17–27`, `grading BPHS 7.26–27` and its title
  `Bands of BPHS 7.26–27; which band a score of exactly ५, १० or १५ takes is an app convention (vargas section 7.3)`
  (unit test); Copy as text and the spoken list keep every other figure in its digits.
- The note (§4a), `strata-sens-note-1440`: two balanced lines (before: `say when.` alone on the second);
  `$EV/port/c/runs/S9-green-final2.log` (`instruments/strata` again, the measure read from the note's text alone):
  "the note's 2 line(s) balanced, the shortest 558 px of the longest 572 (IN-strata §4a)". That run: 782 checks, 1
  failure, the timed 120-step scrub's p95 8.20 ms against 8 at load 16.33 (the one-key scrub 6.60 ms passes; the
  budget stays, items 6, 32 and 37); the nine unknown-time strata 764 and 765 nodes at 1440 and 1280.

**S9 green-up fix (review 1).** Sources: `check.sh` over the five changed files (`$EV/check-1160`: typecheck, lint
and the given tests pass, `strata.test.ts` 146 tests, `vitest related` 146); the bundled faces measured in Electron
(`$EV/s9fixr1/ink.json`: the twelve Devanagari signs' ink 8.96 px over the baseline at most and 2.68 under, the
Latin 7.57 and 2.16); the lid probes (`$EV/s9fixr1/probe/lid.out`, `lid2.out`) and the marks probe
(`$EV/s9fixr1/probe/left.out`: "old 93 new 85", the Moon's D2 lord placed inside on 15 March 1980); E2E
`$EV/port/c/runs/S9-fixr1-a.log` (`vargas`, `instruments/strata`, `instruments/strata.motion`; 1232 checks, 1
failure, 178 screenshots).
- The one failure is the timed scrub at 1280: "the p95 of 120 presses of ArrowDown, ArrowUp (the median of 3 runs)
  8.20 ms (≤ 8; load 23.14, 5 processes)"; at 1440 the same 7.80 ms at load 20.86 passes. The budget stays (the round's
  rule: a figure taken while twenty-five agents run is noise, and no budget moves for it). The scrub now alternates ↓ and ↑ from the top row, so each
  of the 120 presses draws ("120 scrub presses at 1440 (↓ and ↑ in turn from the top row) drew 120 frames, one at
  each press"; the same at 1280); ArrowDown alone stopped at the last row after 6.
- C25 (§6): every capture pair in `strata.motion` settles ("the captures (last, cold, p1) settle (two captures in a
  row byte-identical, SCOPE C25)" for `shad-to-shodasa`, `shodasa-to-dasa`, `unknown-sapta-to-shodasa`, and "(last,
  cold)" for `reduced-sapta-to-shodasa`); the four the green-up left (above) pass.
- No lid (§2): "nine strata (Rāhu and Ketu scored …): 1440: 144 cells, 9 fills, 7 level lines (of 7 rows not flat at
  their score)", the same at 1280; `strata-nine-1440` and `strata-nine-1280` show Rāhu's D10 and D20 and Ketu's
  D40 open at the top, no piece of line over them. The unknown-time step's level lines match the drawn ones on three
  charts ("15 scores the day decides between two level lines", 21 and 18).
- The Devanagari ring (§3): `strata-hi-1440` and `strata-hi-1280` show each ring about its sign's ink, the
  Sun's `सिं` rings and Rāhu's `मी` and Ketu's `कन्या` in the node rows apart; "Devanagari labels: … 1440 Ṣoḍaśa: 12
  signs, 0 marks left; … 1280 Ṣoḍaśa: 32 signs, 0 marks left; each named in its cell".

**S9 green-up review 2.** Sources: the unit tests (`strata.test.ts` 159 tests, `vargaPartName.test.ts` 4, all pass);
the probes in `$EV/s9fix/probe/` (`lids.out`, `lids-off.out`, `blocks-1.out`, `blocks-3.out`, `blocks-4.out`,
`left.out`); `check.sh` and the E2E run below.
- Notch lids (§2): over the reference, second and polar charts and the seven unknown-time charts, the four sets, the
  three Viṃśopaka settings, at 1057 and 897: "lines 2662; with candidates 2536; lost all 44 …; candidate pieces 4440;
  drawn 4210; tall lids 152; notch lids 78" (`lids.out`); with the notch rule off, "drawn 4288 …; notch lids 0" and the
  same 44 lines with no piece (`lids-off.out`), so no line loses its last piece to a notch's lid. The narrowest notch
  lids are the reference chart's Ṣoḍaśavarga, Mars's D45 and the Moon's D4, 21.63 px at 1057 and 17.63 at 897 (unit
  test); a band in a notch whose lid is left out draws its own dotted top (`levelsOver`, unit test; without it, 1 January
  1987's Sun D2 under `includeNodes` and its Mercury D20 under `exaltMtOwnFull`, in the Ṣoḍaśavarga, left their tops
  to a line not drawn there).
- Score blocks (§3): over the same charts and the Santhanam grading, both scripts and the four bodies (1280 scenes),
  "max intra 1.39; min inter 4.10; under 4: 0", `bandsLeft` 160 as before (`blocks-1.out`, `G.blockGap` 4); with the
  zones alone kept 1 px apart, "min inter 2.37 … under 4: 48", all under `includeNodes`; a zone gap of 4 px for every
  row instead would have left 352 bands, 8 of them under `exaltMtOwnFull` with seven strata (`blocks-4.out`).
- The marks under a level line (§3): `MARKS_LEFT` 0, 6 and 73 (before 0, 12 and 85), every lord left one whose engine
  key says it varies (`lordOpen`, unit test); the reference chart's Venus D2 `सू` under the Ṣoḍaśavarga stands on its
  step under the line, its ink 1.5 px or more clear of it (unit test, all four bodies).
- The row's pitch (§3, §7): each scored row's ring 0.5 px under its pitch's top, inside its cell's target and its
  row's wash, under both scripts, on the reference and unknown-time charts (unit test).
- Left out for want of room (§3, SCOPE C21): under the Devanagari labels the reference chart's Ṣoḍaśavarga lists
  `Not drawn for want of room: Sun D4 सिंह (same sign as D1); Sun D7 कन्या; …` in the unit measure (`left.out`; none
  under Latin labels); every count (`labelsLeft`, `marksLeft`, `keysDropped`, `bandsLeft`) equals the items listed,
  each once, in the scene, the spoken list and the drawing's name, at every body (unit test).
- SCOPE C37 (§4a): every part of every varga held, IAST under Latin labels, Devanagari under Devanagari labels that
  decodes back to the IAST, the D60's equal to `SHASHTIAMSA_SPELLED` (`vargaPartName.test.ts`); the D27 change reads
  `वृषभ to मिथुन (भग to पितृ) 57 s after the recorded time` in the Devanagari card (unit test).
- E2E (`E2E_STEPS=instruments/strata`, hidden windows), run `S9-fixr2-a`: 1305 checks, 1 failure, 178 screenshots.
  The switch at 1440 under a busy host B, "p95 30.4 ms of 20 (≤ 150), host B busy at each press (4–4 requests in
  flight)"; the keys, "with Saturn selected, a focus on Mo:D3 takes the Tab stop (Mo:D3); Space selects the Moon …
  and → goes to Mo:D4"; the rule line, "… · BPHS 7.17–27 | set Ṣoḍaśavarga | grading BPHS 7.26–27 | …"; the
  Devanagari labels, "1440 Ṣoḍaśa: 12 signs, 0 marks left, 12 listed"; the Vargas view's hi labels, "the 130 Deity
  names of the other vargas are Devanagari (उत्पात, पयोधि, …)". Shots: `124-strata-card-1440-parchment-light` (each
  ring inside its row's wash), `140-strata-hi-1440` and `141-strata-hi-1280` (Venus's D2 `सू` on its step under the
  line; the note's count rungs), `143-strata-nine-1440` (Mars's D45 and the Moon's D4 notches open, the score blocks
  apart), `93-vargas-unknown-time-hi-enlarged-light` (the Devanagari deity column). The failure, "Copy as text is the
  spoken list, line for line (13 lines)" under the Devanagari numerals, named no line (the helper compares the whole
  text); the step now reads the list at rest (`spokenAtRest`: audited, two reads 300 ms apart alike) and names the
  first line that differs, before the copy and after it. Run `S9-fixr2-b` (456 checks, 2 failures) did not reach that
  check: its press waited 5 s for a Copy as text held at `copied`, since the Devanagari labels step's copy was followed
  within the button's 1.2 s by a tab switch, and `<Activity>` hiding the section ran the button's effect cleanup, which
  clears its timer (CopyAsText.tsx; requested of IK, §10; S12's run `S12-green-b2fix3-r3` failed its state coverage the
  same way, and so did this run's, inside the shared noon pass). The step now waits for the button's rest before it
  leaves the section (`copyIdle`). Run `S9-fixr2-c` (462 checks, 1 failure, 56 screenshots): "Copy as text in Devanagari
  numerals is the spoken list at rest, before the copy and after it (13 lines)"; the busy-host-B switch p95 32.6 ms at
  1440 and 31.2 ms at 1280, "4–4 requests in flight"; the state coverage still fails as above, inside the shared noon
  pass, until IK's timer change lands (§10). Shots `52-strata-hi-1280` and `54-strata-nine-1440` show the same as run
  `S9-fixr2-a`'s.

**S9 wave 3.** Sources: the unit tests (`strata.test.ts` 165 tests, all pass); `check.sh` on the changed files
(typecheck, lint and the given tests pass; of the 990 related tests one fails, S16's `strength.test.ts:597`, §10); the
E2E runs below (`E2E_STEPS=vargas,instruments/strata`, hidden windows).
- The cold view switch (SCOPE C59, §1): before the layout moved to the bus, run `S9-w3-base` (1329 checks, 4 failures)
  failed each switch as warm, "run 1: warm (the drawing shown again by an <Activity>, no new mount; no view request
  preceded the timed paint)", at both widths, alone and with host B busy. With the layout the strata's segment, read
  back from the bus and preset by `window.__verify.prepare`, on a tab remounted by `freshTab`: run `S9-w3-fix2`, "at
  1440 × 900 (cold) each run cold, every pending series a named exception that lands within its figure, and nothing
  moves", p95 34.6 ms at 1440 and 35.4 at 1280, and with host B busy 47.0 and 48.6 ms, "4–4 requests in flight"; "the
  layout, set and cursor are the tab's: Strata, Daśavarga at Ju:D9 after a view switch; a new tab opens on the Grid".
- The contributions' Lord (§3, W8): "E2E Strata January 1987, time unknown, the Sun's contributions: the signs the day
  decides marked, a lord only where it changes; the sign marked and its lord plain in D4, D24"; the unit test reads every
  set and contribution of the unknown-time charts against the known-time samples of their days (`signLordVaries` false
  wherever the samples give one lord, listed wherever they give two).
- The note's ladder (§5, SCOPE C64): the rungs end in `+N`, spoken in full (unit test); "1440 Ṣoḍaśa: 12 signs … 1280
  Ṣoḍaśa: 32 signs … shown as “12 not drawn for want of room”, “32 not drawn”" (`141-strata-hi-1280`: the caption,
  then "32 not drawn").
- The focus ring (§7, IK.md §4): IK's sweep, new in this wave, failed run `S9-w3-fix1` (1309 checks, 25 failures) at
  1280 × 720, 1280 × 800, 1366 × 768 and 1440 × 800, every ring over a row with another under it, "the ring through 1
  texts of the drawing (“Vi” 449–458 × 641–653; ring 439–463 × 567–639 …)". With the targets' foot 2.5 px over the next
  row's labels, run `S9-w3-fix2` (1333 checks, 1 failure) passes all 72 sweeps; its one failure, "the copy is
  announced: “” (the live region took no words after the press)" at the Devanagari numerals' copy, on a machine at load
  12 to 17, passed at the same press in `S9-w3-base`, `S9-w3-fix1` and `S9-w3-fix3`. Run `S9-w3-fix3` (1332 checks, 2
  failures) passes every sweep and every check but the scrub's two timings at load 22.9 and 21.7, below.
- Perf (not budgets; the load as given; no budget or timed test changed): run `S9-w3-fix2` at load 12 to 14, scrub
  p95 7.00 ms at 1440 and 6.90 at 1280, MORPH 1.40 and 1.70 ms, first paint 20.5 and 19.9 ms; run `S9-w3-fix3` at load
  22.9 and 21.7, scrub p95 8.70 and 8.20 ms, over the 8 ms budget, the run's two failures; nine strata under an unknown
  time 762 and 763 DOM nodes (≤ 900).
- Shots (`S9-w3-fix3`): `125-strata-view-1440-parchment-light` (the card under the view's segmented control, Jupiter's
  row washed to just under its base), `132-strata-unknown-1440-parchment-light` (the day's bands and level lines),
  `141-strata-hi-1280` (the note's count rung).

**S9 wave 3 review 1 (fix).** Sources: the unit tests (`strata.test.ts` 181 tests, all pass); `check.sh` on the
changed files (typecheck, lint and the given tests pass; of the related tests three fail, none in this lane: S16's
`strength.test.ts:597`, §10, and `:194`, and S14's timed `strands.test.ts` ledger budget); the E2E runs below
(`E2E_STEPS=vargas,instruments/strata,instruments/strata.motion`, hidden windows); probes over the layout.
- The unscored rows' arrows (§3): before the fix, under `markers.nodesDignity` the Matrix drew Rāhu's D7 ↓, D16 ↑, D40 ↓
  and D60 ↓ on the reference chart and the strata none. Run `S9-w3r1fix-r2`: "node dignity markers on: T-EQ with the
  Matrix on E2E Strata Chennai 1987: … the unscored rows' arrows 4 drawn and 4 listed"; with the markers off, 0 and 0.
  The unit test draws `Ke D16 down`, `Ke D60 down`, `Ra D16 up`, `Ra D60 down` on the reference chart in Latin, lists
  the rest, and draws 23 January 2001's D16 arrows grey.
- The focus ring (§7): the in-row sweep the earlier unit test left out found, with the target's box as the ring, 264
  findings at each of the 897 and 906 px bodies (137 crossing the text's box) and 3 at each of 1057 and 1066; with the
  column ring, 0 at all four. Run `S9-w3r1fix-r1` then failed one sweep, at 1366 × 768 under Devanagari labels, the ring on the column's
  sides 2 px or less from three of Saturn's neighbouring signs (§7); with the ring 1 px in, run `S9-w3r1fix-r2` passes
  all 72 sweeps of 19 keys, and "the focused cell's ring is its column: {"key":"Mo:D20", … "ring":{"x0":625.625,
  "x1":645.25, …}, "target":{"x0":621.0625,"x1":645.0625, …}". The unit test's tight-sign sweep (every sign as wide as
  the label rule allows) fails the rings on the columns' sides and passes the rings 1 px in.
- SCOPE C85 (§5): the unknown-time oracle shown failing, seven renderings named (unit test, `dayShown`).
- Perf (not budgets; the load as given): run `S9-w3r1fix-r2` at load 26.6 and 30.6, scrub p95 6.70 ms at 1440 and
  7.80 at 1280; a VA2 MORPH p95 4.10 and 4.20 ms; nine strata under an unknown time 763 and 764 DOM nodes (≤ 900).
- Shots (`S9-w3r1fix-r2`): `132-strata-focus-ring` (the Moon's D20 ring between the D16's and the D24's signs, holding
  its own), `142-strata-hi-1280`, `130-strata-card-1280-parchment-light`.

**S9 wave 3 review 2 (fix).** Sources: the unit tests (`strata.test.ts` 188 tests, all pass); `check.sh` on the
changed files (typecheck, lint and the given tests pass; of the 1040 related tests three fail, none in this lane: S16's
`strength.test.ts:194` and `:597`, and `vargaNames.test.ts:581`, whose regex predates the D9 `vargottama` words, §10);
the E2E runs below (hidden windows): `S9-w3r2fix-r1` (`E2E_STEPS=vargas,instruments/strata,instruments/strata.motion`,
1349 checks, 0 failures, 180 screenshots) and `S9-w3r2fix-r2` (`E2E_STEPS=instruments/strata`, 920 checks, 0 failures,
59 screenshots); probes over the layout.
- No arrow while the day decides one (§3, `exaltOpen`): before the fix, on 6 March 1987 at Chennai, time unknown, the
  Matrix said the Moon's D1 `, whether it is exalted varies with birth time` and the strata's cell `Moon in D1: Vṛṣabha,
  viśva 7 of 20, …`. The unit test reads the case against the day's known-time charts (0 to 21 h every 3 hours, and
  23:59) on 6 March and 13 September 1987, with T-EQ against `matrixRows`, and pins 16 September 1987's Mercury as the
  shared known limit (§10). Run `S9-w3r2fix-r1`: "T-EQ with the Matrix on E2E Strata March 1987, time unknown: 112
  cells' signs and same-sign marks (13 said alike, 1 with no arrow while the day decides one) …; the Moon's D1: “Moon in
  D1: Vṛṣabha, whether it is exalted varies with birth time, viśva 7 of 20, weight 3.5, 1.225 points”".
- Vargottama (§3, §8, W17): on the D9 both surfaces say `vargottama` (`sameWords`, `sameOpenWords`), elsewhere `same
  sign as D1`; the unit test reads the scored D9 cells, the other vargas and the node rows' D9 (15 March 1991, and an
  unknown time) against the engine's `vargottama.D9`; the e2e T-EQ compares the strata's and the Matrix's phrases
  ("17 said alike" on the reference chart) and fails any D9 ring not said `vargottama`.
- The focus ring and a same-sign ring (§7, `focusRing`): before the fix, shot `130-strata-card-1280-parchment-light`
  of review 2's run showed both sides of the Sun's D4 ring under the focus ring. The unit sweep (five charts, the four
  sets, both scripts, the 897, 906, 983, 1057 and 1066 px bodies) keeps every focus ring's ink 1 px or more off every
  same-sign ring's and its top and foot 1.5 px off the bases', and its control, the whole rectangle at the 1280
  bodies, fails. Run `S9-w3r2fix-r1`: "the focus ring hides no same-sign ring: the Sun's D4 at 1280 … the focus ring in
  2 pieces, its ink 1 px from the ring's"; shot `133-strata-focus-ring-same-1280` shows the D4's `Le` ring whole, the
  focus ring's top over it and its sides stopping 1 px short of it. Read off that shot and `132-strata-focus-ring` (2
  device px a CSS px): the focus ring's top and foot ink stand 3 device px (1.5 px) under the base ink of the stratum
  over and of its own row, the row's wash ending under the ring's line.
- The node rows' rules (§3, An unscored row's arrows): before the fix, on 23 January 2001 under `markers.nodesDignity`
  the nodes' D16 cells drew two dotted rules, 2.10 px apart in depth under Latin labels and 3.30 under Devanagari. Run
  `S9-w3r2fix-r2`: "under English labels … each of the 32 node cells' dotted rules at one depth; the arrows over a sign
  the day decides grey over its one rule: Ra:D16 down grey, 1 rule at 576.135; Ke:D16 up grey, 1 rule at 592.135", and
  under Devanagari labels 30 cells, the rules at 577.835 and 594.835; the T-EQ with the Matrix on that chart, "the
  unscored rows' arrows 4 drawn and 0 listed". Shots `45-strata-nodes-open-en` and `46-strata-nodes-open-hi`: each
  D16 sign over one dotted rule, its arrow grey beside it with none of its own.
- Nine strata (§2, §4 Marks): with the 17 px label band, h = 40 left the Sun's D45 arrow on 23 August 1987 no place
  (0.01 px short); the tail rule gives h = 40.5, where every arrow is drawn and 129 lords are left over the unit sweep,
  43 of them lords that hold all day (a ruling asked, §10, answered by SCOPE C98: accepted as built). Shot
  `146-strata-nine-1280` (`S9-w3r2fix-r1`).
- Perf (not budgets; the load as given; no budget or timed test changed): run `S9-w3r2fix-r1` at load 4.2 and 4.6, scrub
  p95 7.10 ms at 1440 and 7.00 at 1280, MORPH 1.90 and 1.90 ms, first paint 21.4 and 20.5 ms, the view switch 36.5 and
  29.8 ms (38.2 and 39.8 with host B busy); run `S9-w3r2fix-r2` at load 6.6 and 5.3, scrub p95 7.10 and 6.70 ms; nine
  strata under an unknown time 763 and 764 DOM nodes (≤ 900); a VA2 MORPH p95 2.80 ms at both widths.

**S9 wave 4.** Sources: the unit tests (`strata.test.ts` 188 tests, all pass); `check.sh` on the changed files (lint,
the given tests and the related tests pass; the whole-project typecheck fails only in `test/ui/chartScene.test.ts`,
another lane's file being edited); run `S9-w4-r1` (`E2E_STEPS=vargas,instruments/strata`, hidden windows: 1375 checks,
0 failures, 148 screenshots); a probe of the layout's per-press work.
- The card note on the kit (§5, SCOPE C64): `leftNoteRungs` builds on `kit/leftOut.ts` (`leftOutRungs`, `leftOutAt`,
  `leftOutText`, `LEFT_LEAD`), and the strata's own lead and ladder are gone. The unit test pins the rungs' words and
  the empty ladder; shot `145-strata-hi-1280` draws the same rung as wave 3's `56-strata-hi-1280` (the caption's three
  terms, then "32 not drawn"), and `135-strata-nodes-open-hi` the whole caption and "7 not drawn for want of room".
- Wave 3's last fix, read again (no reviewer had): run `S9-w4-r1` holds each fix. "T-EQ with the Matrix on E2E Strata
  March 1987, time unknown: … 1 with no arrow while the day decides one" (`exaltOpen`, §3); "17 said alike" on the
  reference chart (the D9 `vargottama`, §3); "the focus ring hides no same-sign ring: the Sun's D4 at 1280 … the focus
  ring in 2 pieces, its ink 1 px from the ring's" and shot `133-strata-focus-ring-same-1280` (the `Le` ring whole);
  "each of the 32 node cells' dotted rules at one depth" under Latin labels and 30 under Devanagari (shots
  `134-strata-nodes-open-en`, `135-strata-nodes-open-hi`); and every T-A11Y focus sweep at 1280 × 720, 1280 × 800,
  1366 × 768 and 1440 × 800 ("a visible focus ring on the focused target, and on it alone, at each of 19 keys").
- SCOPE C98 applied in words (§2, §3, §10): `exaltOpen` stays in words until IR-BT's key lands, nine strata are
  accepted as built, and S16's `strength.test.ts:597` does not gate S9.
- The scrub's work (IK's advisory #35): the probe times the strata's own per-press work on the reference and
  unknown charts at the 1057 px body: the state layer (`strataState`) 0.006 to 0.011 ms, the focus ring (`focusRing`)
  0.015 to 0.017 ms, the row names 0.003 ms; the layout at rest, not redone by a press, 0.27 to 0.32 ms. The rest of a
  scrub frame is React's commit and the page's style and layout (the hit targets, the focus row, the inspector that
  follows the focus graha). Nothing was changed for it.
- Perf (not budgets; the load as given; no budget or timed test changed): run `S9-w4-r1` at load 11.57, scrub p95
  7.20 ms at 1440 and 7.10 at 1280, MORPH 1.90 and 1.90 ms, first paint 19.8 and 18.8 ms, the view switch 34.3 ms
  (42.5 with host B busy); the drawing 563 and 564 nodes (≤ 900).

**S9 wave 4 review 1.** Sources: the unit tests (`strata.test.ts` 191 tests, all pass, with `vargaNames.test.ts`'s 48);
`check.sh` on the changed files (lint and the given and related tests pass; the whole-project typecheck fails only in
`test/ui/instruments/kit/ruleLine.test.ts`, IK's); runs `S9-w4r1fix-r2` and `S9-w4r1fix-r3`
(`E2E_STEPS=vargas,instruments/strata`, hidden windows: 1362 checks, 0 failures each, 148 and 149 screenshots; r3 adds
the shot of the ring note). As recorded:
- The targets' titles (§7): "each of the 112 cells' targets is titled with its name (Mo:D27: “Moon in D27: Vṛṣabha,
  exalted, sign changes within the assumed ±5 min: Vṛṣabha to Mithuna (Bhaga to Pitṛ) 57 s after the recorded time,
  viśva 15 of 20, weight 0.5, 0.375 points”)", the pointer at Mo:D27's label meeting that tooltip, and under the unknown
  time "each of the 112 cells' targets is titled with its name, 37 with the day's viśva range". The drawing counts its
  titles again: "the drawing has 563 nodes", and "nine strata under the unknown time at 1440: 37 open bands, 763 DOM
  nodes" (764 at 1280), the figures of run `S9-w4-r1`; the review's run had 451 and 620. The unit sweep of a year's
  nine strata reads each `rect.inst-hit` rendered with one `<title>` equal to its name, with no host props.
- The view's note (§4): "on E2E Strata May 1987, time unknown the view's note keys the dotted same-sign ring, 9 drawn
  over the four sets, in 1 text(s) at the four sets", January 1987 10 drawn, and 23 August 1987 "does not key …, 0
  drawn"; the unit test holds the sentence against the drawn `st-olv` rings of eleven unknown-time charts. Shot
  `134-strata-ring-note-1440` (r3) shows the note on May 1987 with the ring's sentence last, on four lines.
- The cell's words (§8): T-EQ with the Matrix compares each cell's shared phrases in order: "33 said alike" on the
  reference chart and 65 on the unknown-time charts, every one equal; the unit test compares every cell of every chart
  of the suite, with cells that say both an arrow and a ring, and the one recorded difference (§10, the lead's).
- The note of what was left out (§5): "listed in words in the note (“width = weight · height = viśva · area = points.
  32 not drawn”, …)", the `. ` visually hidden (shot `145-strata-hi-1280` of r2, `146` of r3: the 12 px gap as before).
- T-A11Y's record (§8): "the drawing a group (“viṃśopaka strata”) named “Varga Strata, Ṣoḍaśavarga”, its details the
  spoken list (wired; aria-describedby none); 1 Tab stop, Sa:D1, a graphics-symbol named “Saturn in D1: Vṛścika, viśva
  10 of 20, weight 3.5, 1.750 points”, described “Saturn: 12.07, Middling, band 3 of 4 (10 to 15)”, its row line of
  the spoken list", and under the unknown time the Sun's D1 described “Sun: 11.12 to 13.72 over the birth day (the birth
  time is unknown), Middling, band 3 of 4 (10 to 15)”; the tree logged as `S9 axTree <state>`.
- R-Q (§7): "the layout, set and cursor are the tab's, with Rāhu (unscored) the focus object (pressed: true; scored
  grahas selected in the table: 0, then 0): Strata, Daśavarga at Ju:D9 after a view switch; …; back on this tab
  Strata, Daśavarga at Ju:D9", so the row comes from the stored cell.
- Perf (not budgets; the load as given; no budget or timed test changed): run `S9-w4r1fix-r2` at load 8.1 and 7.0,
  scrub p95 7.40 ms at 1440 and 7.70 at 1280, MORPH 2.10 and 2.00 ms, first paint 23.0 and 21.1 ms, the view switch
  38.2 and 36.2 ms (40.4 and 42.2 with host B busy); run `S9-w4r1fix-r3` at load 10.44 and 8.36, scrub p95 7.40 and
  7.60 ms, MORPH 2.20 and 2.00 ms, first paint 22.6 and 22.9 ms, the view switch 30.5 and 32.4 ms (40.6 at 1440 with
  host B busy).

**S9 wave 4 review 2 (fix).** Sources: the unit tests (`strata.test.ts` 192 tests and `vargaNames.test.ts`'s 48, all
pass); `check.sh` on the changed files (typecheck, lint, the given and related tests pass); run `S9-w4-b2fix-r2`
(`E2E_STEPS=vargas,instruments/strata`, hidden windows: 2270 checks, 8 failures, 152 screenshots). The 8 failures are
one: T-STATE's `second chart` cannot hold while the kit's chart read gives no instant or place (§10, IK), four times
"the state holds (the active tab's chart read with no instant or place (window.__verify.activeChart gives jdUt
undefined, place null); the second chart, Delhi 2000 (sample), is at JD 2451545.00000411 UT)" and each set's line with
it. As recorded:
- T-STATE (§8): "state coverage of 4 declared views, segments and modes under second chart, labels=hi, unknown time,
  polar place, reduced motion" passes, with "the second chart (instrument-states.json) saved as E2E Strata second
  chart"; T-EQ with the Viṃśopaka bala table holds in each of the 20 sets × states (e.g. "the Ṣaḍ set · second chart on
  E2E Strata second chart (scores and grades): the instrument and its companion agree on 14 facts"), and in the
  Ṣoḍaśavarga T-EQ with the Matrix in each of the 5 states ("the Ṣoḍaśa set · second chart: T-EQ with the Matrix on E2E Strata
  second chart: 112 cells' signs …, 14 lords …, 32 signs of the unscored lines and 0 left-out signs said as their
  cells"; under Devanagari labels "132 drawn signs … 14 lords … 32 signs of the unscored lines and 12 left-out signs
  said as their cells"). The noon scan reads the companion: "no single noon value of a moving graha or a lagna in
  “… [data-inst="strata"]”, “… .vg-vim”, “aside.inspector” and Copy as text".
- The view's note (§4): on 8 September 1987, time unknown, at 1280 "the view's note keys the dotted same-sign outline,
  3 drawn over the four sets", and "the strata's note is the Matrix's (“… So does a dotted outline: whether the sign is
  the D1 sign.”) with the strata's sentence after it"; under Devanagari labels "2 drawn", and "each of the Matrix's 3
  dotted outlines of a graha is drawn in some set (2 drawn) or left out with its sign and named in words (1: Mercury D4
  कन्या (sign varies with birth time; same sign as D1, varies with birth time))". The unit test holds the note against
  the drawn `st-olv` outlines over the unknown-time charts, both scripts and the four body widths, with the case where
  the data has outlines and none is drawn (8 September 1987, Devanagari, the 1280 and 1440 bodies measured in the
  test). Shots `134-strata-outline-note-1440`, `135-strata-outline-note-1280`, `136-strata-outline-note-1280-dark` and
  `137-strata-outline-note-1280-hi`: the badge, then the note in four lines (three at 1440), "dotted outline" as in the
  Matrix, no D9 clause.
- The badge (§4): "the top note, its badge a sentence of its own (a visually hidden “. ”, IN-strata §4), …" and the
  note read "Birth time unknown. A Viṃśopaka score …".
- The cell's words (§3, §8): the unit test renders the Matrix and compares every unscored line's and every left-out
  item's notes with its cell phrase by phrase, over the suite's charts, the nodes' dignity on and off, the four sets,
  both scripts and the two measured bodies (January 1987 Rāhu "D40 Mīna (sign varies with birth time; same sign as D1,
  varies with birth time)"); both tests fail on the old words.
- Perf (not budgets; the load as given; no budget or timed test changed): run `S9-w4-b2fix-r1` at load 5.93 and 5.29,
  scrub p95 7.30 ms at 1440 and 7.10 at 1280, MORPH 1.90 and 1.90 ms, first paint 21.4 and 22.3 ms, the view switch
  30.3 and 36.0 ms (40.1 and 39.6 with host B busy); run `S9-w4-b2fix-r2` at load 5.86 and 5.19, scrub p95 7.70 and
  7.30 ms, MORPH 2.00 and 1.90 ms, first paint 22.2 and 22.6 ms, the view switch 31.5 and 37.6 ms (39.9 and 40.5 with
  host B busy); the drawing 563 and 564 nodes, nine strata under the unknown time 763 and 764.
- S9 close-out (wave 5), runs `S9-w5-r2` and `S9-w5-r3` (`E2E_STEPS=vargas,instruments/strata`; r3 after SCOPE C98's
  drawing): 2294 checks each, the 2 failures of each the scrub figures below.
  - The walk (§7): "strata at 1280 × 720: at each of 20 keys the focused target the drawing's one Tab stop, named,
    with a visible focus ring on it alone, the key seen to act …", and alike at 1280 × 800, 1366 × 768 and 1440 × 800
    (run `IK-w4-r2fix-r1` failed 88 there).
  - T-STATE (§8): "state coverage of 4 declared views, segments and modes under second chart, labels=hi, unknown time,
    polar place, reduced motion"; "the Ṣaḍ set · second chart: the state holds (the active tab's chart at JD
    2451545.00000411 UT, 28.6139, 77.209; the second chart, Delhi 2000 (sample), at JD 2451545.00000411 UT, 28.6139,
    77.209)".
  - SCOPE C98 (§3): r3 "T-EQ with the Matrix on E2E Strata March 1987, time unknown: … (65 said alike, 1 with no arrow
    at the working moment while the day decides one, 1 of them drawn open on both surfaces), … 22 arrows …; the
    engine's exaltation keys dignity.Mo.exalted; the Moon's D1: “Moon in D1: Vṛṣabha, whether it is exalted varies with
    birth time, viśva 7 of 20, weight 3.5, 1.225 points”" (r2, before the drawing, 21 arrows). Shots
    `138-strata-exalt-open-march` and `139-strata-exalt-open-march-matrix`: the Moon's D1 arrow grey over its dotted
    rule on both surfaces, its Taurus plain. Unit: 6 March and 13 September 1987 drawn (`st-ar st-arv`, `up`, over its
    `st-ul`; the Matrix's `.avar` cell, its arrow in the titled `.vm-at`), 16 September 1987's Mercury (no key) marked,
    drawn and said on neither; both tests fail on the old rule, and on a rule that draws nothing.
  - SCOPE C107 (§8): "the matrix marks each fact of a cell on its own … 0 arrows, and 9 arrows on an open sign said to
    vary with it"; the T-EQs compare the words as said, with no normalisation, and pass.
  - SCOPE C100 (the horā figure): shot `89-vargas-unknown-time` (15 March 1980, time unknown): the Sūrya horā reads
    As Mo Ma Me Ju Ra Ke and the Candra horā Su Ve Sa, graha order; unit test, failing on the setting's order.
  - SCOPE C31, C46 (§5): unit test, no setting tag or grading title holds `vargas section` or `§`.
  - Perf (not budgets; the load as given; no budget or timed test changed): r2 at load 19.86 and 25.12, scrub p95
    9.00 ms at 1440 and 12.20 at 1280 (over 8), MORPH 2.30 and 2.90 ms, first paint 21.5 and 25.4 ms, the view switch
    38.3 and 36.3 ms (55.0 and 46.0 with host B busy), the VA2 MORPH 4.20 and 4.30 ms; r3 at load 17.09 and 15.84, scrub
    p95 8.80 and 9.10 ms (over 8), MORPH 2.80 and 2.70 ms, first paint 25.2 and 26.4 ms, the view switch 42.1 and
    42.6 ms (42.4 and 37.9 with host B busy), the VA2 MORPH 3.10 and 3.10 ms; the drawing 563 and 564 nodes, nine strata
    under the unknown time 763 and 764. The lead re-measures the scrub on a quiet machine.
- S9 freeze pass (wave 6), SCOPE C118 and C120. Sources: `check.sh` on the changed files (typecheck, lint, the
  given tests and the related ones: `strata.test.ts` 196 tests, with `vargaNames.test.ts`, `css-scope.test.ts` and
  `tokens.test.ts`, 634 in all, every one passing); runs `S9-w6-r1` and `S9-w6-r2` (`E2E_STEPS=vargas,instruments/strata`),
  2353 checks each.
  - C118 (§5): unit test `SCOPE C118: the view’s rules note …` (the note's items, words, a space and the Badge, each
    titled as its tag; none under the defaults, under `includeNodes` or Santhanam's table; one list whatever the set;
    the titles in Devanagari digits with the citations in Latin) and the updated `the rule line tags each Viṃśopaka
    setting …` (each UNVERIFIED setting a `variant` tag; the card's markup holds no `inst-rl-badge` and no
    `badge-unverified`), both failing on the old tags. e2e step `SCOPE C118, the UNVERIFIED Viṃśopaka settings` under
    `dignityMode = exaltMtOwnFull` and `horaSpecial`, run r2: "1440: 4 tags drawn (set Ṣoḍaśavarga · grading BPHS
    7.26–27 · exalted, mūlatrikoṇa or own: full · special horā), 0 Badges; note “Viṃśopaka rules in force: exalted,
    mūlatrikoṇa or own: full Unverified · special horā Unverified”, … its Badge 5.23 px after, … 16 px above the card;
    1280: 3 tags drawn …, title “Rule · … ; tags: special horā (Unverified as part of Viṃśopaka: …)”, 0 Badges"; "the
    rules note is one text for the chart: the Saptavarga's “…”, the card's top at 218.7265625 (the Ṣoḍaśavarga's
    218.7265625)"; "the spoken list says them after its head: “Rules in force: exalted, mūlatrikoṇa or own: full
    (unverified); special horā (unverified)”"; the kit's audit clean at the six widths, light and dark, 1x and 2x, each
    width noting "no Unverified Badge on the rule line". Shots `strata-rules-note-1440`, `-1280`, `strata-rules-view-1440`
    (the note between the view bar and the card), `strata-rules-1440`, `strata-rules-1280` (the rule line). Run r1
    found the Badge touching its words (`full[Unverified]`, a copy reading `fullUnverified`, shot
    `157-strata-rules-note-1440`): the view's badges have no margin, so the note puts a space and 2 px before each.
  - C120 (§4 Names): unit test `SCOPE C120: …`, 510 rows whose block stands over its score, 92 of them a range; the
    order held as built, nothing changed in the code.
  - Failures not in this lane's files: r2's `new-chart.mjs` checks "while the tab opens, the view bar's other sections
    are disabled (0 of 8)" and "intake: Expand opens the chart's tab at the press …" (`locator('.view-vargas').first()`
    found the hidden view-bar slot), the shell's C129 work; r1 passed them.
  - Perf (not budgets; the load as given; no budget or timed test changed): r1 at load 5.08 and 5.15, scrub p95
    8.60 ms at 1440 and 8.50 at 1280 (over 8), first paint 20.9 and 22.2 ms, the view switch 40.7 and 32.4 ms (40.3
    and 43.7 with host B busy), the VA2 MORPH 3.20 and 3.30 ms; r2 at load 7.44 and 6.51, scrub p95 8.20 ms (over 8)
    and 7.30 ms, MORPH 2.00 ms at 1440, first paint 22.0 ms at 1440, the view switch 34.8 and 29.8 ms (38.9 and 40.7
    with host B busy), the VA2 MORPH 3.00 and 2.80 ms; the drawing 563 and 564 nodes. The lead re-measures the scrub
    on a quiet machine.
- Detail-QA pass (IQ r1, cluster G4), SCOPE C142 and the March shots. Sources: `check.sh` on the changed files
  (typecheck, lint, the given tests: 6 files, 692 tests, every one passing); runs `g4-iq1-r1`
  (`E2E_STEPS=vargas,strength,ashtakavarga,transits,instruments/strata`, 3005 checks) and `g4-iq1-r2`
  (`E2E_STEPS=instruments/strata`, 1944 checks).
  - C142 (§5, The other surfaces): unit test `SCOPE C142: every layout draws the rules note above it, …` renders the
    whole view in each layout and set, under the dignity mode alone and under all three, and fails on the note drawn
    only above the strata, on the card's plain title and on the table's note without the rules. e2e step `SCOPE C142,
    …`, run r2: "C142, all three: … Grid: the note 16 px above it, the Moon's score 14.70, the card's foot “Parāśara ·
    ticks at 5, 10 and 15” titled “Parāśara weights · ticks at 5, 10 and 15. Unverified rules in force: Saptavarga
    weights BPHS ch. 6 order; exalted, mūlatrikoṇa or own: full; special horā.”; Matrix: the note 16 px above it …;
    Strata: the note 16 px above it", and alike under the dignity mode alone; "C142, the defaults: no rules note in any
    layout, none in the table's note …". Shots `strata-c142-*` (r2 84 to 93; 92 and 93 at 1280, dark). Run r1 failed
    the step on its own locator (`[data-layout-part="grid"]` matches the grid and its extras), fixed with `.first()`.
  - The March shots (§3, SCOPE C98): `strata-exalt-open-march-{1440,1280}[-dark]` and the Matrix's alike, r2 52 to 59;
    the Moon's D1 open arrow drawn on both surfaces in both themes.
  - Perf (not budgets; the load as given; no budget or timed test changed): r1 at load 4.60 and 6.14, scrub p95
    7.60 ms at 1440 and 8.20 at 1280 (over 8), MORPH 2.40 and 2.50 ms, the view switch 37.5 and 38.3 ms (45.0 and 46.3
    with host B busy), the VA2 MORPH 3.90 and 3.70 ms; r2 at load 24.66 and 19.45, scrub p95 9.10 and 8.90 ms (over 8),
    MORPH 2.20 and 2.00 ms, the view switch 36.0 and 40.8 ms (42.1 and 42.9 with host B busy), the VA2 MORPH 3.20 and
    3.40 ms. The lead re-measures the scrub on a quiet machine.
- Detail-QA fix pass 2 (cluster H4), SCOPE C152. Sources: `check.sh` on the changed files (typecheck, lint, the given
  tests and every related one, all passing); run `H4-fix2-r1`
  (`E2E_STEPS=vargas,strength,transits,instruments/strata,panchanga,instruments/orrery`, 5015 checks).
  - C152 (§5, The other surfaces): unit test `SCOPE C142, C152: …` checks each set's count phrase in the table's note
    under the dignity mode alone and all three (under the defaults the table's note is its count phrase alone, naming no
    rules and drawing no Badge, and the view draws no rules note, which it also checks), and
    failed on the note before the change (“7 vargas, BPHS ch. 6 order weights. Rules in force: …” under all three). e2e step `SCOPE C142, …`: "C142, C152, all three: … the
    table's note under the Saptavarga: “7 vargas. Rules in force: Saptavarga weights BPHS ch. 6 order Unverified ·
    exalted, mūlatrikoṇa or own: full Unverified · special horā Unverified.”", and under the dignity mode alone “7
    vargas, Santhanam’s table weights. Rules in force: exalted, mūlatrikoṇa or own: full Unverified.”. Shots
    `strata-c152-all-saptavarga-table` and `strata-c152-dignity-saptavarga-table` (r1 484 and 479).
  - Perf (not budgets; the load as given; no budget or timed test changed): at load 5.49 and 5.96, scrub p95 7.80 ms at
    1440 and 7.70 at 1280, MORPH 1.90 and 1.80 ms, first paint 20.6 and 20.5 ms, the view switch 31.5 and 31.4 ms (41.5
    and 41.1 with host B busy), the VA2 MORPH 3.20 and 2.90 ms.
