# IN-kakshya: T1-05 Kakṣyā Field as built (S10)

Status: written by Wave 2A package S10 (phase 2A-2, `docs/plan/INSTRUMENTS-PORT.md` §6.2) before the code it
describes. It is the display-spec delta of the Kakṣyā Field for INT to fold into `docs/plan/DESIGN.md` and
`docs/spec/display.md` §8.4 (2B). It builds INSTRUMENTS.md T1-05 as amended by R6, R7, R-I, R-K, R-O, R-P, R-Q and
R-R; where this file says more, it records a decision the spec left open. Phase 2A-2 builds the field, Graha ⇄ Field,
the loupe and the Śodhana counts from `trikona` / `ekadhipatya`. Not built here (§12): the transit pins and the loupe's
transit default (GO4, 2A-3), the Stamp (AV3), the Śodhana branches (AV2), the next-entry chip (AV1), the citation
(AV4), the AV6 layers and the SAV day ranges (AV5), all 2A-4. The engine's per-contributor keys
(`ashtakavarga.prastara.<C>`) are already listed, and the field reads them (§9).

| What | File |
|---|---|
| Geometry: the scale, radii, ring bands at a MORPH's progress, Field's legibility, the loupe's radii and M | `src/renderer/src/instruments/kakshya/geometry.ts` |
| Data and words: slots, checks, the layout's input (`kxInput`), spoken lines, cell names | `src/renderer/src/instruments/kakshya/model.ts` |
| Pure layout: the base and state scenes, the MORPH frames, the caption layout | `src/renderer/src/instruments/kakshya/layout.ts` |
| The card: InstrumentCard, MeasuredMount, keys, hover, selection, the bus, Withheld, MORPH | `src/renderer/src/instruments/kakshya/Kakshya.tsx` |
| The host: placement, the shared hover, the companion links | `src/renderer/src/views/Ashtakavarga.tsx`, `components/AvGrid.tsx` |
| Styles (scoped `.view-ashtakavarga`) | `src/renderer/src/styles/views/ashtakavarga.css` |
| Unit tests | `test/ui/instruments/kakshya.test.ts` |
| e2e | `test/e2e/steps/instruments/kakshya.mjs`, `kakshya.motion.mjs`; host `test/e2e/steps/ashtakavarga.mjs` |

## 1. Placement (R-O)

- The view's two columns become one CSS grid (`.av-cols`): `minmax(0, 1fr) max-content`, 8 px apart. The field card
  stands at row 1, column 1; the tables column (Aṣṭakavarga grid, Prastāra, Piṇḍa, in that order, at their shipped
  widths) at column 2 over rows 1 and 2; the Chart form card at row 2, column 1, under the field card. The grid's
  panel is 576 px at 1440 and 516 at 1280 (shipped), so the card is 1100 − 8 − 576 = **516 px** and 940 − 8 − 516 =
  **416 px**, and the field (the body's width: the card less its 16 px padding each side, read from the kit card's
  style; its 1 px line is a shadow, outside the layout) is **F = 484** and **F = 384** (S10-A1). The view's width is
  the workspace's less its scroll bar: with overlay scroll bars (macOS with a trackpad) none, with a classic bar (a
  mouse, and the e2e's window) 11 px, so there the card is 505 and 405 px and F = 473 and 373 (the plan's S10-A1
  figures 482/382 are neither: request to the orchestrator, §12).
- The card's `data-min-w` (the kit's least width, which T-TRAD holds) is **405**, the narrowest card the view lays
  out (1280 beside a classic bar). Round 2 declared 416, the overlay-bar width, and the card stood 11 px under it with
  no check to say so; the e2e now holds the card at or above `data-min-w` at both sizes, and at 405 exactly at 1280
  beside the classic bar.
- **The card's height is its field's.** The body is as tall as the field needs (`fitHeight`: the rim's foot,
  ⌈cy + F/2⌉, of the geometry laid out in a body of the same width and ample height, `FIT_PROBE_H` = 4096, which gives
  the same F and centre, since F never takes more than the width allows); the card is that and its chrome (the title
  row, the rule line, the padding), read from the card itself, so a theme or a font that moves the chrome moves the
  card with it. The width is the grid's first track in place, or the row's when the card is opened. No band stands
  empty under the field (round 1 found a fixed 683 px card leaving about 118 px at 1440 and 190 at 1280), and the Chart
  form's title stands above the fold at 1280 × 800 and 1440 × 900 (T-TRAD, §10). The card's height is read again when
  the grid's track, the card's padding or its chrome change (a ResizeObserver on the grid and the card). Collapsed, the
  card is its title row.
- The Piṇḍa card takes the tables column's width and gives it none (`contain: inline-size`). Its table's percentage
  columns make the table's max-content enormous (the browser sizes a table to honour its percentages: a million px
  here), which, in a `max-content` track, took the whole row from the field card and crashed the compositor on a
  bitmap that wide. The grid and the Prastāra set the column's width.
- The view's lead title (`Aṣṭakavarga अष्टकवर्ग` and its fact line) keeps its typography and its y; it now heads the
  tables column, since the field card holds the canvas row's start.
- **Field in place or opened.** Field is drawn in place only where its transit pins (2A-3), at their longitudes on a
  14·k ring, keep at least half their designed size: the prototype's measure `fieldScale(k) ≥ PIN_LEGIBLE = 0.5`
  (`pinScale` on a 14·k band with the 1.5 px Field stroke). This is the spec's rule, computed now so the switch does
  not change when GO4 adds the pins: at F = 484 (k = 0.797) it is 0.84 and Field holds at 1440 (0.80 at F = 473); at
  F = 384 (k = 0.609) it is 0.44 (0.38 at F = 373), so at 1280 `G` opens Field as the opened card. The opened card spans the grid's row 1
  (`grid-column: 1 / -1`), as tall as its F = 600 field needs (its captions in the corners beside the field); the tables column
  and the Chart form follow in row 2 at their shipped widths (the workspace scrolls). The first column's width does
  not change when the card opens (the tables keep their place in the track), and `G` or `Esc` closes it.
- The mode (`graha` or `field`) is the instrument's per-tab `mode` on the bus (R-Q), with the cursor's sign as `x` and
  the Śodhana step as `segment`; the opened card is that mode where Field does not hold in place. The tab is the
  view's `idPrefix` prop (TabContent's, `tabIdOf`); Strength's Aṣṭakavarga section passes it once S16 does (§12).
  Without it the field keeps its state itself, and loses it when the Strength view's segment unmounts the section
  (Ṣaḍbala and back); the e2e checks the state across that switch, and fails until S16 passes the prop.

## 2. Geometry (F1, centre at the body's centre column; radii × k, text unscaled)

- k = `scaleOf(F, rO, need)` = min(F/600, (rO − max(BAND_MIN, need))/266), with rO = signOut = F/2 − 0.5 (the rim's
  1 px stroke stays inside the field), BAND_MIN = 34·520/600 = 29.47 px and `need` the sign band's text depth (below).
  Radii: sign band `signIn`–`signOut`, signIn = min(270k, max(266k, rO − max(30, need))); SAV track 232k–266k; Field
  rings 130k–228k (seven of 14k, outer to inner Sa Ju Ma Su Ve Me Mo); Graha ring 150k–228k; hub 0–126k.
- The sign band: abbreviation (500 10 px; the Lagna's, or under an unknown time the working Lagna's, 600 `--lagna`,
  §9) over the numeral (600 10 px), baselines 13.5 px
  apart. At each sign's mid-angle the pair's two upright em boxes (1.211 × 10 px) are moved along the radius
  (`shift[s]`) until their nearest and farthest points from the centre, corners and curvature included, are centred
  on the band's mid radius; `need` is the deepest such extent with 0.75 px clear each side. The band's mid radius
  depends on `need`, so `bandGeom` runs four rounds (it settles well under 0.01 px). It is computed once from the SAV
  numerals' widths, so the band never moves when the numerals change (Śodhana's are no wider).
- Slot k (0…7) of sign s spans λ ∈ [30s + 3.75k, 30s + 3.75(k + 1)); its lord is `KAKSHYA_ORDER[k]`. A mark is one
  radial piece at the slot's mid-angle from r_in + min(3k, w/4) to r_out − min(3k, w/4) (w the ring's width): 2 px in
  Graha, 1.5 px in Field, `--text-1`. Each ring's marks are one path (`.kx-rk`, per-vertex frame values: every vertex
  stands for its slot's mid λ) carrying `data-g` and `data-slots`, 96 characters `0`/`1` sign by sign in kakṣyā
  order (T-EQ reads them against the prastāra). Under `display.av.pointGlyph = 'rekha-bindu'` an empty slot is a
  2 px `--text-3` dot at the ring's mid radius (`.kx-dot`).
- Slot boundaries: 4 px ticks (`.kx-tk`, 1 px `--line-strong`) at the two rims of the drawn rings only (inward from
  the outermost band's outer edge, outward from the innermost band's inner edge), one path each (`data-ticks` `out`
  and `in`, every vertex at its boundary λ). The spec's `--line-faint` ticks at every ring edge were the prototype's
  finding: at 1× they vanish against the edges and crowd the 14k bands, so the rims carry them. Ring edges: 1 px
  circles (the kit's `.inst-fu`). Sign spokes: 1 px `--chart-frame` from the field's
  inner rim (130k in Field, 150k in Graha) to the rim, broken 3 px clear of text. The spec's 130k for every spoke is
  kept in Field; in Graha the spokes start at the ring (150k): a spoke through the empty band 130k–150k would be a
  stub with nothing to part.
- SAV track: per sign a 0–56 lane (`.kx-lane`, an 8 px quad outlined 1 px `--line-strong`) at the mid-angle from 232k,
  34k long, and the bar (`.kx-bar`, 8 px, `--chart-frame` fill) 34k·SAV/56 long; the mean circle (`.kx-mean`, dash 2/2
  `--chart-line`) at 232k + 34k·(Σ/12)/56; with `display.av.savBands` the 25 and 31 circles (`.kx-band`, 1 px
  `--line-strong`: `--line-faint` does not read over the lanes).
- Lagna: one 1.5 px `--lagna` radial from 126k to the rim (`.kx-lg`), broken 3 px clear of text and 1 px clear of the
  ink of every mark and bar beside it (separation r·sin Δθ less the stroke's half width), pieces under 6 px left out.
- Orientation and direction follow `display.wheel` and the chart style (`resolveDirection`), as every F1 instrument.

## 3. Graha ⇄ Field (MORPH)

`G` toggles. In place the change is a MORPH (`--dur-morph`, kit `layerTween`): every ring's radii interpolate along r
only (the focus ring 150k–228k ⇄ its Field band; outer rings collapse onto 228k, inner ones onto 150k), the marks'
width 2 ⇄ 1.5 px, angles constant; each frame is the state layout at progress p (dynamic layer replaced), and the
last frame is the cold render. A frame's texts are the mode its progress is nearer: Graha's under p = 0.5, Field's
from it (the captions, the readout, the loupe's lords and `loupe × M`). Each frame carries its own texts and hides
the committed scene's (kit `MotionFrame.texts`, `hideTexts`), so the 100 % frame is the landing itself, its caption
and its loupe included (round 1's strip showed Field's caption over the Graha ring at 100 % and the loupe one tick
later). The loupe's fan follows the same half way where Field cannot hold it (§4): it stands down with its lords and
`loupe × M` at p = 0.5 on the way to Field and returns with them there on the way back, and no frame draws lords
without their fan or a fan without its lords. Opening or closing the card changes the box, so it is a discrete
commit. Reduced motion: discrete.

The focus ring (Graha) is the selected graha when it is one of the seven, else Sūrya. A focus change swaps the ring at
once: the spec's marks cross-fade needs a mark opacity the kit's motion frame does not carry (request to IK, §12).

## 4. The loupe (hub)

- The sign: the hovered sign, else the one a table hover links, else the cursor's (keys), else the Lagna's when the
  birth time is known, else Meṣa.
- The fan: angle θ_L(λ) = θ(mid) + M·σ·(λ − mid), σ +1 clockwise, −1 anticlockwise, mid = 30s + 15, centred on the
  field's centre; its 8 slot lords (500 10 px, the Lagna's 600 `--lagna`) on one radius `lab` (below); marks
  between `markIn` and `markOut` (Graha one band; Field seven sub-bands), framed 1 px `--chart-frame`.
- M: the smallest integer from 3 (at most 6) at which 2·lab·sin(M·3.75°/2) ≥ hypot((w₁ + w₂)/2 + 1, h + 1) for every
  two neighbouring lords, w the lords' measured advances at either weight (500 and the 600 a lane takes) and h the em
  height 12.11 px: the audit's boxes, stricter than ink, so the lords never overlap by the overlap audit. Measured
  with the app's Inter and Noto Sans Devanagari, recorded per script by the unit test.
- Radii (`loupeRadii`; at F = 600 the spec's 44, 48, 92, 106, 117): `reach` = the farthest corner of a lord's em box
  from its anchor, hypot(w/2, 12.11/2), + 1.5 px; `in` = max(44k, the readout's need); markIn = max(48k, in + 0.867·4);
  the mark band's depth is 16 px (`LOUPE_BAND`) in Graha and 7 × 4.5 px (`LOUPE_SUB`) where Field holds in place;
  `out` = max(117k, markIn + depth + max(11, reach) + reach), never past 126k − 2 (the hub); `lab` = out − max(11,
  reach); markOut = max(92k, markIn + depth), never past lab − reach. So at small F the rim moves out into the hub's
  free room before the band gives way (round 1 fixed markOut at 92k and `lab` at 117k − 11, which left a 1.9 px band at
  F = 373 and no fan at 1280). The fan is drawn where markOut − markIn ≥ 16 px and every pair of lords clears at M;
  in Field (from p = 0.5, §3) only where each sub-band is ≥ 4.5 px. Unit test, Latin labels: the fan stands at F =
  373, 384, 473, 484 and 600, and in Field in place at 473 and 484; its readout corners inside the drawn inner arc
  (`inst-fr`) by 0.5 px, its lords between the band's outer arc and the rim by 0.5 px (radii read from the drawing,
  not from `loupeRadii`). Under Devanagari labels the unit test's text widths (`testTextWidth`, wider than the app's
  Noto Sans Devanagari for the short forms) record the fan at F = 600 and 484 and none at 384 (band 10.94 px), and
  there it holds the readout inside the hub; with the app's fonts the e2e reads the fan at F = 473 (M = 4) and 373
  (M = 5), with the frame caption's sign in the label script (§13).
- Readout at the centre, each run its own text (different weights, all 10 px), a word space apart, in two lines
  `Ar SAV 29` (sign 600, `SAV` 400, numeral 600) over `Ju BAV 6` (graha 600, `BAV` 400, numeral 600; `raw` in place of
  `BAV` while the sign band shows a reduced row, §5), centred ±6.56 px
  (13.11 px apart: the em box and 1 px). Where four lines need at least 0.5 px less radius than two (Devanagari
  labels: `मेष`, `SAV 29`, `गुरु`, `BAV 6`, centred ±6.56 and ±19.67 px), it takes four. The spec's `Ar · SAV 29`
  drops its `·`: the two runs already stand a word space apart, and the `·` cost the radius the fan needed at 1280
  (§13). The BAV line is always the ring's raw BAV, the strokes of the ring beside it (its title `Jupiter’s raw BAV in
  Aries, the strokes of its ring: 6 points`), in every Śodhana step: a reduced row is not the bhinnāṣṭakavarga, and
  the sign band's numerals name the step (§5). Under trikoṇa and ekādhipatya the line's word is `raw` (`Su raw 4`
  beside the band's reduced `2`), titled `…, before the reductions the sign band shows`; round 2's `Su BAV 4` did not
  say which of the two values it was. The BAV line reserves the wider of `BAV` and `raw`, so no step moves the readout. The ring: the focus graha's in Graha; in Field the hovered ring (the
  field's, or a table row's), else the keyboard's ring, which goes back to the focus graha when the focus changes.
- `loupe × M` is a top-left caption row under the ring's (`loupe ×` 400, M 600, titled `The loupe at the centre: the
  sign magnified M times`), drawn while the fan is (§6), so it never takes the hub's radius.
- Under an unknown birth time a value the engine lists (`ashtakavarga.sav.<s>`, `ashtakavarga.bav.<P>.<s>`) has no
  figure, and the readout says so in words (INSTRUMENTS §1.1 item 8, T1-05 States, R-U): three lines, `Ar SAV`, then
  `undetermined` in the shared Varies mark (the word, 400 `--text-2`, over its dotted rule, W16), then `Ju BAV` (each
  with its figure where the engine does not list it). The word stands in the middle line, where it costs the least
  radius (its corners at ±6.06 px from the centre line, not ±19.2); it is titled with what it stands for (`SAV in
  Cancer and Jupiter’s raw BAV in Cancer, the strokes of its ring: undetermined.` and the shared undetermined
  title). Round 2 drew a word-less rule of each figure's width (`RO_WIDE`), which read as an ellipsis (`Ar SAV ⋯⋯`).
  The word is wider than a figure, so the readout's arc moves out: with the unit test's text widths (wider than
  Inter for this word) to r = 37.51 px, which leaves the fan's band 10.0 px at F = 373 and 12.6 at 384, under the
  16 px it needs, so the fan stands down there by the rule above (the readout alone in the hub, no lords, no `loupe ×`);
  at F = 473 and 484 it stands with its seven sub-bands. With the app's fonts the e2e records where it stands at 1280
  (§13). The wording is the spec's; the fan's rule is unchanged; a smaller hub word would need a ruling.

## 5. Śodhana counts (2A-2)

A stepper in the title row, after the Graha | Field switch: the app's small button (`.btn.small`, pressed `.btn.on`:
the accent wash and border), so it reads as a control of its own and not as the switch's label (the grid's own
`Śodhana` is a label span before its segmented control; round 2 drew the field's as an unboxed word in the same place).
Its label is the word `Śodhana` in every step, so its width never moves; the step is in `aria-pressed`, `data-step`
(`rest`, `bav`, `trikona`, `ekadhipatya`), its title (`Śodhana, step 2 of 3: after trikoṇa (D next; ⇧D back)`) and
the field's top-right caption (`numeral, bar = Su · after trikoṇa`). Round 2 wrote the step in the label (`Śodhana ·
after ekādhipatya`), which at 1280 (a 405 px card, about 14 px to spare in the title row at rest) pushed Copy as text
and Collapse out of the card and cut the switch. The prototype's `0/2` count is left out for the same room. `D` goes
rest → raw BAV → after trikoṇa → after ekādhipatya → rest, `⇧D` back. While stepped, the sign band's numerals and the bars show the focus graha's BAV
row of that step (`bav`, `trikona`, `ekadhipatya`: the engine's), the lanes are 0–8, the mean circle goes, and the
top-right caption names the step. A numeral that the step changed is `.kx-chg` (600); one it left is `.kx-same` (400
`--text-3`), its title saying so (`Aries: Jupiter’s BAV after the trine reduction, 4, unchanged`; a changed one ends
`was 6`; the raw step's `Aries: Jupiter’s raw BAV, 6`). The words name each step as the tradition does: the raw
row is the bhinnāṣṭakavarga (`raw BAV`), the reduced rows are that BAV after the trine (trikoṇa) and the same-lord
(ekādhipatya) reductions, never `BAV` alone (round 1 titled a reduced numeral `Sun’s BAV raw BAV` and the readout
`Su BAV 2` for a reduced value). The spoken list says each sign's step numeral, then the ring's raw cell, marked
`raw` under a reduction: `Aries: Sun’s BAV after the trine reduction, 1, was 5; raw, Sun’s BAV in Aries: 5 points;
slots with a point: …`.

**One Śodhana with the grid's.** The grid's `Śodhana` control (Raw, Trikoṇa, Ekādhipatya) and the field's stepper are
one state, the tab's `segment` (R-Q): the grid shows the step's table (Raw for rest and for raw BAV), and a choice in
the grid sets the step (Trikoṇa and Ekādhipatya theirs; Raw keeps raw BAV where the field shows it, else rest). Round
1 kept them apart, so the grid could show trikoṇa beside a raw field.

**Under an unknown birth time** Śodhana is offered as the grid offers it: each step's numeral is undetermined by its
own engine key (`ashtakavarga.<table>.<P>.<s>`; the engine leaves some trikoṇa and ekādhipatya cells unlisted, so they stand), drawn
as the Varies rule, and its `was` is said only where the step before is determined (§9). Not offered under F = 320
(`HUB_F`, a field too small for the hub's lanes): a note `no Śodhana` then stands in its place, its title `The field
is under the 320 px Śodhana needs.` No card size the view lays out is that small; the opened card always offers it.
The Stamp is not in 2A-2.

## 6. Captions (the body's corners)

TL: `Sky · Meṣa top` (`circleCaption`; under Devanagari labels the sign is the label script's, `Sky · मेष top`, tagged
`sa-Deva`, and under Lagna left `Sky · <Lagna> east`, as the wheel's own caption names its frame); then Graha `BAV of
Su · 48 points`, Field `outer to inner:` and the seven abbreviations (the focus 600); then, while the loupe's fan is
drawn, `loupe × M` (§4). TR: `stroke = a point from the slot’s lord` (`rekha-bindu`: `stroke = a point from the
slot’s lord, dot = none`; round 2 dropped `from the slot’s lord` there, the words that give the key its meaning); `numeral, bar = SAV` (Śodhana: `numeral, bar = Su · after trikoṇa`); a mean swatch, `mean 28.0`
(`truncFixed(Σ/12, 1)`, R-I), a lane swatch and `lane = 56` (Śodhana: the lane swatch and `lane = 8`); with the bands
on, a band swatch and `SAV 25 and 31`; where any contributor's slots are open, a dotted swatch and `may hold a point`;
where some numeral of the step is undetermined (§9), the Varies rule's swatch and `undetermined`, titled with the
shared undetermined title. The rows reserve the widest of every state (any focus, step and M), so the field never
moves with the state. Each line's runs are separate texts a
word space apart (a swatch 3 px before its words); the word space is measured as `0 0` less `00`, since a space
measured alone reads 0 (the kit's SVG probe drops a space at a line's ends; round 2 drew `Sky ·Meṣatop`). An IAST run (`Meṣa`, `trikoṇa`, `ekādhipatya`) is its own text
tagged `sa-Latn`, a Devanagari one `sa-Deva`. A right row moves down a line while it would meet a left row on the same
line (16 px between them). F is the largest field ≤ min(600, W, H) whose rim clears every caption row's box by 4 px;
the drawing then stands as high as the rows allow, 10 px from the rim where the body has room, its slack below.

## 7. Checks (fail closed)

`SAV sum 337` (`checkSav`, the engine's `expectedTotals.sav`; 335 under `bphsLiteralText`), `BAV
48/49/39/54/56/52/39` (`checkBav`, labelled as T1-05 writes it, with the totals of the variant in force: Ju 54 under
`bphsLiteralText`; spoken `BAV totals 48, 49, 39, 54, 56, 52 and 39: holds`; the kit's label `7 BAV totals` hid them),
`7 × 96 kakṣyā` (`checkKakshya`: 96 slots a ring, marks = the BAV row's total; spoken `7 rings of 96 slots`).
`invariantsOk = false` withholds too (`engine checks`: `the engine reports that its own BAV and SAV checks failed`).
A failure withholds the drawing: `Instrument withheld: … The table beside is the engine's output.`

**The rule line** (the kit's `RuleLine`): `Rule · <what> · <source>`, the tags, the checks. Its `what` is `Kakṣyā 8 ×
3°45′ in the order Sa Ju Ma Su Ve Me Mo As · ring = whose BAV · stroke = a point from the slot’s lord`, short form
`Kakṣyā 8 × 3°45′ · stroke = a point`; the kit's ladder drops the source, then takes the short form. The tags are the
Settings catalogue's words, never a setting's code (ruling 14; round 2 printed `BAV bphs` and `glyph digit`): `BAV
BPHS` (`BAV Varāhamihira`, `BAV BPHS literal text`), titled `Setting in force. Bhinnāṣṭakavarga tables: BPHS.`, and
`empty = blank` (`rekha-bindu`: `empty = dot`, the prototype's words), titled with the setting (`Prastāra marks: The
digit 1.`) and what the field draws in an empty slot. The titles carry no spec section: the host's developer-string
check rejects `§` in any visible text or title. The Aṣṭakavarga view's `Tables` label reads the same lookup (`settingWords`).
The line keeps the short statement before anything else (round 2 showed `Rule` alone at 1440 and clipped it to 0 px
at 1280): the card tries three forms in order and keeps the first whose `what` box takes the short statement —
0, every check listed; 1, the checks as one item `3 checks` ✓ (the prototype's `n checks`; its failure words every
failed check's); 2, that without the `empty = …` tag (the field's top-right key and the prastāra's head say what a
stroke and an empty slot are). Each form is tried once per card width, font generation and content. In place the
line takes form 1 at 1440 and form 2 at 1280; the opened card lists the checks. The checks' own words stay in the
spoken list and Copy as text; a title on the `3 checks` item needs the kit to title a check that holds (request to IK,
§12).

## 8. Keys, roles and words

- One Tab stop: the cells (sign × ring) are roving hit targets (`role="button"`, `aria-pressed` on the focus graha's
  cells, `data-key="<g>:<s>"`). `←`/`→` sign (sky order), `↑`/`↓` ring (Field) or graha (Graha: a preview of that
  graha's ring), `Enter` makes the cell's graha the tab's focus object, `G`, `D` and `⇧D` (D29), `Esc` closes the
  opened card (only while it is open) or ends Graha's preview (only while there is one). The spec's `role="grid"`
  needs the hit layer's rows grouped (request to IK).
- A click or `Enter` on a cell selects its graha and never clears it (the host's select-only `onSelect`): in Graha
  every cell is the selected graha's, so round 2's toggle (the grid's row-head press) cleared and selected the graha
  again on each click from sign to sign. The grid's row heads keep their toggle; `Esc` clears the selection.
- Graha's preview (`↑`/`↓`) ends when the focus graha changes anywhere (a grid row head, the prastāra, the inspector),
  when the keyboard leaves the field, on `G` and on `Esc`; a table's row hover previews over it. Round 2 kept it until
  `Enter`, so a focus changed elsewhere left the field drawing the previewed ring beside companions on another graha.
- The hit layer's name is in Latin letters (below): `Slot field, the Sun’s ring` (`Slot field, seven rings` in Field);
  round 2 wrote `Kakṣyā Field, the ring of Su`.
- A cell's target, and so its keyboard focus ring (the kit's `.inst-hit:focus-visible`), is an oriented box along the
  sign's mid-radius (`cellBox`; `data-cell` carries it and the card sets it through `hitProps`), at least 24 px deep
  and 24 px across (WCAG 2.5.8, the kit's `MIN_TARGET_PX`). The audit reads a target's bounding box, and a box at least
  24 px each way has a bounding box at least 24 px each way at any angle. Where the sector holds such a box (Graha's
  ring), it is the box inscribed in the sector: its inner edge 1.5 px out from r_in, as wide as keeps its inner corners
  1.5 px inside the two spokes (half width ((r_in + 1.5)·sin 15° − 1.5)/cos 15°), as deep as keeps its outer corners
  1.5 px inside r_out. So the 2 px focus ring stands at least 0.5 px inside its sign and its ring. Where the sector is
  too thin for it (Field's rings, 14·k px: the inscribed box is a few px deep), the box is 24 px deep, centred on the
  ring's mid-radius, so it spills the same into the ring inside and the ring outside and the focused ring is the one it
  centres on; it is as wide as keeps its inner corners 1.5 px inside the spokes, so the ring stays in its sign. The
  readout names the focused cell's ring and sign. Round 2's box held the whole sector instead (2·r_out·sin 15° across,
  from r_in·cos 15°): its inner corners passed the spokes by 7.2° in Graha (about 15 px at 1440, over the neighbour's
  strokes) and its depth took in the ring inside and none of the ring outside in Field; §8 said `about 1°`, which was
  wrong. Fix round 2's first box was inscribed in Field too and failed the target audit there (`Ju:0 is 78.9 × 23.7
  px` at 1440: a cell a few px deep whose sign stands near an axis). The sector's own outline as the ring, with this
  box kept as the target, needs a focus outline apart from the target (request to IK, §12).
- A cell's name: `Jupiter’s BAV in Aries: 6 points; slots with a point: Saturn, Jupiter, Sun, Venus, Mercury,
  Lagna` (a slot is a kakṣyā; under an unknown time `…: undetermined` where the engine lists the cell, and `slots that
  may hold a point: Lagna; with a point: …` where slots are open). The spec's `bindus` is the app's `points` (display §8.4: a point is a rekhā; BPHS
  66.13–15).
- The spoken list (Copy as text): the frame (`Sky frame, Aries at the top, clockwise`), the slots (`8 slots of 3
  degrees 45 minutes`, the lords in order), the ring(s), the numerals' meaning with the mean, one line per sign, the
  checks.
- Language (NORTH-STAR A11Y-008): the drawn IAST runs carry `sa-Latn` and the Devanagari ones `sa-Deva`. A hit name
  (`aria-label`), an SVG `<title>` and a spoken `<li>` cannot tag a run, so their words are Latin letters only (English
  names and the app's codes: `BAV`, `SAV`, `slot`, `after the trine reduction`, `after the same-lord reduction`), and
  they say angles in words, never with ° ′ ″. Terminology (ruling 14): each spoken word is the English gloss of the
  drawn term, one to one: `Aries` for Meṣa, `Sun` for Sū/Sūrya, `slot` for kakṣyā (the spoken list's first line says
  `each sign in 8 slots of 3 degrees 45 minutes`, the kakṣyās), `the trine reduction` for trikoṇa śodhana, `the
  same-lord reduction` for ekādhipatya śodhana, `7 rings of 96 slots` for the check drawn `7 × 96 kakṣyā`. The IAST
  words return to the spoken list, tagged, when IK renders a spoken `<li>` through `Txt` (§12). The sign labels carry no title (the grid's column heads give the sign's
  forms); the Varies rule under the working Lagna's abbreviation carries the Lagna's unknown-time title.
- Names under Devanagari (host W2 rule: a graha is written by name except in a chart's cells): the captions and the
  readout write a graha's name (`grahaShort`: शनि, गुरु, …); the loupe's eight slot labels are a chart's cells and
  write the short form (`slotLord`, `pointAbbr`: श, गु, …), since a name does not fit a slot at the loupe's
  magnification (M = 6 would have to fall for गुरु). The host step allows those cells (`text.kx-lord`).
- The rule line's source names the classical texts of the kakṣyā order: `Phaladīpikā 23.16–19; Sūrya Siddhānta
  12.31` (as `docs/spec/transits.md` §6.1 lists them; the code comment keeps that reference). Round 1 cited the
  internal section (`transits section 6.1`). AV4 (2A-4) may replace the string with the engine's citation.

## 9. Unknown birth time (R-K)

The engine lists the contributors whose slots the birth time changes (`ashtakavarga.prastara.<C>`, `avMarks`): those
slots are open, a dotted `--caution` stroke (`.kx-rk-o`, dash 1.5/2) titled `may hold a point` in place of a mark or a
dot, and every other slot is drawn as the engine gives it. On the e2e's unknown-time chart that is the Lagna's
(`As`); on Chennai 1980-03-16 (the Moon leaves Kumbha that day, `moonSigns` [10, 11]) the Moon's and the Lagna's.
Were the whole record flagged (`avMarks(chart).whole`), every slot would be open and every value undetermined. A
ring's `data-slots` writes `o` for an open slot, so the drawing's data holds no noon value either (T-EQ reads the
prastāra's rows whose head is marked the same way).

Each value is undetermined by its own engine key, as the grid marks it (W14, no AV5): a SAV numeral where the engine
lists `ashtakavarga.sav.<s>`, a Śodhana step's numeral where it lists `ashtakavarga.<table>.<P>.<s>` (§5), the
readout's BAV where it lists `ashtakavarga.bav.<P>.<s>`. Such a numeral is a dotted Varies rule, as wide as a
two-digit numeral in the sign band and as its widest figure in the readout (§4), titled `SAV undetermined` (or the step's words) with the shared undetermined title, and no bar is
drawn; every other numeral and bar is the engine's. On both e2e charts the engine lists every SAV and every raw BAV
cell, and some trikoṇa and ekādhipatya cells stay fixed. Round 1 read one flag for the whole chart (any SAV listed),
which marked every numeral and withheld Śodhana that the grid offered. The mean and the checks stand (every
contributor gives a fixed number of points). No Lagna radial. The working Lagna's sign is marked as AvGrid's
`lagnaVaries` head marks it (W8; T1-05 asks the field to align to the grid): its abbreviation in `--lagna` 600
(`.kx-lg`), under a 2 px bar of whole 2 px dashes 2 px apart (`.kx-lgv`, the chart form's open-Lagna mark), centred
on the label and ending half a px above its em box (the grid's bar stands 2 px over its label box, about 2.5 px over
the capitals). The sign band's radius reserves the bar's 2.5 px (`bandGeom`'s `lift`). Round 2 drew the label plain
500 with a dashed rule under it, over the SAV's Varies rule, so one label had two dotted rules under it and the two
companions marked the same fact differently.

**The sign band's undetermined numeral** stays a word-less Varies rule, two digits wide: the band has no room for the
word at the side signs (its 10 px `undetermined` is 65.7 px in Inter, measured in the e2e, against a cell about 30 px deep and, at the
three-o'clock and nine-o'clock signs, as wide as the band), and the top-right key names the mark (`undetermined`, its
swatch the same rule, titled with the shared undetermined title) and the readout says it for the loupe's sign (§4).
Recorded as a deviation for a ruling (§13): T1-05 States asks the sign-band numerals to read `undetermined`.
Orientation is Meṣa top (no Lagna to put east). `noonScan` is registered for the e2e's `noNoonValues`.

## 10. Companion link (T-LINK) and tradition manifest (T-TRAD)

Hover a cell (ring g, sign s): the AvGrid row g and column s and its head (`.lk`), and, when g is the graha the
prastāra shows, the prastāra cell of the hovered slot's contributor (the prastāra is not switched by a hover). The
reverse: hovering an AvGrid row head marks that ring (in Graha it previews that graha's ring), a cell its sign × ring,
a column head its sign, a prastāra cell its slot; each moves the loupe to the sign. Click or Enter on either side
selects the graha in both and the inspector; on the field it never clears it (§8).
The marks are classes on the state layer (`.kx-on`) and on the table cells (`.lk`); no markup changes when nothing is
linked. The e2e checks each pair both ways at 1440: a cell and its grid row head (the kit's `linkBothWays`, with the
clicks and Enter that select), a slot and its prastāra cell, and a cell and its grid column head (one head marked, its
column's sign; the head of sign s marks sign s in the field, one cell linked, and moves the loupe there).

**Field's ring hover.** INSTRUMENTS T1-05 draws a chip at 12 o'clock naming the hovered ring in Field. Not drawn: the
loupe's readout already names the ring and its BAV in the sign the hover reads (§4), and follows the hover, so a
second label of the same two facts would stand at the rim, where the sign band's abbreviations are. Recorded as a
deviation for a ruling (§13).

T-TRAD also holds the Chart form (the companion's rāśi chart, under the field card): at 1280 × 800 and 1440 × 900 it
stands in the viewport, its title wholly above the fold, under the field card.

Captured from the pre-port build on the e2e chart (`$EV/port/b/s10-trad-manifest.json`):

```json
{"grid":{"regions":["section: Aṣṭakavarga अष्टकवर्ग","radiogroup: Columns","radiogroup: Śodhana","table: Bhinnāṣṭakavarga points by sign","img: matches the expected total ×8"],"headers":["Graha","Ar","Ta","Ge","Cn","Le","Vi","Li","Sc","Sg","Cp","Aq","Pi","Total","Su","Mo","Ma","Me","Ju","Ve","Sa","SAV"],"w":{"1280":516,"1440":576},"visible":true},
 "prastara":{"regions":["section: Prastāra प्रस्तार Su Sūrya","table: Prastāra of Sūrya: contributors in kakṣyā order by sign","img: every column equals the BAV row"],"headers":["Contributor","Ar","Ta","Ge","Cn","Le","Vi","Li","Sc","Sg","Cp","Aq","Pi","Total","Sa","Ju","Ma","Su","Ve","Me","Mo","As","BAV"],"w":{"1280":516,"1440":576},"visible":true}}
```

## 11. Host step (`steps/ashtakavarga.mjs`)

The two columns no longer end level (the tables column is taller than the field card over the Chart form), so the
checks that assumed it read the cards' own facts instead:

- Column feet: no card ends in an empty band. The Prastāra and Piṇḍa cards' feet stay within 3 px of each other (they
  share the tables column) and the Chart form ends its own padding under its last content.
- The lead title keeps the Daśā lead's typography, baseline and y; its x is the tables column's left edge + 14: it
  stands as far into its card as the Daśā title in its own (`sameLeadInCard`), and every card's title is 14 px in
  (`cardFrames`).
- The Bands switch and the chart-form note stand on the Chart form title's baseline, and that title stands as deep in
  its card as the lead stands in its own.
- Unknown time: the heads' baselines and the control rows are read from the top of their own cards, in place of one
  absolute baseline across the two columns.
- "Nothing below or beside moves" (the Bands switch, the Śodhana states) reads the cards' tops in the view, so a click
  that scrolls the workspace is no move. The grid's Śodhana now steps the field too (§5); the field card keeps its
  height, since its rows reserve every step's width (§6).
- Columns by house under an unknown time: each house number in the grid's and the prastāra's column heads is the
  working Lagna's count, so it is marked as the birth time moves it (`.h1.vy`, the spoken `, varies with birth time`,
  the head's title ending with the shared varies title), not only the Lagna's column (round 1). The kakṣyā step checks
  it (24 heads marked).
- The card titles' faces: the Kakṣyā Field title is the kit's (600, its Devanagari gloss `.inst-deva` apart); the
  others stay 500.
- Devanagari short forms: the loupe's slot labels (`[data-inst="kakshya"] text.kx-lord`) join the allowed chart-like
  cells (§8).

Nothing else changes.

## 12. Not built here, and requests

- GO4 (2A-3): the transit pins, their SCRUB, the loupe's transit default. AV1–AV4, AV6 layers, the Stamp (2A-4).
- IK: a mark opacity in `MotionFrame` (the focus cross-fade); grouped hit-layer rows for `role="grid"`.
- S16 (`views/Strength.tsx`, lines 297–307): `StrengthSection` destructures `idPrefix` from its props (TabContent
  passes it to every section) and renders `<Ashtakavarga chart={chart} idPrefix={idPrefix} />`, so the field's mode,
  cursor and step are kept per tab (R-Q) across the Strength view's segment, which unmounts the section. The kakṣyā
  step's `R-Q … Strength segment` check fails until then.
- INT (`test/ui/fixture.test.ts`): read the chart's `ashtakavarga.expectedTotals` in place of `BAV_TOTALS` /
  `SAV_TOTAL`. No view reads those two exports of `model/ashtakavarga.ts` now; round 2 removed them and broke this
  test's typecheck, so they are back, kept only for it, and go when it no longer imports them.
- S2 (keymap): the `instrument` scope rows `G`, `D`, `⇧D`, arrows, `Enter`, `Esc` for the Kakṣyā Field.
- IK (`instruments/ui/InstrumentCard.tsx`): render each spoken `<li>` through `Txt`, so an instrument's spoken line may
  keep its IAST words tagged `sa-Latn` (the field writes its spoken words in Latin letters until then, §8).
- IK (`instruments/ui/InstrumentCard.tsx`): wrap the title's `<Txt>{p.title}</Txt>` in one `<span>`. `.inst-t` is an
  inline flex box, so `Txt`'s runs become flex items and the text item ` Field` loses its leading space: the card
  title reads `KakṣyāField` (and `Viṃśopakastrata` on Strata). The field passes its title as one string with a
  no-break space (`Kakṣyā Field`) until then.
- IK (`instruments/kit/scene.ts` `HitTarget`, `ui/MeasuredMount.tsx`): an optional outline path for a hit target, drawn
  as its focus ring while the target's box stays at least 24 px each way, so a sector's focus ring is the sector itself
  (§8: the field sets an oriented box through `hitProps` until then, 24 px deep in Field's 14·k px rings).
- IK (`instruments/kit/measure.ts`): `kitMeasure(' ', …)` returns 0 (the probe `<text>` drops a lone space); set
  `white-space: pre` on the probe, or say so in its doc. The field measures a word space as `0 0` less `00` (§6).
- IK (`instruments/ui/RuleLine.tsx`): fit the tags and checks too, as the prototype's ladder does (collapse the
  checks to `n checks`, then shorten or merge tags), and keep the `what` box at least the `Rule` key's width. At 1280
  beside a classic scroll bar the rule line is 373 px, and round 2's tags and checks left `what` a 0 px box with its
  `Rule` key clipped (T-AUDIT failed there, about 50 states). The field now fits itself (§7: three forms, measured)
  until the kit does. Also: title a check that holds (`title={c.ok ? undefined : …}` gives none), so a collapsed
  `3 checks` item can carry each check's words; and wrap each tag's and check's `Txt` in one `<span>`: as flex items
  its runs drop the space at a run's end (`[schemeṢoḍaśavarga]` on Strata; the field's `BAV Varāhamihira` tag carries a
  no-break space until then).
- The Inspector's owner (`components/Inspector.tsx`) and IK (T-STATE): under an unknown time the inspector writes
  noon values, marked as varying by design (W14: the Birth block's Lagna lord `LordIn`, `Aq 14°23′` on Chennai
  1980-03-16, and the Moon's and Jupiter's, `24°52′` and `9°08′`), and `noNoonValues` over `aside.inspector`
  rejects every one of them, for every instrument (the Kāraka Ladder, Strata and the Sandhi Ladder report the same).
  The field, the grid and the prastāra hold no noon value (the step's own scan of those three passes); the
  state coverage's scan, which adds the inspector, fails. One of the two rules has to give: the inspector writes no
  noon value, or T-STATE accepts a value the inspector marks as varying.
- IK (`test/e2e/lib/instruments.mjs`, `idle`): take the two card screenshots with `{ caret: 'initial' }`. By default
  Playwright hides the caret by writing `caret-color: transparent !important` into the `style` of every `<input>` and
  then restoring it, and the idle watch counts those writes: two per input per screenshot. The field's mode control is
  the app's `Segmented` (two radio inputs), so the card reports 8 mutations while it is idle (Strata, with four
  inputs, 16); the Kāraka Ladder and the Sandhi Ladder have no input and pass. A mutation log over the same window
  without a screenshot records none, and with one records exactly those `style` writes (e2e round 6).
- IK (`frameStrip`): its pixel comparison of the last frame with the cold render fails now and then with the two
  serialisations equal: rounds 3 to 6 failed 0, 1, 2 and 0 of the field's four strips, each time a different one
  (round 4 Graha; round 5 Field and the reduced-motion Graha, whose action does nothing), and round 6 held all four
  and eight more landings repeated outside the strips; the Kāraka Ladder's `derive-5` fails the same way. Fix round 1
  wrote both PNGs (a temporary copy of the comparison in the motion step, eight repeats under reduced motion): one
  pair of cold renders, the same serialisation, the same `.inst-b` box (26, 214, 473 × 504), scroll 0, the same focus
  and hover, differed in 2314 of 953 568 pixels by at most 59 in a channel, along the anti-aliased edges of the strokes
  (the ring arcs and the sign radials; the difference mask is with the evidence, §13). Fix round 2's four runs failed
  0, 1, 1 and 1 of the four strips (`reduced-graha` twice, then `morph-field`), the DOM equal each time; in the last
  run a temporary copy of the comparison repeated each reduced-motion landing four more times (a cold render each),
  and all eight pairs were equal to the pixel, as was the focus (the mode control, not `:focus-visible`) and the
  body's box (26, 214, 473 × 504). So the difference is the raster's, not the
  drawing's: the comparison needs a raster that repeats (Chromium's software raster for the strips, for example) or
  a tolerance for edge pixels, and should write both PNGs where they differ. And compare the 100 % frame's DOM and pixels with the cold
  render too, not only the frame 32 ms after it: round 1's 100 % frame was not the landing (Field's caption over the
  Graha ring) and the +32 ms check passed (§3; the field's frames now carry their texts, and its unit test holds each
  frame's texts to its progress).
- The orchestrator (INSTRUMENTS T1-05, Field's ring hover chip at 12 o'clock): a ruling on the deviation in §10 (the
  readout names the hovered ring; no chip).
- The orchestrator (INSTRUMENTS T1-05 States): a ruling on the sign band's word-less Varies rule (§9: no room for
  `undetermined` in a sign-band cell; the key and the readout say the word), and on the fan standing down at 1280 in
  place under an unknown time where the readout's word takes the hub (§4, §13).
- The orchestrator (`docs/plan/INSTRUMENTS-PORT.md` §6.2, S10-A1): the plan's F = 482 / 382 should read F = 484 / 384
  (a 516 / 416 px card less 2 × 16 px padding; 473 / 373 beside a classic 11 px scroll bar, as the e2e measures).

## 13. Evidence (copied from `$EV`, which is not durable)

- S10-A1, the prototype's sizes (`$EV/inst3/05-kakshya-field/gate-r3/05-kakshya-field_ref_1280_light_1x.png`, `…_ref_1440_…`):
  at 1280 the frozen prototype drew a 395 px card (F = 365) beside a 488 px grid, Field omitted (`Graha only`); at
  1440 F = 525. The port draws the shipped grid (576 / 516 px) and the field at F = 484 / 384 beside it (473 / 373
  beside a classic scroll bar), Field in place at 1440 and as the opened F = 600 card at 1280. The port's own measures
  are in the e2e log the step prints (`S10-A1`: the view, the gutter, the card, the tables, the card's sides and F).
- The port's scale at those sizes (unit test `S10-A1`, Inter metrics): the sign band's text needs less than BAND_MIN,
  so k = (241.5 − 29.47)/266 = 0.7971 at F = 484 (fieldScale 0.836, Field in place) and k = (191.5 − 29.47)/266 =
  0.6091 at F = 384 (fieldScale 0.440, the opened card); beside a classic scroll bar k = 0.7764 at F = 473 (0.799)
  and 0.5885 at F = 373 (0.375); the opened card is F = 600, k = min(1, 270.03/266) = 1. (Round 3 found the body
  first taken as the card less 34, F = 482 / 382: the card's line is a shadow and takes no width.)

### Fix round 1: the evidence run

`$EV` = `<scratch>` (not durable; the lines are copied here). e2e:
`E2E_STEPS=ashtakavarga,strength,instruments/kakshya,instruments/kakshya.motion $EV/e2e.sh $EV/port/b/S10-fix1-r4`,
log `$EV/port/b/S10-fix1-r4.log`, shots in `$EV/port/b/S10-fix1-r4/`. The lines as printed:

```
S10-A1 {"1280":{"view":929,"gutter":11,"card":405,"tables":516,"sides":32,"F":373},"1440":{"view":1089,"gutter":11,"card":505,"tables":576,"sides":32,"F":473}}
  ok   the card's title “Kakṣyā Field” and its rule's source “Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31”
  ok   the loupe's fan at both sizes (IN-kakshya §4): 1440: 8 lords, “loupe × 4”; 1280: 8 lords, “loupe × 6”
  ok   under Devanagari labels: 1440 (F = 473): 8 lords, “Sky · मेष top”, “loupe × 4”; 1280 (F = 373): 8 lords, “Sky · मेष top”, “loupe × 5”
  ok   T-TRAD at 1280 × 800: the Chart form's title under the field card (686 > 668) and above the fold (710 ≤ 800)
  ok   T-TRAD at 1440 × 900: the Chart form's title under the field card (772 > 754) and above the fold (796 ≤ 900)
  ok   T-EQ at rest, the e2e chart: the instrument and its companion agree on 108 facts
  ok   T-LINK, signs: the cell Su:4 marks the grid's column head 4 (4); the column head of sign 11 marks its sign in the field (1 marked, cells Su:11) and moves the loupe there (11)
  ok   one Śodhana with the grid's: grid Trikoṇa · field “Śodhana · after trikoṇa”, grid Ekādhipatya · field “Śodhana · after ekādhipatya”, grid Raw · field “Śodhana”, grid Raw · field “Śodhana · raw BAV”, grid Raw · field “Śodhana · raw BAV”
  ok   T-EQ under an unknown time (the SAV numerals or their Varies rules, the ring and the prastāra, open rows as open): the instrument and its companion agree on 108 facts
  ok   unknown time, Graha at 1280 (F = 373): the loupe's fan and its 8 lords (8)
  ok   unknown time, Field at 1280 (F = 600, opened): the loupe's fan and its 8 lords (8)
  ok   Śodhana under an unknown time, Su: bav: 12 undetermined, trikona: 8 undetermined, ekadhipatya: 8 undetermined; each listed value a Varies rule, every other the engine's
  ok   Columns by house under an unknown time: 12 grid and 12 prastāra heads, 24 marked as moved by the birth time, each with its spoken words and title
  ok   Aṣṭakavarga 1280, unknown birth time: each of the 4 cards stands on whole pixels with its title 10 / 14 px in from its top-left corner (Aṣṭakavarga अष्टकवर्ग 10+390 @14/10, Prastāra प्रस्तार Su Sun 408+340 @14/10, Piṇḍa पिण्ड 756+262 @14/10, Chart form 517+468 @14/10)
  ok   kakshya: first paint at 1440, the p95 of 20 cold mounts (the median of 3 runs) 12.8 ms (≤ 50; load 57.45, 5 processes)
  ok   kakshya: first paint at 1280, the p95 of 20 cold mounts (the median of 3 runs) 12.6 ms (≤ 50; load 57.11, 5 processes)
  ok   kakshya: the drawing at 1440 has 156 nodes (≤ 2500)
  ok   kakshya morph-field: the last frame's pixels are the cold render's
  ok   kakshya reduced-graha: the last frame's pixels are the cold render's
E2E FAILED (partial: boot, new-chart, ashtakavarga, strength, instruments/kakshya, instruments/kakshya.motion): 954 checks, 64 failures, 214 screenshots
```

The 64 failures, none in the field's drawing (§12 names the owner of each): 50 T-AUDIT lines at 1280 (light, dark,
1280 × 720, 1280 × 800, after a switch away and back; every state) of the form
`FAIL kakshya at 1280 light: 53 texts, 273 strokes, 0 overlaps / clipped / crossings / small, frames sky 17 within
0.01° and 1 s, the kit's chrome clean (clipped: “Rule” is cut by its box (21 px of text in 0 px))` (IK, RuleLine);
`FAIL kakshya: idle for 3 s (8 mutations, 0 frames)` (IK, `idle`'s caret); three of
`FAIL kakshya: no single noon value of a moving graha in the instrument, its companion, inspector, spoken list or Copy
as text (Mo D°MM′ in sign 24°52′; …; Ju words in sign 9 degrees 8 minutes)` (the inspector, W14); `FAIL R-Q: the mode
and the Śodhana step kept over the Strength segment's switch to Ṣaḍbala and back (Graha · Śodhana; S16 passes the
tab's idPrefix, IN-kakshya §12)` (S16); and the nine state roll-ups of those. All four motion strips passed, DOM and
pixels; the round's r3 run failed `kakshya reduced-field: the last frame's pixels are the cold render's` with the DOM
equal, and the pixel diagnosis is in §12 (`$EV/port/b/S10-fix1-diag3/diag-reduced-field-2-{last,cold}.png`, mask
`$EV/s10fix/diffmask.png`).

Shots looked at: `175-kakshya-card-1440-parchment-light.png`, `178-kakshya-card-1280-parchment-dark.png` (the fan at
both sizes), `185-kakshya-view-1280-parchment-light.png` (the Chart form's title under the card at 1280),
`187-kakshya-field-1440.png` (the oriented focus box), `191-kakshya-unknown-graha-1280-parchment-dark.png` (the fan
under an unknown time at 1280, its readout's Varies rules two digits and one wide),
`194-kakshya-unknown-shodhana-trikona-1440.png` (each step numeral by its own key), `204-kakshya-morph-graha-100.png`
and `214-kakshya-reduced-graha-100.png` (the landing), `62-ashtakavarga-1280-light-devanagari.png` (Devanagari
labels at 1280: the fan, `Sky · मेष top`, the four-line readout).

Unit (`npx vitest run test/ui/instruments/kakshya.test.ts --reporter=verbose --silent=false`): `Tests 77 passed (77)`,
and the records it prints:

```
S10 loupe en F = 600: M = 3, margin 2.32 px
S10 loupe en F = 600: fan true, band 44.00 px, readout in 2 lines
S10 loupe en F = 484: M = 4, margin 3.01 px
S10 loupe en F = 484: fan true, band 33.70 px, readout in 2 lines
S10 loupe en F = 384: M = 5, margin 1.18 px
S10 loupe en F = 384: fan true, band 16.00 px, readout in 2 lines
S10 loupe hi F = 600: M = 3, margin 1.75 px
S10 loupe hi F = 600: fan true, band 42.91 px, readout in 4 lines
S10 loupe hi F = 484: M = 4, margin 2.21 px
S10 loupe hi F = 484: fan true, band 31.50 px, readout in 4 lines
S10 loupe hi F = 384: M = 5, margin 0.64 px
S10 loupe hi F = 384: fan false, band 10.94 px, readout in 4 lines
S10-A1 fitted bodies (en): 1280 384 × 461 (F 384), 1440 484 × 521 (F 484), bar1440 473 × 512 (F 473), bar1280 373 × 451 (F 373), opened1280 908 × 600 (F 600), opened1440 1068 × 600 (F 600)
S10-A1 fitted bodies (hi): 1280 384 × 461 (F 384), 1440 484 × 550 (F 484), bar1440 473 × 540 (F 473), bar1280 373 × 451 (F 373), opened1280 908 × 607 (F 600), opened1440 1068 × 600 (F 600)
```

### Fix round 2: the evidence run

e2e: `E2E_STEPS=ashtakavarga,strength,instruments/kakshya,instruments/kakshya.motion $EV/e2e.sh $EV/port/b/S10-fix2-r2`,
log `$EV/port/b/S10-fix2-r2.log`, shots in `$EV/port/b/S10-fix2-r2/`. The lines as printed (long ones cut at `…`):

```
S10-A1 {"1280":{"view":929,"gutter":11,"card":405,"tables":516,"sides":32,"F":373},"1440":{"view":1089,"gutter":11,"card":505,"tables":576,"sides":32,"F":473}}
  ok   T-EQ in Field, Ju's ring and the prastāra of Ju: the instrument and its companion agree on 108 facts
  ok   after the Field T-EQ the field is back on Su (Su) in Graha, selected false (false)
  ok   the title row and the rule line in every Śodhana step at 1440 and 1280: Copy as text and Collapse inside the card and hittable, the stepper one width after the switch, the rule's statement shown and unclipped, its tags the catalogue's words, its checks inside the line; the card at least its data-min-w (1440: card 505 (min 405, gutter 11), “Rule · Kakṣyā 8 × 3°45′ · stroke = a point”, [BAV BPHS] [empty = blank], 3 checks; 1280: card 405 (min 405, gutter 11), “Rule · Kakṣyā 8 × 3°45′ · stroke = a point”, [BAV BPHS], 3 checks)
  ok   a cell selects and never clears: after a click, a click on the next sign and two Enters, 12, 12, 12 of Su's 12 cells pressed, the inspector on the graha
  ok   Graha's preview: ArrowDown draws Ve's ring; Esc goes back to Su; the keyboard leaving the field to Su; a new focus (Mo, the grid's row head) draws Mo
  ok   the drawing's name in Latin letters, the graha by its English name: “Slot field, the Sun’s ring” in Graha, “Slot field, seven rings” in Field
  ok   Śodhana by D and ⇧D: d bav, d trikona, d ekadhipatya, d rest, Shift+D ekadhipatya, d rest; each step's numerals the engine's Su row and the grid's cells as drawn, the stepper's step and the caption naming it
  ok   the working Lagna as the grid marks it: the label kx-sgn kx-lg 600 in rgb(168, 77, 10) (the grid's head 600 in rgb(168, 77, 10)); the bar 2px 2px, 2px in rgb(168, 77, 10), its foot at 196.81 over the label's top 197.50, the SAV rule below at 223.4975199676…
  ok   unknown time, Graha at 1440 (F = 473): the readout “Ar SAV” / “undetermined” / “Su BAV”, the word's rule 203.63–269.37; the loupe's fan drawn (8 lords, loupe ×)
  ok   unknown time, Graha at 1280 (F = 373): the readout “Ar SAV” / “undetermined” / “Su BAV”, the word's rule 153.63–219.37; the loupe's fan stands down (0 lords, no loupe ×)
  ok   unknown time, Field at 1280 (F = 600, opened): the readout “Ar SAV” / “undetermined” / “Su BAV”, the word's rule 415.63–481.37; the loupe's fan drawn (8 lords, loupe ×)
  ok   kakshya at 1440 × 800: 58 texts, 598 strokes, 0 overlaps / clipped / crossings / small, frames sky 24 within 0.01° and 1 s, the kit's chrome clean
  ok   T-AUDIT ran in Field
  ok   kakshya: first paint at 1440, the p95 of 20 cold mounts (the median of 3 runs) 14.1 ms (≤ 50; load 40.37, 5 processes)
  ok   kakshya: a scrub frame at 1440, the p95 of 120 presses (the median of 3 runs) 1.30 ms (≤ 8; load 40.37, 5 processes)
  ok   kakshya: the drawing at 1440 has 156 nodes (≤ 2500)
  ok   kakshya: a MORPH frame at 1440 (Field in place), the p95 of its frames, the median of 3 runs: 2.90 ms (≤ 8; 119, 119, 120 frames)
  ok   kakshya: G at 1280 opens the card across the row in one step (opened true, F = 600), no MORPH: the motion layer took 0 nodes
  ok   instrument kakshya: no developer strings in 1155 visible texts (845 settings keys, 53 raw values checked)
E2E FAILED (partial: boot, new-chart, ashtakavarga, strength, instruments/kakshya, instruments/kakshya.motion): 1016 checks, 9 failures, 218 screenshots
```

The 9 failures, none in the field's drawing (§12 names the owner of each): `FAIL R-Q: the mode and the Śodhana step
kept over the Strength segment's switch to Ṣaḍbala and back (Graha · rest; …)` (S16); `FAIL kakshya: idle for 3 s (8
mutations, 0 frames)` (IK, `idle`'s caret); three of `FAIL kakshya: no single noon value of a moving graha in the
instrument, its companion, inspector, spoken list or Copy as text (Mo D°MM′ in sign 24°52′; …)` and their three state
roll-ups (the inspector, W14); `FAIL kakshya reduced-graha: the last frame's pixels are the cold render's` with its DOM
equal (IK, `frameStrip`'s raster, §12). The round's first run (`$EV/port/b/S10-fix2-r1.log`) failed T-AUDIT in Field
at 1440, 1440 × 800 and 1366 × 768 (`target: Ju:0 is 78.9 × 23.7 px (≥ 24) and its 24 px circle meets Sa:0, Ma:0,
Su:0`): the box inscribed in a Field cell, fixed by §8's 24 px box. Its developer-string, hybrid-word and title-row
failures came from a build before those fixes; r2 passes them.

Shots looked at: `175-kakshya-card-1440-parchment-light.png` (Graha at 1440: the rule line in form 1, the fan),
`188-kakshya-rule-line-1440.png` and `190-kakshya-rule-line-1280.png` (form 1 and form 2: `Rule · Kakṣyā 8 × 3°45′ ·
stroke = a point`, the tags, `3 checks` ✓), `189-kakshya-title-1280-trikona.png` (the stepper after the mode control,
on one line), `191-kakshya-field-1440.png` (the focus box 24 px deep about Su's ring in Taurus, inside its spokes),
`193-kakshya-shodhana-trikona-1440.png` (Graha's inscribed focus box; `Su raw 3` beside the band's reduced numerals),
`195-kakshya-unknown-graha-1280-parchment-dark.png` (the fan standing down at F = 373, `Ar SAV` / `undetermined` /
`Su BAV`, the Lagna's dotted bar over `Ge`), `196-kakshya-unknown-field-1440-parchment-light.png` (the fan with the
three-line readout at F = 473).

Unit (`npx vitest run test/ui/instruments/kakshya.test.ts --reporter=verbose --silent=false`): `Tests 82 passed (82)`.
Its fan records under an unknown time (§4):

```
S10 fan ref F = 373: drawn, the readout's arc r 30.80 px, band 16.00 px
S10 fan ref F = 484: drawn, the readout's arc r 35.07 px, band 33.70 px
S10 fan unknown F = 373: stands down, the readout's arc r 37.51 px, band 10.00 px
S10 fan unknown F = 384: stands down, the readout's arc r 37.51 px, band 12.60 px
S10 fan unknown F = 473: drawn, the readout's arc r 37.51 px, band 31.50 px
S10 fan unknown F = 484: drawn, the readout's arc r 37.51 px, band 31.50 px
S10 fan chennai1980 F = 373: stands down, the readout's arc r 37.51 px, band 10.15 px
S10 fan chennai1980 F = 484: drawn, the readout's arc r 37.51 px, band 31.50 px
```

### Deviations from INSTRUMENTS T1-05, recorded for a ruling

- No ring hover chip at 12 o'clock in Field: the readout names the hovered ring and its BAV (§10).
- The readout writes `Ar SAV 29`, not `Ar · SAV 29` (§4).
- The keyboard focus ring is the cell's oriented box, not the sector's outline, until IK's hit outline path (§8, §12);
  in Field it is 24 px deep across 14·k px rings, so it takes in part of the ring each side of the focused one.
- The rule line takes the short statement and collapses the checks to `3 checks` at 1440, and drops the `empty = …` tag
  at 1280 (§7); the source is in its title. The kit's own ladder fits only the statement (§12).
- The sign band's undetermined numeral is a word-less Varies rule, not the word `undetermined` (§9).
- Under an unknown birth time the readout's `undetermined` takes the hub's radius, so the loupe's fan stands down in
  Graha at 1280 (F = 373 / 384) and stands at 1440 and in the opened card (§4).
- The card is as tall as its field (§1), not the spec's 683 px.
- In Latin at 1280 the fan stands at the hub's limit: `out` is capped at 126k − 2 and the mark band is `LOUPE_BAND`
  (16.00 px recorded at F = 384; at F = 373 the unit test holds it ≥ 16 px), so a wider lord or readout there would
  drop the fan before the field gave way.
- The spoken lines are in Latin letters, and the card title carries a no-break space, until IK renders the spoken
  `<li>` and the title through one `Txt` span each (§8, §12).
