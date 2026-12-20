# IN-orrery: T1-01 Pañcāṅga Orrery as built (S15)

Status: written by Wave 2A package S15 (phase 2A-3, Day scope; `docs/plan/INSTRUMENTS-PORT.md` §6.7). It is the
display-spec delta of the Pañcāṅga Orrery for INT to fold into `docs/plan/DESIGN.md` and `docs/spec/display.md`
(2B). It builds INSTRUMENTS.md T1-01 as amended by R14, R18, R21, R-C, R-J, R-L, R-S and R-T; where this file says
more, it records a decision the spec left open. The Year scope (PA3; phase 2A-4, after IR-PA3 and the `kshayaFollows`
rewording, both landed) is §13. Not built here (§11): the udaya layer (Tier 2, R-C).

| What | File |
|---|---|
| Geometry: radii at k, the body's column, the dial frame, the Sun frame's spin | `src/renderer/src/instruments/orrery/geometry.ts` |
| Data and words: the series at the instant, the current cells, the flags, the readout's forms, the spoken lines, the checks | `src/renderer/src/instruments/orrery/model.ts` |
| Names in the display's labels and numerals | `src/renderer/src/instruments/orrery/names.ts` |
| Requests PA1 / PA2 / PA3, their windows and prefetch | `src/renderer/src/instruments/orrery/data.ts` |
| The Year scope: words, checks, the spiral's geometry and label placement, its scenes (§13) | `src/renderer/src/instruments/orrery/year.ts` |
| The Year scope's companion, the amānta month table (§13) | `src/renderer/src/instruments/orrery/YearTable.tsx` |
| Pure layout: the base and state scenes, the MORPH frames, line fitting | `src/renderer/src/instruments/orrery/layout.ts` |
| The card: InstrumentCard, MeasuredMount, keys, pointer, Play, MORPH, Withheld | `src/renderer/src/instruments/orrery/Orrery.tsx` |
| The inspector's sections (`Cells at the instant`, `Kṣaya and vṛddhi`) | `src/renderer/src/instruments/orrery/inspector.tsx` |
| The host: placement, the bus instant (R21), T-LINK | `src/renderer/src/views/Panchanga.tsx`, `components/DayParts.tsx`, `components/DayScroll.tsx` |
| Styles | `src/renderer/src/styles/views/panchanga.css` |
| Keys | `src/renderer/src/shell/keymap.ts` (group `Pañcāṅga Orrery`), `shell/ShortcutsSheet.tsx` |
| Unit tests | `test/ui/instruments/orrery.test.ts` |
| e2e | `test/e2e/steps/instruments/orrery.mjs`, `orrery.motion.mjs`; host `test/e2e/steps/panchanga.mjs` |

## 1. Placement

- With a place set, the view's top box is a two-column grid (`.pv-root.pv-orr > .pv-top`: `auto minmax(0, 1fr)`, 8 px
  apart). The
  card (`.pv-dial`, 520 px, sticky at the workspace's top) stands left; the companion (`.pv-comp`: the day bar, the
  head, the day scroll, the limb list and the Sun–Moon, kāla and calendar panels, unchanged) right. At 1440 × 900 the
  card is at x 10 and the companion 561 px wide at x 538; at 1280 × 900 the companion is 401 px (§6.7 said 570 / 410:
  it counted no gap). No horizontal overflow at either width.
- The Choghaḍiyā and Horā strips and the foot run in a full-width row under that box (`.pv-body.pv-wide`, the root's
  next child): a strip's twelve cells with their start times do not fit 401 or 561 px (the first run in the companion
  cut the night row's times at 1440 and every time at 1280). The sticky card is held in `.pv-top` (a sticky grid item
  stays inside its grid container), so it leaves with the companion's end and never stands over the strips (a first
  build put the row in the root's grid, and the card covered the strips' left half when scrolled to the end). The bar
  and head stay on the companion panels' text column; the foot stands on the strips'.
- In the companion the place field takes the bar's free width (`.pv-place` and its combo `flex: 1 1 auto`, the input
  at least 160 px), so the bar's last item ends on the panels' right edge.
- The card's height is `min(683, workspace height − 20)`, read by a ResizeObserver on `.workspace` (`--orr-h`). At a
  900 px window the workspace is 664 high, so the card is 644, the body 568 and the dial's scale k 0.928 with both
  legend rows (the pick ladder: the dial at 480 with both legend rows; a shorter body scales it down to k 0.92
  (`K_MIN`) keeping the rows, then drops legend rows, the last first, at k 0.92 or more; shorter still, the drawing
  scrolls at k 0.92 with no legend row; text never scales and no readout line moves or goes). The first builds kept
  the rows only down to k 0.93, so every 900 px window dropped the second row (k 0.963, one row), and the pakṣa fills,
  the elapsed wash and the fixed-karaṇa rules had no key on screen (review 2). The ring labels keep their places at
  k 0.92 (`labelsLeft` 0 at 1366 × 768).
- Where the drawing is taller than the body (1280 × 800 and 1440 × 800: room for 468, the body folded to 463;
  1366 × 768: body 436), the body scrolls it (`.orr-body`: `overflow-y: auto`, `overscroll-behavior: contain`, as the prototype's `.orr-scroll`). The
  first builds did not scroll: `.inst-b` hides its overflow and the mount is absolutely placed, so lines 2 to 5, the
  only place the Orrery states kṣaya / vṛddhi, were cut off with nothing to show it (review 2). The card is made
  shorter so the body ends between two readout lines (`orrFold`: the greatest line boundary at or above the body's
  height, a boundary being the dial box's foot or the middle of the gap between two lines); the fold never cuts a line
  (the first build cut line 2 through its glyphs at 1280 × 800). At 1366 × 768 no boundary lies above the body's foot
  (the dial box is 443 at k 0.92), so the body keeps its 436 px: the box's last 7 px, under the bezel, and the five
  lines are a scroll away. While the body scrolls (`.orr-scrolls`, when `orrGeometry` at the body's height says so)
  its scroll bar's gutter is kept on both edges (`scrollbar-gutter: stable both-edges`), so the dial's axis stays the
  card's: a classic scroll bar took about 11 px of one side and the dial stood 5.5 px left of the unscrolled render
  (review 3). The body that does not scroll keeps its full width.
- The card height follows the workspace after the tab is hidden and shown again (another chart tab, the Settings route).
  AppShell's `TabPane` puts a shown tab's pane back in the document after its content's layout effects, so the view's
  effect observes its own root and finds and observes `.workspace` once the root is in it. The review-2 build read the
  workspace once, by `closest`, found none there and observed nothing: after T-DIR's Settings visits the card kept its
  900 px height at 1280 × 800 (body 568, the time bar over lines 4 and 5, nothing to scroll).
- The companion's day scroll keeps its Horā lane, as the view shipped it (T-TRAD: the host step's check of eight
  lanes stands unchanged). At 401 and 561 px a cell too narrow for its lord's abbreviation is drawn blank and named by
  its title, and the full-width Horā strip below names every horā. The review-3 build dropped the lane and changed the
  host step's check to seven lanes with no ruling (review 1 of the fix round).
- The companion's rows share one left edge: the Place label stands on the Day label's x (the first build set it 8 px
  further left, the bar's inset without the control's). In a companion narrower than 640 px (561 at 1440, 401 at
  1280) the head puts the zone line on its own row under the date and the vāra line, 2 px under them (`row-gap`; the
  review-3 build kept the head's 16 px gap as the row gap, and the zone line floated apart from the line above it),
  and the note's row under the zone line (C62 (2) below).
  So the 24 px date stays on one line at 1280, and the vāra line has the head's whole width: beside the zone line at
  1440 it had 368 px, and its full form (437 px at Thiruvananthapuram on a Tuesday) dropped the sunrise definition,
  which the host step's shipped check forbids at the view's own width (review 1 of the fix round: the review-3 build
  relaxed that check instead). At 1280 (385 px) the vāra line's ladder drops the definition first, as the shipped
  ladder does at any narrow width.
- The companion is a container (`container-type: inline-size`); under 768 px its grid is one column.
- The companion's boxes are sized independent of the day's values (ruling C62, R-R `moves nothing`, no exception): a
  new day record changes text only. (1) The limb list is one grid whose rows share its three columns (each row a
  `subgrid` of the list, `.limbs-fx`), and its end column is as wide as the widest end the clock format and the
  numerals write: a time at either half of the day with `+1d` or `−1d` (`00:00 +1d` … `12:00 PM −1d`), stacked in one
  invisible cell over the first row (`.limb-sz`, hidden from assistive technology, outside every row and end cell, so
  the host step's reads of a row and its end are the shipped ones). A record whose ends carry `+1d` and one whose ends
  do not give the value column one width (run S15-b2fix2-r5: the value column 383 px wide, then 357, as the next day's
  record with a `+1d` end landed). A record without a next sunrise writes `no next sunrise` in the Vāra row's end; the
  view lays such a polar record out without its day scroll, kāla grid and calendar lines, so it is not sized for. (2)
  The head reserves the note's row: where the day shown needs no note (`DayShiftNote`), an empty row of its height
  stands there (`.hday-sp`, 16 px under the head's 2 px row gap, `aria-hidden`; not `.hday`, whose words the host step
  reads), so the body stands where it stands either way (the Year's cold switch: the head 18 px taller as a day with
  the note landed). The note's row is the head's last, its whole width, under the zone line: placed under the vāra line
  and before the zone line, the empty row floated the zone line 18 px under the vāra line (review 1 of wave 3, against
  the 2 px above). While the day computes, or the record shown is not the day's, the vāra line's row is kept too
  (`.vara-sp`, 1 + 18 px) and the zone line's (`.pv-meta`, at least 18 px), so the head stands from the first paint and
  through a day step. (3) The place on the head's vāra line stands where it would after the widest of the seven vāra
  items in the label mode (the name and its Devanagari gloss; `VaraLine`'s `fixedName`: copies of the item with each
  name, laid out beside it and removed before paint, at each fonts generation and label mode), so the place and the
  sunrise after it stand still across weekdays (run S15-b2fix2-r5: the item 84 px, the next day's 92 px, and the place
  8 px right). The difference widens the place's separator (its box, `--vsep` plus the difference, the dot centred
  in it), so the dot stands midway between the vāra's gloss and the place, as every separator's dot stands midway
  between its words, and the place starts at its fixed x. That separator is the wider one by the difference (none on
  the widest of the seven). Review 1 of wave 3 found the first form, the vāra item held at the widest width, which
  left the difference between the gloss and the dot (the dot up to 28 px from the word it follows); review 2 of wave 3
  found the second, the difference after the dot (its right margin), which left the dot against the gloss and the
  place up to 28 px on, so the line read as broken. Ruling C95 keeps this form as built: the place and the sunrise
  stand still across weekdays (C62: a new day record changes text only), and the slack sits in the separator after
  the vāra item, its dot centred; a line set naturally, its gaps all alike and the place moving with the weekday, is
  not taken. A wrapped line (the ladder's last rung) keeps the held item instead: a
  separator's margin would indent the line its item starts, and the held item breaks the line where the widest name
  would break it. Home's Today panel keeps its own layout (the props are the
  view's). (4) Until the first record lands the
  companion holds a pending box where its body will stand (`.pv-pend`, `aria-busy`, as tall as the window), so the view
  overflows the workspace from its first paint, as it does once the day lands, and the workspace's classic scroll bar
  (11 px) stands from that paint. The review-3 build painted no body until the record landed: the view was first no
  taller than the workspace, grew as the day landed, and the scroll bar that appeared narrowed it, moving the bar's
  right-aligned `Set as home` 11 px left (the cold switch's shift (d), §13; review 1 of wave 3: the lane's own, C62
  allowing no exception). Its limit: a landed view no taller than the workspace (a polar day, which has no day scroll,
  kāla grid or calendar lines, in a window taller than that view) loses the scroll bar as it lands.
- Collapsed, the card is its title rail at the top of its own 520 px column, and the companion keeps its width and
  layout (INSTRUMENTS §1.6, T-TRAD: collapsing leaves the companion unchanged). The green-up's T-TRAD pass found a
  build that let the column shrink to the rail's width when the card collapsed (`.pv-dial:has(.inst-collapsed)`:
  `width: auto`), so the companion grew and its records at 1440 and 1280 differed from the expanded card's.

## 2. Geometry (R14)

- Radii at k = 1 (px from the centre): bezel 232, sign band 202 (labels 217), nakṣatra band 166 (labels 184, pāda ticks
  3 px on the outer edge at every scale; in a janma cell they stand on the outline's inner side, `INSET` in, so none
  crosses it: the review-3 build drew them across the outline, as the prototype does), yoga ring 146–162, tithi bezel
  113–142 (labels 128), karaṇa bezel 98–113 (the tithi and karaṇa bezels share r 113), hub MoonDisc 22, hands from 28 to
  166, Sun glyph at 64, Moon glyph at 88 with a 4 px body marker that does not scale. The dial box is
  `round(2(232k + 8))`.
- The ring circles are drawn with their ring set, after its fills, on its layer: r 232, 202, 166, 162 and 146 after the
  sign, nakṣatra and yoga fills; r 142, 113 and 98 after the tithi and karaṇa fills (in the Sky view those turn with
  the Sun, so their circles are on the moving layer). The first builds drew all eight first, under the opaque fills:
  r 202 and r 113 were hidden, the others kept only their outer half (0.5 px), the sign and nakṣatra bands read as
  one band and the pāda ticks floated like hyphens beside the labels (review 2).
- The pakṣa halves of the tithi and karaṇa bezels: Śukla, the bright fortnight, is the lighter in both themes (light
  Śukla `--chart-fill`, Kṛṣṇa `--seg-b`; dark Śukla `--seg-a`, Kṛṣṇa `--chart-fill`, 6–14 RGB steps apart), with the
  pakṣa boundaries in the frame ink and the `P` / `A` numerals as the signal that is not colour. The first build's dark
  rule lit the Kṛṣṇa half (review 2: Śukla #0c0f17, Kṛṣṇa #121725). The legend's pakṣa swatch and line 5's karaṇa glyph
  carry the same classes.
- The sign band alternates its fills (`inst-bf-a`, `inst-bf-b`); in the dark scheme the odd signs take `--seg-a`
  (`orr-sg-b`), as the Śukla half does: the kit's `--seg-b` stood 2 to 5 RGB steps from `--chart-fill` there and the
  twelve signs read as one band (review 3).
- The legend's `janma` key is drawn as the dial draws the outline: a cell edge (`inst-fu`, 12 × 10) with the janma
  outline 1.5 px inside it (`orr-jan`, 9 × 7), so its form differs from the `instant` key, a single accent square
  (INSTRUMENTS T1-01 and the prototype draw both as the same square, told apart by colour alone; review 2). Proposed to
  INT for T1-01's legend line.
- The legend's key glyphs stand 5 px from their words. The Lagna's is a 1.5 px tick, its own width (`gw`), so its word
  is 5 px from the tick, not from a 12 px glyph box (the review-3 build: 10.75 px).
- The body's column: the dial, then the readout's five lines at an 18 px pitch (the first line's middle 11 px under the
  dial's box), then up to two legend rows (15 px, then 16 px). Every line's place is fixed by the geometry, never by
  its words, so line 4 empty or set moves nothing (S15-A5).
- The sign band's label is the sign's abbreviation in the Latin label script (`Ar` … `Pi`, display §2.2) and its name
  under the Devanagari label script (`मकर`, `वृश्चिक`, `धनु`): the shared Devanagari short forms are one akṣara for some
  signs, the whole name for others and cut mid-word for the rest (`वृश्चि`, `मक`), which model/nameForms.ts records as
  QA-failed truncations (review 2). Its title names the sign in the label mode.
- Ring labels: a sign label (r 217) or a nakṣatra short name (r 184) stands at its cell's middle while its box
  lies inside the band 1 px clear of both circles (a janma cell's label also clears the outline, 1.5 px inside) and of
  the pāda marks; else the cheapest place within 2 px of its radius, then a sideways shift inside the cell (≤ 30 % of
  it). A label no place clears is left out and counted (`labelsLeft`), never drawn across a stroke; the e2e holds the
  count at 0 in the app's faces at 1440 and 1280, in Latin and Devanagari (the unit tests' measure, 0.6 em a code point,
  leaves some Devanagari labels out). The Moon hand is drawn whole through the tithi bezel. A tithi numeral
  stands at its cell's place in the band, which turns with the Sun and never with the hand (ruling C117): it moves
  only as its cell does, so it stands still in the Sun view and drifts with the Sun in the Sky view, through Play, the
  keys and a drag alike. Where the hand comes within `STROKE_CLEAR` (2 px) of its ink, or meets its em box, the
  numeral stands on a knock-out chip and the hand passes behind it (`beneathChips`; the kit's crossing audit skips
  it). The ink is the em box's width, and a Latin numeral (`1` … `14`, `P`, `A`) is `CAP_H` (0.727 em) high about the
  box's middle, a Devanagari one the em box's height. The chip is that ink grown by `STROKE_CLEAR` on every side,
  in its cell's fill, the elapsed wash over it where the wash reaches it, so the hand is never seen nearer the ink
  than `STROKE_CLEAR`. It keeps more than 1 px from the cell's boundaries and the band's circles: at the 480 dial,
  at least 1.06 px from a boundary's line and 0.64 px inside the elapsed arc (`११`, Devanagari), and 2.6 px and 2.2 px
  in Latin. So the chip hides only the hand. The wash over a chip is the
  wash's own edge: a chip wholly on the elapsed side is washed whole, and a chip the hand crosses is washed on the
  hand's elapsed side only (`boxSide`: the chip's box cut by the hand's line through the centre, the side holding the
  cell's start), so the wash runs on to the hand across the chip. Review 2: a chip the hand crossed was never washed
  and cut a rectangular notch into the wash at about a quarter of the instants (unit test: over the sweep, each part
  wash inside its chip, on the elapsed side, its area between none and the chip's). Over a sweep every 0.5° of
  elongation at 12 Sun longitudes, the hand passes behind the current numeral's chip at about 60 % of the instants
  with Latin numerals and 73 % with Devanagari. History: review 3's build broke the hand round the numeral's em box
  grown by 4 px, at 37 % of instants. The build after it placed each numeral clear of the hand, searching afresh at
  each instant, radius first and then sideways, with a chip only where no place cleared (23 to 25 % of instants). In
  motion that numeral jumped 0.5 to 7 px between neighbouring frames, 86 times over one crossing (wave 5, the user),
  which C117 ended. The full- and new-moon cells
  read `P` / `A` in Latin and `पू` / `अ` under Devanagari labels, tagged with the labels' script (a first build kept
  `P` / `A` among Devanagari labels).
- Every tithi numeral is placed, chipped and cleared by the strokes (the Sun hand and the yoga's radial are broken
  round its em box) at its 600 width, the current numeral's, and every sign label is placed at its 600 width, the Sun's
  sign's: the day record that names the current tithi and the Sun's sign changes their weight alone, so no numeral,
  chip, sign label or broken stroke moves as it lands (R-R). Review 1 of wave 4: the numerals were measured at 500 until
  the record landed, and the current numeral and its chip moved in the cold view switch (unit: three days at Chennai at
  every half hour in both frames, with a measure whose 600 is wider than its 500, each numeral's and sign label's
  anchor, each chip and the hands' and radial's pieces equal before and after the record, the current numeral 500
  then 600).
- The current tithi cell's elapsed share is the prototype's round-3 encoding, not INSTRUMENTS T1-01 Now / instant's
  words (`--accent-wash` from the cell's start to the Moon hand, a 1 px `--accent-line` radial at the hand): a 16 %
  `--accent` fill (`orr-el-w`; `--accent-wash`, 9 %, read as filled at 1x in the prototype's reads) and a 2 px
  `--accent` arc on the bezel's outer edge from the cell's start to the hand (`orr-el-a`); the Moon hand marks the
  share's end, so no radial is drawn. The legend's `elapsed` key draws both. No delta had been recorded (review 3):
  requested of INSTRUMENTS.md's owner, T1-01 Now / instant to say this.
- The dial's keyboard focus ring (the kit's `hitOutlined`, set by `dialTarget` in Day and in the Year) is a circle
  7 px outside the bezel (r `b` + 7, at most the centre's height less 1 px), so its 2 px stroke lies whole in the
  drawing however the dial's box meets the svg's top. Review 2: it was the hit rect's square edge at r `b` + 8, its
  top on the svg's top edge, so its outer half was clipped there and its top line stood under the title row's
  controls (unit test: the circle's stroke inside the drawing at 1440 and 1280, in both scopes).
- The focused ring (↑ / ↓) washes its current cell `--accent-wash-2` (`orr-sel`, `data-sel`), but on the tithi ring
  that cell is the current tithi, whose elapsed wash is the read: there the focus is a 2 px `--accent` arc along the
  cell's whole inner edge (r `ti` + 1, so its stroke spans `ti` to `ti` + 2; `orr-sel-a`, `data-sel="tithi:<i>"`),
  apart from the elapsed arc on the outer edge, which runs only to the hand. The first builds drew nothing for the
  tithi ring, so a sighted keyboard user saw no change on the dial (review 1). It is a second signal beside the limb
  row's mark, never the only one.
- Sky frame: θ(v) = circleTheta(sky, v), the orientation and direction the chart's (Aries at the top under an unknown
  time or with no chart); the direction follows the chart style, `display.wheel.direction` overriding it (I2). The sign
  labels name the frame (`data-circle="dial"`), so T-DIR reads the turn from where they are drawn, in both frames. Sun frame: the whole dial turned by sunSpin = −s·wrap360(λ☉ − vTop) (s = −1 anticlockwise),
  so the Sun stands at the top. A MORPH's spin at progress p is p·sunSpin: every mark turns by −p·λ☉ along its arc.

## 3. The readout (INSTRUMENTS T1-01 Readout)

- Line 1: the instant (`YYYY-MM-DD HH:MM <zone>`), `now` when the view follows now, and the day's sunrise:
  `today’s sunrise 06:25` where it falls on the instant's civil date, else with its date, `sunrise 2026-12-21 06:29`
  (between the clock's midnight and sunrise the record is the Vedic day before; the first build said `today’s sunrise`
  there, pairing the instant's date with the day before's sunrise). A record without a sunrise of its own reads its
  `SUNRISE_POLAR` data as the companion's Sunrise row does (`noSunriseWords`): on panchanga §15.14's second-branch
  record the date's own sunrise, `sunrise 11:44 starts this date’s Vedic day`, shorter `Vedic day from 11:44`
  (Tromsø 2027-01-19 09:00 CET); else the engine's claim, `No sunrise at this place for this date`, shorter
  `no sunrise for this date`, and where the Sun rises during the date for another Vedic day (§15.0.5) that sunrise
  after it where it fits and in its title, `23:03 starts the next date’s Vedic day` (Vorkuta 2020-07-07 22:30 MSK).
  `this date` is line 1's civil date; where the record's date differs it is written (Vorkuta 23:00 MSK, the record of
  2020-07-08: `sunrise 23:03 starts the Vedic day of 2020-07-08`). The first build said `No sunrise at this place on
  this date` on all of these, against the engine's own message and the companion beside it (review 2). The spoken list
  says the same in full.
- Lines 1 and 5, the no-sunrise words and the near-today rule read the day record only while it is the day holding the
  instant (`dayHolds`, the companion's rule: its window, ended at the date's own sunrise on a second-branch record);
  past it they are pending until the record for the instant lands (R-R: never a stale value beside a fresh one). The
  first build read the window alone, so a second-branch record stood after the sunrise that ends it.
- Line 2: the elongation, the Sun's and the Moon's sign and in-sign degree (truncated, D°MM′), the longitudes from
  PA1 at the instant and the sign indices from the day record (`currentAt`): the renderer derives no sign from a
  longitude (D24). So in the Day scope line 2, the current cells' outlines and the tithi's elapsed wash wait on the day
  record (350 ms), not on PA1 alone (200 ms); line 2 says `Sun–Moon series: computing` until PA1 lands and the day
  record's words after it (`waits`). This is a named exception of the Day as the Year's line 2 is (§13.4); review 2
  found it unrecorded, and INSTRUMENTS-PORT §6.7 names the day record for these since the lead's amendment of
  2026-12-15 (before it, §6.7 put them under PA1's 200 ms).
- Line 3: the kṣaya / vṛddhi flags of the cycles in view, still to come, under the instant's sunrise definition
  (R-J), fitted to the body's width less 2 px by the precedence (1) part (ii)'s named shorter forms, its none-variant
  `<limbs>: no kṣaya or vṛddhi` among them (ruling C20: never the comma form, which can be read as `vṛddhi
  present`), (2) part (i)'s short form, (3) part (ii)'s counts, (4) fail closed. Part (i)
  is never dropped and never the bare `no udaya` (R-T). Words are set 4 px apart (`WORD_GAP`), so no two texts touch.
  Each limb's flags are its own cycle's (the lunation, the nakṣatra cycle, the yoga cycle), and the three end at
  different instants (Chennai 2026-12-12: the nakṣatra cycle to 12-19 15:58, so its kṣaya of 12-23 is not yet named
  while the tithi kṣaya of 12-24 is): the title of each key word (`no sunrise (kṣaya):`, `vṛddhi:`, the none-variant)
  is `Named up to each cycle’s end: tithi cycle to …, nakṣatra cycle to …, yoga cycle to …`, and the spoken list says
  `Kṣaya and vṛddhi named up to each cycle’s end: …` (review 2).
- Line 4 (R-S): the soonest near sunrise by its full date and limb as visible text (`near an end: 2026-12-13
  (nakṣatra)`), the rest as `and N more` with each named in its `title`; empty and silent with none near.
- Line 5: the yoga and the karaṇa with their key glyphs; Viṣṭi is named once, as the karaṇa's own name (the first build
  added `(Bhadrā)` after it, which read `Viṣṭi (Bhadrā) (Bhadrā)` where the karaṇa's name already carries it). Its
  forms, widest first (INSTRUMENTS T1-01 line 5): the limb words and `Viṣṭi (Bhadrā)`; the limb words and `Viṣṭi`;
  the names alone. A form equal to an earlier one is left out.
- Line 3 is read from PA2's answer only while that answer's three cycles hold the instant. PA2 is asked at the instant
  to the whole minute; where that minute is not asked (below: from the span's start to 01:09:30 UT and from 23:49:30
  UT to its end, the instant's nearest whole minute lies outside it), or its answer does not hold the instant (the
  minute lies before a cycle's start and the instant after it), it is asked at the instant itself, and line 3 is
  pending until it lands. An instant a new-moon key lands on is asked exactly (the engine's own new moon; two answers
  can place it a few ms apart).
- PA2 is asked only where its 70 days on each side lie inside the ephemeris (IR-PA §1's refusal, against `JD_UT_MIN`
  and `JD_UT_MAX`, not the supported range): from `JD_UT_MIN + 70 d`, 1800-03-12 01:09:07 UT, to `JD_UT_MAX − 70 d`,
  2399-10-22 23:49:55 UT (`pa2Askable`; SCOPE C163). Outside that span, unless an answer asked inside it still holds
  the instant (the rule above, which reads its flags), line 3 carries a stand-in in the key ink (`pa2OutWords`),
  naming the nearer limit on line 1's clock in the display's numerals: the clock's first whole minute that begins at
  or after `JD_UT_MIN + 70 d` (the clock's reading of that instant plus a minute less 1 ms), or its last whole minute
  that ends at or before `JD_UT_MAX − 70 d` (the reading of that instant less a minute plus 1 ms; SCOPE C173(b)), so
  PA2 is asked at every instant of the minute named and at every instant between the two, the instant itself where its
  nearest whole minute lies outside (the rule above). The words never name a minute line 1 shows while PA2 is not
  asked. Tokyo, on its local mean time UT + 9:18:46, reads `1800-03-12 10:28` (`JD_UT_MIN + 70 d` is 10:27:53.2
  there); Los Angeles reads `2399-10-22 16:48 PDT` (`JD_UT_MAX − 70 d` is 16:49:55.2 PDT there, so from 16:49:55.2 to
  16:49:59.99 line 1 reads 16:49 and PA2 is not asked). The third fix pass's verify: the end named the last whole
  minute at or before the limit, `16:49 PDT`, so in those 4.8 s line 1 and line 3 named the same minute with nothing
  computed. Its full words are `Kṣaya and vṛddhi are computed from <date time zone>: the cycles need 70 days of
  ephemeris on each side of the instant` (`up to` at the end), set where they fit; else the short `Kṣaya and vṛddhi:
  computed from <date time zone>`, the full words its title. Line 4 is empty. The spoken list
  and Copy as text say the full words in line 3's place, as the Year's line 1 says its own range (§13.1), and the
  inspector says them (below). Detail-QA round 2: the inspector alone said `not computed: the instant is within 70
  days of the supported range’s end`, which named the range's end 600 years off at its start, counted the 70 days from
  the wrong limits (an instant 40 to 70 days in is computed) and kept Latin digits under Devanagari numerals; line 3,
  the spoken list and Copy as text said nothing.
- `[` / `]` land where PA2's lunation and the day record holding the instant agree that the new one has begun
  (`landing`): from PA2's new moon, the latest of PA2's tithi start and the day record's current tithi and karaṇa ends
  (each already begun counts as begun), asked again until all three read Śukla Pratipadā and karaṇa 1, in at most
  four steps of at most `NEW_MOON_NEAR`; past that the key says the two do not agree and does not move. The review-3
  build landed on PA2's new moon alone, where the day record's tithi 1 could begin some ms later: at Delhi 7 of 14
  landings over 2026–2027 read Amāvāsyā in the limb list, line 2 and the dial's name.
- The spoken list and Copy as text state part (i) in its long form only, the no-sunrise words of line 1 in full and
  each classified cycle's end. Their second line is line 1 spoken (`line1Spoken`): `Now` or `Moved from now`, and
  `the day from sunrise <date time zone>` where the day has a sunrise and its record has landed (review 1 of the fix
  round: the Day's list left line 1 out, so a reader could not tell whether the dial stood at now, while the Year's
  list says `, now`). Their first line is the dial's accessible name, so while the day record computes it is
  `Pañcāṅga at <instant>: Day record: computing` (the first builds passed an empty reading and said `Pañcāṅga at …: `,
  a bare colon; review 2). Where the readout shows a pending request's words, the list says them in that line's place:
  `Sun–Moon series: computing` (or the day record's) for line 2, `Pañcāṅga cycles: computing` for line 3 (IK §11,
  R-R). Each pending readout line is marked `data-pending="<series label>"` (the line's `waits`), so the kit's cold
  view switch and T-IDLE see the named exceptions PA1, the day record and PA2 (§6.7's 200, 350 and 500 ms); the first
  builds drew the words with no mark, and the switch's checks held vacuously (review 1). A request that failed is
  never left `computing` (IK.md §11), and it is said once: on the first line that reads it the line says `<label>:
  could not be computed` (`standInText`), unmarked, and the later lines that read only that request keep their
  reserved height and draw nothing (no words, no `computing`). The instant needs no record, so a line that begins
  with it keeps it: `2026-12-16 19:42 IST · instant · Day record: could not be computed` (`failedAt`; the failure's
  words alone where the two do not fit). The day record on line 1 after the instant, lines 2 and 5 empty (line 2
  names PA1 instead where that failed too), and in `Cells at the instant`; PA1 on line 2 while no series is held; PA2
  on line 3 (and in `Kṣaya and vṛddhi`); in the Year, the day record on line 2 after the instant (a failed PA3
  withholds the Year's card, §13.1, and its month table says so). The spoken list and the dial's name say each
  failure once (the dial's name `Pañcāṅga at <instant>: Day record: could not be computed` is the list's first
  line). Review 1 of
  wave 4: a failed day record read `Day record: computing` beside the companion's error well, the dial named so too.
  Review 2 of wave 4: it then read the same sentence on lines 1, 2 and 5, and the card named no instant for the Sun
  and Moon it drew (unit: `dayLines` waited and failed, marks and words; e2e: the host step's forced failure reads
  the card). In the Year
  scope the first paint waits on PA3 and the day record: line 1 waits on the year record, line 2 names the day record
  while it computes and then PA3 (the line's day-month clause needs the day record, its month the year record), and nothing of
  PA2's is shown; so the Year's cold switch names PA3 and the day record (200 and 350 ms). Before this round line 2
  named PA3 first, and the day record, pending at the paint whenever PA3 landed before it, went unnamed (review 1 of
  wave 4).
- The spoken list and the inspector name every near sunrise of the cycles, ended ones `(past)` (`nearAll`; T1-01
  States: the spoken list names every flagged sunrise, as it names every flag); line 4 alone keeps those still to come
  or today's (`nearAhead`, R-S). The first builds named only those still to come (review 2).
- The inspector's section `Cells at the instant` (`orrery.cells`, before `Kṣaya and vṛddhi`; `cellLines`) names the
  nakṣatra, its pāda and the yoga at the instant, the day record's elements, each with its span printed from whole
  arc-seconds (the kit's `gridSpan`, ruling R-D: `Revatī (nakṣatra 27 of 27): the Moon’s sidereal longitude in
  346°40′–360°00′`, `Revatī pāda 4: … 356°40′–360°00′`), the yoga's span in the sum of the Sun's and the Moon's
  longitudes, panchanga §5's table (`Vyatīpāta (yoga 17 of 27), avoided: the Sun’s and the Moon’s sidereal longitudes
  summed in 213°20′–226°40′`), and Vyatīpāta and Vaidhṛti marked `avoided` (ruling R-C: the yoga ring draws no hatch,
  and the inspector marks them). While the day record computes it says `Day record: computing`; withheld, the card's
  sentence; with no place, the view's. The selected cell's lines are the section before it, `Selected cell` (§5,
  ruling C70). The review-3 build printed no span and marked no avoided yoga (review 1 of the fix round).
- The inspector's section `Kṣaya and vṛddhi` (`orrery.udaya`, registered through `registerInspectorSection` for the
  Pañcāṅga view; `inspector.tsx`) states the udaya lines (`udayaLines`: the spoken list's lines in the page's names and
  numerals, below): part (i) in its long form only,
  each flag of the classified cycles by its cell's name, its sunrises and `past` once ended, each cycle's end, and each
  near sunrise. While PA2 computes it says `Pañcāṅga cycles: computing`, and so for the first frame of a cold mount (the
  section renders before the card publishes); while the card is withheld, the card's sentence (`Instrument withheld:
  …`); where PA2 cannot be asked (the instant within 70 days of the ephemeris's ends, above) line 3's full words, `Kṣaya
  and vṛddhi are computed from <date time zone>: the cycles need 70 days of ephemeris on each side of the instant` (`up
  to` at the end); with no place (no card) the view publishes its
  own `Choose a place to compute the day.` The card publishes its lines per tab in a layout effect, so when they change
  the section never shows the words of the state before for a frame.
- The inspector is visible text: its three sections write the page's names and numerals (`n`: the label mode's names,
  the display's numerals), as the limb list and the readout beside them (ruling 14; review 1 of wave 3). The spoken
  list and Copy as text keep IAST names (below) and write the display's numerals, as every figure an instrument sets
  (INSTRUMENTS §1.10, C23; SCOPE C163: an earlier text here said they keep Latin digits), so under Devanagari labels
  the inspector's `Kṣaya and vṛddhi` lines state the spoken list's lines in the page's names; under Latin labels they
  are its own lines, which S15-A1's e2e holds. Line 2's spoken angles (Day: `Elongation 88 degrees 52 minutes; Sun
  Makara 21 degrees 40 minutes; …`; Year: the Sun's) are the kit's `angleSpoken` in the numerals of `n.fmt`, the
  display's (IK §9; SCOPE C173(a)). Until the detail-QA round 2 fix pass these words kept Latin digits under
  Devanagari numerals, the one part of the spoken list that did, because `angleSpoken` wrote Latin digits under every
  setting; that pass sent them through `n.num`, which the fourth fix pass dropped once `angleSpoken` followed the
  setting itself. Every out-of-range sentence (PA2's here and on line 3, PA3's on the Year's card,
  its title, the dial's name, the spoken list, the announcement, the inspector and the month table, §13.1) sets its
  figures in the display's numerals, and the host step's Devanagari-numerals e2e reads them, the spoken list whole and
  the view's visible text (the rule line's source, a citation, excepted: C23) on 1800-02-01 in Day and Year. Each line
  is set through the kit's `ScriptTxt`: a
  Devanagari run is tagged `sa-Deva` (base.css: `--font-deva` at 1.1 em, as the limb list's names) and an IAST one
  `sa-Latn` (review 2 of wave 3: set through `Txt`, which tags IAST only, the Devanagari names stood untagged, so a
  reader was not told their language and they were set smaller than the same names in the limb list).
- Spoken words are IAST: under Devanagari labels the dial's label, the spoken list, the janma line and the ring
  announcements name the limbs in IAST (`orrNames` with the `en` script and the `iast` name style), so a screen reader
  in an English voice says them; the visible labels stay Devanagari and tagged `sa-Deva`.
- `?bare=1` (the T-COMP read) sets neither the readout nor the legend (S15-A3). The card reads the page's query at
  each render, so the e2e loads the bare render in the running app by setting the query on its page (the History
  API, no reload) and moving the instant; review 2: it was read once at the mount, and only the unit test held S15-A3.
- Language tags follow the language and the script of each string. A Sanskrit name in Latin letters is `sa-Latn`, in
  Devanagari `sa-Deva`, whatever the label mode (the nakṣatra names follow the display's name style, the sign
  abbreviations the label script, and either can be Latin under `labels=hi`). An English word is `en`: the sign
  abbreviations under the Latin label script (display §2.2's `Ar` … `Pi`, the ring's labels) and the sign names in the
  `en` label mode (`Aries`, line 2). The first builds tagged every Latin string `sa-Latn`, so `Cp` and `Sg` were
  marked Sanskrit (review 3).
- The readout's key words stay IAST, tagged `sa-Latn`, in every label mode: the words drawn in the key ink (`--text-3`)
  that say what a value is, `yoga` and `karaṇa` on line 5, `no sunrise (kṣaya):` and `vṛddhi:` on line 3, and in the
  Year `Amānta`, `adhika`, `Kṣaya month`, `saṃkrānti` and the `kṣaya` after a month's name on lines 2 to 5 (§13.4).
  They are the readout's keys, and U3 §4 keeps keys in the UI's IAST vocabulary in every mode; the names beside them
  follow the label mode. So under Devanagari labels line 2 reads `पौष kṣaya (माघ omitted)` while the spiral's label
  reads `पौष · क्षय (माघ omitted)`: the drawing's labels and callouts and the month table's status are values, and
  write their terms in the label script (§13.3, §13.5). Where a key word stands inside a value (`Pauṣa kṣaya`) this
  departs from U3 §4's rule for terms in a value: the readout keeps one key vocabulary in every mode, as line 3 always
  has (review 3 of the Year asked for the reason to be written).

## 4. Checks (fail closed)

The rule line runs: 27 nakṣatra sectors and 108 pādas; the karaṇa cells (60) with 8 Viṣṭi from `karana.vishti`; the
udaya ⇔ kṣaya/vṛddhi check on PA2's cycle; the Sun–Moon series' refusal and error; line 3's flags equal the engine's
on every form, and PA2's flags agree with the day record's own (`dayFlagsCheck`: each kṣaya element of the day record
and its udaya element when it flags vṛddhi, against the cycle's element of the same index and start; and each of the
cycle's flags whose element lies in the day window, against the record). "Same start" allows 1e-6 d (86 ms), and so
does the cycle's span on both sides: an element of the day record is compared only if it starts at or after the span's
start, less that allowance, and before the span's end, less that allowance. The cycle's and the day record's searches
of one boundary differ by a few ms, either way. At the E2E Chennai 1980 place, the day record of 2027-02-16 has
Viṣkambha starting 0.08 ms before the yoga cycle's end. That element opens the next cycle, and a strict `< end`
compared it with a cycle that does not hold it (S15 Year e2e r4). Every line fits its width. Any failure
withholds the dial (`Withheld`, the companion beside).

From the first paint the rule line names every check its requests will run (ruling C76). A check whose request is
still computing stands pending (`pendingAs`: the kit's `pendingCheck` under the name and the label it lands with, its
icon neutral, heard `computing`), so the line is fitted with the landed count and its checks chip keeps its width as
they land. Wave 3 named one check in full (141 px), then `5 checks` (63 px), and R-R's `moves nothing` failed on it
(§11, shift (e)). A label names what the spec fixes, never what the engine found, so it is known before the answer:
`60 karaṇas · 8 Viṣṭi` whatever the cycle holds. In the Day the five stand from the first paint: the rings' count at
once; the karaṇa and udaya checks pending while PA2 computes (where it is asked); the flags check while PA2 computes or
the day record does (`dayReadoutFlagsCheck`: it compares PA2's flags with the day record's, so it is never held before
both have answered; review 1 of wave 4: it stood ✓ while the day record computed, and beside a failed one); the series
check while PA1 computes. In the Year, PA3's checks stand once PA3 has answered, since the spiral check's label is the record's count
of lunations (`12 lunations` or `13 lunations`), unknown until then; the day-month check joins them, pending until the day record lands,
and the flags check pending while PA2 computes or the day record does. A request that failed, or was not asked, runs
none of its checks, so no check stands pending for good: PA1 or PA2 failed in the Day, and the flags check where the
view's day record failed; PA2 failed or the view's day record failed in the Year (`dayFailed`, the host's error
standing in the companion).

## 5. The instant (R21) and T-LINK

- The instant is the tab bus's (`useTabBus(id).instant`: `now` or a JD). The date field, the day steps and Today set
  it (the date at the same wall-clock time, the clock offset's change included); a dial move that leaves the day
  record's window moves the view's day; Today is pressed only while the view follows now. Another view that moves the
  instant out of a date asked for by its date (Transits' N or steps, the instant chip; R21) returns the view to
  following the instant, so the record holding it is asked for: the first builds kept the date's record, and the
  Orrery stood pending with nothing asked (review 2).
- The bus holds the instant to [1800-02-01 00:00, 2399-12-01 00:00) UT (ruling C90): `setInstant` refuses a move
  outside it and returns false, and the kit's status says `DATE_RANGE_MESSAGE` once; the view and the card read the
  false and say nothing more.
- The bound's cost here is the ends of the Pañcāṅga day (IR-SU Request 14's cost (1), *The Pañcāṅga day*, and
  Request 23's S15 item; the figures are the engine's, each window bound held to 1 ms in
  `test/instruments/synodic.test.ts`, IR-SU §9 item 13). The view's day is the day record's window W (panchanga
  §15.0.3), not a civil day.
  - The day dated 2399-11-30 loses [2399-12-01 00:00 UT, W.end) wherever W.end falls after that instant, under any
    clock. W.end is the local-mean midnight that ends 2399-11-30 where that date has no sunrise. Otherwise it is sr1,
    the sunrise that starts the next Vedic day (panchanga §15.0.1), where window n + 1 has a sunrise, and the sunrise
    of 2399-11-30 plus one day where window n + 1 has none. sr1 is the sunrise of 2399-12-01 wherever that date has
    one. It can also fall in the 6 h before the local-mean midnight that starts 2399-12-01; that date then has no
    sunrise of its own (astro-core §6.4.1), and W still ends at sr1. Greenwich loses 7.80 h (to 07:48:07.818 GMT), New
    Delhi 1.49 h, New York 12.07 h; 68.29° N 15° E 10.31 h, through sr0 + 1 d; 68.30° S 120° W on Etc/GMT+8 (UTC−8)
    7.87 h, through sr1, with no sunrise of 2399-12-01's own; Utqiaġvik 10.45 h, through its local-mean midnight.
    Nothing is lost at Tokyo, or at 68.35° S 0° on Etc/UTC, whose sr1 falls at 2399-11-30 23:53:42.863 UT.
  - The day dated 1800-02-01 loses [W.start, 1800-02-01 00:00 UT) wherever W.start falls before that instant. W.start
    is its sunrise, or the local-mean midnight that starts it where it has none (Tokyo 2.22 h; Longyearbyen 1.04 h,
    with no sunrise). Greenwich, New Delhi and New York lose nothing.
  - The side of Greenwich decides neither end, nor the civil day's: the record's clock does. Where that clock runs a
    day ahead of local mean time (k = 1, panchanga §15.0.5), a place west of Greenwich loses the start of 1800-02-01
    (Utqiaġvik 2.88 h and Sitka 6.83 h, on their 1800 clocks, the Russian date) and nothing of 2399-11-30 (71° N
    178.5° W on Asia/Anadyr's clock).
  - The view shows such a day whole (the limb list, the day scroll and the strips are the record's, the lost part
    included), but the instant never stands in the lost part. The hands, line 1's instant and the scroll's now line
    never pass the range's end (2399-12-01 00:00 UT, exclusive) or come before its start (1800-02-01 00:00 UT). A date
    move lands on the last whole minute (2399-11-30 23:59 UT) or the first instant (`inRangeNearest`, below), and line
    1 then reads at most 23:59 UT. A drag of the Moon hand or a Play step can leave the instant anywhere before the
    end, read to the millisecond (to 2399-11-30 23:59:59.999 UT); line 1 truncates it to the minute, so it still reads
    23:59 UT. A move past either bound is refused as below, and leaves the instant where it was (a refused → from
    23:30 UT stays at 23:30 UT).
  - History. The first text here (wave 4) put the cost on the civil day by the side of Greenwich, which holds only in
    part. Wave 5's text listed W.end's three forms without saying which comes first (the local-mean midnight, wherever
    2399-11-30 has no sunrise), and it said the hands stop at the last whole minute, which only a date move lands on
    (IR-SU Request 23, S15 item; the freeze pass).
- A date in range can name an instant outside the range (at Los Angeles before sunrise, the same clock on the day
  dated 2399-11-30 is 05:00 PST of 2399-12-01, 13:00 UT). A date in range takes an instant in
  range (names.ts `inRangeNearest`): the same clock on that day where the bus takes it, else the range's nearest
  instant (1800-02-01 00:00 UT, or 2399-11-30 23:59 UT, the last whole minute), so a day step or a date entered in range
  is never refused. Where the nearest instant stands in for the same clock, the view says so once (R-G: a clamp is
  said; names.ts `heldWords`): `The same clock time lies past the supported range: the view moves to its last
  minute, 2399-11-30 15:59 PST` (before it: `… lies before …: the view moves to its first instant, …`). Review 1 of wave 4: Enter
  on 2399-11-30 at Los Angeles before sunrise was refused while the kit's words said that date was supported; review 2
  of wave 4: the move then took the clock from 05:00 to 15:59 PST and said nothing (unit: the same clock where it is
  in range, the nearest instant past either end, the words; e2e: the view moves to 2399-11-30 at 15:59 PST and says
  so once). A date outside the range is the field's problem: the field is marked (`bad`: a 2 px `--negative` border,
  which the 2 px focus ring, 1 px outside it, leaves whole; `aria-invalid`), and its problem stands in words under it
  (`.pv-date-msg`, the field's description: the range message, or `Write the date as YYYY-MM-DD.`), so the mark is
  never colour alone; Enter says the problem once and keeps the draft to correct, and a blur puts the view's date
  back. The words are laid over what stands under the field's row, so nothing moves. Their box spans the bar, 8 px
  past the text column each side, so they start on the column's text edge. Where the bar wraps (the companion at 1440
  and at 1280) they lie over the bar's Place row and cover it whole, from 4 px above its top to 4 px or more below
  its bottom (a second line of words takes them lower), one line of words on the row's middle, so no part of its
  label, field or links shows beside them; where the bar is one row they lie over the head. The marked field's 2 px
  focus ring ends 1 px above the words' box, which stands 4 px under the field (SCOPE C156, accepted as built;
  panchanga-74): moving the box below the ring would leave it 2 px of cover above the Place row, so the 4 px cover
  stands (measured at 1440: the field's foot at 202, the ring to 205, the box from 206, the Place row from 210).
  Review 2 of wave 4: the focus outline, drawn 1 px inside the field, covered all but 1 to 2 px of the border, and the
  range stood only in the field's title. Wave 5's verify: the words, 280 px wide from the date field's left, lay over
  the Place row, not the head as this text said, and ended 4.5 px short of the Place field's end at 1440, a sliver of
  the field showing beside them (e2e: at 1440 and 1280 the box holds the Place row and each of its parts). The dial's
  moves stop where the bus refuses: a key's move is not announced, Play stops, and a drag ends (e2e: → and Play from
  2399-11-30 23:59 UT, each said once by the kit; Play's first frame is given a time 5 s before the press, and line
  1's instant never moves back, §8). The move into a landed date's record takes an instant in range (names.ts
  `alignInto`): the same clock a day on or back where the record holds it and the bus takes it, else the record's
  sunrise (its window's start where it has none), or the range's first instant where that lies before it, said once
  on line 1's clock (R-G, `heldWords`). Wherever the day dated 1800-02-01 starts before 1800-02-01 00:00 UT, that
  instant lies inside it: at Tokyo the day starts at its sunrise, 1800-01-31 21:46 UT. So a date entered in range is
  never answered with the range message, and the view's limbs and the Orrery stay on one instant (T-EQ). Another place
  under a kept date (a pick, the reset, another home place) moves the instant the same way once that place's record of
  the date has come. Wave 3 set the
  date first and the instant after, so a refused instant left the view on the new date without it (IR-SU's request,
  wave 3). Detail-QA round 1 (SCOPE C146): at Tokyo, 1800-02-01 entered from 1801-01-08 07:10 local mean time put the
  same clock at 1800-02-02 07:10, after that day's sunrise; the day before lay before the range, and the record's
  sunrise went to the bus unclamped. The bus refused it, the head stood on 1 February while the dial and line 1 stood at
  2 February 07:10, T-EQ failed on every limb, and the kit said the range message (unit: the Tokyo 1800-02-01 record
  takes 1800-02-01 00:00 UT, 09:18 local mean time, with the words; e2e: that sequence keeps T-EQ, says the held clock
  once and never the range message). In the same round a place change never moved the instant: with the place put
  back from Tokyo to the chart's, the range's first instant stood before that place's sunrise, in the day dated
  1800-01-31, before the range, and the dial said `Day record: computing` for good (e2e: the place put back keeps the
  date, every readout line lands, and T-EQ holds).
- Near either end of the host's day record (within 2 h of its window's end or start; half a day while playing, half
  a second at Play's pace) the card asks the neighbouring day's record too (`dayRequest` at the window's end, or a
  second before its start, through the engine cache), and reads it once the instant leaves the host's record, until
  the host's own record for the new day lands (the host keeps the last day meanwhile, as it always has). The
  review-3 build read only the host's record, so Play and the keys blanked lines 1, 2 and 5 to `Day record:
  computing` and dropped the current cells and the elapsed wash at every sunrise they crossed (review 1 of the fix
  round). A move of more than the edge at once (⇧→ a day, a new-moon key, Today) still waits for its record.
- The view's date, picked place and follow state are kept per chart tab (sessionStorage `jyotish.ui.panchanga.v1.<tab>`,
  U5.md Persistence): they never cross tabs, and a new tab opens at today and now (R-Q). The first builds kept one key
  per window, so a new tab opened on another tab's date and moved its own instant there (review 2).
- A limb row hovered outlines its cell on the dial (`data-rv`); a dial cell hovered REVEALs its limb row (`.limb.rv`,
  the hover wash `--bg-hover`, as the prototype's REVEAL and the app's other linked hovers draw it) and its day-scroll
  segment (`.ds .seg-rv`: the hover wash `--bg-hover` and a 2 px `--accent-line` frame inside the segment's edge, its x
  from the scroll's own time axis, `dayScrollX`, the one formula `layoutDayScroll` uses; review 1 of wave 3: a local
  copy of it); ↑/↓
  marks the focused ring's rows (`.limb.fx`, a 2 px rule in `--accent-line`). The review-3 build drew the REVEAL in the
  prototype's selection look (the accent wash and a 2 px accent bar), which is the selection's (below), not a hover's,
  and outlined the segment in the full accent, stronger than the current segment's `--accent-line` frame (review 1 of
  the fix round). Review 2: the 1 px `--accent-line` outline that replaced it lay inside the current segment's own
  1 px `--accent-line` frame, so on the current segment, the cell a dial hover most often names, it showed nothing; the
  REVEAL now differs from the current frame by its weight and its wash (the e2e reads the fill, the width and the
  current frame's).
- Selection (ruling C70; INSTRUMENTS T1-01 Companion and linking, §1.8: hover is never selection, click / Enter
  selects). One cell of one ring may be selected (the host's state for the view, `OrrLink`; R-Q lists no selection
  among the per-tab view states, so a new mount of the view starts with none). On the dial a click on a cell of a ring
  selects it (a press on the Moon hand that drags it is no click), and a click inside the dial outside the five rings
  (the hub) clears it. Each ring's current cell is a hit target of its own (`data-hit="<ring>"`, its cell in `data-index`;
  its focus ring is the cell's sector grown 2 px on every side, so the 2 px ring stands 1 px clear outside the cell,
  apart from the selection frame inside its edges: on the cell's edge it overlapped the frame and read as it, so a
  focused cell whose selection Escape had cleared still read as selected (review 1 of wave 3); outside the Tab order, `tabindex="-1"`, so the dial stays the one Tab stop),
  named `<Ring> ring: <cell>, at the instant` and `; selected` after it when it is; a click on it focuses it, and Enter
  there selects its cell. The focus is one: where a ring focus is on, a target that takes the focus takes it to its
  ring (a click with none on leaves none, so a click draws no wash beside its selection frame); while a target holds
  the focus, ↑ / ↓ go on from its ring and move the focus to the next ring's target (the dial's where that ring has
  none) with the ring focus, so the cell said is the cell that holds the focus and the one Enter selects; Escape there
  gives the focus back to the dial with the ring focus cleared. Review 2 of wave 3: after a click on a cell, ↓ went on
  from outside the rings, to the sign ring, and said its cell while the focus stayed on the clicked target, whose cell
  Enter then selected, with the focus ring and the ring focus's wash on two rings. Keyed by its ring, a target holding
  the focus is the same element when the instant moves into the ring's next cell (Play, the keys); a target the render removes while it holds the focus (its ring with no
  current cell while a record computes) gives the focus to its ring's target, else to the dial. Review 1 of wave 3: the
  key of ring and index replaced the focused target at each new cell, and the focus fell to the page, so Space no
  longer paused Play. The targets stand in the drawn order, outer to inner (sign, nakṣatra, yoga, tithi, karaṇa: the
  ↑ / ↓ order), in both frames (review 1 of wave 3: sorted by their boxes' area, the tree met the rings in another
  order in each frame). On the dial's Tab stop Enter selects the focused ring's current cell (↑ / ↓); with no ring focused it says
  `No ring focused: ↑ or ↓ picks a ring, Enter selects its cell`. Escape clears the ring focus and the selection. The
  selected cell is framed 2 px in `--accent` inside its edges (`orr-pick`, `data-pick="<ring>:<index>"`; the yoga's
  on both its copies), apart from the current cell's 1 px `--accent` outline on its edge, the REVEAL's 1 px
  `--accent-line` frame 1 px inside and the ring focus's wash; its target, where it is a current cell, carries
  `data-selected`, and the target a hovered limb row REVEALs carries `data-linked`. The cell targets have pointer
  events (a click focuses the one under it, as a press does), and an inner target stands over the outer boxes its
  box meets; no box reaches the middle radius of another ring (each is inside its sector, or grown to 24 px about its
  middle, 17 px of half-diagonal, and the rings' middles stand 22 px or more apart), so each target's centre reaches it; a click selects the cell under the pointer by angle and radius,
  whichever box it lands in. A target's box is the largest box of its sector's bounding-box proportions inside the
  sector about its middle (layout.ts `sectorInBox`), grown to 24 px where smaller, so it covers its own cell and little
  of the rings round it. A target laid over its cell's label carries that label's pointer words (the kit's
  `titleHit`, IK.md §4, drawn as the target's `<title>`): the sign's (`<sign>`, `: the Sun’s sign (bold)` on the
  Sun's), the nakṣatra's (`<nakṣatra>`, with the janma words on a janma cell) and the tithi numeral's (`<tithi> ·
  tithi <n> of 30`), one function each with the labels' own titles (layout.ts `signTitle`, `nakTitle`, `tithiTitle`);
  the yoga and karaṇa cells hold no label, and their targets no words. Wave 3's targets drew none, and hid those titles
  from a pointer. A target's description (`aria-description`) says only what its pointer words add to its name, in the
  spoken list's words (model.ts `cellDescription`): `also the Sun’s sign` on the Sun's sign, the janma words on a
  janma nakṣatra, else nothing. Review 1 of wave 4: the `<title>`, read as the description, repeated the name in the
  label mode's names and said `(bold)`. The target's name says the same cell, and the readout names it. In the limb list each ring's row (tithi, nakṣatra, yoga, karaṇa) has its key as a toggle
  button (`button.limb-k`, the key's words and look on the key's line and baseline, its box 24 px high, in the Tab
  order), pressed (`aria-pressed`) while that row's element is the selected cell, titled `Select its cell on the dial
  (Enter)`; a click or Enter selects the row's element on the dial, again clears it, and Escape there clears it. The key
  carries `data-linked` while its row is REVEALed and `data-selected` while pressed, as the cell's target does. In the
  Year scope the keys are words again. The selected row (`.limb.sel`, `data-selected`) is in `--accent-wash` with a
  2 px `--accent` rule at its left edge (the app's selected row: the tables' and the frozen prototype's `.limb.sel`,
  :106), apart from the REVEAL's hover wash and the ring focus's 2 px `--accent-line` rule (review 1 of wave 3: the
  wave-3 build's `--accent-wash-2`, .045, read as the hover wash). The inspector names
  the selection (`Selected cell`, `orrery.sel`, before `Cells at the instant`): `Selected: <cell> (<ring> <n> of <N>):
  <its span>`, the tithi `the Moon’s elongation from the Sun in 48°00′–60°00′`, the karaṇa by PA4's name (its cell
  number alone while PA2 computes) and `the Moon’s elongation from the Sun in 6°00′–12°00′`, the rāśi, the nakṣatra and
  the yoga in their sidereal longitudes as `Cells at the instant` writes them; with none, `None: click a cell, or press
  Enter on a ring or a limb row`. A selection or its clearing is said (`Selected: <cell> (<ring> <n> of <N>)`,
  `Selection cleared`), whichever route made it: the card says a change of the host's selection that it did not make
  itself (a limb row's key clicked, Enter or Escape on it) in the same words, through the app's one live region
  (review 2 of wave 3: the companion's route was silent). In the Year scope a click selects nothing (its companion is the month table): Y to the Year
  clears the selection, and the section says `None: the Year scope selects no cell`.
  T-LINK's `linkBothWays` runs on the current tithi's target and the tithi row's key.
- The day scroll's now line already reads the view instant in the accent, so no `instant` prop was added to
  `DayScroll` (§6.7 named one).
- The companion says `now` only while the view follows now. At another instant the kāla grid's state reads `at the
  instant`, `before the instant` or `after the instant`, the muhūrta rows mark the window holding it `at the instant`,
  and the Choghaḍiyā header reads `at <HH:MM> <name> until …` (the first build said `now` beside a status bar whose Now
  was another day).

## 6. Keys, roles and words

One Tab stop, the dial (`role="img"`, `aria-roledescription="pañcāṅga dial"`, its name the reading at the instant). It
departs from INSTRUMENTS T1-01's `role="group"`: the Tab stop is the dial's hit target, an image named by its reading,
inside the drawing's SVG, which is a plain group named `Pañcāṅga Orrery` with no role description (the first builds set
`pañcāṅga dial` on both, and a reader said it twice; review 2).
← / → the instant an hour earlier or later; ⇧← / ⇧→ the same clock time on the civil day before or after, in the
place's zone (a clock change between moves the instant 23 or 25 h); `[` / `]` the previous or next new moon (PA2's;
at one already, or within a minute of it, the one before or after: PA2 is asked a minute past it and its new moon
read); ↑ / ↓ the ring out or in, in the drawn order sign, nakṣatra, yoga, tithi, karaṇa (↑ on the sign ring and ↓ on
the karaṇa ring keep the focus there and say the ring again; announced with the cell's
name in the selection's one pattern, `<name> (<ring> <n> of <N>)`: `Viṣṭi (Bhadrā) (karaṇa 8 of 60)` on the karaṇa
ring, `Makara (rāśi 10 of 12), the Moon’s` on the sign band; marked in the limb list; review 1 of wave 3: the karaṇa
read `Bālava, karaṇa 10 of 60` beside `Harṣaṇa (yoga 14 of 27)`); Space play or pause (a day a second; under reduced motion whole days
once a second, R18); N now; S the Sky or Sun frame; Y the Day or Year scope (§13.1); Enter selects the focused ring's
current cell, or the cell whose target has the focus (§5, ruling C70). The keys are the keymap's `Pañcāṅga Orrery`
group (ten rows, `orrery.hour` … `orrery.scope`, `orrery.select`, Enter, and `orrery.rest`, Escape; `[`, `]`, N, S and
Y gated as single keys; review 2 of the Year: this said seven rows, before `orrery.scope`; review 1 of the fix round:
Escape had no row, so the shortcuts sheet did not list it), listed in the shortcuts sheet after the Kāraka Ladder. The frame words name the sidereal sign at the top by its name in the label mode (`Meṣa at the top`, not
`Aries`, ruling 14). Tooltips name a setting by its Settings label (`Settings: Calendar ayanāṃśa`, `Fixed karaṇa order`,
`Near-sunrise boundary`), never its key. The Moon hand drags (within 6° of it, between r 28 and 166): the
instant follows by Newton's method on PA1's Moon. No autoplay.

Every key says what it did (T-A11Y; review 2: most were silent, the dial's new name alone, which a reader does not
re-read): ← / →, ⇧← / ⇧→ and the end of a Moon-hand drag announce the instant reached and the limbs that changed
(`moveWords`: `2026-12-13 18:39 IST: nakṣatra Śatabhiṣaj pāda 2`, or `no limb changed`), once the day record holding
it reads them; `[` / `]` prefix it with `Previous new moon, ` / `Next new moon, `; S announces the frame it turns to
(`Sun frame: the whole dial turned so the Sun stands at the top`, `Sky frame: …`, in words: the review-3 build said
`turned by −λ☉`, a formula a reader speaks as symbols; review 1 of the fix round); Space and a click on Play say `Playing: a day a second` or `Paused`. The Play button
is a toggle named `Play` in both states, its state `aria-pressed` and the pressed look (the first builds also renamed it
`Pause`, which a reader heard as `Pause, pressed`). Collapsing the card stops Play (the collapsed card has no button and
no dial to take Space; the first builds kept moving the tab instant). Escape, or the focus leaving the dial and its
cell targets, clears the ring focus and its limb rows' mark, and in the Year scope the month focus and its row's mark
(the window losing focus does not: the dial stays the active element); so neither focus is kept over a view switch,
which takes the focus away. Escape clears the selection too; the focus leaving does not (a selection stays until
another is made or Escape).
The review-3 build bound Escape in Day only, and nothing but a change of scope or record cleared the month focus
(review 1 of the fix round). In the Year scope a move by a key (←/→, ⇧←/⇧→, `[`/`]`) says the instant and the month
it reaches, once the year record holding the instant has answered (`yearMoveWords`): `<instant>: into Adhika Jyeṣṭha; adhika:
no saṃkrānti` across a month's start (the month's name, then its status words where it has a status), `<instant>:
still in <month>` within one. A move whose instant no year record holds yet waits for PA3; past the supported years it says the
instant alone. Review 2: the Year said the instant alone at every move (unit test on 2026's adhika and 1982's kṣaya
months). The dial's Tab stop points at the card's spoken list with `aria-details` (the list's id, the card's
`useSpokenListId`), never `aria-describedby`, as INSTRUMENTS T1-01 Accessibility gives it: the list stays in the
accessibility tree, a line at a time (IK.md §11), and no hidden copy of it stands in the card. Review 1 of wave 3: the
wave-3 build described the Tab stop by a hidden paragraph copying the list less the lines its name says, against the
plan; review 1 of the fix round: only the svg round it carried the list; review 2: the whole list as a description,
so a reader that Tabbed to the dial heard its name twice.
The frame control's `fieldset` is there for its `disabled` and is no group of its own (`role="none"`): the review-3
build put an unnamed group before the named radiogroup in the accessibility tree. ⇧← / ⇧→ with ⌘, Ctrl or ⌥ pass through to the
shell, as every instrument key does (kit/keys).

## 7. Unknown birth time (R-K, S15-A6)

No Lagna tick. The janma outlines are the `unknownTime.moonNakshatras` entries: plain for one; for two or more dashed,
with the Varies mark (W16: a dotted rule `VY_DROP` under the label's baseline, its top edge 1 px under the label's box,
DESCENT·10 + 1.5 = 3.92 px, clear of the IAST under-dots about 2 px under the baseline; review 1 of the fix round: at
3 px a dot of the rule met `Puṣ`'s under-dot and the label read `Pus`; `--text-3`, 1 px, dash 1 1.5;
`orr-vy`, `data-vy` the nakṣatra's index) under each candidate's ring label and under the legend's `janma`
(`data-vy="legend"`, its title the janma words). The ring labels' places leave room for the rule; the review-3 build
dashed the outlines with no Varies mark. The janma words say `over the birth day, A or B (unknown birth time: varies)`
only for two or more; one is named plain, as for a known time (R-U). No noon Moon hand or tick (the hands are the view
instant's, from PA1). The card registers the chart's noon scan (`noonScan`, IK.md §9) for `noNoonValues`. With the
chart's basis other than the calendar's, the janma outline keeps the chart's nakṣatra and the legend says `janma: chart
basis`; the Lagna tick stands at the chart's Lagna (its own basis: the renderer converts no longitude, D24), so the
legend says `Lagna: chart basis` and the tick's title `The chart’s Lagna on the chart’s basis (Lahiri), not the dial’s
calendar basis (Raman)` (`basisWords`); the calendar tag's title adds that the janma and the Lagna marks are on the
chart's basis. The first build said plain `Lagna`, its tick off the calendar-basis zodiac by the two ayanāṃśas'
difference (about 1.4° for the 1980 chart under Lahiri and Raman) with nothing to say so (review 2).

The chart's marks are one function of the chart (`chartMarks`, model.ts): under an unknown time no Lagna, the frame
Aries at the top and the janma cells the distinct `moonNakshatras` entries; with no chart none of them; else the
chart's Lagna, the display's orientation and the Moon's nakṣatra. Its unit test feeds an unknown-time chart that
carries a Lagna and renders the card's input from it, so the `no Lagna` half of S15-A6 is held to the rule itself
(review 2: the test's input defaulted the Lagna to none, so it held whatever the rule did).

Line 2 states the view instant's sky (elongation, Sun, Moon), never a chart value. The noon scan matches text, so when
an instant's sky value reads the same as a chart's noon value the scan reports it: run fix1-r1's state coverage, after
the perf scrubs had moved the instant days on, found `6°35′` (Mars's noon in-sign value of the unknown-time chart) in
line 2 and the spoken list. That finding is the instant's sky, not a stated noon value. The card names the texts it writes
for the view instant (the kit's `noonScanAt`, IK.md §9), and the noon scan it registers sets them aside whole: line 2
as the card holds it, its runs one after another (the card's text) and one space apart (each element's own text, as
the e2e reads the page), and as the spoken list and Copy say it (`line2Texts`); in the Year, line 2's Sun likewise
(`yearSunTexts`; none outside the series). A degree of the instant that prints as a noon value is then not found, and
the same value written anywhere else still is (the unit test's synthetic coincidence, run S15-w3-fix2-r2's `5°19′`).
No birth value is named.

## 8. Motion

Sky ⇄ Sun is a MORPH (`--dur-morph`) of the static and dynamic layers; the readout and the legend stand still. Its two
end frames (p = 0 and p = 1) are the two frames' cold scenes themselves, each the base laid out at λ☉ = 0 with the state
at the instant over it, as the mount draws them, mark for mark in the mount's paint order (ruling C24: the frame at
p = 1 and the commit one frame later raster alike). The frames between are `orrMorphFrame`'s. The frame control shows
the frame the MORPH goes to from its first frame (`morphTo`), so the control over the body, its selected segment's
shadow among it, is the same at p = 1 and after the commit; the first builds moved it at the commit only. A
frame keeps the state's focus and link (the focused ring's mark and a hovered cell's outline turn with the dial), so
the 100 % frame is the target's cold render, mark for mark and text for text (the review-3 build dropped both for the
MORPH, and they came back at the commit). A MORPH
frame hides both layers, so it draws the legend's key glyphs and line 5's glyphs itself, where they stand at rest (the
first build left them out for the whole MORPH, the 100 % frame included, and they came back at the commit). Under
reduced motion the change is one frame, and Play steps whole days once a second (R18).

Play steps each animation frame by the time since the frame before it, a day a second, and never back: the first
frame's time can precede the press (the browser stamps a frame before it runs the key's handler in it), so a step
from the press's clock to it is no step at all. Run S15-w5-r2 (the close-out): Play from the range's last minute,
2399-11-30 23:59 UT, first stepped back about 3 min, which the bus took, then stopped at the step it refused, the
instant left at 15:56 PST, not 15:59 (§5's e2e case, which run S15-w5-r1 passed: whether the first step goes back
depends on when the press falls in its frame). The case no longer depends on it (the freeze pass): each frame's time
reaches Play 5 s early, so its first frame always precedes the press, and line 1's instant, recorded at each change
while Play runs, must never leave 15:59 PST; without the clamp the first step would go back 5 days.

A MORPH reads the card's input, its state and the Sun's longitude as they are at each frame (`morphLive`, kept after
each commit), so a frame drawn after the instant moved (the view following now, a minute ticking during the tween)
is the scene the commit draws, not the one at the MORPH's start. Review 2: the ends were fixed at the start, and the
frame at p = 1 differed from the commit wherever the instant had moved meanwhile. The motion step fixes the view's
instant off now (⇧→ then ⇧←, line 1 reading `instant`) before it installs the page's paused clock, so no minute ticks
between a strip's last frame and its cold render (review 2: the cold render read 05:24 against the frame's 05:23).

## 9. Performance

≤ 700 nodes (the drawing at rest has about 420). PA1's window is the lunation ± one, clamped to the ephemeris range;
PA2 is asked per cycle window and prefetched. The names object, and with it the drawing, the checks and the month
table's rows, is kept while the place's country and its clock hold. It reads the view's place (its country, for the
zone's abbreviation), never a day record, so it names times on the place's clock from the first paint (review 2 of the
Year: it read the record's country, and until the record landed line 2 named `Asia/Kolkata`). The host passes the
place's clock as one object while it holds: the place's zone, or the birthplace mean time of the day record for this
place where that record holds one; a record of the last place, standing while this place's computes, reaches neither
the card nor the month table (R-R; review 2: a new zone object each render rebuilt the names, and with them the layout,
at every step). A step into the next civil day therefore builds none of them again. Each instant is named by the zone's own offset at that instant
(`zoneAbbr`, else `UTC±hh:mm` from the zone's offset then), never by the day record's: a year in London names its
summer new moons `BST` and its winter ones `GMT` (review 1 of the Year: every instant took the day record's offset).
T-PERF's cold mount is the kit's (`coldMount`: Collapse, the cache emptied, Expand), a new mount of the drawing; a
view switch away and back shows the view again from its `<Activity>`, which the kit's T-PERF names and leaves out
(every one of the 60 mounts a width in run S15-b2fix2-r1, which still switched views). T-PERF's MORPH is a round trip, two MORPHs both timed, and the step holds the frame after each run to the one it
began in: each run, and the next width's, measures the frame its figures are reported for (the green-up; before it, one
press a run flipped the frame, so a `Sun` figure was mostly the Sky frame's and the reverse).

## 10. Tradition (T-TRAD)

The limb list (tithi, nakṣatra, yoga, karaṇa, vāra with end times) stays the authoritative read beside the dial; the day
scroll and the calendar lines stay. The rule line is INSTRUMENTS T1-01's in glyphs the bundled faces draw: `Rule ·
Tithi E/12° · Karaṇa E/6° · Yoga (Sun + Moon)/13°20′ · whole parts · udaya rule · panchanga section 9.3`, its digits
in the display's numerals (the source, a citation, in Latin digits: C23), its short form `udaya rule` (the
prototype's), with the tags `[calendar: <calendarAyanamsa>]`, `[sunrise: <sunriseDefinition>]` and `[karaṇa order: <fixedOrder>]`. A tag's
short form is its value alone, its key in its title: `Lahiri` (the calendar basis), `Hindu geometric`, `disc,
refracted` or `limb, refracted` (the sunrise definition, the companion head's words for the setting shortened, W17),
and `Śakuni, Catuṣpada, Nāga` or `Sūrya Siddhānta` (the fixed karaṇas' order, Settings' words). The karaṇa-order tag is
the setting PA2 is asked under, read from the settings, so it stands from the first paint as the others do: the
line's tags are the landed line's while PA2 computes. The rung is the kit's ladder (`ruleLadder`, IK.md §11) in ruling
C72's order: the checks fold to a count, the tags shorten, the tags go to the title (one at a time from the last, then
all), the source goes to the title, the what shortens. Once the source is in the title the tags take the room it
leaves, in their words, then short, then moved one at a time, the long what still outranking them (IK's reading of
C72, confirmed by ruling C89). At the card's 486 px line the whole citation does not fit beside the checks, so at rest
the Day line reads `Rule · Tithi E/12° · … · udaya rule` beside `5 checks`, its source and its three tags in the what
box's title (the citation 98 px short; `Rule · <what>` 18 px to spare, too little for `Lahiri`), and the Year's `Rule ·
Amānta month: new moon to new moon · saṃkrāntis: adhika 0, kṣaya 2` beside the tag `Lahiri` and `6 checks`, its
source and other tags in the title (the citation 67 px short; `Rule · <what>` 56 px to spare without tags; run
S15-w3-fix2-r1). The Year's what names the saṃkrāntis once before both statuses, its digits in the display's
numerals: review 1 of wave 3 found `adhika: no saṃkrānti · kṣaya: two` left the second's noun to be guessed, and
review 2 found `adhika: 0 saṃkrāntis · kṣaya: 2` still did, and could be read as two kṣaya months. The e2e reads the
rung against the kit's ladder: it fails where the drawn words overrun, where the source is in the title while the
citation fits, or where the short what is drawn while the long one fits (`ruleRungProblem`). While a check is still to
run it stands pending under its final label (ruling C76, §4), so the line takes its landed rung from the first paint. The plan's form, `Tithi ⌊E/12°⌋ · Karaṇa
⌊E/6°⌋ · Yoga ⌊(λ☉ + λ☾)/13°20′⌋`, was drawn on that rung in run S15-w3-r1: its floor brackets, `λ`, `☉` and `☾` have
no bundled face, so they were set in a fallback face (the host step's bundled-fonts check failed on them), and its
digits stayed Latin under Devanagari numerals (the host step's numerals check failed on them). Earlier forms:
the first build's short `geometric` dropped `Hindu`, and its short `karaṇa order` named the variant without its value;
the fix rounds' keyed short forms (`sunrise: Hindu geometric`, and `karaṇa 59: Catuṣpada` named from PA2's record)
left too little room beside the checks for `udaya rule`, so the Day line set `Rule` alone at rest, and the karaṇa tag
arrived with PA2 and started the line's fit again, its tags moving 57 px left (review 2). The source
says `section`, never `§` (the prototype's `§9.3`): no `§` in user-facing text (plan-final W0-U1a; the harness's
developer-strings check), as the Sandhi Ladder's `astro-core section 1.4`.

## 11. Not built here, and requests

- The Year scope (PA3 spiral; IR-PA3, R8): built (§13).
- The inspector's instrument section: built (§3) once the kit's `registerInspectorSection` landed; the review-2 request
  of IK is closed. The polar step asserts the long form in `aside.inspector`.
- The prefetch (R-R) needs no `PrefetchContext.api` (the earlier request of IK is withdrawn): it asks through a lazy
  bridge (`loadApi`, as the Kakṣyā Field does), so a Pañcāṅga view never shown is prefetched too, at the place the view
  would compute with: the place the tab last used, else the home place, else the birthplace, on the chart's settings
  (the kit's rule, IK.md §13). The first builds asked nothing until the card had mounted once (review 2).
- `test/ui/keymap.test.ts` lists the `Pañcāṅga Orrery` group's chords, `enter` after `y` (`orrery.select`, ruling
  C70) as `keymap.ts` binds them: closed (review 2 of wave 3 found this request stale). The Bhāva River's line,
  whose expectation lacked the `=` that `keymap.ts` binds after `+`, is fixed by its owner (wave 4: the test holds).
- Closed: `ui/RuleLine.tsx` writes `N checks` and `N more` through the display's numerals (`toNumerals`, ruling C23).
  The rule line's fit ladder is ruling C72's (the citation outranks the tags and the checks: the checks fold to a
  count, the tags shorten, the tags move to the title, the source moves to the title, the what shortens), which IK
  built in `kit/rule.ts` (its reading of C72 confirmed by ruling C89); the Orrery follows it with its rule as T1-01
  gives it (§10). Closed: the rung kept while checks arrive after a cold switch is the kit's pending check state
  (ruling C76), which the Orrery adopts (§4).
- `ui/domAudit.ts` counts no text inside a scroller as clipped; a text whose box crosses the scroll viewport's edge at
  rest should be (the first build's cut line at 1280 × 800 audited clean). Requested of IK.
- `test/e2e/lib/instruments.mjs` `frameStrip` compares the cold render with a capture taken after the commit, not with
  the 100 % strip frame. Requested of IK, for the band a MORPH must not move (the readout and the legend): in run
  fix1-r1 the 100 % frames equal the cold renders there, while across the dial they differ in 15 240 and 35 917 pixels
  (up to 186 levels), the strip's 100 % capture standing before the commit frame. `orrery.motion.mjs` checks at 50 %
  that the key glyphs seen are those at rest meanwhile.
- Closed: `noNoonValues` could not tell a chart's noon value from the same text standing for the view instant's sky.
  IK built `noonScanAt` (IK.md §9), and the card names its texts of the view instant through it (§7).
- Closed: the inspector's lines, which carry the page's names and numerals, are set through the kit's `ScriptTxt`
  (`instruments/ui/ScriptTxt.tsx`), which tags Devanagari runs `sa-Deva` and IAST runs through `Txt` (§3). The earlier
  request that `components/ui.tsx` `Txt` tag `sa-Deva` is withdrawn: `ScriptTxt` is the kit's route for text in
  either script, and the Orrery's spoken list and Copy keep IAST.
- Closed: the kit's state coverage takes an instrument's own reading of a state before the chart's (`holds`, IK.md
  §16), and the Orrery passes `polarHolds` for `polar place`. The history: `stateHolds` read the `polar place` state
  from the active chart (`window.__verify.activeChart().polar`, the chart's `SUNRISE_POLAR` warning). The Orrery computes at the Pañcāṅga
  view's place, not the chart's (§1), so its setter puts the view at Tromsø in its polar night (now fixed at
  2026-12-20 12:00 CET) and the chart's read finds no polar warning: the state coverage's `polar place` fails in each
  of its three modes (Sky, Sun and Year, each with its roll-up: 6 failures in run S15-w3-fix2-r1), though the view
  stands at the polar place. Requested of IK: `stateCoverage` and `stateHolds` take an instrument's own read of a
  state (`holds: { [state]: () => Promise<{ ok: boolean, read: string }> }`) and use it before the chart's, and IK.md
  §16 to say that a view with its own place reads that place's polar state. The Orrery's read is ready:
  `polarHolds(ctx, 'Tromsø')` in `orrery.mjs` (the view's place field names Tromsø and the companion's landed record
  carries the engine's note that the sunrise at this place is not computed), which the setter now checks as its own
  line. The chart route (switching to a polar-born
  chart) is not taken: the Orrery does not read the chart's place.
- Ruled (C95): the vāra line is kept as built, its place still across weekdays and the slack in the place's
  separator, its dot centred (§1 (3)).
- Ruled (C89): IK's two readings of C72 are confirmed as built (IK.md §11): the tags move to the title one at a time,
  the last first, and once the source is in the title the tags are drawn again beside `Rule · <what>`, in their
  words, then short, then moved one at a time. The Orrery's Year line at rest stands on the second (§10), and its rung
  check reads the kit's rungs.
- `ui/CopyAsText.tsx` clears its `Copied` timer as an unmount effect's cleanup; a tab hidden in `<Activity>` runs that
  cleanup and keeps the state, so a copy followed within 1.2 s by the Settings route or another chart tab says `Copied`
  until the next press (run S15-day-rev2-r1: the button still `copied` a minute later, after T-DIR's Settings visits).
  Requested of the kit: the timer as an effect of the state (`useEffect` on `state`, set and cleared there), so a tab
  shown again arms it again.
- `ui/RuleLine.tsx` keys its check chips by `c.name`. Two checks of one name leave a stale chip in the line after a
  re-render (S15 Year r1: the Year's months check and PA2's flags check were both named `flags`, and the Year's chip
  stayed in Day). The Orrery now names them apart (§13.6). Requested of the kit: key the chips by name and index, or
  assert that the names are unique.
- `model/time.ts` `zoneAbbr` builds its `Intl.DateTimeFormat` objects on each call (0.08 ms a call in node). The
  Orrery caches its results per names object (`names.ts`). Requested of its owner: keep the formatters per zone.
- `kit/scene.ts` `FramePoint.t` is documented as F5's only. The Year's adhika strokes carry it on the `dial` frame
  too, for the spiral's own check (§13.2); the kit's audit reads it on F5 only, so nothing else changes. Requested of
  IK: the doc comment to say a frame other than F5 may carry `t` for an instrument's own check.
- `views/Dashas.tsx` (the view's height) reads `.workspace` by `closest` once in a layout effect, as the Panchanga view
  did (§1): when the tab is shown again that effect runs before AppShell's `TabPane` puts the pane back in the
  document, finds no workspace and observes nothing. Requested of its owner: the fix §1 describes.
- The Year in the Sun frame: ruling C38 (the Year is drawn in the Sky frame only; the frame control stays in place,
  disabled, with its title `The Year scope is drawn in the sky frame`), as built (§13.1). INSTRUMENTS T1-01 Tests
  follow since the lead's amendment of 2026-12-15 (the gate loads the Year scope drawn in the Sky frame only, its
  Sky · Sun control disabled); they read `The Year scope (Sky and Sun)` before it.
- The Day's Sky ⇄ Sun MORPH against the kit's `frameStrip` (ruling C24: the frame at p = 1 and the commit raster
  alike; C25: zero tolerance, with diagnostics): fixed in the green-up, both causes found. (1) The band, 2253 of the
  2264 pixels in a 7 CSS px band at the top of the capture under the `Sky · Sun` control: the control's selected
  segment's shadow (`label.on`, `--e2`) reaches into `.inst-b`, and the control changed segment at the commit only, so
  the frame at p = 1 had the old segment's shadow and the cold render the new one's. The control now shows the
  frame the MORPH goes to from its first frame (`morphTo`, §8). (2) The 11 pixels on the circles: the tween's ends
  were `orrMorphFrame`'s frame at p = 0 and 1, whose marks differ from the mount's in paint order and in the state's
  marks; the ends are now the two frames' cold scenes themselves, mark for mark in the mount's order (§8). Run
  S15-green-r3: morph-sun and morph-sky each hold the frame at p = 1 and the last frame pixel-equal to the cold
  render, and the captures settle. The diagnosis written here before (the Sun's dot, the gaṇḍānta dots, the Moon's
  glyph) was wrong (review 3).
- The Day's reduced-motion Sky change (`orrery.motion.mjs` `reduced-sky`) failed once, in review 3's run: 652 pixels
  up to 15 levels apart, scattered over the card with an identical DOM, which fits an antialias or subpixel switch.
  It held in S15-year-b2fix-r1, r4 and r5 and in S15-green-r3. Its cause is not found: it has not recurred since the
  kit's `frameStrip` began writing the captures and C25's facts (the subpixel origin, the device pixel ratio, the
  composited layers seen while the strip ran) with any miss. Under C25 it stays a defect, never retried away; the
  next miss names its band, and the cause is then to be fixed.
- The cold view switch's `moves nothing` (R-R; IK.md §16: no `layout-shift` entry as the pending series land), ruled
  by C62: no exception for the companion, whose boxes are sized independent of the day's values, a new day record
  changing text only (§1). The history of the shifts: the month table's pending box (fix round 1: as high as a kṣaya
  year's table from its first paint, §13.5) and its pending line's 5 px collapsed margin (review 2's fix round); the
  rule line's tags (the settings' values from the first paint, §10); then, in run S15-b2fix2-r5, (a) the Day's limb
  list, its value column 383 px wide, then 357, as a record with a `+1d` end landed; (b) the Year's head, 18 px taller
  as a day with the `.hday` note landed, and its vāra name 84 px wide, then 92, moving the place and the sunrise 8 px;
  (c) the rule line's checks chip, 135 px with one check named in full at the first paint, then `5 checks`, 57 px
  (the Day), and the Year's as PA3's checks arrive. (a) and (b) are fixed by C62's boxes (§1). (c): a check
  that has not run cannot stand as holding; it stands pending under its final label from the first paint (ruling C76,
  §4), so the chip keeps its width as the checks land. How the
  switch is made cold (ruling C59): run S15-w3-r1 found every run warm, because the step left for the Overview and
  came back, and the view an `<Activity>` keeps was shown again with its last day standing (U5). Its shifts were that
  day's record replaced by the new one. The step now opens the chart's tab afresh before each run (the kit's
  `freshTab`) and presets the scope there (`window.__verify.prepare`, `segment`), so each press mounts the view.
  Cold, in run S15-w3-r2, the companion moves nothing (C62's boxes hold), and two shifts are left in every run: (d)
  the place row's `Set as home`, 11 px left, in both scopes at both widths. The view is first painted no taller than
  the workspace, and the day landing makes it taller, so the workspace's classic scroll bar (11 px) appears and
  narrows the view, moving the row's right-aligned link. It was first requested of the shell's owner
  (`scrollbar-gutter: stable` on `.workspace`); review 1 of wave 3 named it the lane's own (C62: no exception for the
  companion, whose body painted nothing until the record landed), and the companion now holds a pending box from the
  first paint (§1 (4)). (e) The Day rule line's checks chip, 141 px, then `5 checks` at 63 px: (c) above, fixed in wave 4.
- The host step (`test/e2e/steps/panchanga.mjs`, T-TRAD), ruled by C71 on C10/C11's terms: the Horā is named in the
  full-width strip, the vāra line takes rung 1 at the companion's width, and the Place row is re-anchored (the row left
  edges add the Place label, on its own row in the companion, and hold the foot to the strips' column, `.pv-wide`).
  Every value, count, name and order check of the host step is as shipped; the Abhijit check is the shipped one (the
  name to the right of its outline) with the page's clock fixed at 09:00 IST on 2026-11-21 for that loop, hours
  before Abhijit (the shipped layout, `layoutDayScroll` QA2 #11, sets the name left where the now line would pass
  within 3 px, which a run in the hour or two after Abhijit met). The clock is also fixed at 12:00 IST on the dates
  whose limbs a check names (2026-11-21 for the chips, 1983-01-29 for the kṣaya month), and the foot's calendar-basis
  check waits up to 5 s for the setting to reach the view; neither changes a check's condition. The kṣaya-month check
  is an addition (§13.5).
- Selection (INSTRUMENTS T1-01 Companion and linking: `select → the limb row is selected`; §1.8: click / Enter
  selects): built per ruling C70 (§5, Selection). T-LINK runs the kit's `linkBothWays` on the current tithi's cell and
  the tithi row's key.
- Closed: IK built `HitTarget.title` (`titleHit`, IK.md §4), drawn as the target's `<title>` child, and each cell
  target over a label carries that label's title (§5).
- Closed: `switchRun`'s `crossed` (`test/e2e/lib/instruments.mjs`) read a clock that had not moved as a minute turned
  whenever it stood within `MINUTE_SLACK_MS` (2 s) after a minute's start, so a step that froze now on a whole minute
  had every run made again (review 1 of wave 4: 178 runs). IK now counts a turn only where the clock moved
  (`clock1 > clock0`), so the step's `coldNow` no longer sets its frozen clock 30 s past the minute (review 2 of wave
  4): each run's now is `YEAR.at` whole years on, a whole minute.
- Closed: the per mode × state check is worded from what ran (`held to T-EQ (n checks)`, or `no T-EQ (none given)`);
  it said `held to T-EQ` where T-EQ never ran (review 1 of wave 4).
- Closed: `window.__verify.activeChart` (kit/audit.ts `ChartFacts`) carries the chart's `jdUt` and its place's `lat`
  and `lon`, so `stateHolds('second chart')` reads them (run S15-w4-b2rev0-r2: `the active tab's chart at JD
  2451545.00000411 UT, 28.6139, 77.209`); before, it gave only `unknownTime` and `polar`, and the check failed in
  every lane's state coverage.
- Closed by U3 (2026-12-15, U3.md, Nothing focused; `components/planetFacts.ts` `NO_FOCUS_OWN.panchanga`): with an
  Orrery cell selected (ruling C70) the inspector's hint said `Nothing in this view takes the focus` beside the
  `Selected cell` section naming the cell (run S15-w4-b2rev1-r2, shot 136). It now reads `Select a cell on the dial or
  a row of the limb list: Selected cell names it.`, then the time bar's arrows as a sentence of its own; the head's
  `Focus` stays the chart's focus object, which no Orrery cell is, so it reads `Focus None` above the section (U3's
  answer to the request that the head name the cell). Run S15-w5-r1, shot 136: tithi 7 selected, the limb list's
  Tithi row marked, the head `Focus None`, the new hint, the `Selected cell` section naming the cell. The state
  coverage's inspector focus for the noon scan is still the Moon, selected in the Overview's Grahas table on the same
  tab, with the current tithi's cell selected too in the Day, so the scan reads the Moon's rows and the Orrery's three
  sections, the `Selected cell` section holding a cell.
- `shell/AppShell.tsx` (the boot, :199-229) opens the last chart, else the sample, in a tab it shows once computed,
  even after Home was pressed since the boot began: the host step's Home capture pressed Home before the sample's tab
  opened and lost the view to it (run S15-w4-fix1-r1; the step now presses Home after the boot's tab is open).
  Requested of the shell's owner: the boot's tab opened underneath a view the user chose meanwhile, as it already
  is under an intake (`since`).

## 12. Evidence

Copied from the run logs (the scratch folders are not durable). Fix round 1 on 2026-12-12: the targeted e2e
`E2E_STEPS=panchanga,instruments/orrery,instruments/orrery.motion` (runs fix1-r1, r2 and r3, r3 the final build:
1037 checks) and the motion step alone (fix1-m1: 200 checks, 0 failures), the machine's load average 25–45 throughout
with several agents' runs at once; the E2E Chennai 1980 chart, Chennai the Pañcāṅga place unless named. r3's failures:
the rule line's Latin `5 checks` under Devanagari numerals (`ui/RuleLine.tsx`, §11); scrub-frame p95s of 8.3–10.1 ms
over the 8 ms budget (below); the four motion strips' last-frame pixels (below).

- Placement (T-TRAD): at 1440 × 900 the card at x 10, 520 × 644, the companion at x 538, 561 px wide; the drawing
  488 × 568; overflow 0. At 1280 × 900 the card the same, the companion 401 px; overflow 0. At 1280 × 800 the card
  body ends below line 1, between two lines (`orrFold`), no line cut through; but that build did not scroll the body,
  so lines 2 to 5 were out of reach (review 2; fixed in the review-2 round below). The companion's rows: the Place label on the Day
  label's x (the panchanga step's row check now includes it); at 1280 the date head on one line with the zone line
  under it; the day scroll's lanes Day, Tithi, Nakṣatra, Yoga, Karaṇa, Horā, Avoid, Favour (§1).
- The readout at 2026-12-12 17:39 IST (both widths): `2026-12-12 17:39 IST · now · today’s sunrise 06:25` /
  `Elongation 37°35′ · Sun Vṛścika 26°14′ · Moon Makara 3°49′` / `no sunrise (kṣaya): Kṛ 1, yoga Śiva, Indra · two
  sunrises (vṛddhi): Śra` / (line 4 empty) / `yoga Dhruva · karaṇa Vaṇija`; the rule line `Rule`, `calendar: Lahiri`,
  `sunrise: geometric`, `karaṇa 59: Catuṣpada`, `5 checks ✓`.
- The registry (T-AUDIT): 102 texts, 259 strokes, 0 overlaps, 0 clipped, 0 crossings, 0 small; 12 signs, 27
  nakṣatras, 54 yoga cells, 108 pādas, 30 tithis, 60 karaṇas, 4 fixed karaṇas, 3 gaṇḍānta, 1 janma, 1 Lagna, 2 hands,
  `labelsLeft` 0; 418 nodes (≤ 700).
- The fixtures, each at a frozen now (the page's `Date.now` fixed at the instant). S15-A2 / S15-A5, Howrah at 2026-12-07
  10:48 IST, at 1440 and 1280 in Sky and Sun, every line the engine's in its longest form: `2026-12-07 10:48 IST · now ·
  today’s sunrise 06:07` / `Elongation 339°55′ · Sun Vṛścika 20°52′ · Moon Vṛścika 0°47′` / `no sunrise (kṣaya): yoga
  Śiva, Indra · two sunrises (vṛddhi): Amāvāsyā, Uttarāṣāḍhā` / `sunrise near an end: 2026-12-13 (nakṣatra)` / `yoga
  Sukarmā · karaṇa Viṣṭi (Bhadrā)`; line 3's flags `kshaya:yoga:19 kshaya:yoga:25 vriddhi:nakshatra:20
  vriddhi:tithi:29`, PA2's still to come; the line places and the legend's equal those at 2026-12-20 (line 4 empty).
  `]` from it lands on 2026-12-09 06:21 IST (the new moon of 00:51:51 UTC), tithi index 0, flags `kshaya:tithi:15
  kshaya:yoga:19 kshaya:yoga:25 vriddhi:nakshatra:20`; `[` from there on 2026-11-09 12:32 IST, tithi index 0, flags
  `kshaya:nakshatra:26 kshaya:tithi:11 kshaya:tithi:19 kshaya:yoga:14 kshaya:yoga:21 vriddhi:nakshatra:23
  vriddhi:tithi:29 vriddhi:tithi:7 vriddhi:yoga:8`. S15-A1 polar, Tromsø at 2026-11-12 13:00 CET, at both widths in
  both frames: `2026-11-12 13:00 CET · now · today’s sunrise 09:26` / `Elongation 35°41′ · Sun Tulā 25°52′ · Moon
  Dhanus 1°34′` / `tithi, yoga: not classified (no sunrise) · nakṣatra: no kṣaya or vṛddhi` / (line 4 empty) / `yoga
  Sukarmā · karaṇa Gara`, no flag, the card not withheld; the spoken list and Copy as text `tithi, yoga: not
  classified (a day of the cycle has no sunrise)` only. The expected lines were computed from the engine at those
  instants (`orrNames` over `dayPanchanga`, `sunMoonSeries`, `panchangaCycle`) before the run; the drawn ones equal
  them.
- Keys: → from 17:39 to 18:39, the day scroll's now line 17:39 → 18:39 with line 1; Space plays (`aria-pressed`
  false → true; 1.2 s moved the instant to 2026-12-13 23:40) and pauses (0.8 s later the same instant); ⇧→ the same
  clock time on 2026-12-13; ↓ the sign ring, then the nakṣatra ring with its rows marked; the date field 2026-12-20
  keeps the clock hour; a Moon-hand drag to 2026-12-22 03:35 IST sets the field 2026-12-21; N returns to now.
- S15-A6 (unknown time): the janma outlines `unknownTime.moonNakshatras` 7, 8, both dashed; the card registers its noon
  scan (106 values). In r1's state coverage the scan found line 2's `6°35′`, the view instant's sky after the perf
  scrubs, equal to the chart's noon Mars in-sign value (§7, §11).
- S15-A4 T-PERF (p95, the median of 3 runs; first paint ≤ 50 ms, a frame ≤ 8 ms), r1: Sky 1440 37.8 / scrub 7.3 /
  MORPH 6.2 ms (load 33.5); Sky 1280 30.9 / 7.9 / 3.4 (32.7); Sun 1440 43.0 / 7.3 / 3.1 (38.8); Sun 1280 30.1 / 7.3 /
  4.2 (37.5); under state coverage first paint 17.4–43.0, scrub 5.8–7.9, MORPH 3.1–6.5 ms, all in budget (load 34–44).
  r2: Sky 1440 36.2 / 6.5 / 5.3 (36.2); Sky 1280 29.2 / 6.8 / 3.0 (38.9); Sun 1440 40.4 / 6.5 / 3.3 (40.0); Sun 1280
  32.5 / 6.9 / 3.4 (37.2); state coverage 15.7–41.1 / 3.8–7.8 / 3.0–6.3, all in budget. r3 (the same drawing; one tag's
  words changed): Sky 1440 42.4 / 8.3 / 6.5 (33.9); Sky 1280 39.3 / 9.4 / 6.4 (30.2); Sun 1440 46.7 / 8.6 / 6.7 (31.8);
  Sun 1280 35.9 / 9.3 / 5.4 (31.6); state coverage 16.8–46.9 / 6.1–10.1 / 3.3–7.2, the scrub over budget in 13 of 20
  readings. The budgets are unchanged; a quiet machine's figures are owed.
- Motion: at 50 % of each MORPH the key glyphs seen are those at rest (8 of 8; r2, r3, m1; r1's full run found the
  same count at other places once, not again since, the check now naming the glyphs that differ); each strip's last
  frame's DOM is the cold render's. R18: Play under reduced motion steps 2026-12-12 19:36 → 12-13 19:36 → 12-14 19:36
  IST (r3; the step now waits for the readout to land, line 1 being pending until the day record for the instant
  lands). The last frames' pixels equal the cold renders' in m1, but in r1, r2 and r3 the four strips differ by 1 level
  in 39–104 pixels (text and small marks: `text.inst-nak`, `text.inst-sgn`, `circle.orr-gd`; in r2 the captures did not
  settle, alternating between two such rasters); the cause is not found (not the fixtures' frozen clock: r3 freezes
  `Date.now` instead and still shows it). A run of the orrery steps and the motion step without the panchanga step
  (fix1-x1) could not build: `river/model.ts` did not export `FORCED_REF` at the time (another lane's edit).
- Unit tests (`test/ui/instruments/orrery.test.ts`): 26 passed, among them the minute before the 2027-02 new moon asked
  again at the instant, `]` twelve times at Delhi, the 2 × 36 instant sweep (Delhi, London, 2025–2027), `udayaCheck`
  and `dayFlagsCheck` failing closed, the MORPH's glyphs, the fold and the civil-day step. The fast check (lint, the unit
  tests, 130 related tests) passed; the project typecheck failed only in `instruments/strata/layout.ts`,
  `test/ui/instruments/strata.test.ts` and `test/ui/instruments/kakshya.test.ts` (other lanes' files).

### Review-2 fix round (2026-12-12)

Each problem was reproduced before it was fixed (the reviewer's probes, read again); each new unit test checks what the
build before the fix did otherwise (its words, its legend rows, its paint order, its classes).

- Line 1 at a record without its sunrise (engine values, `vedicDayPanchanga` at the instant, the view's Today source):
  Tromsø (69.6496 N, 18.957 E) 2027-01-19 09:00 CET, the record of 2027-01-19, no sunrise, `SUNRISE_POLAR`
  `dateSunrise` 11:44 CET, window 2027-01-18 23:44 → 2027-01-19 23:44: line 1 `2027-01-19 09:00 CET · instant ·
  sunrise 11:44 starts this date’s Vedic day` (the first build: `… · No sunrise at this place on this date`); the day
  holding the instant ends at 11:44 (`dayTenure`), so from 11:45 the record no longer stands. Vorkuta (67.49741 N,
  64.06103 E) 2020-07-07 22:30 MSK, the record of 2020-07-07, `clockSunrise` 23:03 `startsNextDay`: `No sunrise at this
  place for this date · 23:03 starts the next date’s Vedic day`; at 23:00 MSK, the record of 2020-07-08
  (`dateSunrise` 23:03 on the 7th's clock): `sunrise 23:03 starts the Vedic day of 2020-07-08`. Chennai 2026-12-22
  05:45 IST, the Vedic day of 2026-12-21: `sunrise 2026-12-21 06:29` (the first build: `today’s sunrise 06:29`);
  09:00 IST: `today’s sunrise 06:30`.
- Line 3's horizons: Chennai 2026-12-08 12:00 IST under `hinduGeometric`, the three cycle ends differ, and each key
  word's title and the spoken list name them (`tithi cycle to …, nakṣatra cycle to …, yoga cycle to …`).
- T-STATE's polar case: a search of every gazetteer row at |lat| ≥ 65.5° (42 rows), 2025-01-01 to 2030-12-31, one
  `panchangaCycle` per distinct set of the three cycles (241 a row), for an instant where some cycle has no udaya
  classification and a sunrise of a classified cycle still to come lies within 60 s of an element's end: 31 such sets
  at 22 places (the first search, four places at 11:00 UTC each day from 2026-09 to 2027-04, found none). The e2e
  takes Murmansk at 2028-02-02 12:00 MSK: the yoga cycle (2028-01-12 15:25 → 02-07 08:04 MSK) unclassified, the tithi
  and nakṣatra cycles flagging `kshaya:nakshatra:3 kshaya:tithi:17 vriddhi:nakshatra:2 vriddhi:nakshatra:25
  vriddhi:tithi:28`, the sunrise of 2028-02-27 near a nakṣatra end; line 2 `Elongation 73°32′ · Sun Makara 18°46′ ·
  Moon Meṣa 2°19′`, line 5 `yoga Sādhya · karaṇa Gara`. Others found: Vorkuta 2025-11-15 (yoga; near a nakṣatra end
  2025-11-20), Talnakh 2030-11-08 (tithi, nakṣatra; yoga 2030-11-11), Zapolyarnyy 2026-01-18 (nakṣatra, yoga; tithi
  2026-02-12), Alta 2027-07-25 (tithi, yoga; nakṣatra 2027-08-07).
- Geometry: the 568 px body (900 px window) keeps both legend rows at k 0.928; 560 px keeps one at k ≥ 0.92; 440 px
  scrolls at k 0.92 with none. In the base, the state (Sky and Sun) and a MORPH frame, every ring circle follows the
  opaque fills it borders. The sign labels carry `data-circle="dial"`; the 90 bezel cells carry `orr-pk-s` (Śukla) or
  `orr-pk-k` (Kṛṣṇa), and so do the legend's and line 5's swatches.
- Unit tests (`test/ui/instruments/orrery.test.ts`): 34 passed (8 new). The fast check after the e2e's two fixes
  (the project typecheck, lint, the unit tests and the related tests) passed.
- e2e run S15-day-rev2-r1 (`panchanga,instruments/orrery,instruments/orrery.motion`; 1042 checks): every ring circle
  painted and seen against both fills beside it at 88–100 % of 360 angles (r 215.3, 187.5, 154, 150.3, 135.5, 131.8,
  104.9, 90.9), at 1440 and 1280, light and dark; both legend rows at 900 px windows (card 520 × 644, drawing
  488 × 568); T-DIR in both frames, the five cases each (North and East auto anticlockwise, South auto clockwise, the
  setting overriding either way), 12 sign pairs read; T-STATE at Murmansk 2028-02-02 12:00 (1440 and 1280, Sky and
  Sun): each line the engine's, line 3 `yoga: not classified (no sunrise) · kṣaya: Kṛ 3, Roh · vṛddhi: Kṛ 14, Kṛt,
  UBhā`, line 4 `sunrise near an end: 2028-02-27 (nakṣatra)`, nothing clipped, the spoken list `Kṣaya and vṛddhi named
  up to each cycle’s end: tithi cycle to 2028-02-25 13:37 UTC+03:00, nakṣatra cycle to 2028-02-29 13:28 UTC+03:00`;
  S15-A1, A2, A5, the keys, the unknown time and the motion steps passed. It found two faults of this round, fixed
  after it: the T-AUDIT step pressed Copy as text just before T-DIR's Settings visits, which left the button saying
  `Copied` (the kit's, §11; the step now copies after T-DIR, from the button at rest); and the card stopped following
  the window once the tab had been hidden (§1): at 1280 × 800 and 1366 × 768 the body stayed 568 px, nothing to
  scroll, the time bar over lines 4 and 5. Not the Orrery's: the intake preview's overflow at 1280 × 900, the rule
  line's Latin `5 checks` under Devanagari numerals (§11), and the scrub-frame p95s 8.7 and 9.3 ms at load 33 (budget
  8; noisy, not changed).
- e2e run S15-day-rev2-r2 after those fixes (`panchanga,instruments/orrery`; 1085 checks): after the Settings route and
  back the card follows the window (1280 × 800: card 539, workspace 564, body 463; 1366 × 768: card 512, workspace
  532, body 436); there the drawing (534) scrolls, at rest the fold cuts no readout text, scrolled to the end (71 and
  98 px) every line is in view and none cut; Copy as text at rest before each press, and the spoken list copied line
  for line (10 lines; the polar 8); T-DIR, T-STATE (Murmansk) and the rest as in r1; T-PERF in budget (scrub p95 6.3 to
  7.0 ms, MORPH 3.3 to 4.0 ms, first paint 37.3 to 49.3 ms, 425 to 438 nodes, load 26 to 41). Its failures are not the
  Orrery's: the intake preview's overflow at 1280 × 900, the rule line's `5 checks` (§11), and two engine starts over
  20 s in the main log at load about 40 (no check failed with them).

### Review-3 fix round (2026-12-12)

Each problem was reproduced before it was fixed (the reviewer's probes, read again); each new unit test checks what the
build before the fix did otherwise.

- `[` / `]` (§3): `]` twelve times from 2026-12-12 at Delhi and fourteen times from 2026-11-20 at Howrah, and `[` three
  times from Howrah 2026-12-07 10:48 IST: at every landing the day record holding it reads tithi 1 and karaṇa 1, line 2
  `Elongation 0°00′`, the dial's name `Śukla Pratipadā`, and line 3 the engine's flags; each landing is 0 to 1 s after
  PA2's new moon. The landing moved past PA2's new moon at 4 of the 12 Delhi landings and 10 of the 14 Howrah ones,
  where PA2 asked at its new moon or the day record holding it still read the lunation before (the review-3 build stood
  on PA2's new moon there). Under the unit measure (0.6 em) line 3 fits no form at 486 px at Howrah's new moon of
  2026-11-09 (nine flags to come) and fails closed; in the app's faces it fits (the e2e's `[` names those nine flags
  there, fix round 1 above).
- The Moon hand: over every 1° of elongation at 12 Sun longitudes (4 320 instants a view), the hand is one piece
  outside the Moon glyph at every instant; a numeral it meets stands on a chip; it passes behind a chip at 22.8 % of
  instants (Sky) and 25.0 % (Sun), always the current numeral, within 3.6° of the cell's middle; every other numeral
  clears it by `STROKE_CLEAR` from its ink; the audit is clean at every tenth instant. The review's instant (Sky, the
  Sun at 236.45°, E 39.95°): the hand whole and clear of `4`'s ink.
- The MORPH unit test compares the 100 % frame with the cold Sun render mark for mark and text for text (every mark's
  geometry, sector angles mod 360, numbers to 0.001; every text but the chrome), with a focused ring and a hovered cell:
  one `orr-sel` and one `orr-rv` in both.
- Unit tests (`test/ui/instruments/orrery.test.ts`): 39 passed (5 new; the `]` test and the language-tag test
  rewritten). The fast check on every changed file (the project typecheck, lint, the unit tests, the related tests)
  passed.
- e2e run S15-day-rev3-r1 (`panchanga,instruments/orrery,instruments/orrery.motion`; 1104 checks, 16 failures, load 3.5
  to 6.6): the Varies mark under candidates 7 and 8 and the legend's `janma`; `]` from the near-boundary fixture lands
  on 2026-12-09 06:21 IST with the limb list, line 2 and the dial's name at tithi 1 and karaṇa 1; the polar inspector
  section states `tithi, yoga: not classified (a day of the cycle has no sunrise)` and each of its lines is the spoken
  list's; at 1280 × 800 and 1366 × 768 the scrolling dial stands on the card's axis (0 px off, the gutter 22 px); T-IDLE
  held (0 mutations, 0 frames, the two captures byte-identical); the cold view switch p95 55.4 ms (1440, cold), 46.9 ms
  (1440, busy host B), 55.0 and 51.2 ms at 1280 (≤ 150); the MORPH strips' last frames equal the cold renders in DOM and
  pixels; the audit clean at 1440, 1280, 1280 × 720, 1280 × 800, 1366 × 768 and 1440 × 800. Its failures: `[` read
  before it had moved the dial (the step read the dial while the two askings of the landing were in flight: the dial at
  the `]` landing and the limb list mid-change, tithi 29 and karaṇa 59; the step now waits for line 1); first paint at
  1440 over its 50 ms budget in six of eight readings away from the polar place (50.6 to 60.1 ms, the others 48.9 and
  49.5 ms; at 1280 44.0 to 48.4 ms, and 53.5 ms once; at the polar place 18.0 to 24.1 ms), about 6 ms above runs rev0-r3
  and rev2-r3 at a like load (1440: 43.7 to 50.6 ms at load 5.4 to 7.4); and, not the Orrery's, the intake preview's
  overflow at 1280 × 900 and the rule line's `5 checks` (§11). The scrub (6.6 to 7.0 ms) and MORPH (3.1 to 3.4 ms) p95s
  are in budget. The budgets are unchanged.
- e2e run S15-day-rev3-r2 after those fixes (the same steps; 1111 checks, 9 failures, load 3.9 to 10.8): `[` from the
  `]` landing lands on 2026-11-09 12:32 IST, the limb list, line 2 and the dial's name at tithi 1 and karaṇa 1 and line
  3 its nine flags; the Varies marks, the inspector section, the dial's axis, T-IDLE and the MORPH strips as in r1; the
  cold view switch p95 52.7 and 45.2 ms at 1440, 53.0 and 47.3 ms at 1280. Its failures: first paint at 1440 in four of
  eight readings away from the polar place (50.5 to 56.2 ms; the others 46.7 to 49.7 ms; at 1280 42.1 to 46.7 ms, in
  budget; at the polar place 19.1 to 21.1 ms), and the three not the Orrery's (r1). First paint stands about 6 ms above
  run rev2-r3's at a like load; its cause is not found. The layout is not it: in node the base scene takes 0.1 to 2.7 ms
  and the state 0.8 ms at every janma cell and at 0.5, 0.55 and 0.6 em. Keeping only the drawing's width and whether the
  body scrolls in the card's state (so a later change of the body's height renders the card again only where it changes
  either) left the figures as they were (r2 against r1). The budget is unchanged.
- The green-up (S15, 2026-12-13): the targeted e2e `E2E_STEPS=panchanga,instruments/orrery,instruments/orrery.motion`.
  Run S15-green-r3 (1488 checks, 13 failures, load 6.8 to 12.4) and r4 after its fixes (1484 checks, 17 failures,
  load up to 23.8). Held in both: the MORPH strips (morph-sun and morph-sky: the frame at p = 1 and the last frame
  pixel-equal to the cold render, the captures settled; C24), reduced-sun and reduced-sky, the scope cuts; the tithi
  ring's focus arc (one arc, `tithi:<i>`) and Escape clearing the ring focus and the rows' marks; the focus kept
  through ← → ⇧← ⇧→ ↑ ↓ [ ] S Space N; Play's words and name, and collapsing the card stopping Play; R-Q (the Sun
  frame and the moved instant kept over a view switch and another tab, the other tab at its defaults) and R21
  (Transits' N, and the Pañcāṅga view follows the instant); T-PERF's MORPH round trip ending in the frame it began
  in, at every run. r3's T-TRAD collapse pass, date-field hour check and T-A11Y tree check failed; r4 holds all three
  (the collapsed card keeps its 520 px column, §1; the date check reads the instant just before the date is set; the
  tree check reads the snapshot's quoted node). r3's T-PERF, Sky / Sun / Year (first paint, scrub, MORPH; ms): 1440
  25.5 / 6.1 / 3.9, 25.9 / 6.3 / 3.3, 28.6 / 6.7 / –; 1280 26.8 / 6.4 / 3.4, 30.7 / 6.7 / 4.4, 29.2 / 6.9 / –; 424 to
  440 nodes in the Day, 211 to 215 in the Year. r4's failures: the cold view switch's layout shifts in every set (§11,
  a ruling asked), and the scrub p95 over 8 ms in five state-coverage readings (8.1 to 9.7 ms at load 18.7 to 23.8;
  advisory under load, the budget unchanged).

### Fix round 1 after review 1 (2026-12-13)

Each of the review's 46 problems (many of them one defect found by several reviewers) was reproduced first, by a unit
test, an e2e check, a shot or the code; each fix has a test where one can hold it. The deltas are in §1, §3, §5, §6,
§7, §11, §13.2, §13.3 and §13.5.

- The Year's spokes (problems 1, 8, 13): each spoke is one whole path from the first paint, the same element pending
  and landed; each label and callout stands on a knock-out chip in the card's colour, grown by `STROKE_CLEAR`, drawn
  over the spokes (§13.2). Unit test: the spokes identical pending and landed, one segment each, a chip per text,
  after the spokes, the audit clean, for 1982, 2026 and 2018 at both heights in both scripts. The e2e reads the same in
  the app (12 single-segment spokes, a chip per text).
- The texts across another month's spoke at the app's faces (10): listed in §13.3 from the e2e, now at 1366 × 768 too.
- The inspector (2): a second section, `Cells at the instant`, gives the nakṣatra, its pāda and the yoga with their
  sidereal spans and marks an avoided yoga (§3). Unit tests on `cellLines` (the spans parsed back, 16 and 26 alone
  avoided, Devanagari numerals); the e2e reads the section at the T-LINK instant.
- Ruling C35 (5): the kṣaya month's label, callout, run and table status titles end in the calendar lines' sentence.
- The day record across a sunrise (6, 17): near either end of the host's record the Orrery asks the neighbouring day
  too and reads it once the instant leaves the host's (§5). The e2e samples every frame of Play across a sunrise: in
  run S15-fix1-r1, 136 frames over 2026-12-14 and 2026-12-15, none pending, each with its five current cells.
- The REVEAL's look (11): the limb row and the table row in the hover wash, the day-scroll segment outlined in
  `--accent-line` (§5); the e2e reads both against the tokens.
- The month table's box (14): §13.5. Run S15-fix1-r1 found the first fix's box an adhika year's high, 1982's table
  18 px past it at 1440 and 33 px at 1280; the box now holds a kṣaya year's table. Run S15-fix1-r2 found the
  Devanagari rows about 27 px high, 1982's table past the box again under `labels=hi`; a Devanagari run in the table
  now takes no line height of its own, the view's line grid. The e2e holds 1982's table inside its box in both
  scripts.
- The host step (4, 19): the shipped checks are back, the eight lanes with the Horā lane and the vāra line on one line
  at rung 0 (the head wraps the zone line under 640 px, §1); the Abhijit check waits on a ruling (§11).
- The Year's month focus (20, 36): Escape and the focus leaving the dial clear it, and the keymap has the row (21, 35).
- Words and roles (22, 25, 34, 37, 40): ↑ / ↓ out and in (§6); the Sun frame in words, not a formula; the dial's Tab
  stop described by the spoken list (`aria-describedby`; since review 1 of wave 3 `aria-details`, §6); line 1 in the spoken list (now or moved, and the day's
  sunrise); the frame control's fieldset no group of its own. Each has its unit or e2e check.
- The Varies rule (28): 3.92 px under the baseline, clear of the under-dots (§7; unit test on the rule's top edge).
- The Year's centre (29): `Śaka` and `amānta year` in the label script (§13.2; unit test).
- Docs and comments (31): §11 and §13.3 and the stylesheet's comments say what the code does.
- R-Q's new tab (39): the tab it opens from stands in the Sun frame at a moved instant with a ring focused; the new
  tab's Orrery is at its defaults.
- Not done here: R-R's companion re-layout and rule-line refit, selection and the Abhijit check wait on rulings (§11);
  the controls' height, `dayScrollX`, INSTRUMENTS T1-01's Year frames and the keymap test's group line are requests
  (§11); S15-A2 through the home place (38) and `?bare=1` loaded in the app (44) are not built in the e2e; the perf
  figures (26, 33, 45) are advisory and the budgets unchanged; reduced-sky (27) held in run S15-fix1-m1.
- Unit tests (`test/ui/instruments/orrery.test.ts`): 86 passed (10 new). The fast check on every changed file (the
  project typecheck, lint, the unit tests, the related tests) passed.
- e2e run S15-fix1-m1 (`instruments/orrery.motion`): 220 checks, 0 failures; reduced-sun, reduced-sky and the MORPH
  strips held.
- e2e run S15-fix1-r1 (`panchanga,instruments/orrery`; 1515 checks, 17 failures, load 4.9 to 8.8). Held: every host
  step (the eight lanes, the vāra line), the inspector's cells, the REVEAL's look, Play across a sunrise, the spokes
  and chips of 1982 at three sizes with C35's titles, Escape and blur in the Year, `aria-describedby` (since review 1 of wave 3 `aria-details`, §6), no unnamed group,
  the rule line set alike in light and dark. Its failures: R-Q's new tab and the Year's record-change focus
  check, both this round's e2e (the first ↓ focuses the sign ring and marks no row; the focus leaving the dial now
  clears the month focus, so the record check focuses it again just before); 1982's table past its box (three sizes,
  fixed above); the cold view switch's shifts (§11, a ruling asked); and busy host B idle at every press, because the
  kit's `viewSwitch` now sends the requests the step's `busyHostB` returns and this step returned none (it now returns
  `hostBLoad`'s). T-PERF, Sky / Sun / Year (first paint, scrub, MORPH; ms): 1440 28.4 / 6.1 / 3.5, 30.2 / 6.8 / 3.5,
  27.1 / 7.0 / –; 1280 28.5 / 6.3 / 3.7, 30.1 / 6.8 / 3.7, 25.3 / 6.1 / –; 433 to 438 nodes in the Day, 225 to 229 in
  the Year; the cold view switch p95 into Day 56.6 ms (1440) and 46.9 ms (1280), into Year 42.8 and 43.5 ms; the
  state coverage held.
- e2e run S15-fix1-r2 after those fixes (the same steps; 1520 checks, 14 failures, load 3.3 to 10.6): R-Q's new tab,
  the record-change focus check and 1982's Latin table in its box held at every size; the texts across a spoke listed
  with their drawn words (§13.3). Its failures: 1982's Devanagari table past its box (fixed above, the line grid); the
  cold view switch's shifts (§11); and host B refusing the step's requests, trial charts of the unknown-time chart
  (`a trial chart needs a known birth time`): they are now of the chart the run started on. T-PERF, Sky / Sun / Year
  (first paint, scrub, MORPH; ms): 1440 26.2 / 6.2 / 3.3, 28.4 / 6.5 / 3.5, 25.9 / 6.3 / –; 1280 29.3 / 6.1 / 3.6,
  25.6 / 6.2 / 3.2, 25.8 / 6.4 / –; the cold view switch p95 into Day 56.0 and 59.5 ms, into Year 55.0 and 51.1 ms.
- e2e run S15-fix1-r3 after those fixes (the same steps; 1524 checks, 10 failures, load 4.4 to 12.0): 1982's table
  inside its box in both scripts at every size (438 and 387 px against 438 and 387); host B busy at every press (4 of
  4 requests in flight), the busy view switch p95 into Day 44.4 and 36.5 ms, into Year 45.0 and 36.7 ms; the REVEAL
  shot shows the hovered tithi cell, its limb row in the hover wash and its day-scroll segment outlined. Its failures:
  the cold view switch's shifts, 2 or 3 a run in every set (§11, a ruling asked), and one state-coverage scrub p95,
  Year at the polar place at 1440, 8.10 ms against 8 at load 12.0 (advisory under load; the budget unchanged). T-PERF,
  Sky / Sun / Year (first paint, scrub, MORPH; ms): 1440 26.7 / 5.8 / 3.5, 25.7 / 6.5 / 3.7, 26.5 / 6.4 / –; 1280
  25.4 / 5.8 / 3.5, 26.2 / 6.3 / 3.4, 26.0 / 6.4 / –; the cold view switch p95 into Day 64.3 and 46.0 ms, into Year
  35.1 and 49.4 ms.
- Shots, looked at after the fixes: 1982 at 1280 × 800 (155), each spoke breaking only behind a chip; the unknown time
  (140), the Varies rule clear of the under-dots; the companion head at 1280 (128), the vāra line on one line and the
  zone line under it; the month table at 1440 and 1280 (143, 149); 1982 in Devanagari at 1280 × 800 (r3, 159), its
  rows 25 px, the wrapped `अधिक` / `आश्विन` 18 px apart with no ink touching, the kṣaya row's `माघ omitted` under its
  status. The REVEAL shot (135) showed no REVEAL in r1 and r2: the harness moves the pointer to the window's corner
  before a shot unless asked not to; it now keeps the pointer on the cell (r3). The current tithi's segment, hovered,
  is outlined in the same `--accent-line` as its current frame, so the REVEAL adds nothing on the scroll for the
  current cell; another cell's segment takes the outline alone. At 1280 the Horā lane's cells are too narrow for their
  names and carry none (the day scroll's own rule: a name that does not fit is left to the cell's title).

### Fix round after review 2 (2026-12-13)

Each of the review's 41 problems (several of them one defect named by more than one reviewer) was reproduced first, by
a unit test, an e2e check, a shot or the code. The deltas are in §2, §3, §5, §6, §7, §8, §9, §10 and §11.

- The host step (2, 12, 18): the kṣaya-month check measures the Amānta row it names (`chipGapFacts(row)`), under a
  page clock fixed at 1983-01-29 12:00 IST; it reads `Pauṣa kṣaya` and `पौष क्षय`, each tag one line, at 1440 and
  1280. The Abhijit check (5, 17) is the shipped one, the name to the right, the content-line loop's clock fixed at
  09:00 IST on 2026-11-21 (§11). The step's other changes against HEAD wait on a ruling (21, §11).
- The cold view switch (1, 8, 19): the Year's 5 px came from the month table's pending `<p>` margin (fixed, §11); the
  Day's rule-line tags are the settings' values from the first paint (§10). Left: in the Day, the companion's limb
  column (383 px wide, then 357, as the day record lands) and, in some runs, the rule line's rung as the checks arrive
  (one named in full, then five counted: the tags 57 px right); in the Year, the head (`शुक्रवार` 84 then
  92 px wide, 18 px lower) and the rule line's refit when PA3's checks arrive (the tags 123 px left). Both wait on the
  ruling and the IK request in §11. The Year's named exception was PA3 alone: the Day record and the cycles were held
  never pending at the Year's first paint (§3; review 1 of wave 4 found the day record pending there, and the Year now
  names it too).
- The rule line (3, 15): `udaya rule` (Day) and `amānta rule` (Year) are shown at rest, the tags their values alone
  (§10); the source does not fit at 486 px beside the valued tags and the counted checks, and the kit's ladder keeps it
  only on the rungs with every check named (requested of IK, §11).
- The MORPH (10, 11): each frame reads the inputs as they stand (`morphLive`), so the frame at p = 1 is the commit's
  scene; the motion step fixes the instant off now (⇧→, ⇧←), so a minute that turns inside the MORPH cannot move it (§8).
- The dial's focus ring (14): a circle at `R.b + 7`, at most `cy − 1`, in the Day and the Year (`dialTarget`, §2); unit
  test at 1440 and 1280 in both scopes: outside the bezel, its 2 px stroke whole inside the drawing.
- The REVEAL on the day scroll (22, 33): the hovered segment takes the hover wash and a 2 px `--accent-line` frame, set
  apart from the current segment's 1 px outline (§5); the e2e reads both against the tokens.
- Words (23, 36): a move in the Year names the month left and the month reached (`yearMoveWords`, unit test); the
  dial's description is the spoken list less the lines its name already says (§6; e2e).
- The chip wash (28), the orphan doc comment (26, 29, 37), the S15-A6 Lagna test (38): §2, removed with `DialMount`, §7
  (`chartMarks`, a known chart's Lagna drawn and none from the unknown-time chart's marks).
- S15-A2 (25, 34, 40): Howrah is set as the home place in Settings, the view's place follows it with nothing typed in
  its field, and the home place is put back after. S15-A3 (35, 40): the e2e sets `?bare=1` on the running page (§3)
  and reads a dial with neither readout lines nor legend, then the card again with the query gone.
- Not done here: selection (4, 13, 20) and the host step's row edges (21) wait on rulings; line 2's request (6, 39),
  INSTRUMENTS T1-01's Year frames (24, 30), the controls' height (7, 16), `dayScrollX` (27, 32) and the keymap test's
  group line (31) are requests (§11).
- Unit tests (`test/ui/instruments/orrery.test.ts`): 89 passed, with the new focus-ring, chip-wash, Year-words and
  S15-A6 tests; the fast check on every changed file (the project typecheck, lint, the unit tests, the related tests:
  525 passed) passed.
- e2e run S15-b2fix2-r1 (`panchanga,instruments/orrery,instruments/orrery.motion`; 1014 checks, 59 failures, the step
  stopped early): the host step's content-line loop timed out (the label mode opened Overview before the date was
  set); the dial's description, a hidden `<p>` in the scrolling body, read as clipped text by the card's audit; every
  T-PERF cold mount a view shown again by an `<Activity>`, not a mount; the Year's exceptions named series never
  pending there. Each was fixed above (the date set first; the description outside the body; the kit's `coldMount`;
  the Year's exception PA3 alone).
- e2e run S15-b2fix2-r3 (the same steps; 1627 checks, 10 failures, load 2.9 to 9.6): every host check held (the content
  line, the kṣaya month in both scripts at both widths, Abhijit to the right in English, IAST and Devanagari); the
  REVEAL (a 2 px frame in `--accent-line` and the hover wash); the dial's description; the cold mounts each a mount;
  the state coverage. T-PERF, Sky / Sun / Year (first paint, scrub, MORPH; ms): 1440 15.1 / 6.7 / 3.6, 15.2 / 6.9 / 3.5,
  14.8 / 6.8 / –; 1280 15.1 / 6.4 / 3.5, 15.1 / 6.7 / 3.4, 15.2 / 6.6 / –; 433 and 437 nodes in the Day, 225 in the
  Year; the cold view switch p95 into Day 64.7 and 45.6 ms (1440, 1280; busy host B 37.9 and 51.1), into Year 31.7 and
  33.1 ms (busy 30.1 and 31.1). Its failures: the 8 `moves nothing` checks (the shifts above, one or two a run, §11);
  and, in the state coverage under reduced motion, the Sky MORPH frame p95 at 1440, 8.40 ms against 8 at load 3.4 (1280
  7.8 ms; Sun 7.0 and 7.5 ms): under reduced motion the MORPH draws no frame (its token reads 0 ms) and its figure is
  the commit's render, the whole scene laid out again, 6.2 to 7.7 ms in fix round 1's runs; the budget unchanged.
- e2e run S15-b2fix2-r5 after the last fixes (the dial's ring in the Year, S15-A2 through the home place, S15-A3 in
  the app; the same steps; 1632 checks, 8 failures, load 3.0 to 7.3): S15-A2 read the home place Howrah, 22.57688 N,
  88.31857 E, Asia/Kolkata, and the view's field `Howrah` with no place of its own; S15-A3 read 0 readout lines and 0
  legend texts with the five current cells and both hands drawn, then 4 lines and 7 legend texts with the query gone;
  the MORPH's frame at p = 1 drawn before its commit both ways; under reduced motion the Sky MORPH 6.9 and 7.1 ms, Sun
  7.5 and 7.9 ms. T-PERF, Sky / Sun / Year (first paint, scrub, MORPH; ms): 1440 15.7 / 6.7 / 3.6, 15.0 / 7.1 / 3.5,
  15.1 / 7.6 / –; 1280 15.0 / 6.4 / 3.3, 16.5 / 7.2 / 3.7, 14.8 / 7.5 / –; 429 to 437 nodes in the Day, 226 in the
  Year; the cold view switch p95 into Day 57.6 and 48.6 ms (busy 54.1 and 51.0), into Year 35.5 and 37.2 ms (busy 30.6
  and 35.0). Its 8 failures are the `moves nothing` checks, the shifts above (§11).
- Shots, looked at after the fixes: the Day card at 1280 (r3, 129) and the REVEAL (r3, 135: the hovered tithi's limb
  row in the hover wash, its day-scroll segment framed); the Year of 1982 at 1280 × 800 with the dial focused (r5,
  155: the focus ring a whole circle outside the bezel, clear of the title row); the bare render (r5, 168: the dial and
  its focus ring, no readout, no legend); the near fixture (r5, 163: line 4 `sunrise near an end: 2026-12-13
  (nakṣatra)`); the kṣaya month in Devanagari at 1440 (r3, 40: `पौष` with its `क्षय` tag on one line); the Year of 2026
  at 1440 (r3, 146: `Rule · amānta rule`, `Sun series within 0.01° ✓ · 5 more ✓`).

### Wave 3 (2026-12-14): rulings C59, C62, C70, C71, C72

Each of the 65 items was checked against the code, a unit test or a run first. The deltas are in §1, §5, §10 and §11.

- Selection (C70; items 6, 19, 34, 44, 50, 58, 62): built (§5). T-LINK's `linkBothWays` passes on the current tithi's
  target and the tithi row's key: a hover links both ways and selects nothing; a click on the dial, Enter on the key,
  a click on the key and Enter on the dial's target each select `tithi 5 of 30` in both views, and the inspector's
  `Selected cell` names it. The look is read against the tokens (the cell's 2 px `--accent` frame, the row's
  `--accent-wash` (since review 1 of wave 3; `--accent-wash-2` before, §5) and its 2 px `--accent` inset rule, the key pressed, the target's name ending `; selected`); a
  click on the hub clears; Enter with no ring focused selects nothing, ↓ then Enter selects the rāśi ring's cell, and
  Escape clears (run S15-w3-r1, shot 136). Unit tests: the targets (keys, outlines, at least 24 px, each centre inside
  its own cell and reaching its target), the pick marks, the inspector's words in Latin and Devanagari, the limb key's
  markup.
- C62 (items 3, 14, 33, 49, 57, 60): the limb list's end column is one shared column (a subgrid) sized by the widest
  end the clock format writes (`EndSizer`), the head reserves its `.hday` row, and the vāra name holds the width of
  the widest of the seven (§1). Unit test on the sizer's forms and the reserved row.
- C59: the cold view switch now opens the chart's tab afresh and presets the scope (§11).
- C72 (items 5, 21, 61): at rest the Day line reads its rule's words and `5 checks`, the Year's its rule's words and
  `6 checks`, the source and tags in the title (§10). The e2e reads the rung against C72's order.
- The rule's glyphs and numerals (run S15-w3-r1): drawn in the plan's form, the line failed the host step's
  bundled-face check (`⌊`, `⌋`, `λ`, `☉`, `☾`) and its Devanagari-numerals check (`12`, `6`, `13°20′` in Latin
  digits). The rule is now written in glyphs the bundled faces draw, through the display's numerals (§10).
- C71 (items 7, 23, 35, 51, 59, 63): the host step as recorded in §11; in run S15-w3-r1 every host check held but the
  two above (the kṣaya month in IAST and Devanagari at 1440 and 1280; Abhijit to the right in English, IAST and
  Devanagari; the five limb rows whole pixels high on one baseline).
- Unit tests (`test/ui/instruments/orrery.test.ts`): 94 passed. The fast check on every changed file: lint, the unit
  tests (530) and the related tests passed; the related set's one failure is `test/ui/keymap.test.ts`, which pins the
  Orrery's chords without `enter` (requested of its owner, §11); the project typecheck's one error was in another
  lane's `test/ui/instruments/river.test.ts`, and a later run passed.
- e2e run S15-w3-r1 (`panchanga,instruments/orrery`; 1601 checks, 10 failures, load 6.6 to 9.0): the two host
  failures above and the 8 R-R `moves nothing` checks, each run warm (§11). T-PERF, Sky / Sun / Year (first paint,
  scrub, MORPH; ms): 1440 15.4 / 6.7 / 3.7, 15.2 / 7.3 / 3.5, 14.9 / 7.4 / –; 1280 15.1 / 7.6 / 3.4, 15.1 / 7.1 / 3.7,
  14.8 / 6.5 / –; 441 to 447 nodes in the Day, 226 in the Year. S15-A2 read the home place Howrah; S15-A3 read 0
  readout lines and 0 legend texts, then 4 and 7 with the query gone.
- e2e run S15-w3-r2 after those fixes (`panchanga,instruments/orrery,instruments/orrery.motion`; 1636 checks, 14
  failures, load 9.8 to 17.0): the host step's checks all held, the rule line in the bundled face (`Rule · Tithi E/12° ·
  Karaṇa E/6° · Yoga (Sun + Moon)/13°20′ · whole parts · udaya rule`, `5 checks`); every cold switch a mount, with
  the shifts (d) and (e) of §11 left (8 failures); the MORPH's frame at p = 1 and the last frame pixel-equal to the
  cold render both ways, and under reduced motion both frames' last frames. T-PERF, Sky / Sun / Year (first paint,
  scrub, MORPH; ms): 1440 15.2 / 7.0 / 3.3, 15.1 / 7.7 / 3.6, 14.7 / 7.2 / –; 1280 15.6 / 6.5 / 3.5, 15.1 / 6.9 /
  3.9, 14.9 / 7.2 / –; the cold view switch p95 into Day 36.0 and 35.7 ms (busy 44.6 and 42.5), into Year 37.7 and
  36.5 ms (busy 41.3 and 45.9). Its other 6 failures are the state coverage's scrub figures at load 10.5 to 12.7: 8.9
  ms (Sky, reduced motion, 1440), 8.4 (Sun, Devanagari labels, 1280) and 8.6 (Sun, unknown time, 1280) against 8,
  each with its state's summary; the budget unchanged (r1, at load 6.6 to 9.0, held every one).
- Shots of r2, looked at: the Day card under Devanagari labels (133: the rule line's words in Inter, `5 checks` beside
  them).
- Shots of r1, looked at: the selection (136: tithi 5 framed on the dial, the Tithi row washed with its left rule); the Day
  card at 1440 (124) and 1280 (128), whose rule line showed the fallback face's `☉` and `☾` (fixed above); the Year
  of 2026 at 1440 (147: `Rule · Amānta month: new moon to new moon · adhika: no saṃkrānti · kṣaya: two`, `6 checks`).

### Review 1 of wave 3: the fix round (2026-12-14)

Each of the 34 problems was read against the code, a unit test, a shot or a run first. The deltas are in §1, §5, §6,
§11 and §13.2.

- R-R `moves nothing` (1, 6, 12): (d) reproduced in the reviewer's run (`button.linkbtn` 11 px left at 1440 and 1280,
  in both scopes). The companion now holds its pending box and the head its rows from the first paint (§1 (2), (4)).
  (e) the Day rule line's checks chip, 141 then 63 px, waits on IK's pending check state (C76), not built.
- The host step's Home failed-day capture (2, 7, 13): not reproduced. Run S15-w3-fix1-p1 (`panchanga`, the host
  step as shipped, the capture's diagnostic note added) passed all 518 checks, the capture among them (`Today’s
  pañcāṅga could not be computed (forced by the end-to-end run)…`). Where the well does not show, the step now writes
  the fresh instance's page (its URL, the panel, the tab, any dialog, the body's text) and a shot of it.
- `aria-details` (3, 8): the dial's Tab stop points at the card's spoken list (§6); the hidden copy is gone. The e2e
  reads the attribute and the browser's details relation (CDP), and no `aria-describedby` in the card.
- The inspector's names (4): its visible sections follow the label mode, as the limb list beside them (ruling 14); the
  e2e reads them against the list under Latin and Devanagari labels.
- The selected row's wash (9): `--accent-wash`, as every other selected row and the prototype (§5).
- The vāra line's separator (10): reproduced in the reviewer's shot 124 (`Somavāra सोमवार`, the dot about 28 px on).
  The difference now follows the dot (§1 (3)); the e2e holds the two separators' distances within 0.5 px.
- The zone line's float (11): reproduced in shot 124. The note's row is the head's last (§1 (2)); the e2e holds the
  zone line and the note's row 2 px apart.
- Focus kept (14): the cell targets are keyed by ring (§5); the e2e clicks the tithi's target and steps the instant
  with ⇧→ into the next tithi, the focus still on `data-hit="tithi"`, and Space then toggles Play.
- The yoga's Vṛddhi chip (15): the yoga row carries it on the day PA5 flags (U5.md §4); unit test on Delhi
  2025-08-02 (Śukla holds both sunrises) and the Chennai day without it.
- The orphan comment (16, 31), the janma basis words (17), the Lagna tick 1 px clear of the focus ring (21), the
  Year rule's `adhika: 0 saṃkrāntis · kṣaya: 2` (28), the targets in the ring order with the karaṇa named as the yoga
  is (30): fixed, each with its unit test.
- The 1982 stub (22): reproduced in shot 157 (the Meṣa spoke between `Phālguna`'s chip and the callout's). Bridge
  chips (§13.2); the unit test meets the case in 1972 (Latin) and 2056 (Devanagari) at 1280 × 800 with the tests'
  measure; the e2e reads every spoke's pieces in 1982 at the three sizes.
- The focus ring against the selection frame (29): the ring stands 2 px out (§5); unit test on every target's ring.
- `dayScrollX` (20, 25, 34): exported by `model/panchangaDay.ts`; `DayScroll`'s REVEAL rect now uses it.
- The controls' height (5, 23): the card's title-row controls are 24 px through `instruments.css`'s
  `.inst-h .segmented`; the stale request is dropped from §11, and the e2e reads the three heights.
- The Year's live region (32): the e2e reads it after each ← / → across the month's new moon.
- The Year's first frame at the probe box (26): still so (§13.10's known limit). Placing the cached record at the
  mount's box for the first frame needs the box read before that paint and the Year's checks held until it is, which
  changes when the rule line's checks first run; that waits on IK's pending check state (C76).
- T-PERF under load (27): no budget changed. In run S15-w3-fix1-r1 (load 3.9 to 5.2) every T-PERF figure held: first
  paint 15.0 to 16.3 ms, scrub 6.5 to 7.1, MORPH 3.3 to 3.6; the cold view switch p95 into Day 35.9 and 37.3 ms (busy
  40.6 and 43.0), into Year 34.0 and 36.5 (busy 35.8 and 34.8).
- The plan's lines (18, 19, 24, 33): requested of the lead (INSTRUMENTS.md T1-01 Tests, INSTRUMENTS-PORT §6.7).
- Unit tests (`test/ui/instruments/orrery.test.ts`): 96 passed. The fast check on every changed file passed
  (typecheck, lint, the unit tests and the related tests).
- e2e run S15-w3-fix1-r1 (`panchanga,instruments/orrery,instruments/orrery.motion`; 1653 checks, 5 failures): the host
  step held every check; the Year's four `moves nothing` checks held (no layout shift); the Day's four failed on (e)
  alone, the rule line's checks chip (C76), the `Set as home` shift gone; the fifth failure was the new focus check's
  premise (one ⇧→ kept tithi 6, a tithi outlasting the day), which now steps a day at a time until the tithi changes.
- e2e run S15-w3-fix1-r2 (`instruments/orrery`; 1282 checks, 4 failures): the focus check held (⇧→ into tithi 7, the
  focus on the tithi's target, Space played and paused there); the 4 failures are the Day's `moves nothing` on (e)
  alone.
- Shots of r1, looked at: the companion's head at 1440 (123: the dot after `सोमवार`, the zone line under the vāra
  line); the selection (136: tithi 6 framed, the Tithi row in the accent wash with its rule); 1982 at 1280 × 800 (156:
  no tick between `Phālguna` and `1.02 h before Mīna`; the rule line's `adhika: 0 saṃkrāntis · kṣaya: 2`); the Day
  card under Devanagari labels (133).

### Review 2 of wave 3: the fix round (2026-12-14)

Each of the 27 problems was read against the code, a unit test, a shot or a run first. The deltas are in §1 (3), §3,
§5, §10, §11 and §13.10.

- The state coverage's `polar place` (1, 6, 11): reproduced (run S15-w3-fix2-r1: the state's check and its roll-up
  fail in each of Sky, Sun and Year, the chart read as `polar no` while the view stands at Tromsø). The kit's `stateHolds` reads the chart's polar warning; the Orrery stands at the view's own place (§1). Requested
  of IK with the Orrery's read ready (`polarHolds`, §11); the setter's own check now reads the view's place and its
  warning. The 6 failures stay until the kit takes the read.
- The Day's R-R `moves nothing` (2, 5, 10): the rule line's checks chip (§11 (e)), IK's pending check state (C76),
  not built; nothing in the card works round it.
- `test/ui/keymap.test.ts` (3): it fails on the Bhāva River's line (`=` after `+`), not the Orrery's, whose line
  lists `enter` as `keymap.ts` binds it. Requested of that line's owner (§11); the Orrery's stale request is closed.
- The inspector's Devanagari (4): reproduced (its runs untagged and drawn smaller through `Txt`). Its lines are set
  through `ScriptTxt` (§3); unit test (`InspectorLines` under Devanagari labels and numerals: the yoga's name in a
  `sa-Deva` span, no Devanagari letter outside one) and the e2e (each run tagged, under both label modes).
- The rule line's rung against the kit's ladder (7, 9): reproduced (the e2e's own C72 helper read a ladder other than
  the kit's, which draws the tags again after the source goes to the title). The e2e now measures probes of the line's
  own words in place (`ruleRungIn`) and checks the rung by the kit's order (§10); the lead is asked to confirm IK's
  reading (§11).
- The vāra line's separator (8): reproduced in shot 123 of the reviewer's run (the dot against the gloss `सोमवार`,
  the place up to 28 px on). The difference now widens the separator round its centred dot (§1 (3)); the e2e reads
  both separators' four gaps (each dot midway within 0.5 px) and, across three weekdays, the place's left edge (still
  within 0.5 px). Whether C62 holds the place still here is asked of the lead (§11; ruled since, C95).
- The roving focus after a click (12): reproduced (a click on the nakṣatra's target, then ↓, went to the sign ring
  from outside the rings, while the nakṣatra's target kept the focus). ↑ / ↓ go on from the ring of the target that
  holds the focus and move the focus to the next ring's target; Escape gives it to the dial (§5); e2e.
- `DayParts.tsx`'s comments (13): the Vṛddhi chips name tithi, nakṣatra and yoga.
- The Year's first frame at the probe box (14, 21, 27): fixed, the mount's box read before the first paint (§13.10).
  No test shows the difference: with the app's faces no text is left out at either box (1982 at the three sizes:
  none), so the probe's placement and the mount's write the same texts; the Year's cold switch moves nothing.
- The plan's lines (15, 16, 22, 26): requested of the lead (INSTRUMENTS.md T1-01 Tests, `The Year scope (Sky and
  Sun)`, C38; INSTRUMENTS-PORT §6.7's named exceptions as built, §3).
- T-PERF under load (17, 25): no budget changed; the figures are below.
- The Year's rule wording (18): `saṃkrāntis: adhika 0, kṣaya 2` (§10).
- `ORR_CARD_W` (19): unused, removed; the e2e's `520` names its column.
- The keymap request (20): closed (§11).
- The companion's selection unsaid (23): reproduced (a limb row's key selected and cleared with the live region
  silent). The card says a host selection change it did not make, in the same words (§5); e2e (click, click, Enter,
  Escape on the tithi row's key, each said).
- The inspector's stale words (24): §3 and `inspector.tsx`'s comment.
- Unit tests (`test/ui/instruments/orrery.test.ts`): 96 passed. The fast check on every changed file passed
  (typecheck, lint, the unit tests and the related tests).
- e2e run S15-w3-fix2-r1 (`panchanga,instruments/orrery,instruments/orrery.motion`; 1676 checks, 29 failures; load
  6.3 to 13.5): the host step and the motion step held every check, and so did each new check: the vāra line's dots
  midway (Somavāra: 16.22 / 16.23 px round the place's dot, 6.02 / 6.02 round the sunrise's) and the place still
  across Somavāra, Maṅgalavāra and Budhavāra (0.00 px apart); the rule line's rung at rest (the Day's `Rule · <what>`,
  the citation 98.1 px short and 18.2 px to spare without it; the Year's with `Lahiri` drawn, the citation 66.6 px
  short); the roving focus (the nakṣatra's cell, ↓, `yoga ring: Harṣaṇa (yoga 14 of 27)`, the focus on the yoga's
  target, Enter, Escape to the dial); the companion's selection said four times; the inspector's Devanagari runs
  tagged (8 under Devanagari labels, none under Latin); the Year's cold switch moving nothing (no layout shift, 80
  cold runs). The failures: the scrub frame's p95 in 12 of 30 measurements (8.1 to 10.1 ms at load 7.0 to 13.1; the
  others 4.3 to 7.9 ms) and the reduced-motion MORPH once (8.9 ms at 1280, load 9.4; the others 3.6 to 8.0 ms), with
  5 state roll-ups that count them; the Day's 4 `moves nothing` (the checks chip, C76); the `polar place` state's 3
  checks and their 3 roll-ups (the kit's chart read, §11); and the Year's polar setter check, which found no note.
  Run S15-w3-fix2-r2 named its cause: the companion's record had landed, for 12 February 2027, a day with a sunrise at
  Tromsø, the states before having moved the instant on (T-PERF's scrubs, 360 hours a measurement). The setter now
  fixes now at 2026-12-20 12:00 CET, in Tromsø's polar night, and reads the view once its record has landed.
  No budget changed. The cold view switch p95 into Day was 46.8 to 55.9 ms and into Year 36.7 to 47.1 ms; first paint
  15.2 to 31.2 ms.
- e2e run S15-w3-fix2-r2 (`instruments/orrery`, stopped once the state coverage had named the Year setter's cause;
  load 7.6 to 20.8): as r1, and three readings more, none a change of the card's. The Year's cold switch once saw
  PA3 land 223.6 ms after its request (> 200, load about 19). The scrub frame's p95 failed in 23 measurements (8.1 to
  10.8 ms) and the MORPH's in 4 (8.5 to 13.5 ms), at load 7.6 to 18.4. Under an unknown time the noon scan read the
  readout's in-sign degree at the view instant, `5°19′`, as the Hora Lagna's noon value: the coincidence §11
  requests of IK (`noNoonValues` cannot tell a noon value from the same text standing for the instant's sky).
- e2e run S15-w3-fix2-r3 (`instruments/orrery`, the polar setter fixed; 1316 checks, 17 failures; load 3.7 to 7.3):
  the polar setter held in Sky, Sun and Year (Tromsø, `Sunday, 20 December 2026`, the companion's record landed with
  the engine's note), and every other new check held as in r1. The failures: the Day's 4 `moves nothing` (C76); the
  `polar place` state's 3 checks and 3 roll-ups (IK, §11); the scrub frame's p95 once (8.2 ms at 1280; the other 29
  2.9 to 7.9 ms); and the reduced-motion MORPH in 3 of 4 measurements (8.6 ms in Sky at 1440, 10.3 and 10.1 ms in
  Sun; the other 7.8; the animated MORPH 3.3 to 4.8 ms), with 3 roll-ups. The reduced-motion MORPH, one frame that
  draws the new frame's scene, is the figure nearest its budget in every run (7.2 to 7.4 ms in run S15-w3-fix1-r1 at
  load 2.9 to 4.3; 7.7 to 10.3 ms in this round's runs, three other e2e runs sharing the machine): no budget changed,
  the lead to measure it on a quiet machine (§9). The cold view switch p95 into Day was 36.4 to 49.5 ms and into
  Year 35.6 to 38.1 ms; first paint 14.9 to 24.6 ms.
- Shots of r1, looked at: the companion's head at 1440 (123: the place's dot midway between `सोमवार` and `Chennai`,
  its gaps wider than the sunrise separator's by the held width's difference); the selection (136: tithi 6 framed,
  the Tithi row in the accent wash with its rule); the Year of 2026 at 1440 (147) and under Devanagari labels (157:
  `Rule · Amānta month: new moon to new moon · saṃkrāntis: adhika 0, kṣaya 2`, `Lahiri`, `6 checks`); the Day card
  at 1280 (129) and under Devanagari labels (133).

### Wave 4 (2026-12-14): rulings C76, C89, C90, C95; the kit's `titleHit`, `noonScanAt` and `holds`

- The checks pending from the first paint (C76, §4): reproduced from runs S15-w3-b2rev0-r2 and S15-w3-fix2-r3 (the
  Day's checks chip 141 px with one check named, then `5 checks` at 63 px; R-R's `moves nothing` failed four times a
  run). The card passes the kit's pending checks under their landed labels (`orrChecks` with `'pending'`,
  `pendingAs`). Unit: the four pending, their names and labels the landed ones, heard `computing`, no failure; a failed
  request runs none (orrery.test.ts, wave 4). e2e run S15-w4-r1: the Day's cold switch moves nothing in all four
  measurements (1440 and 1280, cold and with host B busy; 20 cold runs each), the rule line reading `Rule · Tithi
  E/12° · … · udaya rule | 5 checks`.
- The polar state (IK.md §16 `holds`): `stateCoverage` takes `polarHolds`; run S15-w4-r1 holds `polar place` in Sky,
  Sun and Year (the view's place Tromsø and the engine's note), where wave 3 failed it six times a run.
- The cell targets' words (`titleHit`, §5): unit, each target over a label carries that label's title in both frames,
  the janma words included; the yoga and karaṇa targets none.
- The noon scan at the view instant (`noonScanAt`, §7): unit, a synthetic noon value equal to the Moon's in-sign degree
  at the instant is found in the card's text read as the e2e reads it, not found once the card's texts of the instant
  are set aside, and found again written elsewhere; in Latin and Devanagari numerals. Run S15-w4-r1: no noon value
  under an unknown time, in both numeral systems.
- The bus's range (C90, §5): reproduced by reading (wave 3's step, draft and dial moves set the date, or followed, before
  the instant, so a refused instant left the view on the new date). e2e run S15-w4-r1, Los Angeles at 2026-12-20 05:00
  PST: Enter on `2399-11-30` is refused, the range said (`Dates from 1 February 1800 to 30 November 2399 are
  supported.`), the head still `Saturday, 19 December 2026` and the instant `2026-12-20 05:00 PST`, the draft kept;
  a blur puts the field back to `2026-12-19`.
- The step's own cold switch (C59) froze now a year further each run; once the kit's switch made more runs (those
  holding a series until the paint: 240 into Day), run S15-w4-r1 went past 2399-12-01 in the Year's runs at 1280: the
  view asked nothing (`warm`, 6 failures), the day record could not be computed (`request.instant 2611675.77 outside
  [2378496.548, 2597641.493]`), and the next two steps timed out waiting for it. The step now takes each run's year
  from `coldNow` (on to 2390, then back from 2026 to 1810, no year twice).
- e2e run S15-w4-r2 (`panchanga,instruments/orrery`, `coldNow` in; 1624 checks, 14 failures, every one a perf
  figure or its roll-up; load 7.4 to 15.2): the view switch into Day and into Year cold in 240 of 240 runs each, and
  nothing moves in all eight measurements (no layout shift); the range step, the polar state, the noon scans and the
  pending checks as in r1. The scrub frame's p95 over 8 ms in 7 of 30 measurements (8.1 to 8.3 ms; the others 3.1 to
  7.9) and the reduced-motion MORPH in 2 (8.1 and 8.3 ms); first paint 14.7 to 23.3 ms; the cold view switch p95 into
  Day 37.0 to 47.7 ms and into Year 34.9 to 54.1 ms.
- C95 and C89 applied in §1 (3), §10 and §11; C58 needs nothing here (no host title stands in the card's row: the
  companion's top row is the day bar, shots 123 and 128).
- Perf (no budget changed): run S15-w4-r1 at load 4.9 to 8.7, the scrub frame's p95 over 8 ms in 4 of 30 measurements
  (8.1 to 8.5 ms; the others 4.1 to 7.8) and the reduced-motion MORPH in 2 of 4 (9.9 and 8.7 ms; the animated MORPH 3.3
  to 4.4 ms), with their roll-ups; first paint 21.0 to 23.8 ms. The cold view switch p95 into Day was 40.6 to 44.7 ms
  and into Year 33.9 to 36.6 ms.
- Shots looked at: the Day card at 1440 and 1280 (r1 123, 129: `5 checks`), the Year of 2026 at 1440 and 1280 (r1
  147, r2 152: `Lahiri`, `6 checks`), the selection (r2 136: tithi 6 framed, the Tithi row in the accent wash).

### Review 1 of wave 4: the fix round (2026-12-15)

- Nothing moves as the day record lands (R-R, §2): reproduced by reading (`sb.measure(text, RING_PX, on ? 600 : 500)`,
  `on` false until the record names the current tithi). Unit (orrery.test.ts, review 1 of wave 4): 294 drawings (three
  day records at Chennai, every half hour, Sky and Sun) with a measure whose 600 is 6 % wider than its 500; each numeral's and
  sign label's anchor, each chip and the hands' and radial's pieces equal before and after the record; the current
  numeral 500, then 600; the current numeral on its chip in more than 4 of them. The sign labels are placed by their
  600 width too, though no unit case moved one at the 500 width (each box, 6 % wider, still fits at its cell's middle). With the numerals measured at their weight
  again the test fails at its first instant (`sky at JD 2461380.5359…`). The test measure is weight-blind, which is why
  no earlier unit test saw it. e2e run S15-w4-fix1-r1: the cold switch into Day moves nothing in all four measurements
  (1440 and 1280, cold and with host B busy, 20 runs each), no layout shift.
- The Year's day record (§3): reproduced from the review's logs (PA3 landed before the paint in most runs, line 2 then
  waited on the day record unnamed). Line 2 now names the day record first, and the Year names it (350 ms). Run
  S15-w4-fix1-r1: the switch into Year passes all four measurements, the day record pending at the paint in 19 or 20
  of 20 cold runs, PA3 in 0 to 5 (then in the run holding it).
- The kit's minute rule on a frozen clock (§11): reproduced by reading (`YEAR.at` 06:30:00Z plus whole quarter days).
  `coldNow` stands 30 s past the minute; run S15-w4-fix1-r1 made no run again (the review's run: 178).
- A failed request (§3, §4): reproduced by reading (lines 1, 2 and 5 `{ waits: LABEL.day }` with no failed branch; the
  flags check `pass` while the record computed). Unit: `dayLines` waited (marked, `computing`) and failed (`Day record:
  could not be computed` on lines 1, 2 and 5, unmarked; PA1 on line 2; PA2 on line 3), the spoken list's words;
  `dayReadoutFlagsCheck` pending, dropped on a failed record, else `dayFlagsCheck`. e2e (the host step's forced IPC
  failure, run S15-w4-fix1-r1): lines 1, 2 and 5 `Day record: could not be computed`, nothing marked pending, the
  dial's name `Pañcāṅga at 2026-12-16 16:11 IST: Day record: could not be computed`, the spoken list never
  `computing`, the inspector's cells the same words; the shot (77) shows `4 checks`, the flags check not run.
- The bus's range at a date in range (§5): reproduced from the review's run and by reading. Unit (`inRangeNearest`):
  the same clock where it is in range; at Los Angeles the same clock on 2399-11-30, 2399-12-01 13:00 UT, gives
  2399-11-30 23:59 UT. e2e run S15-w4-fix1-r1 at Los Angeles: Enter on 2399-11-30 moves the view there at `2399-11-30
  15:59 PST`, nothing refused; Enter on 2399-12-01 keeps the draft, marked (`bad`, `aria-invalid`, the range in its
  title), said once, the view kept; a blur puts the field back, unmarked; `.`, ⇧→ and → from the range's last minute
  each refused and said once, nothing else said, the instant kept; run r2 adds the Moon hand dragged on (refused at
  its first step, nothing selected, said once) and Play (stopped, the instant in range, the range said once; r1's
  drag ran the wrong way round and moved the instant back, so its Play started a day and a half earlier). The
  refused-draft items (the draft unmarked, said
  twice on Enter and blur) have no case left to stand on: no date in range is refused now.
- The cell targets' descriptions (§5): reproduced by reading (`titleHit` empties the description only where the title
  is the label). Unit (`cellDescription`): the Sun's sign `also the Sun’s sign`, a janma nakṣatra the janma words,
  else nothing.
- State coverage (IK.md §16): the step gives the second chart (the fixture's input saved through the API, opened on the
  Pañcāṅga view), the companion (`.pv-comp`) and T-EQ in each mode (Day: each ring's current cell is the limb list's
  element; Year: lines 3 and 4 flag the months the table marks, each spiral label starts with its row's name, one row
  current). Run S15-w4-fix1-r1 stopped at the palette's open of the second chart; r2 opens it through the app's hook
  and T-EQ holds in all 15 modes × states (the Day's four rings equal the limb list's; the Year's flagged months 2
  of 2, 13 labels, one current row). The second chart's `the state holds` fails in each mode (3 failures and their 3
  roll-ups, r2's only failures): `window.__verify.activeChart` gives no `jdUt` or place (§11, requested of IK).
- e2e run S15-w4-fix1-r2 (`panchanga,instruments/orrery`; 2324 checks, 6 failures, all the second chart's above;
  load 2.5 to 4.9): the view switch into Day and Year cold in every run and nothing moving in all eight
  measurements, none made again; the Day's exceptions pending at the paint in 20 of 20 cold runs (the day record,
  PA2), the Year's day record in 20 of 20; the view switch p95 into Day 37.5 to 44.7 ms and into Year 67.9 to 73.7 ms;
  first paint 15.0 to 23.1 ms; the scrub frame's p95 2.5 to 7.3 ms, the animated MORPH 3.2 to 3.9 ms and the
  reduced-motion MORPH 6.9 to 7.3 ms (no budget changed; review 1's 8.30 ms was at load 8.71); the host step's Home
  capture holds again (§11, the shell's request). Shots looked at: the error well beside the card (77: lines 1, 2
  and 5 failed, `4 checks`), the marked date field (164: `2399-12-01` in the 2 px negative border), the Day card
  at 1440 (124: numeral 6 current, clear of the hand) and under Devanagari labels (133), the Year at 1440 (147).

### Review 2 of wave 4 and the close-out (2026-12-15)

- A failed day record (§3): line 1 names the card's instant with the failure, and lines 2 and 5 stay empty, so the
  failure is said once (the review: the same sentence on lines 1, 2 and 5, and no instant in visible text). Run
  S15-w5-r1, the host step's forced IPC failure: shot 77 shows line 1's instant and `Day record: could not be
  computed`, lines 2 and 5 empty, `4 checks`, and U3's hint in the inspector.
- The bus's range at its end (§5, R-G): a date in range whose same clock lies past the range is moved to the range's
  last minute and said (`heldWords`); the refused date field keeps its 2 px negative border whole under the focus
  ring and gives the range in words under the field (its description), not in a title alone. Run S15-w5-r1, shot
  164: `2399-12-01` in the border, the ring outside it, `Dates from 1 February 1800 to 30 November 2399 are
  supported.` under the field.
- The bound's cost (§5; IR-SU Request 23, S15's bullet): §5 states it as the ends of the Pañcāṅga day (IR-SU Request
  14's cost (1), figures pinned in `test/instruments/synodic.test.ts` :982-1016), not by side of Greenwich (the
  wave-4 sentence held only in part: New Delhi's day dated 2399-11-30 runs 1.49 h past the range, Tokyo's not at
  all). The host's align comment (`views/Panchanga.tsx`) and `inRangeNearest`'s (`names.ts`) say the same. No code
  changed: each write already takes an instant in range, and a refused move says `DATE_RANGE_MESSAGE` once.
- The lead's amendment of INSTRUMENTS-PORT §6.7 and INSTRUMENTS T1-01 Tests (2026-12-15): §3's line 2 bullet, §11's
  C38 bullet and the step's cold-switch comment say that the day record (350 ms) is named from that date, and PA1
  (200 ms) before it.
- The kit's T-STATE contract (IK.md §16): the step gives the inspector a focus (the Moon, from the Overview's Grahas
  table, and the current tithi's cell in the Day), the polar place's holds read from the view's own place, and the
  noon scopes are those shown in every mode (`.orr-yt` dropped: it is drawn inside `.pv-comp`). The second chart's
  state holds (IK's `ChartFacts`; run S15-w5-r1: `the active tab's chart at JD 2451545.00000411 UT, 28.6139,
  77.209`).
- T-EQ's line 3 under the unknown time: the step read the birthplace from the tab's accessible name, which adds `,
  birth time unknown` to the chart's name, so no place was read (r1: `Sky · unknown time` and `Sun · unknown time`,
  `no place read`). It reads the tab's drawn name (`.tab-name`).
- The kit's focus sweep (`the key seen to act`): from no ring focus ↓ enters the sign ring, the outermost, where ↑
  keeps the focus (review 2 of wave 4: 44 failures). The Day's keys are → ← ↓ ↓ ↑ Escape (sign, nakṣatra, sign);
  run S15-w5-r1 passes them in every Day audit. The Year's failed there at the third and fourth sizes (1440 × 800,
  1366 × 768; 7 failures and their roll-ups): the dial keeps the DOM focus from one size to the next, and with it
  the month focus, so ↓ ↓ ↑ left the next month focused at each size until the second ↓ met the year's last month.
  The Year's keys are → ← ↓ Escape ↑ Escape (↓ and ↑ each focus the instant's month from none, §13.5), and in both
  scopes Escape last clears the focus, so each size's sweep starts from none.
- e2e run S15-w5-r1 (`panchanga,instruments/orrery`; 2318 checks, 41 failures; load 6.9 to 83.3, other lanes' runs
  alongside): the host step passes whole, the failed-day check included; the failures are the 2 T-EQ and the Year
  sweep's above with their roll-ups, and T-PERF: the scrub frame's p95 above 8 ms in 16 of 36 measurements (8.1 to
  11.2 ms; 3.2 to 7.9 ms in the rest), the reduced-motion MORPH 8.30 and 8.10 ms (Sky) and 9.90 ms (Sun). No budget
  or timed test changed (wave 4's run S15-w4-fix1-r2 at load 2.5 to 4.9: scrub 2.5 to 7.3 ms, reduced-motion MORPH
  6.9 to 7.3 ms). The view switch passes all eight measurements, cold in every run, nothing moving (p95 into Day
  54.8 to 65.5 ms, into Year 59.7 to 74.1 ms); first paint p95 15.0 to 28.2 ms; the animated MORPH 3.6 to 6.2 ms.
  Shots looked at: 77 and 164 (above), 136 (tithi 7 selected, the limb list's Tithi row marked, the head `Focus
  None`, U3's hint, §11), 141 (the unknown-time card: janma Puṣ and Āśl dashed with `Varies`, no Lagna).
- e2e run S15-w5-r1-motion (`instruments/orrery.motion`; 220 checks, 0 failures): reduced-sky draws no in-between
  frame, and its last frame's DOM and pixels are the cold render's (wave 4's intermittent miss not met); shot 36
  (the Sun MORPH at p = 0.5).
- e2e run S15-w5-r2 (`instruments/orrery`, after the two step fixes; 2016 checks, 7 failures; load 4.4 to 8.3; its
  build carries `orrery/layout.ts` as changed at 19:05 for ruling C117, another session's work): T-EQ's line 3 holds
  under the unknown time in Sky and Sun (`Chennai (birthplace)`), and all 64 of the sweep's `the key seen to act`
  checks pass, Day and Year, at every size. Its failures: Play at the range's last minute (§8: the instant left at
  15:56 PST; fixed, Play's step clamped at 0, `Orrery.tsx`) and T-PERF, the reduced-motion MORPH 12.10 and 9.20 ms
  (Sky) and 10.60 ms (Sun; 7.70 ms at 1280), and one scrub frame's p95 8.60 ms (Sun under reduced motion at 1440);
  the other scrubs 4.0 to 7.9 ms, the animated MORPH 3.1 to 3.6 ms, first paint 15.1 to 24.0 ms, the view switch
  p95 into Day 41.2 to 47.0 ms and into Year 62.4 to 74.1 ms, nothing moving. No budget or timed test changed.
  Shots looked at: 75 (the marked field and its words under it), 47 (tithi 7 selected, U3's hint), 52 (the
  unknown-time card), 58 (the Year at 1440).
- e2e run S15-w5-r3 (`instruments/orrery`, after Play's fix; 2014 checks, 9 failures, all T-PERF and their roll-ups;
  load 5.5 to 9.9): Play at the range's last minute stops with the instant kept (`2399-11-30 15:59 PST`), the range
  said once; `.`, ⇧→, → and the drag refused as in r2; T-EQ's line 3 under the unknown time and all 64 sweep checks
  pass. T-PERF: the scrub frame's p95 above 8 ms in 5 of 36 (8.1 to 10.1 ms; 2.8 to 8.0 ms in the rest), the
  reduced-motion MORPH 9.10 ms (Sun at 1280; 7.8 and 8.0 ms in its other three), the animated MORPH 3.4 to 4.1 ms,
  first paint 15.0 to 23.9 ms, the view switch p95 into Day 42.2 to 51.4 ms and into Year 61.4 to 73.6 ms, nothing
  moving. r2's reduced-motion MORPH (12.10 ms) is not met again on the same `layout.ts`. No budget or timed test
  changed; the lead re-measures on a quiet machine.

### The freeze pass (2026-12-16)

- IR-SU's request (Request 23's S15 item, which replaces the wording routed before it): §5 states the cost through
  W, W.end's forms in order (the local-mean midnight that ends 2399-11-30 where that date has no sunrise; otherwise
  sr1 where window n + 1 has a sunrise, sr0 + 1 d where it has none), with IR-SU's figures and the clock, not the
  side of Greenwich, deciding. Text only: no code reads it (`inRangeNearest` takes any instant in range).
- §5's sentence on the range's end: the hands, line 1's instant and the now line never pass 2399-12-01 00:00 UT; only
  a date move lands on the last whole minute, a drag or a Play step can leave the instant up to 23:59:59.999 UT
  (line 1 still reads 23:59), and a refused move leaves the instant where it was. Text only.
- Play's clamp (§8), now tested deterministically: each frame's time reaches Play 5 s early, so its first frame
  always precedes the press, and line 1's instant is recorded at each change while Play runs. Run S15-w6-r1: `line 1
  read ["2399-11-30 15:59 PST"]`, `morph 480ms: by frames`, Play stopped, the range said once. Without the clamp the
  first step would go back about 5 days, which the bus takes, and line 1 would read that earlier instant (not run:
  the clamp was not taken out of the shared tree to show it).
- The date field's words (§5): they lay over the Place row, not the head, and ended 4.5 px short of the Place
  field's end at 1440 (wave 5's verify, run S15-w5-v1-r1 shot 164). They now span the bar and cover the Place row
  whole (`panchanga.css`: the bar positions them, anchored under the field). Run S15-w6-r1: at 1440 the words
  544–1093 × 206–242 over the row 544–1085 × 210–238, at 1280 544–933 × 206–246 over 544–925 × 210–238 (two lines),
  each of the row's 4 parts inside them, no line overflowing; the head unmoved (246 px). Shots 165 (1440) and 166
  (1280) looked at: no part of the Place row beside the box; under it at 1280 only the tips of the head's `h`, `d`
  and `b`, which start below the box.
- e2e run S15-w6-r1 (`panchanga,instruments/orrery`; 2330 checks, 28 failures; load 7.8 to 16.8, other lanes' runs
  alongside): the host step passes whole. The failures are the boot step's intake Expand (not this lane's: S12 and
  the shell, ruling C129) and T-PERF with its roll-ups: the scrub frame's p95 above 8 ms in 16 of 36 (8.1 to 10.8 ms;
  2.9 to 8.0 ms in the rest) and the reduced-motion MORPH 9.10 and 9.30 ms (Sky) and 9.90 and 8.90 ms (Sun); the
  animated MORPH 4.1 to 7.0 ms, first paint 14.9 to 25.3 ms, the view switch p95 49.7 to 110.8 ms (≤ 150 in all
  eight). No budget or timed test changed; the lead re-measures on a quiet machine.

### Detail-QA round 2 fix pass (2026-12-18)

- SCOPE C163, PA2's reach (r2-16): `pa2Askable` asks PA2 from `PA2_FIRST` = `JD_UT_MIN` + 70 d (1800-03-12
  01:09:07.2 UT) to `PA2_LAST` = `JD_UT_MAX` − 70 d (2399-10-22 23:49:55.2 UT), both named in `model.ts` beside
  `pa2OutWords`. The review's build asked PA2 on the same limits (`t − 70 ≥ JD_UT_MIN` and `t + 70 ≤ JD_UT_MAX`), but
  its words named "the supported range's end", which is 600 years from the start, and implied that the 70 days counted
  from the supported range (an instant 40 to 70 days in was computed). Unit (`orrery.test.ts`, the C163 `it`s): the
  limits equal the derived instants, a minute either side of each is asked or not, `INSTANT_MIN` + 39 d is not asked
  and + 40 d is, and the engine's `panchangaCycle` refuses a minute outside (`70 days of ephemeris on each side`) and
  answers a minute inside.
- The instant PA2 is asked at, at the span's ends (r2-16, the verify of this pass): `pa2At` asked an askable instant at
  its nearest whole minute, which lies outside the span for an instant from `PA2_FIRST` to 01:09:30 UT (01:09:00 UT)
  and from 23:49:30 UT to `PA2_LAST` (23:50:00 UT), and the engine refused it. At Tokyo from 1800-03-12 10:28:00 to 10:28:16 on its mean
  time, inside the minute the words name, and at Los Angeles from 2399-10-22 16:49:30 to 16:49:55 PDT, line 3, the
  inspector and the spoken list said `Pañcāṅga cycles: could not be computed`, so the card stated a limit its next
  minute contradicted. `pa2At` now asks such an instant itself (§3), and `Orrery.tsx`'s `exact` waits for its own
  answer. Unit (the C163 `it` on `pa2At`): at Tokyo `PA2_FIRST`, 10:28:00 and 10:28:16, and at Los Angeles 23:49:31
  UT, 23:49:55 UT and `PA2_LAST`, `pa2At` gives the instant itself, which the engine answers with cycles that hold it;
  10:28:20 at Tokyo and 23:49:29 UT at Los Angeles still ask their whole minute (01:10 and 23:49 UT). On the review's
  `pa2At` it failed at its first case (`PA2_FIRST` asked at 01:09:00 UT). e2e: the C146 step enters 1800-03-12 at
  Tokyo with the page's clock at 10:28:20 JST, so the instant is 01:09:20 UT (10:28:06 on the record's clock; the
  verify's probe on the review's build read `could not be computed` there), and expects line 3, the inspector and the
  spoken list to name kṣaya and vṛddhi, never a stand-in or the out-of-range words. Run J4-iqf3-f1-r1
  (`jaimini,instruments/karaka,instruments/orrery`; 3704 checks, 12 failures, all T-PERF: the MORPH frame's p95 9.5
  and 11.9 ms, the scrub frame's 8.3 to 8.8 ms, and their roll-ups; no budget changed): line 1 `1800-03-12 10:28
  UTC+09:18:46`, line 2 the probe's (`Elongation 190°39′ · Sun Mīna 0°11′ · Moon Kanyā 10°50′`), and line 3 `kṣaya:
  Kṛṣṇa Caturthī, Citrā, yoga Vyāghāta, Śubha · vṛddhi: yoga Vaidhṛti`; the inspector names those five with their
  sunrises, the two past vṛddhis (Śukla Pañcamī, Mṛgaśirā) and each cycle's end. Shots 201 and 203 were looked at.
- Line 3 (r2-36): where PA2 is not asked, line 3 names the nearer limit on line 1's clock with the reason, in full where
  it fits, else in short, titled with the full words. Line 4 is empty. The spoken list and Copy as text say the full
  words in line 3's place, and the inspector says them once (§3). Unit: Tokyo's record zone gives `from 1800-03-12
  10:28 UTC+09:18:46` (10:27 is not asked, 10:28 is), and Los Angeles gives `up to 2399-10-22 16:49 PDT`.
- The display's numerals (r2-17): `pa2OutWords` and `pa3OutWords` take the display's numerals for each figure. Line 2's
  spoken angles pass `angleSpoken` through `n.num` (§3). Unit: the Devanagari words equal `toNumerals` of the Latin ones
  and hold no Latin digit (`१८०० to २३९८`; `computed up to २३९९-१०-२३ ०५:१९ IST`). Line 2's spoken angles in Day and the
  Year's Sun also hold none (`Elongation ३५१ degrees ३५ minutes`, which the review's build wrote as `351 degrees`).
- e2e (r2-37): the C146 step at the range's first instant (Tokyo) reads line 3, its titles, the inspector and the
  spoken list, and expects no old words anywhere. The host step's Devanagari-numerals pass enters 1800-02-01 and reads,
  in Day and in Year, the readout's lines and titles, the dial's name, the spoken list, the inspector and the month
  table. It also reads the view's visible text with the rule line's source set aside (C23).
- Run j4-fix3-before used the review's sources with these checks: 4035 checks and 40 failures. The failures were:
  - The C146 step: line 3 `""` titled `""`. The inspector said `Kṣaya and vṛddhi not computed: the instant is within
    70 days of the supported range’s end`, and the spoken list said nothing (shot 305: no line 3).
  - The host step on 1800-02-01: in Year, `1800 to 2398` in Latin digits on the card, its title, the dial's name, the
    spoken list and the inspector. In both scopes, the inspector's old PA2 words with `70` in Latin.
  - The Jaimini and Kāraka arrows (IN-karaka).
  - T-PERF: the scrub frame's p95 above 8 ms in 19 of 38 (8.1 to 9.6 ms) and MORPH in 5 of 26 (8.8 to 11.3 ms), with
    their roll-ups, under a load of 5.5 to 9.9 with other lanes' runs alongside.
- Run j4-fix3-after used the fixed sources before line 2's spoken angles were fixed. It was stopped in the Orrery step
  to free its run slot. On 1800-02-01 the words were in Devanagari digits (`Kṣaya and vṛddhi are computed from
  १८००-०३-१२ ०६:३१ UTC+०५:२१:०७: the cycles need ७० days …`, `१८०० to २३९८`). The pass failed only on line 2's spoken
  angles (`Elongation 88 degrees 52 minutes`) and on the rule line's citation (`panchanga section 12.2`, C23). The first
  is fixed above. The second is set aside by the check, as `jaimini.mjs` and `sandhi.mjs` set aside a citation.
- Run j4-fix3-final used the sources as they stand here: 4048 checks and 27 failures, every one of them T-PERF. The
  scrub frame's p95 was above 8 ms in 14 of 38 (8.3 to 9.9 ms) and MORPH in 6 of 26 (8.4 to 10.4 ms), with their 7
  roll-ups, under a load of 4.5 to 8.2 with other lanes' runs alongside. No budget or timed test changed.
  - The C146 step passes. Line 3 reads `Kṣaya and vṛddhi: computed from 1800-03-12 10:28 UTC+09:18:46`, titled with
    the full words. The inspector and the spoken list each say the full words once. Copy as text is the spoken list's
    6 lines (5 before). Shot 305 was looked at: line 3 under line 2, line 4 empty.
  - The host step's 1800-02-01 pass reports `Latin: none` in Day and in Year. Shots 88 and 89 were looked at. In Day,
    line 3 reads `… computed from १८००-०३-१२ ०६:३१ UTC+०५:२१:०७`. In Year, the card reads `No amānta year: the instant
    lies outside १८०० to २३९८`, and the Māsa card has the full words. The rule line's `panchanga section 12.2` stays
    Latin.

### The fourth detail-QA fix pass (2026-12-18)

- SCOPE C173(b), the last askable minute (the third fix pass's verify): `pa2OutWords` named the end's last whole
  minute at or before `PA2_LAST`, 16:49 PDT at Los Angeles. From 23:49:55.2 to 23:49:59.99 UT line 1 read `2399-10-22
  16:49 PDT` and line 3 `Kṣaya and vṛddhi: computed up to 2399-10-22 16:49 PDT`, with nothing computed (the verify's
  probe: not askable at 23:49:56 and 23:49:59 UT). The end now names the clock's reading of `PA2_LAST` less a minute
  plus 1 ms, the last minute asked whole, as the start names the reading of `PA2_FIRST` plus a minute less 1 ms (§3):
  `16:48 PDT` at Los Angeles, `05:18 IST`. Unit (the C163 `it` on line 3's words): the end's words at Los Angeles;
  23:48:00, 23:48:59.999 and 23:49:55 UT asked, 23:49:56 and 23:50:00 UT not; at 23:49:56 UT line 1's head reads
  `2399-10-22 16:49 PDT` and the words do not name that minute; under Devanagari numerals `computed up to
  २३९९-१०-२३ ०५:१८ IST`. On the review's `pa2OutWords` it failed at the end's words (`16:49 PDT`).
- SCOPE C173(a), the spoken angles: the kit's `angleSpoken` writes the display's numerals itself, so `line2Spoken` and
  `yearSunSaid` no longer pass its words through `n.num` (§3). The C163 unit case on line 2's spoken angles is
  unchanged (Devanagari digits, none Latin); against an `angleSpoken` that writes Latin digits it fails
  (`Elongation 351 degrees 35 minutes`).
- Run k3-fix4 (panchanga, overview, transits and the Orrery, Kakṣyā, Strands, Kāraka and Sūryāntara steps, a partial
  run): 8534 checks and 37 failures. 20 are T-PERF (scrub and MORPH p95 of 8.1 to 10.7 ms, and their roll-ups). The
  other 17 expect IAST names (`Sun Makara`, `Guru`) and read English ones: `overview.mjs` ends on English labels, and in
  this order no later step sets IAST again as `library`, `shell` and `saved-chart` do in the full run. No budget or
  timed test changed. The host step's 1800-02-01 pass reports no Latin digit in Day and in Year. Shots 384, 612, 618
  and 655 were looked at.

## 13. The Year scope (PA3; phase 2A-4)

INSTRUMENTS T1-01 Year scope as built. Its two entry conditions hold: IR-PA3 landed, and the `kshayaFollows` rewording
(panchanga §12.2, the `MasaInfo.kshayaFollows` doc comment, IR-PA3 §9 R4, R9, R11) makes the flag mean the kṣaya
lunation itself, the two-saṃkrānti month: it keeps its `name` and `(name + 1) mod 12` is the dropped name.

### 13.1 The scope, its requests and its frame

- The title row carries a segmented `Day · Year` control before the frame's `Sky · Sun`; `Y` switches the scope (keymap
  row `orrery.scope`). The scope is the tab's (R-Q): the bus view's `segment` (`'year'`; Day when unset), so another
  tab, the Settings route and a cold mount keep it. A scope change is a cut: the two drawings share only the sign band.
- The record is PA3 `calendarYear(place, settings, year)` for the amānta year holding the view instant: the record with
  `start ≤ t < end`. The year asked is a lookup, never a calendar rule: the Caitra year of the instant's UT civil year
  from May to December, the year before from January to February, both in March and April (the Caitra start, the
  first new moon with the Sun in Mīna, falls in those months under every named mode, IR-PA3 §4.8); a record that does
  not hold the instant asks its neighbour (the year before when its `start` lies after the instant, the year after when
  its `end` does not), at most two steps. The answer is the first record asked that holds the instant, as soon as it
  lands, whatever the other year asked is doing: in March and April the year that holds the instant is drawn while the
  other still computes or has failed (`yearAnswer`; review 3: the card read both as one joint request, so it stayed
  pending until both landed, and a failed neighbour withheld a year that held the instant). It is pending while no
  landed record holds the instant and one asked still computes; withheld when none holds it and one asked failed.
  Outside the years 1800 to 2398 (IC §6) no record is asked; line 1 says `The
  amānta year is not computed: the instant lies outside the calendar years 1800 to 2398` (shorter `No amānta year:
  the instant lies outside 1800 to 2398`, the full words its title), and the inspector, the dial's name, the spoken
  list and the month table say the full words; `[` with no year before 1800 to ask announces the short ones. Each
  sets the years in the display's numerals (`pa3OutWords`; SCOPE C163: the review's build kept them in Latin digits
  under Devanagari numerals). A PA3 request that fails withholds the card (`Amānta year: could not be computed`), the
  companion beside.
- The Year is drawn in the Sky frame F1 only (INSTRUMENTS T1-01 Year scope: angle F1(λ☉)), the chart's orientation and
  direction as the Day's Sky frame. In Year the `Sky · Sun` control stays in its place, disabled (a disabled
  `fieldset`; its words in `--text-4`, no option marked and none checked, so the accessibility tree marks none either,
  both options titled `The Year scope is drawn in the sky frame`), so the `Day · Year` control beside it does not move
  when the scope changes (review 1: removing it moved `Day · Year` 93 px; review 2: Sky read as checked). `S` says `The Year scope is drawn in the sky frame`, and the tab's frame is kept for Day.
- Requests (R-R): in Year the card asks PA3 first (its candidates, then a neighbour), then PA2 at the instant for the
  inspector's day lines (§3); PA1 is not asked. The prefetch asks the same, PA3 first, for a tab whose scope is Year.
  The sign band (its twelve names at 500), the spokes and the legend's first place (`new moon` · `saṃkrānti spoke` ·
  `instant`) paint from no request, and nothing in them moves when a request lands. The spiral, its new moons, the
  month labels, the callouts, the centre's `amānta year`, the instant's mark, lines 1 to 4, the legend's second place
  (`adhika lunation`, in a year with an adhika month) and the Sun's sign at the instant wait for PA3 (the named
  exception, 200 ms). The Sun's sign turns 600 then (the last saṃkrānti at or before the instant is PA3's, §13.2): a
  change of weight at the name's centred anchor, which moves no text; INSTRUMENTS-PORT §6.7's list of the cold paint is
  asked to name it (review 2: neither it nor the legend's adhika item was named, and the item, inserted in the one row,
  moved every later item 60 px). Line 2 and the centre's `Śaka` year wait for the day record as well (the named
  exception, 350 ms): line 2's month clause reads the day record's month by sunrise (§13.4), so line 2 is pending
  (`Day record: computing`) until a record of this place holding the instant lands, never drawn first without the
  clause (a partial paint is a wrong paint, R-R). Known limit: where the day record keeps the birthplace mean time
  (astro-core §4.4, before the zone's standard time), the clock changes from the zone's to that mean time when the
  record lands, and the times already painted are named again on it (§9); a ruling is asked whether the Year's clock
  waits for the record there.

### 13.2 Geometry

- The body's column is the Day's (the dial 480, five line places, two legend places), so a scope change moves nothing
  outside the dial. At scale k: the sign band, its circles and its labels as the Day's Sky frame, the Sun's sign at the
  instant 600 (the last saṃkrānti of `sankrantis` at or before the instant; Mīna before the first; it waits for PA3,
  §13.1); the twelve saṃkrānti
  spokes, 1 px `--chart-frame` (`inst-fr`), on the sign boundaries from r 60k to the band's inner edge r 202k, each
  whole and drawn first, the same element before PA3 lands and after (R-R). Each label and callout PA3 places stands on
  a knock-out chip, the ground `STROKE_CLEAR` round its box (`orr-yr-ko`, `--bg-surface`), drawn over the spokes and
  under the band and everything else; the spokes pass behind the chips (`beneathChips`), as the Moon hand passes
  behind the tithi numerals' chips in Day. The review-3 build broke each spoke round the texts once PA3 had landed, so
  the spoke's element changed when PA3 landed and the cold switch's check found it moved (review 1 of the fix round).
  Where the chips leave a piece of a spoke shorter than `STUB` (8 px) between two of them, or between one and the
  spoke's end, a bridge chip in the same ground covers that piece (`orr-yr-br`: the piece's box grown 1 px), so no
  stray tick stands between two texts (review 1 of wave 3: 1982 at 1280 × 800, 3.75 px of the Meṣa spoke between the
  `Phālguna` label's chip and the `1.02 h before Mīna` callout's).
- The spiral: the Sun's longitude over the year, angle F1(λ☉), radius r = (60 + 130·(t − start)/(end − start))·k, one
  path per month through PA3's daily `sun` samples between its new moons and the series' Hermite value at each new
  moon (IR-SKY §2.4, the kit's `angleSeries`). The adhika month is a double 1 px stroke, ±1.5 px about its radius. The
  new moons, the months' bounds, are 3 px dots (r 1.5). The instant inside the year is a 3 px radius accent dot on the
  spiral, and the current month's run from its new moon to the instant is a 2 px accent stroke over its spiral (the
  elapsed share of the month, as the tithi's in Day).
- Each path, dot and spoke names a frame: the runs and the instant the radial time frame `year` (r 60k → 190k over
  start → end; T-TIME reads each vertex's radius back to its instant), the new moons, the spokes and the adhika
  strokes the Sky frame `dial` (T-ANG reads a dot's angle as λ☉ at its new moon, a spoke's as its sign boundary, an
  adhika vertex's as λ☉ at its instant, which the vertex also carries as `t`).
- The spiral's own check reads every point on both axes (`spiralOff`; INSTRUMENTS T1-01 Tests), since the kit reads a
  radial frame on its radius only. Its points: each vertex of a run, of the elapsed run and of an adhika stroke (its
  radius less the stroke's ±1.5 px `data-dr`), each new moon's dot and the instant's (`data-jd`). For each, t read back
  from the radius lies within 1 s of the point's instant, and the angle lies within 0.01° of F1(λ☉(t)). The scene
  counts the points read (`spiralRead`) and those off (`spiralOff`), the base's and the instant's. The `spiral` check
  (§13.6) fails on any point off and when none is read; the card's check probe reads the instant's points at the probe
  geometry, kept while the instant's count holds.
- The centre: `amānta year` (400 10 px) and above it `Śaka <n>` (600 12 px), the day record's `year.shaka` where that
  record's sunrise lies inside the year (between the year's first new moon and the next sunrise the day record is the
  last year's, and no Śaka is written). The era and the reckoning are Sanskrit terms in the label script, as the
  spiral's labels and the calendar lines write them (`शक १९४८` and `अमान्त year` under Devanagari labels, tagged
  `sa-Deva`; `Śaka` and `amānta` tagged `sa-Latn` otherwise; `year` English in every mode). The review-3 build wrote
  them in IAST among Devanagari month names (review 1 of the fix round).

### 13.3 Month labels and margin callouts

- Every month is labelled beside its own run in 500 10 px: its name in the label mode (`masaLabel`), `Adhika Jyeṣṭha`
  for the adhika month, and for the kṣaya month both names, the kept and the dropped one, `Pauṣa · kṣaya (Māgha
  omitted)` ⟨format⟩; never the next lunation (SSŚ 6; IR-PA3 §2.2 "Terms"). The term is in the label script with its
  tag, as the names beside it: `पौष · क्षय (माघ omitted)` under Devanagari (review 2: a Latin `kṣaya` among Devanagari
  names). A two-word label may stack (`Adhika` /
  `Jyeṣṭha`; `Pauṣa · kṣaya` / `(Māgha omitted)`), lines 14 px apart (the 10 px text's 12.1 px box and 1.9 px, so two lines stand ≥ 1 px apart).
- One margin callout per adhika and per kṣaya month: its decisive margin, the one of its two bounding new moons with the
  least `|hours|` in `margins` (the saṃkrānti nearest to changing the month's status), as the engine gives it,
  truncated, widest first: `new moon 4.48 h before` / `Mithuna saṃkrānti` (INSTRUMENTS T1-01's words; `saṃkrānti` in
  the label script, `संक्रान्ति` under Devanagari), or `after` for a negative `hours`; narrower forms `new moon 4.48 h`
  / `before Mithuna`, `4.48 h before Mithuna` (one line), `4.48 h before` / `Mithuna`, `new moon` / `4.48 h before` /
  `Mithuna`, `4.48 h` / `before` / `Mithuna` (its leader ends at the new moon's dot, which the legend names; review 2:
  no form said `saṃkrānti`, against INSTRUMENTS T1-01). A leader runs from 2.5 px off the new
  moon's dot to `STROKE_CLEAR` short of the callout. Its title states both of the month's margins, `hours` to 0.01
  and `arcmin` to 0.1′, truncated. The kṣaya label's forms: one line, two (`Pauṣa · kṣaya` / `(Māgha omitted)`), three
  (`Pauṣa · kṣaya` / `(Māgha` / `omitted)`).
- Placement, deterministic per record, box and names (`yearPlacement`; the last four kept, so the card's check probe
  and its drawing share one, keyed by the engine's record object, the box and the words placed with their measured
  widths: a cold mount or a new day record, whose names object is new but whose words are the same, places nothing
  again, and a face that arrives places again):
  1. Every label where it would stand alone, the adhika and kṣaya months' first, then the others, the inner months
     first in each: a reservation.
  2. The callouts, each at the least cost over its forms, 6 to 130 px from its new moon's dot every 2 px and 6°: the
     distance, + 12 per form narrower than the first, + 1000 per spoke other than its own it stands across (as an
     adhika or kṣaya label pays: a callout names one saṃkrānti, and on another's line its words read as that one's;
     review 2: 2018's `12.24 h after` / `Vṛṣabha` stood on the Mīna–Meṣa spoke at a cost of 40), + 50 for each reserved label
     (100 for an adhika or kṣaya one) it or its leader would displace. A place that displaces a label is taken only
     where every label it displaces still has a place clear of the callout, its leader and the labels moved before it
     (the veto), and an adhika or kṣaya label would not newly stand across a spoke. Those labels move there at once,
     so a later callout sees them. The tries, in order: no adhika or kṣaya label displaced, then any (with the veto
     each time), then the same two without the veto.
  3. The labels, each at its reserved place while that is still clear, else at its least-cost candidate again, clear of
     the texts placed and of the reservations still standing.
  Where this leaves a text out, the placement is made again with no adhika or kṣaya label displaced, then with no label
  displaced, and the one leaving the fewest out is kept. A label's places and their costs under the rules that read no
  other text are computed once per label and kept across the three tries (review 1: the veto alone made 1982 take
  1.9 to 3.1 s).
- A label's candidates lie along its run (33 places, ±40 % of the lunation about its middle) on either side, 2 px steps
  outward from the run, in each of its forms; cost = px slid along the run + px off it (+0.5 on the inner side) + 12
  per form narrower than the first + 3 per px nearer than 6 px to a spoke, or + 40 per spoke it stands across (that
  spoke passes behind its chip). For an adhika or kṣaya label the spoke costs 1000, so it stands across one
  only where no place clear of every spoke exists (review 1: `Adhika Jyeṣṭha` stood across the 30° spoke at a cost
  of 40); it stacks (`Adhika` / `Jyeṣṭha`) where one line would cross.
- Hard rules: inside r 202k − 3 px (the band); clear of the centre's box; 4 px clear of the spiral (the adhika strokes'
  offset added); 3 px from another label, 8 px between a label and a callout or two callouts, and never in a callout's
  column within one line pitch (the two would read as one block); no two texts side by side on one baseline (a line
  middle of each within half a line pitch, 7 px) nearer than 2 em (20 px), since they would read as one phrase (review
  1: a Devanagari label stood 16 px beside a callout's line, `ज्येष्ठ मिथुन`); a label's middle nearer its own run than
  any other run by 4 px (never read as a neighbour's); a callout 4 px clear of its own spoke (the one it reads with)
  and out of the hub inside r 60k; a leader crosses no spoke but its own, no run but at its new moon and the centre's
  box, and stands `STROKE_CLEAR` from every other text's ink: from its box in Latin, whose ink stays inside it, and
  `DEVA_INK` (1 px) further where the labels are Devanagari, whose ink runs up to 1 px past its box (review 3: 2018's
  `वैशाख` stood `STROKE_CLEAR` from a leader by its box and 1 px by its ink, its `ख` 0.8 px past the box). A larger
  clearance for every script moved callouts across another month's spoke at 1280: at 2.5 px 2018's `12.24 h after` /
  `Vṛṣabha` stood on the Mīna–Meṣa spoke again (review 2's case), at 4 px eight Latin renders of the sweep did.
  No text crosses a stroke: every label and callout stands on its knock-out chip, which keeps the spokes' ink
  `STROKE_CLEAR` from it (§13.2).
- A text no place clears is left out and counted (`yearLabelsLeft`, `calloutsLeft`), and never silently (ruling C21):
  line 5, which the Year leaves empty otherwise, names it in words, and so do the spoken list and Copy as text (after
  the instant's line) and the dial's name. The card's title row keeps about 40 px free beside its three controls at
  488 px, too little for a name, so the note stands on line 5 rather than in the card's note slot. Line 5's forms,
  widest first: `Not drawn, no clear place on the spiral: the label of Pauṣa kṣaya (Māgha omitted)`, `Not drawn: the
  label of Pauṣa kṣaya (Māgha omitted)`, `Not drawn: Pauṣa kṣaya label`, `Not drawn: Pauṣa kṣaya`; a callout left out
  reads `the margin of …` and `… margin`. Each token is titled with the spoken words: `Not drawn on the spiral, no place
  clear of the other texts and strokes: the label of Pauṣa, the kṣaya month (two saṃkrāntis, Māgha omitted). The month
  table names every month` (a callout's with its margins in words). Each month token carries what it names
  (`data-left`, `label:<i>` or `callout:<i>`), and the unit sweep holds every form to the placement. The e2e holds
  both counts at 0 for 2026 and 2018 at 1440 and 1280, in Latin and under `labels=hi`, and holds C21 for 1982 in Latin
  at 1280 × 800, 1366 × 768 and 1440 × 900: line 5 and the dial's name name a text exactly when the drawing leaves one
  out (Pauṣa's label in the words above), and Copy as text is the spoken list, the note with it. The sweep below
  measures text with the unit tests' measure, not the app's faces, and its bodies (607 and 468 px) are not the app's
  at 1280 × 800 (463 px) or 1366 × 768: in run S15-year-fix3-r1 the app placed 1982's Pauṣa at 1280 × 800 where the
  unit measure leaves it out. No render of the app is known to leave a text out, so in the e2e the C21 note's words
  are held by the unit tests alone.
- The app's faces (review 1 of the fix round: the 1982 render the app shows at 1280 × 800 was never swept): the e2e
  lists, for 1982, the texts standing across a spoke other than their own, and holds every spoke whole and every such
  text on its chip, in Latin at 1280 × 800, 1366 × 768 and 1440 × 900 and in Devanagari at 1280 × 800 and 1440 × 900.
  Runs S15-fix1-r1 and r2, Latin (spokes by the saṃkrānti they mark): at 1280 × 800 and 1366 × 768, the
  `Pauṣa · kṣaya` label across the Kumbha spoke (Makara–Kumbha), the `Phālguna` label across the Meṣa spoke, Pauṣa's
  callout `2.68 h after` / `Kumbha` across the Mīna spoke, and Adhika Phālguna's callout `1.02 h before Mīna` across
  the Meṣa and Vṛṣabha spokes; at 1440 × 900 the same but the `Phālguna` label, which stands clear. In Devanagari (run
  S15-fix1-r2), at 1280 × 800 and at 1440 × 900, the two callouts alone: `2.68 h after कुम्भ` across the Mīna spoke
  and `1.02 h before मीन` across the Meṣa spoke. Each is the placement's last resort (the costs above), and each
  stands on its chip, so no spoke's ink meets its text.
- Known limits (ruling C21: a text left out is named, never dropped silently; these cases stand on those terms), from a
  sweep of every adhika and kṣaya year 1900 to 2100 at Delhi, at both heights (607 and 468 px bodies) and in both
  scripts: 300 renders a mode (304 under RAMAN and YUKTESHWAR). Every margin callout is placed in every render. The
  unit test pins the Lahiri sweep, all 300 renders: nothing else left out, and no label or callout across a spoke
  beyond the Lahiri cases below. The other modes' figures are from a probe run of the same sweep (2026-12-12) and are
  not pinned.
  - Left out. Under Lahiri, one render: 1982 in Latin at 1280 leaves out its kṣaya label, Pauṣa. Under TRUE_PUSHYA,
    three: 1936's kṣaya Mārgaśīrṣa (Latin at 1440 and 1280) and 1955's kṣaya Pauṣa (Latin at 1280). RAMAN and
    YUKTESHWAR leave none out. Each is a kṣaya label, the longest label, in a year with an adhika month on either side
    of it, whose three callouts and two 600-weight labels fill the outer turns. Line 5 names each (C21). Review 1 found
    20 renders left out under Lahiri, among them every Metonic Adhika Jyeṣṭha year 1942 to 2037 (2018 lost Vaiśākha)
    and 1906 and 1925 (Phālguna).
  - An adhika or kṣaya label across a spoke, where no place clear of every spoke exists. Adhika Vaiśākha in Latin at
    1280, on the second turn, where a 30° sector is about 40 px wide: under Lahiri 1915, 1934, 1953, 1972, 1991, 2010,
    2056, 2075 and 2094; under RAMAN and YUKTESHWAR 1907, 1926, 1945, 1964, 1983, 2002, 2048, 2067 and 2086; under
    TRUE_PUSHYA the same but 2002, and 2029. A kṣaya label: under Lahiri 1963's Kārttika (both heights, both
    scripts); under RAMAN 1955's Mārgaśīrṣa (1280, both scripts) and 2096's Kārttika (both heights, both scripts);
    under YUKTESHWAR 1955's Mārgaśīrṣa (Latin at both heights, Devanagari at 1280) and 2096's Kārttika (both heights,
    both scripts); under TRUE_PUSHYA 1936's Mārgaśīrṣa (Devanagari, both heights) and 2096's (1280, both scripts). The
    label's chip keeps the spoke's ink off it.
  - A margin callout across a spoke other than its own, where no place clears every spoke. Under Lahiri, 20 callouts
    in 17 of 300 renders: Adhika Vaiśākha's at 1280 in 1934, 1953, 1972, 1991, 2010 and 2094 in Latin and the same but
    1953 in Devanagari; 1963's Kārttika at 1280 in both scripts and at 1440 in Devanagari; 1982's Pauṣa and Adhika
    Phālguna at 1440 in both scripts and at 1280 in Devanagari. Under TRUE_PUSHYA, RAMAN and YUKTESHWAR, 18 callouts
    each, all at 1280 but five at 1440: TRUE_PUSHYA's 1936 Mārgaśīrṣa (Devanagari) and 1955 Pauṣa (both scripts),
    RAMAN's 2096 Adhika Kārttika and YUKTESHWAR's 2096 Kārttika (Devanagari). Review 2 found 49 of 150 Latin renders
    under Lahiri at a cost of 40. `DEVA_INK` added two: 1963's Kārttika at 1440 in Devanagari under Lahiri, and 2096's
    under YUKTESHWAR. The callout's chip keeps the spoke's ink off it.
  - The month table, lines 3 and 4 and each run's title still name every month.

### 13.4 Readout, legend and words

- Lines (500 12 px), each fitted by its forms to the body's width less 2 px; line 5 is empty in Year but for C21's
  note of a text the drawing leaves out (§13.3):
  1. `Amānta year 2026-03-19 to 2027-04-07 · 13 lunations` (dates in the place's zone; each date's title the new moon's
     date and time; `to`, the word, never an arrow, ruling W3); shorter without `Amānta year`. `Amānta` is tagged
     `sa-Latn` and `year` is not.
  2. `2026-12-12 17:39 IST · now · Mārgaśīrṣa · Sun Vṛścika 26°14′` (`instant` when not following now; the month
     holding the instant; λ☉ from the series held inside the Sun's sign at the instant, truncated D°MM′); shorter
     without `now` / `instant`. From a new moon to the next sunrise the instant's month and the day record's (by its
     sunrise, the month the calendar lines, the day scroll and the inspector's day lines name) differ, and the line
     says so: `2026-06-15 10:00 IST · instant · Jyeṣṭha (day: Adhika Jyeṣṭha) · Sun Vṛṣabha 29°53′`. Its shorter
     forms drop `instant`, then the clause. Both month tokens carry the title `The instant's month is Jyeṣṭha, from its
     new moon at 2026-06-15 08:24 IST; the day's month by sunrise is Adhika Jyeṣṭha, the calendar lines' month`, and the
     spoken list says the same. Where the day's month is the kṣaya month the clause names it with its term, `Pauṣa
     (day: Kārttika kṣaya)`, the term titled `Kārttika, the kṣaya month (two saṃkrāntis, Mārgaśīrṣa omitted)`, and
     the month tokens' title and the spoken list say `the day’s month by sunrise is Kārttika, the kṣaya month (two
     saṃkrāntis, Mārgaśīrṣa omitted)` (Delhi 1963-12-16 08:30 IST; review 3: the clause said `(day: Kārttika)`, where
     the calendar lines tag that month kṣaya). `]` and `[` land there: at 2026-06-15 08:24 IST `Jyeṣṭha (day: Adhika Jyeṣṭha)`, at
     2026-05-17 01:31 IST `Adhika Jyeṣṭha (day: Vaiśākha)`. At any other instant the two months are one, and the
     line carries no clause (review 1:
     line 2 and the current row named the new month while the calendar lines named the old one, with no word why).
     In the kṣaya month the month reads as line 4 and the label name it, `Kārttika kṣaya (Mārgaśīrṣa omitted)`, shorter
     `Kārttika kṣaya`, each of its tokens titled `Kārttika, the kṣaya month (two saṃkrāntis, Mārgaśīrṣa omitted)`; the
     spoken list's instant line, Copy as text and the dial's name say `Kārttika, the kṣaya month (two saṃkrāntis,
     Mārgaśīrṣa omitted)` (review 2: a bare `Kārttika kṣaya`, and nothing spoken). Line 2 is pending until the day
     record lands (§13.1).
  3. The adhika months, each with its decisive margin: `Adhika Jyeṣṭha: new moon 4.48 h (10.7′) before Mithuna
     saṃkrānti`, joined by ` · `; shorter without the arc, then `Adhika Jyeṣṭha 4.48 h before Mithuna`, then the
     names alone; `No adhika month this year` when none.
  4. The kṣaya month: `Kṣaya month Pauṣa (Māgha omitted): new moon 2.68 h after Kumbha saṃkrānti`; shorter forms as
     line 3's; `No kṣaya month this year` when none.
  Each adhika and kṣaya token carries the month it names (`data-flag` `adhika:<i>`, `kshaya:<i>`, i the month's index),
  and the check holds them, in every form, to the engine's flags (T-EQ).
- Legend: the first place `new moon` · `saṃkrānti spoke` · `instant`, the same in every year and from no request; the
  second place `adhika lunation` in a year with an adhika month (it waits for PA3 with the double stroke it keys),
  empty otherwise; neither where the body is too short for the legend's places (1280 × 800). Nothing in the first place
  moves when PA3 lands (review 2: the adhika item inserted in one row moved every later item 60 px). Each Sanskrit word is its own `sa-Latn` run and the English word after
  it is untagged (`saṃkrānti` + `spoke`, `adhika` + `lunation`, 3 px apart); the centre's `amānta year` is likewise two
  texts, `amānta` (`sa-Latn`) and `year` (review 1: each was one `sa-Latn` run).
- The spoken list and Copy as text: the year's bounds, the instant's month and the Sun, the texts the drawing leaves
  out (C21, §13.3), each month in order with its new moons, its saṃkrāntis and its status, each margin of `margins` in words (`hours` to 0.01 h, `arcmin` to 0.1′),
  and the frame. The inspector's section (`Kṣaya and vṛddhi`) keeps the day's lines (§3) and adds the year's adhika
  and kṣaya months with their margins.

### 13.5 Interaction and the companion

- The companion gains, in Year, the amānta month table (`YearTable`, a panel before the day scroll; the Day panels stay
  under it, T-TRAD): Māsa, the opening new moon (date and time), the saṃkrāntis in the month (sign and date; two for
  the kṣaya month), and the status with its decisive margin, `adhika · 4.48 h before Mithuna`, `kṣaya · 2.68 h after Kumbha` over
  `Māgha omitted` (the sign tagged as the label script's sign names; the term in the label script with its tag,
  `अधिक · 4.48 h before मिथुन` under Devanagari, as the names; review 2: `अधिक ज्येष्ठ` beside a Latin `adhika`). Each
  date is a month-day (`06-15`) but the first date of the next civil year, which carries its year (`2027-01-08`; review
  2: `12-09` then `01-08`, the change of year unmarked). A date, a time, a saṃkrānti and each of the status's two parts
  (`adhika · 4.48 h`, `before Mithuna`) keep to one line, so an ordinary row is one line high at 1280 (review 2: every
  row wrapped there, `12-` / `20`). An adhika name may take two lines (`Adhika` / `Jyeṣṭha`), as its row's status
  does, and the one date that carries its year may stand under its time (`2027-01-08` / `01:54`) or its sign, so the
  table's narrowest width fits the panel and its bleed at 1280; that row may then be two lines high (fix round 2: kept
  on one line, the two pushed the table 8 px and then 3 px past the panel). At 1440 every ordinary row is one line.
  The table and its pending words (`Amānta year: computing`) stand in one box (`.orr-yt-b`) as high as the tallest
  table drawn, a kṣaya year's (1982: thirteen lunations, two adhika months and a kṣaya one), so PA3 landing moves
  nothing under it (R-R; review 1 of the fix round: the pending line was one line high, and the day scroll below
  moved 308 px when the table replaced it). That is its caption (19 px), its header and thirteen 25 px rows, and the
  kṣaya month's second saṃkrānti line (18 px): 387 px at 1440. At 1280 each adhika month's status takes a second line
  and the kṣaya month's status three, the last its `omitted` line (15 px): 438 px. The first fix held an adhika
  year's table (2026: 369 px and 405 px), and 1982's stood 18 px and 33 px past it (run S15-fix1-r1). A shorter
  table leaves the rest of the box under its last month: 43 px at 1440 and 94 px at 1280 in a 12-month year with no
  second line; 18 px and 33 px under 2026's. A Devanagari name or sign in the table takes no line height of its own
  (the view's line grid, U5 q1, as in the limb list and the calendar lines), so a row is 25 px in both scripts and the
  arithmetic holds under `labels=hi` (run S15-fix1-r2: the Devanagari rows stood about 27 px, and 1982's table 25 px
  past the box at 1440 and 14 px at 1280). The e2e holds 1982's table inside its box at 1280 × 800, 1366 × 768 and
  1440 × 900 in Latin, and at 1280 × 800 and 1440 × 900 in Devanagari. The kṣaya month's status cell takes ruling C35's sentence after its margins in its title. A row's cells stand on their first line's baseline, so a date beside a Devanagari
  sign name lines up with the new moon's (fix round 2: top-aligned, the taller face set it 1.5 px lower). The adhika
  month's Saṃkrānti cell and an
  ordinary month's Status cell are the shared `None` token, each with its title: `No saṃkrānti in this lunation:
  adhika`, and `One saṃkrānti in this lunation: neither adhika nor kṣaya` (review 1: a bare `—` and a bare `4.48 h`).
  The caption reads `2026-03-19 06:53 IST to 2027-04-07 05:21 IST · 13 lunations`. The names in the Māsa column, the header and the caption
  share one inset (review 1: the names stood 4 px right of both). The table bleeds 6 px either side, as the
  prototype's `.ytable` and the limb rows (`.limbs .limb`), so a row's wash and rule stand in that gutter, the first
  glyph 4 px after the rule, and its rules stay on the text's edges (review 2: the 2 px rule lay over the first letter,
  in the table and in the limb list). The header is the app's table header (`.data-table thead th`: 500, `--text-3`,
  nowrap, on a `--line` rule), the body's rules `--line-faint` (review 2: 400 on a faint rule).
- The calendar lines (`DayParts` `KshayaMonthTag`: the Pañcāṅga view's Amānta row and the Today line, Home's too)
  tag the kṣaya lunation with the one term `kṣaya` (`क्षय`), never `kṣaya follows` (ruling C35; U5.md, Flags are
  words): the two words read as a kṣaya month still to come. The tag's title, one sentence everywhere
  (`kshayaMonthTitle`): `Two saṃkrāntis fall in this lunar month, so it is the kṣaya māsa; the name Māgha is dropped
  from the year (almanacs differ in which name they drop).`, the dropped name the engine's (the month after the kept
  one) in IAST in every label mode. The Year's label keeps its own words (`Pauṣa · kṣaya (Māgha omitted)`, §13.3),
  with the same term. The panchanga e2e renders the tag on a kṣaya-month date (Chennai 1983-01-29, Pauṣa) at 1440 and
  1280 in IAST and Devanagari: the term as its whole text, its title, script, one line and its gap to the name.
- The rows' marks compose: the current month (the instant's, `.cur`) keeps its accent frame when focused (`.fx`, the
  bar in `--accent-line` added) or revealed (`.rv`, the hover wash `--bg-hover` added, as the prototype's
  `.ytable tr.rv`; review 1 of the fix round: the accent wash and accent bar were the prototype's selection); review 1
  found the first ↓ hid it. The frame's two lines are drawn on the cells, inset 6 px at the table's two ends as every
  rule is, so they end where the rules end; only the focus bar stands in the gutter (review 3: drawn as the row's box-shadow, the frame spanned the 6 px bleed
  and ran 6 px past every rule at both ends). The rows' rules above and below the frame give way to it (transparent),
  so its two lines read alike. Every cell is a table cell abutting the one before, so a rule and the frame run whole
  across the row: the adhika and kṣaya names' class is the table's own (`orr-yt-st`), as the shell's `.st` (the status
  bar's item, `display: inline-flex`) made those names flex boxes in anonymous cells, shrink-wrapped, and the frame
  stopped 11 px short of the New moon cell at 1440 (run S15-year-fix3-r1's shots; the e2e reads the frame from device
  pixels). The frame is a deliberate departure from the app's current row (`tr.current`: the
  accent wash and 600) and the prototype's (`.ytable tr.cur td.nm`: the name in the accent at 600): here a wash is
  the REVEAL's mark, 600 is the adhika and kṣaya names' weight, and a name in the accent alone would make colour the
  only signal (review 3 asked for the delta). The focus and the hovered row are a month of a record (`MonthRef`: the
  record's start and the month's index), so a change of record drops them on the spiral and in the table alike
  (review 3: the view kept a bare index, so after ↓ and a change of year the table marked that index's row of the new
  year while the spiral marked none). From a new moon to the next
  sunrise the day record's month (by sunrise) is also marked (`.day`, its name underlined dashed in the accent, and a
  screen-reader `, the day's month by sunrise`), each row's title saying which month it is (§13.4 line 2).
  T-LINK both ways: a row hovered washes its run on the spiral (a 7 px wash on the run, the accent at 22 %); a run or a
  label hovered marks its row (`.rv`); ↑ / ↓ in Year move the month focus (`.fx` on its row; on the spiral two 1 px
  edges in the accent's line, WASH_HALF (3.5 px) either side of the run, nothing between them: told apart from the
  REVEAL's wash by form, not tint alone; review 2), announced with the month's name, bounds and status;
  the first press focuses the instant's month, each later one the month before or after (held at the year's ends).
- The pointer in Year hovers only: the scope draws no hand, so there is nothing to drag (the instant moves by the keys,
  Play and the view's date field). Each new moon dot and the instant's dot carry their instant (`data-jd`), each run
  and label its month (`data-month`), each wash its month (`data-sel`), for the e2e's reads.
- Keys in Year: ← / → an hour, ⇧← / ⇧→ a civil day, Space, N as in Day; `[` / `]` the previous or next new moon of
  the record (PA3's own instants: the latest month start before the instant, the earliest after it or the year's
  `end`); `[` at the year's first new moon asks the year before and lands on its last month's start once it answers;
  `S` as §13.1; `Y` back to Day.
- Reduced motion: as Day (Play in whole days); the scope change is a cut in both.

### 13.6 Checks (fail closed)

- The record: the months tile `[start, end)`; 12 + adhika − kṣaya months; 12 saṃkrāntis ascending, Meṣa to Mīna;
  per month, its saṃkrāntis in `(start, end]` from `sankrantis`: 0 ⇔ `adhika`, 2 ⇔ `kshayaFollows` (panchanga §12.2);
  an adhika run crosses no spoke (its λ☉ at its two new moons in one sign); the series' value at every saṃkrānti on
  its sign boundary within 1e-4°; the series within `MAX_ERROR_DEG`.
- The drawing: J + 1 new moons, 12 spokes, J runs, no instant of a run outside the series, and the spiral's own check
  on both axes (§13.2): no point off, and at least one read.
- The day's month (`daymonth`, `year month = day month`): PA3's month at the day record's sunrise is the day record's
  amānta month (`masa.amanta`: its name, adhika and kṣaya flags), so the line 2 clause and the `.day` row name what the
  calendar lines name. The unit test holds it for each 2026 new moon's day, the day before and the day after, and
  about the kṣaya months of 1963 and 1982.
- Lines 3 and 4 name exactly the engine's adhika and kṣaya months in every form (the rule line's `readout = engine
  months`, a check of its own name: PA2's `flags` check stays beside it for the inspector's day lines, and two checks of
  one name would share a key in the rule line).
- Any failure withholds the card (the companion beside), as in Day.

### 13.7 Evidence (2026-12-12)

- Unit tests (`test/ui/instruments/orrery.test.ts`): 54 passed, 14 of them the Year's (§13.1 to §13.6: the spiral's
  radius within 1e-9 at every vertex; the adhika arc across no spoke for 2026 Lahiri and Raman, 1963, 1982 and 2029;
  2026 Delhi Lahiri `Adhika Jyeṣṭha` with 4.48 h (10.7′) before the Mithuna saṃkrānti; RAMAN, YUKTESHWAR and
  TRUE_PUSHYA's Adhika Āṣāḍha (derived); 1963's kṣaya label by both names; 1982's three flags in every form; T-FAIL;
  the checks' own names; the placement; the instant, the wash and the month under a point; T-LINK's washes along at
  least half of every run; T-PERF's kept placement; S15-A3 bare; the requests). One more pins §4's span bound at the
  E2E Chennai place on 2027-02-16. The fast check (the project typecheck, lint, the unit tests and the related tests)
  passed on every changed file, apart from type errors in other lanes' files (§11).
- e2e run S15-year-e2e-r1 (`panchanga,instruments/orrery`) found three faults, each fixed and pinned by a unit test:
  1. ↓ did not focus the adhika month or the inner turns. Their wash, cut segment by segment round the labels, kept
     no piece of 1.5 px or more; the wash is now joined into runs before that minimum applies.
  2. The rule line kept stale chips in Day after Year. Two checks were named `flags`; the Year's is now `months`.
  3. The Year's first paint was 130.7 ms at 1440 and 123.1 ms at 1280, and its scrub frame 27.8 and 26.3 ms. The
     placement was keyed by objects new at each mount; it is now keyed by the record, the box and the words placed.
- Run r3: the Year step held every check (the lines at Howrah 2026-06-01 12:00 IST, T-EQ, the spiral's 12 spokes,
  12 runs, the adhika's double stroke, 14 new moons and the instant, T-TRAD's 13 rows before the day scroll, T-LINK
  both ways, ↓ ↓ ↑, `]` to 2026-06-15 08:24 IST and `[` to 2026-05-17 01:31 IST, every label and callout placed with
  no overlap, crossing or clip at 1440 and 1280 in light and dark and under Devanagari, R-Q across views and tabs).
  The Year's first paint was 73.3 ms (1440) and 70.4 ms (1280), its scrub 12.5 and 12.1 ms, 202 nodes. The cold view
  switch p95 into Year was 78.3 and 75.6 ms (≤ 150). The month table's rows, the names, the Year's checks and the
  inspector's lines were then kept per record, and the zone names per instant (`names.ts`).
- Run r4: the Day's first paint p95 was 29.2 ms (Sky, 1440), 28.6 ms (1280), 30.6 and 30.4 ms (Sun). Before those
  changes it was 54.3 ms. The Day's scrub was 6.4 to 6.7 ms and its MORPH 3.2 to 3.7 ms. The Year's T-PERF step then
  withheld its card at 2027-02-16 07:48 IST (the E2E Chennai place). The cause was §4's span bound: the day record's
  Viṣkambha starts 0.08 ms before the yoga cycle's end, and that element opens the next cycle. The bound now allows
  1e-6 d on both sides.
- Run r6, after that fix and with the names keyed by the day record's country and offset only (§9): the Year step held
  as in r3. The Year's first paint p95 was 36.6 ms (1440) and 39.6 ms (1280), and its scrub 7.6 and 8.0 ms. The cold
  view switch into Year was 48.1 and 51.2 ms, and into Day 40.7 and 39.7 ms. The Day's first paint was 27.6 to 29.9 ms,
  its scrub 6.3 to 6.4 ms and its MORPH 3.2 to 3.3 ms. The near-boundary and polar fixtures held. Under
  `labels=hi` and reduced motion the Year's scrub was 8.1 to 8.5 ms, over its budget. Two of the Pañcāṅga step's
  checks read the limb list at the real clock's time of day on 2026-11-21 (05:17 IST in r6), after the kṣaya Dvādaśī
  had ended. That step now fixes the clock at 12:00 IST while it reads them. In the Year the Day's lines are no
  longer formatted, and the record's own spoken lines are kept per record (`yearSpokenRec`), about 0.7 ms a step in
  node.
- Run r8, with those three changes (`panchanga,instruments/orrery`; 1261 checks, 14 failures, load 2.0 to 8.8): the
  kṣaya day's two chips and their gaps held, and the Year step held as in r3. The Year's first paint p95 was 39.2 ms
  (1440) and 41.6 ms (1280), and its scrub 7.6 and 7.4 ms at load 2.5 to 3.1. The cold view switch into Year was 50.2
  and 43.9 ms. The Day's first paint was 18.1 to 31.2 ms, its scrub 3.7 to 6.6 ms and its MORPH within budget. Its 11
  Orrery failures are all the Year's scrub in the state-coverage modes, at load 5.2 to 8.8: 8.2 and 8.5 ms
  (`labels=hi`), 8.7 and 8.7 ms (unknown time), 8.1 ms (polar, 1280) and 8.2 and 8.3 ms (reduced motion). The Day,
  measured in the same modes at load 2.8 to 6.4, stays 6.2 to 6.6 ms. The Year's scrub stands about 1 ms above the
  Day's at a like load; the layout and state take 0.1 ms in node, and the cause of the rest is not found. The budget is
  unchanged; the lead re-measures on a quiet machine. The other three failures are not the Orrery's (§11).

### 13.8 Review-1 fix round of the Year (2026-12-12)

Each finding was reproduced before it was fixed; the spec deltas are in §9 and §13.1 to §13.6.

- Zone names (§9): every instant took the day record's offset. A London year now names 2026-06-15 03:54 `BST` and
  2026-12-09 00:51 `GMT`, and São Paulo 2018 `UTC−02:00` in January and `UTC−03:00` in June (unit test).
- Placement (§13.3): reproduced at 2018 (the callout took Vaiśākha's only place) and in 20 of 300 Lahiri renders.
  After the veto, the beside-on-baseline rule, the adhika and kṣaya spoke cost and the kept candidate costs, the sweep
  of 1900 to 2100 at Delhi leaves one Lahiri render with a label out (1982, Latin, 1280), four under TRUE_PUSHYA and
  none under RAMAN or YUKTESHWAR; no render has an audit problem (§13.3's known limit lists every case). Placement time
  in node, under load from other agents: 2026 about 20 ms, 2018 about 25 ms, 1982 75 to 185 ms (the veto before the
  kept costs: 1982 1.9 to 3.1 s); the sweep averages 28 ms a render (Lahiri) and 37 ms (TRUE_PUSHYA).
- Unit tests (`test/ui/instruments/orrery.test.ts`, 65 passed, 24 of them the Year's): the adhika strokes at
  r(t) ± 1.5 px and F1(λ☉(t)) within 1e-9, one each side; the spiral's own check on both axes at 2026 Lahiri and
  Raman, 1963 and 1982, at both heights (every point within 1 s and 0.01°; 455 points in 2026), and its T-FAIL (a point
  1 px out, a point turned 0.02°, a point with no instant, nothing read); `daymonth` on 50 days about the new moons
  (2026, and the kṣaya months of 1963 and 1982) and its T-FAIL; line 2 at Howrah 2026-06-15 10:00 IST, `Jyeṣṭha (day:
  Adhika Jyeṣṭha)` with its title and the spoken clause, lines 1, 3 and 4 the record's kept objects; line 1's `to`, the
  legend's and the centre's tags; the placement at both heights in both scripts, 2018 added (1982 Latin 1280 pinned as
  the known limit); the Lahiri sweep pinned to its known cases; no adhika label across a spoke (2026 Lahiri and Raman,
  1963, 1982, 2029; 24 labels); no two texts side by side on one baseline within 20 px (2026 in both scripts, 2018,
  1982). The fast check passed on every changed file but the project typecheck, whose only errors are in
  `test/ui/instruments/river.test.ts` (another lane's).
- e2e run S15-year-fix1-r1 (`panchanga,instruments/orrery`; 1277 checks, 4 failures, load 4.3 to 5.8): the Year step
  held the frame control disabled in place (the `Day · Year` control at x 214.3 px in Day and in Year), the spiral's
  own check (473 points read, 0 off), the status `adhika · 4.48 h before Mithuna`, the current row framed at rest (2
  insets) and under the first ↓ (3), every label and callout placed in 2026 and 2018 at 1440 and 1280, light and
  dark, and under Devanagari. Three failures were the step's own expectations, since corrected: the caption carries
  the new moons' times, and `]` and `[` land between a new moon and the next sunrise, so line 2 carries the day clause
  (`2026-06-15 08:24 IST · Jyeṣṭha (day: Adhika Jyeṣṭha)`, `2026-05-17 01:31 IST · Adhika Jyeṣṭha (day: Vaiśākha)`) and
  the `.day` row is the month before. The fourth is §11's `ui/RuleLine.tsx` numerals (`5 checks`). The Year's first
  paint p95 was 39.0 ms (1440) and 40.7 ms (1280), its scrub 7.0 and 7.1 ms, 211 nodes; the cold view switch into
  Year 48.3 and 40.1 ms; the state-coverage modes (`labels=hi`, unknown time, polar, reduced motion) held with no
  failure. Shots: `orrery-year-table-cur`, `orrery-year-table-cur-fx`, `orrery-year-newmoon-day-card`,
  `orrery-year-2018-card`, `orrery-year-deva-card`.
- e2e run S15-year-fix1-r3 (`panchanga,instruments/orrery`; 1281 checks, 2 failures, load 2.3 to 3.5), with those
  expectations corrected and the frame's rules given way: every Year check held, with the None tokens' titles, the one
  inset (552 px for the caption, the header and the names), `]` and `[` with their day clauses and `.day` rows, and no
  U+2192. The shot `orrery-year-table-cur` shows the frame's two lines alike. The Year's first paint p95 was 35.8 ms
  (1440) and 35.9 ms (1280), its scrub 6.9 and 7.0 ms, 211 nodes; the cold view switch into Year 46.9 and 48.2 ms; the
  four state-coverage modes held. The failures are not the Year's: §11's `ui/RuleLine.tsx` numerals, and the Day's
  T-IDLE screenshots (0 mutations and 0 frames over 3 s, the first capture unsettled, 855 pixels up to 28 levels apart
  across the whole card, a raster difference; it held in r1).

### 13.9 Review-2 fix round of the Year (2026-12-12)

Each finding was reproduced before it was fixed, by a unit test, an e2e check or a shot that failed on the old code;
the spec deltas are in §6, §9, §11 and §13.1 to §13.5.

- R-R (§13.1, §13.4): the sign band and the legend's first row paint from no request: the same anchors with no record
  and with the 2026 record (unit test). The adhika key stands on the legend's second row, and only the Sun sign's
  weight (500 to 600) waits for PA3, a named exception requested of PORT §6.7 (§11).
- The kṣaya month (§13.4, §13.5): line 2 names the omitted month, with its title, and the spoken list says it (1963
  Kārttika, Mārgaśīrṣa omitted; 1982 Pauṣa, Māgha omitted). The calendar lines' tag reads `kṣaya (Mārgaśīrṣa
  omitted)`, the same month as line 4 (unit test at 1963-12-01 and 1983-01-29).
- Scripts (§13.3, §13.5): the status terms are in the label script, in the labels and in the table (`अधिक`, `क्षय`,
  tagged `sa-Deva`; unit test and e2e).
- Callouts (§13.3): a callout across another month's spoke costs 1000. Under Lahiri, 1900 to 2100 at Delhi, 9 of 150
  renders keep one (49 before), each listed as a known limit and pinned by the sweep test. The widest form says
  `saṃkrānti`.
- Zone names (§9): from the place, not from the day record: `IST`, `BST` / `GMT`, and a fixed LMT `UTC+05:53:15`
  (unit test).
- The table (§13.5): a month-day, with the year on the first date of the next civil year (`2027-01-08`). Dates, times
  and status parts stay on one line. Adhika names and the date that carries its year may wrap, and the cells share a
  baseline. The header is 500 on `--line`. The bleed and gutter put the focus rule 4 px before the first glyph, in the
  table and in the limb list.
- The spiral's focus is two 1 px edges and the REVEAL a 7 px wash (§13.5); in Year no frame radio is checked, in the
  DOM or in the accessibility tree (§13.1); §6 has eight rows.
- The e2e now covers the following in Year: Space, ⇧→ / ⇧←, Copy as text and T-IDLE; 2018 under Devanagari at both
  widths; the table's lines and width at both widths, in both scripts. The motion step covers the scope cut both ways,
  reduced and not, and Play in whole days in Year. The cold view switch checks that each run asked its series after the
  press. In review 2 every run was served from the cache. In the first run of this round no run asked: T-PERF's scrub
  had left the instant fixed, so the later now changed nothing.
- Unit tests: `test/ui/instruments/orrery.test.ts`, 72 passed. The fast check passed on every changed file; its last
  typecheck failed only in `test/ui/instruments/karaka.test.ts`, another lane's file.
- e2e runs S15-year-b2fix-r4 and r5 (`panchanga,instruments/orrery,instruments/orrery.motion`; load 9 to 22). In r4
  every Year check held but one: the table stood 2.7 px past the panel's bleed at 1280. Since then the date that
  carries its year may stand under its time. In r5 (1349 checks) every Year check held:
  - the table within the bleed at both widths in both scripts (0 px), every ordinary row one line high at 1440;
  - one inset, 552 px;
  - the focus and REVEAL rules 4 px from the first glyph, in the table and in the limb list;
  - Space, ⇧→ / ⇧←, Copy as text (18 lines) and T-IDLE in Year;
  - the scope cut both ways, reduced and not, its last frame the cold render's, and Play in whole days in Year.
  Perf and the cold switch:
  - the cold view switch asked its series in 80 of 80 runs, Day and Year, in both runs;
  - the switch's p95 into Year was 34.7 ms (1440) and 33.7 ms (1280) at load 12 (r4), and 118.4 and 83.0 ms at load
    15 (r5); into Day 51.2 and 46.6 ms (r4) and 61.4 and 57.2 ms (r5);
  - the Year's first paint p95 was 24.6 to 28.1 ms, 211 nodes;
  - the Year's scrub was 6.6 and 6.1 ms in r4, beside Sky's 6.6 and 6.5 and Sun's 6.4 and 6.3 at load 10 to 12; in r5
    it was 6.4 and 8.2 ms (load 13 and 15), beside Sky's 6.1 and 6.3 and Sun's 6.5 and 6.2 (load 10 to 13). The Year
    adds no scrub cost that these runs can tell from the load.
  The failures are not the Year's:
  - §11's `ui/RuleLine.tsx` numerals (`5 checks`);
  - the kit's new check that the MORPH's frame at p = 1 matches the cold render, which fails on the Day's Sky ⇄ Sun
    MORPH (§11);
  - scrub and MORPH p95s over 8 ms at load 14 to 22, for the lead's quiet-machine re-measure (no budget changed).

### 13.10 Review-3 fix round of the Year (2026-12-12)

Each of review 3's 22 findings was checked first, by a unit test, an e2e check, a shot or the code. The deltas are in
§3, §11, §13.1, §13.3, §13.4 and §13.5.

- The kit's rule-line numerals (findings 1, 4 and 10): `ui/RuleLine.tsx` line 94, ruling C23. This is requested of
  IK (§11), and the check still fails on `5 checks`.
- The current month's frame (2, 9): it is drawn on the cells, inset as the rules are (§13.5). The first run's shots
  then showed both lines 11 px short of the New moon cell at 1440 (21 px in Devanagari), although every computed end
  lay on a rule. The cause was the shell's global `.st`, which made the adhika name an inline flex box. The class is
  now the table's own (`orr-yt-st`). The e2e reads the frame's lines from device pixels, and holds every cell to be a
  table cell abutting the one before.
- The record in March and April (3): `yearAnswer` (§13.1). The year that holds the instant is drawn as soon as it
  lands, whatever its neighbour is doing.
- C21 (5, 11): line 5, the spoken list, Copy as text and the dial's name name a text the drawing leaves out (§13.3,
  §13.4). A unit test holds this for 1982 under Lahiri and for 1936 and 1955 under TRUE_PUSHYA, in four forms.
  The e2e holds C21 as an invariant for 1982 at 1280 × 800 and 1440 × 900. No render of the app is known to leave a
  text out (§13.3).
- The kṣaya month's words on the calendar lines (6): these are held at `kṣaya follows`, and the change is requested
  as one, with its model, test and U5 words (§11, §13.5).
- The MORPH band (7) and reduced-sky (8): §11's diagnosis is corrected. Both are the Day's, left to the Day's owner
  with IK.
- The month focus across a change of record (12): `MonthRef` (§13.5).
- Line 2 (13): the day clause gives the day's month status, with the kṣaya month's omitted month. For example
  `Pauṣa (day: Kārttika kṣaya)`, titled `Kārttika, the kṣaya month (two saṃkrāntis, Mārgaśīrṣa omitted)` (unit test
  at Delhi 1963-12-16).
- The readout's key words (14): these stay IAST in every label mode (§3, U3 §4).
- A leader's clearance (15): `STROKE_CLEAR` from a text's box in Latin, plus `DEVA_INK` (1 px) in Devanagari
  (§13.3). A unit test holds every leader of 2018, 2026, 1963 and 1982 at both heights, at least 24 leaders.
- The current row's grammar (16): the delta from `tr.current` and the prototype is written (§13.5).
- The kṣaya-month tag in the e2e (17): the panchanga e2e renders it at Chennai 1983-01-29, in IAST and Devanagari,
  at 1440 and 1280. Its first shots read `kṣayafollows`, because a flex chip drew no white space between its runs. The
  chip now keeps its word space as a column gap, and the e2e measures that space: 2.5 px.
- The perf figures (18) are advisory: they were measured under load, and no budget was changed.
- INSTRUMENTS.md's Year frames (19): the state-coverage step's title now names the Year. The document itself is
  requested of the lead (§11).
- ← / → and T-DIR in Year (20): ← and → move the instant an hour across the new moon of 2026-06-15 and back, and line
  2 and the current row move with it. T-DIR turns the Year as the Sky frame.
- The sweep (21): §13.3's known limits are rewritten from the pinned Lahiri sweep (300 renders) and the probes of the
  other modes.
- The double placement (22): the probe places at the mount's geometry once it is known. A record already cached at
  a cold mount was still placed at the probe box for its first frame; since review 2 of wave 3 the card reads the
  mount's box in a layout effect before the first paint (the state a `ResizeObserver`'s report sets renders after
  it), so that record is placed, checked and noted at the mount's box from its first frame (§12, review 2 of wave 3's
  fix round).
- Copy as text: the 1982 copy left the button saying `Copied` when the Overview tab opened within its 1.2 s, so the
  T-IDLE copy found it not at rest (run r1). Each copy in the e2e now waits for the button to come back to rest.
- Unit tests: `test/ui/instruments/orrery.test.ts`, 76 passed. The fast check passed on every changed file.
- e2e runs S15-year-fix3-r1 and r2 (`panchanga,instruments/orrery,instruments/orrery.motion`).
  - r1: 1377 checks, 5 failures. Two were this round's own e2e: the C21 check then expected 1982 to leave a label out
    in the app, and the T-IDLE copy found the button not at rest. Both are fixed above. The other three are not the
    Year's: §11's rule-line numerals, and the Day's Sky ⇄ Sun MORPH at p = 1 (§11).
  - r2: 1388 checks, 3 failures, all not the Year's: §11's rule-line numerals (`5 checks`); morph-sky, with 2253
    pixels in the band 0 to 7 px of the capture, as §11's corrected diagnosis says; and morph-sun, with 2264 pixels.
    reduced-sky held in r2.
  - In r2 every Year check held:
    - the frame unbroken in device pixels at 1440 and 1280, in Latin and Devanagari, and under the focus rule;
    - every cell abutting the one before;
    - the kṣaya-month tags, 2.5 px between their words, in both scripts at both widths;
    - ← / → across the new moon;
    - T-DIR in Year;
    - the month focus across a change of record;
    - C21 for 1982 at both sizes (nothing left out, nothing named);
    - Copy as text at rest before and after each press;
    - the cold view switch asked its series in 80 of 80 runs, into Day and into Year;
    - the scope cut, reduced and not.
  - Perf in r2, at load 5.8 to 9.0: the Year's first paint p95 was 25.4 ms (1440) and 25.7 ms (1280), with 211 nodes,
    and its scrub 6.0 and 5.8 ms, beside Sky's 6.2 and 6.3 ms and Sun's 6.2 and 5.9 ms. The view switch p95 was 45.5
    and 50.4 ms cold.
  - Shots, looked at after the fixes: the table's frame is whole (141, 142, 156); the kṣaya-month tags are spaced
    (38 to 41); 1982 at 1280 × 800 has Pauṣa placed (154).
