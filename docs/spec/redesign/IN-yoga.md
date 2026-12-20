# IN-yoga: Yoga Figures (T1-09, Yogas view 6): the rings (2A-2) and the figures (2A-3)

Status: written by Wave 2A package S13 (phase 2A-2, the rings; `docs/plan/INSTRUMENTS-PORT.md` §6.5) before the code it
describes; §13 adds phase 2A-3, the figures drawn from IR-YO's `refs`, `label`, `fact` and `figure.template`
(`docs/spec/redesign/IR-YO.md` §2–§4), written before its code. Where §13 and §1–§12 differ, §13 governs. It is the display-spec delta of INSTRUMENTS.md T1-09 as built in the app for this phase, for INT to fold
into `docs/plan/DESIGN.md` and `docs/spec/display.md` (2B). Where it differs from T1-09, the reason is given. T1-09's
prerequisite governs this phase: until YO1–YO3 ship, "column 2 shows the plain D1 chart with the participants ringed
only (participants already exist), nothing else". The lit bhāvas, clause badges, cancellation hatch, per-family
templates, clause isolation and Show how are phase 2A-3 (IR-YO) and are absent here, never placeholders
(INSTRUMENTS-PORT §2.7).

| What | File |
|---|---|
| Pure model: the ring set, the checks, the rule-line tags, the spoken lines, the caption's fit ladders, the card's edge | `src/renderer/src/instruments/yoga/model.ts` |
| The card: InstrumentCard, the app's ChartView with the figure overlay, the caption and key, the registrar | `src/renderer/src/instruments/yoga/YogaFigures.tsx` |
| The overlay in the chart: the `figure` prop, ring pills, dimming, the hit and spoken words, `onVerify` | `src/renderer/src/components/ChartView.tsx`, `src/renderer/src/model/chartScene.ts` |
| Host: column 2's segment, the collapse, per-tab state, the edge from the row's height and column 2's width | `src/renderer/src/views/Yogas.tsx`, `src/renderer/src/styles/views/yogas.css` |
| Dispute ids (yogas §11 Q) on the S2 §6.8 readings | `src/renderer/src/model/yogas.ts` |
| `houseOfSign` delegates to the shared count | `src/renderer/src/model/geometry.ts` |
| Unit tests | `test/ui/instruments/yoga.test.ts` |
| e2e | `test/e2e/steps/instruments/yoga.mjs`, `yoga.motion.mjs`; the host steps `test/e2e/steps/yogas.mjs`, `overview.mjs` |

## 1. Placement (I1, T-TRAD)

T1-09 sets three equal columns, each 683 high: the list, the figure card, the clause table. The app's Yogas view
(S2) is two columns: the list (320 px; 280 in the compact tier) and the conditions card (772 px at 1440 × 900, 652 at
1280 × 800), the row exactly the workspace's content height (`--fill`). Three equal columns would cut the conditions
card from 772 to about 360 px wide, which I1 forbids ("companions keep their designed width"). Stacking the figure
under the list keeps the list's width but leaves the card 288 px (248 at 1280) wide, under the figure's floor (§2).

So the figure is a **segment of column 2** at every size of the wide and compact tiers (I1: "where both do not fit, the
instrument becomes a segment"). The segment is a small radio group `Yoga detail` (`Conditions`, `Yoga Figures`) in the
view bar's segment place, before the `Yogas view` segment with the view bar's divider between them (A8: a view's
segments stand in the view bar, as Vargas' `Grid · Matrix · Strata` and Strength's), and column 2 shows the card it
picks from the row's top, so the row's card
titles stand on one baseline (SCOPE C58; the view sets the kit's `--inst-title-top` 10 px, `--inst-title-strut` 15 px
and `--inst-title-line` 20 px, its own heads' 15/20 px title 10 px down). The wave-3 build opened column 2 with the
segment, 28 px high and 8 px above the card, which put column 2's card title 36 px under the list's (review 1 of wave
3, #7). `Conditions` is the default (I1: tradition first) and shows the conditions
card alone, the full column, as the pre-port build drew it; `Yoga Figures` shows the figure card alone. The rev1 build
stood the figure above the conditions card wherever the row left that card its first condition row, else the segment.
The rev2 review found three faults in that rule: it chose the two-card place at 1366, 1390 and 1394 × 900 with the first
condition row hidden; at 1440 × 900 a not-present yoga's failing clause stood below the fold while the figure above it
was empty; and 1440 and 1280 disagreed on which card came first. One place at every size removes all three: the
conditions card comes first and whole everywhere, and the figure, when chosen, has the column.

- **The view bar.** The section draws both segments in one root of the view bar's slot (`.view-yogas.yo-vb`, its items
  set with no gap): `Yoga detail`, the divider (`.vdiv`, 8 px of margin each side), then `Yogas view`. The `Yoga detail`
  segment shows only where column 2 shows one card at a time: not under Functional natures, not while the figure card
  is collapsed, not in the stacked tier. It comes first so that the `Yogas view` segment, at the slot's right end,
  stands where it stands whether the other shows or not, as Dashas keeps its `Lanes` segment first (review 2 of wave 3:
  after it, a click on `Functional natures` moved the pressed button 200.5 px right, out from under the pointer, and
  the slot's 6 px gap between two portal roots stood the divider 14 px from one segment and 8 from the other). The
  e2e holds the `Yogas view` segment's box unchanged (to 0.01 px) across Combinations, Functional natures and back,
  and across a collapse and an expand, at 1440 × 900 and 1280 × 800, and the one divider 8 px from each segment
  (to 0.5 px). Run S13-w3-b2r2fix-r1: at 1440 × 900 the segment at 1203.87, 131.00, 226.13 × 28.00 and at 1280 × 800
  at 1043.87, 131.00, 226.13 × 28.00 in all five states; the divider 8.00 px from each segment at both sizes.

- The card: `data-inst="yoga"`, surface `yogas`, title `Yoga Figures` (its words joined by a no-break space: the kit's
  title is an inline flex box, IN-karaka §12), Devanagari `योग`, note `Rāśi · North Indian` (the chart's traditional
  name, `sa-Latn`, and the chart style in force). The note names the chart by its traditional name, the name the
  chart's own centre also writes in South and East beside the app's varga key (`D1 Rāśi`, as every chart of the app
  writes its centre, §2). The rev2 spec said the card never writes `D1`, which the centre contradicted: the key is the
  chart's, not the card's, and the card adds no second one.
- The body is one row: the chart (the app's ChartView, s + 2 px square) on the left, the caption column on the right,
  16 px between. The body is exactly the chart's height, so the card is s + 78 px high (12 + 28 + (s + 2) + 6 + 18 + 12)
  and the caption's lines and its key stand as one block at the foot of the caption column, the key (or, with no key,
  the last line) ending on the chart's last line, so the rule line follows within the card's own spacing (§2, S13-A1).
- The chart's edge s (`figurePlace`), from the row's measured height `fill` (the Varga-Lagna banner included) and
  column 2's inner width `inner` (its width less the card's 32 px of padding): s = min(⌊fill − 76 − 2⌋,
  ⌊inner − 2 − 16 − 200⌋, 599), never under 395. The card fills the column unless a 200 px caption column beside the
  chart binds first. At 1440 × 900 with the banner (fill 644, inner 740) s = 522 and 44 px of the row stay under the
  card; at 1280 × 800 (fill 544, inner 620) s = 402 and 64 px stay (the rev2 build drew 270 there and left about 160 px
  blank under the card; the wave-3 build's segment row took 28 + 8 px of the column, review 1 of wave 3, #7). Where a
  row is too short for the floor, column 2 scrolls; the workspace never does. The card hugs its content, so it ends that much above the row's foot while column 1's card reaches it:
  ruling C63 (SCOPE) accepts and records this. Stretching the card to the row would open a band inside it between the
  key and the rule line, which S13-A1 forbids, and s is §1's rule, so neither grows to meet the row.
- The floor 395 is the least edge from which the unit test holds every ring clean up to the ceiling on its four charts
  in Latin labels and in Devanagari labels on their measured ink (§2). The ceiling 599 is the last edge of size class L (DESIGN §4.1; XL starts at 600), whose sizes the test covers.
  T1-09's 324 and 270 are below the floor, so they are not the figure's edges (§12).
- The choice is kept per chart tab in the instrument bus (`segment`: 'figure', else Conditions), as the selected yoga
  is (§7).
- **Collapse** (I1) turns the card into its title row (as Overview's Sandhi card does in its view CSS): the 28 px row
  with 7 px above and below it (42 px) and the column's cards' 14 px inset, so the title's ink stands on the conditions
  card's content edge and its baseline on the list title's in column 1 (the rev3 build's `0 16px` stood 2 px right of
  that edge and about 7 px above that baseline, and the column's top moved when the segment was toggled), and the
  conditions card takes the column back under it: column 2 shows the collapsed row above the conditions card, and the
  view bar no `Yoga detail` segment. Expand shows the figure again (the segment set to `Yoga Figures`). The state is kept per
  surface in the kit's store, so it holds across view and tab switches. The view reads it through the kit's
  `useCollapsed(YOGA_SURFACE, YOGA_ID)`, the one state every mounted card of the surface reads (a state storage refused
  to keep included), so the column changes in the same render as the card, and a view in another chart tab reads it
  when it shows; the card's `onCollapsedChange` sets the segment to `Yoga Figures` on Expand. (Wave 3: the kit now
  gives both, so the view no longer tells the other views itself nor mounts another tab's card again, and a collapse
  that storage refused, which the view's own read of storage missed, is read as the card reads it; the Inspector's hint
  reads the same state, so it follows a collapse at once.) Expanded again, the card's body is a new node, and the
  figure is audited anew (§9). The rev2 build left the column empty
  under the collapsed row; the rev2 fix build left another chart tab's open view expanded after a collapse, and the
  figure unregistered after a collapse, a view switch and an expand, until the next yoga.
- The withheld sentence (T-FAIL) names the companion as it is, a card, and where it stands (the host's whole sentence,
  IK.md §7): "The Conditions card is the engine's output." in the segment, "The Conditions card above is the engine's
  output." in the stacked tier, where the conditions card comes first ("below" where the figure card is collapsed, which
  draws no body). (Fix after review 2, IK's request: "The table under Conditions" called the card a table.)
- Stacked tier (≤ 860 px, e.g. 1280 × 800 at 150 % zoom): the list, then the conditions card, then the figure card,
  each at its natural height, s = min(⌊inner − 218⌋, 599), never under 395; no segment. The conditions card comes before
  the figure here as at every other size (I1: tradition first); the rev3 build stood the 654 px figure card above it, so
  the condition table began 1818 px down in a 533 px viewport.

## 2. The figure: rings on the plain chart

The ground is the user's own natal chart (the Rāśi) in their chart style, drawn by the app's ChartView (R-A), with
every graha drawn (the chart's own rule). The figure is an overlay of the chart scene (`figure?: FigureOverlay` on
ChartView, `ring?: ReadonlySet<string>` on the scene's options), packed by the same packer and audited by the same
`verify()`. With no `figure` the markup is byte-identical to the pre-port markup (the unit test holds it to the pre-port
hashes in North, South and East at s = 324 and 270, with no selection, a graha selected and a house selected).

- **The rings** (T1-09 Figure: a 1.5 px accent ring). Every ring-able token (a natal graha's; never As's, a chip's or a
  secondary point's) carries its ring at every draw, whichever yoga is selected: a rounded rectangle RING_PAD (2.75 px)
  round the token's ink (its marker run and rules included) to the stroke's centre line, a RING_W (1.5 px) `--accent`
  stroke on an `--accent-wash` fill (`.pill-sel.ring`), and in dark themes its halo. A participant's ring is shown
  (opacity 1); every other ring is drawn at opacity 0, so a yoga change fades the outgoing rings out and the incoming in
  (§11). The figure draws no focused pill of its own. So 2 px of ground stay between the ink and the stroke's inner
  edge, the same for every token and every cell. The rings of one row share one top and one bottom: the row's tallest
  ring-able ink less RING_PAD above and its lowest ink plus RING_PAD below, so a row of rings reads as one row of equal
  marks (the rev3 build hugged each token's own ink, so Ma's and Sa's rings stood about 3 px shorter than the Moon's
  beside them, and a Devanagari row's rings were staggered by 3.5 px). The row pitch already keeps RING_GROUND under the
  tallest ink of any row (below), so a ring grown to its row's extent clears the row above and below as the tallest
  token's own ring does.
- **Where the participants vary** (unknown time, `participantsVary`, §6): the working moment's participants are ringed
  as above, the ring's stroke dotted (`.pill-sel.ring.vy`: the accent, dash 1.5 2.5, round caps), so the ring keeps
  its ink and its dots mark it, as a focused pill does an open mark (W19); the key's ring swatch is dotted too.
- **The figure's packing** (`chartScene.ts` `ringClass`, `ringRoom`). Any two ring-able tokens need RING_GROUND of ink
  between them: each ring's pad and half its stroke on both sides and RING_SEP (1 px) between the strokes, 8 px, across a
  row and between two rows. So the figure packs its chart at its own class, the same for every ring set, so no token
  moves between yogas (R10):
  - the rows at `ringRowPitch`, baseline to baseline: the tallest ink a row holds above its baseline (the glyph's
    0.78 ab, or 0.9 ab for a Devanagari abbreviation with a sign over its headline, or the marker run's top: a
    superscript's, or a baseline run's raised cap, 0.84 ab at the 10 px floor), the ink below it (the Latin foot 0.02 ab
    or a hanging sign), and RING_GROUND between, rounded up; each crowded rung at its own type size the same way. The
    rev2 build left out the baseline run's top, so a retrograde Saturn's ring touched the Sun's under it in East;
  - RING_CLEAR (RING_GROUND + 1 px for a rule's snap) of ink under a rule and over a superscript (`PackClass.clear`,
    layout.ts), and RING_GAP (= RING_GROUND) between tokens on a row, plus the ink's overhang (`ringOverhang`): the
    packer spaces tokens by their advances, and a Devanagari run's ink reaches past its advance on the right (the
    headline 0.014–0.015 em, ṛ in बृ 0.036 em, ū in सू 0.13 em; measured in the app, §11), so the gap adds the most any
    ring-able abbreviation or marker run of the chart reaches past its advance on the left and on the right, read from
    the chart's own ink at the class's size. Inter's runs keep their ink inside their advances, so a Latin chart adds
    nothing. The rev2 fix build left it out: under Devanagari labels in North the rings of Su and Ma overlapped by
    0.56 px, and Ve's and Su's, Ma's and Me's stood 0.85 px apart;
  - the room: the cell's region and its crowded room drawn in by RING_EDGE from their lines (RING_PAD, the ring's
    stroke past the focus pill's and PILL_EDGE from a line's centre, less the LINE_CLEAR the packer already keeps) and
    the larger overhang, and the furniture grown by RING_PAD + RING_HALF and that overhang (a round one by that √2), so
    a ring keeps PILL_EDGE from the cell's lines and never touches the furniture;
  - a cell that room cannot hold whole (a chip, or a graha drawn without room) is packed as the plain chart packs it, so
    the figure never hides a graha the plain chart draws; its rings are then as near as that room allows and `verify()`
    reports any that touch. Which cells fall back depends on the chart and the edge, never on the ring set.
  So the figure's chart can differ from the plain chart in any cell of two or more tokens (wider gaps, rows further
  apart). The figure draws no degrees (`detailCap: 'none'`): the figure is about which grahas take part, and a degree
  line under each graha would cost the room the rings need. The chart elsewhere in the app keeps its degrees.
- **The audit**. `verify()` checks every ring of the figure: at least RING_PAD − RING_HALF (2 px) between its own ink
  and its stroke's inner edge, RING_OUT (2 px) from its stroke's outer edge to any other ink (As, a transit token, a
  chip), RING_SEP between two rings' strokes, RING_HALF clear of the furniture, and PILL_EDGE from its cell's lines to
  its stroke's outer edge. Its rings are audited all together, since all are drawn.
- **The edges the test holds**. The unit test holds `verify()` clean for all nine rings at every integer edge from the
  floor (395) to the ceiling (599), DPR 1 and 2, North, South and East, Latin and Devanagari labels, on four charts:
  CHART1, the same date with the time unknown, the polar chart, and **Delhi 1962** (4 Feb 1962, 17:30 IST, 28°36′ N
  77°12′ E), the chart of the eight-graha conjunction: eight grahas in Capricorn (Ketu with seven others), the most one
  cell can hold, since Rāhu and Ketu always stand in opposite signs. Below the floor, Delhi 1962's Capricorn cell lets
  two rings touch in South (to 383 with Latin labels, to 394 with Devanagari, whose overhang widens every gap); the
  other charts touch lower. That is why 395 is the floor (§1). The Devanagari labels are packed on the Noto Sans
  Devanagari advances (test/ui/fixtures/devaAdvances.ts, which hold no Devanagari sign abbreviation, so with the signs'
  labels at their default, off) and on their measured sidebearings (the test's `DEVA_SIDEBEARINGS`, per em, which the
  e2e measures again in the app as ChartView does and holds to 0.002 em, §11); the e2e's `verify()` holds Devanagari
  labels again at every edge the figure takes.
- **Dimmed**: when at least one graha is ringed, every other natal graha's token is `dim` (`--text-3`); As is never
  dimmed (it is not a graha). The ring tells a participant from the rest in shape as well as colour.
- **Nothing ringed**: an absent yoga (`participants` is `[]` at the working moment), or a present yoga for which the
  engine names no graha: no ring shown and no dimming; the caption says which (§4).
- **No other mark of the focus in the accent**: no dṛṣṭi hatch (neither the focus's nor the hover's), no focus pill, no
  focus dimming and no focus wash, no transit overlay. The bhāva wash of the focus (`h-rel`, `h-lit`:
  `--accent-wash-2`) is never drawn in the figure (2A-3 lights the yoga's bhāvas with its own `fig-lit`, §13), not even for the
  app's focus: a wash on a bhāva the yoga does not count would read as part of it. The unit test draws every yoga of
  CHART1 under each focus (none, a graha, a house) and finds no `.h-rel` or `.h-lit`. The accent is the selected
  yoga's alone (T1-09 Colour), so every mark of the focus, the keyboard's and the hover's is neutral in the figure:
  - the selected graha (the app's focus object) is drawn in reverse: its ring's place filled with `--text-1`, inset by
    the ring's half stroke (`rect.fsel`, 2 px from the ink, so a participant's accent ring stays whole round it), and
    its marks (the letters, the superscripts, the Lagna lord's rule, the dignity arrow, the dotted rules of an open
    mark) in the chart's ground colour (`--chart-fill`); its house's hit says `; <Graha> selected`. Reversal is told by
    shape and lightness at any DPR, and takes no room the packing does not already keep. The rev3 build drew no mark
    of a click selection; the rev1 build's rule 1 px under the ink stood 0.5 px under the Lagna lord's rule and 0.5 px
    over the ring's stroke, inside the ring's 2 px of ground, and at DPR 1 the three merged into one band;
  - the keyboard's token ring (↑/↓, `.tring`): a 1 px `--text-2` dashed outline at the ring's place, never the accent
    1.5 px stroke the plain chart draws there, which read as a participant's ring round a dimmed Sūrya (rev3);
  - the keyboard's house ring (`.kring`, arrows, Home, End): `--text-1`, its 2 px inside the cell kept, never the plain
    chart's `--accent`: an accent outline round a bhāva reads as a bhāva the yoga counts, as a wash would (the rev1
    build outlined Sunaphā's own 2nd-from-the-Moon bhāva in the participants' blue);
  - the hover: the hovered token's ink is `--text-1` (a dimmed graha brightens; the selected graha keeps its reversed
    ink), never the plain chart's `--accent-hi`, which made a dimmed non-participant look like part of the yoga; the
    house's hover lines are the chart's own.
- **The centre**: in South and East the chart's centre caption names its varga and the Lagna as every chart of the app
  does. Under an unknown time the Lagna there is in the shared varies mark (`ctr-l vy`, greyed over a dotted rule,
  `ctr-vu`), as every other place that shows the Lagna (§6); the rev2 build drew it plain.

The **caption column**, each line fitted by its own ladder (§4):

1. The yoga: the instance as the list writes it (`instanceWords`: `Y.instanceText` in the label mode, e.g. `Rāja Ma–Ve`;
   the name 500 15 px, a step above the card's 600 13 px title so the two are not one level; the yoga's name tagged
   whole as the list tags it, `sa-Latn` in the Latin modes, so `Kemadruma` and `Amala`, which carry no diacritic, are
   read as Sanskrit as `Sunaphā` is (the rev1 build tagged only words with a diacritic), and a Devanagari line one
   `sa-Deva` run, as it is measured), the Unverified badge where the item is flagged. The name is never in the varies
   mark: a name cannot vary (W8), and the status line under it carries the mark where the outcome varies. The list's
   option marks its name because the list has no status line; the rev3 build copied that mark here, so a screen reader
   heard ', varies with birth time' three times in a row.
2. The status, the conditions card's words (`Y.statusText`), in the shared varies mark where the outcome varies. Its
   title is set only where the line is shortened or varies, as the other lines' (the rev3 build titled `Present` with
   `Present`).
3. `Ringed:` and the participants by the chart's abbreviations in the label script (`pointAbbr`: `Ringed: Mo, Ma, Me,
   Ve`, `Ringed: चं, मं, बु, शु` under Devanagari labels), the form the tokens, the badges, the legend, the key and
   Show how's step line write them in, so one card writes each graha one way, at every width and in every label mode;
   its title is `Ringed:` and the names in the label mode (`Ringed: Moon, Mars, Mercury, Venus`), and the spoken line
   says the names (§5). (Review 1 of wave 4, after wave 3 moved the step lines to the abbreviations: the line wrote the
   names where they fitted, `Ringed: Moon, Mars, Mercury, Venus` at 1728 beside the badge's `2 from Mo`, and the
   abbreviations at 1440 and 1280.) Each run is tagged in the script it is written in. Or the one sentence that says
   why nothing is ringed (§4); in the shared varies mark wherever the engine's participants vary with the birth time,
   the nothing-ringed sentence included (§6).
4. The **key**, under the caption's lines and the legend (§13.10; 12 px between each). The lines, the legend and the
   key are one block at the column's foot, in that order (the yoga named first, as the conditions card's head and the
   prototype name it, then what its marks mean): the key's foot (with no key, the last item's) stands on the chart's
   last line, so below it the rule line follows within the card's own spacing, 6 px under the body (S13-A1). The column
   above the block, beside the chart's upper part, is the chart's height left over; no band lies between two texts of
   the foot block, at rest, at a Show how step or with a legend row isolated (a row a step does not show stands
   pending, §13.4). The one text above that ground is Show how's step line (§13.4), at the column's head while a step
   or an isolated row is shown, apart from the block by design: the ground between them is the free ground above the
   block, not a band within it. The rev3 build
   pinned the key alone to the foot, a band of 314–466 px between the ringed line and the key; the rev1 build stood
   the block at the column's top, a band of 300–460 px between the key and the rule line, which S13-A1 forbids.
   Only while a graha is ringed: the ring's swatch, the first ringed graha's abbreviation in the chart's token type
   inside the chart's own ring class (`.pill-sel.ring`, its 1.5 px stroke; dotted where the participants vary, §6)
   `ringed: takes part`, and the first dimmed graha's abbreviation in the dim token's colour, in the chart's token type
   (its size the chart's at s, 600), `dimmed: every other graha`. The rev3 key drew an empty pill, which read as a check
   box, and its dim sample at 12 px against the chart's 13. Under an unknown time: the varies mark on `As` and `dotted:
   varies with birth time`. Each swatch has its words (colour is never the only signal). With nothing ringed and the
   time known there is no key: the rev2 build showed the ring's swatch over a chart with no ring shown. Every sample
   stands at the start of one slot, on the caption's left edge: the widest ring swatch of the key's points (the nine
   grahas and the Ascendant, each abbreviation's advance in its own face, the Devanagari family's under Devanagari
   labels, RING_PAD and the stroke's half each side; at least the 18 px of a mark's swatch), so the words of every row
   start on one line, and on the same line for every yoga, step and isolated row (fix after review 1: a slot as wide as
   the yoga's own ring swatch moved the words 8.5 px between yogas, and centred samples stood off the caption's
   edge). The varies item
   stands 2 px above and below its line, so its dotted rule (3.75 px under the baseline, base.css W18) stays inside the
   item. The word `graha` in the key and the caption is tagged `sa-Latn`, as the Overview hint tags it (Txt tags only
   words that carry a diacritic).

## 3. Checks, rule line and fail closed (INSTRUMENTS §1.9)

- `ringed = engine` (`checkRinged`; the rev2 label was `participants = engine`): every participant is one of the nine
  grahas and a body of the chart with a sign (so the chart draws its token and can ring it), and, once the chart has
  drawn, the grahas whose ring it shows are the engine's participants, no more and no fewer. Before the draw it holds
  the first half; after each draw the chart's `onVerify` reports the tokens it ringed, and a difference fails the check
  with both lists in words (`the chart ringed Moon, the engine's participants are Moon, Jupiter`), so the check mark
  states what the figure shows. A failure withholds the drawing (`Withheld`, T-FAIL) and names where the conditions
  card stands: "The Conditions card is the engine's output." in the segment, "The Conditions card above …" in the
  stacked tier (§1); the rev2 build said "below" under the segment, where the card is not below. Where the birth time decides the
  participants (`participantsVary`) the check holds the working moment's participants, which the figure rings (§2, §6).
- `disputes named` (when yogas §11 or the item's readings name a dispute): the Q ids of the item's readings (S2 §6.8,
  `Y.ruleDisputes`) are exactly the ids an independent table in `instruments/yoga/model.ts` (`SECTION_11`) gives for
  the yoga and its rule variant, copied from the yogas §11 rows marked DISPUTED (Q1, Q22, Q23 Rāja; Q3, Q18 Viparīta;
  Q5 Gajakesarī under `bphs-36.3`, whose inimical-sign clause it is; Q6 Kemadruma under `bphs-37.11`; Q7 the five
  Mahāpuruṣas; Q9, Q15 Amala; Q10 Adhi; Q11, Q19 Nīcabhaṅga; Q12 Candra-Maṅgala; Q13 Budhāditya; Q20 Gajakesarī;
  Q21 Kemadruma), and the `disputed` tag's title states each reading in words. A reading the table lacks, a row with
  no reading, or a reading the title leaves out fails it, so the check fails closed on a drift between the readings and
  yogas §11. The parivartana class is not disputed: yogas §11 Q24 is `[VERIFIED PD 6.32]` (SCOPE C91: the verse's
  30 + 8 + 28 class the 66 pairs of bhāvas, which only the class of the two exchanged bhāvas does), so the three
  Parivartana items carry neither the `disputed` tag nor the check, and the conditions card no reading (S2 §6.8; wave
  4). Wave 3 had added Q24 as DISPUTED to the table and its reading, `Phaladīpikā 6.32 read word by word: …`, to both
  surfaces; the lordship reading it named now stands in yogas §11 Q24's Sources as the reading the count rules out. The Q ids are the check's evidence, never the user's text (S2's model: the Q column is "never shown as
  text"); the check reads them from the readings (`Y.ruleDisputes`), and the unit test holds them.
- Q9 (whole-sign or bhāva houses) is named at Amala only, as the readings name it: Santhanam's note that raises it
  stands at BPHS 36.5–6, Amala's verse, and every other house test follows the engine-wide whole-sign convention
  (astro-core §5.2), which no source disputes for that yoga's rule. yogas §11 Q9's row says "for Amala and the house
  tests"; its owner is asked to record why the readings carry it at Amala alone (§12).

The rule line: `Rule · <instance> · <source>`. The instance is written by the same formatter as the list and the caption
(`instanceWords`), so the three never disagree: in every label mode it is exactly the caption's name line (`Rāja Ma–Ve`,
`Rāja Maṅgala–Śukra`, `धन सूर्य–मङ्गल`), its Devanagari run tagged `sa-Deva` by the kit's rule line (`RuleLine`), so one
card names one yoga in one script. Only the spoken lines (§5) say the instance in Latin letters (`instanceWords(…,
true)`: the IAST mode's text with the Latin abbreviations, folded). The source as the conditions card writes it (`Y.sourceDisplay(source).short`, e.g. `BPHS 36.3–4`, its full form
the conditions card's title). Its short rung is the yoga's name alone. Tags, in order:

- The rule in force (kind `variant`) only for an item whose rule a setting chooses (Gajakesarī, Kemadruma), named by the
  Settings option (`Y.optionLabel`). The citation is never drawn twice (SCOPE C89, C108): `ruleTags` passes the option's
  own words to the kit's `ruleInForce` with the line's source and keeps the tag it sets (IK.md §11, the close-out wave's
  S13 entry), so the tag the figure hands the rule line, its spoken lines and Copy as text are one tag. The options
  `BPHS 36.3–4`, `BPHS 37.11–13` and `Bṛhat Jātaka 13.3` are the sources of their rules, so Gajakesarī under `bphs-36.3`
  and Kemadruma under either value read `Rule · Gajakesarī · BPHS 36.3–4 [rule in force] [disputed]`. Gajakesarī's
  `moon-kendra` option, `Raman, yoga 1 (from the Moon only)`, begins with its source, `Raman, yoga 1`, so its tag draws
  the kit's `rule in force` and the option's other words: `Rule · Gajakesarī · Raman, yoga 1 [rule in force (from the
  Moon only)] [disputed]` (C108; reviews 1 and 2 of wave 4 found the source named twice, `Raman, yoga 1 [rule Raman,
  yoga 1 (from the Moon only)]`, under C89's words-equal rule). An option whose words do not begin with the line's
  source would be the kit's variant tag in those words, heard `in force: <the words>` (IK.md §11), never `rule <the
  words>`, the figure's own form before C108; no option of the two settings is such, and the unit test holds the form on
  an item whose source is not its option's. The tag's title names the rule in force, the setting's other value and where
  it is set (`variantTitle`; C89, C108): `Rule in force: BPHS 36.3–4. The other value of this setting: Raman, yoga 1
  (from the Moon only). Settings › Yogas and functional natures › Gajakesarī rule.`, and under `moon-kendra` `Rule in
  force: Raman, yoga 1 (from the Moon only). The other value of this setting: BPHS 36.3–4. Settings › Yogas and
  functional natures › Gajakesarī rule.` The spoken lines and Copy as text say each tag as the rule line's hidden words
  say it, through the kit's `tagSaid` (W17): `rule in force` and `rule in force (from the Moon only)` alone (their words
  say their kind), so one wording stands on every surface (review 2 of wave 4: the spoken list said `rule Raman, yoga 1
  (from the Moon only)` where the line is heard `in force: rule Raman, …`).
  (Wave 3 drew `BPHS 36.3–4 [rule BPHS 36.3–4]` once the Settings owner had made the option labels cite the passage
  the source cites, on this package's request, §12; before that the options cited the first verse alone, `BPHS 36.3`
  beside the source's `BPHS 36.3–4`.) T1-09's `[rule <ruleVariant>]` prints the engine id (`bphs-36.3`), which the app
  never shows (plan-redesign §3.1); an item no setting chooses has one rule, named by the line's source.
- `disputed` (**S13-A3**) when a yogas §11 DISPUTED decision shapes the rule (the item has S2 §6.8
  readings), never dropped by the fit ladder (tags are not rungs). Its kind is the kit's `disputed` (IK.md §11, landed
  on this package's request, §12): drawn as a variant's chip is, and heard as its words alone, `disputed` (the line's
  hidden words before it are `;` alone, `tagKindWords` giving none, and `tagSaid` gives `disputed`), as `rule in force`
  is heard: never after `in force:`, which would say the dispute is the rule applied, the opposite of the tag. Reviews 1
  and 2 of wave 4 found the figure passing kind `variant`, so a screen reader heard `; in force: disputed` on every
  disputed rule line (Gajakesarī, Kemadruma, the Mahāpuruṣas, the Rāja pairs, …), and the spoken list said `·
  disputed`, the two surfaces disagreeing. The unit test holds the
  kind and the line's markup (`; disputed`, never `in force: disputed`); the e2e reads each tag's hidden kind words on
  Gajakesarī's and Rāja Ma–Ve's rule lines and holds the line's heard tags equal to the spoken list's rule line (§11).
  Its title names the dispute by its readings and
  their sources only, as the conditions card's Disputed readings do: `Disputed. In force: <the rule phrase in words>.
  <each reading as the Readings list writes it>`. The rev3 title began `Disputed, yogas section 11 Q20 and Q5`, a
  developer spec's section and question numbers a practitioner cannot look up, spelled `section` to pass the
  developer-string audit; T1-09's "its Q-ids … in the tag's title" is asked to be amended (§12).

A tag's words are plain text with ordinary spaces; the kit's rule line draws each tag's runs as one inline element
(`.inst-tag`, an inline flex box that does not shrink), so `rule in force` never breaks inside, and the view adds no
rule of its own (the rev3 build's `.yf-card .inst-tag` override, kept until the kit did this, is gone). The rev2 build
set no-break spaces in the text, which then reached the host step's text compare (`yogas.mjs` had to fold them back).

No catalogue tag: T1-09's `core@1` is an engine id, which S2's view never shows (its `checkNoScore`), and the catalogue
is a fixed setting with one value. No `unverified` tag: the caption's shared Unverified badge (W6) marks an unverified
instance beside its name, and the conditions card states each flag's sentence; a plain-text tag beside it was a second,
unshared form of the same mark.

Checks on the line's right: `ringed = engine` and, when disputed, `disputes named`, each its label with the kit's check
or cross icon.

## 4. Captions fit by fractional measure (S13-A2)

Each caption line is a fit ladder (the kit's `fitLadder` from `kit/fit.ts`, DOM-free: the first rung within the room
to 1e-9 px) measured with the kit's `kitMeasure` in fractional pixels against the caption column's own box, read by a
ResizeObserver (fractional `contentRect.width`), so a rung the fit accepts never clips (INSTRUMENTS-PORT §4.11; the
prototype's `fitCaption` measured whole pixels and its captions clipped at 1390 and 1394 px). A Latin or IAST run is
measured with `kitMeasure` in the UI family at the rung's weight, the family it is set in; a Devanagari run
(Devanagari labels), set at base.css's `[lang='sa-Deva']`, with `kitMeasure`'s `deva` family (the Devanagari family at
1.1 em). So the measure is the drawn width. (The rev3 build measured a Devanagari run on an off-screen SVG text of its
own until the kit took a family.) A line no rung fits is never dropped and never cut or given an ellipsis (ruling C21:
a text that cannot be placed is never dropped silently): its shortest rung wraps at word boundaries in the column
(`.wrap`), its title the full words as for any shortened rung. The caption column's ResizeObserver is
made in the column's callback ref and disconnected by the ref's cleanup, so a collapse and expand (which remount the
card's body) measure the new column; the rev2 build observed the first column only and drew no caption lines after a
collapse and expand.

The fit is checked on the drawn lines, not by the fit's own numbers. Each line is one line (`white-space: nowrap`) in
a column that clips nothing (`overflow` visible), so a line the fit took too wide would run past the column and the
card's edge with no scroll width to show it, and the kit's page audit, which reads a cut from a scroll width, would
pass it (review 2 of wave 3). So the figure's own audit (`captionSpills`) reads each caption line's drawn boxes (its
text's Range rects, the visually hidden words left out, and its badge's box) against the caption column's content box
and reports a line past it by more than 0.5 px as `clipped:`, counted in the entry's `clipped`; the entry's other
counts are the problems of their kinds the audit found (the chart's verify() names an overlap and a stroke too near a
text, the page audit a text under 10 px), never constants. S13-A2's e2e reads the same at 1390 and 1394 px for
Sunaphā, Gajakesarī and Kemadruma, requires column 2 not to scroll across, and shows its own measure failing once (the
name line's words pushed to end 1 px past the column are read 1 px past it), and the figure's audit counting the same
push as one `clipped` when Show how's step 1 audits the card anew, and none once the push is taken away. Run S13-w3-b2r2fix-r1: every caption line
ends 66.67 px or more short of the 200 px column's right edge at both widths, column 2 0 px wider than its box, 0
clipped.

The rungs, widest first:

- the yoga line (500 15 px): the instance (`instanceWords`), then the yoga's name alone;
- the status (`statusRungs`): the conditions card's words (`Y.statusText`); then the group heading
  (`Y.groupHeading`, `Present` / `Not present`, `… at the working moment` where the outcome varies) with the
  qualifier the full words state (`; cancelled, not counted` where a cancellation applies, `; minor, not counted` for a
  minor yoga); then the shortest, `Present` / `Not present`, `, varies` where the outcome varies, `; cancelled` or
  `; minor`. No rung drops a qualifier the first states (the rev2 build's short rung said `Present` for a cancelled
  yoga). The line's title is always the full status (`Y.statusText`), and where the outcome varies it is VARIES_TITLE,
  then the engine's reason (`applicabilityReason`, INSTRUMENTS-PORT §6.5 States) in the conditions card's sentence
  (`Y.APPLICABILITY_SENTENCES[Y.unknownTimeReason(item)]`: the rule reads the Lagna, or a graha may change sign or the
  Moon its pakṣa on the birth date), then the full status (`statusTitle`; fix after review 2: the title said only
  that the value changes with the birth time, never why, while the conditions card said why);
- the ringed line: one rung, `Ringed:` and the abbreviations (§2), titled with the names; a column it does not fit
  wraps it at word boundaries (ruling C21). Its words do not change from yoga to yoga or with the column's width (the
  rev3 build wrote `Ringed: Mo, Ma, Me, Ve` for Sunaphā and `Ringed: Maṅgala, Śukra` for Rāja in the same column; wave 3
  took the widest of the two rungs that every ringing yoga of the chart fitted, so the words still changed with the
  window's width, review 1 of wave 4). Where nothing is ringed, one reason (`NOTHING_RINGED`):
  - absent: `No graha ringed` alone, since the status line above it already says `Not present` (the rev3 build said
    `not present` twice);
  - present with no participant: `No graha ringed: the engine names no graha for this yoga`, `No graha ringed: none
    named`, `No graha ringed`.
  The first is the spoken line's wording (§5), so what is seen and what is spoken say the same. There is no third
  reason: where the participants vary, the working moment's are ringed (§2, §6); the rev3 build rang nothing for a
  Rāja Su–Ma whose name says its grahas. Where the participants vary and none is ringed at the working moment (an
  absent yoga whose grahas exist at other instants: Harṣa, Sarala and Vimala on the reference chart with the time
  unknown), the sentence is in the shared varies mark, its title led by VARIES_TITLE, as the conditions card writes
  the same item's empty Grahas value (`—`, dotted, spoken `none, varies with birth time`); the rev1 build showed it
  plain, the noon result as known (W8, R-K). The chart draws no dots then: its dotted rings mark a ring shown
  (`data-figure-varies` only while a graha is ringed).

## 5. Keys and accessibility

Tab order (the DOM's): the view bar's `Yoga detail` segment, where it shows (§1), then its `Yogas view` segment; then
the list; then column 2: under `Yoga Figures` the figure card's controls (Show how, Copy as text, Collapse), the chart,
the legend; under `Conditions` the conditions card. The view bar is drawn before the workspace, so the segment comes
before the list, not after it as INSTRUMENTS T1-09 Interaction and keys reads (written while the segment opened
column 2; §12).

One Tab stop in the figure: the chart's own roving house targets (its arrows, Home, End, ↑/↓ through a house's
grahas, Enter, Escape; display §6). The card's own keys are Show how's (§13.4): `D`, `⇧D` and, while Show how is on
or a legend row is isolated, `Esc`; and the legend's (§13.10), its own Tab stop in the caption column: `↑`/`↓` (and
`←`/`→`), Home and End through its rows, Enter or Space to isolate a row or clear it, `Esc` to clear (the legend's
only while a row is isolated). The list keeps its keys (`↑`/`↓` moves the yoga; the figure follows). T1-09's `esc clears` is the chart's and
the shell's: an Escape the chart has already handled (moving back from a graha to its house) never also returns Show
how to rest.

The card's spoken list is the drawing's details: the chart's `svg` points at the list with `aria-details` (the kit's
`useSpokenListId`, IK.md §11), never `aria-describedby`, and the list stays in the accessibility tree as a list, a
line at a time (the 2A-3 review build heard each clause twice, in the card's list and in the chart's `ol`; fix after
review 2: the list was `aria-hidden` and heard only as the drawing's description, which Chromium cuts after about a
hundred nodes, IK.md §11).

Spoken lines (the card's list and Copy as text), Latin letters only (NORTH-STAR A11Y-008: a bare `<li>` cannot tag an
IAST run; IN-karaka §5), in every label mode: the instance as the rule line writes it (`instanceWords`, §3) with its
marks folded (`latinName`: `Raja Ma–Ve`, `Gajakesari`), so each instance has its own line (folding the Devanagari
abbreviations had said Rāja Ma–Ve and Rāja Ma–Sa alike, `म–श`); the ringed grahas by their English names, folded
too, since Rāhu and Ketu have no English name but their IAST (`Ringed: Moon, Rahu, Ketu; …`; the rev2 fix build said
`Rāhu` on a bare line).

Each instance is spoken in one form on every line, the rule line's (line 1, the chart's figure item and line 4 alike:
`Figure: Raja Ma–Ve, present.` beside `Rule · Raja Ma–Ve · …`); the rev3 build spoke `Raja Mangala–Sukra` on line 1
and `Raja Ma–Ve` on line 4. The ringed grahas on line 2 are grahas, not the instance, and are said by their English
names.

1. `Figure: Gajakesari, not present.` (`Figure: Dhana Su–Ma (unverified), present.` for a flagged instance, W6). Where
   the outcome varies with the birth time, the status carries the varies words the caption's status line speaks:
   `Figure: Raja Su–Ma, present at the working moment (varies with birth time).` (R-K, W16; the rev3 build spoke the
   working moment's presence unmarked). Where it varies and the engine gives its reason, the next line is the
   reason in the conditions card's sentence, its marks folded (`The birth time is unknown and this rule reads the
   Lagna: the yoga is evaluated at the working moment only.`), so the figure says why as the card does (fix after
   review 2). The chart's own figure item (below) does not repeat it: the card's list describes the drawing.
2. `Ringed: Moon, Jupiter; every other graha dimmed.`, `Ringed: Sun, Mars (varies with birth time); every other graha
   dimmed.` where the participants vary (§6), or §4's nothing-ringed reason with a full stop (`No graha ringed.` for an
   absent yoga, `No graha ringed: the engine names no graha for this yoga.`), the very words the caption shows when it
   has the room; where the participants vary, the reason with the varies words (`No graha ringed (varies with birth
   time).`).
3. The chart by its accessible name, its marks folded: `Rasi, North Indian chart, Lagna Cancer` (`(varies with birth
   time)` after the sign when open), ChartView's own label (`<title>, <Style> Indian chart, Lagna <sign>`); the rev3
   line said `Rasi chart, North Indian style`, a second wording of the same drawing.
4. The rule line in words (`Rule · …`), each tag as the line's hidden words say it (`tagSaid`, §3): `Rule · Gajakesari
   · BPHS 36.3–4 · rule in force · disputed`, `Rule · Gajakesari · Raman, yoga 1 · rule in force (from the Moon only)
   · disputed` (SCOPE C108).
5. The checks' words (`Checks: ringed = engine: holds`), only where a check is shown (§3).

The chart's own spoken list (its `ol`) gains line 1 and 2 as one sentence, `Figure: Sunapha, present; ringed: Moon,
Mars; every other graha dimmed.` (T1-09 Accessibility: "The chart's spoken list gains the figure"; S2's view holds no
text of two sentences outside its notes), and no more: the clause lines (§13.6) are the card's list's, which describes
the drawing, and the hit of a house holding ringed grahas ends `; ringed: Moon`. A graha
stepped to with ↑/↓ is announced with its ring state after its facts: `…, ringed` for a participant, `…, dimmed` for
every other graha while one is ringed (the rev3 announcement said the token's facts only). Under dotted rings (§6) the
chart's own voice carries the varies words as the caption does: the hit ends `; ringed: Sun, Mars (varies with birth
time)`, and the announcement says `…, ringed (varies with birth time)` or `…, dimmed (varies with birth time)` (R-K; the
rev1 build said the working moment's ring state as known there). In the figure the chart's `<title>` (`Rāśi`) carries
`lang="sa-Latn"`, and each house line of its `ol` is written with its IAST runs tagged (`Txt`) and its digits in the
numerals in force (`toNumerals`); a ChartView without a figure is unchanged (the pre-port hashes), and the same
treatment for every chart is asked of INT (§12).

## 6. Unknown birth time (R-K, R-U, W8, W16)

The ground is the plain chart as ChartView draws it under an unknown time (its open lagna, signs and degrees marked,
W14), with the figure's packing (§2). The rings are the engine's participants at the working moment. Where
`participantsVary` (S2 §4.2; yogas §4.1: the participants differ between two instants of the day, `[]` where the item is
absent) the rings are dotted (§2), the caption's ringed line is in the shared varies mark and the spoken ringed line
carries the varies words (§5), as the conditions card marks its Grahas buttons for the same item, and so do the chart's
house hit and ↑/↓ announcement (§5); where none is ringed at the working moment, the nothing-ringed line is marked and
spoken so (§4); otherwise the rings are solid (the participants hold all day). The rev3 build rang nothing there, so for
a Rāja Su–Ma or a Dhana Ma–Me, whose instance is present only part of the day but whose grahas are Su and Ma whenever it
is, the figure contradicted both its own caption name and the conditions card. The status line follows `presenceVaries`
(`… at the working moment`, the varies mark, §2), its title and the spoken list stating the engine's
`applicabilityReason` in the conditions card's words (§4, §5; INSTRUMENTS-PORT §6.5 States); the name does not (§2). The key adds the varies item (§2). A clause
the engine says the birth time decides (IR-YO §4.4) is marked wherever the figure writes it: its bhāvas' dotted edge and
its badge's dotted outline (§13.1), its words listed in the caption (§13.3), Show how's step line (§13.4) and its spoken
line (§13.6). The 2A-3 review build listed such a badge (`Su lord of 10` of an unknown-time Rāja Su–Ma) and stepped
such a result (`…: fails`) as plain text, the working moment's value printed as known.

No longitude or motion of the working instant is printed or spoken by the card's chrome (title, note, caption, key,
rule line, spoken list, Copy as text). In the chart itself:

- the figure draws no degree beside a graha (§2), so no working degree is drawn there;
- the South and East centre caption names the Lagna's sign alone (`Lagna Cn`), on every chart of the app: the degree
  has no engine day range, so it is not printed (R-U; S11's request for the Jaimini view's Rāśi dṛṣṭi and Kārakāṃśa
  charts, which draw the same centre). Where the sign itself is open (`lagnaVaries`) the line is in the shared varies
  mark (`ctr-l vy`, greyed over its dotted rule `ctr-vu`, titled with VARIES_TITLE); where only the degree varies it is
  plain (W8: never marked where it cannot vary). The rev3 build printed the working moment's `Lagna Cn 19°24′` in the
  varies mark. When the engine ships the Lagna's day range, the centre writes that range;
- the chart's spoken house lines follow U2 §2 (R-K), ChartView's own treatment on every view: a graha that moves 1′ or
  more over the birth day (`unknownTime.arcs.P`, `hi − lo`) is said by its day path in place of a degree (`Moon from
  Karka 16 degrees 28 minutes to Karka 28 degrees 23 minutes over the birth day`, or `between … and … over the birth
  day` where it stations), each end its sign's IAST name and its truncated degree in the sign; a graha that moves less
  keeps its one degree, with `(degree varies with birth time)` where its text differs between the arc's ends; the
  Ascendant is said by name with no degree (`Ascendant (sign varies with birth time)`). No spoken house line states a
  single position the birth day decides.

The step holds all three: `noNoonValues` scans the card's chrome and Copy as text, with the conditions card where it
shows beside the figure (the stacked tier, §1; under the segment at 1440 × 900 column 2 shows the figure alone, and
review 2 of wave 4 found the scan failing there on the card it could not find); `chartNoon`
reads every text of the figure's svg in North, South and East and fails on any that holds a degree or minute figure or
a noon value of the registry's scan outside a `.vy` text, and in South and East reads the centre's Lagna line, which
must name its sign and no degree;
`workingDegrees` reads the chart's spoken house lines against the engine's own day arcs (`computeChart`'s
`unknownTime.arcs`) and fails unless each of the nine grahas is said there once by name: a graha that moves 1′ or more
with exactly its day path (its two ends formatted from the arc, truncated, and no other degree figure), one that moves
less with its degree and the varies words where that degree's text differs between the arc's ends; and the Ascendant
by name with `(sign varies with birth time)` and no degree figure (a name never said, a path that is not the arc's or a
single degree where the day gives a path fails).
The docked inspector is scanned through the kit's `noNoonValues` (§12 IK: `noonTexts` leaves out only the parts that
carry the varies words, W14's marked working values: `.vy` with its `VARIES_WORDS` text), at 1440 × 900 under the
figure segment with a focus on it, the Moon selected by the figure's keyboard path (`moonFocus`), so it shows a
graha's rows, never its empty panel (review 2 of wave 4: the step's own scan read it with no focus); any other noon
value there fails. The rev1 review's two finds are both marked parts: Ma 6°35′ is the Birth block's `Lagna lord Ma in
10 Le 6°35′` (LordIn, each part marked), and Mo 22°25′ is the Special points' `Indu Lagna Le 22°25′`, marked as a whole
(the Indu Lagna takes the Moon's degree in its sign, so its working value is the Moon's noon degree).

## 7. Companion link (T-LINK) and per-tab state (R-Q)

- A click or Enter on a ringed (or any) graha's token in the figure selects that graha app-wide (the chart's own
  selection); the conditions card's Grahas button for it reads `aria-pressed="true"`. A click on that button selects
  it in the figure, which says so in its house's hit (`; <Graha> selected`; no wash, §2). Selecting a yoga in the list
  changes no focus object (T1-09).
- Hover: the figure's token sets the tab's shared hover (ChartView's HoverLayer); a Grahas button now sets it too and
  carries `data-linked` while the shared hover is its graha, so a hover on either side marks the other and selects
  nothing.
- The selected yoga is kept per tab in the instrument bus (`setView(tab, 'yoga', { reference: key })`), so a view switch
  and a tab switch keep it in its own tab, and a new tab opens on the first present yoga. The segment (§1) is kept the
  same way (`segment: 'figure'`; none: Conditions). Collapse is kept per surface in the kit's store (§1), so it holds
  across a view switch and a tab switch alike.

## 8. Tradition manifest (T-TRAD)

Captured from the pre-port build (S2's merged view, before this package touched `Yogas.tsx`) on the reference chart
(23 Aug 1987, 04:52 IST, Chennai), the list, and the conditions card on its default (Sunaphā) and on Gajakesarī:

```json
{"list":{"1280":{"w":280,"regions":["section: Yoga योग","listbox: Yoga योग","group: Present","option: " × 7,"group: Not present","option: " × 29]},"1440":{"w":320,…the same}},
 "sunapha":{"1280":{"regions":["section: Sunaphā सुनफा","table: Conditions"],"headers":["Group","Condition","Value","Result"],"segment":null,"w":652,"visible":true},"1440":{…,"w":772}},
 "gajakesari":{"1280":{"regions":["section: Gajakesarī गजकेसरी","button: Disputed readings of this rule","button: Change the Gajakesarī rule in Settings","region: Disputed readings of this rule","table: Conditions"],"headers":["Group","Condition","Value","Result"],"segment":null,"w":652,"visible":true},"1440":{…,"w":772}}}
```

(`headers` of the list `[]`, `segment` null, `visible` true at both sizes; the step holds the records in full.)

## 9. Performance

The overlay adds 5 nodes per ring-able graha, whichever yoga is selected (its ring's rect; in dark themes its halo's
group, clip path, polygon and circle), and a class per dimmed one: at most 45 for all nine, well under T1-09's 200. The
unit test counts them on CHART1 in each style against the plain chart, with all nine ringed and with none. A yoga
change re-renders the card's ChartView once (`figure.ring` changes; the packing does not depend on it) and changes
only the rings' and tokens' classes. The chart reports what it drew (`onVerify`) from its layout effect; the card
stores the report as state, kept as it was where it says the same, and its `figure` overlay is one memoised object
whose callback changes with the yoga only, so storing the report re-renders the card once more before the paint and
the chart not again (the e2e counts the chart's `renders` per yoga change: one). The frame (`recordFrame`, T-PERF's
scrub and MORPH) is recorded in the layout effect of the commit in which the report has settled (or at once where the
figure is withheld), so it times both renders; the rev3 build recorded it in the first commit, before the report's
render, and re-rendered the chart with it. A Show how step and a legend row isolated or cleared redraw the figure's
marks with no yoga change, and record a frame the same way (the frame's stamp holds the step and the isolation; fix
after review 2: it held neither, so `D`, `⇧D`, Enter and Space recorded no frame and their cost was never timed). Cold view switch: 150 ms (R-R), no named exception (the card reads the
chart's `yogas` only, no request). R-R's cold switch is a first mount with the tab's request cache empty and the
prefetcher paused (ruling C59): for each of the kit's runs (`viewSwitch`), the reference chart's tab is closed and
opened again (the kit's `freshTab`, so no `Activity` keeps a Yogas view of it), the figure is preset as the new tab's
Yoga detail segment through the kit's prepare hook (`{ segment: 'figure' }`, `window.__verify.prepare`), and `6`
shows the Yogas view in that tab for the first time, mounting the figure card afresh, its first paint said to be a
mount's (`firstPaintFrom`). The figure reads no engine series (YO1–YO3 are fields of the chart), so the step declares
`asks: false`: a view request after the press fails it, and none is a named exception. The kit checks every run cold.
(Fix in wave 3: the step had timed a switch back to the Yogas view an `Activity` kept mounted, labelled a warm re-show,
since a fresh tab shows Conditions and draws no figure until the kit's prepare hook could preset the segment.)

**A yoga change ≤ 400 ms total** (INSTRUMENTS T1-09 Motion, INSTRUMENTS-PORT §6.5 Performance): from the key press on
the list (`↑`/`↓`, the instrument's stepping key) to the paint after the card's last transition has ended. The step
times 24 changes at 1440 × 900 and at 1280 × 800 with the figure shown and checks the p95 of each. T-PERF's 120-step
scrub is the list's `↓` from its first yoga to its last, then `↑` back to the first, and again, on the focused
listbox, so each of the 120 presses changes the yoga and the scrub draws every yoga of the list (Kemadruma's hatches
and Nīcabhaṅga's crowded cell among them); its frame p95 (≤ 8 ms) is the instrument's own stepping key. Show how's
`D` is the card's own stepping key: the step times 120 presses of `D` (through Kemadruma's five steps and back to rest,
in turn) at both widths, each press a recorded frame, and checks their p95 against the same 8 ms.

T-PERF's first paint is the p95 of 20 cold mounts, each a real mount of the card: under the segment, Conditions (the
card unmounted, its registry entry gone) and Yoga Figures again. A view switch away and back is no cold mount here: the
view stays mounted in `Activity` (below), so it re-attaches the card's effects without building its DOM or its chart
(the rev3 step timed that re-attach, 7.8 ms, as the first paint).

First paint is timed from the card's attach to its first painted frame (`recordFirstPaint`). The card stays mounted
while its view is hidden (React's Activity), so a view switch tears down its layout effects and attaches them again.
The attach time is then the moment of the new attach (`attachTiming`): where the hidden card had already recorded its
first paint, the time is taken afresh; where it had not, the time it stood hidden is left out
(`since + (now − tornAt)`). The rev2 build kept the first attach's time, so a first paint after a switch away and back
counted the seconds the view stood hidden and read over the budget. The first paint registers what it was timed from
(`firstPaintFrom`, IK.md §7): `mount` from the card's first render, `show` from an attach that followed a recorded
first paint, so T-PERF counts a mount only (fix after review 2: the card said neither, and the kit's `perf` failed
every cold mount as unsaid).

The card's audits (the kit's registry entry, `pending` until they have run) are scheduled after each draw, at each
Show how step and each legend row isolated or cleared (the step line, the hatch and the key's rows then show other
marks and words; the rev3 build kept the at-rest audit, so no step was audited), and whenever the card's body is a new
node: an expand mounts the body afresh, so the expanded figure registers again
without a yoga change. While the card is collapsed it has no body and no registry entry: the card unregisters its
entry when its body goes and records no frame and schedules no audit until a body is drawn again (the rev3 build kept
the collapsed card's entry with the counts of a figure no longer drawn, and a yoga change while collapsed left it
`not audited yet` until the card was expanded). The rev2 fix build scheduled them on a
draw only, so after a collapse, a view switch and an expand the figure stood unregistered and the registry's `settled`
waited out its time.

## 10. Evidence from the prototype (S13-A1, S13-A2)

The facts the acceptance relies on, copied here (the review directories are scratch space and are not kept):

- `$EV/inst3/final/gate-09-yoga-figures/09-yoga-figures_ref_1440_light_1x.png`: the prototype's three equal columns at
  1440 × 900 (Yogas list, Yoga Figures, Conditions, each about 360 px wide). The figure card draws the chart at 324,
  its caption (`Sunaphā`, Show how, `Groups: A passes · B passes.`) and a two-line key under it; the key ends near
  y = 675 and the card's rule line (`Rule · BPHS 37.7–10 [bphs-37.7 · core@1] 6 checks`) stands near y = 797: about
  120 px of blank card between them.
- `…_ref_1280_light_1x.png`: the same at 1280 × 800, chart about 270, the key ending near y = 625 and the rule line
  near y = 797: about 170 px blank. The Conditions column is about 300 px wide, its condition text wrapping to four
  lines.
- The prototype's closing record (INSTRUMENTS-PORT §9.2, T1-09 row): `fitCaption` measured whole pixels while the
  clipped audit measured fractions, so its captions clipped at 1390 and 1394 px; the owner's `[disputed]` rule-line
  tag and its check were left unapplied (R-P).

So: S13-A1 holds, in its own words, that below the key (or, with no key, the legend or the caption's last line) the
rule line follows within the card's own spacing: that foot within 1 px of the body's foot, the chart's last line, and the rule
line 6 px under the body (no key where nothing is ringed under a known time, §2: Gajakesarī on the reference chart),
the key 12 px under the legend (under the caption's lines where no legend is drawn, §2's order), and the card's foot
at 12 + 18 + 6 px below the body, and s equal to §1's edge from the row's measured height (the banner included) and column 2's width, in the
Yoga Figures segment at 1440 × 900 (s = 522) and 1280 × 800 (s = 402), light and dark, three styles; S13-A2 resizes to
1390 and 1394 px and audits the caption for clipping; S13-A3 checks the tag and the check on Gajakesarī (disputed) and
their absence on Sunaphā (not disputed).

## 11. e2e

`steps/instruments/yoga.mjs` makes the reference chart, the same date with the time unknown, the polar chart and the
Delhi 1962 chart (§2) through the intake sheet (the reference and polar charts in the first step, so no later step
depends on another's outcome), then:

- T-TRAD (§8) with the Conditions segment on, at 1440 × 900 and 1280 × 800: the companion stands whole and the
  instrument stands as its segment (I1); the first condition row inside the conditions card's visible box for every
  yoga of the list at 1440 × 900, 1280 × 800 and 1366, 1390 and 1394 × 900, column 2 the segment at each (the rev2
  build chose the two-card place at the last three with that row hidden);
- the segment: in the view bar (A8); Conditions by default on a tab's first visit; Yoga Figures shows the figure
  alone at the edge its column gives (s = 522 at 1440 × 900 and 402 at 1280 × 800, §1, and which of the row's height
  and column 2's width binds), its first frame's caption the one it settles on; column 2's card at the row's top and
  its title on the list title's baseline, the figure's and the conditions card's (C58, to 1 px); the choice kept
  across a view switch and per tab;
- the collapse (T-TRAD's collapse clause) at 1440 × 900 and 1280 × 800: the card its 42 px title row (its title's
  baseline the list title's, to 1 px) above the
  conditions card, which reaches the row's foot (no empty column), T-TRAD's manifest of the conditions card held with
  the collapsed card as the instrument, the state kept across a view switch and on another tab, and Expand showing the
  figure under the segment with its caption's three lines drawn again and its audit registered and clean (§9); the
  polar tab's view, mounted since the first step, reads collapsed when shown;
- T-COUNT for every yoga of the list: the rings drawn (every ring-able graha's), the rings shown (the participants'),
  the dimmed (the other natal grahas), the chart standing still across yogas (every chart text's box unchanged);
- `verify()` clean in North, South and East, both sizes and both themes, and S13-A1 (the place, s and the body's height
  from §1's rule, the key directly under the legend (or the caption's lines), below the key or the legend the rule line
  within the card's own spacing, the card's foot), with a shot of each style at each size;
- the crowded cell: the Delhi 1962 chart in North, South and East at 1440 × 900 and 1280 × 800, a yoga ringing
  grahas of its eight-graha Capricorn cell, `verify()` clean (every ring, shown or not), with a shot of each;
- the rule line (S13-A3: `ringed = engine`, the tags element by element via `.inst-tag`, never their concatenated text;
  the instance on the rule line the caption's name for Sunaphā, Rāja Ma–Ve and Gajakesarī; Gajakesarī under the
  `moon-kendra` rule, set from the conditions card's Change rule as a user sets it, its citation `Raman, yoga 1` drawn
  once and its tag `rule in force (from the Moon only)`, titled with the setting's other value and heard as drawn,
  SCOPE C108) and the captions at 1390 and 1394 (S13-A2);
- T-LINK where both cards show, the stacked tier (1280 × 800 at 150 % zoom, the view about 853 px wide, §1; the
  conditions card first): a hover
  on the figure's Moon marks the card's Moon button and a hover on that button marks the figure's Moon, selecting
  nothing; a click on the figure's Moon, Enter on the card's and a click on the card's each select the Moon in both
  (the Moon token is scrolled into view first: the chart is taller than the zoomed window; the inspector is a closed
  drawer below 1280 CSS px, which a selection does not open); then at 1440 × 900 across the segment, the figure's Moon
  selected and Conditions showing its Moon pressed, and the card's Moon selected and Yoga Figures saying it selected,
  the docked inspector's focus the Moon (a Graha) after each; and Enter in the figure (its Tab stop, ↓ to the Moon's
  token, Enter) selects the Moon in the figure and the inspector. Then selecting a yoga leaves the focus object
  unchanged (T1-09 Companion): with the Moon selected, a ↓ on the list and a click on another yoga each leave the
  inspector on the Moon and the figure's hit saying `; Moon selected` (and the Conditions card's Moon `aria-pressed`
  where the yoga names the Moon); the same with a bhāva focused (the inspector stays on that Bhāva) and with no focus
  (it stays None). T-FAIL is unit-tested (a participant missing from the bodies);
- the Devanagari runs' sidebearings (§2): the unit test's `DEVA_SIDEBEARINGS` measured again in the page on the app's
  own face (OffscreenCanvas `measureText`, as ChartView measures ink) at 10 to 16 px, each within 0.002 em;
- the unknown time (§6): every yoga rings the engine's participants at the working moment, dotted (`.pill-sel.ring.vy`)
  exactly where they vary and a ring is shown, solid elsewhere; for every yoga whose participants vary, a ring or none,
  the caption's ringed line in the varies mark and the spoken line with the varies words (`Ringed: … (varies with
  birth time); …`, `No graha ringed (varies with birth time).`), at least one of each; in a dotted figure the ringed
  graha's house hit and its ↓ announcement with the varies words; `noNoonValues` over the figure's texts with the docked
  inspector at the Moon (§6) at 1440 × 900, and in North, South and East that scan, `chartNoon` (South and East: the
  centre's Lagna its sign alone) and `workingDegrees`, with shots of South and East; then in the stacked tier, where the
  conditions card shows, `noNoonValues` over the figure's texts and the card (`NOON_SCOPES`) in the display's numerals
  and under Devanagari numerals;
- the per-tab state, the audit at the audit widths in light and dark, under Increase Contrast (the `hc-light` and
  `hc-dark` themes, and `prefers-contrast: more` over parchment light; I6, INSTRUMENTS §1 T-A11Y) and at the reduced
  heights, Copy as text, T-IDLE, T-PERF (the 120-step scrub on the list's `↓` and `↑` across every yoga, §9) and the
  yoga change's 400 ms total (§9), R-R's cold view switch (a fresh tab of the reference chart per run, the figure
  preset as its segment, each run checked cold by the kit, alone and with host B busy: §9, ruling C59), and state
  coverage;
- T-A11Y's listed keys (§5), each with its effect: ArrowRight and ArrowLeft move the house (its keyboard ring the ink's
  colour, never the participants' accent), ArrowDown and ArrowUp step a house's grahas (the announcement names the
  graha and its ring state), Home and End, Enter on a graha selects it (the house's hit `; <Graha> selected`, the
  inspector a Graha; the Moon drawn in reverse: its ground the ink's colour inset by the ring's half stroke, its letters
  the chart's ground, its ring shown whole round it, no rule in the ring's ground), Escape returns from the graha to
  its house; each key
  default-prevented, so the shell does not act on it. `↑`/`↓` on the focused list moves the yoga with the chart standing
  still (every chart text's box unchanged) and the rings cross-fading.

The kit's `auditInstrument`, `a11yTabStops` and `focusSweep` read `svg.inst-svg` and a focus outline on the focused
element; the figure's drawing is ChartView's `svg.chart-svg`, whose focus ring is a separate `.kring` polygon, so the
step runs the same passes with the figure's selectors (`auditFigure`: the kit's audit reading at the kit's audit widths
(`AUDIT_WIDTHS`, 1280 to 1728, 900 high), each at 2x and at 1x (`AUDIT_DPRS`), in light and dark, the size and ratio
set as the kit's audit sets them (a CDP device-metrics override, each reading waited for until the page says that size
and ratio, the first at a ratio after a scene laid out there, a reading that never takes failing a check; fix round 1
of wave 4: the step audited at the window's own ratio alone, so a hairline or a clip at the other ratio went unread),
at each width the rule line drawn and set alike in both themes at both ratios, then after a switch away and back at
1280 × 900 set as before it (the kit's T-AUDIT rule-line checks, read on the shown card; wave 5), and at the reduced
heights, with one Tab stop in the chart and its `.kring` at each key; the figure has no probe, so there is nothing to drag at the reduced heights, which the step prints as a
note, never as a check that cannot fail (ruling C83; review 1 of wave 3, #3: nine `ok` lines held nothing); §12 IK).

**State coverage** (T-STATE, IK.md §16) runs the same way, in the step's own loop over the kit's five states
(`COVERED_STATES`: the second chart, Devanagari labels, the unknown time, the polar place, reduced motion), for Sunaphā
and Gajakesarī. A state the step has no setter for fails a check and is skipped, so one missing setter never drops the
others (review 1 of wave 4: the kit's fifth state, the second chart, threw on the first pass and lost every state's
checks). The second chart is test/fixtures/instrument-states.json `secondChart`, saved through the API as `E2E Yoga
second chart` and opened afresh (the kit's `freshTab`), as S17's step opens its own. In each state, for each yoga:

1. the state read as holding (the kit's `stateHolds`: the active tab's chart at the second chart's instant and place,
   exactly; the stored labels Devanagari and a Devanagari letter drawn in the card's body; the unknown-time record; the
   polar warning; the reduced-motion query);
2. at rest, under the figure segment: `auditFigure`, Copy as text = the spoken list with the list reached line for
   line in the accessibility tree (`copyEqualsSpoken`), and T-PERF; under Devanagari labels also the checks of §13.2
   and §13.4 in the label mode, and the step line and each legend option heard in the spoken list's Latin words;
3. at Show how's step 1 (the step line read at it): the same `auditFigure` with the step as its mode (`o.mode`: entered
   first, read as held after every reading, after the switch away and back and after T-A11Y's keys at each reduced
   height, before their closing Escape, which at a house is the card's own key back to rest, after which the step is
   entered again; one check that it held at each), Copy as text = the spoken list, and T-PERF, the step read as kept
   after each cold mount (it is the tab's, §13.4). Review 2 of wave 4: the step was audited at each audit width at the
   window's ratio alone, with no reduced height, T-A11Y walk, T-EQ or T-PERF;
4. T-EQ in the stacked tier (1280 × 800 at 150 %, §1), both cards on screen, at rest and at Show how's step 1 (a pick
   clears the step, so the step is entered after it): the yoga the list selects is the conditions card's; the rings
   the figure shows are the card's Grahas, no more and no fewer; the rings dotted exactly where the card marks its
   Grahas as varying and a ring is shown (§2, §6);
5. under the unknown time, in the stacked tier, the conditions card shown: the noon scan (`noNoonValues`) over the
   figure's texts and the card (`NOON_SCOPES`) and Copy as text, at rest and at Show how's step 1, each in the
   display's numerals and again under Devanagari numerals (IK.md §9: the registered scan holds the numerals the page
   writes); then at 1440 × 900, under the figure segment, the noon scan over the figure's texts (`FIG_SCOPES`) with the
   docked inspector at the Moon (`moonFocus`, §6), at rest and at Show how's step 1, each in both numeral systems, and
   the working degrees (§6).

Each yoga × state then records one check that it ran with no failure (review 1 of wave 4: the step checked Copy as text
once, in its plain state, held nothing to T-EQ or the state holding, and scanned the conditions card for noon values
where the segment showed only the figure). Run S13-w4-fix3-r1 (review 2 of wave 4's fixes; `yogas`, `overview`,
`instruments/yoga`): 3144 checks, 0 failures; each of the ten yoga × state passes held at Show how's step 1 at all 33
of its audit's readings and kept the step across all 120 cold mounts of its T-PERF (first paint p95 9.1 to 10.1 ms at
1440 and 1280, against 50); the unknown time's noon scans found every scope shown, the conditions card in the stacked
tier and the docked inspector at the Moon (a Graha, 12 rows) at 1440 × 900, in both numeral systems. Run
S13-w4-fix3-r1m (`instruments/yoga.motion`): 196 checks, 0 failures, the last frame of the cross-fade the cold
render's to 0 device pixels. T-LINK is run the same way: the figure's selected graha is read from its house's hit
(`; Moon selected`), its hover from the chart's `data-hover-point`, the card's from `aria-pressed` and `data-linked`;
the pointer is moved to the Moon token's measured centre (the chart's `svg` takes the pointer, not the token's group).

`yoga.motion.mjs` (T1-09 Motion REVEAL; INSTRUMENTS-PORT §6.5 "the overlay cross-fades"): every ring is drawn at every
draw (§2), so a yoga change cross-fades the rings, every chart text standing at its anchor. REVEAL is INSTRUMENTS
§1.6's: opacity only, a ring arriving over `--dur-fast` (120 ms) on `--ease-enter`, a ring leaving over `--dur-quick`
(80 ms) on `--ease-exit` (R12: no other easing). The dimming is a fill, which REVEAL does not interpolate, so it
switches at the change, in the frame the rings start. The rev3 build ran all three over 120 ms `linear` and tweened the
tokens' fill and the arrows' stroke; its step asserted a linear midpoint, which the token easing does not give. T1-09
Motion's "cross-fades `--dur-fast`" is asked to read §1.6's two durations (§12). The rev2 build deferred the cross-fade
to 2A-3; it is built here. The step changes between the first two present yogas of the reference chart whose rings
differ both ways (each rings a graha the other does not, read from the engine; the rev2 fix build changed from
Gajakesarī, absent on the reference chart, so its outgoing rings were none and the check held nothing), pauses the
card's CSS transitions as they start and steps them through their own timeline (the Web Animations API: each
transition's `currentTime` at 0, 25, 50, 75 and 100 % of its duration), with a frame shot at each (`yoga-crossfade-0` …
`-100`, and `yoga-crossfade-cold`): every running animation a CSS transition of `opacity` alone, an incoming ring's on
`--ease-enter` over `--dur-fast` and an outgoing ring's on `--ease-exit` over `--dur-quick` (each read from the
animation's own timing and the tokens' computed values); at 0 % the outgoing rings shown and the incoming not, and at
50 % of each ring's own duration its opacity the value its easing gives there (the cubic-bezier solved at t = 0.5, to
0.02). The last frame must be the cold render's (the view switched away and back, which runs no transition) and the
settled frame's (the transitions finished) in its DOM, in every chart element's computed paint (opacity, fill, stroke
and their opacities, visibility) and in its pixels, the whole chart, with no tolerance (INSTRUMENTS-PORT §4.7: "same DOM
serialisation, then pixel equality"). A difference fails and is reported with its count and where it lies, inside the
graha tokens' boxes (where the cross-fade paints) or elsewhere. This check is stable only where the page is rastered on
the CPU: ruling C16 (SCOPE) has the e2e harness launch Electron with `--disable-gpu-rasterization`, which it now does
(`harness.mjs` `launch`, its rasterization status checked each launch); the evidence for the ruling follows. Under
Chromium's GPU rasterization, the default, two captures of the chart
with nothing changed between them can differ. On the reference chart at 1440 × 900 (light) the frame's colour #3B4558 is
captured as 61, 69, 86 or as 61, 69, 87, by rectangles that change from one capture to the next. In one run of the S13
P8 probe (`S13-p8-loop2`) the frame's right inner column (x 1045, rows 176–286) was at 86 in the 0 % and 25 % shots, at
87 at 50 %, at 86 at 75 % and at 87 at 100 %, while the transitions changed only the rings' opacities inside the tokens'
boxes; the cold render's capture differs the same way from run to run. In every run the DOM and every element's computed
paint are equal in all three frames. The S13 P8 flag sweep (`S13-p8-loop3`: five runs of the step per launch, built
without any compositing rule) settles the cause. With no flag three runs of five failed (526 and 562 device pixels off
the cold capture, by up to 8 levels; 224 off the settled frame, by 1). With `--disable-gpu-rasterization`, and with
`--disable-gpu`, every run passed, five of five each; the frame's column was at 86 in all 30 strip shots of each launch
(against three patterns of 86 and 87 without a flag), and under `--disable-gpu-rasterization` eight captures of the
unchanged chart were identical. No rule in the chart's CSS removes the difference: a compositing layer for the drawing
(`will-change: transform` on the svg) narrowed it to that one column but still failed three runs of six, and a layer per
ring (`will-change: opacity` on `.pill-sel.ring`) failed one run of four; neither is kept. Then, with and without
reduced motion, over three yogas: every change ends on the new yoga's rings with every chart text still; under reduced
motion no animation is running two frames after the click (base.css sets every transition to none).

**The figures' marks on a yoga change (2A-3).** The lit, dashed, dotted and hatched bhāvas and the badges are the
yoga's own statement: they switch at the change, in the frame the rings start, as the dimming does, and only the
rings REVEAL (a mark is not a graha's: no mark of the old yoga stands for a mark of the new one, so there is nothing to
cross-fade; a bhāva lit in both stays, its fill one element). The step therefore reads the chart's own texts without
the badges' words (a badge's words are the yoga's, §13.2, and change with it), and holds the marks: at 0 % and at 100 %
of the strip the lit, dashed and dotted bhāvas and the badges (placed, or listed in the caption) are the new yoga's as
IR-YO §3.2 restates them from the engine's refs, and every running animation is still a ring's opacity (no mark
animates on a yoga change). Its pixel comparison ends on the cold render of the new yoga (INSTRUMENTS-PORT §4.7: the
last frame against a cold render); the settled frame is held to the cold render by its DOM and every element's
computed paint, not by its pixels: under GPU rasterization (above) the S13 2A-3 build's settled capture differed from
the last frame by 1 level in 67 device pixels spread over the whole chart (78 before 2A-3), the DOM and every paint equal
(run `S13-figures-rev1-r2-motion`).

## 12. Requests (files this package does not own)

- Lead, `docs/plan/INSTRUMENTS.md` T1-09 Placement and `docs/plan/INSTRUMENTS-PORT.md` §6.5 (R-E): amend the three
  equal columns to §1's placement (the `Yoga detail` segment in the view bar's segment place, A8, picking column 2's
  card at every size of the wide and compact tiers, so the row's card titles keep one baseline, C58;
  Conditions by default; collapse gives the column back to the conditions card; s from the row's measured height and
  column 2's width, floor 395, ceiling 599; at 1440 × 900 with the banner s = 522, at 1280 × 800 s = 402) and the rule
  line's tags to §3's words (no engine ids, no catalogue tag, the source's short form); note under T1-09 Figure that
  the ring is the 1.5 px stroke T1-09 names, that two rings in a crowded cell need RING_GROUND (8 px) of ink between
  them, so the figure packs its chart in its own room and draws no degrees (§2), and that the floor is set by the
  eight-graha Delhi 1962 chart under Devanagari labels on their measured ink; record that the overlay's cross-fade
  (T1-09 Motion REVEAL, §6.5's e2e list) is built in this phase, every ring drawn and faded by opacity (§11; the rev2
  spec had asked to defer it to 2A-3).
- Lead, `docs/plan/INSTRUMENTS.md` T1-09 (rev3 review): Rule line, "its Q-ids, the reading in force and the other
  reading in the tag's title" to "the reading in force and the other readings, with their sources, in the tag's title"
  (§3: a practitioner cannot look up a developer spec's question numbers); Motion, "the overlay cross-fades
  `--dur-fast`" to "the overlay's rings REVEAL (§1.6: `--dur-fast` in, `--dur-quick` out, opacity only); the dimming
  switches at the change" (§11).
- Inspector owner, `src/renderer/src/components/planetFacts.ts:1094` (the empty-state hint for `yogas`) and
  `components/Inspector.tsx`: done. The hint reads the tab's Yoga detail segment and the card's collapse
  (`Inspector.tsx:211-213`, `noFocusHint(…, yogaFigure)`): `Select a graha in the figure's chart or in the functional
  natures` with the figure shown, the Grahas row's words under Conditions (test/ui/inspector-unknown.test.ts holds both).
- IK, `test/e2e/lib/instruments.mjs`: `auditInstrument`, `a11yTabStops`, `focusSweep`, `linkBothWays` and `countMarks`
  read `svg.inst-svg` and a ring on the focused element itself. Give them the drawing's selector and the ring's
  selector as options, so an instrument drawn by the app's ChartView (the figure, later T1-04's chart layer) runs the
  kit's helpers unchanged.
- IK, `src/renderer/src/instruments/ui/RuleLine.tsx`: as IN-karaka §12 (the Unverified tag as the shared Badge). A
  tag's runs are one inline element now (§3: done; the view's override is removed).
- IK, `test/e2e/lib/instruments.mjs` `viewSwitch`: a `cold` mode that is R-R's: done (ruling C59: `freshTab`, the
  cache and prefetch hooks and the prepare hook that presets the figure as the fresh tab's segment), and the figure's
  step times R-R's cold switch with it (§9).
- IK, `src/renderer/src/instruments/ui/InstrumentCard.tsx`: an `onCollapsedChange(collapsed)` callback and one collapse
  state for every mounted card of a surface (`useCollapsed`): done, and the view uses both (§1).
- IK, `src/renderer/src/instruments/kit/measure.ts` and `kit/fit.ts`: `kitMeasure`'s `deva` family, the DOM-free
  `fitLadder` and `DEVA_EM` in the DOM-free `kit/fit.ts`: done; the figure's model imports all three, so it keeps no
  copy of the kit's Devanagari size (§4).
- IK, `src/renderer/src/instruments/ui/InstrumentCard.tsx`: as IN-karaka §12 (the title's runs; the spoken lines
  through `Txt`, so a line could name a yoga in IAST). The figure folds the name's marks in its spoken lines until then.
- IR-SKY, `src/renderer/src/model/labels.ts`: its inclusive house counts (`houseOfSign` imports) now reach `houseFrom`
  through `model/geometry.ts`; nothing to change, noted for SKY §5.4. `components/planetFacts.ts` no longer keeps a
  private copy (the U3 entry below, IR-SKY R5: done).
- IK, `test/e2e/lib/instruments.mjs` `noNoonValues` / `scanNoon`: leave out text inside a part marked as a working value
  (`.vy` holding the `VARIES_SR` words, W14), so a package can hand the kit the inspector whole: done (`noonTexts`,
  `VARIES_WORDS`), with the inspector given a focus (`o.focus`); the figure's step now scans the inspector through the
  kit and its own inspector scan is gone (§6).
- IK, `test/e2e/lib/instruments.mjs` `traditionManifest`: also record, per size, whether the companion's first table
  row lies inside the companion's visible box (the figure's step checks it itself, §1).
- Inspector owner, `src/renderer/src/components/Inspector.tsx` (`LordIn`; the Special points' Indu Lagna): under an
  unknown time the Birth block's Lagna lord prints the working moment's degree (`Ma in 10 Le 6°35′`) and the Indu
  Lagna the Moon's working degree (`Le 22°25′`), marked but single; write the day's range, as the Birth block's Moon
  line does (`moon-arc`), or the varies words alone.
- yogas owner, `docs/spec/yogas.md` §11 Q9: the row reads "for Amala and the house tests", while the readings (S2 §6.8)
  name it at Amala only; record why (Santhanam's note stands at BPHS 36.5–6, Amala's verse; the other house tests follow
  astro-core §5.2's whole-sign count, which no source read disputes for their rules) or ask for Q9 on every
  house-tested yoga (which would put a Disputed control on nearly every conditions card).
- IR-YO, `docs/spec/yogas.md` §3.16 and §11: the parivartana class: ruled (SCOPE C91), yogas §11 Q24 is `[VERIFIED
  PD 6.32]`, not DISPUTED. Wave 3 had added Q24 to `SECTION_11` and its reading to `Y.ruleDisputes`; wave 4 takes both
  out, so a Parivartana item has no `disputed` tag, no `disputes named` check and no Disputed reading on the conditions
  card (§3). S2 §6.8's `parivartana.*` row and S2 §13's Q24 disclosure go with the model, which S2's own unit test holds
  to that table (spec first); the rest of S2.md is the 2B fold's (C91).
- Settings owner, `src/renderer/src/model/settingsMeta/yogas.ts`: the option labels by the passages the rules' sources
  cite (`BPHS 36.3–4`, `BPHS 37.11–13`), and the BPHS 36.3–4 option's disputed source worded as the rule's title, line
  15 of the same file and S2 word it (`kendra from the Lagna or the Moon, joined or aspected by a benefic, not
  debilitated, combust or in an inimical sign`): done. The options' values `bphs-36.3` and `bphs-37.11` stay, so no
  stored setting moved.
- Lead (SCOPE C72, PORT §6.5 Tradition): the citation drawn twice once the option labels equalled it: ruled (SCOPE
  C89) and built: the kit draws a variant tag whose words are the source `rule in force` (IK), and the figure's
  `ruleTags` sets that tag so, its title naming the setting and its other value (§3).
- Lead (PORT §6.5 States, IR-YO §3.2 and §8(h)): a failing alternative of an OR group that holds, drawn, stepped and
  spoken as a reason (review 2 of wave 3, 8 absent items over 5 charts, and the present items that dashed a bhāva they
  lit): ruled (SCOPE C94) and built (§13.1). IR-YO §3.2 and §8(h) are amended by IR-YO; PORT §6.5 States reads, at the
  2B fold, `absent yogas show the figure of the failing clauses of the groups that fail only (dashed); present yogas
  their passing clauses only`.
- U3 (the Inspector owner), `src/renderer/src/components/planetFacts.ts` and `components/Inspector.tsx` (IR-SKY §10
  R5): the private `houseFrom(from, to)` of planetFacts.ts, which took the reference first: done. Both files import
  GO6's `houseFrom` from `@shared/astro/houseFrom`, the counted sign first, at every call R5 lists. This package's own
  copy, `model/geometry.ts` `houseOfSign`, already wraps GO6.
- Lead, `docs/plan/INSTRUMENTS.md` T1-09 Interaction and keys and Placement, `docs/plan/INSTRUMENTS-PORT.md` §6.5
  Placement (`segment in column 2`) and §9.1's I1 row (`the Yoga detail segment in column 2`), INSTRUMENTS §A8's table:
  the segment stands in the view bar before the `Yogas view` segment (§1), not in column 2, so its `28 px high, opens
  the column` goes; the Tab order is the view bar's `Yoga detail` segment, then `Yogas view`, then the list, then
  column 2's card (§5), not the list first; A8's table lists the Yogas view's `Yoga detail` segment beside Vargas',
  Daśā's, Strength's and Overview's. Done in A8, T1-09 Interaction and keys, PORT §6.5 Placement and States and the I1
  row; one phrase is left, T1-09 Placement's `the figure is a segment of column 2 at every size` (the segment stands in
  the view bar and picks column 2's card, as the same sentence goes on to say).
- Lead, `docs/plan/INSTRUMENTS.md` T1-09 Rule line and `docs/plan/INSTRUMENTS-PORT.md` §6.5 Tradition (SCOPE C89,
  C108; wave 5): `[rule <the Settings option's words>]` reads `[<the Settings option's words>]` as the kit sets a
  variant tag, `[rule in force]` where those words are the line's source and `[rule in force (<their other words>)]`
  where they begin with it (`[rule in force (from the Moon only)]`), as §3 builds it.
- INT / display, `src/renderer/src/components/ChartView.tsx` for every chart (display §6): the `<title>`'s `lang`
  where it carries IAST, and the `ol`'s house lines with their IAST runs tagged and their digits in the numerals in
  force, as the figure now writes them (§5); the pre-port markup hashes then move for every chart.

- Lead, `docs/plan/INSTRUMENTS.md` T1-09 Interaction and `docs/plan/INSTRUMENTS-PORT.md` §6.5 (2A-3): ruled C13
  (option a), built as §13.10: the caption column is the legend of clauses and cancellations, Enter isolates or hatches,
  Esc clears; Show how's steps stay (§13.4). Amend T1-09 Figure to §13's choices: the lit fill `--bg-active` (R10 as
  ratified, not `--accent-wash-2`); a lordship's badge by its lord, not by the ruled bhāva's number; the exchange badge
  the word `exchange` (W3), not `⇄`; marks dotted per clause by the engine's varies fields (W14), not every ref of an
  undetermined item; a badge in a crowded row reads as its graha's by a leader (T1-09 Labels' leaders, 2 px short), a
  relation's badge by either graha it names; the listed clauses one line per bhāva (§13.3).
- IK, `src/renderer/src/instruments/kit/rule.ts`, `ui/RuleLine.tsx` (and its chip's style) and
  `test/ui/instruments/kit/ruleLine.test.ts` (review 1 of wave 4): a tag kind `disputed` (`RuleTag['kind']`), drawn
  as a variant's chip is, whose words say its kind: done (IK.md §11), and used (review 2 of wave 4): `ruleTags` passes
  kind `disputed`, the spoken list and Copy as text say every tag through `tagSaid`, and the e2e reads the rule line's
  hidden words against the spoken list's rule line for Gajakesarī and Rāja Ma–Ve (§3, §11).
- Lead (SCOPE C89): Gajakesarī under `moon-kendra` named its source twice on the rule line, `Raman, yoga 1 [rule Raman,
  yoga 1 (from the Moon only)]`, since C89 covers a variant tag whose words equal the source: ruled (SCOPE C108, C89
  extends to words that begin with the source) and built: the kit's `ruleInForce` draws `rule in force (from the Moon
  only)` (IK), and `ruleTags` sets the tag through it, so the spoken lines and Copy as text say it as drawn (§3).
- Lead, `docs/plan/INSTRUMENTS.md` T1-09 Accessibility (review 1 of wave 4): the absent Gajakesarī's spoken lines are
  IR-YO §4.2's, `A benefic with Jupiter: fails. No benefic with Jupiter.` and `A benefic aspecting Jupiter: fails. No
  benefic aspecting Jupiter.` (the label, the result, the fact), not `No benefic with Jupiter: fails` (the fact read as
  the label, which says the opposite of the chart; IR-YO §8(h)); amend it with the Placement and keys entry above:
  done. The `moon-kendra` example before them (IR-YO §11 R4) read the fact as the label, `Figure: Gajakesari.
  Jupiter in house 10 from the Moon: passes`; since the close-out's docs pass (2026-12-19) it is IR-YO §4.2's form,
  `Figure: Gajakesari, present.` and `Jupiter in a kendra from the Moon: passes. Jupiter in house 10 from the Moon.`
- U1 owner, `docs/spec/redesign/U1.md` Instrument keys: add `Yoga Figures` to the card groups the sheet lists (after
  `Sūryāntara Dial`, before `Kāraka Ladder`) and Yogas to the hosts' order (Strength, Yogas, Jaimini), as the keymap,
  the sheet and the help step now have them (§13.4).

## 13. The figures (phase 2A-3: IR-YO's `refs`, `label`, `fact`, `figure.template`)

The rings, the packing, the caption, the rule line and the place of §1–§11 stand. 2A-3 adds the marks IR-YO §3.2 defines
over the item's fields; the renderer forms unions of the engine's lists and looks up words, nothing else (D24): it never
counts a house, reads a lordship or decides a sign. The bhāva of a mark is the chart's own numbering (the scene's cell
whose bhāva number is the ref's house), the same numbering the chart draws.

### 13.1 The marks

- **The clauses shown** (IR-YO §3.2, §4.2; PORT §6.5 States as SCOPE C94 amends it): the clauses that decide the
  item's result. A group of its own conditions (yogas §3: one `group`'s conditions OR-ed, the groups AND-ed) holds when
  one of its conditions passes and fails when none does. A present item shows its passing own conditions; an absent
  item the own conditions of its failing groups (each of them fails). A failing alternative of a group that holds is
  shown in neither: it is no reason an absent yoga is absent (CHART1's Adhi: `Mercury in the 6th, 7th or 8th from the
  Moon` fails while its own `Mercury a malefic, so not required` passes; E2E Ananya's Gajakesarī: `Jupiter in a kendra
  from the Lagna` fails while Jupiter stands 10th from the Moon) and no part of why a present one is present (Delhi
  1962's Nīcabhaṅga Ju lit bhāva 7 and dashed it again by its failing alternatives; CHART1's Rāja Ma–Ve lit bhāva 2 by
  its `conjunct` clause and dashed it by its failing `mutualAspect` and `exchange`). So a present item dashes nothing
  and an absent one lights nothing. The renderer finds the groups that hold from the conditions' `group` and `pass`
  fields alone (D24). The conditions card keeps every clause in its lettered groups: it is the condition table, and its
  note says `within a group, one row is enough`. An undetermined item is shown as at the working moment, its groups
  holding or failing as then. Cancellations draw nothing at rest; each is a step of Show how (§13.4). (Before C94 the
  figure showed every own condition of a present item and every failing one of an absent item, so on the review's 8
  absent items over 5 charts it drew, stepped and spoke a failing alternative as a reason; §12.)
- **Lit** (`fig-lit`): the bhāvas of the shown passing clauses (`∪ refs.houses`), filled with `--bg-active` (R10 as
  ratified, INSTRUMENTS-PORT §9). T1-09's `--accent-wash-2` is the focus bhāva's fill; the accent is the participants'
  alone (T1-09 Colour), so a lit bhāva is neutral. The fill lies under the lines and the tokens, like the focus wash.
  Against the chart's ground it measures only 1.17–1.22:1 in every theme (1.19:1 in hc-dark); ruling C63 (SCOPE)
  accepts and records this, since colour is not the only signal: the legend's rows name each passing clause with the
  place it counts (§13.10), the spoken clause lines and Copy as text give its result and its fact (§13.6), and the key
  says what the fill means (§13.7); a stronger wash would also lower the contrast of the dashed and dotted edges drawn
  over it.
- **Dashed** (`fig-edge dash`): the bhāvas of the shown failing clauses, the cell's own outline drawn again 2 px wide,
  `--text-2`, dash 6 gap 2. No open mark of the chart draws that dash: East's open Lagna edge
  (`.lagna-edge.vy`) is dash 4 gap 3, the open Lagna mark 2 / 2, the lagna lord's open rule 1.5 / 1.5 (the 2A-3 review
  build dashed a failing clause 4 / 3, so in East under an unknown time a bhāva 1 that no clause marks read as a failing
  clause's, by colour alone apart: Anaphā, Adhi and 15 more yogas of the unknown-time chart). The stroke stands on the
  cell's line, 2 px centred on it, so it reaches 1 px into each cell the line bounds, inside the LINE_CLEAR every token
  and number keeps from the line's centre, so nothing moves and nothing is crossed. Every side of a figure's edge is one
  weight: a side whose neighbouring bhāva shows an edge of its own at the same step (dashed or dotted), and a side of
  East's Lagna cell (whose edge stands on its Lagna band, below), is drawn by each of its two cells clipped inside
  itself, the two halves making the 2 px; every other side is drawn whole by its one cell (`figureEdgeSides`), an outer
  side's outer half in the chart's margin. Which sides are which is read at each step (`figShown` of the neighbour), so
  as Show how brings a neighbour's edge in, the side passes from whole to halves, never drawn twice (fix after review
  2: every side was clipped inside its own cell, so a side two edged bhāvas share drew 2 px and every other side 1 px:
  North's shared kendra half-diagonals read bold beside thin outer sides). The cells' sides meet end to end on one
  line or not at all, to the snapping of their corners (`sameSide`: each end within SIDE_SNAP, 0.5 px, of the other's;
  East's corner triangles end their sides on the unsnapped third and the squares beside them on the snapped one, 0.17
  px apart at 395; a unit test holds it in the three styles at the four edges), so a side's neighbour is the one cell
  with the same side. A ring keeps only PILL_EDGE (1.5 px) from the line's centre, so the figure's edges are cut by a window
  round each ring shown (its rect grown by RING_HALF + RING_OUT, the ring's own clearance; mask `fek`): no dash or dot
  runs 0.5 px beside a ring's stroke (the review build left 0.5 px between them, which merged at DPR 1). Each side of a
  cell is drawn as its own subpath from its lesser end (`sidesPath`: by x, then y), so a dash pattern, which starts again
  at each subpath, starts at the same end of a line whichever bhāva draws it, and two bhāvas edged on one line dash it
  in one phase, their halves meeting dash to dash (the review build drew each cell's outline as one polygon, its dashes
  on a shared line out of phase with the neighbour's: a 3 device px staircase in South). No bhāva is both lit and dashed: a present item dashes nothing and an absent one lights nothing (the clauses shown, above). East's Lagna cell, whose
  1.5 px Lagna edge covers that 1 px, draws its edge (dashed or dotted) on the Lagna edge's band, 3 px on the line
  clipped to the cell, over a 3 px `--chart-fill` underlay on the same band (`fig-edge gnd`), so the gaps between the
  dashes or dots show the chart's ground, as in every other cell: dash or dot against gap at least 3:1 in both themes.
  While it shows, the figure's edge stands for the Lagna edge on that band; the Lagna stays marked by its `As` token and
  the centre's Lagna line, and the underlay is a mark of the edge's step (`fig-m`), so at a Show how step that holds the
  edge off the Lagna edge shows whole. (The 2A-3 build's East Kemadruma hid bhāva 1's dashes under the Lagna edge; the
  first fix drew them over it with the Lagna's ink between the dashes, a hue change only: dash against gap 1.48:1 in
  light and 1.01:1 in dark, where the dashes ran into one rule, and the caution dots against the open Lagna's 4 / 3
  dashes 1.05:1.)
- **Varies** (unknown time; R-K, W8, W14, W16): a shown clause whose condition has `valueVaries` or `passVaries` draws
  its bhāvas' edge dotted (`fig-edge dot`: `--caution`, 2 px round dots at a 3.5 px pitch, `stroke-dasharray: 0.01
  3.5` with round caps) instead of dashed, whatever its result, and its badge's outline dotted `--caution` (1 px, dash 1
  gap 2, round caps). A clause whose fields say it holds all day is drawn as known.
  This replaces PORT §6.5 States' "refs drawn dotted" for every ref of an undetermined item: the engine decides varies
  per fact (W14), and IR-YO §4.4's fields are that decision. A bhāva that a varying clause and a fixed one both mark
  takes the dotted edge (the stronger statement); its lit fill stays. On East's Lagna cell, whose edge is 3 px (above),
  the dots keep the key's proportion: 3 px round dots at a 5.25 px pitch (`stroke-dasharray: 0.01 5.25`), as 2 px at
  3.5 (the 2A-3 review build's 3 px dots at 3.5 left 0.5 px between them, a near-solid run over the Lagna edge).
  A cancellation's condition with `valueVaries` or `passVaries` marks its bhāvas the same way at its step of Show how:
  their edge dotted with the hatch, shown at that step only (`vetoDot`), so the key's `dotted edge: a clause that varies`
  row shows with `hatched` (the review build hatched the noon Lagna's kendras for Śakaṭa's `moonKendraFromLagna` and
  Kemadruma's `kendraFromLagna` on the unknown-time chart with no mark of variance, beside a step line that marks the
  cancellation's result as varying).
- **Signs** draw no mark (IR-YO §3.2): a `navamsha` ref's signs are navāṃśa signs and never a place on the rāśi chart.
- **Hatched** (veto): a cancellation's bhāvas (`∪ refs.houses` of its conditions), with the chart's own hatch (`.hatch`,
  `--hatch`, masked round the ink as the dṛṣṭi hatch is; the figure draws no dṛṣṭi hatch, §2), only at that
  cancellation's step of Show how. The hatch has a shape for each result, so the step line's word is never the only
  signal: a cancellation that applies (a present item) or holds (an absent one) draws the hatch with whole lines; one
  that does not draws a broken hatch (`.hatch.open`: the same lines dashed 2.5 / 2.5, one dash and one gap to each
  5 px of line), keyed apart (§13.7). (The review build drew the same hatch whatever the result: CHART1's absent
  Kemadruma hatched the Lagna's bhāva at step 3 under `Cancelled if: A tārāgraha with the Moon: does not hold`, which
  reads as a bhaṅga in force.) The hatch's knock-out mask has, in the figure, a window round each Lagna line too
  (`LAGNA_LINE_HALF + KO_LINE_CLEAR`), so South's two corner lines, which run at the hatch's own 45°, never read as two
  more of its lines (the review build ran the hatch between and alongside them, colour alone apart). Each cancellation's hatch is drawn at every step as a mark of its step (`fig-m`) and
  held off (`off`, no opacity) at every other step, so it comes in over `--dur-explain` like the step's other marks and
  leaves on `--dur-quick` (the review build mounted it only at its step, so it appeared at once, never revealed).
- **Badges**: one per shown clause whose `refs.count` or `refs.role` is not null (T1-09 Figure).

### 13.2 Badges

- **Words** (S13's copy, IR-YO §3.2 "Badge words"), English, the grahas and the Lagna by their abbreviations in the
  label script (`pointAbbr`: `2 from Mo`, under Devanagari labels `2 from चं`, the token beside it being `चं`; the
  review build wrote `7 from As` beside `ल`, a mark the chart does not draw), by the condition's `refs`:

  | refs | words |
  |---|---|
  | role null, a `houseFrom` clause (`houseFrom(X,R)`) | the places it requires, never the place found (`count`, IR-YO's value v): `kendra from As`, `kendra from Mo` (1, 4, 7, 10), `6, 7 or 8 from Mo` (Adhi), `6, 8 or 12 from Ju` (Śakaṭa), `6, 8 or 12 from As` (Viparīta, a parivartana's duḥsthāna), `not 6, 8 or 12 from As`, `3 from As`, `not 3, 6, 8 or 12 from As` (a Mahā parivartana's), by the condition id (`HOUSE_TESTS`, the catalog's `inHouseFrom` sets; the unit test holds the table to the catalog) |
  | role null, a graha list, count n, from R | `n from R` (`2 from Mo`, `10 from As`): the place it counts, its requirement; a count of 1 from a graha `with R` (IR-YO §9 D14, a graha in the 1st from another is with it); from the Lagna `1 from As` |
  | role `none` | `no tārāgraha` (set TARA), `none of the seven but Mo` (SEVEN_NOT_MO: Rāhu and Ketu are not counted, yogas §11 Q17, so a node in the bhāva does not make the words false), `no graha` (ALL): the set named, never `empty` (IR-YO §9 D3) |
  | role `occupied` | `tārāgraha in a kendra` |
  | role `onlyBenefic` | `n from R: occupied, benefics only` (`10 from As: occupied, benefics only`, `10 from Mo: occupied, benefics only`: Amala's two clauses, which stand in one bhāva when the Moon is in the Lagna, told apart by the refs' count and reference). Both halves of the engine's test (`the n-th sign from R is occupied, and only by members of SET with the given nature`, yogas §3: `two 10ths, occupied and only by benefics`): the fix-2 build's `× 10 from As: benefics only` over an empty 10th read as true (no malefic there) beside its `×`, as if a malefic stood there |
  | role `dignity` | `own, mūlatrikoṇa or exalted` (Mahāpuruṣa `dignity`, its label's terms: `in own, mūlatrikoṇa or exaltation sign`), `not debilitated`, `not in inimical sign` (Gajakesarī: its label is `Jupiter not in an inimical sign`; the review build's `not inimical`, said of a graha, named its hostility, not its sign), `debilitated` (Nīcabhaṅga) |
  | role `combust` | `not combust` |
  | role `nature` | `malefic` |
  | role `conjunct` | `with a benefic` (`beneficsConjunct(X)` by X; by a benefic it lists, `with X`), `one sign` (`sameSign`) |
  | role `aspect` | `aspected by a benefic` (`beneficsFullAspect(X)` by X: a benefic aspects X, as `fullAspect(D,P)` by P is `aspected by D`; `benefic aspect` after Jupiter read as Jupiter's own aspect; by a benefic it lists, `aspects X`), `mutual aspect`, `aspects P` (`fullAspect(D,P)` by D; by P, `aspected by D`) |
  | role `exchange` | `exchange` |
  | role `navamsha` | `exalted in navāṃśa` (its label's term: `in its exaltation sign in the navāṃśa`) |
  | role `lord` | `lord of h` (`lord of 4, 11`: the ref's houses, the qualifying lordships, IR-YO §2.3) |

  Every number in the words (a count, a lordship's houses) is written in the numerals in force (`toNumerals`,
  `display.format.numerals`), as the chart beside it numbers its cells: `१० from चं`, `lord of ४, ११` under Devanagari
  numerals (the review build wrote `lord of 10` beside a chart numbered १…१२). The digits are numbers, not Sanskrit:
  they stay in the plain run, drawn by the digits' face (base.css), never tagged `sa-Deva`.

  The set and the fact's name are read from `factKey` (`Y.readFactKey`) and the condition id: lookups. A failing
  clause's badge reads `× ` before its words, and the words always state the clause's requirement, so `×` has one
  reading on every badge: the requirement denied (`Ju × with a benefic`: no benefic is with Jupiter; `Mo × 6, 8 or 12
  from Ju`: the Moon is not in the 6th, 8th or 12th from Jupiter). A `houseFrom` badge once wrote the place found
  (`× 4 from Ju`), which read as `the Moon is not 4th from Jupiter` while it was. A badge's words never name the graha it stands by or is listed under
  (the review build read `Ju × aspects Ju` for `Dispositor Saturn aspecting Jupiter`). Words read after their graha,
  whichever side of it the badge stands and as the legend leads them (§13.10): `Ju × with a benefic`, where the review
  build's `benefic with` dangled right of `Ju` and in every legend line (S13 green, review 3). T1-09's `⇄` for an exchange is the word `exchange` (W3: no arrow glyph in
  text; a badge is text).
- **Ink** (T1-09 Figure): 500 10 px, 4 px padding each side, 14 px high, radius 3, a 1 px outline inside its box on
  `--chart-fill`. Passes: `--text-1` outline and text. Fails: `--chart-line` outline, `--text-3` text, `×`. Varies:
  the outline dotted `--caution` (the text keeps its result's colour). Shape and words carry the result (✓ is the
  outline's weight and the absence of `×`); colour is never the only signal.
- **Where it stands.** A badge about a graha stands by that graha's token in the graha's own bhāva. Its graha is the
  fact's first graha argument, read from `factKey` (`Y.readFactKey`): `fullAspect(A,B)` → A, the aspecting graha;
  `beneficsConjunct(X)`, `beneficsFullAspect(X)` → X; `sameSign`, `mutualFullAspect`, `exchange(A,B)` → A; a fact
  with one graha (`houseFrom(X,·)`, the dignity facts, `lordOf(h)`'s value) → that graha. Never `refs.grahas[0]`,
  whose order is canonical (IR-YO §2.2: Nīcabhaṅga's `fullAspect(Sa,Ju)` has `grahas` `[Ju, Sa]`). A lookup, not
  astrology. A lordship's badge stands by its lord (the lit qualifying bhāvas show the ruled houses, and the badge
  says whose they are: T1-09's "a lord's ruled bhāva" badge by the bhāva's number did not say which lord). A badge
  with no graha of its own (a graha list's count or its set) stands in `refs.houses[0]` by the bhāva's number (the
  cell's numeral, with the Moon's ring round it where it has one, or South's bhāva number and its furniture); a graha
  list over several bhāvas that lists a graha (Kemadruma's failing `kendraFromLagnaEmpty`, `refs.houses` 1, 4, 7, 10)
  stands in the cell of its first listed graha, by that cell's number, so it stands where a graha that decides it
  stands (the review build stood CHART1's `× no graha but Mo` in bhāva 1, where only the Lagna and the Moon are, and
  Jupiter, which breaks it, stands in bhāva 10). Which cell a token stands in is the drawn scene's lookup. A
  relation's badge (`conjunct`, `aspect`, `exchange`: two or more grahas named) stands by its own graha where there is
  room, else by another graha its clause names, in the words that stand there (T1-09: an exchange's badge in both
  bhāvas; `aspected by Sa` by Jupiter). Each is placed in its cell's room: the packing region, or the cell's whole crowded room where it has one
  (South's whole cell with its furniture boxed, East's shared triangle; a badge is a mark, not a row of tokens), LINE_CLEAR
  from the cell's lines, clear of every token's ink, ring and chip, of the numerals and furniture, and of the badges and
  leaders placed before it by BADGE_CLEAR (2 px) between outer edges. The furniture is its own boxes: East's square
  cells reserve for their token rows the whole band from their furniture to the cell's foot, and a badge keeps clear of
  the sign's abbreviation and the bhāva's number alone, so it may stand between them (the review build kept the whole
  band, and with the rings' free ground left to a single place per row, Delhi 1962's Nīcabhaṅga Ju placed none of its
  nine badges in East at 402, `debilitated` among them, which reads by nearness at any place right of Ketu). In each row
  of the room the search tries the place centred on the anchor and the places just past each token or badge the badge
  must not read as (the nearest places that clear it), on whole device pixels; it takes the place nearest its anchor
  (the token's ink, or the number's box) by the gap between the boxes, then a place that reads by nearness before one
  that needs a leader, then the nearer row, then the badge's centre nearer its anchor's. It must read as its own, in one
  of two ways. **By nearness**: every token of a graha its clause does not name, and every badge placed as another
  graha's, lies farther from it than its anchor; and the badge stands centred as its own, measured on its drawn box:
  its centre lies in its own mark's span (its graha's mark, ink, ring and chip, or the bhāva's number for a badge about
  no graha; across: the mark's x span, beside: its y span), or nearer its anchor's centre than the centre of any token
  its clause does not name (the review build judged nearness by the gap between boxes alone, so a wide badge whose end
  came near its own graha stood centred over another: Delhi 1962 North at 1440, the Moon's `7 from As` centred over the
  Sun's ink). **By a leader** (a graha's badge
  only; a row of tokens as wide as the badge stands as near on every side): a 1 px rule in the badge's outline ink,
  straight down, up or across from the outline to 2 px short of its graha's mark (ink, ring and chip; T1-09 Labels:
  leaders end 2 px short), on the device grid (a rule of w CSS px centred at (k + ((w · dpr) mod 2) / 2) / dpr: a device
  pixel's centre at DPR 1, a boundary between two device pixels at DPR 2, so its 2 device px are whole and it is as
  crisp as the badge's outline; the review build centred it on a device pixel's centre at DPR 2, three device columns
  blurred), at least 3 px long, its foot LEADER_FOOT (4 px: past the
  outline's 3 px corner radius by a pixel) inside the badge's ends, keeping BADGE_CLEAR from every other mark, badge
  and leader; and the badge is never centred on a token its clause does not name (that token's span across the leader
  holding the badge's centre) that stands at least as near it as its own graha's ink; and the badge stands centred over
  its own graha's mark, its centre in the mark's span across the leader. A place that meets every rule but that one is
  not taken: the clause is listed in words (§13.3). (The review build placed 211 of its 1 577 led badges centred on
  another token, Chennai 1987's Bhadra: Mercury's `× own or exalted` centred under Mars, its leader 3.3 px long at the
  badge's end, and met 198 within the corner radius; the next build kept a led badge off its graha's centre as a last
  resort, which read as the neighbour's: Delhi 1962's Venus `× exchange` 41 px right of Venus between the Sun and Mars,
  and Jupiter's `debilitated` 37.5 px left of Jupiter with a 3.5 px leader.) A badge placed later never makes an
  earlier one read as another graha's. **On its row**: a place whose box reaches into a token's ink (any token of the
  cell) stands its centre on that ink's centre, to the nearest place of the search's grid (half its step: 0.5 px at DPR
  1, 0.25 at DPR 2), so its words share the row's line, as a token beside it does; a place that would reach into two
  rows of different centres is not taken. A place beside a badge already placed in the cell (their heights overlapping)
  takes that badge's top. One rule, so the Delhi 1962 `with Mo` beside Mars (bottom-aligned to the ring row, its
  baseline 2.5 px under Mars's) and the reference Gajakesarī's (centred on Jupiter) stand alike, and badges side by
  side never stagger by a pixel or three. The tokens never move (the packing does not read the badges, R10).
- **No place left**: the clause is listed in words (§13.3) and counts as drawn. Badges are placed in clause order, so the
  placement depends on the item alone, and Show how draws a subset of the settled badges in their settled places.
- **The audit** (`verify()`): every badge inside its cell by LINE_CLEAR from the lines, BADGE_CLEAR from every ink,
  ring, numeral, piece of furniture (its own boxes, above), other badge and leader; a badge without a leader reads by
  nearness; a leader runs from its badge's outline to exactly 2 px short of its graha's mark, meets the outline
  LEADER_FOOT or more inside the badge's ends and keeps BADGE_CLEAR from every other mark, badge and leader; a led badge
  stands centred on no token its clause does not name that is at least as near as its own graha's ink, and centred over
  its own graha's mark across its leader; a badge without a leader stands centred as its own (its centre in its mark's
  span, or nearer its anchor's centre than any token's its clause does not name); a badge whose height overlaps a
  token's ink has its centre within `BADGE_ROW_TOL` (1 px) of that ink's centre, and two badges of a cell whose heights
  overlap have one top. A badge that breaks one is a `verify()` problem, as a ring that touches is.
- **How many stand** (measured, the unit sweep of §13.9 at DPR 1 and 2, 3 styles × 395, 402, 522, 599, under SCOPE
  C94; review 1 of wave 4): of the 7 464 badge places of the four charts' yogas, 5 191 stand on the chart (715 with a
  leader) and 2 273 find no room and are listed (§13.3). At 522 and 599 in North, 22 of CHART1's 308 (7.1 %) are
  listed; Delhi 1962 in South at 395 and 402 lists 288. Delhi 1962's eight-graha Capricorn lists the most, 951 of the
  2 273 (CHART1 441, the unknown-time chart 392, the polar chart 489); the Rāja and Dhana items account for 863 of them,
  the clauses C94 still draws for them (a present item's passing clauses, an absent item's failing group). Before
  C94 the figure also drew the failing alternatives of an OR group that holds, and the sweep read 8 952 places, 5 522 standing (750 with a leader) and 3 430 listed: 44 of CHART1's 344 at 522 and 599 in
  North (12.8 %), 428 for Delhi 1962 in South at 395 and 402. The rules below moved those counts, each measured before
  C94: Amala's words naming both halves of its test (`10 from As: occupied, benefics only`, 49.7 px wider than `10 from
  As: benefics only`) listed 64 more of Amala's places (3 366 before, fix after review 2); the row rule (above, fix
  after review 1) listed 325 places more than the 3 041 before it, the places that stood between two token rows or off
  a row's line, now listed in words rather than drawn off the line (the sweep read the same counts with the rule's
  tolerance at 1 px as at half the grid step); without the shared top, verify() finds a 2 px stagger (an Adhi's
  `venus` and `mercury` badges side by side, North at 599). The earlier fixes moved the count three times: to 2 761
  from 2 639 with the first round's longer words (`none of the seven but Mo`, Amala's `10 from As: benefics only`), to
  2 862 with the second round's (the dignity and navāṃśa words, which stand 94 times and are listed 386 times), the
  leader's foot and the centred rule, the wider search winning some back; and to 3 041 with the third round's centring
  (a badge read by nearness centred in its mark's span or nearer its anchor than any token its clause does not name, a
  led badge centred over its mark across the leader), which lists the places that read as another graha's rather than
  stand them, with the round's words (`with Mo` for `1 from Mo`, `not in inimical sign` for `not inimical`). No
  leader meets its badge within `LEADER_FOOT` of an end, no badge stands centred on or nearer a graha its
  clause does not name, every led badge stands centred over its mark, every badge stands on its row, and `verifyScene`
  reports nothing, over all 7 464. Ruling C18 accepts the centring rule's cost: a badge that would read as another
  graha's is listed in words, never stood where it misreads; the row rule's cost is of the same kind (a badge off its
  row's line is listed, never drawn off it).

### 13.3 Listed in words

A clause with no place (IR-YO §3.2: no houses, no signs, count and role null; in `core@1` only Nīcabhaṅga's
`houseFrom(none,·)` and `houseFrom(Mo,Mo)` clauses) and a badge that found no room are listed in the caption column,
above the caption's lines, in the legend (§13.10: each listed clause one of its rows, after the legend's own lines):
one line per bhāva a badge would have stood in (its graha's bhāva, else its own), its
badges' words after the bhāva's number in clause order, a graha's badge led by the graha's abbreviation as it would
have stood by its token, in the label script (`Bhāva 2 · Ma lord of 5, Ve–Ma × exchange`, `Bhāva 7 · Sa × aspects Ju`),
a badge about no graha led by the place it counts and followed by its set (`Bhāva 12 · 12 from Mo × no tārāgraha`,
§13.10); a symmetric relation (`one sign`, `mutual aspect`, `exchange`: words that name neither
graha) led by both its grahas, its own first (`Ma–Ve one sign`), since on the chart its badge stands by their rings and
in words nothing else says with whom (the review build wrote `Su one sign` and `Su × exchange`, the pair's other graha
unsaid); then one line per clause with no place, its label, its result and its fact, as IR-YO
§3.2 lists it (`Mo, lord of Ju’s exaltation sign, in a kendra from Mo: fails. Mo not counted from itself.`: without
its fact the line read as contradicting the tradition, any graha being in a kendra from itself). The label and the
fact are in the label mode, as the conditions card's Condition column writes the same clause: S2's label parts
(`Y.conditionLabel`), each graha by the chart's abbreviation in the label script (`pointAbbr`: `Mo, lord of Ju’s
exaltation sign, in a kendra from Mo`; under Devanagari labels `चं, lord of गु’s exaltation sign, in a kendra from चं`),
as the figure's chart, its badges and the legend's leads write it, so the card names a graha one way in every label
mode (review 2 of wave 3: by `grahaShort`, the name under Devanagari names, the step line wrote `A benefic with गुरु`
beside the legend's `गु × with a benefic` and the chart's `गु`; a unit test holds the step lines, the legend's rows and
the listed lines free of any graha's name in every mode; the conditions card, a table, keeps `grahaShort`), and the
Lagna by its abbreviation (`pointAbbr('As')`: `As`, under Devanagari labels `ल`), as the badges, the key and the
chart's own token write it (review 2 of wave 4: the badges and the key wrote `As` while the step line and the
cancellation rows wrote `the Lagna`, and `लग्न` under Devanagari labels; the same unit test holds them free of the
Lagna's name), each run tagged in the mode it is written in, the ordinals in the numerals in force
(`Y.ordinalText`); the fact of a clause with no place in
the same runs (`houseFrom(X,X)`: `X not counted from itself`; `houseFrom(none,·)`: `No graha of the seven exalted in
P’s debilitation sign`, P the instance's graha), its plain text the engine's `fact` (a unit test holds them equal).
A label S2 does not have falls back to the engine's English `label`, its ordinals as words under Devanagari numerals
(`Y.ordinalWords`). (The review build wrote the engine's English `label` and `fact`, `The Moon … the Moon`, beside a
Devanagari name line and badges.) The spoken lines and Copy as text keep the engine's English words (§13.6). 12 px,
`--text-2`, each line wrapping at word boundaries inside the column (never clipped, never shortened: the words are the
clause's only place), each line's continuation hung 1 em under its first line (the head's line, where it has one), and
each clause with the comma after it kept whole on its line where they fit the column less that 1 em (`.yf-e.whole`,
`white-space: nowrap`, measured with the caption's measure, `clauseWhole`: the review build broke `Ju ×` from
`exchange` and `Ma lord` from `of 1`); the comma after a clause is the option's own last glyph, inside its box
(§13.10; review 1 of wave 3, #4: outside the box it stood a word space from its word), held off with the clause it
leads to (Show how), and the space after it outside the span, so a line breaks after the comma and never starts with
one (the third review's fix build began East's Delhi line `, Mo 7 from As`); a clause
wider than the column less the hang starts its own line and wraps at word boundaries inside its own box, its
continuation hung 1 em, the line break after it setting the next clause off with no comma (`.long`, §13.10;
`overflow-wrap: break-word`, never inside a word that fits a line). A head stands alone on its line where its first
clause does not fit beside it, without its separator (§13.10, `headAlone`, `headRuns`) (the fix-2 build
hung each headed line's rows in a grid of its own beside its head, so rows of consecutive lines started 15 px apart
and a 125 px column broke `12 from Mo no` from `tārāgraha` where the 200 px column held it whole). One line per bhāva keeps the block short where a crowded cell leaves no room (Delhi 1962's Capricorn: up
to nine badges at 395 in South, one line).
The block is part of the caption's foot block, so S13-A1 holds. Ruling C64's compact `+N` rung belongs to a card's
note of what is left out (the kit's `leftOutRungs`); the figure has no such note and no `+N`: every badge that finds no
room is listed here whole, never counted only, so nothing it leaves off the chart is out of sight.

- **Numerals**: the bhāva's number in a line's head is written in the numerals in force (`Bhāva १०` under Devanagari
  numerals), as the badges' words are (§13.2) and as the chart numbers its cells.
- **Varies** (R-K, §6): a listed clause the birth time decides writes its words in the shared varies mark
  (`.yo-varies vy`, titled VARIES_TITLE, VARIES_SR after it for a screen reader), as the status and ringed lines do: a
  badge's words whole where its clause has `valueVaries` or `passVaries` (the mark its outline carries on the chart); a
  clause with no place its result where `passVaries` and its fact where `valueVaries`. A badge's lead (its graha's
  abbreviation) is a run of its own, not part of the badge's words: it is marked only where the graha is the clause's
  varying value, a lord the engine names (`lordOf(h)` with `valueVaries`: Viparīta's `lord`) or a clause whose label
  restates such a lord (Viparīta's `lordInDusthana`, `labelVaries`, §13.6); elsewhere the graha is the fact's own
  argument, which no birth time changes, as the conditions card marks `10`, never `Su`, in `Houses Su rules` (the review
  build marked `Su lord of 10` whole). A line's head names its bhāva by a number counted from the Lagna: where the
  engine leaves the houses open (`factVaries(chart, 'houses')`, the lookup the conditions card's Placed row marks its
  houses by), the number is in the varies mark, whatever its clauses (the review build printed `Bhāva 10 · Ma × own or
  exalted` plain on the unknown-time chart, beside a Placed row marking the same `10th`). Nothing else is marked.
- **Show how** (§13.4): at step k a listed clause of a later step stands pending while the chart's marks of that step
  are held off (`yf-m off`: the kit's reveal opacity 0.38, `--dur-explain` in, `--dur-quick` out, hidden from a screen
  reader), so the words are stepped with the marks they stand for and no blank band opens in the foot block (fix after
  review 1: at opacity 0 the held rows left 65 to 140 px of blank between the shown texts, and the focused legend's ring
  framed them). A line's clauses stand in step order (clause order), so what shows is the line's first clauses, its
  bhāva's number with the first; a line none of whose clauses shows is pending whole. The review build listed every
  clause at every step (step 1 of Delhi 1962's Nīcabhaṅga Ju showed the clauses of steps 3 to 10 in words).

### 13.4 Show how (D) and the cancellation hatch

T1-09 asks for clause isolation and the cancellation hatch, and leaves to the lead how a clause is chosen while the
clause table and the figure are never on screen together (§1). Show how steps through them in order; the legend
(§13.10, ruling C13) isolates any one clause or cancellation directly.

- A `Show how` button in the card's title row (the card's controls, before Collapse), 24 px high (I6), titled `Show how
  (D) · back (⇧D) · rest (esc)` while single-key shortcuts are on and `Show how` while they are off (D29: a key that does
  nothing is never advertised; the review build named `D` either way), with `aria-keyshortcuts="D Shift+D"` while they
  are on. Its three words (`Show how`, `Next step`, `Done`) stand in one cell, the two not shown hidden in place, so the
  button keeps the widest word's width and its left edge never moves from rest to step to Done (the review build's
  width followed its word, its left edge jumping as the right-aligned button changed). `D` (gated, D29) steps forward while focus is in the card: step k of n shows the marks of the first k shown clauses (group order,
  the fields' order within), the step's own marks revealed over `--dur-explain` on `--ease-enter` (opacity only, R6:
  ≤ 480 ms), the earlier ones held; then one step per cancellation, every shown clause's marks with that
  cancellation's bhāvas hatched (its veto); the step after the last returns to rest (every shown mark, no hatch). `⇧D`
  steps back, `Esc` returns to rest (only while Show how is on, so the chart's and the shell's Esc are untouched at
  rest; an Escape the chart has handled, moving back from a graha to its house, is the chart's alone: the card leaves
  an event whose default is prevented, so one Escape never does both).
- The caption's step line (aria-live polite; 500 12 px `--text-1`, wrapping in the column; mounted and exposed at rest,
  empty and taken out of the column's flow, so a screen reader has the live region before the first step fills it: the
  review build mounted it `hidden` and filled it in the same commit) stands at the head of the
  caption column, 4 px under it (clear of the Show how button's 2 px focus ring at its 2 px offset), apart from the foot
  block (the lines, the legend and the key, §2, S13-A1), its auto margin taking the free ground between them, so as it grows from step to step it grows down into that ground (the review
  build put it in the foot block, which rose 36 and then 84 CSS px over Kemadruma's first three steps). At least 8 px
  stand between it and the block. Where its words do not fit that ground (the column's foot block nearly fills it:
  before SCOPE C94, Delhi 1962's Nīcabhaṅga Ju in East at 1280 × 800, ten steps and nine listed clauses, left 30 px;
  under C94 the same figure has six steps and five listed clauses, and every step's full words fit),
  the line takes a shorter rung, the first whose lines stand inside the column (measured after layout, before the
  paint, as the rule line's rungs are): its full words, then the step and its result (`Show how · 2 of 6 · passes`),
  then the step alone (`Show how · 2 of 6`). The rung is measured only on a column laid out in the page (one with client rects): a tab
  shown again lays its content out before its host is attached, where every box reads 0, so the measure waits for the
  next frame and picks the rung again from the full words, as it does whenever the words, the column's width, the
  edge or the faces change (fix after review 2: a measure on the detached column took rung 1 and kept it, so after a
  tab switch and back the line read `Isolated · 2 of 5 · fails` where its full words fit); a shortened line carries its
  drawn full words as its title (fix after review 1: the full line stood 30 px above the column, over the card's Next
  step button). The drawn runs write the chart's abbreviations, which a screen reader would read as letters (`from Mo`,
  `Ma lord of 5`); so at every rung the live region holds, visually hidden, the step as the spoken list says it
  (`howSaid`: `Show how · k of n · ` and the step's line of the spoken list, §13.6, Latin letters only, with the
  absent note after a cancellation's line, `Show how · 2 of 5 · None of the seven grahas but the Moon in a kendra from
  the Lagna: fails. Jupiter in house 10 from the Lagna.`), and the drawn runs after it are `aria-hidden` (review 2 of
  wave 4: the live region said the drawn abbreviations, and under Devanagari labels the Devanagari letters). Since C94
  neither figure whose step line's rung the e2e checks needs a shorter one there: Delhi 1962's Nīcabhaṅga Ju in East
  at 1280 × 800 keeps its full words at every step, and the reference chart's Kemadruma keeps them at every step at
  1440 × 900, where the e2e checks its rung. (At 1280 × 800 that Kemadruma takes rung 1 unforced, at every step in
  North and South and from step 2 in East, the foot block still; no check reads that rung yet: SCOPE C180(e).) So the
  e2e forces one (review 1 of wave 4: the check of a shortened line sat in a branch no run reached): on Delhi 1962's
  Nīcabhaṅga Ju in East at 1280 × 800, a test-only top padding on the caption's lines
  leaves the step line 40 px of free ground, then 20 px, then 8 px. At 40 px and at 20 px a step whose full words stood
  taller than the ground takes a shorter rung and every other keeps its full words, and every line stands inside the
  column: at 1280 the six steps' full words stand 32, 48, 32, 48, 48 and 48 px high, so 40 px holds both outcomes (a
  run where it holds only one fails, the case then proving nothing of the rung a line keeps), and 20 px shortens every
  step; at 8 px, where no rung's line fits, every step takes the last rung. At each rung above 0 the line's title is
  its drawn words at rung 0, its visually hidden words are those heard at rung 0 (the same at every rung), and its
  shown words, `aria-hidden`, are the rung's, shorter. The listed
  clauses and the key's rows a step does not show stand pending in their places (§13.3, §13.7), so nothing of the foot
  block moves from one step to the next, `D` or `⇧D`, and no band opens between its texts. The key holds the rows
  of every step at rest too (§13.7), so entering and leaving Show how, and isolating a legend row and clearing it
  (§13.10), move nothing of the block either (fix after review 2: the rows only a step shows, a cancellation's hatch
  and a veto's dotted edge, came in pending at the first step or isolation, and the end-justified block rose 64 px
  under the pointer, so a second click on the row just isolated landed on another row). It names the step: CHART1's Kemadruma (absent) reads
  `Show how · 1 of 5 · No tārāgraha in the 2nd from Mo: fails` (the clause's label and its result), and for a
  cancellation `Show how · 4 of 5 · Cancelled if: A tārāgraha in a kendra from As: holds. Not present, so none is in
  force; each is shown as evaluated.` (S2's cancellation words, `Y.cancelResultWord`, and on an absent item S2's
  `CANCEL_ABSENT_NOTE` after the result, as the conditions card's Cancellations caption says it); a present item's
  cancellation reads `…: applies` or `…: does not apply`. The label and the cancellation's words are in the label mode,
  as §13.3 writes a listed clause (S2's parts: `Y.conditionLabel`, `Y.CANCEL_LABELS`, each graha by the chart's
  abbreviation, `A benefic with गु: fails`; the review build wrote the engine's English `label` under Devanagari labels,
  `the Moon` beside `चन्द्र`); the step and the count, the ordinals and
  the button's accessible name follow the numerals in force (`Show how · २ of ५ · No tārāgraha in the second from
  Mo`: U6 §1, an ordinal that would meet a Devanagari digit is a word; the review build wrote `2 of 5` and `2nd`
  beside `Bhāva २`). Where the engine says the birth time decides it (R-K, §6), the result is in the shared varies mark
  (`passVaries`; a cancellation's `appliesVaries`), and where the label restates a lord the Lagna decides
  (`labelVaries`, §13.6) the lord's run alone is (`Ma` in `Ma in the 6th, 8th or 12th`: the duḥsthānas are the rule's
  own, as the conditions card marks only the lord; the review build marked the whole label), each mark followed by
  VARIES_SR in the drawn runs, and the heard words are the spoken clause line, its varies words included (the review
  build read `…: fails` as known for Kemadruma's step 2 on the unknown-time chart, whose spoken line says `fails, varies
  with birth time`). The button
  reads `Next step` while stepping and `Done` at the last step.
- A return to rest is said: the step line's live region is emptied at rest, and an emptied region says nothing, so `Esc`,
  `D` past the last step and `⇧D` from step 1 say `Show how at rest` in the app's live region (`announce`), and a
  cleared isolation (§13.10: `Esc`, Enter or Space on the isolated row, a click on it, the card's `Esc`) says `Selection
  cleared`, the words the chart and the other instruments say for a cleared selection (review 2 of wave 3: both exits
  were silent, so a screen-reader user could not tell whether `Esc` did anything). The e2e reads the region after each
  (run S13-w3-b2r2fix-r1: Space again and `Esc` on the isolated row `Selection cleared`; Show how's `Esc`, `D` past
  step 5 and `⇧D` from step 1 `Show how at rest`).
- The step is kept per tab (`mode: how:<item key>:<k>`, R-Q), so a view or tab switch keeps it; a new yoga starts at
  rest, and so does a yoga picked again: every yoga change clears the mode (the review build cleared nothing, so picking
  Sunaphā and then Kemadruma again brought back Kemadruma's step). Reduced motion: each step is discrete. A withheld figure has no Show how (the button stays, `aria-disabled`,
  titled `Show how is withheld while a check fails`).
- The keys are listed in the shortcuts sheet in a group of the card's own, `Yoga Figures` (keymap `yoga.how`: `d
  shift+d`, gated; `yoga.rest`: `escape`, which also clears the legend's isolated row; the legend's `yoga.legend`:
  `arrowup arrowdown arrowleft arrowright`, `yoga.legendEnds`: `home end`, `yoga.isolate`: `enter space`, §13.10), after Strength's cards and before the Kāraka Ladder, in the view bar's order
  of their hosts (Yogas is view 6).

### 13.5 Checks and T-FAIL

- `every clause drawn` (T1-09 Rule line): every shown clause is drawn: its badge placed or listed where it has a count
  or a role, its bhāvas marked (lit, dashed or dotted) in the chart's cells where it has houses, and listed in words
  where it has no place. The chart reports the badges it placed, the ones it could not, and its marked bhāvas
  (`onVerify`); a difference fails the check with the clause's id.
- T-FAIL `a clause without refs`: a shown condition (or a cancellation's) without `refs` fails `every clause drawn` and
  withholds the figure (the engine sets `refs` on every condition once IR-YO has landed; IR-YO §2).
- The rule line's checks: `ringed = engine ✓ · every clause drawn ✓ · disputes named ✓` (the last where disputed, §3).

### 13.6 Spoken lines and Copy as text (IR-YO §4.2, normative)

After the ringed line, one line per shown clause, `fold(label): passes. fold(fact).` or `…: fails. …`, with the
varies words (`, varies with birth time`) before the result's full stop where `passVaries`, before the fact's where
`valueVaries`, and before the label's colon for Viparīta's `lordInDusthana` where the item's `lord` condition has
`valueVaries`; then each cancellation, `Cancelled if: <S2's words>: applies.` (`Y.cancelResultWord`; the varies words
where `appliesVaries`), followed by its clauses. All in Latin letters (`latinName`). The chart's figure item (its `ol`)
ends at the ringed line (§5): the card's list, which describes the drawing, says the clauses once (the 2A-3 review
build said them in both, so a screen reader heard each clause twice).

### 13.7 The key

While a mark is drawn (and only then), the key adds one row per kind of mark. The rows are read from what the chart
drew (its `onVerify` report), at Show how's step: a bhāva's lit fill, its dashed edge and its dotted edge as shown at
that step (a dotted edge replaces the dashed one, §13.1, so a bhāva whose edge is dotted keys no dash), the badges it
placed by result, and the hatched bhāvas. A badge listed in words, a mark held off at the step and a dashed edge a
dotted one replaces key nothing (the review build keyed `× badge: the clause fails` beside a chart whose failing badges
were all listed, and `dashed` where every failing bhāva was dotted). Each row is an 18 × 12 swatch in the chart's
own ink, at the start of the key's slot, its dashed and dotted outlines drawn side by side (`swatchSides`) with every
corner closed: a dashed side runs the box's full length, so two dashes' ends meet over each corner (sides butt-capped
on the corner's centre line left the right corners a 1 px gap and the left ones a 1 px notch), and a dotted side runs
clockwise from its own corner, which its first dot covers; with its words: a lit bhāva (`lit: a passing clause’s bhāva`), a dashed edge
(`dashed: a failing clause’s bhāva`), a dotted edge (`dotted edge: a clause that varies`), a passing badge's outline
(`badge: the clause passes`), a failing one's (`× badge: the clause fails`), and at a cancellation's step its hatch by
its result in `Y.cancelResultWord`'s words (§13.1): `hatched: a cancellation that applies` (`holds` on an absent item)
and `broken hatch: a cancellation that does not apply` (`does not hold`), `a` and `cancellation` joined by a no-break
space so no line ends on the article. The varies item the key already has (`dotted: varies with birth time`) stays,
its sample `As` at the chart's token size as the ringed and dimmed samples are (the review build set it at 12 px beside
13 px samples at s = 522).
The mark rows stand above the fixed rows (ringed, dimmed, varies), in the kinds' one order (`KEY_KINDS`: lit, dashed,
dotted, passing badge, failing badge, hatch, broken hatch) at every step and every size (fix after review 1: an order by
the first step that showed each kind changed with the card's size, a badge listed at 1280 moving its kind's first step,
and still left a blank row where a later step took out a kind an earlier one showed).
The key holds a row for every kind the rest, any step or any isolated clause shows (`keyHeld`: an isolated clause may
show a kind no step does, its dashed edge where Show how's step has a dotted one over it, as Rāja Su–Ma's step 4 on the
unknown-time chart), at rest, at every Show how step and with a legend row isolated; a row the rest, the step or the isolated row does not show stands pending in its place (the kit's reveal opacity 0.38, out of the accessibility tree), coming in and
going out on the marks' REVEAL, so the rows never move from rest to step, from step to step or into an isolation, and none stands blank (§13.4;
fix after review 2: held only while Show how was on, the rows a step alone shows came in at the first step or
isolation and the block rose under the pointer). On CHART1 the review build added the hatch's row at
Kemadruma's and Śakaṭa's first cancellation step and took Rāja Ma–Sa's dashed and failing rows out at its step 1 and
back at its step 3: the lines and listed clauses above the key moved by a row each time.
A line wider than the caption column wraps its words at word boundaries beside its sample, never clipped and never past
the column: `dotted edge: a clause that varies` is 201 px where the varies sample widens the slot, and the stacked tier
at 200 % gives the column 170 px at EDGE_FLOOR.
Every row of the key is one height, the tallest sample's of the rows it holds and 16 px at the least (`keyRow`: the
ringed graha's ring swatch at the token size, the varies sample's 18 px box, the dimmed sample's 16 px line), each
sample and its words centred in it, the rows 2 px apart, so the words step on one pitch at rest, at every step and with
any row isolated (the rows held are the yoga's, §13.4), 18 px at the least, the mark rows' pitch before; a row whose
words wrap is its lines' height (review 1 of wave 3, #15: each row as tall as its sample, 4 px apart, a four-row key's
baselines stepped 18, 19.5 and 20.5 px; e2e S13-A1: the one-line rows one height and one baseline in it, a wrapped row
its lines' height, one gap between rows, to 0.5 px). Only the samples the key shows count, and the rows stand 2 px
apart, not 4: sized by every sample a key could show, Delhi 1962's Nīcabhaṅga Ju in East at 1280 × 800, its nine
clauses listed, pushed Show how's step line 14 px over the card's head, and sized by its own samples 4 px apart, 4 px.

### 13.8 Performance

The overlay adds at most one fill per lit bhāva, a clip path and four edges per edged bhāva (the dashed and the dotted,
each as its whole sides and its halves, §13.1), three nodes per badge
(its outline, its text and its leader, the text's IAST or Devanagari runs aside) and one hatch polygon per bhāva of
each cancellation, drawn at every step (Kemadruma's three: 1 + 4 + 4), and the knock-out windows (§13.1): where a
bhāva is edged, the edges' mask and its ground (2) and a window per ring shown (at most 9); where a cancellation is
drawn, a window per Lagna line in the hatch's mask (2). With the rings' 45, at most 45 + 12 + 60 + 3 × 7 + 9 + 2 + 9 + 2
= 160 nodes on `core@1` (136 before the edges' sides were split, fix after review 2) (T1-09: ≤ 200; S13-F7 holds every yoga of CHART1 and Delhi 1962 under it at every edge of
SIZES, 395, 402, 522 and 599, where more badges stand as the edge grows; the review build counted at 402 alone). A yoga change rebuilds the
scene once (the packing does not read the marks); the badge search is a 0.5 px scan of the cell's rows. Cold view
switch: no request, no named exception.

### 13.9 Tests (ids `S13-F<k>`)

Unit (`test/ui/instruments/yoga.test.ts`), on CHART1, the unknown time, the polar chart and Delhi 1962, every yoga:
**S13-F1** lit = ∪ refs.houses of the shown passing clauses; **S13-F2** dashed = ∪ refs.houses of the shown failing
clauses, dotted exactly where a shown clause varies; **S13-F3** badges = the shown clauses with a count or a role, each
placed or listed, with §13.2's words in the label script, each standing by its graha (the fact's first graha argument;
or a relation's other graha in the words that stand there) or in its bhāva (a graha list over several bhāvas in its
first listed graha's cell), no badge naming the graha it stands by or is listed under, and reading as its own by
nearness or by a leader ending 2 px short of its graha's mark, the listed lines one per bhāva, a varying clause's words
marked and no other (a badge's lead apart, marked only where its graha is the varying value; a line's head marked
exactly where the engine leaves the houses open: on the unknown-time chart, never on a known one), a no-place clause
with its fact, the words' and the heads' numbers in the numerals in force;
**S13-F4** the hatch = a cancellation's refs, at its step only, its bhāvas' edge dotted with it where the cancellation's
condition varies (the unknown-time chart's Śakaṭa and Kemadruma), broken exactly where the cancellation does not apply
(does not hold), and an absent item's step line followed by S2's note; **S13-F5** token
and ring places identical across every yoga (the marks never move the chart); **S13-F6** `verify()` clean with the
badges and leaders in North, South and East at 395, 402, 522 and 599, DPR 1 and 2, and names a badge that crowds a
token, a leader that stops short or meets its badge inside LEADER_FOOT of an end, or a led badge centred on another
graha; Delhi 1962's Nīcabhaṅga Ju places a badge in East at 402; **S13-F7** the overlay ≤ 200 nodes; **S13-F8**
T-FAIL a clause without refs withholds; **S13-F9** the spoken clause lines of IR-YO §4.2 (both reference charts);
**S13-F10** Show how's steps, order and words, the label and the cancellation's words in the label mode (S2's parts:
Devanagari names under Devanagari labels, each run with its mode), the step, the count and the ordinals in the numerals
in force, the varies mark on a varying step's result and on a varying label's lord alone (the unknown-time chart's
Harṣa), the listed clauses pending past the step; **S13-F11** the key's mark rows are the drawn report's kinds at the step, and it holds the same rows at rest, at every step and with a row isolated (the rest's, every step's and every isolated
clause's kinds, `keyHeld`). e2e (`steps/instruments/yoga.mjs`): the figure's marks in the app at
1440 × 900 and 1280 × 800 in three styles, light and dark, with `verify()` clean and shots (Kemadruma's dashed bhāvas
and failing badges, Sunaphā's lit bhāvas, Gajakesarī's); every yoga of the reference chart drawn as the engine's refs
say (lit, dashed and dotted bhāvas; each badge on the chart or listed); Show how stepped with `D`, `⇧D` and `Esc` on
Kemadruma, the hatch at each cancellation's step only, the reveal seen to run at every step (its CSS transitions
caught as they start, paused and sought to half their duration through `document.getAnimations()`, INSTRUMENTS-PORT
§4.7: each an opacity transition, an arriving mark's over `--dur-explain` on `--ease-enter` at its easing's half-way
value, a leaving mark's, a later cancellation's earlier hatch among them, over `--dur-quick` on `--ease-exit` at one less
its easing's value), the step line standing at the column's head above the foot block and the foot block not moving
from step to step (`⇧D` included), the key's foot where it stands at rest, the step kept across a view switch, a new yoga at rest; the keys in the shortcuts sheet's `Yoga Figures` group (help step). The review fixes
add: for each yoga of the reference chart and at each Show how step, the key's mark rows equal the kinds the chart
shows (no row for a badge listed in words, a dashed edge a dotted one replaces, or a mark held off), and no listed
clause past the step; every cancellation's hatch drawn at every step, shown at its own, on the reveal's opacity
transition; Delhi 1962 in three styles at 1440 and 1280 with no badge or listed clause naming its own graha; under
the unknown time every listed clause in the varies mark exactly where its
clause varies (with VARIES_SR) and every listed line's bhāva in the mark, the sweep run at 1280 × 800 in East whatever
style and window the steps before it left (in North at 1440 every varying badge found room and nothing was listed, so
the check failed after the overview step), the chart style and window restored after it; East's Lagna cell's dotted
edge at its 5.25 px pitch; Rāja Su–Ma's listed lordships at 1280 × 800 East so marked (`yoga-figure-unknown-listed-east-1280`),
and Kemadruma's step 2 result in the varies mark (`yoga-figure-unknown-how`); under Devanagari labels Sunaphā's and
Gajakesarī's badges in the tokens' script (`yoga-figure-hi-sunapha`, `yoga-figure-hi-gajakesari`); under Devanagari
numerals Rāja Ma–Ve's, Sunaphā's and Kemadruma's badges and listed lines' bhāvas in Devanagari digits and none in Latin
(`yoga-numerals-deva`), Latin again after. The third review's fixes add: under Devanagari labels `D` pressed once and
the step line read, its graha runs in Devanagari and none in Latin (`yoga-how-hi-sunapha`, `yoga-how-hi-gajakesari`);
under Devanagari numerals `D` on Kemadruma and the step line and the button's name with no Latin digit; at rest the
step line's live region mounted, exposed and empty; `D D` on Kemadruma, Sunaphā picked and Kemadruma again, Show how at rest; Show how at
step 2, `↓` to a graha in the chart and `Escape`, the house focused and the step still 2; on East's Lagna cell in both
themes the figure edge's ink against its underlay's (the gaps' ground) at least 3:1; each cancellation's hatch broken
exactly where the cancellation does not hold. T-MOTION (`steps/instruments/yoga.motion.mjs`, §11): at 0 % and 100 % of
the cross-fade strip and after every later change, the marks the new yoga's as the engine's refs say.

The green-up round adds, unit: **S13-F12** the legend's lines and the listed lines name every Show how step once, for
every yoga of the four charts; Rāja Ma–Ve's clause rows isolated show each clause's marks alone and Kemadruma's
cancellation rows hatch over every clause's (`stepShown`, `figShown` with `only`); **S13-F13** the key's mark rows in
one order (`KEY_KINDS`) and the same held rows at every step of every yoga of the four charts at every edge of SIZES,
each holding the kinds its step shows; the legend's lines in the rule's order (`legendOrder`), no two rows of one yoga
alike, Chennai 2000's three `no tārāgraha` rows led by their places in either label script; a caption line no rung fits
takes its shortest rung, wrapped (`captionRung`, `.wrap`, ruling C21); **S13-F14** a leader on the device grid at DPR 1
and 2; `sidesPath` drawing each side from its lesser end; the key's swatch sides with every corner closed
(`swatchSides`); the edges' mask with a window round each ring shown (Rāja Ma–Ve); South's hatch mask with a window per
Lagna line; S13-F7 at every edge of SIZES (the keyboard's token ring on its ring's place is the e2e's: a static render
has no keyboard). e2e: the legend step (§13.10: every step a row
once for every yoga of the reference chart; Enter on each of Rāja Ma–Ve's and Kemadruma's rows from Home by `↓`, the
clause's bhāvas and badge alone or the cancellation's hatch over every clause's marks, the step line naming the row,
Enter again clearing; `Esc` and a click; at Show how's step 1 the later rows pending and aria-hidden and End on the
last row shown; one ChartView render per yoga change; the spoken list the drawing's details, not `aria-hidden`); Show
how audited at each step (the registry pending after each `D`, clean at a cancellation's step), each step's reveal
sought to 0, half and the whole of its transitions (0 → the easing's half-way value → 1, or the reverse for a mark
leaving), `D` at Done and a click on Done back to rest, `Esc` from step 1, `D` under reduced motion landing its step
with no transition, the step's last frame the cold render's markup after a view switch, and the step kept per tab (the
polar tab at rest); Delhi 1962's Nīcabhaṅga Ju stepped in East at 1280 × 800 with its listed clauses shown from their
steps on, none past it, the later rows pending and aria-hidden (`yoga-how-delhi-east-1280-listed`); under Devanagari
labels Kemadruma's and Delhi 1962 Nīcabhaṅga Ju's badges, legend rows and listed lines naming their grahas in
Devanagari, no Latin abbreviation; the centre's varies rule under the Lagna's value only (South and East, unknown time);
the keyboard's token ring at its ring's place; the polar tab keeping a yoga chosen there, not its first; T-PERF's first
paint over real mounts (§9); the crowded cell in dark once
(`yoga-figure-delhi-south-1280-dark`).

The second review's fixes add, unit: **S13-F15** every side of a figure edge at one weight at every step and
isolation of every yoga of CHART1 and the unknown-time chart in the three styles (`figureEdgeSides`: a side drawn
whole by no other shown cell, a side in halves by exactly one other or bounding East's Lagna cell), the cells' sides
meeting end to end or not at all (`sameSide`, three styles at the four edges), and the chart drawing whole sides
unclipped and halves clipped to their cell; **S13-F16** the status line's title and the spoken line after the figure's
giving the engine's reason where the outcome varies, and neither elsewhere (four charts and Chennai 2000); **S13-F17**
every row of a graha list naming its place and its test (`2 from Mo a tārāgraha`, `kendra from As × none of the seven
but Mo`, `10 from As occupied, benefics only`); **S13-F18** `rowFit` against a fixed measure, the stylesheet's hang, box,
whole rows and outline, and a Devanagari run measured at the kit's DEVA_EM (`kit/fit.ts`, which the model imports). e2e: a graha moving under 1′ said by one of its
day's ends; the status title's and the spoken reason on the unknown-time chart; a second click at the same point
clearing an isolated row that stood still; the step line's words, rung and title unchanged across a view and a tab
switch; the legend's layout (`legendBreaks`) for Rāja Ma–Ve and Kemadruma and for Delhi 1962 in the three styles at
both sizes; the dark legend shot `:focus-visible`, the active row's outline and the isolated row's ring both shown; 120
presses of `D` at both widths, each a recorded frame, their p95 within T-PERF's frame budget.

Fix after review 1 adds, unit: the badges' words state the requirement (`HOUSE_TESTS` held to the catalog's sets, each
houseFrom badge's words its required places and its result the place found's membership), `aspected by a benefic`;
verify() naming a badge off its token row's centre and two side by side with different tops, and the S13-F6 sweep clean
with both rules; the rule line naming the yoga as the caption does under Devanagari labels, its run `sa-Deva`, the
spoken lines in Latin letters. e2e: every key the legend lists (`↑`, `↓`, `←`, `→`, Home, Space twice) with its
effect and its default prevented; an isolated row kept across a view switch and a tab switch, the polar tab's legend
at rest; `D` from it to step 1; a yoga change clearing it; on the polar tab, no yoga picked there, the yoga shown
picked again (a click on its row, Home and `↑` on the list) leaving Show how's step and an isolated row as they were;
the spoken list in the browser's accessibility tree (the kit's `spokenInTree`) every line reached in order, and no
description in the card cut short; under Devanagari labels the rule line's instance the caption's name line, its Devanagari in
`sa-Deva` runs; Delhi 1962's Nīcabhaṅga Ju in East at 1280 × 800 at each Show how step with the step line under the
column's head and above the foot block and no band in the block, as Kemadruma's at 1440; Kemadruma's cancellation step
and the legend's keyboard-isolated row with its outline in dark (`yoga-how-cancel-dark`, `yoga-legend-keys-dark`);
T-PERF's scrub sweeping the list, `↓` to its last yoga and `↑` back; the unknown time's day paths (`workingDegrees`,
U2 §2).

Wave 3 adds (its Q24 parts taken out in wave 4, SCOPE C91), unit: yogas §11 Q24 for the three Parivartana classes in the figure's own table, and on Delhi 2000
(1 Jan 2000 17:30 IST, New Delhi: the Ma–Sa exchange §11 Q24 names) the `disputed` tag titled with S2 §6.8's reading
and `disputes named` holding, failing closed with the reading taken away; the rule line's variant tag in the Settings
option's passage (`rule BPHS 36.3–4`); a Devanagari run measured at the kit's `DEVA_EM`. e2e: R-R's cold view switch
on a fresh tab with the figure preset as its segment (§9, ruling C59).

Review 1 of wave 3 adds, unit: yogas §11 Q24's whole reading (Dainya, else Khala) as the disputed tag's words for the
three classes (taken out in wave 4, SCOPE C91); `rowFit` for a headless line's first row against the whole column, `headAlone` and `headRuns` (the
head's separator dropped where it stands alone), and the stylesheet's rules for the first row beside a head and a
headless line's first long box; the key's rows one `min-height`, the tallest shown sample's; "tārāgraha" titled (S2 §6) in every badge, legend
row, listed line and Show how line of four charts, and nothing else titled, the badge's SVG `<title>` exactly on the
badges whose words hold the term; `figurePlace` with no segment row (the card at the row's top). e2e: `legendBreaks`
reading the comma as its box's last glyph, tight to its word (to 0.5 px), no line ending on a head's separator, a
head's last glyph 2 px or more from the outline of the row beside it, and every long box ending 2 px past the column;
the key's one-line rows one height and one baseline, a wrapped row its lines' height, one gap (S13-A1, to 0.5 px); the figure's first frame showing the
caption it settles on (read in the animation frame before its first paint); the `Yoga detail` segment in the view
bar and column 2's card title on the list title's baseline, figure and conditions card, at 1440 × 900 and 1280 × 800
(C58, to 1 px); Show how's step line, rung and title compared exactly across a view and a tab switch; a graha moving
under 1′ said by one of its day's ends with the sign (`endSaid`). The host's condition-row heights are a check (one
line unless the label is wider than the column, then the wrapped height) and the figure's `no probe to drag` a note,
not a check (ruling C83, §11).

Wave 4 adds, unit: **S13-F19** the clauses shown (SCOPE C94, §13.1) on CHART1, the unknown time, the polar chart,
Delhi 1962, Delhi 2000 and Chennai 2000, every yoga: `shownClauses` exactly the restated set (a present item's passing
clauses, an absent item's failing clauses of its failing groups), a present item dashing nothing and an absent one
lighting nothing, and no failing alternative of a group that holds given a step, a badge or a spoken line (at least one
such alternative found, so the check can fail); by name, CHART1's Adhi without its Mercury clause, the unknown time's
Gajakesarī its benefic group alone (IR-YO §8(h)'s two lines), Delhi 1962's Gajakesarī its `notDebilitated` and
`notCombust`, CHART1's Rāja Ma–Ve its lordships and `conjunct` (bhāvas 2, 4 and 5 lit, none dashed), and Delhi 1962's
Nīcabhaṅga Ju its six passing clauses, none dashed. As Delhi 1962's present Nīcabhaṅga Ju no longer shows its failing
clauses, three charts carry the Nīcabhaṅga words the badge, subject and listed-line checks need (found by sweeping the engine's charts day by day at New Delhi; each fact the test relies on
is asserted in it): New Delhi 20 Mar 1990 12:00 IST (Mercury debilitated in Pisces and in Virgo in the navāṃśa: `exalted in
navāṃśa` drawn), 11 Feb 1995 18:00 IST (Mars debilitated in the Cancer Lagna, absent: `Dispositor Mo in a kendra from
Mo: fails. Mo not counted from itself.` listed) and 18 Jun 1997 12:00 IST (the Moon debilitated in Scorpio, absent:
`× aspects Mo` by Mars, its badge's own graha not the refs' first, and the two clauses about no graha listed). The rule
line's tag (SCOPE C89): Gajakesarī's `rule in force`, titled `Rule in force: BPHS 36.3–4. The other value of this
setting: Raman, yoga 1 (from the Moon only). Settings › Yogas and functional natures › Gajakesarī rule.`, the kit's
`ruleInForce` leaving the tags as they are, the spoken rule line (the lines Copy as text copies, IK.md §11) with the
same words; both of Kemadruma's options `rule in force`, and Gajakesarī's `moon-kendra` `rule Raman, yoga 1 (from the
Moon only)`, its option's words not the source's. Yogas §11 Q24 `[VERIFIED PD 6.32]`, the
Delhi 2000 exchange with no disputes, no section 11 rows and no tag (SCOPE C91). e2e: `shownOf` restates the clauses
shown from the engine's `group` and `pass` for every figure check; the rule line's tag `rule in force` with its title
and the citation drawn once; the Chennai 2000 parivartana's card with no Disputed disclosure and no readings.

Review 2 of wave 4 adds, unit: **S13-F20** every Show how step of every yoga on the four charts heard as its line of
the card's spoken list (`stepSaid` in `clauseLines`, Latin letters only), `howSaid` the drawn line's lead and count
then those words (and S2's note after an absent item's cancellation), at rest and as an isolated legend row, under both
numeral systems; Kemadruma's step 2 drawn `… from As: fails` and heard `… from the Lagna: fails. Jupiter in house 10
from the Lagna.`; Rāja Ma–Ve's first row heard `Houses Mars rules: passes. Mars rules houses 5 and 10.`; on the unknown
time the varies words heard up to the result's full stop exactly where the step line marks a run. S13-A3 holds the
disputed tag's kind `disputed`, its hidden part `;` and the rule line's hidden words against `tagSaid` over CHART1's
yogas; S13-F10 the Lagna drawn `As` (`ल` under Devanagari labels) in the step line, the listed lines and the badges,
never its name. e2e: Gajakesarī's and Rāja Ma–Ve's tags read by kind and heard words against the spoken list's rule
line; Kemadruma's five steps heard in the spoken list's words, no abbreviation, the drawn runs aria-hidden and each
step's legend option found by that name; Rāja Ma–Ve's and Kemadruma's legend options and, under Devanagari labels,
the step line and the options heard as spoken-list lines with no Devanagari; the unknown time's listed clauses heard
with the varies words where they vary; the shortened step line's heard words those of rung 0; and the state coverage
and noon scans of §11.

The close-out wave (wave 5) changes, unit: S13-A3's `moon-kendra` tag is `rule in force (from the Moon only)` (SCOPE
C108; wave 4 held `rule Raman, yoga 1 (from the Moon only)`), its title naming the setting's other value, the spoken
rule line `Rule · Gajakesari · Raman, yoga 1 · rule in force (from the Moon only) · disputed`, and the server-rendered
line's drawn words `Rule · Gajakesarī · Raman, yoga 1`, the tag, `disputed`, the citation once; the option's own
words held as the tag, heard `in force: Raman, yoga 1 (from the Moon only)`, on an item whose source is not its
option's (IK.md §11: never `rule <the words>`); S13-F9 the unknown time's Haṃsa and Harṣa clause lines whole
(IR-YO §11 R4), not by a line among every item's or by a prefix. e2e: Gajakesarī under `moon-kendra` (§11); Show how's
`D` timed at the kit's `PERF_WIDTHS`, 1440 and 1280, as §9 says (wave 4's loop ran the six audit widths); the step's
own wait for Copy as text's rest after `copyEqualsSpoken` gone, the kit's check holding it; `auditFigure` gains the
kit's T-AUDIT rule-line checks (§11), at rest and at Show how's step 1 in every state. Run S13-w5-r2 (`yogas`,
`overview`, `instruments/yoga`): 3288 checks, 0 failures, 507 shots. Its S13-A3 line under `moon-kendra` reads the
citation drawn once, `Rule · Gajakesarī · Raman, yoga 1`, the tags `variant rule in force (from the Moon only) |
disputed disputed` (hidden `;`, `;`), the first titled `Rule in force: Raman, yoga 1 (from the Moon only). The other
value of this setting: BPHS 36.3–4. …`, shot `yoga-rule-moon-kendra`; in all 21 audits the rule line set alike at
each of the six widths (126 checks, each over light and dark at 2x and 1x) and as before the switch; `D` at 1440 p95
4.30 ms and at 1280 4.00 ms (against 8, load 7.4 and 8.6, measured with the other lanes running).

### 13.10 The legend (ruling C13)

Ruling C13 (SCOPE, option a): the figure card's caption column is the legend of clauses and cancellations; Enter on a
legend row isolates that clause's marks or hatches that cancellation, `Esc` clears. The clause and its marks are on
screen together, and no segment switch hides the conditions; the Conditions card stays the text form.

- **Rows.** One listbox (`.yf-leg`, `role="listbox"`, named `Figure legend: Enter isolates a clause or hatches a
  cancellation, Escape clears`, one Tab stop) under the caption's lines and above the key, part of the foot block (§2,
  S13-A1): the yoga is named before its conditions are explained, as the conditions card and the prototype order them.
  One list (`ul.yf-legend`) of its lines in the rule's order (`legendOrder`): the condition lines by their first step,
  `Conditions · ` with the shown clauses the chart draws (a placed badge's words led by its graha's abbreviation in the
  label script, as §13.3 leads a listed badge; a clause with bhāvas and no badge by its label and result) and the listed
  lines (§13.3, `li.yf-listed`), so a step-1 clause listed in words is read before the later ones, never after the
  cancellations; then one line per cancellation, `Cancelled if: <S2's words>: <result>` (the step line's words, §13.4,
  in the label mode), which Show how steps after every condition. The head is `Conditions`, the conditions card's and
  the segment's word (the key's words say `clause` for one condition's mark, its row being one clause of the rule). A
  clause with no place is a listed line's row, not the legend's. A badge about no graha (a graha list: its fact
  `grahasIn` or `grahasInKendra`) is written as its place, then its result's `×`, then its set or its test, so every
  such row says where and what, read alone: `2 from Mo × no tārāgraha`, `with Mo no tārāgraha`, `kendra from As × none
  of the seven but Mo` (the place a kendra list counts, where its count is null), `2 from Mo a tārāgraha` and `12
  from Mo × a tārāgraha` (a graha list whose badge's words are its place: on the chart it stands among the grahas it
  counts, which say what; in words nothing else does), `10 from As × occupied, benefics only`. Kemadruma's clauses
  about the Moon's sign, the 2nd and the 12th are otherwise written alike (`× no tārāgraha, × no tārāgraha`); no two
  rows of one yoga read alike (S13-F13), and every such row names its place and its fact (fix after review 2: the
  fix-2 build led only a counted set by its place, so Kemadruma's `× none of the seven but Mo` said no where and
  Sunaphā's `2 from Mo` no what). Each clause and each cancellation is one option (`data-key`,
  `data-step`: its Show how step), and over the legend's and the listed lines together each Show how step is exactly
  one row (S13-F12). An option is named by its step's line of the spoken list (`stepSaid`, §13.6: a clause's
  `label: result. Fact.`, a cancellation's `Cancelled if: words: result.`, Latin letters only), visually hidden before
  its drawn runs, which are `aria-hidden` with the comma after them, so a screen reader hears `Houses Mars rules:
  passes. Mars rules houses 5 and 10.` for the drawn `Ma lord of 5` (review 2 of wave 4: an option was named by its
  drawn abbreviations, `Ma lord of 5`, `with गु`). The e2e reads every option's name as a line of the spoken list, no
  abbreviation in it, on Rāja Ma–Ve and Kemadruma and under Devanagari labels, and finds each Show how step's option by
  that name (`getByRole('option', { name })`). A line is a `group` named by its head (`Conditions`, `Bhāva 7, not drawn on the chart`), the head
  then hidden from a screen reader so it is said once. 12 px `--text-2`, lines 4 px apart and the rows of one line
  at the line pitch (16 px), each line's continuation hung 1 em under its first line, the head's line included, and
  each clause with the comma after it kept whole on its line where they fit the column less that 1 em, or the whole
  column for the first clause of a line with no head, which starts the line's first line, hung nothing (§13.3,
  `rowFit`). Two rows on one line stand apart by their grounds alone, with no space between them: a row followed by
  another keeps 2 px after its box (`margin-right`), the next row's box starts there, its left 2 px given back, so the
  boxes meet and the words stand 4 px apart, 0.78 px more than the line's word space (3.22 px between glyph boxes in
  the legend's 12 px text, measured in the page), and an isolated
  row's ring stays 2 px clear of the other row's words. Between them stands one space that takes no width (`.yf-sp`,
  font-size 0 and line-height 0, so it adds nothing to the line box, and `aria-hidden`), so the legend's text, a mouse
  selection's copy and Find in page read `lord of 4, Ma–Ve` (review 1 of wave 4: with only a `<wbr>` between the two
  rows, a copy read `lord of 4,Ma–Ve`); the line may break at that space, where the 2 px end the line, so a row that
  starts a line stands at the hang as every other (review 2 of wave 3: a space after the 2 px
  of ground made every row boundary read as a double space, 7.4 px between `4,` and `Ma–Ve` against word gaps of
  4.3–4.9; a later row's `margin-left: 0`, which the review proposed, would have stood a row that starts a line 2 px
  past the hang). The e2e holds the boxes meeting (to 0.02 px), the next row's words 2 px from the box before, a space
  in the legend's text between every two rows, and the
  gap from the comma's glyph box to the next row's first glyph box within 1 px of the legend's word space (run
  S13-w3-b2r2fix-r1, raja:Ma-Ve at 1440 × 900: one boundary, the boxes meeting, the gap 4.00 px against the word
  space 3.22). The comma is the option's own last glyph, inside its box, so it stands at its kerned distance from the
  word before it and inside the isolated row's ring and the active row's outline (review 1 of wave 3, #4: outside the
  box it stood a word space from its word at rest, `tārāgraha ,`, 0.5 px from the active row's outline and on the
  isolated row's). A head stands alone on its line where its first clause, with the head's separator and the clause's
  ground on both sides, does not fit beside it (`headAlone`); a head alone is written without its separator, which
  would separate nothing (`headRuns`: `Conditions`, not `Conditions ·` with the rows on the next line; review 1 of
  wave 3, #6), and its rows start on the next line at the hang. Beside a head, the first row keeps its left 2 px of
  ground (`margin-left: 0`), so the separator's last glyph stands a space and 2 px from the row's box and at least
  2 px from its outline (review 1 of wave 3, #14: with the ground given back, the outline of an active, isolated row
  stood 1 px from the dot). (The
  fix-2 build hung each headed line's rows in a grid of its own, the head's width deciding where they started: rows of
  consecutive lines started 15 px apart, three indents in one legend, and a 125 px rows column broke short clauses
  mid-phrase.) Within a row
  an article is joined to the word after it by a no-break space (`keepArticles`), as in the step line, so no line ends
  on `a`, `an` or `the`. A Devanagari run keeps its 1.1 em on a line-height of 1, so a line holding one keeps the
  16 px pitch, the step line's too (it stood 18.5 px).
- **Keys.** `↑`/`↓` and `←`/`→` move the active row through the rows shown, Home and End to the first and the last
  (the active row is the listbox's `aria-activedescendant`, outlined 1 px dashed `--text-2` on its box while the legend
  has the focus; a row's box is 2 px of ground each side of its words and 1 px above and below, its left margin giving
  the 2 px back, and the dashed outline is drawn inside the box (offset −1 px) as the selected ring is, so each stands
  1 px outside the line's content area (the face's ascent and descent); on the isolated row, whose ring takes that
  edge, the outline stands just outside the ring (offset 0), so the two never coincide; the comma, the box's last
  glyph, stands inside both.
  A row kept whole is one line's inline box; a row wider than the column less the hang is one box over lines of its
  own (`.long`, an inline block as wide as the column less the hang with its 2 px of ground each side, the whole
  column where it starts a line with no head, so every long box ends its ground 2 px past the column (review 1 of
  wave 3, #5: sized by the hung lines, a headless line's first long box ended 10 px short and wrapped early), 0.5 px of
  padding above and below so its box stands where an inline row's does, its own continuation hung 1 em), the line
  break after it setting the next row off, so it takes no comma (an inline block as wide as its line leaves the comma
  no room beside its last word), and no row is ever cut into fragments at a line break (fix after review 2: a wrapped row's fragments had no ground at the break, so the ring and the outline lay on the glyphs
  there and the two fragments' rings touched, and the comma, pulled 2 px into the box by its right margin, sat on the
  ring); a row under the pointer takes
  `--bg-hover`, as the list's options do). The shortcuts sheet lists all four arrows (`yoga.legend`). The listbox's own
  focus ring (base.css: 2 px `--accent`, here at 4 px, clear of the active row's outline) is never cut: the figure card's body does not
  clip (its kit `overflow: hidden` set visible, the body being its content's height), so the ring's side at the
  column's right edge stands in the card's 16 px padding (S13 green-r1: the ring's right side was cut at the body's
  edge; e2e: no clipping ancestor cuts the ring). Enter or Space isolates the active row, and on the row already isolated clears it; `Esc` clears an isolated
  row and is then the legend's alone (default-prevented), else it passes to the card (Show how back to rest) and the
  shell. A click on a row does as Enter. `D` and `⇧D` pass to the card. A cleared row says `Selection cleared` in the
  app's live region (§13.4).
- **Isolated.** A clause's row shows its own marks alone (`mode: iso:<item key>:<k>`; `stepShown(step, k, only)`: its
  bhāvas lit, dashed or dotted, its badge, no mark of another step, no hatch); a cancellation's row shows every clause's
  marks with its bhāvas hatched, as Show how's step k does. The step line names the row in the live region Show how
  uses: `Isolated · k of n · <the clause's label>: <result>` or `Hatched · k of n · Cancelled if: …`. The row is
  `aria-selected`, its ground `--bg-active` inside a 1 px inset `--text-1` ring (the words say it too). The isolation
  is kept per tab in the same bus mode as Show how's step, so one excludes the other (`D` from an isolated row starts
  Show how at step 1), and a yoga change clears it, as it clears the legend's active row (the legend is one per yoga);
  the yoga shown picked again (a click on its row, `↑` or Home on the list's first row) changes nothing, the default
  yoga of a fresh tab included. The key keys what shows (§13.7), and the audits run again (§9).
- **With Show how.** At step k the rows of later steps stand pending while their marks are held off (`off`, the kit's
  reveal opacity 0.38, `aria-hidden`, §13.3) and are skipped by the keys, so the focused listbox's ring frames rows,
  never a blank band; every row shows at rest and while a row is isolated, so another can be chosen.
