# IN-yoga: Yoga Figures, the rings phase (T1-09, Yogas view 6)

Status: written by Wave 2A package S13 (phase 2A-2, the rings; `docs/plan/INSTRUMENTS-PORT.md` §6.5) before the code it
describes. It is the display-spec delta of INSTRUMENTS.md T1-09 as built in the app for this phase, for INT to fold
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
instrument becomes a segment"). Column 2 opens with a small radio group `Yoga detail` (`Conditions`, `Yoga Figures`),
28 px high, 8 px above the card it shows. `Conditions` is the default (I1: tradition first) and shows the conditions
card alone, the full column, as the pre-port build drew it; `Yoga Figures` shows the figure card alone. The rev1 build
stood the figure above the conditions card wherever the row left that card its first condition row, else the segment.
The rev2 review found three faults in that rule: it chose the two-card place at 1366, 1390 and 1394 × 900 with the first
condition row hidden; at 1440 × 900 a not-present yoga's failing clause stood below the fold while the figure above it
was empty; and 1440 and 1280 disagreed on which card came first. One place at every size removes all three: the
conditions card comes first and whole everywhere, and the figure, when chosen, has the column.

- The card: `data-inst="yoga"`, surface `yogas`, title `Yoga Figures` (its words joined by a no-break space: the kit's
  title is an inline flex box, IN-karaka §12), Devanagari `योग`, note `Rāśi · North Indian` (the chart's traditional
  name, `sa-Latn`, and the chart style in force). The note names the chart by its traditional name, the name the
  chart's own centre also writes in South and East beside the app's varga key (`D1 Rāśi`, as every chart of the app
  writes its centre, §2). The rev2 spec said the card never writes `D1`, which the centre contradicted: the key is the
  chart's, not the card's, and the card adds no second one.
- The body is one row: the chart (the app's ChartView, s + 2 px square) on the left, the caption column on the right,
  16 px between. The body is exactly the chart's height, so the card is s + 78 px high (12 + 28 + (s + 2) + 6 + 18 + 12)
  and the key, at the foot of the caption column, ends on the chart's last line (§2).
- The chart's edge s (`figurePlace`), from the row's measured height `fill` (the Varga-Lagna banner included) and
  column 2's inner width `inner` (its width less the card's 32 px of padding): s = min(⌊fill − 28 − 8 − 76 − 2⌋,
  ⌊inner − 2 − 16 − 200⌋, 599), never under 395. The card fills the column under the segment unless a 200 px caption
  column beside the chart binds first. At 1440 × 900 with the banner (fill 644, inner 740) s = 522 and 8 px of the row
  stay under the card; at 1280 × 800 (fill 544, inner 620) s = 402 and 28 px stay (the rev2 build drew 270 there and
  left about 160 px blank under the card). Where a row is too short for the floor, column 2 scrolls; the workspace
  never does.
- The floor 395 is the least edge from which the unit test holds every ring clean up to the ceiling on its four charts
  in Latin labels and in Devanagari labels on their measured ink (§2). The ceiling 599 is the last edge of size class L (DESIGN §4.1; XL starts at 600), whose sizes the test covers.
  T1-09's 324 and 270 are below the floor, so they are not the figure's edges (§12).
- The choice is kept per chart tab in the instrument bus (`segment`: 'figure', else Conditions), as the selected yoga
  is (§7).
- **Collapse** (I1) turns the card into its 28 px title row (as Overview's Sandhi card does in its view CSS), and the
  conditions card takes the column back under it: column 2 shows the collapsed row above the conditions card, with no
  segment. Expand shows the figure under the segment again (the segment set to `Yoga Figures`). The state is kept per
  surface in the kit's store, so it holds across view and tab switches. The view reads the store
  (`useSyncExternalStore`) and is told by the view whose card was clicked, after the card has stored it, so the column
  changes in the same render; a view in another chart tab reads the store when it shows, and its card, mounted at the
  old state (the kit's card reads the store at mount only), is mounted again, while the card that was clicked keeps
  its element and its focus (§12 IK asks for the kit's own callback and one state for every mounted card). Expanded
  again, the card's body is a new node, and the figure is audited anew (§9). The rev2 build left the column empty
  under the collapsed row; the rev2 fix build left another chart tab's open view expanded after a collapse, and the
  figure unregistered after a collapse, a view switch and an expand, until the next yoga.
- The withheld sentence (T-FAIL) names where the companion stands: "The table under Conditions is the engine's output"
  in the segment, "below" where both cards are shown.
- Stacked tier (≤ 860 px, e.g. 1280 × 800 at 150 % zoom): the list, then the figure card, then the conditions card,
  each at its natural height, s = min(⌊inner − 218⌋, 599), never under 395; no segment.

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
  edge, the same for every token and every cell.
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
- **Nothing ringed**: an absent yoga (`participants` is `[]`), a yoga whose participants the birth time decides
  (`participantsVary`, §6), or a present yoga for which the engine names no graha: no ring shown and no dimming; the
  caption says which (§4).
- **No other mark**: no dṛṣṭi hatch (neither the focus's nor the hover's), no focus pill, no focus dimming and no
  focus wash, no transit overlay, no lit bhāva. The bhāva wash (`h-rel`, `h-lit`: `--accent-wash-2`) is what T1-09
  reserves for the lit bhāvas of 2A-3, so the figure draws none, not even for the app's focus: a wash on a bhāva the
  yoga does not count would read as part of it. The focus object is still said in the hit's words
  (`; Jupiter selected`), so the accent is the selected yoga's alone (T1-09 Colour). The unit test draws every yoga of
  CHART1 under each focus (none, a graha, a house) and finds no `.h-rel` or `.h-lit`.
- **The centre**: in South and East the chart's centre caption names its varga and the Lagna as every chart of the app
  does. Under an unknown time the Lagna there is in the shared varies mark (`ctr-l vy`, greyed over a dotted rule,
  `ctr-vu`), as every other place that shows the Lagna (§6); the rev2 build drew it plain.

The **caption column**, each line fitted by its own ladder (§4):

1. The yoga: the instance as the list writes it (`instanceWords`: `Y.instanceText` in the label mode, e.g. `Rāja
   Ma–Ve`; the name 600 13 px, its IAST runs `sa-Latn`), the Unverified badge where the item is flagged. Where the
   outcome varies with the birth time (`presenceVaries`) the name is in the shared varies mark (greyed over a dotted
   rule, titled with VARIES_TITLE), as the list's option draws it; the rev2 build drew it plain.
2. The status, the conditions card's words (`Y.statusText`), in the shared varies mark where the outcome varies.
3. `Ringed` and the participants by their names in the label mode, or the one sentence that says why nothing is
   ringed (§4).
4. The **key**, at the foot of the column, its last line on the chart's last line. Only while a graha is ringed: the
   ring's swatch (`.pill-sel.ring`, the chart's own class at its 1.5 px stroke) `ringed: takes part`, and the first
   dimmed graha's abbreviation in the dim token's colour, `dimmed: every other graha`. Under an unknown time: the
   varies mark on `As` and `dotted: varies with birth time`. Each swatch has its words (colour is never the only
   signal). With nothing ringed and the time known there is no key: the rev2 build showed the ring's swatch over a
   chart with no ring shown. The varies item stands 2 px above and below its line, so its dotted rule (3.75 px under
   the baseline, base.css W18) stays inside the item and the key's last line still ends on the chart's last line (the
   rev2 fix build's rule stood 1 px under the card's body, which the card's audit read as text cut by its box).

## 3. Checks, rule line and fail closed (INSTRUMENTS §1.9)

- `ringed = engine` (`checkRinged`; the rev2 label was `participants = engine`): every participant is one of the nine
  grahas and a body of the chart with a sign (so the chart draws its token and can ring it), and, once the chart has
  drawn, the grahas whose ring it shows are the engine's participants, no more and no fewer. Before the draw it holds
  the first half; after each draw the chart's `onVerify` reports the tokens it ringed, and a difference fails the check
  with both lists in words (`the chart ringed Moon, the engine's participants are Moon, Jupiter`), so the check mark
  states what the figure shows. A failure withholds the drawing (`Withheld`, T-FAIL) and names where the conditions
  card stands: "The table under Conditions is the engine's output" in the segment, "below" where both cards are shown
  (§1); the rev2 build said "below" under the segment, where the table is not below. Where the birth time decides the
  participants (`participantsVary`) the check is not shown: nothing is ringed, so there is no set to hold to the
  engine's, and a check mark there would vouch for grahas the figure does not show (the rev2 build showed `✓`).
- `disputes named` (when yogas §11 or the item's readings name a dispute): the Q ids of the item's readings (S2 §6.8,
  `Y.ruleDisputes`) are exactly the ids an independent table in `instruments/yoga/model.ts` (`SECTION_11`) gives for
  the yoga and its rule variant, copied from the yogas §11 rows marked DISPUTED (Q1, Q22, Q23 Rāja; Q3, Q18 Viparīta;
  Q5 Gajakesarī under `bphs-36.3`, whose inimical-sign clause it is; Q6 Kemadruma under `bphs-37.11`; Q7 the five
  Mahāpuruṣas; Q9, Q15 Amala; Q10 Adhi; Q11, Q19 Nīcabhaṅga; Q12 Candra-Maṅgala; Q13 Budhāditya; Q20 Gajakesarī;
  Q21 Kemadruma), and the `disputed` tag's title names each. A reading the table lacks, a row with no reading, or an id
  the title leaves out fails it, so the check fails closed on a drift between the readings and yogas §11.
- Q9 (whole-sign or bhāva houses) is named at Amala only, as the readings name it: Santhanam's note that raises it
  stands at BPHS 36.5–6, Amala's verse, and every other house test follows the engine-wide whole-sign convention
  (astro-core §5.2), which no source disputes for that yoga's rule. yogas §11 Q9's row says "for Amala and the house
  tests"; its owner is asked to record why the readings carry it at Amala alone (§12).

The rule line: `Rule · <instance> · <source>`. The instance is written by the same formatter as the list and the
caption (`instanceWords`), so the three never disagree: in the English and IAST label modes it is exactly the
caption's name line (`Rāja Ma–Ve`, `Rāja Maṅgala–Śukra`). Under Devanagari labels (or Devanagari abbreviations) the
kit's rule line tags IAST runs only (`Txt` gives `sa-Latn`, never `sa-Deva`), so the line writes the IAST mode's text
with the Latin abbreviations (`Rāja Ma–Ve`) rather than leave a Devanagari run untagged; IK is asked to tag Devanagari
there (§12). The source as the conditions card writes it (`Y.sourceDisplay(source).short`, e.g. `BPHS 36.3–4`, its full
form the conditions card's title). Its short rung is the yoga's name alone. Tags, in order:

- `rule BPHS 36.3` (kind `variant`) only for an item whose rule a setting chooses (Gajakesarī, Kemadruma), in the
  Settings option's words (`Y.optionLabel`), its title `Y.ruleInForceTitle`. T1-09's `[rule <ruleVariant>]` prints the
  engine id (`bphs-36.3`), which the app never shows (plan-redesign §3.1); an item no setting chooses has one rule,
  named by the line's source.
- `disputed` (kind `variant`, **S13-A3**) when a yogas §11 DISPUTED decision shapes the rule (the item has S2 §6.8
  readings), never dropped by the fit ladder (tags are not rungs). Its title: `Disputed, yogas section 11 Q20 and Q5.
  In force: <the rule phrase in words>. <each reading as the Readings list writes it>` (`section`, never the sign,
  which the developer-string audit reads).

A tag's words are plain text with ordinary spaces; the view's CSS sets each tag as one unbreakable block
(`.yf-card .inst-tag`: `display: block; white-space: nowrap`), so `rule BPHS 36.3` never breaks inside, until the kit
draws a tag's runs as one inline element (§12 IK). The rev2 build set no-break spaces in the text, which then reached
the host step's text compare (`yogas.mjs` had to fold them back).

No catalogue tag: T1-09's `core@1` is an engine id, which S2's view never shows (its `checkNoScore`), and the catalogue
is a fixed setting with one value. No `unverified` tag: the caption's shared Unverified badge (W6) marks an unverified
instance beside its name, and the conditions card states each flag's sentence; a plain-text tag beside it was a second,
unshared form of the same mark.

Checks on the line's right: `ringed = engine` (absent where the participants vary) and, when disputed, `disputes
named`, each its label with the kit's check or cross icon.

## 4. Captions fit by fractional measure (S13-A2)

Each caption line is a fit ladder (the kit's `fitLadder` rule: the first rung within the room to 1e-9 px, written
out in the model until the kit offers it without the DOM, §12 IK) measured with the kit's `kitMeasure` in fractional
pixels against the caption column's own box, read by a ResizeObserver (fractional `contentRect.width`), so a rung the
fit accepts never clips (INSTRUMENTS-PORT §4.11; the prototype's `fitCaption` measured whole pixels and its captions
clipped at 1390 and 1394 px). A Latin or IAST run is measured with `kitMeasure` (the UI family at the rung's weight),
the family it is set in. A Devanagari run (Devanagari labels) is set at base.css's `[lang='sa-Deva']`, the Devanagari
family at 1.1 em, which `kitMeasure` does not measure; the card measures such a run in that family and size on an
off-screen SVG text (`getComputedTextLength`, fractional), cached per font generation (§12 IK). So the measure is the
drawn width. A text no rung fits is dropped, never cut or given an ellipsis. The caption column's ResizeObserver is
made in the column's callback ref and disconnected by the ref's cleanup, so a collapse and expand (which remount the
card's body) measure the new column; the rev2 build observed the first column only and drew no caption lines after a
collapse and expand.

The rungs, widest first:

- the yoga line: the instance (`instanceWords`), then the yoga's name alone;
- the status (`statusRungs`): the conditions card's words (`Y.statusText`); then the group heading
  (`Y.groupHeading`, `Present` / `Not present`, `… at the working moment` where the outcome varies) with the
  qualifier the full words state (`; cancelled, not counted` where a cancellation applies, `; minor, not counted` for a
  minor yoga); then the shortest, `Present` / `Not present`, `, varies` where the outcome varies, `; cancelled` or
  `; minor`. No rung drops a qualifier the first states (the rev2 build's short rung said `Present` for a cancelled
  yoga). The line's title is always the full status (`Y.statusText`), and where the outcome varies it is VARIES_TITLE
  before the full status;
- the ringed line: `Ringed:` and the names in the label mode, then their abbreviations; or, where nothing is ringed,
  one reason (`NOTHING_RINGED`) in three lengths:
  - absent: `No graha ringed: the yoga is not present`, `No graha ringed: not present`, `No graha ringed`;
  - the participants vary: `No graha ringed: its grahas vary with the birth time`, `No graha ringed: grahas vary`,
    `No graha ringed`;
  - present with no participant: `No graha ringed: the engine names no graha for this yoga`, `No graha ringed: none
    named`, `No graha ringed`.
  The first is the spoken line's wording (§5), so what is seen and what is spoken say the same; the rev2 build wrote
  `Grahas vary with the birth time` on screen and `No graha ringed: …` in speech.

## 5. Keys and accessibility

One Tab stop in the figure: the chart's own roving house targets (its arrows, Home, End, ↑/↓ through a house's
grahas, Enter, Escape; display §6), so the card adds no key of its own in this phase (Show how's `D` is 2A-3). The list
keeps its keys (`↑`/`↓` moves the yoga; the figure follows). T1-09's `esc clears` is the chart's and the shell's.

Spoken lines (the card's list and Copy as text), Latin letters only (NORTH-STAR A11Y-008: a bare `<li>` cannot tag an
IAST run; IN-karaka §5), in every label mode: the instance as the rule line writes it (`instanceWords`, §3) with its
marks folded (`latinName`: `Raja Ma–Ve`, `Gajakesari`), so each instance has its own line (folding the Devanagari
abbreviations had said Rāja Ma–Ve and Rāja Ma–Sa alike, `म–श`); the ringed grahas by their English names, folded
too, since Rāhu and Ketu have no English name but their IAST (`Ringed: Moon, Rahu, Ketu; …`; the rev2 fix build said
`Rāhu` on a bare line).

1. `Figure: Gajakesari, not present.` (`Figure: Dhana Surya–Mangala (unverified), present.` for a flagged instance, W6)
2. `Ringed: Moon, Jupiter; every other graha dimmed.`, or the first rung of §4's nothing-ringed reason with a full
   stop (`No graha ringed: the yoga is not present.`, `No graha ringed: its grahas vary with the birth time.`, `No
   graha ringed: the engine names no graha for this yoga.`), the very words the caption shows when it has the room.
3. The chart: `Rasi chart, North Indian style, Lagna Cancer` (`(varies with birth time)` after the sign when open).
4. The rule line in words (`Rule · …`, the tags by their words).
5. The checks' words (`Checks: ringed = engine: holds`), only where a check is shown (§3).

The chart's own spoken list (its `ol`) gains line 1 and 2 as one sentence, `Figure: Sunapha, present; ringed: Moon,
Mars; every other graha dimmed.` (T1-09 Accessibility; S2's view holds no text of two sentences outside its notes), and
the hit of a house holding ringed grahas ends `; ringed: Moon`. In the figure the chart's `<title>` (`Rāśi`) carries
`lang="sa-Latn"`, and each house line of its `ol` is written with its IAST runs tagged (`Txt`) and its digits in the
numerals in force (`toNumerals`); a ChartView without a figure is unchanged (the pre-port hashes), and the same
treatment for every chart is asked of INT (§12).

## 6. Unknown birth time (R-K, R-U, W8, W16)

The ground is the plain chart as ChartView draws it under an unknown time (its open lagna, signs and degrees marked,
W14), with the figure's packing (§2). The rings follow the engine's decision (yogas §4): where `participantsVary`
(S2 §4.2) the grahas that fill the roles change within the day, so nothing is ringed or dimmed and the caption's
ringed line reads `No graha ringed: its grahas vary with the birth time` (§4) in the shared varies mark; otherwise the
engine's participants are ringed (they hold all day). The status line and the caption's name follow `presenceVaries`
(`… at the working moment`, the varies mark, §2). The key adds the varies item (§2).

No longitude or motion of the working instant is printed or spoken by the card's chrome (title, note, caption, key,
rule line, spoken list, Copy as text). In the chart itself:

- the figure draws no degree beside a graha (§2), so no working degree is drawn there;
- the South and East centre caption's Lagna (`Lagna Cn 19°24′`, the working moment's) is in the shared varies mark:
  `ctr-l vy`, greyed over its dotted rule (`ctr-vu`, whole dashes under the text's ink), titled with VARIES_TITLE, as
  every other place draws the open Lagna. The rev2 build drew it plain, a noon value standing as the birth's;
- the chart's spoken house lines keep W14's marked working values (`Moon 12 degrees 34 minutes (degree varies with
  birth time)`), ChartView's own treatment on every view.

The step holds all three: `noNoonValues` scans the card's chrome, the conditions card and Copy as text; `chartNoon`
reads every text of the figure's svg in North, South and East and fails on any that holds a degree or minute figure or
a noon value of the registry's scan outside a `.vy` text (South and East must show at least one, the centre's Lagna);
`workingDegrees` reads the chart's spoken house lines and fails unless the Ascendant and each graha of the registry's
noon scan is said there by name with its degree, each with the varies words (a name never said or said bare fails).
The inspector is scanned by the step itself with the same noon values (the registry's), leaving out only the parts that
carry the varies words (W14's marked working values: `.vy` with its `VARIES_SR` text), which the kit's scan cannot
tell apart from a stray value (§12 IK); any other noon value there fails. The rev1 review's two finds are both such
parts: Ma 6°35′ is the Birth block's `Lagna lord Ma in 10 Le 6°35′` (LordIn, each part marked), and Mo 22°25′ is the
Special points' `Indu Lagna Le 22°25′`, marked as a whole (the Indu Lagna takes the Moon's degree in its sign, so its
working value is the Moon's noon degree).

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
only the rings' and tokens' classes. Cold view switch: 150 ms (R-R), no named exception (the card reads the chart's
`yogas` only, no request).

First paint is timed from the card's attach to its first painted frame (`recordFirstPaint`). The card stays mounted
while its view is hidden (React's Activity), so a view switch tears down its layout effects and attaches them again.
The attach time is then the moment of the new attach (`attachSince`): where the hidden card had already recorded its
first paint, the time is taken afresh; where it had not, the time it stood hidden is left out
(`since + (now − tornAt)`). The rev2 build kept the first attach's time, so a first paint after a switch away and back
counted the seconds the view stood hidden and read over the budget.

The card's audits (the kit's registry entry, `pending` until they have run) are scheduled after each draw and again
whenever the card's body is a new node: an expand mounts the body afresh, and the kit's card drops the entry while
it is collapsed, so the expanded figure registers again without a yoga change. The rev2 fix build scheduled them on a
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

So: S13-A1 holds the key's foot within 1 px of the chart's last line where a ring is drawn (and no key where nothing is
ringed under a known time, §2: Gajakesarī on the reference chart) and the card's foot at 12 + 18 + 6 px below the
body, and s equal to §1's edge from the row's measured height (the banner included) and column 2's width, in the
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
- the segment: Conditions by default on a tab's first visit; Yoga Figures shows the figure alone at the edge its
  column gives (s = 522 at 1440 × 900 and 402 at 1280 × 800, §1, and which of the row's height and column 2's width
  binds); the choice kept across a view switch and per tab;
- the collapse (T-TRAD's collapse clause) at 1440 × 900 and 1280 × 800: the card its 28 px title row above the
  conditions card, which reaches the row's foot (no empty column), T-TRAD's manifest of the conditions card held with
  the collapsed card as the instrument, the state kept across a view switch and on another tab, and Expand showing the
  figure under the segment with its caption's three lines drawn again and its audit registered and clean (§9); the
  polar tab's view, mounted since the first step, reads collapsed when shown;
- T-COUNT for every yoga of the list: the rings drawn (every ring-able graha's), the rings shown (the participants'),
  the dimmed (the other natal grahas), the chart standing still across yogas (every chart text's box unchanged);
- `verify()` clean in North, South and East, both sizes and both themes, and S13-A1 (the place, s and the body's height
  from §1's rule, the key's foot on the chart's last line, the card's foot), with a shot of each style at each size;
- the crowded cell: the Delhi 1962 chart in North, South and East at 1440 × 900 and 1280 × 800, a yoga ringing
  grahas of its eight-graha Capricorn cell, `verify()` clean (every ring, shown or not), with a shot of each;
- the rule line (S13-A3: `ringed = engine`, the tags element by element via `.inst-tag`, never their concatenated text;
  the instance on the rule line the caption's name for Sunaphā, Rāja Ma–Ve and Gajakesarī) and the captions at 1390
  and 1394 (S13-A2);
- T-LINK where both cards show, the stacked tier (1280 × 800 at 150 % zoom, the view about 853 px wide, §1): a hover
  on the figure's Moon marks the card's Moon button and a hover on that button marks the figure's Moon, selecting
  nothing; a click on the figure's Moon, Enter on the card's and a click on the card's each select the Moon in both
  (the Moon token is scrolled into view first: the chart is taller than the zoomed window; the inspector is a closed
  drawer below 1280 CSS px, which a selection does not open); then at 1440 × 900 across the segment, the figure's Moon
  selected and Conditions showing its Moon pressed, and the card's Moon selected and Yoga Figures saying it selected,
  the docked inspector's focus the Moon (a Graha) after each. T-FAIL is unit-tested (a participant missing from the
  bodies);
- the Devanagari runs' sidebearings (§2): the unit test's `DEVA_SIDEBEARINGS` measured again in the page on the app's
  own face (OffscreenCanvas `measureText`, as ChartView measures ink) at 10 to 16 px, each within 0.002 em;
- the unknown time (§6): rings only where the participants hold all day, and where they vary the caption's ringed
  line a rung that names the cause (`No graha ringed: grahas vary` in the 200 px column) in the varies mark and the
  spoken line the first rung whole (the rev2 fix build's step asked the caption for the first rung, which the column
  never holds); `noNoonValues`, the inspector scan, and in
  North, South and East `chartNoon` and `workingDegrees`, with shots of South and East;
- the per-tab state, the audit at 1440 and 1280 in light and dark and at the reduced heights, Copy as text, T-IDLE,
  T-PERF and the cold view switch, and state coverage.

The kit's `auditInstrument`, `a11yTabStops` and `focusSweep` read `svg.inst-svg` and a focus outline on the focused
element; the figure's drawing is ChartView's `svg.chart-svg`, whose focus ring is a separate `.kring` polygon, so the
step runs the same passes with the figure's selectors (`auditFigure`: the kit's audit reading at 1440 and 1280 in light
and dark, after a switch away and back and at the reduced heights, with one Tab stop in the chart and its `.kring` at
each key; the state-coverage step loops the kit's four states over Sunaphā and Gajakesarī with that audit, T-PERF and
the noon scan; §12 IK). T-LINK is run the same way: the figure's selected graha is read from its house's hit
(`; Moon selected`), its hover from the chart's `data-hover-point`, the card's from `aria-pressed` and `data-linked`;
the pointer is moved to the Moon token's measured centre (the chart's `svg` takes the pointer, not the token's group).

`yoga.motion.mjs` (T1-09 Motion REVEAL; INSTRUMENTS-PORT §6.5 "the overlay cross-fades"): every ring is drawn at every
draw (§2), so a yoga change cross-fades the rings (opacity) and the dimming (fill) over `--dur-fast` (120 ms;
chart.css), every chart text standing at its anchor. The rev2 build deferred the cross-fade to 2A-3; it is built
here. The step changes between the first two present yogas of the reference chart whose rings differ both ways (each
rings a graha the other does not, read from the engine; the rev2 fix build changed from Gajakesarī, absent on the
reference chart, so its outgoing rings were none and the check held nothing), pauses the card's CSS transitions as
they start and steps them through
their own timeline (the Web Animations API: each transition's `currentTime` at 0, 25, 50, 75 and 100 % of its
duration), with a frame shot at each (`yoga-crossfade-0` … `-100`, and `yoga-crossfade-cold`): at 0 % the outgoing
rings shown and the incoming not, at 50 % each changing ring half-way, the duration about 120 ms. The last frame must be
the cold render's (the view switched away and back, which runs no transition) and the settled frame's (the
transitions finished) in its DOM and in every chart element's computed paint (opacity, fill, stroke and their
opacities, visibility), and in its pixels where the cross-fade paints (every graha token's box: its text, ring and
halo). Two captures of one paint are not always equal pixel for pixel elsewhere: the rev2 fix runs found 78 device
pixels of the chart's outer frame, which no transition touches, at blue 86 in one capture and 87 in another (the last
frame against the cold capture in one run, against the settled frame in the next), as the raster re-draws a tile in
part or whole; the step reports them. Then, with and without reduced
motion, over three yogas: every change ends on the new yoga's rings with every chart text still; under reduced motion
no animation is running two frames after the click (base.css sets every transition to none).

## 12. Requests (files this package does not own)

- Lead, `docs/plan/INSTRUMENTS.md` T1-09 Placement and `docs/plan/INSTRUMENTS-PORT.md` §6.5 (R-E): amend the three
  equal columns to §1's placement (the `Yoga detail` segment in column 2 at every size of the wide and compact tiers,
  Conditions by default; collapse gives the column back to the conditions card; s from the row's measured height and
  column 2's width, floor 395, ceiling 599; at 1440 × 900 with the banner s = 522, at 1280 × 800 s = 402) and the rule
  line's tags to §3's words (no engine ids, no catalogue tag, the source's short form); note under T1-09 Figure that
  the ring is the 1.5 px stroke T1-09 names, that two rings in a crowded cell need RING_GROUND (8 px) of ink between
  them, so the figure packs its chart in its own room and draws no degrees (§2), and that the floor is set by the
  eight-graha Delhi 1962 chart under Devanagari labels on their measured ink; record that the overlay's cross-fade (T1-09 Motion REVEAL, §6.5's e2e list) is built in
  this phase, every ring drawn and faded by opacity (§11; the rev2 spec had asked to defer it to 2A-3).
- IK, `test/e2e/lib/instruments.mjs`: `auditInstrument`, `a11yTabStops`, `focusSweep`, `linkBothWays` and `countMarks`
  read `svg.inst-svg` and a ring on the focused element itself. Give them the drawing's selector and the ring's
  selector as options, so an instrument drawn by the app's ChartView (the figure, later T1-04's chart layer) runs the
  kit's helpers unchanged.
- IK, `src/renderer/src/instruments/ui/RuleLine.tsx`: as IN-karaka §12 (a tag's runs as one inline element; the
  Unverified tag as the shared Badge). The view's CSS keeps each tag whole (`.yf-card .inst-tag`: block, nowrap) until
  then (§3).
- IK, `src/renderer/src/instruments/ui/RuleLine.tsx` and `components/ui` `Txt` as the rule line uses it: tag a
  Devanagari run `sa-Deva` (base.css's Devanagari family at 1.1 em), as it tags an IAST run `sa-Latn`. Until then the
  figure's rule line writes the instance in IAST with Latin abbreviations under Devanagari labels, the one place the
  card leaves the label mode (§3).
- IK, `src/renderer/src/instruments/ui/InstrumentCard.tsx`: an `onCollapsedChange(collapsed)` callback (or the
  collapsed state as a prop), so a host whose layout depends on the collapse (column 2 here) need not read the kit's
  store in a click that bubbles from the card's toggle (§1); and one collapse state for every mounted card of a
  surface (the card reads the store at mount only, so a card mounted in another chart tab keeps the old state until
  it mounts again; the view remounts it, §1).
- IK, `src/renderer/src/instruments/kit/measure.ts`: let `kitMeasure` take a family (the Devanagari family at 1.1 em,
  as base.css sets `[lang='sa-Deva']`), so a caption with Devanagari runs is measured by the kit, not by the card's own
  off-screen SVG text (§4).
- IK, `src/renderer/src/instruments/kit/measure.ts`: move `fitLadder` (pure) into a DOM-free kit module, so a pure
  model under the node typecheck (`tsconfig.node.json` takes `test/**`, lib ES2023 without DOM) can import it; the
  figure's `fitCaption` writes its rule out until then (§4).
- IK, `src/renderer/src/instruments/ui/InstrumentCard.tsx`: as IN-karaka §12 (the title's runs; the spoken lines
  through `Txt`, so a line could name a yoga in IAST). The figure folds the name's marks in its spoken lines until then.
- IR-SKY, `src/renderer/src/components/planetFacts.ts` and `model/labels.ts`: their own inclusive house counts
  (`houseOfSign` imports) now reach `houseFrom` through `model/geometry.ts`; nothing to change, noted for SKY §5.4.
- IK, `test/e2e/lib/instruments.mjs` `noNoonValues` / `scanNoon`: leave out text inside a part marked as a working value
  (`.vy` holding the `VARIES_SR` words, W14), so a package can hand the kit the inspector whole; until then the figure's
  step scans the inspector itself that way (§6).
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
- INT / display, `src/renderer/src/components/ChartView.tsx` for every chart (display §6): the `<title>`'s `lang`
  where it carries IAST, and the `ol`'s house lines with their IAST runs tagged and their digits in the numerals in
  force, as the figure now writes them (§5); the pre-port markup hashes then move for every chart.
