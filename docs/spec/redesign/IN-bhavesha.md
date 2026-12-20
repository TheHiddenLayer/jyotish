# IN-bhavesha: the Bhāveśa Web (T1-08, Overview slot 3)

Status: written by Wave 2A package S17 (phase 2A-3; `docs/plan/INSTRUMENTS-PORT.md` §6.9) as the display-spec delta of
INSTRUMENTS.md T1-08 as built in the app, for INT to fold into `docs/plan/DESIGN.md` and `docs/spec/display.md` (2B).
Where it differs from T1-08 or from the frozen prototype (`docs/plan/design/prototype/instruments/08-bhavesha-web.html`),
the reason is given. §11 lists the evidence the acceptance items cite.

| What | File |
|---|---|
| Model: the engine's lordship table read for the web (rows, terminals, exchanges with their class words), the checks, the words (spoken list, labels, readout, focus lines), the follow | `src/renderer/src/instruments/bhavesha/model.ts` |
| Pure layout: F3 geometry, threads and their fan, loops, exchanges, count tags, occupants, the corner key, the state scene (focus, follow), the follow's dot | `src/renderer/src/instruments/bhavesha/layout.ts` |
| The card: heading (picker, Copy as text, readout), mount, keys, selection and hover link, the follow through the motion layer | `src/renderer/src/instruments/bhavesha/BhaveshaWeb.tsx` |
| Host: the slot picker's `Bhāveśa` chip and command; the Grahas table's Owns column | `src/renderer/src/views/Overview.tsx`, `src/renderer/src/components/PlanetTable.tsx` |
| Rules, scoped `.view-overview` | `src/renderer/src/styles/views/overview.css` |
| Keys (the shortcuts sheet's `Bhāveśa Web` group) | `src/renderer/src/shell/keymap.ts` |
| Unit tests | `test/ui/instruments/bhavesha.test.ts` |
| e2e | `test/e2e/steps/instruments/bhavesha.mjs`, `bhavesha.motion.mjs` |

## 1. Placement (R4, T-TRAD)

- The web is an option of slot 3's picker, not a card of its own: the chip row reads `D9 D10 D7 D60 Bhāveśa ⌄`
  (`Bhāveśa` last, `vchip-bw`), and the palette offers `Overview chart: Bhāveśa Web`. Picking it stores
  `display.ui.overviewSlot2 = 'bhavesha'`. Slot 1 stays the D1 and slot 2 the Candra lagna (R4); the legend reads the
  two charts.
- **Delta (S17, review 3)**: the D9 card's heading row never runs past its card. With the `Bhāveśa` chip added, the row
  `D9 D10 D7 D60 Bhāveśa ⌄` and the name `Navāṃśa` took about 284 px of the 273 px box at 1280 (the overview step's
  `no overflow (chart.chart-north 284>273)`; the new-chart step's two failures measured the same card behind the intake
  sheet). Where the row overflows, the last varga chips that are not checked fold into ⌄, one at a time, measured before
  paint (at 1280 `D60` goes: `D9 D10 D7 Bhāveśa ⌄ Navāṃśa`). ⌄ lists every varga already, so nothing becomes
  unreachable, and its two groups are unchanged (the menu holds its 21 items without a scrollbar with the warning
  banner up, which a third group would break). The checked chip and `Bhāveśa`, which the menu does not list, never
  fold; the name is never shrunk. A row of another width (wider or, since wave 3 review 1, narrower: the delta below),
  or a face loaded, refits from none folded (e2e T-TRAD step: the heading
  stays in its card at 1440 and 1280, its chips reported).
- The card is a chart card (DESIGN §5): padding 8; heading 47 (r1 22, gap 3, r2 15, margin 7); body s − 22; the rule
  line (6 + 18); padding 8. Its height is s + 65, the chart cards', so picking it moves nothing in the slots' row, the
  legend or the Grahas table (e2e: each box to 0.01 px).
- **Delta (S17, fix 1)** to the canvas's held scroll (U3 `Scroll hold`, IN-sandhi §6; `views/Overview.tsx`, this
  package's file): a resize of the window re-tests the hold once the layout settles (150 ms with no resize of the
  canvas or the workspace). The spacer goes; the bar then stays where the content overflows with it, or goes, and comes
  back held where the charts' regrowth overflows. Once a resize, never a loop: a bar that comes back is held as before
  until the next resize. The resize's passing layout (the slots narrowed before their charts re-measure) began a bar
  that the spacer then kept, where the content fits without it: the polar place at 1280 × 800, reached from 1440 × 900,
  stood 303 px wide beside the workspace's 11 px bar in every run, and the same state reached at 1280 stood 307 px with
  none, the slot's checks folded to `2 checks ✓` at the one and `12 threads ✓ · 1 more ✓` at the other (§10). e2e: at
  1280 every state's card is the D1 card's width and one width, the workspace's bar and its hold reported.
- r1: the picker (the same chip row, `Bhāveśa` checked, its text in `lang="sa-Latn"`), the name `Bhāveśa भावेश` (its
  title the IAST name and the frame words), Copy as text. **Delta (S17, green)**: r1 has the chips-mode slot's grammar
  and DOM (Overview's `switcher`: the chip row, a spacer, then `.vn` holding the IAST name and its `.deva` gloss), so
  DESIGN's gloss order (IAST first) and the compact tier's rule (`.vchips ~ .vn .deva`: at 1439 and below the gloss
  goes, the title keeps it) reach the web as they reach the D9 card, and the chip row stands the D9 card's 8 px gap or
  more from the name. Before, the web showed `भावेश` alone, about 4.5 px after the chips at 1280, and kept it in the
  compact tier, where the D9 card beside it reads `Navāṃśa` (e2e: `the web's r1 reads as the D9 card's` at 1440 and
  1280). **Delta (S17, green)**: a pick by arrow key moves the focus to the checked chip, and a pick from ⌄ leaves it on
  ⌄; where the pick swaps the slot's card (onto or off the web: Slot and BhaveshaWeb are different components), the new
  card's picker takes it, before paint (Overview's `pickFocus`). It fell to the page before (the old row's chip
  references died with it); e2e `the slot's chips keep the keyboard across the swap` and `a varga picked from the
  web's ⌄`. **Delta (S17, green)**: Copy as text's glyph stands at the row's end (its 24 px target's glyph set to the
  end), as the chart cards' last item does; centred it stood 8 px short of it. Not the kit's −6 px end margin
  (Collapse's): a box past the row's end is overflow, which the chip row reads as no room. **Delta (S17, fix 1)**: the
  glyph's ink, not its box, ends the row: set to the end, the icon's 2 px side bearing still stood between its ink and
  the frame's edge (where the D1 card's `whole sign` ends on it), so the glyph's strokes move 2 px into it inside the
  svg, ink only: the button's box and the svg's stay in r1 (e2e: the glyph's ink within 0.5 px of the body frame's
  right edge at 1440 and 1280; **delta (S17, wave 3, review 2)**: the frame's edge is its ink, the rect's box and half
  its stroke, as the glyph's is, since the box leaves the stroke out; with the frame snapped, the glyph's ink ended
  0.49 px past the frame's box and 0.01 px short of its ink, at 1440 and 1280, run `S17-w3-fix3-r1`). A −2 px end margin on the svg, as first done, set its box past r1's end: r1 then
  overflowed by 2 px, which the chip row reads as no room, and every varga chip folded at 1440 (run `S17-fix1-r1`,
  shot `326-bhavesha-overview-1440.png`: `Bhāveśa ⌄` alone). e2e: the chips fold only as far as the row needs (where
  one folded, the spacer before the name is narrower than that chip and the chips' gap), at 1440 and 1280.
  **Delta (S17, fix 1)**: the fold also measures the name group (`.vname`, the picker and the name): its overflow stays
  inside r1, so at 1440 the gloss `भावेश` ran 7.5 px into Copy's 24 px target while r1 reported none. A chip folds
  while either overflows (e2e: `.vname` overflow 0, and the name's last ink 8 px or more before Copy's box, at 1440
  and 1280). **Delta (S17, fix 2)**: picking `Bhāveśa` keeps the chip row under the pointer. The web's r1 also holds
  Copy as text, so its row folded one chip more than the D9 card's (`D60` at 1440, `D7` and `D60` at 1280): the varga
  a user may want next jumped into ⌄ on the click. Before a chip folds, the web's r1 sheds its name's parts, the gloss
  `भावेश` first, then the name `Bhāveśa`, which only repeats the checked `Bhāveśa` chip beside it (the card's heading
  for a screen reader is its own `h2`; the frame stays in the key, §3). The shed parts come back with the chips on a
  wider row or a face loaded (Overview's `VargaChips` measures them as it measures the chips). The fold is the slot's,
  not the card's (Overview holds it): the card shown after a swap starts from the chips the other folded, so a web
  whose shed name leaves more room than the D9 card's name (at 1280 the D9 card folds `D60`; the web, its name and
  gloss shed, had room for it and showed it, run `S17-fix2-r1`) still shows the D9 card's chips, shedding only what
  its row then needs; it folds a chip more only with both parts shed. e2e: the chips shown on the D9 card and on the
  web are the same, before and after the swap, at 1440 and 1280; the web folds no chip the D9 card shows unless both
  parts are shed. **Delta (S17, wave 3, review 1)**: the fold is a function of the row's width, never of the path to
  it. A web shown first (a restart or a new tab with the web stored, a chart loaded, the window narrowed from 1440 to
  1280) shed its name's parts and kept `D60`, which the D9 card at that width folds, so picking `D9` folded `D60` under
  the pointer (runs `S17-w3-b2rev1-r1`, shots 342, 354 and 364: `D9 D10 D7 D60 Bhāveśa ⌄`, against the D9 card's `D9
  D10 D7 Bhāveśa ⌄`), and a narrower row never refitted. Now the web first folds what the D9 card would fold at its
  width: its chips (the web's own, the same chips) with the name group's two gaps and the D9 card's name (`Navāṃśa
  नवांश`, set in the web's r1 as that card sets it and with the same markup, `.vn-twin`, so the compact tier drops its
  gloss there too; never drawn or read: base.css's `.visually-hidden` box, its words on one line so the name keeps its
  width, and `aria-hidden`. A first form, a box of no size that clipped the name, was read by the kit's page audit as
  clipped text, `Navāṃśaनवांश` cut by its box, in every audit of run `S17-w3-fix1-r2`)
  against the D9 card's row, the chart's edge + 2 (`min(326, ⌊w⌋)`, as the web's body). Then it sheds, then folds more
  only while its row still overflows. A row of another width, narrower or wider, or a face loaded, refits from none
  folded and none shed. e2e: the web opened at 1440 and the window narrowed to 1280 shows the chips the D9 card shows
  cold at 1280 (narrowed from 1440 itself), and picking `D9` from there leaves them as they were; each state's web
  reached first at 1280 (the unknown-time, banner and polar charts' tabs shown again at the new width, light and
  dark) shows that row too. **Delta**: T1-08 puts `from Lagna · whole sign` at r1's right; at 1280 the chip row and
  Copy leave no room for it, so the frame is the name's title and the corner key's frame line (§3), drawn at every
  width and in every frame (the rule line carries no frame tag). The prototype's Collapse button is not ported: picking a varga chip is how the slot returns to a chart, and a
  collapsed rail in a 3-slot row has no place to stand (R4).
- r2: the readout (§4).
- The body draws the web at the full slot width w and the height s − 22 (s = the chart cards' edge:
  `clamp(200, ⌊w⌋ − 2, 324)`, 324 at 1440 and 270 at 1280). Least width 218 (`data-min-w`). **Delta (S17, wave 3,
  review 2; DESIGN §4.1)**: the drawing is the chart cards' stage, not the slot: s + 2 wide and s − 22 tall, centred in
  the slot as chart.css `.chart-stage` centres the chart (the body keeps the slot's width, which it measures), under a
  heading as wide (`--chart-w`, chart.css `.chart-h`, as ChartView's), so r2's room is s + 2, the units' box. Its
  frame stands where the chart cards' frame stands: the 1 px stroke centred 1 px in from the stage's edges, each edge
  snapped as `snapStroke` snaps the chart's (`snapStroke(1, 1, dpr)` to `snapStroke(s + 1, 1, dpr)` across, to
  `snapStroke(s − 23, 1, dpr)` down, at the window's device pixel ratio) and drawn `crispEdges`; every word stands
  inside its ink (2 px in, where the snap at 1x puts the stroke's centre at 1.5). The web drew at the slot's full width
  w with the frame's stroke centred 0.5 px in and not snapped: it stood a device pixel above the D1 and Candra frames
  at 1440 and 1280, at 1280 1 px further left in its card than theirs, 545 device px wide against their 542, its
  right edge a blurred column between two device pixels (review 2 on run `S17-w3-b2rev0-r2`, shots 326, 327, 366,
  369 and 372); where the slot is wider than s + 2 the chart is centred in it and the web was not. Unit `the frame
  stands where the chart cards’ frame stands` (every state, 324 and 270, both directions, 1x and 2x: the frame's
  rect, every word inside its ink); e2e `the web's frame stands on the D1 frame's device pixels` (its left, top and
  width in its card those of the D1 frame in its card, at 1440 and 1280).

## 2. Geometry (F3)

- Centre (w/2, h/2); ρ = 0.32 s; node k at `countTheta(k, dir)` with the direction of the chart style
  (`resolveDirection`: anticlockwise beside a North or East Indian chart, clockwise beside a South Indian one). Node ν =
  11 at s ≥ 297, else 9.5; numeral 600 10.5 / 10 px. The count frame is registered (`count`, reference `Lagna` or
  `Candra`), and every node names it (T-ANG ≤ 0.01°).
- Thread X → f(X): a quadratic Bézier S → Q → B, its arrowhead's tip E on f(X)'s rim (heads by stroke weight, R12:
  5 × 3, 6 × 4, 6.5 × 4.5). Q = M + κ(C − M), κ 0.55 when the bhāvas are 4 or more apart, 0.25 when 1–3 apart. An
  exchange's two threads stand ±3.5 px off the chord.
- **The fan (R12)**: at each node the thread ends (departures and arrivals) are ordered by the circular order of their
  partner nodes and spread on the rim to slots a 6 px chord apart (4 px where six do not fit), each within ±62° of the
  line to the centre (±88° for an end that joins a neighbouring node). A pair relaxation pushes two ends apart until
  their chord is a slot; an end moves at most 55° from where its curve met the rim (75° between neighbouring nodes).
- **The cones (R12)**: Q moves by the mean of the two end moves, then is held, by alternating projections onto the two
  wedges (each projection onto the nearer edge, at least 1 px inside), in the departure cone (within 60° of the
  outward normal at S) and the tip cone (the tip's tangent within 25° of the line to the target's centre; applied
  last, so it always holds). Where the two do not meet, the end angles are turned in ±5° … 45° steps, each within its
  move limit and a slot from its node's other ends, until they do.
- **Node clearance**: Q is pulled toward the centre (by 0.15 of the way, at most 12 times) until the curve keeps ν + 3
  px from every node it does not join, so a thread never runs under a third node's numeral.
- A lord at home: a loop of radius 7 overlapping the rim by 2.5, turned ±50° off the node's ray to the side clear of
  the node's other ends, with its head.
- Occupants (`inst-g`, 600 10 px): the grahas of each bhāva in its companion cell's order (the chart the web counts
  from, `ov-D1` or `ov-moon`, under `display.labels.order`), so the web, its companion and the spoken rows list a
  bhāva's grahas alike (T-EQ). **Delta (S17, wave 3; SCOPE C80)**: under an unknown time a bhāva's grahas are in
  graha order (Su Mo Ma Me Ju Ve Sa Ra Ke), whatever `display.labels.order` says and whatever the day does: a degree
  order the day can reverse is not a birth fact (Venus passes the Sun on 23 Aug 1987, at 11:54:37 IST by IR-OV's
  OV-D-02, so bhāva 2 read `Su Ve Ma Me` at noon and would read `Ve Su Ma Me` at 04:52). Each graha of such a block has the title `graha order: birth time
  unknown`, so the drawing states its basis; the spoken rows and Copy as text list them in the same order. U2's Candra
  lagna chart takes the same rule (C80; C100: every chart card of an unknown time, labels.ts `cellOrder` and
  `inGrahaOrder`, its grahas titled with the same `GRAHA_ORDER_TITLE`, which the web now imports, so the two titles
  cannot drift; landed, §10), so T-EQ holds against `ov-moon` too (wave 4: the e2e's order check passes at 1440 and
  1280). Under a known time the order is the
  companion cell's, as before (unit `C80: …`; e2e `unknown time at …: the occupants in graha order`). A block on the node's ray outside
  the ring, wrapped into the fewest even lines that fit clear of the nodes, loops, words and threads; a leader
  (`inst-leader`) where the block stands 6 px or more off the rim, stopping 2 px short of it. Every graha is drawn;
  one that has no place is counted (`overflowChips`), which the audits hold at 0. **Delta (S17, fix 2)**: a wrapped
  block's lines stand 13.5 px apart, their em boxes (12.11 px) 1.39 px apart; at 12.5 they stood 0.39 px apart, an
  overlap by the kit's audit (≥ 1 px) wherever a block wraps, which no fixture does: 100 of 600 random charts in the
  S17 sweep (1900–2050, 324 and 270, both directions; unit: `a wrapped block's lines`). And where no line count has
  a place on the node's ray, the ray is turned by 4° steps up to ±20°, nearest first, the block's leader then running
  from the rim toward its centre (the proximity rule above holds there too): at 270 a block with no place on its ray
  was dropped whole, its grahas undrawn (`overflowChips`), on 12 of the sweep's 600 (Delhi 5 Feb 1962 00:00, eight
  grahas in bhāva 4, counted clockwise); none now. **Delta (S17, review 3)**: a block
  reads with its own node. Every other node's rim, numeral, count tag and class word stands further from it than its
  own rim does (by 1 px, and at least 4 px), up to 9 px, beyond which its leader ties it to its node. At 1280 the
  reference chart's `के` (Ke, bhāva 3) stood 3.1 px from the `12th` tag and 7.7 px from its own rim, and read as part
  of the tag (unit: `occupants read with their own node`, every state, size and direction).

## 3. Words in the drawing

- Placement (`placeWord`), in order: on its thread with no other thread under it; else beside its thread, the inward
  side first, then outward, clear of other threads, its own thread the nearest mark; else on its thread with other
  threads passing under the knock-out; else beside it with them under it, its own thread still the nearest mark. A word
  with no other thread under it names one thread; one over a fan's strands (a short thread into a crowded node) would
  read as any of them, so beside its own thread comes before over others. Positions along the thread: a count tag
  from t = 0.7 outward, a class word from the pair's midpoint outward. **Delta (S17, review 2)**: a word's knock-out
  never covers an arrowhead, its own thread's included (1.5 px clear of every head and loop head): a tag pushed toward
  the target's rim would hide the head that says which way the lordship runs (the polar chart's `12th` on 12 → 11).
  So a count tag is tried along its thread down to t = 0.2 (toward its start), and beside it at u = 0.2 … 0.8 and up
  to 8 px further out than its first offset, its own thread still the nearest mark (unit: every head 1.5 px clear of
  every knock-out, every state, size and direction; no tag dropped). **Delta (S17, fix 2)**: the nearest
  mark counts the node rims too, but for the bhāvas the word is about: a word beside its thread stands nearer its own
  thread (the gap from its box) than the rim of any other node. A count tag is about its thread's source X (X's lord
  sits Nth from X, and X has the one thread out), so beside X's node it says the same fact; beside its target, or any
  other node, it would read as that bhāva's count, which is false. An exchange's word is about its two bhāvas. At 1280
  the polar chart's `12th` on 12 → 11 stood beside it 12.7 px out, nearer node 11's rim (8.4 px; the target) than its
  thread, where it reads as bhāva 11's count. On its thread a word may also stand moved across it, 1 px at every place
  along it, then 2 px, and so on while the thread still runs 2 px or more inside its box (after every centred place):
  the `12th` now stands on 12 → 11, 1 px across it at t = 0.3, clear of the fan head that blocked the centred place. Unit: `a word beside
  its thread is nearer it than any rim but its own bhāvas'`, every state, size and direction.
- Count tag: where f(X) is 6th, 8th or 12th from X (`countFromHouse`), the ordinal (`6th`) 600 10 px in a 14 px
  outlined tag (1 px `--text-2`).
- Exchange: the class word (`Mahā`, `Khala`, `Dainya`, from the yoga item named by `yogaKey`; `lang="sa-Latn"`) 600
  10 px on a knock-out chip. **Delta (S17, fix 2; SCOPE W1)**: the word is the class part of the shared yoga name
  (model/yogas.ts `yogaName`, which the Yogas list and the inspector's Flags name the item by) in the label mode's
  Sanskrit script: `महा` (`lang="sa-Deva"`) under Devanagari labels, beside the Yogas list's `महा परिवर्तन`, where the
  web's own IAST table wrote `Mahā`; on the chip, in the readout (measured in the Devanagari face at its 1.1 em), the
  spoken row and the chip's title (unit: the class word against `yogaName` for each class, both scripts; e2e: the
  sample chart under `labels = hi` at 1440 and 1280). **The class is PD 6.32's, read by the pair of exchanged bhāvas**
  (yogas §3.16: `hA`, `hB`, the bhāvas the two grahas occupy; yogas §11 Q24, `[VERIFIED PD 6.32]`, SCOPE C91): the
  verse classes the 66 pairs of bhāvas, 30 Dainya (a pair that holds the 6th, 8th or 12th), 8 Khala (the 3rd with
  none of those) and 28 Mahā, and those counts fit only the class of the pair. Read word by word, the verse could make
  an exchange Dainya when either graha also lords the 6th, 8th or 12th, and otherwise Khala when either also lords the
  3rd; the count rules that reading out (yogas §11 Q24's Sources). On the sample chart (Delhi 2000) Ma (lord of 6 and
  11) and Sa (lord of 8 and 9) exchange in 9 and 11: the class is Mahā, and their other lordships do not count. The
  chip's title reads `Mahā parivartana between bhāvas 9 and 11: Saturn ⇄ Mars. Class from the two exchanged bhāvas
  (PD 6.32); Saturn also lords 8, Mars also lords 6: not considered.` It names the book, never a developer section
  (SCOPE C46, C31; **delta (S17, fix 2)**: it cited `yogas §3.16`; the e2e's developer-string scan runs on the sample
  chart with the chip drawn, where the reference chart has none). Where a class word is drawn the rule gains `· an
  exchange classed by its two bhāvas` (its folded title and its spoken line keep it; the source names `exchange PD
  6.32`). The spoken row reads `exchange with house 11 (Mahā)`, and the readout's title and the spoken list's last line
  `Mahā exchange of 9 and 11`. **Delta (S17, wave 4; SCOPE C91, yogas §19 item 5)**: the web called the class a
  convention, from wave 1 to wave 3, and said so on the face and in the words: `(by bhāvas)` after every drawn class
  word in the readout (`9 ⇄ 11 Mahā exchange (by bhāvas)`), `(convention)` at the rule's clause, `(PD 6.32 read by
  those bhāvas, a convention)` and `only` in the chip's title, `classed by bhāvas 9 and 11 only` in the spoken row
  and `(classed by these two bhāvas only)` in the readout's title, the spoken ends and the note. It quoted yogas §3.16's
  paraphrase of the verse ("an exchange involving the 6th, 8th or 12th lord"), which §3.16 no longer holds (yogas §19
  item 1). C91 labels the class `[VERIFIED PD 6.32]`, so the class needs no qualifier, and every one of those words
  goes (unit: the chip's title, the rule's clause, the spoken row, the ends, the note and every rung of the readout,
  none with `(by bhāvas)`, `convention` or `only`; e2e: the sample chart's chip title, rule title and readout at 1440
  and 1280). **Delta (S17)**: at 270 a chip with no clear place is dropped (`chipsDropped`), never drawn over a node:
  the readout names the exchange with its class (`9 ⇄ 11 Mahā exchange`), the spoken list too, and the note lists it
  (§4). Seen on the sample chart (Delhi 2000), where node 10 stands between 9 and 11; at 324 the chip is drawn.
  **Delta (S17, fix 2)**: with a word's place on its thread moved across it (§3, placement), the sample chart's chip
  has a place at 270 too under the units' measure (unit: `Mahā` at both sizes, `chipsDropped` 0); the drop stays for a
  chart with none, and the e2e accepts either at 1280 (the browser's measure differs). **Delta (S17, wave 4; SCOPE
  C91)**: a chip is drawn wherever it has a place, whatever the readout's rung. From fix 1 to wave 3 a chip stood only
  where the readout at rest drew the class word with `(by bhāvas)` after it (`chipsUnstated`, C66), so that no class
  word stood on the face without its convention: Delhi 1999's `Dainya` was left out at 1280 and the note listed it,
  `+1` after `9 of 12 → 3 ⇄ 12` (review 2, run `S17-w3-b2rev0-r2` shot 338; §4). With no convention to state, the
  rule has no ground, and the chip, the layout's re-run without the chips and the count go (unit: Delhi 1999 and Delhi
  2000 at 324, 270 and 216, every class word drawn or counted `chipsDropped`, none for the readout's sake; e2e: Delhi
  1999 at 1280 draws `Dainya` on its chip).
- The corner key (R12): the static lines, the thread (`to where its lord sits`, then `to where its lord is`, then
  `where its lord is`, then `to its lord`; **delta (S17, review 2)**: the earlier `to its lord’s bhāva` could be read in
  jyotiṣa usage as the bhāva the lord rules; **delta (S17, review 3)**: every form keeps `its`, and the code draws
  these forms (it drew `where its lord sits` and `where lord sits`, which dropped the article). The three longer forms
  leave no corner for the key on the crowded webs at 270 (the reference chart, and both unknown-time charts, in both
  directions), so the narrowest is `to its lord`, which names no bhāva and so cannot be read as the bhāva the lord
  rules; unit `the key’s thread line is one of its wordings`) and, where a tag is drawn, the tags (`lord sits 6th / 8th / 12th from its bhāva`, then `lord 6th / 8th
  / 12th from its bhāva`; **delta (S17, wave 3, review 2)**: the ordinals of the tags drawn, never of a tag left out,
  which the note says in words (§4): the key drew a row for every 6th, 8th or 12th lordship, so under Devanagari
  numerals, whose ordinal is a word (U6 §1: `twelfth`, 48 px with its padding in the units' measure, against `12th`'s
  30), the reference chart at 1280 drew `twelfth  lord sits twelfth from its bhāva` with its one tag left out (`१ not
  drawn`; review 2, run `S17-w3-b2rev0-r2` shot 383). The tag, on the 31 px thread 3 → 2 between neighbouring nodes
  (24 px at 270), has no place in the units' measure at 324 or 270: on the thread every place stands within node 3's
  rim or numeral (t ≤ 0.75) or over the arrowheads at node 2 (t ≥ 0.8); beside it, outward, it stands nearer node 2's
  rim than its own thread, where it reads as bhāva 2's count, which is false, and inward nearer the threads fanned at
  node 2, at every t from 0.2 to 0.8 and up to 24 px out (a probe of every candidate place; 8 px is the placement's
  furthest). So it stays the note's (C21). Unit `the key’s tag rows name the tags drawn, never one left out` (every
  state, Latin and Devanagari numerals, 324 and 270, both directions; the key whole in each); e2e the key's tag rows
  against the tags drawn under Devanagari numerals at 1440 and 1280, the note read in those numerals), set widest first, nearest the frame's edge, in the first corner of bl, tl, br, tr with room
  at the first wording level that fits; else each line in its own corner. **Delta (S17, wave 4, review 1)**: two
  corners beside each other (the other corner of the edge, then the other edge's on the same side) at every wording
  level before any two across from each other, which read least as one key: across from each other, Delhi 22 Dec 1999
  at 1280 drew the tags' line top left and the thread's line bottom right (run `S17-w4-b2rev1-r1`, shot 338). Lines 15
  px apart; two lines that share a baseline keep 20 px apart (S17-A3). A key that has no place is counted (`keyDropped`, held at 0). **Delta (S17, fix
  2; SCOPE C21)**: those levels left Delhi 1 Jan 1950 and 7 Nov 1964 (the cycle fixture) with no key at any width or
  direction: the tags' line (`lord 6th / 12th from its bhāva`, 244 px in the units' measure with its swatches; 307
  px with `8th` too) has no corner clear of the top and bottom occupant blocks, which leave about 143 px at 324 and 110 at
  270, so the threads and their `6th` / `12th` tags stood with no legend. After the levels above, the tags' line takes
  two short forms, each with the sentence as its title: the swatches and `from its bhāva` on one row (the thread's line
  names the lord), else the swatches on a row of their own with `from its bhāva` under them, one block read top to
  bottom (placed as the frame's lines are: together, one x, 15 px apart, in a bottom corner the block anchored to the
  edge). Each is tried against every thread wording, widest first: both in one corner (either above the other), else
  each in a corner of its own (beside each other before across, as above). Last, a key short of a line (`keyShort`): the tags' rows alone (no other mark says what
  a tag counts), else the thread's line alone (the rule line says what a thread is). The first of these placements
  that leaves the frame a corner wins, as before (wave 4, review 2 orders them by where the frame then stands, and
  under the Moon's reference or at a polar place sets the frame before the key's lines where none leaves it a corner:
  the frame's delta below). `keyDropped` and `keyShort` are 0 on every fixture and on the three
  Delhi charts (1950, 1964, 1999) at 324 and 270, both directions (unit T-AUDIT), and on the cycle and lead charts at
  1440 and 1280 (e2e: the drawing's counts). **Delta (S17, fix 2)**: the fan's relaxation runs until no pair moves
  (2000 rounds at most, was 200): Delhi 1950's node 5 at 270 (seven ends) stopped 0.0003° short of its 4 px slots and
  was counted `fanShort` with its ends in their slots. **Delta (S17, fix
  1)**: a key line (the thread's, the tags', the frame's, the focus line) stands 8 px from every occupant block and
  leader, else 6 (the prototype's `KEY_CLEAR` and `TOK_CLEAR`), and 3 px from the other words and the threads: at 3 px
  the polar chart's `polar Lagna` stood 3.2 px from `Ma` on its baseline (270, anticlockwise) and read as one phrase
  with it (unit: every key line 6 px or more from every `inst-g` box, every state, size and direction). The focus line
  keeps it too (the prototype's `keyState`), so on the reference chart at 324 counted anticlockwise it has no corner:
  the one free of nodes, threads and the static key (top left) stands 5.5 px above bhāva 2's block of four grahas,
  which it read as a second line of. There, as at 270, the readout, the spoken list and Copy as text say it (C21);
  counted clockwise every focus line still has a corner at 324 (unit `S17-A3`). **Delta (S17, wave 3; §6)**: the focus
  line also keeps outside every keyboard ring grown by `RING_CLEAR` (the rings are the base's hit targets, drawn
  before any state, which adds none and changes none, IK.md §4), so counted clockwise at 324 it has no corner either:
  its place in the top-left corner's row ran through bhāva 1's ring and stood 2.2 px over bhāva 12's. Over the unit
  matrix (the five states, 324, 306, 288 and 270, both directions, each focus) 106 of 480 focus lines had a corner
  then, 124 before: the 18 the rings took went to the readout (unit `S17-A3`, and the ring test of §6). **Delta (S17, wave 3, review
  1)**: a key line (the thread's, the tags', the frame's, the focus line) keeps `KEY_ROW_GAP` (20 px) across from an
  occupant block whose rows its own rows meet, as two key items on one baseline do (S17-A3). At 8 px a graha on the
  line's row read as a word of it: `→ to where its lord sits  Ra  from Lagna · whole sign` on Delhi 1964 and `→ to
  where its lord sits  Ke` on Chennai 1989 at 1280 (run `S17-w3-b2rev1-r1`, shots 334 and 342; Ra 9.5 px after
  `sits` and 7.5 px from its own rim). And the base's key lines stand only where every node's keyboard ring, broken
  around the words in its way and the key's lines, keeps half its circle or more (`RING_KEEP`, 180°, §6), so it still
  reads as a ring: with the rows kept clear, the polar place's `polar Lagna` at 270 counted anticlockwise stood third
  in the bottom-left column and left bhāva 6's ring 156°. With both, the reference chart's key stands in one column
  at the bottom left at 324, which leaves a top corner to the short focus lines of bhāvas 1 and 2 (`Mo lords 1; in
  1`); over the same matrix 80 of 480 focus lines had a corner (106 before), the others the readout's, the spoken
  list's and Copy as text's (C21). Wave 4's frame apart from the key (below) takes a corner of its own, where the
  focus lines of the sample chart at 324 counted clockwise and at 306 counted anticlockwise, and of the polar place at
  306 counted clockwise, stood: 70 of 480 had a corner then. Wave 4, review 2's frame in a corner of its own (below)
  takes the corner of the polar place's two at 306 counted anticlockwise: 68 of 480 have a corner now, 412 are the
  readout's. **Ruled (SCOPE C112)**: C66 extends to every size and direction on C21's terms, so a focus line without a
  corner is said in the readout, the spoken list and Copy as text; IK.md §4 is unchanged (no state breaks the base's
  rings again). Unit: `S17 review #8` (no block within `KEY_ROW_GAP` of a key line on its row,
  every state, Delhi 1964 and Chennai 1989, 324 and 270, both directions, every focus line, the key placed whole), the
  ring test of §6 (every ring 180° or more), `S17-A3` and T-AUDIT (the bhāvas whose focus line now has a corner).
- The frame in words (the spoken list's first line, Copy as text) names the reference's sign in the label mode
  (names.ts `signName(s, mode)`, as the Sandhi Ladder, the Orrery and the River name it: `Cancer` under English labels,
  `कर्क` under Devanagari; **delta (S17, fix 2)**: it was IAST in every mode). Under the Moon's reference (the time
  unknown) it ends with the occupants' order and its basis: `Occupants are listed in graha order, as the birth time is
  unknown.` A basis, no degree spoken. **Delta (S17, wave 3; SCOPE C80)**: it read `Occupants are listed as the Candra
  lagna chart lists them, by their degrees at the working moment, computed for local noon.` (review 3 had restored
  the prototype's basis, as `Su Ve` read as a degree order the day holds); C80 draws graha order under an unknown
  time (§2), so the basis is the unknown time itself.
- The frame (§1's delta), after the key's lines: `from Lagna · whole sign`, else the two lines `from Lagna` and `whole
  sign`; for a polar place `polar Lagna` in place of `from Lagna`, its title the engine's `SENSITIVITY_LAGNA_POLAR`
  words; under the Moon's reference the two lines `from Candra lagna` and `Lagna undetermined` (short `Candra lagna`;
  narrowest `Candra lagna` and `time unknown`, the prototype's own narrow form, for a crowded web at 270: in the unit
  layout's widths the Chennai 1987 unknown-time web, counted anticlockwise, leaves no corner a 108 px line can stand in),
  each line's title the whole frame (`Counted from the Candra lagna (the Moon’s sign): the birth time is unknown, so the
  Lagna is undetermined.`). `--text-2`, no swatch. **Delta (S17, review 2)**: a wording is one statement, so its lines are never split: they
  stand together (one x, 15 px apart), top to bottom in reading order in every corner (in a bottom corner the block,
  not each line, is anchored to the edge), in the first corner with room for them all, in the key's corner order
  (home, its other side, then the far edge's two, the top corners included); each wording is tried in all four
  corners before the next, and the key's own placements (its wording levels, its corners, its lines in corners of their
  own) are tried in their order until one leaves the frame a corner, before the frame is dropped. The earlier fallback, each line in its own corner, set `from Candra lagna` above the
  key as its heading and `Lagna undetermined` alone in another corner beside a North or East chart (anticlockwise). A
  frame with no corner is counted (`frameDropped`, held at 0 in the unit's states, sizes and directions; the sweeps of
  wave 4, review 2, below, give the few webs where it is not) and listed in the note. **Delta (S17,
  wave 4, review 1)**: the frame and the key are two statements, so the frame is set apart from the key's lines. In each
  wording, the corners with no key line come first (in the key's corner order), then the key's own, where the frame's
  block stands `KEY_ROW_GAP` (20 px) from the key's lines, box to box, as two key items on one baseline do; a focus line
  keeps `KEY_ROW_GAP` from the frame alike. Stacked at the key's 15 px pitch, only the tone told them apart, and in a
  bottom corner the frame read as the key's heading (`from Candra lagna` / `Lagna undetermined` over `→ to where its
  lord sits`, shot 346; `polar Lagna` over `→ to its lord`, shot 356) and in a top corner as its next line (Delhi 1999,
  shot 338; run `S17-w4-b2rev1-r1`), the reading this delta's review 2 fallback had named a defect; 22 of the unit's 64
  layouts (the five states and the three Delhi charts at 324, 306, 288 and 270, both directions) did so. The frozen
  prototype never sets the frame in the key's corner (it keeps the frame's words in the card's heading, which has no
  room for them here, §1). The wordings but the narrowest are tried with the key in its wording levels (one corner, two
  beside each other, then two across) before the narrowest is (the reference alone, or `Candra lagna` / `time unknown`),
  so a narrower key wording or other corners come before `whole sign` leaves the face. After review 1, one of the 64
  layouts set the frame in the key's corner, 20 px from it (the polar place at 306 counted anticlockwise, where no other
  corner held it), and one split the key across (Delhi 1999 at 270 counted anticlockwise, where no other placement left
  the frame a corner); none after review 2. Over 300 random charts (a linear congruential draw, seed 4242, the sample's and the reference chart's places,
  1900–2050; 324 and 270, both directions: 1200 layouts) the frame shares a corner with key lines in 24, 518 before; the key stands across in
  36, 103 before; the reference alone stands in 272, 176 before; the frame has no corner in 4, none before (each listed
  in the note, C21: Chennai 3 May 1963 01:39 at 270 counted anticlockwise is the unit's case); `keyShort` 108, 104
  before; `keyDropped` 24 in both. Unit `S17 wave 4 review 1: the frame stands apart from the key` (every state and the
  Delhi charts, 324, 306, 288 and 270, both directions, every focus line; the key whole and the frame placed in each).
  **Delta (S17, wave 4, review 2)**: three changes to where the frame stands.
  1. Under the Moon's reference and at a polar place the frame outranks the key's lines. There the frame is the state's
     own statement (INSTRUMENTS-PORT §6.9 States): without it the numbered nodes read as bhāvas from the Lagna, while
     the rule line states f(X) and the note lists a key line left out. Where no key placement leaves the frame a
     corner, the frame stands first, in its widest wording with room (under the Moon's reference `Candra lagna` alone
     comes last, titled with the whole frame, model.ts `frameFirstLines`). The key's lines follow where they have room:
     both (the key's wording levels, then the tags' short forms against each thread wording), else the tags' rows alone,
     else the thread's line alone, each apart from the frame (point 2) before beside it. A line left out is counted
     (`keyShort`) and listed in the note (C21). From the Lagna the D1 card beside the web counts from the Lagna too, so
     there the key keeps its lines and the frame is the one left out. Before, the key's lines took the corners first
     and the frame was dropped in 52 of the 592 unknown-time layouts below. The face then said nothing of the Candra
     lagna: on New Delhi 27 Aug 2000 (time unknown) at 270 counted anticlockwise, the key's `from its bhāva` alone and
     the note `2 not drawn`.
  2. A frame line on a key line's row in another corner read as that line's next words: `from Lagna · whole sign  →
     to where its lord sits` (32 px apart; shot 381 of run `S17-w4-b2rev1-r2`) and `lord sits 12th from its bhāva  from
     Lagna · whole sign` (34.5 px; shot 326 of run `S17-w4-b2rev0-r2`). KEY_ROW_GAP (20 px) parts two items of one key;
     the frame and the key are two statements, so they stand twice as far apart, `FRAME_ROW_GAP` (40 px). The frame
     now stands, in this order of preference:
     - apart from the key: in a corner with no key line, and on a key line's row only `FRAME_ROW_GAP` or more from it;
     - beside a key line on its row, `KEY_ROW_GAP` from it;
     - in the key's corner, `KEY_ROW_GAP` from its lines.

     The passes, each over the key's placements in their order: the frame apart from the whole key (its wordings but
     the narrowest, then the narrowest), then apart from the key with its tags' short forms (likewise); then beside a
     key line on its row, the key whole before its short forms; then in the key's corner, the same way; last, a key
     short of a line, with the frame apart, then beside it, then in its corner.
  3. A block placed after lines already in its corner reads the corner's lines as they stand, from the edge out. A key
     placed in reading order (a bottom corner's lines top to bottom) was read as if its first line stood at the edge,
     so a frame set in that corner stood on the key's top line. Chennai 3 May 1963 01:39 at 270 counted clockwise drew
     `from Lagna` 4 px above the tags' row, their boxes 10 px into each other. 7 of the old code's 2272 sweep layouts
     below drew such an overlap, each one the kit's audit flags; the new code draws none.

  Figures, under the unit measure (`testTextWidth`) and under 0.81 of it (about Inter's 10 px in the browser), new
  code first, the old code's figure in brackets:
  - Unknown time: 150 dates from 1900 to 2050 drawn with seed 4243, at the sample's and the unknown-time fixture's
    places; 74 Candra-lagna webs at 324, 306, 288 and 270, both directions: 592 layouts.
    - Unit measure: frame dropped 2 (52); keyShort 109 (93); the narrowest wording (`Candra lagna` / `time unknown`)
      194 (216); the frame in the key's corner 1 (35); a frame line nearer than 40 px to a key line on its row 0 (32).
      The 2 frames dropped are New Delhi 26 Oct 1912 at 270, both directions, where no corner holds the narrowest
      frame alone or any key line, so the key is dropped too.
    - Browser measure: frame dropped 0 (8); keyShort 37 (32); narrowest 39 (51); in the key's corner 2 (44); nearer
      than 40 px on a row 0 (24).
  - Known time, the 1200 sweep layouts above.
    - Unit measure: frame dropped 4 (4); nearer than 40 px on a row 3 (267); in the key's corner 9 (24); the reference
      alone 300 (272); keyShort 110 (108).
    - Browser measure: nearer than 40 px on a row 0 (116); in the key's corner 5 (23); the reference alone 77 (98);
      keyShort 3 (3).
  - Polar: 60 dates at the polar fixture's place (Tromsø), seed 77, 324, 306, 288 and 270, both directions: 480
    layouts.
    - Unit measure: frame dropped 0 (3); in the key's corner 9 (76); nearer than 40 px on a row 0 (51); the reference
      alone 97 (86).
    - Browser measure: in the key's corner 0 (10); nearer than 40 px on a row 0 (83); the reference alone 34 (37).
  - The unit's 64 layouts (the five states and Delhi 1950, 1964 and 1999, at 324, 306, 288 and 270, both
    directions): no frame in the key's corner (1 before: the polar place at 306 counted anticlockwise); no key across
    (1 before: Delhi 1999 at 270 counted anticlockwise); no frame line nearer than 40 px to a key line on its row (9
    before); the narrowest wording 7 (8).

  **Ruled (SCOPE C114)**: these gaps (`KEY_ROW_GAP` in a shared corner, `FRAME_ROW_GAP` on a row) and this precedence
  (the frame before the key's lines under the Moon's reference and at a polar place, the key's lines before the frame
  from the Lagna; the key's corner at `KEY_ROW_GAP` as the frame's last place before it is dropped) stand as built.

  The layout costs a little more where the first places fail: over 496 layouts of 124 known-time charts, the median is
  5.0 ms (4.8 before) and the p95 11.9 ms (8.9), measured while other agents ran (the lead re-measures; the budget is
  unchanged). Units:
  - `S17 wave 4 review 2: a frame line stands FRAME_ROW_GAP or more from a key line on its row, …`: the 64 layouts, and
    40 seeded known-time charts (seed 4242) at 324 and 270 in both directions, each under both measures (448). No two
    key lines meet, the kit's audit finds nothing, and a frame line on a key line's row stands `KEY_ROW_GAP` or more from
    it. Nearer than `FRAME_ROW_GAP` only Chennai 17 Jan 1901 17:21 at 270 counted anticlockwise under the unit measure
    (the key's narrowest wording at top left, `from Lagna` at top right on the tags' row); the frame in the key's corner
    only Chennai 3 May 1963 01:39 at 270 counted clockwise and New Delhi 13 May 1963 13:42 at 270 counted
    anticlockwise, where no corner of its own holds it with any key placement. It also holds point 3: Chennai 1963
    counted clockwise draws `from Lagna` `KEY_ROW_GAP` above the key's top line.
  - `S17 wave 4 review 2: under the Moon’s reference the frame outranks the key’s lines, …`: the reviewers' charts by
    name at 270 (New Delhi 27 Aug 2000 counted anticlockwise; Chennai 3 May 1963 and 5 Sep 1954, both directions), each
    with its frame and one key line left out and listed; and 20 seeded Candra-lagna webs (seed 4243) at 288 and 270,
    both directions, under both measures (160 layouts): the frame on the face in each but New Delhi 26 Oct 1912 at 270
    under the unit measure (both directions, the key dropped too), and each of the 32 with a key line left out lists it.

  **Delta (S17, green)**: a frame line's box stands 6 px or more from every node's rim (the key's other lines 3 px), so it never
  reads as a node's caption: `Lagna undetermined` stood about 5.6 px under node 6 in the unknown-time web at 1280
  (unit: the frame test, every state, size and direction). **Delta (S17, wave 3, review 1)**: from the Lagna, after the
  two wordings, the reference alone (`from Lagna`, or `polar Lagna`), its title the whole frame (`from Lagna · whole
  sign`; at a polar place the polar words after it): with the occupants' rows kept clear of the key (above), the
  sample chart at 270 counted anticlockwise left the two-line wording no corner (it had stood top left with `whole
  sign` on Ra's row) and the frame was dropped. The D1 card beside the web says `whole sign` in its heading. In the
  unit matrix (the five states, 324, 306, 288 and 270, both directions) the reference alone stands in 4 of 40 layouts
  (3 before wave 4's frame apart from the key, above): the sample chart and the polar place at 270, both ways.
  **Ruled (SCOPE C113, C155)**: the reference alone (`from Lagna`, `polar Lagna`; under the Moon's reference `Candra lagna`,
  §3's frame delta of wave 4, review 2) is accepted as the frame's last wording, its title the whole frame. C113 named
  the first two; C155 holds its list open, so `Candra lagna` is accepted under it too.
  **Delta (S17, wave 3, review 1; SCOPE W16)**: under the Moon's reference the frame's `undetermined` carries the
  shared Varies mark, as every surface marks an undetermined Lagna (the header's, the Library's and the palette's
  `Lagna varies`): the kit's SVG form of `.vy` (Kakṣyā's `.kx-vy`), a dotted rule (`.bw-vy`: 1 px `--text-3`, dashes
  1 and 1.5) 3 px under the word's baseline and as wide as the word, its title `LAGNA_VARIES_TITLE` (`The birth time is unknown: the Lagna changes with
  the birth time.`). The line's box reaches the rule's foot, so the key keeps the rule clear too. `time unknown`, the
  narrowest wording, states a fact that does not vary and is not marked. The card name's title, which also says
  `Lagna undetermined`, is a plain title and can carry no mark; the key and r2 (§9) are the card's face. Unit `W16:
  the frame’s undetermined carries the shared Varies mark` (every state, size and direction); e2e: the rule under
  the word (its ends within 1 px of the word's drawn glyphs, 3 px under the baseline, its title) and no rule under
  any other frame line, on the unknown-time chart at 1440 and 1280, light and dark.
- The focus line (state): `Ma, lord of 1 and 8, in 10`, then `Ma lords 1, 8; in 10`, in the first corner with room.
  **Delta (S17, green; SCOPE C21: a label that cannot be placed is never dropped silently)**: where no corner has room
  (the narrowest slot, a crowded web; `focusLineUnplaced` is counted) the readout (§4) says the line in words, in the
  same frame, its title the longest wording. Before, the line was left out and only the ring and the inspector said
  the focus (e2e `focusLineSaid`: the line in the key or in the readout, at every focus shot and in state coverage).
  **Delta (S17, fix 1; C21 in full)**: the spoken list, and so Copy as text, gain the line too, after the ends: `House
  9 focused: Jupiter, lord of 9 and 12, in 10.` (unit: a state where `placeFocusLine` finds no corner, the readout's
  line and the spoken list's last line). **Delta (S17, fix 2)**: there the graha is named in full, as every row line
  names it (`lord Jupiter`); a screen reader says `Ju` as a syllable. The drawn line and the readout keep the
  abbreviation. **Delta (S17, wave 3, review 2)**: the readout is in the accessibility tree, so its line is said as the
  spoken list says it: the drawn wording (`Sa, lord of 8 and 9, in 11`) is `aria-hidden`, and the same wording with the
  graha's name (`Saturn, lord of 8 and 9, in 11`) stands beside it, visually hidden, as the mini nodes' numerals and
  the note's words do (§4). e2e `focusLineSaid`: where the line is the readout's, it is said with the graha's name and
  otherwise word for word as drawn (the sample chart's bhāva 9 at 1280, Devanagari labels, state coverage).
- The rule line: `f(X) = the bhāva where X’s lord sits · whole sign · counted inclusively · nodes: no lordship` (and,
  where a class word is drawn, `· an exchange classed by its two bhāvas`, PD 6.32's rule, with no `(convention)` since
  wave 4, C91; **delta (S17, fix 2)**: T1-08's
  `bhāva of X’s lord` reads, to a jyotiṣī, as the bhāva the lord rules, the misreading review 2 took out of the short
  form; the long form is what the rule's title, its spoken line and Copy as text carry, so they said `bhāva of X’s
  lord` while the face said `where X’s lord is`; it now says where the lord sits, as the key's thread does; unit and
  e2e: the rule's title holds it); short `f(X) = where X’s lord is`
  (**delta (S17, review 2)**: the earlier `f(X) = X’s lord’s bhāva` could be read as the bhāva the lord rules; the new
  form is about 3.5 px wider in Inter 10 px, about 136.5 px with `Rule · ` in the 138 px room beside the folded checks
  at 1280, where `bhāva of X’s lord` needs 138.5; e2e reads it on the card at both widths), the source from OV1, no
  tags (**delta (S17)**: the frame is the key's, above; the nodes'
  convention is the rule's last clause, so no tag takes the room the short rule needs); the checks `12 threads ✓ ·
  exchanges = engine ✓` (§7). The kit's ladder (IK `ruleLadder`) sets it: at 1440 and 1280 the checks folded to
  their count (`2 checks ✓`; **delta (S17, wave 3, review 1)**: under C72 the checks fold to a count first, before the
  rule shortens, where this read `12 threads ✓ · 1 more ✓`) and the short rule, each check's words in its title and in
  the spoken line.

## 4. Readout (r2)

Where the chains end (OV2), drawn as the web draws it: each terminal a mini node (its numeral 600 10 px in a 1.5 px
inked rim; a lord at home with its loop; **delta (S17, fix 2)**: during a follow the bhāva it stands on, which the
drawing rings in the accent, has the accent rim, so the readout and the drawing mark the same bhāva; the start is not
marked, as the drawing does not mark it; unit: the follow's pieces mark the chain's last node, at every rung), the arrow and the exchange mark drawn (Inter has neither), 11 px `--text-3`,
one line, never an ellipsis. **Delta (S17, green)**: the ladder counts what it draws: each separator its `·` and its
5 px margins (the chart caption's, chart.css `.chart-h .r2 .sep`; it was 6 px here, and counted as ` · `, 9.4 px for
15.2 drawn), the arrow and the exchange mark their 10 and 11 px boxes and 2 px margins (counted as 10 and 11), a lord
at home's loop its drawn width (the rim and `2·rl − 2`, counted as 9), a word space at either end of a run (`Ends: `,
`Follow: `, `lead to `, ` lord at home`) a word space's advance (`wordGap`: the kit's probe drops a space at a text's
end, IK.md §5, and the green-up's first run drew 6 px more than it counted at rest and 9 px more in a follow). The
readout carries the width it counted (`data-w`); e2e holds the drawn line to it within 1 px at rest and during each
follow. Rungs, the first that fits: 0 `Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2`; 1 drops
`bhāvas`; 2 drops `exchange` after a class word; 3 drops `Ends:`; 4 writes the count compact (`11 of 12 → 2`). Its
title is the whole sentence; `data-text` is the rung's text. **Delta (S17, fix 1)**: eight rungs, so a long chart
narrows instead of being cut. The fifth rung's line was clamped to the last rung whatever its width, and a 4-cycle
(Delhi 7 Nov 1964 10:00, `Ends: 3 ⟲ · 9 → 11 → 10 → 12 → 9 · 10 of 12 bhāvas lead to 9 → 11 → 10 → 12`) ran past its
line at 270 and 324. Now: 4 also writes, where all twelve lead to the one end, the count and the end in one (`all 12
→ 9 ⇄ 11 Mahā`); 5 names the convergence's cycle by its kind where it is the only cycle (`10 of 12 → the
cycle`; an exchange's two mini nodes are narrower than `the exchange`, so it keeps them); 6 writes each cycle as its
length (`cycle of 4`); 7 the counts alone (`2 ends · 10 of 12 lead to one`), the ends left to the inked rims, the
title, the spoken list and Copy as text. **Delta (S17, wave 3, review 1)**: nine rungs. A new 7 drops each exchange's
class word, its convention and `exchange` with them, the exchange's mini nodes and mark kept (`9 ⟲ · 3 ⇄ 12 · 9 of 12 →
3 ⇄ 12`); the counts alone are 8. On Delhi 1999 at 1280 the readout fell from the class-worded rung (about 305 px) to
the counts alone and named no terminal, with about 50 px of r2 still free beside `1 not drawn` (run
`S17-w3-b2rev1-r1`, shot 338). At 7 the class is stated by the title, the spoken list and Copy as text. **Delta
(S17, wave 4; SCOPE C86 option (b), C91)**: still nine rungs; 7 changes where an exchange's class word stands. There
the class word outranks the counts clause: 7 draws the terminals alone, each as at 6, the class word kept (`9 ⟲ · 3 ⇄
12 Dainya`, Delhi 1999; `9 ⇄ 11 Mahā` on the sample chart, where all twelve lead to the exchange), and leaves the
convergence's count (`9 of 12 → 3 ⇄ 12`, or `all 12 →`) to the title, the spoken list and Copy as text. The class is
a traditional name, while the threads already draw the count. A rung that gives up the counts clause leaves no label
out, so the note gains nothing. Wave 3's 7, which dropped the class word and kept the counts clause (`9 ⟲ · 3 ⇄ 12 ·
9 of 12 → 3 ⇄ 12`), is gone where a class word stands: it is wider than the new 7 by the counts clause less the class
word (about 80 px on Delhi 1999), so it could never be the first rung to fit. Where no exchange has a class word (the
reference chart, the cycles, every web from the Candra lagna), 7 is as it was (each wordless exchange without
`exchange`, the counts clause kept), and so is 8, the counts alone. A follow's ladder keeps the end's class word: its
rungs 7 and 8 draw as 6. Unit `C86: the class word outranks the counts clause` (the rungs on Delhi 1999, the sample
chart and the Candra lagna web of Delhi 2000; wave 3's 7 wider than the new one), and `S17 review #21, C86` (Delhi 1999:
at 270, the 1280 slot, its chip drawn and nothing left out, so no note, and rung 7 in every room from its width to
just under rung 4's; at 216, where the key's tag line has no corner, rung 7 and `+1` after its class word; a follow's
end keeps `Dainya` at every rung). Where none fits (a room under the card's least width), the line is left
empty, never clamped to a rung wider than its room; its words stay in its title, the spoken list and Copy as text
(SCOPE C21). Unit: on the cycle charts (Delhi 1 Jan 1950 00:00, the cycle 4 → 5 → 12; Delhi 7 Nov 1964) the chosen
rung fits and every earlier rung does not, at 324, 270 and 218. **Delta (S17, fix 1)**: a convergence onto an exchange
draws the exchange mark between its two mini nodes (`9 of 12 bhāvas lead to 3 ⇄ 12`, said `3 and 12`); it drew the
nodes side by side, read `lead to 312` (Delhi 22 Dec 1999 11:00). A cycle's members are joined by the arrow. The
title and the spoken ends say a cycle by its members (`lead to the cycle 4, 5, 12`). **Delta (S17, fix 1;
INSTRUMENTS §1.10, SCOPE C23)**: every figure the card writes follows `display.format.numerals` through the shared
`citedNumerals`: the mini nodes, counts, the titles, the spoken list and Copy as text, the node labels, the drawing's
name, the check labels and their words, and the rule's source (its citations, `BPHS 24`, `PD 15.4`, `yogas §3.16`,
kept as printed). It wrote Latin figures beside Devanagari ones (`११ of 12`). **Delta (S17, review 2)**: each mini node carries its
numeral for a screen reader (visually hidden beside the drawing), so the readout is said with every bhāva it draws
(`11 of 12 bhāvas lead to 2`, `9 and 11 Mahā exchange`), never `lead to` with no target.

During a follow (§5) the readout is the follow's (T1-08 Motion: "at a terminal cycle the readout announces it"): the
chain so far as mini nodes joined by the drawn arrow (a lord-at-home hop is the node's loop, not a second node), and
once the chain has reached its end, after `·`, `ends:` and its terminal as the rest readout draws it, a lord at home
with `lord at home`. Rungs, the first that fits: 0 `Follow: 1 → 10 → 2 ⟲ · ends: 2 ⟲ lord at home` (**delta (S17, review 3)**: the
end's mini node is said as its numeral alone there, so a screen reader hears `lord at home` once, not `2, lord at home
lord at home`; at the other rungs the mini node says it); 1 drops `lord at home`; 2 drops `exchange` after a class word; 3 drops `Follow:` and `ends:`; 4 shows only the bhāva reached (`at 2 ·
2 ⟲`); 6 a cycle by its length. Its title is the live region's sentence (`followSaid`). **Delta (S17, fix 1)**: a lord
at home is said once at the end at every rung: the chain's last mini node, the same bhāva as the end's, is said as its
numeral alone where the end says it (it was said `2, lord at home` beside `ends: 2 ⟲ lord at home`). A cycle's end
names its members (`the chain ends in the cycle of houses 4, 5, 12`).

With a bhāva focused whose focus line has no corner in the key (§3), the readout is that line at its longest wording
that fits (`data-focus` the bhāva).

**Delta (S17, wave 3; SCOPE C21, C64, C66): the note of what the drawing left out.** A word the drawing has no place
for is never dropped silently. The base layout lists what it leaves out, in this order: each count tag
(`tagsDropped`: `the 8th tag of house 3 (its lord in 10)`), each class word that found no place (`chipsDropped`:
`Mahā, the class word of the exchange of 9 and 11`; until wave 4 also one the readout could not state with its
convention, `chipsUnstated`, C66, which §3's wave-4 delta removes), each key line (`keyShort`, `keyDropped`: `the key’s thread line (to where its
lord sits)`, `the key’s tag line (lord sits 6th / 12th from its bhāva)`), the frame (`frameDropped`: `the frame (from
Lagna · whole sign)`) and each block of grahas (`overflowChips`: `the grahas of house 4 (Sun and Mercury)`). r2 then
holds the readout, the separator and the kit's note (`kit/leftOut.ts`, IK.md §6) at the first of its rungs that fits
beside the readout: `Not drawn for want of room: <a>; <b>`, `N not drawn for want of room`, `N not drawn`, and last
`+N`, which never gives way (C64). The note's title is the words (`leftOutText`), and the spoken list and Copy as text
end with them. The readout sets its rung in r2's room less the separator and `+N`, so the readout gives way before
`+N` does, at rest, in a follow and with a focus line. The focus line
left without a corner stays the readout's (§3, C66). No fixture and no Delhi chart leaves anything out under Latin
numerals (unit T-AUDIT; **delta (S17, wave 3, review 2)**: under Devanagari numerals, whose ordinals are words, the
reference chart and its unknown-time twin leave their `twelfth` tag on 3 → 2 out at 324 and 270, and the polar place
its two `twelfth` tags on 6 → 5 and 12 → 11 at 270, in the units' measure; in the browser the reference chart's tag
stands at 1440 and is left out at 1280: §3, unit `the key’s tag rows name the tags drawn`); on random charts the note is how the remaining cases are stated (§11, the sweep), on C21's terms. Unit
(**delta (S17, wave 3, review 1)**: this cited `C21: what the drawing leaves out is listed …`, a name no test has):
`the layout lists each count tag, key line and the frame it leaves out, in words, as many as it counts` and `the spoken
list (and so Copy as text) ends with the words; the note takes the kit’s rungs, +N last and never dropped (C64)`;
e2e: the note, its title and the spoken list on a chart that leaves a tag out. **Delta (S17, wave 3, review 1)**: at
rest the readout sets its rung in the room less the separator and `N not drawn` wherever the rung that fits there
states what the rung in the room less `+N` states (the same terminals named, and, since wave 4, the class word and
the counts clause where that one has them), so it gives up only words such as `Ends:` and `bhāvas` (`restRoom`); else
in the room less `+N` as above. A
bare `+1` after `all 12 bhāvas lead there` read as `12 + 1` (Chennai 1989 at 1440 and 1280, run `S17-w3-b2rev1-r1`,
shots 340 and 342, the readout at rung 0 with 22 px spare), while Delhi 1999 beside it said `1 not drawn`; it now
reads `4 → 6 → 12 → 4 · all 12 lead there · 1 not drawn` (units, 324). Where only a rung that says less would make
the room, `+N` stays, and wherever the note stands short of its words (any rung after the first), its words follow it
for a screen reader (visually hidden; the drawn note `aria-hidden`), as the readout's marks carry theirs, so `+1` is
never heard after a count it could be taken as part of. Unit `S17 review #10` (Chennai 1989 at 324 and 270: `+1`
in the `+N` room, `1 not drawn` beside a rung with the same terminals); e2e: the note's text a rung of its words, and
beside a short rung its words for a screen reader. **Delta (S17, wave 4; SCOPE C86, ruled)**: Delhi 1999 at 1280 drew
`9 of 12 → 3 ⇄ 12 · +1` (review 2, run `S17-w3-b2rev0-r2` shot 338), where the eye can take `+1` with the `12`
before it. Review 2 asked the lead for a ruling. C86 takes option (b): the class word outranks the counts clause (the
new rung 7 above, `9 ⟲ · 3 ⇄ 12 Dainya`), and C91 drops `(by bhāvas)`, so the chip is drawn (§3) and the note has
nothing to say there. C86's guard for every instrument: no drawn `+N` after a figure on its line. So, in every state,
a readout whose rung in the room less `+N` ends in a figure (a mini node, a figure such as `cycle of 4`, or a focus
line's `in 10`) is set in the room less `N not drawn` instead, even where that rung says less; a readout that ends
in a word (`all 12 lead there`, `Dainya`) may stand before `+N`. At rest that comes first, then the rule above. In a
follow and with a focus line the same choice is made on their own ladders (`followRoom`, `focusRoom`), where before they always
took the room less `+N`. The kit's audit (IK, `plusAfterFigure`) reads only the card's HTML text runs, not the
readout's mini nodes, so this rule is stricter than the audit, and its unit carries it (`C86: no +N after a figure`:
every fixture and Delhi chart at 324, 270 and 218 with a note of one to three items, at rest, in each follow and
with each focus line, the drawn pieces before `+N` never ending in a figure).

## 5. State and motion

- **Delta (S17, fix 2)**: Follow's start with a graha selected is the bhāva it stands in, in the web's reference; the
  Lagna's is bhāva 1 from the Lagna. Counted from the Candra lagna the Lagna is undetermined and names no bhāva (bhāva 1
  there is the Moon's sign), so F starts where it does with nothing selected, bhāva 1, and its words say why: `Follow
  from house 1 (the Lagna is undetermined, so from the Candra lagna): …`; the Tab stop does not move for it (unit
  `followStart` and `followSaid` under the Moon's reference).
- Hover (a graha hovered here or in a companion; none during a follow): the hovered lord's threads and loop 1 px solid
  `--accent`, their heads too; a thread to or from the focused bhāva keeps the focus's look. **Delta (S17, green)**:
  the prototype's look. They were 1.5 px `--accent-line`, whose 60 % tint on the light chart fill is 2.6:1, under the
  3:1 a mark needs and fainter than the plain threads it was to light (`--accent` is 5.5:1 there).
- Reveal: a change of focus or hover fades in what it adds (opacity 0 to 1, `--dur-fast`, `--ease-enter`) and fades
  out what it takes away (1 to 0, `--dur-quick`, `--ease-exit`), opacity only; nothing on the first draw, a new chart
  or a follow's hop, and nothing under reduced motion.
- Focus (a bhāva selected, here or in a companion): the node's ring 2 px accent and its outgoing thread 2 px accent
  (R12, replacing T1-08's 1.5 px); the threads arriving at it 1 px `--text-1` in every scheme; the focus line in the
  key. Nothing else dims. **Delta (S17, green)**: the prototype keeps the arrivals `--text-1` in every scheme. The port
  drew them `--text-2` in the dark scheme, 1.5:1 against the plain threads' `--text-3`, and the same ink as the plain
  threads under dark Increase Contrast (`--text-3` is `--text-2` there). Under Increase Contrast the plain threads step
  to `--text-2`, so the arrivals stand 1.4 to 1.5:1 from them, not 3:1: two inks that each stand 3:1 on the chart fill
  cannot also stand 3:1 apart (the green run: 3.01:1 apart light, 2.66:1 dark, 1.5:1 and 1.44:1 under Increase
  Contrast; the arrivals 15.9 to 21:1 and a hover 5.49 to 10.7:1 on the chart fill). The ink is an emphasis, not the signal: an arrival is told by where it ends, its head on
  the ringed node.
- Each state's arrowheads are by its stroke weight (R12; **delta (S17, review 3)**: every state head was drawn 6 × 4):
  the focus and follow threads 6.5 × 4.5 (2 px), a hovered lord's and the arrivals 5 × 3 (1 px), a loop's head too;
  never smaller than the base thread's own (an arrival or a hover on an exchange's 1.5 px strand keeps its 6 × 4 head).
  Unit `R12 heads by stroke weight in every state`.
- Follow (`F`): one hop per press along `paths[start]` (OV2), the start the focused bhāva, else a selected graha's bhāva
  (counted from the web's reference; the Lagna's is 1), else 1. The travelled threads stay accent; a ring stands at the
  current node (`data-follow` its bhāva). **Delta (S17)**: the dot is drawn only on the thread, never inside a node's
  disc (its centre within ν of a node's), where it would stand on the numeral; so at rest no dot is drawn (the
  prototype draws it under the nodes and drops it on arrival). Past the chain's end a press starts again. The hop is DERIVE (`--dur-explain`,
  `--ease-standard`; no other easing, R12): the dot (r 3; a bead, chart fill with a 1.5 px accent rim, the
  prototype's, so it reads on the accent thread it runs along) runs the thread from node to node; the committed scene
  is the state at the new hop. Each frame is the state scene at the hop's progress p: the travelled threads whole,
  the running thread drawn to the dot, its head only once it is whole, the ring at the node left until the dot
  arrives; p = 0 is the state the hop leaves and p = 1 the committed scene, mark for mark (unit). Reduced motion: each hop is one discrete step. A polite live region says the hop
  (`Follow from house 1: 1 to 10 to 2`, and where the chain ends, what it ends in); the readout shows the same on
  screen (§4). **Delta (S17, green)**: both say a hop once its dot has arrived (the tween's commit; at once under
  reduced motion), as the prototype announces at the hop's end; until then they say the follow the hop left. They
  said it at the press, a whole `--dur-explain` ahead of the dot. A press while a hop runs hands the motion over, and
  the readout then shows the hop handed over as reached. **Delta (S17, green)**: a press past the chain's end starts
  again from what is on screen: the old chain's marks (its travelled threads and heads, their words' knock-outs, its
  ring) fade out over the first hop of the new one (opacity 1 − p in each frame, gone at p = 1), as the prototype's
  ghost; before, the first frame dropped them at once (a jump cut between the strips `follow-4` and
  `follow-again-1`). **Delta (S17, fix 1)**: the restart is never inert. On a one-hop chain (a lord at home: the
  reference chart's bhāva 1, the default start) the restart is the follow on the bus already (`follow-1-1`), so the
  bus did not change, nothing moved, nothing was said, and the press stayed pending until a label, numerals or style
  change played a hop nobody pressed. A restart now replays its hop whether the bus changes or not, and the live
  region says it as a restart (`Follow again from house 1: 1, stays in 1 (lord at home); …`), re-set even where the
  words are the same, so it is heard again; a change of labels or numerals plays no hop. e2e (motion on): `F` twice
  from bhāva 1 on the reference chart draws a hop and a new live text, and a label switch after it draws none.
- A focused or travelled thread passes under the words on it as the rest do: an exchange's class word or a count tag
  that an accent or inked thread runs under is drawn again above it, its knock-out (and a tag's outline) whole, so no
  thread crosses a word in any state; in a hop's frames the running thread and the dot pass under it the same way.
- The follow is the tab's (R-Q): the bus mode `follow-<start>-<hops>`; a view or tab switch and back draws it at rest.
- **Delta (S17, review 3)**: a selection made during a follow (a node clicked here, a bhāva or a graha selected in a
  companion) ends it, so the web draws that focus (ring and outgoing thread) and the next `F` starts from it (T1-08
  Interaction). A running hop is cancelled. A follow restored from the tab is kept. e2e: follow two hops, click node 7,
  the ring on 7 and no follow ring, then `F` follows `paths[7]`.
- Esc: ends the follow, then clears the focus (e2e: after a follow from a focused bhāva, the first Esc leaves the
  focus ring and no follow ring, the second leaves neither).
- **Delta (S17, fix 1; WCAG 2.1.1, 2.1.4)**: Follow is also the palette's command `Follow the lords’ chain` (`…: the
  next hop` during a follow, `… again` at its end; its detail the start, `from bhāva 6`), registered while the web is
  drawn, so it is reached with single-key shortcuts off (D29) and by pointer (the toolbar's Command palette). The
  prototype's Follow/Restart button is not ported: r1 has no room beside the chip row and Copy at 1280 (§1), and r2 is
  the readout. e2e: under D29 the command starts and advances a follow (by the palette's keyboard), and a pointer
  click on the toolbar's palette button and on the command does too.

## 6. Keys and accessibility

One Tab stop over the twelve nodes (roving): ← → ↑ ↓ move, Home End to 1 and 12, Enter or Space focus the bhāva (or
clear it), `F` follows (gated by D29), Esc as §5. **Delta (S17, green)**: the Tab stop follows the focused bhāva, else a
selected graha's bhāva (as Follow starts, §5), when either changes, here or in a companion, so Tab returns to it; it
stayed where the arrows last left it. **Delta (S17, fix 1)**: with single-key shortcuts off, Follow is the palette's
command (§5); Enter after an arrow still focuses the bhāva (e2e: → then Enter under D29 presses node 2 and selects its
sign in the D1 card). e2e: each key's landing (→ ↓ next, ← ↑ previous round the ring, End 12, Home
1), Space as Enter and a second Space clearing, the Tab stop after a bhāva chosen in the D1 card, and D29 (F inert,
the arrows still acting). **Delta (S17, wave 4, review 2)**: the card's heading (`.chart-h`) holds other widgets (the
slot's picker and its ⌄ menu, Copy as text), and a key typed there is theirs: `F` and Esc act from the drawing and the
rest of the card only. Before, `f` typed in the open ⌄ menu (which has no type-ahead) or on the picker's chip bubbled
to the card and started a follow behind the menu, and Esc on the chip cleared the web's focus. e2e: `f` on the web's
chip and then in its open ⌄ menu draws no follow ring, leaves the readout at rest and the live region silent, and the
menu stays open with the focus in it. The shortcuts sheet's group `Bhāveśa Web` lists them. Each node's
target is outlined (its ring is its focus ring) and named `House 7, lord Saturn in house 5, 11th from 7`. The drawing:
`aria-roledescription="lords' web"`, its label `Bhāveśa of the D1 from Lagna; chains end at house 1 and house 2 (lords in
their own house)`, described by the spoken list (the frame, twelve rows, the ends), which is Copy as text, line for line.
**Delta (S17, fix 2; IK.md §11)**: the spoken list is the drawing's details (`aria-details`, set by the kit's
MeasuredMount from the `SpokenListId` the card provides), a visually hidden list in the accessibility tree that a screen
reader reaches line by line, each line's Devanagari runs and IAST words tagged (`ScriptTxt`); never its description
(`aria-describedby`, which Chromium flattens and cuts after about a hundred nodes), and never `aria-hidden`, which kept
it from a screen reader. **Delta (S17, fix 2)**: a node's keyboard ring is the prototype's cursor ring (`ringR`): 2 px
accent at ν + 14.5, 3 px outside every arrowhead arriving at the node (6.5 px at the focus's weight) and a loop's apex
(ν + 11.5), broken 1.5 px clear of every word in its way (the occupant blocks, the tags and chips, the numerals, the
key's lines); the target's box stays ν + 2. At ν + 2 it stood 2 px outside the selection's ring (2 px accent on the
rim), the same stroke, so after Esc cleared the selection the node the keyboard was on still read as selected (unit:
the ring's radius and its clearance from every word, every state, size and direction; e2e: after Esc clears the
focus, the keyboard's ring 10 px or more outside the rim and no selection ring, in light, dark and Increase
Contrast). **Delta (S17, wave 3; IK.md §16 `focusSweep`)**: the ring's line keeps outside every word's box grown by 2.5 px
(`RING_CLEAR`), on either axis, so its 2 px line's ink stands 1.5 px clear, the prototype's 1.5, and no point of it
comes within 2 px of a word's box, which the kit's focus sweep fails (a text within 2 px of the ring's line, the
target's own held whole aside). At 1.5 px from the box, measured as a distance, run `S17-w3-r1` failed the sweep at
1280 × 720, 1280 × 800, 1366 × 768 and 1440 × 800 on the reference chart (the ring of bhāva 2 by `Ma` and `Me`, of 3 by
`Ke`, of 5 by `Sa`, 1.5 to 2 px off their boxes). Unit: the ring's least distance from every word's box on its farther
axis is at least `RING_CLEAR` and more than 2 px, every state, size and direction. A state's focus line (§3) is a word
the base's rings were not broken around, as a state adds no hit target and changes none (IK.md §4), so it keeps outside
every ring grown by `RING_CLEAR` itself: run `S17-w3-r2` failed the sweep at 1366 × 768 with bhāva 5 focused, the
keyboard on bhāva 12, its ring through `Ma lords 5, 10; in 2` (unit: every focus line drawn, every state, size,
direction and focus, `RING_CLEAR` or more from every ring as its path draws it). **Delta (S17, wave 3, review 1)**: a
ring broken around the words in its way keeps half its circle or more (`RING_KEEP`, 180°), so it still reads as a
ring: the base's key lines, which the rings are broken around, stand only where every ring keeps it (§3; the polar
place's frame at 270 left bhāva 6's ring 156°). Unit: the ring test's least ring, every state, size and direction,
180° or more.

## 7. Checks (fail closed)

`12 threads`: the engine gives 12 rows in order, each lord's house in range, its count and own-house flag consistent.
`exchanges = engine`: the exchange terminals equal `bhavesha.exchanges`, whose lord pairs equal the present
`parivartana.*` items' participants, and a `yogaKey` names its item. A failed check withholds the web (the kit's
Withheld, naming the check and the numbers; the companions in the D1 chart and the Grahas table). **Delta (S17, fix
2; IK.md §7)**: its closing sentence is the host's own, `The D1 chart and the Grahas table are the engine's output.`
(`The Candra lagna chart …` under the Moon's reference); the kit's string form made it `The table in the D1 chart and
the Grahas table is the engine's output.` (unit: a failed check's whole sentence).

## 8. Companion link (T-LINK)

A node's click or Enter selects the bhāva in the chart the web counts from (`ov-D1`, or `ov-moon` under the Moon's
reference), whose card fills it and whose inspector opens Bhāva X. A house selection the web may show
(`selectionVisibleIn` under `display.sync.selection`) focuses the node `mappedSign` gives under
`display.sync.houseMapping` (**delta (S17)**: the earlier text took the same sign only): with `own-lagna` (the
default) the bhāva of the same number counted from the web's reference, with `same-sign` the bhāva of the selected
sign. So bhāva 1 chosen in the Candra lagna card focuses the web's node 1, or under `same-sign` the node of the Moon's
sign; with selection sync off another chart's selection focuses nothing. Hovering a node or a thread (an 8 px pointer band over the middle 60 % of each thread) hovers its
lord, whose Grahas-table row takes the hover wash (`tr.hov`); it selects nothing.

## 9. Unknown birth time and polar (R-N, R19, R-K, R-U)

- Every sign held over the day: the engine counts from the Moon (`reference: 'moon'`); the key's frame reads `from
  Candra lagna` / `Lagna undetermined`; no class word on an exchange; the occupants are a listing (no degree) in graha
  order, titled `graha order: birth time unknown` (C80, §2); the link goes to the Candra lagna card.
- A sign that changes during the day: the engine gives no table; the card's body is the unknown-time banner's words
  (the engine's `TIME_UNKNOWN` message), with no drawing and no rule line. **Delta (S17, review 2)**: the banner says
  the time-dependent facts are marked, and nothing on the card is, so a second line names why the web is absent, from
  the engine's `unknownTime.moonSigns` (formatting only: each sign's abbreviation, the time it ends on the birth day's
  clock as the inspector's Moon sign row writes it): `No lordship web: the Moon changes sign during the day (Aq until
  20:04, Pi after), so neither the Lagna nor the Candra lagna holds.` (Chennai 16 Mar 1980). The spoken list is the
  two lines. **Delta (S17, fix 1)**: a date (`1980-03-16`) and each clause of the reason's parenthesis (`(Aq until
  20:04,`, `Pi after)`) wrap as a whole (`.bw-nw`): the banner split its date at a hyphen (`1980-03-` / `16`) and the
  reason `Pi` from `after` at 1280 (e2e: the date's characters share one line box at 1440 and 1280, light and dark,
  and the clauses theirs). The banner's figures follow the numerals setting as the S1 banner writes them
  (`messageNumerals`).
- **Delta (S17, review 3)**: the reason follows the engine's own rule (engine/bhavesha.ts `SIGN_KEYS`, IR-OV §4.1: no
  table while any of the nine grahas changes sign during the day), so it names every graha whose `bodies.<P>.sign` is
  in `chart.indeterminate`, the Moon first. The Moon as above. Another graha with the signs at the ends of its day's arc
  (`unknownTime.arcs.<P>`: `Ta to Ge`; `between Ge and Cn` where it stations that day): a lord, `the Sun changes sign
  during the day (Ta to Ge), so the bhāva its lordship reaches is not one fact`; a node, which lords nothing, `so the
  bhāva it occupies is not one fact`. Where only another graha changes sign the Candra lagna holds, and the reason does
  not claim otherwise. Parts are joined by `; `. Chennai 15 Jun 1987 (the Sun only): `No lordship web: the Sun changes
  sign during the day (Ta to Ge), so the bhāva its lordship reaches is not one fact.`; Chennai 14 Apr 1987 names the
  Moon, then the Sun (unit `S17-A2 unknown time, a graha other than the Moon changes sign`). Before this the reason was
  null there, and the card said only the banner's words, which say the time-dependent facts are marked.
- **Delta (S17, fix 2)**: with no table the card states the frame it holds: r2 (empty before, a 15 px gap above the
  well) shows the prototype's caption under an undetermined Lagna, `Lagna undetermined`, in the readout's type, and
  the name's title reads `Bhāveśa भावेश · Lagna undetermined`; it fell through to `from Lagna · whole sign`, a frame the
  card itself says does not hold (`no lordship table` where the engine gives none with the time known). The well is one
  ink, `--text-3`, as every empty well (the reason was `--text-2`, brighter than the banner above it, against the
  reading order). e2e: the caption, the title and the two paragraphs' ink in the banner state; its shot is taken at
  rest, before Copy as text's 1.2 s `copied` window. **Delta (S17, wave 3, review 1)**: every shot of the card (and of
  the Overview around it) waits for Copy as text's `data-state="idle"` (`shotAtRest`, up to 4 s): shots after a press
  (the left-out, `hi` and numerals shots) and after a tab shown again within the window (CopyAsText restarted it on
  re-show until IK's fix, §10) showed its ✓ (run `S17-w3-b2rev1-r1`, shots 342, 351, 372, 373, 382, 384 and 385); the
  step's last check is that no shot was taken otherwise. The wait stays: a shot straight after a press is within the
  1.2 s whatever the re-show does. **Delta (S17, wave 3, review 1; SCOPE W16)**: the caption's
  `undetermined` is in the shared Varies mark (`<span class="vy">`, its title `LAGNA_VARIES_TITLE`), as the key's
  frame word is (§3); it was plain text (run `S17-w3-b2rev0-r1`, shot 345). Unit: the server-rendered banner's
  caption; e2e: the mark and its title in the banner state at 1440 and 1280, light and dark.
- **Delta (S17, review 3)**: the two lines stand in the DESIGN empty state (shell.css `.empty-well`: the sunken well
  with its faint ring, the 14 px clock icon), centred in the body box the web would fill (T-STATE "fails closed with the
  DESIGN empty-state"); they were two bare paragraphs at the body's top left. e2e: the well, its ring and icon, its
  centre within 1 px of the body's.
- Polar: the web counts from the engine's D1 Lagna; the key's frame reads `polar Lagna · whole sign` (§3).
- The card registers the kit's noon scan; it writes no noon value. A mean node's motion is the same all day (oracle,
  Chennai 23 Aug 1987: −0.0529920° a day at 00:00, 04:52, 12:00 and 23:59), so under `nodes.type = 'mean'` the scan
  passes Ra's and Ke's Motion as a value that holds. **Delta (S17, green; SCOPE C15)**: that rule is one rule,
  planetFacts `cellVaries(chart, p, 'mot')`, false for Ra and Ke under mean nodes; the Grahas table reads it alone (its
  own override is gone), and the kit's `noonScan` applies it (IK, landed), so the card registers the kit's scan as it
  is, with no filter of its own (`motionHolds` and the card's filter are gone; unit `a mean node’s daily motion holds
  all day …` reads the scan).

### 9.1 The Grahas table (`PlanetTable.tsx`, from S1; IN-sandhi §10's request)

- Owns reads the engine's table (`bhavesha.houses[].lord`), never derived. Under the Moon's reference the entries hold
  all day (not marked) and the header reads `Owns (Candra)` (`Candra` in `lang="sa-Latn"`; its title says they are
  counted from the Candra lagna, and the spoken words `, counted from the Candra lagna`). With no table under an unknown time, a graha's Owns reads `undetermined` in the
  Varies mark (R-U); the Lagna and the nodes read `—` at every time.
- Under an unknown time the Longitude cell prints the graha's day range (`unknownTime.arcs`, planetFacts `arcShown`:
  a path's ends joined by the shared SVG arrow, ` to ` in a copy; one value where both ends print alike; a range with
  stations low to high with an en dash, their instants in the title), never the working moment's degree (R-K); the
  Lagna's reads `undetermined`; Motion / day reads `undetermined` (no day range of the motion yet). Each keeps the
  Varies mark. A mean node's Motion / day holds all day (§9, `cellVaries`): it prints, unmarked. **Delta (S17, wave 4;
  IK.md §9, IK's request)**: a station day's range whose two ends print alike reads as its one value, as a path's does
  and as the kit's `lonShown` writes it: Jupiter at Chennai on 28 May 1981 (time unknown) stations within
  `Vi 6°51′06″`–`6°51′11″`, and the cell read `Vi 6°51′–Vi 6°51′`; it reads `Vi 6°51′`, the station's instant still in
  the cell's title. **Delta (S17, wave 4, review 1)**: the title states the one value as the cell does, `Sidereal
  longitude over the birth day Vi 6°51′ all day, station at 00:06` (as a path's whose ends print alike), never the
  range from a value to itself it kept (`Vi 6°51′–Vi 6°51′, station at …`; planetFacts `arcText`, U3's, §10). Where the two ends differ, the drawn form (a path's ends and arrow, `Le 9°12′ → Le 9°05′` for
  Jupiter at Chennai on 16 Mar 1980, or a station day's range, Mercury's at Chennai on 17 Feb 2020, with its en dash) is
  `aria-hidden`, and the kit's `lonSpoken` stands beside it for a screen reader, left out of a selection as the
  table's `none` is (`SrText`): `from Siṃha 9 degrees 12 minutes to Siṃha 9 degrees 5 minutes over the birth day`, a
  range `between … and … over the birth day`. An en dash said as nothing or `dash`, and the figures' `°′` marks, told a
  screen reader none of it. Unit: `the Grahas table under an unknown time`, the station day's Jupiter and the 1980
  Jupiter (`a station day’s range whose ends print alike reads as its one value …`), and the title's one value apart
  (`U3 request, planetFacts arcText: …`; wave 4, review 2 split the two, so the table's own cell was held green while
  U3's change was pending; it landed in wave 5, §10).
- **Delta (S17, wave 4; SCOPE C65, S16's request)**: the State tags' titles name the tradition's term in the label
  mode's script, as the Sūryāntara dial's day tags do (its `flagName`, which the table now calls): `Combust (अस्त): …`
  and `Retrograde (वक्री)` under Devanagari labels, `Combust (asta): …` and `Retrograde (vakrī)` otherwise. Unit: the
  table's tag titles under both scripts. **Delta (S17, wave 4, review 1; R-K, U3 §3.1 "One distance from the Sun")**:
  under an unknown time the C and Yd titles state no figure of one moment. The distance from the Sun and a war's
  separation are continuous over the day (unknown-time UT-7.2 keeps them outside the `dignity.combustion.<P>` and
  `dignity.yuddha.<P>` keys, so the tag's own mark never covers them), and the titles gave the working moment's: on
  Chennai 23 Aug 1987, time unknown, Ma's read `Combust (asta): 0°40′13″ from the Sun, orb 17°` and `Graha yuddha with
  Śukra, 0°40′09″ apart: lost`, while over the day Ma runs from 0°50′ to 0°30′ from the Sun and from 0°58′ to 0°22′
  from Venus (the engine's arcs: Ma 126.280° to 126.916°, Ve 125.309° to 126.548°, Su 125.445° to 126.409°). They now
  read `Combust (asta), orb 17°` and `Graha yuddha with Śukra: lost`; the Inspector's From Sun row gives the day's range
  of the distance, and its Yuddha row says the separation `undetermined` in the Varies mark (U3; §10). An orb the engine lists as varying (`dignity.combustion.<P>.orb`: a Mercury or Venus station
  under the retrograde orbs) is followed by the Varies words, as the Inspector marks it. Under the default orbs a graha
  stations well outside them, so this needs wider orbs: Chennai 25 Apr 2024, time unknown, with Mercury's set to 25°
  direct and 22° retrograde, Mercury stations that day 19.6° from the Sun at noon, combust all day, and its C reads
  `Combust (asta), orb 22°, varies with birth time`. With the time known both titles keep their figures. **Delta (S17, wave 4, review 1)**: the other graha of a war is
  named in the label script, as C's term is: `Graha yuddha with शुक्र` under Devanagari labels (it was IAST in every
  script). Unit: `R-K: under an unknown time the C and Yd titles state no figure of one moment`.
- The ranges are wider than one longitude, and `undetermined` wider than Owns: each column whose widest cell is wider
  than it (Longitude, Owns where it reads `undetermined` or its header `Owns (Candra)`, Motion / day) takes the
  difference from the room Dignity, Graha, Nakṣatra · pāda, State, Rāśi, D9, then Kāraka, Bhāva and Lord leave above
  their own widest cells in the label mode shown, in that order (at 1280 the first four leave a few px too few for
  Chennai 16 Mar 1980's ranges and Owns). **Delta (S17, review 2)**: Kāraka, Bhāva and Lord give room too (their cells
  print values, greyed where they vary, in columns set for a known time's widest: `11 → 12`, a sorted header's
  chevron): in English labels the name columns' widest cells are wider (`Moolatrikona`, `Sagittarius`), and at 1280
  the Chennai 1987 unknown-time table was 933 px in its 916 px panel with the six name donors alone (e2e, all three
  label modes at 1440 and 1280, each column's width and widest cell reported). What the donors cannot give widens the
  column and the table, which then scrolls in its wrap as it does below the designed widths, and Motion / day takes
  what the others leave. A cell's width is measured from its drawn boxes and text, its spoken words (`.visually-hidden`,
  whose text runs past their 1 px box) left out. A known-time chart keeps the designed widths.

## 10. Requests (files this package does not own)

- `components/Inspector.tsx` (INT), S17-A5 (§6.9 T-STATE): under an unknown time the graha hero's Latitude prints
  `latLo` to `latHi` in the Varies mark, one value where both print alike, never the noon `bodies.<P>.lat` (today
  line 952 prints `body.lat`); a node's Latitude reads `a node: on the ecliptic` in every state. Motion under an unknown
  time: `undetermined` in the Varies mark, with `direct` or `retrograde` only where `unknownTime.arcs.<P>.stations` is
  empty (the station times where it is not); a mean node's Motion is its value, as the Grahas table prints it (today
  line 925 prints `undetermined` for every graha, so the table and the inspector disagree on Ra's and Ke's Motion).
  The acceptance tests are in `test/ui/instruments/bhavesha.test.ts`, `the inspector under an unknown time (S17-A5:
  §6.9 T-STATE, T-FAIL)`: red until this lands (the Moon's Latitude reads its noon `+3°46′15″` where the day's range
  is `+3°22′49″ to +4°07′09″`; the Sun's Motion has no direction word). The station branch has its own test on a
  station day, Chennai 20 Aug 1987 with the time unknown (every sign holds; Jupiter alone stations, at 02:10 on the
  birth day's clock): Jupiter's Motion must read `station at 02:10` and no direction word (today it reads `undetermined
  · retrograde, varies with birth time · stationary, varies with birth time`), the other grahas their direction word.
  **Landed (INT, green-up)**: the three acceptance tests pass (33 of 33 in the file), and the overview step reads the
  hero's Latitude as the day's range from the engine's ends (`+1°19′01″ to +1°19′03″` dotted as one figure, `north of
  ecliptic` plain; the Sun's one value plain; `a node: on the ecliptic`), where it read the noon figure before.
- `components/Inspector.tsx` (INT): with `overviewSlot2 = 'bhavesha'` the house hero's linked cells (`linked`, from
  `slotV`, lines 2074 and 2078–2085) name no D9 slot cell, since no D9 chart is drawn then (the web's focused node is
  the third slot's answer). e2e: `unknown time, the web in slot 3: the inspector's linked cells name no D9 cell`.
  **Landed (INT, green-up)**: run 2 names none (0 named; run 1 named 1).
- `components/Inspector.tsx` (INT): under an unknown time with Ju focused the hero's combustion line
  (`156°20′–157°27′ from the Sun · orb 11°`, `.hero .pos-sub[data-sub="sun"]`) wraps to two lines, `11°` alone on the
  second, at 1280 in run 1 and at 1440 and 1280 in run 2, beside the day dial (the overview step, which S17 holds:
  `unknown time at 1440, Ju focused`, `… at 1280 …`); keep it on one line (a fit ladder, its long form in the title),
  never a figure parted from its word. **Landed (INT, green-up)**: `from Sun` where `from the Sun` would not fit the
  hero's text column, `orb` and its figure joined by a no-break space; run 3 draws it on one line at 1440 and 1280, and
  the overview step reads either form (`from (the )?Sun`), one line, the dial's words unchanged.
- Landed (S17 under SCOPE C15): `components/planetFacts.ts` `cellVaries(chart, p, 'mot')` is false for Ra and Ke
  under `chart.settings.core.nodes.type = 'mean'` (its `chart` Pick gains an optional `settings`: a span's facts carry
  none and are answered as for true nodes), and the Grahas table reads it alone, so `test/ui/planetTable.test.ts`'s
  greyed-cell count agrees (its expectation follows the rule). The inspector's Motion row is INT's (above).
- Landed (IK): `instruments/ui/RuleLine.tsx` measures nothing while the line is not rendered (`roomOf` null) and picks
  again from the full line when it is shown again. The cause of `Rule` alone at 1440 was an `<Activity>` re-show (the
  Overview hidden behind another view or tab), measured at 0 px, not the room growing as this section first said. The
  e2e card words hold the short rule at 1440 and 1280, and the rule clip is measured on the `what` box (its overflow),
  where the inline run's own width could never show it.
- `instruments/ui/RuleLine.tsx` (IK), regressed in run 2 (the RuleLine of 02:51, `kit/rule.ts` new): the line stands
  at `Rule` alone with room for `Rule · f(X) = where X’s lord is` beside the folded checks: T-TRAD's card words at 1440
  on Chennai and Delhi (run 1 held them), the unknown time at 1440 light and dark, the polar place at 1440 and 1280 dark;
  the same card at 1280 light sets the rule. The rung it stepped down to in a passing layout (a theme switch, a
  resize, a view or tab shown again) is kept once the room returns. e2e: `the rule's words and the frame's stand on
  the card at 1x`, `the key reads the frame together … and the rule line its rule`, `the rule's words stand on the
  card` (each state shot); shots `343-bhavesha-polar-1440-dark.png`, `347-bhavesha-contrast-more-follow-1440.png`.
  Run 4 (the RuleLine as since built) sets the rule in every one of these. The polar place at 1280 still differed by
  scheme, its checks `12 threads ✓ · 1 more ✓` in light and `2 checks ✓` in dark, which this section once put down to a
  rung a passing layout left, `at the same width`. It was not the same width: the dark card stood 303 px beside the
  workspace's held bar and the light 307 px (§1, fix 1), and at 303 the folded checks do not fit beside the short rule
  (at 307 they fit with 3 px over the 6 px gap), so `2 checks ✓` was the RuleLine's right rung. That request to IK is
  withdrawn (fix 1); the width is §1's.
- Landed (IK): `test/e2e/lib/instruments.mjs` `perf(ctx, id, opts)` takes the instrument's own node budget
  (`opts.nodes`). The step passes the web's 300 to T-PERF at rest and in the state coverage's `perf`, and still holds
  each covered mode to it as the mode is entered.
- IK and the lead: R-R's view switch is timed `cold` as `not yet shown in this session`; under `<Activity>` (every view
  stays mounted once shown) a switch away and back only shows the same mount again, so no step's `viewSwitch` times a
  cold mount. T-PERF's first paint here is a real mount (`remount`: slot 3 to the D9 and back to the web), and so is
  the motion step's cold render; how R-R's cold switch is to be met is theirs to rule. **Delta (S17, green)**: the
  card's ids are its tab's (`bw-<tab>-h`, `bw-<tab>-spoken`; one web to a tab; React's own id where there is no tab), so
  a real mount draws the DOM the last one drew: the first green run's T-MOTION held each last frame to a new mount and
  differed only in React's `useId` (`aria-describedby`). **Ruled (SCOPE C59), open to IK**: cold is a first mount;
  `viewSwitch` now fails a re-show, and IK's remount helper `freshTab(ctx, name)` opens the chart's tab anew on the
  Overview, which is the web's own view, so the press of `1` after it shows a mount already made (run `S17-fix2-r2`:
  every run `the drawing shown again by an <Activity>`). Asked of IK: `freshTab(ctx, name, { section })`, the new tab
  opened on another view (workspace `open(chart, { section })` takes one), so `1` mounts the Overview, and the web in
  slot 3, afresh. The step declares `asks: false` (the web reads no engine series; its table is `chart.bhavesha`).
  **Ruled (SCOPE C81)**: IK adds the section option; until it lands the four `each run cold` checks fail, with no
  waiver, and the timed figures are reported as measured. **Landed (IK)**: `freshTab(ctx, name, { section })` opens
  the tab on the view named and fails where the new tab has an Overview panel mounted (`test/e2e/lib/instruments.mjs`),
  so the step's cold run is that call alone (`freshTab(ctx, REF, { section: 'vargas' })`, then `1`); its fallback to
  the Vargas view for a tab opened on the Overview could no longer run and is gone (review 2). The four `each run
  cold` checks pass from run `S17-w3-b2rev0-r2` on (§11).
- Landed (U2, wave 4; SCOPE C80, C100): `src/renderer/src/model/labels.ts` (`cellOrder`, `inGrahaOrder`,
  `GRAHA_ORDER_TITLE`, `GRAHA_ORDER_SPOKEN`): under an unknown time every chart card's cells list their grahas in
  graha order (Su Mo Ma Me Ju Ve Sa Ra Ke) whatever `display.labels.order` says, each such graha titled `graha order:
  birth time unknown`, as the web does (§2), which now takes the title and the spoken sentence from labels. The e2e's
  T-EQ order check against `ov-moon` (Chennai 23 Aug 1987, bhāva 2: the web and the chart `Su Ma Me Ve`; in wave 3 the
  chart drew `Su Ve Ma Me`) is re-run in wave 4 (§11).
- Landed (the hub, wave 4): `src/renderer/src/shell/CommandPalette.tsx`'s Enter runs `enterCommand(commands, query,
  deferred, sel)` (`shell/commands.ts`), ranked against the live query where the deferred list has not caught up. The
  step still waits for the command to be the selected row before Enter. The request as made (wave 3, review 2): Enter runs `cur`, the selected row of
  the list ranked from `useDeferredValue(query)`, so an Enter pressed in the render between a keystroke and the list's
  catching up runs the last list's row: run `S17-w3-b2rev1-r2` filled `Follow the lords` and pressed Enter, which ran
  the stale top row, and no follow started (shot 332). Where `deferred !== query`, rank against the live query for
  Enter (or run nothing until the list has caught up), so a fast typist's Enter never runs a row they no longer see.
  The step now waits for the command to be the selected row before Enter, as `steps/shell.mjs` does for Help.
- Landed (U1, wave 4): `src/renderer/src/state.tsx` `announce` commits the clear at once (`flushSync(() =>
  setLiveText(''))`) and sets the words in the next frame, as asked below; IK's `pressCopy` is unchanged. The request
  as made: `src/renderer/src/instruments/ui/CopyAsText.tsx` or `test/e2e/lib/instruments.mjs` `pressCopy` (IK): the kit's
  `the copy is announced` check heard nothing after 1 of 13 presses in run `S17-fix2-r3` (`the live region took no
  words after the press`) and passed 13 of 13 in runs r1 and r2 with the same card code; a pending debounced
  announcement can overtake the copy's (state.tsx's announce debounce). Queue the copy's words rather than replace
  them, or have `pressCopy` wait out the debounce before it listens. **Delta (S17, wave 3, review 1)**: seen again,
  1 of 15 presses in runs `S17-w3-b2rev0-r1`, `S17-w3-b2rev1-r1` and `S17-w3-b2rev2-r1`, each time the same press:
  the Devanagari numerals at 1280, right after the same press at 1440 with the same words (`Copied Bhāveśa Web as
  text`, heard there). The likely cause is in `src/renderer/src/state.tsx` `announce` (U1): after the 250 ms debounce
  it sets the region to `''` and sets the words in the next animation frame, so that a repeated message is heard
  again; both are React state updates, and where the frame runs before React has committed the `''` (a hidden test
  window paces its frames unevenly), the two updates commit together, and where the region still held the same words
  its text ends as it began: the DOM does not change, and neither the kit's observer nor a screen reader hears
  anything. It is a race, not every repeated press: runs 1 to 3 made the same pair of presses and heard both, and the
  same runs' Delhi 2000 pair (1440, then 1280) was heard each time. Asked of U1: commit the
  clear before the frame is asked for (`flushSync(() => setLiveText(''))`, then `requestAnimationFrame(() =>
  setLiveText(msg))`), so the region always goes through `''`; the kit's observer, and a screen reader, then hear the
  repeated words. IK's `pressCopy` needs no change once it lands.
- Landed (IK, wave 4): `src/renderer/src/instruments/ui/CopyAsText.tsx` keeps the press time with `said` and waits
  `max(0, COPIED_MS − (now − at))`. The request as made (wave 3, review 1): the ✓ comes back for a whole 1.2 s
  whenever an `<Activity>` shows the view again, whenever the press was (the effect keyed on `said` runs again on the
  re-show and starts its timer over): shot `351-bhavesha-banner-1280-light.png` (run `S17-w3-b2rev1-r1`) shows ✓ on a
  tab whose only press was at 1440, five steps before. Keep the press time with `said` (`{ state, at:
  performance.now() }`) and wait only `COPIED_MS − (now − at)`, going idle at once where that is 0 or less, so a view
  shown again is idle unless the press was within 1.2 s. The step's at-rest shots wait for `data-state="idle"`
  meanwhile (§11).
- Landed (U2, wave 4): `src/renderer/src/components/ChartView.tsx` reads the stage's width in the layout effect before
  observing it (`w0`); §11 counts wave 4's RO lines. The request as made (wave 3, review 1, item 22): a chart card mounted in a slot
  narrower than `REF_SLOT` lays out and paints its first frame at 324 (`width` is `null` until the stage's
  ResizeObserver reports, and `stageEdges` then returns `ref`), so at 1280 × 900 every D9 card mounted (a pick of `D9`
  from the web, each of T-PERF's cold mounts) paints one frame with its stage 326 px tall, the slots' row 54 px taller
  and the Grahas panel 229 px where it stands 280 (probe through the step, run `S17-w3-fix1-roprobe3`: the observers'
  boxes in that frame and the next). The re-render the observer then asks for moves the panel back in the next frame,
  where the Grahas table's observers (PlanetTable's row snap, which sets the wrap's bottom margin, and its sign tracks,
  which set `--sab-*` again) write styles inside their callbacks and the panel moves a further 1 px (280 to 279) before
  the frame ends: one `ResizeObserver loop completed with undelivered notifications` per D9 mount
  at 1280 × 900 (20 of 20 remounts; none at 1440 × 900, where 324 is the slot's edge, or at 1280 × 800, where the panel
  stands at its 124 px least; runs `S17-w3-fix1-roprobe` and `-roprobe2`), 60 per T-PERF pass at 1280 and so 620 of
  the 678 such lines every run of the overview and Bhāveśa steps logs (the other 58 are the boot's, the intake's and
  the overview step's; a run of the motion step logs 16). Read the stage's width in the layout effect before observing it (`setWidth(el.getBoundingClientRect().width)`
  when positive, as the web's `useWidth` does), so the first layout and paint are at the slot's edge; the panel then
  does not move on a swap and the snap has nothing to re-snap (PlanetTable is this package's file, but its writes only
  follow the panel's move; deferring them would leave a cut row for a frame instead). A re-run of this step then
  counts the RO lines in `e2e-report.json` (`main.stderr`).
- Landed (IK): `instruments/kit/format.ts` `noonScan` leaves out a graha's motion forms where `cellVaries(chart, p,
  'mot')` is false (Ra and Ke under `nodes.type = 'mean'`); the card's own filter is gone (§9).
- Landed (IR-YO; SCOPE C91): `docs/spec/yogas.md` §11 Q24 is `[VERIFIED PD 6.32]`. The class is the pair's: of the
  66 pairs of bhāvas PD 6.32 counts 30 Dainya (those holding the 6th, 8th or 12th), 8 Khala (the 3rd with none of
  those) and 28 Mahā, which the class of the two exchanged bhāvas (§3.16 `hA`, `hB`) gives and a class read by every
  lordship cannot. The reading by the grahas' other lordships is the one the count rules out (Q24's Sources). The web
  names the class with no convention qualifier from wave 4 (§3, §4).
- Landed (the lead, wave 5; SCOPE C80, C91): `docs/plan/INSTRUMENTS.md` T1-08 and INSTRUMENTS-PORT §6.9 hold the
  occupants in the companion chart's order, by degree with the time known and in graha order under an unknown time,
  each block titled `graha order: birth time unknown` (T1-08 lines 1662–1663 and 1670–1671, the frame's spoken sentence
  at line 1633, the OV1 row at line 2138; PORT §6.9 Data, lines 1723–1726). The class is PD 6.32's, from the two
  exchanged bhāvas, `[VERIFIED PD 6.32]`, with no convention qualifier (T1-08 lines 1600–1604, the rule line at line
  1657). The frame's lines never split, its precedence over the key's lines and its gaps (`FRAME_ROW_GAP`,
  `KEY_ROW_GAP`) are in T1-08's corner key (lines 1627–1632). The request as made named the pre-C80 order (`by their
  degrees at the working moment`, `bodies[].lon at the working instant`) and the pre-C91 class words (`The class is a
  convention`, `(convention)`, `classed by bhāvas <a> and <b> only`); none stands now. The rest of the deltas it listed
  (the readout's rungs and C86's class word before the counts clause, §4; the palette's Follow and a restart past a
  chain's end, §5; §9's reason line and the caption's Varies mark; §1's fold as a function of width) T1-08 gives by
  reference to this spec, and they wait for the 2B fold.
- Landed (shell): the shortcuts sheet lists the group `Bhāveśa Web` after `Sandhi Ladder` (keymap.ts `SHEET_GROUPS`,
  lines 58–59); `test/e2e/steps/help.mjs` lines 114 and 137 read the group and its `F` row, and
  `test/ui/keymap.test.ts` lines 86 and 115 its chords (arrowleft, arrowright, arrowup, arrowdown, home, end, enter,
  space, f, escape) and its place. The `F` row now names the palette's command too (§5).
- Landed (S8), with a label delta: `model/settingsMeta/display.ts` offers `'bhavesha'` last among the Overview slot
  options, labelled `Bhāveśa Web` (line 29), not `Bhāveśa: lords' web` as this section and INSTRUMENTS-PORT's S8 row
  (line 1866) asked: U8 (lines 359–360) changed it on 2026-12-13, as a select shows option names only and a colon
  reads as a note. The web's own name is `Bhāveśa Web` everywhere (its heading, Copy as text, the shortcuts group,
  the palette), so the option agrees with it; `test/ui/settings.test.ts` line 460 and `test/e2e/steps/settings.mjs`
  line 849 hold it. The setting's help line names the web (line 177: `… or the Bhāveśa Web of the bhāvas’ lords`).
  INSTRUMENTS-PORT's S8 row (line 1873 since) names it so; the amendment is applied.
- Landed (S8): the rest of INSTRUMENTS-PORT's S8 row. `model/settingsMeta/display.ts` line 66, `a11y.reducedMotion`'s
  help, names the web's behaviour: `Turns off animated transitions: with it, the Bhāveśa Web’s Follow steps from bhāva
  to bhāva at once, with no dot running the thread, and its focus and hover marks appear without fading. Follow system
  uses the system’s own setting.` (§5). The request as made had the help at `Turns off animated transitions. Follow
  system uses the system’s own setting.`
- `docs/spec/redesign/U3.md` (`Scroll hold`, lines 133–140) and `docs/spec/redesign/IN-sandhi.md` (§6, lines
  601–608), open (fix 1): the held scroll's words say it `stops only when the content would fit without the bar too`;
  the spacer (the bar's width a row) exceeds the charts' loss (a third of it a row), so the bar, once begun, stood
  where the content fit without it by up to about 7 px, and a resize's passing layout began one (§1). Add the resize's
  re-test of §1's delta to each: `A resize of the window re-tests the hold once the layout settles (150 ms with no
  resize of the canvas or the workspace): the spacer goes, and the bar stays only where the content overflows with it,
  or comes back held where the charts' regrowth overflows; once a resize, never a loop.`
- `mock/engineLite.ts` (IC / INT): the browser preview's mock has no `bhavesha`; the card shows its no-table words
  there until it does.
- Ruled (SCOPE C112, C113, C114; asked in wave 3 as items 40 and 47, again in wave 4, and the frame's gap from wave
  4, review 1):
  - C112 (item 40): C66 extends to every size and direction on C21's terms. A focus line without a corner is said in
    the readout, the spoken list and Copy as text, as built: over the unit matrix (the five states at 324, 306, 288
    and 270, both directions, each of 12 foci) 68 of 480 focus lines have a corner and 412 are the readout's (§3).
    IK.md §4 is unchanged.
  - C113 (item 47) and C155: the reference alone (`from Lagna`, `polar Lagna`; `Candra lagna` under the Moon's
    reference) is accepted as the frame's last wording, its title the whole frame (§3); C155 holds C113's list open, so
    the Candra form is covered. It stands in 4 of the unit's 40 layouts, and
    in 300 of the 1200 sweep layouts under the unit measure and 77 under the browser's.
  - C114: the frame's gaps (`KEY_ROW_GAP`, 20 px, in a shared corner; `FRAME_ROW_GAP`, 40 px, on a key line's row) and
    its precedence (before the key's lines under the Moon's reference and at a polar place, after them from the
    Lagna; the key's corner at `KEY_ROW_GAP` as its last place) stand as built in wave 4, review 2 (§3's figures).
- Landed (IK, wave 4): `instruments/kit/audit.ts` `ChartFacts` carries `jdUt` and `place` (lines 382–387), and
  `instruments/ui/InstrumentStatus.tsx`'s hook returns `chart.time.jdUt` and `chart.input.place` (lines 113–120), so
  T-STATE's second chart is known by its instant and place. The request as made: the hook gave `{ unknownTime, polar }`
  alone, and the step's six `second chart` checks failed, three `the state holds` and their roll-ups (§11, runs
  `S17-w4-r3` and `-r5`). Review 1's run `S17-w4-fix1-r1` re-runs them (§11).
- Landed (U3, wave 5): `components/Inspector.tsx`'s graha hero says a war's separation `undetermined` in the Varies
  mark under an unknown time (`lost to Ve undetermined apart · …`, lines 1098–1104), and keeps its figure with the
  time known. The request as made (wave 4, review 1): the row printed the separation at the working moment,
  `${angleText(y.separationDeg, f, { unit: 'dm' })} apart`, a figure of one moment stated as known (R-K, R-U). The two
  grahas' separation moves over the birth day as their longitudes do, and the engine's `dignity.yuddha.<P>` key says
  only whether the war, its winner and its rule hold all day: on OV-D-02's chart (Chennai 23 Aug 1987, time unknown)
  Mars's row read `lost to Ve 0°40′ apart` while the separation runs from 0°58′ to 0°22′. The unit `U3 request, the
  Yuddha row: …` in `test/ui/instruments/bhavesha.test.ts` holds it (Mars's and Venus's rows name no separation in
  `dms` or `dm` under Latin or Devanagari numerals; with the time known each keeps its own), and the step's noon scan
  focus reads the row on the live card (`the inspector's Yuddha row for Mars states no separation of one moment`):
  the kit's scan now registers the separation in its seconds form and in words, but not in the row's minute form
  (below).
- Landed (U3, wave 5): `components/planetFacts.ts` `arcText` writes a range whose two ends print alike as the one
  value and `all day` (line 1522), as a path's: the Longitude cell's title on Jupiter's station day (Chennai 28 May
  1981, time unknown) reads `Sidereal longitude over the birth day Vi 6°51′ all day, station at 00:06`, where it read
  `Vi 6°51′–Vi 6°51′, …` (wave 4, review 1). The unit `U3 request, planetFacts arcText: …` holds it; the cell's own
  figure and the 1980 control stand in the Grahas table's station test (§9.1).
- Landed (IK, the freeze pass): `instruments/kit/format.ts` `noonScan` registers the distance from the Sun
  (`dignity.combustion.<P>.distanceDeg`, every graha but the Sun) and each war's separation (`dignity.yuddha`,
  `separationDeg`, under both grahas) in the D°MM′SS″ form and in words (`FIGURE_FORMS`), in every angle rule and both
  numeral systems; the e2e's scan (`test/e2e/lib/instruments.mjs`) takes every form the kit registers. The self-test in
  `test/ui/instruments/kit/format.test.ts` plants both titles and sees the scan fail. The minute forms are not held
  (IK.md §9 gives the reason: the chart gives no day range of either figure), so the step's direct read of Mars's
  Yuddha row in `dm` stays useful. The request as made (wave 4, review 1): the scan registered no distance from the
  Sun and no war's separation. Before review 1 the Grahas table's C title printed
  `angleText(dignity.combustion.<P>.distanceDeg)` and the Yd title `angleText(dignity.yuddha.<P>.separationDeg)` under
  an unknown time, and the scan passed them.
- `docs/spec/redesign/IR-OV.md` (IR-OV), landed (filed in wave 4, review 1; still open in wave 5; applied by the lead
  in the close-out's docs pass, 2026-12-19, where all three now read `duḥsthāna`): SCOPE C75 spells `duḥsthāna`
  (दुःस्थान), one form app-wide, the specs among them. IR-OV spelled `dusthāna`:
  - line 606 (`sees no dusthāna`);
  - line 611 (`call a dusthāna`);
  - line 703 (`not dusthānas from the Lagna`, its own prose, not a quotation).

  The field names (`dusthanaFrom`) stay as they are.
- Landed (IK): where the free space is gone, the checks stand 12 px from what is before them: the line's 6 px gap
  plus the checks' own 6 px left padding (`.inst-rl-checks { padding-left: 6px }`). The padding is part of their width,
  so the fit counts it (IK.md, the rule line).
  The request as made: `instruments/ui/RuleLine.tsx` and `styles/instruments.css` (IK), open (fix 1): where the line is full and the checks'
  `margin-left: auto` has collapsed, the rule's last word and the first check stand the line's 6 px gap apart
  (`.inst-rule { gap: 6px }`), little more than a word space (5 px), while the checks stand about 20 px apart round
  their `·`: at 1280 the short rule's `is` stood 9 px from `12 threads` and read `f(X) = where X’s lord is 12 threads ✓`.
  Set the checks off from the rule by the kit's own `·` (or a gap no less than the checks' separator span) where they
  abut, and count it in `roomOf`. The short rule cannot end on a noun instead: `f(X) = bhāva of X’s lord` needs 138.5
  px in the 138 (§3). The separator costs about 7 px more than the gap, so at 1280 this card's ladder would then set
  `Rule` alone beside the folded checks (its title the whole rule), IK's to weigh against the grouping.

## 11. Evidence

The acceptance items of INSTRUMENTS-PORT §6.9, each with the test that carries its id:

Measured figures are from the runs named, made while about twenty-five agents shared the machine: the lead
re-measures every timing on a quiet machine before it is cited as a closing figure.

- S17-A1 (T-PERF first paint p95 ≤ 50 ms at 1440 and 1280, with the load average): e2e `bhavesha: first paint at …`
  (`perf`), at rest and in each covered state; the node budget, ≤ 300 (§6.9), e2e `bhavesha: the drawing at … nodes
  (≤ 300, its own budget)`. Run `S17-build-rev0-r3` (the p95 of 20 cold mounts, the median of 3 runs): 21.3 ms at 1440
  (load 3.25) and 19.4 ms at 1280 (load 3.02); at rest again later in the step 21.8 ms (load 3.15) and 18.6 ms (load
  2.98). Run `S17-build-rev1-r3`: 22.1 ms at 1440 (load 6.69) and 19.8 ms at 1280 (load 6.48). Nodes 111 at 1440 and
  112 at 1280 (≤ 300) in both runs. Run `S17-fix3-r1` (after review 3): 23.6 ms at 1440 (load 4.97) and 22.1 ms at
  1280 (load 5.31); nodes 111 and 113.
- The cold view switch (R-R, ≤ 150 ms, Overview with the web in slot 3), e2e `viewSwitch`, each run a first mount
  since C81 landed (§10; the figures below it from earlier runs are `<Activity>` re-shows): run `S17-w3-b2rev2-r2`, p95
  of 20, 49.3 ms cold and 58.5 ms with host B busy (4 of 4 requests in flight at each press) at 1440 × 900, 56.3 and
  68.7 ms at 1280 × 900, every run cold (the four `each run cold` checks pass); load about 9 to 10 (the same step's
  T-PERF: 10.04 at 1440, 9.23 at 1280), so advisory until the lead's quiet-machine run. Earlier: run `S17-build-rev0-r3`, p95
  of 20: 42.7 ms cold and 35.5 ms with host B busy at 1440 × 900; 37.5 ms and 33.3 ms at 1280 × 900. Run
  `S17-build-rev1-r3`: 42.0 / 35.4 ms at 1440, 38.6 / 38.3 ms at 1280. Run `S17-fix3-r1`: 40.3 / 38.3 ms at 1440,
  40.4 / 34.8 ms at 1280.
- Copy as text = the spoken list, line for line (§6), e2e `copyEqualsSpoken`: 14 lines (the frame, twelve rows, the
  ends) at rest and during a follow, runs `S17-build-rev0-r3`, `S17-build-rev1-r3` and `S17-fix3-r1`.
- S17-A2 (the unknown-time and polar states, against the engine and the oracle):
  - The engine: unit `S17-A2: …` (Moon reference; an exchange from the Candra lagna, Delhi 2000 with the time unknown:
    `5 ⇄ 7 exchange`, no chip, the spoken row's `its class reads the Lagna, which is undetermined`, though the engine's
    noon item is `parivartana.dainya`; the Moon changing sign, Chennai 16 Mar 1980 through `computeChart`: no table,
    `bodies.Mo.sign` indeterminate, the banner and the reason `Aq until …, Pi after`; another graha changing sign,
    Chennai 15 Jun 1987 (the Sun) and 14 Apr 1987 (the Moon and the Sun); polar); e2e step `the unknown time (R-N …)
    and the polar place` (the same charts through the intake sheet).
  - The oracle (IR-OV §8): the unit's `unknownTime` and `polar` charts are `test/fixtures/instrument-states.json`'s,
    and the e2e step draws the same two through the intake sheet (Chennai 23 Aug 1987 with the time unknown; Tromsø
    21 Jun 1995). These are IR-OV's OV-D-02 and OV-D-05, which the oracle checks on the same fixture entries:
    - `oracle/tests/test_bhavesha.py`: OV-D-02 (`test_state_unknown_time_every_sign_held`, `STATES["unknownTime"]`:
      no sign key, the record counted from the Moon's sign, the working instant, Venus passing the Sun) and OV-D-05
      (`test_state_polar`, `STATES["polar"]`: the Lagna computed, the record counted from it, the longest path);
    - `test/bhavesha/unknown-time.test.ts` lines 224–240 (OV-D-02's clock readings and working instant against
      `test/fixtures/external/IR-OV.json`);
    - `test/bhavesha/vectors.test.ts`, `IR-OV.json through computeChart (§4)` and `IR-OV.json through bhaveshaFrom`.

    The web draws the engine's table (`chart.bhavesha`), so these vectors and the unit's states check one record.
- R-K in the Grahas table (§9.1, wave 4, review 1): unit `R-K: under an unknown time the C and Yd titles state no
  figure of one moment …` (OV-D-02's chart: Mars, Venus and Mercury, en and hi labels; the custom-orbs station day,
  Chennai 25 Apr 2024) and the hi-labels title test (the Yd title's other graha in the label script).
- The frame apart from the key (§3, wave 4, reviews 1 and 2): unit `S17 wave 4 review 1: the frame stands apart from
  the key` (the five states and Delhi 1950, 1964 and 1999 at 324, 306, 288 and 270, both directions: 64 layouts, no
  frame, key or key line left out; a frame line `KEY_ROW_GAP` or more from a key line in its corner, a corner no layout
  shares now, one after review 1 (the polar place at 306 counted anticlockwise, the frame over the key's two lines: the
  unit's `shared` counts such frame and key line pairs, 2 then, 0 now); no key across; every focus line `KEY_ROW_GAP` from the frame's lines in its corner), and
  review 2's two units (§3: `FRAME_ROW_GAP` on a row, the frame first under the Moon's reference, the overlap of
  point 3). The e2e check `the frame stands apart from the key` reads the drawn rows (`data-kl`) of Delhi 1964 and 1999
  at 1440 and 1280, and of the unknown-time and polar states at 1440 and 1280, light and dark. In a shared corner the
  frame's rows must be 33 px or more from the key's (34 px apart in the layout, each read rounded); from review 2, a
  frame row on a key row of another corner (their y within 14 px) must stand `FRAME_ROW_GAP` (40 px) or more from it,
  measured between the rows' drawn extents (every mark of each row).
- S17-A3 (follow from a graha; the 20 px key-row gap): unit `S17-A3: …`; e2e `from <graha>'s bhāva … (S17-A3)`.
- S17-A4 (the focus sweep without the stale-capture flake): e2e `auditInstrument` focus sweeps at the reduced heights
  and in state coverage. Run `S17-build-rev1-r3`: one Tab stop inside the drawing and a visible focus ring at each of 8
  keys at 1280 × 720, 1280 × 800, 1366 × 768 and 1440 × 800, no flake.
- T-STATE (IK.md §16, ruling I7; the kit's contract from review 1 of wave 4): the e2e step `state coverage` takes
  three modes (at rest, bhāva 5 focused, a two-hop follow) through five states:
  - the second chart: `test/fixtures/instrument-states.json` `secondChart`'s input, saved as `E2E Bhavesha second
    chart` and opened on the Overview through the app's open hook (`window.__verify.openChart`, which reads the
    library afresh). The sample opens unsaved, and its intake twin stands at the gazetteer's New Delhi, not the
    fixture's place;
  - Devanagari labels;
  - the unknown time;
  - the polar place;
  - reduced motion.

  Each mode × state is audited at the six widths and held to T-EQ (`tEq` against `ov-D1`, or `ov-moon` under the
  unknown time) and to Copy as text = the spoken list. Under the unknown time the kit also scans the companion, the
  Candra lagna chart (`ov-moon`), for noon values.
- T-DIR (I2): unit `T-DIR: each numeral names the count frame and its bhāva’s sign` (every state, both sizes and
  directions); e2e `tDir` on the reference chart under the five style and direction cases (South clockwise, North and
  East anticlockwise, an explicit direction over the style), read from the numerals' `data-sign` on screen.
- T-A11Y under Increase Contrast (I6): e2e `auditInstrument` under `prefers-contrast: more` at rest, with bhāva 9
  focused and during a two-hop follow, with shots `bhavesha-contrast-more-{rest,focus,follow}-1440`.
- S17-A5 (the inspector's Latitude and Motion): unit `the inspector under an unknown time (S17-A5: §6.9 T-STATE,
  T-FAIL)`, passing since INT's change landed (§10): three tests, Latitude (the day's range, printed once where both
  ends print alike, never ` to ` with one figure), Motion on a day with no station (Chennai 23 Aug 1987) and Motion on
  a station day (Chennai 20 Aug 1987, Jupiter stationing at 02:10 on the birth day's clock); the file passes in full
  (33 of 33 at the green-up; 42 of 42 after fix 1; 56 of 56 after fix 2; 61 of 61 after wave 3; 65 of 65 after wave 3 review 1's fixes; 70 of 70 after wave 4, check.sh; 71 of 72 after wave 4 review 1's fixes, the one red the station day's title that waits on U3's `arcText`, §10).
- T-EQ (§2): unit `T-EQ: …` (every state, both label orders, both sizes and directions); e2e `tEq` against `ov-D1` and
  `ov-moon`.
- T-LINK under `display.sync.houseMapping` (§8): unit `T-LINK: focusNode …`; e2e the sample chart's Candra lagna bhāva
  1 under `own-lagna` and `same-sign`, and under the Moon's reference the inspector's sign read in any label mode.
- The key's frame and the rule line (§3): unit `frame words …` (`frameDropped` 0, the lines together, one x and 15 px
  apart, in reading order, in every state, size and direction); e2e card words at 1440 and 1280 (the short rule beside
  the folded checks; the frame's lines together), polar and unknown time.
- Words on threads (§3): unit `R12 words: no word’s knock-out covers an arrowhead …` (every head 1.5 px clear of every
  chip and tag) and `T-COUNT: count tags …` (none dropped).
- The exchange's class (§3, PD 6.32, SCOPE C91): unit `T-COUNT: exchange pairs …` (the chip's title, the rule's
  clause, the spoken row, the ends' words; none with `(by bhāvas)`, `convention` or `only`); e2e `the exchange's class
  is named from its two bhāvas` and `a class chip is drawn wherever it has a place`.
- The class word outranks the counts clause (§4, SCOPE C86): unit `C86: the class word outranks the counts clause`,
  `C86: no +N after a figure`; e2e Delhi 1999 at 1280: the readout opens with the terminals and the class word (`9 ⟲ ·
  3 ⇄ 12 Dainya`), followed by the counts clause only where the browser's measure has room for it; the chip is drawn
  and there is no note.
- Readout (§4): unit `the readout from OV2 …`, `the follow’s readout …`; e2e `the readout is said with its bhāvas`, and
  during each follow `the readout shows the follow and where it ends`.
- Hover and reveal (§5): unit `REVEAL …`; e2e `path.bw-th.bw-hv` against the lord's bhāvas, the reveal's animations
  (none under reduced motion).
- Follow frames (§5): unit `Follow frames …` (p = 0 and p = 1 against the scenes either side; the dot only on the
  thread, the ring's `data-follow`); e2e the follow's ring at each hop with no dot at rest, and the motion strips.
- The mean node (§9, SCOPE C15): unit `a mean node’s daily motion holds all day … (SCOPE C15: one rule, planetFacts
  cellVaries)` (Ra and Ke hold under mean nodes and vary under true nodes; every graha holds with the time known) and
  `test/ui/planetTable.test.ts` (the greyed cells counted from `cellVaries` alone, 136 of 136 tests passing after the
  table's override went); e2e the Grahas table's Ra and Ke Motion under an unknown time, and the overview step's greyed
  cells.
- Green-up (S17, green) e2e checks, each named for what it holds: `the web's r1 reads as the D9 card's` (§1); `the
  slot's chips keep the keyboard across the swap` and `a varga picked from the web's ⌄` (§1); `the readout's ladder
  counts the width it draws` at rest and in each follow (§4); `focusLineSaid` (§3, SCOPE C21) at every focus shot and in
  state coverage; the state inks on the chart fill in light and dark, with and without Increase Contrast (§5); `the
  keys land where §6 says`, Space, the Tab stop after a D1 card focus, and D29 (§6); R-Q across a view switch, the
  follow and then a focus (§5); a follow of two hops in the contrast pass and in state coverage, checked at its second
  hop; the 300-node budget in each mode of the state coverage; T-PERF from a real mount (`remount`) with the hop's
  DERIVE frames as its MORPH; the unknown, banner and polar states shot at 1280 and dark, their key, frame, tags and
  grahas placed; the rule clip measured on its box. Unit: the frame lines 6 px from every rim (§3), the 1 px hover's
  heads (§5).
- The Grahas table under an unknown time (§9.1): e2e `the Grahas table fits its panel …` at 1440 and 1280 in English,
  IAST and Devanagari labels, each column's width and widest cell reported.
- Devanagari labels: e2e shots at rest and with bhāva 5 focused, 1440 and 1280, light and dark.
- Green-up run 2 (S17-green-r2, `E2E_STEPS=overview,instruments/bhavesha,instruments/bhavesha.motion`, 1511 checks;
  figures noisy, budgets unchanged): T-PERF first paint, the p95 of 20 real mounts (the median of 3 runs), 12.7 ms at
  1440 (load 11.58) and 15.4 ms at 1280 (load 11.98), ≤ 50; the hop's DERIVE frames (MORPH) p95 0.40 ms at both, ≤ 8;
  the drawing 111 nodes at 1440 and 113 at 1280, at most 131 over the state coverage (bhāva 5 focused, polar), ≤ 300;
  the view switch (an `<Activity>` re-show, §10) p95 47.6 ms at 1440 and 45.6 ms at 1280, ≤ 150; Copy as text the
  spoken list line for line (14 lines); the focus sweep a visible ring at each of 8 keys at 1280 × 720, 1280 × 800,
  1366 × 768 and 1440 × 800; the readout's counted width equal to the drawn at rest (Chennai 243.6 px, Delhi 305.1 and
  264.6 px) and in each follow (195.6, 224.6 px), where run 1 drew 6 and 9 px more than it counted (§4); every motion
  strip's last frame the DOM and pixels of a new mount (9 and 14 checks; run 1 differed in `useId` alone, §10). Its
  failures are other lanes' (§10): the inspector's From Sun line on two lines at 1440 and 1280 (INT), and the rule line
  at `Rule` alone with room for the rule (IK's RuleLine as of 02:51, after a theme switch or a resize).
- Green-up runs 3 to 5: run 3 (`overview`, 760 checks) holds the inspector's Latitude as the day's range and leaves
  only the From Sun line's short form, which the step now reads (§10); run 4 (`instruments/bhavesha`, 904 checks, 0
  failures) passes the web's 300 to T-PERF (`opts.nodes`, 13 budgets checked, the drawing 111 to 131 nodes), first
  paint 12.0 ms at 1440 (load 11.41) and 15.2 ms at 1280 (load 11.83), MORPH p95 0.40 ms, the view switch p95 38.2 to
  50.0 ms, the rule's words standing in every state shot; run 5 (`overview`, 762 checks, 0 failures) holds the From
  Sun line on one line at 1440 and 1280 and the Latitude as the day's range; run 6 (`instruments/bhavesha,
  instruments/bhavesha.motion`, 952 checks, 0 failures) on the final code, the card registering the kit's scan with
  no filter of its own (§9): first paint 10.9 ms at 1440 (load 8.05) and 13.4 ms at 1280 (load 8.12), MORPH p95 0.40
  and 0.30 ms, the view switch p95 39.4 and 37.0 ms, every motion strip's last frame a new mount's DOM (9 checks).
- Fix 1 (after review 1), run `S17-fix1-r1` (`E2E_STEPS=overview,instruments/bhavesha,instruments/bhavesha.motion`,
  1134 checks, 9 failures): the numerals, cycle and exchange, banner, palette and restart checks it reached pass (the
  readout in Devanagari numerals with its counted width the drawn, no Latin figure outside a citation in 58 to 61 texts
  a chart; `Delhi 1964` and `Delhi 1999` read at rungs 5 and 6, 4 and 7, never cut; the palette's Follow by keyboard
  and pointer under D29; `Follow again from house 1` with motion marks; R-Q's two-hop follow `6 → 10 → 2` kept across
  the view switch). Its failures named three defects, each fixed since: the Copy glyph's −2 px margin set r1 2 px
  past its box and every varga chip folded at 1440 (§1; the steps that go back to the D9 by its chip then timed out,
  4 of the 9), the readout said `to the cycle` where the step read only the members (the step's words, §4), and the
  polar card at 1280 in dark stood 303 px beside a held bar (`workspace bar 11px, held 11px, over 9px, fill 479px`, the
  other five 306.66 px; §1). One Copy as text check (Delhi 2000, Devanagari numerals, 1440) read a clipboard that was
  not the spoken list; the same state at 1280 passed, and the step now notes the line that differs (the clipboard is
  the machine's, shared by the runs in the other slots).
- Fix 1, run `S17-fix1-r3` (the same steps on the fixes above; 1679 checks, 4 failures): the web's chip row folds only
  `D60` at 1440 and `D7 D60` at 1280 (spare 19.46 px against `D60`'s 34.2, 24.58 against `D7`'s 27.07), r1 in its box,
  the Copy glyph's ink 0.01 and 0 px off the frame's edge; at 1280 every state's card 306.66 px, the D1 card's, the
  polar place in dark with no bar and its checks `12 threads ✓ · 1 more ✓` as in light (§1, §10); Delhi 1999 at 1280
  draws no `Dainya` chip beside the counts alone (`1 not drawn`) and draws it at 1440 beside `(by bhāvas)` (§3);
  every Copy as text check passes (17, 2 to 14 lines; no clipboard note). T-PERF: first paint 11.6 ms at 1440 (load
  4.11) and 16.1 ms at 1280 (load 4.02), MORPH p95 0.40 and 0.30 ms, 111 and 113 nodes; the cold view switch p95 47.5
  and 44.5 ms. Its 4 failures were the busy-host-B half of the view switch: the step's `busyHostB` still sent its own
  requests and returned none, where the kit now sends what it returns (IK.md §14's request to every step,
  `busyHostB: () => hostBLoad(ctx, REF)`), as the step now does.
- Fix 1, run `S17-fix1-r4` (`E2E_STEPS=instruments/bhavesha,instruments/bhavesha.motion` on the final code, 1104
  checks, 0 failures): the view switch with host B busy at each press (4 of 4 requests in flight), p95 59.0 ms at 1440
  and 49.2 ms at 1280, cold 50.4 and 42.9 ms (≤ 150); first paint 15.0 ms at 1440 (load 6.71) and 16.3 ms at 1280
  (load 6.35), MORPH p95 0.40 ms at both, 111 and 112 nodes. The overview step passed in run 3 (no failure before the
  web's steps) on the same hold and glyph code.
- Wave 3 (SCOPE C80, C81, C21, C64, C66; the kit's focus-sweep ring rule), runs `S17-w3-r1` to `S17-w3-r3`
  (`E2E_STEPS=overview,instruments/bhavesha`; figures noisy, budgets unchanged). Run 1 (1685 checks, 77 failures): the
  kit's focus sweep now fails a ring within 2 px of a text, and the cursor ring stood 1.5 px off the occupant blocks
  (bhāva 2's `Ma Me`, 3's `Ke`, 5's `Sa`) at 1280 × 720, 1280 × 800, 1366 × 768 and 1440 × 800, in the sweep and in
  every state-coverage mode (§6, fixed). Run 2 (1754 checks, 8 failures): a state's focus line under bhāva 12's ring at
  1366 × 768 (§3, §6, fixed). Run 3 (1756 checks, 6 failures, each one this section expects): T-EQ's order check
  against `ov-moon` at 1440 and 1280 (bhāva 2: the web `Su Ma Me Ve` in graha order, each graha titled `graha order:
  birth time unknown`; U2's chart still `Su Ve Ma Me`, §10, C80), and the four `each run cold` checks (C81: the kit's
  `freshTab` has no `section` yet, so each run re-shows the Overview; no waiver). Its timed figures: first paint p95
  12.7 ms at 1440 (load 14.69) and 16.4 ms at 1280 (load 13.45), MORPH p95 0.40 ms at both, 111 and 113 nodes; the
  view switch, a re-show until C81 lands, p95 48.9 ms cold and 55.4 ms with host B busy (4 of 4 requests in flight at
  each press) at 1440 × 900, 42.0 and 50.6 ms at 1280 × 900. The note (§4): Chennai 13 Nov 1989 22:40 at 1440 and 1280
  `+1` after the readout, its title `Not drawn for want of room: the 12th tag of house 7 (its lord in 6)`, the tag the
  engine's, the spoken list's last line those words; Delhi 1999 at 1280 `1 not drawn`, the Dainya chip unstated
  (C66); no note in any other state, at either width, in light or dark. Copy as text the spoken list in every check,
  and the copy announced at all 15 presses in each of runs 1 to 3 (the flake of §10 not seen in them). **Correction
  (wave 3, review 1)**: it is seen. Runs `S17-w3-b2rev0-r1`, `S17-w3-b2rev1-r1` and `S17-w3-b2rev2-r1` each heard
  nothing at 1 of 15 presses, always the same one: the Devanagari numerals at 1280, right after the same press at 1440
  with the same words (14 of 15 announced in each). The likely cause and the request are §10's (state.tsx `announce`,
  U1). The sample chart's focus line on bhāva 9 at 1280 is now said in the readout (its
  corner ran under bhāva 12's ring).
- Wave 3 sweep (a unit probe through `layoutWeb`, 150 charts drawn at random dates on the fixtures' places, at 324 and
  270, both directions: 600 cases): 161 leave something out (133 one item, 25 two, 3 three: 111 cases a tag, 51 a key
  line, 10 the key, 3 a chip, 2 the frame), and the note lists every item in all 161 (none counted and not listed).
  Most tags left out are the 12th tag of a bhāva whose lord sits in the bhāva before it, a short thread to the
  neighbouring node.
- Wave 3, review 1 fixes, run `S17-w3-fix1-r2` (`E2E_STEPS=overview,instruments/bhavesha`; 1617 checks, 165
  failures; figures noisy, budgets unchanged). The overview step passes whole. The new checks pass: the web opened at
  1440 (`D9 D10 D7 D60 Bhāveśa ⌄`) and narrowed to 1280 shows the D9 card's cold row `D9 D10 D7 Bhāveśa ⌄`, and `D9`
  picked from it keeps it; each state's web reached first at 1280, light and dark, shows that row (§1). The frame's
  `undetermined` carries the Varies rule at 1440 and 1280, light and dark (its ends 0.01 and 0.00 px from the word's
  glyphs, 3.00 px under the baseline, titled), and the banner's caption its `.vy`, at both widths in both schemes (§3,
  §9). Chennai 1989 reads `all 12 → 4 → 6 → 12 → 4 · 1 not drawn` at 1440 and 1280, where it read `· +1`; Delhi 1999
  at 1280 names its terminals, `9 ⟲ · 3 ⇄ 12 · 9 of 12 → 3 ⇄ 12` (rung 7, 202.3 px in 202) and keeps `+1`, its words
  beside it for a screen reader (§4). Delhi 1964 at 1280 draws `Ra` clear of the key line and the frame, its row its
  own (shot 334; §3). No shot of the card shows Copy as text copied (60 shots; shots 342, 351, 372 and 385 show the
  document glyph where run `S17-w3-b2rev1-r1` showed ✓). Copy as text announced at 15 of 15 presses. T-PERF: first
  paint 12.5 ms at 1440 (load 3.78) and 14.1 ms at 1280 (load 4.19), MORPH p95 0.30 ms at both, 111 and 113 nodes;
  the view switch p95 44.2 / 55.3 ms at 1440 and 42.0 / 50.4 ms at 1280 (a re-show until C81 lands). Its failures:
  T-EQ against `ov-moon` at 1440 and 1280 (U2, C80) and the four `each run cold` checks (IK, C81), as §10 expects; one
  frame check that still required `whole sign` in the key's lines where the third wording (above, §3) states it in the
  line's title (the sample chart at 1280: the step now reads the title, exactly `from Lagna · whole sign`); and 146
  of the kit's page audits (with the 12 state-coverage summaries that count them, 9 each) reading the D9 name measured
  in the web's r1 as clipped text, `Navāṃśaनवांश` cut by its 0 px box (§1: the measure now stands in a
  `.visually-hidden` box). Motion, run `S17-w3-fix1-r2m`
  (`instruments/bhavesha.motion`): 233 checks, 0 failures.
- Run `S17-w3-fix1-r3` (`E2E_STEPS=instruments/bhavesha` on the final code; 1197 checks, 6 failures, each one §10
  expects: T-EQ against `ov-moon` at 1440 and 1280, U2's C80, and the four `each run cold` checks, IK's C81). The
  page audits pass in every state with the D9 name's measure in its `.visually-hidden` box; the sample chart at 1280
  reads `from Lagna`, titled `from Lagna · whole sign`; the chips are the D9 card's cold row on every web reached
  first at 1280 (8 checks) and after the 1440 to 1280 resize; no shot shows Copy as text copied (60 shots); Copy as
  text announced at 15 of 15 presses. T-PERF: first paint 13.0 ms at 1440 (load 13.38) and 17.1 ms at 1280 (load
  13.31), MORPH p95 0.40 ms; the view switch p95 54.3 / 65.2 ms at 1440 and 48.4 / 50.1 ms at 1280 (≤ 150).
- Wave 3, review 2 fixes, run `S17-w3-fix3-r1` (`E2E_STEPS=overview,instruments/bhavesha`; 1777 checks, 2 failures,
  each one §10 expects: T-EQ against `ov-moon` at 1440 and 1280, U2's C80; figures noisy, budgets unchanged). The
  web's frame stands on the D1 frame's device pixels in its card (left, top and width 36, 112, 648 device px at 1440;
  36.66, 112, 540 at 1280), and Copy as text's glyph ink ends 0.01 px short of the frame's ink (§1; shots 326 and 327:
  the three frames' top edges on one row). The palette's Follow (⌘K, typed, Enter, once the selected row is the
  command) starts a follow from the focused bhāva 7 (§10's hub request). Under Devanagari numerals the key's tag rows
  are the tags drawn: Chennai 1987 draws and keys `twelfth` at 1440 and at 1280 draws and keys none, `१ not drawn`
  titled with the tag's words (shots 382 and 383); Delhi 2000 draws and keys none at either width (§3). The sample's
  focus line is said `Saturn, lord of 8 and 9, in 11`, drawn `Sa, lord of 8 and 9, in 11` (§3). The four `each run
  cold` checks pass (C81). Copy as text announced at 15 of 15 presses. T-PERF: first paint p95 15.3 to 18.1 ms at
  1440 (load 7.24 to 15.13) and 15.7 to 24.4 ms at 1280 (load 6.45 to 16.39), MORPH p95 0.30 to 2.20 ms, 111 to 134
  nodes; the view switch (first mounts) p95 53.1 ms cold and 66.3 ms with host B busy (4 of 4 requests in flight at
  each press) at 1440 × 900, 73.3 and 75.9 ms at 1280 × 900 (≤ 150). Units: 67 in
  `test/ui/instruments/bhavesha.test.ts`, among them `the frame stands where the chart cards’ frame stands` and `the
  key’s tag rows name the tags drawn`.
- Run `S17-w3-fix3-r2` (`E2E_STEPS=instruments/bhavesha` on the final code, the glyph's check measuring the frame's
  ink; 1198 checks, 2 failures, T-EQ against `ov-moon` at 1440 and 1280, U2's C80, as §10 expects): Copy as text's
  glyph ink −0.01 px off the frame's ink at 1440 and 1280; the frames on the D1 frame's device pixels; the palette's
  Follow, the key's tag rows under Devanagari numerals, the said focus line and the four `each run cold` checks as in
  run 1; the copy announced at 15 of 15 presses. T-PERF (load 12.97 to 21.73): first paint p95 12.2 to 19.1 ms at 1440
  and 15.2 to 23.8 ms at 1280, MORPH p95 0.30 to 2.10 ms, 111 to 136 nodes; the view switch p95 55.9 / 69.9 ms at
  1440 × 900 and 59.5 / 75.5 ms at 1280 × 900 (cold / host B busy, 4 of 4 requests in flight; ≤ 150).
- Wave 4 (SCOPE C80, C86 option (b), C91, C100; IR-SKY R31; IK's DayRange request, S16's State tags request), run
  `S17-w4-r1` (`E2E_STEPS=overview,instruments/bhavesha`; 1778 checks, 3 failures, 385 shots). All three failures
  were the step's own checks, too strict for what the card draws. They are fixed in the step and re-run below.
  - The class check wanted `Mahā exchange ·`. The shown text has the separator as a drawn mark, so it reads `Mahā
    exchange·all 12 …` (Delhi 2000 at 1440 and 1280).
  - C86's check on Delhi 1999 at 1280 pinned the units' rung 7. The browser's measure fits rung 3 instead: `9 ⟲ · 3 ⇄
    12 Dainya · 9 of 12 lead to 3 ⇄ 12`, 267.8 in 268 px, its chip `Dainya` drawn and no note (shot 338; wave 3 drew `9
    of 12 → 3 ⇄ 12 · +1` there).

  The rest of the run:
  - T-EQ against `ov-moon` passes at 1440 and 1280 (bhāva 2 `Su Ma Me Ve`; C80 landed).
  - The sample chart's chip reads `Mahā`, with no convention word on the card (shots 330, 331). Its title is `Mahā
    parivartana between bhāvas 9 and 11: Saturn ⇄ Mars. Class from the two exchanged bhāvas (PD 6.32); Saturn also
    lords 8, Mars also lords 6: not considered.`
  - Under Devanagari numerals the reference chart at 1280 ends its readout on a mini node and sets `१ not drawn`, never
    `+१` (shot 383; C86's guard).
  - Under an unknown time the Grahas table draws Jupiter's day as the path `Le 9°12′ → Le 9°05′` (Chennai 16 Mar 1980,
    shot 173).
  - Wave 3's review-2 fixes, checked again:
    - #3: the palette's Follow starts from the focused bhāva 7.
    - #7: the key's tag rows are the tags drawn under Devanagari numerals (Chennai 1987: `twelfth` at 1440; at 1280
      none, with 1 left out).
    - #10: the web's frame stands on the D1 frame's device pixels (36, 112, 648 at 1440; 36.66, 112, 540 at 1280), and
      Copy as text's glyph ink is −0.01 px off the frame's ink.
    - #14: the focus line is said `Saturn, lord of 8 and 9, in 11` and drawn `Sa, lord of 8 and 9, in 11`.
  - The four `each run cold` checks pass (C81).
  - Copy as text is announced at 15 of 15 presses.
  - `main.stderr` holds 78 `ResizeObserver loop` lines, against 678 in wave 3's runs (U2's `w0`).
  - T-PERF (load 10.15 to 10.18; the figures are noisy and the budgets are unchanged):
    - first paint p95 13.0 ms at 1440 and 15.7 ms at 1280; MORPH p95 0.40 ms;
    - the view switch, cold / with host B busy (4 of 4 requests in flight), p95 55.8 / 74.0 ms at 1440 × 900 and 61.1
      / 71.7 ms at 1280 × 900 (≤ 150).
  - Units: 70 in `test/ui/instruments/bhavesha.test.ts`. `C86: no +N after a figure` fails on wave 3's model (`reference
    270 follow 3+2: Follow: 3 → 2 ⟲ · ends: 2 ⟲ · +1`) and passes on wave 4's.
- Wave 4, the re-runs:
  - Run `S17-w4-r2` (`E2E_STEPS=overview,instruments/bhavesha`; 2252 checks, 1 failure). The step's two fixed checks
    pass: the class word on Delhi 2000 at 1440 and 1280, and C86 on Delhi 1999 at 1280. The one failure is the kit's
    new T-STATE contract (IK.md §16, review 1 of wave 4: the second chart, a companion and T-EQ, each required), which
    the step did not yet meet.
  - Run `S17-w4-r3` (the same steps, with the step on that contract; 2492 checks, 6 failures). Every failure is the
    second chart's `the state holds`, in each of the 3 modes, with its roll-up. `window.__verify.activeChart` gives no
    `jdUt` and no `place` (`kit/audit.ts` `ChartFacts`, `ui/InstrumentStatus.tsx`; IK's, requested in wave 4, §10).
    The other 12 mode × state pairs pass whole: audited at the six widths, T-EQ, Copy as text = the spoken list. Under
    the unknown time the companion `ov-moon` is shown and scanned for noon values in both numeral systems.
  - Run `S17-w4-r4` stopped at the second chart's open. The palette's list does not hold a chart saved through the
    API, so the step now opens it through the app's open hook.
  - Run `S17-w4-r5` (`E2E_STEPS=instruments/bhavesha`, on the final code; 1914 checks, 6 failures, the same six as r3).
    The fixture's chart is saved and opened as `E2E Bhavesha second chart`, and T-EQ holds on it in each mode (`2: Ra ·
    5: Mo · 6: Ve · 7: Me Su · 8: Ke · 9: Ma · 11: Ju Sa`, as on the sample).
  - `main.stderr`'s `ResizeObserver loop` lines: 118 in r2 and 136 in r3, which run the kit's six-width audits in
    each mode × state. That compares with 678 in wave 3's runs.
  - The T-PERF figures in r2 are noisy, and the budgets are unchanged (load 3.70 to 4.26):
    - first paint p95: 12.5 to 13.1 ms at 1440, 14.2 to 15.1 ms at 1280;
    - MORPH p95: 0.30 to 0.50 ms;
    - the view switch p95, cold / with host B busy: 53.7 / 65.9 ms at 1440 × 900, 53.3 / 65.7 ms at 1280 × 900.
- Wave 4, review 1 fixes, run `S17-w4-fix1-r1` (`E2E_STEPS=overview,instruments/bhavesha`; 2509 checks, 4 failures,
  385 shots; the figures are noisy and the budgets are unchanged):
  - The overview step passes whole, with the Grahas table's C and Yd titles under an unknown time (§9.1).
  - The second chart's `the state holds` passes in each of the 3 modes: the active tab's chart and the fixture's are
    the same instant and place (`JD 2451545.00000411 UT, 28.6139, 77.209`), now that IK's `ChartFacts` gives them
    (§10). T-EQ holds on it in each mode.
  - The frame stands apart from the key in every shot. Delhi 1999 at 1280 sets the key in one corner (top left, the
    tags' line over the thread's) and the frame alone at bottom right (shot 338). The unknown time's exchange at 1440
    sets the key at bottom left and the frame at bottom right (shot 346). The polar place sets the frame at top left
    and the key at bottom left (shots 347 and 356). The step's `the frame stands apart from the key` passes 10 of 10
    (Delhi 1964 and 1999 at 1440 and 1280; the unknown time and the polar place at 1280 light, and at 1440 and 1280
    dark). In each, the frame has a corner of its own.
  - Its 4 failures are the kit's new contract (IK.md §16): the noon scan's inspector must hold a focus (`o.focus`), and
    the step gave none. That is the coverage summary and the 3 `unknown time` roll-ups. The step now selects Mars in
    the Grahas table, whose hero holds the rows the birth time moves (re-run below).
  - Copy as text is announced at 30 of 30 presses. The four `each run cold` checks pass. `main.stderr` holds 138
    lines.
  - T-PERF (load 8.59 to 9.55): first paint p95 13.0 to 13.7 ms at 1440 and 16.1 to 21.0 ms at 1280; MORPH p95 0.30
    to 0.40 ms; the view switch p95, cold / with host B busy (4 of 4 requests in flight), 54.6 / 68.7 ms at 1440 × 900
    and 55.5 / 63.9 ms at 1280 × 900 (≤ 150).
- Run `S17-w4-fix1-r2` (`E2E_STEPS=instruments/bhavesha`, on the final code; 1946 checks, 0 failures). The noon scan's
  inspector holds Mars's hero under the unknown time in each mode, in both numeral systems (`Graha, 12 rows`). The
  second chart's state holds in each mode. `the frame stands apart from the key` passes 10 of 10. Copy as text is
  announced at 30 of 30 presses. `main.stderr` holds 100 lines. T-PERF (load 3.14 to 22.40; the figures are noisy and
  the budgets are unchanged): first paint p95 11.8 to 19.6 ms at 1440 and 14.5 to 30.2 ms at 1280; MORPH p95 0.30 to
  2.10 ms; the view switch p95, cold / with host B busy (4 of 4 requests in flight), 53.7 / 65.6 ms at 1440 × 900 and
  55.8 / 67.8 ms at 1280 × 900 (≤ 150). The scan passes Mars's Yuddha row, `… apart` at the working moment, because the
  scan does not register a separation yet (§10: IK's `noonScan`, and U3's row).
- Wave 4, review 2 fixes, run `S17-w4-b2rev2fix-r1` (`E2E_STEPS=overview,instruments/bhavesha`; 2528 checks, 0
  failures, 385 shots; the figures are noisy and the budgets are unchanged):
  - `the frame stands apart from the key` passes 10 of 10, each frame in a corner of its own; a frame row on a key
    row of another corner stands 47.0 px (Delhi 1999 at 1440) to 139.2 px from it (§3's `FRAME_ROW_GAP`).
  - The reviewers' shots: the sample chart under Devanagari labels at 1280 sets `from Lagna` / `whole sign` top left and
    the thread's line top right, about 90 px apart as the shot draws them at 2× (shot 381; `from Lagna · whole sign  → to where its lord sits`, 32
    px, before). The reference chart at 1440 sets the frame top right and the key bottom left (shot 326; `lord sits 12th
    from its bhāva  from Lagna · whole sign`, 34.5 px, before). The unknown time's exchange at 1440 sets the frame
    bottom right and the thread's line bottom left, about 100 px apart (shot 346); the unknown time at 1280 sets the
    frame top right and the key bottom left (shot 348); the polar place the frame top left and the key bottom left
    (shots 347 and 354); Delhi 1999 at 1280 the key top left and the frame bottom right (shot 338).
  - `F typed on the web's chip and in its open ⌄ menu is theirs` passes (§6): no follow ring, the readout at rest, the
    live region silent, the menu open with the focus in it.
  - Copy as text is announced at 30 of 30 presses. The four `each run cold` checks pass. `main.stderr` holds 138
    lines.
  - T-PERF (load 2.87 to 6.76): first paint p95 10.9 to 22.0 ms at 1440 and 14.0 to 29.7 ms at 1280; MORPH p95 0.70
    to 4.20 ms; the view switch p95, cold / with host B busy (4 of 4 requests in flight), 52.0 / 64.9 ms at 1440 × 900
    and 50.5 / 62.9 ms at 1280 × 900 (≤ 150).
  - Unit (check.sh on the package's files): 646 of 648 pass in the given tests, 200 of 202 in the related ones; the 2
    red are U3's two request tests (§10), which fail until U3's changes land.
- Wave 5 (close-out; SCOPE C112–C114 applied in §3 and §10; U3's Yuddha row and `arcText` landed, §10):
  - Units: 76 of 76 in `test/ui/instruments/bhavesha.test.ts`, U3's two request tests among them (green since U3's
    changes); `test/ui/planetTable.test.ts` 136 of 136.
  - The sweeps of §3 re-run on the code as it stands (the reviewers' probes, seeds 4243 and 4242): unknown time, 74
    Candra-lagna webs, 592 layouts: the frame dropped in 2 under the unit measure (New Delhi 26 Oct 1912 at 270, both
    directions, the key dropped too) and 0 under 0.81 of it; known time, 1200 layouts: a frame line nearer than 40 px
    to a key line on its row 3 under the unit measure and 0 under the browser's, the reference alone 300 and 77.
  - Run `S17-w5-r1` (`E2E_STEPS=overview,instruments/bhavesha`; 1569 checks, 2 failures). The banner's Copy as text
    check timed out in the kit's `settled`: a card with no drawing makes no registry entry, and the check had passed
    only on a web another tab still held mounted. The second failure followed from it (the polar chart, made after the
    banner, was never made). The step now reads the banner's press as the kit's `pressCopy` does, with no wait for a
    drawing (`bannerCopied`).
  - Run `S17-w5-r2` (the same steps; 2530 checks, 0 failures, 385 shots):
    - The banner: Copy as text copies its 2 lines, is announced and comes back to rest; the list is in the
      accessibility tree.
    - The noon scan's focus reads Mars's Yuddha row on the live card in each of the 6 unknown-time passes (3 modes, 2
      numeral systems): `lost to Ve undetermined apart · northern latitude`.
    - T-EQ under the unknown time in graha order with `graha order: birth time unknown` at 1440 and 1280 and in each
      state-coverage mode (shell's item 8).
    - `the frame stands apart from the key` passes 10 of 10; the polar place at 1280 dark draws `polar Lagna` alone
      (C113, shot 356).
    - Copy as text is announced at 29 of the kit's 29 presses, and at the banner's. The four `each run cold` checks
      pass. `main.stderr` holds 138 lines.
    - T-PERF (load 4.84 to 11.79; the figures are noisy and the budgets are unchanged): first paint p95 12.5 to 22.1
      ms at 1440 and 15.5 to 33.8 ms at 1280; MORPH p95 0.30 to 2.50 ms; the view switch p95, cold / with host B busy
      (4 of 4 requests in flight), 53.0 / 71.4 ms at 1440 × 900 and 53.9 / 68.4 ms at 1280 × 900 (≤ 150).
