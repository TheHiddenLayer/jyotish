# IN-kakshya: T1-05 Kakṣyā Field as built (S10)

Status: written by Wave 2A package S10 (phase 2A-2, `docs/plan/INSTRUMENTS-PORT.md` §6.2) before the code it
describes. It is the display-spec delta of the Kakṣyā Field for INT to fold into `docs/plan/DESIGN.md` and
`docs/spec/display.md` §8.4 (2B). It builds INSTRUMENTS.md T1-05 as amended by R6, R7, R-I, R-K, R-O, R-P, R-Q and
R-R; where this file says more, it records a decision the spec left open. Phase 2A-2 builds the field, Graha ⇄ Field,
the loupe and the Śodhana counts from `trikona` / `ekadhipatya`. The layers (2A-3 and 2A-4) are §14–§17: the transit
pins and the loupe's transit default (GO4 with the chart at the instant, §14), the next point (AV1, §14), Śodhana's
branches (AV2, §15), the Stamp (AV3, §16), the citation (AV4) and the unknown-time keys, read per cell (AV6 extended to
cells by SCOPE C9, §9, §17). Not built: the SAV day ranges (AV5, later).

| What | File |
|---|---|
| Geometry: the scale, radii, ring bands at a MORPH's progress, Field's legibility, the loupe's radii and M | `src/renderer/src/instruments/kakshya/geometry.ts` |
| Data and words: slots, checks, the layout's input (`kxInput`), spoken lines, cell names | `src/renderer/src/instruments/kakshya/model.ts` |
| Pure layout: the base and state scenes, the MORPH frames, the caption layout, the pins, the hub's Śodhana and Stamp faces | `src/renderer/src/instruments/kakshya/layout.ts` |
| Engine requests: GO4, the chart at the instant, AV1 (keys, buckets, the AV1 answers known) | `src/renderer/src/instruments/kakshya/requests.ts` |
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
  **416 px**, and the field (the body's width: the card less its side inset each side, read from the card's style;
  its 1 px line is a shadow, outside the layout) is **F = 488** and **F = 388** (S10-A1). The side inset is the host
  panels' 14 px rail, not the kit card's 16 (SCOPE C12: an instrument card that shares a column with host panels
  whose texts stand on a rail takes the host's rail; the Aṣṭakavarga panels are `10px 14px 12px`, the Chart form
  under the card and the tables beside it), so the card's title, rule line and drawing stand on the Chart form's
  rail; top and bottom stay the kit's. The opened card keeps the same inset. The view's width is the workspace's less
  its scroll bar: with overlay scroll bars (macOS with a trackpad) none, with a classic bar (a mouse, and the e2e's
  window) 11 px, so there the card is 505 and 405 px and F = 477 and 377 (the plan's S10-A1 figures 482/382, and the
  484/384 of the kit's 16 px inset before C12, are neither: request to the orchestrator, §12). The e2e holds the
  inset at 14 px a side and F at 488/388 less the gutter, so a change of the inset or the gutter fails it.
- The card's `data-min-w` (the kit's least width, which T-TRAD holds) is **405**, the narrowest card the view lays
  out (1280 beside a classic bar). Round 2 declared 416, the overlay-bar width, and the card stood 11 px under it with
  no check to say so; the e2e now holds the card at or above `data-min-w` at both sizes, and at 405 exactly at 1280
  beside the classic bar.
- **The card's height is its field's.** The body is as tall as the field needs (`fitHeight`: the rim's foot,
  ⌈cy + F/2⌉, or lower where the bottom rows (§14) need it to keep CAP_HUG from the rim, `KxGeom.foot`; of the geometry
  laid out in a body of the same width and ample height, `FIT_PROBE_H` = 4096, which gives
  the same F and centre, since F never takes more than the width allows); the card is that and its chrome (the title
  row, the rule line, the padding), read from the card itself, so a theme or a font that moves the chrome moves the
  card with it. The width is the grid's first track in place, or the row's when the card is opened. No band stands
  empty under the field (round 1 found a fixed 683 px card leaving about 118 px at 1440 and 190 at 1280). The Chart
  form's title stands under the field card but not above the fold at 1280 × 800 and 1440 × 900. The fold is the time
  bar's top, where the shell's grid ends the workspace (728 and 828 px), and the title stands at 755–779 and 810–834
  px, 51 and 6 px under it (wave 3's run; the rounds before it read 811–835, 7 px); a scroll of the workspace brings it whole above the bar (§10). The bottom rows (§14) grew
  the card by 66 and 35 px after fix round 1, whose titles stood at 710 and 796. The fold is given up for it: accepted
  and recorded (SCOPE C57), the e2e printing where the title stands. So T-TRAD reads the Chart form's manifest where
  the reader meets it, the workspace scrolled to bring its title whole above the time bar (§10); review 1 of wave 4
  found it read at the workspace's top, 0 px in view at 1280, against the kit's in-view rule. Green-up review 1 found the e2e
  reading the fold as `innerHeight`, the time bar and the status bar included, so this paragraph and §10 called the
  title above the fold. The card's height is read again when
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
  not change when GO4 adds the pins: at F = 488 (k = 0.805) it is 0.85 and Field holds at 1440 (0.81 at F = 477); at
  F = 388 (k = 0.617) it is 0.46 (0.40 at F = 377), so at 1280 `G` opens Field as the opened card. The opened card spans the grid's row 1
  (`grid-column: 1 / -1`), as tall as its F = 600 field needs (its captions in the corners beside the field); the tables column
  and the Chart form follow in row 2 at their shipped widths (the workspace scrolls). The first column's width does
  not change when the card opens (the tables keep their place in the track), and `G` or `Esc` closes it.
- The mode (`graha` or `field`) is the instrument's per-tab `mode` on the bus (R-Q), with the cursor's sign as `x` and
  the Śodhana step as `segment`, and Field's keyboard ring (the ring the cursor and the readout stand on) as
  `reference`, written `<focus>><ring>` (`Su>Ma`): it holds while the focus graha it was set under is the focus, and a
  new focus graha moves it to the focus's ring and forgets it (the view writes `reference` as the new focus alone,
  `Mo`), so a return to the first graha starts from its own ring, as the card's own ring did; the e2e moves the focus
  away and back and reads the Tab stop on the focus's ring. The head of `reference` is the focus graha the tab last
  drew (`tabFocus`): the host seeds the graha it shows from it when it mounts (its `picked`, the focus once a selection
  is cleared), and the prefetch asks AV1 for it (§14). Green-up review 1 found the host's graha its own state, the Sun
  at every mount: once a graha was pressed and the selection cleared (the e2e's `focusGraha`), the Strength segment's
  switch brought the Sun back and cleared the ring set under the other graha. The e2e presses the Moon, moves the ring
  off the Moon's, switches to Ṣaḍbala and back, and reads the focus (the grid's current row and the prastāra's
  graha), the ring and the sign. The opened card is that mode where Field does not hold in
  place. The tab is the view's `idPrefix` prop (TabContent's, `tabIdOf`), which Strength's Aṣṭakavarga section passes
  (S16, landed), so the state survives the Strength view's segment switch (Ṣaḍbala and back), which unmounts the
  section; the e2e checks the mode, the sign, the loupe's sign, the ring and the step across that switch. Layers
  review 3 found the ring local to the card: after the segment switch the Tab stop and the readout went back to the
  focus graha's ring while the sign was kept.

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
  and `in`, every vertex at its boundary λ; a tick cut 1 px of background short of a transit pin's ink, §14). The
  spec's `--line-faint` ticks at every ring edge were the prototype's finding: at 1× they vanish against the edges and
  crowd the 14k bands, so the rims carry them. Ring edges: 1 px circles (the kit's `.inst-fu`; the edge an open
  chevron stands on a path broken across its opening, §14). Sign spokes: 1 px `--chart-frame` from the field's
  inner rim (130k in Field, 150k in Graha) to the rim, broken 3 px clear of text and 1 px of background from a pin's
  ink (§14). The spec's 130k for every spoke is
  kept in Field; in Graha the spokes start at the ring (150k): a spoke through the empty band 130k–150k would be a
  stub with nothing to part.
- SAV track: per sign a 0–56 lane (`.kx-lane`, an 8 px quad outlined 1 px `--line-strong`) at the mid-angle from 232k,
  34k long, and the bar (`.kx-bar`, 8 px, `--chart-frame` fill) 34k·SAV/56 long; the mean circle (`.kx-mean`, dash 2/2
  `--chart-line`) at 232k + 34k·(Σ/12)/56, drawn before the bars and so under them: the mean is furniture and a bar
  is a fact, which stays whole (INSTRUMENTS §1.5; the frozen prototype's order). Fix round 1 of the review drew the
  mean over the bars, a light dash notched through every bar longer than the mean (Ge 39, Sg 38, Cp 31 on the e2e
  chart). With `display.av.savBands` the 25 and 31 circles (`.kx-band`, 1 px `--line-strong`: `--line-faint` does not
  read over the lanes).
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

The cold render each strip's last frame is held to is a new mount (the kit's `coldMount`: Collapse, the cache emptied,
Expand), which keeps the mode, the focus and the selection (the tab's) and the Stamp's step (the card's, which stays
mounted while its body remounts), and is held to be a mount (a newer first paint, registered as a mount's). Review 1
of wave 4 found it a view switch away and back, which an `<Activity>` answers with the same mount (the kit's
`frameStrip` contract), and five strips of one run failing on a hover link in the last frame alone: the pointer left
on the mode control after its click, the field moved under it. The step now parks the pointer after each action that
clicks in the card, and holds the last frame free of any hover link (the field's `kx-on`, the tables' `lk`) under its
own check. It first sets the tab's focus graha to the Sun by its grid row head (the selection then cleared), so what
it draws and says does not hang on the steps run before it: run after the Aṣṭakavarga step, which leaves Saturn the
focus, the second `G` landed on Saturn's ring and said `Graha: Saturn’s ring`, right for that focus, and failed a check
that read its words for the Sun's. The check now asks for the Sun's ring and those words whole.

`G` never does nothing (T1-05), also inside a MORPH: while the MORPH runs, the mode it is heading to is the one the
mode control shows and the one `G` (or a click on the control) turns from, so a second `G` retargets the MORPH back
from the frame on screen (the kit's `retarget`), the control shows the mode it now heads to, and the live region says
that mode (`Graha: the Sun’s ring`). Review round 1 turned from the committed mode, so a second `G` inside the 480 ms
restarted the MORPH toward the same end and said `Field: seven rings` twice; a click on `Graha` during a MORPH to
Field did nothing.

The focus ring (Graha) is the selected graha when it is one of the seven, else Sūrya. A focus change in Graha (a new
focus graha, a `↑`/`↓` preview, a table's row hover) cross-fades over `--dur-fast` (T1-05 Motion): the new scene is
committed at once, and on the motion layer the marks the two rings do not share (the ring's strokes, dots and open
strokes, the loupe's, the Lagna radial's pieces) fade, the old at 1 − q and the new at q, while every mark the two
share (fills, bars, spokes, ticks) stands as it is; the texts that change with them (the caption's `BAV of Su · 48
points`, the readout's graha and BAV) fade the same way, their new nodes hidden meanwhile (layout `focusFade`, the
kit's `MotionMark.opacity`). A focus change during a fade hands the layer to the next fade with no frame between; a
MORPH cancels the fade. Any other change while a fade runs (AV1's answer or the pins landing for the new graha, a row
hover ending, a selection) retargets it: its frames go to the scene now committed, redrawn at the progress on screen
before that commit paints, so every frame stands over the committed scene and the frame at q = 1 is that scene (SCOPE
C24, C25); where nothing is left to fade, the fade ends. A change that keeps the focus while no fade runs (a scrub
step, a hover) builds no scene for the fade, so a Graha scrub frame's whole work is the one the mount records (T-PERF);
green-up review 2 found both scenes built there and thrown away after the mount had timed the frame. Reduced motion:
discrete (`--dur-fast` is 0 ms, so no frame is drawn). Review round 1 swapped the ring at once. Green-up review 1 found the fade's frames built once, at the focus
change: its frame at q = 1 drew `next point: computing` over the landed row, a hover band that had gone and no
next-point pin, and the motion step's `focus-fade` strip failed against the cold render.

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
  from its anchor, hypot(w/2, 12.11/2), + 1.5 px; `in` = max(44k, the readout's need: its ink's farthest point from
  the centre, + 1.5 px, so 1 px of background stays between the readout's ink and the inner arc's 1 px ink. The ink is
  each line's em box and, on a line that carries the Varies rule, the rule: the word's advance wide, its 1 px width
  3 px under the baseline, which hangs about 1 px below the em box); markIn = max(48k, in + 0.867·4);
  the mark band's depth is 16 px (`LOUPE_BAND`) in Graha and 7 × 4.5 px (`LOUPE_SUB`) where Field holds in place;
  `out` = max(117k, markIn + depth + max(11, reach) + reach), never past 126k − 2 (the hub); `lab` = out − max(11,
  reach); markOut = max(92k, markIn + depth), never past lab − reach. So at small F the rim moves out into the hub's
  free room before the band gives way (round 1 fixed markOut at 92k and `lab` at 117k − 11, which left a 1.9 px band at
  F = 373 and no fan at 1280). The fan is drawn where markOut − markIn ≥ 16 px and every pair of lords clears at M;
  in Field (from p = 0.5, §3) only where each sub-band is ≥ 4.5 px. Unit test, Latin labels: the fan stands at F =
  377, 388, 477, 488 and 600 (its band 16.00, 16.36, 32.74, 34.25 and 44.00 px), and in Field in place at 477 and 488;
  its readout's ink (em boxes and Varies rule) 1 px of
  background inside the drawn inner arc's ink (`inst-fr`, 1 px), its lords between the band's outer arc and the rim by
  0.5 px (radii read from the drawing, not from `loupeRadii`). Layers review 3 found the Varies rule under
  `undetermined` 0.5 px from the frame's ink at 1440 under an unknown time (one device row of background at 2×): the
  need counted the em-box corner alone, with 1 px to the arc's centreline. Under Devanagari labels the unit test's text widths (`testTextWidth`, wider than the app's
  Noto Sans Devanagari for the short forms) record the fan at F = 600, 488 and 477 and none at 388 and 377 (band 11.39
  and 8.78 px), and there it holds the readout inside the hub; with the app's fonts the e2e reads the fan at F = 477 (M = 3) and 377
  (M = 5), beside the classic scroll bar, with the frame caption's sign in the label script (§13; before SCOPE C12 it
  read F = 473, M = 4, and 373).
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
  The word's rule hangs under it (3 px under the baseline, 1 px), so the third line stands further down than the
  readout's pitch: its em box at least 1.5 px (`VY_CLEAR`) under the rule's foot (`RO_STEP_VY` = 0.969 em + 3 + 0.5 +
  1.5 = 14.69 px from the word's centre to the third line's, against the 13.11 px pitch above it), the three lines
  centred as a block. Review round 1 kept the 13.11 px pitch, which left the rule's foot 0.08 px inside the next em
  box: under Devanagari labels the reph of सूर्य and the i-mātrā of शनि began one device row (0.5 px) under the rule
  and touched it at 1× (shots 77 and 87 of `S10-lane-rev1-r1`).
  The word is wider than a figure, so the readout's arc moves out: with the unit test's text widths (wider than
  Inter for this word) to r = 38.14 px, which leaves the fan's band 10.31 px at F = 377 and 12.91 at 388 (the
  reference chart's unknown state; 10.46 and 13.06 for Chennai 1980), under the 16 px it needs, so the fan stands down
  there by the rule above (the readout alone in the hub, no lords, no `loupe ×`; its graha's run titled with the cell
  and the slots' lords, SCOPE C11 (3)); at F = 477 and 488 it stands with its seven sub-bands. With the app's fonts the e2e records where it stands at 1280
  (§13). The wording is the spec's; the fan's rule is unchanged; a smaller hub word would need a ruling.

## 5. Śodhana counts (2A-2)

A stepper in the title row, after the Graha | Field switch: the app's small button (`.btn.small`, pressed `.btn.on`:
the accent wash and border), so it reads as a control of its own and not as the switch's label (the grid's own
`Śodhana` is a label span before its segmented control; round 2 drew the field's as an unboxed word in the same place).
Its label is the word `Śodhana` in every step, so its width never moves; the step is in its name (§8), `data-step`
(`rest`, `bav`, `trikona`, `ekadhipatya`), its title and the field's top-right caption (`numeral, bar = Su · after
trikoṇa`). Śodhana has two reductions, trikoṇa then ekādhipatya (BPHS's aṣṭakavarga śodhana; T1-05 Derive's step 1
and step 2; the frozen prototype's `step n of 2`); raw BAV is their input, not a step. So the titles, in Latin letters
(§8: a title cannot tag an IAST run), are `Reductions: raw BAV, before the reductions`, `Reductions 1 of 2: after the
trine reduction` and `Reductions 2 of 2: after the same-lord reduction`, each followed by `(D next; ⇧D back)`; at rest
`Reductions: step the numerals through the focus graha’s raw BAV and its two reductions (D; ⇧D back)`. Green-up review
1 found them `Śodhana 1 of 2: after trikoṇa` and so on, as this paragraph then prescribed against §8.
Review round 1 counted raw BAV as a step (`Śodhana, step 1 of 3: raw BAV`, then `2 of 3`, `3 of 3`), a third
reduction that does not exist. Round 2 wrote the step in the label (`Śodhana · after ekādhipatya`), which at 1280 (a
405 px card, about 14 px to spare in the title row at rest) pushed Copy as text and Collapse out of the card and cut
the switch. The prototype's `0/2` count stays out of the label for the same room; the title and the name carry it.
`D` goes rest → raw BAV → after trikoṇa → after ekādhipatya → rest, `⇧D` back. While stepped, the sign band's numerals and the bars show the focus graha's BAV
row of that step (`bav`, `trikona`, `ekadhipatya`: the engine's), the lanes are 0–8, the mean circle goes, and the
top-right caption names the step. A numeral that the step changed is `.kx-chg` (600); one it left is `.kx-same` (400
`--text-3`), its title saying so (`Aries: Jupiter’s BAV after the trine reduction, 4, unchanged`; a changed one ends
`was 6`; the raw step's `Aries: Jupiter’s raw BAV, 6`; one the engine lists, `Aries: Jupiter’s BAV after the trine
reduction, undetermined`, the word after the separator its value would take). The words name each step as the tradition does: the raw
row is the bhinnāṣṭakavarga (`raw BAV`), the reduced rows are that BAV after the trine (trikoṇa) and the same-lord
(ekādhipatya) reductions, never `BAV` alone (round 1 titled a reduced numeral `Sun’s BAV raw BAV` and the readout
`Su BAV 2` for a reduced value). Under a reduction every ring's cell is named raw, its hit target and its spoken
words alike (`cellName`'s `reduced`): `Aries: the Sun’s BAV after the trine reduction, 1, was 5; the Sun’s raw BAV in
Aries: 5 points; slots with a point: …`, and in Field each of the seven cells of the sign so. Review round 1 named the hit
targets `Sun’s BAV in Aries` under a reduction, while the readout said `raw`, and put `raw, ` before the first of
Field's seven cells only.

**One Śodhana with the grid's.** The grid's `Śodhana` control (Raw, Trikoṇa, Ekādhipatya) and the field's stepper are
one state, the tab's `segment` (R-Q): the grid shows the step's table (Raw for rest and for raw BAV), and a choice in
the grid sets the step (Trikoṇa and Ekādhipatya theirs; Raw keeps raw BAV where the field shows it, else rest). Round
1 kept them apart, so the grid could show trikoṇa beside a raw field.

**Under an unknown birth time** Śodhana is offered as the grid offers it: each step's numeral is undetermined by its
own engine key (`ashtakavarga.<table>.<P>.<s>`; the engine leaves some trikoṇa and ekādhipatya cells unlisted, so they stand), drawn
as the Varies rule, and its `was` is said only where the step before is determined (§9). Not offered under F = 320
(`HUB_F`, a field too small for the hub's lanes), and the Stamp (§16) with it: a note `no Stamp, Śodhana` (T1-05
States) then stands in their place, its title `The field is under the 320 px the Stamp and the reductions need.`
(Latin letters, §8: a title cannot tag the IAST `Śodhana`; layers review 3 found it there). No card size the view
lays out is that small; the opened card always offers both. Review 2 of the layers found the note `no Śodhana` alone,
where the Stamp is withdrawn too.

A press of the stepper (a click, or `Enter` or `Space` on it) says the step as `D` does (`Numerals: …`, §8), so the
two routes to a step give the same words; layers review 3 found the press silent, its only signal the button's name,
which a screen reader does not reliably read again after a press.

## 6. Captions (the body's corners)

TL: `Sky · Meṣa top` (`circleCaption`; under Devanagari labels the sign is the label script's, `Sky · मेष top`, tagged
`sa-Deva`, and under Lagna left `Sky · <Lagna> east`, as the wheel's own caption names its frame); then Graha `BAV of
Su · 48 points`, Field `outer to inner:` and the seven abbreviations (the focus 600); then, while the loupe's fan is
drawn, `loupe × M` (§4); last, after ekādhipatya without a trace where the occupants setting counts the nodes,
`nodes` and the shared Unverified Badge (§15; SCOPE C128): `nodes`, the hub's compact form of `nodes count`, since the long form
beside the right rows moved the field (in the unit metrics it met the key row at 1280 and took the right stack two
lines down, and at 1440 it moved the centre 2.8 px). That row stands 1 px lower than its line (`CHIP_DROP`), so the
Badge's outline, 1 px past the em box, keeps 1 px of background from the em box of the row above (the rows are 14 px
apart, the outlined chip 14.11 px tall), and the field's fit reads its box to the outline's foot. The rows reserve it
as every other state, and with it the field stands where it stood (F, the centre and the body's height unchanged at
F = 600, 488, 477, 388 and 377, Latin and Devanagari labels, the bands on and off). TR: `stroke = a point from the kakṣyā’s lord` (`rekha-bindu`: `stroke = a point from the
kakṣyā’s lord, dot = none`; round 2 dropped the lord's words there, the words that give the key its meaning; layers
review 3 found `slot’s lord` drawn beside `kakṣyā of Mo` and `Kakṣyā 8 × 3°45′` on the same card: `slot` is the
spoken gloss of the drawn `kakṣyā`, §8, and is never drawn); `numeral, bar = SAV` (Śodhana: `numeral, bar = Su · after trikoṇa`); a mean swatch, `mean 28.0`
(`truncFixed(Σ/12, 1)`, R-I), a lane swatch and `lane = 56` (Śodhana: the lane swatch and `lane = 8`); with the bands
on, a band swatch and `SAV 25 and 31`; where any contributor's slots are open, a dotted swatch and `may hold a point`;
where some numeral of the step is undetermined (§9), `undetermined` drawn as the shared Varies mark itself: the word
over its dotted rule 3 px under its baseline, as the readout draws it (W16), titled with the shared undetermined title,
with no swatch beside it. Every other swatch stands on its row's centre (± 0.5 px). Round 4 drew a dotted swatch
before the word 3 px under the baseline, 6.5 px below its row's centre and outside its text box. The rows reserve the widest of every state (any focus, step and M), so the field never
moves with the state. Each line's runs are separate texts a
word space apart (a swatch 3 px before its words); the word space is measured as `0 0` less `00`, since a space
measured alone reads 0 (the kit's SVG probe drops a space at a line's ends; round 2 drew `Sky ·Meṣatop`). An IAST run (`Meṣa`, `trikoṇa`, `ekādhipatya`) is its own text
tagged `sa-Latn`, a Devanagari one `sa-Deva`. The left rows start at the body's left edge (x = 0) and the right rows
end at its right edge (x = W), so caption text stands on the card's 14 px rail with the title and the rule line (C12,
§12: the column has one left edge); the drawing does not clip (`overflow: visible`). Green-up review 2 found every row
1 px inside the edges, the captions' stems 1.5 css px right of the rule line's. A right row moves down a line while it
would meet a left row on the same line (16 px between them). F is the largest field ≤ min(600, W, H) whose rim clears every caption row's box by 4 px;
the drawing then stands as high as the rows allow, 10 px (`CAP_HUG`) from the rim where the body has room, its slack
below. The body's top edge counts as a row: in the opened card the caption rows stand beside the F = 600 field, and
round 4 drew its rim 0 px from the body's top, against the card's title row. The opened body is therefore 610 px at
least (F + CAP_HUG), and the card's height follows it (`fitHeight`, §1).

## 7. Checks (fail closed)

`SAV sum 337` (`checkSav`, the engine's `expectedTotals.sav`; 335 under `bphsLiteralText`), `BAV
48/49/39/54/56/52/39` (`checkBav`, labelled as T1-05 writes it, with the totals of the variant in force: Ju 54 under
`bphsLiteralText`; the kit's label `7 BAV totals` hid them), `7 × 96 kakṣyā` (`checkKakshya`: 96 slots a ring, marks =
the BAV row's total). The label is what the line draws; each check's words (the kit's `text`) are one wording wherever
they stand, heard in the rule line, its title, the spoken list and Copy as text: `SAV sum 337: holds`, `BAV totals 48,
49, 39, 54, 56, 52 and 39: holds`, `7 rings of 96 slots: holds` (`fails` where it fails). Port-C wave 4 found two (IK's
request #22): the line heard and titled `BAV 48/49/39/54/56/52/39: holds` and `7 × 96 kakṣyā: holds` while the list
said the words.
`invariantsOk = false` withholds too (`engine checks`: `the engine reports that its own BAV and SAV checks failed`).
A failure withholds the drawing: `Instrument withheld: … The table beside is the engine's output.`

**The rule line** (the kit's `RuleLine`): `Rule · <what> · <source>`, the tags, the checks. Its `what` is `Kakṣyā 8 ×
3°45′ in the order Sa Ju Ma Su Ve Me Mo As · ring = whose BAV · stroke = a point from the kakṣyā’s lord`, short form
`Kakṣyā 8 × 3°45′ · stroke = a point`. The order's lords are written as the captions and the readout write a graha
(KxInput `labels.lord`, the label mode's `grahaShort`; model `ruleWhat`): `Sa Ju Ma Su Ve Me Mo As` in the Latin
label modes, and under Devanagari labels the names, `in the order शनि गुरु मङ्गल सूर्य शुक्र बुध चन्द्र लग्न`, a
Devanagari run the kit's line tags `sa-Deva` (`ruleRuns`), as the caption `outer to inner: शनि गुरु …` names the rings
(§8's names under Devanagari; W17: one card names one list in one script). The drawn line and its title keep this
`what`. Heard (the kit's `whatSaid`, IK.md §11: the line's screen-reader words), the order is the English names in
every label mode, as the spoken list and Copy as text say it (§8: a list of names keeps the bare names; a screen
reader reads `As`, `Me` and `Ma` as words): `Kakṣyā 8 × 3 degrees 45 minutes in the order Saturn, Jupiter, Mars, Sun,
Venus, Mercury, Moon, Lagna · ring = whose BAV · stroke = a point from the kakṣyā’s lord` (model `RULE_SAID`). Review
2 of wave 4 found the card passing no `whatSaid` after IK had landed it, so T-A11Y's record heard `in the order Sa Ju
Ma Su Ve Me Mo As`, and found the drawn order in Latin codes under Devanagari labels beside the captions' names. The
unit test reads the drawn and the heard words under Latin and Devanagari labels; the e2e reads the heard rule in the
accessibility tree, and the line under `labels=hi` in every mode: at 1440 in place the short statement, the order in
its title, and in Field at 1280 the opened card's line drawing the whole statement with the names and its source
(§13, review 2 of wave 4). The tags are the
Settings catalogue's words, never a setting's code (ruling 14; round 2 printed `BAV bphs` and `glyph digit`): `BAV
BPHS` (`BAV Varāhamihira`, `BAV BPHS literal text`), titled `Setting in force. Bhinnāṣṭakavarga tables: BPHS.`, and
`empty = blank` (`rekha-bindu`: `empty = dot`, the prototype's words), titled with the setting (`Prastāra marks: The
digit 1.`) and what the field draws in an empty slot. The titles carry no spec section: the host's developer-string
check rejects `§` in any visible text or title. Their order is the BAV tables in force, then a Śodhana step's rules
(§15), then `empty = …` (model `ruleTags`, the step's rules its third argument): the ladder moves the tags from the
last, so the display's convention goes to the title before the reduction's rule the drawn numerals follow. Review 1 of
wave 4 found the step's rule last, so at 1440 after trikoṇa `two zeros: no change` (128 px) went to the title while
`empty = blank` (90.9 px) stayed drawn beside 58 px spare: room for the rule in its place. The Aṣṭakavarga view's `Tables` label reads the same lookup (`settingWords`).
The line is fitted by the kit's ladder alone (IK.md §11), in SCOPE C72's give-way order, the citation outranking the
tags and the checks: the checks fold behind the first, then to their count `3 checks` ✓ (titled with each check's
words, `SAV sum 337: holds; BAV totals 48, 49, 39, 54, 56, 52 and 39: holds; 7 rings of 96 slots: holds`; the card's own one-item form
and its `checksSummary` are gone with the forms); the tags
take their short forms; the tags move to the title one at a time from the last, the first (the BAV tables in force)
drawn longest, then all of them (the kit keeps a Badge drawn on every rung; this line carries none, below); the source moves to the title, and the tags
are drawn again in the room it leaves (in their words, short, then moved the same way); the `what` takes its short
form, the tags again in their words, short, then moved; `Rule` alone last (IK.md §11's rungs that move the tags from
the last, `TagsForm` `{ kept }`; wave-3 review 2 found this paragraph, and the e2e's check, still moving them all at
once). The card passes every tag and every check, so a tag the
line has no room for is in the rule's title and heard there (`…; tags: BAV BPHS (Setting in force. Bhinnāṣṭakavarga
tables: BPHS.); empty = blank (…)`), never dropped. Śodhana's `nodes count` is a setting tag like the step's rules,
titled with its setting, whose words say that no published chart decides it (unverified), and heard `in force: nodes
count` (until the close-out wave's fix after verify 2 its words were `nodes occupy`, beside the hub's `nodes count`:
W17 words one setting one way). The line carries no Unverified Badge (SCOPE C102: a Badge stands next to the words of what it qualifies, never
directly after another author's tag; SCOPE C118: a Badge whose subject is the rule's statement never stands on the rule
line, and `shodRuleTags` pushes no unverified tag; IK.md §11): until the close-out wave the tag was the kit's Badge, drawn
`Unverified` alone on every rung while the ladder moved the other tags, so it stood directly after `rules (3)` at 1440
and directly after the statement `Kakṣyā 8 × 3°45′ · stroke = a point` at 1280, and read as the Śodhana rules, or the
tradition's kakṣyā division, unverified; the tag's words were drawn nowhere on the card. The Badge stands in
the hub beside `nodes count`, where the nodes as occupants change a pair, and, without a trace, in the top-left rows
beside `nodes` wherever the setting counts the nodes (§6, §15), as the River's stands in its caption band beside
`double transit`.
A tag's words, short form and title take the display's numerals, as the checks do (`Prastāra marks: The digit १.`,
`rules (३)` under Devanagari numerals): a tag the ladder moves is read and heard as the rule's own words, where the
wave-3 e2e found the catalogue's `The digit 1` in Latin digits (the host step's numerals check).
Before SCOPE C72 the card kept three forms of its own around the kit's ladder (the checks as one item; the `empty = …`
tag left out; the terse statement `Kakṣyā 8 × 3°45′`), stepped by the `what` box's width as the kit's first rung laid it
out. Under C72 the first two are the kit's own rungs, and the second dropped the tag from the title too; the box is
only as wide as its words, so a sub-pixel difference from `ruleWidth` could step a form (IK's request, green-up wave
3); and the terse statement is never reached: the short statement's `Rule · Kakṣyā 8 × 3°45′ · stroke = a point` has
room beside the count in the narrowest card the view lays out (405 px; below 1280 CSS px the
inspector becomes a drawer and the card widens), so the forms are gone and the kit's last rung, `Rule` alone with the
whole rule in its title, stands only for a card narrower than any the view lays out. The line follows the card's
width, not the window's: the e2e's classic scroll bar (11 px) makes the cards 505 px at 1440 and 405 px at 1280 (516
and 416 with overlay scroll bars). The e2e's title-row check asserts, step by step, the statement whole or short,
unclipped, every tag drawn or in the title, and no Badge on the line (C102); that the rung is the ladder's first that fits (where
tags are in the title, the room beside the statement, as the e2e lib's `ruleRoom` reads the kit's fit, is less than
the first of the moved tags, the one the rung before keeps drawn, takes short as a chip with its gap and margins, 1 px
allowed for the kit's SVG probe); and, at 1440 at rest and in raw BAV, the short statement with both tags drawn and
none moved. It prints the rung, the room and, where tags are in the title, what that first moved tag needs and how
much more that is than the line has (`the first needs N px, M px more than the line has`; wave-3 review 2 found `N px short` beside `S px spare`,
where `N` was all the tags' need, read as a contradiction). Measured there (the close-out wave's fix after verify 2, runs
`S10-w5-fix2-r1` and `-r3`, the same figures in both), with the step's rule before `nodes count` and `empty = …`: at 1440 the line sets the short
statement and `3 checks` with `[BAV BPHS] [empty = blank]` drawn in their words at rest and in raw BAV (58.0 px
spare); after trikoṇa `[BAV BPHS] [two zeros: no change]` drawn and `empty = blank` alone in the title (20.9 px
spare); after ekādhipatya `[BAV BPHS] [rules (3)] [nodes count]` drawn and `empty = blank` in the title (6.4 px
spare; as `nodes occupy`, until verify 2, the tag took 90.0 px against 87.8 spare and stood in the title). At 1280
`[BAV BPHS]` drawn and the rest in the title in every step (after ekādhipatya `Śodhana rules (3)`, `nodes count` and
`empty = blank`: 48.9 px spare, where the rules' short chip takes 61.1). Review 1 of wave 4 (run `S10-w4-fix1-r1`) measured the Unverified badge drawn after `rules (3)` at 1440 and
alone after the statement at 1280, which C102 rules out (above). So the first tag, the BAV tables in force, is drawn
wherever the line has room for it, and a step's rule before the display's convention. Wave-3 review 2 (run
`S10-w3-b3-r3`) measured the old order: after trikoṇa at 1440 `[BAV BPHS] [empty = blank]` drawn and `two zeros: no
change` in the title, after ekādhipatya `empty = blank` and `Śodhana rules (3)` both in the title. The opened card's line (1280, 901 px) keeps the whole statement and its source, the tags in its title and
`3 checks` (shot 203). Wave 3 (run `S10-w3-r2`) measured the tags in the title at 1440 at rest too: that was the
ladder before IK gave it rungs 6–11, which draw the tags again once the source is in the title (IK.md §11; review 1
of that ladder found the line at 1440 with about 225 px empty between the statement and its checks), and the step
then took any rung, so it passed the tags moved with room for them. The checks' own words stay in the spoken list and
Copy as text.

## 8. Keys, roles and words

- One Tab stop: the cells (sign × ring) are the roving cells of the kit's grid (IK.md §4 Grid; `data-key="<g>:<s>"`).
  The drawing is a `grid` named `Slot field, …` (below); each drawn ring is a `row` (`data-row="<g>"`: one in Graha,
  seven in Field, outer to inner as `↑`/`↓` walk them), its twelve cells `gridcell`s in sign order Ar to Pi (the order
  `→` walks), one Tab stop for the grid. The kit sets the roles; the card's `hitProps` give each cell its target box,
  its roving `tabIndex` and its handlers, no role. Review 1 of the layers left the cells flat `role="button"`
  targets pending the kit's rows. `←`/`→` sign
  (sky order, Pi to Ar), `↑`/`↓` ring, in the field's ring order outer to inner (`↑` outward, `↓` inward: Sa Ju Ma Su
  Ve Me Mo; in Field the drawn rings, in Graha a preview of that graha's ring), `Enter` or `Space` makes the cell's
  graha the tab's focus object (never gated: with single-key shortcuts off they still select, and the e2e presses
  both there, each on a previewed ring), `G`, `D` and `⇧D` (D29: with them off these do nothing and say nothing, which
  the e2e reads from the live region; while the Stamp runs they step it, §16), `Esc` closes the opened
  card (only while it is open), ends the Stamp (while it runs) or ends Graha's preview (only while there is one, and only
  in Graha). `D`, `⇧D` and the Stamp's `Esc` work from the card's own controls too (the mode switch and the two
  steppers, whose titles name these keys), so a press of `Stamp` or `Śodhana` can be followed by `D` without a move
  into the drawing, and `G` from the mode switch, whose options' titles name it; there the keyboard stays on the
  control. Review 2 of the layers found the steppers' titles naming `D`, `⇧D` and `Esc` while only the drawing heard
  them; wave-3 review 2 found the switch's options titled `(G)` while the switch did not hear it. While the Stamp runs
  `D` steps the Stamp, so the Śodhana stepper's title names no key then and says what a press does (`…; a press ends
  the Stamp`, §16); wave-3 review 2 found it naming `D` while the Stamp took it. The controls' titles name a plain key only while it acts
  (D29, as the spoken keys line, below): with single-key shortcuts off they drop `G`, `D` and `⇧D` and keep `Esc`,
  which the kit never gates (`One ring: the focus graha’s`, `Seven rings: opens the field across the row (Esc
  closes)`, `Reductions: step the numerals through the focus graha’s raw BAV and its two reductions`, `Stamp: build
  the ring from its eight contributors, one step at a time (Esc ends)`, a step's words then `(Esc ends)`, `Stamp: in
  Graha`; `modeTitle`, `shodTitle`, `stampTitle`, unit-tested beside `keysWords`). Green-up review 2 found them naming
  `G`, `D` and `⇧D` with the setting off. The ring order is the drawing's, not the grid's row
  order beside it (Su Mo Ma Me Ju Ve Sa): the keys walk what the eye sees, ring by ring. At either end `↑`/`↓` move
  nothing and the app's live region says why (`Saturn’s ring is the outermost`, `Moon’s ring is the innermost`; round
  4 stopped without a signal), and the spoken list's third line states the keys and the order (below).
- A click, `Enter` or `Space` on a cell selects its graha and never clears it (the host's select-only `onSelect`): in
  Graha every cell is the selected graha's, so round 2's toggle (the grid's row-head press) cleared and selected the
  graha again on each click from sign to sign. A cell is therefore not a toggle: the selected graha's cells end their
  name `; selected` (`CELL_SELECTED`), and no cell carries `aria-pressed` (round 4's `aria-pressed="true"` stayed true
  through every press, a toggle that never released). The grid's row heads keep their toggle; `Esc` clears the
  selection.
- What a key does is said in the app's polite live region (`useApp().announce`; the card has none of its own): `G`
  says `Graha: the Sun’s ring`, `Field: seven rings` or `Field: seven rings, opened across the row` (the mode it heads
  to, also inside a MORPH, §3); `D` and `⇧D` say `Numerals: `, the step's words (`stepWords`) and how far through
  the reductions it is (`Numerals: the Sun’s raw BAV, before the reductions`, `Numerals: the Sun’s BAV after the trine
  reduction, step 1 of 2`; at rest `Numerals: SAV`); `Esc` on the opened card says `Graha: the Sun’s ring, the opened
  rings closed`. A key that changes the mode or moves the cursor keeps the keyboard in the drawing: once the mode it
  asked for is committed, the cursor's cell takes the focus. Round 4 said nothing on `D` or `G` (the focused cell's
  name did not change).
- A render that takes away the cell holding the keyboard gives the keyboard to the cursor's cell on the ring now
  drawn: in Graha a table's row hover, a preview or a new focus graha redraws the ring's twelve cells under the other
  graha's keys (`Ma:0…11` for `Su:0…11`). The card notes the cell that last took the focus; when that cell is no
  longer in the page and the keyboard has fallen to `<body>`, the cursor's cell takes it (the same sign on the ring
  drawn). A keyboard that left the field (to another control, or by a click elsewhere while the cell stayed drawn) is
  never taken back. Review round 1 lost it: hovering a grid row head beside the field unmounted the focused cell, the
  keyboard fell to `<body>`, and the next arrow, `G` or `D` went to the shell.
- The Śodhana stepper is one button stepping four states, not a toggle: no `aria-pressed` (round 4's read `pressed`
  for three different steps); its name is its word and the step it is on, `Śodhana, off: the numerals are the SAV`,
  `Śodhana, raw BAV, before the reductions`, `Śodhana, step 1 of 2: BAV after the trine reduction` or `Śodhana, step
  2 of 2: BAV after the same-lord reduction` (screen-reader words, so its width never moves, §5). The visible word
  is hidden from the accessibility tree and the screen-reader words say the whole name, the word first: a hidden run
  after the visible word is positioned, so Chromium joins the two with a space (`Śodhana , off: …`, `Stamp , off`;
  green-up review 2's T-A11Y record found it). The Stamp's button is named the same way (`Stamp, off`, `Stamp, step
  3 of 24`).
- `Esc` closes the opened card from anywhere in it (the mode control, the stepper, the drawing: the card's host
  takes the key before the shell's `layer.close`, which would clear the selection with the card still open; round 4
  bound it on the drawing alone); from the drawing the keyboard stays on the Graha ring's cell, from a control on that
  control. The e2e presses it from the Śodhana stepper and from the mode switch's checked option at 1280 and reads the
  mode, the selection, the focus and the words said (layers review 3 found it pressed from the drawing alone).
- The Stamp's `D`, `⇧D` and `Esc` from its own button say each step as from the drawing (`Stamp, step 2 of 24: …`,
  `Stamp ended: the ring is whole`); the e2e reads each announcement, the keyboard kept on the button.
- Graha's preview (`↑`/`↓`) ends when the focus graha changes anywhere (a grid row head, the prastāra, the inspector),
  when the keyboard leaves the field, on `G` and on `Esc`; a table's row hover previews over it. Round 2 kept it until
  `Enter`, so a focus changed elsewhere left the field drawing the previewed ring beside companions on another graha.
- The hit layer's name is in Latin letters (below): `Slot field, the Sun’s ring`, `Slot field, Jupiter’s ring`
  (`Slot field, seven rings` in Field); round 2 wrote `Kakṣyā Field, the ring of Su`. A graha named in a sentence takes
  its article as English does: `the Sun`, `the Moon`, `the Lagna`, and `Mars`, `Mercury`, `Jupiter`, `Venus`,
  `Saturn` bare (`theWords`), in every spoken line, title, hit name and announcement (`Graha: Jupiter’s ring`, `The
  Sun’s ring is the outermost`, `the houses from Saturn that give the Sun a point`); a list of names keeps the bare
  names (`in the order Saturn, Jupiter, …`). Layers review 3 found `Graha: the Jupiter’s ring` and `the houses from
  Saturn that give Sun a point`.
- A cell's keyboard focus ring is its own sector's outline (the kit's `hitOutlined`, drawn as `.inst-hit-ring` while
  the cell has the focus; layout `cellRing`): its two arcs on the band's two edges and its two sides on the sign's two
  spokes, where the field already draws the cell's frame (the ring edges `inst-fu`, the spokes `inst-fr`), so in Field
  it outlines the one ring focused and in Graha the one sector. Each arc moves out from the band, where the band's
  mark inset (min(3k, w/4)) leaves too little, by what keeps 1 px of background between the ring's 2 px ink and the
  marks' outer corners: a mark is a strip up to 2 px wide (Graha's) with butt ends, so its corners stand √(e² + 1) − e
  past the end e of its centreline (about 0.003 px), and a broken ring is drawn in chords at most 0.5 px long, which
  come nearer the centre than the arc by their sagitta (under 0.001 px). The move is 2 + corner + sagitta − inset,
  and none where that is not positive. The close-out wave found the arcs moved out by 2 − inset alone, so the marks'
  corners came about 0.003 px inside the 2 px the ring keeps, and the ring of the cell holding the keyboard was cut at
  every mark's outer end at 1280 (F = 388 and 377; at 1440 the inset is over 2 px): the focused cell's outer arc read
  as dashes from the pin to the cell's corner, and dashes are the next point's (§14). The unit test holds the ring of
  every cell whole, and 2 px from every mark, open stroke and dot, wherever no pin and no Lagna radial comes near it,
  at every size in Graha and Field. The ring keeps 1 px of background from every ink of data near it, in its cell
  and across its edges: the marks (2 px in Graha, 1.5 px in Field, butt ends), the open strokes, the dots of
  `rekha-bindu`, the SAV bars, the Lagna radial's drawn pieces (1.5 px, butt ends; green-up review 2 found the ring
  running over the radial in the Lagna's sign, 1 device px apart at 2x) and the transit pins (§14: a pin's own ink,
  `pinInk`: the solid pin its triangle; an
  outline pin, the next point's included, its triangle grown by the outline's half width with mitred corners, as
  `stroke-linejoin: miter` paints it, every pin's corners wider than the 29° under which the default miter limit of 4
  would bevel them; the open chevron its two sides at that half width, a mitred tip and round ends). Where it would
  come nearer it is broken: the ring's centreline stops where it comes within 2 px (1 px half width + 1 px) of that
  ink, the cut found within its 0.5 px step to 0.001 px, so 1 px of background stands at each end of the break and
  not more; a piece under 4 px, twice the ring's 2 px stroke, is not drawn, so the ring stops cleanly on each side of
  a pin and never leaves a speck between two breaks (green-up review 2 found a 2.5 × 2 px accent island beside the
  open chevron pin, shot 221 at 1280, under the 1.5 px least piece a spoke uses). For the break alone, the open
  chevron's missing base counts as its ink: a strip of the outline's half width each side of the segment between its
  two ends (inside their round ends, so it moves no end of a break), and the ring keeps 2 px from it as from the
  sides. The ring therefore never runs across the chevron's opening, where it would draw the base the open pin leaves
  out: wave-3 review 1 found, at 1440 in Graha, a 6 px piece of ring between the breaks at the chevron's two ends, its
  centreline 1.22 px from the base (F = 488; shot 211 at F = 477, the transit's cell, the keys' first), so the open pin
  read as a closed triangle with an accent base and differed from the closed pins by hue alone (§14). Layers review 3 found the break
  reckoned from the pin's axis-aligned box and whole 0.5 px steps dropped, so a turned pin's break was wider on one side
  than the other. The unit test now holds every end of every break 2 to 2.01 px from the nearest ink of data (the
  Lagna radial's included), every piece drawn at least 4 px long, and, where the pin comes within 2 px of its ring, one end at least that near the pin's own ink (the other side of the pin
  may be cut first by a mark of the cell); the e2e reads the pin's mitred ink from its drawn path and holds the ring 2
  px from it at every vertex and each end within 3 px of it 2 to 2.01 px from it (the path data is at full
  precision). On Chennai 1980's Su:Sc with its time unknown (the Sun's open chevron) the unit test holds, at 1440 and
  1280 in Graha and Field (F = 488, 477, 388, 377), no piece of any cell's ring within 2 px of the chevron's missing
  base, where Su:Sc's whole ring comes within 0.59 to 1.37 px of it; the e2e holds the ring on that cell after trikoṇa at 1440
  (shot `kakshya-unknown-shodhana-trikona-1440`) 2 px from the base in its path data, and reads no device pixel of
  the ring's colour across the opening and some beside it. Only the cell that holds the keyboard is broken; the
  ring of every other cell (not drawn, `stroke: none`) is its whole outline, so a series that lands (R-R, §14) changes
  no ring, and the field breaks one ring per state, not 84. Layers review 3 found the ring 1.5 px inside the arcs (its
  ink 0.5 to 2.5 px in) touching every mark of the focused cell at 1440 and overlapping them by 0.7 px at 1280, while
  the marks end min(3k, w/4) in (2.39 px at F = 484): the focused cell read as a comb on the accent outline, and the
  first Tab lands on the transit's cell. The same review found that a landing pin re-broke the hidden ring of the cell
  under it, so the cold view switch's `standsWhereItStood` counted that ring as moved at 1280. Layers review 1 found
  the pin's base inside the ring's ink (the ring at r_out − 1.5, its ink r_out − 2.5 to r_out − 0.5; the pin's base at
  r_out − 2 in Graha), both `--accent`: the solid pin read as a bump on the ring and an outline pin as an open chevron,
  and the keyboard's first cell is the transit's sign, so this showed at the first key. Review round 1 still drew the ring on the target box below, which in Field is 24 px deep across rings about 10.9 px
  deep (k = 0.776) and took in the rings on either side (shot 191 of `S10-lane-rev2-r1`, the `Su:1` ring over the Ma
  and Ve rings). The target is unchanged: an oriented box along the sign's mid-radius (`cellBox`; `data-cell` carries
  it and the card sets it through `hitProps`), at least 24 px deep and 24 px across (WCAG 2.5.8, the kit's
  `MIN_TARGET_PX`), its centre (where a pointer is put on it) in its own cell; its own focus stroke is off
  (`.inst-hit-o`). The audit reads a target's bounding box, and a box at least
  24 px each way has a bounding box at least 24 px each way at any angle. Where the sector holds such a box (Graha's
  ring), it is the box inscribed in the sector: its inner edge 1.5 px out from r_in, as wide as keeps its inner corners
  1.5 px inside the two spokes (half width ((r_in + 1.5)·sin 15° − 1.5)/cos 15°), as deep as keeps its outer corners
  1.5 px inside r_out. Where the sector is too thin for it (Field's rings, 14·k px: the inscribed box is a few px
  deep), the box is 24 px deep, centred on the ring's mid-radius, so it spills the same into the ring inside and the
  ring outside; it is as wide as keeps its inner corners 1.5 px inside the spokes, so it stays in its sign. The readout
  names the focused cell's ring and sign. Round 2's box held the whole sector instead (2·r_out·sin 15° across,
  from r_in·cos 15°): its inner corners passed the spokes by 7.2° in Graha (about 15 px at 1440, over the neighbour's
  strokes) and its depth took in the ring inside and none of the ring outside in Field; §8 said `about 1°`, which was
  wrong. Fix round 2's first box was inscribed in Field too and failed the target audit there (`Ju:0 is 78.9 × 23.7
  px` at 1440: a cell a few px deep whose sign stands near an axis). WCAG 2.5.8's basis for Field's thin sectors is its equivalent-control exception: every cell's action (select
  the graha, link the sign) is also reached through the grid's row heads and cells beside the field, each at least
  24 × 24 px; the audit reads the target box, which the kit draws at 24 px (request to IK to read the sector too).
- A cell's name: `Jupiter’s BAV in Aries: 6 points; slots with a point: Saturn, Jupiter, Sun, Venus, Mercury,
  Lagna` (a slot is a kakṣyā; under an unknown time `…: undetermined` where the engine lists the cell, and `slots that
  may hold a point: Lagna; with a point: …` where slots are open; `Jupiter’s raw BAV in Aries: …` while the sign band
  shows a reduced row, §5). The spec's `bindus` is the app's `points` (display §8.4: a point is a rekhā; BPHS
  66.13–15).
- The spoken list (Copy as text): the frame (`Sky frame, Aries at the top, clockwise`), the slots (`8 slots of 3
  degrees 45 minutes`, the lords in order), the ring(s) (in Field each ring with its total, outer to inner: `Saturn (39
  points), Jupiter (56 points), …`), the keys as they act at this size (`keysWords`: `Keys: left and right arrows move
  sign by sign in sky order; up and down …, up outward and down inward (Saturn, Jupiter, Mars, Sun, Venus, Mercury,
  Moon); Enter or Space selects the ring’s graha; G …; D steps the numerals through the reductions, Shift D back`,
  the G and D clauses as the card offers them and as D29 lets them act: with single-key shortcuts off, `G` and `D` do
  nothing (the kit gates plain keys), so the line names the controls instead, `the Graha and Field switch changes the
  mode` (`Field in the mode switch opens the seven rings across the row, Escape closes them` where Field does not hold
  in place), `the stepper after the mode switch steps the numerals through the reductions`, and the Stamp `a step a
  press of its button`; layers review 3 found the line naming `G` and `D` with them off), the numerals' meaning with
  the mean, one line per sign, the checks. A
  sign's line says its numeral, then the cell of every drawn ring in that sign, outer to inner, in the words its hit
  target is named by: one ring in Graha, seven in Field (T-EQ for the text form: round 4 said the focus ring's alone
  in Field, six of the seven BAVs drawn and missing from the text). The shortcuts sheet lists the field's keys (the
  `Kakṣyā Field` group, `shell/keymap.ts`); the keys line stays because the spoken list and Copy as text are the
  card's text form, which says what the drawing answers to (T-EQ for the text form).
- Language (NORTH-STAR A11Y-008): the drawn IAST runs carry `sa-Latn` and the Devanagari ones `sa-Deva`. A hit name
  (`aria-label`), an SVG `<title>` and a spoken `<li>` cannot tag a run, so their words are Latin letters only (English
  names and the app's codes: `BAV`, `SAV`, `slot`, `after the trine reduction`, `after the same-lord reduction`), and
  they say angles in words, never with ° ′ ″. Terminology (ruling 14): each spoken word is the English gloss of the
  drawn term, one to one: `Aries` for Meṣa, `Sun` for Sū/Sūrya, `slot` for kakṣyā (the spoken list's first line says
  `each sign in 8 slots of 3 degrees 45 minutes`, the kakṣyās), `the trine reduction` for trikoṇa śodhana, `the
  same-lord reduction` for ekādhipatya śodhana, `7 rings of 96 slots` for the check drawn `7 × 96 kakṣyā`, `the north
  node` and `the south node` for Rāhu and Ketu (the IAST is not Latin-only, and the host's spelling check rejects the
  ASCII `Rahu`), `Reduction branches` for Śodhana's. No title names a spec section, with or without `§` (review 1 of
  the layers found `S A5` and `the Ekādhipatya setting` in the convention chip's title, and `Rāhu` in a numeral's). IK
  now renders each spoken `<li>` through `Txt`; the spoken words stay the English glosses by ruling 14, so no IAST run
  is left there to tag. The control names follow the same rule: the mode switch's group is `Slot field mode` and the
  note's title says `the reductions`, not `Kakṣyā Field mode` and `Śodhana` (layers review 3). The sign labels carry no title (the grid's column heads give the sign's
  forms); the Varies rule under the working Lagna's abbreviation carries the Lagna's unknown-time title. The steppers'
  titles are Latin (`Reductions …`, §5; `Stamp …`, §16), and so are the words the rule tags and the conv chip add to
  a setting: a tag's title is the kit's `Setting in force. <item>: <value>.` (the setting named as Settings names it,
  `settingWords`) and the rule in English (`In the trine reduction, a trine with two zeros.`, `In the same-lord
  reduction, the empty sign of a pair greater.`, `In the same-lord reduction, a pair equal with one sign occupied.`);
  the chip's ends `(a convention: the setting in force for a pair equal with one sign occupied, in the same-lord
  reduction)` (§15), the same words as that tag's. Green-up review 1 found `Trikoṇa, a trine with two zeros.` and
  `Ekādhipatya, equal with one sign occupied.` in the tags' titles, and the chip naming the setting a third way (`the
  same-lord reduction setting`). The unit test reads every stepper title, every rule tag's words and the chip's for
  IAST marks; the catalogue's item and value it leaves to the catalogue, whose names are IAST (`Trikoṇa: two zeros`):
  ruled (SCOPE C57), catalogue names in IAST stay as proper names in titles.
- Names under Devanagari (host W2 rule: a graha is written by name except in a chart's cells): the captions, the
  readout and the rule line's kakṣyā order (§7) write a graha's name (`grahaShort`: शनि, गुरु, …; the rule line heard
  in English names); the loupe's eight slot labels are a chart's cells and
  write the short form (`slotLord`, `pointAbbr`: श, गु, …), since a name does not fit a slot at the loupe's
  magnification (M = 6 would have to fall for गुरु). The host step allows those cells (`text.kx-lord`).
- The rule line's source names the classical texts of the kakṣyā order: `Phaladīpikā 23.16–19; Sūrya Siddhānta
  12.31` (as `docs/spec/transits.md` §6.1 lists them; the code comment keeps that reference). Round 1 cited the
  internal section (`transits section 6.1`). The source is the engine's `kakshyaSource` (AV4, §17), set as the engine
  gives it under either numeral setting: a citation keeps its Latin digits (SCOPE C23), drawn, in the rule's title and
  in its spoken words (§17).
- The card's accessibility tree (the kit's `axTree`, T-A11Y's record for IQ's VoiceOver pass) is logged in Graha and in
  Field and held to these roles: one named drawing (the grid `Slot field, the Sun’s ring`, `Slot field, seven rings`),
  the `Slot field mode` radiogroup, the Śodhana and Stamp buttons named with their step words (`Śodhana, off: the
  numerals are the SAV`, `Stamp, off`, no space before the comma) and no unnamed group. Green-up review 2 found the
  step without it.

## 9. Unknown birth time (R-K)

The engine lists each prastāra cell whose bindu the birth time changes (`ashtakavarga.prastara.<P>.<C>.<s>`, listed
exactly where that bindu differs across the day's span; SCOPE C9, IR-AV §6.5) and each contributor whose sign it changes
(`ashtakavarga.prastara.<C>`, the union of its cells). A slot is open exactly where its cell is listed: a dotted
`--caution` stroke (`.kx-rk-o`, dash 1.5/2) titled `may hold a point` in place of a mark or a dot; every other slot,
a listed contributor's fixed cells among them, is drawn as the engine gives it (C9: a cell the tradition fixes for the
whole day is never drawn open). `kxInput` reads the cell key in one place (`open(g, c, s)`), and the ring's and the
fan's slots, `data-slots`, the cell names, the transit pins (§14) and the Stamp's drops (§16) all read it; the
contributor key (`moves(c)`) says only whose sign varies (the hub's `Mo sign varies`, the Stamp's turn, the spoken
sky line). On the host step's unknown-time chart (1980-03-15) the contributors are the Lagna and Saturn (`As`, `Sa`:
Saturn crosses from Kanyā into Siṃha that local day, Lahiri 150.0169° at 1980-03-14 18:30 UT and 149.9772° at 03-15
06:30 UT); on the kakṣyā step's Chennai 1980-03-16 (the Moon leaves Kumbha that day, `moonSigns` [10, 11]) the Moon
and the Lagna. Round 4 wrote the Lagna's alone for the first. The Lagna takes every sign in a day, so each of its cells
whose ring gives it some houses and not others is listed; the Moon and Saturn move one sign, so many of their cells
are fixed. On 1980-03-16 (the Moon in Aq or Pi) the Moon's slot in Sg on the Sun's ring holds a point all day (Su←Mo
gives houses 3, 6, 10 and 11, and Sg is the 11th from Aq and the 10th from Pi), so `Su.Mo.8` is not listed and the
slot is solid; by hand from `BAV_BPHS`, 34 of the Moon's 84 cells are fixed that day, 12 of them a point, and 50 open
(the unit test holds the three counts against the engine's keys). (Review round 1 gave the Moon's slot in Ge as the
example: Ge is the 5th from Aq and the 4th from Pi, fixed on five rings, but on the Me ring a point only from Pi
(Me←Mo gives the 4th, not the 5th) and on the Ju ring only from Aq (Ju←Mo gives the 5th, not the 4th).) On the host's
1980-03-15, 44 of Saturn's 84 cells are fixed; on the Sun's prastāra Su←Sa (houses 1, 2, 4, 7, 8, 9, 10 and 11) puts
a point in Vi Li Sg Pi Ar Ta Ge Cn from Vi and in Le Vi Sc Aq Pi Ar Ta Ge from Le, so Cn, Le, Li, Sc, Sg and Aq are
listed, Ar, Ta, Ge, Vi and Pi hold a point all day and Cp none (provenance: derived by hand; the unit test holds the
engine's keys to it). Before green-up review 1 the field read the contributor key alone and opened every slot of a
listed contributor, so on the green-up's shots every Moon and Lagna slot was dotted, Sg's on the Sun's ring included.

**The prastāra beside the field** marks the same cells: a listed cell (`td.ud`) prints no point and no fill, only the
shared Varies mark (a figure space over the dotted 1 px rule, the view's `.vy`, W16), titled with the shared
undetermined title (`The birth time is unknown: this holds at some times of that day and not at others.`) and said
`undetermined, varies with birth time`; a fixed cell prints its point as the engine gives it; the row head keeps the
Varies mark of its contributor key and the row total stands (the contributor gives a fixed number of points). The view
reads `avMarks(chart).prastaraCell(p, c, s)`, the exact cell key. Green-up review 1 found the cells printing their noon
points under a marked head while the column sums under them were marked as varying (a noon value shown as known: R-K,
W8, W14). Were the whole record flagged (`avMarks(chart).whole`), every slot of the field would be open and every
value undetermined; the prastāra then marks its row heads as a record judged whole and no value (W14). A ring's
`data-slots` writes `o` for an open slot, so the drawing's data holds no noon value either (T-EQ reads the prastāra's
undetermined cells the same way).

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
T1-05 States asks the sign-band numerals to read `undetermined`; accepted (SCOPE C11 (2)) on its condition: the rule's
title and spoken name say `varies with birth time`.
Orientation is Meṣa top (no Lagna to put east). `noonScan` is registered for the e2e's `noNoonValues`, in the display's
angle rule, script and label mode (`noonScan(chart, angleFmt(display), display.labels.script, mode)`, as strata passes
it), so the scan looks for the values as the page writes them.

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
second label of the same two facts would stand at the rim, where the sign band's abbreviations are. Accepted (SCOPE
C11 (1)) on its condition: the readout names the hovered ring.

T-TRAD also reads the Chart form (the companion's rāśi chart, under the field card) at 1280 × 800 and 1440 × 900: its
title stands under the field card, at the card's left, and a scroll of the workspace brings it whole above the fold,
the time bar's top. At the workspace's top it stands under the bar (§1: 51 and 6 px), which the check prints; the fold
is given up for it, accepted and recorded (SCOPE C57). Green-up review 1 found the check reading `innerHeight` as the
fold, the time bar and the status bar included. Its manifest (the kit's `traditionManifest`, IK.md §16) is read where
the reader meets the form: the workspace scrolled at 1280 × 800 to bring the title whole above the bar (the longest
scroll, about 59 px; kept across the resize to 1440 × 900, where the form stands higher), so the kit's in-view rule
(at least 24 px each way) reads the form it would otherwise find wholly under the bar; then the same manifest with
the card collapsed at the workspace's top, which the form must equal (the form unchanged by the card). Review 1 of
wave 4 found the manifest read at the workspace's top, `405 × 0 px shown` at 1280, and its record thrown away; the
step's own check above called that state accepted, so the two contradicted each other.

The grid's and the prastāra's manifests are read under the IAST labels, the language their record (below) was
captured in (`Su Sūrya`): the step sets that language before it reads them and puts back the language the run left.
Detail-QA round 1 found a targeted run reading `Su Sun` there, after the Overview step, which ends on English.

T-STATE (IK.md §16, ruling I7): Graha, Field, Śodhana after trikoṇa and the Stamp at step 21 are each covered under
the five states (the second chart, `test/fixtures/instrument-states.json` `secondChart`, saved and opened afresh on
Strength · Aṣṭakavarga; Devanagari labels; the unknown time, Chennai 1980-03-16; the polar place, Tromsø 1995; reduced
motion), the grid (`section.av-main`) the companion the noon scan reads, and each mode × state held to T-EQ: the field
against the grid and the prastāra as drawn (the SAV numerals, or the focus graha's row after trikoṇa, and the
prastāra's graha's ring; at the Stamp the ring's stamped slots, the Moon's and the Lagna's set aside), then against the
engine's Aṣṭakavarga for the chart the tab shows, each value by its own key (an undetermined one the Varies rule, an
open slot where its cell is listed, ruling C9), every ring in Field, and at the Stamp the Moon's strokes into exactly
the signs its prastāra column marks or the engine lists open. Under the unknown time the noon scan reads the inspector
at a focus too (the kit's `o.focus`, required since IK's review 2): Enter in the drawing selects the focus graha's ring,
which never clears (§8). Review 1 of wave 4 found no setter for the second chart, no companion and no T-EQ under any
covered state.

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
- The view's steps run with the app's clock frozen at the Kakṣyā steps' instant (`freezeAt(FROZEN)`, I5), so the
  field beside the grid draws the same transit pins and next point in every run's shots; it changes no check.

- Unknown time, the prastāra per cell (C9, §9): the step reads, in each contributor row of the prastāra shown, the
  undetermined cells (`td.ud`) and holds them to the engine's cell keys `ashtakavarga.prastara.<P>.<C>.<s>` (none where
  the record is judged whole), each dotted, titled with the shared undetermined title, said `undetermined, varies with
  birth time` and drawing no point. An added check; the row heads' check stays as it was. Green-up review 1 found the
  step counting the heads only (`prastāra heads 2/8`).
- Devanagari numerals: the scan for Latin digits leaves out the kakṣyā order's citations as it leaves out `BPHS n`
  (SCOPE C23: a citation keeps its Latin digits everywhere). The field's rule line keeps `Phaladīpikā 23.16–19; Sūrya
  Siddhānta 12.31` in Latin digits, drawn and in its spoken text (§8), and each work's name is its own tagged run, so a
  text is read with the one before it.

Nothing else changes. SCOPE C10 rules that these changes stay and that every value, count, name and order check of the
step stays as it was: the diff against the pre-port step (the fix rounds' and this round's) changes only the geometry
anchors above and adds checks; no value, count, name or order check is removed or loosened.

## 12. Not built here, and requests

- Built since 2A-2: §14–§17. Not built: AV5 (the SAV day ranges, later). The loupe's default sign reads the chart at
  the instant, not GO1's sign spans (§14): accepted (SCOPE C57).
- The orchestrator (INSTRUMENTS-PORT §6.2 Performance, T1-05 Data): ruled (SCOPE C57). The loupe's default sign reads
  the chart at the instant (the gocara table's `kakshyaRow` on the chart the pins already ask; IR-SKY R2's "the chart's
  position function"), not GO1's ledger span. INSTRUMENTS T1-05 Data records it (a request, below).
- INT (`src/renderer/src/mock/engineLite.ts`): landed. `kakshyaSource`, `bavOffsets` and `shodhanaTrace` are in the
  preview's `ashtakavarga` (seen in Port-C wave 4), and `bavOffsetsHold` (IR-AV §4.1, ruling C92; IR-AV §14 item 18's
  INT bullet) since: `mockBavOffsetsHold` reads §4.1's rule over the mock's own `prastara`, its `bavOffsets` table and
  its signs, never a constant (seen in review 1 of wave 4), so the preview offers the Stamp where the app does.
- IK (`instruments/kit/rule.ts` `RuleLineProps`, `ui/RuleLine.tsx`; review 1 of wave 4): landed as `whatSaid`, spoken
  in the line's screen-reader words (`ruleSaid`: `spokenAngles(ruleText(…))` with it in place of `what`); the drawn
  `what`, its short forms and the title unchanged. The card passes `… in the order Saturn, Jupiter, Mars, Sun, Venus,
  Mercury, Moon, Lagna · …` (§7, model `RULE_SAID`) since review 2 of wave 4, which found it passing none after the kit
  had landed it; the unit test holds that the rule's hidden words name no lord by its abbreviation, in the Latin and
  the Devanagari label modes.
- IK (`instruments/ui/InstrumentStatus.tsx` `registerChartHook`, `kit/audit.ts` `ChartHook`; IK.md §16): landed. The
  active tab's chart is read with its `jdUt` and its place (`{ lat, lon }`), as the kit's `stateHolds` reads them for
  the second chart, so T-STATE's `the state holds` passes under the second chart in every mode (review 2 of wave 4's
  run: `the active tab's chart at JD 2451545.00000411 UT, 28.6139, 77.209`), where review 1 of wave 4 found it failing.
- The hub (`views/Transits.tsx` `transitInput`): landed (the close-out wave) as one `.ts` module with no JSX,
  `model/transitInput.ts`, which the view imports. `kakshya/requests.ts` imports it and its own copy is gone, so the
  pins' chart is built by the same function as the gocara table's (T-EQ). `suryantara/requests.ts` imports it too
  (S16's lane, landed before the close-out wave's spec text), so the three callers (`views/Transits.tsx`,
  `kakshya/requests.ts`, `suryantara/requests.ts`) build the transit chart with the one function.
- S2 and INT (`shell/keymap.ts` rows, done here by targeted edits): the `kakshya.step` and `kakshya.close` labels
  name the Stamp; no chord changed, so `test/ui/keymap.test.ts` and the help step stand. The `instrument` scope rows
  for the field are in the sheet (the `Kakṣyā Field` group), so the request for them is closed.
- IK: landed. The kit's grid (IK.md §4 Grid): the field mounts with `grid`, each cell's `hitOutlined` takes its ring's
  graha as its row, the cells in sign order, and the kit sets `grid`, `row` and `gridcell` (§8). The mark opacity in
  `MotionFrame` has landed too (`MotionMark.opacity`; the focus cross-fade uses it, §3).
- S16 (`views/Strength.tsx`): landed. `StrengthSection` passes the tab's `idPrefix` to `<Ashtakavarga>`, so the
  field's mode, cursor and step are kept per tab (R-Q) across the Strength view's segment, which unmounts the
  section; the kakṣyā step's `R-Q … Strength segment` check holds (fix round 3's rerun, §13).
- INT (`test/ui/fixture.test.ts`): landed. The test reads the chart's `ashtakavarga.expectedTotals`, so
  `model/ashtakavarga.ts`'s `BAV_TOTALS` and `SAV_TOTAL`, kept only for it, are gone (wave 3).
- IK (`instruments/ui/InstrumentCard.tsx`): landed. Each spoken `<li>` is set through `Txt`, and the title through one
  `<span>`: the card title is the plain string `Kakṣyā Field` (its no-break space gone), and the rule line's variant
  tag `BAV Varāhamihira` a plain space. The spoken words stay the English glosses (ruling 14, §8).
- IK (`instruments/kit/scene.ts` `hitOutlined`, `ui/MeasuredMount.tsx` `.inst-hit-ring`): landed. A cell's focus ring is
  its sector's outline (`cellRing`), the oriented box kept as the target (§8); the e2e's focus sweeps read the ring
  (`ring: '.inst-hit-ring'`).
- IK (`instruments/kit/measure.ts`): landed as `wordGap` (a word space read between two figures). The pure layout
  keeps its own `wordSpace` on the `MeasureFn` it is given, the same rule: `wordGap` is bound to `kitMeasure` (the
  DOM probe), while the layout is measured by whatever its caller passes (`kitMeasure` in the app, the unit tests'
  `testTextWidth` and svg-like widths), so calling `wordGap` there would mix two measures in one fit.
- IK (`instruments/ui/RuleLine.tsx`, `kit/rule.ts`): landed, in SCOPE C72's order. The kit's ladder folds the checks
  (the first and `n more`, then their count), shortens the tags and moves them to the title before the source and the
  `what` give way, titles a check that holds, and sets each tag's and check's `Txt` in one `<span>`. The field's own
  outer forms are gone (§7): the kit's ladder fits the line alone.
- The Inspector's owner (`components/Inspector.tsx`) and IK (T-STATE): landed. Under an unknown time the inspector
  wrote the noon longitudes of moving grahas (`Aq 14°23′`, `24°52′`, `9°08′` on Chennai 1980-03-16), which T-STATE's
  scan over `aside.inspector` rejected; fix round 3's runs scan it clean in every state (§13).
- IK (`test/e2e/lib/instruments.mjs`, `idle`): landed. The card screenshots are taken with `{ caret: 'initial' }`;
  Playwright's caret hiding had written `style` on the mode control's two radio inputs (8 mutations while idle). Fix
  round 3: `idle for 3 s (0 mutations, 0 frames)`.
- IK (`frameStrip`): landed. The last frame and the cold render are each the settled picture (`settledShot`: captures
  repeated until two agree), and both PNGs are written where they differ. Before, the comparison failed now and then
  with the two serialisations equal (rounds 3 to 6, fix rounds 1 and 2: a different strip each time, most often
  `reduced-graha`); fix round 2's diagnosis repeated each reduced-motion landing four more times, a cold render each,
  and all eight pairs were equal to the pixel, so the difference was the raster's along anti-aliased edges, not the
  landing's. Fix round 3 holds all four strips (§13).
- The orchestrator (INSTRUMENTS T1-05, Field's ring hover chip at 12 o'clock; the word-less Varies rule; the fan
  standing down): ruled (SCOPE C11): the three are accepted, each fact still reachable: (1) the readout names the
  hovered ring (the unit test `in Field the readout names the ring the state gives`, §10); (2) the band's word-less
  Varies rule is titled and named `…, varies with birth time` (§9); (3) where the fan stands down in Graha at 1280
  under an unknown time, the readout's title and the spoken list give the slots' lords in kakṣyā order (§4).
  INSTRUMENTS T1-05 records them (a request to the orchestrator if it does not yet).
- The orchestrator (`docs/plan/INSTRUMENTS-PORT.md` §6.2 and §9.1, S10-A1; INSTRUMENTS T1-05 Placement): landed in
  part (seen in the close-out wave). The plan gives F = 488 / 388 (a 516 / 416 px card less 2 × 14 px, the host's
  rail under C12; 477 / 377 beside a classic 11 px scroll bar, as the e2e measures), and the interim rule `Until it
  lands, a listed contributor opens every one of its slots` is gone: C9 is ruled and built, a slot open exactly where
  its cell `ashtakavarga.prastara.<P>.<C>.<s>` is listed (§9, §17). INSTRUMENTS T1-05 records C11's three deviations;
  still open, it records neither the forms C57 accepts (the list after §13), nor the rule line fitted by the kit's
  ladder alone (C72, §7), nor the gloss at 1280 listed (C21, C64, §16).
- IR-AV, a requirement for the AV1 layer (2A-4): the next point shows a pending state while its request runs (built,
  §14). It does not cancel the request through its signal: the kit's cache keeps a cancelled request failed for the
  mount, so a scrub back would show the failure (§14). In its place the field asks AV1 for a hovered or previewed
  graha only once that graha has stood 300 ms (§14), so a pass over the grid's row heads sends no search per row; a
  superseded search runs out (IR-AV §13 measures the worst case, Saturn topocentric with a prastāra of zeros, at 893 ms
  at a load of 27 to 38, and §14 item 8(f) notes it for S10; the field's own runs do not measure it).
- SCOPE C9 (ruled: AV6 is extended to cells): built here (§9). The engine lists `ashtakavarga.prastara.<P>.<C>.<s>`
  (`src/engine/unknownTime.ts`, IR-AV §6.5, tested by `test/unknown-time/av6.test.ts`), and the field and the
  prastāra read it: `kxInput`'s `open(g, c, s)` in one place (the ring and fan slots, `data-slots`, `slotsText`,
  `cellName`, the pins, the Stamp's drops), `avMarks(chart).prastaraCell(p, c, s)` for the prastāra's cells. The unit
  test holds Sg on the Sun's ring solid on Chennai 1980-03-16 and the Moon's 50 / 34 / 12, and the Sun's prastāra on
  1980-03-15 against the derived vector (§9); the e2e counts the open slots per ring against the engine's cell keys and
  reads the prastāra's undetermined cells against them (§11).
- IR-AV and +O (SCOPE C9's oracle twin; IR-AV §14 item 16): landed. The oracle's state walk lists the cell keys beside
  the contributor key (`oracle/py/unknown_time.py`, `ashtakavarga.prastara.%s.%s.%d`), and the cross-check's
  `STATE_KEY` admits them (`prastara\.\w\w(\.\w\w\.\d+)?`, `src/engine/dumpExt/unknownTime.ts`).
- INT or IK (`src/shared/format.ts`, SCOPE C23's one shared numeral helper that skips citations): landed as
  `citedNumerals`. The field passes the engine's `kakshyaSource` through no numeral conversion at all, since the whole
  string is a citation (§8); the unit test holds it in Latin digits under Devanagari numerals, drawn and in the rule's
  title.
- IK and the orchestrator (the card's title baseline, green-up review 1): ruled (SCOPE C58: one title baseline for
  every card in a row). IK sets the kit card's expanded title on the host cards' line (instruments.css
  `--inst-title-top`, `--inst-title-strut`, `--inst-title-line`, their defaults the Aṣṭakavarga lead titles', 29 px
  in), C12's rail top and bottom kept; the title-row e2e holds the field's title baseline level with the lead card's
  beside it at 1440 and 1280, to 0.5 px (§13, the wave-3 evidence).
- The orchestrator and the settings catalogue's owner (A11Y-008; green-up review 1): ruled (SCOPE C57). The
  catalogue's item names in IAST stay as proper names in titles (`Setting in force. Trikoṇa: two zeros: No change.`).
- IK (`test/e2e/lib/instruments.mjs` `switchRun`; S10-AV review 3): landed. `pendingNow()` reads each `data-pending`
  label once (`[...new Set(…)]`), so a label the field keeps on several runs (the hub and the bottom-left runs
  `transits`; `who` and the words `next point`) lands once.
- The orchestrator: the host step's changes (§11), ruled (SCOPE C10): they stay; every value, count, name and order
  check of `steps/ashtakavarga.mjs` stays as it was, which §11 verifies against the step before R-O.
- IK and the orchestrator (the instrument card's title type and inset in a host view): ruled (SCOPE C12). The title
  keeps the kit's face (600 13 px) beside the host panels' 500 15 px; the card's side inset takes the Aṣṭakavarga
  panels' 14 px rail (`.view-ashtakavarga .kx-host > .inst-card`, §1), so the column has one left edge.
- IK (the target audit, `kit/audit.ts`): read the region the pointer resolves (the field's sectors, by angle and
  radius) as well as the hit box. WCAG 2.5.8's basis for Field's thin sectors is the equivalent-control exception
  through the grid (§8).
- R-R's cold switch (SCOPE C59): landed in the kit (`window.__verify.cache`: `clear`, `pausePrefetch`, `hold`;
  `viewSwitch` pauses the prefetcher, empties the cache after the step's `cold()`, and fails a warm run by name). The
  press timed is the one INSTRUMENTS-PORT §6 (Cold view switch) and §6.2 (Performance) name: key 5, the Strength view's, from the Overview of a tab
  where Strength has not yet been shown, with Aṣṭakavarga as Strength's segment. The step's `cold()` is the kit's
  `freshTab(ctx, <chart>, { section: 'overview', subs: { strength: 'ashtakavarga' } })` (the chart's tab closed and
  opened again on the Overview, Strength's segment preset), so each press mounts the Strength view, its segment control
  and panels, and the field in it, as S16's switch does on Gati; the busy-host-B pass is kept. Until review 2 of wave
  4 the step pressed the Aṣṭakavarga segment's radio in a Strength view already shown (after a cold `Ṣaḍbala`), so the
  measure left out the Strength view's own mount. The clock a year on at each run, which the step used while the
  cache had no clear, is gone (wave 3); T-PERF's cold mount (`segmentMount`, the segment away and back) empties the
  cache between, as the kit's `coldMount`.
- IK (`test/e2e/lib/instruments.mjs`, `viewSwitch` and `switchRun`; layers review 2): read the press's start as a
  `performance.now()` taken in the same evaluate as the mark, not by `getEntriesByName`. Under Playwright's clock (the
  motion steps install it, and an installed clock stays for the run) `performance.mark` and `getEntriesByName` are
  fakes (playwright-core's `fakePerformance`), so the switch is timed from after the press and every view request the
  press sent is before it (`pending with no view request after the press`). (Layers review 2 also asked `standing()` to
  pass over an unfocused `.inst-hit-ring`; withdrawn: since layers review 3 only the ring that holds the keyboard is
  broken, so a landing changes no ring, §8.)
- The orchestrator (`docs/plan/INSTRUMENTS.md` T1-05 Rule line, its line 1171): `stroke = bindu from the slot's lord`
  reads `stroke = a point from the kakṣyā’s lord` on the card (§6, §7): `slot` is the spoken gloss of the drawn
  `kakṣyā` (§8), and T1-05 itself writes `kakṣyā of Saturn` beside it.
- S14 and IK (`views/Transits.tsx`, the tab's bus): landed. The place picked in the Transits view is the tab's
  `bus.place`; the field reads `transitPlace(chart, bus.place ?? home)`, in the view and in its prefetch (§14).
- IK (`instruments/kit/cache.ts` `PrefetchContext`): landed (`home`). The field's prefetch keys GO4 at the place the
  view will ask (§14), and prefetches AV1 at the tab's instant for the focus graha the tab last drew (`tabFocus`, the
  head of the bus's `reference`, §1; the Sun on a tab that has not drawn the field). The context has no selection, so a
  graha selected in another view and not yet drawn here is not prefetched; its next point falls under the named `next
  point` pending exception (§14). Green-up review 1 found the prefetch asking for the Sun always.
- IR-AV and INT (`nextKakshyaBindu`'s `observer`): landed (IR-AV §14 item 17; the type, the validator and the engine).
  Under topocentric positions the field asks AV1 from the pins' place (§14), and the bottom-right row's birthplace
  title is gone (Port-C wave 4).
- The time bar's owner: landed. The time bar mounts the `at … · Now` chip (`TimeBar.tsx`), so the step's I5 check reads
  it with the field's pins at the dial's instant.
- IK (`src/renderer/src/styles/instruments.css` `.inst-note`; wave-3 review 1): landed. The note stands on the title's
  strut (`.inst-note::before`, SCOPE C58), so at 1280 the `+1` and the title share a baseline: in Port-C wave 4's
  shots `kakshya-card-1280-parchment-dark` and `-light` the title's baseline and the foot of the `1` are both at
  device row 57 (it was row 59).
- IK (`test/e2e/lib/instruments.mjs` `idle`, `copyEqualsSpoken`; IK.md §16's request to drop `copyIdle`): landed.
  `pressCopy` waits for the button back at rest after its press (`copyEqualsSpoken` and `noNoonValues` check it) and
  `idle` waits for it too, so the step dropped its own `copyIdle` and its three calls (Port-C wave 4).

## 14. Transit pins, the bottom captions and the next point (GO4, AV1; 2A-3 and 2A-4)

**Sources (R-R, IR-SKY R2).** Three requests (`kakshya/requests.ts`), each keyed by tab, the chart's input and settings
and its instant or window:
- GO4 `transitSeries` for the seven grahas over the instant's 30-day bucket and one bucket each side
  (`fetchWindow`), clamped to `[JD_UT_MIN, JD_UT_MAX]` before asking (none where the bucket lies wholly outside). A
  neighbour bucket already landed that covers the instant is read instead, so a scrub stays drawn. The kit's
  `angleSeries` gives each graha's longitude at the instant (Hermite, ≤ `maxErrorDeg` ≤ 0.01°).
- The shipped `computeChart` at the instant (`transitInput`, `sensitivity: false`), built by the Transits view's own
  function (`model/transitInput.ts`, §12) as that view builds its transit chart: the instant floored to its UTC
  minute (`minuteJd`, the view's `Math.floor(ms / 60000)`) and the view's place: the place picked in that view (the tab bus's `place`, IK §10), else the display's home place, else the
  birthplace (`transitPlace`). Under geocentric positions no graha's longitude depends on the place, so there the place
  is the birthplace (one key for every observer); under topocentric positions it is `picked ?? home ?? birthplace`. The
  kit's prefetch reads the same place (its context carries the tab's bus and the home place). GO4 is
  asked at the same place (its input's place) and read at the same minute. Each pin's sign, slot, lord and point are
  `kakshyaRow(g, chart.bodies[g].lon, natal ashtakavarga)`, the shared function the gocara table reads, so T-EQ with
  that table is exact at the view's default place. The pin's position is GO4's longitude; near a slot's edge the two
  may differ by up to 0.01° (IR-SKY R2: the slot never comes from GO4). A place picked in the Transits view's place
  field is the tab's (the bus's `place`), so the field follows it across the view switch; it was that view's own
  until IK put it on the bus (a request, §12). Layers review 3 found the field at the
  birthplace and the whole second while the table stood at the home place and the minute: under topocentric positions
  with a home place the Moon's kakṣyā, lord, point and even sign differed between the two at one view instant. The
  unit test checks the place rule and the minute, and that the place moves the topocentric Moon by more than 0.01°;
  the e2e sets topocentric positions and a home place (New York) in Settings and reads every pin and the Moon's
  bottom-left row against the Transits view's gocara rows at that place.
- AV1 `nextKakshyaBindu` for the drawn graha (Graha's ring, or the focus in Field) at the instant's minute, only with
  a known birth time (AV1 refuses an unknown one). It is asked at once for the focus graha and for a graha whose answer
  has already landed, and for a graha a hover or a preview draws only once that graha has stood 300 ms (`ASK_MS`), so a
  pass over the grid's row heads sends no search per row (layers review 3 found a search sent for each row head
  hovered, none cancelled; a `coalesceKey` would leave the superseded one failed in the kit's cache, below). The 300 ms
  are counted afresh each time the graha is drawn: one that stood earlier and is passed over again waits them again
  (green-up review 2's e2e found the Moon, hovered 300 ms in an earlier check, searched at once when a sweep passed
  it). The e2e holds the rule at an instant no step asks: a sweep over the six other row heads, each held well under
  300 ms, sends no `next point` view request, and a rest of 600 ms on one sends exactly one (green-up review 2 found
  it untested).
  The kit's prefetch asks AV1 for the focus graha the tab last drew
  (`tabFocus`, the head of the bus's `reference`, §1; the Sun on a tab that has not drawn the field, the host's
  default) at the tab's instant where the birth time is known, so the cold view switch finds it landed or in flight
  (layers review 3 found only GO4 prefetched; green-up review 1 found the Sun asked whatever the focus). A graha
  selected in another view and not yet drawn here is not prefetched (the prefetch context has no selection): its
  bottom-right row is pending until AV1 lands, under the named `next point` exception. AV1 searches the natal
  chart's prastāra and, under topocentric positions, observes from the pins' place (`observer: transitPlace(…)`, IR-AV
  §2.2), that place in the request's key and in the answers known; under geocentric positions it sends no observer
  (the engine reads the birthplace and no position depends on a place), so one key serves every place. The view and
  its prefetch pass the same place, so the view finds the prefetched answer. The parallax moves the Moon's entry into
  one kakṣyā by several hours between two observers (up to about 3.7 h, IR-AV §2.2), and can change which kakṣyā is
  the next with a point: at 2026-12-12 12:00 UT on the reference chart, topocentric, the Moon's next point is
  Capricorn's 3rd kakṣyā (Mars) from Reykjavík at JD 2461387.36289 and its 2nd (Jupiter) from the birthplace at JD
  2461387.07245, 6.97 h apart (the unit test). The registered prefetch is `prefetchAsks` (exported from Kakshya.tsx, as
  the Orrery's is), and it asks every request the view asks at rest, so with the prefetcher on nothing is pending
  (INSTRUMENTS-PORT §6, Cold view switch): GO4's bucket, the chart at the instant (`transitChartRequest`, key
  `kx-chart|…`, which the pins read and no other card asks) and AV1. The unit test holds its keys to the three the
  view asks: under topocentric positions with a home place set, at the home place (the tab's picked place outranking
  it), never the birthplace's keys; geocentric, the birthplace's; under an unknown time the bucket and the chart, no
  AV1 (review 1 of wave 4: the closure was not run by any test, so passing `chart.input.place` there would have
  doubled AV1 on every cold open; review 2 found the chart at the instant left out of the prefetch and of the test's
  keys, so the pins, and the next point's row that reads them, stood pending after a press until host A computed it). Until Port-C wave 4 AV1 had no observer: it was reckoned at the
  birthplace, and under topocentric positions with a home place elsewhere the bottom-right row's title said so (`The
  next point is reckoned at the birthplace, <name>.`); that title is gone. The e2e reads the Moon's row against the
  engine's answer from the home place (New York): its date, its kakṣyā and lord, its dashed pin (exactly as many as
  the geocentric check wants), and its countdown, the row's clock form and its exact title (`0d 8h 05m 47s from now`)
  from the frozen instant to the home place's entry within 1 s, and more than 60 s from the birthplace's. At the
  frozen instant the two answers share the day, the slot and the lord, 0.07 h apart, so the countdown is the drawn
  fact that tells the observers apart; review 1 of wave 4 found the check comparing only the shared parts. An answer holds from the instant it was asked at up to its entry (no entry
  into a slot with a point lies between), so an instant inside that span reads the landed answer and sends nothing
  (`nextInstant`). No `coalesceKey`: the kit's cache keeps a cancelled request failed, and a scrub back to its instant
  would then show the failure; a superseded search runs out (its worst case, Saturn topocentric at 893 ms on a loaded
  machine, is IR-AV §13's figure, noted for S10 in its §14 item 8(f); the field's own runs do not measure it).
- The instant is the time bar's (`useTabBus(tabId).instant`, `now` the app's minute clock). The time bar's
  `at … · Now N` chip names it (I5, mounted); no caption repeats it.

**Pending and failure (R-R).** The pins paint only when the series and the chart have both landed; until then the
bottom-left caption says `transits: computing` and the loupe's default sign is pending: the hub says
`transits: computing` in the readout's place (no fan), at the hub's fixed size. The pending words are marked for the
page checks (`data-pending`: `transits` on the hub's words and the bottom-left row, `next point` on the bottom-right
row while AV1 computes), so the cold view switch times each named exception from the press to its landing (R-R;
INSTRUMENTS-PORT §6.2 Performance: GO4's pins and the loupe's default sign 200 ms, AV1's row and dashed pin 350 ms).
When the pins land, only the ring of a cell that holds the keyboard is broken around them (§8); every other ring stays
its whole outline, so the landing moves no element (the page check's `standsWhereItStood` reads every element's box,
hidden ones included); a band edge is broken only under an open chevron, which a chart whose time is known never
draws, so on the cold switch's chart (the reference) every edge stays its whole circle as the pins land. The step
runs that check
with the app's Date fixed by the page's own `Date` (not Playwright's clock, whose `performance.mark` is a fake that
leaves the switch timed from after the press; §13). A hover, a linked hover or the keyboard's sign shows the loupe at
once. Where either request failed, or the series was refused, the caption says
`transits: could not be computed` and the loupe falls back to the Lagna's sign (Meṣa under an unknown time). Once a
sky has landed, a new instant (the app's minute clock, a scrub) keeps it drawn while the chart at the new instant
computes: the last whole sky of the chart and the drawn graha, its pins and slots of one instant (never a mix).

**Pins (R7 as amended).** Each drawn ring carries its own graha's pin (Graha: the drawn graha's alone; Field: all
seven): a triangle on the band's outer edge, its tip toward the centre at the graha's longitude (the path's first
vertex, which T-ANG reads), its designed size 10 × 9 on the Graha ring and 6 × 4.5 on a 14 px Field ring, between by
the band's depth, at the scale (`pinFit`) that leaves every neighbouring stroke ≥ 1 px, its inset never under what keeps
a cut stroke's end clear (`pinGeom`). Solid `--accent` for a point, a closed 1.5 px (Graha) or 1 px (Field) `--accent`
outline for none, and where the slot is open (its contributor moves with the unknown birth time) an open `--caution`
chevron: the pin's two sides from its tip, its base left out, in the outline's width with round ends. The shape is the
cue other than colour: solid a point, closed hollow none, open (its base missing) may hold one. Review 1 of the layers
found the open and the no-point pins the same hollow triangle, told apart by hue alone (in Field six of the seven pins
have no words beside them). Review 2 found its fix, the outline with one half filled, solid at Field's size: the 1 px
outline and the half fill left about 1.25 px² of the pin's 5 × 3.8 px hollow (shot 205 of `S10-AV-rev1-r2`), so it
differed from the solid pin by hue alone. The chevron's opening is the pin's base less its outline: 2.02 px of
background at the least field Field holds in place (F = 395, where its pins keep `PIN_LEGIBLE`, half their size), 3.87
px at F = 477, 4.10 at 488 and 5.00 in the opened card (the unit test, which holds it ≥ 2 px), so it survives every
size the field draws. A dotted or dashed open pin is not an option: the
prototype found that it reads as a scatter of dots over the dotted open stroke, and dashes are the next point's. The
strokes are cleared from the pin's whole triangle, the chevron's included. Strokes
on the pin's band stop R0.pinClear (1.5 px) of background short of it, edge to edge (`clearEnd`); a stroke the pin
would leave under 1 px, or its own slot's stroke under 6 × its half width (4.5 px in Field, 6 in Graha) under a solid
or open pin, is left out and recorded on the pin (`data-cover`, `g|c|s|p` a point, `…|o` open): the pin is that
slot's mark, and T-COUNT and T-EQ count it. Dots of `rekha-bindu` within 1 + ow + 1.5 px of a pin are left out.
The field's other ink keeps 1 px of background from every pin's own ink (`pinInk`, the open chevron's missing base
counted with it, as for the keyboard ring, §8): the sign spokes, the Lagna radial and the rims' slot ticks are cut
where their stroke would come within 1 px of it (the cut found to 0.001 px, as the ring's: layout `strokeClear`), a
piece under 1.5 px left out (the Lagna radial's under its own least piece); the band edge an open chevron stands on
(the 1 px `inst-fu` circle) is broken across the chevron's opening the same way, a path of arcs, and drawn whole
where no open chevron stands on it. So nothing draws the base the open pin leaves out. Wave-3 review 2 found the band's
whole edge circle across the opening (its ink 0.20 px from the missing base at F = 477 in Field, 0.25 at 488, about
0.68 in Graha; shots 207, 211, 217 and 221), the rim's slot ticks into most pins (a tick 1.25 px inside a Graha
chevron's base) and a spoke 0.35 px from a mitred tip (its break reckoned from the pin's box), while the unit test
measured only the keyboard ring and the e2e read only the ring's accent across the opening. The unit test now holds,
at F = 600, 488, 477, 388 and 377 in Graha and Field (Chennai 1980, time unknown; the Sun's open chevron and an open
Moon pin), the opening ≥ 2 px and every other drawn ink at least 1 px of background from it, exactly one edge broken;
and, at 23 instants over a year on the reference chart and Chennai 1980 in Graha (each graha, a dashed next pin too)
and Field (F = 600, 488, 377), every tick, spoke and Lagna radial piece 1 px of background from every pin's ink. The
e2e shoots each open chevron twice, as drawn and with the drawing's ink hidden (the fills under it kept), and reads no
device pixel that differs across the opening farther than 1 device pixel from the pin's own ink (where the shots
`kakshya-unknown-pins-field-1440`, `kakshya-unknown-shodhana-trikona-1440` and the contrast unknown-field shots are
taken). A pin's title and the spoken list:
`Transit Jupiter in Leo, in Saturn’s slot: no point` (Latin letters); the cell's name adds the same words in the
sign the pin stands in. The pins go while the Stamp runs. In the loupe, the readout graha's slot in its sign is marked
by a short 1 px `--accent` tick at each of its two edges on both rims of the mark band (`kx-tw`, a bracket open in the
middle, each tick min(5, 0.28 × the band's depth) px; the frozen prototype's `slotEdges`), never a fill, and its lord
is set 600 (the width `lordWidths` already reserved), titled with the pin's words; the Lagna's lord keeps `--lagna`
there (the weight changes, not the ink). Review 2 of the layers found the slot washed in `--accent-wash`, which read
as a filled slot (the prototype's reason for the ticks: a washed slot reads as a filled one) in the wash family of
the selected sign, and the `As` lord turned `--text-1` where the transit stood in the Lagna's kakṣyā.

**The next point (AV1).** In Graha, a dashed `--text-2` pin (`kx-nx`) at the middle of the slot the drawn graha next
enters with a point, unless that is the slot it stands in now (it leaves and re-enters: the caption says
`re-enters`), or it would come within 1.5 px of the graha's own pin past both outlines; the e2e holds exactly one
dashed pin otherwise, turning the drawn pin to the slot's middle to tell the last case (layers review 1 found the
check passing with none drawn). Its outline is the graha's pin's own (the band's
`pinGeom` half width, 0.75 px on the Graha ring, as `.kx-g` paints it 1.5 px wide), so its strokes are cleared for the
ink drawn (never left out: least 1 px); review 2 of the layers found the clearance reckoned with a 0.5 px half width
under the 1.5 px dashed stroke. The bottom-right caption, two rows: `Su next point <date> · in 84 d` (the date in the
display's format and zone, `fmtDate`; the countdown `formatCountdown` from the view instant, its exact form in the
title), over `enters the kakṣyā of Sa in Ta` (`re-enters the kakṣyā of …`; `· from its end` where AV1's `motion` is
`retrograde`, titled `Entered from the slot’s later end: its longitude was falling there. This is the side it entered
from, not whether the graha is retrograde.`, spoken `…, from the slot’s later end`). The row names the slot and then
its sign, so the verb's object is the kakṣyā: review 2 of the layers found `enters Sg · kakṣyā of Ju`, read as the
Sun's saṅkrānti (about 2026-12-16 05:00Z, four days before the date beside it), and `re-enters Le` for a Mars that
never leaves Siṃha; and the title pointed to `the Grahas table`, the Overview's natal table, which shows the natal
motion, not the transit's at the entry. `motion` is the side the slot was entered from, not the vakra state (IR-AV
§2.2, §14 item 8(g)): under topocentric positions an entry inside the parallax wobble can come from the later end
while the graha is geocentrically direct. Review 1 of the layers found it worded `· moving back`, which a jyotiṣī
reads as vakrī.
`null` (the search reached the ephemeris's end): `Su next point: none before`
over `<date> (the ephemeris’s end)`. Pending `Su next point: computing`; failed `… could not be computed`; under an
unknown time one row `next point: needs the birth time`, and nothing is asked. The row reads both AV1 and the pins (its
verb, `enters` or `re-enters`, compares AV1's slot with the pin's), so it stays pending until both have landed and
fails where either failed (`nextRow`): layers review 3 found it painted from AV1 alone, so after a remount at a new
minute a re-entry could read `enters` and turn to `re-enters` when the pins landed. The countdown is spoken in words
(`countdownWords`: `in 84 days`, `in 13 hours 42 minutes`, `in under a minute`), not the drawn `in 84 d`, which a
screen reader reads as a letter.

**Bottom captions.** Two stacks on the body's foot, line j from the bottom at H − 7 − 14j (the top rows' metrics): BL
the drawn graha's transit (`Su in Ar · kakṣyā of Ju · point`; in Field the ring the readout names) over the pins' key
(solid `point`, outline `no point`, the open `--caution` chevron `may hold a point` where some slot is open,
dashed `next point` in Graha with a known time), its items ` · ` apart as the top-right key's are (`▼ point · ▽ no
point · ⋯ next point`): review 1 of the layers found the items 2 px apart, no more than a glyph from its own word, so
they ran together (`point▽ no point▽ open`). The open state has one name in the card, the catalogue's `may hold a
point`, in the transit row, the key and the top-right key (review 1 found the key's `open` beside the row's `may hold
a point`). BR the next point. Each row reserves its widest state (any graha, sign, lord, point, date in each
month, a five-digit day count, `re-enters`, `from its end`, the failure words), so no instant or focus moves the field.
Under an unknown birth time the BR stack has one state (`next point: needs the birth time`: AV1 is never asked, and
time-known is the chart's), so it reserves that row alone and stands on the BL rows' line where it fits beside them.
Layers review 3 found it reserving the known time's two rows, which held it a line above the BL rows with an empty
line under it at 1280.
The right stack moves up a line while a left and a right row on one line would come within 16 px. The body's least
height (`fitHeight`, `KxGeom.foot`) is the rim's foot or, where the rows need more, the lowest at which every bottom row
keeps CAP_HUG (10 px) from the rim. Nothing is drawn while the Stamp runs; the room stays.

## 15. Śodhana's branches (AV2)

- Each reduced numeral's title adds its branch in words after the value (`Gemini: the Sun’s BAV after the trine
  reduction, 1, was 3: the trine’s least subtracted`; Karka and Siṃha `one lord, never reduced`), and where the nodes as occupants
  change the pair, `; the south node counted as an occupant (unverified): without it, 2, both empty, the greater made
  the smaller` (the nodes in English, §8). The words are formatted from the engine's ids and numbers (IR-AV §7); nothing in the renderer decides a
  branch (D24). An id the engine adds later reads as itself until it is worded.
- While the band shows a reduction (trikoṇa or ekādhipatya) and the trace is present, the hub shows Śodhana's account
  in place of the loupe (no fan, no readout, no `loupe × M`, no loupe wash), in the first of these forms whose every
  line fits the hub (126·k − 2) at the readout's pitch: `Śodhana · Su`, `after trikoṇa · Σ 22`, then trikoṇa `3 trines
  reduced, 1 kept` (the reducing records three to a trine, IR-AV §3.2), ekādhipatya the signs it changed, before and
  after joined by the shared arrow, two to a line (`Ge 3 ⟶ 1 · Sg 3 ⟶ 1`, ⟶ standing here for the drawn arrow; one
  changed by the convention in the outlined `conv` chip, `kx-cv`, around both figures and the arrow, its title `Sagittarius:
  equal with one occupied, the empty made 0 (a convention: the setting in force for a pair equal with one sign
  occupied, in the same-lord reduction)`, the same words as the rule tag's for that setting, §8), and `nodes count`
  followed by the shared Unverified Badge where the nodes change a pair. Compact: `trikoṇa · Σ 22`, `3 reduced, 1
  kept`, `5 signs reduced`, `nodes` and the Badge. Every account line's title is the step's whole account; the spoken
  list and the announcement carry it in full. Deviation: T1-05's `N pairs reduced` reads `N signs reduced` (the trace names no pair;
  grouping signs into pairs in the renderer would restate the rule).
- The arrow (W3: no U+2192 in any visible text; display §11.5: it is not in the bundled faces, so it came from a
  system font, heavier than the Inter figures beside it): the shared arrow's path (`M1 5h7.2M5.6 2.4 8.2 5 5.6 7.6` in a
  10 × 10 box, Bhāveśa's and the Inspector's), stroked 1 px in the figures' ink (`kx-arw`), a word space either side,
  its middle on the line's centre. The drawing is `aria-hidden`; the account's titles and the spoken list say `to`.
  U+2192 stays in titles only (INSTRUMENTS §1.1 item 8). T1-05's ⟨format⟩ strings `before → after` and `nodes count
  (unverified)` are amended by W3 and W6.
- The `nodes` line is the words `nodes count` (`nodes` in the compact form) in the hub's ink, a word space, then the
  shared Unverified Badge drawn in SVG (W6: unverified is always the Badge; SCOPE C102: it stands next to the words of
  what it qualifies, its drawn word `Unverified`; T1-05's `nodes count (unverified)` with the flag after the words):
  the badge's sunken fill and `--line-strong` outline around the 600 `--caution` word `Unverified`, the badge's own 4
  px either side (`UB_PAD`) and its `--r-xs` (3 px) corners, as the River's (IN-river §1). Both runs are titled with
  the account. Its words stay the hub's 10 px, not the badge's 10.5 px: every hub line is set at one size and pitch,
  which the account's fit to the hub reads. Review 1 of the layers found `nodes count (unverified)` in plain words
  beside the rule line's badge for the same fact; review 2 found the SVG badge square-cornered and 3 px in, so it and
  the rule line's Unverified badge read as two components. Until the close-out wave the badge drew the words `nodes
  count` itself, where W6 and C102 draw the word `Unverified` beside the words it qualifies. The `conv` chip keeps 3 px
  (`CV_PAD`), square, as an outlined run, not a badge.
- An outlined chip (the `conv` chip, the badge) reaches 1 px past its line's em box (the outline outside the em box:
  the audit reads a stroke inside a text's box as a crossing). Two lines that both carry a chip stand 3 px further apart
  than RO_STEP, so the two outlines keep 2 px of background between them; review 1 found `Sc [3 → 0]` over `Sg [2 → 0]`
  sharing one edge (the chip em + 1 px tall at a pitch of em + 1 px). A line with a chip and a line without one stand
  1.5 px further apart than RO_STEP (`CHIP_EDGE`), so the outline keeps at least 1 px of background from the other
  line's em box, as the card's inks keep 1 px from each other elsewhere: 1.5 px as the layout reckons the em box
  (`ASCENT`, `DESCENT`), and 1.42 as the browser's getBBox reports it, whose descent reaches about 0.08 px lower (with
  1 px the e2e read 0.92). Until the close-out wave's fix after verify 2 only two chipped lines stood further apart,
  and the Badge's top outline met the descenders of `every sign kept` above it (0 to 0.5 px in the shots at DPR 2).
  `linesFit` reads the same pitches.
- The rule line, while a reduction is shown, adds the settings that decide that step's branches, in short form, each
  titled with its setting's row and value (W3: no U+2192 in a tag). After trikoṇa: the one rule trikoṇa reads, `two
  zeros: no change` (`two zeros: third made 0` under the other setting); trikoṇa reduces each trine on its three
  counts alone, so no occupancy rule and no node choice stands beside its figures. After ekādhipatya (whose figures
  follow the trikoṇa row): the three rules, `two zeros: …`, `empty greater: make equal` and `equal, one occupied: empty
  made 0` as a `convention` tag; under 656 px they are one tag `Śodhana rules (3)` (`rules (3)` when short), each rule
  in its title; and, where the occupants include the nodes, the setting tag `nodes count` (kind `variant`, no short
  form), titled with the setting and the words `The north and south nodes count as occupants of a pair. No published
  chart decides it (unverified).` (a full stop, not a semicolon: the rule's title joins the tags it moves with `; `),
  heard `in force: nodes count`. The tag and the hub's line word the setting one way, and the top-left row (below)
  takes the hub's compact form `nodes` (W17);
  until the close-out wave's fix after verify 2 the tag read `nodes occupy` beside the hub's `nodes count`. The rule
  line carries no Unverified Badge (SCOPE
  C102 and C118, §7): the Badge stands in the hub beside `nodes count`, where the nodes as occupants change a pair (above), and
  in the top-left rows beside `nodes` where there is no trace (below).
  Where they change none, no figure the card draws rests on the choice, no Badge is drawn, and the tag names the
  setting in force (SCOPE C128). From
  wave-3 review 2 to the close-out wave the tag was the kit's Badge, drawn `Unverified` on every rung, which C102 rules
  out: the ladder kept it drawn while it moved the other tags, so it stood directly after `rules (3)` at 1440 and
  directly after the kakṣyā statement at 1280 (IK.md §14's request to S10). Layers review 3 found `rules (3)` and the
  Unverified `nodes` tag on the trikoṇa step, which read as if the trikoṇa figures depended on an occupancy rule and an
  unverified node choice.
- Without a trace (an unknown birth time, IR-AV §3.5, in the app and in the mock preview) the loupe stays in the hub
  and the spoken list says `Reduction branches: not given` (Latin letters, §8; review 1 found `Śodhana branches`).
  The preview's mock carries `shodhanaTrace` under a known time (IR-AV §14 item 13; §12's INT entry), so there its
  Śodhana stepper names the branches as the app's does.
- Without a trace, after ekādhipatya, where the occupants setting counts the nodes (`planetsLagnaNodes`, the default,
  or `planetsNodes`), the top-left rows end with `nodes` and the shared Unverified Badge after it (§6), the Badge's
  SVG form as in the hub. No trace names the pairs the nodes change, so the card cannot tell which drawn
  numerals rest on the choice; some may (Ketu in Gemini decides Mercury's pair: on the second chart's place, Delhi,
  1992-04-27 with the time unknown, the Moon's row after ekādhipatya draws Virgo 0 by `emptySmaller`, 1 without Ketu
  by `bothEmptyUnequal`, and `ashtakavarga.ekadhipatya.Mo.5` is not among the engine's undetermined keys), so the
  Badge stands wherever the setting counts them (W6, W8; SCOPE C102: beside words of its own; ruled SCOPE C128: the
  compact form beside its own words, since no sign can be named without the trace). Both runs are titled
  `The north and south nodes count as occupants of a pair in the same-lord reduction (the setting in force). No published chart decides it (unverified). The reduction’s branches are not given, the birth
  time is unknown, so the signs the nodes decide are not named.`, and the spoken list adds `The north and south nodes
  count as occupants of a pair (unverified).` after `Reduction branches: not given, …`. Until the close-out wave's fix
  after verify 2 the card drew no Badge here: its one Badge stood in the hub's account, which needs the trace, while
  before the close-out wave the rule line's Badge stood after ekādhipatya in every state (a scan of 240 Delhi charts
  with the time unknown found 529 cells the nodes decide, 11 of them drawn as plain figures).

## 16. The Stamp (AV3)

- A second stepper after Śodhana in the title row (`.btn.small.kx-stamp`, `Stamp`), offered where Śodhana is (F ≥
  HUB_F) and where the engine's `bavOffsetsHold` (IR-AV §4.1, ruling C92) is true: the engine states that its offsets,
  turned to each contributor's sign, are exactly its prastāra column for every graha and contributor (house h's cell
  over sign (sign_C + h − 1) mod 12, IR-AV §4's identity). False or absent, the Stamp is not offered (fail closed);
  the preview's mock computes the flag by the same rule (INT, §12). The renderer compares nothing: C92 moved S10's former check (`stampHolds`, D24)
  into the engine (Port-C wave 4); the unit test renders the card with the flag true, false and absent. Disabled in
  Field (title `Stamp: in Graha (G)`); G ends it. Its title says the step, its screen-reader words `step n of 24`.
- 24 user-advanced steps (R6 as ratified), contributor by contributor in kakṣyā order, three each: **appear** (DERIVE,
  `--dur-explain`): the contributor's houses (the engine's `bavOffsets.table[g][C]`) as a 12-cell ring at the hub's
  edge (100k–122k, its band never under the diagonal of the widest numeral's box + 2 px: a numeral's upright box
  reaches that far along the radius between the signs), house 1 at Meṣa, the houses that give a point washed and
  their numerals 600, fading in; **rotate** (MORPH, `--dur-morph`): the ring turns from Meṣa to the contributor's sign
  the shorter way round (`stampTurn`: by wrap180(30° × sign), the signed angle, as ruling C92 (a) accepts in place of
  T1-05's `rotates by 30° × its natal sign`, which the 2B fold rewords: from Mīna the ring turns back 30°, not on
  330°, in one `--dur-morph` step), its cells along the
  arc; **drop** (DERIVE): a stroke falls along its slot's own longitude into the contributor's slot of each sign the
  engine's prastāra column marks, `{s : prastara[g][C][s] = 1}` (D24: the renderer counts no house; review 1 of the
  layers found the drops' signs computed as (sign + n − 1) mod 12). Where `bavOffsetsHold` is true those are the signs
  the washed cells now cover. The ring holds only the contributors already stamped; the hub's lines say `Stamp · Su`, the
  contributor and its sign (`Sa from Li`; `Sa houses` as it appears), and `Σ n of 48`. A contributor whose sign the
  birth time moves (unknown time, its contributor key) is never turned (`Mo sign varies`, `varies` drawn as the shared
  Varies mark, the word over its dotted rule, W16; review 1 found it plain; its cells dotted `--caution`) and drops
  per cell (§9, C9): an open stroke into each sign whose cell the engine lists and a stroke into each sign the engine's
  prastāra fixes at a point (`stampDrops`: `open(s)` or `prastara[g][C][s] = 1`, two paths, `data-signs` each), so a
  sign the day fixes at no point gets none. The hub's `varies` title and the step's words say `the Moon’s sign changes
  over the birth day, so its slots stay open where that changes the point`. Until green-up review 1's fixes it dropped
  open strokes in all twelve signs. As it appears its houses are washed and their numerals 600, as every contributor's are (house 1
  at Meṣa, the pose before a turn, the words naming the houses); from its rotate step on the ring has no sign to stand
  at, so no cell is washed and no house numeral is drawn: its twelve cells dotted `--caution`, the hub's `Mo sign
  varies` saying why, and its houses said in words, in the step's words (the stepper's title, the announcement, the
  spoken list) and, for a graha, the `varies` title: `the Moon’s sign changes over the birth day (Aquarius, then
  Pisces), so the signs of its houses 3, 6, 10 and 11, which give the Sun a point, change with it, and its slots stay
  open where that changes the point` (on the Sun's ring: the Sun's points from the Moon are houses 3, 6, 10 and 11,
  the engine's BPHS table, 66.43–45; houses counted from the Moon always fall in signs; which signs, the birth time decides: from Kumbha 3,
  6, 10 and 11 are Ar, Cn, Sc and Sg, from Mīna Ta, Le, Sg and Cp. Review 1 of wave 4 found the words `stand on no
  sign`, which describe the unturned ring, said of the houses; review 2 found its fix, `the signs its houses that give
  the Sun a point (3, 6, 10, 11) fall in change with it`, read first as `fall in change`, and this example naming
  Jupiter beside the Sun's houses, where Jupiter's from the Moon are 2, 5, 7, 9 and 11) (the Lagna's `varies` keeps the app's shared title, `The birth time is unknown: the Lagna changes
  with the birth time.`, its houses in the step's words); its drops leave a ring that marks no sign. The signs are
  named where the engine lists them, in time order: the Moon's are UT-5's `unknownTime.moonSigns` (KxInput
  `movingSigns`); no engine field lists the signs the Lagna or another graha takes over the day, so their words say
  only that the sign changes (reading them from UT-8's longitude arcs would be the renderer's reckoning, D24).
  Port-C wave 4 named the Moon's (wave-3 review 2 asked for the signs; its fix gave the houses alone). Wave-3 review 2 found the numerals 1–12
  kept (at 400) from the rotate step on, house 1 still over Meṣa, so the ring read as houses counted from Aries: a
  frame the contributor does not have. So at every drop step a washed
  cell covers exactly the signs its strokes fall into (a turned contributor) or no cell is washed (one whose sign
  moves); the unit test holds both for every graha and contributor of the reference chart and Chennai 1980-03-16.
  Green-up review 2 found the moving contributor's ring washed at Meṣa-based signs through its drop step (the Sun's
  ring from the Moon on Chennai: houses 3, 6, 10, 11 washed over Ge, Vi, Cp, Aq while the strokes fell into Ar, Ta,
  Cn, Le, Sc, Sg, Cp), so six of the seven drops left unwashed cells.
- `D` steps the active stepper (the Stamp while it runs, else Śodhana), `⇧D` back (discrete), `Esc` ends the Stamp,
  from the drawing and from the card's controls alike (§8); past the last step the ring is whole again. Starting the Stamp sets Śodhana to rest; a Śodhana step ends the Stamp.
  Reduced motion: each step is discrete. The step is the card's own (not kept per tab): it ends with the focus.
- The title row gives way: the Devanagari gloss shows from a 470 px body (1440, the opened card) and goes at 1280,
  where the second stepper needs its room (the prototype's rule: the gloss first); there the row's gaps close up to
  4 px and its three controls take one inner inset, 7 px from the control's outer edge to its words (`kx-tight`: the
  Graha | Field options 5 px inside the track's 2 px, the steppers 6 px inside their 1 px border; the prototype's
  close-up is 6 px). Without it the row overflowed the 405 px card by 22 px, Collapse pushed out. Both steppers keep
  one width in every step. Layers review 3 found the steppers at 4 px (5 px to their words) beside the mode control's
  11 px, so the row read cramped and uneven.
- The gloss left out is listed (SCOPE C57 on C21's terms, C64): where the title row leaves it out, the card's note says
  so with the kit's left-out ladder (`leftOutRungs(['the name in Devanagari'])`: the words, `1 not drawn for want of
  room`, `1 not drawn`, `+1`), the first rung that fits the room the row leaves it (from the note's left edge to its
  right and the spacer after it, as strata's note reads it), `+1` also where none fits, so the note is never invisible.
  A shorter rung is titled with the words (`Not drawn for want of room: the name in Devanagari`), Latin letters only
  (§8). The spoken list's last line, and so Copy as text, says it with the gloss: `Not drawn for want of room: the name
  in Devanagari, कक्ष्या` (model `glossLine`; the Devanagari run tagged `sa-Deva` by the card's `ScriptTxt`). The gloss and the note are
  one rule, the body under 470 px, so exactly one stands. At 1280 the 405 px card's row leaves about 31 px free (read
  from a wave-2 shot's ink columns); `+1` and its 4 px gap take about 18 px, so `+1` stands there (the e2e prints the
  rung and its width: §13, the wave-3 evidence). Before
  the card's width is read, the card stands as the narrowest: no gloss, the note `+1` (the unit test's server render).
  Where the field is under `HUB_F` too, the note joins the two with ` · `, the steppers' note first.

## 17. The citation (AV4) and the unknown-time keys (AV6)

- The rule line's source is `chart.ashtakavarga.kakshyaSource` (`Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31`), the
  renderer's constant gone (T-EQ, unit and e2e). Under Devanagari numerals it keeps its Latin digits (SCOPE C23: a
  citation names an edition's verse and is copied and searched as printed), drawn and in the rule's whole text
  (`ruleText`: the title once the line steps down a rung, and what a screen reader hears), while the checks take the
  numerals (`SAV sum ३३७`); the unit test renders the card under `devanagari` and reads both. Green-up review 1 found
  the source put through the display's numerals, `Phaladīpikā २३.१६–१९; Sūrya Siddhānta १२.३१`, which no edition prints.
  Where the engine gives no source, the rule line says `the order’s source was not given` (Latin letters, §8).
- AV6, per cell (SCOPE C9, §9): a slot is open exactly where the engine lists `ashtakavarga.prastara.<P>.<C>.<s>`; the
  contributor key `ashtakavarga.prastara.<C>` is their union. T-STATE: the reference chart's unknown state lists cells
  of As only; Chennai 1980-03-16 of As and Mo, and not `Su.Mo.8` (the Sun's ring's Sg slot from the Moon is solid);
  the open slots per ring are the engine's cell keys for that ring (unit test and e2e), and the prastāra's undetermined
  cells are the same keys (unit test on 1980-03-15, the host step).

## 13. Evidence (copied from `$EV`, which is not durable)

- S10-A1, the prototype's sizes (`$EV/inst3/05-kakshya-field/gate-r3/05-kakshya-field_ref_1280_light_1x.png`, `…_ref_1440_…`):
  at 1280 the frozen prototype drew a 395 px card (F = 365) beside a 488 px grid, Field omitted (`Graha only`); at
  1440 F = 525. The port draws the shipped grid (576 / 516 px) and the field beside it at F = 488 / 388 (477 / 377
  beside a classic scroll bar; §1, SCOPE C12), Field in place at 1440 and as the opened F = 600 card at 1280. Round 3,
  before C12, drew F = 484 / 384 (473 / 373). The port's own measures are in the e2e log the step prints (`S10-A1`:
  the view, the gutter, the card, the tables, the card's sides and F; wave 4: card 505 / 405, F = 477 / 377).
- Round 3's scale at its sizes, before C12 (unit test `S10-A1` then, Inter metrics; history, not the sizes drawn now):
  the sign band's text needs less than BAND_MIN,
  so k = (241.5 − 29.47)/266 = 0.7971 at F = 484 (fieldScale 0.836, Field in place) and k = (191.5 − 29.47)/266 =
  0.6091 at F = 384 (fieldScale 0.440, the opened card); beside a classic scroll bar k = 0.7764 at F = 473 (0.799)
  and 0.5885 at F = 373 (0.375); the opened card is F = 600, k = min(1, 270.03/266) = 1. (Round 3 found the body
  first taken as the card less 34, F = 482 / 382: the card's line is a shadow and takes no width.)

### Fix round 1: the evidence run

`$EV` = the close-out's throwaway working folder (not durable; the lines are copied here). e2e:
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

### Fix round 3: the evidence run

`$EV` as above. e2e: `E2E_STEPS=ashtakavarga,strength,instruments/kakshya,instruments/kakshya.motion $EV/e2e.sh
$EV/port/c/runs/S10-r1`, log `$EV/port/c/runs/S10-r1.log`: `1100 checks, 4 failures, 226 screenshots`; console 0
messages, page errors 0. The four: `new-chart.mjs` (`at 1440 × 900 neither column scrolls …`, not this lane's); `R-Q:
the mode, the Śodhana step and the cursor's sign kept over the Strength segment's switch to Ṣaḍbala and back (Graha ·
rest · 11 · 11, 3 · 3 before …)` (S16's `idPrefix`, §12); the key chain's words, read before the live region's 250 ms
debounce had set them (the step now waits for them); the contrast step's weights, read on the Moon, whose trikoṇa row
keeps no raw value (the step now steps a graha whose row has both). The rerun of the kakṣyā step after those two step
fixes, `E2E_STEPS=instruments/kakshya $EV/e2e.sh $EV/port/c/runs/S10-r2` (log `$EV/port/c/runs/S10-r2.log`): `709
checks, 5 failures`, none in the field's step: the intake's fresh-profile launch (`electron.launch: Timeout 60000ms
exceeded`, `new-chart.mjs`) and four main-process lines from it (`The background calculation engine did not start
within 20 s`), at a load average about 30. Every kakṣyā check holds there, these three among them:

```
ok   R-Q: the mode, the Śodhana step and the cursor's sign kept over the Strength segment's switch to Ṣaḍbala and back (Field · trikona · 3 · 3, 3 · 3 before; S16 passes the tab's idPrefix to the view, IN-kakshya §12)
ok   the keys one after another with no refocus, the keyboard on a cell throughout: 1440: Su → ×12 to Su:3, ← Su:2, Space, G, ↑/↓ Sa Ju Ma Su Ve Me Mo, Space on Mo, D ⇧D, G to Graha on Mo; 1280: Mo → ×12 to Mo:2, ← Mo:1, Space, G, ↑/↓ Sa Ju Ma Su Ve Me Mo, Space on Mo, D ⇧D, Esc to Graha on Mo
ok   contrast: the scene clean, Śodhana's unchanged numerals 400 and changed 600, the open slots, Varies rules and working Lagna's bar dotted (Śodhana on Ma; hc-light at 1440, Graha: 53 texts, 265 strokes; … hc-dark at 1280, Śodhana after trikoṇa, the opened card: 58 texts, 598 strokes)
```

The first run's lines as printed:

```
ok   T-LINK, the sign band and Field's rings: the SAV numeral of sign 4 marks the column head 4 (no row ) and moves the loupe to 4; in Field Sa's cell in sign 4 marks the row head Sa and the column head 4
ok   T-TRAD: a new tab's 5 opens Strength on its Ṣaḍbala segment (Ṣaḍbala), the field one segment away
ok   the mode, the Śodhana step and the cursor's sign (its cell's sign · the loupe's) are the tab's: Field · trikona · 3 · 3 after a view switch (3 · 3 before), Graha · rest on another tab, Field · trikona · 3 · 3 back on this one
ok   unknown time, Field at 1280 (F = 600, opened): the readout “Ar SAV” / “undetermined” / “Su BAV”, the word's rule 415.63–481.37; the loupe's fan drawn (8 lords, loupe ×)
ok   T-AUDIT under prefers-contrast: more ran in Graha / Field / Śodhana after trikoṇa
ok   the spoken list and Copy as text say every drawn ring's cell in every sign: Graha 1 1 1 1 1 1 1 1 1 1 1 1, Field 7 7 7 7 7 7 7 7 7 7 7 7 rings a sign
ok   kakshya: idle for 3 s (0 mutations, 0 frames)
ok   kakshya: first paint at 1440, the p95 of 20 cold mounts (the median of 3 runs) 25.9 ms (≤ 50; load 36.22, 5 processes)
ok   kakshya: the drawing's nodes in Graha 156 at 1440, 156 at 1280 (≤ 1200, INSTRUMENTS-PORT §6.2 S10)
ok   kakshya: a Field scrub frame at 1440, the p95 of 120 presses (the median of 3 runs): 3.00 ms (≤ 8; 120, 120, 120 frames)
ok   kakshya: a Field scrub frame at 1280 (the opened card), the p95 of 120 presses (the median of 3 runs): 3.50 ms (≤ 8; 120, 120, 120 frames)
ok   kakshya: the drawing's nodes in Field at 1280: 258 (≤ 1200)
ok   kakshya: the view switch at 1440 × 900 (cold), p95 43.4 ms of 20 (≤ 150)
ok   kakshya: the view switch at 1280 × 900 (busy host B), p95 35.8 ms of 20 (≤ 150)
ok   kakshya: Field: the drawing's nodes 277 at 1440, 277 at 1280 (≤ 1200)
ok   kakshya: no single noon value of a moving graha or a lagna in the instrument, its companion, inspector, spoken list or Copy as text
ok   kakshya reduced-graha: the last frame's pixels are the cold render's
```

The cold mounts are now the segment's (Ṣaḍbala and back: the view and the field's registry entry new each time); the
view switch's cold pass the same, its busy-host-B pass kept. The idle watch and the inspector's noon scan passed in
this run (the changes recorded in §12), as did all four motion strips.

Shots looked at: `79-ashtakavarga-1280-light-unknown.png` (the key's `undetermined` over its own dotted rule, no
swatch, every swatch on its row), `192-kakshya-field-opened-1280.png` (the F = 600 rim 10 px under the body's top,
clear of the title row), `179-kakshya-view-1280-parchment-dark.png` (the view as the window shows it),
`202-kakshya-contrast-more-unknown-field-1440.png` and `205-kakshya-contrast-hc-dark-1280-shodhana.png` (the dotted
marks dotted under more contrast; the opened card in Śodhana under High contrast dark).

Unit (`npx vitest run test/ui/instruments/kakshya.test.ts`): `Tests 91 passed (91)`. The rim under the body's top:

```
S10 the rim under the body's top (en): 1280 apex 76.50, 1440 apex 36.84, bar1440 apex 38.38, bar1280 apex 77.33, opened1280 apex 10.00, opened1440 apex 10.00
S10 the rim under the body's top (hi): 1280 apex 76.50, 1440 apex 65.56, bar1440 apex 66.38, bar1280 apex 77.33, opened1280 apex 10.00, opened1440 apex 10.00
```

### Review round 1: the evidence run

`$EV` as above. e2e: `E2E_STEPS=ashtakavarga,strength,instruments/kakshya,instruments/kakshya.motion $EV/e2e.sh
$EV/port/c/runs/S10-lane-rev3-r1`, log `$EV/port/c/runs/S10-lane-rev3-r1.log`: `E2E PASSED (partial: boot, new-chart,
ashtakavarga, strength, instruments/kakshya, instruments/kakshya.motion): 1116 checks, 0 failures, 235 screenshots`, at
a load average of 33 to 45. The round's new checks as printed:

```
ok   Graha at 1440: the loupe's fan in signs 11, 0, 1 marks exactly the contributors whose prastāra bindu is 1 on Su's ring, no open stroke, each at its lord's angle
ok   Field at 1440: the loupe's fan in signs 11, 0, 1 marks exactly the contributors whose prastāra bindu is 1 on each of the seven rings, no open stroke, each at its lord's angle
ok   unknown time, Graha at 1440: the loupe's fan in signs 0, 1, 2 marks exactly the contributors whose prastāra bindu is 1 on Su's ring, its open strokes exactly the open Mo and As, each at its lord's angle
ok   unknown time, Field at 1440: the loupe's fan in signs 0, 1, 2 marks exactly the contributors whose prastāra bindu is 1 on each of the seven rings, its open strokes exactly the open Mo and As, each at its lord's angle
ok   the keyboard on Su:1; hovering Mo's row head it is on Mo:1 (Mo:1), → moves it to Mo:2 (Mo:2), and the pointer gone it is on Su:2 (Su:2)
ok   kakshya: G, then G 200 ms into the MORPH: mid-way 114 motion nodes, the control on Field, then Graha; it lands in Graha (1 ring, Su), said “Graha: the Sun’s ring”
ok   kakshya: hovering Mo's row head cross-fades the ring (--dur-fast 120 ms): half-way 58 motion nodes, 20 fading (0.20, 0.80)
ok   kakshya focus-fade: the last frame's DOM is the cold render's
ok   kakshya focus-fade: the last frame's pixels are the cold render's
ok   kakshya reduced-focus: under reduced motion a row head's hover draws Su's ring at once (0 motion nodes)
ok   kakshya at 1440 × 800: a visible focus ring at each of 4 keys
```

The focus sweeps and audits read the sector ring (`ring: '.inst-hit-ring'`) in Graha, Field and Śodhana at all four
sizes. The figures, against unchanged budgets: first paint p95 21.1 to 35.9 ms (≤ 50); a Graha scrub frame 2.20 ms at
1440 and 2.40 ms at 1280; a Field scrub frame 7.20 ms at 1440 and 6.70 ms at 1280 (≤ 8; fix round 3 read 3.00 and
3.50 at a load of about 36); a MORPH frame 3.20 ms; the view switch 27.8 to 32.1 ms (≤ 150); the drawing's nodes 168
in Graha and 342 in Field (the 12 and 84 ring paths of `hitOutlined` added). The Field scrub figures are near the
budget at load 41 and are recorded here, not acted on.

Fast check: `check.sh` on the seven changed source and test files: `PASS typecheck (339s)`, `PASS lint (786s)`,
`PASS vitest-tests (262s)` (`test/ui/instruments/kakshya.test.ts`, `Tests 114 passed (114)`), `FAIL vitest-related
(302s)`: one test outside this lane, `strands.test.ts` › the ledger's budget (`transitLedger 36 months, nine grahas:
median 372.0 ms of 5`, budget 150 ms, at load about 35); the field's 114 pass there too.

Shots looked at: `175-kakshya-card-1440-parchment-light.png` (the mean's dashed circle under the SAV bars),
`191-kakshya-field-1440.png` (the cell's focus ring is its sector's outline on Su's Ta cell),
`195-kakshya-unknown-graha-1440-parchment-light.png` and `198-kakshya-unknown-field-1280-parchment-dark.png` (the
readout's `undetermined` rule clear of `Su BAV` below it), `193-kakshya-field-opened-1280-rule.png` (the opened card's
rule line whole), `187-kakshya-title-1440-trikona.png`, `223-kakshya-focus-fade-50.png` (half-way through the cross-fade
to Mo's ring: the caption's points and the readout's BAV cross-fading in place, the fan unchanged) and
`88-ashtakavarga-1280-light-unknown-devanagari-ma.png` (the host view with the field under Devanagari labels).

### S10 layers (2A-3, 2A-4): the evidence run

`$EV` as above. e2e: `E2E_STEPS=ashtakavarga,strength,instruments/kakshya,instruments/kakshya.motion $EV/e2e.sh
$EV/port/c/runs/kx-s10-layers-3`, log `$EV/port/c/runs/kx-s10-layers-3.log`: `E2E PASSED (partial: boot, new-chart,
ashtakavarga, strength, instruments/kakshya, instruments/kakshya.motion): 1142 checks, 0 failures, 257 screenshots`, at
a load average of 15 to 45. The step freezes the app's clock at 2026-12-12T12:00:00Z on the host chart (E2E Chennai
1980). The layers' checks as printed:

```
ok   S10-AV4: the card's title “Kakṣyā Field” and its rule's source “Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31” (the engine's kakshyaSource “Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31”)
ok   S10-GO4 Graha at 2026-12-12T12:00:00Z: Su 236.232° Sc Mo 1 against the engine's chart at the instant
ok   S10-AV1: “Su next point 2026-12-20 · in 8 d” over “enters Sg · kakṣyā of Ju” (the engine's next point Sg Ju at JD 2461394.3901, “enters Sg · kakṣyā of Ju”); the dashed pin at Sg Ju
ok   S10-GO4 Field: seven pins (Sa Pi Su 1 ⊃1, Ju Le Sa 0, Ma Le Su 1, Su Sc Mo 1, Ve Li Su 1, Me Sc Ve 1, Mo Cp Ju 0), each against the engine; no next-point pin in Field
ok   a scrub a day on (2026-12-13T12:00:00Z): the pins at the new instant's longitudes, the Moon 11.81° on
ok   S10-AV2: the hub at each step (bav: loupe 7; trikona: Śodhana · Su / after trikoṇa · Σ 15 / 4 trines reduced; ekadhipatya: Śodhana · Su / after ekādhipatya · Σ 8 / Ge 3 → 1 · Sc 3 → 0 / Sg 2 → 0; rest: loupe 7)
ok   Graha after the Stamp: T-COUNT and T-ANG, 1 rings (Su 48; Σ 48), each ring's slots the engine's prastāra, its marks (with those its transit pin stands for) its BAV total, every mark at its slot's middle within 0.01°
ok   S10-AV3: 24 steps by D, each drop the prastāra's column, no pins while it runs; D past the last ends it (off, 0 houses, 1 pin)
ok   Esc ends the Stamp (off); in Field its button is disabled (true)
ok   Śodhana under an unknown time, Su: bav: 12 undetermined, trikona: 8 undetermined, ekadhipatya: 8 undetermined; each listed value a Varies rule, every other the engine's; the rule's statement shown
ok   the title row and the rule line in every Śodhana step at 1440 and 1280: Copy as text and Collapse inside the card and hittable, the stepper one width after the switch, the rule's statement shown and unclipped, its tags the catalogue's words, its checks inside the line; …
ok   T-TRAD at 1280 × 800: the Chart form's title under the field card (752 > 734) and above the fold (776 ≤ 800)
ok   T-TRAD at 1440 × 900: the Chart form's title under the field card (807 > 789) and above the fold (831 ≤ 900)
ok   kakshya stamp-appear / stamp-rotate / stamp-drop: the last frame's DOM is the cold render's; the last frame's pixels are the cold render's
ok   kakshya: the Stamp's steps as strips, each ≤ 480 ms (stamp-appear 480 ms: step 1, 12 houses; stamp-rotate 480 ms: step 2, 12 houses; stamp-drop 480 ms: step 3, 12 houses, 4 dropped)
ok   kakshya reduced-stamp: under reduced motion a Stamp step lands at once (step 2, 0 motion nodes)
```

`⊃1` is a pin standing for one stroke of its own slot (`data-cover`): Saturn's ring draws 38 of its 39 points and its
pin the 39th. The two T-TRAD lines read the fold as `innerHeight`; the time bar's top is 728 and 828, so the titles at
752–776 and 807–831 stood under it (green-up review 1, §1). Unit: `test/ui/instruments/kakshya.test.ts`, `Tests 146 passed (146)`; the layers' tests are named
S10-GO4 (the pins at five sizes, both modes and three instants; the open slot's pin), S10-AV1 (the bottom captions in
every state of the next point, `needs the birth time` among them), S10-AV2, S10-AV3 and S10-AV6 (the open slots).
S10-AV4 is the e2e's check above against the engine's `kakshyaSource`.

Three rounds before this run, each fixed here: the 1280 title row overflowed by 22 px with the Stamp button in it
(`kx-tight`, §16); the Stamp's numerals crossed the house band at F = 384 (the band from the numeral's diagonal,
§16); and a reduction step at 1280 showed `Rule` alone (form 3, §7; the ladder also restarts when a step adds
Śodhana's tags, which left `Rule` alone at 1440 under an unknown time). The motion strips now let the sign's focus go
before their frames (the cold render holds no focus ring).

The figures, against unchanged budgets: first paint p95 37 to 49 ms (≤ 50); a Graha scrub frame 3.00 ms at both sizes;
a Field scrub frame 6.00 ms at 1440 and at 1280 (≤ 8); a MORPH frame 4.00 ms; the view switch 18.0 ms (≤ 150); the
drawing's nodes 199 in Graha and 381 in Field. The Field scrub is near its budget under load: 8.00 ms at load 27 in
the first run and 9.00 ms at load 41 in the second (a FAIL there, recorded here and not acted on). In node, with the
test's unmemoised text measure, `kxState` in Field takes about 3.2 ms without the sky and 4.6 ms with it.

Shots looked at: `187-kakshya-layers-graha-1440.png` (the solid pin in Sc on the Moon's slot, the dashed next point
in Sg, the loupe's Mo slot washed), `188-kakshya-layers-field-1440.png` (seven pins, the opened Sc cell),
`189-kakshya-layers-shodhana-1440.png` (the hub's account, the convention's outlined chips),
`190-kakshya-layers-stamp-rotate-1440.png` and `191-kakshya-layers-stamp-drop-1440.png` (the twelve houses about the
hub, the dropped points on the prastāra's signs), `192-kakshya-layers-graha-1280-parchment-dark.png` (the closed-up
title row with Collapse inside the card), `207-kakshya-unknown-shodhana-trikona-1440.png` (the open pin and `next
point: needs the birth time`) and `83-ashtakavarga-1280-unknown-light-trikona.png` (form 3: `Rule · Kakṣyā 8 × 3°45′`,
`BAV BPHS`, `rules (3)`, `nodes`, `3 checks`).

### Layers review round 1: the fixes and their evidence

The review's problems, each with what changed: the hub's `before → after` and the rule tags drawn without U+2192
(the shared arrow; `… made 0`, §15); the conv chip's title and the nodes in Latin words (§8, §15); the next point's
direction worded as the side entered from (`· from its end`, §14); the Stamp's `varies` as the Varies mark and its drops
from the prastāra's column (§16); the next point as a caption and the Stamp's shorter turn recorded as deviations; the
rule line's forms by card width (§7); the spoken `Reduction branches` (§8); the hub's nodes line as the SVG Unverified
badge (§15); the keyboard ring broken around a pin (§8); 2 px of background between chips on neighbouring lines
(§15); the pins' key items ` · ` apart and the open state one name, `may hold a point` (§14); the open pin half filled
(§14).

Unit: `test/ui/instruments/kakshya.test.ts`, `Tests 155 passed (155)` in the fast check. The round's tests: `S10-GO4 F
= …: no cell's keyboard ring meets a pin` at F = 600, 484, 473, 384 and 373 (Graha with the dashed next point and Field,
the reference chart and Chennai 1980; the least clearance past the need 0.01 to 0.25 px); `S10-AV1 the pins’ key`;
`S10-AV2 outlined chips on neighbouring account lines` (a made-up trace with a convention change and a node change on
neighbouring lines: 2.00 px least at F = 600, 484 and 473, one chip in the compact form at 384 and 373); the A11Y-008
`the layers` test per script (1868 titles and hit names and 2296 spoken lines in Latin, 1860 and 2296 under Devanagari
labels); the S10-AV2 tags under each reduction setting with no U+2192; the S10-AV3 drops equal to the prastāra's
column and the signed turn; the open contributor's `varies` over its Varies rule. The e2e step compares the bottom-right
caption's first row with the engine's next point exactly (its date and civil days in the chart's zone), reads the hub's
arrows as drawn paths, and focuses the transit cell to check that its ring is broken around the pin.

e2e: `E2E_STEPS=ashtakavarga,strength,instruments/kakshya,instruments/kakshya.motion $EV/e2e.sh
$EV/port/c/runs/S10-AV-fix1-r4`, log `$EV/port/c/runs/S10-AV-fix1-r4.log`: `E2E FAILED (partial: boot, new-chart,
ashtakavarga, strength, instruments/kakshya, instruments/kakshya.motion): 1141 checks, 2 failures, 258 screenshots`. The
two failures are the new-chart step's intake preview (`chart.chart-south 284>273`, `chart.chart-east 284>273`), another
lane's; every check of the four steps here passes. The round's checks as printed:

```
ok   S10-AV1: “Su next point 2026-12-20 · in 8 d” over “enters Sg · kakṣyā of Ju” (the engine's next point Sg Ju at JD 2461394.3901 (Asia/Kolkata): “Su next point 2026-12-20 · in 8 d” over “enters Sg · kakṣyā of Ju”); the dashed pin at Sg Ju
ok   the focused transit cell's ring (Su:7, focus-visible true) broken around the pin in 1 pieces, its centreline 2.02 px from the pin's ink box (≥ 2, to the path data's rounding: 1 px of background past its 1 px half width)
ok   S10-AV2: the hub at each step (bav: loupe 7; trikona: Śodhana · Su / after trikoṇa · Σ 15 / 4 trines reduced; ekadhipatya: Ge 3 → 1 · Sc 3 → 0 / Sg 2 → 0 / Śodhana · Su / after ekādhipatya · Σ 8 (3 arrows drawn for 3 changed signs, 0 texts with U+2192); rest: loupe 7)
ok   S10-AV3: 24 steps by D, each drop the prastāra's column, no pins while it runs; D past the last ends it (off, 0 houses, 1 pin)
```

The `→` in the AV2 line is the log's reading of each drawn arrow path. The figures, against unchanged budgets, at a
load of 3 to 13: first paint p95 38 to 49 ms (≤ 50); a Graha scrub frame 3.00 ms at both sizes; a Field scrub frame
7.00 ms at 1440 and 8.00 ms at 1280 (≤ 8); the view switch 15.0 to 18.0 ms (≤ 150). An earlier run of this round
(`S10-AV-fix1-r2`) stopped at boot (`.app-header` not shown in 20 s, the app idle) while another lane's run on the same
build passed boot; it was stopped and run again.

Shots looked at: `190-kakshya-layers-shodhana-1440.png` (the hub's `Ge 3 → 1 · Sc [3 → 0]` over `Sg [2 → 0]`, the arrows
drawn strokes of the digits' weight, the two chips apart with background between), `188-kakshya-layers-ring-pin-1440.png`
(the Sc cell's ring broken around the Sun's pin, background on each side of it), `208-kakshya-unknown-shodhana-trikona-
1440.png` (the open pin in --caution, half filled; the key `point · no point · may hold a point`, each after its pin, above
`next point: needs the birth time`), `62-ashtakavarga-1280-light-devanagari.png` (`re-enters सिंह · kakṣyā of सूर्य ·
from its end`) and `192-kakshya-layers-stamp-drop-1440.png` (Su from Pi, its houses about the hub, no pin while the
Stamp runs).

Fast check: `check.sh` on the five changed source and test files: `PASS lint`, `PASS vitest-tests`; `FAIL typecheck`
only in `test/yogas/unknown-time.test.ts` (another lane's file, 3 errors); `FAIL vitest-related`: one timed test outside
this lane, `strands.test.ts` › the ledger's budget (median 211.3 ms against 150 ms, under load), 289 of 290 passing.

### Layers review round 2: the fixes and their evidence

The review's problems, each with what changed. The next point's row names the kakṣyā entered, never a sign ingress
(`enters the kakṣyā of Ju in Sg`, `re-enters …`; its title the side entered from, with no pointer to the natal Grahas
table, the spec's string and the code's one; §14). The open pin is the open `--caution` chevron (§14, a deviation
below). The loupe marks the transit's slot by 1 px `--accent` ticks at its edges on both rims, never a fill, and the
Lagna's lord keeps `--lagna` under the transit's weight (`.kx-lord.kx-tw-l:not(.kx-lg)`; §14). The dashed next pin's
outline is its own `pinGeom` half width (no `NX_OW`). D, ⇧D and the Stamp's Esc act from the card's own controls (§8,
§16). The node words in the nodes tag, `over the birth day` in the Stamp's title, the note `no Stamp, Śodhana` (§5),
the stylesheet's header on the accent. The pending rows carry `data-pending` and the cold switch names its exceptions
(`transits` 200 ms, `next point` 350 ms; §14). The step file runs at one frozen instant (FROZEN, 2026-12-12T12:00:00Z),
and so do the host step and the motion step; the scrub moves the tab's instant with the Sūryāntara dial and checks the
pins, the time bar and N. State coverage adds the Stamp at step 21; the unknown time checks its pins against the
engine; the title row checks the Stamp's box.

Unit: `test/ui/instruments/kakshya.test.ts`, `Tests 160 passed (160)`; the fast check `PASS typecheck`, `PASS lint`,
`PASS vitest-tests` (632 tests), `PASS vitest-related` (331). The round's tests as printed:

```
S10-GO4 50 instants × 2 orientations × 2 directions × Graha and Field: 1600 pins; retrograde at some instant Ju Ma Me Sa; ingresses Mo 2026-12-14T17:06:00.000Z, Su 2026-12-16T04:55:03.000Z, Me 2026-12-22T02:09:43.000Z, Ve 2027-01-01T17:52:53.000Z; the worst |Hermite − chart| 0.000128°
S10-GO4 the open chevron's opening in Field (the least in-place F 395): F = 395: 2.02 px, F = 473: 3.79 px, F = 484: 4.02 px, F = 600: 5.00 px
```

with the loupe's slot ticks (four 1 px pieces on the rims, no fill; the As lord `kx-lord kx-lg kx-tw-l` at 600 and
titled; every stylesheet fill on `kx-tw-l` behind `:not(.kx-lg)`), the `data-pending` markers (`transits` on the hub
and the bottom-left row, `next point` on the bottom-right) and S10-AV4 (the rule line's source follows
`kakshyaSource`: the engine's, a changed one, and the words for an absent one).

e2e: `E2E_STEPS=ashtakavarga,strength,instruments/kakshya,instruments/kakshya.motion $EV/e2e.sh
$EV/port/c/runs/S10-AV-rev3-r2`, log `$EV/port/c/runs/S10-AV-rev3-r2.log`: `E2E FAILED (partial: boot, new-chart,
ashtakavarga, strength, instruments/kakshya, instruments/kakshya.motion): 1243 checks, 5 failures, 261 screenshots`.
Two are the new-chart step's intake preview (`chart.chart-south 284>273`, `chart.chart-east 284>273`), another lane's.
One is the time bar's chip, which no view mounts yet (§12). Two are the cold view switch at 1280 × 900 (cold and busy
host B): the ring of the cell under the landing pin re-broken around it, an unfocused ring not drawn (§12, §14); at
1440 × 900 both pass, every pending series named and landed within its figure. The first run of the round
(`S10-AV-rev3-r1`, 1241 checks, 7 failures) froze the clock with Playwright's and read the switch as
`pending with no view request after the press` at both sizes: its fake `performance.mark` timed the switch from after
the press, and an installed clock stays for the run, into every instrument step after this one; the step now fixes the
page's own `Date` and lets it go (§14). The round's checks as printed:

```
ok   S10-AV1: “Su next point 2026-12-20 · in 8 d” over “enters the kakṣyā of Ju in Sg” (the engine's next point Sg Ju at JD 2461394.3901 (Asia/Kolkata): “Su next point 2026-12-20 · in 8 d” over “enters the kakṣyā of Ju in Sg”); the dashed pin at Sg Ju
ok   SCRUB: the dial's → moves the tab's instant a day on (2026-12-13T12:00:00Z) and the field's pins to the engine's longitudes then, the clock still at 2026-12-12T12:00:00Z: the Moon 11.81° on
FAIL I5: the time bar names the view instant “at 2026-12-13 17:30 · Now” while the field shows it (chip false; …)
ok   the loupe at 2026-12-13T12:00:00Z: the transit's slot (As's) ticked, 4 ticks 1px in rgb(10, 100, 216), fill none (1 .kx-tw drawn, no washed sector); its lord “kx-lord kx-lg kx-tw-l” in rgb(168, 77, 10), the Lagna's ink rgb(168, 77, 10)
ok   N (the dial's) returns the tab's instant to now: the time bar without its chip (false), the field's pin back at 2026-12-12T12:00:00Z (Su 236.232°)
ok   S10-AV3: 24 steps by D, each drop the prastāra's column, no pins while it runs, the button one width (54.79–54.79 px); D past the last ends it (off, 0 houses, 1 pin)
ok   D, ⇧D and Esc from the card's controls step the drawing, the keyboard kept on the control: Stamp d step 2; Stamp d step 3; Stamp Shift+D step 2; Stamp Escape ended; Śodhana d trikona; Śodhana Shift+D bav; Śodhana Shift+D rest; the mode switch d bav, ⇧D rest
ok   S10-GO4 under an unknown time, Field at 2026-12-12T12:00:00Z: Sa Pi Su 1, Ju Le Sa 0, Ma Le Su 1, Su Sc Mo o, Ve Li Su 1, Me Sc Ve 1, Mo Cp Ju 0 against the engine, 1 in an open slot drawn as the open chevron
ok   kakshya: at 1440 × 900 (cold) every pending series is a named exception, lands within its figure, and moves nothing
ok   kakshya: at 1440 × 900 (busy host B) every pending series is a named exception, lands within its figure, and moves nothing
FAIL kakshya: at 1280 × 900 (cold) every pending series is a named exception, lands within its figure, and moves nothing (run 2: 1 elements moved as the series landed (path.inst-hit-ring 232.70 277.34 67.55 67.55); …)
ok   kakshya: Stamp, step 21 · unknown time: audited, measured (first paint 28.1 ms at 1440, 27.5 ms at 1280), scanned for noon values, 0 failures
```

The `N` line passes only because the chip is never shown; it holds once the chip is mounted. The figures, against
unchanged budgets, at a load of 1.3 to 5.2: first paint p95 21.4 to 33.2 ms over the state coverage (≤ 50); a Graha scrub frame 2.90 to
3.00 ms; a Field scrub frame 6.90 ms at both sizes (≤ 8); the view switch p95 35.1 ms (1440 cold), 27.4 (1440 busy
host B), 56.2 (1280 cold) and 33.9 (1280 busy) (≤ 150). Under r1's fake clock the same figures read in whole ms (first
paint 36 to 44 ms).

Shots looked at: `191-kakshya-layers-scrub-loupe-1440.png` (the As slot of Sc bracketed by the blue ticks, its later
edge on the loupe's own edge; `As` in the Lagna's ink, 600; the bottom right `enters the kakṣyā of Ju in Sg`),
`207-kakshya-unknown-pins-field-1440.png` (the Sun's pin in Mo's open slot of Sc an open olive chevron, clear of the
dotted strokes and of the keyboard ring broken around it; the key `point · no point · may hold a point`),
`190-kakshya-layers-scrub-field-1440.png` (the seven pins a day on).

### Layers review round 3: the fixes and their evidence

The review's problems, each with what changed.

- The cold view switch at 1280. The review blamed `keySign`, which moves from the Lagna's sign to the transit's when
  the sky lands. That move only changes which cell holds tabindex 0: every cell draws its ring either way, so it moves
  no geometry. The element that moved was the unfocused ring of the cell under the landing pin, re-broken around the
  pin. The ring is now broken only for the cell that holds the keyboard (`kbd`, §8). Every other cell's ring is the
  whole sector, whatever lands, so nothing in the drawing moves as the series lands. IK's `standing()` is unchanged,
  and the request to change it is withdrawn (§12).
- The ring touched the marks. It now lies on the band's edges, moved out by `2 − inset` where the marks end less than
  2 px inside, with its sides on the spokes. In the keyboard's cell it breaks where it would come within 1 px of any
  mark, open stroke, dot, SAV bar or pin (§8).
- Trikoṇa's tags: after trikoṇa the rule line shows only the two-zeros rule. The occupancy rules and the nodes tag
  stand at ekādhipatya only (§15).
- The place and minute: the pins and the bottom-left row are reckoned at the Transits view's place
  (`transitPlace`: home ?? birthplace under topocentric positions) and at the floored minute (`minuteJd`). AV1 stays
  at the birthplace, and its title says so (§14).
- The drawn `slot`: the key and the rule read `stroke = a point from the kakṣyā’s lord`. `slot` is now used only in
  titles and spoken words (§6, §7).
- The spoken articles come from one helper (`theWords`: the Sun, the Moon, the Lagna; Jupiter, Mars).
- One inset at 1280: 7 px for the segmented control and the steppers (§16).
- The bottom-right stack under an unknown time reserves only `next point: needs the birth time`.
- The readout's clearance now counts the Varies rule's ink: 1.5 px from the farthest ink to the frame's centreline,
  which leaves 1 px of background (§4).

Unit: `test/ui/instruments/kakshya.test.ts`, `Tests 164 passed (164)`, 183 s on a busy machine. The fast check:
`PASS typecheck`, `PASS lint`, `PASS vitest-tests` (635 tests across 4 files), `PASS vitest-related` (334). The
round's new tests:

- The rings on the edges at every F.
- The per-cell clearance from all ink, in Graha and Field (charts ref/digit, ref/rekha-bindu and chennai1980/As),
  with the other rings whole.
- R-R: the hit keys and outlines are identical with the sky pending and done, at 484, 384, 473 and 373.
- The tags per step.
- The articles for Su, Mo, As, Ju and Ma.
- The readout's ink, the Varies rule included.
- The place rule and the minute. Under topocentric positions the home place moves the Moon by more than 0.01°;
  under geocentric positions the two places give one longitude.
- The bottom-right row's birthplace title.

e2e: `E2E_STEPS=instruments/kakshya,ashtakavarga,strength $EV/e2e.sh $EV/port/c/runs/S10-AV-rev0-r4`, log
`$EV/port/c/runs/S10-AV-rev0-r4.log`. Every S10 check passes, and all four view switch lines read ok:

```
ok   kakshya: at 1280 × 900 (cold) every pending series is a named exception, lands within its figure, and moves nothing
ok   kakshya: at 1280 × 900 (busy host B) every pending series is a named exception, lands within its figure, and moves nothing
ok   the focused transit cell's ring (Su:7, focus-visible true) broken around the pin in 1 pieces, its centreline 2.13 px from the pin's ink box (≥ 2, …)
ok   the title row and the rule line in every Śodhana step at 1440 and 1280: … 1440 trikoṇa tags [two zeros: no change]; 1280 insets 7 / 7 / 7 px; … 1280 trikoṇa tags [two zeros: no change]
ok   the drawing's name in Latin letters, the graha by its English name with its article: “Slot field, the Sun’s ring” in Graha, “Slot field, seven rings” in Field
```

The failures left are other lanes': the intake preview (`chart.chart-south 284>273`, `chart.chart-east 284>273`) and
the I5 chip, which no view mounts yet (§12). `E2E FAILED … 1218 checks, 3 failures, 221 screenshots`.

The topocentric check with a home place was added after r4 started, and was run alone with
`E2E_STEPS=instruments/kakshya`:

- r5: its Settings section locator was wrong. The harness put the setting back.
- r6: its own string compared the stored name with `New York`, but the gazetteer's name is `New York City`.
- Every comparison passed in r6. In r7 (`$EV/port/c/runs/S10-AV-rev0-r7.log`) every line of the step reads ok:
  `E2E FAILED (partial: boot, new-chart, instruments/kakshya): 852 checks, 1 failures, 80 screenshots`. The one failure
  is the I5 chip, and all four view switch lines read ok again. r7's lines:

```
ok   Settings: topocentric positions on, the home place New York City (40.71427, -74.00597)
ok   topocentric, Field at 2026-12-12T12:00:00Z: the seven pins at the home place's longitudes (Sa 343.697°, Ju 122.788°, Ma 131.541°, Su 236.234°, Ve 191.601°, Me 225.142°, Mo 274.275°), each against the engine there; the Moon 1.182° from where the birthplace sees it
ok   topocentric at the home place (the Transits view's place “New York City”): every pin's sign, kakṣyā, lord and point are its gocara row's; read 1 ms after the view opened
ok   topocentric, Graha on the Moon: the bottom-left row “Mo in Cp · kakṣyā of Ju · no point” is the gocara table's Moon row (“Mo in Cp · kakṣyā of Ju · no point”)
ok   Settings put back: topocentric false, home place none
```

At the birthplace the same Moon stands 1.182° back, at 273.09°: Cp's first kakṣyā (Sa's), where the home place puts it
in the second (Ju's). The check therefore tells the two places apart. The figures, against unchanged budgets, at a load of 1.75 to 2.20:

- first paint p95: 24.4 ms at 1440 and 24.6 ms at 1280 (≤ 50)
- scrub frame: Graha 2.70 / 2.60 ms; Field 5.20 / 5.80 ms (≤ 8)
- MORPH frame: 5.80 ms (≤ 8)
- view switch p95: 35.2 ms (1440 cold), 27.9 (1440 busy), 33.9 (1280 cold) and 27.9 (1280 busy) (≤ 150)

Shots looked at:

- `188-kakshya-layers-ring-pin-1440.png`: the Sc cell's ring on the band's edges, 1 px or more clear of every mark.
  It is broken around the pin, and the key reads `stroke = a point from the kakṣyā’s lord`.
- `199-kakshya-title-1280-trikona.png`: Graha | Field, Śodhana and Stamp with one inset.
- `204-kakshya-shodhana-trikona-1440.png`: the rule line `[BAV BPHS] [two zeros: no change] 3 checks`, with no
  rules tag and no nodes tag.
- `205-kakshya-unknown-graha-1440-parchment-light.png`: the Varies rule under `undetermined` ends about 2 px short of
  the fan's frame.
- `206-kakshya-unknown-graha-1280-parchment-dark.png`: `next point: needs the birth time` on the key row's line, with
  no empty line under it.

### Port-C green-up: the fixes and their evidence

All 89 green-up items were checked against the files as they now stand. They come from:

- the S10-AV reviews, rounds 1 to 3;
- S10-lane review 1;
- the last fix report's open items and its ruling requests;
- the requests from IK.

What changed, each item with a check that would have caught it:

- **The ring's break around a pin (29).** The pin's ink is now its true outline (`pinInk`):
  - a solid pin is its triangle;
  - an outline or dashed pin is its triangle with the edges moved out by half the stroke, cornered at the mitres;
  - the open chevron is its side strips, its round ends and its kite.

  `cellRingPieces` cuts the ring by bisection, 2 px from that ink (§8). The old cut used the pin's box grown by the clearance, so it left wider gaps. The unit test holds every end of every break 2 to 2.01 px from the nearest ink, and at least one end of the pin's break against the pin's own ink. The e2e reads the same mitred ink from the page.
- **The rule line's forms (2, 22).** They are measured per step and width and asserted (§7's table). The old text, form 3 in every reduction step, was wrong at 1440 trikoṇa.
- **The Stamp from its own button (18).** D, ⇧D and Esc step and end it, and their spoken words are checked. The live text is read after the region's 250 ms debounce (`liveSaid`).
- **Per-tab state (R-Q; 19, 44, 58, 21, 65).**
  - The check now runs in the `bav` step, where the loupe stands, with the cursor off ring 0.
  - Field's keyboard ring is kept per tab (`reference` = `<focus>><ring>`).
  - A new focus graha forgets the ring, so a return to the first graha starts from its own ring. The e2e moves the focus away and back.
- **The dashed next-point pin (20).** `nxOk` counts it: one exactly where the engine's answer needs it, none elsewhere. It used to pass on an empty list.
- **The hub's Unverified badge (35).** It has the shared badge's 3 px corners (`--r-xs`).
- **S10-AV6 (46, 59).** The check is named S10-AV6 and asserts the open sets:
  - Chennai: Mo and As.
  - The reference chart with its time unknown: As only.
- **The spoken countdown (48).** It is said in words (`countdownWords`), not as the drawn `in 8 d`.
- **`cellAt` (52).** It takes the pointer's coordinates, with no double cast.
- **AV1 is prefetched (60).** For the Sun alone, whatever the focus, until green-up review 1 (below).
- **The bottom-right next-point row (61).** It waits for the chart at the instant (`nextRow`) before it paints.
- **No IAST in an aria-label or a title (63).** The mode switch is `Slot field mode`.
- **Hovering a row head (66).** It asks AV1 only after 300 ms, so a hover does not queue a slow search per graha.
- **Esc from the opened card's controls (67, 70).** The e2e presses Esc from the stepper and from the mode switch's checked radio.
- **The keys line (67, 74).**
  - Its Stamp clause is unit-tested.
  - It follows D29: with single-key shortcuts off it names no plain key.
- **R-O's sizes (69).** `sized` holds:
  - the classic gutter at 0 or 11 px;
  - the sides at 28 px;
  - F at 488 / 388 less the gutter (C12).
- **The Śodhana offer (71).** The unit test asserts F above `HUB_F`, where it used to restate the rule it tested.
- **The contrast step (72).** It reads in-place Śodhana at 1280 as well as the opened card. Its premise is corrected.
- **The Śodhana stepper speaks its step (73).**
- **Kit workarounds and a comment (76 (2), (4)).** The no-break spaces are gone, and the `onSelect` comment is correct.
- **The Field's keyboard grid (84, 85).** It is the kit's `grid`: one row per ring, one gridcell per slot, one Tab stop. The e2e checks the grid in Field and in Graha and across G.
- **The rule ladder measures only when laid out (87).**
- **The place for the pins (88).** The view and its prefetch read `transitPlace(chart, bus.place ?? home)`.
- **Rulings C11 and C12.**
  - The C11 titles are in place. The unknown-time check asks for the slots' lords exactly where the fan stands down.
  - C12's 14 px rail is in place.

Items that needed no change, with the reason:

- The open and no-point pins differ in shape as well as colour (0).
- The dashed pin's stroke (1, 31).
- The conv chip's words (3).
- The insets, 7 / 7 / 7 px at 1280 (4, 33).
- The unknown-time bottom-right row on the key line (5, 30, 51).
- The Lagna's ink (7).
- The CSS comment (8, 32).
- The Stamp in the title-row check (9, 34, 47).
- The pending series and the cold switch (11, 37, 41, 55).
- SCRUB and I5 (12, 38, 56).
- The 50 instants (13, 39).
- The focus ring and the pin (14).
- The buttons' keys (15, 26, 40).
- AV4 (16, 27, 43).
- The frozen clock (17, 28, 42).
- The focus fade (68).
- §5's `aria-pressed` (75).
- The kit's ladder, which ends at `Rule` alone (76 (1)).
- `wordSpace`, which takes the layout's injected measure where the kit's `wordGap` is bound to `kitMeasure` (76 (3)).

Requests and rulings are in §12 and in the report. Two items are not done: per-cell AV6 (77, 80), which waits on IR-AV under C9.
The engine half has since appeared in the tree:

- `unknownTime.ts` lists `ashtakavarga.prastara.<T>.<C>.<s>` (IR-AV §6.5);
- `test/unknown-time/av6.test.ts` tests it;
- r2's unknown-time lines print the keys.

No oracle twin of the cell keys was found in `oracle/py/unknown_time.py`. The read side stays as §12 plans it, for the round that follows IR-AV.

The fast check on every changed file of this lane: `PASS typecheck`, `PASS lint`, `PASS vitest-tests` (640 tests in 4 files, `test/ui/instruments/kakshya.test.ts` among them), `PASS vitest-related` (347 tests in 3 files).

e2e r1 (`E2E_STEPS=ashtakavarga,strength,instruments/kakshya`, `$EV/port/c/runs/S10-green-r1.log`) ended: `E2E FAILED … 1260 checks, 14 failures, 222 screenshots`.

- Nine of the failures are Strength's unknown-time checks, which are not this lane's.
- Five were this lane's, and each is fixed above:
  - the Stamp's spoken words, read before the debounce;
  - the rule line's form at 1440 trikoṇa;
  - Esc from the controls, which read the wrong radio;
  - the key walk, which started from a ring kept from the last graha;
  - S10-AV6, which used the wrong reference chart.

r1's figures, at a load of 9 to 11, against unchanged budgets:

- first paint p95: 24.9 / 27.3 ms (≤ 50);
- scrub: 2.90 / 3.00 ms;
- MORPH: 7.10 ms (≤ 8);
- Field scrub: 5.70 / 6.40 ms (≤ 8);
- view switch p95: 36.6, 36.3, 35.1 and 32.5 ms (≤ 150);
- unknown-time first paint: 32.6 / 31.0 ms.

e2e r2, after the fixes, the same steps into a fresh directory (`$EV/port/c/runs/S10-green-r2.log`): `E2E PASSED (partial: boot, new-chart, ashtakavarga, strength, instruments/kakshya): 1277 checks, 0 failures, 222 screenshots`. The console showed 0 errors and 0 page errors. The five checks that failed in r1 and the new checks all read ok:

```
ok   the focused transit cell's ring (Su:7, focus-visible true) broken around the pin (kx-pin kx-g) in 1 pieces, its centreline 2.000 px from the pin's mitred ink (≥ 2: …), the break's ends 2.000, 2.000 px from it (2 to 2.01)
ok   D, ⇧D and Esc from the card's controls step the drawing, the keyboard kept on the control: Stamp d step 2, “Stamp, step 2 of 24: Saturn’s houses turned to its sign, Leo”; … Stamp Escape ended, “Stamp ended: the ring is whole”; …
ok   the title row and the rule line in every Śodhana step at 1440 and 1280: … (1440 rest 1, 1440 bav 1, 1440 trikona 2, 1440 ekadhipatya 3, 1280 rest 2, 1280 bav 2, 1280 trikona 3, 1280 ekadhipatya 3) …
ok   Esc from the opened card's controls closes it at 1280: the Śodhana stepper: opened, then Graha, … “Graha: the Sun’s ring, the opened rings closed”; the mode switch: …
ok   R-Q: the mode, the Śodhana step, the Field ring and the cursor's sign kept over the Strength segment's switch to Ṣaḍbala and back (Field · bav · Ve:1 · 1, Ve:1 · 1 before; …)
ok   a new focus graha moves Field's ring to its own and forgets the last: Mo focused, the Tab stop on Mo:1; Su again, on Su:1 (Ve:1 before)
ok   the keys one after another with no refocus, the keyboard on a cell throughout: …
ok   S10-AV6 T-STATE: the engine opens Mo and As for E2E Kakshya Chennai 1980-03-16, time unknown (Mo and As), As for E2E Chennai 1987, time unknown (As); the drawing below opens exactly those it lists
ok   S10-A1: … its side inset the host's 14 px rail …: 1440: … card 505 (505), F 477 (477; card less 28, 28); 1280: … card 405 (405), F 377 (377; card less 28, 28)
```

r2's figures, at a load of 8 to 17, against unchanged budgets:

- first paint p95: 22.7 / 22.6 ms; across the sixteen audited states, the highest is 36.4 ms (Field, reduced motion, 1280) (≤ 50);
- scrub: 2.80 / 2.80 ms;
- MORPH: 4.60 ms (≤ 8);
- Field scrub: 5.60 / 6.10 ms (≤ 8);
- view switch p95: 31.5, 26.3, 32.7 and 27.2 ms (≤ 150);
- Field under an unknown time: first paint 34.9 / 35.2 ms.

Shots looked at:

- `188-kakshya-layers-ring-pin-1440.png`: Sc's ring broken at the pin, and the rule line in form 1.
- `199-kakshya-title-1280-trikona.png`: the title row at 1280 with one inset.
- `205-kakshya-unknown-graha-1440-parchment-light.png` and `206-kakshya-unknown-graha-1280-parchment-dark.png`:
  - at 1440 the fan stands;
  - at 1280 it stands down, with the readout `Sc SAV / undetermined / Su BAV` and `next point: needs the birth time` on the key row's line.
- `218-kakshya-contrast-hc-dark-1280-shodhana.png`: in-place Śodhana under high contrast, with `[BAV BPHS] [two zeros: no change] 3 checks` (form 3).
- `219-kakshya-contrast-hc-dark-1280-shodhana-opened.png`: the opened card's seven rings.
- `178-kakshya-card-1280-parchment-dark.png`: the 1280 card in form 2.

Before per-cell AV6 (ruling C9) landed, 205 showed the Moon's and the Lagna's slots dotted in every sign, Dhanus's
included, where IR-AV §6.5 fixes `Su.Mo.8` for the day; with C9 as built, that slot is drawn as the engine fixes it
(the wave-3 shots, §9).

### Green-up review 1: the fixes and their evidence

Each of the review's 21 problems was checked against the files and the review's shots first. What changed, each with
the check that now holds it:

- **Per cell under an unknown time (1, 2, 6, 10; SCOPE C9).** The field opens a slot exactly where the engine lists
  its cell, and the prastāra beside it marks exactly those cells undetermined (§9). Unit: `S10-AV6 per cell` (Chennai
  1980-03-16: `Su.Mo.8` not listed and its slot solid, `Ge` (s = 2) not listed and no point, the Moon's cells 50 open,
  34 fixed, 12 a point, the loupe and the cell names per cell, the Stamp's drops `8` in and `2` out), the T-STATE tests
  per cell key, and `S10-AV6 the prastāra beside the field` (the Sun's prastāra on 1980-03-15 against the derived
  vector: Saturn's row at Cn Le Li Sc Sg Aq, the Lagna's in all twelve). e2e: the T-STATE line, the open slots per ring
  against the engine's cell keys, the pins and the fan per cell, T-EQ with the prastāra's undetermined cells, and the
  host step's per-cell check (§11). The oracle twin is IR-AV's (§12).
- **C23 (4).** The source is passed as the engine gives it (§8, §17). Unit: `S10-AV4 under Devanagari numerals` reads
  the drawn source and the rule's whole text in Latin digits and the checks in Devanagari. The host's Latin-digit
  scan leaves out the kakṣyā order's citations (§11).
- **The focus fade (5, 8).** A change while it runs retargets it to the committed scene (§3). The motion step's
  `focus-fade` strip, which failed on the frame at p = 1, passes.
- **The fold (7).** The e2e measures the time bar's top; §1, §10 and the Deviations say what it finds, a deviation for
  a ruling.
- **R-Q's focus graha (9).** The host seeds its graha from the tab's `reference`, and the field writes the new focus
  there (§1). e2e: the Moon pressed and released, the ring moved, Ṣaḍbala and back.
- **Latin titles (11, 16).** The steppers' titles and the rule tags' and the chip's words (§5, §8, §15). Unit: the
  A11Y-008 test reads them all for IAST marks; e2e: the stepper's exact title per step.
- **Stale statements (12, 19, 20).** Line 10, §9, §12, §14 and the Deviations; the prefetch now asks AV1 for the tab's
  focus graha (`tabFocus`), and the 893 ms figure cites IR-AV §13.
- **The controls' inset (15).** The e2e holds each of the three at 7 ± 0.5 px at 1280.

Not changed, with the reason: the duplicate `data-pending` labels (13, 17, 18) are IK's (`switchRun`, §12); taking a
label off a run would make its landing read as a move. The title baseline 1.5 px below the lead's (14) follows C12,
which keeps the kit's top inset: put for a ruling (§12). The plan's F figures (21) are the orchestrator's.

Unit: `test/ui/instruments/kakshya.test.ts`, 172 tests, all passing. The fast check on every changed file: `PASS
typecheck`, `PASS lint`, `PASS vitest-tests` (644 tests in 4 files), `PASS vitest-related` (542 tests in 7 files). (An
earlier pass of it failed one test outside this lane, `test/ui/chartScene.test.ts`, which reads the source of
`components/ChartView.tsx` while its owner was changing it.)

e2e r1 (`E2E_STEPS=ashtakavarga,strength,instruments/kakshya`, `$EV/port/c/runs/S10-green-fix1-r1.log`): `E2E FAILED
… 1276 checks, 2 failures, 222 screenshots`. One was this round's own: the D and ⇧D check still asked the stepper's
title for `after trikoṇa`, fixed in the step. The other was a timing, Field's scrub at 1280 at 8.40 ms against 8 at a
load of 11 to 16 (6.10 in the green-up's r2); no budget is changed for it, and r2 measured 6.70.

e2e r2, the same steps after the title fix (`S10-green-fix1-r2.log`): `E2E FAILED … 1358 checks, 2 failures`. The D
and ⇧D check and Field's scrub (6.70 ms at 1280, 6.00 at 1440; MORPH 5.00) passed; the two failures were the busy
host B halves of the view switch at 1440 and 1280, `busyHostB gave no request to send`. IK changed `viewSwitch`'s
contract during the run (`test/e2e/lib/instruments.mjs`, 10:08): `busyHostB` now returns the requests (`hostBLoad`) for
the kit to send, where the step sent them itself. The step now gives `hostBLoad(ctx, ref)`, as the other instruments'
steps do.

e2e r3, the same steps after that (`S10-green-fix1-r3.log`): `E2E PASSED (partial: boot, new-chart, ashtakavarga,
strength, instruments/kakshya): 1360 checks, 0 failures, 222 screenshots`; console 0 errors, page errors 0. The view
switch with host B busy at each press (4 requests in flight) has a p95 of 35.3 ms at 1440 and 30.9 ms at 1280 (≤ 150).
Field's scrub is 5.90 ms at 1440 and 6.60 ms at 1280, and MORPH is 7.40 ms (≤ 8). The lines this round added or
changed, each the same in r1 and r3:

```
ok   T-TRAD at 1280 × 800: the Chart form's title under the field card (755 > 737); the fold is the time bar's top, 728 (the workspace ends at 728); at the workspace's top the title stands 51 px under it (755–779), a deviation for a ruling (IN-kakshya §1); a scroll of 59 px brings it whole above the bar (696–720 ≤ 728)
ok   T-TRAD at 1440 × 900: the Chart form's title under the field card (811 > 793); the fold is the time bar's top, 828 (the workspace ends at 828); at the workspace's top the title stands 7 px under it (811–835), a deviation for a ruling (IN-kakshya §1); a scroll of 15 px brings it whole above the bar (796–820 ≤ 828)
ok   R-Q with Mo the focus graha (pressed, then Esc): the focus graha, its Field ring and the cursor's sign kept over Ṣaḍbala and back: before Mo (the prastāra of Candra) · Me:1 · 1, after Mo (the prastāra of Candra) · Field · Me:1 · 1 (the Tab stop on Mo:1 when Mo was focused)
ok   S10-AV6 T-STATE: the engine opens Mo and As for E2E Kakshya Chennai 1980-03-16, time unknown (Mo and As), As for E2E Chennai 1987, time unknown (As); its cell keys per contributor Mo 50 of 84, As 84 of 84, their union Mo and As; Su.Mo.8 not listed, its bindu 1 (a point all day); the drawing below opens exactly the cells it lists
ok   unknown time, Field: the engine lists 134 prastāra cells of Mo and As; the slots of exactly those cells dotted and `o` in the ring's data (Sa 18 open, Ju 22 open, Ma 18 open, Su 18 open, Ve 16 open, Me 22 open, Mo 20 open), every other slot the prastāra's; …
ok   T-EQ under an unknown time (the SAV numerals or their Varies rules, the ring and the prastāra, an open slot and an undetermined cell alike, ruling C9): the instrument and its companion agree on 108 facts
ok   unknown time, Graha at 1440: the loupe's fan in signs 7, 8, 9 marks exactly the contributors whose prastāra bindu is 1 on Su's ring, its open strokes exactly the 5 listed cells (Su.Mo.7, Su.As.7, Su.As.8, Su.Mo.9, Su.As.9), each at its lord's angle
ok   Aṣṭakavarga 1440, unknown birth time: the Aṣṭakavarga's marks follow the engine's keys (…): … prastāra heads 2/8 + BAV false, cells undetermined 6/0/0/0/0/0/0/12 (per contributor, C9); …
ok   Aṣṭakavarga with Devanagari numerals: every figure is in Devanagari digits, the prastāra's 39 marks "१" (300 texts)
```

The motion step (`E2E_STEPS=instruments/kakshya.motion`, `$EV/port/c/runs/S10-green-fix1-r1m.log`): `E2E PASSED
(partial: boot, new-chart, instruments/kakshya.motion): 230 checks, 0 failures, 87 screenshots`, with

```
ok   kakshya focus-fade: the tween's frame at p = 1 is drawn before its commit (109 motion nodes, shift none)
ok   kakshya focus-fade: the captures (last, cold, p1) settle (two captures in a row byte-identical, SCOPE C25)
ok   kakshya focus-fade: the last frame's pixels are the cold render's
ok   kakshya focus-fade: the frame at p = 1's pixels are the cold render's
```

Shots looked at:

- `69-ashtakavarga-1440-light-unknown.png`: the Sun's prastāra, Saturn's row dotted at Cn Le Li Sc Sg Aq, `1` at Ar
  Ta Ge Vi Pi, Cp blank. `70-…-foot.png`: the Lagna's row dotted in all twelve, its total 6, the BAV row dotted.
- `205-kakshya-unknown-graha-1440-parchment-light.png`: the Sun's ring dotted only in its 18 listed cells; the loupe
  on Sc, its Mo and As slots dotted (`Su.Mo.7`, `Su.As.7`).
- `208-kakshya-unknown-field-1440-parchment-light.png`: Field's seven rings, the Moon's slots dotted only where listed.
- r3, looked at again: `70-…-foot.png` and `82-ashtakavarga-1280-dark-unknown-foot.png` the same cells as r1;
  `208-…` the same; `221-kakshya-contrast-hc-dark-1280-unknown-field.png`: the opened card in high contrast, the dotted
  slots and the solid strokes in one ring, the loupe's Mo and As slots dotted.
- `53-kakshya-focus-fade-p1.png` (motion): the frame at p = 1 with no hover band, the next point's row landed and its
  dashed pin at Cp.

### Green-up review 2: the fixes and their evidence

Each of the review's 28 problems was checked against the files, the review's shots and a run first. What changed,
each with the check that now holds it:

- **The Stamp of a contributor whose sign moves (2; §16).** Under an unknown time such a ring is never turned, and it
  washed its giving houses at Meṣa-based signs while its strokes fell elsewhere (Chennai 1980, the Sun's ring from the
  Moon: houses 3, 6, 10 and 11 washed over Ge Vi Cp Aq, strokes into Ar Ta Cn Le Sc Sg Cp). It now washes them only
  as it appears; from its rotate step no cell is washed and no numeral is 600. Unit: `S10-AV3 a contributor whose sign
  moves` (phases 0, 1 and 2: twelve dotted cells, washed and bold at 0, none after) and `S10-AV3 at every drop step
  the washed cells of the ring as drawn cover exactly the signs its strokes fall into` (the reference chart and
  Chennai 1980, seven rings × eight contributors: 98 turned drops, 14 of a moving contributor, none washed). e2e: the
  Stamp's step 21 under the unknown time (the Moon's drop) and its shot `kakshya-stamp-drop-unknown-1440`.
- **The captions on the rail (13; §6).** Every caption row starts at x = 0 or ends at x = W. Unit: `every caption row
  starts at the body’s left edge … or ends at its right edge` (both charts, Latin and Devanagari labels, W = 477, 377
  and 600, Graha and Field, every Śodhana step, the key swatches counted). e2e: the title-row check reads the title's,
  the rule line's and every caption row's edge against the drawing's in Graha and Field at 1440 and 1280.
- **The keyboard ring (14, 15; §8).** A piece under 4 px is not drawn, and the Lagna radial is ink the ring clears.
  Unit: the GO4 ring tests at F = 600, 488, 477, 388 and 377 with the Lagna radial in the ink and every piece at least
  4 px, and `S10-GO4 the keyboard’s ring leaves no speck` (Chennai 1980 at the e2e's instant, every cell: at F = 388
  Field 607 pieces, the shortest 4.05 px; Graha 57, 5.72 px; at F = 377 Field 502, 4.33 px; Graha 81, 5.32 px). With
  the old rules the tests fail (`ref Mo:3 segment 64` touching the radial; `F = 388 Sa:11: 3.869`).
- **The focus fade (7; §3).** A change that keeps the focus with no fade running builds no scene. The motion step's
  focus-fade strip, its frame at p = 1 and its cold-render pixels pass.
- **The cost of a Field scrub (3).** A cell that does not hold the keyboard is given no ink, and its box is no longer
  reckoned (`cellRingPieces`); a profile of the opened card's `kxState` at 1280 had a quarter of it there. No budget or
  timed test is changed; the figures are for the lead's quiet re-measure.
- **D29 in the controls' titles (23; §8).** Unit: `the controls’ titles name G, D and ⇧D only while single-key
  shortcuts are on (D29), Esc always`.
- **AV1's 300 ms (24; §14).** The e2e now holds it, and found a defect at once: a graha that had stood 300 ms in an
  earlier check (the Moon) was asked at once when the sweep passed it (`sends 1 next-point searches`). The 300 ms now
  count afresh each time a graha is drawn (§14).
- **The accessibility tree (25; §8).** The e2e records `axTree` in Graha and Field and holds its roles. It found the
  steppers named `Śodhana , off: …` and `Stamp , off`; their names are now their screen-reader words whole (§8).
- **The Chart form shot (9; §11).** The host step scrolls the Chart form into view before the Maṅgala shot.
- **Stale words (8, 16, 17, 18, 19).** §12's fallback source, §9's and §10's accepted deviations (SCOPE C11), the
  step's header, the `TITLE_W` comment and the view's accent comment.

Not changed here, with the reason: the oracle twin of the per-cell AV6 keys (1, 4, 6) is IR-AV's with O (§12); the 36
failing tests (5) were INT's patches, which have landed (`test/unknown-time/soundness.test.ts` and
`w14-items.test.ts`: 2 files, 58 tests passing); `switchRun`'s duplicate labels (10, 20, 26) are IK's; the plan's F
figures and the stale "Until it lands" sentences (11, 21, 27) are the orchestrator's, the lines listed in §12; the
title baseline (12, 22) is put for a ruling (§12), C12 reading as having decided it.

Unit: `test/ui/instruments/kakshya.test.ts`, 176 tests, all passing. The fast check on every changed file: `PASS
lint`, `PASS vitest-tests` (648 tests in 4 files), `PASS vitest-related` (385 tests in 3 files); its typecheck failed
only in a file outside this lane (`test/ui/instruments/orrery.test.ts`; in earlier passes also
`test/ui/instruments/yoga.test.ts` and `src/renderer/src/shell/TimeBar.tsx`).

e2e r1 (`E2E_STEPS=ashtakavarga,strength,instruments/kakshya`, `$EV/port/c/runs/S10-green-b2rev2fix-r1.log`): `E2E
FAILED … 946 checks, 5 failures`. Four were this round's new checks: the AV1 sweep and the two T-A11Y records (the
defects above, fixed), and the rail check, which dropped the key swatches (an `SVGRect` spread loses its fields) and
read a row's words either side of a swatch as two rows. The fifth was the kit's: the noon pass under Devanagari
numerals waited for Copy as text to say `idle` again, and it said `Copied` for good once Settings had opened (IK's
`CopyAsText` fix, 2026-12-13 17:16); it ended the state-coverage step there. Its figures: Field's scrub 5.80 ms at
1440 and 6.60 ms at 1280 (the opened card), MORPH 5.40 ms (≤ 8); the view switch p95 30.9 / 35.2 ms at 1440 and
29.2 / 37.9 ms at 1280 (cold / host B busy; ≤ 150). The motion step (`S10-green-b2rev2fix-r1m.log`): `E2E PASSED
(partial: boot, new-chart, instruments/kakshya.motion): 230 checks, 0 failures, 87 screenshots`.

e2e r2 did not start: another lane's step (`test/e2e/steps/instruments/strands.mjs`) did not parse (`Identifier 'kx'
has already been declared`) while it was being edited.

e2e r3, the same steps after the fixes (`S10-green-b2rev2fix-r3.log`, build `ff31d867d0823ad6`): `E2E PASSED
(partial: boot, new-chart, ashtakavarga, strength, instruments/kakshya): 1421 checks, 0 failures, 223 screenshots`;
console 0 errors, page errors 0. Field's scrub 5.70 ms at 1440 and 6.50 ms at 1280 (the opened card), MORPH 4.60 ms,
Graha's scrub 3.30 and 3.50 ms (≤ 8); the view switch p95 27.7 / 36.5 ms at 1440 and 28.9 / 38.5 ms at 1280 (cold /
host B busy; ≤ 150). The lines this round added or changed:

```
ok   S10-AV1 (ASK_MS): a sweep over the row heads Mo Ma Me Ju Ve Sa (each held 84–93 ms) sends 0 next-point searches; a rest of 600 ms on Sa's sends 1
ok   T-A11Y Graha: one named drawing (- grid "Slot field, the Sun’s ring"); the mode radiogroup yes, Śodhana with its step yes, the Stamp with its step yes, no unnamed group yes
ok   T-A11Y Field: one named drawing (- grid "Slot field, seven rings"); the mode radiogroup yes, Śodhana with its step yes, the Stamp with its step yes, no unnamed group yes
ok   the title row and the rule line in every Śodhana step at 1440 and 1280: … 1440 Graha edges: title 0, rule 0, 5 left and 5 right caption rows (0/· ·/0 0/· ·/0 0/· ·/0 0/· ·/0 0/· ·/0); 1440 Field edges: title 0, rule 0, 5 left and 5 right caption rows (…) …
ok   the focused transit cell's ring (Su:7, focus-visible true) broken around the pin (kx-pin kx-g) in 1 pieces, its centreline 2.000 px from the pin's mitred ink (≥ 2: 1 px of background past its 1 px half width), the break's ends 2.000, 2.000 px from it (2 to 2.01)
ok   S10-AV3 under an unknown time, the Moon's drop (step 21): its ring unturned, 0 of 12 cells washed, 12 dotted; “Mo sign varies”; strokes into Sg, Ar (open), Ta (open), Cn (open), Le (open), Sc (open), Cp (open)
```

The record in Graha reads `- 'button "Śodhana, off: the numerals are the SAV"'` and `- button "Stamp, off"`. The motion
step on the same build (`S10-green-b2rev2fix-r3m.log`): `E2E PASSED (partial: boot, new-chart,
instruments/kakshya.motion): 230 checks, 0 failures, 87 screenshots`, its focus-fade strip, its frame at p = 1 and
its cold-render pixels passing.

IK's run `IK-b2rev2-r1.log` (build `5a8db6d494f7feec`) also failed the loupe's tick check after the scrub and the
idle check (1827 mutations); S10's r1 and r3 pass both (`… (As's) ticked, 4 ticks 1px …`, `idle for 3 s (0
mutations, 0 frames)`), as does IK's later `IK-b2rev2-r4.log`.

Shots looked at:

- r1 `175-kakshya-card-1440-parchment-light.png`: the title, `Sky · Meṣa top`, `Su in Sc · kakṣyā of Mo · point`, the
  key and `Rule` start on one left edge; `stroke = …`, `numeral, bar = SAV`, `lane = 56`, the next point's two rows
  and `3 checks ✓` end on one right edge.
- r1 `221-kakshya-contrast-hc-dark-1280-unknown-field.png`: the opened card in high contrast, the keyboard ring on the
  Sun's Sc cell broken around the open chevron with no piece standing apart; the captions on the rail.
- r1 `88-ashtakavarga-1280-light-unknown-devanagari-ma.png`: the Chart form whole, Maṅgala pressed, `मङ्गल
  bhinnāṣṭakavarga` over its chart.
- r3 `223-kakshya-stamp-drop-unknown-1440.png`: the Sun's ring at the Moon's drop under the unknown time; the hub's
  twelve cells numbered 1 to 12 from Meṣa, none washed, every numeral plain, their dotted `--caution` dividers;
  `Mo sign varies` and `Σ 42 of 48`; the dotted open strokes in Ar Ta Cn Le Sc Cp and the solid one in Sg.
- r3 `88-ashtakavarga-1280-light-unknown-devanagari-ma.png`: the same as r1's.

### Port-C green-up wave 3: the fixes and their evidence

The wave's 45 items were each read against the tree. Most were done by earlier rounds or landed by their owners (the
C9 read side and its oracle twin, `switchRun`'s labels read once, `citedNumerals`, the fixture test reading
`expectedTotals`, the caption rows on the rail, the keyboard ring's pieces and its clearance from the Lagna radial,
D29's titles, the focus fade's early return, the Chart form shot). This wave's changes:

- **SCOPE C72 (the kit's rule line).** The card's own rule forms are gone: the layout effect that stepped them by the
  `what` box's width (IK's request: the box is only as wide as its words), `RULE_TERSE`, `checksSummary` and
  `ruleTags`' `glyph` switch. The card passes every tag and check; `nodes occupy` has the short form `nodes` (§7, §15).
  A tag's words and title take the display's numerals (§7; r1 found `The digit 1` in the rule's words under Devanagari
  numerals once the ladder moved the tags there).
- **SCOPE C57.** The deviations list below takes C57's answers; the fold is accepted and recorded (§1, §10; the e2e's
  T-TRAD message says so); the catalogue's IAST names stay as proper names (§8, §12); the 1280 gloss is listed (§16):
  the note `+1`, titled `Not drawn for want of room: the name in Devanagari`, and the spoken list's last line, which
  Copy as text copies.
- **SCOPE C58.** The title-row e2e holds the field's title baseline level with the Aṣṭakavarga lead card's.
- **SCOPE C59.** The cold view switch is the kit's: the clock a year on per run is gone, the kit empties the cache with
  the prefetcher paused; T-PERF's cold mount empties it too (§12).
- `noonScan(chart, angleFmt(display), display.labels.script, mode)` (§9, IK's request). `copyIdle` stays only after a
  press that a shot or the idle watch follows (the kit waits for the button at rest before its own press, not after
  one); the call before the next press is gone.
- The S10-AV4 e2e check reads the rule's words before `; tags: ` (r1 found the moved tags after the source).

Unit: `test/ui/instruments/kakshya.test.ts` passes (the fast check's `vitest-tests`); new: the gloss line and the
note's rungs, the server render at the narrowest (no gloss, the note `+1` titled, the spoken list's last line with its
`sa-Deva` run, every tag given), the kit's ladder on the field's tags (the badge drawn short, the variant tags moved
with their titles), and the tags' titles in Devanagari numerals.

e2e r1 (`$EV/port/c/runs/S10-w3-r1.log`): `E2E FAILED (partial: boot, new-chart, ashtakavarga, strength,
instruments/kakshya): 1424 checks, 2 failures, 223 screenshots`; console 0 errors, page errors 0. The two failures
are the numerals in the moved tags and the S10-AV4 check, both fixed above. Its figures (load 6 to 10): first paint
22.2–27.3 ms (≤ 50); Graha's scrub 3.60 / 3.40 ms, Field's 5.50 ms at 1440 and 6.10 ms at 1280 (the opened card),
MORPH 4.30 ms (≤ 8); the view switch p95 52.6 / 34.0 ms at 1440 and 27.8 / 30.5 ms at 1280 (cold / host B busy;
≤ 150), each run cold, `transits` and `next point` pending at the paint in 18 to 20 runs of 20. The lines this wave
added or changed:

```
ok   the title row and the rule line in every Śodhana step at 1440 and 1280: … (1440 rest: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” (tags in the title: BAV BPHS, empty = blank), 3 checks; … 1440 ekadhipatya: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” badge [nodes] (tags in the title: BAV BPHS, empty = blank, Śodhana rules), 3 checks; 1280 rest: …, 3 checks; … 1280 ekadhipatya: … badge [nodes] (tags in the title: BAV BPHS, empty = blank, Śodhana rules), 3 checks) … 1440 title baselines: the field's 203, the lead card's 203; 1440 gloss: “कक्ष्या” in the title; … 1280: card 405 (min 405, gutter 11) … 1280 title baselines: the field's 203, the lead card's 203; 1280 gloss: the note “+1” (15.56 px, titled “Not drawn for want of room: the name in Devanagari”), the spoken list's last line “Not drawn for want of room: the name in Devanagari, कक्ष्या” …
ok   kakshya: Copy as text is the spoken list, line for line (20 lines)
ok   T-TRAD at 1280 × 800: … at the workspace's top the title stands 51 px under it (755–779), the fold given up, accepted and recorded (SCOPE C57, IN-kakshya §1); a scroll of 59 px brings it whole above the bar (696–720 ≤ 728)
ok   T-TRAD at 1440 × 900: … at the workspace's top the title stands 6 px under it (810–834), the fold given up, accepted and recorded (SCOPE C57, IN-kakshya §1); a scroll of 14 px brings it whole above the bar (796–820 ≤ 828)
ok   kakshya: at 1440 × 900 (cold) each run cold, every pending series a named exception that lands within its figure, and nothing moves
```

The 1440 rest rung above (the tags in the title) is the ladder before IK gave it rungs 6–11 after r2: the line at 1440
now draws both tags at rest and in raw BAV, and the step holds the rung to the ladder's first that fits (§7; wave-3
review 1 below).

e2e r2, the same steps after those two fixes (`$EV/port/c/runs/S10-w3-r2.log`, build `1d76f68ed8617afd`): `E2E
PASSED (partial: boot, new-chart, ashtakavarga, strength, instruments/kakshya): 1426 checks, 0 failures, 223
screenshots`; console 0 errors, page errors 0. The numerals check reads `ok … the prastāra's 39 marks "१" (302 texts)`
and S10-AV4 the source before the moved tags. Its figures (load 2.5 to 6.1): first paint 20.3–35.1 ms (≤ 50); Graha's
scrub 3.40 / 3.30 ms, Field's 5.30 ms at 1440 and 6.10 ms at 1280 (the opened card), MORPH 4.60 ms (≤ 8); the view
switch p95 32.2 / 33.1 ms at 1440 and 26.6 / 28.9 ms at 1280 (cold / host B busy; ≤ 150). The title-row line is as
r1's: the baselines 203 / 203 at both widths, `+1` (15.56 px) at 1280.

Shots looked at: `197-kakshya-title-1440-trikona.png` (the gloss beside the title), `199-kakshya-title-1280-trikona.png`
(`Kakṣyā Field +1`, the row closed up, nothing clipped), `198`/`200-kakshya-rule-line-*.png` (`Rule · Kakṣyā 8 ×
3°45′ · stroke = a point … 3 checks ✓`), `203-kakshya-field-opened-1280-rule.png` (the whole statement, its source and
`3 checks`), `47-ashtakavarga-1440-light.png` (the two titles on one baseline), `178-kakshya-card-1280-parchment-dark.png`
(the `+1` in the dark theme).

### Wave-3 review 1: the fixes and their evidence

Ten items, each read against the tree; the two majors reproduced before their fixes.

- **The ring across the open chevron's opening (major).** The no-speck unit case, extended to 1440 (F = 488 and 477
  beside a classic bar), failed before the fix at F = 488 in Graha: `F = 488 Graha Su:Sc, the ring from the open pin's
  base: expected 1.2239788210977578 to be greater than or equal to 1.999999`. Spec first (§8): the missing base counts
  as the open pin's ink for the ring's break. `pinInk` (layout) adds it, a strip of the outline's half width between
  the chevron's ends, inside their round ends. The unit case now runs at F = 488, 388, 477 and 377 in Graha and Field,
  every cell: no piece within 2 px of the base, where Su:Sc's whole ring comes within it (`whole → as drawn: F = 488
  Field 0.75 → 2.00; F = 488 Graha 1.18 → 2.00; F = 388 Field 0.59 → 2.00; F = 388 Graha 1.31 → 2.00; F = 477 Field
  0.70 → 2.00; F = 477 Graha 1.18 → 2.00; F = 377 Field 0.72 → 2.00; F = 377 Graha 1.37 → 2.00`), every piece still
  ≥ 4 px and every end 2 to 2.01 px from the drawn ink. The e2e's `ringAcrossOpening` holds shot 211's ring.
- **The rule-line check took any rung (major).** The title-row step reads the room through the lib's `ruleRoom`; where
  the tags are in the title it lays their short forms in the line as chips (`chipsRoom`, taken out in the same task)
  and fails unless the room beside the statement is under what they take (1 px for the kit's SVG probe). At 1440 at
  rest and in raw BAV it holds the short statement with both tags drawn. It prints the room on every rung.
- **§7, the wave-3 evidence and the Deviations bullet (three minors).** Rewritten from this run's rung (§7); the
  opened card's line is 901 px (shot 203 is 1802 device px wide), not about 1060; the wave-3 evidence notes that its
  1440 rest rung was the ladder's before rungs 6–11.
- **The narrowest-card unit test's name (minor).** `SCOPE C57 (C21, C64, C72) the card at its narrowest: …`; the
  S10-AV4 id stays on the citation's tests.
- **Outside the lane (four minors).** The note `+1` 1 CSS px under the title's baseline (reproduced on shot 178: the
  title's baseline at device row 57, the `1`'s foot at row 59) and `copyIdle` (the kit's `idle` still does not wait
  for Copy as text) are requests to IK (§12). The plan's F figures and its interim slot rule (INSTRUMENTS-PORT.md
  lines 1108–1110, 1129–1130, 1168–1169; INSTRUMENTS.md lines 1152–1153, 1159, 1163, 1274–1275, 1287–1288, still
  unchanged) and engineLite's `shodhanaTrace` stay with the orchestrator and INT (§12).

Unit: `test/ui/instruments/kakshya.test.ts` passes (the fast check: typecheck, lint, the tests and the related tests).

e2e (`$EV/port/c/runs/S10-w3-b2rev3-r1.log`, build `c781d568e61393b7`): `E2E PASSED (partial: boot, new-chart,
ashtakavarga, strength, instruments/kakshya): 1405 checks, 0 failures, 223 screenshots`; console 0 errors, page
errors 0. Its figures (load 17 to 18, other agents running): first paint 24.3 / 23.2 ms at 1440 / 1280 (≤ 50);
Graha's scrub 3.30 / 3.30 ms, Field's 5.60 ms at 1440 and 6.10 ms at 1280 (the opened card), MORPH 4.50 ms (≤ 8).
The lines this round added or changed:

```
ok   the title row and the rule line in every Śodhana step at 1440 and 1280: … (1440 rest: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] [empty = blank], 3 checks, 58.0 px spare; 1440 bav: … [BAV BPHS] [empty = blank], 3 checks, 58.0 px spare; 1440 trikona: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” (tags in the title: BAV BPHS, empty = blank, two zeros: no change; 286.3 px short), 3 checks, 216.3 px spare; 1440 ekadhipatya: … badge [nodes] (tags in the title: BAV BPHS, empty = blank, Śodhana rules (3); 222.4 px short), 3 checks, 170.4 px spare; 1280 rest: … (tags in the title: BAV BPHS, empty = blank; 158.3 px short), 3 checks, 116.3 px spare; 1280 bav: … 116.3 px spare; 1280 trikona: … (…; 286.3 px short), 3 checks, 116.3 px spare; 1280 ekadhipatya: … badge [nodes] (…; 222.4 px short), 3 checks, 70.4 px spare) …
ok   unknown time, Graha at 1440 after trikoṇa, Su's pin open: the focused cell's ring (Su:7) breaks across the open chevron's opening (10.00 px between its ends): its centreline 2.003 px from the missing base (≥ 2, as from the pin's ink); 0 device px of the ring's colour (rgb(10, 100, 216)) across the opening of 151 read, 26 beside it
ok   the focused transit cell's ring (Su:7, focus-visible true) broken around the pin (kx-pin kx-g) in 1 pieces, its centreline 2.000 px from the pin's mitred ink (≥ 2: 1 px of background past its 1 px half width), the break's ends 2.000, 2.000 px from it (2 to 2.01)
```

Shots looked at: `211-kakshya-unknown-shodhana-trikona-1440.png` (the Su:Sc ring broken across the chevron's opening,
the chevron open; the review's tool finds the two pieces of ring and no third between them, where it found a 54 px
piece), `221-kakshya-contrast-hc-dark-1280-unknown-field.png` (the same in Field at 1280, high contrast),
`198-kakshya-rule-line-1440.png` (`Rule · Kakṣyā 8 × 3°45′ · stroke = a point [BAV BPHS] [empty = blank] 3 checks ✓`),
`203-kakshya-field-opened-1280-rule.png` (the whole statement, its source and `3 checks`).

### Wave-3 review 2: the fixes and their evidence

Twenty-three items, ten after the duplicates; each read against the tree first, the majors reproduced before their
fixes.

- **The open chevron closed by the band's edge and the rims' ticks (major).** Reproduced in the unit test: the whole
  edge circle the pin stands on came within `0.20` px of the missing base at F = 477 in Field (`0.25` at 488, `0.48` at
  600, `-0.06` at 388: across it; about `0.68` in Graha), the rim's slot ticks ran into nearly every pin (a tick
  1.25 px inside a Graha chevron's base) and a spoke stood 0.35 px from an outline's mitred tip; the old unit test
  measured the keyboard ring alone, and the e2e read only the ring's accent across the opening. Spec first (§2, §14,
  the Deviations bullet): the edge an open chevron stands on is broken across its opening (layout `edgePieces`, drawn
  whole elsewhere, so the cold switch's chart keeps every circle, R-R), and the ticks, the spokes and the Lagna radial
  are cut 1 px of background short of every pin's ink (`strokeClear`, the cut to 0.001 px as the ring's). The unit
  test (`S10-GO4 the open pin’s chevron stays open in the drawing`) holds the opening and every other drawn ink at F =
  600, 488, 477, 388 and 377 in Graha and Field: `the whole edge's → as drawn: Su F = 600 Graha 0.69 → 1.00 (inst-fu);
  Su F = 600 Field 0.48 → 1.00; Su F = 488 Field 0.25 → 1.00; Su F = 477 Field 0.20 → 1.00; Su F = 388 Field -0.06 →
  1.00; Su F = 377 Field 0.01 → 1.00` (Graha 0.66 to 0.69 → 1.00); a second (`the slot ticks at the rims …`) holds
  every tick, spoke and Lagna piece against 2898 pins over a year (`2805 whole ticks would come within 1 px of
  background of a pin's ink; drawn, 651 cut there and 2154 left out (under 1.5 px), none nearer`). The e2e's
  `inkAcrossOpening` shoots each open chevron as drawn and with the drawing's ink hidden and reads no differing device
  pixel across the opening (below); its `pinOw` now reads Field's 0.5 px half width (it took 0.75 for every pin).
- **Report-only lines (major).** The two T-AUDIT `ctx.pass` lines that checked nothing (six lines a run) are notes
  (`note: T-AUDIT ran in …`), the kit's own checks counted where they run.
- **The kit's ladder moves tags one at a time (IK).** §7 says so, and the title-row check's room is the first moved
  tag's (the one the rung before keeps); at 1440 it holds the BAV tables drawn in every step, both setting tags at rest
  and in raw BAV.
- **The Stamp's ring of a contributor whose sign moves numbered 1–12.** Spec first (§16): from the rotate step on, no
  house numeral; the houses in words in the step's words and, for a graha, the `varies` title (`… so its houses that
  give the Sun a point (3, 6, 10, 11) stand on no sign, …`). Unit case extended; the e2e at step 21 reads `0 house
  numerals` and the title.
- **A capital inside a sentence.** `cellName` and `pinWords` take `lead`: the spoken list says `…; the Sun’s BAV in
  …`, the transits `At the view instant: transit Sun in …`, a cell's hit name `…; transit Jupiter in …`; a title keeps
  its capital. The unit case reads 1620 spoken lines and hit names (`none with a capital within its sentence`).
- **The forms line's `N px short`.** It printed what all the moved tags take as chips beside `S px spare`; it now prints
  what the first moved tag needs and how much more that is than the line has (`the first needs 90.9 px, 12.9 px more
  than the line has`). Wave-3 review 1's evidence above keeps the old words: there `N px short` is the moved tags' room,
  not a shortfall.
- **`Dhanu's included` in the present tense (§13).** Past tense, `Dhanus's`, and what C9 changed.
- **`G` on the switch, `D` on Śodhana while the Stamp runs.** Spec first (§8): `G` works from the mode switch, the
  keyboard on the option now checked; while the Stamp runs Śodhana's title names no key (`…; a press ends the Stamp`).
  Unit case for the title; the e2e presses `g` and `⇧G` on the switch and reads the titles.
- **No D29 step.** The step `D29: with single-key shortcuts off, …` presses `g`, `G`, `d` and `⇧D` in the drawing and
  on the three controls (nothing changes), `→` (moves), clicks Śodhana and the Stamp and `Esc` (they act), and reads
  every title and the keys line (no `G` or `D`).
- **Found in this round: the Unverified badge (IK, SCOPE W6).** The kit's Badge now draws `Unverified` on every rung and
  reads no short form; the card's `nodes occupy` tag kept `short: 'nodes'`, which nothing read, and the e2e looked
  for a badge worded `nodes`. Spec (§7, §15), model (the short form gone) and both tests follow the kit: the badge
  `Unverified`, heard `Unverified: nodes occupy`, titled with the setting. At 1440 after ekādhipatya the badge takes the
  room `empty = blank` had, so that tag moves to the title (78.0 px spare, 90.9 px needed).
- **Outside the lane.** The plan's F figures and interim slot rule, the note's baseline, the kit's `idle` and Copy as
  text, engineLite's `shodhanaTrace`: requests (§12), unchanged. RuleLine's hidden separators: landed by IK (the unit
  test's hidden-span lookups follow its `visually-hidden sr-text` class). The three Deviations for a ruling stand for
  one.

Unit: `test/ui/instruments/kakshya.test.ts` passes (the fast check: typecheck, lint, the tests; the related tests'
one failure is `strands.test.ts`'s 150 ms ledger budget at 150.5 and 152.1 ms under load, another lane's).

e2e (`$EV/port/c/runs/S10-w3-b3-r3.log`, build `707a05c39508e37f`): `E2E PASSED (partial: boot, new-chart,
ashtakavarga, strength, instruments/kakshya): 1465 checks, 0 failures, 223 screenshots`; console 0 errors, page
errors 0. Its figures (load 15.7 to 16.1): first paint 48.4 / 35.0 ms at 1440 / 1280 (≤ 50); scrub 7.50 / 6.50 ms,
MORPH 5.00 ms (≤ 8). Run `S10-w3-b3-r2` (the same drawing) failed only first paint, 50.1 to 61.6 ms at loads 13.8 to
23.3, where run r1 read 25 to 39 ms at 8 to 15; no budget was changed. The lines this round added or changed:

```
ok   D, ⇧D and Esc from the card's controls step the drawing, the keyboard kept on the control: Stamp d step 2, “Stamp, step 2 of 24: Saturn’s houses turned to its sign, Leo”; Stamp d step 3, “Stamp, step 3 of 24: 8 points dropped into Saturn’s slots, 8 of 48 so far”; Stamp Shift+D step 2, “Stamp, step 2 of 24: Saturn’s houses turned to its sign, Leo”; Stamp Escape ended, “Stamp ended: the ring is whole”; Śodhana's title at rest “Reductions: step the numerals through the focus graha’s raw BAV and its two reductions (D; ⇧D back)”, while the Stamp runs “Reductions: step the numerals through the focus graha’s raw BAV and its two reductions; a press ends the Stamp”, after it “Reductions: step the numerals through the focus graha’s raw BAV and its two reductions (D; ⇧D back)”; Śodhana d trikona; Śodhana Shift+D bav; Śodhana Shift+D rest; the mode switch d bav, ⇧D rest; the mode switch g Field, “Field: seven rings”, the keyboard on the checked Field option; Shift+G Graha, “Graha: the Sun’s ring”, the keyboard on the checked Graha option
ok   the title row and the rule line in every Śodhana step at 1440 and 1280: Copy as text and Collapse inside the card and hittable, the stepper one width after the switch, the Stamp after it on one line clear of Copy as text, the rule's statement shown whole or short and unclipped, every tag drawn or in its title, as the kit's ladder fits it (1440 rest: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] [empty = blank], 3 checks, 58.0 px spare; 1440 bav: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] [empty = blank], 3 checks, 58.0 px spare; 1440 trikona: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] [empty = blank] (tags in the title: two zeros: no change; the first needs 128.0 px, 70.0 px more than the line has), 3 checks, 58.0 px spare; 1440 ekadhipatya: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] badge [Unverified: nodes occupy] (tags in the title: empty = blank, Śodhana rules (3); the first needs 90.9 px, 12.9 px more than the line has), 3 checks, 78.0 px spare; 1280 rest: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] (tags in the title: empty = blank; the first needs 90.9 px, 42.0 px more than the line has), 3 checks, 48.9 px spare; 1280 bav: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] (tags in the title: empty = blank; the first needs 90.9 px, 42.0 px more than the line has), 3 checks, 48.9 px spare; 1280 trikona: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] (tags in the title: empty = blank, two zeros: no change; the first needs 90.9 px, 42.0 px more than the line has), 3 checks, 48.9 px spare; 1280 ekadhipatya: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” badge [Unverified: nodes occupy] (tags in the title: BAV BPHS, empty = blank, Śodhana rules (3); the first needs 70.4 px, 22.0 px more than the line has), 3 checks, 48.4 px spare), its tags the catalogue's words, its checks inside the line; the card at least its data-min-w; the title's baseline level with the lead card's (SCOPE C58); the gloss in the title at 1440 and listed at 1280 (SCOPE C57, C21, C64); the title, the rule line and every caption row on the card's rail (1440: card 505 (min 405, gutter 11), “Rule · Kakṣyā 8 × 3°45′ · stroke = a point”, [BAV BPHS] [empty = blank], 3 checks; 1440 trikoṇa tags [two zeros: ]; 1440 title baselines: the field's 203, the lead card's 203; 1440 gloss: “कक्ष्या” in the title; 1440 Graha edges: title 0, rule 0, 5 left and 5 right caption rows (0/· ·/0 0/· ·/0 0/· ·/0 0/· ·/0 0/· ·/0); 1440 Field edges: title 0, rule 0, 5 left and 5 right caption rows (0/· ·/0 0/· ·/0 0/· ·/0 0/· ·/0 0/· ·/0); 1280 insets 7 / 7 / 7 px; 1280: card 405 (min 405, gutter 11), “Rule · Kakṣyā 8 × 3°45′ · stroke = a point”, [BAV BPHS], 3 checks; 1280 trikoṇa tags [two zeros: ]; 1280 title baselines: the field's 203, the lead card's 203; 1280 gloss: the note “+1” (15.56 px, titled “Not drawn for want of room: the name in Devanagari”), the spoken list's last line “Not drawn for want of room: the name in Devanagari, कक्ष्या”; 1280 Graha edges: title 0, rule 0, 5 left and 5 right caption rows (0/· ·/0 0/· ·/0 0/· ·/0 ·/0 ·/0 0/· 0/·); 1280 Field edges: title 0, rule 0, 5 left and 5 right caption rows (0/· ·/0 0/· ·/0 0/· ·/0 0/· ·/0 0/· ·/0))
ok   D29: with single-key shortcuts off: the drawing: g G d ⇧D, Graha, Śodhana rest, Stamp off; the mode switch: g d ⇧D, Graha, Śodhana rest, Stamp off; Śodhana: d ⇧D g, Graha, Śodhana rest, Stamp off; Stamp: d g, Graha, Śodhana rest, Stamp off; → Su:11 to Su:0; the titles “One ring: the focus graha’s” | “Seven rings in place” | “Reductions: step the numerals through the focus graha’s raw BAV and its two reductions” | “Stamp: build the ring from its eight contributors, one step at a time (Esc ends)”; the keys line “Keys: left and right arrows move sign by sign in sky order; up and down show another graha’s ring in place of the focus graha’s, up outward and down inward (Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon); Enter or Space selects the ring’s graha; the Graha and Field switch changes the mode; the stepper after the mode switch steps the numerals through the reductions; the Stamp button builds the ring contributor by contributor, a step a press of its button, and Escape ends it; Escape goes back to the focus graha’s ring.”; a click on Śodhana Graha, Śodhana bav, Stamp off, the Stamp by click titled “Stamp, step 1 of 24: the houses from Saturn that give the Sun a point, 1, 2, 4, 7, 8, 9, 10, 11 (Esc ends)”, Esc Graha, Śodhana rest, Stamp off
ok   unknown time, Field at 1440: every open chevron's opening clear of the drawing's other ink (edges, ticks, spokes, rings; the keyboard ring read on its own), as drawn against its ink hidden: Su (4.87 px open): 0 of 65 device px across the opening differ, 38 of its own ink
ok   unknown time, Graha at 1440 after trikoṇa, Su's pin open: every open chevron's opening clear of the drawing's other ink (edges, ticks, spokes, rings; the keyboard ring read on its own), as drawn against its ink hidden: Su (10.00 px open): 0 of 163 device px across the opening differ, 133 of its own ink
ok   hc-dark at 1280, an unknown time in Field: every open chevron's opening clear of the drawing's other ink (edges, ticks, spokes, rings; the keyboard ring read on its own), as drawn against its ink hidden: Su (6.00 px open): 0 of 84 device px across the opening differ, 47 of its own ink
ok   S10-AV3 under an unknown time, the Moon's drop (step 21): its ring unturned, 0 of 12 cells washed, 12 dotted, 0 house numerals; “Mo sign varies”, titled “The birth time is unknown: the Moon’s sign changes over the birth day, so its houses that give the Sun a point (3, 6, 10, 11) stand on no sign, and its slots stay open where that changes the point.”; strokes into Sg, Ar (open), Ta (open), Cn (open), Le (open), Sc (open), Cp (open)
```

Shots looked at (run r1, the drawing as r3's): `207-kakshya-unknown-pins-field-1440.png` and
`211-kakshya-unknown-shodhana-trikona-1440.png` (cropped at the Sun's chevron: its two sides and no line between its
ends, the edge stopping short of both), `221-kakshya-contrast-hc-dark-1280-unknown-field.png` (the same in white on
the dark ground), `223-kakshya-stamp-drop-unknown-1440.png` (twelve dotted cells, no numeral, `Mo sign varies`), and
r3's `192-kakshya-layers-shodhana-1440.png` (`[BAV BPHS] [Unverified]`, no tick at the solid or the dashed pin).

### Port-C wave 4: the fixes and their evidence

Forty-four items (wave 3's requests to S10, the last review's open findings, two notDones and SCOPE C92's rulings),
each read against the tree first.

- **SCOPE C92 (the three Deviations put for a ruling).** Spec first (§16, the Deviations): the Stamp turns the shorter
  way, wrap180(30° × sign), as C92 (a) accepts in place of T1-05's forward turn; it is offered where the engine's
  `bavOffsetsHold` (IR-AV §4.1, C92 (b)) is true, an absent flag read as false (fail closed), and the renderer compares
  nothing (`stampHolds` is gone); the open `--caution` chevron stays (C92 (a)). Unit: `S10-AV3 the Stamp is offered on
  a chart whose bavOffsetsHold is true, and not where it is false or absent` renders the card three times (`true:
  kx-shod kx-stamp`, `false: kx-shod`, `absent: kx-shod`), and the identity case reads the flag true on the four bench
  charts (the reference, the literal, the unknown time and Chennai 1980). The preview's engineLite has no flag, so the
  preview offers no Stamp (§12, a request to INT).
- **AV1 observed from the pins' place (IR-AV's wave-3 requests).** IR-AV §14 item 17 landed (`observer` in the type,
  the validator and the engine). Spec first (§14, §12): under topocentric positions AV1 is asked with `observer` the
  pins' place (`transitPlace(chart, bus.place ?? home)`), in the view and in its prefetch, the place in the request's
  key and in the landed answers' key; under geocentric positions no observer is sent. The bottom-right row's title
  `The next point is reckoned at the birthplace, <name>.` and its test are gone; §14 gives the parallax's reach (up to
  about 3.7 h between two observers, IR-AV §2.2). Unit: `S10-AV1 the next point is observed from the pins’ place …`
  runs the engine's AV1 behind a recording api: geocentric, one key and no observer at either place; topocentric, two
  keys, each request's observer the place, the prefetch's the same; `nextInstant` per observer; no title on the row
  (`from Reykjavík JD 2461387.36289 into Capricorn kakṣyā 3 (Ma), from the birthplace JD 2461387.07245 into Capricorn
  kakṣyā 2 (Ju) (6.97 h apart); geocentric JD 2461387.31772 into Capricorn kakṣyā 3 (Ma)`). The e2e's topocentric
  step reads the Moon's row against AV1 asked from the home place, its dashed pin at that answer, and no title naming
  the birthplace (below).
- **One wording for each check.** The rule line's hidden words, its titles, the spoken list and Copy as text now say
  each check once (§7): `SAV sum 337: holds`, `BAV totals 48, 49, 39, 54, 56, 52 and 39: holds`, `7 rings of 96 slots:
  holds` (the drawn labels stay `SAV sum 337`, `BAV 48/49/…`, `7 × 96 kakṣyā`). Unit: the three texts, and under the
  T-FAIL case their `: fails` forms; the static C57 render reads each label drawn and each title the check's words.
- **S10-AV4 under C72.** The step reads the rule's spoken words ending in ` · ` and the engine's `kakshyaSource`; the
  `split('; tags:')` the kit's hidden words no longer need is gone.
- **`copyIdle` (IK's `idle`).** The kit's `idle` and `pressCopy` now wait for Copy as text back at rest
  (`test/e2e/lib/instruments.mjs`), so the step's own `copyIdle` and its three calls are gone (§12); the kit's line
  `Copy as text back at rest within 5 s of its press` reads it after every press.
- **The Moon's signs named under an unknown time (wave 3's notDone).** UT-5's `unknownTime.moonSigns` lists the
  Moon's signs over the birth day; KxInput's `movingSigns` gives them for the Moon (two or more), and the Stamp's words
  and the hub's `varies` title say them (`… the Moon’s sign changes over the birth day (Aquarius, then Pisces), so its
  houses that give the Sun a point (3, 6, 10, 11) stand on no sign, …`). No engine field lists the Lagna's or another
  graha's signs over the day, so their words name none (§16; D24). Unit: Chennai 1980's `movingSigns` `[[10, 11],
  null, null]` for the Moon, the Lagna and the Sun, none on the reference chart, and every Stamp step's words; the e2e
  at step 21 reads the title.
- **The T-FAIL control of `inkAcrossOpening` (wave 3's notDone, SCOPE C85).** With each open chevron's missing base
  drawn back as a 1 px edge line (`plantBase`, the band edges' class), the same reading must find ink across every
  opening; the step runs it on the first call (unknown time, Field at 1440).
- **The note `+1` (IK).** Landed: `.inst-note` stands on the title's strut. Shots 178 and 184 below: the title's
  baseline and the foot of the `1` both at device row 57 (they were 57 and 59).
- **Read and found already done.** Wave 3's requests: the rule form from the kit's room (Kakshya.tsx steps no form;
  C72's ladder in the kit fits the line), the title-row expectations under C72, the Badge found by its title, the
  `sr-text` class. The last review's: the ladder moving tags one at a time (IK, SCOPE C89: at 1440 after trikoṇa only
  `two zeros: no change` moves, below), the house numerals of a moving contributor, the capitals inside a sentence,
  `N px short`, `Dhanus's`, the band edge across the opening, the report-only T-AUDIT lines, `G` and `D` on the
  controls, the D29 step, RuleLine's separators (IK), engineLite's `shodhanaTrace` (INT, now in its `ashtakavarga`).
- **Outside the lane.** The plan's F figures and interim slot rule (the orchestrator), engineLite's `bavOffsetsHold`
  (INT), one shared `transitInput` for the three copies (§12), IR-AV §14 items 17 and 18's status: requests.

Unit: `test/ui/instruments/kakshya.test.ts` 180 of 180; the fast check's related tests 440 of 440 (three files). Its
typecheck fails on `test/ui/instruments/kit/ruleLine.test.ts(666,33)`, IK's file.

e2e (`$EV/port/c/runs/S10-w4-r3.log`, build `88e665b80f150a47`): `E2E PASSED (partial: boot, new-chart, ashtakavarga,
strength, instruments/kakshya): 1431 checks, 0 failures, 223 screenshots`; console 0 errors, page errors 0. Its
figures (load 10.9 to 13.2): first paint 33.2 / 26.5 ms at 1440 / 1280 (≤ 50); scrub 3.80 / 3.80 ms, Field scrub 6.00 /
6.60 ms, MORPH 5.00 ms (≤ 8). The count is below wave 3's 1465 because the kit's report-only Badge and tag lines are
notes now (SCOPE C83: 50 a run), while its `pressCopy` adds 13; the step lost no check. Run `S10-w4-r2` (build
`a1e5bbb9ad3f9172`, the same steps) failed only the first two `inkAcrossOpening` readings in the parchment theme, with
every device pixel across the opening differing (`65 of 65`, `163 of 163`) while its contrast-theme readings read 0;
its shots are pixel-identical to r3's (207 to wave 3's too). A kakṣyā-only run with a diagnostic, since removed
(`S10-w4-diag1`, build `024218097c8fefc0`: the drawn and bare clips saved, the elements at each opening's middle
listed, the band's fill and the loupe's wash kept in both), and r3 read `0 of 65` and `0 of 163`: not reproduced, the
check unchanged. The lines this round added or changed:

```
ok   S10-AV4: the card's title “Kakṣyā Field” and its rule's source “Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31” (the engine's kakshyaSource “Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31”)
ok   unknown time, Field at 1440: every open chevron's opening clear of the drawing's other ink (edges, ticks, spokes, rings; the keyboard ring read on its own), as drawn against its ink hidden: Su (4.87 px open): 0 of 65 device px across the opening differ, 38 of its own ink
ok   unknown time, Field at 1440, the check's T-FAIL control (SCOPE C85): with each chevron's missing base drawn back as a 1 px edge line, the same reading finds ink across every opening: Su (4.87 px open): 12 of 65 device px across the opening differ, 38 of its own ink
ok   topocentric, Graha on the Moon: the next point “Mo next point 2026-12-13 · in 8h 05m” over “enters the kakṣyā of Ma in Cp” is AV1's observed from the home place (Cp kakṣyā 3 (Ma) at JD 2461387.3374, 2026-12-13; “enters the kakṣyā of Ma in Cp”), 1 dashed pin; from the birthplace it is Cp kakṣyā 3 (Ma) at JD 2461387.3404, 2026-12-13 (0.07 h apart); the row's titles: “0d 8h 05m 47s from now”
ok   S10-AV3 under an unknown time, the Moon's drop (step 21): its ring unturned, 0 of 12 cells washed, 12 dotted, 0 house numerals; “Mo sign varies”, titled “The birth time is unknown: the Moon’s sign changes over the birth day (Aquarius, then Pisces), so its houses that give the Sun a point (3, 6, 10, 11) stand on no sign, and its slots stay open where that changes the point.”; strokes into Sg, Ar (open), Ta (open), Cn (open), Le (open), Sc (open), Cp (open)
```

The title-row line reads `1440 trikona: … [BAV BPHS] [empty = blank] (tags in the title: two zeros: no change; …)`:
under C89 only the step's own tag moves. Shots looked at: `175` and `204` (the rule line `[BAV BPHS] [empty = blank]`,
`3 checks`), `178` and `184` (the title's baseline and the `+1`'s foot at device row 57), `194` (the Stamp offered on
the reference chart, `bavOffsetsHold` true), `207` and `211` cropped at the Sun's chevron (two sides, no line between
their ends), `221` (the same on the high-contrast dark ground) and `223` (the Stamp offered under the unknown time, the
Moon's ring dotted with no numeral, `Mo sign varies`).

### Wave-4 review 1: the fixes and their evidence

Twenty-six problems, each reproduced against the tree first.

- **T-STATE held nothing to T-EQ, and the second chart was never opened (0, 5, 8).** The state coverage row now runs
  Graha, Field, Śodhana after trikoṇa and the Stamp at step 21 under five states, `second chart` among them (§10): the
  fixture's chart saved once through the API and opened afresh on Strength · Aṣṭakavarga (`freshTab`). Under each, the
  kit's `eq` (the step's `stateEq`) holds the field to its companion and to the engine's Aṣṭakavarga for the chart the
  tab shows, each figure by its own key (Varies where listed, an open slot `o`). The kit's `the state holds` for the
  second chart fails: `window.__verify.activeChart` gives no `jdUt` or place (IK's `InstrumentStatus`, a request); the
  T-EQ lines under that state pass. The first run of the Stamp's engine check counted the Moon's drop (`data-drop`,
  drawn with the ring's class) as a second ring and failed in every state; the step now sets the drop aside there, as
  it reads it on its own below.
- **The Chart form's manifest was captured and never asserted, and read only at the workspace's top (1, 6, 9).** It is
  now read with the workspace scrolled to bring its title above the time bar, then asserted with the card collapsed at
  the workspace's top (§10).
- **The topocentric next point was read without its countdown (3, 10).** The step reads the drawn countdown and the
  exact title against AV1's answer from the home place and from the birthplace (§14).
- **The motion's cold render was a view switch, the same mount (7).** It is now the kit's `coldMount`, held to be a
  new mount; the pointer is parked after each click in the card, and a stray hover link fails under its own name
  (§3). Run after the Aṣṭakavarga step the `G, G` check failed on Saturn's ring (the focus that step leaves): the step
  now sets the focus to the Sun first and asks for the Sun's ring and words whole (§3).
- **The step's rule came last on the rule line (11).** Spec first (§7): the BAV tables, the step's rules, then
  `empty = …`.
- **The moving contributor's words (12).** `so the signs its houses that give … a point (…) fall in change with it`
  (§16).
- **Stale spec text (13).** §4's F figures, `the Sun’s` in §5, §8 and §15, the engineLite entry in §12.
- **The registered prefetch had no test (20).** `prefetchAsks` is exported and held to the keys the view asks (§14).
- **D29 never read the live region or Enter and Space (21).** The step now records the live region while the gated
  keys are pressed and holds it silent, and Space and Enter on a previewed ring select its twelve cells.
- **Read and refuted.** engineLite's `bavOffsetsHold` (16, 18, 25) landed with INT (`mockBavOffsetsHold`,
  `src/renderer/src/mock/engineLite.ts`; `test/ui/mock-api.test.ts`).
- **Outside the lane.** The kit's row wording, which said `held to T-EQ` with no `eq` (2), and its minute guard, which
  read a clock frozen on the minute as crossed (22): IK landed both during this round (`held to T-EQ (2 checks)`; the
  guard needs the clock to move). Still IK's: the heard form of `what` (4) and `activeChart`'s instant and place. The
  plan's F figures and interim slot rule (14, 17, 23): the orchestrator. One shared `transitInput` (15, 19, 24): INT.

Unit: `test/ui/instruments/kakshya.test.ts` 182 of 182; the fast check's related tests 452 of 452 (three files);
typecheck and lint pass.

e2e: `S10-w4-fix1-r3` (build `8717f831051bcc98`; `ashtakavarga, strength, instruments/kakshya`): `E2E FAILED …
2490 checks, 8 failures, 223 screenshots`, console 0 errors, page errors 0. The eight are the kit's `the state holds`
for the second chart and its row's count, under each of the four modes (`window.__verify.activeChart gives jdUt
undefined, place null`); every T-EQ line under that state passes. Its figures (load 2.7 to 3.0): first paint 25.6 /
24.9 ms at 1440 / 1280 (≤ 50); scrub 3.40 / 3.40 ms, Field scrub 5.60 / 6.30 ms, MORPH 4.20 ms (≤ 8). The kit's
`stateCoverage` came to require the inspector at a focus for the unknown time's noon scan between r2 and r3 (IK,
04:12); r3 passes it (`the inspector shows a focus with its rows for the noon scan (Graha, 10 rows)`). Run
`S10-w4-fix1-r1` (build `a927ad1929de5cf5`) failed besides on the Stamp's drop read as a ring (above); r2 (the same
build) on the second chart's eight alone. The motion run `S10-w4-fix1-m3` (build `8717f831051bcc98`; `ashtakavarga,
instruments/kakshya.motion`): `E2E PASSED … 455 checks, 0 failures, 142 screenshots`; `m1` failed on the `G, G` check
alone (above), `m2` passed before the kit's change. The lines this round added or changed:

```
ok   T-TRAD, the Chart form: read with the workspace scrolled 59 px at 1280 × 800, its title above the time bar (SCOPE C57), then with the card collapsed at the workspace's top, as recorded (…)
ok   topocentric, Graha on the Moon: the next point “Mo next point 2026-12-13 · in 8h 05m” over “enters the kakṣyā of Ma in Cp”, titled “0d 8h 05m 47s from now”, is AV1's observed from the home place (Cp kakṣyā 3 (Ma) at JD 2461387.3374, 2026-12-13: …), 1 dashed pin (1); from the birthplace it is Cp kakṣyā 3 (Ma) at JD 2461387.3404, 2026-12-13 (“0d 8h 10m 12s from now”, 0.07 h apart), the drawn countdown 265 s from it; the row's titles: “0d 8h 05m 47s from now”
ok   D29: with single-key shortcuts off: the drawing: g G d ⇧D, Graha, Śodhana rest, Stamp off, nothing said; … → Su:11 to Su:0; Space on Ve's ring: 12 cells selected (Ve:0); Enter on Me's ring: 12 cells selected (Me:0); …
ok   T-EQ, Field · second chart on E2E Kakshya second chart: against the engine's Aṣṭakavarga for E2E Kakshya second chart: the SAV by sign (29 23 23 26 34 33 29 30 28 21 32 29), 7 rings slot by slot
ok   T-EQ, Śodhana, after trikoṇa · unknown time on E2E Kakshya Chennai 1980-03-16, time unknown: against the engine's Aṣṭakavarga for …: Su's row after trikoṇa by sign (vy 0 vy 0 0 vy vy vy vy vy 0 vy), 1 ring slot by slot
ok   T-EQ, Stamp, step 21 · second chart on E2E Kakshya second chart: the field and the grid's SAV row and prastāra agree on 84 facts, the 24 slots of the Moon and the Lagna not yet stamped (24)
ok   T-EQ, Stamp, step 21 · second chart on E2E Kakshya second chart: against the engine's Aṣṭakavarga for E2E Kakshya second chart: the SAV by sign (29 23 23 26 34 33 29 30 28 21 32 29), 1 ring slot by slot, the Moon's strokes
ok   kakshya: Graha · unknown time: audited, held to T-EQ (2 checks), held to Copy as text = the spoken list, measured (first paint 30.5 ms at 1440, 31.0 ms at 1280), scanned for noon values in both numeral systems (the companion, the inspector at a focus), 0 failures
FAIL kakshya: Graha · second chart: the state holds (the active tab's chart read with no instant or place (window.__verify.activeChart gives jdUt undefined, place null); the second chart, Delhi 2000 (sample), is at JD 2451545.00000411 UT)
ok   kakshya: no hover link stands at the last frame (0 in the field, 0 in the tables)
ok   kakshya: the cold render is a new mount (first paint 16 after 15, mount)
ok   kakshya: G, then G 200 ms into the MORPH: mid-way 150 motion nodes, the control on Field, then Graha; it lands in Graha (1 ring, Su), said “Graha: the Sun’s ring”
```

Shots looked at (r3's, byte for byte r1's and r2's): `197` and `204` (after trikoṇa at 1440, `[BAV BPHS] [two zeros: no
change]` drawn, `empty = blank` in the title), `200` (1280 at rest, `[BAV BPHS]`), `223` (the Moon's drop under the
unknown time), and the motion strip `89` to `95` (Graha to Field at 50 % and its last frame, the cold render's; m3's,
byte for byte m2's).

### Wave-4 review 2: the fixes and their evidence

Twenty-two problems, several the same one reported two or three times; each reproduced against the tree first.

- **The rule line heard with the drawn codes (1, 3, 6), and drawn in Latin codes under Devanagari labels (2, 4).** Spec
  first (§7, §8). The card passes the kit's `whatSaid` (model `RULE_SAID`: `… in the order Saturn, Jupiter, Mars,
  Sun, Venus, Mercury, Moon, Lagna · …`), and builds the drawn `what` from `labels.lord` (model `ruleWhat`), so under
  Devanagari labels the line draws `in the order शनि गुरु मङ्गल सूर्य शुक्र बुध चन्द्र लग्न`, one `sa-Deva` run, as
  the caption `outer to inner:` names the rings. Unit: the rule line's drawn and hidden words under Latin and
  Devanagari labels (no lord's code in the hidden words in either, none drawn under Devanagari labels). e2e: T-A11Y's
  record holds the heard order, and the `labels=hi` rows read the line (above).
- **The cold view switch timed a segment click (5, blocker).** The step now presses key 5 from the Overview of a tab
  opened afresh with Strength's segment preset to Aṣṭakavarga (`freshTab` with `subs`), as INSTRUMENTS-PORT §6 and
  §6.2 define the switch (§12); the grid beside the card is the switch's companion, so a pending series there would
  be named too.
- **The Stamp's rows scanned Graha at rest for noon values (7).** T-PERF's cold mounts, which run before the scan, end
  the Stamp (its step is the card's own, §16). The step's inspector focus, which the kit's scan runs first, enters the
  Stamp again at step 21 where a cold mount ended it, and a check names the step the scan starts on. The Stamp rows'
  T-PERF figures stay the field's cold mount: no cold mount starts in a card-local state; the Stamp's own node counts
  are the mode's check (160 at 1440 and 1280 under the unknown time, 176 or 177 under the other states).
- **The moving contributor's words (8, 9, 14).** Spec first (§16): `so the signs of its houses 3, 6, 10 and 11, which
  give the Sun a point, change with it`; §16's example named Jupiter beside the Sun's houses and now names the Sun.
  The unit test pins Jupiter's (`2, 5, 7, 9 and 11` from the Moon) and holds every BAV table in force to three houses
  or more per contributor, so the words' plural always reads true.
- **The prefetch left out the chart at the instant (19).** `prefetchAsks` asks the pins' chart (`kx-chart|…`) with
  GO4's bucket and AV1 (§14). The unit test holds its keys to the three requests, and to the keys the mounted view's
  server render reads from the cache: every prefetched key is one the view reads, and every `kx-` key the view reads is
  prefetched, under a known and an unknown time.
- **Stale spec text (10, 13, 20).** §7, §12 (both IK requests landed), the cold switch's entry, and the Deviations'
  rule-line entry, which now says what §7 measures: the tags move to the title one at a time, last first (C72, C89).
  The second-chart failures recorded under review 1 of wave 4 are past: this run's `the state holds` passes under the
  second chart in all four modes.
- **No shot of the 1280 Stamp or Śodhana card, none in the dark theme (15).** Shots `kakshya-layers-shodhana-1280-*`
  (after ekādhipatya) and `kakshya-layers-stamp-rotate-1280-*` and `-drop-1280-*` (steps 5 and 12) in parchment-light
  and parchment-dark, with one check that they show the states named.
- **The motion step's comment said the focus went back to the Sun (16).** It said what the step does not: the
  second click clears the selection, and the focus stays on the graha clicked (the Moon). The comment now says so.
- **Outside the lane.** The plan's F figures and the interim slot rule (11, 17, 21): the orchestrator (§12). One
  shared `transitInput` (12, 18, 22): INT or IK (§12).

Unit: `test/ui/instruments/kakshya.test.ts` 183 of 183; the fast check's related tests 457 of 457 (three files); lint
passes; the typecheck's one error is `test/ui/instruments/strands.test.ts` (another lane's).

e2e: `S10-w4-b2fix-r1` (build `8f7b59bbe28473a2`; `ashtakavarga, strength, instruments/kakshya`): `E2E PASSED …
2505 checks, 0 failures, 231 screenshots`, console 0 errors, page errors 0. The motion run `S10-w4-b2fix-m1` (the same
build; `ashtakavarga, instruments/kakshya.motion`): `E2E PASSED … 455 checks, 0 failures, 142 screenshots`. Figures
under load 6 to 8 with other agents running (the lead re-measures): the view switch by key 5, p95 45.7 / 45.2 ms at
1440 (cold / busy host B), 40.6 / 50.2 ms at 1280 (≤ 150), each named exception pending at the paint and timed; first
paint 26.2 / 24.5 ms; scrub 3.50 / 3.60 ms; Field scrub 6.20 / 6.60 ms; MORPH 4.30 ms. The lines this round added or
changed:

```
ok   T-A11Y Graha: one named drawing (- grid "Slot field, the Sun’s ring"); the mode radiogroup yes, Śodhana with its step yes, the Stamp with its step yes, no unnamed group yes, the rule heard with the lords’ names yes
  - text: "Rule · Kakṣyā 8 × 3 degrees 45 minutes in the order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna · ring = whose BAV · stroke = a point from the kakṣyā’s lord · Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31 ; in force: BAV BPHS ; in force: empty = blank ; checks: …
ok   T-EQ, Field · labels=hi on E2E Chennai 1980: the rule line names the kakṣyā order's lords as the captions do, शनि गुरु मङ्गल सूर्य शुक्र बुध चन्द्र लग्न, and is heard with their English names: at 1440: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” (the order in its title: “शनि गुरु मङ्गल सूर्य शुक्र बुध चन्द्र लग्न”); in Field at 1280: “Rule · Kakṣyā 8 × 3°45′ in the order शनि गुरु मङ्गल सूर्य शुक्र बुध चन्द्र लग्न · ring = whose BAV · stroke = a point from the kakṣyā’s lord · Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31”, the card opened
ok   kakshya: the view switch at 1440 × 900 (cold), p95 45.7 ms of 20 (≤ 150)
ok   kakshya: at 1280 × 900 (busy host B) each named exception pending at the paint in a cold run, so its landing is timed (transits in 18 of 20 cold runs; next point in 20 of 20 cold runs)
ok   kakshya: Graha · second chart: the state holds (the active tab's chart at JD 2451545.00000411 UT, 28.6139, 77.209; the second chart, Delhi 2000 (sample), at JD 2451545.00000411 UT, 28.6139, 77.209)
ok   kakshya: the Stamp's noon scan starts on the Stamp at step 21 (entered again: the cold mount before it left the Stamp at rest; at step 21, Graha, “Mo sign varies”)
ok   kakshya: the Stamp's noon scan starts on the Stamp at step 21 (kept; at step 21, Graha, “Mo sign varies”)
ok   kakshya: Stamp, step 21 · unknown time: audited, held to T-EQ (2 checks), held to Copy as text = the spoken list, measured (first paint 28.4 ms at 1440, 28.6 ms at 1280), scanned for noon values in both numeral systems (the companion, the inspector at a focus), 0 failures
ok   S10-AV3 under an unknown time, the Moon's drop (step 21): its ring unturned, 0 of 12 cells washed, 12 dotted, 0 house numerals; “Mo sign varies”, titled “The birth time is unknown: the Moon’s sign changes over the birth day (Aquarius, then Pisces), so the signs of its houses 3, 6, 10 and 11, which give the Sun a point, change with it, and its slots stay open where that changes the point.”; strokes into Sg, Ar (open), Ta (open), Cn (open), Le (open), Sc (open), Cp (open)
ok   the 1280 shots in both parchment themes: parchment-light: Śodhana at ekadhipatya (F = 377), the Stamp at step 5 “Stamp · Su / Ju from Le”, step 12 “Stamp · Su / Su from Pi”; parchment-dark: …
```

Shots looked at: `230-kakshya-field-opened-1280-devanagari-rule` (the opened card's line under Devanagari labels, the
whole statement with the names and its source, `3 checks`) and `229` (the card, its caption `outer to inner: शनि गुरु
…` above the same names); `209` (the same line under Latin labels, unchanged); `197` to `202` (the 1280 card after
ekādhipatya and at the Stamp's steps 5 and 12, light and dark: no label over another, the hub's lines and the house
ring clear, the Unverified badge drawn after ekādhipatya with the tags in the title).

### Close-out wave: the fixes and their evidence

Thirty-eight items: wave 4's last-round findings, the lane's own notDone, other lanes' requests and the lead's routes.
Each was checked against the tree first; most were done by wave 4's last fix (the heard and the Devanagari rule line,
the step's rules before `empty = …`, `bavOffsetsHold`, AV1's observer, the cold switch by key 5, the Stamp's noon scan,
the prefetched chart, the moving contributor's words, the 1280 and dark shots, §12's landed entries; and the plan's F
figures, now 488 / 388 in INSTRUMENTS-PORT §6.2 and INSTRUMENTS T1-05).

- **One shared `transitInput` (routed in round 0, items 4 and 8).** The hub landed `model/transitInput.ts`;
  `kakshya/requests.ts` imports it and its copy is gone (§12, §14). The unit test's own copy (`chartAt`) calls it
  too. Unit: `S10-GO4 the pins’ chart is asked with the Transits view’s own input`: the view's export is the same
  function, and `transitChartRequest` sends `transitInput(place, minute)` with `sensitivity: false`.
- **The preview's trace (IR-AV's request).** §15's `Without a trace` now says the stepper lacks its branches only
  under an unknown time, in the app and in the preview: the mock carries `shodhanaTrace` under a known time.
- **Left open.** The plan's T1-05 wording of the Stamp's turn
  and the open chevron wait for the 2B fold (C92), as does T1-05's record of the forms C57 accepts (§12). No engine
  field lists the Lagna's or another graha's signs over the birth day (§16), so their words name no sign (2B).

Unit: `test/ui/instruments/kakshya.test.ts` 184 of 184; typecheck and lint pass on the changed files.

e2e: `S10-w5-r1` (build `5c446fb46a29f22e`; `ashtakavarga, strength, instruments/kakshya`): `E2E FAILED … 2503
checks, 2 failures, 231 screenshots`, console 0 errors, page errors 0. The two failures are one figure: in the state
coverage's `Field · unknown time` row, first paint at 1440 read 53.9 ms (≤ 50) at load 10.54 with six processes, and
that row's summary counts it. Every other first paint in the run is 30.0 to 45.2 ms, and that row read 35.1 to 42.4
ms in wave 4's three runs. This wave changed no drawing code, so the lead re-measures it on a quiet machine. Other
figures under the same load: the view switch by key 5, p95 43.9 / 47.8 ms at 1440 (cold / busy host B), 46.7 /
51.4 ms at 1280 (≤ 150); scrub 4.40 / 4.10 ms; Field scrub 6.70 / 7.60 ms; MORPH 6.40 ms. The lines this wave
reads:

```
ok   topocentric at the home place (the Transits view's place “New York City”): every pin's sign, kakṣyā, lord and point are its gocara row's; read 3 ms after the view opened
ok   T-A11Y Graha: … the rule heard with the lords’ names yes
ok   T-EQ, Graha · labels=hi on E2E Chennai 1980: the rule line names the kakṣyā order's lords as the captions do, शनि गुरु मङ्गल सूर्य शुक्र बुध चन्द्र लग्न, and is heard with their English names: …
ok   kakshya: the Stamp's noon scan starts on the Stamp at step 21 (entered again: the cold mount before it left the Stamp at rest; at step 21, Graha, “Mo sign varies”)
FAIL kakshya: first paint at 1440, the p95 of 20 cold mounts (the median of 3 runs) 53.9 ms (≤ 50; load 10.54, 6 processes)
```

Shots looked at: `187` and `192` (1440: the pins, the next point, the rule line at rest and after ekādhipatya),
`198` and `200` (1280: the Stamp at step 5 in light, Śodhana after ekādhipatya in dark), `230` (the opened card's
rule line under Devanagari labels, the whole statement with the names and the source) and `231` (the Moon's drop
under the unknown time: its ring unturned, its twelve cells dotted). No label covers another, and every graha's ring
and pin is drawn.

### Close-out wave, fix after verify 1: the fixes and their evidence

Five items, the serious first; each reproduced before it was fixed, the spec delta first.

- **The Unverified Badge on the rule line (SCOPE C102).** Reproduced in `S10-w5-r1`'s forms: after ekādhipatya the
  kit's Badge `Unverified` (heard `Unverified: nodes occupy`) stood directly after `rules (3)` at 1440 and after the
  statement at 1280, so it read as the Śodhana rules, or the kakṣyā division, unverified. Now (§7, §15, Deviations)
  `nodes occupy` is a setting tag (model `shodRuleTags`, kind `variant`), titled with its setting and words that say
  the choice is unverified, heard `in force: nodes occupy`; the line draws no Badge on any rung. The Badge stands in
  the hub after the words `nodes count` (compact `nodes`), the kit's word `BADGE_WORD`, where the nodes as occupants
  change a pair (layout `shodHub`), and nowhere else, as the River's stands beside `double transit` (IK.md §14's
  option (a)). Unit: the rule tags test (no tag at any step, width or setting said as the Badge; no title holding
  `; `, which the rule's title joins moved tags with), the hub per F (the Badge's words `[Unverified]` exactly where
  the trace counts the nodes; Jupiter added, whose nodes change no pair), the chips test (the Badge's left neighbour
  `nodes count` or `nodes`, one word space before its outline). e2e: the title-row step holds no Badge on the line in
  every step at 1280 and 1440, with `nodes occupy` drawn or in the title after ekādhipatya; a new step on the second
  chart (Delhi 2000: Ketu changes Venus's Capricorn and Aquarius) finds the Badge in the hub after `nodes count` at
  1440 and 1280 and none for the Sun, whose nodes change no pair.
- **The suryantara sentence and §12 (items 2 and 4).** The stale `Left open` sentence is gone, and §12 lists the
  three callers of `model/transitInput` (S16's `suryantara/requests.ts` among them, landed).
- **First paint under `Field · unknown time` (item 3).** No code change and the budget unchanged (the close-out wave's
  run read 53.9 ms at load 10.54). This round's runs read that row 38.9 / 37.6 ms (`S10-w5-fix1-r1`, 1440 / 1280) and
  38.6 / 40.8 ms (`S10-w5-fix1-r2`) and 41.2 / 37.8 ms (`S10-w5-fix1-r3`) at load 3 to 10; the lead re-measures it on
  a quiet machine.
- **The keyboard ring cut by its own marks (§8).** Reproduced in the unit layout at F = 388 and 377: the arcs moved out
  by 2 − inset alone, so every mark's outer corner came about 0.003 px inside the ring's 2 px, and the focused cell's
  outer arc was drawn as dashes. The move is now 2 + corner + sagitta − inset. Unit: `the keyboard ring’s arcs are
  never cut by their own marks` (both charts, every F, Graha and Field, every sign but the Lagna's), shown failing on the
  old rule; the S10-GO4 pin test now asks for the break by the pin only where the pin comes within 2 px of the whole
  ring (at F = 388 in Graha the solid pin stands 2.06 px from it: the break there was this bug). Shots 197 and 200
  (1280, light and dark): the Sun's ring whole along its outer arc.
- **Left for 2B (SCOPE C180(b)).** At F = 377 in Graha the ring's two sides break about 0.77 px near the inner
  corners: a sign's first and last marks stand 1.984 px from the spoke (§8's inset), and no placement keeps 1 px of
  background from the marks on both sides of a spoke there.

Unit: `test/ui/instruments/kakshya.test.ts` 185 of 185; `check.sh` on the changed files: typecheck, lint, vitest
(696 given, 463 related) pass.

e2e (`ashtakavarga, strength, instruments/kakshya`): `S10-w5-fix1-r1` and `S10-w5-fix1-r2` (build `b66e1b29`):
`E2E FAILED … 2504 checks, 3 failures, 233 screenshots`, console 0 errors, page errors 0. The failures are reads
that race a late commit, not drawn faults: the loupe's tick read at once after G (absent at the read, drawn in the shot
that follows, 191), and the open chevron's pixel difference (`65 of 65` / `163 of 163` device px) in two of its five
readings, a different two in each run. Their shots are pixel-identical to the passing run `S10-w5-v1-r1`'s (0 device
px differ in 215 / 213 and 225 / 223). A diagnostic run found the first of a reading's two captures drawn without the
band fills while the registry was pending again after `settled`; the same readings, two seconds after the scene went
quiet, pass under the new ring and under the old (`S10-w5-fix1-diag3`, `…-diag3-oldring`: `E2E PASSED … 2507 checks,
0 failures`, diagnostics since removed), and the kakṣyā step alone passes (`S10-w5-fix1-diag1`: `2132 checks, 0
failures`). The final runs, clean step files, no diagnostics: the old ring (`S10-w5-fix1-oldring-clean`, build
`835b2388`) and the new ring with the final code (`S10-w5-fix1-r3`, build `32bf0dbb`): `E2E PASSED … 2507 checks, 0
failures, 233 screenshots` each, console 0 messages, page errors 0. The three failures came back on neither ring, so the ring change is
not their cause; the race stays an IQ item (a read after `settled` can meet a late commit). The lines
`S10-w5-fix1-r3` reads:

```
ok   the second chart after ekādhipatya: 1440 Ve (the engine's nodes change Capricorn by Ke, Aquarius by Ke): “nodes count Unverified” on line 3, the chip 240.52–297.8, 3.19 px after “nodes count”, titled “…the south node counted as an occupant (unverified): without it, 2, empty and greater, made equal”; the rule line no badge, [BAV BPHS] [rules (3)], in the title: nodes occupy (…); empty = blank (…); 1440 Su (no pair changed by the nodes): no Badge, no nodes line, the rule line no badge; 1280 Ve (…): “nodes count Unverified” on line 3, the chip 190.52–247.8, …
ok   the title row and the rule line in every Śodhana step at 1440 and 1280: … 1440 ekadhipatya: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] [rules (3)] (tags in the title: nodes occupy, empty = blank; …), 3 checks, 87.8 px spare; … 1280 ekadhipatya: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] (tags in the title: Śodhana rules (3), nodes occupy, empty = blank; …), 3 checks, 48.9 px spare …
ok   the focused transit cell's ring (Su:7, focus-visible true) broken around the pin (kx-pin kx-g) in 1 pieces, its centreline 2.000 px from the pin's mitred ink (≥ 2: 1 px of background past its 1 px half width), the break's ends 2.000, 2.000 px from it (2 to 2.01)
ok   kakshya: Field · unknown time: audited, …, measured (first paint 41.2 ms at 1440, 37.8 ms at 1280), …
ok   the loupe at 2026-12-13T12:00:00Z: the transit's slot (As's) ticked, 4 ticks 1px in rgb(10, 100, 216), fill none (1 .kx-tw drawn, no washed sector); its lord “kx-lord kx-lg kx-tw-l” in rgb(168, 77, 10), the Lagna's ink rgb(168, 77, 10)
ok   unknown time, Field at 1440: every open chevron's opening clear of the drawing's other ink (…): Su (4.87 px open): 0 of 65 device px across the opening differ, …
```

Shots looked at: `207` and `208` (the second chart after ekādhipatya at 1440 and 1280: `nodes count` and the Badge in
the hub, `[BAV BPHS] [rules (3)]` and `[BAV BPHS]` on the line, no Badge there), `192` (1440, the Sun: no nodes line,
no Badge), `197` and `200` (1280 light and dark: the outer arc of the Sun's ring whole), `206` (the 1280 rule line
at rest). No label covers another.

### Close-out wave, fix after verify 2: the fixes and their evidence

Five items, the serious first; each reproduced before it was fixed, the spec delta first (§6, §7, §15, Deviations).

- **No Badge under an unknown time (C102's fix held only under a known time; W6, W8).** Reproduced with the verify
  round's probe: on the second chart's place, Delhi, 1992-04-27 with the time unknown, the Moon after ekādhipatya at
  F = 477 drew no `.kx-ub` and no word `Unverified`, while Virgo's 0 rests on Ketu in Gemini (`emptySmaller`; 1
  without it) and `ashtakavarga.ekadhipatya.Mo.5` is not an undetermined key; its scan of 240 Delhi charts with the
  time unknown found 529 cells the nodes decide, 11 drawn as plain figures. The hub's Badge needs the trace, which the
  engine gives only under a known time (IR-AV §3.5). Now, without a trace, after ekādhipatya where the setting counts
  the nodes, the top-left rows end with `nodes` and the shared Badge (layout `tlRows`; §6, §15): beside words of its
  own (C102), titled with what is unverified and why no sign is named, and said in the spoken list. `nodes` is the
  hub's compact form: the long form moved the field in the unit metrics (the right stack two lines down at 1280, the
  centre 2.8 px at 1440); with the compact form F, the centre and the body's height are those without the row at every
  size, both label scripts, the bands on and off. The row stands 1 px lower (`CHIP_DROP`) so the Badge's outline keeps
  1 px from the em box of the row above (0.89 px without the drop, the test shown failing). Put to the lead with the
  hub's case where the nodes change no pair (needs a ruling). Unit: `S10-AV2 without a trace, after ekādhipatya …`
  (three unknown-time charts, Delhi 1992 among them, every F, Graha and Field, every step: one Badge after `nodes` at
  ekādhipatya and none elsewhere or with the nodes left out; its outline 1.89 px from the nearest text; the field
  unchanged; the spoken line). e2e: the unknown-time Śodhana read, the Sun at 1440: after ekādhipatya the row
  `nodes Unverified`, the chip 2.69 px after `nodes`, its outline 1.81 px under the em box of `loupe × 4` by getBBox,
  the title as above, the line said; no Badge after raw BAV or trikoṇa (shot `222`: 9 device rows of background
  between `× 4` and the outline; `loupe`'s `p` stands left of the chip).
- **The hub's Badge on the descenders above it.** Reproduced in the unit layout: with the old pitch the new test finds
  an outline 0 px from the em box of the line above (the reference chart at F = 600, Saturn after ekādhipatya). Now a
  chipped line and a plain one stand 1.5 px further apart (`CHIP_EDGE`, §15). A first build with 1 px kept 1.00 px in
  the layout's em box, and the e2e (`S10-w5-fix2-r1`, `-r2`) read 0.92 px by getBBox, whose descent reaches about
  0.08 px lower (and 1.11 px between two plain lines, whose ascent it reads lower too); its pixels showed two device
  rows of background between the descenders' last ink and the outline, where the verify round measured 0 to 1. With
  1.5 px both boxes keep 1 px. Unit: `S10-AV2 every outlined chip in the hub … keeps 1 px …` (the reference and second
  charts and a chipped trace, every F, graha and reduction: 956 pairs, the least 1.50 px; with the old pitch it fails
  at 0). e2e: the C102 step reads the outline's gap under `every sign kept` by getBBox, at least 1 px: 1.42 px for
  Venus at 1440 and 1280. In the shots (`207` to `210`, at DPR 2) two device rows of background stand between the
  last ink of `sign`'s `g` and the outline's first row, light and dark, at 1440 and 1280.
- **One wording (W17).** The rule tag reads `nodes count`, heard `in force: nodes count`, as the hub's line; the
  top-left row takes the hub's compact form `nodes` (model `NODES_COUNT`). At 1440 after ekādhipatya the narrower tag
  is now drawn on the line (§7).
- **AV1's observer in INSTRUMENTS (left open, for the 2B fold).** INSTRUMENTS.md's AV1 row (:2111) still reads
  `nextKakshyaBindu({ input, settings, body, jdUt })`, without the `observer` INSTRUMENTS-PORT §5 and the engine have
  (§12, §14); requested of the lead with the C92 Stamp wording, the chevron and the C57 forms.
- **The hub's Badge in the dark theme.** The C102 step shoots the second chart's hub after ekādhipatya in
  parchment-dark at 1440 and 1280 (shots only: `208`, `210`; the chip's sunken fill and outline and the `--caution`
  word read on the hub's dark ground).

Evidence. `check.sh` on `layout.ts`, `model.ts`, `Kakshya.tsx`, `kakshya.test.ts` and `kakshya.mjs`: typecheck, lint,
the unit file (187 tests) and the related tests (466) pass. e2e: `E2E_STEPS=ashtakavarga,strength,instruments/kakshya
$EV/e2e.sh $EV/port/c/runs/S10-w5-fix2-r3`: 2507 checks, 0 failures, 236 shots, the console clean. The round's first
two runs (`-r1`, `-r2`) failed only the new gap checks, on the 1 px pitch and then on a calibration against the plain
lines' gap that this pitch made needless (above).

### Freeze pass after wave 5: the items and their evidence

Six items: the four serious findings wave 5's verify rounds left open (two of IK's on the nodes' Badge after the
Śodhana rules tag, and two of S10's: no Badge under an unknown time, and the hub's Badge on the descenders above it),
and the work SCOPE C118 and C128 route here. Each was checked against the files as they stand. All four findings
predate the close-out wave's fix after verify 2 (above), which built every fix they ask for, and the two rulings confirm
that build. So no code changed in this pass. The spec now cites C118 and C128 (§6, §7, §15, Deviations).

- **The Badge after `rules (3)` and after the statement (IK, twice; C118).** Already built. `shodRuleTags` (model)
  pushes the nodes' setting as `nodes count`, kind `variant`, and no unverified tag. The rule line draws no Badge in any
  step at 1440 or 1280, and the Badge stands beside drawn words of its own: the hub's `nodes count` and the top-left
  `nodes`. The finding asks for an update to "the ashtakavarga.mjs title-row check". That check is the Kakṣyā step's
  own (`kakshya.mjs`, `the title row and the rule line …`), and it already asserts no Badge on the line and `nodes
  count` drawn or in the title. `ashtakavarga.mjs` reads no rule-line Badge.
- **No Badge under an unknown time (S10; C128, first case).** Already built (layout `tlRows`, `KxInput.nodesCount`).
  Unit, on the verify round's own probe, Delhi 1992-04-27 with the time unknown, among three charts: `“nodes
  Unverified” on top-left row 3, its outline 1.89 px from the nearest text` (F = 488). C128's second case, a known
  time where the nodes change no pair (the Sun of the e2e's golden-path chart, E2E Chennai 1980-03-15 06:45, shot
  `194`), draws no Badge, and the rule line's `nodes count` names the setting. On the unit reference chart (Chennai
  1987-08-23 04:52) the nodes change the Sun's Gemini (3 to 0 by Ketu), and the hub draws the Badge there.
- **The hub's Badge on the descenders above it (S10).** Already built (`CHIP_EDGE`, 1.5 px; §15). Unit: `chip
  outlines to the other hub lines: 956 pairs, the least 1.50 px`. e2e: 1.42 px by getBBox under `every sign kept` at
  1440 and 1280. The shots' crops (`209`, `211`, enlarged 4×) show background between the `g` and `p` descenders and
  the outline.

Evidence. `check.sh` on `model.ts`, `layout.ts`, `Kakshya.tsx`, `kakshya.test.ts` and `kakshya.mjs`: typecheck, lint,
the unit file (187 tests) and the related tests (466) pass. e2e: `E2E_STEPS=ashtakavarga,strength,instruments/kakshya
$EV/e2e.sh $EV/port/c/runs/S10-w6-r1` (build cache `907b3212`): `E2E PASSED … 2511 checks, 0 failures, 238
screenshots`, console 0 messages, page errors 0. First paint measured 26.5 to 45.5 ms at load 6.4 to 14.1, over the
run's 42 figures, all within the 50 ms budget. These figures are reported only, and no budget changed. The lines it reads:

```
ok   the title row and the rule line in every Śodhana step at 1440 and 1280: … 1440 ekadhipatya: “Rule · Kakṣyā 8 × 3°45′ · stroke = a point” [BAV BPHS] [rules (3)] [nodes count] (tags in the title: empty = blank; …), 3 checks, 6.4 px spare; …
ok   the second chart after ekādhipatya: 1440 Ve (the engine's nodes change Capricorn by Ke, Aquarius by Ke): “nodes count Unverified” on line 3, the chip 240.52–297.8, 3.19 px after “nodes count”, its outline 1.42 px under the em box of “every sign kept”, …; the rule line no badge, [BAV BPHS] [rules (3)] [nodes count], …; 1440 Su (no pair changed by the nodes): no Badge, no nodes line, the rule line no badge; 1280 Ve (…): “nodes count Unverified” on line 3, the chip 190.52–247.8, 3.19 px after “nodes count”, its outline 1.42 px under the em box of “every sign kept”, …; the rule line no badge, [BAV BPHS], in the title: Śodhana rules (3) (…) …
ok   Śodhana under an unknown time, Su: …, after ekādhipatya the top-left row “nodes Unverified”, the chip 2.69 px after “nodes”, its outline 1.81 px under the em box of “loupe × 4”, titled “The north and south nodes count as occupants of a pair in the same-lord reduction (the setting in force). No published chart decides it (unverified). …”, said; …
```

Shots looked at: `194`, `199` and `202` (the layers' Śodhana state the IK findings shot as `51`, `56` and `59`: the
rule line `[BAV BPHS] [rules (3)] [nodes count]` at 1440 and `[BAV BPHS]` at 1280, no Badge, and on the reference
chart no Badge in the hub), `209` and `211` (the second chart's Venus: `nodes count` and the Badge in the hub, at 1440
and 1280), and `224` (the unknown time at 1440: `nodes` and the Badge last in the top-left rows, under `loupe × 4`). No
label covers another.

### Deviations from INSTRUMENTS T1-05

SCOPE C11 accepts three of them, each on its condition, which the unit test holds: (1) the ring hover chip, where the
readout names the hovered ring; (2) the word-less Varies rule, where its title and spoken name say `varies with birth
time`; (3) the fan standing down at 1280 under an unknown time, where the readout's title and the spoken list give the
slots' lords. SCOPE C57 accepts the other forms put to it on C11's terms (each fact reachable in words), with two
exceptions, both built: the per-contributor open slots went with C9's read side (§9, §17), and the Devanagari gloss
left out at 1280 is listed per C21 (§16). It accepts and records the fold given up at the workspace's top. SCOPE C92
rules the three items that were not among the forms put to C57 (the last two of the layers' list, and `stampHolds`,
which went): the Stamp's shorter turn (option a), the engine's flag in place of the renderer's comparison (option b),
the open chevron (option a). INSTRUMENTS T1-05 records the accepted ones (a request, §12).

- No ring hover chip at 12 o'clock in Field: the readout names the hovered ring and its BAV (§10). Accepted (C11 (1)).
- The readout writes `Ar SAV 29`, not `Ar · SAV 29` (§4). Accepted (C57).
- The rule line takes the short statement and collapses the checks to `3 checks` at 1440 and 1280, its source in its
  title; its tags move to the title one at a time, last first (C72 as C89 confirms it), so the first, the BAV tables in
  force, is drawn wherever the line has room for it (§7, as measured): at 1440 both setting tags at rest and in raw
  BAV, and after a reduction the BAV tables and the step's rule (after ekādhipatya `rules (3)` and `nodes count`),
  `empty = blank` in the title; at 1280 the BAV tables alone and the rest in the title in every step. Until the close-out wave the
  Unverified badge stood on the line after ekādhipatya and took the room at 1280; it stands in the hub now (C102,
  below). The opened card keeps the whole statement and its source (§7). Accepted
  (C57); since C72 the kit's ladder alone fits it, and the card's own forms are gone. Review 2 of wave 4 found this
  entry still saying the tags were in the title in every other step and at 1280.
- The sign band's undetermined numeral is a word-less Varies rule, not the word `undetermined`; its title and spoken
  name say `undetermined, varies with birth time` (§9). Accepted (C11 (2)).
- Under an unknown birth time the readout's `undetermined` takes the hub's radius, so the loupe's fan stands down in
  Graha at 1280 (F = 377 / 388) and stands at 1440 and in the opened card (§4). Where it stands down, the readout's
  lord run is titled with the cell and the slots' lords in order, as the spoken list says them. Accepted (C11 (3)).
- The card is as tall as its field (§1), not the spec's 683 px. Accepted (C57).
- In Latin at 1280 the fan stands at the hub's limit: `out` is capped at 126k − 2 and the mark band is `LOUPE_BAND`
  (16.36 px at F = 388, 16.00 at F = 377; the unit test holds it ≥ 16 px), so a wider lord or readout there would
  drop the fan before the field gave way. Accepted (C57).
- `↑`/`↓` walk the rings in the drawing's order outer to inner (Sa Ju Ma Su Ve Me Mo), not the grid's row order
  beside it (Su Mo Ma Me Ju Ve Sa); the order is in the spoken list's keys line and the ends are said (§8). Accepted
  (C57).
- Under a Śodhana step the readout's second line writes `Su raw 3` (`Su raw` over the Varies rule under an unknown
  time), the adjective with the abbreviation, not `Su raw BAV 3`: the noun widens the line by about 15 px, which takes
  the readout's arc from about 30.8 to about 36.7 px and stands the fan down at 1280 with the time known too. The
  readout's `Su` and the caption above it (`numeral, bar = Su · after trikoṇa`) name the table, and the spoken sign
  line and every cell's name say `Sun’s raw BAV in …` in full (§5). Accepted (C57).
- §11's changes to the host's own e2e step (the column feet, the per-card baselines, `sameLeadInCard` without its x)
  follow from R-O's placement of the field beside the grid. Ruled (SCOPE C10): they stay, and every value, count, name
  and order check of the step stays as it was; the checks added since (the prastāra per cell, the kakṣyā order's
  citations under C23, §11) add and loosen nothing.
- The Chart form's title stands under the time bar at the workspace's top, at 1280 × 800 by 51 px and at 1440 × 900
  by 6 px (§1, §10); a scroll brings it into view. The fold is given up for it: accepted and recorded (C57).
- The layers (§14–§17, 2A-3 and 2A-4):
  - The loupe's default sign reads the chart at the instant (the transit's sign, by `kakshyaRow`), not GO1's sign spans
    (§12). Accepted (C57).
  - AV1 is asked without a `coalesceKey` (a superseded search runs out); its answers are reused over the span they hold
    (§14). Accepted (C57).
  - Śodhana's account says `N signs reduced`, not `N pairs reduced` (§15). Accepted (C57).
  - The Stamp is offered in Graha only and its step is the card's own, not the tab's (§16; R-Q holds the mode and the
    Śodhana step); a step back is discrete. Accepted (C57).
  - The Devanagari gloss goes at 1280, and the steppers and the title row close up there, where the second stepper
    needs the row's room (§16). Accepted (C57), the gloss listed per C21: the card's note `+1`, its title, the spoken
    list and Copy as text name it (§16).
  - The bottom rows reserve their widest state, so the card grows by them where they reach in nearer the rim than
    CAP_HUG. Measured by the Chart form's title against fix round 1: 796 to 831 at 1440 × 900 (35 px) and 710 to 776
    at 1280 × 800 (66 px, where the two rows stack). That takes the title under the time bar at both (the fold above,
    accepted, §1); round 2 wrote `the title stays above the fold`, read against `innerHeight`.
  - Where the engine gives no `kakshyaSource` (the preview's mock), the rule line's source says so (§12).
  - The Stamp's count is the hub's line `Σ n of 48` (the strokes dropped so far, of the BAV's total), where T1-05
    accumulates it in a count chip: the hub's lines stand in the loupe's place while the Stamp runs, so the count is
    read beside the contributor and the sign it counts, at the hub's fixed size, and no chip needs room on the card's
    rows (§16). Accepted (C57).
  - The Stamp's houses that give a point are washed `--bg-active`, where the frozen prototype washes them
    `--accent-wash`: the accent in this view marks interaction and the view instant (the loupe's sign, a stepper while
    stepped, the keyboard, the transit pins), and the houses are data (the SAV lanes' and the linked hover's wash is
    the same `--bg-active`; §16). Accepted (C57).
  - The next point is the bottom-right caption's two rows (§14), not T1-05's chip beside the focused graha's marker
    (INSTRUMENTS-PORT §6.2 Performance's `next-entry chip`): the bottom rows reserve their widest state, so no instant
    moves the field, while a chip beside the pin would travel round the rim with the pin and need room at every angle
    where the sign band and the rings leave none. The dashed pin marks the slot on the ring; the caption names it.
    Accepted (C57).
  - T1-05's `before → after` and `nodes count (unverified)` (Śodhana's account) are drawn with the shared SVG arrow
    and the SVG form of the Unverified badge (W3, W6; §15), and its rule tags `… → 0` read `… made 0`. Ruled (W3, W6).
  - T1-05's rule line keeps the occupants tag `unverified` under Śodhana. Here `nodes count` is a setting tag, its
    title saying the choice is unverified, and the line carries no Unverified Badge; the Badge stands in the hub after
    the words `nodes count`, where the nodes as occupants change a pair, and without a trace (an unknown birth time)
    in the top-left rows after `nodes` wherever the setting counts the nodes (§6, §7, §15). Ruled (SCOPE C102: a
    Badge stands next to the words of what it qualifies; INSTRUMENTS §1.9 as C102 amends it, the River's precedent;
    SCOPE C118: a Badge whose subject is the rule's statement never stands on the rule line). Both cases put to the
    lead after the close-out wave are ruled as built (SCOPE C128): the top-left `nodes` row and its Badge without a
    trace, and no Badge, the tag `nodes count` naming the setting, where the trace shows the nodes change no pair.
  - The Stamp turns the shorter way (wrap180(30° × sign), §16), as the frozen prototype's `stampRot` does, not
    forward by 30° × sign as T1-05 Derive and the plan's unit test word it: a forward turn from Meṣa to Mīna is 330° in
    one `--dur-morph` step. The unit test asserts the signed angle. Ruled (C92 (a)); T1-05 and the plan's unit test
    are reworded at the 2B fold.
  - The open pin (`may hold a point`) is an open `--caution` chevron, its base left out (§14), where the frozen
    prototype draws a closed `--caution` outline (05-kakshya-field.html `.tri.unk`): the closed outline told it from
    the no-point pin by hue alone, and the half fill tried in its place read as solid at Field's size. The chevron
    stays open in the drawing as a whole: the band edge it stands on breaks across its opening, and the rims' slot
    ticks, the spokes and the Lagna radial keep 1 px of background from it (§14; wave-3 review 2 found the edge circle
    closing the opening 0.2 px from the missing base). Ruled (C92 (a)): colour is never the only signal.
