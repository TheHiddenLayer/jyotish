# IN-strata: T1-04 Varga Strata as built (S9)

Status: written by Wave 2A package S9 (phase 2A-2, `docs/plan/INSTRUMENTS-PORT.md` §6.1) before the code it
describes. It is the display-spec delta of the Varga Strata instrument for INT to fold into `docs/plan/DESIGN.md` §5
Vargas and `docs/spec/display.md` (2B). It builds INSTRUMENTS.md T1-04 as amended by R2, R9, R13, R19, R-K, R-P, R-Q
and R-R; where this file says more, it records a decision the spec left open. The VA1 (birth-time sensitivity) and VA2
(unknown-time day range) layers are phase 2A-4 and are not built here (§9).

| What | File |
|---|---|
| Pure layout: geometry, labels, header keys, score column, hit cells, checks, spoken lines, MORPH frames | `src/renderer/src/instruments/strata/layout.ts` |
| Element keys: the cell cursor, Home / End, Enter | `src/renderer/src/instruments/strata/keys.ts` |
| The card: InstrumentCard, MeasuredMount, the set control, Withheld, MORPH, linking, persistence | `src/renderer/src/instruments/strata/Strata.tsx` |
| The inspector section (the Viṃśopaka table, R9) | `src/renderer/src/instruments/strata/inspector.tsx` |
| The host view: the third segment, `⇧S`, the palette command, the unknown-time note, the table's graha buttons | `src/renderer/src/views/Vargas.tsx` |
| Band words and the unknown-time words | `src/renderer/src/model/vargaView.ts` |
| Styles (scoped `.view-vargas`) | `src/renderer/src/styles/views/vargas.css` |
| Unit tests | `test/ui/instruments/strata.test.ts` |
| e2e | `test/e2e/steps/instruments/strata.mjs`, `strata.motion.mjs` |

## 1. Placement

- The card's title is the instrument's name in title case, **Varga Strata** (ruling I9, as `Kakṣyā Field` and
  `Sandhi Ladder`), with the Devanagari gloss `वर्ग` (Updated, S9 fix round 1: it read "Viṃśopaka strata", neither
  the name nor in title case). The drawing's accessible name and the section's are `Varga Strata` too.
- The Vargas view's segmented control reads `Grid · Matrix · Strata`. Grid stays the default (`ChartTab.sub` absent
  or `grid`); the layout is the tab's sub, so it is kept per tab already. Strata is chosen by the segment, by `⇧S`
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
  not shrunk to a shorter window: the canvas scrolls, as the Grid does. Collapsed, it is the kit's 48 px rail and its
  height is the rail's, so the table below moves up. The Viṃśopaka bala section stays below the
  card in every layout (the "wide table"), and the inspector stays docked beside the canvas.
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
| 36 + p·i | 14 | label band of graha i |
| 50 + p·i | h | stratum of graha i |
| 50 + p·i + h | g | gap |
| after the strata | 16 each | unscored grahas (the nodes unless `includeNodes`): glyph rows, sign abbreviations only |

- p = 14 + h + g. With seven strata: h = 52 (2.6 px a viśva point), g = 6, p = 72, the node rows at 540 and 556.
- With nine strata (`vargas.vimshopaka.includeNodes`), 36 + 9·72 = 684 > 607: the gap goes to 4, then h is the
  largest ½ px step that fits: 45 in the 607 px body (2.25 px a point). The body never scrolls (its height is fixed).
  Every geometry rule below holds at any h.
- Column j, in the engine's `contributions` order, has width w_j = S·weight_j/20 and starts at the sum of the
  previous widths (exact: weights are multiples of ½). Its step rises h·viśva_j/20 from the band base. A column of no
  width (a MORPH's leaving or entering column at its end) is no column: it neither draws nor cuts the skyline.
- Header keys (`keyLeader`): a key whose centre still stands over its own column, less than max(1.5, w/2) px from
  its true centre, reads as that column's and has no leader (a tick under it would read as a mark on the varga). A key
  `pack1d` packed further off has one: a straight slant from 2 px under the key's centre to the column's true centre
  at y 32.5, 3.5 px over the first label band and 2.25 px clear of the ink of a same-sign ring there (its 1 px stroke's
  top at 34.75), so its two ends differ in x by the key's displacement. Which keys leave their columns depends on the
  measured key widths: with the bundled face at the 1280 body the D20 key of the Ṣoḍaśavarga stands more than half its
  17.6 px column left of the column's centre and has a leader (e2e shot `strata-card-1280-*`); the rest stand over their columns; at a
  600 px body several keys leave theirs (unit test).
  (Updated, S9 fix round 2: every moved key had a leader, so a key 0.2 px off its centre drew a 2 px tick under it,
  read as a mark; the leader started 2 px under the key with the kit's `leader1d` clamped to the key, and ended at
  y 34, 0.75 px from a ring's ink.) The prototype draws an elbow from the column up and across; the slant is one stroke
  whose ends name both places, and leaves the 12 px band free for the next key's.
- The fill is one closed skyline path per stratum (`--strata-fill`, unstroked); its area is Σ w_j·h·viśva_j/20 =
  S·h·score/20. The step edge is the skyline's top as one stroked path, 1.5 px `--chart-frame`; a horizontal piece
  whose clear gap to the level line is under 1.5 px (|Δy| < 2.75 px) is left out, so the edge and the level line never
  read as one doubled rule (the fill still ends there).
- Band top: dash 2/2 1 px `--chart-line` (viśva 20). Base: 1 px `--chart-line` (viśva 0).
- Level line: 1 px `--text-1` at h·score/20 above the base, from the strip's start to 3 px short of the score column,
  where the score's numeral stands on it ("──── 9.82": one mark). It breaks 1.5 px clear of each dignity annotation it
  would cross (`strokePieces`), so no line runs through an arrow or a lord's abbreviation.
- Axis labels `20`, `10`, `0`, 400 10 px `--text-3`, right-aligned 4 px left of the strip, beside the first stratum
  only.

## 3. Labels and marks

- **Column label**: the varga sign's abbreviation in the label script, 500 10 px `--text-1`, centred in the column,
  its em box centred 6.5 px below the label band's top. **Label rule**: it shows iff its measured width + 4 ≤ w_j;
  otherwise the sign is in the cell's accessible name (and the Matrix, one key away), and the scene counts it
  (`labelsLeft`, in the registry). At 1280 every Latin Ṣoḍaśavarga abbreviation fits the 17.85 px column (the unit
  test holds it with the DOM-less 0.6 em measure, which is wider than the bundled face); a Devanagari abbreviation
  wider than the column less 4 px (`कन्या`, `वृश्चि`, `कर्क` in a ½-weight column) is left to the name. T1-04 says every
  sign is drawn; under the Devanagari script that does not hold at 1280, and its amendment is requested (§10).
- **Same sign as D1** (the Matrix's outline, `sameAsD1`): a 1 px rectangle in the Matrix's ring ink, `--line-strong`
  (`.vm-c.same .vm-s`; T1-04 names `--text-1`, which the Matrix does not use: an amendment of T1-04 is requested, §10),
  14 px tall about the label's em centre and 2 px wider than the label each side, drawn only with the label. On D9 it is the engine's vargottama
  (`vargas.vargottama`, the default charts); elsewhere it is the Matrix's own comparison, as the Matrix draws it.
  Where that comparison changes within the birth day (`outlineVaries`) the rectangle is dotted `--text-3`, titled
  with the shared unknown-time title, as the Matrix's dotted ring. The unscored grahas' glyph rows carry the same
  outline, and the same grey sign over a dotted rule where the sign changes within the day, since the Matrix marks
  every row it draws (Updated, S9 fix round 1: Rāhu's D24 and D45 Pisces and Ketu's D30 Virgo, the D1 signs, were
  plain in the strata and outlined in the Matrix).
- **Dignity annotation** (R9): one line per stratum, inside each column's own step. A column's marks are facts of its
  varga sign (`StrataCell.marks`): the arrow (exalted up, debilitated down; the Matrix's `vargaArrow`, so the display
  markers settings apply), a stroked path 10 px tall with round caps (the bundled faces have no arrow glyph); and, for
  D2 under the Parāśara method and for D30, the lord's abbreviation (`VargaPosition.lord`) 600 10 px, in the label
  script and tagged with its language. Where a column has both, they stand **side by side**, the lord first, the arrow
  2 px after it, the pair centred in the column (Updated, S9 fix round 2: the lord replaced the arrow, so a D2 or D30
  in its exaltation or debilitation sign lost the mark the Matrix draws; T-EQ skipped those columns). A mark the
  column cannot hold within w − 4 px is left to the cell's name and counted (`marksLeft`); at the app's bodies every
  Latin mark fits.
- **The marks' line, by their ink.** The line is the em centre's height over the band base: 6.5 px (R9), raised where
  a mark's ink would come nearer the base's ink than 1 px (`markLine`). The ink is measured in the bundled faces
  (Chromium's `actualBoundingBox` at 1x, `LORD_REACH`): Inter's Latin abbreviations reach 7.37 px over the baseline
  and 0.11 under it, so a Latin lord stands on the 6.5 px line as the arrow does; Noto Sans Devanagari's reach 8.41
  over (the anusvāra of चं) and 2.77 under (the ू of सू), so a Devanagari lord's line is 7.905 px. A mark stands on
  its line inside its step where its ink stays under the step edge's ink and the edge's line clears its box
  (`markFits`); at h = 52 a viśva-5 step (13 px) holds the arrow and a Latin lord, and a Devanagari lord stands on it.
  Both marks of a column stand alike: inside where both fit, else both on the step. A step too low to hold its marks
  stands them on it: the lower of their ink and box 1.5 px clear above the step edge's ink (`markCentre`). This is the
  debilitated column under `vargas.vimshopaka.dignityMode = exaltMtOwnFull`, which scores viśva 0 (vargas §7.2: T1-04's
  "the step is ≥ 13 px because vishwa ≥ 5" holds only under the default mode), a viśva-5 column at h = 45 (nine
  strata), and a Devanagari lord on a viśva-5 step. So every mark the Matrix draws for a scored graha is drawn, and the
  drawn reason for a zero column stays (Updated, S9 fix round 1). (Updated, S9 fix round 2: marks were placed by their
  em boxes, so a Devanagari lord's ू touched the base's ink and the step edge's.) Under Increase Contrast the edge is
  2 px (§3a), which takes 0.25 px from each clearance to it; no mark's ink meets it at h = 52.
- An arrow the birth day decides while its sign holds (vargaView `arrowVaries`: D1 only, in the exaltation sign with
  the D1 dignity key listed, the Matrix's dotted arrow) is `--text-3` over a dotted 1 px rule 1 px under its ink,
  titled with the shared unknown-time title; its line is raised to keep the rule 1 px over the base's ink.
- Each mark is named in its cell's accessible name after the sign: `Jupiter in D2: Karka, lord Moon, exalted, viśva …`,
  an open arrow's `exalted (varies with birth time)`.
- **Row key**: the graha's abbreviation 600 12 px and its name 400 10 px `--text-3` under it, 8 px from the card
  body's left, centred on the stratum (the name only where it fits the 64 px key column). The name is the one the
  tables' graha cell writes (`grahaCellName`: `Guru`, not `Guru (Bṛhaspati)`, which is 73 px and never fitted, so
  Jupiter's row alone had no name; Updated, S9), tagged in its own script. The focus
  graha's key is `--accent` (bold already) and its row (label band and stratum) takes `--accent-wash-2` with a 2 px
  `--accent` edge at the body's left (the tables' selected-row edge: selection never rests on colour alone). A hovered
  graha's row (not the focus) and a hovered column take `--bg-hover`.
- **Score block** (R9, as amended R-P): the score `truncFixed(score, 2)` 600 12 px `--text-1`, its em box centred on
  the level line, at the score column's left. Beside it, 3 px on, `band k of N` 400 10 px `--text-3` where it fits the
  96 px; else it takes its own line after the word. The grade word (`gradeWords`: Not auspicious, Some good effects,
  Middling, Wholly favourable; the Santhanam names under `santhanam8`) 400 10 px `--text-3`, broken at its spaces
  where it is wider than the 96 px column. The lines stand under the score where they fit the row's zone; else over
  it; else the fewest over it that let the rest fit under. The zone is the label band's top to the base, widened into
  the gaps between rows to 1 px short of their middles (so two rows' blocks stay 1 px apart); the first row's top
  stays on its label band, and the last stratum's foot 4 px clear of the first node row. Where no placement fits
  (nine strata, 45 px, and a three-line block), a band on a line of its own is left to the row's name, the score's
  title and the spoken list (counted `bandsLeft`); with the bundled face every block is one line beside the score
  and one under it.
  Pitch: 14.5 px from the score to a 10 px line, 13.5 px between 10 px lines. N is the grading's band count
  (`GRADE_BANDS`: 4 under `bphs4`, 8 under `santhanam8`); k counts the grade's band lowest first. Every score text's
  title is `gradeBandsTitle(grading)`.
- **Unscored rows**: the abbreviation and name, then each column's sign abbreviation (the label rule, with its
  same-sign outline and varies mark as above) on a 16 px row, and `not scored` 400 10 px `--text-3` in the score
  column. Every sign of these rows is in the spoken list (§8), so one a narrow column leaves out under the label rule
  is still named. The row keys and glyph keys are in the label script and tagged with its language (`sa-Deva` under
  Devanagari), as the sign labels are (Updated, S9 fix round 2: they were untagged).

### 3a. Increase Contrast (I6)

Under `prefers-contrast: more` and the High contrast themes (`data-contrast="more"`) the tokens make `--chart-line`
the frame's ink and `--chart-frame` `--text-1`, so the band top and base would take the step edge's ink and the
skyline would no longer read as the one heavy line. As the prototype's contrast block does, the strata's band top,
base and leaders take `--line-control` and the step edge is 2 px (`vargas.css`, both blocks; the selector keeps the
`.view-vargas` scope). The e2e reads the computed strokes under both High contrast themes and the OS setting, and
shoots the card in each (Updated, S9 fix round 2: under contrast the furniture and the edge were one ink).

## 4. Unknown birth time before VA2 (R-K, R19)

From the engine's `indeterminate` keys only (D24: a lookup):

- A graha whose `vargas.vimshopaka.<scheme>.<P>` is listed: no level line; the score column reads `undetermined`
  400 10 px `--text-3` over a dotted 1 px `--text-3` rule (the varies mark in SVG), its title
  `UNDETERMINED_TITLE` (vargaView: "The birth time is unknown: this changes within the birth day, so no value is
  shown."; the varies mark's own title says a value is shown, and here none is). No score.
- The grade is decided per shown fact (rulings W8, W14, R-U: a value that does not vary is shown plain): where the
  engine lists the score but not its grade (`vargas.vimshopaka.<scheme>.<P>.grade`, vargaView `vimshopakaVaries`),
  the grade word and `band k of N` stand plain under `undetermined`, as the Viṃśopaka bala table writes that grade
  beside its open score; where it lists the grade too, neither is shown. The block (`undetermined`, the word's lines,
  the band) is centred on the stratum's middle at the 13.5 px pitch. T1-04 says "in place of its score, band and
  grade"; that predates W8, W14 and R-U, and its amendment is requested (§10) (Updated, S9 fix round 1: the
  reference date's unknown-time chart lists the score and not the grade for the Sun and Mercury in the Ṣoḍaśa- and
  Daśavarga, Mars and Mercury in the Saptavarga and Mars in the Ṣaḍvarga, and the strata hid grades the table
  states).
- A column is open (no step) where the engine lists its sign (vargaView `signVaries`: the sign-only key
  `vargas.<K>.<P>.sign`, or `vargas.<K>.<P>` from an engine that lists no sign-only key, and D1's `vargas.D1.<P>`),
  its dignity (`vargas.<K>.<P>.dignity`, the compound relation to the sign's lord that decides the viśva), or, under
  `horaSpecial` with a D2 method other than Parāśara's, its D2 part (`partVaries`). Under the UNVERIFIED horā rule the
  D2 viśva is the horā's (vargas §7.2). Under Parāśara's D2 the horā is the D2 sign (the Sun's horā drawn in Leo, the
  Moon's in Cancer; vargas.md, the D2 row), so a D2 sign that holds holds its horā and the part key opens nothing.
  Under Kāśīnātha's or Suprajārāma's D2 a part that changes can change the horā while the D2 sign holds (the horā
  turns at each sign's 15° point; these methods give some signs' two halves one D2 sign), so there the part key opens
  the column. The part key also lists a part that changes at a sign's boundary, where the horā holds, and the keys do
  not tell the two apart: the column is then left open though its viśva may hold (never shown where the day may
  change it). On 15 March 1980 Saturn crosses the Virgo–Leo boundary: under Suprajārāma's D2 both its halves are
  Gemini and the part key alone opens the D2; under Kāśīnātha's its D2 sign changes too. An engine key for the horā
  (or the D2 viśva) would close the first case; none is listed (Updated, S9 fix round 2: the part key opened the D2
  under Parāśara's method too, where it cannot change the viśva, and the unit test of the rule asserted nothing on
  its fixture). A part key alone opens nothing else: on 15 March 1980 at Chennai, time unknown, the engine lists
  `vargas.D2.Sa`, `vargas.D10.Sa` and `vargas.D24.Sa` with no `.sign` and no `.dignity` key (Saturn crosses into Leo
  and keeps its sign in those vargas), so those columns draw their known step, under the horā rule too.
  An open column draws a `--caution-wash` band over the stratum's full height with a dotted
  1 px `--caution` outline (R-K's conditional texture); `undetermined` in the band's title and the cell's name. Its
  sign label stays when the sign holds; a sign whose own key is listed is `--text-3` over a dotted `--text-3` rule,
  titled, as the Matrix marks it. Where the sign holds, its marks (§3) stay too, inside the band on their line: they
  are the sign's facts, not the viśva's (W8: varies is decided per shown fact). On 15 March 1980 the D30 columns that
  the dignity key alone opens keep their lords (Updated, S9 fix round 2: an open column dropped its marks, and with
  them a lord and an arrow that hold over the day). A sign the day decides has none.
- Every other column draws its known step, and a score whose key holds draws as known.
- The row name reads `Jupiter: undetermined over the birth day (the birth time is unknown)`, and where the grade holds
  it goes on as a known row's does: `Sun: undetermined over the birth day (the birth time is unknown), Middling,
  band 3 of 4 (10 to 15)` (the range as `gradeBandsTitle` words it); the cell name of a listed column reads
  `Jupiter in D9: Vṛṣabha, viśva undetermined over the birth day, weight 3`, with the sign's marks after the sign
  where it holds (`Mars in D30: Kumbha, lord Saturn, viśva undetermined over the birth day, weight 1`).
- The view's unknown-time note in the strata layout names these marks: "… In the strata, a score the birth time
  decides reads “undetermined”, and a varga whose viśva it decides is a dotted band."
- No noon score, no noon viśva of an open column, and no grade or band the engine lists is printed, drawn or spoken
  by the instrument, its spoken list or its inspector section. The host surfaces (the Matrix's score cell, the Grid's
  Viṃśopaka card, the Viṃśopaka bala table) keep the shared varies mark (W16) over the working moment's value, as
  `steps/vargas.mjs`, which this package may not change, holds them; the disagreement and the two ways out wait on
  the orchestrator's ruling (§9, §10).

## 5. Checks (INSTRUMENTS §1.9; fail closed)

- `Viṃśopaka` (`checkVimshopaka`): every scored graha's weights sum to 20, and all share one column order and set of
  weights (the strip is one partition). Label `weights 20`.
- `Points` (new, in `strata/layout.ts`): every scored graha's Σ points equals its score within 1e-9. Label
  `points sum to score`; withheld words `Jupiter's points sum to 9.875000, its score is 9.825000` (6 decimals,
  truncated, so a difference under 1e-3 still shows).
- A failed check replaces the drawing with `Withheld`; the Grid, the Matrix and the Viṃśopaka bala table are left as
  they are. The rule line: `Viṃśopaka = sum of weight × viśva / 20 · area = score · vargas sections 7.2–7.3` (the
  bundled faces have no Σ; the source in words, as the other cards cite theirs, since `§` reads as a developer string
  to the e2e), short form `Viṃśopaka = sum of weight × viśva / 20`, tags `[set <name>]`,
  `[grading <BPHS 7.26–27 | Santhanam>]`, and `[<varga> <method>]` for each varga of the set charted by a method other
  than Parāśara's. A tag's word and its name are joined by a no-break space (`[set Ṣoḍaśavarga]`), which also keeps
  them apart in the kit's inline-flex tag (§10).
- **Numerals.** The Numerals setting's digits are used for every figure the card states (`StrataData.figs`): the
  rule line, its tags and their titles, the checks' labels and words (the withheld card's too), the set control's
  titles (`Ṣoḍaśavarga, १६ vargas`), the header keys' titles, the cells' and rows' names and the spoken list, as the
  score, the band and the axis already were; a varga's key (`D9`, `D60`) stays as every surface writes it
  (Updated, S9 fix round 2: the rule line, its tags, the titles, the names and the spoken list ignored the setting,
  so `Jupiter: ९.८२` stood over `vargas sections 7.2–7.3`).
- The grading tag's title says what is the app's under the grading shown (`gradingTag`): under `bphs4` `Band edges 5,
  10 and 15 are an app convention (vargas section 7.3)`; under `santhanam8` `Bands of R. Santhanam’s own assignment
  (BPHS-S p. 101); boundary handling is an app convention (vargas section 7.3)`, since there the eight bands of 2.5
  points are Santhanam's numerical assignment (vargas §7.3: "The percentages given by me are numerical assignments")
  and only the edges' handling is the app's (Updated, S9 fix round 1: the `bphs4` title stood over the Santhanam tag).
- **Vocabulary.** The four Viṃśopaka groups of vargas (Ṣaḍ-, Sapta-, Daśa- and Ṣoḍaśavarga, vargas §7.1) are the
  varga **set** on screen: the card's control is named `Varga set`, its tag `[set Ṣoḍaśavarga]`, and the Viṃśopaka bala
  table's control and words say the same. The view bar's `Scheme Parāśara ⌄` names the varga calculation methods
  (U8; `steps/vargas.mjs` holds its wording), and "group" names the table's aṃśa group (Pārijāta, Uttama, …), so
  neither word is used for the set (Updated, S9 fix round 1: the card read `[scheme Ṣoḍaśavarga]` beside the view
  bar's `Scheme Parāśara`, two meanings of one word on one screen). The specs keep "scheme" (vargas §7.1).

## 6. Motion

- The set control in the title row (`Ṣaḍ · Sapta · Daśa · Ṣoḍaśa`, each with its full name in `title`) changes the
  set with a MORPH over `--dur-morph` (`layerTween`): the two column orders are matched along their longest common
  subsequence; a matched column keeps its identity and changes width, an unmatched one leaves (shrinks to 0 and fades)
  or enters (grows from 0); all move on one eased progress, so the strip stays a partition at every frame
  (Σ widths = S) and each step height interpolates (an entering column from its target height). The level line
  moves with the drawn skyline's mean height (the lerped score where a column is open); a score open at one end has
  no line between the ends (none is drawn from or toward a value never shown). Labels, the score block and the
  annotations are not drawn in the frames; they snap at the end, with the cold layout. The row keys, names, axis
  labels and the rows' washes stay. A leaving column shrinks to 0 but does not fade: the kit's marks have no opacity
  (an IK request, §10). Under reduced motion (`--dur-morph` 0) the change commits at once.
- The end: the tween's last step settles the motion layer (`MotionLayer.settle`) and commits the set reached as the
  card's own React state, so one render both draws the reached set's cold scene and empties the motion layer (the two
  are updates of one priority from the one frame); that render's layout effect then writes the set to the tab's bus,
  before the frame is painted. The reached set stands for the bus record it was reached over, so the bus's next
  record (that write, or any other) supersedes it. A bus write is an update of another priority (`useSyncExternalStore`), so written from
  the frame itself it drew the new scene under the hidden layers in a render of its own, and the screen kept the last
  in-between frame until a later task settled it (Updated, S9 fix round 1).
- A set written to the bus by anything but the MORPH (the Viṃśopaka bala table's control, §7) while a MORPH runs
  cancels it: the motion layer settles with nothing committed and the strata show the bus's set at once.
- The column wash on hover and the focus row's wash are state, drawn at once (no tween); nothing animates at rest.

## 7. Keys, linking and persistence

- One Tab stop in the drawing (roving `tabindex` on its cells). ← → move the column, ↑ ↓ the scored graha; Home / End
  the row's ends; Enter opens the cell's varga enlarged (the Grid's dialog, R13); Space selects. Moving the cursor
  makes the row's graha the tab's focus object (`ChartTab.selection`), so the inspector follows.
- Cell hit areas (I6): a column 24 px or wider owns its full column over the label band and the stratum (its width
  less what a narrow neighbour's tab takes); a narrower column owns a 24 px-wide tab over half the row, the halves
  alternating along a run of narrow columns, so no two cells overlap, each cell is at least 24 × 24 px, and adjacent
  narrow columns never share a 24 px circle.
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

- The drawing: `role="group"`, accessible name `Varga Strata, <set>` (the kit's `SceneSvg`), and
  `aria-roledescription="viṃśopaka strata"` once the kit carries it (IK request, §10; the strata pass it then and the
  e2e step asserts it).
- Cell name `Jupiter in D9: Vṛṣabha, viśva 5 of 20, weight 3, 0.750 points` (the sign in the label mode; points
  `truncFixed` 3); row name `Jupiter: 9.82, Some good effects, band 2 of 4 (5 to under 10)` (score `truncFixed` 2, the
  band range as `gradeBandsTitle` words it). Under an unknown time the row name is §4's.
- The spoken list (= Copy as text): the drawing name, one row name per scored graha, one line per unscored graha with
  every sign it holds in the set, and the checks line. An unscored line reads
  `Rāhu, not scored in the Ṣoḍaśavarga: D1 Mīna, D2 Karka, …` (signs in the label mode); a sign that is D1's sign
  carries ` (same sign as D1)`, a sign that varies over the birth day ` (sign varies with birth time)`, and one whose
  sameness with D1 the day decides (the dotted ring) ` (whether it is the D1 sign varies with birth time)` in place
  of the first, the notes of one sign joined by `; `. So the same-sign outline and the varies marks of §3 are spoken
  as well as drawn, also for a sign the label rule leaves out of a narrow column (Updated, S9 fix round 1: the line
  read `Rāhu: not scored in the Ṣoḍaśavarga`, with no sign).

## 9. Not in this package

- VA1 (the dotted label underline and the `D60 Sg → Cp at +3:12` titles) and VA2 (the day's range: steps at the
  lowest viśva, the caution band to the highest, two level lines, `lo–hi`, `bands a–b of N`) are 2A-4 layers.
- The Matrix's score cell keeps its numeral; its grade lines wait on a height for the 40 px row that
  `steps/vargas.mjs`'s unchanged fit checks allow.
- The host surfaces under an unknown time (open: needs an orchestrator ruling, §10). The Matrix's score cell and the
  Viṃśopaka bala table print the noon score with the W16 varies mark (`9.82` dotted, title "varies with birth
  time"), while the strata print `undetermined` (§4, R-K). Two readings of the same quantity on one screen disagree.
  Either (a) INSTRUMENTS-PORT §6.1 is amended to keep W16's varies mark on the host surfaces until VA2 draws the
  day's range, and this section records the disagreement as accepted; or (b) the targeted change to
  `steps/vargas.mjs` that its unknown-time assertions need (they read the varies-marked numeral) is allowed, and the
  host surfaces print `undetermined` with the grade plain where `.grade` is not listed, as the strata do. Under (b):
  the table's score cell and the Matrix's score cell (104 px; 64 px zoomed out, too narrow for `undetermined`, so it
  needs the zoomed width or a shorter word) read `undetermined` with `UNDETERMINED_TITLE`; the Grid's Viṃśopaka card
  (its 34 px score column) lets `undetermined` span the bar column; Strength's Viṃśopaka panel (S16's file), which
  shows the same quantity, follows, or the disagreement moves there; and `steps/vargas.mjs` changes only its
  unknown-time assertions (about lines 3110–3136 and 3540–3566, which read the dotted numeral). This package does
  neither until the ruling: §6.1 holds `steps/vargas.mjs`'s assertions unchanged, and no ruling (W-series or
  R-series) covers the host surfaces.

## 10. Requests

- **S1** (`components/Inspector.tsx`): render `inspectorSections({ chart, tabId, section, selection, period })` under
  the body. The Viṃśopaka table section (`strata.vimshopaka`, R9) is registered and waits on it; once it renders, the
  e2e step's check that the section shows the strata's set and the focus graha's contributions passes (it fails now,
  and stays strict).
- **S1** (`components/Inspector.tsx`): under an unknown time the Birth block prints the working moment's degrees
  (the Lagna lord row's `Le 6°35′`, and `Mo 22°25′`), so the R-K scan of `aside.inspector` fails in the strata step
  (§4). The check stays strict.
- **S2** (`shell/keymap.ts`): rows `vargas.strata` (`shift+s`, scope `vargas`, "Strata", handler `element`) and the
  `instrument` scope rows for the strata's element keys (arrows, Home / End, Enter, Space), so the shortcuts sheet
  lists them.
- **IK** (`instruments/ui/MeasuredMount.tsx`, `kit/scene.ts` `SceneSvg`): an optional `roleDescription` prop written
  as `aria-roledescription` on the drawing's `<svg>`.
- **IK** (`instruments/kit/scene.ts`, `kit/motion.ts`): an opacity on a `MotionFrame` mark, so a MORPH's leaving column
  can fade as T1-04 asks (§6).
- **IK** (`styles/instruments.css`, `ui/InstrumentCard.tsx`, `ui/RuleLine.tsx`): `.inst-t` and `.inst-tag` are
  `inline-flex`, so each `Txt` run is a flex item and the space at its edge is dropped: the set tag read
  "[setṢoḍaśavarga]" (and the old title read "Viṃśopakastrata"; "Varga Strata" is one run, so the title is whole
  now). The strata join each tag's word and name by a no-break space (§5), which is one run; any other card's tag with
  a space between runs still loses it. Wrap the runs in one inline span, or lay these out inline.
- **IK** (`instruments/kit/checks.ts`, `checkVimshopaka`): its label `weights 20` reads as two words that do not
  say the check; `weights sum to 20`, as the Points check's `points sum to score`.
- **IK** (`test/e2e/lib/instruments.mjs`, `idle()`): its two `card.screenshot()` calls use Playwright's default
  `caret: 'hide'`, which sets and removes a `style` on every `<input>` in the page; with the Vargas view's
  Segmented controls on screen that is 16 attribute mutations, and the idle check fails on its own screenshots. Pass
  `caret: 'initial'`, or leave those mutations out of the count.
- **IK** (`instruments/ui/MeasuredMount.tsx`, `settle`): `settle(commit)` promises the commit and the re-settle land in
  one render, but a commit that writes an external store (the kit bus, `useSyncExternalStore`) renders in a sync
  lane while the re-settle's `useReducer` dispatch from the rAF renders in the default lane, so a frame can show the
  new state without the re-settled scene. The strata now commit card state (§6), which batches; the kit should wrap
  `commit(); resettle()` in `flushSync` (or document that a commit must not write an external store).
- **IK** (`test/e2e/lib/instruments.mjs`, `frameStrip`): the check "the last frame's pixels are the cold render's"
  compares two `card.screenshot()` captures byte for byte, and two captures of one unchanged DOM differ in this
  harness: in the fix-round diagnostic (§11) captures 500 ms apart of a byte-identical serialisation differed by 1 to
  55 levels along horizontal strokes, and the reduced-motion strip, which draws no motion frame at all, failed the
  check too. The same check fails now and then for the Kakṣyā Field and the Kāraka instrument (§11). Compare the
  serialisations and a re-capture, or capture after a forced full raster, or allow the antialiasing levels a stroke
  takes; as it stands it fails on raster noise, not on a frame left on screen.
- **Orchestrator** (INSTRUMENTS-PORT §6.1, `steps/vargas.mjs`): the ruling of §9 on the host surfaces' unknown-time
  score.
- **Orchestrator** (INSTRUMENTS-PORT §6.1 and S16): under (b), Strength's Viṃśopaka panel follows the host surfaces.
- **Engine** (`src/engine/vargas.ts` unknown-time keys; low priority): under `horaSpecial` with a D2 method other than
  Parāśara's, a key for the horā (`vargas.D2.<P>.hora`) or for the D2 viśva, so a part that changes only at a sign's
  boundary leaves the D2 column drawn (§4).
- **Orchestrator** (T1-04 amendments, recorded here first): the same-sign outline in `--line-strong` (§3); the grade
  word and band printed plain under `undetermined` where the grade is fixed (§4); dignity marks standing on too-low
  steps under exaltMtOwnFull (§3); the `[set …]` tag and the word "set" (§5); S measured at the bodies the gate
  shows, 1057 and 897, and the least width 929 (§1); the lord and the arrow side by side in the D2 and D30, by their
  ink (§3); a leader only for a key packed off its column, a slant (§2); the Devanagari signs and marks a column cannot
  hold left to the cell's name, counted (§3); an open column keeping its sign's marks, and the horā rule opening the D2
  only under a D2 method other than Parāśara's (§4); Increase Contrast's strokes (§3a); T-LINK with the Viṃśopaka bala
  table in place of the Matrix's column hover, the Matrix not being on screen with the strata (§7).

## 11. Acceptance evidence (copied from `$EV`, which is not durable)

**S09-A1.** Source: `$EV/inst-close-result.json`, the critic's finding as recorded:

> **P2-4 — 04's Matrix view is never loaded by the gate (0 loads), although the page changed its Viṃśopaka cell.**
> The kit request for a waiver for a gate mode with no instrument card (PAGE_COPY) is not in §9.2.

and `INSTRUMENTS-PORT.md` §9.2 (T1-04 row): "(2) Its Matrix gate mode was loaded 0 times (critic P2-4)". The port
answers it with tests named `S09-A1`:

- `steps/vargas.mjs` loads the Matrix with its own checks (unchanged), and `steps/instruments/strata.mjs`, step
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
