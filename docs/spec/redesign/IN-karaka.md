# IN-karaka: the Kāraka Ladder (T1-07, Jaimini view 7)

Status: written by Wave 2A package S11 (phase 2A-2, the base instrument; `docs/plan/INSTRUMENTS-PORT.md` §6.3) before
the code it describes, and extended by phase 2A-4 (§13: the JA1–JA4 layers, the Changes time line and its swap
diamonds, the ±U bands and the magnifier, the Other schemes column, the unknown-time day ladder). It is the
display-spec delta of INSTRUMENTS.md T1-07 as built in the app, for INT to fold into `docs/plan/DESIGN.md` and
`docs/spec/display.md` (2B). Where it differs from T1-07, the reason is given. §1 to §12 describe the base; where §13
changes one of them, §13 rules.

| What | File |
|---|---|
| Pure layout: rows, columns, the F6 ruler, ticks, margin staircase, Rāhu construction, kārakāṃśa row, the five Derive poses, checks, spoken lines | `src/renderer/src/instruments/karaka/layout.ts` |
| The card: mount, keys, selection and hover link, Derive and SHIFT through the motion layer | `src/renderer/src/instruments/karaka/KarakaLadder.tsx` |
| Host: the card's place, the companion table's link, data attributes and unknown-time cells | `src/renderer/src/views/Jaimini.tsx` |
| Instrument rules, scoped `.view-jaimini` | `src/renderer/src/styles/views/jaimini.css` |
| Unit tests | `test/ui/instruments/karaka.test.ts` |
| e2e | `test/e2e/steps/instruments/karaka.mjs`, `karaka.motion.mjs`; the host step `test/e2e/steps/jaimini.mjs` |

## 1. Placement (I1, T-TRAD)

The view keeps its three rows of paired cards. The Cara kāraka card stays where it is, unchanged in width and
content at its default (T-TRAD; the manifest below). The ladder is a full-width instrument card (`data-inst="karaka"`,
surface `jaimini`) directly under the first row, so the table and the ladder read down one column of the screen in the
same order. T1-07 puts the table's columns inside the card; the app's table is a converged card of its own (U6), and the
companion keeps its designed width (I1), so the ladder carries its own Kāraka, Graha and Advanced columns (the drawing
reads alone, I8) and T-EQ holds them equal to the table's cells. T1-07 and INSTRUMENTS-PORT §6.3 still place the
ladder inside the table, with P = 726 and 566; under R-E their prose is to be amended to this placement, the columns the
ladder repeats and the measured P (721 at 1440, 561 at 1280). The amendment is requested of the lead (§12).

- Card height 76 + body; body = header 28 + 28 × max(8, rows) + kārakāṃśa 28 + axis 20 (300 with eight rows, the card
  376, as T1-07). A seven-kāraka scheme keeps the eight-row height, so a scheme change never resizes the card; a tie
  adds a row per extra holder. The spare 28 px of a seven-row scheme lie under the kārakāṃśa row, above the axis: the
  kārakāṃśa row stands directly under the last rank row and the axis keeps its place at the foot (§2, review round C;
  review 1 of the S11 wave 3 read "its eighth slot empty" as the slot after the seventh row, which round C had moved,
  so the conclusion stands next to the ranks it concludes; the unit test pins `kkTop` under the last row and the axis
  at the foot for every scheme).
- One table with its companion (review round C): the ladder repeats the companion's Kāraka, Graha and Advanced columns
  directly under it, so it sets them on the table's rails and in the table's type. The open card keeps the view's
  14 px side inset (`.panel`), not the kit card's 16 px (jaimini.css `.kl-host > .jm-kl`; review 1 of Port-C measured
  the ladder's `AK`, `Kāraka` head and head rule 2 px right of the table's above them: the table's cell text is 14 px
  in, the panel's 14, its −8 px margin and its first cell's 8 px). The drawing bleeds 14 px into that padding
  (`KL_BLEED`; jaimini.css `.jm-kl > .inst-b` while it holds the drawing, not a Withheld panel): its texts stand on the
  card's content edges, the card title's and the rule line's left rail and the collapse chevron's right one (the Kāraka
  column's texts start on the left edge, the Margin column's end on the right), and its row rules, washes and hit rows
  run 8 px beyond them, as the companion's `.ptable` rules run 8 px beyond its cell text, so the table's text, the
  ladder's and both cards' titles stand on one rail. Round 2 had the texts 6 px inside the body, 8 px right of the
  table's and of the card's own title. The kit card's 12/16 inset against the view's 10/14 is the card-chrome finding
  (§12); the ladder takes the view's side inset until it is ruled.
- Columns of the content, width W (the drawing is W + 32): Kāraka 64 · Graha 96 · Advanced 92 · 8 · plot P = W − 340
  · 8 · Margin 72. At the app's 1440 window the view is 1089 px wide and the card's content 1061 (P = 721); at 1280 it is
  901 (P = 561). Under W = 700 (P < 360: a zoomed window) the narrow form drops the Advanced column and the graha's
  name (Kāraka 44 · Graha 40 · 12 · P = W − 176 · 8 · Margin 72); the least content width is 368 px, so the drawing's
  least width is 396 (`data-min-w`). The 8 px before the Margin column keep its words off a tick at the plot's end
  (review b2 of the S11 green-up: with the plot ending where the column began, `may change`, about 69 px of the 72, stood
  2.5 px from Sa's tick at 29°59′40″ and read `|may change`; in the narrow form's 64 px column it ran 5 px into the
  plot). The wide form takes them from the 16 px that stood between the Advanced column and the plot, so P and every
  figure of it hold; the narrow form takes 16 from P, its Margin column as wide as the wide form's. The unit test holds
  every Margin text 8 px or more after the plot's end at every width. T1-07's column head `Δ` is `Margin`: the bundled
  faces have no U+0394 (the e2e's glyph coverage check).
- Text, the companion's (`.ptable`; review round C found 11 px rows, 500 `--text-2` codes and 10/400 heads under its
  12 px rows, 600 codes and 11/500 heads): row texts 12 px (every kāraka code 600 `--text-1`, the AK's as the others',
  as the table writes its codes; the graha abbreviation 600 `--text-1` and its name 400 `--text-2`, as the table's
  `.gab` and `.gname`, or, where the labels are names alone (Devanagari), the name 600 `--text-1`, as `.gname.solo`;
  the kārakāṃśa's sign as the graha, its name `--text-2` as the Kārakāṃśa card's; the advancement 400 `--text-1`, the
  table's `.t1` cell; the margin, `tie` and `—` 400 `--text-3`; review 1 of Port-C found the names in `--text-1`
  under the table's `--text-2`, one word in two inks down the column), all
  tabular; the column heads 11 px 500 `--text-3` over a `--line` rule (`.kl-hr`, the table's head rule), the row rules
  `--line-faint`; the axis, Show how's sign labels and Rāhu's construction 10 px 400 `--text-3`. A row's focus ring
  (2 px) is its hit row's, 8 px beyond the texts.
- Rails (review round 2): every graha name starts on one x, the Graha column's left edge plus the widest graha
  abbreviation of the label script (600 12 px) plus the 4 px word gap, as the companion table sets its names in one
  column; a name never starts where its own abbreviation happens to end (`Sa Śani` and `Mo Candra` were ragged by the
  abbreviations' widths). The kārakāṃśa row's value starts on the Graha column's edge where its label leaves the 4 px
  word gap before it (always in the wide form: the label is under 60 px at 11 px), else 8 px after the label (the
  narrow form, whose 44 px Kāraka column cannot hold the label).

## 2. Geometry (F6)

- Frame `kl`: F6, x = x₀ + P·d/30 with x₀ = 14 + 260 (wide) or 14 + 96 (narrow), the bleed included. The axis is the
  ladder's own, on `kl`: its line in the frame ink, a 5 px tick and a label every 5° (T1-07; the kit's `ruler` labels
  every 10°, so it is not used here), the labels in the display's numerals, and a 3 px tick every 1° where a degree is
  4 px or more; its line is the top of the body's last 20 px (Show how 1 reads its strip there instead, §4). Every
  tick names the frame, so the audit reads it back. Under an unknown birth time there is no axis (§7).
- Rows of 28 in the table's order: one row per assignment of `karakas.assignments`, in its order (a tie's holders each
  have a row; a vacant role a row). Under `sevenNoPitri` the table writes a vacant Pitṛkāraka row after MK
  (`KARAKA_VACANT_NO_PITRI`), so the ladder draws it there too, `vacant` with no tick (T1-07: the table's rows, in its
  order; T-EQ): eight rows, against §6.3's `rows = assignments.length` for that scheme alone. A tick is the kit's
  `rulerMark` (`.inst-tk`, 2 px here) from 6 to 22 px down the row at the engine's `advancement` (Rāhu's too: 30° − d
  is never recomputed).
- Margin staircase (`.kl-mg`, 1 px `--text-3`): from each tick's foot down to its row's lower boundary, along the
  boundary to the next assigned row's tick x, and down to that tick's head (through a vacant row between). Its legs
  run along the row rules, so it stays the stronger line there: under Increase Contrast (the OS preference, or a High
  contrast theme) the kit raises `--line-faint` to the frame ink inside a drawing, which would set solid ink rules
  under a lighter staircase (review 1 of Port-C: rules (0,0,0), staircase (37,44,61)); there the row rules step up to
  `--line` only and the staircase to `--text-1` (jaimini.css). The app has no forced-colours stylesheet (a macOS app;
  no sheet handles `forced-colors`), so no rule is written for it.
- Margin column, right-aligned: the margin to the next assigned row, the difference of two engine values, truncated:
  to the minute from 1′ (`1°16′`), to the second under 1′ (`0°00′41″`, spoken `41 seconds`), and `under 1″` under one
  second (spoken `under 1 second`), so a margin is never written `0°00′` (review round 2: `0°00′` read as a zero that
  is not one, in a few percent of charts). `tie` when the next assigned row holds the same kāraka (the engine's tie,
  which the row's name says: `tie with Mo`); `—` on the last row and on a vacant one (W15: an empty value is `—`), its
  title saying why (`The least advanced: no rank below it to measure a margin to.`, `A vacant role has no
  advancement, so no margin.`; the last row's name ends `the least advanced, no margin`). A vacant row's Advanced cell
  is not empty: its words run over it (below). The last holder of a tie draws its margin to the next assigned row, and
  its name says both (`tie with Mo, margin to the next 11 degrees 2 minutes`). Spoken, a margin drops a zero unit
  (review round C): `41 minutes`, `2 degrees`, `1 degree 16 minutes`, never `0 degrees 41 minutes` or `2 degrees 0
  minutes`. Tie rows stand within 1″ of each other under the tie precision `arcsecond`, so their ticks are at most
  P/108000 px apart.
- `under 1″` and the classical tie (review round 2). Under the default tie precision (`full`, Settings `Kāraka tie
  precision` · `Full precision`) the engine ranks by the full figures, so two grahas whose advancements are the same
  to the whole second are ranked apart and no `KARAKA_TIE` is raised; Bṛhat Parāśara Horā Śāstra 32.3–8 compares
  degrees, then minutes, then seconds, and would call them tied (jaimini-misc §6.1, Tie precision). Where the two
  advancements are the same to the whole second (equal `floor(adv × 3600)`), the margin's title says so: `The two
  advancements are the same to the whole second and differ by less than 1″: the engine ranks them at full precision.
  Compared in degrees, minutes and seconds, as the classical rule does, they tie; the tie precision setting “Whole
  seconds of arc” ranks them so (BPHS 32.3–8).` (Latin letters only: an SVG `<title>` takes its text's
  `lang`, DESIGN I8); the row's name ends `margin to the next under 1 second, the same to the whole second`. Otherwise
  the title is `The two advancements differ by less than 1″.` The unit case: JD 2447030.5325196506 on the reference
  place (23 Aug 1987 06:16:49.7 IST), default settings: AmK Ra and BK Mo, both `19°34′54″`, 0.22″ apart; under
  `arcsecond` the same instant is the engine's AmK tie with BK vacant. The e2e makes the same chart at 06:16:49 IST,
  whole seconds, which gives both cases (the engine at 06:16:49: Ra 70494.599″ and Mo 70494.030″; at 06:16:51 Mo has
  passed Ra).
- `tie` links the engine's `KARAKA_TIE` warning (T1-07): its title is that warning's content, `Mo and Ra have the same
  advancement, 19°34′54″: both are AmK; BK has no graha (BPHS 32.13–17).` (the verses that a tie leaves a deficit of one
  kāraka; review round C: no title cites the app's own spec, jaimini-misc, which a jyotiṣī cannot look up; the
  unit test's tie at JD 2447030.5325196506 on the reference place, tie precision `arcsecond`). The grahas come from
  `data.planets`, the kāraka and the vacant roles from `data.karaka` and `data.vacant`, and the figure is the holders'
  one advancement as the Advanced column writes it. It names the grahas by their codes, not the message's English
  and IAST names: an SVG `<title>` takes its text's `lang`, and `tie` is an English word, so an IAST name in it would
  stand untagged (DESIGN I8). The message itself is the companion table's `tie` tag title, and the sthira kāraka
  advice is the vacant row's own text (below).
- Rāhu (eight-kāraka scheme): an open circle r 2.5 (`.kl-ra`) at its degree in the sign d (`bodies.Ra.degInSign`, a
  frame-tagged mark), joined to its tick by a dashed 2/2 `--chart-line` construction line (`.kl-cons`) at the row's
  middle; `d 10°25′16″` beside the circle and `30° − d` beside the tick. Each label stands inside the span between
  them, at its own mark's end, the line broken 3 px about it, where the span holds it with 8 px of line to spare.
  Where the span does not hold a label there, it stands outside the span, beyond its own mark: `d` 3 px beyond the
  circle, `30° − d` 3 px beyond the tick (or his band), on the plot and 4 px clear of an inset over the row (review 2
  of the S11 wave 3: the labels were placed inside the span alone, so at 1440 and 1280 they were dropped and named
  `for want of room` on about a third of the days of 1990, the row empty beyond the span). `d`, the longer, is the
  first moved out, then `30° − d`, then both. Only where neither its own end nor beyond its own mark holds a label
  does a magnifier inset over the row inside the span (§13.4) set it past the inset, 4 px clear of it, still inside
  the span (the golden chart: his tick at 29°11′58″ has no room beyond it for `30° − d`, which stands before the
  inset; review 2's fix run: set past the inset first, `30° − d` on 13 February 1990 stood 128 px from his tick and,
  at 1280, 6 px from the circle, and read as the circle's, with room beyond the tick). Only where d to the second
  fits nowhere with `30° − d` is it written to the minute, truncated (`d 10°25′`; review 1 of the JA layers: at 1280 the figure was dropped and d stood nowhere on the card), and both labels' title
  starts with d to the second (`d is 10°25′05″, written beside the circle to the minute.`) before the convention below.
  Where neither form fits with `30° − d`, `30° − d` alone stays (inside, else outside), else `d` alone, else neither is
  drawn. `30° − d` drawn without `d` starts its title with d to the second (`d is 15°12′12″, not drawn for want of
  room.`), as d is then written nowhere in the drawing (review 2: its title gave the convention alone). A label not
  drawn is never dropped silently (SCOPE C21): the card's note names it after the step's caption or the layers' words
  (`Not drawn for want of room: d 15°12′12″ of Ra`, `…: 30° − d of Ra`), on the kit's ladder (`leftOutRungs`, IK §6)
  down to `+N` (C64), which stays drawn whatever else gives way, and the note's title carries the words whole. A rung
  whose own words end in a figure never takes `+N` after them (SCOPE C86: `Show how · 4 of 5 · +1` reads as 5 + 1):
  it keeps `N not drawn` as its last form, and the ladder then goes to `+N` alone; the unit test holds every rung of
  every note to the kit's `+N` guard (`plusAfterFigure`). The
  spoken list's last line and Copy as text carry the same items spoken (§5): `Not drawn for want of room: d 15 degrees
  12 minutes 12 seconds of Ra`, `30 degrees less d of Ra`, never ° ′ ″, × or − (review 2: the line carried the note's
  written words). The circle carries d to the second and the convention in its title (`d is 16°47′36″, Ra’s degree in
  its sign. Each figure is …`), and the dashed line, where its span draws one, that and what was left out. At 04:52
  Chennai over the 365 days of 1990, at 1440 and 1280, a label is left out only where the magnifier inset over his row
  takes its room (30 June: `30° − d` at 1440, d at 1280; 13 August: `30° − d` at 1280); d is written to the minute
  only at the least width (140 days), where it is dropped on 31. The unit tests hold the reference chart inside its
  span at 1066, d beyond the circle at 740 and to the minute at the least width; 20 and 31 May and 11 and 23 June 1990
  (review 1's cases) at every wide width, each label inside the span or beyond its own mark; 13 February 1990 at every
  wide width, `30° − d` beyond his tick and d at its own end, the inset between them, and the golden chart at every
  wide width, `30° − d` past the inset, with no room beyond the tick; 30 June 1990 at 1440 and
  1280 and 18 January 1990 at the least width, the label left out named in the note, its title, the spoken list and
  the construction's titles; and they sweep the year's days at 1440 and 1280, at rest and at step 4, a label left out
  only where an inset stands over his row, the same chart without the insets drawing both.
- A tied role's figure (review 1 of Port-C). Every advancement is written in the display's angle rule (Settings
  `Angles` and `Decimals on seconds`: truncated to the second, to 0.1″ or to 0.01″, or rounded to the second), as the
  table writes it, but a tied role's is written as the engine compares it, truncated to the whole second
  (`karakaFmt`, model/jaiminiView; the engine's tie under `arcsecond` is equal `floor(adv × 3600)`, and its
  `KARAKA_TIE` message writes that figure; under `full` a tie is exact equality, so every rule writes it alike). The
  holders of one role then read one figure on each of their rows, in the table's one cell for the role and in the
  `tie` title, under any rule: on the tie chart (§2's engine values, Ra 70494.599″ and Mo 70494.030″), rounded, Ra
  alone would read `19°34′55″` and Mo `19°34′54″`; to 0.1″, `54.5″` and `54.0″`; each reads `19°34′54″`.
- Rāhu's figures (ruling of this note, review round 1; review 1 of Port-C: the convention followed the display's rule
  only under the default). Each figure is written by the display's angle rule as computed (DESIGN §2.2): the
  advancement is the engine's 30° − d at full precision, then written (19°34′43.4″ → `19°34′43″` truncated); d is
  written on its own (10°25′16.6″ → `d 10°25′16″`). Neither figure is altered to make the sum exact: `d` rounded up
  would no longer be truncated and would contradict the table's Rāhu title and the inspector, and an advancement
  recomputed from the printed d would no longer be the engine's. How the pair sums follows the rule
  (`rahuConvention`, model/jaiminiView): truncated to a unit u (1″, 0.1″, 0.01″) it is 30° − ceil(d) + floor(d), 30°
  when d falls on a whole unit and u less otherwise; rounded to the second (`splitZodiacal`: half a second added, never
  past the sign's end) it is 30°, but 1″ more where d is an exact half second (both round up) and 1″ less where a
  figure stands within half a second of its sign's end (that one is truncated). A tied Rāhu's figures are both written
  to the whole second, truncated, as his tied advancement is. The convention is stated where the two figures stand
  together, in the rule in force: the title of both construction labels (`Each figure is truncated as computed: Ra’s
  advancement is 30° − d at full precision, then truncated, so it and d as written sum to 30° or to 1″ less.`; rounded,
  `Each figure is rounded to the second as computed: … then rounded, so it and d as written sum to 30° or differ from
  it by 1″.`; to 0.1″, `Each figure is truncated to 0.1″ as computed: … sum to 30° or to 0.1″ less.`), Rāhu's row name
  and Show how step 4's (`…, each figure truncated as computed, so the two sum to 30 degrees or 1 second less`;
  `rounded to the second … or differ from it by 1 second`; `truncated to a tenth of a second … or a tenth of a second
  less`), and the companion table's Rāhu cell title (`…; each figure is truncated as computed, so the two sum to 30° or
  to 1″ less`, in the same rule). The unit test reads the printed pair under each rule on the reference chart and holds
  its sum to the stated one.
- A vacant role (`--text-3`), in the companion's wording (W17; review round C found three wordings): the companion
  writes `vacant after a tie: use the sthira kāraka` (`KARAKA_VACANT_TIE`) and `vacant: the seven-kāraka scheme has no
  Pitṛkāraka` (`KARAKA_VACANT_NO_PITRI`); the ladder's 200 px between the Graha column and the plot cannot hold them
  (about 250 px at 12 px), so it writes their short forms, defined beside them in `model/jaiminiView.ts`:
  `vacant: use sthira kāraka` (`KARAKA_VACANT_TIE_SHORT`) and `vacant: not in this scheme`
  (`KARAKA_VACANT_NO_PITRI_SHORT`), a text per word, the IAST word tagged `sa-Latn` as Txt tags a run. They say to use
  the sthira kāraka and name none, as the engine's `KARAKA_TIE` message does. The full wording is not repeated in an SVG
  title: a title takes its text's `lang` (DESIGN I8), and `kāraka` in an untagged title would stand untagged; it stands
  in the companion row directly above, linked by the hover, and in the row's name. The words start in the Graha column
  and run over the Advanced column, which a vacant row leaves empty; they end at least 4 px before the plot. Where they
  would not (the narrow form), the row reads `vacant` alone and its name says the rest (`AmK, vacant after a tie: use
  the fixed (sthira) significator`; `PiK, vacant: the seven-role scheme has no PiK`: the A11Y-008 difference only,
  Latin letters).
- Kārakāṃśa row, directly under the last rank row (review round C: under a seven-row scheme the spare 28 px stood
  between the ranks and their conclusion; they now lie under it, above the axis, which keeps its place at the foot):
  `Kārakāṃśa` then, per candidate of `karakamsha.candidates`, `AK Sa` + the shared arrow (the `arrowr` icon's path,
  drawn as a stroke, SCOPE W3) + `D9 Cp`, with the sign's name after it when there is one candidate, candidates set
  off by ` · `. One baseline, the row texts' (round 2 set the 10 px label and the 11 px values 0.36 px apart): the label
  in the heads' face (11 px 500 `--text-3`), the values 12 px, `AK` in the codes' face (600 `--text-1`, as the AK row's).
  Its texts are pose texts (`p:kk…`): Show how hides the row while it derives the ranks (§4).
- The head rule (`.kl-hr`, `--line`) under the header and faint row rules (`.kl-rr`, `--line-faint`) under each row,
  as the table's.
- Focus row: the selected graha's row carries `--accent-wash` and a 2 px `--accent` edge (the table's selected row);
  a row linked by a hover in the companion carries `--bg-hover`. The washes are the state layer, over the base.

## 3. Checks (fail closed, INSTRUMENTS §1.9)

- `ranks follow advancement`: down the assignments, no row has a greater advancement than a row of an earlier kāraka
  (the holders of one tied kāraka are equal to the arc-second and are not ordered among themselves).
- `ties flagged`: every kāraka held by two or more grahas has the engine's `KARAKA_TIE` warning for it, and every such
  warning names a kāraka held by two or more.

Either failing withholds the drawing: `Instrument withheld: <numbers>. The table above is the engine's output.`

Under an unknown birth time the checks are not run: both read the advancements, which are the noon working instant's
there, and the card prints none of them (§7). The rule line shows no check, the spoken list says `checks not run: the
birth time is unknown`, and nothing is withheld.

### 3.1 Rule line (INSTRUMENTS §1.9)

`Rule · Rank by degrees advanced in sign · Rāhu counted 30° − d · Ketu excluded · BPHS 32.3–8` (under a seven-kāraka
scheme `Rāhu and Ketu excluded`), then its tags, in this order. The source is the rule's published one (rank by the
degrees, then minutes, then seconds traversed in the sign; Rāhu's longitude in the sign deducted from 30; jaimini-misc
§6.1 quotes it), in the Jaimini view's citation form, `BPHS <chapter>.<verses>`, as the Ārūḍha card's head and the
Avasthā clauses cite their verses (review round C). Round 2 named the book in full (`Bṛhat Parāśara Horā Śāstra
32.3–8`), and at 1280 the kit's fit ladder then moved it to the title while the tag `kārakāṃśa: Narasimha Rao` and
the elaboration of the rule stayed: the visible line credited the term to a modern author and dropped the classical
citation (I1: the tradition first). The citation form fits the full line under the eight-kāraka scheme at 1280 and
1440, and under every scheme at 1440. Under a seven-kāraka scheme at 1280 it does not: the tags and checks take about
540 px of the 901, leaving about 350 px for `Rule · …`, which needs 382.5 with the source (review 1 of Port-C, measured
on the 1440 shot). There the kit's rung `whatShort · source` (IK, landed; `kit/rule.ts` `ruleLadder`) keeps the
source and leaves the elaboration, `Rāhu and Ketu excluded`, to the title: the line reads `Rule · Rank by degrees
advanced in sign · BPHS 32.3–8`, so the source is kept in every state, and the modern author's tag never stands
without it. The e2e reads the visible rule in every shot state (§11) and fails wherever the source is dropped, saying
whether the line's room would have held `Rule · Rank by degrees advanced in sign · BPHS 32.3–8` (the kit's stale
rung) or not. Review round 1
printed the app's own spec section (`jaimini-misc section 6.1`), which a jyotiṣī cannot look up; no title or text of
the card cites it now (the `tie` title cites BPHS 32.13–17, the `under 1″` title BPHS 32.3–8; §2). T1-07's
`jaimini-misc §6.1` is to be amended (§12). Under Devanagari numerals the rule's figures follow the display
(`३०° − d`), and the verses keep Latin digits, as every source citation in the app does; the e2e's numerals check
exempts `BPHS <n>` (the exemption for the book named in full is withdrawn with it, §9). The rule names Rāhu and Ketu
in the label mode (`labels.name`), as the scheme tag's title and the companion's head do: `Rāhu`, `Ketu` in the Latin
modes, `राहु`, `केतु` under Devanagari labels (`Rank by degrees advanced in sign · राहु counted 30° − d · केतु
excluded`; under a seven-kāraka scheme `राहु and केतु excluded`). The rule line sets its `what` through the kit's
ScriptTxt, which tags a Devanagari run `sa-Deva` as Txt tags an IAST run `sa-Latn` (IK, landed; §12). Until it
landed the rule kept the IAST names (review round C asked for the label form; IK's wave-3 requests #5, #12 and #32
found the rule line naming `Rāhu` under a head and plate that wrote राहु). A screen reader hears the drawn `30° − d`
as the rows, Show how's step 4 and the spoken list say it: `Rāhu counted 30 degrees less d` (`ruleWhat`'s `whatSaid`,
`… counted 30° less d …` in the display's numerals, which the kit's `ruleSaid` says in place of `what`, the angle in
words; the drawn line and its title keep `30° − d`). Review 2 of the S11 wave 4 heard `Rāhu counted 30 degrees − d`:
the kit's `spokenAngles` says an angle in words and keeps a binary minus, so one fact was spoken two ways (W17). The
unit test holds the spoken rule in each label mode and numeral system and under a seven-kāraka scheme, with no U+2212;
the e2e reads it on the reference chart (§11).

- The scheme, in one wording with the companion's head (W17; `KARAKA_SCHEME_TEXT`, `model/jaiminiView.ts`): `8 kārakas`,
  `7 kārakas, no PiK` (`sevenNoPitri`), `7 kārakas, MK/PK` (`sevenMatruPutraSame`), in the display's numerals, kind
  `variant`, its title the scheme in full (`Eight cara kārakas (BPHS 32.13–17), Rāhu included (BPHS 32.1–2).`: the
  eight names and their order are 32.13–17, Rāhu among them 32.1–2, jaimini-misc §6; review 1 of Port-C found the
  inclusion cited to 32.13–17). Every title of the card, and the companion head's, cites the book in the Jaimini view's
  form, `BPHS <chapter>.<verses>` (`bphsVerse`, model/jaiminiView), as its Ārūḍha and Argalā titles do; the card's SVG
  titles take Latin letters only (DESIGN I8), which the book's name in full would break. T1-07's
  `[scheme <karakas.scheme>]` would print the engine's identifier (`sevenNoPitri`); the Settings option labels it
  `Seven, no Pitṛkāraka`.
- `Unverified` (kind `unverified`, W6), where the engine raises an `UNVERIFIED_RULE` warning whose source is
  jaimini-misc §6.1 (the two seven-kāraka schemes, `jaiminiSettingWarnings`): its title `Unverified: <why>`, the
  shared tooltip grammar. The reason is in words with its published sources (`KARAKA_SCHEME_WHY`), never the engine's
  message, which names the scheme by its settings id (`Cara kāraka scheme sevenNoPitri (B.V. Raman attribution) is
  UNVERIFIED.`), nor the warning's source, the app's own spec (review round C): `BPHS 32.1–2 takes the kārakas from the
  seven grahas, the Sun to Saturn; leaving out the Pitṛkāraka in particular is attributed to B. V. Raman, Studies in
  Jaimini Astrology, pp. 6–9, by secondary sources only.` (round 2 gave the scheme no classical basis at all, where
  jaimini-misc §6 quotes BPHS 32.1–2 [VERIFIED]); `BPHS 32.13–17 says that some take the Mātṛ and Putra kārakas as
  one; reading that as a seven-kāraka scheme is an interpretation.`; a scheme
  with no words, `the engine flags this kāraka scheme unverified.` The companion's head carries the shared Unverified
  Badge with the same title. On the rule line the Badge stands directly after the scheme tag it qualifies (SCOPE C102),
  heard `Unverified` alone; a rung of the kit's ladder that moves the scheme tag to the title moves the Badge with it
  (SCOPE C144; IK.md §11). The title writes the Badge's title inside the tag's brackets, after the tag's own, as a
  further sentence (SCOPE C154): `7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka; Rāhu not included.
  Unverified: <why>)`, and a screen reader hears the two together in the same words. That rung is reached at
  1280 × 800 and 200 % zoom; never is the Badge drawn after the `what` box, where it read as `BPHS 32.3–8` unverified.
  Until C154 the title gave `7 kārakas, no PiK (<its title>); Unverified: <why>`, so the why's own `;` read as the
  separator between tags, and its closing full stop ran into the next one (`… secondary sources only.; kārakāṃśa: …`).
- The kārakāṃśa rule from `karakamsha.ruleId` (INSTRUMENTS §1.9 names `KarakamshaInfo.ruleId` as a provenance source;
  T1-07 `[<karakamsha.ruleId>]`), in words: `kārakāṃśa: Narasimha Rao`, kind `modern` (a modern author's reading, as
  the River tags K. N. Rao's gocara aspects; heard `modern: kārakāṃśa: Narasimha Rao`; IK's wave-3 request #6 found it
  kind `variant`, heard `in force`), its title `The kārakāṃśa as
  P. V. R. Narasimha Rao defines it, following Sanjay Rath: the navāṃśa sign of the Ātmakāraka at its actual
  longitude, Rāhu’s included (P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 7.3.6; BPHS
  33.1).` (jaimini-misc §6.2: the id names the tradition, PVR following Sanjay Rath; the modern book named in full as
  `model/sourceNames` names it, BPHS in the view's form; round 2's `; jaimini-misc section 6.2` is gone). The id itself is never shown
  (plan-redesign §3.1; the e2e's developer-string audit reads `pvr`, a varga method id, and `§` as developer strings;
  the first pass of fix round 1 printed `rath-pvr`, and the id in the title). An id the app does not know reads `kārakāṃśa: another
  rule`, kind `variant` (the rule in force, its author unknown to the app), its title `The engine reports a kārakāṃśa
  rule the app has no words for.`

A tag's words keep ordinary spaces, as the companion's head writes them: the rule line sets each tag's words in one
inline element inside its chip (IK, landed; `.inst-rule` is `white-space: nowrap`), so a space at an IAST run's edge
is kept. Fix round 1's shots read `8kārakas` and `kārakāṃśa:Narasimha Rao`, when each run was a flex item of its own;
the no-break spaces that worked around it (`tagWords`) are gone, and the e2e measures each space at a run's edge as a
regression check (§11).

The spoken list's first line says the same in the card's words (§5): `Ranks by degrees advanced in the sign, 7
kārakas, no PiK, unverified` (`7 kārakas, MK and PK one kāraka` for `MK/PK`).

## 4. Derive (fold replay, `D`)

Five user-advanced steps, each a cold layout of its own (the step is the instrument's per-tab `mode`, `derive-<n>`, so
a view or tab switch returns to it). Rows below are the participants (the grahas named in the assignments) in the
order Su Mo Ma Me Ju Ve Sa Ra, or the twelve signs.

1. Each graha that takes part in its row at its longitude on a 0–360° strip (the caption: `each graha that takes part,
   at its longitude, 0–360° (Ke excluded)`, under a seven-kāraka scheme `(Ra and Ke excluded)`: review round C found
   `each graha at its longitude` untrue of a drawing with no Ke): frame `kl-strip` (F6 with P/12, x = x₀ + P·λ/360), the
   twelve sign boundaries drawn in the header with their abbreviations (left out where one would not fit its 30°), on
   the header's one baseline: the abbreviations are centred between two boundaries, and the boundaries start 6 px above
   the header's lower edge, under the texts' descent. The axis reads the strip, never 0–30°: a 5 px tick at each sign boundary on `kl-strip`, labelled every 30°, or every
   60° or 90° where the labels of 30° would not fit (`0°` … `360°`, in the display's numerals).
2. The strip folds into the twelve signs: twelve rows of 28·max(8, rows)/12 px, each row's top on a whole pixel
   (`foldTop`: 28 + round(rowsH·s/12), rows of 18 and 19 px; review round C found 8 of the 12 rules between pixels,
   smeared over three device rows), each graha at its degree in the sign in the row of its D1 sign
   (`vargas.charts.D1.positions[p].sign`; the renderer derives no sign), the sign in the Kāraka column, headed `Rāśi`
   (the view's word for a sign column; never `Sign`, U6's terminology), and its grahas in the Graha column. The plot's
   head `0–30° in sign` is a ruler's caption, not a column of signs, and keeps the word. A sign row (18.7 px with eight rows) is under the 24 px a target
   needs, so a run of adjacent occupied sign rows is one target (`s:<first sign>`), and a row alone grows into the
   empty rows beside it: no two targets overlap. A target grows inside the twelve sign rows only: at Ar down, at Pi
   up, never over the head rule or past the last row (review S11-lane r1: Ar's target, grown alike both ways, stood
   2.5 px over the head rule and its focus ring enclosed it). The grown box is the pointer's area alone: the focus ring
   is the run's own box (its sign rows less 1 px at each rule, the kit's `hitOutlined`), so it never crosses a
   neighbouring sign's label (review b2 of the S11 green-up: Pi's ring, its box grown 5.3 px into Aq, ran through the
   foot of `Aq`, and Ar's through the crossbar of `Ta`, which read `Ia`). The unit test holds every run's ring, its
   outline 2 px wider each way, clear of every other sign's label at every width. Ticks of one sign row less than 3 px apart (Ve and Su in Le, 1.9 px
   at 1440, would draw as one 2 px bar) are set in lanes: each run of such ticks shares the row's 3 px-inset height in
   equal lanes 3 px apart (review round C: lanes 1 px apart read as one broken stroke), in degree order from the top, so
   every graha keeps a tick of its own; a run too many for 3 px gaps keeps lanes of 2 px and narrows its gaps
   (`foldLaneSize`). A sign row's grahas are
   never dropped from the Graha column: their codes (names in Devanagari) in degree order where they fit the column,
   else the first ones that fit and `+n` for the rest (`Ve +3`; at least `+4`), the text's title then the whole list.
3. The rows collapse onto one 0–30° ruler: each graha in its own row again at its degree in the sign (the caption:
   `one ruler for all: the degree each stands at in its sign`; Rāhu's is d here, his advancement only at step 4).
4. Rāhu reflects to 30° − d: its tick moves to the engine's advancement (under a seven-kāraka scheme no graha moves,
   and the step says `Ra is not ranked under this scheme: nothing reflects`). The caption: `Ra moves backwards: its
   advancement is counted from the end of its sign, 30° − d` (spoken `…, 30 degrees less d`), in the companion foot's
   sense (`its advancement is 30° less its degree in the sign`); review round 2's `it is counted 30° − d from the end
   of its sign` read literally as a point at d from the sign's start.
5. The ticks sort into rank rows: the drawing at rest. The caption `sorted by degrees advanced: the kāraka ranks`
   (Txt tags its IAST word), spoken in the same words (the spoken list renders each line through Txt, §5).

The conclusion is not shown before it is derived (review round C; the prototype's TB_DIM): at steps 1 to 4 the
kārakāṃśa row is not drawn and the rule line shows no check; both come back at step 5, the drawing at rest. The row's
texts fade out and in with the step's other changed labels (§2: they are pose texts).

`D` (or the card's Show how button) goes on a step, `⇧D` back, `esc` returns to rest; from step 5 `D` returns to rest,
at once. The button is the app's small button (`btn small`, controls.css; review round C found a third, ad hoc style),
one width for its three words, centred: `Show how` at rest, `Next step` at steps 1 to 4, `Done` at step 5 (round 2's
`Next step` at step 5 promised a step that does not exist). The targets follow the step: the rank rows at rest and at step 5
(`r<i>`), the participants' rows at steps 1, 3 and 4 (`g:<graha>`), the sign rows' runs at step 2. The roving cursor
follows its graha across a step (review round 2: it was kept by index, so ↓ to AmK Ra and then `D` landed on Mo): the
target of the graha the cursor is on in the new step (`followKey`, layout.ts): `g:<p>`, the run `s:<first sign>` holding
its sign, or the first rank row `r<i>` that names it; from a run, its first graha in the order the row lists them; from a
row that names no graha (vacant, or a holder undetermined), the same index as before.

Each change is a DERIVE tween (`--dur-explain`, 480 ms) of the drawn poses, planned once from the two cold scenes
(`motionPlan`, layout.ts; review round 2 found labels printed over one another, an old and a new value standing
together for most of a step, and Rāhu's moving tick striking through `30° − d`):

- Each graha's tick moves from its line in one pose to its line in the next. A tick in one pose only fades with its
  pose's changed labels (below): out over the tween's first 120 ms, or in over its last 120 ms (review 3 of the JA
  layers, rerun: drawn at the end only, Rāhu's tick came at the commit after his `30° − d` had faded in, on a scheme
  change to eight kārakas).
- A text that keeps its words, anchor and place stays. A text that keeps its words and anchor but moves (a graha's
  label going to its new row) moves with the ticks, unless at some point of its path it would come within 1 px
  (INSTRUMENTS §1.3) of another text then drawn, or a tick would cross it: then it is a changed label. Rāhu's
  construction labels (`d …`, `30° − d`) never move: his circle and dashed line are marks of a pose, which fade (below),
  so a label of theirs that moved would stand in the middle frames with no circle or line to read against. Where his
  row moves they are changed labels, and fade out and in with the construction (review 1 of the S11 wave 3: the derive
  strip's step 4 to 5 carried `d 16°47′36″` to his new row while his circle faded out at the old row and in at the new;
  the unit test holds, in every frame of every step at 1/4, 1/2, 3/4 and every 1/200 of the time, each drawn
  construction label to a circle of his in its row at least as opaque).
- A changed label (new words, a text of one pose only, or a mover demoted above) cross-fades in `--dur-fast`
  (INSTRUMENTS §1.6): the old one fades out over the tween's first 120 ms and the new one in over its last 120 ms, so
  the two never stand together. A label that a moving tick would cross while it fades goes at the start, or comes at
  the end, at once: Rāhu's `d …` and `30° − d` come with his tick's arrival at step 4 and go with its departure.
- The other marks (rules, the axis's ticks, the margin staircase, the sign boundaries, Rāhu's circle and dashed line)
  are of a pose: those both poses share stay, and each pose's own fade with its changed labels, the old pose's out
  over the first 120 ms and the new pose's in over the last (review 3 of the JA layers, rerun: the new pose's came
  only at the commit, so for the tween's last quarter its labels stood without them: the staircase about the moving
  rows, Rāhu's circle and line, the change diamond; the unit test holds the frame before the commit to the new pose's
  every class and its ink). Shared is matched stroke by stroke, not mark by mark: a mark both poses draw whole stays, and so does each
  stretch of a horizontal or vertical stroke, or of a rect's column, that both draw at one place, broken 1.5 px about
  the moving labels where they stand in the frame (review 3 of the JA layers: the Changes column's birth rule, broken
  about a different label in each pose, matched as a whole and left every in-between frame, as did the ±U wash and the
  hairlines). The first frame is the old pose's cold scene and the last frame, at the tween's end, the new pose's,
  every static mark of it (review 3: the 100 % frame lacked the new pose's margin staircase, Rāhu's circle and line,
  the axis's minor ticks and the kārakāṃśa arrow) and every pose text of it at full opacity, a label that comes at the
  end included. The kit's tween draws that frame before it commits (IK §10), and the IK green-up's frame strip, which
  compares the p = 1 frame's pixels with the cold render's, found Rāhu's `30° − d` missing from it at step 4: a label
  that comes at the end was left out of every frame, the last one too.
- The state layer's washes (the selected graha's rows, a linked kāraka's) move with their rows (`washesAt`): each
  class's rects of the two poses paired in order and moved from one box to the other, a rect with no partner standing
  in its own half of the tween; the last frame's are the committed scene's. Review 1 of Port-C found the whole state
  layer hidden for the tween, so a selection blinked off for 320 to 480 ms and back on.
- A text two poses share keeps its attributes: the same `data-*` keys in the same order, and a `lang`, an anchor and a
  title in both or in neither, so the committed DOM after any change is the DOM a cold mount of the target draws
  (React updates a kept node in place but appends an attribute a later render adds, where a new node lists `style`
  last). A graha's label carries `data-k` (its role, as its target's), `data-p` and `data-row` (the row it stands in)
  at every step as at rest. Review 1 of the S11 wave 3, the fix's motion run: with the cold render a new mount (§11),
  step 4 to 5, `esc` to rest and the reduced-motion step to rest each ended on a DOM whose graha labels listed
  `data-k` and `data-row` after `style` (their step poses carried `data-p` alone), pixels equal; the unit test holds
  every pair of poses to it.
- Under a SHIFT (a scheme change, `--dur-shift` 320 ms) the same plan. Reduced motion: discrete steps. A stroke both
  poses draw, broken about different labels in each (the Changes column's birth line, broken about the nearest
  change's label in the eight-kāraka pose alone), is drawn at full ink through the tween over the extent both draw,
  broken only about a text the frame draws there; past that extent a pose's own part fades with its labels (review 2
  of the S11 wave 3: the eight's part faded out by w.out and the seven's came in from w.in, so at 50 % the line stood
  nowhere). The unit test holds each such line at each hundredth of the SHIFT's eased progress and the motion step at
  25, 50 and 75 % of its time, both ways; the motion step reads a text's rendered box (getBBox), which is not the em
  box the scenes break a line about, so it allows 0.5 px more above and below it (review 2's fix runs: the faded
  10 px `+1 h 24 min` read y 89.14–101.14 against an em box of 88.95–101.06, and a check to 0.01 px read the break
  1.5 px about the em box as bare, the text drawn over it in the strip's shot).
- A layer that lands while a tween runs (JA1, JA2 or JA4 of the chart just recomputed for the new scheme, or of the
  same chart) changes the scene the tween goes to, not its source, step or scheme: the tween goes on at its progress,
  planned again from the same source scene to the scene now committed (and its washes), so the frame at p = 1 is the
  cold render. The IK green-up's frame strip found the SHIFT to seven kārakas, run with no JA4 of the new chart cached,
  planned to a scene without the Changes column; JA4 landed mid-tween, the column faded out and came back only at the
  commit, a jump between the frame at p = 1 and the cold render.
- A change of the selection or of the shared hover while a tween runs (the focus restored to a row at the new step
  REVEALs its graha one render after the step, or a pointer moves) plans the tween again the same way: the same source
  scene and progress, its washes at the end the ones the commit draws, so the frame at p = 1 is the committed scene
  (SCOPE C24). With no tween running, the state layer alone is drawn again. IK's wave 3 found the hover wash (`kl-hov`)
  planned from the hover before the step: the frames kept it and the commit dropped it, or the reverse.

The unit test holds every frame at 25, 50 and 75 % of the tween's time (and a finer sweep) to the audit's overlap check,
and no tick of a frame crosses a text of it.

The step's caption is the card's note (`Show how · 2 of 5 · …`). The written note is hidden from the screen reader,
and a polite live region in the note (visually hidden) says it as the spoken list does (`noteSpoken`, §5): at a step,
the spoken list's Show how line (`Show how, step 2 of 5: folded into the twelve signs, 0 to 30 degrees each`); at
rest, the layers' line; then what the drawing left out, spoken (review 1 of the S11 wave 4: the region announced the
written note, `0–30° each`, `30° − d`, `Not drawn for want of room: 30° − d of Ra`, where the spoken list says `0 to 30
degrees each` and `30 degrees less d`). The graha names in the note are codes,
and what the drawing leaves out at the step (§2) names its grahas by their codes too, as the note's title does:
one form per note (W17; review 2 of the S11 wave 3: under the Devanagari labels step 4 read `Ra moves backwards …`
and `d 16°12′37″ of राहु` in one rung, and its title `Ra` again). Under an unknown birth time Show how is disabled (`aria-disabled`, title and name `Show how needs a birth time`);
the drawing says why nothing is drawn (§7) and the card's note is empty. While a check fails and the drawing is
Withheld, Show how is disabled too (name `Show how, withheld: a check failed`), and `D`, `⇧D` and `esc` do nothing:
there is no drawing to step (review round C). The disabled button is the app's disabled button (`.btn:disabled`:
opacity 0.55, no hover), as every disabled button in the app; its name says why.

Scheme change (Settings `jaimini.karaka.scheme`, 7 ⇄ 8): once the recomputed chart is drawn, the rows re-sort with a
SHIFT tween (`--dur-shift`) from the old rows to the new; under reduced motion the change is instant.

## 5. Keys and accessibility

One Tab stop: the rows are roving hit targets (`role="button"`, `aria-pressed` when its graha is the tab's focus
object), `↑`/`↓`/`Home`/`End` move, `Enter` or `Space` makes the row's graha the focus object (shared with the whole
tab, ChartTab.selection) or clears it, `D`/`⇧D`/`esc` as §4 (single keys under D29; `esc` only while Show how is open,
so at rest it reaches the shell). `←` and `→` move nothing: the rows are one column, and the shortcuts sheet lists the
keys the card handles, `↑`/`↓` (review S11-lane r1: the kit's roving also moved the row on `←`/`→`, unlisted). A row's name, kārakas and grahas by their codes (Latin letters only: a hit target's
`aria-label` cannot tag an IAST run, NORTH-STAR A11Y-008): `AK, Sa, advanced 20 degrees 51 minutes 35 seconds, margin
to the next 1 degree 16 minutes` (`tie with Mo` on a tie, and on its last holder `, margin to the next …` as well;
`AmK, vacant after a tie: use the fixed (sthira) significator`, the sthira kāraka in English words with `sthira`,
which has no IAST mark; `PiK, vacant: the seven-role scheme has no PiK` under `sevenNoPitri`; the last row `…, the
least advanced, no margin`; under an unknown time `holder undetermined` or `advancement undetermined`, `the birth time
is unknown`; Rāhu's row ends `…, 30 degrees less its 10 degrees 25 minutes 16 seconds in the sign, each figure
truncated as computed, so the two sum to 30 degrees or 1 second less`, in the rule in force, §2), numbers in the
display's numerals. A row whose holder is undetermined names no graha: its
target is `role="img"` with no `aria-pressed`, `Enter`, `Space` and a click select nothing, its texts and target carry
no `data-p`, and it is left out of the hover link and the selection wash (§6), so nothing in the card points at the
noon holder its words withhold. The spoken list (Copy as text) has the rule (§3.1), a line per row, the kārakāṃśa
(`D9 sign of the AK, Sa: Cp, as Narasimha Rao defines it, following Sanjay Rath`), the layers' words (§13.3, §13.6),
the checks (or `checks not run: the birth time is unknown`), and the Show how step with its caption's spoken form. At
Show how steps 1 to 4, where the card hides the kārakāṃśa row and the rule line's checks (§4), one line stands for
both, `the kārakāṃśa and the checks come at step 5`, so the list does not say the conclusion before the drawing
derives it (review S11-lane r1: the list, also the drawing's description and Copy as text, said both at every step). InstrumentCard renders each line through
Txt, which tags an IAST run (IK, landed), so the lines speak the card's own words (review 1 of Port-C found `8 roles`,
`the ranks of the roles` and `the fixed (sthira) significator` beside the card's `8 kārakas`, `the kāraka ranks` and
`sthira kāraka`): `Ranks by degrees advanced in the sign, 8 kārakas`, a vacant row in the companion's words (`AmK,
vacant after a tie: use the sthira kāraka`, `PiK, vacant: the seven-kāraka scheme has no Pitṛkāraka`), step 5's
`sorted by degrees advanced: the kāraka ranks`, and JA3's other schemes (§13.5) as the companion names them, `AK in
the eight-kāraka scheme`, `no kāraka in the seven-kāraka scheme with no Pitṛkāraka`, `PK in the seven-kāraka scheme
with Mātṛ and Putra one kāraka` (review 3 of the JA layers: `the seven-role scheme with no PiK` beside `the
seven-kāraka scheme has no Pitṛkāraka` named one scheme two ways); the other lines are the rows' names. Only the names
keep Latin letters alone (a row's name says `AK in the eight-role scheme`, `no role in …`). The last line names what
the drawing left out for want of room (SCOPE C21; §2, §13.4), spoken: `Not drawn for want of room: d 15 degrees 12
minutes 12 seconds of Ra`, `30 degrees less d of Ra`, `the 2000 times magnifier of Ra and Me, 15 seconds apart`
(`leftOutSpoken`; the note keeps the written words). No line carries Devanagari (Txt tags none), ° ′ ″, ×, − or an
arrow, and every figure of every line, the layers' too, is in the display's numerals (the unit test reads steps 0 to 5
under both numerals and Devanagari labels, with and without the JA layers, at 1066 and at the least width, where
Rāhu's d and the insets are left out; review 3 of the JA layers: the spoken window read `plus or minus 2 hours` beside
`plus or minus ५ minutes`; review 2 of the S11 wave 3: the last line carried `d 16°12′37″ of Ra; 30° − d of Ra`, and
the test, which passed no left-out items, never read it).
A margin under 1′ is spoken in seconds (`margin to the next 41 seconds`), one under 1″ `under 1 second`, and no margin
speaks a zero unit (`41 minutes`, `2 degrees`; §2).

Focus REVEALs as hover does (INSTRUMENTS §1.7; review round C found only the pointer did): a row focused by `↑`, `↓`,
`Home`, `End` or a click lights its graha here and in the companion (the shared hover, `tr.kl-on` in the table), and
leaving the drawing clears it.

A Show how step restores only a focus that was in the drawing when the step began (the row of the same graha at the
new step). A focus on the Show how button, which the step never replaces, is never moved, and a focus let go between
the key and the redraw stays let go (review round C: the motion strips blur the button after `d`, and the restore,
marking the whole card, put the focus on a row, whose REVEAL then washed it in the last frame and not in the cold
render).

Names in Latin letters (A11Y-008, review round 2): the drawing's group is `Ladder of the roles, ranked by degrees
advanced in the sign` (the card's heading, a tagged IAST run, names the instrument; the group's `aria-label` cannot tag
one, so it does not repeat `Kāraka`). The Show how button's name starts with its visible words (WCAG 2.5.3 Label in
Name; review round C): `Show how` at rest, `Next step, Show how 2 of 5` at steps 1 to 4, `Done, Show how 5 of 5: back
to rest` at step 5, in the display's numerals as the visible caption writes them; disabled, `Show how needs a birth
time` or `Show how, withheld: a check failed`.

## 6. Companion link (T-LINK)

The table's rows carry `data-k` and their graha buttons `data-graha`. The link is the app's shared hover (display §9.1:
one hovered graha for the tab): a hover on a ladder row sets its graha, and a table row's hover sets its first graha;
every ladder row and table row of the kāraka the hovered graha holds is marked (`kl-on`, `--bg-hover`; a selected
table row keeps its accent wash). A click or Enter on either selects the graha in both and in the inspector; a hover
selects nothing. A ladder row whose holder is undetermined (§7) takes no part: hovering or selecting the noon holder
anywhere marks no ladder row for that role, and the row's own hover sets nothing; the table's row of that role names no
graha either (§7), so its hover sets nothing and no selection washes it.

## 7. Unknown birth time (R-K, R-U, W16)

Until JA4 ships: no tick, staircase, margin or Rāhu construction is drawn, and no empty plot either (review round C
found a 717 px axis and its heads over nothing, beside `undetermined` 17 times): the axis, the plot's head and the
Margin head are left out, and one note stands where the axis stood, centred on the plot (kept inside the content where
the narrow form's plot is narrower than it), 12 px `--text-3`: `Birth time unknown: no advancement is drawn`
(`UNKNOWN_NOTE`). The card's own note is then empty. A role's holder is decided per item (W14,
`recordMarks`): the Graha column reads `undetermined` where the engine lists `karakas.<role>`, or where it lists
`karakas` alone with no item key (the record judged as a whole); otherwise the row names its holder, which holds all
day. On the e2e's unknown chart (23 Aug 1987, Chennai) the engine lists `karakas` with the keys of AK, AmK, BK, PK, GK,
DK and the kārakāṃśa (and each graha's `karakas.<P>.advancement`), and none for MK or PiK, so those two rows name Me
and Ma. T1-07's text (`where it is listed, each rank
… reads undetermined`) predates the per-item keys and would blank those two rows; its amendment, and §6.3's, to this
per-item rule is requested of the lead under R-E (§12). Every advancement reads
`undetermined` in the Varies mark (an SVG dotted rule 3 px under the baseline, the shared title and spoken words), and
the kārakāṃśa reads `undetermined` where `karakas`, `karakas.karakamsha` or `karakas.AK` is listed. No advancement,
longitude or motion at the noon working instant is printed or spoken by the card.

The advancements' basis (R-U, review round 2). R-U: under an unknown time a quantity with no engine day range reads
`undetermined` with the varies mark until its engine request ships. No advancement has an engine day range until JA2
and JA4, and every graha's advancement moves within a day (the engine lists `karakas.<P>.advancement` for all eight on
both e2e charts), so every advancement reads `undetermined`, whatever the per-item keys say; T1-07 States and §6.3
(`each advancement undetermined`, `no advancement … at the noon working instant in the ladder, the table or the
inspector`) say the same. This overrides W14's per-item marking for the advancements alone, by R-U's rule for a
quantity with no day range: a per-item key would mark a working value, and R-U forbids printing it.

One treatment of a role on both surfaces (review round 2; W16, W17; a lead ruling is requested, §12). The companion
table and the Kārakāṃśa card state a role's holder as the ladder does: where the ladder's Graha column reads
`undetermined` (the role's key, or `karakas` alone), the table's Graha cell reads `undetermined` in the Varies mark
(`span.vy` in the cell, the title `UNDETERMINED_TITLE`: `The birth time is unknown: this changes within the birth day, so
no value is shown.`), with no graha button, no hover link and no selection wash, so nothing in the table names the
noon holder either; where the ladder names a holder (it holds all day), the table names it plain. Review round 2 found
the table naming each listed role's noon holder with the dotted mark (`Sa Saturn`, marked) beside the ladder's
`undetermined`, and the table's own Advanced cells already `undetermined`: two varying facts of one row in two
treatments. R-U decides it the same way: a holder has no engine day range until JA4. The Kārakāṃśa card's Ātmakāraka
reads `undetermined` by the AK's key (or `karakas` alone), and its kārakāṃśa by the ladder's rule (`karakas`,
`karakas.karakamsha` or `karakas.AK`); its D9 chart is the working chart's, drawn as every chart is (its owner's).
The companion's Advanced cells read `undetermined` (a `span.vy` in the cell, the same title); Rāhu's cell title drops
its degree. The table's head keeps U6's W14 marks where the engine judges the kārakas only as a whole (`karakas` with
no item key: the Graha and Advanced heads say the values may change, and why); the head's `varies with birth time` tag
stands wherever a cell reads `undetermined`, titled `The birth time is unknown. Values that read “undetermined” change
within the birth day; the others hold all day.` (the whole-record sentence, `wholeTag`, where the record is judged
whole). T-EQ compares each role's holder on both surfaces (`g:<kāraka>`: the grahas, `undetermined` or `vacant`) as
well as each advancement. This changes U6's unit test of the W14 marks (`test/ui/jaimini.test.ts`; requested with its
exact expectation, §12).

## 8. Tradition manifest (T-TRAD)

Captured from the pre-port build (the merged host, before this package touched `Jaimini.tsx`), on the e2e chart:

```json
{"1280":{"regions":["section: Cara kāraka चरकारक","table: "],"headers":["Kāraka","Graha","Advanced","AKĀtmakāraka","AmKAmātyakāraka","BKBhrātṛkāraka","MKMātṛkāraka","PiKPitṛkāraka","PKPutrakāraka","GKJñātikāraka","DKDārakāraka"],"segment":null,"w":460.5,"visible":true},"1440":{"regions":["section: Cara kāraka चरकारक","table: "],"headers":["Kāraka","Graha","Advanced","AKĀtmakāraka","AmKAmātyakāraka","BKBhrātṛkāraka","MKMātṛkāraka","PiKPitṛkāraka","PKPutrakāraka","GKJñātikāraka","DKDārakāraka"],"segment":null,"w":540.5,"visible":true}}
```

## 9. Host step

This package's changes to the host view's step, `steps/jaimini.mjs`, in full (review round C found them recorded only
in part):

- `titleFaces`: every card title of the view is held to one face; an instrument card's title is the kit's (Inter 600
  13 px, INSTRUMENTS §1.3), so it holds `.inst-t` to 600 and the panels' titles to 500, and reads the kit's Devanagari
  gloss (`.inst-deva`) as it reads the panels' (`.deva-gloss`). The two faces are one finding of the view's cohesion,
  for IK and the lead (§12); the check names both until it is ruled.
- `UNDETERMINED_TITLE` and `UNDETERMINED_MARKED` (copies of vargaView's and jaiminiView's, as the step keeps its other
  titles) and `recordVariesOffences(m, keys, unknown)`: the Cara kāraka and Kārakāṃśa cards under §7's one treatment
  (M3): a role's holder `undetermined` where its key is listed, every advancement `undetermined` under an unknown time,
  the Kārakāṃśa's facts by their keys, no value cell with the working chart's mark, the head tag `UNDETERMINED_MARKED`.
  The generic checks that M3 does not change run for the kāraka records as for every other: a marked cell's and fact's
  rule reaches its whole text, and no fact is marked with the record unlisted (round 2's branch ended in `continue` and
  skipped them). The checks M3 replaces (cells marked by item keys, facts in the `may change` words, `VARIES_MARKED`)
  are not run for them; the ruling on M3 is the lead's (§12).
- `latinDigits`: exempts `BPHS <n>` as before; the exemption round 2 added for the book named in full is withdrawn with
  the rule line's citation form (§3.1).

## 10. Evidence from the prototype

The facts the port relies on, copied here: the review directories they came from are scratch space and are not kept.

- The prototype's closing review of 07 converged in round 2 (its gate exit 0 with the seven gate modes `case=golden`,
  `case=tie`, `case=aktie`, `karaka=sevenMatruPutraSame`, `karaka=sevenNoPitri`, `derive=3`, `u=60`; nothing left
  open). Round 1 had found that after an arrow key in the drawing the first Tab or ⇧Tab did not leave it: the kit's
  `restoreFocus` re-focused the last hit while the focus was on `<body>` mid-move. Its kit requests were to restore only
  a focused hit that a re-draw disconnected (never across a focus move) and a focus-sweep check that one Tab leaves the
  drawing after `↓`. The port keeps its hit targets by key across re-draws (React keeps the node), so a step or
  selection change never disconnects the focused row, and the e2e checks that one Tab after `↓` leaves the drawing.
- What the prototype drew, as its source in the repository shows (`docs/plan/design/prototype/instruments/js/
  07-karaka-ladder.js`, frozen): one row per assignment; a tie's rows at one x with `tie` in Δ; the vacant row
  `vacant · use sthira kāraka` with the IAST run tagged; the margin staircase; Rāhu's circle and dashed construction;
  the axis labelled every 5°; the rule line's tags `scheme 8` and `rath-pvr` (the kārakāṃśa rule id shortened; the
  port names both in words, §3.1), and `· unverified` on a seven-kāraka scheme at every fit level. On Rāhu it printed d to 0.1″ (or finer) so that 30° less
  the printed d, truncated to the second, reads as the printed advancement, and stated in a title that the
  advancement is the engine's floor(30° − d), truncated after the reversal. The port keeps d to the whole second, as
  the table and the inspector print it, and states the same convention (§2).
- The prototype's kārakāṃśa strip (the nine navāṃśas of the AK's sign on the 0–30° ruler, the AK's ninth filled) is not
  ported (review round C asked why): T1-07 specifies the kārakāṃśa as a text row (`AK Sa → D9 Cp`), and the strip's nine
  parts would each need their D9 sign, which the engine does not give (`KarakamshaInfo` is `{candidates, ambiguous,
  ruleId}`; a varga position gives its own part alone), so the renderer would derive eight navāṃśa signs (D24). An
  engine field for the parts would come first (JA, a later package).

## 11. e2e

- `steps/instruments/karaka.mjs` makes four charts of its own (the reference chart, 23 Aug 1987 04:52 Chennai,
  Asia/Kolkata, whose AK is Sa; the same day with the time unknown; Tromsø 1995 for the polar state; the same day at
  06:16:49, the tie chart of §2) and closes on the tab it began on. Cold means a first mount with the tab's request
  cache empty and the prefetcher paused (SCOPE C59). T-PERF's cold mount, in its own call and in the state coverage's,
  is the kit's `coldMount`: the card collapsed (its body unmounts), the cache emptied of what no mounted series reads,
  and the card expanded, a new mount laid out from its first render. The view switch's `cold` is the kit's remount
  helper, `freshTab`: the chart's tab closed and opened again from the palette, on the Overview, so the press of `7`
  mounts the Jaimini view for the first time (review of the S11 wave 3: a switch away and back by `1` and `7` showed
  the mount an Activity kept, which the kit names a re-show and fails, as it did 60 of 60 cold mounts at each width).
- R-R, no partial paint (review round C found one frame of the card at its full height with an empty body on a real
  first mount: the body's width came from a ResizeObserver only, after the first paint): the body's width is read in
  the commit (`useWidth`), and on each new chart's first Jaimini mount the step watches 30 animation frames: none shows
  the open card without its drawing (`paintWatch`).
- The first step reads the rule line's tags against the companion's head (one scheme wording, the kārakāṃśa rule in
  words with no engine id or `§` in its text or title, no Unverified under eight, each space at a tag's run boundary
  drawn at 1.5 px or more, a regression check of IK's one inline element per tag, §3.1), and the rule as a screen
  reader hears it, `Rule · Rank by degrees advanced in sign · Rāhu counted 30 degrees less d · Ketu excluded · BPHS
  32.3–8` (§3.1). At each of its four width and
  theme states it reads one table with its companion (review 1 of Port-C): the ladder's Kāraka texts start within
  0.5 px of the table's first column (`companionRails`), and the ladder's graha name and abbreviation have the table's
  `.gname` and `.gab` inks. It reads the kārakāṃśa by T-EQ (`readKarakamsha`): the ladder's row names each
  candidate's sign (`data-col="kk"`, and the sign's name after it with one candidate) as the Kārakāṃśa card's
  candidates do, and both as the engine's `karakamsha.candidates[].d9Sign` (review 1: only `undetermined` was compared,
  under the unknown time). The rule line's source is read in every shot state (`ruleKeepsSource`: the card at its four
  states, Show how step 5, each seven-kāraka scheme at 1440 and 1280, after the Settings round trips, the tie at 1440
  and 1280, the unknown time at 1440 and 1280): the visible rule (`.inst-rl-what [aria-hidden]`) ends with `BPHS
  32.3–8` (§3.1: kept in every state since IK's `whatShort · source` rung), and a drop fails, its message saying
  whether the line's room would have held `Rule · Rank by degrees advanced in sign · BPHS 32.3–8` (within 1 px, for the
  kit's fit, which measures in its SVG probe: the kit's stale rung) or not (review 1 found the e2e passing 770 of 770
  with the source dropped and 206 to 247 px free). The room is the lib's `ruleRoom` reading of the line, its `spare`:
  the room the line gives `Rule · <what>` as the kit's fit reads it (`roomOf`: the rule line's content width less its
  other items, their margins and the gaps between them), less the drawn rule's box; the one reader host steps use
  (IK.md §14; review b2r2 of the S11 green-up: the step kept its own copy of that arithmetic, and measured the drawn
  rule by a text range where the lib reads its box). It is never read from the `.inst-rl-what` box, which the kit sets
  to its words' width (`flex: 0 1 auto`), so that box has no free space (review b2 of the S11 green-up: every state then
  read `0 px to spare`, and a drop with room would have passed as one for want of it); the default state at 1440 must
  read room to spare, so the measure cannot fall back to a constant unseen. The
  scheme step
  reads, under each seven-kāraka scheme, the Unverified tag and the
  companion's shared badge with one title, which says why in words (no settings id, no `§`), runs the developer-string
  audit, reads the PiK row's `vacant: not in this scheme` and its `—`, and shoots the card at 1440 and 1280; at
  1280 × 800 at 175 % and 200 % zoom it reads the rule line's Badge (SCOPE C144): at 175 % after its scheme tag, at
  200 % moved to the title with it, none drawn, the title and the heard words the tag with its title and then the
  Badge's title in its brackets (SCOPE C154); the
  unknown-time step reads the day ladder (below; §13.6) and that the disabled Show how is the app's disabled small
  button named `Show how needs a birth time`. §7's reading before JA4 lands (`undetermined` rows, no axis, no check)
  is held by the unit tests, since in the e2e the series land. T-EQ compares each role's holder on both sides
  (`g:<kāraka>`: the grahas, the holders in turn, `undetermined` or `vacant`) and keys the advancement of a role with
  no single holder by its kāraka alone on both sides. The same step reads the Rāśi dṛṣṭi and Kārakāṃśa charts' Lagna
  lines (their centre captions): under the unknown time they name no degree (§12, S13, the
  ChartView owner: this check fails until that request ships).
- The JA layers (phase 2A-4, §13). Every step reads the ladder once its series have landed (`toJaimini` waits until the
  card holds no `[data-pending]` area). On the reference chart and under each seven-kāraka scheme (`knownLayers`) the
  step asks the engine for JA1 over ± 2 h and JA2 over ± U, as the ladder does, and reads: the Changes column's
  diamonds back to JA1's `jdUt` from the drawn geometry (T-TIME, within 0.01 px of the `kl-t` frame; every event
  drawn, nothing else), the Margin cells flagged exactly where an event lies within (−U, U] (`knownLayers`: the set
  of flagged rows and each cell's word, `may swap`, `may tie` or `may change`, worked out from JA1 as §13.3 words it,
  compared with the drawn cells; review 3 of the JA layers: the check compared only whether any cell was flagged with
  whether any event lay within ±U, so a wrong row would pass), the card's note naming the
  nearest change, the ±U zone as registered and drawn exactly where it is 3 px or wider (1e-6 px tolerance: at the
  default U it is 3 px and drawn; review 1 of the JA layers found the old check comparing the zone with itself in that
  band), the Changes axis reading `−2 h`, `+2 h` and `birth`; each ±U interval's caps back to JA2's ends on the `kl` ruler (T-ANG,
  0.01°), drawn exactly where the interval is 2.5 px or wider and the end is the range's own (none at the sign's edge
  of a range that wraps, §13.4); and the Other schemes cells as JA3's alternates. On the
  unknown-time chart it asks JA4 and reads: each role's holders in turn (`data-holders`), its `all day` or `N changes`,
  its Advanced range (truncated to the minute) and its drawn extent (0.01°: its washes and caps, or a narrow range's
  bracket and caps, §13.6); each change's diamond back to its run's start on the `kl-day` frame (T-TIME, 0.01 px), the frame spanning the day's window; the `Held` and `Changes` heads,
  the axes, and no visible text writing U+2192; T-EQ with the table (holders keyed by `data-holders` on both sides);
  the Kārakāṃśa card's day's Ātmakāraka and signs against the ladder's and JA4's; the rows held all day selectable and
  the others naming no graha, a click, `Enter` and `Space` on one of them each read on its own (the inspector, the
  target's `aria-pressed`, the companion's selected rows, the view's pressed controls, all unchanged, and the keys on
  the target; review b2 of the S11 green-up: one reading after all three let two selections cancel); the rule line's
  one check; the card's note (`MK and PiK hold all day; the others change
  hands`). It shoots the card, the table, and the Kārakāṃśa card on its own at 1440 light and 1280 dark, and at each
  reads the Kārakāṃśa card's day (§13.6; review b2r2 of the S11 green-up): the dotted underline on its mark, each graha
  code drawing its own, each sign an inline box that carries it, and its `D9` and ` · ` atomic boxes (`inline-block`,
  their spaces kept) with none of their own; `steps/jaimini.mjs`'s check that a marked fact's rule reaches its whole
  text leaves those boxes out. On every
  time line (`changeMarks`) it reads the target under each change mark's centre (`elementFromPoint`, the card
  scrolled into view): a change target whose title tells each of the mark's events, and no two change targets
  overlapping (§13.3). It runs Copy as text against the spoken list (`copyEqualsSpoken`) under the unknown time, at
  rest under labels=hi and the polar and reduced states (`stateCoverage`), and on the tie chart at both precisions.
  The cold view switch on the reference chart names JA1 (200 ms) and JA2 (350 ms) as its exceptions, and a second one
  on the unknown-time chart names JA4 (200 ms; INSTRUMENTS-PORT §6.3 Performance, IR-JA; review 3 of the JA layers:
  `LANDS_MS[DAY]` was declared and never used). Each switch's busy half loads engine host B with four trial charts of
  the reference chart (`busyHostB: () => hostBLoad(ctx, REF)`), which the kit sends itself and holds in flight at each
  key press (IK.md §16; review b2r2 of the S11 green-up: the step fired its own requests, which the validator refused,
  `a trial chart needs sensitivity: false`, and gave the kit none, so host B was idle at every press). Both switches load
  the reference chart: a trial chart needs a known birth time (`src/main/validate/engine.ts`), so the unknown-time
  chart gives none. Each run is cold by C59 (above: `freshTab`, then the kit's `viewSwitch` pauses the prefetcher and
  empties the cache before the press), so JA1, JA2 and JA4 are asked after the press and their figures are measured
  as acceptance tests (R-H): the kit fails a warm run, a series pending at the paint that is not a named exception,
  one that lands later than its figure from the view's first request, a layout shift or a moved element as it lands,
  and a named exception pending in no run of the 20, which it runs again with that series held until the paint. There
  is no waiver (C59; review b2r2 of the S11 green-up: a printed waiver stood in for the check, and the step's own
  first-frame probe, which read what each run's first painted frame had pending while the kit could not, went with
  the kit's cold start). `steps/jaimini.mjs` reads the two kāraka
  cards on its own unknown-time chart against JA4 (`recordVariesOffences` with the day: marked values titled
  `KARAKA_DAY_TITLE`, both tags `KARAKA_DAY_MARKED`, no whole-record head mark once the day has landed).
- The tie step (review round 2) makes the tie chart (06:16:49 IST: Ra 70494.599″, Mo 70494.030″, both `19°34′54″`,
  0.57″ apart): under the default tie precision AmK Ra and BK Mo are ranked. JA1 has Mo pass Ra at +1 s, within the
  assumed ±5 min, so the AmK row's margin reads `may swap` (§13.3), titled with the event, the figure `under 1″` and that
  figure's own title (the same to the whole second), its row named `…, margin to the next under 1 second, the same to
  the whole second, may swap within …`, with no `tie`, no vacant row and no `0°00′`, and T-EQ holds. Under `Whole seconds of arc` (Settings `Kāraka
  tie precision`, restored to `Full precision` after) it reads the engine's AmK tie (Mo and Ra), the `tie` title naming
  them in codes (`Mo and Ra have the same advancement, 19°34′54″: both are AmK; BK has no graha (BPHS 32.13–17).`), the vacant BK
  row's words ending 4 px or more before the plot, T-EQ with the table, and the kit's audit at 1440 (light) and 1280
  (dark), each shot. There the tie straddles the birth (JA1: it starts 60 ms before and ends 1.957 s after), and the
  step reads (review 1 of the JA layers) the note naming the roles JA1's events within ±U move (`AmK and BK may change
  within the assumed ±5 min · nearest change …`), Ra's margin `may change` titled `… Mo and Ra tie under 1 s before the
  birth.`, and the one dotted step ending on Ra's lower rule (0.5 px). The view's four states (1440 and 1280, light and
  dark) each read Rāhu's d beside his circle; the magnifier at full precision is shot at 1440 light, 1280 light and
  1440 dark (review 1 of the JA layers: at 1440 light only), to the second or, titled with its full figure, to the
  minute, and in each of the three (review b2r2 of the S11 green-up: at 1280 and in the dark theme only the audit was
  read, so a build that dropped the inset there passed) one inset is drawn and counted, zoomed past ×1000 with its two
  ticks 35.2 to 88 px apart, and its gap figure reads `under 1″`, titled `Ra and Mo are under 1″ apart at the birth. …`,
  counted once, with a chevron at each band end past the window, as many as the scene counts (§13.4); and the
  Show how walk reads no Other schemes head in steps 1–4 and each head over its cells at rest. A Settings change waits until the saved settings hold the new value (`getSettings`, polled from
  the test), not a fixed pause: the step reads the engine under the saved settings, and in review 1 of Port-C a 200 ms
  pause under load let it read the old precision (`AmK held by Ra`) while the card, a moment later, drew the tie.
  Playwright's `waitForFunction` cannot be that wait: it takes an async predicate's promise as truthy and returns at
  once (its injected `next()` fulfils on `if (success)`), so the poll runs in the test. The failure message carries
  the engine's AmK and BK advancements in arcseconds, the tie precision it read and the saved input.
- The Show how walk also holds the cursor to its graha (§4): ↓ to `r1`, then `D` six times lands on that row's graha's
  target at steps 1, 3 and 4 (`g:<p>`), on the run that holds its sign at step 2 (its name lists the graha), and on
  `r1` at step 5 and back at rest, and at each step it reads the REVEAL (`revealed()`): the graha lit here and in the
  companion on an `r` or `g` target, nothing on a run (review S11-lane r1: past the fold the focused row held its ring
  unlit). Each key step reads the button's words and name (`Next step`, `Done`), and steps 1
  to 5 read the kārakāṃśa row and the rule line's checks (none at 1 to 4, both at 5) and step 2's `Rāśi` head (no head
  reads `Sign`). The row walk reads each move's REVEAL (the companion's `tr.kl-on` and the ladder's wash), cleared when
  Tab or `⇧Tab` leaves the drawing. T-LINK presses every key the shortcuts sheet lists for the rows (review S11-lane
  r1: `Space` was never pressed, and no selection was cleared by a key): `Space` on `r0` selects its graha (the row's
  `aria-pressed`, the companion's selected row, the inspector naming it) and `Space` again clears all three; `Enter`
  likewise; `esc` at rest with a graha selected reaches the shell, which clears it, and Show how stays at rest; `←` and
  `→` leave the cursor where it is (§5). A change target passes the pointer to the row under it (§13.3): the pointer
  on a Changes mark's centre, on the rule between two rows, lights the upper row's graha, and a click there selects
  that graha.
- T-A11Y's record for IQ's VoiceOver pass (INSTRUMENTS-PORT §4.12): the card's accessibility tree (`axTree`) is logged
  at rest on the reference chart and on the unknown-time chart (review b2r2 of the S11 green-up: the run record had
  none).
- Increase Contrast (T-A11Y; review round C): the kit's whole audit under the OS's `prefers-contrast: more` at rest and
  at step 2, and the scene's audit under the High contrast light (1440) and dark (1280) themes at both, each shot. At
  rest under each of the three it reads the margin staircase's stroke against the row rules' (`staircaseHolds`): the
  two differ, and the staircase's contrast with the card's surface is the greater (§2; review 1 of Port-C).
- State coverage declares two modes, at rest and Show how step 2 (the fold, the step with the most targets), under
  the kit's five covered states (T-STATE, ruling I7): a second chart (test/fixtures/instrument-states.json
  `secondChart`, Delhi 2000, saved through the API as `E2E Karaka second chart` and opened afresh on the Jaimini view
  through the app's open hook, so the active chart stands at the fixture's instant and place, as the kit reads the
  state), Devanagari labels, the unknown time, the polar place and reduced motion; it names its companion, the Cara
  kāraka table, and holds each mode in each state to T-EQ with it: at rest the ranks (`teq`), at the fold, which ranks
  nothing, each graha's degree in its sign read back from its tick on the `kl` ruler against the table's advancement
  within T-ANG's 0.01° (Rāhu's at 30° less his), each graha the table names drawn once and no other (`foldEq`; under
  the unknown time Show how stays at rest, so the ranks). Review 1 of the S11 wave 4 found the state coverage failing
  closed under the kit's new T-STATE: four states declared, no companion, no T-EQ. Rest and
  the five steps are each audited at the default state as well (review b2 of the S11 green-up: step 5 was not). At
  rest and at each step there, in both modes of every state (Devanagari labels among them), on the tie at 1440 and
  1280 and under the unknown time (`groupAndNodes`), the step reads the drawing as the card's one element of role
  `group` named exactly `Ladder of the roles, ranked by degrees advanced in the sign` (§5, as the accessibility tree
  computes it), and its node count at 400 or fewer; T-PERF and the state coverage's perf pass that budget too
  (review b2: they held the kit's default of 2500, and nothing read the group's name). Under the unknown time the second mode checks that Show how is
  disabled and the ladder stays at rest. Its noon scan reads T1-07's scope (the card, the table and the inspector) and
  the view's two charts in their panels, with the inspector at a focus (the kit's T-STATE `focus`, IK.md §9; review 2
  of the S11 wave 4: the step gave none, so the kit failed it and the scan read the inspector's empty panel, where a
  selected graha's noon longitude would stand unscanned): before each noon pass, Latin and Devanagari numerals, `Enter`
  on the drawing's first row whose graha holds its role all day selects that graha (on the unknown-time chart, MK's
  Me), unless the row is pressed already, as `Enter` would let it go; a role that changes hands names no graha and
  selects nothing (§13.6). Under the unknown time Show how stays at rest in both modes, so the rows are the ranks and
  no `esc` is pressed (at a Show how step it leaves the step). The kit then requires the inspector to show the graha's
  focus with its rows, and scans them. Leaving the state lets the graha go, so each mode's scan selects it anew. The
  two charts' panels are the Kārakāṃśa card with its D9 chart (§13.6) and the Rāśi dṛṣṭi panel with its D1 chart. Under an unknown time the D1 chart speaks each graha that moves 1′ or more over the
  day by its day path (`from … to … over the birth day`) and the Ascendant with no degree, and its drawn degrees stay
  `.vy` (U2 §2); the D9 chart keeps its varga degrees, words and marks (U2 §5 deviation 23), which are not D1
  longitudes, the values the scan holds (review of the S11 wave 3, the shell's request: the D1 chart had been left out
  because its tokens once spoke the working instant's degree, `Su … 5 degrees 55 minutes`, which U2 §2 no longer
  does). A scope that finds nothing scans nothing, so the unknown-time state first checks that each scope finds one
  drawn element and each chart panel its chart's labels (`svg g.lbl[data-point]`; review of the S11 wave 3). The
  unknown-time step reads both charts' Lagna lines too (above).
- SCOPE C21 and C64 (§2, §13.4; reviews 1 and 2 of the S11 wave 3): on 11 June 1990 04:52 IST, at 1280 and 1440,
  both of Rāhu's construction labels stand (beyond his circle and his tick) and nothing is named; on 30 June 1990
  04:52 IST, where the Mo–Ra inset over his row takes the room of `30° − d` at 1440 and of d at 1280, the label not
  drawn is named in the note's full words, the note shows the words or a shorter rung down to `+N` and is never cut,
  the spoken list's last line is the same item spoken (no ° ′ ″, × or −), `30° − d` drawn alone starts its title with
  d to the second (read from the circle's title), Copy as text is the spoken list, and the drawing's audit is clean;
  on 13 February 1990 04:52 IST the magnifier of Ra and Me stands at 1440 and at 1280 in his span beside his tick,
  both of his labels drawn, `30° − d` beyond his tick (its rendered end 3 px from the tick's stroke, within 1 px), and
  nothing is named (the unit test holds the least width, where the note names it).
- Varies per fact (§13.6): on 1 March 1986 (Chennai, time unknown) the Kārakāṃśa card marks Venus's two D9 signs
  alone, and on 3 January 1986 (Jupiter AK all day in D9 Le) nothing, its head untagged; each mark says `varies` once,
  last, and draws a glyph; the head's title is `KARAKAMSHA_DAY_MARKED` with `D9_CHART_MARKED` where the card's D9
  chart marks a value; the ladder's rows and the table agree (T-EQ).
- `steps/instruments/karaka.motion.mjs` runs under Playwright's clock: a frame strip (0, 25, 50, 75 and 100 % of
  `--dur-explain`) for each Show how step forward, back (`⇧D`) and `esc`, and for each scheme change (`--dur-shift`),
  each last frame compared with a cold render in DOM and pixels; and a strip that selects the AK's graha on the Cara
  kāraka table (its button focused, `Enter`, the focus let go) at half the DERIVE from rest to step 1 (`select-mid`), so
  the tween is planned again mid-way (§4): its frame at p = 1 is held to the cold render, which draws the selection's
  wash (review 1 of the S11 wave 4: no strip changed the selection or the hover mid-tween, so the re-plan the unit test
  decides was never drawn). The cold render is a new mount (`coldMount`: Collapse,
  the cache emptied, Expand; the Show how step and the scheme are the tab's, so it draws the state the strip ends in),
  run on the clock until audited with no layer pending, and held to be a mount (`firstPaintSeq` newer than the last
  frame's, `firstPaintFrom` `mount`): review 1 of the S11 wave 3 found the cold render a view switch away and back,
  which only shows the same mount again in its `<Activity>`, so a defect the commit left would be held to itself. The
  keys go to the Show how button, which then lets
  the focus go (its ring stands 2 px into the card's body, and the cold render has no focus), and the pointer is
  parked at the window's corner before each strip, so no hover stands in one capture and not the next. Under reduced
  motion the motion layer stays empty and the step is drawn at once.

### 11.1 Performance (T-PERF, R-F)

The ladder is a birth snapshot with no time scrub, so T-PERF's key steps are its row keys: 120 presses of `↓` with the
drawing focused (the rows wrap), each moving the roving focus and the shared hover, which redraw the state layer and
the companion's linked row, held to T-PERF's scrub budget (p95 ≤ 8 ms; review S11-lane r1: the step passed no scrub
key and §11.1 waived the budget on this package's own authority, while review round C's probe put the keyed redraw at
7.6 ms). T-PERF also holds first paint (the p95 of 20 cold mounts, `coldMount`, above, each then `settled`: the entry's node
count is written when its audits run and T-PERF reads it after the last mount, so a state's run with no scrub or MORPH
after it read the unaudited entry's 0 nodes; review of the S11 wave 3), MORPH (Show how's DERIVE, `D` then `⇧D`) and the node
count (≤ 400, INSTRUMENTS-PORT §6.3, passed as `nodes` to T-PERF and the state coverage, and read at every step and
state above). A figure read while other work loads the machine is reported as read;
no budget changes for it.

## 12. Requests (files this package does not own)

- S1, `src/renderer/src/components/Inspector.tsx` (landed by review round C: the state coverage's noon scan of the
  instrument, companion, inspector, spoken list and Copy as text passes): under an unknown birth time
  the inspector prints noon values, which R-K forbids in the instrument, its companion and the inspector (T1-07
  States; INSTRUMENTS-PORT §6.3 States). On the step's unknown-time chart (23 Aug 1987, Chennai, time unknown) with
  nothing selected: the Birth block's Lagna `Sc 2°44′` under `time unknown` (the noon Lagna, 23 Aug 1987 12:00 IST;
  review round C: round 2 quoted `Ge 3°16′`, the 1980 chart's noon Lagna) and its Lagna lord `Ma … Le 6°35′` (Mars, the
  lord of Sc, at noon), and Special points' Indu Lagna `Le 22°25′`. Under `unknownTime`, print each as its day range where the engine gives
  one, else `undetermined` in the Varies mark (R-U, W16). The ladder's `noonScopes` (the card, the table, the
  inspector) stay as they are; its state coverage fails on these alone, the card and the table carrying none.
- IK, `src/renderer/src/instruments/kit/format.ts` (`noonScan`): the scan reads only the grahas' arcs
  (`Object.keys(unknownTime.arcs)`), so the noon Lagna, the most time-sensitive value, and the special lagnas that
  follow it are never scanned; a state coverage that names the inspector passes its noon Lagna unflagged. Extend the
  scan to the noon Lagna (and the lagnas derived from it) in every printed and spoken form.
- IK, `test/e2e/lib/instruments.mjs` (`frameStrip`; blocking again, review 1 of Port-C): `lastPx` and `coldPx` are each
  one capture, and the same unchanged drawing is not always rasterised to the same pixels. In review 1 of Port-C the
  motion step failed 2 of 216 (`S11-lane-rev1-r1m`): Show how steps 2 and 3 ended on DOMs equal to the cold render's,
  and their pixels differed only on the anti-aliased columns of the 2 px ticks (68 and 83 pixels, max channel
  difference 17, every one on a tick's edge column; row 185 at x 1472 read 136,138,143 last and 135,137,142 cold),
  where the same step passed 28 of 28 in the owner's run before. Make the comparison deterministic without loosening
  it: force a full re-raster before both captures (a layer toggled, or two animation frames after a layout flush), or
  compare the last frame with a second cold capture taken the same way; no tolerance is raised. In review round 1 two strips
  that have no motion at all failed on pixels with their DOM equal to the cold render's: `derive-rest` (the step-5
  drawing is the rest drawing, and D from step 5 goes to rest at once) and `reduced-derive-1` (reduced motion, 0
  motion nodes). In the second, the 75 % and 100 % captures of the one unchanged step-1 drawing differed in 679 pixels
  (max channel difference 21) across the plot, while the captures at 0, 25, 50 and 75 % were byte-identical; in the
  first, the step-5 and rest captures of the same drawing differed in 104 pixels (max 43) at the 2 px ticks. The 1-minute
  load was about 35 to 50. The cause is the re-rasterisation of static content (anti-aliasing at the 2 px ticks on
  fractional x), not the motion layer, which is empty in both. Take `lastPx` and `coldPx` each once two consecutive
  captures agree, so the settled pictures are compared; this loosens nothing. Review round C found a cause in the
  ladder that fits this evidence (a row focused between two captures of an unchanged drawing): the Show how focus
  restore, fixed (§5; below, the `frameStrip` hardening item). With it fixed the motion step passed whole, its
  fourteen strips included (28 of 28 DOM and pixel comparisons).
- IK, `test/e2e/lib/instruments.mjs` (`idle`, `settledShot`; review 1 of the JA layers): T-IDLE's two captures of the
  card 500 ms apart differed once with no DOM change and no frame (`S11-JA-rev1-r1`: 2151 pixels by up to 18, on tick
  and axis-label anti-aliasing at x ≈ 1003 and 1453 and rows 638–647), after the copy and focus steps; it passed in
  `S11-JA-rev0-r1` and the eight S11 runs before. The same re-rasterisation of unchanged content as `frameStrip`'s
  above. Find what re-rasters a still card (a layer promoted by the focus ring or the copy toast and dropped between
  the captures) and settle it before the first capture; no tolerance is raised.
- IK, `test/e2e/lib/instruments.mjs` (`frameStrip`'s doc, line 1043; review 1 of the S11 wave 3): `cold()` "remounts
  at the final state (e.g. a view switch away and back)": a view switch only shows the same mount again in its
  `<Activity>` (T-PERF names it so), so the example leads a step to hold its last frame to itself. Drop "e.g. a view
  switch away and back", or name `coldMount` as the example. The ladder's motion step now passes `coldMount` (§11).
- IK, `src/renderer/src/instruments/ui/RuleLine.tsx`, landed: (1) the Unverified tag is the shared Badge
  (`.inst-rl-badge`, which the e2e reads as `shared`); (2) each tag's words are one inline element inside its chip, so
  a space at an IAST run's edge is kept (`8 kārakas`). The ladder's no-break spaces (`tagWords`) are gone (§3.1).
- IK, `src/renderer/src/instruments/ui/RuleLine.tsx` (the fit; review 1 of Port-C, major), landed: the fit now starts
  from the full line again when the line is shown or attached again and when the observer reports a width or a room
  other than the kept rung's, and measures nothing while the line is not rendered (RuleLine's header). The request
  read: the line keeps a rung that was measured for another layout. In `S11-lane-rev0-r1` the tie at 1440 (110) read `Rule · Rank by degrees advanced in
  sign · Rāhu counted 30° − d · Ketu excluded` with no source and 247 CSS px free before the first tag, and the
  sevenNoPitri card at 1440 (108) dropped it with 206 px free; the same states kept it in other runs (109 here, 108 and
  109 in `rev2`), and both followed a Settings round trip (the workspace hidden, then shown). The fit steps only down,
  and the rung is kept by a basis (the line's width from its ResizeObserver, the fonts, the rung list, the tags, the
  checks) that does not change when the layout under it does: shown again at the same width, the observer reports no
  change and the rung measured while the line was hidden or narrower stands. Start the fit again from rung 0 whenever
  the line is shown or re-attached and whenever the tags or checks change while it is hidden; never keep a rung
  measured while `getClientRects().length === 0` or the line is disconnected; re-check the kept rung on each observer
  callback, even with the width unchanged. The ladder's e2e fails such a drop (`ruleKeepsSource`, §11). In
  `S11-lane-fix1-r4`, with the Settings changes waited on until saved, every 1440 state reached by a Settings round trip
  dropped it (sevenNoPitri 197.8 px free, sevenMatruPutraSame 195.1, back under eight 239, the tie 239), while every
  state reached without one, and each at 1280, kept it or fitted it to the rung the width allows.
- IK, `src/renderer/src/instruments/ui/InstrumentCard.tsx`, landed: (1) the title's words are one inline element, so
  the ladder's title is `Kāraka Ladder` with an ordinary space (its no-break space is gone; it had leaked into the
  collapse button's name and the Copy as text name); (2) the spoken list renders each line through `Txt`, so the ladder
  speaks the card's words (§5); the hit targets' `aria-label`s stay Latin-only (A11Y-008).
- IK, `src/renderer/src/instruments/kit/measure.ts`, landed (`wordGap`): `kitMeasure(' ')` is 0 (an SVG text of a lone
  space has no advance). The ladder keeps its fixed 4 px word gap (an 11 px Inter space is 3.1 px), on which its name
  rail and its kārakāṃśa row are set.
- IK, `src/renderer/src/instruments/kit/ruler.ts`: an option for the label step (5° here, 10° in the kit), so the ladder
  can use the kit's ruler rather than its own axis.
- S2, `src/renderer/src/shell/keymap.ts`, landed: the shortcuts sheet lists the ladder's keys in its own group (`Kāraka
  Ladder`: the rows, the ends, select, Show how's `D` and `⇧D`, and `esc` while Show how is open).
- U6 (or INT as lead), `test/ui/jaimini.test.ts` (`W14 … per-item keys`; landed by review round C, 41 of 41 pass;
  §7, R-U):
  under the unknown time the Cara kāraka table shows no working-chart value: the AK row's holder (its role's key) and
  every advancement read `undetermined` (`<span class="vy" title="${UNDETERMINED_TITLE}">undetermined</span>`), so no
  value cell carries the working-chart mark, and the Kārakāṃśa card's two facts read `undetermined` too. Import
  `UNDETERMINED_MARKED` (`model/jaiminiView`) and `UNDETERMINED_TITLE` (`model/vargaView`), and replace the
  Kārakas and Kārakāṃśa expectations of that test with:

  ```ts
  const k = marks(h, 'jm-k')
  expect([k.heads, k.cells, k.facts]).toEqual([[], 0, 0])
  expect(k.tag).toBe(UNDETERMINED_MARKED)
  const und = new RegExp(`<span class="vy" title="${UNDETERMINED_TITLE}">undetermined</span>`, 'g')
  const kRows = section(h, 'jm-k').split('<tr').filter((r) => r.includes('<th scope="row"'))
  expect(kRows.map((r) => (r.match(und) ?? []).length)).toEqual([2, 1, 1, 1, 1, 1, 1, 1])
  expect(kRows.map((r) => /data-graha="([^"]+)"/.exec(r)?.[1] ?? null)).toEqual([null, ...karakaRows(base.karakas).slice(1).map((r) => r.planets.join(' ') || null)])
  expect(section(h, 'jm-k')).not.toContain(`title="${VARIES_TITLE}"`)
  expect(section(h, 'jm-k')).not.toContain(VARIES_SR)
  const kk = marks(h, 'jm-kk')
  expect([kk.heads, kk.cells, kk.facts]).toEqual([[], 0, 2])
  expect(kk.tag).toBe(UNDETERMINED_MARKED)
  expect((section(h, 'jm-kk').match(und) ?? []).length).toBe(2)
  expect(section(h, 'jm-kk')).not.toContain('may change')
  ```

  The whole test file passes with this change (41 of 41, run on a copy). The record-only test above it passes as it
  stands (`[0, 0]` cells and facts on the table, two facts on the Kārakāṃśa card).
- S13 (or the ChartView owner), `src/renderer/src/model/labels.ts` `centreLagna` and `components/ChartView.tsx`
  (`centre`; landed by review round C: the step reads `Lagna Cn | Lagna Sc`): under an unknown birth time the centre caption prints the working instant's Lagna degree on every chart:
  on the step's unknown-time chart the Rāśi dṛṣṭi (D1) chart's `Lagna Sc 2°44′` and the Kārakāṃśa (D9) chart's `Lagna
  Cn 24°39′`, the noon ascendant's (review round C: round 2 quoted `Cn 19°24′`, the 04:52 known-time Lagna), which R-K
  forbids. Under `unknownTime` print the Lagna's sign alone (`Lagna Cn`, in the Varies mark where `lagnaVaries`), its
  degree only as the engine's day range when one ships. This package's unknown-time e2e step reads the two charts' Lagna
  lines and fails until then (§11).
- Lead (R-E, R-H), `docs/plan/INSTRUMENTS.md` T1-07 and `docs/plan/INSTRUMENTS-PORT.md` §6.3:
  (1) Placement and Companion / Tradition: `A full-width instrument card directly under the Jaimini view's first row,
  below the Cara kāraka table, which keeps its width and content; the ladder repeats the table's Kāraka, Graha and
  Advanced columns (T-EQ holds them equal) so it reads alone. Plot P = W − 340: 721 at 1440 (24.0 px/°), 561 at 1280
  (18.7 px/°).` in place of `the table and the ladder share rows`, `P = 726 … 566` and §6.3's `the instrument lives
  inside the Cara kāraka table`; the unit test's `P = 726 and 566` reads `at the app's two body widths`.
  (2) States, until JA4 ships, and §6.3 States and Unit tests: `a role reads undetermined where the engine lists
  karakas.<role>, or karakas alone with no item key; otherwise its holder is named` in place of `where it is listed,
  each rank and the kārakāṃśa read undetermined` (the kārakāṃśa: where `karakas`, `karakas.karakamsha` or
  `karakas.AK` is listed).
  (3) A vacant kāraka: add `the narrow form writes vacant alone, its row name saying the rest`; Rule line: the scheme
  tag in the companion's wording (`8 kārakas`, `7 kārakas, no PiK`, `7 kārakas, MK/PK`), not the engine's identifier,
  and `[Unverified]` under a seven-kāraka scheme (W6), its title the reason in words; the kārakāṃśa rule in words
  (`[kārakāṃśa: Narasimha Rao]`) in place of `[<karakamsha.ruleId>]`, which prints an engine id (plan-redesign §3.1).
  (4) Rule line source: `BPHS 32.3–8` (the published rule: degrees, then minutes, then seconds; Rāhu counted from 30°;
  the view's citation form) in place of `jaimini-misc §6.1`, the app's own spec section, which no reader can open
  (§3.1).
  (5) Tests, T-COUNT: `rows = the table's rows` (one per tie holder, and the vacant role: the PiK row under
  `sevenNoPitri`, the role after a tie) in place of `rows = assignments`, which differs from the table under
  `sevenNoPitri` (seven assignments, eight rows) and after a tie (§2).
  (6) Geometry: the margin column's head `Margin` in place of `Δ`, and its cells the margin alone (`1°16′`, not
  `Δ 1°16′`): the bundled faces have no U+0394, so `Δ` would draw in a fallback face; a margin under 1′ to the second,
  under 1″ `under 1″`, never `0°00′` (§2).
  (7) States, the companion (W16, W17; review round 2): `the table's Graha cell and the Kārakāṃśa card state a role as
  the ladder does: undetermined where the ladder's Graha column is, each advancement undetermined` (one treatment of a
  role on every surface, §7), and T-EQ `row order, each role's holders and advancement text = table`.
  (8) INSTRUMENTS-PORT §6.3 Unit tests, the golden instant (IR-JA §11 Q16, §13 item 6; JA1-D-02): `Golden: JD
  2416075.28631 shows the near-tie as the engine flags it: no tie mark at t₀ (Moon 66″ behind Rāhu), and the AK swap
  diamond at +115 841 ms` in place of `shows the tie exactly as flagged`. The ladder's unit test holds the t₀ half (no
  tie, AK Ra, AmK Mo 66″ behind, the margin `0°01′`); the diamond is JA1's.
  (9) Placement at 1280 × 800 (I1; review round C): at that height the GK and DK rows, the kārakāṃśa row, the axis and
  the rule line stand under the time bar, so the companion and the whole instrument are not in the viewport together,
  as INSTRUMENTS-PORT promises at both window sizes. A ruling is asked: a compact row pitch at the 800 px height, the
  ladder beside the table, or an accepted scroll; and IK to require T-TRAD's `inView` to hold the whole drawing above
  the time bar rather than any intersection.
- IK, `src/renderer/src/components/ui` `Txt` (or the rule line's `what`), landed (`ui/ScriptTxt.tsx`, the rule line's
  `what`): a Devanagari run is tagged `sa-Deva` as an IAST run is tagged `sa-Latn`, so the ladder's `ruleWhat` builds
  `Rāhu counted 30° − d · Ketu excluded` from `labels.name('Ra')` and `labels.name('Ke')` (review round C; §3.1).
- IK, `src/renderer/src/instruments/ui/RuleLine.tsx` (`ruleLadder`), landed (`kit/rule.ts` `ruleLadder`, its second
  rung; review b2 of the S11 green-up read `Rule · Rank by degrees advanced in sign · BPHS 32.3–8` under both
  seven-kāraka schemes at 1280, §3.1). The request read: a rung `whatShort · source` before the rung that
  leaves the source to the title, so a line that must shorten drops the elaboration of `what` before the tradition's
  citation (I1). The ladder's citation form fits at 1280 and 1440 under the eight-kāraka scheme and at 1440 under every
  scheme; under a seven-kāraka scheme at 1280 the Unverified tag takes the room and the source goes to the title (§3.1;
  review 1 of Port-C measured the tags and checks at 540 px, leaving about 350 of the 382.5 the line needs with the
  source). The rung would keep `BPHS 32.3–8` there and drop `Rāhu and Ketu excluded` to the title. (Review round C
  read the source dropped at 1440 too; review 1 of Port-C found that drop to be the stale rung above, with room to
  spare.)
- IK, `src/renderer/src/instruments/kit/scene.ts` (the SVG writer): a 1 px stroke at a whole-number coordinate renders
  as a 2-device-pixel smear at half tone at DPR 1 (review round C, 08-probe-dpr1: the row rules, the axis and the
  staircase), beside CSS borders that stay crisp. Offset odd-width horizontal and vertical strokes by 0.5 px, or set
  `shape-rendering: crispEdges` on rule, axis and staircase classes, for every instrument.
- IK, `src/renderer/src/instruments/ui/InstrumentCard.tsx` and `instruments.css` (I1 Collapse): a full-width card
  collapses to a 48 px vertical rail, leaving its whole row empty beside it and the Devanagari gloss sideways. Collapse
  a full-width card to a 28 px title bar.
- IK and the lead, the card chrome (INSTRUMENTS §1.3), ruled (SCOPE C12: the split stands): the instrument title is
  600 13 px (gloss 12) in a 12/16 card, where every Jaimini panel title is 500 15 px (gloss 13) in a 10/14 panel; the
  view's one-title-face check admits exactly these two (§9). The ladder's card takes the view's 14 px side inset in
  jaimini.css (§1: its texts on the table's rail) and keeps the kit's 12 px top and bottom, as the ruling says.
- IK, `test/e2e/lib/instruments.mjs`: (1) `frameStrip`, as hardening: finish the page's CSS transitions and
  animations (`document.getAnimations()`) before each capture and the cold capture, as Playwright's clock does not run
  them (the kit's REVEAL opacity transitions, instruments.css). The ladder's motion flake had its own cause, now fixed
  (review round C): Show how marked the focus on the whole card, so when the strip let the button's focus go before
  the redraw, the restore put it on a row: a focus ring in the last frame's pixels and not the cold render's, and,
  once focus REVEALed, a wash in its DOM too. The mark is now on the drawing alone (§5), and the strips park the
  pointer (§11); the motion step passes whole. (2) `perf` and `viewSwitch`: a shared cold mount that is one, so no
  instrument times a re-show as cold; landed (SCOPE C59: `coldMount`, `freshTab`, and `perf` failing a re-show). (3)
  `viewSwitch` with `src/renderer/src/instruments/kit/cache.ts` (review 3 of the JA layers, major): an e2e-only cold
  start, and a failure where a named exception is pending in no run; landed (C59: `window.__verify.cache` with
  `clear`, `pausePrefetch` and `hold`, and `viewSwitch`'s held runs), and the ladder's two switches use it (§11). The
  request (4) of review b2 of the S11 green-up, that `switchRun` read the showing tab's card and not the first in the
  document, is withdrawn (review b2r2): the shell detaches a hidden chart tab's host from the document (AppShell
  `TabPane`), so the document holds one Jaimini view, the showing tab's, kept by its Activity while another view of
  the tab shows, and that is the card switched to.
- Lead (review b2r2 of the S11 green-up), answered by SCOPE C59: the R-R cold view switch's named exceptions (JA1
  200 ms, JA2 350 ms, JA4 200 ms) have no waiver; they are measured cold with the kit's hooks (§11, §13.7).
- IK, `test/e2e/lib/instruments.mjs` (`focusSweep`) or `src/renderer/src/instruments/kit/audit.ts` (review b2 of the
  S11 green-up): the sweep holds that a ring is visible, never where it stands. The fold's grown targets drew their
  ring through the next sign's label (`Aq` above a lone run at Pi) and passed. Fail where a focus ring (a target's
  box, or its `hitOutlined` outline, 2 px wider each way) meets a text of the drawing other than the target's own.
  The ladder's unit test holds it for the fold (§4).
- Lead, `docs/plan/INSTRUMENTS.md` T1-07 (line 1538, States: `to` in the spoken list and Copy as text) and
  `docs/plan/INSTRUMENTS-PORT.md` §6.3 States (lines 1221–1222; review 1 to 3 of the JA layers, review b2 of the S11
  green-up and review 1 of the S11 wave 3, which found both still saying `to`), landed (the close-out wave read
  INSTRUMENTS.md T1-07 States and Tests, lines 1543–1546 and 1558, and INSTRUMENTS-PORT.md §6.3, lines 1216 and
  1236–1238: `then` between holders, one caution wash per connected stretch of the union of the rank's holders' ranges,
  gaps under 1 px merged). The request read: the day ladder's spoken list and Copy
  as text say the holders in turn with `then` (`held by Sa until 08:51, then Mo`, §13.6), and the table's and the
  card's screen-reader text says `then` between holders too, so one word means one thing on every surface (`to` had
  stood for both the next holder and the AK's navāṃśa sign on the Kārakāṃśa card). Amend `to` to `then` in both. The
  caution washes (review b2r2 of the S11 green-up; review 1 of the S11 wave 3 found two more lines saying the same):
  `(one caution wash per holder's stretch)` (INSTRUMENTS.md line 1539, the same sentence), `caution wash = the holder's
  advancement range` (INSTRUMENTS.md line 1551) and `each caution wash spans the holder's advancement.lo–hi`
  (INSTRUMENTS-PORT.md line 1202) describe the seamed washes review 3 of the JA layers rejected: amend each to one
  caution wash per connected stretch of the holders' union (gaps under 1 px merged), as §13.6 draws it.
- U6 (or INT as lead), `test/ui/jaimini.test.ts` line 662 (`W14 … per-item keys`; review 2 of the S11 wave 3, W14,
  §13.6), landed (line 665 in the wave-4 tree): the Kārakāṃśa card's head title now says what its own lines' marks mean and names the D9 chart's marks
  apart, so under the unknown time before JA4 it is `KARAKAMSHA_UNDETERMINED_MARKED` followed by `D9_CHART_MARKED`
  (the card's D9 chart marks its working-chart values). Import `karakamshaTag` and `KARAKAMSHA_UNDETERMINED_MARKED`
  from `../../src/renderer/src/model/jaiminiView` and replace `expect(kk.tag).toBe(UNDETERMINED_MARKED)` with
  `expect(kk.tag).toBe(karakamshaTag(KARAKAMSHA_UNDETERMINED_MARKED, true))`; `UNDETERMINED_MARKED` stays imported for
  the Cara kāraka table's tag (line 652). The received title, `The birth time is unknown. In the Ātmakāraka and
  Kārakāṃśa lines, values that read “undetermined” change within the birth day; the others hold all day. In the D9
  chart, each value with a dotted underline is the working chart’s, and it changes with the birth time.`, is that
  value; the rest of the file passes (40 of its 41 tests, `$EV/check-5788`).
- Lead (review 2 of the S11 wave 3, items 8, 16 and 19, which found the lines above unchanged; unchanged again in the
  wave-4 tree, where INSTRUMENTS.md 1538–1540 and 1551 and INSTRUMENTS-PORT.md 1202 and 1223 still read so, in
  review 1 of the S11 wave 4, items 4, 7 and 13, and in review 2, items 7, 16 and 19), landed (the close-out wave read
  INSTRUMENTS.md line 1546 and INSTRUMENTS-PORT.md line 1238: the kārakāṃśa as its groups, each fact that varies
  marked on its own). The request read: besides `to` to `then`
  and the caution washes, INSTRUMENTS.md line 1539 (`the kārakāṃśa strip shows each AK's day range`) and
  INSTRUMENTS-PORT.md line 1221 (`the kārakāṃśa strip as each AK's day range`) describe a strip the card does not
  draw: amend each to the kārakāṃśa as its groups (each AK in turn and its navāṃśa signs), each fact that varies
  marked on its own (W14, §13.6).
- The hub, `$EV/e2e.sh` (review 2 of the S11 wave 3, item 20; unchanged in wave 4: the run still starts
  `node test/e2e/e2e.mjs` from the working tree once the slot is taken, lines 138 and 144): the build is snapshotted before the run-slot wait while
  `test/e2e` is read live when the run starts, so a lib changed during the wait meets an older renderer (the review's
  first run: IK's `instruments.mjs` read `scan.instants`, which its snapshot lacked). Snapshot `test/e2e` with the
  build, or rebuild and re-hash once the slot is taken, so the lib and the renderer come from one tree. Review 1 of
  the S11 wave 4 (items 5, 8, 14 and 15) found it unchanged: its run's build was snapshotted at 20:00 and the slot
  came 2140 s later, after `test/e2e/lib/instruments.mjs`, `harness.mjs` and `boxes.mjs` had changed at 20:30. Review 2
  (items 8, 17 and 20) found it unchanged again: a run whose slot came 1365 s after its snapshot read step files edited
  during the wait, against a renderer that predated the kit's fixes of 04:47 to 04:49. The close-out wave found it
  unchanged again (last modified 13 December, 21:34; lines 138 and 144 as before): its run's slot came 635 s after
  the snapshot, while `src/renderer/src/instruments/yoga/model.ts` and `test/e2e/steps/yogas.mjs` changed. Copy `test/e2e` and
  `test/fixtures` into the snapshot beside `out/` and run the snapshot's `e2e.mjs`, or take the test hash at the slot
  and stop with a named skew message where it differs from the key's.
- IK, `src/renderer/src/instruments/kit/audit.ts` (`ChartFacts`, line 378) and
  `src/renderer/src/instruments/ui/InstrumentStatus.tsx` (`registerChartHook`, line 83; blocking, review 1 of the S11
  wave 4), landed (`ChartFacts` holds `jdUt` and `place`, and the hook returns them; review 2 of the S11 wave 4's run on
  that build read the second chart's state as holding at rest and at the fold). The request read: `stateHolds` (`test/e2e/lib/instruments.mjs` line 1875, IK.md §16) reads the second chart through
  `window.__verify.activeChart()` and needs its `jdUt` and `place`, but `ChartFacts` holds only `unknownTime` and
  `polar`, so the ladder's second chart fails `the state holds (… gives jdUt undefined, place null)` at rest and at the
  fold, while its audits, T-EQ and Copy as text pass (§14). Add `jdUt` (`chart.time.jdUt`) and `place` (`lat` and
  `lon` of `chart.input.place`) to `ChartFacts` and return them from the hook.
- IK, `src/renderer/src/styles/instruments.css` lines 326–330 (review 1 of the S11 wave 4, item 11), landed
  (`content: '·' / ''`). The request read: the separator
  `.inst-rl-chk + .inst-rl-chk::before { content: '·' }` is generated text, which Chromium puts in the accessibility
  tree, so the rule line's checks are heard `ranks follow advancement : holds; · ties flagged : holds`. Write
  `content: '·' / ''` (the empty alternative text keeps it off the tree) or draw it in an `aria-hidden` span.
- IK, `src/renderer/src/instruments/kit/format.ts` `spokenAngles` (line 116) or `src/renderer/src/instruments/ui/RuleLine.tsx`
  (line 344, `<Said>{spokenAngles(ruleText(p))}</Said>`; review 1 of the S11 wave 4, item 12), landed as
  `RuleLineProps.whatSaid` (kit/rule.ts `ruleSaid`), which the ladder now gives (§3.1; review 2 of the S11 wave 4 found
  it not passed). The request read: the spoken rule turns
  `30°` into words but keeps the binary minus, so the ladder's rule is heard `Rāhu counted 30 degrees − d`, while its
  rows, Show how's step 4 and the spoken list say `30 degrees less d` (W17). Give the rule line a spoken twin of
  `what` (the ladder would pass `Rāhu counted 30 degrees less d` from `ruleWhat`), or have `spokenAngles` read a
  ` − ` standing between two operands as ` less `.
- IC, `src/main/validate/engine.ts` and `docs/spec/redesign/IC.md` §6 (IR-JA §13 item 3; R8): JA1's validator shares
  `LADDER_WINDOW_SEC_MAX` = 7200 with BT1, but R8 draws JA1 over the birth ± 6 h. Give `karakaOrderStability` its own
  bound of 21 600 s, a constant beside `LADDER_WINDOW_SEC_MAX` read by `karakaOrderStabilityRequest`, and widen
  `wallAt`'s ms range to ± 21 600 000; BT1's bound stays. The ladder draws ± 6 h when JA1 lands.

## 13. The JA layers (phase 2A-4)

The layers read four engine outputs (IR-JA): JA1 `karakaOrderStability` (the instants within the birth ± W at which
the kāraka order changes), JA2 `advancementRange` (each graha's advancement over the birth ± U), JA3
`karakas.alternates` (the two other schemes' assignments, a field of the chart) and JA4 `karakaDay` (each rank's
holders over the birth day, under an unknown birth time). The renderer formats and looks up (D24): every instant, rank,
holder and range is the engine's; the ladder only places them.

### 13.1 Data and the pending state (R-R)

- Requests (`karaka/requests.ts`): JA1 with W = `LADDER_WINDOW_SEC_MAX` (7200 s, the validator's bound; R8's ± 6 h
  waits on IC, §12), JA2 with U = `sensitivity.uncertaintySec` rounded to the second (asked only where U > 0), JA4
  under an unknown time. A known time asks JA1 then JA2; an unknown time asks JA4 alone. Each key carries the tab, the
  chart's input and settings and W or U. The ladder, the Cara kāraka table and the Kārakāṃśa card ask the same keys,
  so the kit's cache sends one request for all three. The ladder's module registers the kit's prefetch for the same
  keys at load (`registerPrefetch('karaka', …)`).
- U wider than W (Settings allows U to 21 600 s; review 1 of the JA layers): JA1 has examined the birth ± W only, so
  nothing is said of (W, U]. The Margin words and the note read JA1's events within ± min(U, W), and the note says the
  rest of ±U was not examined (§13.3); the ±U zone is clipped to the column (§13.3). JA2 still spans ±U.
- Three series: (a) the Changes column, its diamonds, the nearest-change label and the Margin cells' words read JA1;
  (b) the ±U bands, the dotted margin steps and the magnifier read JA1 and JA2; (c) the day ladder reads JA4. A series
  is drawn only when every request it reads has landed. While one is pending its area is held at its final size
  (`PendingSeries`, nothing inside) and the card's note says `<series>: computing` (`kāraka changes`, `advancement
  ranges`, `holders over the day`); the spoken list says the same. A failed series is absent and the note says
  `<series> could not be computed`; the rest of the drawing stands.
- The layer columns are laid out from the first paint, whether their series has landed or not, so nothing moves when
  a series lands (the unit test compares the pending and landed layouts' columns and row texts).

### 13.2 Columns

The wide form gains two columns, each laid out only where the plot keeps P ≥ 360 with it (the narrow form's bound):

- Changes, 72 px, 12 px after the Margin column (the content's right end): JA1's time line on a known birth time, JA4's
  day lines under an unknown one.
- Other schemes, two sub-columns of 48 px with 8 px between, 12 px after the Advanced column, before the plot: JA3, on
  a known birth time.

P = W − 340 − 84 (Changes) − 116 (Other schemes): 521 at 1440 (W 1061) and 361 at 1280 (W 901) on a known time; 637
and 477 under an unknown time (no Other schemes). The Margin column's text end moves left with the Changes column.
The narrow form (W < 700) has neither column; their facts stay in the rows' names and the spoken list.

### 13.3 JA1: the Changes column and the Margin words

- The column is a time frame `kl-t` over the record's window, the birth ± W (`windowSec`), 72 px wide (18 px an hour at
  W = 2 h: its 4 h over 72 px; review 2 of the S11 wave 4 found `36 px an hour` here, which the zone's 3 px at the
  default ±5 min below contradicts). Its head `Changes` is set as the other heads; its title says what the column draws.
- One hairline (`kl-tl`) per kāraka boundary (between the scheme's names b and b + 1) along that boundary's rule: the
  lower rule of the last row that holds names[b] (a tie's last holder, the vacant PiK row's MK above it).
- The birth rule (`kl-t0`) at the column's centre, from 7 px above the first hairline to 7 px below the last,
  labelled at its head (review 2 of the JA layers: `birth` on the axis between `−2 h` and `+2 h` read as one phrase,
  `−2 h birth +2 h`): `birth ±5 min` where U > 0 (U as the intake writes it), else `birth`, 10 px 400 (`inst-tick-t`),
  its baseline 2 px above the rule's top less the face's descent, centred on the rule and moved along the column only
  as far as clears the marks' counts (below); the shorter `birth` where `birth ±5 min` does not clear, none where neither
  does. Titled `The vertical rule is the birth; the wash about it is the birth-time tolerance, ±5 min (assumed). A mark
  inside it is a change within the tolerance.`
- The ±U zone where U > 0 and the zone is 3 px wide or more: a `--caution-wash` wash (`kl-uz`) over the same height,
  drawn before the hairlines (review 2 of the JA layers: drawn after them it painted over each hairline at the birth)
  and cut 1.5 px about each label and count inside it, across and along: the wash is the zone less each label's and
  count's box grown by 1.5 px on every side, so a label narrower than the zone stands in a hole of the wash with the
  wash on either side of it (review b2r2 of the S11 green-up: cut along the time axis alone, across the zone's whole
  width, a 12 px `×2` cut a 15 px stripe through the 72 px zone at U = 3 h and left a 3.4 px sliver between two cuts).
  The wash is drawn as the rects that tile what is left, none under 1 px across, with crisp edges (`shape-rendering:
  crispEdges`), so no seam shows where two meet. On the reference chart at the default U every label is wider than
  the 3 px zone, so it stands in two rects, above and below `+1 h 24 min`; and
  `--caution` caps at ±U (`kl-band-e`), full height, where each stands CAP_CLEAR (4 px) or more from the birth rule's
  1 px stroke (the cap's line to the stroke's edge, as a plot cap from its tick's, §13.4): the zone is then 9 px wide
  or more, ±15 min at W = 2 h. Nearer, no cap is drawn, and the wash alone stands about the rule; the head's `birth
  ±5 min` names the tolerance and the marks within it are `--caution`. Review 2 of the S11 wave 4 found the 4 px stubs
  then drawn at a narrower zone's ends standing 0.5 px from the rule at the default ±5 min (2 px at ±10 min): cap,
  rule and cap read as one `|||` knot at each end of the rule. The widths are compared with a 1e-6 px tolerance, as the
  prototype's: at the default U = 5 min and W = 2 h the zone is exactly 3 px, which floating point gives as 2.9999998
  (review 1 of the JA layers: the zone was never drawn at the default). The unit test holds every cap of the column
  4 px or more from the rule, full height, at ±5, ±10, ±15 and ±30 min at 1061 and 901 (none at the first two). The zone is clipped to the column, and a cap is drawn only where its ±U lies inside the column (U ≥ W: the
  wash fills the column and has no cap; review 1: at U = 3 h it spilled 18 px past each edge across the Margin
  figures).
- A change mark (`kl-ev`, filled) at each event's instant on each boundary it crosses (`moves`: a move from rank f to
  rank t crosses the boundaries min(f, t) to max(f, t) − 1); `kl-ev kl-cau` (`--caution`) where an event of the mark is
  within (−U, U]. One event is a diamond of half-size 3 px. Events on one line whose diamonds would come within 1 px
  of each other (instants under 7 px apart) are one mark (review 2 of the JA layers: the tie's two events, 2 s apart,
  0.01 px on the column, overprinted as one diamond): a diamond drawn out along the line, a top vertex at
  each event's instant in time order, its left and right points 3 px before the first and after the last; with its
  count, `×2` (10 px 500, `kl-evt`, `--caution` as the mark), its baseline 1.5 px plus the face's descent above the
  line, 1.5 px right of the mark (left of it where the column ends first). A mark whose count would come within 1 px
  of the next mark or its count takes that mark in too, so every event is counted once and no count stands on a mark.
  One event on adjacent boundaries is joined by a short vertical (`kl-tlc`). Each mark is frame-tagged per vertex (each
  top at its event's instant, the bottom at the last's) and keyed `<boundary>@<atMs>` (`data-id`, its first event),
  with `data-ids` (every event's key) and `data-n` where it has two or more, so T-TIME reads each event back to the
  engine's `jdUt` and the e2e counts the events drawn against JA1's and against those each mark's title tells. Its title names the
  boundary's pair and its events, each with its offset: `AmK and BK, 2 changes: Mo and Ra tie under 1 s before the
  birth; the tie of Mo and Ra ends at +1 s.` Each mark has a target over the rows' targets, out of the roving order,
  so the pointer names its events. The kit grows a target to 24 × 24 px about its mark, so the marks of one line whose
  grown targets would overlap share one target: keyed `ev:<data-id>` of its first mark, `data-ev` every event's key,
  titled as one mark of all their events (`AmK, 2 changes: Ra to Mo at 06:16:50; Mo to Sa at 08:51:33.`); a mark
  whose target is its own has the mark's title. The title is the target's own (`titleHit`, the kit's `<title>` child of
  its rect; IK's wave-4 run: a `<title>` the ladder passed as the rect's children through `hitProps` was replaced by
  the kit's, and every target under the pointer told nothing). The target's name is the same events spoken (§5: no
  ° ′ ″, × or −), each offset in words and a sign change by the moves across the target's own boundary:
  `AmK and BK: Mo passes Ra 1 hour 24 minutes 50 seconds after the birth`, `AK and AmK: a sign change moves Sa from DK
  to AK, Ra from AK to AmK 1 hour 37 minutes 20 seconds before the birth`; on the day ladder the holders in turn, `AK:
  Sa until 08:51:33, then Mo` (on the unknown-time chart of §11; review 2 of the S11 wave 4 found the example naming
  the AmK's change as the AK's, at the second §13.6's clock rule retired; review 1 of the S11 wave 4: the name was the
  written title, `at +1 h 24 min 50 s`,
  `−1 h 37 min 20 s`, and on the 1980 chart one sign change named all seven of its targets with all its moves).
  No two change targets overlap (review 3 of the JA layers: two diamonds
  16 px apart had overlapping targets, and the later, drawn over the earlier, named its own change under the pointer on
  the other's diamond; the unit test reads every line at every width, the e2e the target under each mark's centre). A
  change target passes the pointer to the row under it: hovering it REVEALs that row's graha as the row does, and a
  click focuses and selects the row. A Changes mark stands on the rule between two rows, in the 2-unit gap between
  their targets, so on that rule the nearest row of the same drawing answers, the upper one at an even distance (review
  S11-lane r2: the pointer on a JA1 mark's centre found no row, and nothing lit). It takes no key, and the drawing's keys act on the roving row only (review 3 of
  the JA layers: a hover on a mark dropped the row's REVEAL, a click selected nothing, and `Enter` on a target focused
  by a click toggled the roving row).
- The nearest event to the birth (least |atMs|) is labelled under its top mark inside the column (`p:tlx`), and so is
  each change of the AK that is not it (`p:tlk0`, `p:tlk1`: on each side of the birth the nearest event that moves a
  graha into or out of the first rank, unless that is the nearest event, which is then labelled and named as the
  nearest; review 2 of the JA layers: on the 1980 chart a sign change gave Sa the AK 1 h 37 min before the birth and
  only a diamond showed it; review 3: on the golden chart the nearest event, Mo taking the AK at +1 min 55 s, left the
  side's label to Ra's return at +1 h 25 min): its offset truncated to the minute (`+1 h 24 min`; under
  a minute in seconds, `+50 s`; under a second with its side, `−under 1 s`) and, where it fits, the graha that rises
  (for a change of the AK, that takes it)
  in the Graha column's form (its code, or its name alone in the Devanagari mode, with the column's `lang`; review 1:
  `+1 s Mo` beside a Graha column in Devanagari) (10 px 500, `kl-evt`, `--caution` within ±U), titled with the event in
  words. Each label is centred under its event where that clears the counts and the labels placed before it (1 px),
  else just past the nearest it meets, inside the column; none where nothing clears. The birth rule, the connectors,
  the caps and the ±U zone break 1.5 px around the labels and counts.
- The column's axis under the plot's: its baseline, ticks at −W, the birth and +W, labelled `−2 h` and `+2 h` at its
  ends (anchored inward); the birth's label is at the rule's head (above).
- The Margin cell of a row whose margin may change within ±U (a JA1 event within (−U, U] on a boundary between the row's
  kāraka and the next held row's) reads `may swap`, `may tie` or `may change` in `--caution` (`kl-dl kl-cau`), in
  place of the figure. The cell of a tie's first holder and that of the role a tie leaves vacant (BPHS 32.13–17; not
  the scheme's own vacant PiK) are flagged too where a JA1 event within (−U, U] starts or ends a tie of any of the tied
  grahas: both stand only while the tie does (review 2 of the JA layers: on the tie chart under whole seconds Mo and
  Ra tie 60 ms before the birth and untie 1.957 s after it, and the Mo row's `tie` and BK's `—` read as fixed). The
  vacancy reads `may change`; the tie keeps its `tie`, the tie mark, inked `--caution` (`kl-dl kl-tie kl-cau`; review 3
  of the JA layers: `may change` in its place left the drawing with no tie mark while the table tagged the role `tie`,
  INSTRUMENTS T1-07's Margin column and INSTRUMENTS-PORT §6.3's States). The caution is not its colour alone: the
  title names the events, the Changes column draws them in the ±U wash and the note names the roles they move. T-EQ
  compares the tie mark per role (`tie:<kāraka>`: the ladder's Margin `tie`, the table's `tie` tag). A tie's cell is
  titled with the events and the tie's note, a vacancy's with the events and `At the
  birth BK has no graha, so no advancement and no margin.` The word is chosen by the state at the birth, reading the nearest such event from the birth: an
  event after the birth (atMs > 0) forward, one at or before it (atMs ≤ 0, where the birth already has the event's
  `after`) backward, so that going back its `tiesStarted` end and its `tiesEnded` start. `may swap`: a plain crossing;
  `may tie`: a tie starts, so the pair is untied at the birth; `may change`: a tie ends, so the pair is tied at the
  birth, or a sign change (review 1 of the JA layers: the word followed the event's kind alone, and on the tie chart
  under whole seconds the Ra row read `may tie` for Mo and Ra, tied at the birth, as the row above says; their tie
  starts 60 ms before the birth and ends 1.957 s after it, so the row reads `may change`). Its title gives every such
  event, in time order (review 2: the title named the nearest alone while the mark counted two), and the figure: `Within ±5 min of the birth (assumed): Mo passes Ra at +1 min 55 s. The margin at the birth is 0°01′.`
  (`recorded` where U is the chart's, `assumed` where it is the settings'). A figure that has its own title (`under 1″`,
  §2) keeps it after the figure: on the tie chart, `… Mo passes Ra at +1 s. The margin at the birth is under 1″. The two
  advancements are the same to the whole second …`. Colour is not the only signal: the words change.
- The event in words: `X passes Y` (a crossing: the grahas whose rank rises pass the ones whose rank falls), `X and Y
  tie` (a tie starts), `the tie of X and Y ends`, `a sign change moves X from AmK to BK` (a wrap, by its moves). The
  words tell the event forward in time; its signed offset says on which side of the birth it falls.
- The card's note at rest (the Show how caption's place): `ranks hold within the assumed ±5 min · nearest change
  +1 h 24 min 50 s` where no JA1 event lies within (−U, U], `AK and AmK may change within the assumed ±5 min · nearest
  change +1 min 55 s` where some do, and with U = 0 `nearest change +1 h 24 min 50 s` or `no change within ±2 h`. The
  note then names each change of the AK that is not the nearest change, before it: `ranks hold within the assumed
  ±5 min · Sa takes AK from Ra (a sign change) at −1 h 37 min 20 s · nearest change −1 h 34 min 45 s` (1980 chart;
  review 2 of the JA layers), a crossing `Mo takes AK from Sa`, a tie at the AK in the event's words. Where the
  nearest change is itself a change of the AK, the note says it in the same words: `AK and AmK may change within the
  assumed ±5 min · nearest change: Mo takes AK from Ra at +1 min 55 s` (golden chart; review 3 of the JA layers: `Ra
  takes AK from Mo … at +1 h 25 min 11 s · nearest change +1 min 55 s` read as if Mo held the AK at the birth). The
  note names its grahas in the Graha column's form and lang, as the column's labels do (its code, or its name alone in
  the Devanagari mode, tagged `sa-Deva`; review 3: `Sa takes AK from Ra` beside rows of शनि and राहु); the titles, the
  hit targets' names and the spoken list keep the codes (Latin letters only, DESIGN I8, A11Y-008). The note is a fit
  ladder on the title row's free room (the card's title row is one line, `.inst-h`, and a cut note is an audit error;
  review 3: at 1280 the 1980 chart's note, 741 px, was cut at 613): the first of the full words; the AK changes
  without `(a sign change)`; and the not-examined clause of U > W as `not examined beyond it`; then without the nearest
  change; then without the AK changes; none where nothing fits. A shorter rung is titled with the full words. The
  note names the roles whose holders those events move (the names at each move's `fromRank` and `toRank`, in rank
  order), not a flagged row and its next held row (review 1 of the JA layers: on the tie chart under whole seconds that
  pair skipped the vacant BK and named MK, held by Me throughout; Mo moves from BK to AmK and Ra from AmK to BK, so
  the note reads `AmK and BK may change within the assumed ±5 min · nearest change under 1 s`). Where U > W every event
  of the record lies within ±U, and the note says what was not examined, W written in U's unit (review 2: `±2 h … ±180
  min` named one span in two units): `no change within ±120 min; not examined from ±120 min to the assumed ±180 min`,
  or `AmK and BK may change within ±120 min; not examined from ±120 min to the assumed ±180 min · nearest change
  +1 h 24 min 50 s` (review 1: `ranks hold within the assumed ±180 min` was said of a 2-h search; Mo passes Ra 2 h
  30 min after a 03:46:50 IST birth). The note writes an event under 1 s from the birth with its side, `nearest change
  under 1 s before the birth` (review 2: `under 1 s` lost it). Offsets in the note and the
  titles are truncated to the second; the column's label alone is truncated to the minute. A title writes an event
  under 1 s from the birth `Mo and Ra tie under 1 s before the birth` (or `after`; `at the birth` at atMs 0), never
  `at under 1 s` and never without its side. The spoken list adds a line in the same words, its durations in words
  (`1 hour 24 minutes 50 seconds`), U in the unit the note writes it (`plus or minus 180 minutes`, never `3 hours`;
  review 2), and each flagged row's name says `may swap within plus or minus 5 minutes: Mo passes Ra 1 minute 55
  seconds after the birth` (`under 1 second before the birth`), every event of its flag joined by `; `.

### 13.4 JA2: the ±U bands, the dotted margins and the magnifier

- Each row's graha's intervals (`byPlanet[p].intervals`, two where the range wraps, below) on the plot: where an
  interval is 6 px wide or more and each of its ends stands 4 px or more from the row's tick's 2 px stroke
  (`CAP_CLEAR`, the end's line to the stroke's edge: an interval centred on its tick is then 10 px wide or more), a
  `--caution-wash` rect (`kl-band`) at the tick's height (6 to 22 px down the row) and `--caution` caps at its ends
  (`kl-band-e`); else, from
  2.5 px, a 1 px bracket about the tick (a line at the row's middle and 4 px caps); under 2.5 px it lies under the tick
  and is not drawn. Review 1 of the S11 wave 4 found Rāhu's band 6.39 px wide in the ×1000 inset of 13 February, 30
  June and 13 August 1990 (04:52, Chennai) at 1440, and 8.86 px at 1280 on 13 August: two full-height caps 2.2 and
  3.4 px from the tick's stroke, the pale wash between them hardly showing, read as three ticks (`|||`), the reading
  the bracket was made for. Rāhu's construction keeps its labels clear of his band. The
  caps are keyed `<graha>:lo<i>` and `<graha>:hi<i>` (`data-id`, i the interval's index), so T-ANG reads each end back
  to the engine's interval.
- A range that wraps the sign (JA2's `wraps`: its intervals `[0, a]` and `[b, 30]`) runs on across 0° and 30°: its
  first interval's low end and its last's high end, at the plot's two edges, are not ends of the range. They take no
  cap and are not held to CAP_CLEAR; the form is decided for the range, not for each interval: a wash where its
  intervals drawn (each 2.5 px or wider) are 6 px or wider together and each of its own ends among them stands
  CAP_CLEAR from the tick's stroke, else a bracket, in both pieces alike (`uForm`). T-ANG reads its own ends' caps. Review
  2 of the S11 wave 4 found, over 1990 at 04:52 Chennai at an assumed ±60 min, eight of the Moon's wrapped ranges with
  the piece holding the tick drawn as a 10 to 14 px bracket (its tick within 4 px of the sign's edge, which was tested
  as a range end) beside the other piece's capped wash, and a full-height cap at 0° or 30° where the range does not
  end; the unit test pins the eight.
- The margin step of a row whose margin is flagged in §13.3 is drawn dotted in `--caution` (`kl-mg kl-vary`): the rank
  boundary that may move within ±U (a tie's first holder and a vacant role, flagged for the tie, have no step). It is dotted from the row's tick to the rule of the lowest boundary in the step that an event
  within ±U crosses, and solid (`kl-mg`) below it; the whole step where that is the step's last boundary (review 1 of
  the JA layers: on the tie chart under whole seconds, Ra's step was dotted down to MK's tick through the vacant BK row,
  though only AmK|BK moves; it is now dotted to Ra's lower rule and across, and solid down to MK's tick).
- The magnifier (`kl-mag`), for a row flagged `may swap` whose margin is 88 px or less at ×2: an inset 112 px wide
  over the row and its next held row (its frame 4 px inside their outer rules, `MAG_INSET_Y`: its 1 px stroke 3 px clear
  of each rule's and of a margin step's along it, stroke edge to stroke edge; review 2 of the S11 wave 4: at 2 px inside
  the two hairlines stood 1 px apart and read as a doubled rule on the 30 June and 13 February 1990 insets and the
  tie's, in both themes; the ticks then stand 1.5 px inside the frame), 12 px from the pair's ticks and bands on the
  side of the pair with more of the plot, else on the other side, its own ruler frame `kl-mag` at ×Z about the pair's
  middle, Z the largest of 2, 3, 4, 5, 8, and from 10 on 1, 2 and 5 times each power of ten, without bound, at which
  the margin is 88 px or less (`magZoom`). From 10 on each step is at most 2.5 times the last, so the pair stands at
  least 35.2 px apart in the inset (review 2 of the JA layers: the ladder stopped at ×1000, where the tie at full
  precision stood 2.75 px apart, its ticks and margin step one smear).
  A side is taken only where the plot holds the inset and Rāhu's circle in the two rows stays 4 px clear of it (his
  tick, where he is one of the pair, is one of the pair's ticks, 12 px away); his labels then make room for the inset
  (§2: past it inside his span, else beyond their own marks 4 px clear of it, else to the minute, else named; review
  2 of the S11 wave 3: the inset gave way to his labels, text with a fallback of its own, so the golden chart's inset
  was gone at every width, and 13 February 1990's at 1280, the note saying `Not drawn for want of room` over a plot
  mostly empty). With neither side, or with the side's inset meeting an earlier inset, no inset is drawn, and the
  card's note names it (SCOPE C21: `Not drawn for want of room: the ×2000 magnifier of Ra and Me, 0°00′15″ apart`, 13
  February 1990 04:52 Chennai at the least width, the gap as the pair's Margin writes it, on the ladder of §2 down to
  `+N`; the spoken list `the 2000 times magnifier of Ra and Me, 15 seconds apart`, §5; review 1 of the S11 wave 3 found
  the inset gone with no word). The inset stands exactly 12 px from the pair: it is never slid along the plot (review 3
  of the JA layers: it slid past Rāhu's construction to stand 165 px from its pair on the tie chart; the unit test pins
  the 12 px gap on the tie chart at full precision and on the golden chart at every wide width, the tie's on the left
  at 1440, the side with more of the plot, both of Rāhu's labels drawn 4 px or more clear of it). His dashed line breaks 3 px about an inset only
  where the inset stands between his circle and his tick; it never runs past either (review 3 of the JA layers, rerun:
  with the inset 12 px past Ra's tick, the line ran on through the tick to it; the unit test holds every piece of the
  line between the circle and the tick).
  Inside: the two ticks, the margin step, the two rows' bands, `×Z` (10 px) at the upper row's left, and the pair's
  gap figure. Review b2 of the S11 green-up found a band clipped by the window or by `×Z` simply stopping, so each stop
  read as the range's end, no figure for the gap inside the inset (the Margin cell reads `may swap`), the bands run up
  to the frame, and a 5 px interval washed full height between two full-height caps, which read as three ticks beside
  the plot's bracket for the same width; the frozen prototype's loupe has open-end chevrons and a gap label. So:
  - Each row's bands as the plot draws them at ×Z (the same rule about the inset's tick: under 2.5 px not drawn, a wash
    with full-height caps where the interval is 6 px or more and each end 4 px or more from the tick's stroke, else a
    1 px bracket about the tick with 4 px caps), clipped to the row's window: the
    inset less 4 px at each side of its frame, and for the upper row from 4 px after `×Z`. A part under 2.5 px left
    inside the window is not drawn.
  - An end outside its window has no cap: it is open, a `--caution` chevron at the window's edge pointing on
    (`kl-band-e kl-band-o`, 3 px deep and 6 px tall, its tip on the edge, counted `magOpenEnds`), so the range is seen
    to run on; a cap marks the range's own end only. A wrapped range's end at the sign's edge (above) is open
    likewise, its chevron at that edge where the inset shows it.
  - The gap figure: the pair's margin as the Margin column writes it (`under 1″`, `0°00′41″`, `1°16′`; §2), 10 px 400
    in the Margin ink (`kl-dl kl-mag-d`), on the upper row beside its tick (after it, else before it), else on the
    lower row beside its tick, inside the window and 4 px clear of the row's tick, caps, chevrons and bracket and of
    `×Z`; none where neither row has room (the `×Z` title gives it). Beside its tick means the first place past the
    tick, going away from it, where the figure stands 4 px clear of every one of those strokes: past the tick's own
    bracket, caps and chevrons where they stand next to it, not only 4 px past the tick's stroke (review 1 of the S11
    wave 4: tried only there, a figure was left out where the tick's bracket or caps stood 2.2 to 3.4 px out, with 74
    to 84 px of the row empty beyond them: 30 June 1990 at 1280, 13 August 1990 at 1440 and 1280, 04:52 Chennai; the
    Margin cell reads `may swap`, so the inset's gap was on no screen). Titled `Ra and Mo are under 1″ apart at the
    birth.`, then the figure's own title where it has one (§2); counted `magFigures`. The unit test sweeps 1990 at
    04:52 Chennai at both wide widths: every inset drawn has its figure wherever a row's window holds a stretch of the
    figure's width 4 px clear of that row's strokes.

### 13.5 JA3: the Other schemes column

- Heads: drawn with the cells, at rest only (review 1 of the JA layers: in Show how steps 1–4 they stood over empty
  columns while the Margin and Changes heads left). Each alternate scheme by what sets it apart, `with Ra` (eight), `no PiK`, `MK/PK`, in the settings order
  (`eight`, `sevenNoPitri`, `sevenMatruPutraSame`, the current one left out), titled `The role each graha holds under
  the eight-role scheme.` (`the seven-role scheme with no PiK`, `the seven-role scheme with MK and PK one role`). The
  companion's `8 kārakas` and `7 kārakas, no PiK` do not fit a 48 px column at 10 px.
- Cells: the kāraka the row's graha holds in that scheme (12 px 400, `--text-2`, `kl-alt`), titled `Under <scheme>,
  Sa is AK`; `—` where the graha holds none there (Rāhu under a seven-kāraka scheme) or the row has no graha, titled
  why. Absent under an unknown time (the engine gives no alternates there).

### 13.6 JA4: the unknown-time day ladder (R-K, R-U, W16)

This section replaces §7's drawing once JA4 has landed; while it runs, and if it fails, §7 stands for the table and the
card. The ladder holds its rows as JA4's while it runs (below), so its rows do not change when JA4 lands.

- Rows: one per kāraka of the scheme, in rank order (the vacant PiK row under `sevenNoPitri` as in §2), from the first
  paint. While JA4 runs each row shows its Kāraka code alone and the rest of the body is a held, empty area.
- Graha column: a rank one graha holds all day names it as at rest (selectable, linked); a rank that changes hands
  names its holders in turn, the shared arrow between them, `+n` for those that do not fit, its title the holders and
  their local times; such a row names no single graha (no `data-p`; its target is `img`). The holders stand in the
  shared Varies mark, as the table's do (W8, W16; review 2 of the JA layers: the ladder's holders had none): the dotted
  rule (`kl-vyr`) 3 px under their baseline, from the first code to the last text, broken at each arrow (below), and
  the Varies grey (`kl-vy`,
  `--text-3`, the table's `.vy` ink; review 3: the ladder drew them in the text ink beside the table's grey). A run of
  several holders (a tie for the rank) is followed by `tie`, on the ladder as on the table (its `tie` tag) and the
  kārakāṃśa (W17; review 3: the holders wrote `Mo/Sa` where the kārakāṃśa wrote `Mo/Sa tie`), and said `Mo and Sa
  tied` (`then Mo and Sa tied until 08:51:33`), as the kārakāṃśa's `tied as AK`. The arrow is the shared icon path,
  never U+2192 in a text; the spoken list and Copy as text say the holders in turn with `then`. In the table and the
  card an arrow's screen-reader text is `then` between holders in turn and `in navāṃśa` before a kārakāṃśa's signs,
  each arrow one meaning (review 2: both read ` to `). A tie in the table and the card is written as on the ladder,
  `Mo/Sa tie`, and said as the ladder says it: the slash is hidden from the screen reader, which hears ` and `, and the
  `tie` tag is heard as ` tied` among the holders and ` tied as AK` in the kārakāṃśa (review 3 of the JA layers: the
  card read `Mo/Sa tie` aloud). The ladder's, the table's and
  the card's arrows take one ink, `--text-2` (W17; review 2: the card's was `--text-3`). The Varies rule is broken at
  each arrow on all three: the table's and the card's underline is a text decoration, which an icon (an atomic inline)
  does not carry, so the ladder draws its rule as one piece per run of texts between two arrows, not one line under
  the arrows too (W16, W17; review b2 of the S11 green-up: the ladder's rule ran on under its arrows while the card's
  broke at each).
- Times: the holders' and the kārakāṃśa's words give their local times to the minute, or to the second where a run
  between two named ends lasts under a minute (review 2: `until 14:34, then Mo and Sa until 14:34` told a run of 2 s
  in two equal times); a run under a second is said `for under 1 s`, never with an end of its own (review 3 of the JA
  layers: `then Su and Ve until 11:56:03, then Ve until 11:56:03` gave two holders one end); a change mark's title
  gives its instant to the second. JA4's instants are UT1: each is printed on the UTC scale, moved by the chart's own
  UTC − UT1 (`onUtcScale`, from its `jdUt` and `utcIso`), as display §9.6.0 asks of a time given to the second (review
  3: the AmK change JA1 places at 06:16:50.154 civil read 06:16:49).
- Advanced: the rank's advancement over the day, `lo–hi` truncated to the minute (one figure where the two are equal),
  in the Varies mark where the two differ (dotted rule and the Varies grey, titled with the day range), by the table's
  rule.
- Plot: the rank's range over the day as `--caution-wash` (`kl-band`): one rect per connected stretch of the union of
  its holders' stretches, from the engine's ends, so no two washes abut and no seam shows between holders (review 3
  of the JA layers: a rect per holder's stretch, abutting at fractional x, left a lighter anti-aliased seam at each
  meeting and slivers under 1e-6 px). Stretches whose ends lie under 1 px apart on the plot are connected: the
  holders' ends meet at the value where they cross, which the engine gives to its float error or its search's step,
  and a gap under 1 px cannot be drawn clear of the anti-aliasing (review b2r2 of the S11 green-up: ends 1.9e-7 px apart
  were not merged, and the 1980 chart's PK, GK and DK washes showed a lighter column at x 799); two washes of one rank
  stand 1 px or more apart. The washes carry the rank (`data-k`), not a holder, as the range is the rank's.
  The range's ends as full-height `--caution` caps. A range under 6 px on the plot (CAP_MIN) takes the ±U bracket's
  form (§13.4) in place of the wash: a 1 px `--caution` line at the row's middle per connected stretch (`kl-band-e`)
  and 4 px caps at its two ends; one under 2.5 px (BAND_MIN), one full-height cap at its low end. Every mark of the
  range carries the rank, and each cap the end it stands for (frame `kl`), so T-ANG reads it and the e2e reads the
  range's extent from its washes, lines and caps. Review 2 of the S11 wave 4 found 1 March 1986's GK (Ju 8°16′–8°31′,
  5.1 px at 1440 and 3.8 px at 1280) drawn as two full-height caps over a wash too narrow to see, read as two ticks
  (`||`): the narrow form of the ±U band review 1 had made a bracket, one encoding meaning two things in one card.
  Ranges that narrow are common (a slow graha holding a role all day: 3 January 1986's AK, Ju, 4.6 px at 1440;
  19 January 1986's PK, Sa, 1.9 px). The unit test holds the three forms on 1 March and 19 January 1986 at 1061 and
  901. The axis is drawn.
- Margin column (head `Held`: the cells count the changes of hands; review 3 of the JA layers: `Holder` stood over
  `1 change` and `all day` while the holders stand in the Graha column): `all day`, or `N changes` in `--caution`,
  titled with each change's local time and holders.
- Changes column: the row's day line (`kl-tl`) at its middle on the time frame `kl-day` (the day's window), a `kl-ev
  kl-cau` change mark at each change of holder, keyed `<kāraka>:<n>` (the start of the rank's n-th run), changes whose
  diamonds would meet one mark with its count, its `data-ids` and `data-n`, and its target, as §13.3's (review 2 of the
  JA layers: on the 1980 chart PK's changes at 05:07:39 and 05:10:14, 0.13 px apart, overprinted as one diamond, and no
  diamond had a title or a target); titled `PK, 3 changes: Mo to Ma at 05:07:39; Ma to Mo at 05:10:14; Mo to Ju at
  11:13:43.`; marks whose grown targets would overlap share one target, as §13.3's; the axis `0 h` and `24 h` at its
  ends, each with a no-break space (review 2: `0 h` had a plain one).
- Kārakāṃśa row: `AK Sa → D9 Cp · Mo → D9 Cp Aq Pi`, each AK of the day with the D9 signs of its stretches, the signs
  `data-col="kk"`, each fact in the Varies mark where it varies over the day (the dotted rule, and the fact in the
  Varies grey, the card's ink; review 3 of the JA layers) and in the row's ink where it holds all day, the times in the
  titles. Varies is decided per fact (W8, W14; `karakamshaVaries`): the grahas, and a tie's `tie` with them, where the
  day has more than one AK item (a graha, or grahas tied); the signs where the day's D9 signs (JA4's `d9Sign`, none on
  a tie) are more than one. Review 1 of the S11 wave 3 found the whole row marked wherever the kārakāṃśa's runs were
  more than one: on 1986-01-14 (Chennai, time unknown) the Sun hands AK to Venus at the Makara saṃkrānti, both in D9
  Sg, and the sign Sg, which holds all day, read as varying; on 1986-03-01 Venus is AK all day, in D9 Ta until 14:49
  IST and Ge after, and the row marked Ve while the AK row and the card's Ātmakāraka line wrote it plain. Over 1986
  (365 days) the AK changes hands on 233 days, 22 of them with one sign all day, and holds all day with its sign
  changing on 7. The rule starts at
  the first marked text: the row's `AK` names the role, which cannot vary, so it stands outside the mark, as the card's
  `Ātmakāraka` and `Kārakāṃśa` labels do (W8; review b2 of the S11 green-up: the rule began under `AK`). It breaks, as
  at each arrow, at each text that does not vary: the `D9` after an arrow, the ` · ` between items and a fact that
  holds all day stand outside the mark, so the rule is one piece per run of marked grahas, signs and `tie`. On the card
  each marked fact is a mark of its own (`.vy`, a child of the `dd`, which keeps the view's underline): the grahas of
  an item (with a tie's `tie`), and its signs; its `D9`, its separator and a fact that holds all day stand outside
  every mark (W8; review b2r2 of the S11 green-up: the rule ran unbroken under `D9 Cp · Mo` on the ladder and under
  `D9` and `·` on the card, marking text that cannot vary). Each piece is a flex item of the `dd`, so `D9 ` and ` · `
  keep their spaces (`.kk-fix`, white space preserved) and a code before an arrow drops its 20 px slot inside its mark
  as outside it (review 1 of the S11 wave 3, the fix's run: the card read `Sa  → D9Cp·Mo`; the e2e holds `D9` and ` · `
  2 px or more from the glyphs beside them, and the arrow's gaps to the glyphs, not the boxes, equal). A tie for the
  AK (JA4 gives `d9Sign` null) is its own item, its grahas together and `tie`: `AK Sa → D9 Cp · Mo/Sa tie · Mo → D9 Cp
  Aq`, said `Mo and Sa tied as AK` (review 2 of the JA layers: each tied graha read `Mo tie` and `Sa tie`, as if each
  had a sign called tie). The Kārakāṃśa card writes the same items, `Sa → D9 Cp · Mo/Sa tie · Mo → D9 Cp Aq`, the
  `D9` after each arrow as here (hidden from the screen reader, which hears ` in navāṃśa `); its `AK` is the card's own
  Ātmakāraka line above, which the ladder's row label stands for (review 3 of the JA layers, W17: the card wrote
  `Sa → Cp` where the ladder wrote `Sa → D9 Cp`).
- The card's note: the roles JA4 ranks that hold all day and those that change hands, `MK and PiK hold all day; AK,
  AmK, BK, PK, GK and DK change hands` (`every kāraka holds all day`, `every kāraka changes hands over the birth day`);
  the scheme's vacant PiK is neither (review 2: `the others change hands` counted it under `sevenNoPitri`).
- Check: `holders tile the day` (the ranks are the scheme's names, and each rank's runs tile the window); it fails
  closed (§3).
- The Cara kāraka table and the Kārakāṃśa card state each role as the ladder does (W16, W17): a role held all day names
  its graha; one that changes hands names its holders in turn in the Varies mark (their times in its title), a role
  vacant at the working instant included (review 1 of the JA layers: where noon falls inside a tie, the table printed
  BK's noon `vacant after a tie` as known while JA4 has BK held by Mo, briefly vacant, then by Ra; every row of the
  scheme now reads JA4's rank by its kāraka, and only the scheme's own vacant PiK keeps its words); each Advanced cell
  is the rank's day range; the Kārakāṃśa card's Ātmakāraka and kārakāṃśa read the day's in turn; the Cara kāraka
  head's tag reads `KARAKA_DAY_MARKED` (`The birth time is unknown. Each value with a dotted underline gives its range,
  or its values in turn, over the birth day; the others hold all day.`: the marked Graha cells are holders in turn,
  `Sa → Mo`, not ranges; review 1 of the JA layers). A marked value's title ends `KARAKA_DAY_TITLE` (`The birth time is
  unknown: this is its range, or its values in turn, over the birth day.`), never planetFacts' `VARIES_TITLE`, which
  says the value is the working chart's.
  The Kārakāṃśa head is tagged by the rule its marks follow (W8, W14): where the Ātmakāraka changes hands or a fact of
  the kārakāṃśa varies over the day (`karakamshaVaries`), and before JA4 where the engine lists either as undetermined;
  never on a steady day (review 2 of the S11 wave 3: once JA4 landed the tag stood on every day, as on 3 January 1986,
  Chennai, time unknown, where Jupiter is AK all day in D9 Le; before JA4 the same card was untagged). Its title is
  true of every mark under it (W16, W17): the Ātmakāraka and Kārakāṃśa lines' meaning, `KARAKAMSHA_DAY_MARKED` (`The
  birth time is unknown. In the Ātmakāraka and Kārakāṃśa lines, each value with a dotted underline gives its range, or
  its values in turn, over the birth day; the others hold all day.`; before JA4 `KARAKAMSHA_UNDETERMINED_MARKED`, `…
  values that read “undetermined” change within the birth day; …`), and, where the card's D9 chart marks a value, that
  chart's: `D9_CHART_MARKED` (`In the D9 chart, each value with a dotted underline is the working chart’s, and it
  changes with the birth time.`; review 2: the title called the D9 chart's Lagna, the working chart's value, a day
  range). On the card each mark says `, varies with birth time` once, last, inside it, as the Cara kāraka's holders
  and ranges do (review 2: the `dd` said it once after the signs, whichever fact varied); where an item's grahas are
  marked, a clause break sets their `varies` off from the signs after them, heard `Sa, varies with birth time; in
  navāṃśa Cp, varies with birth time` (review 1 of the S11 wave 4: `Sa, varies with birth time in navāṃśa Cp` said
  that Sa varies within navāṃśa Cp, while the AK and its sign each vary on their own); and a tie's item, which has
  no sign, draws no arrow, no `D9` and no signs' mark (review 2: an empty titled mark stood there where the signs
  vary).
  The holders and their arrows (Icon `arrowr`, an inline box: the app's `.ico` is a block) keep one line, the arrow
  3 px from the codes on either side (a code in the holders' list, and the card's Ātmakāraka before its arrow, drops
  the table's 20 px code slot, and on the Kārakāṃśa card the 2.1 em slot of a Devanagari name, which only the card's
  buttons and its sign slot keep; detail-QA round 2: under the Devanagari labels the card's Ātmakāraka holders kept it,
  14 px before the arrow and 3 after, and the e2e, which read the gaps in English alone, passed. The host step reads
  them in both label modes now, and the ladder's step on 1 March 1986 under the Devanagari labels, at 1440 and 1280
  (the fix pass's verify: its pass named 1440 and ran at 1280, where the step's loop had left the window). Run
  j4-fix3-before, on the review's CSS: the host step's Devanagari passes at 1440, 1366 and 1280 failed at 14.0/3.0 px
  (`राहु` then `शनि`), and the ladder's 1986 step at 1280 at 10.5/3.0 px (`शुक्र → D9`). Runs j4-fix3-after and
  j4-fix3-final passed them all at 3.0/3.0. Shots 186 and 245 of the after-run were looked at. Run J4-iqf3-f1-r1 passed
  the ladder's at both widths, 3.0/3.0; its shots 140 (1024 px wide, the 1440 layout) and 141 (864 px) were looked
  at). Under an unknown time the table takes `kt-day`
  from its first paint, and its Advanced column is 112 px at both tiers: a range of two figures
  (`20°51′–28°23′`) sets 84 px at 13 px, which with the cell's 12 px of padding overran the 96 and 84 px columns into
  the card's edge. The width is the chart's, not JA4's: keyed on JA4's landing, the column grew as the layer landed
  and the Advanced header moved (review of the S11 wave 3: the cold view switch, C59, measured `th.r` `449,228 96×28`
  then `433,228 112×28` at 1440 and `84×28` then `112×28` at 1280; R-R, C62: nothing moves when a series lands).
  While JA4 runs, or if it fails, the cells read as in §7, in the 112 px column.
- Noon scan (R-K): no text, title or spoken line of the ladder, the table or the Kārakāṃśa card prints a single
  working-instant value; the e2e scans all three (`noonScopes`: the card, the table's section, the Kārakāṃśa card's
  section and the inspector; review 3 of the JA layers: the Kārakāṃśa card was not scanned).

### 13.7 Performance

JA1 lands in about 50 ms and JA2 in about 2 ms in the engine on the reference chart; JA4 in about 30 ms (a node probe,
not the app's IPC). INSTRUMENTS-PORT's named exceptions hold the app's budgets: JA1 200 ms, JA2 after it 350 ms, JA4
200 ms. The e2e names them on its two view switches (§11), each run cold by SCOPE C59 (the kit's cold-start hooks and
`freshTab`), so each figure is measured from the view's first request to the paint after its series lands; there is
no waiver. A figure over its budget, once read, is reported, never changed.

## 14. Evidence (copied from the scratch runs, which are not kept)

### Review b2r2 of the S11 green-up: the evidence run

`$EV` = the close-out's throwaway working folder (not durable; the lines are copied here). e2e:
`$EV/e2e.sh $EV/port/c/runs/S11-green-b2r2fix-r1 E2E_STEPS=jaimini,instruments/karaka,instruments/karaka.motion`, log
`$EV/port/c/runs/S11-green-b2r2fix-r1.log`: 1115 checks, 8 failures, 223 shots. Six failures were `steps/jaimini.mjs`'s
rule-reach check on the unknown-time chart (`kk fact 'RaD9 Ta · SaD9 Sg': the rule does not reach D9, ·, D9`), which
read the Kārakāṃśa card's `D9` and ` · ` as marked text; it leaves the `kk-fix` boxes out since (§13.6), and the rerun
`$EV/e2e.sh $EV/port/c/runs/S11-green-b2r2fix-r2 E2E_STEPS=jaimini` (log `…/S11-green-b2r2fix-r2.log`) passed 357 of 357
(the six checks `ok`, at 1440 and 1280, light, dark and Devanagari). The other two are the cold switches' intended
failures (§11, §12). The lines as printed:

- Busy host B (§11; IK.md §16): `the view switch at 1440 × 900 (busy host B), p95 41.2 ms of 20 (≤ 150), host B busy at
  each press (4–4 requests in flight)`; at 1280 40.9 ms; on the unknown-time chart 43.4 ms (1440) and 40.8 ms (1280),
  4–4 in flight each; every pending series a named exception, host B busy at every key press. Cold: 32.5, 32.4, 33.9,
  34.4 ms (≤ 150).
- The cold switches (§11, §13.7): `kāraka changes, advancement ranges pending in none of 80 runs, unmeasured until
  IK's cold start lands or the lead rules a waiver (IN-karaka §12)`; the same for `holders over the day` on the
  unknown-time chart. Both FAIL, as intended.
- The rule line's room (§11; IK.md §14, `ruleRoom`): `161.5 px to spare` at 1440 (light and dark), `1.5 px` at 1280;
  under sevenNoPitri 119.4 px (1440) and 81.5 px (1280); under sevenMatruPutraSame 116.8 and 79 px; under the unknown
  time 283.4 px (1440) and 123.4 px (1280).
- The magnifier (§11, §13.4): `the may-swap pair magnified (1 inset, ×20000, its 2 ticks 54.9 px apart; the scene
  counts 1); the audit 0 problems` at 1440 light and 1440 dark; at 1280 light the ticks 38.1 px apart; the gap figure
  `under 1″` in each of the three.
- T-A11Y's record (§11): `the card's accessibility tree logged (17 lines)` at rest on the reference chart, 22 lines
  under the unknown time, the drawing's group named in each.
- The Kārakāṃśa card's day (§13.6): `the Kārakāṃśa card's day in the varies mark (underline dotted) under its 2 graha
  codes and 4 signs, its "D9 ", " · ", "D9 " atomic boxes the mark skips`, at 1440 and at 1280.
- The ±U zone (§13.3): `3.00 px wide in 2 pieces (drawn from 3 px)` on the reference chart, 1 piece under each
  seven-kāraka scheme, 3 pieces on the 1980 chart.
- First paint (T-PERF, a figure under load, reported as read): 7.6 to 9.9 ms (≤ 50) across the states, at a load of 8
  to 18.

The shots, looked at after the fix: the ladder's and the card's Kārakāṃśa rows under the unknown time
(`karaka-unknown-1440-parchment-light`, `karaka-unknown-karakamsha-1440-parchment-light`,
`karaka-unknown-1280-parchment-dark`) draw the dotted rule under `Sa`, `Cp`, `Mo` and `Cp Aq Pi` and under neither
`D9` nor ` · `; the day washes stand one per connected stretch with no seam; at ±180 min (`karaka-u-wide-1280`) the
zone's wash stands beside `−1 h 37 min` and `×2`, cut 1.5 px about each; the magnifier is drawn at 1280 light
(`karaka-tie-full-1280-parchment-light`).

Unit tests (`$EV/check.sh` on the changed files, `$EV/check-99270`): `test/ui/instruments/karaka.test.ts` 105 of 105
(with the stylesheet's `css-scope` and `tokens` tests, 541 of 541), `test/ui/jaimini.test.ts` 41 of 41; lint clean;
typecheck's one error was in `test/ui/instruments/strata.test.ts` (another package's file: `'--jsx' is not set` for
`views/Vargas`), and the later check on the host step and this spec (`$EV/check-69261`) passed typecheck whole.

### Review of the S11 wave 3: the cold switches and mounts (C59), the table's Advanced column, the D1 chart scanned

`$EV` as above. The first run, `$EV/e2e.sh $EV/port/c/runs/S11-w3-r1 E2E_STEPS=jaimini,instruments/karaka` (log
`$EV/port/c/runs/S11-w3-r1.log`): 1073 checks, 28 failures, 128 shots. Measured cold by C59 for the first time (the
kit's hooks on the page, `window.__verify.cache` and `window.__verify.prepare`; each switch run from `freshTab`), it
found two defects the warm runs had hidden:

- On the unknown-time chart the Cara kāraka table's Advanced column grew as JA4 landed, 4 failures: `1 layout shifts
  as the series landed (th.r 449,228 96×28 → 433,228 112×28; td.r.t1 449,256 96×24 → 433,256 112×24; …)` at 1440, and
  `th.r 381,228 84×28 → 353,228 112×28` at 1280, cold and with host B busy. `kt-day` now comes from the chart's unknown
  time, not from JA4 (§13.6). The unit case M3 (`karaka.test.ts`) fails on the old class (`per role: expected false to
  be true`) and passes on the new.
- The state coverage's T-PERF read `the drawing at 1440 has 0 nodes` (and at 1280) in each of its 8 states, 24
  failures with the states' summary lines: `coldMount` returned before the new mount's audits wrote its node count.
  Each cold mount is now settled (§11.1).

The rerun, `$EV/e2e.sh $EV/port/c/runs/S11-w3-r2 E2E_STEPS=jaimini,instruments/karaka` (log
`$EV/port/c/runs/S11-w3-r2.log`): `E2E PASSED (partial: boot, new-chart, jaimini, instruments/karaka): 1101 checks, 0
failures, 128 screenshots`. The lines as printed:

- The cold switches (§11, §13.7), each p95 of 20 (≤ 150): on the reference chart 42.5 ms (1440, cold), 47.6 ms (1440,
  host B busy, `4–4 requests in flight`), 44.7 and 55.9 ms at 1280; `kāraka changes in 0 of 20, then in 1 of 1 runs
  holding its series until the paint; advancement ranges in 0 of 20, then in 1 of 1`, each landing within its figure
  and nothing moving. On the unknown-time chart 47.7, 48.1, 36.2 and 48.6 ms; `holders over the day` pending at the
  paint in 16, 13, 20 and 9 of 20 runs, landing within 200 ms, nothing moving.
- T-PERF (§11.1): `each of the 60 cold mounts at 1440 is a new mount`, first paint 10.9 ms (1440) and 10.5 ms (1280)
  (≤ 50; load 6.76 and 5.92), a scrub frame 0.60 ms, a MORPH frame 2.60 and 2.40 ms (≤ 8), 202 nodes (≤ 400). In the
  state coverage: 192, 275, 220 and 201 nodes at rest under Devanagari labels, the unknown time, the polar place and
  reduced motion, first paint 10.9 to 12.5 ms; at Show how's step 2, 95, 275, 96 and 95 nodes, 7.4 to 12.8 ms.
- The noon scan (§11) with the Rāśi dṛṣṭi panel's D1 chart in scope: `at rest · unknown time: audited, measured …,
  scanned for noon values in both numeral systems, 0 failures`, and the same at Show how's step 2.
- The day ranges in the 112 px column: `unknown time at 1440: the 8 Advanced cells hold their day ranges inside their
  padding (the widest 84.5 px)`, the same at 1280.
- T-A11Y's record: 30 lines at rest on the reference chart, 35 under the unknown time, the drawing's group named in
  each. The rule line's room (`ruleRoom`): 152.5 px to spare at 1440, light and dark.

A third run checked the noon scan's scopes (§11), `$EV/e2e.sh $EV/port/c/runs/S11-w3-r3
E2E_STEPS=jaimini,instruments/karaka` (log `$EV/port/c/runs/S11-w3-r3.log`): `E2E PASSED (partial: boot, new-chart,
jaimini, instruments/karaka): 1103 checks, 0 failures, 128 screenshots`, with `the unknown time's noon scopes each find
one drawn element ([data-inst="karaka"]: 1; view section.jm-k: 1; view section.jm-kk: 1; view section.jm-d: 1;
aside.inspector: 1), and each chart panel its chart's labels (view section.jm-kk: 10; view section.jm-d: 10)`, at rest
and at Show how's step 2. Its figures: the reference chart's switches 41.7, 53.8, 43.3 and 54.5 ms, the unknown-time
chart's 39.1, 46.6, 37.0 and 49.7 ms (JA4 pending in 19, 18, 20 and 14 of 20); first paint 10.7 and 10.5 ms, 7.4 to
13.9 ms across the states; 201 nodes at rest.

The shots, looked at: the table under the unknown time (`karaka-unknown-table-1440-parchment-light`,
`karaka-unknown-table-1280-parchment-dark`) holds each two-figure range inside its column at both tiers; the Kārakāṃśa
rows draw the dotted rule under the codes and signs and under neither `D9` nor ` · `; the magnifier at 1280 light
(`karaka-tie-full-1280-parchment-light`) shows `×20000`, `under 1″` and a chevron at each open band end, 4 px inside its
frame (§13.4).

Unit tests (`$EV/check.sh` on the changed files, `$EV/check-49214`): `test/ui/instruments/karaka.test.ts` with the
stylesheet's `css-scope` and `tokens` tests, 541 of 541; `test/ui/jaimini.test.ts` and
`test/ui/inspector-unknown.test.ts`, 55 of 55; lint clean. Typecheck's errors were all in other packages' files
(`instruments/river/layout.ts`, `river.test.ts`, `orrery.test.ts`, `bhavesha.test.ts`); the check on the step after
its scope check (`$EV/check-46703`) passed typecheck whole, lint and the related tests.

### Review 1 of the S11 wave 3: the fixes

`$EV` as above. The fix's first runs, `$EV/e2e.sh $EV/port/c/runs/S11-w3-rev1fix-r1 E2E_STEPS=jaimini,instruments/karaka`
(1119 checks, 0 failures) and `…-r1m E2E_STEPS=instruments/karaka.motion` (286 checks, 3 failures), found two more
defects, each fixed and held by a test:

- The Kārakāṃśa card read `Sa  → D9Cp·Mo → D9Cp Aq Pi` (shot 119): with each varying fact a mark of its own, `D9 `
  and ` · ` stood as flex items, which trim their spaces, and the code before an arrow, now the last of its mark, kept
  its 20 px slot (§13.6). The e2e had passed it: its arrow gaps read a range's boxes, the slot among them, as ink. Its
  gaps are now the glyphs', and `D9` and ` · ` are held 2 px or more from the glyphs beside them.
- With the motion step's cold render a new mount (§11), derive-5, esc-rest and reduced-rest ended on DOMs whose graha
  labels listed `data-k` and `data-row` after `style`, pixels equal: their step poses carried `data-p` alone (§4). The
  view switch the step had used showed the same mount again and could not see it.

The reruns, `$EV/e2e.sh $EV/port/c/runs/S11-w3-rev1fix-r3 E2E_STEPS=jaimini,instruments/karaka` (log
`$EV/port/c/runs/S11-w3-rev1fix-r3.log`): `E2E PASSED (partial: boot, new-chart, jaimini, instruments/karaka): 1119
checks, 0 failures, 136 screenshots`; and `…-r2m E2E_STEPS=instruments/karaka.motion`: `E2E PASSED (partial: boot,
new-chart, instruments/karaka.motion): 289 checks, 0 failures, 128 screenshots`. The lines as printed:

- C21 (§2, §13.4): `11 June 1990 at 1280: Rāhu's labels drawn none; the circle titled "d is 16°12′37″, Ra’s degree in
  its sign. …"; the note "ranks hold within the assumed ±5 min · no change within ±2 h · 2 not drawn for want of
  room" (0 px over)`, its full words and the spoken list's last line `Not drawn for want of room: d 16°12′37″ of Ra;
  30° − d of Ra`, and at 1440 the note the words whole; `13 February 1990 at 1440: 1 magnifier inset(s) drawn` and
  nothing named; at 1280 `0 magnifier inset(s) drawn`, the note `… · 1 not drawn`, its full words and the spoken
  list's last line `Not drawn for want of room: the ×1000 magnifier of Ra and Me, 0°00′15″ apart`; each drawing's
  audit clean, Copy as text the spoken list.
- Varies per fact (§13.6): `1 March 1986 at 1440: the ladder's AK row Ve kl-g; its kārakāṃśa row Kārakāṃśa AK Ve D9
  Ta[varies]_ Ge[varies]_`, the card `1 of 1 codes and 0 of 2 signs plain; "D9" (16.0/3.2 px) outside every mark`, the
  same at 1280; the 1987 chart's card `"D9" (16.0/3.2 px), "·" (3.2/3.2 px), "D9" (16.0/3.2 px)`, its 13 arrows'
  gaps `3.0/3.0`.
- T-MOTION (§11): each of the 14 strips' cold render `a new mount (first paint n after n − 1, mount)`, and each last
  frame's DOM and pixels the cold render's, derive-5, esc-rest and reduced-rest included.
- T-PERF (§11.1): first paint 13.1 ms (1440) and 11.3 ms (1280) (≤ 50), a scrub frame 0.60 and 0.50 ms, a MORPH frame
  2.80 ms (≤ 8), at a load of 2.9 and 2.5.

The shots, looked at after the fixes: the card's Kārakāṃśa line reads `Sa → D9 Cp · Mo → D9 Cp Aq Pi`, the dotted rule
under `Sa`, `Cp`, `Mo` and `Cp Aq Pi` alone, light and dark (`karaka-unknown-karakamsha-1440-parchment-light`,
`-1280-parchment-dark`), and `Ve → D9 Ta Ge` on 1 March 1986, `Ve` plain; the 11 June 1990 card draws Rāhu's circle
and dashed line with no label beside them and the note names both (`karaka-left-rahu-1990-06-11-1280`, `-1440`); the
13 February 1990 card draws the ×1000 inset at 1440 and at 1280 none, with `1 not drawn` in its note
(`karaka-left-magnifier-1990-02-13-1440`, `-1280`); the derive-5 strip (`karaka-derive-5-0` to `-100`) carries no
Rāhu label away from his circle: `d 10°25′16″` and `30° − d` fade out at his old row and in at the new with the circle
and the line.

Unit tests (`$EV/check.sh` on every changed file, `$EV/check-25293`): typecheck and lint clean; `karaka.test.ts`,
`jaimini.test.ts`, `css-scope.test.ts` and `tokens.test.ts` 587 of 587 (`karaka.test.ts` 110 of 110).

### Review 2 of the S11 wave 3: the fixes

`$EV` as above. Each problem was reproduced first, in a probe or a run; the fixes and the tests that hold them are in
§2 (Rāhu's labels and the inset, the note, `30° − d`'s title), §4 (the SHIFT's birth line), §5 (the spoken list's
last line), §13.4 (the inset and the example) and §13.6 (the Kārakāṃśa head, a mark per fact, `saṃkrānti`). The fix's
first runs, `$EV/e2e.sh $EV/port/c/runs/S11-w3-rev2fix-r1 E2E_STEPS=jaimini,instruments/karaka` (1165 checks, 2
failures) and `…-r1m E2E_STEPS=instruments/karaka.motion` (289 checks, 2 failures), found three more, each fixed:

- With `varies` said inside each of the Kārakāṃśa card's marks, the code before an arrow was no longer its mark's last
  child, so `.gab:last-child` no longer took its 20 px slot away: the arrow stood 8.3 px after `Sa` (shot 119, `Sa  →`).
  The rule now takes the slot from the mark's last code (`.gab:nth-last-child(1 of .gab)`, jaimini.css); the e2e's
  arrow gaps caught it.
- Set past the inset first, `30° − d` on 13 February 1990 stood 128 px from Rāhu's tick and, at 1280, 6 px from his
  circle, and read as the circle's (shot 134), with room beyond the tick. A label now moves past an inset only where
  neither its own end nor beyond its own mark holds it (§2); a unit test holds 13 February at every wide width and the
  golden chart, and the e2e reads `30° − d` 3 px from the tick's stroke.
- The motion step's new birth-line check read a break under the faded `+1 h 24 min` as bare at 25 % (to seven) and
  75 % (to eight): the text stood over the break in the strip's shot, but its rendered box (y 89.14–101.14) is not the
  em box the scenes break a line about (88.95–101.06), and the check allowed 0.01 px. It allows 0.5 px now (§4); the
  unit test reads every hundredth of the eased progress.

The reruns, `$EV/e2e.sh $EV/port/c/runs/S11-w3-rev2fix-r3 E2E_STEPS=jaimini,instruments/karaka` (log
`$EV/port/c/runs/S11-w3-rev2fix-r3.log`): `E2E PASSED (partial: boot, new-chart, jaimini, instruments/karaka): 1167
checks, 0 failures, 140 screenshots`; and `…-r3m E2E_STEPS=instruments/karaka.motion`: `E2E PASSED (partial: boot,
new-chart, instruments/karaka.motion): 291 checks, 0 failures, 128 screenshots`. The lines as printed:

- Varies per fact (§13.6): `3 January 1986 at 1440: the Kārakāṃśa card's day marks each fact that varies (none; the
  engine's day: grahas hold, signs hold, so none); 1 of 1 codes and 1 of 1 signs plain`, its head untagged, the
  ladder's rows plain, T-EQ on 17 facts, the same at 1280; the 1987 chart's card at 1440 and 1280 `g s g s`, `"D9"
  (16.0/3.2 px), "·" (3.2/3.2 px), "D9" (16.0/3.2 px) outside every mark`, its 13 arrows' gaps `3.0/3.0`, heard as
  `Sa, varies with birth time in navāṃśa Cp, varies with birth time · Mo, varies with birth time in navāṃśa Cp Aq Pi,
  varies with birth time`.
- C21 (§2, §13.4): `11 June 1990 at 1280: Rāhu's labels drawn "30° − d" and "d 16°12′37″", nothing named`, the same
  at 1440; `30 June 1990 at 1440: … Rāhu's labels drawn "d 15°12′12″"; the note "… · Not drawn for want of room:
  30° − d of Ra" (0 px over)`, `the spoken list's last line "Not drawn for want of room: 30 degrees less d of Ra"`;
  at 1280 `"30° − d" (titled "d is 15°12′12″, not drawn for want of room. …")`, the note `… · 1 not drawn for want of
  room`, its full words `Not drawn for want of room: d 15°12′12″ of Ra`, the last line `Not drawn for want of room: d
  15 degrees 12 minutes 12 seconds of Ra`; `13 February 1990 at 1440: 1 magnifier inset(s) drawn (533.9–645.9; his
  tick at 520.9, the circle at 780.1), Rāhu's labels "30° − d" and "d 22°27′48″", "30° − d" at 481.4–516.9`, at 1280
  `(493.7–605.7; his tick at 480.7, …) … "30° − d" at 441.2–476.7`, nothing named; each drawing's audit clean.
- SHIFT (§4): `karaka SHIFT to sevenNoPitri: the birth lines both poses draw (x 1039.00) stand at full ink at 25, 50
  and 75 %, bare only under a text the frame draws (25 %: x 1039.00: 87.44–102.56 under a text at y 89.14–101.14)`,
  and to eight the same at 75 %.
- T-PERF (§11.1): first paint 15.9 ms (1440) and 14.8 ms (1280) (≤ 50), a scrub frame 0.70 and 0.70 ms, a MORPH frame
  3.60 and 3.20 ms (≤ 8), at a load of 7.7 and 7.0; the view switch p95 48.4 and 49.6 ms cold (≤ 150).

The shots, looked at after the fixes: the 1987 card reads `Sa → D9 Cp · Mo → D9 Cp Aq Pi`, each gap even
(`karaka-unknown-karakamsha-1440-parchment-light`, `-1280-parchment-dark`); 3 January 1986 reads `Ju → D9 Le` under an
untagged head, its D9 chart's own marks as before (`karaka-unknown-1986-01-03-karakamsha-1440`, `-1280`); 1 March 1986
`Ve → D9 Ta Ge`, the signs alone ruled; 11 June 1990 draws `30° − d` beyond his tick and d beside the circle
(`karaka-rahu-outside-1990-06-11-1280`, `-1440`); 30 June 1990 draws the inset whole, d beyond the circle at 1440 and
`30° − d` beyond his tick at 1280, the note naming the other (`karaka-left-rahu-1990-06-30-1440`, `-1280`); 13 February 1990
draws `30° − d` beside his tick, the ×1000 inset after it and `d 22°27′48″` by the circle, at both widths
(`karaka-magnifier-1990-02-13-1440`, `-1280`); the SHIFT strips keep the Changes column's birth line whole at 50 % both
ways, broken only under `+1 h 24 min` where it is drawn (`karaka-scheme-seven-25` to `-75`, `karaka-scheme-eight-25` to
`-75`).

Unit tests (`$EV/check.sh` on every changed file, `$EV/check-5788`): typecheck and lint clean; the given tests 551 of
551 (`karaka.test.ts` 115 of 115); the related tests 301 of 302, the one failure `jaimini.test.ts:662`, which pins the
Kārakāṃśa head's title to `UNDETERMINED_MARKED` where it is now `karakamshaTag(KARAKAMSHA_UNDETERMINED_MARKED, true)`
(a request, §12).

### The S11 wave 4: the open items, IK's requests and SCOPE C86

`$EV` as above. Each item was checked against the tree first; the ones still open are fixed here, each with its spec
delta and a test:

- The change marks' targets told nothing under the pointer. IK's wave-4 runs (`$EV/port/c/runs/IK-w4-b2rev2-r1.log`,
  lines 1443–1584) failed T-TIME six times, e.g. `the reference chart: … (1@5090154: the target under its centre,
  ev:1@5090154, tells "")`: the kit's `SceneSvg` now writes a target's own `<title>` child (`HitTarget.title`, IK.md
  §4), which replaced the `<title>` the ladder passed through `hitProps` as the rect's children. The layout now gives
  each change target its words with `titleHit` (§13.3); the unit test holds `title` equal to the target's name for every
  change target of eight charts at both wide widths.
- IK's wave-3 item 12, the hover wash (`kl-hov`): a selection or shared hover that changed while a tween ran (the
  restored focus REVEALs its graha one render after the step) left the tween planned from the old washes, so its frame at
  p = 1 differed from the commit. `poseChange` now plans a running tween again for the same model and step (§4); the
  unit test pins `retarget` for it, and none with no tween running.
- IK's wave-3 requests #5, #12 and #32: the rule names Rāhu and Ketu through `labels.name` (§3.1).
- IK's wave-3 request #6: `kārakāṃśa: Narasimha Rao` is kind `modern` (§3.1).
- SCOPE C86: a note rung whose own words end in a figure (`Show how · 4 of 5`) never takes `+N` after them (§2); the
  unit test reads every rung of the 18 January 1990 note at the least width, at rest and at each step, in Latin and
  Devanagari numerals, through the kit's guard (`plusAfterFigure`), with the old rung as its negative control.

Already done in wave 3's last fix and confirmed in this tree (no change): the Kārakāṃśa head tag by its own facts
(Jaimini.tsx `tagged`), its title naming the D9 chart's marks apart (`karakamshaTag`), one naming form per note
(`cardNote`), Rāhu's labels outside his span and the inset kept clear of his circle alone (`rahuCons`, `magnifierOf`),
the left-out items spoken in words (`leftOutSpoken`), `30° − d`'s title giving d, the §2 sweep and the §13.4 example,
the SHIFT's birth line, a tie's empty mark, a `varies` per mark, and `saṃkrānti`. The cold paths (SCOPE C59): `perf`'s
cold is `coldMount` and `viewSwitch`'s `freshTab` in every state.

The run, `$EV/e2e.sh $EV/port/c/runs/S11-w4-r2 E2E_STEPS=jaimini,instruments/karaka` (log
`$EV/port/c/runs/S11-w4-r2.log`; the first try, `…-r1`, stopped before any step on a syntax error in another lane's
`steps/instruments/strata.mjs`): `E2E PASSED (partial: boot, new-chart, jaimini, instruments/karaka): 1150 checks, 0
failures, 140 screenshots` (17 fewer than wave 3's last run: the kit's lib no longer counts report lines, such as `each
Unverified Badge … (no Badge)` 16 times, as checks, SCOPE C83). And `…-r2m E2E_STEPS=instruments/karaka.motion`:
`E2E PASSED (partial: boot, new-chart, instruments/karaka.motion): 291 checks, 0 failures, 128 screenshots`. The lines
as printed:

- T-TIME: `the reference chart: T-TIME, the Changes column's 1 marks (none merged) draw 1 events … each mark titled and
  a target`, and the same on the tie chart at full precision and under whole seconds, the 1980 chart (`7 marks (×2)
  draw 8 events`) and the unknown time (`8 marks (GK:1 ×3) draw 10 changes`).
- The rule line: `the rule line's tags [8 kārakas] (variant, heard "; in force:") [kārakāṃśa: Narasimha Rao]
  (modern, heard "; modern:")`; under the Devanagari labels at 1280, `the rule "Rule · Rank by degrees advanced in sign
  · राहु counted 30° − d · केतु excluded · BPHS 32.3–8" (sa-Deva runs: राहु, केतु; title "") names राहु and केतु, never
  Rāhu or Ketu`.
- C59: `each of the 60 cold mounts at 1440 is a new mount`, the same at 1280 and in every state of the state coverage;
  `at 1440 × 900 (cold) each run cold, every pending series a named exception that lands within its figure, and nothing
  moves`, the same at 1280 and with host B busy.
- Motion: `karaka esc-rest: the last frame's DOM is the cold render's`, `… pixels are the cold render's`, the same for
  `reduced-rest`; `karaka SHIFT to sevenNoPitri: the birth lines both poses draw (x 1039.00) stand at full ink at 25, 50
  and 75 %`, and back to eight.
- T-PERF (§11.1; figures under the shared machine's load, for the lead's quiet bench): first paint 16.7 ms (1440) and
  15.5 ms (1280) (≤ 50), a scrub frame 0.70 and 0.70 ms, a MORPH frame 3.40 and 3.20 ms (≤ 8), at a load of 6.4 and
  5.8; the view switch p95 46.9 and 49.8 ms cold (≤ 150).

The shots, looked at: `karaka-ak-change-1280-devanagari` reads `Rule · Rank by degrees advanced in sign · राहु counted
30° − d · केतु excluded · BPHS 32.3–8` under rows of शनि and राहु, the `kārakāṃśa: Narasimha Rao` chip drawn dashed
(the kit's `modern`) beside the solid `8 kārakas`; `karaka-view-1280-parchment-dark` keeps the whole rule line, `ranks
follow advancement ✓ · 1 more ✓`; `karaka-unknown-1986-01-03-karakamsha-1440` reads `Ju → D9 Le` under an untagged
head; the SHIFT's 50 % frame (`karaka-scheme-seven-50`) keeps the Changes column's birth line whole.

### Review 1 of the S11 wave 4: the fixes

`$EV` as above. Each problem was reproduced first; the fixes, each with its spec delta and a test:

- The magnifier's gap figure (item 1): `figureAt` walks from the tick past every stroke it meets, 4 px clear of each
  (§13.4). The review's probe (`$EV/s11-w4-r1/probe/magfig.probe.ts`, a copy of the reviewer's) over 1990 at 04:52
  Chennai now gives 7 insets and 7 figures at both 901 and 1061, none dropped with room (it gave 5 and 6 before). The
  unit test sweeps the same 365 days at both widths, pins `1990-06-30 at 901`, `1990-08-13 at 1061` and `1990-08-13 at
  901` (`Mo/Ra ×1000 0°00′17″`, `×1000 0°00′12″`, `×2000 0°00′12″`), and holds that the old two places fail there.
- The ±U wash beside a tick (item 6): a wash with full-height caps only where each cap stands 4 px clear of the tick's
  stroke (`CAP_CLEAR`, §13.4), else the bracket. The review's `triple` probe now finds 0 washes 6 to 9 px wide holding a
  tick (4 before); the unit test lists the brackets this turns from washes, exactly `1990-02-13 at 1061 6.39`,
  `1990-06-30 at 1061 6.39`, `1990-08-13 at 1061 6.39` and `1990-08-13 at 901 8.86`, and holds every capped end 4 px
  clear.
- The state coverage (item 2): five states, the second chart saved from `instrument-states.json` and opened on Jaimini
  through the open hook, the Cara kāraka table as the companion, T-EQ at rest and at the fold (§11).
- The Kārakāṃśa card's spoken clause break (item 3, §13.6), the note's live region in words (item 9, §4), each change
  target named in words by the events it marks (item 10, §13.3), and a selection made mid-tween (item 13, §11).

The run, `$EV/e2e.sh $EV/port/c/runs/S11-w4-fix1-r1 E2E_STEPS=jaimini,instruments/karaka` (a slot after 4325 s):
`E2E FAILED (partial: boot, new-chart, jaimini, instruments/karaka): 1819 checks, 4 failures, 140 screenshots`. The 4
are one read of the kit's, at rest and at the fold, each with its summary: `the state holds (the active tab's chart
read with no instant or place (window.__verify.activeChart gives jdUt undefined, place null); the second chart, Delhi
2000 (sample), is at JD 2451545.00000411 UT)`. The kit's lib reads `jdUt` and `place` from a hook that gives neither
yet (§12, IK); the Bhāveśa web fails the same line in `S17-w4-r3` and `S17-w4-r5`, and IK's own `IK-w4-b2rev0-r2` on
this ladder. Everything else under the second chart passes: `T-EQ, at rest · second chart: the instrument and its
companion agree on 17 facts` and `T-EQ, Show how, step 2 of 5 (the fold) · second chart: the fold and the table agree
on 8 grahas' degrees in their signs (Ra's at 30° less his advancement)`, with the audits, Copy as text and the timings;
the other four states pass at rest and at the fold. And `…-r1m E2E_STEPS=instruments/karaka.motion`: `E2E PASSED
(partial: boot, new-chart, instruments/karaka.motion): 301 checks, 0 failures, 135 screenshots`. The lines as printed:

- `30 June 1990 at 1280: each of the 1 inset(s) writes the pair's gap "0°00′17″" (titled "Mo and Ra are 0°00′17″ apart
  at the birth.")`, and the same at 1440; `30 June 1990 at 1280: the note's live region "MK and PiK may change within
  the assumed plus or minus 5 minutes · nearest change 34 seconds before the birth. Not drawn for want of room: d 15
  degrees 12 minutes 12 seconds of Ra" ends with the left-out item spoken (the drawn note hidden from the screen
  reader)`.
- `unknown time: the Kārakāṃśa card heard "Sa then Mo, varies with birth time" and "Sa, varies with birth time; in
  navāṃśa Cp, varies with birth time · Mo, varies with birth time; in navāṃśa Cp Aq Pi, varies with birth time"`.
- The accessibility tree: `img "AmK and BK: Mo passes Ra 1 hour 24 minutes 50 seconds after the birth"`.
- `karaka select-mid: the frame at p = 1's pixels are the cold render's`, `… the last frame's DOM is the cold
  render's`, `karaka select-mid: at step 1 with Sa selected and no hover`.
- T-PERF (§11.1; under the shared machine's load): first paint 12.0 ms (1440) and 11.7 ms (1280), a scrub frame 0.60
  and 0.60 ms, a MORPH frame 3.20 and 3.10 ms, at a load of 4.16 and 5.58; the view switch p95 46.5 ms cold and 57.2
  ms with host B busy.

The unit file: 119 of 119 (`$EV/check-71799`, and again with this section, `$EV/check-13525`).

The shots, looked at: `karaka-left-rahu-1990-06-30-1280` writes `0°00′17″` in the inset's PiK row, right of Rāhu's
bracketed tick, where review 1 found the row empty; `karaka-left-rahu-1990-06-30-1440` draws Rāhu's inset band as the
bracket (row 388: the 1 px --caution line from x 1064 to 1078 through the tick at 1069–1073, white above and below at
rows 380 and 396, where the review's shot had caps at 1064–1065 and 1077–1078 over a pale wash); the 13 February 1990
shots write `0°00′15″` beside its tick at both widths; `karaka-select-mid-p1` draws the selected Śani row's wash at
step 1.

### Review 2 of the S11 wave 4: the fixes

`$EV` as above. Each problem was reproduced first; the fixes, each with its spec delta and a test:

- The state coverage's inspector focus (items 1, 3, 4; §11): before each noon pass the step presses Enter on the first
  row held all day (MK's Me on the 23 August 1987 chart), checks one row pressed, and leaves the state with that row
  released.
- The day ladder's narrow range (item 5, §13.6): a range under `CAP_MIN` is the bracket, a 1 px line at the row's middle
  with 4 px caps; a range under `BAND_MIN` one cap. The unit test pins 1 March 1986's GK (Ju 8°16′–8°31′, 5.1 px at
  1440 and 3.8 px at 1280) as the bracket and its DK as a wash.
- The Changes column's zone caps (item 11, §13.3): a cap only where it stands `CAP_CLEAR` clear of the birth rule's
  stroke, never a stub; the unit test sweeps U 300, 600, 900 and 1800 s at 1061 and 901 (caps 0, 0, 2, 2).
- The wrapped ±U range (item 12, §13.4): a range that crosses a sign edge is its two pieces, each capped only at its
  own end, never at 0° or 30°; the e2e's T-ANG reads only the own ends; the unit test pins the 8 such cases of 1990 at
  U 1 h.
- The magnifier's inset (item 13, §13.4): its frame 4 px inside the rows' rules (`MAG_INSET_Y`), so no frame edge lies
  on a rule or a ladder leg; the unit test holds every edge 3 px clear, stroke edge to stroke edge.
- The rule line heard (items 9, 14, 18; §3.1): `whatSaid` says `30 degrees less d`, as the rows do; the drawn rule keeps
  `30° − d`.
- The spec's own wording (items 6, 15; §13.3): the example titles as the ladder writes them, and 18 px an hour.

The run, `$EV/e2e.sh $EV/port/c/runs/S11-w4-b2fix-r1 E2E_STEPS=jaimini,instruments/karaka` (a slot after 1970 s):
`E2E PASSED (partial: boot, new-chart, jaimini, instruments/karaka): 1833 checks, 0 failures, 140 screenshots`. The
lines as printed:

- `the noon scan's inspector focus: one row held all day pressed in the drawing (1)`, `karaka: the inspector shows a
  focus with its rows for the noon scan (Graha, 11 rows)` and the same under Devanagari numerals, then `karaka: at rest
  · unknown time: audited, held to T-EQ (1 checks), held to Copy as text = the spoken list, measured (first paint 12.8
  ms at 1440, 12.3 ms at 1280), scanned for noon values in both numeral systems (the companion, the inspector at a
  focus), 0 failures`, and the same at the fold; `karaka: state coverage of 2 declared views, segments and modes under
  second chart, labels=hi, unknown time, polar place, reduced motion`.
- `the rule heard "Rule · Rank by degrees advanced in sign · Rāhu counted 30 degrees less d · Ketu excluded · BPHS
  32.3–8"`.
- `unknown time, JA4: each role's holders in turn, changes, Advanced range and washes (within 0.01°) as the engine's day
  ladder`, its extents read from washes and brackets alike.
- T-PERF (§11.1; under the shared machine's load): first paint 12.3 ms (1440) and 11.6 ms (1280), a scrub frame 0.60
  and 0.60 ms, a MORPH frame 2.90 and 3.10 ms, at a load of 7.14 and 7.73; the view switch p95 45.6 ms cold and 57.1 ms
  with host B busy.

And `…-r1m E2E_STEPS=instruments/karaka.motion` (a slot after 865 s): `E2E PASSED (partial: boot, new-chart,
instruments/karaka.motion): 301 checks, 0 failures, 135 screenshots`.

The unit file: 124 of 124 (`$EV/check-17867`, and again with this section, `$EV/check-46388`).

The shots, looked at: `karaka-view-1440-parchment-light` draws the birth rule whole from the first row to the last at U
5 min, where review 2 found caps hard beside it (`|||`); `karaka-unknown-1986-03-01-1440` draws GK's Ju 8°16′–8°31′ as a
small bracket at the row's middle, where the review found two full-height caps 5 px apart; the tie shots draw each
inset's frame clear of the rule above and the ladder leg below, and the 13 February 1990 shot its frame clear of the
ladder's step above (BK to MK) and the row rule below (PiK/PK) (a white gap of 3 to 4 px each; this line named the
1990 shot's step and rule the other way round until detail-QA round 1, residue-89); the unknown-time shots at both
widths draw MK and PiK all day and the washes unchanged.

### The S11 close-out wave: the open items checked again

`$EV` as above. Each open item of review 2 of the S11 wave 4, and each request filed with this package, was read
against the files as they stand. All but two were done in the last fix of wave 4 or by their owners:

- The inspector at a focus for the noon scan (§11), `whatSaid` (§3.1), the day ladder's bracket (§13.6), the Changes
  column's caps (§13.3), the wrapped ±U range (§13.4), the inset's frame (§13.4) and the spec's own wording (§13.3):
  each holds in the files and in the run below.
- IK's: `ChartFacts` gives `jdUt` and `place`, the checks' separator is drawn and not heard, and the rule line takes
  `whatSaid` (§12, each marked landed). The rule names Rāhu and Ketu in the label mode, and the kārakāṃśa tag is kind
  `modern` (§3.1). The project typecheck passes.
- The lead's plan wording (§12): landed.
- SCOPE C102 holds for the ladder as built: under a seven-kāraka scheme the Badge stands after the scheme tag it
  qualifies, and the modern author's tag comes after it (`[7 kārakas, no PiK] [Unverified] [kārakāṃśa: Narasimha
  Rao]`). Detail-QA round 1 (jaimini-66) found the rung that moves the scheme tag: at 1280 × 800 and 200 %
  zoom the Badge stayed drawn after the `what` box. SCOPE C144 moves it with the tag (§3.1).

Done in this wave:

- IKe's request (IK.md §14): the step's own wait for Copy as text at rest (`copyIdle`, after each of its five
  `copyEqualsSpoken` calls) is gone, since `copyEqualsSpoken` waits for the button at rest and checks it itself.

Still open: the hub's `e2e.sh` (§12).

The run, `$EV/e2e.sh $EV/port/c/runs/S11-w5-r1 E2E_STEPS=jaimini,instruments/karaka` (a slot after 635 s):
`E2E PASSED (partial: boot, new-chart, jaimini, instruments/karaka): 1833 checks, 0 failures, 140 screenshots`. The
lines as printed:

- `karaka: state coverage of 2 declared views, segments and modes under second chart, labels=hi, unknown time, polar
  place, reduced motion`. Before each noon pass, `the noon scan's inspector focus: one row held all day pressed in the
  drawing (1)` and `karaka: the inspector shows a focus with its rows for the noon scan (Graha, 11 rows)`, and the
  same under Devanagari numerals. Then `karaka: at rest · unknown time: audited, held to T-EQ (1 checks), held to Copy
  as text = the spoken list, measured (first paint 16.1 ms at 1440, 14.2 ms at 1280), scanned for noon values in both
  numeral systems (the companion, the inspector at a focus), 0 failures`, and the same at the fold.
- `the rule heard "Rule · Rank by degrees advanced in sign · Rāhu counted 30 degrees less d · Ketu excluded · BPHS
  32.3–8"`.
- Copy as text: `karaka: Copy as text back at rest within 5 s of its press` 21 times, and 4 times for the noon scan,
  with no wait of the step's own.
- T-PERF (§11.1; measured while many agents ran): first paint 13.4 ms (1440) and 16.4 ms (1280); a scrub frame 1.10
  and 0.70 ms; a MORPH frame 3.30 and 3.20 ms, at a load of 14.5. The cold view switch at 1440 × 900 had a p95 of
  53.9 ms.

The unit file passes 124 of 124 (`$EV/check-31838`: typecheck, lint, the unit file and its related tests).

The shots, looked at:

- `karaka-view-1440-parchment-light`: the birth rule is whole at U 5 min, with no caps beside it.
- `karaka-unknown-1986-03-01-1440`: GK's Ju 8°16′–8°31′ is a small bracket at the row's middle.
- `karaka-magnifier-1990-02-13-1280`: the inset's frame stands 3 px clear of the ladder's step above it (BK to MK) and
  of the row rule below it (PiK/PK).
- `karaka-ak-change-1280-devanagari`: the rule line reads `राहु counted 30° − d · केतु excluded`.
- `karaka-unknown-1440-parchment-light`: MK and PiK are held all day, and each role's wash is one stretch.
