# IN-sandhi: the Sandhi Ladder (T1-06) in the Overview

Status: written by Wave 2A package S12 (INSTRUMENTS-PORT §6.4) before the code it describes. This file is the
display-spec delta of T1-06 (`docs/plan/INSTRUMENTS.md`) as built: the base instrument with BT6 (the trial chart, IC
§10), and the 2A-4 layers BT1 (the changes over the whole window, IR-BT §2), BT2 (the part names at each change, IR-BT
§3) and BT5 (the birthplace clock's readings, IR-BT §4). §3 says what each layer gives and what the ladder draws while
its request is in flight or after it failed. Where this file differs from T1-06, this file wins for the Overview's
Sandhi state and lists the difference in §9. The frozen prototype (`docs/plan/design/prototype/instruments/06-sandhi-
ladder.*`) is a design reference only; its recorded defects (INSTRUMENTS-PORT §9.2, the S12 row) are not carried over
and §8 holds the tests that keep them out.

| What | File |
|---|---|
| Rows, segments, the key line, the bracket, the checks and every word the ladder says (pure, engine output only) | `src/renderer/src/instruments/sandhi/model.ts` |
| The BT1 and BT5 requests, their keys and the prefetch (pure) | `src/renderer/src/instruments/sandhi/requests.ts` |
| Geometry: the base and state scenes (pure) | `src/renderer/src/instruments/sandhi/layout.ts` |
| The card, its keys, pointer, overlays and the trial bus | `src/renderer/src/instruments/sandhi/SandhiLadder.tsx` |
| The pins of each tab (the card's `P` and the inspector's Pin) | `src/renderer/src/instruments/sandhi/pins.ts` |
| The inspector's `Trial time` section (§2a) | `src/renderer/src/instruments/sandhi/inspector.tsx` |
| The Overview's Sandhi state (slots, the trial chart, Esc chain, ⌘K) | `src/renderer/src/views/Overview.tsx` |
| The ladder's own rules, scoped `.view-overview` | `src/renderer/src/styles/views/overview.css` |
| Unit tests (S12-A1 included) | `test/ui/instruments/sandhi.test.ts` |
| e2e (S12-A2, S12-A3, the audits) | `test/e2e/steps/instruments/sandhi.mjs`, `sandhi.motion.mjs` |

## 1. No astrology in the renderer (D24)

Every value, edge and status is `ChartResult.sensitivity` (astro-core §1.4), `ChartResult.unknownTime` (UT-5, UT-6),
`ChartResult.dashas.vimshottari.seedSensitivity` (dashas §1.8), a trial chart from `computeChart` with
`opts.trialOffsetMs` (IC §10.1), BT1's `sensitivityWindow` record (IR-BT §2), BT2's `part` of a change (IR-BT §3) with
the chart's own part at the birth (`vargas.charts[V].positions.As.deity`, the same function, IR-BT §1), or a BT5
`wallAt` reading (IR-BT §4). The ladder formats and looks up; it never searches for a flip, never bisects with trial
charts, never derives a pāda or a vāra from a longitude and never applies a zone's rules to a clock.

## 2. Where it lives and how it opens

- The Sandhi state is the tab's bus key `open.sandhi` (IK §10). It opens from ⌘K `Birth-time sensitivity`, a view
  command of the Overview (listed while the Overview shows, §9 R1), and from the `Expand` button of the intake
  Sensitivity strip (`components/Sensitivity.tsx`; the sheet passes its `onExpand`, views/BirthForm.tsx: Expand submits
  the sheet as its primary button does, the shell opens the new chart's tab at the press, and Expand shows its Overview
  and opens the state there while the chart is computed and saved: the opening tab, below; SCOPE C106, C129),
  and from the chart header's Time chip (`Time ±15 min`, a button named `Time ±15 min: birth-time sensitivity`,
  shell/ChartHeader.tsx, offered while the chart has a ladder; AppShell `openSandhi` shows the Overview and opens the
  state from any view). All go through one opener (`openSandhiState`), which also moves the focus into the card: to the
  pressed Window button of its title row (the day ladder: its first row), so opening never scrolls the body. The e2e
  times the cold switch from the chip on the Vargas view, as from the number key (§8), and closes the state again to
  find the focus back on the chip.
- The opening tab (SCOPE C129): from Expand's press until the chart is computed and saved (the shell's view request
  `the chart`, shell/workspaceModel.ts `CHART_REQUEST`), the tab's Overview has no chart (`chart` null) and lays the
  state out from the intake's preview (`OpeningTab.preview`, the chart the sheet's Sensitivity strip drew: the same
  instant and settings, with its sensitivity) at the sizes the landed chart's first frame takes: the slots' edge, the
  card's rows, bar and other clocks, its title row and its need. Nothing of the chart is shown: the slots, the legend
  line, the card's title row past its title (note, controls, Copy as text, Collapse) and its rule line are hidden in
  their places (overview.css `.ov-pending`, visibility, never display); the canvas is `aria-busy`; the card's body is
  one area held for `the chart` over its whole drawing (`data-pending="the chart"`, kit `PendingSeries`), its drawing
  named `Sandhi Ladder, the chart: computing` and its spoken list that line alone. Where the landed rows will scroll
  the body, the pending body keeps the scroll box's size and its scrollbar's gutter, so the drawing keeps the landed
  width, but does not scroll: it holds nothing to scroll to (SandhiLadder `HELD_SCROLL`). The card asks no layer (BT1, BT5,
  BT6), takes no key and no pointer, gives the inspector nothing, and takes the opener's focus request only once the
  chart lands. Collapsed (the card's stored state, kept per surface across restarts, which no opener changes), the
  pending card is its control row with its title alone shown: Copy as text and Expand are hidden in their places, as
  the open card's controls are. It has no body, so it holds no area, and the Grahas table that the collapsed row
  stands under is hidden in its place, as the slots are (overview.css `.ov-pending .ov-sl-row > .panel.lower`). The
  canvas's `aria-busy` says the chart is being computed. Landed, the card stays collapsed and the table shows, in the
  same places. The landed chart then goes to the same canvas and card (views/Overview.tsx: one `OverviewCanvas` for
  both, so React keeps each element; the card's drawing is the same mount, its first paint the pending one's), and
  the state is drawn as any first mount draws it, BT1 and BT5 asked from the landed chart. Expand acts only on a
  current preview (SCOPE C134; U3 §1 The opening tab): while the intake's Sensitivity section is stale, it is
  `aria-disabled` and says why. Where a historical clock is chosen in the India dialog after the press (U3 §1's
  stated limit: the input is then read on another offset, so the preview is not its own), or the time is unknown, the
  opening Overview is an empty, busy canvas until the chart lands. Unit tests `The opening tab: …` (the Overview rendered to markup): with the
  state open and the reference chart as the preview, the canvas `view-overview ov-canvas ov-sandhi ov-pending`,
  `aria-busy="true"`, the slots `ov-D1`, `ov-D9` and slot 3's, the card `data-inst="sandhi"` and its spoken list
  `Sandhi Ladder: the chart: computing` alone; with the chart landed, the canvas's classes without `ov-pending`, no
  `aria-busy` and the chart's spoken list; with no preview, the state not open, or the time unknown, the empty busy
  canvas. `nothing of the chart shown, the card open or collapsed: …` reads overview.css's `.ov-pending` rules against
  the held markup: they hide by `visibility` and never set `display`, and every element of the held canvas lies under
  an element they hide (or the `hidden` attribute), except the card's title, its body and its spoken list, and the
  boxes that hold them, which carry no words of their own. Collapsed (the kit's store stubbed), the card's body is
  empty and `hidden`, it has no rule line and no spoken list, and the Grahas table (`section.panel.lower` under
  `div.ov-sl-row`, holding the `table`) is hidden by its own rule. Landed and collapsed, the table shows. Without the
  `.ov-pending .ov-sl-row > .panel.lower` rule the test fails (`section.panel.lower` and 366 more elements shown).
  The markup holds no drawing, because the body's box is not measured outside a browser, so the drawing's one area,
  the slot heights kept and the landing as one element are the e2e's (§8, Expand).
- In the Sandhi state the Overview's three slots are D1, D9 and the varga among the sixteen, D1 and D9 excluded, whose
  nearest listed edge is closest to t₀ (ties in chart varga order); beyond the polar limit slot 3 is the Candra lagna.
  Slot 3's heading says why that varga is shown, by its own fit ladder (never an ellipsis; the rule's words `nearest
  flip` always stay): `nearest flip · −0:17`, then `nearest flip`, and in a trial `t₀’s nearest flip · −0:17` first (the
  slot draws the trial chart, its varga chosen at t₀). The rule's words always stand in the heading: where no rung fits
  beside the slot's name and its trial mark, the name gives way first, its Devanagari (the prototype's `fitSl3`), then
  its IAST name, the varga's key staying (`D45  Trial −7:50  t₀’s nearest flip · −0:17`), and the note takes the
  fullest rung the row then leaves room for (Overview `RuleHeading`, measured before the paint, again as the row
  resizes, in the frame of the resize, before its paint: the observer's update is committed at once, `flushSync`, as
  is `FitHNote`'s; committed a frame later, it showed the rung of the edge before for one frame, S12 review 1 of wave
  4's Expand runs reading `span.h-note 991,186 58×14 → 951,186 99×14`; the name's widths are read with the name whole
  and laid out, and a heading with no box, mounted out of the document, fits nothing until its row is laid out: an
  opening tab's pane is attached after its content's layout effects (AppShell `TabPane`), and a fit from the zero
  widths read there kept the name whole beside a note 44.29 px past its row, §11; never an ellipsis, never cut: S12
  review 3 read `Trial −7:50 nearest fli`). The heading row is the chart
  square's width (U2's `.chart-h`), so in a trial at 1440 the D45 slot's `D45 Akṣavedāṃśa अक्षवेदांश` and `Trial
  −7:50` leave no room for a rung, and the name's Devanagari given up would not make room for `nearest flip` either
  (e2e run S12-BT-b2rev3-r4: −5.8 px left, 48.1 px more without the Devanagari, `nearest flip` 48.9 px): the note was
  then left out and the rule stood only in the slot's hidden heading and its drawing's title, which C21 does not
  count as a place in words (S12 review 2, shot 337). The name given up is never lost: the slot's chart name, its
  drawing's title and its hidden heading, is `D45 Akṣavedāṃśa, nearest flip −0:17` at every width (in a trial `D45
  Akṣavedāṃśa, trial −7:50, t₀’s nearest flip −0:17`), and the key names the slot's ladder row (§9 R36). A name that
  gives way keeps its box: its last part shown (the IAST name, else the key alone) carries the Devanagari gloss's line
  box (an empty inline in the gloss's face, size and line height, chart.css's rule for a name without its gloss;
  overview.css `.vn-name > :last-child:not(.deva)::after`; a whole name keeps its own boxes, its key's box the Candra
  card's key's, overview.mjs `the D1 note … the names on one line`), so
  the three slot keys stand on one baseline whatever each name shows. In a trial at 1440 the D45 key alone stood a
  device row (0.5 CSS px) under D1 and D9 (S12 review 1 of wave 3, shot `337-…`: the `D` ink on rows 28 to 46 against
  27 to 45); the e2e reads the three keys' text baselines at t₀ and in the trial (`the slot keys stand on one baseline
  …`, within 0.05 px). A heading as
  wide as the slot's card, as the prototype's `.slot-h`, is U2's to give (§10). Its title gives the rule whole (`Of the sixteen varga Lagnas other than D1 and D9 (the slots
  beside it), the one whose listed flip is nearest the recorded time: D45, −0:17`). So
  the slot is tied to its ladder row and the bracket's end (`D45 −0:17`). Not the prototype's `nearest flip of 16`: D1
  and D9 are not candidates, so where one of them flips nearer t₀ `of 16` would be false (§9 R32).
  The card takes the Grahas table's place under the legend line; the legend line stays and keys the slots shown: in a
  trial, the trial chart they draw, so its Lagna lord, R, C and degree samples are that chart's (Overview
  `OverviewLegend`). It keyed the recorded chart, and past the reference chart's D1 flip at +0:44:57 the D1 slot
  underlined Su (Siṃha) while the legend read `Mo Lagna lord` (S12 review 2 of wave 4; e2e `the legend keys the slots
  shown …`, at t₀ and past that flip, against the D1 slot's underlined token and the engine's lord of the 1st bhāva).
- The slots yield height to the card (T1-06 Placement): their charts are drawn at the edge that leaves the card its
  whole stack at the base pitch (every row shown and the bracket, nothing under a fold), never below 216 (size class
  S) and never above the edge the slot's width gives. Spare height then goes to the body (§4). At 1440 × 900 the card
  is 1100 × 311 with the four default Lagna rows of the reference chart (body 235; 293 and 217 with three), at
  1280 × 900 940 × 311; a window too short for that at 216 lets the body scroll (§6). A body that scrolls rests where
  its footer, scrolled to the top, stands under a whole row (the row's foot plus the 17 px foot band, 33 with other
  clocks, §6): the card states its whole height and these rests (layout `restBodies`, `SandhiNeed`), and the host gives
  it its whole stack where that leaves the slots 216, else the tallest rest that does (layout `restingCard`, Overview
  `sandhiSlotEdge`), the slots taking the rest. So no band of empty surface stands between the last whole row and the
  footer: with the sixteen at 1440 × 900 the card is 323 (body 247, the footer from 230 under the D16 row), where a
  body of 261 would leave the footer 14 px under D16 with the D20 row hidden.
- Closing (the card's × or the last `Esc` of the chain; `Esc` in the day ladder) sets the trial offset to 0, clears
  the ladder's selection and restores the user's slots (the stored `overviewSlot2` was never written). The card goes
  at once (`flushSync`), and a focus it held goes to the element that held it when the state was opened (`open.ts`
  `sandhiOpener`), where that is still shown, else the chart name (components/ui `restoreFocus`, as a dialog's close
  does): closing once left the keyboard and a screen reader on the page's body (S12 review 2).
- The trial lives while the Overview shows it: leaving the view (or the chart tab) takes the trial off the bus, so
  the status bar and the header chip say nothing on a view that draws the recorded time, and coming back puts it on the
  bus again (the ladder keeps it), so the slots draw the trial chart on the switch back, which is warm (an `<Activity>`
  shows again the Overview it kept; no first mount, SCOPE C59): the one the Overview kept from before the switch
  (`useSwr`'s value), at its first paint, never the recorded chart for a frame. That paint waits on no BT6 call. On a
  first mount off t₀ (a new tab, §8) the slots have no trial chart yet, and the Overview's frame waits for it: the
  canvas stands empty (`aria-busy`) until BT6 answers, then the frame, the slots and the card paint together at the
  trial (R-R: a partial paint is a wrong paint; BT6 is no slow request, the plan's frame is 99 ms = 34 + 15 + 50). Once
  the frame has painted, a probe move keeps it: each slot keeps the chart it draws, named by its own offset, until the
  next trial chart lands. A BT6 that fails lets the frame paint the recorded charts, each named as the recorded one.
  The e2e times BT6 from the key to the frame and reads that no frame draws the card or a slot before every slot reads
  the trial (§8). BT6 is a view request the kit records (`recordViewRequest`, label `the trial chart`), so the cold
  switch's timing names it; it is not kept in the kit's cache (a trial chart is about 440 kB, and the cache keeps up to
  256 entries: some 110 MB of charts no other view reads), but in the Overview's own `useSwr`, latest wins (S12 review 1
  of wave 4, items 1, 7 and 16).
- Collapse (I1) makes the card the control of T1-06 in the canvas's last row (its title, Copy as text and Expand, in
  one 28 px row): the Grahas table returns above it at the full width, and the slots return to their own size.
  Expanded again, the card's first painted frame is its settled layout: the card's box, its body's, its scroll box's
  and the drawing's (its viewBox and width, within the scroll box's view) stand where they settle (§4), and so does its
  title row, which is the one its width alone gives (§5; e2e `Expand at 1366 × 768 paints the settled card from its
  first frame` and `… draws the title row its width alone gives`, also at 1280 × 800 and 1440 × 900). The slots'
  edge, which gives the card its height, settles in that frame too (§10, the Overview's request).
- The card ends the canvas, open or collapsed, and its 1 px ring (the kit card's outline, a box shadow) lies outside
  its box: in the Sandhi state the canvas keeps 1 px under it (`.ov-sandhi`), so the ring stands inside the canvas and
  the workspace's view and is never cut at the canvas's foot. Collapsed, the focus stays on the card's Expand (§6),
  a 24 px button 2 px inside the 28 px row's top and foot. The row's buttons ring 1 px out (overview.css
  `.sl-card.inst-collapsed .inst-btn:focus-visible`, `outline-offset: -1px` on the 2 px ring), so the ring stands
  inside the card's box with 1 px of paper to its edge, never over the card's own ring, and the canvas's 1 px is for
  the card's ring alone (§8 Collapsed). Before, base.css's ring, 2 px out, reached 2 px under the card and the canvas
  kept 2 px for it (S12 review 2 of wave 3, run S12-w3-b2fix-r1); it lay over the card's ring and ran 1 px past it, top
  and foot (S12 review 1 of wave 4, item 23), and that 2 px rule is gone. Run S12-w4-b2rev1-r2: `the focused Expand's
  ring from 790.00 to 816.00 … inside the card's box 789.00 to 817.00 … with 1 px of paper`; in shot
  `352-sandhi-collapsed-1280.png` at x 1836 the card's outline is at y 1228–1229, the ring at 1232–1235 and
  1280–1283, the outline at 1286–1287.

## 2a. The inspector's `Trial time` section

- T1-06 (as R17 is reconciled, R-M): Pin and `Back to t₀` sit in the inspector's birth-time hero with the probe's
  readout, and its Pins list names every pin. The ladder registers the section `sandhi.trialTime` (title `Trial time`,
  kit/inspector.ts) from `instruments/sandhi/inspector.tsx`. Its title names what it holds, the probe's trial time and
  the pins (the probe is the slider `Trial time`): with no focus the Inspector already heads its own section `Birth
  time` (S1's sensitivity section: the U note and the sixteen Lagnas' stability), and the two sections, one under the
  other, were both titled `Birth time` (S12 review 2; §9 R35; the e2e reads every section heading of the inspector
  once). The Inspector renders it below its focus body on the
  Overview while the tab's Sandhi state is open on a chart with a known time (`open.sandhi`, `chart.sensitivity`; the
  day ladder has no probe and no section).
- The readout: at t₀ `Recorded · U ±15 min` (`Recorded · U assumed ±5 min` for the Settings default, W9); off t₀ the
  trial note `Trial +4:12 · not the recorded time` in `--caution` at 500 (§5), then the probe's clock reading
  (`04:56:12`, §3) and the rows the probe's value text names (`D9 Lagna Makara · Deva, D45 Lagna Tulā; 6 others as
  recorded`, §5). The words are the card's own: the card publishes its probe's clock and rows and each pin's for its tab
  (`publishSandhiInspector`), and the section says nothing the card has not.
- `Pin` pins the probe as `P` does and says the same through the live region (`Pin P1 +4:12`; `P1 +4:12 is pinned
  already`; a fourth `Pin P3 +4:12 (at most 3 pins: the first one goes)`); `Back to t₀` sets the trial offset to 0
  through the tab's bus (`aria-disabled` at t₀, its title then `The probe is at t₀`). The pins are the tab's
  (`pins.ts`): the card's `P` and the section's Pin write one list, kept while the state is open (a view switch keeps
  them) and cleared when it closes.
- The Pins list: `P1`, `P2`, `P3`, each with its offset and its clock reading (`+4:12 · 04:56:12`), its title the pin's
  line of the spoken list (`Pin P1 +4:12: plus 4 minutes 12 seconds, 04:56:12: …`); with no pin, `Pins —`: the one
  empty value (W15, components/ui `None`: `—` drawn, `none` spoken), `P pins the probe` in its title. The section once
  wrote the word `none` there, a second empty-value convention a few rows under the Inspector's `Puṣkara —` (S12
  review 1 of wave 3).
- The pins are per tab and live while the state is open: the e2e (R-Q, §8) sets P1 and P2 on the reference chart and
  reads them back in the inspector after a switch to Vargas and back and after a switch to a new chart tab and back,
  and reads `Pins —` on the new tab.

## 3. Data rules: the chart, BT1, BT2 and BT5

- **The chart's lists.** The engine lists the changes inside `(−U, +U]` (at most 16; null beyond) and the edges of the
  birth's own value `[prevMs, nextMs)`. Where the window lies inside ±U (W ≤ U) and no list of a row the ladder can
  show is null (the sixteen Lagnas, which `E` shows, the Moon's three facts and the vāra: so `E` never starts a
  request), the chart's lists cover the window (IR-BT §2.2 (b)) and nothing is asked: a row is listed over the whole
  window.
- **BT1, the window's lists.** Where W > U, or the chart list of a row the ladder can show is null (more than 16
  changes: BT1's cap is 64; requests.ts `windowNeeded`), the card asks `sensitivityWindow` at `windowSec = 60·W`. Its record lists each fact's changes over `(−W, +W]`
  (null beyond 64) with the chart's facts, values, edges and statuses. Each row then reads its BT1 list: the row is
  listed over the whole window `[−W, +W)`. The first stretch's value holds from `−W` (a change at `−W` itself is not
  listed, IR-BT §2.2), so its start reads `−W or earlier` unless it is the birth's own value with its `prevMs` (an
  engine edge); the last stretch's value holds at `+W` and ends after it (`after +W`). The key column's note, the bar's
  counts and statuses, the key line and the bracket stay the chart's (U, not W: IR-BT §12 Q1).
- **BT1's cap.** A row whose BT1 list is null (more than 64 changes in ±W: the D40, D45 and D60 Lagnas of the
  reference chart at ±120 min) reads its chart list instead: known over `[−U, U]` and its birth segment, elsewhere
  `not listed`, its spoken line, its stretches' titles and the stepper's title saying why: `more than 64 changes within
  ±120 min`; the lane says it too, in its stretch past the listing (§7 Caps). A row capped by both lists is known over
  its birth segment only.
- **While BT1 is in flight** (R-R): every lane is held at its final size and nothing is drawn in it (`PendingSeries`,
  `data-pending="changes over the window"`): no stretch, flip, junction, value word or `as recorded` step. The row
  keys, their notes, the bar, the key line, the axis, the ±U band, t₀, the bracket and the probe stand: each reads the
  chart alone. The row's spoken line and the probe's value text say `changes over the window: computing`; the Flip
  stepper has no flip to step to and its title says the same. A paint of the chart's ±U part of a row before BT1
  lands would be a partial paint (R-R): the stretch that crosses ±U grows when BT1 lands.
- **When BT1 fails**, each row reads its chart list: known over `[−U, U]` and its birth segment, elsewhere `not
  listed`, the stretch's title and the stepper's title saying `changes over the window could not be computed: the
  rows list the changes within ±15 min`, and the spoken list leads with the same.
- In whole milliseconds, as the stretches are drawn (`[from, to)`), a chart-listed row's known span is `[−U, U + 1)`:
  the value at `+U` itself is known, since a change at `+U` is listed; a BT1-listed row's is `[−W, W + 1)`.
- A vāra change whose `from` or `to` is null (a Vedic day with no next sunrise, and the time until the next sunrise:
  astro-core §1.4.1 fact 5, near the onset or end of the midnight sun or the polar night) bounds a stretch of its own
  with no value. It is drawn and said in the engine's words for a day with no sunrise, as the Pañcāṅga's Vāra row and
  the prep brief say them (planetFacts `polarEventText(chart, 'sunrise')`: `no sunrise at this place`, the clause of
  the engine's `SUNRISE_POLAR` note; W4, W17, §9 R34), the note's sentence in its title where the engine gives one for
  the chart (the polar row below: `… are not computed: this Vedic day has no sunrise at this place.`), the clause
  alone where it gives none (the Tromsø births of 24 Nov and 23 Jul 1995, whose notes name only the next sunrise);
  `no vāra` where the stretch is narrow, the probe there says `no vāra`, and no word or fill gives it the birth's vāra
  (model `noVaraWords`).
- A stretch's title (the plot's pointer title over it, §4; no `<title>` element) names its value and its ends as
  offsets from t₀, both `h:mm:ss` where either is an hour or more away (§5): on the reference chart at ±120 min, `D1 Rāśi Lagna Karka from −1:24:27 until +0:44:57 · as recorded`. An
  end the window cuts reads `before −W` or `after +W` (`Moon rāśi Karka from before −2:00:00 until after +2:00:00 · as
  recorded`), so the window's edge is never given as the value's own start or end; an end where listing stops reads
  `−15:00 or earlier` or `after +15:00` (`D9 Navāṃśa Lagna Vṛścika from −15:00 or earlier until −11:45`: the value is
  known there and may run on). The recorded value's title ends `· as recorded`; a stretch with no value is named by
  the row's words (`Vāra: no sunrise at this place, from +10:51 until after +15:00`, then ` · ` and the engine's
  sentence where it gives one); the vāra row's
  titles name the sunrise the day turns at (`· sunrise: Hindu geometric`, §5).
- **BT2, the part names.** A Lagna row of a varga whose default method names its parts (IR-BT §3.1: D3, D4, D7, D9,
  D10, D12, D16, D20, D24, D27, D30, D40, D45, D60) names each stretch's part: the `toName` of the change it begins at,
  else the `fromName` of the change it ends at, else (a stretch with no listed change either side, the birth's) the
  chart's own `positions.As.deity` of that varga. Between two changes the name is one (IR-BT §3.2), so a stretch has
  one; where a change's `fromName` and `toName` are equal (D60 at a sign start) both stretches say the same name. The
  check `segments tile` withholds the drawing where a change's `fromName` is not the previous change's `toName`. D1,
  D2 and a varga under another method have no part names (the field is absent), and the row says its signs only.
  A part is written as the Vargas view's tables and the Strata write it, by the app's one lookup (model/vargaNames
  `partName(varga, name, mode)`, SCOPE C37; the ladder has no copy of its own): the deity column's IAST (`deityName`,
  ruling 14: the engine's `Rakshasa`, `Manushya`, `Varuna`, `Aswini Kumara` are `Rākṣasa`, `Manuṣya`, `Varuṇa`,
  `Aśvinīkumāra`), and under the Devanagari labels that IAST in Devanagari by the standard IAST ↔ Devanagari mapping
  (`Rākṣasa` → `राक्षस`, `Agastya` → `अगस्त्य`; a D60 part as `SHASHTIAMSA_SPELLED` spells it), in every varga, so a name
  is spelled one way across the app (W17): the drawn words, the titles, the spoken lines, the probe's value text and
  Copy as text alike. A name the tables do not hold is shown as the engine gives it. The check `segments tile` reads
  the engine's own strings. Before C37 landed, a part under the Devanagari labels was Latin IAST in every varga but D60,
  so one card wrote one deity in two scripts and every drawn word joined a Devanagari sign to a Latin part (`वृश्चिक ·
  Agastya`, S12 review 2, shot 357; unit `under the Devanagari labels every part a lane draws is Devanagari …`).
- **BT5, the clock readings.** The card asks `wallAt` at the window's ticks (§4: every tick step from −W to +W, both
  ends included). Each tick is labelled with its reading (`04:22`, `04:22:30` where any reading of the window is off a
  whole minute); a reading whose clock moved between the birth and the tick (`wallMs − birthWallMs − ms` not 0,
  astro-core §1.4.7 Marking) carries its offset (`01:00 UTC−05:00` on the New York fall-back of 2024-11-03). While the
  readings are in flight the tick labels are held (`data-pending="clock readings"`; the ticks stand); where they fail,
  or the chart has no birth reading (`birthWallMs` null), a tick is labelled by the bracketing rule below, else by its
  offset (`−30 min`). Every engine edge said by its clock (a change's `wallMs`, `prevWallMs`, `nextWallMs`) carries
  its offset the same way where its clock moved.
- **The probe's and the pins' clock.** The reading at an offset is the engine's own where one is read at that very
  instant (t₀, a tick, a listed change, an edge); else, where the nearest readings before and after it (BT5's ticks,
  the listed changes and edges) show the same clock change `c`, it is `birthWallMs + ms + c` (a clock that changes and
  changes back between two readings, at most one tick step apart, is no zone's: the assumption `windowEdgeClock`
  states for hours, here for minutes); else the card asks `wallAt` at that offset (a probe or pin between the two
  ticks either side of a clock change) and says `the probe's clock reading: computing` until it lands. So a reading is
  never guessed across a clock change.
- The LAGNA group's default rows are D1, D9, D10 and slot 3's varga when it is another (chart varga order), so every
  slot chart has its row in the ladder (T-EQ and T-LINK on the default rows); `E` shows the sixteen.
- **Prefetch** (R-R): when a chart with a known time opens, the kit's prefetcher queues BT1 and BT5 for the tab's
  window (its stored preset, else the default) and then for every other preset, so a window change and a cold switch to
  the Overview find them in the cache. Keys carry the tab, the chart's input and settings and the window. A prefetch
  runs on host B, and the kit sends none before a request the user caused has started host B (SCOPE C101); the
  ladder's own view requests run on host A and start nothing there, so on a chart where no view has started host B
  the queue waits, and each window's lists are asked when the card first draws that window (§6a).

## 4. Geometry (F4 on elapsed time)

- x(ms) = x₀ + P·(ms + W)/(2W), x₀ = 200 (the key column), P = body width − 240 (a 40 px right margin): 828 at
  1440 × 900 (the prototype's 826 was a 1066 px body), 668 at 1280. Every edge and the probe name the frame `sl`
  (a `TimeFrame` in JD UT, IK §4), so T-TIME reads them back within 1 s.
- W ∈ {5, 15, 30, 60, 120} min; the default is the smallest preset over U (±5 when U = 0; 120 when U ≥ 120 min).
- Rows from the top of the body: the Varga Lagnas bar (y 8, 18 high: 16 cells in chart varga order, each inset 1.5 px
  from its pitch, so cells stand 3 px apart, and centred in a 24 px target), the key line (10 high), the axis row (18:
  labels, then ticks 4.5 px long down to the lanes), the LAGNA group (D1, D9, D10 and slot 3's varga, §3; all sixteen with `E`), the MOON group (rāśi, nakṣatra, pāda), the DAY
  group (vāra), the bracket row (14), and, only on a chart that offers other clocks (below), the clocks row (14, 2
  under the bracket row). The axis row stands 5 px lower than the key line's own 5.5 px gap would put it, room kept
  for the probe's focus cap (layout `CAP_ROOM`, below). Rows are 18 px with 3 px between groups: 217 px in all with
  three Lagna rows, 235 with four, 16 more with the clocks row. A lane's box (its fills, edges, outline and selection) stands 1 px inside its row, top
  and bottom (T1-06's lane grammar, the prototype's inset lanes; layout `LANE_INSET`): two lanes of a group stand 2 px
  apart, of two groups 5. A taller body gives +2 above the key line, +6 above the axis, then raises the row
  pitch to at most 26, then the group gaps by at most 6; what is left stays below the bracket (or the clocks row).
- Other clocks (T1-06 `time.historicalAlternatives`; INSTRUMENTS-PORT §6.4 Data): an Indian birth before 1956 may have
  been read from another clock than the zone's (astro-core §4.5: Calcutta, Bombay and Madras time, IST, war time, the
  birthplace's mean time; each offered only while it was kept, and a city's clock only within 50 km of that city,
  SCOPE C87; Madras time for readings in [1870-01-01, 1906-01-01), at any place, SCOPE C123: a Bombay birth of 1950 is
  offered its mean time and Bombay time, no Madras time, no war time and no Calcutta time; a Bombay birth of 1900
  entered on UTC+05:30 is offered Madras time, its mean time and Bombay time). The ladder draws the clocks the engine
  offers. The same clock reading on clock `a` is the instant
  `offsetMinutes − a.offsetMinutes` minutes from t₀ (the chart's resolved offset less the alternative's: arithmetic on
  the engine's two offsets, no astronomy); an alternative at 0 (the clock the chart already reads) is not drawn. One
  inside ±W (strictly) is a dash 2/2 `--text-3` line from the tick row through the last lane and on down to its tag in
  the clocks row, broken clear of every text, its frame `sl` value its instant (T-TIME), and tagged `Bombay time
  +39:00` (10 px, `--text-3`) at its line (3 px right of it, else ending 3 px left of it). Lines whose tags would meet
  (a tag right of one would come within 3 px of the next line) share one tag, 3 px right of the last of them, else
  ending 3 px left of the first (`LMT +38:28 · Bombay time +39:00` for a Bombay birth of 1950 at ±60 min, the two
  lines 3.7 px apart at 1440; `Madras time +8:50 · LMT +8:53` for a Madras birth of 1900 entered on UTC+05:30, whose
  mean time is 3.16 s after Madras time); where the shared tag has no room, each is tagged on its own (the Bombay birth
  of 1900 at ±60 min in a 1068 px body: `LMT +38:28` ending left of its line, `Bombay time +39:00` right of its). Those beyond ±W are edge chips at the plot's ends in the clocks row: the shared
  arrow's shape (Icon `arrowr`/`arrowl`, 10 px) pointing out of the plot, then the words, nearest first (at ±5 min a
  Calcutta birth of 1900 entered on UTC+05:30 has `Calcutta time −23:20 · LMT −23:27` at the left end and `Madras
  time +8:50` at the right, the Bombay birth of 1900 `Madras time +8:50 · LMT +38:28 · Bombay time +39:00` at the
  right, the Bombay birth of 1950 `LMT +38:28 · Bombay time +39:00`), the farthest left out
  where they do not fit. The tags are placed first, left to right, then the chips; every tag and chip is 8 px clear of
  every other text of the row and 3 px clear of every line but its own, so each line runs whole into the clocks row.
  The row's key column reads `Other clocks` (10 px, `--text-3`). A tag or chip with no room is left out (its line
  stays); the spoken list, Copy as text and each line's `<title>` name every alternative, and the card names what it
  left out (SCOPE C21, §5 `Not drawn for want of room`): in the unit test the Bombay chart of 1900 at ±15 min has no
  room right of its Madras tag for the chip of the LMT and Bombay time, at ±30 min none for its `Bombay time +39:00`
  chip beside the LMT's, and at ±60 min in a 908 px body none for its `LMT +38:28` tag; a Calcutta birth of 1900
  entered on UTC+06:30 (war time's offset) at ±60 min none for its `IST +1:00:00` and `Madras time +1:08:50` chips at
  1068 px. At 1440 the Bombay chart of 1950's tags and chips all fit (the e2e: at ±30 min the chip `LMT +38:28 ·
  Bombay time +39:00`, at ±60 min the shared tag). The tags' words are the intake dialog's names (`Calcutta time`, `Bombay time`, `Madras time`)
  with `IST`, `War time` and `LMT` for the three long ones (`Indian Standard Time`, `War time (IST + 1 h)`, `Local
  Mean Time of birthplace`), which the titles carry.
- A body shorter than the rows scrolls (§6): the drawing keeps its 18 px pitch and its own height (padded under its
  last row so the end of the scroll is a snap point, §6), and is drawn
  narrower by the width its scroll box's scrollbar takes (a classic scrollbar; an overlay one takes none), so nothing at
  its right edge (the bracket's tail, a clock's tag) sits under the scrollbar. The day ladder does the same. The body's
  box and the scrollbar's width are read as they change and committed before the paint (SandhiLadder `useBox` and
  `useGutter`, `flushSync` in their observers), and each body the card mounts has its own scroll box read afresh, so
  every painted frame lays the drawing out for the body it stands in. Detail-QA round 1 (overview-19) found both read a
  frame late. On Expand at 1366 × 768 the drawing painted 240, 239, then 240 px tall, each time laid out for the
  body's height before. After a collapse the scrollbar's width stayed 0, so the expanded drawing stood 994 px wide in a
  983 px view, its right 11 px under the scrollbar.
- Fills alternate `--seg-a` / `--seg-b` from the recorded value's segment (`--seg-a`); edges 1 px `--chart-frame`;
  value labels at x = a + 3, 10.5 px, the recorded value's `--text-1` at 600, the rest `--text-2` at 400 (the
  prototype's; all in `--text-1` the lanes read denser than the design, the recorded one told by weight alone); a segment too narrow for its full name
  shows its short name (a sign's abbreviation, a pāda's digit, a vāra's name without `vāra`: `Maṅgala`, `मङ्गल`,
  English `Tue`), then its fill alone, named in its `<title>`. A stretch with a part name (BT2, §3) first says its
  value and its part, `Dhanus · Rākṣasa` (the part as §3 writes it), then the forms above. One form per row: the
  row takes the fullest form that every stretch with room for any form can show, so once one stretch of a row has room
  for its short name only, every stretch of the row says its short name (`Ar Ta Ge Cn Le`, never `Aries Ta Ge Cn
  Leo`), and a row says its part names in every stretch or in none.
- A Varga Lagnas cell always says its key, at 600, and after it, at 400, its status's suffix (T1-06 and the
  prototype's bar: the key bold, the suffix regular): a cell that changes within ±U its count of changes (`D30 1`), a
  cell whose recorded sign lasts under 2U `<2U`; a cell that holds has none. One suffix rule per status (T1-06: `<2U`
  "only when every below-resolution cell fits it with 4 px to spare"; the prototype's `fitAll`): a status's suffix
  stands in every cell of that status where each of them fits its key, a word space and the suffix with 4 px either
  side (layout `CELL_PAD`, `cellWords`), else in none, so the bar never sets a cell that names its varga beside one
  that does not. The key and the suffix are two texts, a word space apart, the space read between two figures (layout
  `cellSpace`): a lone space measures nothing in an SVG text, and the first build drew `D31` and `D301` (§8). The count of a cell below resolution is not drawn in it (T1-06 gives that texture `<2U` alone): the cell's
  title and its button's name give its count and that its recorded sign lasts under 2U (`D45 Akṣavedāṃśa Lagna: 11
  changes within ±15 min; the recorded sign lasts under 2U`, model `barCellName`: belowResolution is a property of the
  birth's own value, astro-core §1.4.3, not of one of the changes; S12 review 1 of wave 3 read `11 flips, one lasts under
  2U`), the row's note gives the count (`11 changes · <2U`), and the key line names the texture (`lasts under 2U`).
  The count is named `changes` everywhere it is said, the bar's key, the cells' names and titles, the rows' notes and
  the capped words (`more than 16 changes`) alike (W17; astro-core §1.4.3 counts `changes`; T1-06's key, the
  prototype's `count = changes within ±U`): the bar's key once said `flips within U` and the rows `11 flips` beside the
  capped cell's `more than 16 changes` and the inspector's `changes within ±15 min` (S12 review 1 of wave 3). `Flip`
  stays the name of the event the probe steps to (the Flip stepper, `Next flip (])`, `nearest flip`, T1-06's
  control). On the reference chart at 1440 and 1280 the three cells that change say `D3 1`,
  `D4 1` and `D30 1` and the eleven below resolution their keys alone: `D45 <2U` with its 8 px is wider than a 1440
  cell (48.6 px), as T1-06 foresaw (`<2U` at 1512 and wider). S12 review 2 saw `D40 9 | 11 | 14` at 1280 (shots 329,
  344): each cell had taken its own rung, a below-resolution cell said its count, and two cells named no varga (unit
  `one suffix rule per status …`; the e2e reads every cell's key and its words' room against its outline at 1440 and
  1280, light and dark).
- The bar's textures are T1-06's (INSTRUMENTS §1.5, the prototype's `sl-cs`, `sl-co`, `sl-cw` and `sl-cd`): a Lagna
  that holds its recorded sign through ±U is a solid `--text-2` cell, its words knocked out in `--bg-surface`; one that
  changes within ±U a 1 px `--caution` outline, its words in `--text-2`; one whose recorded sign lasts under 2U the
  `--caution-wash` with a dotted `--caution` outline (round dots 3 px apart, `stroke-dasharray: 0.001 3`, round caps:
  the conditional mark), never the 2/2 dash, which this card's pins and other clocks use as construction (S12 review 1:
  a stable cell was outline-only, the bar's strongest state its weakest mark, and the below-resolution cell wore the
  pins' dash). Colour is never the only signal: solid, outlined and washed-and-dotted differ in form, and each cell's
  title and button name say its status in words.
- The key line's right part keys the bar in its own drawn textures: a swatch of the solid cell, `holds`, of the
  outlined cell, `changes within ±U`, and of the washed cell, `lasts under 2U` (T1-06's key, the prototype's middle
  rungs `count = changes within ±U` and `recorded sign lasts under 2U`; astro-core §1.4.3 says the same in its own
  words, `changes` and `the birth's value lasts less than the uncertainty window`; `U` is named on the bar's own row,
  `U ±15 min`; the cell buttons and titles say the same); it stands where it fits beside the sixteen's span, at 1440
  and at 1280, the body scrolling or not (unit). Each word of the key is drawn with its swatch's index (`data-key`, as
  the swatch is), so the motion step reads the three words it keeps drawn through SHIFT by their place, not by their
  words (`holds` is also a row's note).
- A flip shared by two or more rows (equal `atMs`) draws one 1 px `--text-3` junction column in the gaps between the
  lanes, from its first member's lane to its last's (one piece per gap, layout `junctionPieces`), behind the edges and
  the words and broken clear of every text, as the prototype draws it behind its inset lanes: it never stands in a
  lane's box, so a lane that does not flip there keeps its stretch whole, and in a member's lane the member's own edge
  stands at its x. Every vertical stroke inside a lane's box is a flip of that lane (T1-06: every vertical edge inside
  a lane is a fact that may differ). Drawn through the lanes between its members (S12 review 2), the column was a
  second edge in a lane that does not flip there, told apart from a flip by its colour alone (`--text-3` against
  `--chart-frame`, both 1 px): it split one stretch into a named one and an unnamed one, and could put t₀ in the
  unnamed one.
- The marks a lane repeats are drawn few (T-PERF, §8): a stretch is one fill (`rect`, its `data-row` and `data-value`)
  and draws no `<title>`, on its fill or on its words, at any window (SCOPE C36): the plot's own `title` is the title
  of the stretch under the pointer (layout `stretchTitleAt`, set as the pointer moves over the lanes and cleared as it
  leaves), so a hover anywhere over a stretch, its words included, shows its title (§3) in one node for the whole
  drawing; IK A1's lane rule (one title per stretch) holds through the plot's title, as C36 rules. The flips' edges are
  one path (`inst-fr`, one piece per edge), the junction columns one path (`sl-junc`), each vertex naming its flip's
  instant in the frame `sl` (`FrameTag.path`); the lane outlines are one path (`inst-lane`). A Varga Lagnas cell's
  title is its button's (`title`, the words of its name), the button lying over the cell's drawn key. (A `<title>` per
  stretch, on its words or its fill, took the sixteen at ±60 and ±120 min to 933 and 1016 nodes at 1440, over the
  800 of §8; and a title on the words alone left most of a wide stretch, the D1 `Karka` stretch about 828 px wide at
  ±30 min and 1440 with words about 45, with none.)
- The ±U band is a `--caution` tint (10 %, the recorded segment's 18 %: 8.89 % over the band) from the tick row through
  the last lane, cut to the window: where U ≥ W (the reference chart's ±15 min at the ±15 and ±5 presets) it fills the
  plot, and the recorded segment keeps its stronger step, so the as-recorded and differs steps mean the same at every
  preset. Its edges are 2 px `--caution` caps on the axis where ±U ends inside the window, never full-height lines.
  t₀ is a 1 px `--text-1` hairline, broken clear of every text as every stroke is; where the probe's stem stands over it
  (the probe at t₀, the default view), it is broken as widely as the stem (2.5 px, 3.5 focused), so no piece of t₀
  shows at a break of the stem (S12 review 3: 1 to 2 px of the black t₀ stood at both ends of each break, ticks of a
  second colour on the blue stem). t₀ is therefore drawn with the state (layout `sandhiState`), not the base, and the
  axis draws no tick of its own at t₀: t₀'s hairline, from the tick row down, is its tick, broken as the stem is where
  the probe stands on it (a static tick there showed a 2 px grey stub between the bold t₀ label's knock-out and the
  stem's top, S12 review 1, shot 327; unit `no tick of its own at t₀`).
- The probe is the drawing's one accent mark: the now-pin head above the axis row and a 2 px stem down through the last
  lane to its foot (layout `lanesBottom`, where t₀ ends), broken 1.5 px clear of the box of every text it passes (the
  knock-out, R23). A piece of the stem shorter than 4 px (layout `STEM_MIN`) is not drawn, nor t₀ under it, so no
  accent speck stands alone between two knock-outs. The stem and its hit target once ran 3 px past the last lane: a
  blue tail under the Vāra lane, longer than t₀, and in a scrolling body, where the stems over the D10 and D45 lanes
  are knocked out round their words, a lone speck redrawn at the top of the pinned footer (S12 review 2, shots 326 and
  344; unit `the probe's stem ends at the last lane's foot …`). Its hit target is 24 px wide, centred on the stem, from
  the cap's top to the last lane's foot (at −W, 188 to 212: its left 9 px stand under the row options, which take a
  pointer there, so the probe is taken by its stem and right side).
- The probe always has a focus ring (SCOPE C93): its target's 2 px ring is the cap over the head (28 × 7 px above the
  axis row, layout `probeCapBox`), centred on the stem, drawn through a mask of one rect (layout `probeRing`). The
  body keeps 5 px of paper between the key line and the axis row for it (layout `CAP_ROOM`), so at every probe position
  no text grown by the knock-out's 1.5 px halo and no swatch of the bar's key stands in the cap's band: the key line's
  words end 2.445 px above the cap and the swatches 4.5 px above it (unit `the probe's focus ring is the cap over its
  head …`: every chart, window, label set, width from 5 to 120 positions and body, at every ⇧ step and flip and with a
  pin at the probe). The ring drawn round the head and stem where a text stood in the cap, and the hit target clamped
  off the key column (`PROBE_HIT_X0`), are gone: at 146 focused positions the round form drew no piece, its lone rail
  read as a second probe or a flip and its outline stood open at a corner, its top stroke met the swatches with no
  paper between, and at −W the cap, centred on the clamped target, stood 5 px off the head (S12 review 1 of wave 4,
  items 2, 6, 12, 13, 14 and 17). No pin's tag is placed in the cap grown by that halo, so a tag never cuts it, and
  while the probe is focused a pin's line is broken clear of the cap grown by the halo (layout `sandhiState`), so no
  pin's line enters it. A pin at the probe, `P`, keeps its tag where it finds room, the key line above the cap among
  them, and its line runs on from the axis row under the probe's stem. Where the key line stands right over the cap
  (its words end 2.445 px above it), the tag, 3 px beside the pin's x, has no piece of line above the cap: none is
  left between the tag's halo and the cap's. Where the body sets the cap lower (its top 8.445 px under the key line's
  words), a 5.95 px piece joins the tag to the cap. Over the unit sweep, of the 240 key-line tags of a pin at the
  probe 180 stand right over the cap and 60 have the piece. Run S12-w4-f2-r2, shot `358-sandhi-devanagari-1440.png`,
  shows the first case: the tag `P१ +१:००` over the cap, no grey in the pin's device columns 1275–1276 between the
  tag's ink (rows 141–155) and the cap's top stroke (rows 168–171). At rest (no cap) the line runs whole from the tag
  to the head. A pin at the probe tagged in the key line once drew its dashed line through the cap's top stroke and on
  between the stroke and the head (S12 review 2 of wave 4, shot 358 of that run: the pin's grey at device rows 163–166
  and 172–173 about the cap's stroke at 168–171). Keeping such tags out of the key line instead left 18 of the 120
  tags the key line held over the unit sweep's 756 positions with no room, the card's note reading `P1 not drawn` (run
  S12-w4-f2-r1, shot 358, in Devanagari numerals), so the line gives way, not the tag. Unit `a pin at the probe never
  cuts the probe’s focus cap, its tag nor its line …`: every piece of every pin's line clear of the cap grown by 1.5
  px, a pin at the probe and one a few px beside it, at every probe position of ±5, ±15 and ±30 min on the three
  charts, every body, in both numerals; it failed on the reference chart at ±5 min, 1068 × 235, before the rule (a
  piece from 41.55 to 49.45 through the cap's 43 to 48.5).
- With the ring, the keyboard focus is the probe itself: its head 11 × 3 px (7 × 3 at rest) and, over the 2 px
  stem, a 4 px one (`sl-probe-f`) knocked out of every text by its own width (3.5 px), the 2 px stem under it broken
  as at rest (2.5 px). Where a word stands too near for the 4 px stem the 2 px one shows, so the stem breaks under
  focus only where it breaks at rest and the focus never takes length from it. Each lane's first words stand 3 px from
  the plot's edge, so at −W the 4 px stem alone was broken in every lane and the focused probe had no stem, or one
  piece of it, where the rest stem ran whole (S12 review 2 of wave 3: the Tromsø and Bombay charts at ±30 min, `NO
  STEM`; the reference chart, one piece from 117.9 to 137.1 where the rest stem runs from 60.6 to 213); unit `the
  probe under keyboard focus is its own focus mark …`, its drawn spans the rest stem's at the window's ends, at t₀ and
  on every flip a row draws. The head's top stands 1 px under the ring's cap (the ring's
  2 px run 1 px either side of the target's top, 5 px above the axis row; layout `PROBE_HEAD`, `PROBE_TOP`): an
  11 × 5 head touched the ring, and the two read as one `T`-shaped mark (S12 review 2).
- Pins (`P`, at most 3) are dashed 2/2 `--text-2` lines, broken clear of every text, each tagged `P1 +4:12` in the
  first of the axis row's free band, the key line or the bracket row that has room within 8 px of the pin (full tag,
  then `P1`). A tag keeps 8 px from every other text and swatch of its band (more than twice the tag's own word
  space, so the t₀ label `04:52` and a tag beside it never read as one label, `04:52 P1 +1:00`) and 1 px above and
  below; it is drawn in `--text-2` at 500, where the t₀ label is `--text-1` at 600. A pin whose tag finds no room is
  still drawn, its line whole; only the tag is left out, and the spoken list, Copy as text and the inspector's Pins
  list (§2a) name every pin, and the card names the tag it left out (SCOPE C21, §5 `Not drawn for want of room`). The bracket line is broken clear of every text in its row, pin tags
  included (S12-A1).
- A bracket span narrower than 16 px (layout `BRACKET_MIN_W`; the sixteen at ±30, ±60 and ±120 min, about 10, 5 and
  2 px at 1440) is one 6 px tick at its centre, with no line, its ends said by their words either side of it: its two
  end ticks and the line between them drew an `H` between the words, read as a letter (`−0:17 H +0:24`, S12 review 2),
  and at the 8 px threshold a 10.5 px span still read as one glyph (`−0:17 ⊢⊣ +0:24`, S12 review 3). From 16 px the
  line is more than twice the ticks' 6 px and reads as a span.
- An open end of the bracket (its span past ±W) is a chevron 3.25 px deep at the plot's end. Inside the span an end's
  word stands 6 px in from the chevron's tip (its depth, half its 1 px stroke, the 1.5 px halo and 0.75 to spare;
  4 px from a closed end's tick), and no line is drawn between the chevron and its word.
- A stretch with no value (§3, the vāra with no sunrise) is filled as any other stretch and labelled `no sunrise at
  this place`, then `no vāra`, then its fill alone, named in its pointer title.
- A message row (the polar LAGNA row, and the vāra row where the engine gives no vāra fact at all, §7) is drawn as a
  stretch not listed is: no lane fill, the card's surface (a not-listed stretch's `sl-unl` is the surface) across the
  window under its words, and inside ±U the band's plain wash over it, never the recorded step; the day ladder's
  `undetermined` and `not computed` lanes are drawn the same way (§7). The engine lists no change for these rows (no
  Lagna fact beyond the polar limit; no `vara` fact where the chart's day has no sunrise, engine `sensitivity.ts`
  `vara !== null`), so the card cannot say they hold through ±U: the recorded step would say `as recorded` where the
  engine says nothing, and the plain wash says what is so, that the fact may differ there; their words say why (S12
  review 2 asked for the lane fill and the recorded step; e2e `polar: the message lanes …` reads both lanes' pixels,
  once no notification shows: in run S12-green-w3-r1 the new chart's save toast lay over the Vāra point, which read
  `#fefefe` against the gap's `#ffffff` under `div.toast.toast-success`, as run S12-green-b2fix3-r4 had read it; run
  -r2, after the toast went, in the display's colour profile (§10, IK): LAGNA, Vāra and both gaps `#f0efe8`, the Moon
  rows' step `#d8d7ce`; stored in sRGB, runs lead-w7-r3 and H5-fix2-r1: LAGNA, Vāra and both gaps `#f0efe5` (the light
  theme's `--caution` `#6E6400` at 0.1 over the surface), the Moon rows' step `#d5d6c9`, the surface `#ffffff`).
- The axis row's key column holds the caption (`Times IST UTC+05:30`) and the window (`Window ±30 min`, right-aligned
  at 188). Where both do not fit, the caption shortens first (`IST UTC+05:30`), so the window keeps its word under the
  bar key's `U ±15 min` and the two ± figures are both named; then the window's word goes, for every preset alike
  (`±30 min` when `Window ±120 min` would not fit); then the window's words go.
- Every stroke the drawing makes is broken clear of every text it would cross, so the audits' crossings are 0 by
  construction, not by luck of position.

## 5. Words

- Title `Sandhi Ladder` with `सन्धि`; the note rungs `which facts may differ within ±15 min of 04:52 IST`, `facts that
  may differ within ±15 min`, `facts that may differ`, `facts may differ` (U = 0: `where each fact would change`,
  `where facts change`), never an ellipsis, and never none: the last rung fits the title row at 1280 beside the
  header's last rung, so the state's caption always shows (at 1280 × 900 `facts that may differ` had no room, about
  92 px left between the title and the Daśā chip, and the note was empty). Every rung keeps its subject: the last rung
  was `may differ`, which at 1280 × 720 made the title row read `Sandhi Ladder सन्धि may differ` (S12 review 2). A U
  the chart does not record (`uncertaintySource` `settings`, the Settings default) is said as assumed wherever U is
  written (W9; the intake's sentence says `Within the assumed ±5 min`): the rungs `which facts may differ within the
  assumed ±5 min of 17:30 IST` and `facts that may differ within the assumed ±5 min`, the bar's key column `U assumed
  ±5 min`, the bar's cells `within the assumed ±5 min`, and the rule line's U tag, which also says where U comes
  from: `U assumed ±5 min, from Settings` (`U recorded ±15 min` for the chart's own U, whose words elsewhere stay plain:
  `±15 min`). It is one tag where T1-06's `[U ±15 min]` names U alone; T1-06's `[basis: chart]` beside it is the Moon
  rows' basis, a tag of its own (R22). At 1280 × 900 the rule line keeps its citation and moves its tags to its title
  (SCOPE C72), and the bar's key column still says `U ±15 min`. The Daśā chip's `at +U` (`−20 d
  at the assumed +5 min`) and a capped row's words (`more than 16 changes within the assumed ±5 min`) say it too.
- A label the drawing has no room for, a pin's tag or another clock's tag or edge chip (§4), is never dropped silently
  (SCOPE C21). The card names each in words, nearest t₀ first, the pins' tags after the clocks: `Not drawn for want of
  room: the Bombay time +39:00 chip; the P2 +4:12 tag` (a tag in the window, a chip beyond it, each in the words it
  would read in full; the kit's `LEFT_LEAD` and `leftOutText`, kit/leftOut.ts). The words close the drawing's name,
  stand as a line of the spoken list and Copy as text, and join the note, whose ladder is the kit's (`leftOutRungs`,
  SCOPE C64) joined to the caption's rungs: its first rung is the caption's first and the words (`which facts may differ
  within ±15 min of 10:30 IST · Not drawn for want of room: the Bombay time +39:00 chip`), then each caption rung with the
  count, `· 1 not drawn for want of room` and then `· 1 not drawn`, and last each caption rung with the compact count
  `· +1`, so the note never stops saying that something is left out (C64: the last rung is never dropped; where no rung
  fits, the last stands, the kit's `leftOutAt`); where the note is not at its first rung its title is that rung's whole
  words. (The caption's rungs alone ended the ladder before C64, so a narrow note could say nothing of what it left out.)
  A trial note's own words go last (S12 review 1 read `Trial +1:00 · 1 not drawn`, `not the recorded time` gone before
  the count, the count in the trial's ink): its rungs are the trial's first and the words, then the trial's first with
  the count (`Trial +4:12 · not the recorded time · 1 not drawn for want of room`, then `· 1 not drawn`), then each of
  the trial's rungs with the compact count, `Trial +4:12 · 1 not drawn` last (model `leftNoteRungs(…, trial)`). A rung
  that ends in a figure takes the count in words, never `+N` (SCOPE C86: `Trial +१:०० · +१` read as an addend to the
  time, S12 review 1 of wave 4, item 8); a rung that ends in a word keeps the compact `· +1` (model `compactCount`).
  The trial's words are drawn
  in `--caution` at 500 and the left-out words after them as the plain note, `--text-3` at 400, each measured at its
  weight (model `noteSplit`, SandhiLadder `FitNote`). The header's controls step down to keep room for the last rung
  with the count (`facts may differ · 1 not drawn`; in a trial its last rung, `Trial +4:12 · 1 not drawn`; `noteKeep`), so the
  count shows wherever the header's last rung leaves it room: at 1440 the Bombay chart at ±30 min first fell to `facts
  may differ` alone when
  the header kept room only for `facts that may differ` (e2e run S12-green-r1); now its header steps to `All 16` and the
  note reads `facts may differ · 1 not drawn`, its title, the drawing's name and Copy as text the words, and at ±60 min,
  where all fit, nothing is named (S12-green-r2, shot `354-sandhi-other-clocks-30-1440.png`). The words follow the drawing at rest
  (the kit's audit pass, as the Strands' do), so a probe that moves a pin's tag out of every band adds it once the
  drawing settles.
- The header's controls, after the note (8 px apart, as the kit's Copy and Collapse): the Daśā chip; the Window
  control, the app's small segmented radiogroup (`Segmented`: one Tab stop, the checked preset `aria-checked`, its
  arrows moving the preset inside the group, never the probe); the Flip stepper, its name `Flip` between the
  previous and next buttons (the shared arrows, Icon `arrowl`/`arrowr`; T1-06 and I5 name a stepper for its event),
  each button's title `Previous flip ([)` / `Next flip (])`, or, where it is `aria-disabled`, why: `No flip listed
  before the probe within ±30 min`, then BT1's state where its lists are not drawn (`changes over the window:
  computing`, or its failure's words), then the engine's polar words beyond the polar limit (T1-06 Polar); where both
  buttons are `aria-disabled` the name `Flip` dims with them (`--text-3` at half opacity, `.sl-step-off`), so the
  control never reads as half enabled; `All 16 Lagnas` (`aria-pressed`, only while the Lagna is
  computed; its name is `All 16 Lagnas` at every rung, the drawn words following the header's fit ladder, so a screen
  reader hears one control name at every width); ×. The three outlined controls (the Window control, the Flip stepper
  and `All 16 Lagnas`) share one outer box, 24 px, the head's segmented control's (IK §11: 2 + 20 + 2, its ring
  inset), so they stand on one top and one bottom: the stepper's ring is drawn inset over its two 24 px buttons (so a
  button's hover fill never covers it) and the toggle is 24 px with its ring inset (a 26 px stepper and toggle stood
  1 px off the 28 px small Segmented at both; once the kit set the head's control at 24, run S12-green-b2fix3-r3 read
  the Window control at 24 px and the stepper and toggle at 28). The Window control's options are padded 4 px a side and the Daśā
  chip 4 px (styles/views/overview.css),
  so at 1280 the note keeps `facts that may differ` beside the header's last rung (it needs about 112 px: with 6 px
  each the note had about 101 and fell to its last rung, and with the options at 5 px still 107, S12-rev1fix-r1).
  The header's fit ladder, while the note keeps room for `facts that may differ` (the rung before its last; the
  trial's last rung, `Trial +4:12`) and 4 px more (`NOTE_SLACK`: at 1280 × 900 the rung fitted with 0 px to spare, so
  a scrollbar or a font's rounding tipped it over): `All 16 Lagnas` goes to `All 16` first, then the chip to its short
  form (`useHeadRung`, model `noteKeep`). The rung is chosen from the title row's width alone: on a new width the header
  goes back to its first rung, reads the note's room there and steps down, before the paint, so 1440 after 1280 draws
  what 1440 drew first (`All 16 Lagnas`; the rung reached at 1280 once stuck after the window widened again). A
  collapsed card draws no note, so whether the card is open is part of what the rung is chosen for, and a commit that
  draws no note reads nothing: expanded again, or mounted collapsed and then expanded, the header reads the note's room
  afresh. Detail-QA fix pass 2 found both missed: at 1366 × 768 the collapsed card is 1015 px wide and the open one
  1026, so Expand came back to a width already read, read nothing, and drew `All 16 Lagnas` and the chip's full form
  with the note 0 px wide; a card mounted collapsed (the kit's stored state) kept the first rung when expanded at any
  width. The note's room is read as it changes and committed before the paint (`FitNote`, `flushSync` in its
  observer), so an expanded card's first frame draws the note's settled rung (fix pass 2's probe, on the app's sample
  chart at 1440 × 900: Expand painted one frame of `facts may differ` before `facts that may differ`, 2 runs of 2). The
  header's rung and the note's are one ladder in T1-06's give-way order (the caption shortens first, then the controls):
  once the header has stepped down, the note shows no rung fuller than the one it kept room for (SandhiLadder `FitNote`
  `from`), so a narrower row never says more than a wider one (S12 review 1: at 1366 × 768 the stepped-down header left
  the note `facts that may differ within ±15 min`, where 1440 × 800 drew `facts that may differ`; the e2e reads the
  title row at six window sizes, ordered by its width, and finds no narrower one saying more). The keys
  `[` `]` are in the buttons' titles, not drawn as keycaps: the title row has no room for them at 1280.
- The trial: the note is `Trial +4:12 · not the recorded time` in `--caution` at 500 while the probe is off t₀, by rungs
  `Trial +4:12 · not recorded`, then `Trial +4:12` (T1-06 Trial state), each rung measured at the 500 it is drawn at
  (a rung measured at 400 overran its box by up to 1 px and was cut); a key that moves the probe while the focus is not
  on it (a row's `←`/`→`, `[` `]`, the card's `←`/`→`, `Home`) says `Probe: <its value text>` through the app's live
  region (`announce`), as the focused probe's slider says its own; the status bar
  and the header chip say the same through the bus (IK §10); each slot heading reads `Trial +4:12` for the chart it
  draws (its `meta.trialOffsetMs`), so a slot still showing the previous trial chart while the next computes is never
  mislabelled, and the slot's chart is named with it (`D9 Navāṃśa, trial +4:12`, its hidden heading too). In the D1
  slot the mark stands beside the chart's method (`Trial +4:12  whole sign`): the trial chart keeps its house rule,
  and the mark once took the method's place (S12 review 2).
- Every card key that changes the state says what it did through the live region while the focus is not on that
  state's own control (S12 review 2: only the probe's moves were said): `P` `Pin P2 +4:12` (`P1 +4:12 is pinned
  already`; a fourth `Pin P3 +4:12 (at most 3 pins: the first one goes)`); `E`, off the `All 16 Lagnas` button, `All 16
  Lagnas shown` or `All 16 Lagnas hidden`, and `Enter` on a bar cell whose row is not shown, which turns the sixteen on,
  `All 16 Lagnas shown`; `+` `−`, off the Window control, `Window ±60 min`; `[` `]` with no flip
  further, off the Flip stepper, the stepper's own title (`No flip listed after the probe within ±30 min`, with BT1's
  state and the polar words where they stand); the first `Esc` off t₀, off the probe, where the probe went, as `Home`
  says it (`Probe: …`); the second `Esc`, which clears the selected row (and the sign it selected in its slot), off the
  row list, `Selection cleared` (the app's words for it, W17: ChartView, the Vargas view, the Orrery). (S12 review 2:
  the first `Esc` and the bar's `Enter` changed the state unsaid; S12 review 1 of wave 3: the second `Esc` from the
  probe did.) On its control, the control's own state is read (`aria-pressed`,
  `aria-checked`, the button's title): `+` `−` on a Window radio move the focus to the preset they check, as the group's
  arrows do, so the focused radio says the new window and `Space` never checks the old one again (S12 review 1: the
  focus stayed on the radio left unchecked and nothing was said; e2e `+ on the ±30 min radio`). The card and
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
  bracket's ends `D45 −0:17` and `+2:33 D9` (the four default rows with slot 3's D45, R12; the prototype's three-row
  read was `D10 −6:01`), then `min:s · a range, not a likelihood` where it fits, else the unit key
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
  no-break space): the Window buttons (`±5 min` … `±120 min`), the axis row's `Window ±30 min`, the rule line's U
  tag `U recorded ±15 min` (`U assumed ±5 min, from Settings` for the Settings default, above; model `uRuleTag`), and
  the bar's key column, its group's name and the readout's `Recorded · U ±15 min` (`U ±0 s` at an exact time; `U
  assumed ±5 min` for the Settings default; model `uTag`).
- Part names (BT2, §3) are said after the value with a middle dot, in the drawn words, the titles and the spoken
  lines alike, as §3 writes them: `D9 Navāṃśa Lagna Dhanus · Rākṣasa from −11:45 until +2:33 · as recorded`, `Dhanus ·
  Rākṣasa, from 04:40:14 until 04:54:33, as recorded`, and on the probe `D9 Lagna Makara · Deva`.
- The layers' words (R-R, kit/pending `pendingText`): BT1 in flight `changes over the window: computing` (each row's
  spoken line after its head, the probe's value text in place of the rows, the stepper's titles, the spoken list's
  line under the note); failed `changes over the window could not be computed: the rows list the changes within ±15
  min`; BT1's cap `more than 64 changes within ±120 min` (the row's head, its stretches' titles). BT5 in flight
  `clock readings: computing` (the spoken list's line; the ticks' labels held); failed `clock readings could not be
  computed: the axis reads the offsets` where an offset labels a tick. The probe's own reading in flight `the probe's
  clock reading: computing`, in the value text where its clock goes.
- Numerals: under Devanagari numerals every figure the card draws or says is in Devanagari digits (offsets, counts,
  clocks, the key line, the bracket, the pins, the chip, the trial note, the rule tags and checks); only the varga keys
  (`D9`, `D10`) keep Latin digits, as across the app.
- Probe `aria-valuetext`: `plus 4 minutes 12 seconds, 04:56:12: D9 Lagna Makara, D45 Lagna Tulā; 6 others as
  recorded`. A row is `as recorded` only where the probe stands in its recorded stretch (the stretch holding t₀, the one
  its lane and spoken line mark `as recorded`); every other listed stretch is named with its value and its part, even
  where its sign is the recorded one: a varga's Lagna comes back to the birth's sign some flips later, in another part
  (on the reference chart at +1:00:00 the D10 Lagna is Kanyā again, its part Agni where the birth's is Rākṣasa, and the
  trial chart's D10 `positions.As.deity` is `Agni`), so counting it `as recorded` contradicted the lane under the probe,
  the row's spoken line and the engine's trial chart (S12 review 3). The rows whose stretch at the probe is not listed
  are named, not counted, the Lagna rows by their keys together, then the others by name: with the sixteen at ±120 min
  and the probe at +1:00:00, `plus 1 hour, 05:52:00: D3 Lagna …, D10 Lagna Kanyā · Agni, …, D24 Lagna Tulā · Anala, …;
  5 others as recorded; D40, D45 and D60 Lagnas not listed` (the five: D2, the Moon's three rows and the vāra; BT1's cap
  on the last three), and, where BT1 failed, with the default rows `plus 1 hour, 05:52:00: 4 rows as recorded; D1, D9,
  D10 and D45 Lagnas not listed` (each Lagna row beyond its chart list; the Moon's rows and the vāra hold their birth
  values there). A count alone (`3 not listed`) left a listener to guess which rows the lanes leave blank. A row's spoken line (each row
  option's `aria-label`, and its line of Copy as text) walks the row's stretches in order. A listed stretch says
  `from <clock>` where it begins at a flip and `until <clock>` where it ends at one (`from 04:40:14 until 04:54:33`
  when both), the clock being that edge's own reading (`wallMs`, `prevWallMs`, `nextWallMs`; its offset where the
  engine gives none); `through the window` only when neither end lies inside ±W; and `, as recorded` on the recorded
  value. So, on the reference chart with BT1's lists: `D9 Navāṃśa Lagna, ±30 min: Tulā · Deva, until 04:25:50;
  Vṛścika · Manuṣya, from 04:25:50 until 04:40:14; Dhanus · Rākṣasa, from 04:40:14 until 04:54:33, as recorded;
  Makara · Deva, from 04:54:33 until 05:08:46; Kumbha · Manuṣya, from 05:08:46` (T1-06's own example). A stretch not
  listed (BT1's cap, or its failure) says where listing stops: `not listed before <edge>` or `not listed after <edge>`,
  the edge named as the change it is by its own clock reading where it is an engine edge, and by its offset where it
  is ±U (`+15:00`). So, on the same chart where BT1 failed: `D9 Navāṃśa Lagna, ±30 min: not listed before −15:00;
  Vṛścika · Manuṣya, until 04:40:14; Dhanus · Rākṣasa, from 04:40:14 until 04:54:33, as recorded; Makara · Deva,
  from 04:54:33; not listed after +15:00` and, at ±120 min, `D1 Rāśi Lagna, ±120 min: not listed before 03:27:32;
  Karka, from 03:27:32 until 05:36:57, as recorded; not listed after 05:36:57`. A birth before sunrise whose vāra is the civil
  day before says so on its recorded stretch, in the words the header and the Pañcāṅga block use (W17): `Śanivāra,
  until 06:00:42, as recorded (before sunrise; civil Sunday)`, its title too, and its drawn words add the chart
  header's `, before sunrise` (`Śanivāra, before sunrise`; English `Saturday, before sunrise`), in the row's one form,
  else the name alone where the mark has no room. Each Moon row's head names its basis, as T1-06's MOON rows carry
  theirs (R22): `Moon rāśi, ±120 min (basis: chart): Karka, through the window, as recorded`, and its stretches' titles
  end with it (`Moon rāśi Karka from before −2:00:00 until after +2:00:00 · as recorded · basis: chart`). The vāra
  row's head names its sunrise:
  `Vāra, ±120 min (sunrise: Hindu geometric): Śanivāra, until 06:00:42, as recorded; Ravivāra, from 06:00:42` (BT1
  lists the vāra over ±W, IR-BT §2.2; only where BT1 failed, or is capped for the row, does the far side read `not
  listed after 06:00:42`); a
  stretch with no value says the row's words (`Guruvāra, until 11:10:51, as recorded; no sunrise at this place, from
  11:10:51`, Tromsø 1995-11-24 11:00 ±15 min); a capped row's head says why its other stretches
  are not listed (`(more than 64 changes within ±120 min)`, or, at W ≤ U with BT1 capped too, the chart's `(more than
  16 changes within ±60 min)`). Copy as text is the spoken list, pins and other clocks
  included (`Other clocks, the recorded clock reading on each: Local Mean Time of birthplace +38:28; Bombay time
  +39:00`, nearest first, a Bombay birth of 1950).
- Rule line: `Values hold on [start, end) · a clock time names the second a change falls in, an offset truncates toward
  t₀`, source `astro-core section 1.4` (a page's words carry no `§`: the developer-string audit), tags `[U recorded
  ±15 min]` (or `[U assumed ±5 min, from Settings]`), the Moon rows' basis `[basis: chart]` (a convention of the app,
  kit `convention` tag: the chart's own Moon under the chart's ayanāṃśa, as the Lagna rows are, never the calendar
  basis, panchanga §2.5.4; its title says so, model `ruleTags`), the ayanāṃśa in force by name
  (`[Lahiri]`) and the sunrise the vāra turns at (`[sunrise: Hindu geometric]`, model/panchangaDay.ts `sunriseWords`
  of the chart's `core.sunrise.definition`: the vāra row's flips are that sunrise, and they move by minutes between
  definitions, R-J); checks `segments tile ±W`, `flips on the birthplace clock`, `U is the chart's`, `slot 3 at a
  listed flip`. The day ladder's rule line: `Values hold on [start, end) over the civil day of birth`, source `the
  engine's day ranges for an unknown birth time` (plain words; SCOPE C179), check `stretches tile
  the civil day` (each drawn row's stretches end to start at the engine's instants, from the day's start through its
  end, within 1 s; a failure withholds the drawing, T-FAIL).

## 6. Keys, pointer and scrolling

- Card keys (focus anywhere in the card): `←`/`→` ±1 min, `⇧←`/`⇧→` ±10 s, `[`/`]` previous/next listed flip, `Home`
  the probe to t₀ (except in the row list and the bar, below), `P` pin, `+` (or `=`, the same key unshifted) the next
  wider window preset and `−` the next narrower (shell/keymap.ts `sandhi.window`: `+ = -`), `E` all sixteen Lagnas (only while the Lagna is computed), `Esc` the
  chain (t₀, then the selection, then close). Plain keys follow D29 (IK §11). A collapsed card takes no keys: with the focus on its Expand, `E`,
  `P`, `[`, `]`, `+`, `−`, `=`, `Home`, `←`, `→`, `⇧←`, `⇧→` and `Esc` change nothing, say nothing and leave the card
  collapsed and the focus on Expand (e2e `collapsed, … with the focus on its Expand change nothing`; `Esc`, which
  closes the open card, is gated on its own; S12 review 2 of wave 4: only five of these keys were pressed).
- Row list (one Tab stop, roving): `↑`/`↓` move, `Home`/`End` to the first or last row, `Enter` selects the row, `←`/`→` move the probe to the midpoint of the
  neighbouring listed segment of that row. The roving position is a row, not an index: when the rows change (`E`) it
  stays on its row, or, its row gone, moves to the next row of the list it was in that still stands (the last one
  before it where none after it does: D40 focused, `E` gives D45), so the list always keeps one Tab stop; a focused
  row that goes hands the focus to that row. Varga bar (one Tab stop,
  roving): `←`/`→` move, `Home`/`End` to D1 or D60, `Enter` selects the varga's row (expanding to sixteen when it is
  not shown). The bar keeps `Home` and `End` even at D1 or D60, where they move nothing: `Home` at D1 once fell through
  to the card and moved the probe to t₀, so one key meant two things by where the focus stood. `⇧←`/`⇧→` on a bar cell
  are the card's ±10 s, as in the row list (the bar once took them as `←`/`→` and the probe never moved). Focused probe: `↑`/`↓` ±1 min, `PageUp`/`PageDown` ±10 min.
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
  request, §10). So too in the slots: while they draw a trial chart, a house, sign or graha chosen in a slot (or still
  chosen there from t₀) is not pushed to the inspector: the Overview selects the varga's Lagna row in the ladder
  instead (the Candra lagna slot: nothing) and clears the slot's selection, before the paint.
- Pointer: a press in a lane moves the probe there and selects the row, as a click on the row's key does (in the
  ladder only, off t₀, above); a drag scrubs in whole seconds (§5); a press on the probe grabs it.
  The probe takes focus with `preventScroll`, and only keyboard focus scrolls the body to keep the focused row whole:
  a pointer grab never scrolls the body (S12-A2). While a drag scrubs the focus stays on the probe; once it ends, a
  press on a row or a bar cell keeps the focus it takes (the probe once took it back at the next render, so `Enter`
  and the arrows acted on the probe, not the row pressed; S12 review 2). The probe's focused form (§4: the 11 × 3 head and 4 px stem) and its
  cap ring are one state, the probe's `:focus-visible`: the form is read from it on focus, on a press, and at every
  key seen at the document (capture phase), so a probe grabbed by the pointer (no ring, the rest form) takes both
  the ring and the focused form at its first key (the ring alone came, and the form stayed at rest).
- The row list's options lie over the row keys, x 35 to 197: the box inset 3 px, its focus ring's outer edge runs
  x 38 to 194, so the ring's 2 px stand 4 px clear of the keys at 44 and of the notes that end at 188, 3 px clear of
  the widest group caption (LAGNA, which ends near 35) and 6 px clear of the strip at 200. Each option is a 24 px
  target centred on its 18 px row (I6); its focus ring is drawn on the row itself (the box inset 3 px top and bottom),
  so a ring never reaches into a neighbouring row or below a whole row. A selected row (`aria-selected`) is marked by
  a straight 2 px rule on the row at x 38, where the ring's left edge falls, square-ended, the 18 px row's height less
  3 px each end: 12 px, centred on the row, 6 px inside the 24 px option (overview.css `.sl-row.sel::after`). A rounded
  inset shadow drew it as a `(`; then an 18 px rule, the whole row, stood 1.5 px under the rounded corner of a focused
  row's ring above it and continued that ring's left stroke downward, one hooked mark (S12 review 2 of wave 4, shot
  `345-sandhi-S12-A3-1280x800.png`); now 3 px of paper stand between the ring's foot and the rule (e2e `the selected
  row's mark is a straight 2 × 12 px rule …`).
- A body shorter than the rows scrolls: snap points at the top, at the axis row (6 px above it, the outer edge of the
  probe's focus ring's cap: the target's 2 px ring runs 1 px either side of its top, 5 px above the axis row, and a snap
  at the target's top showed the cap at half its weight) and at each later row's option top (3 px above the row), as
  T1-06's lanes are snap points. At a row's snap point the 3 px over the row would show the foot of the lane above cut
  by the view's edge (its fill, its outline and the junction pieces in the gap, a comb over the first whole row: S12
  review 3); a band in the card's surface covers them (layout `topCover`), as the footer's backing covers a row it
  would cut, and takes the pointer as the footer does. Over the key column it ends at the row's top, where the row
  option's focus ring begins (its outer edge on the row's top, §6 above); over the lanes it runs on to the lane box's
  top (`LANE_INSET` further), since the junction pieces in the gap run to the lane box: a band that ended at the row's
  top left a comb of 1 px stubs above the first whole lane (S12 review 1 of wave 3, shot `340-…`; unit `topCover: no
  junction piece …`, every snap point of the sixteen at ±120 min at 1440 and 1280: each piece the band reaches lies
  wholly under it; SandhiLadder `TopCover`'s `.sl-top-l`, from x₀). At the axis row's snap point the view's top passes
  through the key line's descent (`Lagnas`, `(min:s)`: S12 review 1 saw their descenders 1.5 px into the view, shots 354 and 356),
  where the probe's focus ring's cap stands too, so no band of the whole width can cover them: the card's surface
  covers each text the view's top cuts, over that text alone, from the top down to its foot, 0.5 px wider either side
  (layout `topTextCuts`, SandhiLadder `TopCover`'s `.sl-top-t`). So at no snap point does any part of a cut text show
  (unit `topTextCuts: …`, every snap point of the reference and Bombay charts at 1440 and 1280; the e2e reads every
  text the top cuts against the covers, its whole box, descenders included). The
  end of the scroll is one of them: the drawing is padded under its last row (the bracket, the other clocks) to the
  first snap point whose view shows the whole stack above the footer, so a body at its end cuts no head row (the key
  line, the bar key) at its top. The footer is the bracket row, pinned (SCOPE C14, T1-06): the foot band, the 3 px gap
  under the last lane, the bracket row and, with other clocks, their row (17 px; 33 with the clocks row; layout
  `footH`), stands under the last row (or the axis row) the view shows whole (layout `foldOf`), so the bracket, the
  card's reading line, is always in view. Its drawing is the scene's own band (layout `footBand`: every mark and text
  of the band, moved up to the footer's top and cut to it, the probe's stem and the pins' and the other clocks' lines
  included), drawn into the footer by the mount's overlay, so it is always the frame the drawing above it shows; its
  backing, in the card's surface, runs down to the body's foot and across the drawing's width (the scrollbar stands),
  so a row the view would cut is hidden, never drawn in part. Its key column names the rows under it in the bracket
  lead's place, `↓ 3 more rows: Moon, Day` (their groups; the count alone, `↓ 19 more rows`, where the groups do not
  fit to 188), its title every row by name; at the end of the scroll it stands at its own place under the last row and
  the lead is back. It names only rows: the bracket and the other clocks are never under it. A row under the footer
  is hidden with its lane, and its option takes no pointer (`.under`: 3 px of its target stand above the footer's top,
  over the row above); a press or a hover on the footer is the footer's, never the hidden row's under it. A wheel over
  the footer (or the top band) scrolls the rows, as a wheel over the rows does, and goes on to the Overview's canvas
  only at either end of their scroll: both lie over the scroll box, not in it, and the wheel once scrolled the canvas
  there. The scroll
  box is the whole body; the view above the footer is the body less the foot band. A keyboard focus that is not whole
  above the footer scrolls the body to the nearest snap point (or the end of the scroll) that shows it whole: up to the
  last snap point at or above its top, down to the first one that brings its bottom above the footer, so the body
  always rests at a snap point. (The footer was a 14 px strip of the fold cue under the scroll box, and the bracket
  row scrolled with the rows, out of view at every common height with the sixteen; S12 review 2.) A row is whole when its
  18 px are; a bar cell when its 24 px target is; the probe when the axis row and the first row are. A pointer's
  press does not scroll (S12-A2), and any key ends it, seen at the document in the capture phase: a keyboard focus that
  comes into the body from outside the card (⇧Tab from the inspector) is kept whole as any other.
- The body is never shorter than the bar, the key line, the axis row and the first row above the footer (103 px, the
  5 px kept for the probe's cap among them, §4; 61 px with no bar; 16 more with other clocks), so the probe's head, the window's clock, a whole row and the bracket are
  always in view: a window too short
  for that keeps the card at this height and the workspace scrolls, as it does for the Grahas table at its least
  height. At 1280 × 720 the body rests on the bar, the axis row and the first row, and the rows come up past the axis
  row as the body scrolls (T1-06). Collapsed, the card is one 28 px control row and sets no least height.
- The host canvas holds its scroll (views/Overview.tsx, in every Overview state). A classic scroll bar on the
  workspace takes its width from the three slots, and each row of slot charts then loses up to that width in height.
  Where that loss alone would end the overflow, the bar would go, the charts would grow back and the workspace would
  scroll again, every frame (seen at 1366 × 768 under the unknown-time banner: with no bar the workspace is 1046 px
  wide, its charts 299 px and the canvas 2 px over; with the bar 1035 px, 295 px and not over). So while the bar
  shows, the canvas ends in a spacer as tall as the bar's width for each row of slots: the scroll then stops only
  when the content would fit without the bar too, and starts only when it does not fit with it. The spacer is wider
  than the loss it stands for (a row of charts loses about a third of the bar's width in height), so a bar that a
  resize's passing layout began (the slots narrowed before their charts re-measure) once stood where the content fit
  without it, by up to about 7 px (S17, IN-bhavesha §1: the polar place at 1280 × 800 reached from 1440 × 900). So a
  resize of the window re-tests the hold once the layout settles (150 ms with no resize of the canvas or the
  workspace, Overview `SETTLE_MS`): the spacer goes, and the bar stays only where the content overflows with it, or
  comes back held where the charts' regrowth overflows; once a resize, never a loop (U3 §3, Scroll hold). An overlay
  scroll bar takes no width and adds no spacer.

## 6a. Motion

- The probe is SCRUB: each key or pointer stop is the frame drawn, no tween.
- A window preset change is SHIFT, `--dur-shift`: an x rescale about t₀. The new window is committed at once; the
  motion layer then draws, frame by frame, the marks laid out at the wider of the two windows with every timed mark
  (segments, flips, junctions, band, caps, ticks, t₀, the probe, the pins, the bracket line, the linked stretches, the
  other clocks' lines) mapped at a scale whose 1/W runs linearly from the old window to the new, cut to the plot; the
  probe's head moves with its centre and keeps its size; the key column and the bar stand. The two windows' ticks differ
  (±60 min ticks every 20 min, ±30 every 10): a tick of one window only is laid out at its instant, moves with the
  scale and fades, out from the window left and in to the window reached (opacity 1 − p and p), so the last frame's
  tick columns are the cold render's (the ±30 window's 10 min ticks once popped in at the commit). The plot's texts (those from
  the axis row down whose box starts in the plot: the ticks, the lanes' words, the bracket's and the other clocks'
  words) and the pins' tags are hidden while it runs, the edge chips' arrows with their words; the bar's cell words,
  the key line and the bar key stay drawn. They return in the frame at p = 1, which draws the committed scene itself,
  its marks and its texts: the cold render's picture (T-MOTION, IK §8: the commit after it makes no jump). The frame
  past the end commits it synchronously (`flushSync`), so no motion frame stands after `--dur-shift`. Reduced motion (`--dur-shift` 0)
  lands in one frame. The frames before the last are laid out with no knock-out (layout `sandhiBase` and `sandhiState`
  with `knock` false): the texts the strokes clear are hidden while the window moves, so the probe's stem, t₀, the
  columns and the pins run whole (they were broken round words not drawn, orphan stubs in mid-tween, S12 review 2);
  the frame at p = 1 is the committed scene, knocked out. A scrolling body's footer draws the committed scene's band
  throughout: its words and its bracket stand at the window reached from the first frame. The lanes move only where both windows' rows are drawn: where BT1 is in flight for either
  window, the frames draw no stretch, flip, junction or linked stretch (the held lanes stand empty, as the scenes at
  both ends draw them), so a lane never moves in and then vanishes at the commit. The prefetch (§3) asks every
  preset's lists once a request the user caused has started host B (SCOPE C101); the Sandhi Ladder's own requests run
  on host A, so until then a window change asks its lists at the press and the SHIFT runs with the reached window's
  lanes held.
- The motion step's strips (`sandhi.motion.mjs`, the kit's `frameStrip`) compare their last frame with a remount: the
  card collapsed and expanded again, which unmounts its body and mounts it afresh at the state reached (the kit's own
  cold mount for T-PERF, `coldMount`; locator waits only, under the paused clock). A switch to another view and back,
  as the strips first did, shows the drawing an `<Activity>` kept, so a difference a first mount alone draws would go
  unseen (S12 review 1 of wave 3). The remount mounts the rows afresh, so their markup holds nothing a mount numbers
  anew: the rows carried React `useId` ids no attribute referred to, and the last frame's DOM differed from the
  remount's at the first row's id (run S12-w3-fix1-r1, both strips); the rows now carry none. The mid-tween check
  reads the bar key's three words (`holds`, `changes within ±U`, `lasts under 2U`) by their swatch index
  (`data-key`), not two of them by their words, and the motion layer's nodes, on a SHIFT between two windows whose
  lists have landed: the step first sets ±60 min and back on the real clock, its lists landed (the user's own way to
  that state; no prefetch asks them since SCOPE C101, so the ±60 lists were in flight at the first SHIFT and no tick
  label stood to hide: S12 review 1 of wave 4, item 10, 37 motion marks against 96 to 115). The read names a series
  in flight (`held`, the card's `data-pending` areas) and a plot with no tick label drawn (`plotHidden` null) as what
  they are, never as a plot left shown. The remount empties the cache, and a SHIFT into a window whose lists are in
  flight draws no tick label to hide (run S12-w3-fix1-r1 read `plotHidden: false` after the remount). Run S12-w3-fix1-r2 passes
  every motion check: the three captures `plotHidden: true` with 96, 108 and 115 motion nodes, both strips' DOM and
  pixels the remount's.
- The slots' cross-fade (`--dur-fast` when a fact changes) is not drawn: ChartView has no cross-fade (a request, §10).

## 7. States

- Exact time (U = 0): no band; the note's `where each fact would change`.
- Polar (`lagnaComputed` false): no bar, no key line, no `E`; one LAGNA row reads the engine's own note, the message of
  its `SENSITIVITY_LAGNA_POLAR` warning (W4: the polar text comes from the engine; astro-core §1.4.8): `Lagna stability
  windows are not computed this close to the pole: the Lagna can move backwards or jump` (R17); slot 3 the Candra
  lagna; the Flip stepper is `aria-disabled` when no flip is listed; the vāra row, where the engine gives no vāra,
  says the engine's clause as the Pañcāṅga's Vāra row does, `no sunrise at this place`, its panchanga §7 note in the
  title (`The vāra, the values at sunrise, the kṣaya/vṛddhi tags, the kālas, horās, Choghaḍiyā and Abhijit are not
  computed: this Vedic day has no sunrise at this place.`; §3, §9 R34); the bracket is the Moon rows' (`Moon rows`):
  its ends come from the rāśi, nakṣatra and pāda rows only, never the vāra. The LAGNA row and a vāra row with no vāra
  fact are message rows, drawn as a stretch not listed is (§4): the card's surface, and inside ±U the band's plain
  wash, never the recorded step the Moon rows take (e2e `polar: the message lanes …`).
- Unknown time: no probe and no trial. The card is the day ladder of the civil day (`unknownTime.window`, its own `day`
  frame), four groups: LAGNA `undetermined: the birth time is unknown`; MOON rāśi, nakṣatra and pāda (UT-5
  `moonSigns`, `moonNakshatras`, `moonPadas`; the pāda worded as the time ladder's, `Āśleṣā 1`, narrow `1`); DAŚĀ seeds
  Viṃśottarī, Yoginī and Aṣṭottarī (UT-6 `dashaCandidates`), Cara `not computed: its seed is the Lagna, undetermined`;
  DAY, the vāra (UT-5.1 `varas`, each Vedic day from its sunrise; its titles name the sunrise, `Vāra Śanivāra · sunrise:
  Hindu geometric`; a span in no Vedic day says the engine's clause, `no sunrise at this place`, §3). On the Chennai
  date the pāda changes at 00:23:50 (with the nakṣatra), 07:07:26, 13:50:27 and 20:32:49, and the vāra is Śanivāra
  until the sunrise at 06:00:42, then Ravivāra: nine rows, the stack 214 px (unit `… four groups …`; e2e T-STATE reads
  every pāda and vāra edge at its engine instant within 1 s through the day frame). Every `undetermined` and `not computed` lane
  carries the shared Varies mark (W16): its words over the dotted rule, 3 px under the baseline, in `--text-3`.
  A seed picked in the Daśā view (model/dashaCandidates `useDashaSeed`, the store the time bar, the inspector and the
  period inspector follow) is named on its stretch (W10): a 1.5 px `--text-1` outline, the words `<lord> · picked`
  where they fit (the lord alone, then the fill, where narrower), and in its title and spoken line the birth its
  periods are drawn for (`DashaCandidateRow.at`, to the nearest second and to the minute on a whole one): on the
  unknown-time Chennai chart, Saturn's seed `picked: the Daśā view draws its periods for a birth at 00:11` (the middle
  of its span), Mercury's `… at 12:00` (the working moment).
  Changes that fall within 1 s of each other in two or more rows draw one junction column (in the gaps between the
  lanes from the first member's lane to the last's, behind the edges and the words, as §4's) and its clock time in the
  row under the lanes (`00:23:50`), where it fits clear of the other tags, centred on the column and held inside the
  plot, the column's x always under it; a dashed leader (2/2, the column's `--text-3`, so it never reads as a change of
  the lanes it passes) runs on from the foot of the last member's lane box, through the lanes under it, down to the
  tag's top (less the knock-out's 1.5 px), so the tag hangs from its own column (it stood 64 px below the column's end
  with nothing between).
  Where Aṣṭottarī's applicability is itself open over the day (model/dashaCandidates `ashtottariApplicabilityOpen`:
  its rule reads the Lagna, UT §6.1 item 3), the Aṣṭottarī row says so in the Daśā view's words, its rule named as the
  Daśā view names it (model/dasha `applicabilityRuleName`): its key carries the Varies mark with the title `whether
  Aṣṭottarī applies under the rule “<rule>” depends on the birth time, which is unknown`, and its spoken line (`Aṣṭottarī
  (whether Aṣṭottarī applies … unknown), over the day: …`) and its stretches' titles carry the same words. The seeds
  stay drawn, as the engine gives them either way; a reader is never left to take the seed as applying.
  The spoken list and Copy as text give every change to the second (`Āśleṣā from 00:23:50`), as the tag does.
  The axis is the birthplace clock in the app's clock format (`00:00` … `24:00`, or `12:00 AM` … `12:00 AM` under the
  12-hour clock); a civil day that is not 24 h long (a clock change; the day's length taken to the whole second) reads
  hours elapsed (`+3 h`). Its nine ticks every 3 h are all drawn; their labels stand at one even step that keeps both
  ends of the day: every tick's where each label stands 6 px clear of the next, else every second's (6 h), every
  fourth's (12 h), else the two ends alone (layout `dayScene`). At 1440 all nine stand; at 1280 the card's drawing is
  about 592 px wide and the axis reads `00:00`, `06:00`, `12:00`, `18:00`, `24:00`. A first-come pass kept `00:00`,
  dropped `03:00` beside it and `24:00` beside `21:00`, and read `00:00`, (blank), `06:00` … `21:00`, (blank) (S12
  review 2 of wave 4, shots `362-…` and `364-sandhi-contrast-unknown-1280-…`); unit `the day axis labels its ticks at
  one even step …`, at widths 592 to 1068 under the 24-hour clock, the 12-hour clock and Devanagari numerals: the
  first and last ticks labelled, one step between labels, each 6 px clear of the next, all nine at 1068 (the
  first-come pass failed it at 592, `24:00` left out). Each stretch carries the engine's value it holds as its
  `data-value` (a sign, nakṣatra, pāda or vāra index, a seed's lord; none for a span in no Vedic day), as the time
  ladder's stretches do (model `DaySegment.datum`), so T-EQ reads the value drawn (§8 T-STATE; unit `the day ladder
  draws each stretch with the engine’s value it holds …`). The companions are T1-06's, the Candra lagna chart and the Grahas table: the chart keeps the
  first slot, the card takes the other two slots' place in the slots' row (two columns wide, its whole stack shown, no
  fold), and the Grahas table keeps its place under the legend line at the full width (R16). No D1 or varga slot is
  drawn: both would draw a Lagna at the noon working instant. The drawing registers the kit's noon scan in the
  display's angle format (`angleFmt`) as the kit gives it: the scan leaves out a motion the chart prints as known all
  day, the mean nodes' daily motion (SCOPE C15's one rule, `planetFacts.cellVaries(chart, graha, 'mot')`, which
  kit/format `noonScan` reads itself), so the ladder filters nothing of its own; and the card, its spoken list and
  Copy as text give no noon value. The Grahas table and the inspector's Birth section have met R-K (the table prints the engine's day arc
  and `undetermined` with the Varies mark; the Birth section the Lagna's sign alone and its lord's day range). So has
  the Candra lagna chart since U2's change (§10): its house labels and spoken list name no noon degree of a moving
  graha or the Lagna (e2e `unknown time: no noon value …` and both state-coverage modes' `no single noon value …` pass
  in S12-BT-b2rev3-r3 and r4).
  Collapsed, the card is its control row at the top of its two columns. The slots' row sets the card's height (body 313
  at 1440 × 900 for the 214 px stack): the rows take the spare height up to their 26 px pitch, the gaps and the axis row
  up to theirs, and what is left lies half above the stack and half under it. Each row's target is an image (`role
  img`) named by its spoken line, the line Copy as text gives; the drawing keeps its one Tab stop (the kit's walk), and
  `↑`/`↓`/`Home`/`End` move between the rows. ⌘K leaves the focus on the first row: the card's Expand takes it only
  while the card is collapsed, and an open card whose rows are not drawn yet keeps the request until they are.
- Caps: a capped cell `>16` (the chart's count within ±U). The row reads BT1's list where it has one; where BT1's is
  null too (more than 64 changes within ±W) the row is known over its chart list (or, capped there as well, its birth
  segment only), its other stretches `not listed`, and its spoken line and those stretches' titles say why: `more than
  64 changes within ±120 min` (`more than 16 changes within ±60 min` where BT1 was not asked: W ≤ U with BT1's list
  null as well never arises, since BT1 is asked wherever the chart list of a row the ladder can show is null, §3).
  The lane says why where it is drawn (T1-06 Caps: the cap's words past them, `not listed` before them): the stretch
  past the listing writes the cap's words, then, with less room, the cap alone (`more than 64 changes`), then `not
  listed`, then nothing; the stretch before the listing writes `not listed` (layout lane words; unit `T-EQ beyond ±U
  (BT1) …`, the rungs read as the body narrows from 1068 to 260 px). The words were once in the spoken line and the
  titles only, which SCOPE C21 does not count as drawn (S12 review 1 of wave 4, item 15).
- Withheld (T-FAIL): changes out of order or overlapping, or a tiling with a gap, replace the drawing with `Withheld`
  naming the row and the numbers, in the card's own words: the row by its name (`D9 Navāṃśa Lagna`, `Moon nakṣatra`,
  `Vāra`), a value and a part name as the row writes them (`Makara`, `Manuṣya`, `राक्षस`; the vāra's null `no vāra`),
  an offset as the card writes offsets (`−26:09`, truncated toward t₀) and a span as the window's words (`±15 min`):
  `D9 Navāṃśa Lagna enters part Manuṣya at −26:09 but leaves Deva at −11:45 in the window's list`, and a Moon row's
  break as `Moon nakṣatra changes to` one nakṣatra's name `at +10:00 but from` another's `at +20:00` (model
  `tilingCheck`, unit `BT2 …`).
  The clock and slot checks write their offsets so too (`at +10:00 differ by +0:01`, `slot 3 (D45) names −0:17`). The
  figures are in the display's numerals, the withheld words too, and a varga key keeps its Latin digits as the rows
  and the bar write it (`D9 … at −२६:०९`, model `numChecks`). The text once named the engine's ids (`moonNakshatra`),
  its ASCII part names (`Manushya`) and raw milliseconds (`-1569354 ms`, a hyphen-minus), and the withheld words kept
  Latin digits (S12 review 1 of wave 3). The slots stay, and the sentence closes on them as what they are: `The three
  charts above are the engine's output.` (the day ladder: `The Grahas table below is the engine's output.`; model
  `WITHHELD_COMPANION`).

## 8. Acceptance tests (closing pass, INSTRUMENTS-PORT §6.4)

- **S12-A1** `P` at the probe near an open end of the bracket raises no audit error and the pin's tag stays clear of
  the bracket. The prototype's pin sweep raised `instrument sandhi: .sl-bra crosses “P1 …”` in 123 of 306 loads (ref
  ±5 at 1440 × 900 6 of 18 and 1280 × 900 3 of 18; c2 ±5 at 1440 × 900 3 of 9; polar ±5, ±15, ±30 at 1440 × 900 6/15,
  21/39, 18/21, at 1280 × 900 6, 21, 18 and at 1280 × 800 3, 9, 9). Evidence copied from
  `$EV/inst3/06-sandhi-ladder/rev-truth-r3/pins/cur2.json` (psweep2): the repro `chart=polar&w=15&pins=780000&probe=780000`
  at 1440 × 900, and the log lines `ERR {"W":1440,"H":900,"q":{"chart":"c2","w":"5","pins":"-270000","probe":"-270000"}}
  instrument sandhi: .sl-bra crosses “P1 −4:30”` (also at probe −260000 and −280000). Held by
  `sandhi.test.ts` `S12-A1 …`: the reference, the Delhi chart and the polar chart, at the plot widths and body heights
  the app lays out (235 at 1440 × 900 and 1280 × 900, 139 at 1280 × 800, 139 beyond the polar limit: the body heights
  the e2e reads, `S12-A3: at 1280 × 800 (body 139 px)`, run S12-w4-f1-r2; 152 before the 5 px kept for the probe's
  cap moved the rests), windows ±5, ±15
  and ±30, a pin at every 10 s of the window with the probe on it and 10 s either side: every scene audits clean and
  no pin tag meets the bracket.
- **S12-A2** At 1280 × 720 a pointer drag of the probe never scrolls the body; the axis row and the Varga Lagnas row
  stay in view through the drag. Evidence copied from `$EV/inst3/06-sandhi-ladder/rev-craft-read-r3/pointer-grab.txt`:
  the prototype at 1280 × 720, fresh page, `pdown-probe sl-slider top 60` (from `top 0`) while its backup stayed at
  `top 0`; cause (evidence-notes.txt): the pointerdown's script focus took `:focus-visible` and the focusin handler
  kept the focused lane whole. Held by the e2e test `S12-A2 probe drag does not scroll the body`.
- **S12-A3** T1-06's T-A11Y walk of a scrolling body at every body height that scrolls (1280 × 720, 1280 × 800, 1366 ×
  768 and 1440 × 800 with the default rows; 1440 × 900, 1280 × 900 and 1280 × 720 with the sixteen, where the default
  rows fit at 900): Tab to the bar, the row list, every row, the probe; at each step the focus ring lies inside the body
  above the footer, the focused row is whole, and the bracket row is whole in the footer (SCOPE C14); scrolled to the
  top, the footer and its backing are the 17 px foot band, within 2 px (evidence-notes.txt: "the ring lies between the
  top edge and the footer top; the focused lane is whole"). Held by the e2e test `S12-A3 …`; run S12-rev2fix-r1: at
  each of the seven heights `the footer and its backing are 17.0 px over a 17 px foot band …, the bracket row whole in
  it, the cue in its lead`, and 22 focus steps (46 with the sixteen) each `… the bracket row whole in the footer, the
  body at a snap point` (shot `346-sandhi-S12-A3-1280x720-all16.png`: the body 98 px, the D1 row, then the footer `↓ 19
  more rows: Lagna, Moon, Day` and the bracket `D45 −0:17 ı +0:24 D20`). With the other clocks (the Bombay chart of 10
  Mar 1950 at ±30 and ±60 min, 1440 × 900) the foot band is 33 px and holds the bracket and the clocks row whole at the
  top of the scroll (`the footer 33.0 px over a 33 px foot band …, the bracket whole and 4 clocks-row words whole in the
  footer`). Before, the bracket row scrolled with the rows and the cue read `↓ 11 more rows: Lagna, Moon, Day, then the
  bracket` (S12 review 2, shot 343 of S12-BT-b2rev2-r2).
- **T-EQ** (INSTRUMENTS-PORT §6.4): at t₀, at the flips either side of it, 10 s before one, at ±U, and either side of
  a flip at ±1 ms: the engine's charts at F − 1 ms and F + 1 ms against the stretches the ladder draws ending and
  beginning at the probe (`[from, to)`), and at every probe position every shown Lagna row (the sixteen too) against
  the trial chart's varga Lagna, the three slots against their rows (e2e `T-EQ …`). The ±1 ms reading covers the
  stretches of every row, not the Lagna rows alone: at ±120 min the probe is stepped (`[` `]`) onto each edge of a MOON
  or DAY row the ladder draws, and every row's stretch ending there is read against the engine's chart at F − 1 ms and
  every one beginning there against F + 1 ms, the Moon's sign, nakṣatra and pāda and the vāra as the engine's facts
  hold them (`bodies.Mo.sign`, `nakshatra.index`, `nakshatra.padaIndex`, `panchanga.vara.index`): on the reference
  chart the vāra's edge at the next sunrise, 06:00:42 (+1:08:42), and on the Bombay chart of 10 Mar 1950 10:30 IST the
  pāda's edge 1:24:30 before the birth (e2e `T-EQ either side of each MOON and DAY edge …`). The edge's own row changes
  there: both edges lie beyond ±U, and the side toward t₀ holds the birth value (the vāra `Śanivāra` until +1:08:42; on
  the Bombay chart the birth's pāda from −1:24:30); the side away from t₀ holds BT1's next value where BT1 lists the
  row over the window (`Ravivāra` from +1:08:42), and reads `not listed` (§3) only where BT1's list for that fact is
  null (its cap) or BT1 failed. The e2e reads BT1's list for each probed fact from the engine (`sensitivityWindow` at
  ±120 min) and fails an unlisted far side where that list is not null (S12 review 1 of wave 3: an unlisted far side
  passed whatever BT1 held, and the spec's `not listed` held only where BT1 had failed).
- **Header** (§5): at 1440 × 900 and 1280 × 900 in both themes and at 1280 × 800 the title row at t₀ shows one of the
  note's rungs whole (its scrollWidth within its clientWidth), `facts that may differ` or fuller, the kept rung with 4
  px to spare (`NOTE_SLACK`), and 1440 after 1280 shows the title row 1440 showed first; at 1280 × 720, where the
  workspace's scrollbar narrows the card, a rung with its subject (e2e; run S12-rev2fix-r1: 1280 × 900 `facts that may
  differ` with 113 px of words in its 117 px; 1280 × 720 `facts may differ`, 88.1 px in 106, shot
  `332-sandhi-header-1280x720.png`; S12 review 2 saw `Sandhi Ladder सन्धि may differ` there, and 117 px of words in
  117 at 1280 × 900). Evidence copied from review run S12-lane-rev0-r1 (shots `274-sandhi-card-1280-parchment-light.png` and
  `269-…1280…`: the title `Sandhi Ladder सन्धि` followed directly by the Daśā chip, 116.5 px free between the सन्धि's ink
  and the chip; `268` and `272`, 1440 light before and dark after the 1280 shots: `All 16 Lagnas`, then `All 16` with
  57.5 px of slack). The title row never says more on a narrower card (e2e `the title row says no more as it narrows`,
  run S12-green-fix1-r2, the cards 1068, 1068, 994, 908, 908 and 897 px wide at 1440 × 900, 1440 × 800, 1366 × 768,
  1280 × 900, 1280 × 800 and 1280 × 720: `facts that may differ` down to 908 px and `facts may differ` at 897; the
  chip's `· −57 d at +15 min` and the toggle's `Lagnas` given up from 994). S12 review 1 saw 1440 × 800 keep the full
  chip and cut the note to `facts that may differ` while the narrower 1366 × 768 showed a fuller note.
- **Collapsed** (§2): at 1440 × 900 and 1280 × 900 the collapsed card's ring and its focused Expand's ring (the
  outline's offset and width past the button's box) end inside the canvas's view, as the open card's does. Evidence
  copied from review run S12-lane-rev0-r1, shots `284` (2200 × 1288) and `285`: the card's top border at y 1230–1231
  and its bottom corners' arcs at y 1281–1283, so its bottom border fell at y 1288–1289, outside the image; rows
  1284–1287 at x 600 were `#ffffff`. Run S12-w3-b2fix-r1: `collapsed at 1440 × 900: … its ring ends at 817.00, the
  focused Expand's ring at 818.00, the canvas's view at 818.00` and the same at 1280 × 900; in shot
  `352-sandhi-collapsed-1280.png` (1880 × 1288) the focused Expand's ring ran y 1224–1287, its foot the last four
  device rows (1284–1287), whole; with the 1 px pad (S12 review 2 of wave 3) its foot was two. That ring, base.css's
  2 px out, lay over the card's own 1 px ring and ran 1 px past it, top and foot (S12 review 1 of wave 4, item 23):
  the collapsed row's buttons now ring 1 px out (overview.css), so the ring stands inside the card's box with 1 px of
  paper to its edge, and the e2e reads its top, foot and right end inside the box by that 1 px (the canvas keeps its
  1 px for the card's ring alone). Read in a shot stored in sRGB (the harness launches the app with
  `--force-color-profile=srgb` and fails a shot that embeds a colour profile, `iCCP`; §10, IK), shots
  `63-sandhi-collapsed-1280.png` of run lead-w7-r3 and `180-…` of run H5-fix2-r1 (each 1880 × 1288, no `iCCP`, the
  same pixels): the card's ring `#e1e5ec` at y 1228–1229 and 1286–1287, the Expand's ring the accent itself,
  `#0a64d8` (`#0A64D8`, tokens.css), at y 1232–1235 and 1280–1283 (x 1810–1861), and two device rows of paper
  (`#ffffff`) between them, top and foot. Before that switch a shot stored the display profile's values with the
  profile embedded, and the same ring read `#2c62d1` (runs S12-w5-v0-r2 and S12-w5-v1-r2, shots `352` and `353`).
  Expanded again at 1366 × 768 and at 1280 × 800, where the body scrolls, then at 1440 × 900, every frame read from
  the first that draws the body equals the settled card: the drawing's viewBox and width, the card's, the body's and the
  scroll box's boxes, the scroll box's view and the title row (the note's words and width, the chip's and the toggle's
  words), with the drawing no wider than that view (e2e `Expand at … paints the settled card from its first frame`,
  `expandFrames`: each frame read at its last before the paint, §2, §4, §5). Run H5-fix2-r1 passes it at 1440 × 900
  and fails it at 1366 × 768 on one frame, `frame 1 vb "0 0 983 239", card [10,489,1026,196], body [26,529,994,120]`,
  the slots' edge a frame late (§10, the Overview's request, open); the card's own reads are settled (the drawing
  983 px wide in its 983 px view; before this pass, two frames and 994 px in that view). 1280 × 800, where that cause
  moves the card most (detail-QA round 2), is read since run H5-iqf4-v2-r1: it fails there on one frame for the same
  cause, `frame 1 vb "0 0 897 238", card [10,486,940,231], body [26,526,908,155]`, against the settled viewBox
  `0 0 897 240` and body 908 × 139, and fails at 1366 × 768 as above; the probe of a renderer patched to the
  Overview's request reads no such frame at either size (§10). The settled title row equals the one read after a
  resize away and back, its note wider than 0: at each size after the Expand from another width and after a
  collapse and Expand at the same one, and on a card mounted collapsed (the kit's stored state) and expanded at
  1280 × 800 (e2e `… draws the title row its width alone gives`, §5). On the code before fix pass 2, run H5-iqf3-base-r1
  read `facts may differ` 0 px wide, the chip's full form and `All 16 Lagnas` on the card mounted collapsed, against
  `facts that may differ` 117 px wide, the short chip and `All 16` after the resize; run H5-iqf3-fix-r2 passes all
  five reads.
- **T-EQ beyond ±U (BT1)**: at ±120 min on the reference chart every edge of every shown row (the sixteen too) that
  BT1 lists, stepped to with `[` `]`: each row's stretch ending there against the engine's chart at F − 1 ms and each
  beginning there against F + 1 ms (e2e `T-EQ beyond ±U …`); in the unit tests, every row's stretches at ±5 … ±120
  min against BT1's record and, inside ±U, against the chart's own list (IR-BT §2.2 (a)); the D40, D45 and D60 rows at
  ±120 min read their chart lists and say `more than 64 changes within ±120 min`. Evidence, e2e S12 BT run 1: `T-EQ
  beyond ±U: at ±120 min with the sixteen, the Flip stepper stops at all 164 flips the rows list (164 reached) and the
  5786 stretches either side are the engine's charts at F ∓ 1 ms; lagna-D40, lagna-D45, lagna-D60 capped by BT1,
  reading the chart's lists and saying so`.
- **BT2 part names**: each named Lagna row's stretches say the engine's part names as §3 writes them (the reference
  chart's D9 at ±30 min: `Tulā · Deva`, `Vṛścika · Manuṣya`, `Dhanus · Rākṣasa` as recorded, `Makara · Deva`, `Kumbha
  · Manuṣya`), the birth's own from `positions.As.deity` where no change bounds it; D1 says none; a change whose
  `fromName` is not the previous change's `toName` withholds the drawing (unit tests, which also hold the D60 part in
  Devanagari under the Devanagari labels). In the e2e (`BT2: …`) the D9 row's spoken line at ±30 min names the
  engine's parts in order, in IAST (S12 BT runs 1 and 3, in the engine's spelling then: `Deva, Manushya, Rakshasa,
  Deva, Manushya`), and every part a Lagna lane draws is the engine's for the stretch it stands in: each drawn word
  (`text.sl-v`, its `data-row`) is read back through the frame `sl` to the stretch under its x, and its part compared
  with the `toName` of the change that begins that stretch, else the `fromName` of the change that ends it, else the
  chart's `positions.As.deity`, in the IAST of the step's own table of the navāṃśa and daśāṃśa parts (BPHS 6.12–14; a
  drawn part outside the table fails the check). At least one lane draws them (run 3: `lagna-D10: Vayu, Varuna,
  Rakshasa, Yama, Agni`; at 1440 the D9 row's first stretch has room for its sign alone, so the row says no part, §4).
  A check of the drawn names as a subsequence of the row's let a lane whose words stood one stretch off pass: D9's
  parts cycle through three names.
- **BT5 ticks**: every tick label is the engine's `wallAt` reading at its offset (the e2e reads each label against
  `wallAt` on the page's API at every preset); on the New York chart of 2024-11-03 01:30 EDT ±15 min the ticks after
  02:00 EDT read the repeated hour and carry `UTC−05:00`, the probe between the two ticks either side of the change
  asks its own reading (unit tests). Evidence, e2e S12 BT run 1 (`BT5 ticks at ±W min: the n labels drawn (…) are the
  engine's wallAt readings at their offsets`), reference chart: ±5 `04:47` … `04:57` (11, every minute); ±15 `04:37
  04:42 04:47 04:52 04:57 05:02 05:07`; ±30 `04:22 04:32 04:42 04:52 05:02 05:12 05:22`; ±60 `03:52 04:12 04:32 04:52
  05:12 05:32 05:52`; ±120 `02:52 03:22 03:52 04:22 04:52 05:22 05:52 06:22 06:52`.
- **Pending and landing (R-R; SCOPE C59, C60, C61)**: with BT1 and BT5 held in flight, the lanes and tick labels are
  `data-pending` areas with nothing drawn in them, every other mark stands where it stands after they land, and the
  spoken list says `changes over the window: computing` and `clock readings: computing` (unit tests over the scene).
  The e2e `viewSwitch` names `changes over the window` (215 ms) and `clock readings` (365 ms) as its exceptions
  (INSTRUMENTS-PORT §6.4 Performance). Cold is a first mount with the tab's cache emptied and the prefetcher paused
  (C59; the kit's `window.__verify.cache`), and the kit fails as warm a run whose drawing an `<Activity>` shows again.
  The switch is timed from the three entries the plan names, alone and with host B busy, p95 of 20 presses at
  1440 × 900 and 1280 × 900, ≤ 150 ms:
  - The header's Time chip, from the Vargas view with the state closed: the press shows the Overview and mounts the
    card afresh, so both layers are pending at the paint and timed as they land. Run S12-green-w3-r1 passes all six
    of its checks: p95 71.6 ms at 1440 × 900 and 73.5 at 1280 × 900, 85.2 and 87.2 with host B busy; both exceptions
    pending at the paint in 16 to 20 of the 20 runs; every run cold and nothing moved (run S12-green-b2fix3-r3:
    105.4 and 97.9 ms, 113.9 and 149.1 with host B busy). Run S12-w3-b2fix-r1, with the machine's load about 13 (other
    lanes' runs; noisy figures, reported, no budget changed): 113.5 and 90.1 ms, 117.0 and 187.7 with host B busy, the
    last over 150. The chip is a button named `Time ±15 min: birth-time
    sensitivity`; it opens the state with the focus on the pressed Window button, and the state's close gives the
    focus back to the chip. S12 review 1: the chip was never pressed.
  - The Overview's number key, from the Vargas view with the state open. The Overview and its card are kept by
    `<Activity>`, and every path that opens the state shows the Overview, so a switch away and back shows them again
    (warm: runs S12-green-w3-r1 and -r2 and S12-w3-b2rev2-r1, 20 of 20 runs `warm (the drawing shown again by an
    <Activity>, no new mount)` at each size). Each run now makes the tab afresh on the Vargas view (the kit's
    `freshTab` with C81's `section: 'vargas'`, which fails where an Overview panel of the new tab is mounted) and
    presets the tab's `open.sandhi` (the kit's `prepare`, its `open` keys), so the press of `1` mounts the Overview and
    the card in it, at t₀, with the cache emptied and the prefetcher paused: both layers are pending at the paint and
    timed as they land. Runs S12-w3-fix1-r1 and -r2 pass all twelve of its checks: every run cold, both exceptions
    pending at the paint in 20 of 20 runs at each size, cold and busy, nothing moved; p95 51.6 ms at 1440 × 900 and
    46.5 at 1280 × 900, 53.8 and 52.1 with host B busy (r2: 45.2 and 42.9, 51.9 and 47.4; noisy figures, reported),
    and after them the new tab shows the state at t₀ (`the probe at 0 s`). The header did not move in these runs, nor
    in S12 review 2 of wave 3's run (S12-w3-b2rev2-r2: p95 44.4 and 47.8 ms, 51.3 and 49.4 with host B busy, both
    exceptions pending in 20 of 20 runs), nor in run S12-w3-b2fix-r1 (p95 51.7 and 60.4 ms, 60.1 and 61.1 with host B
    busy, at a load of about 13). The header's moves the runs before them saw on this switch (`div.id-chips
    778,54 502×24 → 683,54 581×24`, the profile chip's `span.pop-anchor 9×24 → 83×24`, runs S12-green-w3-r1 and
    S12-w3-b2rev2-r1) came with the old tab's Overview shown again; the first mounts on a new tab show none. The plan
    times this switch with the probe off t₀, BT6 first (INSTRUMENTS-PORT §6.4 Performance). The kit's `prepare` takes
    a trial offset (IK, landed), so the e2e also makes the tab afresh with the probe preset at +1:00 and times the
    switch from the key to the one frame in which the card shows the state at +1:00 and every Overview slot's mark
    reads `Trial +1:00` (BT6 answered), together: R-R, a partial paint is a wrong paint, so any frame before it that
    draws the card or a slot fails (the Overview holds its first mount, `aria-busy`, until BT6 lands, §2). Runs
    S12-w4-r1 and -r2 timed the card and the slots apart and saw what that hold replaces: the recorded charts shown,
    unmarked, for 2 or 3 frames before BT6 landed, and the slots' caption and heading note changing with the chart
    they draw (`#text 808,208 231×13 → 238×13`, `span.h-note 994,186 58×14 → 935,186 117×14`; `nothing moves` failed
    at 1440 × 900 in both runs; S12 review 1 of wave 4). Run S12-w4-f1-r2, 20 presses at each size (26 at 1440 × 900
    busy): the card and every slot at `Trial +1:00` together at p95 50.0 ms at 1440 × 900 and 51.7 at 1280 × 900,
    53.9 and 56.9 with host B busy (max 59.2 ms; ≤ 150; the plan's 99 = 34 + 15 + 50; noisy figures, reported), no
    frame before it drawing the card or a slot in any run; afterwards the probe stands at 60 s. Run S12-w4-f1-r3: p95
    51.0 and 55.6 ms, 56.6 and 55.9 busy (max 64.8 ms), no early frame. The BT6 trial chart's own budget is the bench's (`npm run bench:host`, `BT6 trial chart`),
    and the warm switch back to the Overview at +1:00 (an
    `<Activity>` shows it again; no first mount) is read frame by frame (`the warm switch back to the Overview (an
    <Activity> re-show): from its first frame each slot reads Trial +1:00`; until S12 review 2 of wave 3 the check
    called this switch cold).
  - Expand (C60, C106, C129), timed as the number key: each press makes a chart from the intake (the sheet filled
    with a new name, then Expand), alone and with host B busy. The chart's computation, with its save, is a named slow
    request, `the chart`, whose figure is the chart's own first-paint budget, 100 ms (NORTH-STAR B6: open chart to
    first chart paint, cold, the engine's work and the vault's): the Sandhi state shows its pending state (held at its
    final size, `data-pending="the chart"`) within 150 ms of the press and its computed state within that figure.
    The shell opens the chart's tab at the press (C106, C129; shell/AppShell.tsx `onOpen`: the opening tab, workspace
    `OpeningTab`), asks the compute and save through the kit's cache as the view request `the chart`
    (`ENGINE_CACHE.request` under the key `<tab id>|the chart`, which `hold('the chart')` holds), and Expand opens the
    state on the new tab's bus there. The opening tab's Overview (`chart` null) lays the state out from the intake's
    preview (`OpeningTab.preview`: the same input and settings, computed with the sensitivity) at the landed chart's
    sizes, and shows nothing of it (§2, the opening tab): the card's body is one area `data-pending="the chart"` over
    its whole drawing, and the card asks no layer and takes no key. When the chart lands, the same canvas and card take
    it (one element each), and BT1 and BT5 are asked then, from the landed chart. The switch's named exceptions are the
    number key's, `changes over the window` 215 ms and `clock readings` 365 ms, plus `the chart`, 100 ms (SCOPE C139,
    which amends C135 to C129's set). C135 had named `the chart` alone, on the premise that the opening card has that
    one pending area and asks no layer, so BT1 and BT5 would never be pending where the switch's paint is the opening
    card's. The premise does not hold in every run: where the chart lands before the kit reads the paint, the paint is
    the landed card's, with BT1 and BT5 just asked (the land pass's runs, below). Each named series is timed by its
    layer's published budget, and `the chart` is pending at the paint in at least one cold run of every set, so its
    landing stays timed (R-H). The kit's checks are unchanged. The
    Overview's half is S12's; the shell's TabContent renders the opening tab's Overview from the preview (§10, landed
    in the land pass). Until it did, the opening tab's panel was empty, the card mounted with the landed chart, and the
    eight checks failed as below. Before
    C129 the app made the chart's tab only once the chart was computed and saved (views/BirthForm.tsx `save` →
    shell/AppShell.tsx `onComputed`), outside the kit's cache: the press's paint was the computed state's, `the chart`
    was pending in no run, and the held runs held nothing (`held run 1 (the chart): the chart held, but no view
    request after the press asked it, so the hold held nothing`; run S12-w3-b2rev2-r1, every held run at both sizes,
    cold and busy). Run S12-w3-b2rev2-r1: p95 126.5 ms at 1440 × 900 and 130.5 at 1280 × 900, 133.6 and 148.1 with host
    B busy (all ≤ 150); run S12-w3-fix1-r2: 120.7 and 131.3, 135.4 and 149.7 with host B busy, the same eight
    failures (`the chart in 0 of 20 cold runs, then in 0 of 3 runs holding its series`, each held run `held nothing`
    at 1440 × 900, the header's `div.id-chips 813,54 467×24 → 786,54 478×24` at 1280 × 900 in runs 2, 4, 5 and 11
    cold and 2, 4, 6 and 8 busy, run 6 busy also the time bar's `div.tb-ribbon` and `div.tb-events` and the chips
    `button.hchip.acc`, `span.hchip.ayan`, `span.pop-anchor 77×24 → 151×24`), no mark of the card; S12 review 2 of
    wave 3's run (S12-w3-b2rev2-r2): 128.9 and 135.5, 131.4 and 128.2 with host B busy, the same eight failures (the
    header's `div.id-chips` at 1280 × 900 in runs 4, 7, 11 and 13 cold and 2 and 3 busy, run 3 busy also the time
    bar's `div.tb-ribbon 241,829 → 352,829` and `span.pop-anchor 77×24 → 151×24`; at 1440 × 900 busy run 18 the time
    bar's `div.tb-ribbon 337,829 467×47 → 491,829 455×47`); run S12-w3-b2fix-r1, with the machine's load about 13
    (other lanes' runs; noisy figures, reported, no budget changed): 167.9 and 166.1, 204.3 and 213.8 with host B busy,
    all over 150, the same failures (`the chart` pending in 0 of 20 runs, each held run `held nothing`) and the time
    bar's and the header's moves (`div.tb-ribbon`, `div.tb-events`, `button.hchip.acc`, `span.hchip.ayan`,
    `span.pop-anchor`), no mark of the card. The press to the paint holds the computation and
    the save: run S12-green-w3-r1, p95 118.5 ms at 1440 × 900 and 124.0 at 1280 × 900, 150.8 (over 150) and 141.0
    with host B busy (run -r2: 134.5 and 127.1, 131.9 and 157.5, over 150 at 1280 × 900); `the chart in 0 of 20: the chart never pending, unmeasured (R-H)` at both sizes, cold and busy;
    the header moved in some runs (`div.id-chips` at 1280 × 900, `div.tb-ribbon` once at 1440 × 900 busy; §10, the
    shell), no mark of the card. The intake step still judges the card's mount to its first paint against T-PERF's
    50 ms (run S12-green-w3-r1: 21.5 ms at 1440 × 900 and 24.6 at 1280 × 900). Run S12-w4-f1-r2 (noisy figures,
    reported): p95 121.8 ms at 1440 × 900 and 120.9 at 1280 × 900, 132.1 and 136.6 with host B busy, the same
    `the chart` failures, the header unmoved; in 5 of its 80 runs (1440 × 900 busy runs 5 and 10, 1280 × 900 cold run
    18 and busy runs 12 and 16) slot 3's heading note took its fuller rung a frame after the paint (`span.h-note
    991,186 58×14 → 951,186 99×14`, its right edge standing): the slots' edge settles after the heading's mount
    measure, and the observer's refit committed a frame late. The refit now commits in the frame of the resize (§2,
    `RuleHeading`): run S12-w4-f1-r3, no layout shift in any of its 80 runs; p95 132.6 ms at 1440 × 900 and 127.6 at
    1280 × 900, 138.3 and 144.0 with host B busy (noisy figures, reported), the same `the chart` failures. Wave 5's
    review run S12-w5-v1-r2 (load about 9.7; noisy figures, reported, no budget changed): p95 133.2 ms at 1440 × 900
    and 149.4 at 1280 × 900, 143.1 and 162.3 with host B busy (over 150 at 1280 × 900), the same eight `the chart`
    failures (`the chart in 0 of 20 cold runs, then in 0 of 3 runs holding its series`, each held run `held nothing`);
    they name no move in any run. The freeze pass's run S12-w6-fz-r1, with the exceptions as written again: 1986
    checks and 11 failures, all of them this switch's. At 1440 × 900 cold the p95 is 112.2 ms of 20 runs;
    `changes over the window` and `clock readings` were each pending in 19 of 20 and timed, and `the chart` in none.
    Its three held runs of `the chart` drew no card (`no registry entry for sandhi 5 s after the press`) and left the
    chart held, so every later run of the switch (1440 × 900 busy, 1280 × 900 cold and busy) failed the same way and
    was not timed (§10, IKe). Its shot `34-intake-expand-opening.png` shows the header's `Computing…` over an empty
    panel: the shell's TabContent draws no Overview while the chart is null (§10). The freeze pass's second verify
    runs (S12-w6-v0-r2, S12-w6-v1-r2) read the same: 1987 checks and 11 failures, all of them this switch's; at
    1440 × 900 cold the p95 is 103.3 ms of 20 runs (noisy figures, reported), `changes over the window` and
    `clock readings` pending in 20 of 20 and `the chart` in none; the three held runs drew no card and left the chart
    held, so the later sets were not cold; and shot 34 shows the same empty panel. The land pass's runs (G1-w7-r1,
    G1-w7-r2; noisy figures, reported), with TabContent drawing the opening tab's Overview and the one exception `the
    chart`: the new-chart step's held Expand shows the pending card and lands after the release, its shot
    (`intake-expand-opening`) the header, the banner and the card's title over its empty body; the switch fails only
    where C135's premise does not hold. The kit reads the card at a paint two frames or more after the opening card's
    mount: the card's body takes its box from its own ResizeObserver's first report (SandhiLadder `useBox`), whose
    state update renders in a task after that frame's paint, and only then is the drawing laid out and its
    MeasuredMount mounted (with a fixed width and height, so the kit's own observer is off; its first scene makes the
    registry entry the switch waits for); the kit's `switchRun` polls for that entry once a frame and then reads the
    card after the paint of the next frame. So in many runs the chart lands first and the paint is the landed card's,
    with BT1 and BT5 just asked: `the chart` was pending at the paint in 1, 12, 1 and 6 of 20 cold runs
    in G1-w7-r1 (1440 × 900 cold and busy, 1280 × 900 cold and busy) and in 13, 9, 2 and 7 in G1-w7-r2, and each set
    failed `changes over the window pending at the paint, not a named exception`, and the same of `clock readings`, in
    two of its first four runs (later runs found both landed by the paint). Under the number key's exceptions with `the
    chart` added (C129's set) those two series would be named in those runs, and each set has `the chart` pending in a
    run, so its landing stays timed (§11). G1-w7-r1's busy runs 1 and 3 at both sizes also read the toasts moving
    (`div.toast.toast-success 681,644 → 681,598`): the toast stack waits while an aria-modal is open (AppShell
    `Toasts`), so a toast from before the sheet came back at the press and the run's own `Saved …` toast pushed it up.
    The switch's cold run now waits for the stack to empty before it fills the sheet, and G1-w7-r2 read no move. Its
    p95: 107.1 ms at 1440 × 900 and 104.2 at 1280 × 900, 121.0 and 121.5 with host B busy (G1-w7-r1); 99.1 and 100.9,
    114.5 and 113.3 (G1-w7-r2). The land pass then tried §11's option (b) at the card alone (run G1-w8-f1-r1; noisy
    figures, reported): `useBox` read the body's box in the commit that mounts it, so the opening card drew its held
    area in the frame of its mount. The switch failed as before, `changes over the window` and `clock readings` pending
    at the paint and not named, in runs 3 and 5 at 1440 × 900 cold, 1 and 3 busy, 1 and 2 at 1280 × 900 cold and 1
    and 2 busy (`the chart` pending at the paint in 7, 10, 2 and 12 of 20 cold runs; p95 100.5, 121.0, 102.1 and
    113.0 ms): the kit still reads the paint a frame after it finds the registry entry, and the chart can land in that
    frame. The same run failed `nothing moves` in each of the Time-chip switch's four sets and in two of the number-key
    switch's (1440 × 900 busy run 19, 1280 × 900 cold run 3), each `50 elements moved as the series landed`, the Varga
    Lagnas bar's cells `rect.sl-cell`; both switches pass with the box from the observer. The cause was not traced,
    and the change was taken back. Run G1-w8-f1-r2, with the box from the observer again: the Time-chip switch passes
    in each set, and the Expand switch fails as in the G1-w7 runs (runs 1 and 3 at 1440 × 900 cold and busy, 1 and 2
    at 1280 × 900 cold, 1 and 3 busy; `the chart` pending at the paint in 8, 11, 3 and 10 of 20 cold runs; p95 109.5,
    109.4, 101.8 and 117.5 ms). Ruled (SCOPE C139): the switch names the number key's exceptions and `the chart`. The
    lead's quiet run (lead-w7-r2) then found the other half of the race: at 1440 × 900 cold the chart was pending at
    the paint in 20 of 20 runs, so BT1 and BT5 were in none. The kit's held runs could not catch them, since they are
    asked only from the landed chart, after the paint the kit read. Ruled (SCOPE C141): a held run reads its paint once
    its held series show pending (IK §16), so a set in which the chart never lands first times BT1 and BT5 in its held
    runs.
  - The landing (C61): a knock-out gap opened by a label that lands is not movement. The kit compares a straight
    stroke by its line and its two ends (`standsWhereItStood`), an end trimmed back standing where the part trimmed off
    lies in the grown boxes of the texts that landed, so t₀ and the probe's stem, broken round BT5's tick labels as
    they land (held, the labels draw nothing and the strokes run whole; landed, R23 breaks them: t₀ from 58.5 to
    59.6 px at its top, the stem from 45.0 to 60.6 px with the probe at +1:00; unit scenes `layers` `pending` and
    `landed`, reference chart at 1068 px), stand where they stood. Runs S12-green-b2fix3-r3 and r4 failed them by
    their pieces' boxes; run S12-green-w3-r1, with the kit's C61 reading, passes the chip's `nothing moves` at both
    sizes, cold and busy. The kit now names each layout shift by its sources: the ones left are the chart header's
    (the number key and Expand above), none of the card's.
- **Per-tab state (R-Q)**: the e2e (`R-Q: …`) sets ±60 min, the sixteen, the D10 row selected and the probe at
  +2:00 on the reference chart and reads each back after a switch to Vargas and back and after a switch to a newly
  made chart tab and back; the new tab opens the state at its defaults (±30 min, `All 16 Lagnas` not pressed, no row
  selected, the probe at t₀), and is still at them after the first tab shows again. It sets P1 and P2 too and reads
  them in the card's spoken list (every pin has its line there; a tag with no room near the probe is left out of the
  drawing, so the drawn tags are no count of the pins: run S12-w3-fix1-r1 read none of them at +2:00) and in the
  inspector's Pins; the new tab and the closed state read none and `Pins —` (run S12-w3-fix1-r2: `pins P1,P2 (the
  inspector's P1,P2)` after each switch, `pins none (the inspector's —)` on the new tab and after the close).
- **The card's accessibility tree** (T-A11Y `axTree`): at +9:00 with a pin, one slider (`Trial time`; its value text
  read from its node, as Playwright's snapshot gives an SVG slider none), the listbox `Facts` whose options are the
  rows' spoken lines in order with the selected row's alone selected, and the Window radiogroup with `±30 min`
  checked. Playwright 1.65's YAML single-quotes a key holding a YAML mark and leaves out a name over 900 characters
  (the D45 row's at ±30 min), so the e2e reads such a row's whole name through `getByRole('option', { name, exact,
  selected })` (run S12-w3-fix1-r1 failed the snapshot read alone: `1 options for 8 rows`; run S12-w3-fix1-r2:
  `8 options for 8 rows, each the row’s spoken line in order, 1 of them over the snapshot's 900 characters`).
- **Collapsed keys** (§6): collapsed with the focus on its Expand, `E`, `P`, `[`, `]` and `+` change nothing and say
  nothing; the card is collapsed at ±60 min, off its default, and expanded again it reads its window, the sixteen, the
  probe and the pins as they were (run S12-w3-fix1-r2: silent, `{"window":"±60 min","all":"false","probe":"0",
  "pins":""}`).
- **T-AUDIT at every window**: the unit audits run ±5 … ±120 min (the default rows and the sixteen, every body size,
  the probe across the window); the e2e audits the page at ±120 min with the sixteen at 1440, reads the probe's value
  text at +1:00:00 (`…; D40, D45 and D60 Lagnas not listed`), and shoots the capped rows scrolled into view
  (`sandhi-all16-120-capped-1440`, taken before the wheel checks move the body: run S12-green-fix1-r2, the body at
  204 px, shot `340-…`: D16 to D60 with the three capped rows' `not listed` before their listing and the cap's words
  past it, then the Moon and Day rows; S12 review 1 saw the shot at the top of the body, D1 to D16 and no capped row).
- **The probe's focus form** (§4, §6): the e2e presses the probe with the pointer (no ring, the rest form) and then
  presses one key: the ring (`:focus-visible`), the focused stem (`sl-probe-f`) and the focused head (`sl-now-f`) come
  together. The probe always has a ring (SCOPE C93): the cap over the head, centred on the stem (§4, layout
  `probeRing`). The kit's focus sweep (test/e2e/lib/instruments.mjs `focusSweep`)
  reads a masked ring where its mask draws it (IK, landed): the points of its line inside the mask's region and one
  of its rects, a mask with no rect read as no ring; its line comes within 2 px of no text (IN-karaka §12). Run
  S12-green-w3-r1 failed every T-A11Y walk of the time ladder when the sweep still read the whole 24 px outline, and
  the C1 run of wave 4 failed `all sixteen · labels=hi at 1280 × 720` with `no ring (its mask draws none of it)`
  where the cap was left out. The e2e reads the ring at +U with the sixteen at 1440, where the key line's `holds`
  once took the cap: one mask rect, its middle on the focused head's (`C93: … the cap over its head, centred on the
  stem`), and runs the sweep there and a key away; S12-A3's own walk reads what is drawn, not the target's computed stroke
  (which stays set under a mask that draws nothing, S12 review 2 of wave 3): at each body height the probe's ring is
  its mask's areas, each in the body's view above the footer, with its focused head (11 × 3) and its stem, and the
  check reads the cap, centred on the head. An area is read as the stroke it lets through (the target's 2 px stroke, 1 px either side of its
  edges): the cap's area also holds 1 px of paper above the stroke, and run S12-w4-r1 failed 7 walks at a scroll of
  39 px, where that paper row stood above the body's view and the stroke did not.
- **T-A11Y under Increase Contrast (I6)** (INSTRUMENTS §2 T-A11Y): under the High contrast light theme at 1440 × 900,
  the High contrast dark theme at 1280 × 900, and `prefers-contrast: more` under the light theme at 1280 and the dark
  at 1440, on the reference chart and on the unknown-time chart's day ladder: the drawing audited clean (no overlap,
  clip, crossing or small type), one Tab stop, and the focus sweep's visible ring on the probe (its cap, C93) and on
  the day ladder's rows; the bar's three textures told apart by form, not colour alone (the key's swatches `filled`,
  `open`, `filled dotted`, and each cell the form of its kind's swatch); every mark 3:1 on the card's surface (WCAG
  1.4.11: each texture's outline or fill, the ±U band's caps, the probe, the junction columns, the focused row
  option's 2 px outline, the selected row's 2 px rule and its outline in the drawing, the Varies mark's dotted rule)
  and every word 7:1 on what it stands on (the high-contrast tokens' own floor, tokens.css): the surface with every
  fill the drawing paints under the word composited over it in paint order, each with its opacity (a lane's stretch,
  the ±U band, a solid cell under its knocked-out words), at five points along the word's box, the least of them, the
  check naming the least ratio on each ground (e2e `contrastMarks`; each colour the page's computed style, composited
  in the page, no shot's pixels read). It rated the lane words on the bare surface, where they stand on the band and
  the stretches: 12.08 in the High contrast dark theme for a true least of about 8.24 (S12 review 2 of wave 4, shot
  `361-sandhi-contrast-1280-hc-dark.png`): `--text-2` `#CDD8EC` on the band over the recorded stretch, a composite
  computed from the tokens, not a colour read from the shot: `--seg-a` `#111726` under `--caution` `#E2CF63` at 0.1
  (`.sl-band`) and again at 0.0889 (`.sl-band-rec`, overview.css), `#373831`, 8.25 (the review quoted `#373833`,
  8.24). Run H5-fix2-r1 names, in that theme at 1280, 11.85 on that ground (its words there `--text-1` `#FFFFFF`),
  10.19 on the band alone (`--text-2`) and 9.03, the least of all, on a solid cell under its knocked-out words. Under
  Increase Contrast `--text-3` takes `--text-2`'s ink, which every one of these leans on (e2e `T-A11Y under Increase
  Contrast …`, shots `sandhi-contrast-…`; S12 review 1 of wave 4, item 18: the step never set the preference).
- **T-STATE** (INSTRUMENTS §2, IK `stateCoverage`): the five states the kit covers (a second chart, labels=hi, an
  unknown time, a polar place, reduced motion) in the three and sixteen Lagnas modes, each audited, T-A11Y, the kit's
  perf (cold mounts, first paint and the scrub) and, under the unknown time, the noon scan over the card, the slots,
  the Grahas table and the inspector at a focus: the Moon selected in the Grahas table (`focus`), so the inspector's
  rows are scanned, never its empty panel (S12 review 2 of wave 4: no focus was given, and the kit failed the
  coverage); its companion the showing Overview's slots and Grahas table (`[data-sl-noon]`); and T-EQ per mode and
  state (`stateTeq`): with the time known, the slots and the rows at t₀ and at +1:00 against the engine's chart there,
  and with the time unknown, each Moon rāśi stretch's drawn sign (its `data-value`, §7) against the engine's
  `moonSigns` in order, its edges through the frame `day`, and the first and last against the signs the Grahas
  table's day arc starts and ends in, read from its title (`Sidereal longitude over the birth day Cn 16°28′ → Cn
  28°23′`), and the engine's arc (`moonDayShown`, `moonDayBad`; the check once compared the engine's arc with the
  engine's signs alone, S12 review 2 of wave 4). The second chart is the fixture's (test/fixtures/instrument-states.json
  `secondChart`), saved under its own name (S12 review 1 of wave 4, items 3, 9 and 19). The kit's `the state holds`
  reads it since IK's chart hook gives the chart's instant and place: run S12-w4-b2rev1-r2, `three Lagnas · second
  chart: the state holds (the active tab's chart at JD 2451545.00000411 UT, 28.6139, 77.209; the second chart, Delhi
  2000 (sample), at JD 2451545.00000411 UT, 28.6139, 77.209)`, and the same with the sixteen.
- **The probe's keys in the focus sweep** (T-A11Y; kit `focusSweep`: each key must be seen to act, the focus moved or
  the drawing drawn anew): `→`, `Home`, `↑`, `↓`, `←`, `Home` from t₀, so each `Home` is pressed with the probe off
  t₀ and the sweep ends where it began, ready for the next height's (e2e `PROBE_SWEEP`); the Increase Contrast passes
  press `→`, `Home`, `←`, `Home`. `Home` once came after `←` had brought the probe back to t₀, drew nothing, and failed
  every sweep at the four reduced heights, in each state and in the four contrast passes (S12 review 2 of wave 4, run
  S12-w4-b2rev1-r2: 51 of its 60 failures).
- **The lane grammar** (T1-06, §4): in a lane's box the only vertical strokes are the lane's own edges, so a lane
  that does not flip at a shared flip keeps its stretch whole there. Unit tests: the sixteen at ±120 min, every
  vertical stroke of the edges and the junction columns in a lane's box is an edge at one of that lane's flips, and
  each shared flip's column shows in the gaps from its first member's lane to its last's; the day ladder's columns in
  the gaps alone and its leader from a lane box's foot. The e2e (`T1-06 lane grammar …`) reads the drawing: every
  vertical piece of `path.inst-fr` and `path.sl-junc` in a lane's box (its fills' rows) is an `inst-fr` edge where the
  lane's own fills meet (the fills' ends are the engine's flips: T-TIME, T-EQ, T-STATE), and the day ladder's leader,
  where it passes a lane, is dashed. Run S12-rev2fix-r1: at ±30 min the 8 lanes hold 29 strokes, every one the lane's
  own, the 10 junction pieces between the lanes; at ±120 min with the sixteen the 20 lanes hold 296, the 325 junction
  pieces between them. S12 review 2 saw the columns cross non-member lanes (the D10 lane crossed at D9's flips at
  04:40:14 and 04:54:33, four strokes inside ±U where the bar says 2 flips; the D3 lane's `Scorpio · Agastya` cut at
  Cancer 15°); shots `325-sandhi-card-1440-parchment-light.png` and `344-sandhi-S12-A3-1440x900-all16.png` of the run
  show those stretches whole.
- **The row's ← and →** (§6): on the D9 row at ±30 min `→` puts the probe at the midpoint of the stretch after the one
  holding t₀ and `←` back at the midpoint of that one, both ends the engine's (BT1 where W > U); the probe's value is
  the midpoint truncated toward t₀ to the second, and the live region says the clock time of the second it falls in
  (run S12-w3-fix1-r1: `+9:40 (580 s)`, `05:01:40`; `−4:36 (-276 s)`, `04:47:23`, where a reading truncated toward t₀
  would have said `04:47:24`; run S12-w3-fix1-r2 passes both). S12 review 1 of wave 3: the check claimed the stretch
  but read only that the probe moved.
- **The close's focus** (§2): the third Esc, and Esc in the day ladder, close the card and hand the focus back: to the
  element that opened it where it still stands, else the chart's name (e2e; run S12-rev2fix-r1: `h1.chart-name` both
  times, the state having been opened from ⌘K, whose field is gone). S12 review 2: the focus fell to the body.
- **A pointer's press, then a row** (§6): after a drag of the probe, a click on the D10 row's header leaves the focus on
  that row and `↑` then moves it to the row above (e2e; S12 review 2: the focus went back to the probe on the
  click's re-render).
- **The card keys' words** (§5): with the focus on the probe, `+`, `−`, `E` and `E` again say `Window ±60 min`,
  `Window ±30 min`, `All 16 Lagnas shown`, `All 16 Lagnas hidden`; `P` at +9:00 `Pin P1 +9:00`; `]` past the last flip
  `No flip listed after the probe within ±30 min` (e2e, run S12-rev2fix-r1). `=`, which the keymap lists beside `+`
  (shell/keymap.ts `sandhi.window`, the help sheet's line), says `Window ±60 min` and checks ±60 min, and `−` takes it
  back to ±30 min (S12 review 1 of wave 4, item 29: no check pressed it).
- **The D1 slot's heading in a trial** (§5): `Trial −7:50` beside `whole sign` (e2e; shot `335-sandhi-trial-1440.png`
  of run S12-rev2fix-r1; S12 review 2: the mark took the method's place).
- **The narrow bracket and the probe's head** (§4): unit tests at ±30, ±60 and ±120 min at 1068 and 908 px: a span
  closed at both ends and under 16 px is one tick at its middle with its words outside it (run S12-rev2fix-r1, shot
  `337-sandhi-all16-120-1440.png`: `D45 −0:17 ı +0:24 D20`, where review 2 read `−0:17 H +0:24`; review 3 read the
  10.5 px span at ±30 min as `−0:17 ⊢⊣ +0:24`, shot `344-sandhi-S12-A3-1440x900-all16.png`); the focused head is
  11 × 3 px, its top at least 1 px under the cap ring's inner edge (the same shot, the head apart from the ring).
- **The probe's value text against the trial chart** (§5): a row is counted as recorded only where the probe stands
  in its recorded stretch. Unit test `the probe names the rows it finds not listed …`: on the reference chart at
  +1:00:00, ±120 min, the sixteen, `plus 1 hour, 05:52:00: D1 Lagna Siṃha, D3 Lagna Siṃha · Nārada, …, D10 Lagna Kanyā
  · Agni, …, D24 Lagna Tulā · Anala, D27 Lagna Karka · Brahmā, D30 Lagna Meṣa · Agni; 5 others as recorded; D40, D45
  and D60 Lagnas not listed`, each named Lagna's sign and part those of the engine's trial chart (`computeChart`,
  `trialOffsetMs` 3 600 000), D10 and D24 in the recorded sign but another part. The e2e reads the same text in the app
  and checks the named Lagnas against BT1's lists (a change in (0, +1:00:00]) and each part and each Lagna counted as
  recorded against the trial chart (run S12-BT-b2rev3-r1: `the probe names the Lagnas D1, D3, D4, D7, D9, D10, D12,
  D16, D20, D24, D27, D30 (BT1: the same) and calls 5 others as recorded, each against the trial chart`). Review 3
  read `…; 7 others as recorded; …` there (run S12-BT-b2rev0-r3, log line 1260), D10 and D24 among the seven.
- **The inspector's Trial time section** (§2a): unit tests render it under the app's provider (at t₀ `Recorded · U ±15
  min`, Back to t₀ disabled, `Pins —` (the shared `None`: `—` drawn, `none` spoken, W15); off t₀ the trial note, the card's words at the probe and each pin with its
  reading; words for another offset are not shown; listed on the Overview only while the state is open, on a chart
  with a known time) and hold the pins store (at most three, `P1 +4:12 is pinned already`, the first one going). The
  e2e (run S12-BT-b2rev3-r1): at +1:00 `Trial +1:00 · not the recorded time`, `04:53:00: 8 rows as recorded` (the
  probe says `plus 1 minute, 04:53:00: 8 rows as recorded`), pins `P1 +1:00 · 04:53:00`; its Pin says `P1 +1:00 is
  pinned already` and adds no pin; its Back to t₀ returns the probe to 0 s and the section reads `Recorded · U ±15
  min`; once the state is closed the inspector draws no Trial time section. Run S12-green-b2fix3-r2: `the inspector
  heads each of its sections once: birth “Birth”, sensitivity “Birth time”, flags “Flags”, points “Special points”,
  panchanga “Birth pañcāṅga”, sandhi.trialTime “Trial time”` (shots `341-sandhi-inspector-trial-time.png` and
  `342-sandhi-inspector-whole.png`); S12 review 2 read two sections titled `Birth time`.
- **The review 2 keys and words** (§5, §6, §7): run S12-green-b2fix3-r2: the first Esc off t₀ `says “Probe: at the
  recorded time, 04:52:00: 8 rows as recorded”`; with the sixteen hidden, `Enter on “D2 Horā Lagna” turns them on
  (pressed: true), selects the D2 row, keeps the focus on the cell (“D2 Horā Lagna”) and says “All 16 Lagnas shown”`;
  the Time chip's opener puts the focus `on ±30 min (checked)`; S12-A3's walk ran at `1280 × 720 (body 98 px); 1280 ×
  800 (body 152 px); 1366 × 768 (body 116 px); 1440 × 800 (body 152 px); 1440 × 900 with the sixteen (body 242 px);
  1280 × 900 with the sixteen (body 242 px); 1280 × 720 with the sixteen (body 98 px)`; on the unknown-time chart `↓`,
  `↑`, End and Home move the focus through the day rows (`row-moonSign`, `row-lagna`, `row-vara`, `row-lagna`).
  `Home` moves the focus and leaves the probe where it was, off t₀ (S12 review 2 of wave 3 found no check that the row
  list's and the bar's `Home` keep the probe; the card's `Home` returns it to t₀), run S12-w3-b2fix-r1: `End then Home
  in the row list put the focus on its first row (lagna-D1, …) and leave the probe off t₀ where it was (-276 s, -276 s
  before)`; `Home in the varga bar from D3 puts the focus on its first cell (D1) and leaves the probe …`; from D45,
  `Home then goes to D1 and leaves the probe at -276 s`.
- **t₀ under the stem** (§4): unit test `t₀ under the probe's stem is broken as widely as the stem …`: at rest and
  focused, every piece of t₀ lies inside a piece of the stem (with t₀ broken at 1.5 px it failed: `t₀ 59.555–100.142
  inside a stem piece`); away from t₀ more of t₀ shows. Shot `325-sandhi-card-1440-parchment-light.png` of run
  S12-BT-b2rev3-r1: the stem's breaks round `Virgo · Rākṣasa` and `Vi` show no black t₀.
- **The title row** (§5): the toggle is named `All 16 Lagnas` at every rung, and the Window control, the Flip stepper
  and the toggle share one 24 px box (e2e, run S12-green-b2fix3-r4 at 1440 and 1280 × 900, both themes: `525.0–549.0,
  525.0–549.0, 525.0–549.0 (one 24 px box)`; run S12-BT-b2rev3-r1 read one 28 px box, `523.0–551.0` each, before the
  kit set the head's segmented control at 24; run S12-green-b2fix3-r3 then read `525.0–549.0, 523.0–551.0,
  523.0–551.0`; review 3: 28, 26 and 26 px).
- **Slot 3's note** (§2): at 1440 × 900 and 1280 × 900 in both themes `nearest flip`, whole in its row, its title the
  rule whole (`… nearest the recorded time: D45, −0:17`), e2e run S12-BT-b2rev3-r1. In a trial at 1440 the D45 slot's
  name and trial mark leave no room for a rung: run S12-BT-b2rev3-r1 drew the last rung cut at the chart's edge
  (`Trial −7:50 nearest fli`, shot `335-sandhi-trial-1440.png`); then the note was left out there (run
  S12-BT-b2rev3-r4: the heading had −5.8 px for the note, 48.1 px more without its Devanagari, against the 48.9 px of
  `nearest flip`), and S12 review 2 read a slot that did not say why it was shown (shot 337). Now the name gives way
  (§2, R36): run S12-green-b2fix3-r2 `in the trial at 1440 slot 3's heading reads “D45 Trial −7:50 t₀’s nearest flip ·
  −0:17”: its note “t₀’s nearest flip · −0:17”, whole in its row: true, shown: true; the name its key alone; … the
  row's last item 0 px from its content edge; the slot's chart name “D45 Akṣavedāṃśa, trial −7:50, t₀’s nearest flip
  −0:17”` (shot `337-sandhi-trial-1440.png`). S12 review 1 saw the empty note's gap hold D45's trial mark about 2.2 px
  short of the frame's edge.
- **The top band, the wheel and the bar's ⇧ arrows** (§6): unit test `topCover: …` (the band at each later row's snap
  point, over the lanes LANE_INSET deeper; none at the top; at a row's own top none over the key column and the lane
  inset over the lanes); the snaps put the axis row's at 6 px above it (39 on the reference
  chart). E2e, run S12-BT-b2rev3-r1: `a wheel over the footer scrolls the body 0 → 96 px (the canvas 0 → 0); at the
  snap point 96 px the top band is 3.0 px, and a wheel up over it scrolls the body to 0 px`; `on a bar cell ⇧→ moves
  the probe to 10 s (10), the focus kept on the cell: true; ⇧← back to 0 s`; the capped rows' stretches `in view`
  measured above the footer's top. At the axis row's snap point the band covers every text the view's top edge would
  cut, the bar's status line and the key line included (unit test `topTextCuts …`, every snap of the reference and
  Bombay charts at 1068 and 908 px); in the e2e the Bombay chart's other clocks at ±30 and ±60 min rest at the end of
  the scroll, a snap point, and every text box the top edge crosses is under the band (run S12-green-fix1-r2, `the end
  of the scroll is a snap point and its top edge shows no part of a text it cuts`, shots `354-…` and `356-…`). S12
  review 1 saw the descenders of `All 16 Lagnas hold as recorded from −0:15 to +0:15 (min:s)` along the top edge there.
- **The bar's capped cell** (§5, R5): unit test `W9 in the capped note …`: the D60 cell's name says `more than 16
  changes within the assumed ±6 min 40 s`, the row's own words (review 3: `more than 16 flips`).
- **The bar's textures and its cells' words** (§4): a cell that holds is solid, one that changes within ±U outlined, one
  that lasts under 2U washed with a dotted outline, and the key's three swatches are the cells' own classes in that
  order (unit tests; e2e in both themes at 1440 × 900 and 1280 × 900, the computed fill, stroke and dash of each read
  against the theme's tokens; run S12-green-b2fix3-r2: `2 solid (hold), 3 outlined, 11 washed and dotted`). Every
  cell says its key at 600, and a status's suffix at 400 stands in all the cells of that status or in none, each with
  4 px either side (`CELL_PAD`, `cellWords`; unit `one suffix rule per status …` at 1068, 908 and 884.8 px); the key
  and its suffix stand a word space apart, the space read between two figures (layout `cellSpace`; unit `a cell's key
  and its suffix stand a word space apart …`, with a measure in which a lone space measures nothing, as in an SVG
  text). The e2e reads every cell's key, the suffix's weight, a suffix in all cells of a kind or none, and the room
  between the words and the outline (run S12-green-b2fix3-r2, both themes: `D1 | D2 | D3 1 | D4 1 | D7 | D9 | D10 |
  D12 | D16 | D20 | D24 | D27 | D30 1 | D40 | D45 | D60` at 1440 and at 1280, the least room 9.21 px at 1440 and
  4.21 px at 1280; shots `327-…` and `329-…`). S12 review 1 saw the holding cells outlined and the flipping ones solid,
  against T1-06's textures; S12 review 2 saw `D40 9 | 11 | 14` at 1280, two cells naming no varga; run
  S12-green-b2fix3-r1 drew the key and its count with no space between them (`D31`, `D301`; the kit's audit: `“D3”
  and “1” are 0.00 px apart (≥ 1)`), the space measured alone.
- **The Window radios' keys** (§5): with the focus on a Window radio, `+` and `−` check the next preset and move the
  focus to it (run S12-green-fix1-r2: `+ on the ±30 min radio checks ±60 min and moves the focus to it …; − moves it
  back to ±30 min`); the radio's own change is its announcement. S12 review 1: the focus stayed on the unchecked radio.
- **The polar vāra** (§7, R34): on the Tromsø chart the Vāra lane says the engine's clause, `no sunrise at this
  place`, its title the engine's panchanga §7 note, as the inspector's Pañcāṅga Vāra row says it (unit tests against
  `polarEventText(chart, 'sunrise')` and the drawn lane; e2e run S12-green-fix1-r2: `polar: the Vāra lane says “no
  sunrise at this place”, its title the engine's note (…; the engine: …), as the inspector's Pañcāṅga Vāra row says
  “no sunrise at this place”`). S12 review 1: the lane said a renderer string, `no sunrise this day at this place: no
  vāra`.
- **The day ladder's four groups** (§7): on the unknown-time Chennai chart the LAGNA, MOON (rāśi, nakṣatra, pāda),
  DAŚĀ and DAY (vāra) groups, nine rows; unit test `the unknown-time day ladder, four groups …`: the pāda edges 00:23:50, 07:07:26, 13:50:27 and
  20:32:49, the vāra `Śanivāra until 06:00:42; Ravivāra from 06:00:42`, the stack 214 px, the tiling check holding.
  E2e run S12-green-fix1-r2: `the 9 day rows are images named by their spoken lines`; T-STATE `8 edges of the day
  ladder's Moon, pāda, daśā and vāra rows (moonNakshatra, moonPada, dasha-vimshottari, dasha-yogini, vara), each the
  engine's day range edge within 1 s through the frame day`; the body 313 px at 1440 × 900 and 259 at 1280 × 900,
  every row whole (shot `353-sandhi-unknown-1440.png`). S12 review 1: three groups, no pāda and no vāra row.
- **T-PERF** (INSTRUMENTS-PORT §6.4 Performance): at most 800 nodes at every window, the sixteen shown too (SCOPE C36),
  and the cold view switch with the probe off t₀. The nodes: with BT1 listing every stretch over the window, the
  sixteen at ±30 min drew 930 nodes at 1440 (e2e S12 BT run 1: `with the sixteen shown the drawing at 1440 has 930
  nodes`; 1487 at ±60 and 1625 at ±120 by the scene). Drawn as §4 says (no `<title>` per stretch, the plot's pointer
  title naming them; the edges, junctions and lane outlines one path each; the bar's titles on its buttons), the unit
  test `T-PERF: at most 800 nodes at every window …` renders the scene (`SceneSvg`) and counts its elements as the page
  does, the probe's ring mask at its most: with the default rows 140, 153, 183, 245 and 217 at ±5 … ±120 at 1440 (140,
  153, 183, 202, 215 at 1280); with the sixteen 234, 316, 443, 646 and 692 (234, 314, 442, 597, 634 at 1280). With a
  `<title>` per stretch the sixteen came to 933 and 1016 at ±60 and ±120 at 1440 (884 and 958 at 1280), over the
  budget. The e2e counts the page's nodes with the sixteen at every window at 1440 and at 1280 (`with the sixteen shown
  the drawing at 1440 has … nodes at ±120 min (≤ 800 at every window …)`), and hovers the recorded D1 stretch (over
  its words and its fill 12 px from its end) and the narrowest stretch with no words at ±120 min with the sixteen,
  reading the plot's title against the row's spoken stretch and the fill's ends read back through the frame `sl`
  (`a narrow stretch with no words …`). In the e2e, two switches off t₀: the cold one (a first mount on a new tab with
  the probe preset at +1:00) holds BT6 in its timed path, BT6 first, and its frame paints once BT6 answers (§2, the
  cold view switch above); the warm one back to the Overview (an `<Activity>` re-show) holds no BT6 call, the slots
  painting the trial chart the Overview kept, and the e2e checks every frame of the way back reads `Trial +1:00` in
  each slot (no recorded-chart frame). The trial chart at most 15 ms in the engine is line 1 of the instrument lines in `npm run bench:host` (`BT6 trial
  chart`, judged), where the engine's time is read alone, which the page cannot do apart from the round trip.

## 9. Differences from T1-06 (deltas)

- R1. Entry: ⌘K `Birth-time sensitivity` is an Overview view command (listed while the Overview shows); the intake
  `Expand` is drawn by the Sensitivity strip, the sheet passing its `onExpand` (views/BirthForm.tsx); the header's Time
  chip is a button (shell/ChartHeader.tsx, AppShell `openSandhi`), offered while the chart has a ladder (§2).
- R2. The legend line stays under the slots: the Inspector's section hook renders sections below its focus body, not
  into its Chart key, so the legend cannot move there. The inspector section `Trial time` (the readout, Pin, `Back to
  t₀` and the Pins list) is registered (§2a).
- R3. The card's × closes the Sandhi state (T1-06 has only `Esc`).
- R4. `∓` is written out (§5).
- R5. BT1, BT2 and BT5 as §3 gives them. Where T1-06 has a row past BT1's cap say `more than 64 flips in ±2 h`, the
  ladder says `more than 64 changes within ±120 min` in the lane past the listing (its shorter rung `more than 64
  changes`, §7 Caps), in the row's spoken line and in those stretches' titles: the window in the one duration spelling (W11, R14) and `changes`,
  the chart cap's own word (`more than 16 changes within ±60 min`). A capped Varga Lagnas cell's name and title say the
  row's words (`D60 Ṣaṣṭyaṃśa Lagna: more than 16 changes within ±15 min`, model `barCellName`, `capWords`), where the
  cell once said `more than 16 flips` beside the row's `changes`.
- R6. (Withdrawn: the unknown-time day ladder draws T1-06's four groups, its pāda row and DAY group from IC's
  `moonPadas` and `varas`, §7.)
- R7. (Withdrawn: the bracket row is pinned as the footer, as T1-06 and SCOPE C14 say, §6; the cue names only rows.)
- R8. T-EQ's ±1 ms either side of a flip, which no key reaches, is read against the engine's charts at F ∓ 1 ms and
  the stretches drawn on either side of the probe at F (§8), not by moving the probe there.
- R9. T-TRAD's companion is the three slot charts as the Sandhi state draws them (D1, D9 and slot 3 at the trial
  time); the Overview's own slots (D1, Candra lagna, the user's slot) are not the companion of this state, so no
  pre-port record of them is compared.
- R10. The slots' cross-fade is not drawn (§6a).
- R11. Card sizes (§2): the body is the stack's own height at the base pitch where the slots can yield it (235 with
  four Lagna rows, 217 with three: T1-06's stack and the 5 px kept for the probe's cap, R37). T1-06's 940 × 342 at 1280 × 900 (body 266) would take the slot charts to 207,
  under the 216 floor (size class S) of T1-06's own unknown-time rule; the app's 1280 slots are 270 wide where the
  prototype's were narrower, so the card is 940 × 311 there and the pitch stays 18.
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
  intake's sentence opens with the same note up to its colon, `Lagna stability windows are not computed this close to
  the pole.`, and its caution ends with the note's second half, `this close to the pole the Lagna can move backwards
  or jump` (model/intakeView.ts `sensitivitySentence`; `test/ui/intakeView.test.ts` reads both against the engine's
  `sensitivityWarningsOf`; e2e `new-chart`'s Tromsø sentence). It said `The Lagna is not tested this close to the
  pole.` until this pass.
- R18. The Daśā chip's `at +U` part is left out, or replaced by the seed's change, where the rate does not hold over ±U
  (§5); T1-06 writes it for every chart.
- R19. Off t₀ a row selected in the ladder selects no sign in its slot or the inspector (§6), until the inspector reads
  the trial chart (S1's request, §10).
- R20. The other clocks' tags and edge chips stand in a clocks row of their own under the bracket row (§4), drawn only
  on a chart that offers other clocks; T1-06 names no row for them, and the axis row, the key line and the bracket row
  have no room at the plot's ends, where the edge chips go.
- R21. The trial note's last rung is `Trial +4:12`; T1-06's `the offset alone` would drop the word that says the
  slots draw another time.
- R22. The rule line draws T1-06's four tags in its order. Its `[U ±15 min]` says where U comes from too, `[U recorded
  ±15 min]` (`[U assumed ±5 min, from Settings]`, W9); its `[basis: chart]` is the Moon rows' basis, drawn as it is,
  a convention tag titled with which Moon it is (the chart's own, under the chart's ayanāṃśa, as the Lagna rows are,
  never the calendar basis); and its `[Hindu sunrise]` is the chart's own definition, `[sunrise: Hindu geometric]`.
  Each Moon row also says its basis with its name and in its stretches' titles (`Moon rāśi, ±30 min (basis: chart):
  …`), as the vāra says its sunrise: T1-06's MOON rows, `each with its basis tag`. Until S12 review 2 of wave 3 this
  delta read `[U ±15 min]` and `[basis: chart]` as one tag and drew the Moon's basis nowhere; in T1-06 and the
  prototype (`06-sandhi-ladder.js`, `BASIS`) `basis: chart` is the Moon rows' basis, not a part of U. The kit's rule
  line (instruments/ui/RuleLine.tsx, kit/rule.ts `ruleLadder`) gives way in SCOPE C72's order, the citation outranking
  the tags and the checks: the checks fold behind the first (the first failed check stands in front, a failure never
  folded away; else the first, `segments tile ±30 min`, and the rest one count, `· 3 more ✓`, their words in its
  title), then become their count (`4 checks ✓`); the tags take their short forms (the ladder's tags have none, so
  this rung is left out), then move to the title of the line's words one at a time from the last (`…; tags: sunrise:
  Hindu geometric`, then `…; tags: Lahiri; sunrise: Hindu geometric`, and so on); then the source goes to that title,
  then `what` takes its short form (`Values hold on [start, end)`), then `Rule` alone. Run S12-w3-b2fix-r1 (the four
  tags): at 1440 × 900 the line draws `Rule · Values hold on [start, end) · a clock time names the second a change
  falls in, an offset truncates toward t₀ · astro-core section 1.4`, the tags `U recorded ±15 min`, `basis: chart` and
  `Lahiri`, and `4 checks ✓`, with `sunrise: Hindu geometric` in the title; at 1280 × 900 the same words, the tags `U
  recorded ±15 min` and `basis: chart`, with `Lahiri` and `sunrise: Hindu geometric` in the title (shots
  `327-sandhi-card-1440-parchment-light.png`, `333-sandhi-card-1280-parchment-light.png`); the `basis: chart` tag
  is titled `The Moon rows are on the chart’s basis: the chart’s own Moon under the chart’s ayanāṃśa, Lahiri, as the
  Lagna rows are, never the calendar ayanāṃśa of Settings`. With three tags (run S12-green-w3-r1) the 1440 line drew
  all three and the 1280 line none. Before C72 the source went to the title first, and the 1280 line drew `Rule ·
  Values hold on [start, end)`, the three tags and `segments tile ±30 min ✓ · 3 more ✓`. Under Devanagari
  numerals the count is in the display's numerals (`३ more`, RuleLine.tsx, SCOPE C23), and the source, a citation,
  keeps its Latin digits (`astro-core section 1.4`).

- R23. The probe and every other stroke break clear of a text's box grown 1.5 px, not T1-06's mask of the text's
  glyphs: the kit's audit (IK) counts any stroke through a text's box as a crossing, so a glyph mask would read as one.
  Where a lane label stands across the probe, the stem breaks for that lane's label box; the head, the axis row and
  the other lanes place it.
- R24. A row's spoken line says `from 04:25:50 until 04:40:14` where T1-06 writes `from … to …`: `until` says the end
  is open (`[from, to)`), the instant where the next value begins.
- R25. The slots' `Trial +4:12` stands in each slot heading (r1), not before the caption on r2: ChartView has no
  caption lead yet (U2's `captionLead`, §10).
- R26. The Flip stepper's `[` `]` keys are in its buttons' titles, not drawn as keycaps: the title row has no room
  for them at 1280 (§5).
- R27. BT1 is asked also at W ≤ U where the chart list of a row the ladder can show is null (more than 16 changes
  within ±U): BT1's cap is 64, so it lists the row over the narrower window. INSTRUMENTS-PORT §6.4 times BT5 alone
  after a narrowing to W ≤ U; on such a chart BT1 is timed there too (its 215 ms).
- R28. The probe's and the pins' clock readings come from the engine's readings either side of them (BT5's ticks, the
  listed changes and edges, §3), and `wallAt` is asked at the probe only between two readings that show a clock change.
  IR-BT §4.2 names BT5 at the trial offset for the readout: a request per probe stop would put `computing` in the
  slider's value text at each step of a scrub, where the readings either side already give the clock.
- R29. While BT1 is in flight the whole lane is held, not only its stretches beyond ±U (§3): INSTRUMENTS-PORT §6.4
  reads `not listed` beyond ±U until BT1 ships, but once it ships a stretch that crosses ±U is BT1's to draw, and
  drawing its ±U part first would move it when BT1 lands (R-R).
- R30. A bracket span under 16 px is one tick at its centre (§4); T1-06 draws its two ends always, which at ±30, ±60 and
  ±120 min with the sixteen closed into a glyph (`H`, `⊢⊣`).
- R31. With other clocks the footer holds their row too (§6): T1-06 pins the bracket row, and the clocks' row (R20)
  hangs from it (their lines run down through the bracket row into it).
- R32. Slot 3's note is `nearest flip · −0:17` (§2), not the prototype's `nearest flip of 16 · −0:17`: D1 and D9 are not
  candidates for slot 3, so `of 16` is false wherever one of them flips nearer t₀.
- R33. (Withdrawn: under the Devanagari labels every varga part is Devanagari, by S9's `partName` in
  model/vargaNames.ts, SCOPE C37, §3; the ladder's own copy, Latin IAST in every varga but D60, is gone.)
- R34. A vāra stretch, or the vāra row, with no vāra (a span in no Vedic day, §3; the polar row, §7) says the engine's
  clause, `no sunrise at this place`, as the Pañcāṅga's Vāra row and the prep brief say it (planetFacts
  `polarEventText`), its `SUNRISE_POLAR` note's sentence in the title where the engine gives one for the chart, and
  `no vāra` as its narrow rung, where T1-06 States writes `no sunrise this day at this place: no vāra`. W4 puts the
  polar text with the engine and W17 asks one wording of one fact; T1-06's sentence was a fixed renderer copy beside
  the Pañcāṅga's (S12 review 1, shot 352 against 307). A request to the plan's owner to amend T1-06 States (§10).
- R35. The inspector's section with the probe's readout, Pin, `Back to t₀` and the Pins list is titled `Trial time`
  (§2a), where R17 puts them in the inspector's birth-time hero: the Inspector's own `Birth time` section (S1: the U
  note and the sixteen Lagnas' stability) stands above it with no focus, and two sections titled `Birth time` held
  different things (S12 review 2). Folding the readout into S1's section while the state is open is S1's to offer; the
  ladder's section then goes (§10).
- R36. Slot 3's heading gives up its varga's name, its Devanagari first and then its IAST name, before its rule
  (§2): the prototype gives up the Devanagari only (`fitSl3`), in a heading as wide as the slot's card; the app's is
  the chart square's width (U2's `.chart-h`, §10), where a trial at 1440 left no room for the rule beside `D45
  Akṣavedāṃśa` and `Trial −7:50`. The key stays, and the name stays in the slot's chart name and hidden heading.
- R37. T-A11Y asks `a visible focus ring at every Tab stop`. Ruled (SCOPE C93): the probe always has a focus ring.
  Its target's ring is the cap over the head, centred on the stem (§4, `probeRing`), which stands at every position:
  the body keeps 5 px of paper between the key line and the axis row for it (`CAP_ROOM`, 5 px more than T1-06's
  stack). A ring round the whole 24 px target once ran through the lane labels either side, a cap masked round a text
  stood as stray pieces of the accent (S12 review 2), and the ring round the head and stem drawn where a text stood in
  the cap left the probe with no ring at 146 positions, a lone rail beside the knocked-out stem and an open corner
  (S12 review 1 of wave 4): the room under the key line replaces both forms. T-A11Y is unchanged.
## 10. Requests

- INT, `src/renderer/src/shell/ChartHeader.tsx`: the `Time ±15m` chip a button that opens the Sandhi state
  (`setOpen(tab, 'sandhi', true)` and the Overview), and a chart-scope ⌘K `Birth-time sensitivity` available from every
  view. Landed (ChartHeader `onSandhi`, AppShell `openSandhi`; shell.mjs opens the state from it, and `sandhi.mjs`
  times its cold switch from the Vargas view and checks the focus back on the chip at the close, §2, §8).
- The Overview's owner, `src/renderer/src/views/Overview.tsx` (the Sandhi state's slot-edge layout effect, its
  `new ResizeObserver(fit)`): commit the refit in the frame of the resize, `new ResizeObserver(() => flushSync(fit))`,
  as the slots' heading notes do (§2). Its first fit runs before the slots' heading notes settle; their observers then
  change the card's row in the same frame, and the refit that follows committed after the paint. On Expand at
  1366 × 768 the slots' edge went 220, then 219, so the card painted one frame 196 px tall (its body 120 px) before 197
  (121 px). The card's own reads (§4) are committed before the paint. With both, a built renderer patched to them reads
  no frame unlike the settled card at 1366 × 768 and at 1440 × 900 in 3 runs of 3 (the e2e's `expandFrames` and its
  check); with the card's reads alone, one frame at 1366 × 768 (e2e run H5-fix2-r1, §8 Collapsed). At 1280 × 800 the
  same cause moves the card most: one frame at viewBox `0 0 897 238` in a card 231 px tall at y 486 (its body 155 px),
  against the settled `0 0 897 240` in a card 215 px tall at y 502 (its body 139 px), 16 px off for that frame; the
  patched renderer paints none there (fix pass 2's probe, 2 runs of 2 each). Open (detail-QA round 1, overview-19).
- S7, `src/renderer/src/views/BirthForm.tsx` `SensitivityPanel`: pass `onExpand` to `<SensitivityStrip>`. Landed
  (BirthForm `toSandhi`, `create(true)`; INT's `onDone` callback with the tab the chart opened in); `sandhi.mjs` opens
  the state from it at 1440 and 1280 (§8).
- S1, `src/renderer/src/components/Inspector.tsx` `RasiFocus`: while the tab's bus holds a trial and the selection
  comes from a Sandhi slot (`ov-D1`, `ov-D9`, `ov-<varga>`), read the trial chart the slot draws (its Lagna, its bhāva
  numbers and occupants), not the recorded chart. (The birth-time hero, the readout with Pin and `Back to t₀`, is the
  ladder's own section now, §2a.)
- S1 / INT, `src/renderer/src/components/Inspector.tsx` `InstrumentSections`: a section whose `applies` reads the tab's
  bus (the Sandhi state's `open.sandhi`) comes and goes with the bus only where the Inspector renders again; it is to
  read `inspectorSections` under a subscription to the tab's bus (kit/bus `useTabBus`), so the `Trial time` section
  shows at the state's opening and goes at its close whatever else renders. In the e2e it does both (run
  S12-BT-b2rev3-r1: the section read at +1:00 after ⌘K opened the state, and `the inspector draws no Trial time
  section once it is closed` after the third Esc), through renders of the Inspector that something else causes; no
  test holds that every opener and close causes one.
- S2, the keymap's `instrument` scope: the ladder's keys (§6) for the shortcuts sheet. Landed (`shell/keymap.ts`, the
  `Sandhi Ladder` group, `sandhi.*`); the 2A-4 layers add no key.
- U2, `src/renderer/src/components/ChartView.tsx` and `styles/chart.css` `.chart-h`: a heading row (r1) as wide as
  the slot's card where the host asks, as the prototype's `.slot-h` is, rather than the chart square's width: in a
  trial at 1440 the D45 slot's name and `Trial −7:50` fill the square's width and slot 3's note (§2) is left out
  (e2e `in the trial at 1440 slot 3's heading …`).
- U2, `src/renderer/src/components/ChartView.tsx`: a `captionLead` prop (a node before the caption) so a slot can mark
  `Trial +4:12` on its caption line, as T1-06 draws it, instead of its heading row.
- IC: `unknownTime.moonPadas` and the vāra's day ranges, for the day ladder's pāda row and DAY group. Landed
  (`moonPadas`, `varas`); the day ladder draws both (§7).
- The plan's owner, `docs/plan/INSTRUMENTS.md` T1-06 and `docs/plan/INSTRUMENTS-PORT.md` §6.4: the words the page
  ships where the plan's differ (§9), three places: R34, the polar vāra's words to the engine's clause, `no sunrise at
  this place`, as the Pañcāṅga writes it (W4, W17), for `no sunrise this day at this place: no vāra` (INSTRUMENTS.md
  T1-06 States); R17, the polar LAGNA row's words to the engine's own (`SENSITIVITY_LAGNA_POLAR`: `Lagna stability
  windows are not computed this close to the pole: the Lagna can move backwards or jump`), for `Lagna flips are not
  listed beyond the polar limit: …` (INSTRUMENTS.md T1-06 States; INSTRUMENTS-PORT §6.4 States); R5, a capped row's
  words to `more than 64 changes within ±120 min` (and `more than 16 changes within ±15 min` for the chart's cap), for
  `more than 64 flips in ±2 h` (INSTRUMENTS.md T1-06 Caps; INSTRUMENTS-PORT §6.4 Unit tests and States, and its line
  `the rows reading not listed … more than 64 flips`). And R22: T1-06's tags line (`[U ±15 min] [basis: chart]
  [Lahiri] [Hindu sunrise]`) as the page draws them, `[U recorded ±15 min] [basis: chart] [Lahiri] [sunrise: Hindu
  geometric]`, the MOON rows' basis said in each row's words as the page says it; and R37, T-A11Y's `visible focus
  ring` as the lead rules it for the probe (INSTRUMENTS.md §2 T-A11Y and T1-06).
  Landed (the plan as it stands on 2026-12-15): R34, R17 and R5 (INSTRUMENTS.md T1-06 States, `no sunrise at this
  place` and `Lagna stability windows are not computed this close to the pole: the Lagna can move backwards or jump`;
  Caps, `more than 64 changes within ±120 min`; INSTRUMENTS-PORT §6.4 Unit tests and States, the same words), and
  R22's `[U recorded ±15 min]` (INSTRUMENTS.md T1-06 Rule line). R37 needs no change: SCOPE C93 leaves T-A11Y as it is
  (§9 R37). Still asked: R22's last tag, `[sunrise: Hindu geometric]` for `[Hindu sunrise]` (INSTRUMENTS.md T1-06
  Rule line).
- U2, `src/renderer/src/components/ChartView.tsx`: a cross-fade (`--dur-fast`, kit/motion.ts `crossFade` or CSS) of a
  chart whose drawn facts change, so the Sandhi slots cross-fade as T1-06 asks.
- U2, `src/renderer/src/components/ChartView.tsx`. Landed: the e2e's `unknown time: no noon value …` and both
  state-coverage modes' `no single noon value …` pass (S12-BT-b2rev3-r3 and r4). The request as it stood: with the
  birth time unknown, the houses' `aria-label`s (`polygon.cell-hit`) and the chart's spoken list
  (`ol.visually-hidden > li`) name a moving graha, and the Lagna, by its noon degree. They are to name a graha's day range (`chart.unknownTime.arcs`, `Moon 16 degrees 28
  minutes to 28 degrees 23 minutes during the birth day`, T1-06 States), as the inspector's Moon line does (R-K,
  T-STATE), and the Candra lagna chart is to neither draw nor speak the As (its house, degree or words: the Lagna is
  undetermined all day). Seen in the Candra lagna slot of the unknown-time Sandhi state on the Chennai chart of 23 Aug
  1987, time unknown (e2e `unknown time: no noon value …` and the state coverage's `no single noon value …`,
  S12-lane-rev2-r1): `Mo 22 degrees 25 minutes, Su 5 degrees 55 minutes, Ma 6 degrees 35 minutes, Me 9 degrees 0
  minutes, Ve 5 degrees 55 minutes, Ra 10 degrees 24 minutes, Ke 10 degrees 24 minutes, As 2 degrees 44 minutes`.
- S1 (S17 from 2A-3), `src/renderer/src/components/PlanetTable.tsx`. Landed: the table prints the engine's day arc
  and `undetermined` with the Varies mark, and the e2e names neither `span.lon` nor `td.r.mot` (S12 review 2). The
  request as it stood: with the birth time
  unknown, the Longitude cell (`span.lon`) prints each moving graha's noon degree (greyed with the varies mark, its
  day range only in the title), the Lagna row's Longitude prints the noon Lagna (`As 2°44′24″`, `212°44′24″`, greyed),
  and the Motion cell (`td.r.mot.vy`) its noon motion. They are to print a graha's day range (`unknownTime.arcs`, the
  shared SVG arrow between its ends, `to` in the spoken words), the Lagna row's Longitude `undetermined` with the
  shared Varies mark and no longitude (R-U: the engine gives no day range of the Lagna), and, for Motion, `undetermined`
  with the Varies mark until the engine gives a day range of the motion (R-K, R-U), for each graha whose motion the
  day changes: the mean nodes' motion holds all day and stays printed as known (SCOPE C15, one rule in
  `planetFacts.cellVaries`; the table prints Rāhu's and Ketu's plain now, `motionHolds`, and the kit's noon scan
  leaves them out, §7). Seen on the same chart: `span.lon` `As 2°44′24″`, `As 212°44′24″`, `Su 5°55′38″ … Ke
  160°24′19″`; `td.r.mot.vy` `Mo +11°54′51″ …`.
- S1 / INT, `src/renderer/src/shell/Inspector.tsx` and `components/Inspector.tsx`: with the birth time unknown, the
  Birth section names a Lagna lord from the working moment's Lagna and gives noon degrees (`Ma in 10 Le 6°35′`, spoken
  `6 degrees 35 minutes`; a span with the Moon's `22°25′`); the Lagna lord is undetermined (the Lagna is) and is to read
  `undetermined` with the Varies mark, and the Moon its day range, as the section's Moon line does (`Cn 16°28′ → Cn
  28°23′ over the birth day`). Landed: the Birth section gives the Lagna its sign alone and its lord's position as the
  day's range (`बु in 9 कुं 14°34′ → कुं 14°13′`), and the noon scan finds nothing in the inspector (S12-lane-rev3-r2).
- S1 / INT, `src/renderer/src/components/Inspector.tsx`, the graha hero's subline (`.hero .pos-sub[data-sub="sun"]`).
  Landed: the host Overview step's `unknown time at 1440, Ju focused …` and `… at 1280, Ju focused …` pass, one line
  each (S12-BT-b2rev3-r3 and r4). The request as it stood: with the birth time unknown its distance from the Sun is now the day's range (R-K), and at 1280 the line
  `156°20′–157°27′ from the Sun · orb 11°` wraps onto two lines and parts `orb` from its `11°` (Jupiter on the Chennai
  chart of 16 Mar 1980, time unknown; S12-lane-rev3-r1 `197-overview-unknown-time-hero-dial-1280-light.png`, the host
  Overview step's `unknown time at 1280, Ju focused …`, which asks one line at 1440 and 1280 as U3-q1 does). It is to
  stay on one line by a fit rung (the orb's words or `from the Sun` shortened, never cut) and never part a label from
  its figure.
- S7 and the owner of `test/e2e/steps/new-chart.mjs`: the intake's polar sentence in the engine's words (R17). Landed in
  one landing by S12 (`sensitivitySentence`, `test/ui/intakeView.test.ts`, and the two lines of `new-chart.mjs` that
  pin the words: the side panel's settle wait and the Tromsø sentence check), so no run sees the two disagree.
- U3, `docs/spec/redesign/U3.md`: the canvas's scroll hold (§6, Overview.tsx `data-bar-hold`) in the canvas rules.
- U2, `src/renderer/src/components/ChartView.tsx`: at the Sandhi state's slot floor (s = 216, size class S) the D9
  slot's caption line ends in an ellipsis, `Lagna Cp 10°36′ · lord Sa in 10 · Moo…` (Bombay, 10 Mar 1950 10:30 IST, at
  1440 × 900, S12-fix2-r2 `346-sandhi-other-clocks-overview-1440.png`, again in S12-lane-rev0-r1
  `289-sandhi-other-clocks-overview-1440.png`); the ellipsis hides the Moon's house, the one varga fact of the caption
  the card does not give. It is to fit by the card's width rather than the chart square's, or drop or shorten a whole
  item by a fit ladder (`· Moon in 10` to `· Mo 10`), never cut a word. The sandhi step's other-clocks check asserts
  every slot caption whole there and failed until this landed (run S12-BT-b2rev3-r1: `“Lagna Cp 10°36′·lord Sa in
  10·Moon in 11” cut`). Landed: the caption gives up the Lagna's degrees first, and the check passes (run
  S12-green-fix1-r2: `the slots' captions whole, none cut to an ellipsis`; shot `355-sandhi-other-clocks-overview-1440.png`
  draws `Lagna Cp · lord Sa in 10 · Moon in 11`). The check reports and measures the caption as drawn: the words its
  rung keeps in sight (the Lagna's degree, put out of sight by the rung, left out) and the rung it stands on, and the
  line from its first letter to its last fact against its box, as `CaptionLine` measures it (S12 review 1 of wave 4,
  item 24: it reported textContent, a degree no slot drew).
- IK, `src/renderer/src/instruments/ui/RuleLine.tsx`: T1-06's fit ladder (INSTRUMENTS §1.9). Landed: the short tags,
  the short `what` and the checks folded behind the first (`segments tile ±30 min ✓ · 3 more ✓`, the rest in its
  title), R22; and the fold's count (`3 more`, `4 checks`) in the display's numerals (SCOPE C23), the source a citation
  in Latin digits.
- IK, `src/renderer/src/instruments/kit/checks.ts` `withheldSentence`: the template `The table ${companionWhere} is the
  engine's output.` named every companion a table, and the Sandhi Ladder's are charts. Landed: it takes the host's
  whole closing sentence (`WithheldCompanion`), and the ladder passes its own (§7 T-FAIL).
- IK, `src/renderer/src/instruments/ui/MeasuredMount.tsx` `SceneSvg`: a role for the hit layer (`listbox`, with its
  name), so the day ladder's row targets can be `option`s as the time ladder's rows are (they are images named by
  their spoken lines meanwhile, §7).
- IK, `test/e2e/lib/instruments.mjs` `frameStrip`: its 100 % shot is taken at `--dur` after the action, which can be
  one 16 ms frame before the tween's last frame lands (its start is the commit after the click); it is to take that
  shot once the tween reports done, or assert that the 100 % shot equals the cold PNG.
- IK, `test/e2e/lib/instruments.mjs` `idle`: on a pixel mismatch, write both PNGs and the card's outerHTML next to the
  shots, as `frameStrip` now does (T-IDLE failed once in review run S12-rev1 with no mutation, frame or animation seen;
  it passed in S12-base, S12-fix4, S12-fix5 and S12-fix6).
- IK, `test/e2e/lib/instruments.mjs` `viewSwitch` (its landing check, `standsWhereItStood`): read a stroke broken
  clear of the texts (R23) by its line and ends, not by its pieces' box, since its pieces change as the words of a
  landing series are drawn over it (§8: t₀ and the probe's stem as BT5's tick labels land); and name each layout
  shift's source nodes. Landed (SCOPE C61; the kit's cache hook too, C59, §8).
- S9 and the owner of `src/renderer/src/model/vargaNames.ts` (ruled, SCOPE C37; §3, R33): a Devanagari spelling of
  every varga part, used under the Devanagari labels by the Vargas view's deity column, the Strata and the ladder
  alike (W17). Landed: `partName(varga, name, mode)`; the ladder imports it and has dropped its own, and
  `sandhi.test.ts` reads the Devanagari parts the lanes draw (§3).
- The owner of `test/e2e/lib/harness.mjs` `ASCII_NAMES`: the engine's ASCII spellings of the varga parts the app writes
  in IAST (model/vargaNames.ts `DEITY_IAST`: `Rakshasa`, `Manushya`, `Varuna`, `Vayu`, `Isana`, `Vishnu`, `Ganesa`,
  `Aswini Kumara`, `Durvasa`, `Sanatana`), so a surface that prints one raw is caught as `Rahu` is (the ladder printed
  them until this pass, and no audit saw it).
- IK, `test/e2e/lib/harness.mjs` (`electron.launch` args, next to the raster switch): `--force-color-profile=srgb`, so
  a shot's pixels are the page's sRGB colours whatever the display's profile. They were the display profile's, with
  the profile embedded: the accent `#0A64D8` (tokens.css) was stored as `#2c62d1` (runs S12-w5-v0-r2 and
  S12-w5-v1-r2, shots `352` and `353`), which a colour-managed reader showed as `#0b64d8`, and a profile change during
  a run would have shifted its later shots. Landed: `LAUNCH_SWITCHES` carries the switch into every launch, the
  harness checks the app's command line for it (`the page is drawn in sRGB`) and fails a shot that embeds an `iCCP`
  chunk; the hexes §4 and §8 quote are re-read from forced-sRGB runs (detail-QA round 1, fix pass 2).
- S18, `src/renderer/src/instruments/river/spoken.ts` and `BhavaRiver.tsx`: import `leftOutText` from the kit
  (kit/leftOut.ts, SCOPE C64), not from sandhi/model.ts. Landed: both import it from the kit, and sandhi/model.ts's
  re-export, which nothing then imported, is gone (S12 review 1 of wave 4).
- IK, `src/renderer/src/instruments/kit/cache.ts` `prepareView` and `test/e2e/lib/instruments.mjs` `viewSwitch`
  (SCOPE C59, C81): the Sandhi state is the tab's `open.sandhi` with its trial offset (`trialOffsetMs`), and every path
  that opens it shows the Overview. Landed: `freshTab`'s `section` and `prepare`'s `open` keys, with which the number
  key's runs are first mounts at t₀ (§8), and `prepare`'s trial offset (kit/cache `prepareView`'s fourth argument,
  kit/bus `setTrialOffset`), with which the press of `1` mounts the Overview with the probe at +1:00 (§8). Landed too
  (IKe): `viewSwitch`'s `trialOffsetMs`, passed to its `prepare` call; the cold switch off t₀ gives `trialOffsetMs:
  MIN` and no longer calls `window.__verify.prepare` itself.
- S7 (`src/renderer/src/views/BirthForm.tsx` `save`), the shell (`src/renderer/src/shell/AppShell.tsx` `onComputed`)
  and IK (`src/renderer/src/instruments/kit/cache.ts`), SCOPE C60: the chart's computation and save are a named slow
  request of the Expand switch (§8). The chart's tab is to open on its Overview in the Sandhi state at the press, the
  state held at its final size and pending (`data-pending="the chart"`, its spoken words `the chart: computing`) until
  the chart is computed and saved, then drawn; and the compute and save are to be a view request the kit records and
  can hold, labelled `the chart`: run through `ENGINE_CACHE.request` under a key `window.__verify.cache.hold('the
  chart')` holds, or recorded with `recordViewRequest('the chart', at)` and held by that label, so the kit's landing
  (timed from the first view request after the press) and its held runs can measure it.
  Ruled (SCOPE C106, option A): the press resolves the time first; with no dialog the pending tab opens at once and
  C60's 150 ms runs from the press; with a dialog (an offset to choose, an Indian historical clock, an identity change)
  the tab opens on its answer and the 150 ms runs from the answer; a cancel opens no tab. Ruled (SCOPE C129, option
  (a)): the shell opens the pending tab at the press, or at the dialog's answer, and records it as `the chart`; S12's
  card goes from `chart: null` to the computed state as one element, with the Overview's slot heights reserved; the
  eight checks stay as written. The shell's half landed (AppShell `onOpen`: the opening tab, workspace `OpeningTab`
  with the intake's `preview`, the compute and save through `ENGINE_CACHE.request` under `<tab id>|the chart`, label
  `CHART_REQUEST`). S12's half landed (§2, the opening tab): `Overview` takes `chart: ChartResult | null` and
  `preview`, and with `chart` null, the Sandhi state open on the tab's bus and a preview with its sensitivity, draws
  the pending state from the preview (`OverviewCanvas` with `pending`, SandhiLadder `pending`); else an empty, busy
  canvas. The shell's last half landed in the land pass (`src/renderer/src/shell/TabContent.tsx`,
  `src/renderer/src/shell/AppShell.tsx` `TabPane`): TabPane passes `'preview' in t ? t.preview : null` to TabContent,
  which renders the overview section's `Section` and `ErrorBoundary` while `chart` is null too, as
  `<Overview chart={null} preview={preview} />` at the place of the landed `<View chart={chart} />`, so React keeps the
  Overview and the card's element at the landing; every other section renders only with the chart. The boundary's
  `resetKey` reads `opening` while `chart` is null, and the landing's new key only clears an error. Until then
  TabContent rendered no `Section` while `chart` was null, the card mounted only with the landed chart, and the eight
  checks failed (§8; runs S12-w6-fz-r1, S12-w6-v0-r2 and S12-w6-v1-r2). The kit's prune keeps an opening tab's
  `<id>|the chart` entry and its bus record (`open.sandhi`) while it is open: InstrumentStatus passes every open tab
  (workspace `tabOrder`), opening tabs included, to `useInstrumentTabs` (test/ui/opening-prune.test.ts); it passed
  the chart tabs alone, so a chart tab opened or closed meanwhile landed the tab at once, whatever the hold, on the
  plain Overview (the freeze pass's probe shell-w6-v1-r2-probe).
- S1, `src/renderer/src/components/Inspector.tsx` `SensitivitySection` (optional; §2a, R35): while the tab's Sandhi
  state is open, its `Birth time` section may take the ladder's readout, Pin, `Back to t₀` and Pins list (R17's one
  birth-time hero); the ladder's `Trial time` section then goes.
- S1, `src/renderer/src/components/Inspector.tsx` `RasiFocus` (and ChartView's synced wash): in the Sandhi state the
  linked charts are the slots (`sandhiSlots`: D1, D9, slot 3), not `display.ui.overviewSlot2` and the Candra lagna.
- astro-core §4.5's owner: offer a historical clock only within its documented period (war time 1942-09-01 to
  1945-10-15; Calcutta and Bombay time where and while they were kept); the ladder draws what the engine offers.
  Landed (SCOPE C87, C123; src/shared/constants/time.ts, the engine's resolve): a Bombay birth of 10 Mar 1950 is
  offered its mean time and Bombay time, no Madras time (C123: readings in 1870-1905 only), no war time and no
  Calcutta time; a Madras birth of that day its mean time alone; on 10 Mar 1900, entered on UTC+05:30, Madras time
  besides (§4; the unit tests `other clocks: …`, the e2e's Bombay step).
- IK, `test/e2e/lib/instruments.mjs` `frameStrip`: the check `the last frame's pixels are the cold render's` fails
  now and then on the Sandhi strips while the DOM check beside it passes (S12-fix2 r1, r3, r4, r5 and diag1 failed
  one of the two strips; r2, diag3 and diag4 passed both). The DOM check serialises `svg.inst-svg` alone, but the
  card body also draws HTML (the Sandhi bar's chips and the row keys), so the two checks do not cover the same
  drawing. On a pixel mismatch it is to write both PNGs (and the body's `outerHTML` at each) next to the strip's
  shots, so the difference can be seen; and its DOM check is to serialise the whole `.inst-b`. S12's own captures of
  the body taken just after the last frame and again a second after the cold render were byte-identical in the run
  that failed (diag1), so the cause is not yet known.
- IK, `test/e2e/lib/instruments.mjs` `focusSweep` (its `ring through … texts` reading, IN-karaka §12): where the ring
  element carries an SVG `mask` (`mask="url(#id)"`, a `<mask>` in `userSpaceOnUse`), keep only the points of the
  ring's line that lie inside the mask's drawn `rect`s, mapped by the element's `getScreenCTM()`. Landed: the sweep
  reads the points inside the mask's region and one of its rects, and a mask with no rect draws no ring (`no ring (its
  mask draws none of it)`). The probe's ring is ruled (SCOPE C93, R37): always drawn, the cap over the head (§4), so
  no declared focus form is asked any more.
- The shell, `src/renderer/src/shell/ChartHeader.tsx` `useRowFit` (and `shell/TimeBar.tsx`'s fit of `.tb-ribbon`):
  set the row's fit before the paint, not one ResizeObserver round after another, so a view switch or a new chart
  never moves the header after its first paint. The kit's landing check names them in run S12-green-w3-r1: the number
  key at 1280 × 900, `div.id-chips 778,54 502×24 → 683,54 581×24` and the profile chip's `span.pop-anchor 9×24 →
  83×24` (in each run the check lists, cold and busy; it lists its first four findings); Expand at 1280 × 900,
  `div.id-chips 813,54 467×24 → 786,54 478×24` (runs 2, 5, 6 and 7 cold, 3 to 6 busy, the first four listed);
  Expand at 1440 × 900 with host B busy, `div.tb-ribbon 337,829 467×47 → 491,829 455×47` (run 8 alone). No mark of
  the card is named in these runs. Run S12-w3-b2rev2-r1 names the same: the number key at 1280 × 900, `button.hchip.acc
  882,54 → 808,54`, `span.hchip.ayan 1105,54 → 1031,54`, `span.hchip.inst-trial 1002,54 → 928,54` and `span.pop-anchor
  1271,54 9×24 → 1197,54 83×24` (the profile chip growing to its width pushes every chip 74 px left); Expand at 1280 ×
  900, `div.id-chips 813,54 467×24 → 786,54 478×24`; Expand at 1440 × 900 busy, the time bar's `div.tb-ribbon` and
  `div.tb-events`. In S12 review 2 of wave 3's run (S12-w3-b2rev2-r2) the number key and the chip moved nothing, the
  number key's runs now first mounts on a new tab; Expand moved `div.id-chips` at 1280 × 900 (cold runs 4, 7, 11 and
  13, busy 2 and 3), and with host B busy the time bar's `div.tb-ribbon` (1280 × 900 run 3, `241,829 → 352,829`;
  1440 × 900 run 18) and the profile chip's `span.pop-anchor 77×24 → 151×24` (1280 × 900 run 3, pushing
  `button.hchip.acc` and `span.hchip.ayan` 74 px left). The header's chips and popover anchors are to hold their landed widths from the first paint (a
  placeholder of that width, or the fit in layout), and the time bar's ribbon its geometry whatever series land late.
  Not seen since: runs S12-w4-f1-r3, S12-w4-b2rev0-r2 and S12-w4-b2rev1-r2 name no header or ribbon move (§11).
- IK, `src/renderer/src/styles/instruments.css` (the card head; SCOPE C58), landed: the title and the note each take
  the host title's strut, so their runs stand on one baseline. Run S12-w4-r1 at 2x, shots
  `329-sandhi-card-1280-parchment-dark.png` and `333-…-light.png`: the flat foot of the title's `L` and of the note's
  `f` both end on device row 57 (run S12-w3-b2rev2-r1 had the `f` on 58 to 59).
- IK, `src/renderer/src/instruments/ui/InstrumentStatus.tsx` (`registerChartHook`, read by
  `window.__verify.activeChart` and `stateHolds`): return the active chart's instant and place too (`jdUt`, `place:
  { lat, lon }`), not only `unknownTime` and `polar`, so `stateCoverage`'s `the state holds` can check that the second
  chart is the one shown. Run S12-w4-f1-r2 fails it in both modes: `the active tab's chart read with no instant or
  place (window.__verify.activeChart gives jdUt undefined, place null)`, the second chart Delhi 2000 at JD
  2451545.00000411 UT (S12 review 1 of wave 4, items 3, 9 and 19). Landed: run S12-w4-b2rev1-r2 passes it in both
  modes (§8 T-STATE).
- IK, `test/e2e/lib/instruments.mjs` `stateCoverage` (line 1952, and its header comment at line 35): the per-state
  line says `held to T-EQ` whatever the state's check ran; it is to say so only where the lane's `eq` ran for that
  state (S12 review 1 of wave 4, item 5). Sandhi's `stateTeq` runs in every state now (§8 T-STATE), so its lines are
  true; another lane's without an `eq` are not.
- The owner of `src/renderer/src/model/labels.ts` (`VARGA_IAST`, line 370): the D3 name's two scripts are two
  spellings, `Drekkāṇa` with `द्रेष्काण` (which reads Dreṣkāṇa; Drekkāṇa is `द्रेक्काण`). A label pair is one word in two
  scripts (ruling 14; C37: IAST and Devanagari convert without loss). Both forms occur in the śāstra; the app's IAST
  form elsewhere is Drekkāṇa (the inspector's `22nd drekkāṇa`). Make the pair agree, and add a round-trip unit test as
  C37's. Slot 3's title shows it whenever D3 is t₀'s nearest flip (S12 review 2 of wave 4). Ruled (SCOPE C116):
  `Drekkāṇa` with `द्रेक्काण`, the shell's change. Done: labels.ts:370 reads `{ iast: 'Drekkāṇa', deva: 'द्रेक्काण' }`,
  and test/ui/labels.test.ts holds the round-trip test (`each name is one word in two scripts (SCOPE C116)`: every
  name's Devanagari reads back letter by letter to its IAST).
- IKe, `test/e2e/lib/instruments.mjs` `switchRun` (the `no registry entry … 5 s after the press` return): a held run
  whose instrument never mounts returns before any hold is let go, and `viewSwitch` lets its holds go only in its
  `finally`. On the Expand switch a held run of `the chart` whose tab draws no card (TabContent before the shell's
  change, §8) therefore leaves the chart held for every later run of that switch, which then fails as not cold and is
  never timed (runs S12-w6-v1-r1 and S12-w6-v1-r2: 9 of their 11 Expand failures each). With `release` set, the
  return is to call `window.__verify?.cache?.hold(null)` first. Landed in the land pass: with `release` set, that
  return lets every hold go first.

## 11. Open plan items (S12 does not close while these stand)

- The SHIFT strips' pixel check (§6a, `sandhi.motion.mjs`) fails now and then while their DOM check passes; the cause
  is not known (§10, IK `frameStrip`). It is not weakened (SCOPE C25: zero tolerance; a capture counts only once two
  consecutive captures are byte-identical, and a failure names the card's subpixel origin, the device pixel ratio and
  any composited layer, as the kit's `frameStrip` now writes them); S12 looks again with those diagnostics and the
  PNGs the kit writes. The tween draws its own frame at p = 1 and commits a frame later (SCOPE C24); the motion step's
  waits (`--dur-shift` and 64 ms) count that frame.
  The kit's newer check of the frame at p = 1 against the cold render failed in S12 BT run 2 (`22657 pixels differ …
  over text.sl-v`): that frame still hid the plot's texts, so the commit brought them back in one jump. The frame at
  p = 1 now draws the committed scene with its texts (§6a), and run 3 passed (`the frame at p = 1's pixels are the
  cold render's`).
  The motion step's other failure (review run S12-rev1-r3: the intake stayed on `Creating…` and `newChart` timed out
  after 20 s) came after `page.clock.install()` and a reload: the reload restored a tab set naming a chart an earlier
  step had closed, and under that load the engine's work kept the sheet waiting. The step now makes its chart on the
  real clock and installs the fake one after, with no reload (as the Kakṣyā and Kāraka motion steps do; kit/motion
  reads the page's clock at each call).
- The cold view switch from Expand (§8, SCOPE C60, C106, C129, C135): timed as the number key, each press making a
  chart; the chart's computation and save are the named slow request `the chart`. The shell's TabContent change and
  IKe's release of a held run's holds landed in the land pass (§10), and the runs draw the opening tab (runs G1-w7-r1
  and G1-w7-r2, §8): the new-chart step's held Expand shows the one area held for `the chart` over the card's drawing,
  the slots and the card do not move at the landing, and a held tab lands after the release. The switch still fails in
  two runs of each set, most often early in the set (runs G1-w7-r1, G1-w7-r2, G1-w7-v0-r1, G1-w7-v0-r2, G1-w8-f1-r1,
  G1-w8-f1-r2 and G1-w7-f2-r1; in G1-w7-f2-r1 runs 4 and 11 at 1440 × 900 cold, 1 and 4 busy, 2 and 3 at 1280 × 900
  cold, 1 and 6 busy, `the chart` pending at the paint in 16, 11, 3 and 15 of 20 cold runs): there the chart
  landed before the kit read the opening card's paint, so the paint was the landed card's, with BT1 and BT5 pending
  and not named under C135, whose premise (§8) does not hold in those runs. The frame of delay at the card is the
  card's own (SandhiLadder `useBox`: the body's box comes with its observer's first report, a frame after the mount),
  not the kit's MeasuredMount, which runs no observer here (SandhiLadder passes it a fixed width and height). Ruled
  (SCOPE C139, option (a)): `the chart` beside the number key's exceptions again (C129's set; every set of these runs
  has `the chart` pending in a run, so its landing stays timed). The other option was (b), an opening card that paints
  in the frame of its mount.
  (b) at the card alone, tried in run G1-w8-f1-r1 (§8), left the failures as they were, since the kit reads the paint
  a frame after it finds the registry entry, and it moved the Varga Lagnas bar's cells in each set of the Time-chip
  switch and in two sets of the number-key switch; it was taken back. (b) would also need the kit's `switchRun` to
  read the paint of the frame in which the entry appears, a change to the kit's checks, which C135 keeps unchanged.
  Stated limit (SCOPE C134, U3 §1): Expand acts only on a current preview; where a historical clock is chosen after
  the press, or the time is unknown, the opening Overview is an empty, busy canvas and the card mounts with the landed
  chart.
- The opening tab's landing (new-chart.mjs, `inside the Overview at the landing`) and slot 3's heading after Expand
  (sandhi.mjs, the Expand step): reopened, then closed. Slot 3's heading note was first drawn 44 px right of its
  resting place, then moved (`span.h-note 995,186 → 951,186`, runs S12-w6-v1-r1, S12-w6-fz-r1 and S12-w6-v1-r2), seen
  only in new-chart's Expand instance, while the card mounted with the landed chart. With the opening tab's Overview
  drawn from the press (§2, §10), runs G1-w7-r1 and G1-w7-r2 read no move inside the Overview at the landing (`0`)
  and none in the shell, but the note had not come to rest: it never left the place first drawn. G1 verify 2 of wave
  7 (probe G1-w7-v0-r2-probe, the e2e's Expand chart) read it 44.29 px past its 239 px heading row, held, landed and
  after a resize (46.29 px in a 237 px row), the name whole with its Devanagari (168.66 px) beside the 98.63 px note:
  at 1440 × 900 at x 995.16, where it rests at 951 flush with the row's end (1049.5); at 1280 × 900 10.45 px past its
  card and the canvas, its last digit outside the card. Opened by ⌘K, the same chart at the same size dropped the
  Devanagari and fitted. Cause: the opening tab's pane is attached to the document after its content's layout
  effects (AppShell `TabPane`), so `RuleHeading` read the name's widths there as 0 and kept them for its words, and
  each later fit, at the attach and at every resize, set the whole name beside the fullest rung. Now the name's
  widths are read only with the name laid out, and the heading fits nothing until then (§2). The Expand step reads
  every slot's heading note whole in its row and its card, slot 3's row ending at its content edge, and slot 3's
  heading the one ⌘K draws for the same chart. Run G1-w7-f2-r1 (boot, new-chart, sandhi): at both widths `D45
  Akṣavedāṃśa  nearest flip · −0:17`, the name without its Devanagari, the row's end 0 px from its content edge, the
  same as ⌘K's; no move inside the Overview at the landing (`0`). Probe G1-w7-f2-probe: 0 px past the row held, landed,
  resized and refitted at both widths, the note at x 950.88 at 1440 × 900 (98.63 px, the row's end at 1049.5).
- The chart header's moves as the series land (§8): closed. In runs S12-w4-f1-r3, S12-w4-b2rev0-r2 and
  S12-w4-b2rev1-r2 no Expand run moved the header's row fit (`div.id-chips`) or the time bar's ribbon (`.tb-ribbon`);
  each Expand failure there is the held run of C60's `the chart`, which held nothing (the item above).
- The plan's words where the page ships others: R5, R17 and R34 (§9; §10, the plan's owner): closed. The plan now
  carries the shipped words (INSTRUMENTS.md T1-06 States and Caps, INSTRUMENTS-PORT §6.4 Unit tests and States; §10).
