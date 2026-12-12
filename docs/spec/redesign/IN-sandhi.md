# IN-sandhi: the Sandhi Ladder (T1-06) in the Overview

Status: written by Wave 2A package S12 (INSTRUMENTS-PORT §6.4) before the code it describes. This file is the
display-spec delta of T1-06 (`docs/plan/INSTRUMENTS.md`) as built in this phase: the base instrument with BT6 (the
trial chart, IC §10). BT1 (flips beyond ±U), BT2 (part names) and BT5 (wall-clock readings at any distance) wait for
phase 2A-4; until then the rules in §3 say what the ladder draws in their place. Where this file differs from T1-06,
this file wins for the Overview's Sandhi state and lists the difference in §9. The frozen prototype
(`docs/plan/design/prototype/instruments/06-sandhi-ladder.*`) is a design reference only; its recorded defects
(INSTRUMENTS-PORT §9.2, the S12 row) are not carried over and §8 holds the tests that keep them out.

| What | File |
|---|---|
| Rows, segments, the key line, the bracket, the checks and every word the ladder says (pure, engine output only) | `src/renderer/src/instruments/sandhi/model.ts` |
| Geometry: the base and state scenes (pure) | `src/renderer/src/instruments/sandhi/layout.ts` |
| The card, its keys, pointer, overlays and the trial bus | `src/renderer/src/instruments/sandhi/SandhiLadder.tsx` |
| The Overview's Sandhi state (slots, the trial chart, Esc chain, ⌘K) | `src/renderer/src/views/Overview.tsx` |
| The ladder's own rules, scoped `.view-overview` | `src/renderer/src/styles/views/overview.css` |
| Unit tests (S12-A1 included) | `test/ui/instruments/sandhi.test.ts` |
| e2e (S12-A2, S12-A3, the audits) | `test/e2e/steps/instruments/sandhi.mjs`, `sandhi.motion.mjs` |

## 1. No astrology in the renderer (D24)

Every value, edge and status is `ChartResult.sensitivity` (astro-core §1.4), `ChartResult.unknownTime` (UT-5, UT-6),
`ChartResult.dashas.vimshottari.seedSensitivity` (dashas §1.8) or a trial chart from `computeChart` with
`opts.trialOffsetMs` (IC §10.1). The ladder formats and looks up; it never searches for a flip, never bisects with
trial charts and never derives a pāda or a vāra from a longitude.

## 2. Where it lives and how it opens

- The Sandhi state is the tab's bus key `open.sandhi` (IK §10). It opens from ⌘K `Birth-time sensitivity`, a view
  command of the Overview (listed while the Overview shows, §9 R1), and from the `Expand` button of the intake
  Sensitivity strip (`components/Sensitivity.tsx`, shown where the sheet passes its `onExpand`: a request to S7, §10).
  Both go through one opener (`openSandhiState`), which also moves the focus into the card: to the pressed Window
  button of its title row (the day ladder: its first row), so opening never scrolls the body. The header chip is a
  request (§10).
- In the Sandhi state the Overview's three slots are D1, D9 and the varga among the sixteen, D1 and D9 excluded, whose
  nearest listed edge is closest to t₀ (ties in chart varga order); beyond the polar limit slot 3 is the Candra lagna.
  The card takes the Grahas table's place under the legend line; the legend line stays and keys the slots shown.
- The slots yield height to the card (T1-06 Placement): their charts are drawn at the edge that leaves the card its
  whole stack at the base pitch (every row shown and the bracket, nothing under a fold), never below 216 (size class
  S) and never above the edge the slot's width gives. Spare height then goes to the body (§4). At 1440 × 900 the card
  is 1100 × 306 with the four default Lagna rows of the reference chart (body 230; 288 and 212 with three), at
  1280 × 900 940 × 306; a window too short for that at 216 lets the body scroll (§6).
- Closing (the card's × or the last `Esc` of the chain) sets the trial offset to 0, clears the ladder's selection and
  restores the user's slots (the stored `overviewSlot2` was never written).
- The trial lives while the Overview shows it: leaving the view (or the chart tab) takes the trial off the bus, so
  the status bar and the header chip say nothing on a view that draws the recorded time, and coming back puts it on the
  bus again (the ladder keeps it), so the slots draw the trial chart (BT6) on the cold switch back.
- Collapse (I1) makes the card the control of T1-06 in the canvas's last row (its title, Copy as text and Expand, in
  one 28 px row): the Grahas table returns above it at the full width, and the slots return to their own size.

## 3. Data rules before BT1, BT2 and BT5

- The engine lists the changes inside `(−U, +U]` and the edges of the birth's own value `[prevMs, nextMs)`. A row is
  known over `[−U, +U]` and over its birth segment; elsewhere in the window `[−W, +W)` it reads `not listed` (an empty
  lane, its title `changes beyond ±15 min are not listed yet`). In whole milliseconds, as the stretches are drawn
  (`[from, to)`), the known span is `[−U, U + 1)`: the value at `+U` itself is known, since a change at `+U` is listed. A row whose changes are capped (`changes = null`, more
  than 16) is known over its birth segment only; its bar cell counts `>16`.
- With U = 0 (an exact time) nothing beyond the birth segment is listed: each row shows its own value and where it
  ends (the caption's `where each fact would change`).
- A vāra change whose `from` or `to` is null (a Vedic day with no next sunrise, and the time until the next sunrise:
  astro-core §1.4.1 fact 5, near the onset or end of the midnight sun or the polar night) bounds a stretch of its own
  with no value. It is drawn and said with the polar row's words, `no sunrise this day at this place: no vāra` (`no
  vāra` where the stretch is narrow), the probe there says `no vāra`, and no word or fill gives it the birth's vāra.
- A stretch's `<title>` names its value and its ends as offsets from t₀, both `h:mm:ss` where either is an hour or more
  away (§5): on the reference chart at ±120 min, `D1 Rāśi Lagna Karka from −1:24:27 until +0:44:57 · as recorded`. An
  end the window cuts reads `before −W` or `after +W` (`Moon rāśi Karka from before −2:00:00 until after +2:00:00 · as
  recorded`), so the window's edge is never given as the value's own start or end; an end where listing stops reads
  `−15:00 or earlier` or `after +15:00` (`D9 Navāṃśa Lagna Vṛścika from −15:00 or earlier until −11:45`: the value is
  known there and may run on). The recorded value's title ends `· as recorded`; a stretch with no value is named by
  the row's words (`Vāra: no sunrise this day at this place: no vāra, from +10:51 until after +15:00`); the vāra row's
  titles name the sunrise the day turns at (`· sunrise: Hindu geometric`, §5).
- Axis labels are wall-clock readings where the engine's own readings vouch for the clock at that distance
  (`windowEdgeClock` read at the tick's distance), else the offset (`−30 min`); a label is never guessed across a
  clock change.
- BT2's part names are a field: absent, a flip is named by its values only.
- The LAGNA group's default rows are D1, D9, D10 and slot 3's varga when it is another (chart varga order), so every
  slot chart has its row in the ladder (T-EQ and T-LINK on the default rows); `E` shows the sixteen.

## 4. Geometry (F4 on elapsed time)

- x(ms) = x₀ + P·(ms + W)/(2W), x₀ = 200 (the key column), P = body width − 240 (a 40 px right margin): 828 at
  1440 × 900 (the prototype's 826 was a 1066 px body), 668 at 1280. Every edge and the probe name the frame `sl`
  (a `TimeFrame` in JD UT, IK §4), so T-TIME reads them back within 1 s.
- W ∈ {5, 15, 30, 60, 120} min; the default is the smallest preset over U (±5 when U = 0; 120 when U ≥ 120 min).
- Rows from the top of the body: the Varga Lagnas bar (y 8, 18 high: 16 cells in chart varga order, each centred in a
  24 px target), the key line (10 high), the axis row (18: labels, then ticks 4.5 px long down to the lanes), the LAGNA
  group (D1, D9, D10 and slot 3's varga, §3; all sixteen with `E`), the MOON group (rāśi, nakṣatra, pāda), the DAY
  group (vāra), the bracket row (14), and, only on a chart that offers other clocks (below), the clocks row (14, 2
  under the bracket row). Rows are 18 px with 3 px between groups: 212 px in all with three Lagna rows, 230 with four,
  16 more with the clocks row. A taller body gives +2 above the key line, +6 above the axis, then raises the row
  pitch to at most 26, then the group gaps by at most 6; what is left stays below the bracket (or the clocks row).
- Other clocks (T1-06 `time.historicalAlternatives`; INSTRUMENTS-PORT §6.4 Data): an Indian birth before 1956 may have
  been read from another clock than the zone's (astro-core §4.5: Calcutta, Bombay and Madras time, IST, war time, the
  birthplace's mean time). The same clock reading on clock `a` is the instant `offsetMinutes − a.offsetMinutes`
  minutes from t₀ (the chart's resolved offset less the alternative's: arithmetic on the engine's two offsets, no
  astronomy); an alternative at 0 (the clock the chart already reads) is not drawn. One inside ±W (strictly) is a dash
  2/2 `--text-3` line from the tick row through the last lane and on down to its tag in the clocks row, broken clear
  of every text, its frame `sl` value its instant (T-TIME), and tagged `Bombay time +39:00` (10 px, `--text-3`) at its
  line (3 px right of it, else ending 3 px left of it). Lines whose tags would meet (a tag right of one would come
  within 3 px of the next line) share one tag, 3 px right of the last of them, else ending 3 px left of the first
  (`LMT +38:28 · Bombay time +39:00` for a Bombay birth of 1950 at ±60 min, the two lines 3.7 px apart at 1440;
  `Madras time +8:50 · LMT +8:53` for a Madras birth, whose mean time is 3.16 s after Madras time); where the shared
  tag has no room, each is tagged on its own (`LMT +38:28` ending left of its line, `Bombay time +39:00` right of
  its). Those beyond ±W are edge chips at the plot's ends in the clocks row: the shared arrow's shape (Icon
  `arrowr`/`arrowl`, 10 px) pointing out of the plot, then the words, nearest first (at ±5 min `Calcutta time −23:20 ·
  War time −1:00:00` and `Madras time +8:50 · LMT +38:28 · Bombay time +39:00`), the farthest left out where they do
  not fit. The tags are placed first, left to right, then the chips; every tag and chip is 8 px clear of every other
  text of the row and 3 px clear of every line but its own, so each line runs whole into the clocks row. The row's key
  column reads `Other clocks` (10 px, `--text-3`). A tag or chip with no room is left out (its line stays); the spoken
  list, Copy as text and each line's `<title>` name every alternative. The tags' words are the intake dialog's names
  (`Calcutta time`, `Bombay time`, `Madras time`) with `IST`, `War time` and `LMT` for the three long ones (`Indian
  Standard Time`, `War time (IST + 1 h)`, `Local Mean Time of birthplace`), which the titles carry.
- A body shorter than the rows scrolls (§6): the drawing keeps its 18 px pitch and its own height, and is drawn
  narrower by the width its scroll box's scrollbar takes (a classic scrollbar; an overlay one takes none), so nothing at
  its right edge (the bracket's tail, a clock's tag) sits under the scrollbar. The day ladder does the same.
- Fills alternate `--seg-a` / `--seg-b` from the recorded value's segment (`--seg-a`); edges 1 px `--chart-frame`;
  value labels at x = a + 3, the recorded value's 600, the rest 400, 10.5 px; a segment too narrow for its full name
  shows its short name (a sign's abbreviation, a pāda's digit, a vāra's name without `vāra`: `Maṅgala`, `मङ्गल`,
  English `Tue`), then its fill alone, named in its `<title>`.
- A Varga Lagnas cell too narrow for its key and count (`D45 11`) shows the count alone (`11`, `>16`): the key is its
  place, its title and its button's name. A cell with no change in ±U shows its key.
- The key line's right part keys the bar in its own drawn textures: a swatch of the outlined cell, `flips within U`, a
  swatch of the washed cell, `lasts under 2U` (astro-core §1.4.3's words; the cell buttons and titles say the same).
- A flip shared by two or more rows (equal `atMs`) draws one 1 px `--text-3` junction column behind the lanes, from
  its first member's lane to its last's.
- The ±U band is a `--caution` tint (10 %, the recorded segment's 18 %: 8.89 % over the band) from the tick row through
  the last lane; its edges are 2 px `--caution` caps on the axis, never full-height lines. t₀ is a 1 px `--text-1`
  hairline.
- The probe is the drawing's one accent mark: the now-pin head above the axis row and a 2 px stem down through the last
  lane, broken 1.5 px clear of every text it passes (the knock-out). Its hit target is 24 px wide; its focus ring is
  drawn only in a cap over the head (the band above the axis row, less every text grown 1.5 px), since a ring round
  the whole target ran through the lane labels either side. Below the cap the keyboard focus is the probe itself: its
  stem 4 px and its head 11 × 5 px, the stem knocked out of every text as the 2 px one is.
- Pins (`P`, at most 3) are dashed 2/2 `--text-2` lines, broken clear of every text, each tagged `P1 +4:12` in the
  first of the axis row's free band, the key line or the bracket row that has room within 8 px of the pin (full tag,
  then `P1`). A tag keeps 8 px from every other text and swatch of its band (more than twice the tag's own word
  space, so the t₀ label `04:52` and a tag beside it never read as one label, `04:52 P1 +1:00`) and 1 px above and
  below; it is drawn in `--text-2` at 500, where the t₀ label is `--text-1` at 600. A pin whose tag finds no room is
  still drawn, its line whole; only the tag is left out, and the spoken list and Copy as text name every pin (the
  inspector's Pins list waits for its hook, R2). The bracket line is broken clear of every text in its row, pin tags
  included (S12-A1).
- A stretch with no value (§3, the vāra with no sunrise) is filled as any other stretch and labelled `no sunrise this
  day at this place: no vāra`, then `no vāra`, then its fill alone, named in its `<title>`.
- The axis row's key column holds the caption (`Times IST UTC+05:30`) and the window (`Window ±30 min`, right-aligned
  at 188). Where both do not fit, the window's words go first, for every preset alike (`±30 min` when `Window ±120 min`
  would not fit), then the caption shortens (`IST UTC+05:30`), then the window's words go.
- Every stroke the drawing makes is broken clear of every text it would cross, so the audits' crossings are 0 by
  construction, not by luck of position.

## 5. Words

- Title `Sandhi Ladder` with `सन्धि`; the note rungs `which facts may differ within ±15 min of 04:52 IST`, `facts that
  may differ within ±15 min`, `facts that may differ` (U = 0: `where each fact would change`), never an ellipsis. A U
  the chart does not record (`uncertaintySource` `settings`, the Settings default) is said as assumed wherever U is
  written (W9; the intake's sentence says `Within the assumed ±5 min`): the rungs `which facts may differ within the
  assumed ±5 min of 17:30 IST` and `facts that may differ within the assumed ±5 min`, the bar's key column `U assumed
  ±5 min`, the bar's cells `within the assumed ±5 min`, and the rule line's U tag, which also says where U comes
  from: `U assumed ±5 min, from Settings` (`U recorded ±15 min` for the chart's own U, whose words elsewhere stay plain:
  `±15 min`). One tag, not two: at 1280 the rule line has no room for a second (R22).
- The trial: the note is `Trial +4:12 · not the recorded time` in `--caution` while the probe is off t₀, by rungs
  `Trial +4:12 · not recorded`, then `Trial +4:12` (T1-06 Trial state); the status bar
  and the header chip say the same through the bus (IK §10); each slot heading reads `Trial +4:12` for the chart it
  draws (its `meta.trialOffsetMs`), so a slot still showing the previous trial chart while the next computes is never
  mislabelled, and the slot's chart is named with it (`D9 Navāṃśa, trial +4:12`, its hidden heading too). The card and
  the headings write the offset truncated toward t₀ to the second, as every offset of the card; a pointer drag moves
  the probe in whole seconds (truncated toward t₀), so a dragged trial is never `+7:18.356`. A flip reached by `[` `]`
  sits at its own millisecond; its offset reads truncated.
- The Daśā chip names its system: `Viṃśottarī −3.8 d per +1 min · −57 d at +15 min` (`daysPerMinute`, truncated); its
  title says what is measured: `Viṃśottarī: the first mahādaśā's end moves 3.8 d earlier per minute later birth time;
  57 d earlier at +15 min` (dashas §1.8), and the spoken list carries the title. The card's header shows the short form
  (the first part) when the header is narrow. The bundled Inter has no `∓` (its unicode-range stops short of U+2213),
  so the sign is written out at +U instead of T1-06's `∓57 d at ±15 min`. The `at +U` part is the rate times U, so it
  is said only where the rate holds over ±U: U itself is written as the duration formatter writes it (`at +6 min
  40 s` for a Settings U of 400 s, never a truncated `+6 min`); where the Moon's nakṣatra changes within ±U (the
  `moonNakshatra` fact lists a change), the first mahādaśā's lord changes there and its dates jump by years, so the
  part reads `the seed changes at 00:23:50` (the change's own clock reading: Chennai 1987-08-23 00:30 ±15 min, where
  the Moon enters Āśleṣā 6 min 9 s before the recorded time) and the title says so; and under a Lagna-seeded
  Viṃśottarī (`seedSensitivity.seed` `lagna`) there is no `at +U` part and the chip and its title name the seed with the
  app's words (`Viṃśottarī seeded from the Lagna · −108.6 d per +1 min` on the reference chart, its narrow form
  `Viṃśottarī seeded from the Lagna`; shell/timeline.ts `LAGNA_SEED_LINE`), until BT4 gives the real shifts.
- Key line: `All 16 Lagnas hold as recorded from −0:17 to +0:24 (min:s)`; bracket: `Shown rows hold as recorded`, the
  bracket's ends `D10 −6:01` and `+2:33 D9`, then `min:s · a range, not a likelihood` where it fits, else the unit key
  alone there (`min:s`), else the unit key on the bracket's line midway between the ends' words, the line broken clear
  of it (`‹Nakṣatra −4:08:03 — h:mm:ss — +2:17:36 Pāda›`, the polar card): the drawn row always names its unit (the
  span holds t₀, so where the right margin has no room for the key the span reaches past the plot's middle and its
  line has room). Offsets truncate
  toward t₀; clock times name the second a change falls in. The unit key follows the offsets it keys: where either end
  is an hour or more from t₀ both ends are written `h:mm:ss`, an end under an hour with its hour (`+0:17:36`), and the
  key reads `h:mm:ss` (`(h:mm:ss)`, `· h:mm:ss ·`), in the key line, the bracket's words and its drawn tail alike, so a
  four-hour span is never keyed as minutes and seconds: beyond the polar limit (the Tromsø chart) `Moon rows hold as
  recorded from Nakṣatra −4:08:03 to +2:17:36 Pāda · h:mm:ss · a range, not a likelihood`.
- The window and U are written by the one duration formatter of the intake (`uncertaintyText`, W11: `±15 min`, a
  no-break space): the Window buttons (`±5 min` … `±120 min`), the axis row's `Window ±30 min`, the rule tag
  `U ±15 min` (`U ±0 s` at an exact time, as the bar's key column says it; `U assumed ±5 min` for the Settings
  default, above).
- Numerals: under Devanagari numerals every figure the card draws or says is in Devanagari digits (offsets, counts,
  clocks, the key line, the bracket, the pins, the chip, the trial note, the rule tags and checks); only the varga keys
  (`D9`, `D10`) keep Latin digits, as across the app.
- Probe `aria-valuetext`: `plus 4 minutes 12 seconds, 04:56:12: D9 Lagna Makara, D45 Lagna Tulā; 6 others as
  recorded` (every shown row whose value at the probe differs from the recorded one). A row's spoken line (each row
  option's `aria-label`, and its line of Copy as text) walks the row's stretches in order. A listed stretch says
  `from <clock>` where it begins at a flip and `until <clock>` where it ends at one (`from 04:40:14 until 04:54:33`
  when both), the clock being that edge's own reading (`wallMs`, `prevWallMs`, `nextWallMs`; its offset where the
  engine gives none); `through the window` only when neither end lies inside ±W; and `, as recorded` on the recorded
  value. A stretch not listed says where listing stops: `not listed before <edge>` or `not listed after <edge>`, the
  edge named as the change it is by its own clock reading where it is an engine edge, and by its offset where it is
  ±U (`+15:00`). So, on the reference chart: `D9 Navāṃśa Lagna, ±30 min: not listed before −15:00; Vṛścika, until
  04:40:14; Dhanus, from 04:40:14 until 04:54:33, as recorded; Makara, from 04:54:33; not listed after +15:00` and, at
  ±120 min, `D1 Rāśi Lagna, ±120 min: not listed before 03:27:32; Karka, from 03:27:32 until 05:36:57, as recorded;
  not listed after 05:36:57`; on the Delhi chart, `D10 Daśāṃśa Lagna, ±15 min: not listed before 17:23:57; Vṛścika,
  from 17:23:57 until 17:37:31, as recorded; not listed after 17:37:31`. The vāra row's head names its sunrise:
  `Vāra, ±120 min (sunrise: Hindu geometric): Śanivāra, until 06:00:42, as recorded; not listed after 06:00:42`; a
  stretch with no value says the row's words (`Guruvāra, until 11:10:51, as recorded; no sunrise this day at this
  place: no vāra, from 11:10:51`, Tromsø 1995-11-24 11:00 ±15 min); a capped row's head says why its other stretches
  are not listed (`(more than 16 changes within ±60 min)`). Copy as text is the spoken list, pins and other clocks
  included (`Other clocks, the recorded clock reading on each: Madras time +8:50; Calcutta time −23:20; Local Mean Time
  of birthplace +38:28; Bombay time +39:00; War time (IST + 1 h) −1:00:00`, nearest first).
- Rule line: `Values hold on [start, end) · a clock time names the second a change falls in, an offset truncates toward
  t₀`, source `astro-core section 1.4` (a page's words carry no `§`: the developer-string audit), tags `[U recorded
  ±15 min]` (or `[U assumed ±5 min, from Settings]`), the ayanāṃśa in force by name
  (`[Lahiri]`) and the sunrise the vāra turns at (`[sunrise: Hindu geometric]`, model/panchangaDay.ts `sunriseWords`
  of the chart's `core.sunrise.definition`: the vāra row's flips are that sunrise, and they move by minutes between
  definitions, R-J); checks `segments tile ±W`, `flips on the birthplace clock`, `U is the chart's`, `slot 3 at a
  listed flip`. The day ladder's rule line: `Values hold on [start, end) over the civil day of birth`, source `the
  engine's day ranges for an unknown birth time` (plain words: a page names no spec identifier).

## 6. Keys, pointer and scrolling

- Card keys (focus anywhere in the card): `←`/`→` ±1 min, `⇧←`/`⇧→` ±10 s, `[`/`]` previous/next listed flip, `Home`
  the probe to t₀, `P` pin, `+`/`−` window preset, `E` all sixteen Lagnas (only while the Lagna is computed), `Esc` the
  chain (t₀, then the selection, then close). Plain keys follow D29 (IK §11). A collapsed card takes no keys.
- Row list (one Tab stop, roving): `↑`/`↓` move, `Enter` selects the row, `←`/`→` move the probe to the midpoint of the
  neighbouring listed segment of that row. Varga bar (one Tab stop, roving): `←`/`→` move, `Enter` selects the varga's
  row (expanding to sixteen when it is not shown). Focused probe: `↑`/`↓` ±1 min, `PageUp`/`PageDown` ±10 min.
- Tab order: the controls, the bar, the row list, the probe (the drawing's one `tabindex="0"`, role `slider`).
- Link with the slots (T-LINK, both ways): a hover on a Lagna row lights, in its varga's slot chart, the sign the row
  holds at the probe; selecting the row (click or `Enter`) at t₀ selects that sign there, and so in the inspector. A
  hover on a slot chart's house (or its Lagna token) outlines the stretches of that varga's row that hold the sign
  (`sl-linked`); selecting a house there selects the varga's row in the ladder. The second `Esc` of the chain clears
  both selections.
- While the probe is off t₀ the ladder selects in itself only: the inspector reads the recorded chart (its bhāva,
  lord and occupants of a sign), so a sign pushed from the trial slot would be described against the recorded Lagna
  and contradict the slot beside it (T-EQ). A row selected off t₀ therefore selects no sign in a slot or the
  inspector, and a sign selected earlier in that row's slot is cleared, until the inspector reads the trial chart (S1's
  request, §10).
- Pointer: a press in a lane moves the probe there and selects the row, as a click on the row's key does (in the
  ladder only, off t₀, above); a drag scrubs in whole seconds (§5); a press on the probe grabs it.
  The probe takes focus with `preventScroll`, and only keyboard focus scrolls the body to keep the focused row whole:
  a pointer grab never scrolls the body (S12-A2).
- The row list's options lie over the row keys, x 35 to 197: the box inset 3 px, its focus ring's outer edge runs
  x 38 to 194, so the ring's 2 px stand 4 px clear of the keys at 44 and of the notes that end at 188, 3 px clear of
  the widest group caption (LAGNA, which ends near 35) and 6 px clear of the strip at 200. Each option is a 24 px
  target centred on its 18 px row (I6); its focus ring is drawn on the row itself (the box inset 3 px top and bottom),
  so a ring never reaches into a neighbouring row or below a whole row. A selected row (`aria-selected`) is marked by
  a 2 px rule on the row at x 38, where the ring's left edge falls.
- A body shorter than the rows scrolls: snap points at the top, at the axis row (5 px above it, the top of the probe's
  head and its target) and at each later row's option top (3 px above the row), as T1-06's lanes are snap points. Under the scroll box's view is a 14 px
  strip; the footer with the fold cue `↓ 3 more rows: Moon, Day` is pinned under the last row (or the axis row) that
  the view shows whole, and its backing, in the card's surface, runs down to the body's foot and across the plot to
  1 px past its end (the lanes' 1 px edge strokes, centred on it, included; the scrollbar stands), so a row the view
  would cut is hidden, never drawn in part. The cue names the rows under the footer by their groups; at the end of the
  scroll it says nothing. A keyboard focus that is not whole above the footer scrolls the body to the nearest snap
  point (or the end of the scroll) that shows it whole: up to the last snap point at or above its top, down to the
  first one that brings its bottom above the footer, so the body always rests at a snap point. A row is whole when its
  18 px are; a bar cell when its 24 px target is; the probe when the axis row and the first row are.
- The body is never shorter than the bar, the key line, the axis row and the first row above the 14 px strip (95 px;
  58 px with no bar), so the probe's head, the window's clock and a whole row are always in view: a window too short
  for that keeps the card at this height and the workspace scrolls, as it does for the Grahas table at its least
  height. At 1280 × 720 the body rests on the bar, the axis row and the first row, and the rows come up past the axis
  row as the body scrolls (T1-06). Collapsed, the card is one 28 px control row and sets no least height.
- The host canvas holds its scroll (views/Overview.tsx, in every Overview state). A classic scroll bar on the
  workspace takes its width from the three slots, and each row of slot charts then loses up to that width in height.
  Where that loss alone would end the overflow, the bar would go, the charts would grow back and the workspace would
  scroll again, every frame (seen at 1366 × 768 under the unknown-time banner: with no bar the workspace is 1046 px
  wide, its charts 299 px and the canvas 2 px over; with the bar 1035 px, 295 px and not over). So while the bar
  shows, the canvas ends in a spacer as tall as the bar's width for each row of slots: the scroll then stops only
  when the content would fit without the bar too, and starts only when it does not fit with it. An overlay scroll
  bar takes no width and adds no spacer.

## 6a. Motion

- The probe is SCRUB: each key or pointer stop is the frame drawn, no tween.
- A window preset change is SHIFT, `--dur-shift`: an x rescale about t₀. The new window is committed at once; the
  motion layer then draws, frame by frame, the marks laid out at the wider of the two windows with every timed mark
  (segments, flips, junctions, band, caps, ticks, t₀, the probe, the pins, the bracket line, the linked stretches, the
  other clocks' lines) mapped at a scale whose 1/W runs linearly from the old window to the new, cut to the plot; the
  probe's head moves with its centre and keeps its size; the key column and the bar stand. The plot's texts are hidden
  while it runs, the edge chips' arrows with their words, and return with the committed scene at its end, which is
  the cold render (T-MOTION). Reduced motion (`--dur-shift` 0)
  lands in one frame.
- The slots' cross-fade (`--dur-fast` when a fact changes) is not drawn: ChartView has no cross-fade (a request, §10).

## 7. States

- Exact time (U = 0): no band; the note's `where each fact would change`.
- Polar (`lagnaComputed` false): no bar, no key line, no `E`; one LAGNA row reads the engine's own note, the message of
  its `SENSITIVITY_LAGNA_POLAR` warning (W4: the polar text comes from the engine; astro-core §1.4.8): `Lagna stability
  windows are not computed this close to the pole: the Lagna can move backwards or jump` (R17); slot 3 the Candra
  lagna; the Flip stepper is `aria-disabled` when no flip is listed; the vāra row says `no sunrise this day at this
  place: no vāra` when the engine gives none; the bracket is the Moon rows' (`Moon rows`): its ends come from the
  rāśi, nakṣatra and pāda rows only, never the vāra.
- Unknown time: no probe and no trial. The card is the day ladder of the civil day (`unknownTime.window`, its own `day`
  frame): LAGNA `undetermined: the birth time is unknown`; MOON rāśi and nakṣatra (UT-5); DAŚĀ seeds Viṃśottarī,
  Yoginī and Aṣṭottarī (UT-6 `dashaCandidates`), Cara `not computed: its seed is the Lagna, undetermined`. The MOON
  group has no pāda row and there is no DAY group (vāra) yet: T1-06 asks for both, and the engine gives no day ranges
  for them; this is an open plan item (§11), not a settled difference. Every `undetermined` and `not computed` lane
  carries the shared Varies mark (W16): its words over the dotted rule, 3 px under the baseline, in `--text-3`.
  A seed picked in the Daśā view (model/dashaCandidates `useDashaSeed`, the store the time bar, the inspector and the
  period inspector follow) is named on its stretch (W10): a 1.5 px `--text-1` outline, the words `<lord> · picked`
  where they fit (the lord alone, then the fill, where narrower), and in its title and spoken line the birth its
  periods are drawn for (`DashaCandidateRow.at`, to the nearest second and to the minute on a whole one): on the
  unknown-time Chennai chart, Saturn's seed `picked: the Daśā view draws its periods for a birth at 00:11` (the middle
  of its span), Mercury's `… at 12:00` (the working moment).
  Changes that fall within 1 s of each other in two or more rows draw one junction column (from the first member's lane
  to the last's) and its clock time in the row under the lanes (`00:23:50`), where it fits clear of the other tags.
  The spoken list and Copy as text give every change to the second (`Āśleṣā from 00:23:50`), as the tag does.
  The axis is the birthplace clock in the app's clock format (`00:00` … `24:00`, or `12:00 AM` … `12:00 AM` under the
  12-hour clock); a civil day that is not 24 h long (a clock change; the day's length taken to the whole second) reads
  hours elapsed (`+3 h`). The companions are T1-06's, the Candra lagna chart and the Grahas table: the chart keeps the
  first slot, the card takes the other two slots' place in the slots' row (two columns wide, its whole stack shown, no
  fold), and the Grahas table keeps its place under the legend line at the full width (R16). No D1 or varga slot is
  drawn: both would draw a Lagna at the noon working instant. The drawing registers the kit's noon scan, and the card,
  its spoken list and Copy as text give no noon value. The companions do not yet meet R-K, and S12 cannot close until
  they do (§10, §11): what ships is the Grahas table's Longitude column greying each moving graha's noon degree with
  the varies mark and its day range only in the cell's title, its Motion column printing the noon motion, the Candra
  lagna chart's house labels and spoken list naming each graha by its noon degree, and the inspector's Birth section
  naming the Lagna lord and the Moon by noon degrees (`Ma in 10 Le 6°35′`). The requests to U2, S1 and INT (§10)
  replace each with the engine's day range, or `undetermined` with the Varies mark where the engine has none (R-U).
  Collapsed, the card is its control row at the top of its two columns.
- Caps: a capped cell `>16`; the row is known over its birth segment only, its other stretches `not listed`, and its
  spoken line and those stretches' titles say why: `more than 16 changes within ±60 min`.
- Withheld (T-FAIL): changes out of order or overlapping, or a tiling with a gap, replace the drawing with `Withheld`
  naming the row and the numbers; the slots stay.

## 8. Acceptance tests (closing pass, INSTRUMENTS-PORT §6.4)

- **S12-A1** `P` at the probe near an open end of the bracket raises no audit error and the pin's tag stays clear of
  the bracket. The prototype's pin sweep raised `instrument sandhi: .sl-bra crosses “P1 …”` in 123 of 306 loads (ref
  ±5 at 1440 × 900 6 of 18 and 1280 × 900 3 of 18; c2 ±5 at 1440 × 900 3 of 9; polar ±5, ±15, ±30 at 1440 × 900 6/15,
  21/39, 18/21, at 1280 × 900 6, 21, 18 and at 1280 × 800 3, 9, 9). Evidence copied from
  `$EV/inst3/06-sandhi-ladder/rev-truth-r3/pins/cur2.json` (psweep2): the repro `chart=polar&w=15&pins=780000&probe=780000`
  at 1440 × 900, and the log lines `ERR {"W":1440,"H":900,"q":{"chart":"c2","w":"5","pins":"-270000","probe":"-270000"}}
  instrument sandhi: .sl-bra crosses “P1 −4:30”` (also at probe −260000 and −280000). Held by
  `sandhi.test.ts` `S12-A1 …`: the reference, the Delhi chart and the polar chart, at the plot widths and body heights
  the app lays out (230 at 1440 × 900 and 1280 × 900, 143 at 1280 × 800, 139 beyond the polar limit), windows ±5, ±15
  and ±30, a pin at every 10 s of the window with the probe on it and 10 s either side: every scene audits clean and
  no pin tag meets the bracket.
- **S12-A2** At 1280 × 720 a pointer drag of the probe never scrolls the body; the axis row and the Varga Lagnas row
  stay in view through the drag. Evidence copied from `$EV/inst3/06-sandhi-ladder/rev-craft-read-r3/pointer-grab.txt`:
  the prototype at 1280 × 720, fresh page, `pdown-probe sl-slider top 60` (from `top 0`) while its backup stayed at
  `top 0`; cause (evidence-notes.txt): the pointerdown's script focus took `:focus-visible` and the focusin handler
  kept the focused lane whole. Held by the e2e test `S12-A2 probe drag does not scroll the body`.
- **S12-A3** T1-06's T-A11Y walk of a scrolling body at every body height that scrolls (1280 × 720, 1280 × 800, 1366 ×
  768 and 1440 × 800 with the default rows; 1440 × 900 and 1280 × 900 with the sixteen, where the default rows fit):
  Tab to the bar, the row list, every row, the probe; at each step the focus ring lies inside the body above the
  footer and the focused row is whole (evidence-notes.txt: "the ring lies between the top edge and the footer top; the
  focused lane is whole"). Held by the e2e test `S12-A3 …`.
- **T-PERF** (INSTRUMENTS-PORT §6.4 Performance): at most 800 nodes, the sixteen shown too, and the cold view switch
  with the probe off t₀ (the trial chart on the timed path), in the e2e; the trial chart at most 15 ms in the engine
  is line 1 of the instrument lines in `npm run bench:host` (`BT6 trial chart`, judged), where the engine's time is
  read alone, which the page cannot do apart from the round trip.

## 9. Differences from T1-06 (deltas)

- R1. Entry: ⌘K `Birth-time sensitivity` is an Overview view command (listed while the Overview shows); the intake
  `Expand` is drawn by the Sensitivity strip where the sheet passes `onExpand` (a request to S7); the header chip is a
  request (§10).
- R2. The legend line stays under the slots: the Inspector has no hook for instrument sections yet (§10), so the
  legend cannot move into its Chart key, and the inspector section `Birth time` (readout, Pin, Back to t₀, pins) is to
  be registered once the hook lands (it is not registered now: nothing would read it). The card's spoken list and the
  probe's `aria-valuetext` carry the same words meanwhile.
- R3. The card's × closes the Sandhi state (T1-06 has only `Esc`).
- R4. `∓` is written out (§5).
- R5. Flips beyond ±U, BT2's part names and BT5's wall readings: §3 (the named exceptions of §6.4 do not arise: nothing
  is pending, nothing lands later).
- R6. (Withdrawn: the unknown-time day ladder's missing pāda row and DAY group are an open plan item, §11, not a
  difference from T1-06.)
- R7. The pinned footer is the fold cue's band; the bracket row scrolls with the rows.
- R8. T-EQ's offsets are the ones a key reaches (t₀, the flips either side of it, 10 s before one, ±U); T1-06's ±1 ms
  either side of a flip has no key, and the flip itself is where the `[from, to)` rule is read.
- R9. T-TRAD's companion is the three slot charts as the Sandhi state draws them (D1, D9 and slot 3 at the trial
  time); the Overview's own slots (D1, Candra lagna, the user's slot) are not the companion of this state, so no
  pre-port record of them is compared.
- R10. The slots' cross-fade is not drawn (§6a).
- R11. Card sizes (§2): the body is the stack's own height at the base pitch where the slots can yield it (230 with
  four Lagna rows, 212 with three). T1-06's 940 × 342 at 1280 × 900 (body 266) would take the slot charts to 207,
  under the 216 floor (size class S) of T1-06's own unknown-time rule; the app's 1280 slots are 270 wide where the
  prototype's were narrower, so the card is 940 × 306 there and the pitch stays 18.
- R12. The LAGNA group shows slot 3's varga as a fourth default row when it is not D10 (§3): T1-06's three rows left
  slot 3's chart without a row until `E`.
- R13. Collapsed, the control stands in the canvas's last row, not at the view bar's end: the view bar is the shell's
  (a request would move it there, §10).
- R14. The Window buttons are written by the duration formatter of U (`±5 min` … `±120 min`, W11), the axis row's
  window words too; T1-06's `±5m … ±2h` were a second spelling of the same windows.
- R15. The Daśā chip names its system (`Viṃśottarī …`, W10) where T1-06 writes `Daśā dates`.
- R16. With the time unknown the slots' row holds the Candra lagna chart and the card (two columns wide), and the
  Grahas table stays under the legend line at the full width (§7). T1-06 sets a three-column graha table beside the
  chart; the app's Grahas table has eleven columns (984 px at 1440), which two slot columns (about 730 px) cannot hold
  without cutting or scrolling them, and the card's 251 px stack fits the slots' row whole where under the legend it
  folded.
- R17. The polar LAGNA row reads the engine's `SENSITIVITY_LAGNA_POLAR` message (§7), not T1-06's `Lagna flips are not
  listed beyond the polar limit: …`: W4 makes the polar text the engine's, and W17 one wording across surfaces. The
  intake's sentence still says `The Lagna is not tested this close to the pole.` (a request, §10).
- R18. The Daśā chip's `at +U` part is left out, or replaced by the seed's change, where the rate does not hold over ±U
  (§5); T1-06 writes it for every chart.
- R19. Off t₀ a row selected in the ladder selects no sign in its slot or the inspector (§6), until the inspector reads
  the trial chart (S1's request, §10).
- R20. The other clocks' tags and edge chips stand in a clocks row of their own under the bracket row (§4), drawn only
  on a chart that offers other clocks; T1-06 names no row for them, and the axis row, the key line and the bracket row
  have no room at the plot's ends, where the edge chips go.
- R21. The trial note's last rung is `Trial +4:12`; T1-06's `the offset alone` would drop the word that says the
  slots draw another time.
- R22. T1-06's `[U ±15 min]` `[basis: chart]` are one tag, `[U recorded ±15 min]` (`[U assumed ±5 min, from
  Settings]`), and its `[Hindu sunrise]` is the chart's own definition, `[sunrise: Hindu geometric]`. T1-06's fit ladder
  shortens the tags and folds the checks behind the first (`segments tile ±30 min ✓ · 3 more ✓`); the kit's rule line
  (instruments/ui/RuleLine.tsx) does neither yet (§10, IK), so at 1280 its `what` falls to `Rule` alone, the whole rule
  in its title.

## 10. Requests

- INT, `src/renderer/src/shell/ChartHeader.tsx`: the `Time ±15m` chip a button that opens the Sandhi state
  (`setOpen(tab, 'sandhi', true)` and the Overview), and a chart-scope ⌘K `Birth-time sensitivity` available from every
  view.
- S1 / INT, `src/renderer/src/shell/Inspector.tsx`: render `inspectorSections` (kit/inspector.ts) below its body.
- S7, `src/renderer/src/views/BirthForm.tsx` `SensitivityPanel`: pass `onExpand` to `<SensitivityStrip>`; it submits
  the sheet as its primary button does and, once the chart's tab is open, calls `openSandhiState(tabId)`
  (`instruments/sandhi/open.ts`), which opens the Sandhi state on the Overview and moves the focus into the card. The
  tab id is the shell's (`AppShell.tsx` `onComputed`): INT, a `then` callback on `onDone` with the tab the chart opened
  in.
- S1, `src/renderer/src/components/Inspector.tsx` `RasiFocus`: while the tab's bus holds a trial and the selection
  comes from a Sandhi slot (`ov-D1`, `ov-D9`, `ov-<varga>`), read the trial chart the slot draws (its Lagna, its bhāva
  numbers and occupants), not the recorded chart; and the birth-time hero (`Trial +4:12 · not the recorded time`, Pin,
  Back to t₀) once `inspectorSections` renders (R2).
- S2, the keymap's `instrument` scope: the ladder's keys (§6) for the shortcuts sheet.
- U2, `src/renderer/src/components/ChartView.tsx`: a `captionLead` prop (a node before the caption) so a slot can mark
  `Trial +4:12` on its caption line, as T1-06 draws it, instead of its heading row.
- IC: `unknownTime.moonPadas` and the vāra's day ranges, for the day ladder's pāda row and DAY group (§11).
- U2, `src/renderer/src/components/ChartView.tsx`: a cross-fade (`--dur-fast`, kit/motion.ts `crossFade` or CSS) of a
  chart whose drawn facts change, so the Sandhi slots cross-fade as T1-06 asks.
- U2, `src/renderer/src/components/ChartView.tsx`: with the birth time unknown, the houses' `aria-label`s
  (`polygon.cell-hit`) and the chart's spoken list (`li`) name a moving graha by its noon degree; they are to name its
  day range (`chart.unknownTime.arcs`, `Moon 16 degrees 28 minutes to 28 degrees 23 minutes during the birth day`,
  T1-06 States), as the inspector's Moon line does (R-K, T-STATE). Seen in the Candra lagna slot of the unknown-time
  Sandhi state on the Chennai chart of 23 Aug 1987, time unknown (e2e `unknown time: no noon value …`, S12-rev0-r2):
  `Mo 22 degrees 25 minutes, Su 5 degrees 55 minutes, Ma 6 degrees 35 minutes, Me 9 degrees 0 minutes, Ve 5 degrees 55
  minutes, Ra 10 degrees 24 minutes, Ke 10 degrees 24 minutes`.
- S1 (S17 from 2A-3), `src/renderer/src/components/PlanetTable.tsx`: with the birth time unknown, the Longitude cell
  (`span.lon`) prints each moving graha's noon degree (greyed with the varies mark, its day range only in the title)
  and the Motion cell (`td.mot`) its noon motion; they are to print the day range (`unknownTime.arcs`, the shared SVG
  arrow between its ends, `to` in the spoken words) and, for Motion, `undetermined` with the Varies mark until the
  engine gives a day range of the motion (R-K, R-U). Seen on the same chart: `span.lon` `Su 5°55′38″ … Ke 160°24′19″`,
  `td.mot` `Mo +11°54′51″ …`.
- S1 / INT, `src/renderer/src/shell/Inspector.tsx` and `components/Inspector.tsx`: with the birth time unknown, the
  Birth section names a Lagna lord from the working moment's Lagna and gives noon degrees (`Ma in 10 Le 6°35′`, spoken
  `6 degrees 35 minutes`; a span with the Moon's `22°25′`); the Lagna lord is undetermined (the Lagna is) and is to read
  `undetermined` with the Varies mark, and the Moon its day range, as the section's Moon line does (`Cn 16°28′ → Cn
  28°23′ over the birth day`).
- S7 and the owner of `test/e2e/steps/new-chart.mjs` (its line 1564 pins the words): the intake's polar sentence
  (model/intakeView.ts `sensitivitySentence`, S12's file) says `The Lagna is not tested this close to the pole.`; with
  W4 and W17 it is to say the engine's note, `Lagna stability windows are not computed this close to the pole.`, the
  caution under it keeping `this close to the pole the Lagna can move backwards or jump`. S12 changes
  `sensitivitySentence` and `test/ui/intakeView.test.ts` in the same landing as the e2e line, so no run sees the two
  disagree.
- U3, `docs/spec/redesign/U3.md`: the canvas's scroll hold (§6, Overview.tsx `data-bar-hold`) in the canvas rules.
- U2, `src/renderer/src/components/ChartView.tsx`: at the Sandhi state's slot floor (s = 216, size class S) the D9
  slot's caption line ends in an ellipsis, `Lagna Cp 10°36′ · lord Sa in 10 · Moo…` (Bombay, 10 Mar 1950 10:30 IST, at
  1440 × 900, S12-fix2-r2 `346-sandhi-other-clocks-overview-1440.png`); it is to drop a whole item (the Moon's) by a
  fit ladder rather than cut a word.
- IK, `src/renderer/src/instruments/ui/RuleLine.tsx`: T1-06's fit ladder (INSTRUMENTS §1.9): a `RuleTag.short` used
  before `what` shortens, and the checks folded behind the first (`segments tile ±30 min ✓ · 3 more ✓`, the rest in
  its title) before `what` falls to `Rule` alone. Today the tags and checks never give way, so a line whose tags and
  checks fill it clips `Rule` itself (the Sandhi card at 1280 with four tags: `“Rule” is cut by its box (21 px of text
  in 5 px)`, S12-fix2-r1); S12 keeps three tags meanwhile (R22).
- IK, `test/e2e/lib/instruments.mjs` `frameStrip`: the check `the last frame's pixels are the cold render's` fails
  now and then on the Sandhi strips while the DOM check beside it passes (S12-fix2 r1, r3, r4, r5 and diag1 failed
  one of the two strips; r2, diag3 and diag4 passed both). The DOM check serialises `svg.inst-svg` alone, but the
  card body also draws HTML (the Sandhi bar's chips and the row keys), so the two checks do not cover the same
  drawing. On a pixel mismatch it is to write both PNGs (and the body's `outerHTML` at each) next to the strip's
  shots, so the difference can be seen; and its DOM check is to serialise the whole `.inst-b`. S12's own captures of
  the body taken just after the last frame and again a second after the cold render were byte-identical in the run
  that failed (diag1), so the cause is not yet known.

## 11. Open plan items (S12 does not close while these stand)

- The intake's `Expand` and the header's `Time ±15m` chip: two of the plan's three entries (INSTRUMENTS-PORT §6.4
  e2e). Both wait on requests (S7's `onExpand`, INT's chip, §10); until they land the e2e opens the state from ⌘K
  only. When they land, `sandhi.mjs` opens the state from each and times the cold switch from each against the 150 ms
  budget (R-R).
- The unknown-time day ladder's four groups (T1-06 States; the plan's unit test `four groups (Lagna, Moon, Daśā,
  Day)`): the pāda row and the DAY group (vāra, a day row turning at the day's sunrise, which under an unknown time
  always falls inside the civil day, so the vāra itself varies) wait on IC's `unknownTime.moonPadas` and the vāra's
  day ranges (§10). The unit test asserts three groups until then and is restored to four with them.
- R-K in the unknown-time companions (§7): the Candra lagna chart, the Grahas table and the inspector give noon values
  (§10: U2, S1, INT). The e2e's `unknown time: no noon value …` and the state coverage's two unknown-time modes fail
  on them until those requests land; they are not weakened meanwhile.
- The SHIFT strips' pixel check (§6a, `sandhi.motion.mjs`) fails now and then while their DOM check passes; the cause
  is not known (§10, IK `frameStrip`). It is not weakened; S12 looks again with the two PNGs that request asks for.
