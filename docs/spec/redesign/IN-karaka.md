# IN-karaka: the Kāraka Ladder (T1-07, Jaimini view 7)

Status: written by Wave 2A package S11 (phase 2A-2, the base instrument; `docs/plan/INSTRUMENTS-PORT.md` §6.3) before
the code it describes. It is the display-spec delta of INSTRUMENTS.md T1-07 as built in the app, for INT to fold into
`docs/plan/DESIGN.md` and `docs/spec/display.md` (2B). Where it differs from T1-07, the reason is given. The JA1–JA4
layers (the Δ time line and swap diamonds, the ±U washes, the alternate scheme column, the unknown-time day ladder)
are phase 2A-4 and are absent here, never placeholders (INSTRUMENTS-PORT §2.7).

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
ladder repeats and the measured P (717 at 1440, 557 at 1280). The amendment is requested of the lead (§12).

- Card height 76 + body; body = header 28 + 28 × max(8, rows) + kārakāṃśa 28 + axis 20 (300 with eight rows, the card
  376, as T1-07). A seven-kāraka scheme keeps the eight-row height (its eighth slot empty), so a scheme change never
  resizes the card; a tie adds a row per extra holder.
- Columns of the body, width W: Kāraka 64 · Graha 96 · Advanced 92 · 16 · plot P = W − 340 · Margin 72. At the app's
  1440 window the view is 1089 px wide and the card's body 1057 (P = 717); at 1280 the body is 897 (P = 557). Under
  W = 700 (P < 360: a zoomed window) the narrow form drops the Advanced column and the graha's name (Kāraka 44 · Graha
  40 · 12 · P = W − 160 · Margin 64); the least width is 368 px (`data-min-w`). T1-07's column head `Δ` is `Margin`:
  the bundled faces have no U+0394 (the e2e's glyph coverage check).
- Text: row texts 11 px (the kāraka key 500 `--text-2`, the AK row's 600 `--text-1`; the graha abbreviation 600 and its
  name 400 `--text-1`, or, where the labels are names alone (Devanagari), the name 600, as the table and the kārakāṃśa
  row write it; the advancement 400 `--text-1`; the margin and `tie` 400 `--text-3`), all tabular; header, axis
  and construction texts 10 px 400 `--text-3`. Texts start 6 px inside the row's edges, so a row's focus ring (2 px)
  keeps 4 px from every glyph.
- Rails (review round 2): every graha name starts on one x, the Graha column's left edge plus the widest graha
  abbreviation of the label script (600 11 px) plus the 4 px word gap, as the companion table sets its names in one
  column; a name never starts where its own abbreviation happens to end (`Sa Śani` and `Mo Candra` were ragged by the
  abbreviations' widths). The kārakāṃśa row's value starts on the Graha column's edge where its label leaves the 4 px
  word gap before it (always in the wide form: the label is 52.5 px at 10 px, so 5.5 px are left), else 8 px after the
  label (the narrow form, whose 44 px Kāraka column cannot hold the label).

## 2. Geometry (F6)

- Frame `kl`: F6, x = x₀ + P·d/30 with x₀ = 268 (wide) or 96 (narrow). The axis is the ladder's own, on `kl`: its
  line in the frame ink, a 5 px tick and a label every 5° (T1-07; the kit's `ruler` labels every 10°, so it is not used
  here), the labels in the display's numerals, and a 3 px tick every 1° where a degree is 4 px or more; its line is the
  top of the body's last 20 px (Show how 1 reads its strip there instead, §4). Every tick names the frame, so the
  audit reads it back.
- Rows of 28 in the table's order: one row per assignment of `karakas.assignments`, in its order (a tie's holders each
  have a row; a vacant role a row). Under `sevenNoPitri` the table writes a vacant Pitṛkāraka row after MK
  (`KARAKA_VACANT_NO_PITRI`), so the ladder draws it there too, `vacant` with no tick (T1-07: the table's rows, in its
  order; T-EQ): eight rows, against §6.3's `rows = assignments.length` for that scheme alone. A tick is the kit's
  `rulerMark` (`.inst-tk`, 2 px here) from 6 to 22 px down the row at the engine's `advancement` (Rāhu's too: 30° − d
  is never recomputed).
- Margin staircase (`.kl-mg`, 1 px `--text-3`): from each tick's foot down to its row's lower boundary, along the
  boundary to the next assigned row's tick x, and down to that tick's head (through a vacant row between).
- Margin column, right-aligned: the margin to the next assigned row, the difference of two engine values, truncated:
  to the minute from 1′ (`1°16′`), to the second under 1′ (`0°00′41″`, spoken `41 seconds`), and `under 1″` under one
  second (spoken `under 1 second`), so a margin is never written `0°00′` (review round 2: `0°00′` read as a zero that
  is not one, in a few percent of charts). `tie` when the next assigned row holds the same kāraka (the engine's tie,
  which the row's name says: `tie with Mo`); nothing on the last row or a vacant one. The last holder of a tie draws its
  margin to the next assigned row, and its name says both (`tie with Mo, margin to the next 11 degrees 2 minutes`). Tie
  rows stand within 1″ of each other under the tie precision `arcsecond`, so their ticks are at most P/108000 px apart.
- `under 1″` and the classical tie (review round 2). Under the default tie precision (`full`, Settings `Kāraka tie
  precision` · `Full precision`) the engine ranks by the full figures, so two grahas whose advancements are the same
  to the whole second are ranked apart and no `KARAKA_TIE` is raised; Bṛhat Parāśara Horā Śāstra 32.3–8 compares
  degrees, then minutes, then seconds, and would call them tied (jaimini-misc §6.1, Tie precision). Where the two
  advancements are the same to the whole second (equal `floor(adv × 3600)`), the margin's title says so: `The two
  advancements are the same to the whole second and differ by less than 1″: the engine ranks them at full precision.
  Compared in degrees, minutes and seconds, as the classical rule does, they tie; the tie precision setting “Whole
  seconds of arc” ranks them so (jaimini-misc section 6.1).` (Latin letters only: an SVG `<title>` takes its text's
  `lang`, DESIGN I8); the row's name ends `margin to the next under 1 second, the same to the whole second`. Otherwise
  the title is `The two advancements differ by less than 1″.` The unit case: JD 2447030.5325196506 on the reference
  place (23 Aug 1987 06:16:49.7 IST), default settings: AmK Ra and BK Mo, both `19°34′54″`, 0.22″ apart; under
  `arcsecond` the same instant is the engine's AmK tie with BK vacant. The e2e makes the same chart at 06:16:49 IST,
  whole seconds, which gives both cases (the engine at 06:16:49: Ra 70494.599″ and Mo 70494.030″; at 06:16:51 Mo has
  passed Ra).
- `tie` links the engine's `KARAKA_TIE` warning (T1-07): its title is that warning's content, `Mo and Ra have the same
  advancement, 19°34′54″: both are AmK; BK has no graha. The engine warns of this tie (jaimini-misc section 6.1)` (the
  unit test's tie at JD 2447030.5325196506 on the reference place, tie precision `arcsecond`). The grahas come from
  `data.planets`, the kāraka and the vacant roles from `data.karaka` and `data.vacant`, and the figure is the holders'
  advancement as the Advanced column writes it. It names the grahas by their codes, not the message's English
  and IAST names: an SVG `<title>` takes its text's `lang`, and `tie` is an English word, so an IAST name in it would
  stand untagged (DESIGN I8). The message itself is the companion table's `tie` tag title, and the sthira kāraka
  advice is the vacant row's own text (below).
- Rāhu (eight-kāraka scheme): an open circle r 2.5 (`.kl-ra`) at its degree in the sign d (`bodies.Ra.degInSign`, a
  frame-tagged mark), joined to its tick by a dashed 2/2 `--chart-line` construction line (`.kl-cons`) at the row's
  middle; `d 10°25′16″` beside the circle and `30° − d` beside the tick, each inside the gap between them, the line
  broken 3 px about each; a label that does not fit the gap is left out (the spoken list keeps it).
- Rāhu's figures (ruling of this note, review round 1): every figure is truncated as computed (DESIGN §2.2). The
  advancement is the engine's 30° − d at full precision, then truncated (19°34′43.4″ → `19°34′43″`); d is truncated on
  its own (10°25′16.6″ → `d 10°25′16″`). The two printed figures therefore sum to 30° when d falls on a whole second and
  to 1″ less otherwise, never more. Neither figure is altered to make the sum exact: `d` rounded up would no longer be
  truncated and would contradict the table's Rāhu title and the inspector, and an advancement recomputed from the
  printed d would no longer be the engine's. The convention is stated where the two figures stand together: the title
  of both construction labels (`Each figure is truncated as computed: Ra’s advancement is 30° − d at full precision,
  then truncated, so it and d as written sum to 30° or to 1″ less.`), Rāhu's row name and Show how step 4's (`…, each
  figure truncated as computed, so the two sum to 30 degrees or 1 second less`), and the companion table's Rāhu cell
  title (`…; each figure is truncated as computed, so the two sum to 30° or to 1″ less`).
- A vacant role (`--text-3`): after a tie, `vacant · use` and `sthira kāraka` (T1-07, the IAST run its own text,
  `sa-Latn`); under `sevenNoPitri`, the Pitṛkāraka row reads `vacant · not in this scheme`. The words start in the
  Graha column and run over the Advanced column, which a vacant row leaves empty; they end at least 4 px before the
  plot. Where they would not (the narrow form), the row reads `vacant` alone and its name says the rest
  (`AmK, vacant after a tie: use the fixed (sthira) significator`; `PiK, vacant: this scheme has no PiK`). The
  companion's row reads `vacant after a tie: use the sthira kāraka` (`KARAKA_VACANT_TIE`): it says to use the sthira
  kāraka and names none, as the engine's `KARAKA_TIE` message does.
- Kārakāṃśa row: `Kārakāṃśa` then, per candidate of `karakamsha.candidates`, `AK Sa` + the shared arrow (the `arrowr`
  icon's path, drawn as a stroke, SCOPE W3) + `D9 Cp`, with the sign's name after it when there is one candidate,
  candidates set off by ` · `.
- Faint row rules (`.kl-rr`, `--line-faint`) under the header and each row, as the table's.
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

`Rule · Rank by degrees advanced in sign · Rāhu counted 30° − d · Ketu excluded · Bṛhat Parāśara Horā Śāstra 32.3–8`
(under a seven-kāraka scheme `Rāhu and Ketu excluded`), then its tags, in this order. The source is the rule's
published one, named in full as `model/sourceNames` writes it (`bphs('32.3–8')`: rank by the degrees, then minutes, then
seconds traversed in the sign; Rāhu's longitude in the sign deducted from 30; jaimini-misc §6.1 quotes it), as the
Kakṣyā Field's rule line names its texts; review round 1 printed the app's own spec section (`jaimini-misc section
6.1`), which a jyotiṣī cannot look up. The spec section stays the provenance of the engine's messages the card quotes
(the `tie` and `under 1″` titles). T1-07's `jaimini-misc §6.1` is to be amended (§12). The kit's rule line has no title
for its source (`RuleLineProps.source` is a string), so the spec section is not repeated there. Under Devanagari
numerals the rule's figures follow the display (`३०° − d`), and the verses keep Latin digits, as every source citation
in the app does (`BPHS 29` on the Ārūḍha card's head); the e2e's numerals check exempts the book named in full as it
exempts `BPHS <n>`.

- The scheme, in one wording with the companion's head (W17; `KARAKA_SCHEME_TEXT`, `model/jaiminiView.ts`): `8 kārakas`,
  `7 kārakas, no PiK` (`sevenNoPitri`), `7 kārakas, MK/PK` (`sevenMatruPutraSame`), in the display's numerals, kind
  `variant`, its title the scheme in full (`Eight cara kārakas, Rāhu included (Bṛhat Parāśara Horā Śāstra
  32.13–17).`). T1-07's
  `[scheme <karakas.scheme>]` would print the engine's identifier (`sevenNoPitri`); the Settings option labels it
  `Seven, no Pitṛkāraka`.
- `Unverified` (kind `unverified`, W6), where the engine raises an `UNVERIFIED_RULE` warning whose source is
  jaimini-misc §6.1 (the two seven-kāraka schemes, `jaiminiSettingWarnings`): its title `Unverified: <why> (<the
  warning's source>).`, the shared tooltip grammar, the source's `§` read as `section`. The reason is in words
  (`KARAKA_SCHEME_WHY`), never the engine's message, which names the scheme by its settings id (`Cara kāraka scheme
  sevenNoPitri (B.V. Raman attribution) is UNVERIFIED.`): `the seven-kāraka scheme without a Pitṛkāraka is attributed
  to B. V. Raman, Studies in Jaimini Astrology, pp. 6–9, by secondary sources only (jaimini-misc section 6.1, section
  15.4)`; `Bṛhat Parāśara Horā Śāstra 32.13–17 says that some take the Mātṛ and Putra kārakas as one; reading that as
  a seven-kāraka scheme is an interpretation (jaimini-misc section 6.1)` (after jaimini-misc §6.1's notes on the two
  schemes); a scheme with no words, `the engine flags this kāraka scheme unverified`. The companion's head
  carries the shared Unverified Badge with the same title.
- The kārakāṃśa rule from `karakamsha.ruleId` (INSTRUMENTS §1.9 names `KarakamshaInfo.ruleId` as a provenance source;
  T1-07 `[<karakamsha.ruleId>]`), in words: `kārakāṃśa: Narasimha Rao`, kind `variant`, its title `The kārakāṃśa as
  P. V. R. Narasimha Rao defines it, following Sanjay Rath: the navāṃśa sign of the Ātmakāraka at its actual
  longitude, Rāhu’s included (P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 7.3.6; Bṛhat
  Parāśara Horā Śāstra 33.1; jaimini-misc section 6.2).` (jaimini-misc §6.2: the id names the tradition, PVR
  following Sanjay Rath; the sources named in full as `model/sourceNames` names them). The id itself is never shown
  (plan-redesign §3.1; the e2e's developer-string audit reads `pvr`, a varga method id, and `§` as developer strings;
  the first pass of fix round 1 printed `rath-pvr`, and the id in the title). An id the app does not know reads `kārakāṃśa: another
  rule`, its title `The engine reports a kārakāṃśa rule the app has no words for.`

Every space in a tag is a no-break space (`tagWords`, `instruments/karaka/layout.ts`): a tag is one chip that never
wraps, and the rule line sets it as a flex box in which each IAST run is a flex item of its own, so an ordinary space
at that item's edge is dropped (`8kārakas`, `kārakāṃśa:Narasimha Rao` in fix round 1's shots; §12 IK). The companion's
head keeps ordinary spaces; the words are the same.

The spoken list's first line says the same in Latin letters (§5): `Ranks by degrees advanced in the sign, 7 roles, no
PiK, unverified`.

## 4. Derive (fold replay, `D`)

Five user-advanced steps, each a cold layout of its own (the step is the instrument's per-tab `mode`, `derive-<n>`, so
a view or tab switch returns to it). Rows below are the participants (the grahas named in the assignments) in the
order Su Mo Ma Me Ju Ve Sa Ra, or the twelve signs.

1. Each graha in its row at its longitude on a 0–360° strip: frame `kl-strip` (F6 with P/12, x = x₀ + P·λ/360), the
   twelve sign boundaries drawn in the header with their abbreviations (left out where one would not fit its 30°), on
   the header's one baseline: the abbreviations are centred between two boundaries, and the boundaries start 6 px above
   the header's lower edge, under the texts' descent. The axis reads the strip, never 0–30°: a 5 px tick at each sign boundary on `kl-strip`, labelled every 30°, or every
   60° or 90° where the labels of 30° would not fit (`0°` … `360°`, in the display's numerals).
2. The strip folds into the twelve signs: twelve rows of 28·max(8, rows)/12 px, each graha at its degree in the sign
   in the row of its D1 sign (`vargas.charts.D1.positions[p].sign`; the renderer derives no sign), the sign in the
   Kāraka column and its grahas in the Graha column. A sign row (18.7 px with eight rows) is under the 24 px a target
   needs, so a run of adjacent occupied sign rows is one target (`s:<first sign>`), and a row alone grows into the
   empty rows beside it: no two targets overlap. Ticks of one sign row less than 3 px apart (Ve and Su in Le, 1.9 px
   at 1440, would draw as one 2 px bar) are set in lanes: each run of such ticks shares the row's 3 px-inset height in
   equal lanes 1 px apart, in degree order from the top, so every graha keeps a tick of its own. A sign row's grahas are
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
   (Txt tags its IAST word); its spoken form, a bare `<li>` that cannot tag a run (§5), `sorted by degrees advanced:
   the ranks of the roles`.

`D` (or the card's `Show how` button, `Next step` once a step is showing) goes on a step, `⇧D` back, `esc` returns to
rest; from step 5 `D` returns to rest, at once. The targets follow the step: the rank rows at rest and at step 5
(`r<i>`), the participants' rows at steps 1, 3 and 4 (`g:<graha>`), the sign rows' runs at step 2. The roving cursor
follows its graha across a step (review round 2: it was kept by index, so ↓ to AmK Ra and then `D` landed on Mo): the
target of the graha the cursor is on in the new step (`followKey`, layout.ts): `g:<p>`, the run `s:<first sign>` holding
its sign, or the first rank row `r<i>` that names it; from a run, its first graha in the order the row lists them; from a
row that names no graha (vacant, or a holder undetermined), the same index as before.

Each change is a DERIVE tween (`--dur-explain`, 480 ms) of the drawn poses, planned once from the two cold scenes
(`motionPlan`, layout.ts; review round 2 found labels printed over one another, an old and a new value standing
together for most of a step, and Rāhu's moving tick striking through `30° − d`):

- Each graha's tick moves from its line in one pose to its line in the next. A tick in one pose only is drawn at the
  start only (it leaves with its pose) or at the end only.
- A text that keeps its words, anchor and place stays. A text that keeps its words and anchor but moves (a graha's
  label going to its new row) moves with the ticks, unless at some point of its path it would come within 1 px
  (INSTRUMENTS §1.3) of another text then drawn, or a tick would cross it: then it is a changed label.
- A changed label (new words, a text of one pose only, or a mover demoted above) cross-fades in `--dur-fast`
  (INSTRUMENTS §1.6): the old one fades out over the tween's first 120 ms and the new one in over its last 120 ms, so
  the two never stand together. A label that a moving tick would cross while it fades goes at the start, or comes at
  the end, at once: Rāhu's `d …` and `30° − d` come with his tick's arrival at step 4 and go with its departure.
- The other marks (rules, the axis's ticks, the margin staircase, the sign boundaries, Rāhu's circle and dashed line)
  are of a pose: those both poses share stay, the old pose's go when the ticks leave, the new pose's come when they
  arrive.
- Under a SHIFT (a scheme change, `--dur-shift` 320 ms) the same plan. Reduced motion: discrete steps.

The unit test holds every frame at 25, 50 and 75 % of the tween's time (and a finer sweep) to the audit's overlap check,
and no tick of a frame crosses a text of it.

The step's caption is the card's note (`Show how · 2 of 5 · …`, a polite live region), the graha names in it as
codes. Under an unknown birth time Show how is disabled (`aria-disabled`, title `Show how needs a birth time`), and the
note reads `Birth time unknown: no advancement is drawn`. The disabled button differs from the enabled one by more than
its ink (colour is never the only signal): its 1 px ring is dashed (`--line-strong`), where the enabled button's is
solid, and its hover draws no wash.

Scheme change (Settings `jaimini.karaka.scheme`, 7 ⇄ 8): once the recomputed chart is drawn, the rows re-sort with a
SHIFT tween (`--dur-shift`) from the old rows to the new; under reduced motion the change is instant.

## 5. Keys and accessibility

One Tab stop: the rows are roving hit targets (`role="button"`, `aria-pressed` when its graha is the tab's focus
object), `↑`/`↓`/`Home`/`End` move, `Enter` or `Space` makes the row's graha the focus object (shared with the whole
tab, ChartTab.selection) or clears it, `D`/`⇧D`/`esc` as §4 (single keys under D29; `esc` only while Show how is open,
so at rest it reaches the shell). A row's name, kārakas and grahas by their codes (Latin letters only: a hit target's
`aria-label` and the card's spoken `<li>` cannot tag an IAST run, NORTH-STAR A11Y-008): `AK, Sa, advanced 20 degrees 51
minutes 35 seconds, margin to the next 1 degree 16 minutes` (`tie with Mo` on a tie, and on its last holder `, margin
to the next …` as well; `AmK, vacant after a tie: use the fixed (sthira) significator`, the sthira kāraka in English
words with `sthira`, which has no IAST mark; `PiK, vacant: this scheme has no PiK` under `sevenNoPitri`; under an
unknown time `holder undetermined` or `advancement undetermined`, `the birth time is unknown`; Rāhu's row ends `…, 30
degrees less its 10 degrees 25 minutes 16 seconds in the sign, each figure truncated as computed, so the two sum to 30
degrees or 1 second less`), numbers in the display's numerals. A row whose holder is undetermined names no graha: its
target is `role="img"` with no `aria-pressed`, `Enter`, `Space` and a click select nothing, its texts and target carry
no `data-p`, and it is left out of the hover link and the selection wash (§6), so nothing in the card points at the
noon holder its words withhold. The spoken list (Copy as text) has the rule (§3.1), a line per row, the kārakāṃśa
(`D9 sign of the AK, Sa: Cp, as Narasimha Rao defines it, following Sanjay Rath`), the checks (or `checks not run: the
birth time is unknown`), and the Show how step with its caption's spoken form; every line, at every step, is in Latin
letters (the unit test reads steps 0 to 5 and Copy as text; review round 2 found step 5's `kāraka` in a bare `<li>`).
A margin under 1′ is spoken in seconds (`margin to the next 41 seconds`), one under 1″ `under 1 second` (§2).

Names in Latin letters (A11Y-008, review round 2): the drawing's group is `Ladder of the roles, ranked by degrees
advanced in the sign` (the card's heading, a tagged IAST run, names the instrument; the group's `aria-label` cannot tag
one, so it does not repeat `Kāraka`), and the Show how button's name is `Show how, step 2 of 5: next` in the display's
numerals, as the visible caption writes them.

## 6. Companion link (T-LINK)

The table's rows carry `data-k` and their graha buttons `data-graha`. The link is the app's shared hover (display §9.1:
one hovered graha for the tab): a hover on a ladder row sets its graha, and a table row's hover sets its first graha;
every ladder row and table row of the kāraka the hovered graha holds is marked (`kl-on`, `--bg-hover`; a selected
table row keeps its accent wash). A click or Enter on either selects the graha in both and in the inspector; a hover
selects nothing. A ladder row whose holder is undetermined (§7) takes no part: hovering or selecting the noon holder
anywhere marks no ladder row for that role, and the row's own hover sets nothing; the table's row of that role names no
graha either (§7), so its hover sets nothing and no selection washes it.

## 7. Unknown birth time (R-K, R-U, W16)

Until JA4 ships: no tick, staircase, Δ or Rāhu construction is drawn. A role's holder is decided per item (W14,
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

`steps/jaimini.mjs` holds every card title of the view to one face; an instrument card's title is the kit's (Inter 600
13 px, INSTRUMENTS §1.3), so `titleFaces` holds `.inst-t` to 600 and the panels' titles to 500, and reads the kit's
Devanagari gloss (`.inst-deva`) as it reads the panels' (`.deva-gloss`). Nothing else in the step changes.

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

## 11. e2e

- `steps/instruments/karaka.mjs` makes four charts of its own (the reference chart, 23 Aug 1987 04:52 Chennai,
  Asia/Kolkata, whose AK is Sa; the same day with the time unknown; Tromsø 1995 for the polar state; the same day at
  06:16:49, the tie chart of §2) and closes on the tab it began on. A cold mount is a view switch away and back by the view keys (`1`, then `7`; the Activity shows the
  mount again and it registers anew), its audit settled before T-PERF reads the node count.
- The first step reads the rule line's tags against the companion's head (one scheme wording, the kārakāṃśa rule in
  words with no engine id or `§` in its text or title, no Unverified under eight, each space at a tag's run boundary
  drawn at 1.5 px or more); the scheme step reads, under each seven-kāraka scheme, the Unverified tag and the
  companion's shared badge with one title, which says why in words (no settings id, no `§`), runs the developer-string
  audit, and reads the PiK row's `vacant · not in this scheme`; the unknown-time step reads
  that each row whose holder is undetermined names no graha in its target or texts and that a click or Enter on it
  selects nothing, that the rule line runs no check, and that the disabled Show how's ring is dashed. T-EQ compares
  each role's holder on both sides (`g:<kāraka>`: the grahas, `undetermined` or `vacant`) and keys an undetermined
  holder's advancement by its kāraka alone on both sides. The same step reads the Kārakāṃśa card's Ātmakāraka and
  kārakāṃśa against the ladder's AK row and kārakāṃśa row (`undetermined` on both or on neither, §7), and the Rāśi dṛṣṭi
  and Kārakāṃśa charts' Lagna lines (their centre captions): under the unknown time they name no degree (§12, S13, the
  ChartView owner: this check fails until that request ships).
- The tie step (review round 2) makes the tie chart (06:16:49 IST: Ra 70494.599″, Mo 70494.030″, both `19°34′54″`,
  0.57″ apart): under the default tie precision AmK Ra and BK Mo are ranked, the AmK row's margin reads `under 1″`,
  titled as the same to the whole second, its row named `…, margin to the next under 1 second, the same to the whole
  second`, with no `tie`, no vacant row and no `0°00′`, and T-EQ holds. Under `Whole seconds of arc` (Settings `Kāraka
  tie precision`, restored to `Full precision` after) it reads the engine's AmK tie (Mo and Ra), the `tie` title naming
  them in codes (`Mo and Ra have the same advancement, 19°34′54″: both are AmK; BK has no graha. …`), the vacant BK
  row's words ending 4 px or more before the plot, T-EQ with the table, and the kit's audit at 1440 (light) and 1280
  (dark), each shot.
- The Show how walk also holds the cursor to its graha (§4): ↓ to `r1`, then `D` six times lands on that row's graha's
  target at steps 1, 3 and 4 (`g:<p>`), on the run that holds its sign at step 2 (its name lists the graha), and on
  `r1` at step 5 and back at rest.
- State coverage declares two modes, at rest and Show how step 2 (the fold, the step with the most targets); the five
  steps are each audited at the default state as well. Under the unknown time the second mode checks that Show how is
  disabled and the ladder stays at rest. Its noon scan reads T1-07's scope: the card, the table and the inspector. The
  view's two charts (Rāśi dṛṣṭi and Kārakāṃśa) are not in it: their tokens carry W14's marked working values (the
  degree with the Varies mark and its spoken words), which the kit's scan cannot tell from an unmarked noon value (run
  S11-fix2-r1 flagged `Su … 5 degrees 55 minutes` and the like from the charts' token names). Their unmarked Lagna
  line is read by the unknown-time step instead (above).
- `steps/instruments/karaka.motion.mjs` runs under Playwright's clock: a frame strip (0, 25, 50, 75 and 100 % of
  `--dur-explain`) for each Show how step forward, back (`⇧D`) and `esc`, and for each scheme change (`--dur-shift`),
  each last frame compared with a cold render in DOM and pixels; the keys go to the Show how button, which then lets
  the focus go (its ring stands 2 px into the card's body, and the cold render has no focus). Under reduced motion
  the motion layer stays empty and the step is drawn at once.

## 12. Requests (files this package does not own)

- S1, `src/renderer/src/components/Inspector.tsx` (blocks this package's state coverage): under an unknown birth time
  the inspector prints noon values, which R-K forbids in the instrument, its companion and the inspector (T1-07
  States; INSTRUMENTS-PORT §6.3 States). On the step's unknown-time chart (23 Aug 1987, Chennai, time unknown) with
  nothing selected: the Birth block's Lagna `Ge 3°16′ Mṛgaśirā 3` under `time unknown` (the noon Lagna; on Chennai
  1980 too) and its Lagna lord `Ma … Le 6°35′` (Mars at noon), and Special points' Indu Lagna `Le 22°25′` (the
  Moon's noon degree in its sign, Cn 22°25′). Under `unknownTime`, print each as its day range where the engine gives
  one, else `undetermined` in the Varies mark (R-U, W16). The ladder's `noonScopes` (the card, the table, the
  inspector) stay as they are; its state coverage fails on these alone, the card and the table carrying none.
- IK, `src/renderer/src/instruments/kit/format.ts` (`noonScan`): the scan reads only the grahas' arcs
  (`Object.keys(unknownTime.arcs)`), so the noon Lagna, the most time-sensitive value, and the special lagnas that
  follow it are never scanned; a state coverage that names the inspector passes its noon Lagna unflagged. Extend the
  scan to the noon Lagna (and the lagnas derived from it) in every printed and spoken form.
- IK, `test/e2e/lib/instruments.mjs` (`frameStrip`, blocks this package's motion step): `lastPx` and `coldPx` are each
  one capture, and the same unchanged drawing is not always rasterised to the same pixels. In review round 1 two strips
  that have no motion at all failed on pixels with their DOM equal to the cold render's: `derive-rest` (the step-5
  drawing is the rest drawing, and D from step 5 goes to rest at once) and `reduced-derive-1` (reduced motion, 0
  motion nodes). In the second, the 75 % and 100 % captures of the one unchanged step-1 drawing differed in 679 pixels
  (max channel difference 21) across the plot, while the captures at 0, 25, 50 and 75 % were byte-identical; in the
  first, the step-5 and rest captures of the same drawing differed in 104 pixels (max 43) at the 2 px ticks. The 1-minute
  load was about 35 to 50. The cause is the re-rasterisation of static content (anti-aliasing at the 2 px ticks on
  fractional x), not the motion layer, which is empty in both. Take `lastPx` and `coldPx` each once two consecutive
  captures agree, so the settled pictures are compared; this loosens nothing. Until then a loaded machine fails one to
  four of the ladder's fourteen strips, a different set each run.
- IK, `src/renderer/src/instruments/ui/RuleLine.tsx`: (1) W6 makes Unverified always the shared Badge; the rule line
  draws a tag of kind `unverified` as a plain transparent chip (`.inst-tag-unverified`). Draw it as the shared
  `<Badge kind="unverified">` with the tag's title, as the companion's head does (§3.1). (2) A tag is `.inst-tag {
  display: inline-flex }` (`src/renderer/src/styles/instruments.css`) with its `Txt` runs as direct children, so each
  run is a flex item and an ordinary space at a run's edge is dropped: `8 kārakas` read `8kārakas` in review round 1's
  shots. Wrap the tag's `Txt` in one inline element (`<span>`), as InstrumentCard's title needs (below). The ladder sets
  each tag's spaces as no-break spaces until then (§3.1), and its e2e measures each space at a run boundary (readRule
  `spaces`).
- IK, `src/renderer/src/instruments/ui/InstrumentCard.tsx`: (1) the title's `h2.inst-t` is `inline-flex`, so a space at
  the boundary of two `Txt` spans (`Kāraka` + ` Ladder`) is dropped and the title reads `KārakaLadder`. Wrap the
  title's text in one inline element (or make the h2 a block with the gloss beside it). The ladder passes its title with
  a no-break space (`Kāraka\u00a0Ladder`) until then; the Kakṣyā Field's title has the same defect. (2) The spoken list
  renders each line as a bare `<li>`, so no line can carry an IAST word (it would stand untagged, DESIGN I8) and the
  ladder speaks the sthira kāraka as `the fixed (sthira) significator`. Rendering each line through `Txt` would tag
  its IAST runs; the hit targets' `aria-label`s stay Latin-only (A11Y-008).
- IK, `src/renderer/src/instruments/kit/measure.ts`: `kitMeasure(' ')` is 0 (an SVG text of a lone space has no
  advance), so a layout that sets words apart by measuring a space sets them touching. The ladder uses a fixed 4 px word
  gap (an 11 px Inter space is 3.1 px); a kit `wordGap(size)` would serve every instrument.
- IK, `src/renderer/src/instruments/kit/ruler.ts`: an option for the label step (5° here, 10° in the kit), so the ladder
  can use the kit's ruler rather than its own axis.
- S2, `src/renderer/src/shell/keymap.ts`: `KeyScope` has no scope for an instrument card's keys, so the shortcuts sheet
  does not list the ladder's: `D` Show how, `⇧D` back, `esc` rest (while Show how is open), `↑`/`↓`/`Home`/`End` rows,
  `Enter` or `Space` select (handler `instrument`, group `Inside a chart`).
- U6 (or INT as lead), `test/ui/jaimini.test.ts` (`W14 … per-item keys`; blocks this package's vitest lane; §7, R-U):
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
  (`centre`): under an unknown birth time the centre caption prints the working instant's Lagna degree (`Lagna Cn
  19°24′`, the noon ascendant's) on every chart, the Jaimini view's Rāśi dṛṣṭi and Kārakāṃśa charts included, which R-K
  forbids. Under `unknownTime` print the Lagna's sign alone (`Lagna Cn`, in the Varies mark where `lagnaVaries`), its
  degree only as the engine's day range when one ships. This package's unknown-time e2e step reads the two charts' Lagna
  lines and fails until then (§11).
- Lead (R-E, R-H), `docs/plan/INSTRUMENTS.md` T1-07 and `docs/plan/INSTRUMENTS-PORT.md` §6.3:
  (1) Placement and Companion / Tradition: `A full-width instrument card directly under the Jaimini view's first row,
  below the Cara kāraka table, which keeps its width and content; the ladder repeats the table's Kāraka, Graha and
  Advanced columns (T-EQ holds them equal) so it reads alone. Plot P = W − 340: 717 at 1440 (23.9 px/°), 557 at 1280
  (18.6 px/°).` in place of `the table and the ladder share rows`, `P = 726 … 566` and §6.3's `the instrument lives
  inside the Cara kāraka table`; the unit test's `P = 726 and 566` reads `at the app's two body widths`.
  (2) States, until JA4 ships, and §6.3 States and Unit tests: `a role reads undetermined where the engine lists
  karakas.<role>, or karakas alone with no item key; otherwise its holder is named` in place of `where it is listed,
  each rank and the kārakāṃśa read undetermined` (the kārakāṃśa: where `karakas`, `karakas.karakamsha` or
  `karakas.AK` is listed).
  (3) A vacant kāraka: add `the narrow form writes vacant alone, its row name saying the rest`; Rule line: the scheme
  tag in the companion's wording (`8 kārakas`, `7 kārakas, no PiK`, `7 kārakas, MK/PK`), not the engine's identifier,
  and `[Unverified]` under a seven-kāraka scheme (W6), its title the reason in words; the kārakāṃśa rule in words
  (`[kārakāṃśa: Narasimha Rao]`) in place of `[<karakamsha.ruleId>]`, which prints an engine id (plan-redesign §3.1).
  (4) Rule line source: `Bṛhat Parāśara Horā Śāstra 32.3–8` (the published rule: degrees, then minutes, then seconds;
  Rāhu counted from 30°) in place of `jaimini-misc §6.1`, the app's own spec section, which no reader can open (§3.1).
  (5) Tests, T-COUNT: `rows = the table's rows` (one per tie holder, and the vacant role: the PiK row under
  `sevenNoPitri`, the role after a tie) in place of `rows = assignments`, which differs from the table under
  `sevenNoPitri` (seven assignments, eight rows) and after a tie (§2).
  (6) Geometry: the margin column's head `Margin` in place of `Δ`, and its cells the margin alone (`1°16′`, not
  `Δ 1°16′`): the bundled faces have no U+0394, so `Δ` would draw in a fallback face; a margin under 1′ to the second,
  under 1″ `under 1″`, never `0°00′` (§2).
  (7) States, the companion (W16, W17; review round 2): `the table's Graha cell and the Kārakāṃśa card state a role as
  the ladder does: undetermined where the ladder's Graha column is, each advancement undetermined` (one treatment of a
  role on every surface, §7), and T-EQ `row order, each role's holders and advancement text = table`.
