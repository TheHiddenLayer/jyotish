# IN-suryantara: T1-10 Sūryāntara Dial as built (S16)

Status: written by Wave 2A package S16 (phase 2A-3; `docs/plan/INSTRUMENTS-PORT.md` §6.8). It is the display-spec
delta of the Sūryāntara Dial for INT to fold into `docs/plan/DESIGN.md` and `docs/spec/display.md` (2B). It builds
INSTRUMENTS.md T1-10 as amended by R15, R-H, R-K, R-R and R-U. Where this file says more, it records a decision the spec
left open. Where it says otherwise, §9 states the delta and why, and that delta was written before the code.

| What | File |
|---|---|
| Model: the dialled grahas, the arcs as drawn, the birth day's flags, lanes and capsules, the words, the checks | `src/renderer/src/instruments/suryantara/model.ts` |
| Pure layout: radii, the bezel, captions, tracks and lanes, arcs and end ticks, marks, chevrons, label placement, the hover state | `src/renderer/src/instruments/suryantara/layout.ts` |
| Requests: SU1 per graha, GO4 with SU2 (60-day buckets in Transit), Transit's chart; the cycles known per tab | `src/renderer/src/instruments/suryantara/requests.ts` |
| View model: landed sources → draws, the motion table's cells, the spoken list, the almanac, the layout's input | `src/renderer/src/instruments/suryantara/view.ts` |
| Keys | `src/renderer/src/instruments/suryantara/keys.ts`; rows in `src/renderer/src/shell/keymap.ts` (group `Sūryāntara Dial`) |
| The card, the motion table, the almanac | `src/renderer/src/instruments/suryantara/SuryantaraDial.tsx` |
| Host | `src/renderer/src/views/Strength.tsx` (segment `Gati`), `src/renderer/src/shell/viewRegistry.ts` (`subs` gains `gati`) |
| Styles | `src/renderer/src/styles/views/strength.css` (the `Gati` block, scoped under `.view-strength`) |
| Unit tests | `test/ui/instruments/suryantara.test.ts` |
| e2e | `test/e2e/steps/instruments/suryantara.mjs`, `suryantara.motion.mjs`; host `test/e2e/steps/strength.mjs` |

## 1. Placement

- Strength view, third segment `Gati` (`Ṣaḍbala · Aṣṭakavarga · Gati`). Ṣaḍbala is still the default (T-TRAD).
- The root `.view-strength.st-root.sy-root` holds a grid `.sy-grid`. Its two columns are `634px` and
  `minmax(0, 445px)` from a 1440 px window, and `554px` and `minmax(0, 365px)` below it (DESIGN §4's compact tier),
  10 px apart: the side column is the width it has beside the workspace's scroll bar, whether the workspace scrolls or
  not (§9 delta 78). The card keeps its width, so the dial keeps B (§9 delta 8). The card is 683 px tall and its body is
  607 px (the card less 76). Collapsed, the card is the kit's 48 px rail at the card's 683 px, and the right column
  stands as it stood (§9 delta 54).
- The dial box is B = min(body w, body h) − 2: 600 in the 1440 body (602 × 607) and 520 in the 1280 body (522 × 607).
  The radii scale by k = B/600. Text never scales.
- The right column `.sy-side` (`container-type: inline-size`, named `sy-side`) holds two things:
  - The motion table `table.ptable.sy-table` with columns Graha 48 · From Sun 88 · Motion / day 92 · State 88 · Orb 48 ·
    Ceṣṭā 72 (fixed layout, scaled to the column). Under an unknown time (`data-kind="day"` on the table) From Sun takes
    132, from Graha, Motion / day, Orb and Ceṣṭā, and State 96 from Orb: Graha 44 · From Sun 132 · Motion / day 88 ·
    State 96 · Orb 32 · Ceṣṭā 48 (440 px), so a day range and a flag with its time stand on one line at 1440 and 1280
    (§9 deltas 28, 49, 59). Each Graha cell is a row button in ink, as the
    planet table's (`row-btn`); the focus row alone is in the accent (§9 delta 20). Under 400 px of container width (the
    1280 column) the `Motion / day` column is hidden, and the inspector states it; its width goes to the others. A day
    range is one value and never breaks (§9 delta 28); a State cell breaks between its tags, a tag never alone at a
    line's end, and a flag's time phrase (`from 15:18`) never breaks (§9 deltas 8, 49, 59).
  - Under `combustion.measure = 'kalamsha'`, a note under the table: `Orb in kālāṃśa; From Sun in longitude.`, then
    `In longitude here (kālāṃśa undefined): <grahas>.` where some fell back at this place and instant, or, where every
    dialled graha did, `Kālāṃśa is undefined here for every graha: each orb is in longitude, as From Sun.` (§9 delta 13).
    Over the birth day the fallback is the working chart's, never a fact of the day: `Orb in kālāṃśa; From Sun in
    longitude. Kālāṃśa may be undefined over the birth day, the orb then in longitude: <grahas>.`, the grahas in the
    Varies mark (§9 delta 15).
  - The almanac of the focus graha's synodic cycle (or Budha's when no graha is focused), headed `Cycle · <graha>` with
    the graha named in the label mode without an alias (`grahaName`: `Guru`, not `Guru (Bṛhaspati)`), as the table's rows
    and the hub's readout name it (§9 deltas 20, 29). Each row is an SU1 event: its local date and time, its name, and
    its e; the date and e columns take their content's width. A head row on the same columns reads the zone caption
    over the dates (`Times IST`, or `Times CET, CEST` where the offset changes over the rows), `Event`, `From Sun` (§9
    deltas 43, 48). Candra's conjunction and opposition read the tithis' names in the label mode,
    `Amāvāsyā` and `Pūrṇimā` (`अमावास्या`, `पूर्णिमा` under Devanagari labels), glossed (§9 deltas 46, 60). The almanac
    is set at 11 px on 20 px rows (§9 delta 66). The last row is the conjunction that closes the last
    cycle drawn: the opening event of the next cycle (SU1 at that cycle's `end`), listed once it lands (§9 delta 23).
    The next event after the moment carries the word `next` and a 2 px ink rule (§9 delta 40). Under an unknown time the moment is
    unknown: `next` goes to the first event after the window's end, and each event inside the birth day carries the
    words `in the day`, the text-1 colour and the title `within the birth day: whether before or after the birth is
    unknown`, never `next` (R-K; §9 delta 23). The colour and the rule are never the only mark (§9 delta 12). These words
    stand after the event's name where they fit and on the next line where they do not, so no name wraps (§9 delta 28).
  - The headings `Gati` and `Cycle · <graha>` are set in the UI face (Inter). `Gati` takes every Strength panel
    heading's rule (500 15/20), its row level with the card's title row, its gloss the Strength titles' (13 px, line
    height 1), and after it the card's mode line in text-3 (`Gati गति Birth · 1987-08-23 04:52`); the almanac's rules
    bleed 8 px each side as the table's do (§9 deltas 40, 48).

## 2. Geometry (F2)

- e = wrap180(λ − λ☉). The scene registers the frame `sun` as `{ kind: 'sun', direction, sun: 0 }`. Every mark that
  names it reads its value as wrap360(e): a dot at its point, and an arc or tick at every vertex.
- The direction is `resolveDirection(chartStyle, wheel.direction)`: east is anticlockwise under the North and East
  Indian styles, and clockwise under the South Indian style.
- Radii at B = 600:

  | Ring | r |
  |---|---|
  | Bezel | 262–270 (ticks every 10°; 30° ticks from 258) |
  | Śani | 244 |
  | Guru | 222 |
  | Maṅgala | 200 |
  | Sūrya | 178 (☉, r 7) |
  | Śukra far / near | 156 / 140 |
  | Budha far / near | 118 / 102 |
  | Candra | 76 |

  The hub keep-out has radius (76 − 9)·k. The focus graha's readout stands inside it, every corner of every line's box
  within the keep-out: its name, its value, its lane and whole-day flags. A value too wide for one line there (a day
  range at B = 520) takes two: `−119°24′ to` over `−120°23′`, a span `−0°08′–` over `+0°08′` (§9 delta 26).
- Numerals `0°`, `±30°` … `180°` (10 px) stand clear of the bezel's rim: their centre is placed 2 px plus the box's own
  extent along the radius beyond r 270·k (about r 282 at B = 600). See §9 delta 1.
- The full-circle tracks of Śani, Guru, Maṅgala and Candra are drawn with the chart. Budha's and Śukra's lanes span
  [−GE, +GE], where GE is the widest greatest elongation of the cycles drawn. Radial connectors join the lanes at those
  ends.
- Orb marks are drawn under the longitude measure only, as outer ticks at ±`orbs.direct` and ±`orbs.retrograde`.
  Budha's and Śukra's direct orb sits on the far lane and their retrograde orb on the near lane.

## 3. Series (R-R)

Each dialled graha is one series. Its dot or capsule, its label with its superscripts and its chevron, and its arcs and
end ticks land together. Until then a `PendingSeries` named by the graha (Śani, Guru, Maṅgala, Śukra, Budha, Candra)
stands over its track. A label is placed about every graha's marks, so the six land together, when the last of them
resolves (§9 delta 72).

Requests are issued in the order Me, Ve, Sa, Ju, Ma, Mo:
- **Birth:** six SU1 calls at the birth instant. The dot's e and the C / R flags come from the chart.
- **Transit:** the instant is the time bar's, and at now the start of the current minute (§9 delta 31).
  - First, the chart at the instant (`sensitivity: false`), keyed by its whole-second instant, with the `coalesceKey`
    `su-chart-<tab>` on the view route. The charts at the instant ±1 day, and at now the next minute's, are asked
    ahead on the prefetch route.
  - Then GO4 with SU2 over a 60-day bucket and one bucket each side, clamped to the ephemeris's range (or a landed
    neighbouring bucket that covers the instant, read again as each lands; §9 delta 57).
  - Then SU1 at the instant via the cycles known for the tab, so a scrub inside a known cycle asks nothing.
  - The dot's e is the transit chart's once it lands; until then it is SU2 at the instant.
  - C / R come from the transit chart, or from containment in SU1's arcs before it lands. Under kālāṃśa, C waits for
    the chart.
  - The next and previous cycles, and the neighbouring buckets, are asked on the prefetch route.
- **Birth day (unknown time):**
  - GO4 with SU2 over `unknownTime.window`.
  - SU1 at the window's start, and SU1 again at its end where the first cycle ends inside the window.
- The kit's prefetch is registered at module load and reads the tab's bus: Birth's six SU1 calls, the birth day's GO4
  and SU1 calls, or, where the tab keeps the dial in Transit, the chart, GO4 and SU1 calls at the instant.
- A pending motion-table cell names its series in a visually hidden prefix and in its title (`Transit chart:
  computing`), and shows `computing` in the Motion / day and State columns (and From Sun over the birth day); it is
  marked `data-pending` with its series' name. In Transit From Sun prints the dial's SU2 e until the chart lands (§9
  delta 47). A focused pending graha's hub readout reads its name and `computing`; with no graha focused the hub lists
  the pending series, its last line `computing` (§9 deltas 34, 35, 44).
- A graha whose SU1 call is refused is drawn in its refused state, never left pending (§9 delta 50).
- A series that will not land (every request it reads answered, one of them failed) is stated `could not be
  computed`, never left pending (§9 delta 83).
- The tab's instant is held to [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT (SCOPE C90, the kit's `setInstant`): a
  step out of it is refused, and the dial stays as it stood (§9 delta 88). A Transit instant the bus holds whose chart
  the engine refuses (now, with the device's clock outside that range) asks nothing and is stated, with no graha
  drawn, no orb mark and nothing pending (§9 deltas 75, 81, 82, 88).

## 4. Labels (INSTRUMENTS T1-10 Label placement)

- The label unit is the abbreviation (12/600), then the whole-moment `C` / `R` superscripts (10/600, raised 4 px),
  in the chart's marker letters (`markerText`): `C` and `R`, or `अ` and `व` under Devanagari labels, as the chart, the
  planet table and the legend write them. The part-day words, the legend (`asta (अ)`) and the motion table's State
  column use the same letters.
  Under an unknown time, each part-day fact follows on its own 10/500 line (§9 delta 3):
  - each lane stretch: `far until 20:05`, `near from then`
  - C and R where they change: `C until 18:24`, `R from 12:17`
  - `C: undetermined` where C varies with no time; the State cell draws it as the greyed tag (§9 deltas 16, 49)
  The unit sits on a knock-out chip (`rect.sy-ko`).
- Rule 1: the chip stays on the dot's side of the Sun's axis. A mark on the axis, or a capsule across it over the day,
  has no side.
- Rule 2: the chip never covers one of the graha's own lanes **as drawn at that angle** past one of its own end ticks
  from its mark (`pastOwnTick`), and a chip of Budha or Śukra never meets the lane its mark does not stand on, as drawn
  (§9 delta 73).
- Rule 3: the chip stays out of the hub keep-out. It clears every other box (texts, chips, numerals, captions, dots, the
  ☉, chevrons) and every stroke, as painted: the chip's own box (the text and its 2 px pad) against each stroke's
  centreline grown by that stroke's half width (the asta arc 1.5 px, the vakra arc, a capsule and a chevron 0.75, the
  rest 0.5), so no chip knocks out ink (§9 delta 24). Its own graha's track and lanes pass under it (rule 2 governs
  them), except the last 6 px of each of Budha's and Śukra's lanes at ±GE, where the lane meets its connector: those
  ends are strokes for every chip, its own included, so a lane never ends open (§9 delta 24). Another dialled
  graha's drawn track or lane at that angle is avoided first: every order of the labels is tried at every reach of
  rule 4 with each chip off them, and only where none places every label may a chip stand on one (the last tiers),
  where its name could read as a fact of that ring (§9 delta 18). The scene counts such labels (`labelsOnTracks`). A
  leader may cross one other track (rule 4).
- Rule 4: a place within RING_MAX (38 px) is taken when one holds. Otherwise the leader lengthens, up to LEADER_MAX
  (110 px), over 32 directions every 6 px. A leader crosses no box, label, leader, end tick, orb mark, connector or
  bezel tick, and does not pass through the hub. It points at the nearest point of a glyph's letters (its ink box: the
  abbreviation, a superscript or a words line) and ends 1 px clear of that glyph's box, inside the chip's pad (§9
  deltas 18, 101). No leader is shorter than 8 px
  (`LEADER_MIN`): a label nearer its mark than that stands beside it with none (§9 delta 91). It crosses at most one other
  graha's track; the arcs and capsules on a
  track it crosses count as that track (§9 delta 2). Where no place holds at a reach, the leader may cross its own
  graha's end ticks and orb marks (§9 delta 6). The order is: within RING_MAX, then within RING_MAX crossing its own
  marks, then the longer leaders, then the longer leaders crossing its own marks. A leader does not run along its own
  graha's track or lanes (within 2 px of one of them for more than 4 px) where any order of the labels places every
  label without one; the scene counts those that do (`leadersAlongOwn`, §9 delta 25). A dot's leader that leaves the
  dot less than 20° off its own track's tangent counts so too (§9 delta 102).
- The order: the grahas with the fewest places (counted up to 8) go first. Where a graha is left with no place, the
  order is tried again with it first.
- The six labels are placed once, when every graha's series has resolved (§9 delta 72), so no label is placed about a
  graha still pending.
- The chevron stands ahead of the mark on its track where that clears every other box and chevron and its own end
  ticks, else behind it where that does, else beside it (outward; on Budha's and Śukra's near lane inward, away from
  the graha's far lane). On Budha's and Śukra's lanes a chevron ahead or behind must lie within the lane's
  [−GE, +GE] (§9 delta 38). Where a graha's label has no place in any order,
  its chevron takes its next place and the layout is tried again (§9 delta 7).
- Fail closed: a graha left with no place throws `LabelPlacementError`, and a corner caption that meets the numerals
  throws `CaptionError`. The card then withholds the drawing and names the defect.

## 5. Keys

- One Tab stop: the cursor's target (roving `tabindex` over the hit targets), or the dial's host while no target
  stands (§9 delta 84). Focus on a target makes it the cursor, and the keys act from the focused target (§9 delta
  85).
- `↑` / `↓` move to the next graha outward or inward (Sa, Ju, Ma, Ve, Me, Mo, among those landed). `Home` / `End` go to
  Śani / Candra.
- `Enter` / `Space` set the tab's focus graha.
- `←` / `→` move the time bar's instant a day, in Transit only; in Birth they do nothing. A step out of the charts'
  range is refused (SCOPE C90): the instant stays and the app says `DATE_RANGE_MESSAGE`, and the dial says nothing of
  its own (§9 delta 88).
- `N` returns to now, in Transit only (gated by `singleKeyShortcuts`; §9 delta 32). In Birth the shell's N (the time
  bar's) applies, and the dial does not change (§9 delta 53).
- `Space` sets the focus too and is not gated: it acts on the focused graha only.
- Each hit target is a `button` with `aria-pressed` true for the tab's focus graha (§9 delta 33). Its focus ring is
  the hover ring's shape, not the edge of its 24 × 24 px box: a 2 px ring about the dot (r 5.5) or about each capsule
  piece (its outline 1.5 px wider each way), its outer edge the hover ring's, so it crosses no label (§9 delta 55). ←, → and N announce
  the new instant (`Transit · <date time zone>`). Focus lost to a pending graha returns to the cursor once it lands
  (§9 delta 31). While no target stands (under kālāṃśa, every graha waiting on the chart), focus rests on the dial's
  host, which takes the same keys but Enter and Space: with no graha focused they select nothing (§9 deltas 51, 65).
  The host is a group named by the dial's mode line (`Birth · 1987-08-23 04:52`). While no graha is drawn it adds the
  state: `<mode line>: beyond ephemeris` beyond the charts' range, `<mode line>: computing` while a graha is pending,
  and `<mode line>: could not be computed` where none is pending (§9 deltas 79, 93). Focus coming back after a change
  of instant goes to the reference's target, or to the cursor's where the reference's series failed (§9 delta 94).
- The cursor and the mode (`Birth` / `Transit`) are kept per tab (R-Q; `setView(tabId, 'suryantara', …)`).

## 6. Motion

There is no MORPH and no ambient motion. Birth ⇄ Transit and every instant change are a SCRUB: the next frame is the
scene at the new instant. A hover ring and the focus colour are state. Reduced motion changes nothing. The hover ring
stands 1.5 px clear of its mark (a circle r 6 about a dot; about a capsule, its outline 2 px wider each way), and the
chevron stands 4 px from the mark, so the ring meets neither the mark nor its chevron (§9 delta 30).

## 7. An unknown birth time (R-K, R-U)

- `Birth` reads `Birth day`. Each graha is a hollow `--caution` capsule from the least to the greatest e of the SU2
  interpolant over the window (`angleRange`). For Budha and Śukra the capsule is cut per lane stretch at the SU1
  `maxElongEast` / `maxElongWest` events inside the window. A capsule has round ends centred on the range's ends, and a
  radial hairline inside it at each end marks the exact e; no end tick or orb mark has that shape (§9 delta 19). A
  piece shorter than 4 px along its track is a hollow ring of the capsule's half width about the piece's middle, with
  no dot and no hairlines (§9 deltas 27, 45). Under Birth day the legend keys both forms, the ring and the stadium:
  `day’s range`.
- C and R:
  - Each holds all day, or changes at the SU1 `asta` / `udaya` / `stationRetro` / `stationDirect` events inside the
    window.
  - Under kālāṃśa with `dignity.combustion.<P>` indeterminate, C is open with no change times: `C: undetermined` on
    the label, the greyed tag in the State cell (heard `combust, undetermined`), `combust: undetermined` in the spoken
    line (§9 deltas 16, 49).
- The arcs of the two cycles are merged: what they share is drawn plain, and each end where they differ is a caution
  stub (`sy-stub`), dotted, so colour is not its only mark; the legend keys it `end varies` wherever one is drawn
  (§9 delta 62).
- The motion table:
  - From Sun is the day range (§9 delta 14). Each bound is printed in [−180°, 180°), and each is a value e takes that
    day, never the capsule's widened end (§9 delta 106, SCOPE C162).
    - Where e runs one way all day, the range is a path in time order: e at the window's start, the arrow, e at its
      end, each from the engine's positions at that instant. Śani on the reference birth day reads `+105°24′ →
      +104°27′`; a range across
      the opposition reads `+175°50′ → −169°51′`, as the spoken list says it (`from 175°50′ east to 169°51′ west of the
      Sun`). The range is one value on one line (§9 delta 28): it does not break, and its column takes its width.
    - Where e turns inside the day (Budha's or Śukra's greatest elongation), the range is a span, low to high with an
      en dash, as the inspector's ArcRange writes a station's range: `+25°31′–+25°32′`, spoken `between 25°31′ and
      25°32′ east of the Sun`.
    - The hub's readout prints the bounds alike: a path joined by `to`, a span by the en dash.
  - The State cell marks each of C and R by its own Varies mark: under kālāṃśa Guru's C tag is greyed and its R tag
    (retrograde all day, `bodies.Ju.motion` not indeterminate) stays in ink (§9 deltas 22, 49).
  - A known limit, next to the State column (SCOPE C105): under kālāṃśa the engine lists `dignity.combustion.<P>` as
    indeterminate for all six dialled grahas without following the flag through the day (unknown-time UT-7.2; C68
    names the key), so C reads `undetermined` for each of them, though a graha that stands outside every orb all day
    cannot change its flag: at the reference birth day Guru and Śani stand more than 100° from the Sun. The State
    column says so: the head's title over the birth day, the title of each open C and the note under the table state
    that under kālāṃśa the flag is not followed through the day and is open for all six (§9 delta 105). Reading the
    flag per graha is 2B (C105, with C33).
  - Rāhu's and Ketu's R tag is greyed where the engine lists `bodies.<P>.motion` as indeterminate (true nodes with
    their own direction, R-K, W8), as the planet table marks it. A mean node's R is drawn only under the display's
    `markers.nodesRetro` (display §6.1; §9 delta 99); without it the empty cell's title says why (§9 delta 100).
  - Motion / day reads `undetermined` in the Varies mark, but for the mean nodes, whose motion holds all day: under
    mean nodes Rāhu's and Ketu's Motion / day is the chart's, as known (ruling C15, `planetFacts.cellVaries`; §9 delta
    42).
  - Ceṣṭā carries the Varies mark where `strength.shadbala.cheshta.<P>` is indeterminate.
- Each spoken line ends `motion / day: undetermined`, and no line prints a daily motion.
- Under kālāṃśa the fallback to longitude is the working chart's: the engine lists `dignity.combustion.<P>` as
  indeterminate for every graha (unknown-time UT-7.2), and a graha's kālāṃśa can become undefined at some hours of the
  day (Candra at Tromsø on 2025-03-04, from about 15:00). The rule-line tag reads `kālāṃśa may fall back`, the note
  under the table greys the grahas, and each Orb title says kālāṃśa may be undefined over the birth day (§9 delta 15).
- The chevron's words over the day change at each `maxElongEast` / `maxElongWest` event (the sense) and at each
  conjunction or opposition event inside the window (§9 delta 11): `drawing toward the Sun until 20:05, away from the
  Sun from then`.

## 8. Checks (fail closed)

- `C/R = engine`: `combust === distanceDeg < orbDeg`, and `retrograde === speedLon < 0`, on the chart the dial reads.
- `SU2 series read` (`Series`; in Transit and over the birth day): every dialled body is in SU2's `elongation`, its
  `maxErrorDeg` is within the kit's limit (0.01°), and its samples cover the instant or the birth day (§9 delta 36).
- Sun at the top: under longitude, |e| = `distanceDeg` within 1e-6.
- `asta and vakra spans = engine`:
  - every arc lies inside its cycle;
  - each end that is not clipped is an SU1 event of the right kind within 1 ms, and its e is within 1e-6.
- Rule-line tags, each a chip whose words carry no brackets (IK.md §11; §9 delta 56): `orb kālāṃśa` or
  `orb longitude` (the setting's measure in its display word, §9 deltas 13 and 17), `geocentric` or `topocentric`, and
  `kālāṃśa fell back` where it applies, its title naming the grahas and the reason as the engine words it (`the graha
  or the Sun does not rise and set here`). Both read the chart the dial reads: the birth chart, or in Transit the chart
  at the instant once it lands. Over the birth day the tag reads `kālāṃśa may fall back` (§9 delta 15). Where the line
  is short of room, the tags move to the rule's title before its source does (SCOPE C72, C132; §9 delta 104).

## 9. Deltas to INSTRUMENTS T1-10 (written before the code)

1. **Numerals by their extent, not at r 282.** At B = 520 a numeral centred at 282·k crossed the 30° bezel tick, and
   `−120°` crossed it at B = 600 too, failing the kit's crossing audit. Each numeral now stands 2 px beyond the bezel's
   rim plus its own half-extent along the radius. That is r 280.6–284 at B = 600.
2. **Leaders and the arcs on a crossed track; one track per graha.**
   - Rule 4 allows a leader to cross "at most one other track". The arcs drawn on that track are part of it, so a
     leader may cross them there.
   - Budha's and Śukra's two lanes are one track: they share one row of the ring table.
   - A leader still crosses no end tick, orb mark, connector, bezel tick, leader, chip or text.
   - Without this, the reference chart's Budha (e +2°46′, enclosed by its own asta and vakra arcs and Śukra's near-lane
     vakra arc) had no place at all.
3. **Part-day words a line each.** One line (`far side until 20:05, near side from then`) is 186 px wide, and rule 1
   then leaves it no place beside a dot 32 px from the Sun's axis. The label states each stretch on its own line
   (`far until 20:05` / `near from then`). The spoken list and Copy as text keep the full sentence (IR-SU SU1-UT-3).
4. **Caption pitch 14 px.** A 10 px caption line's box is 12.1 px tall, so the 13 px pitch left 0.89 px between boxes,
   under the audit's 1 px.
5. **Motion / day undetermined in the spoken list** (S16-A6, which names the spoken list and Copy as text with the
   table).
6. **A leader may cross its own graha's end ticks and orb marks, last at each reach.**
   - INSTRUMENTS T1-10 rule 4 bars a leader only from labels, chips and a second other track. This dial also keeps
     leaders off every end tick and orb mark, and that stays the first choice.
   - Near a new moon, Candra's dot sits inside its own asta arc, a few px from the Sun's axis. Its end ticks and orb
     marks at ±12° stand on its own track, Budha's orb marks stand beside them at ±12°, and the hub lies under it.
   - Rule 1 keeps the chip on the dot's side, and rule 2 keeps it off Candra's track past ±12°. Nearly every leader
     out of that corner then crosses Candra's own mark at ±12° or a second track.
   - The sweeps failed closed on Candra's label. Each sweep lists its first 12 problems: whole days 2461029,
     2461030, 2461059 and 2461060; `labels=hi` at 2461059.5, 2461088.5 and 2461118.5. A 2 px lattice of chip centres within 110 px was read on four of them. Only
     3 to 67 places held, in slots a few px wide that 32 directions miss. Candra's own marks alone blocked the leaders
     of 791 to 972 more.
   - The leader starts at the graha's own dot, so crossing that graha's own mark names nothing wrongly. It stays the
     last choice at each reach: within RING_MAX, then within RING_MAX crossing its own marks, then the longer
     leaders, then the longer leaders crossing its own marks.
7. **A label with no place moves its own chevron.**
   - With delta 6 the sweeps still failed closed on Candra's label at whole days 2461236, 2461532 and 2461620
     (1440 body) and at 2461207.5 under `labels=hi` (1280 body), with the Moon 0.6° to 12.6° from the Sun.
   - Candra's chevron stands ahead of its dot, on the dot's side of the axis. On the same 2 px lattice, it alone
     blocked the leaders of 786 to 1049 places.
   - The chevron's place is a choice, not a fact: ahead, behind and beside all point along the travel. Where a
     graha's label has no place in any order, the layout is tried again with that graha's chevron at its next place.
     The frame fails closed only when the chevron has no next place.
8. **The right column gives up the scroll bar gutter; the table's columns fit it.**
   - At a 900 px window the 683 px card is taller than the view, so the view scrolls and its scroll bar gutter takes
     10.5 px. The e2e read the view's content box as 1089.5 px at 1440 (not 1100).
   - With the columns at `minmax(554px, 634px)` and `minmax(376px, 456px)`, the gutter split between them: the card
     was 628.5 px, so the dial lost B = 600. A card that takes its width first from a flexible column grew to 559 px
     at 1280 instead (B 525). The card is now fixed per tier: 634 px from a 1440 px window and 554 px below it
     (DESIGN §4's compact tier), with the right column `minmax(0, 456px)` and `minmax(0, 376px)` beside it. The right
     column is 445.5 px at 1440 and 365.5 px at 1280.
   - T1-10's columns (64 · 88 · 96 · 64 · 64 · 72 = 448 px) do not fit the 1440 column's table (441.5 px with 10 px
     padding). They are now 48 · 88 · 92 · 88 · 48 · 72 = 436 px. Graha and Orb hold two letters and two digits.
     Motion / day holds `undetermined` (about 78 px at 12 px). State is wider for the part-day phrases
     (`C until 18:24`).
   - The `Motion / day` column showed at neither width: its container query was at 440 px, above the 1440 column's
     423 px content box. It is now at 400 px (shown at 1440: 425.5 px; hidden at 1280: 345.5 px).
9. **In Transit, the noon scan keeps positions and lagnas and drops the motion forms.**
   - Under an unknown birth time, Transit reads the time bar's instant, a known time. Its Motion / day is that
     instant's daily motion, not a value of the birth day.
   - The e2e's scan flagged it as a noon value twice: Rāhu's and Ketu's mean motion is −0°03′10″ on every day, and
     Śukra's +1°14′ at the reference birth noon was also its motion on 2026-12-12.
   - In Transit, the dial registers the birth chart's noon scan without its four motion forms. The position forms
     and the lagnas stay. Birth day (the only mode with a birth-day motion to leak) keeps the whole scan.
10. **The mode line names the birth as it was entered.**
   - The caption and the spoken list's first line read `Birth · <date> <hh:mm>` and `Birth day · <date>`. Both came
     from a JD: `Birth` from `time.jdUt` and `Birth day` from the window's start `U0`.
   - `jdUt` is UT1 (`birthWallParts`, display §9.6.0), about 0.2 s before UTC in 1987. The reference birth entered as
     04:52:00 IST read `Birth · 1987-08-23 04:51`, and its `U0` (00:00 IST on 23 August) read `Birth day · 1987-08-22`.
   - `Birth` now prints `fmtBirth` (the entered clock in the display zone, as the chart header's Born line does).
   - `Birth day` prints the entered date. The window is that date on the birthplace clock (unknown-time UT-3), so the
     date is not converted to another zone.

11. **The chevron in words is the Sun's frame: toward or away.**
   - The spoken line ended `moving east` / `moving west`, the sense of e. Maṅgala, Guru and Śani are always slower
     than the Sun, so their e always falls and every line said `moving west`, also beside `direct`. A jyotiṣī reads
     `direct … moving west` as a contradiction. T1-10's spoken form has no such clause.
   - The chevron is drawn, so the spoken line keeps it, in the Sun's frame: `drawing toward the Sun` where |e| falls
     (e > 0 moving west, or e < 0 moving east, or e = ±180°), `drawing away from the Sun` where it rises (at e = 0,
     away). The sense is SU1's leg; e is the engine's.
   - Over the birth day the words change where the sense changes (a greatest elongation) and where e crosses 0° or
     180° (an SU1 conjunction or opposition event inside the window); each stretch is read at its middle from the SU2
     interpolant: `drawing toward the Sun until 20:05, away from the Sun from then`.
12. **The almanac's words and its e.**
   - Event names: English for the conjunctions (`superior conjunction`, `inferior conjunction`, `conjunction`), the
     opposition and the greatest elongations, as the prototype had them. Sanskrit, with an English gloss, only for
     `asta` (enters the orb), `udaya` (leaves the orb) and the stations as a matched pair: `vakrī` (station, retrograde
     from here) and `mārgī` (station, direct from here). The port had set `saṃyoga`, `prati-yoga` and `parama` as
     names; none is the tradition's term for these events.
   - The e of an asta or udaya event, which the engine solves at |e| = orb, is printed as the orb it crossed (signed)
     when |e| is within 1e-6° of one of the graha's orbs: truncation printed `+11°59′` beside a 12° orb. A conjunction
     prints `0°00′` and an opposition `180°00′`, unsigned (truncation printed `−0°00′`).
   - The next event is marked by the word `next`, and events inside the birth day by `in the day`, besides the rule and
     the colour (colour is never the only signal). Under an unknown time no event inside the birth day is `next`
     (delta 23).
13. **Kālāṃśa from the setting, not from a graha's measure.**
   - At a polar place under `combustion.measure = 'kalamsha'`, every graha can fall back to longitude
     (`fellBackToLongitude`; the engine's reason is in delta 17), so each graha's `measure` reads `longitude`. The dial read the
     measure from Budha's and drew orb marks and the `asta (C)` legend, while SU1 (asked under the setting) returns no
     asta arc: a longitude asta zone named and none drawn.
   - The dial now reads the setting `chart.settings.core.combustion.measure`: under kālāṃśa no asta arc, no orb mark
     and no asta legend are drawn, the rule line names the measure (`[orb kālāṃśa]` since delta 17), and `[kālāṃśa fell back]` names the grahas
     measured in longitude. The fallback varies with each graha's declination along the cycle, so no longitude asta
     arc is drawn for it either.
   - T1-10's caption `orb measured in kālāṃśa, not drawn in longitude` did not fit: in the card's header beside
     `nodes: no elongation cycle` it was cut at 1440 (`orb measured in kālā`), the 1280 header has room for neither,
     and in the legend corner its two lines met the numerals' ring (`CaptionError`). The legend now carries the short
     form `orb in kālāṃśa: no asta arc` instead of the asta key, on its bottom row (the corner's widest room clear of
     the numerals); the spoken list and Copy as text keep the whole caption.

14. **From Sun over the birth day: a path in time order, or a span.**
   - The table printed the day's least e, an arrow, then the greatest. In the app an arrow runs from start to end in
     the order the day runs (the inspector's ArcRange), and a low-to-high span takes an en dash (ArcRange at a
     station, SunRange). The Sun outpaces Maṅgala, Guru and Śani, so their e falls all day: Śani read `+104°26′ →
     +105°25′`, moving away from the Sun, beside a spoken `drawing toward the Sun` and a chevron toward it.
   - Where e runs one way all day (no greatest elongation inside the window), the range is printed as a path: the
     bound reached at U0, the arrow, the bound reached at U1. Which bound each is comes from the SU2 interpolant: the
     day range's least and greatest e are reached at the window's two ends (`dayRange`, model.ts). Each bound is e at
     that instant from the engine's positions there, unwidened, so the table, the spoken list, the hub's readout and
     the inspector's |e| range print the same figures, and the capsule alone is widened (amended by delta 106, SCOPE
     C162).
   - Where e turns inside the day (one of the range's bounds is reached inside it), the range is a span: low, en dash,
     high. The spoken list says `from A to B` for a path and `between A and B` for a span; the hub's readout joins a
     path by `to` and a span by the en dash.
15. **Kālāṃśa's fallback over the birth day is the working chart's (R-K).**
   - Under kālāṃśa the engine lists `dignity.combustion.<P>` as indeterminate for every graha (unknown-time UT-7.2),
     and that key covers `measure` and `fellBackToLongitude`. The dial stated the working chart's fallback as the day's
     fact in the tag, its title and the note. At Tromsø on 2025-03-04, time unknown, Candra's kālāṃśa is defined until
     about 15:00 and undefined after, while the working chart names only Guru and Maṅgala.
   - Over the birth day, where a graha's key is indeterminate, its fallback is not stated as a fact: the tag reads
     `[kālāṃśa may fall back]` and its title says kālāṃśa may be undefined over the birth day, naming the working
     chart's grahas as such; the note under the table names them in the Varies mark; each Orb title reads `in kālāṃśa
     where it is defined, else in longitude (kālāṃśa may be undefined over the birth day)`. The inspector greys the same
     fact (`by kālāṃśa` in the Varies mark).
   - The engine says neither which hours fall back nor whether a graha or the Sun is the cause, so the dial names no
     hour and no cause beyond the engine's words.
16. **One word for an open C: `undetermined`.** The label read `C open`, the State cell `C: undetermined` and the spoken
    line `combust: undetermined`. The app's word is `undetermined` (UNDETERMINED): the label now reads `C:
    undetermined`, as the State cell does.
17. **The kālāṃśa words.**
   - The rule line printed the setting's key, `[orb kalamsha]`, beside `[kālāṃśa fell back]`. It now prints the
     setting's display word: `[orb kālāṃśa]` or `[orb longitude]` (Settings labels the option `Kālāṃśa`).
   - The fallback tag's title gave the reason as `|tan φ tan δ| > 1`. At Tromsø on 21 June 1995 only the Sun, Guru and
     Śukra have |tan φ tan δ| > 1; Śani, Candra, Maṅgala and Budha rise and set, and their kālāṃśa is undefined because
     the Sun does not (the midnight sun). The title now gives the engine's reason, `the graha or the Sun does not rise
     and set here` (`COMBUSTION_KALAMSHA_FALLBACK`). The engine records no cause per graha, so the dial does not name
     the Sun as the cause (that would be the renderer computing an ascensional difference, D24).
   - Where every dialled graha fell back at the moment, the legend and the spoken list no longer say the orb is in
     kālāṃśa: the legend reads `kālāṃśa undefined: no asta arc` (the corner's bottom row holds 180 px clear of the
     numerals at B = 520; `kālāṃśa undefined here: …` at 210 px met them, CaptionError), and the spoken list
     `kālāṃśa undefined here for every graha: each orb measured in longitude, no asta arc drawn`. Where some fell back, the legend keeps `orb in
     kālāṃśa: no asta arc` and the spoken line names them: `orb measured in kālāṃśa, not drawn in longitude; in
     longitude here (kālāṃśa undefined): Guru, Maṅgala`. Over the birth day the fallback is the working chart's (delta
     15), so the legend keeps `orb in kālāṃśa: no asta arc`.
18. **No chip on another graha's ring; the leader reaches the glyphs.**
   - T1-10 rule 3 kept a chip off texts, chips, numerals and dots, and the port let every track pass under chips. A
     jyotiṣī then read a graha's name and its C as a fact of the ring under it: under `labels=hi`, `बुअ` stood on
     Candra's track just past Candra's own asta end tick (`Candra's asta ends here; Budha combust`), and in English
     `Me` with its `C` stood on Śukra's near lane. This is what rule 2 prevents on a graha's own track.
   - Rule 3 now also keeps a chip off every other dialled graha's drawn track or lane at that angle where a place off
     them holds: a full-circle track (Śani, Guru, Maṅgala, Candra) at any angle, and Budha's and Śukra's lanes within
     [−GE, +GE]. Its own track and lanes still pass under it (rule 2 governs them). A leader may still cross one other
     track (rule 4).
   - As a hard rule it failed closed: over the unknown-time day frames (T-STATE) Śani's and Candra's labels had no
     place off every other ring within LEADER_MAX (LabelPlacementError). It is therefore a preference ranked above
     reach: the tiers are, off the other tracks, within RING_MAX, the same crossing its own marks, a longer leader, the
     same crossing its own marks; then those four with the chip allowed on another track. Every order of the labels is
     tried off the tracks before any label may stand on one. A label placed at the last tiers is counted in the scene
     (`labelsOnTracks`), and the unit test's independent reading of the drawn tracks must agree with that count.
   - The reviewed frames hold strictly: the reference birth at the 1440 and 1280 bodies, both directions, English and
     Devanagari labels, place no label on another track (unit test). The frames that fall to the last tiers are listed
     in §10.
   - A leader ended at the chip's edge, about 7 to 10 px from the glyphs (the chip's pad and the text box's ascent and
     descent). It now ends 1 px clear of the nearest glyph box of the label (the abbreviation, a superscript or a words
     line), so it reaches the name; the nearest box is taken, so the leader crosses none of the label's other lines.
19. **A capsule has round ends.** A capsule was an annular sector with flat radial ends, and a graha that moves little
   in a day (Maṅgala, 0.33° on the reference birth day) drew as a short radial bar, the shape of the end ticks beside
   it, told apart by colour alone. The capsule is now a stadium: its round ends are centred on the range's ends, with
   the capsule's half width as radius, and a radial hairline inside it at each end marks the exact e (T-STATE reads
   them). No end tick or orb mark is round.
20. **The side column.**
   - The headings `Gati` and `Cycle · <graha>` fell through to the display serif (base.css h2, h3); they are set in the
     UI face, as every Strength panel heading.
   - The nine Graha cells were accent-coloured, underlined links, putting the accent on nine rows at once. They are row
     buttons in ink, as the planet table's (`row-btn`); the focus row alone is in the accent.
   - The almanac's date column was 132 px and its e column 64 px; at 1280 three names wrapped and left orphans (`orb
     next`, `from here`, `here`). The date and e columns now take their content's width. Under 400 px of container
     width the `next` and `in the day` words stand on their own line under the name, so no name wraps.
   - The almanac's heading named the graha in IAST (`Cycle · Budha`) while the table beside it followed the label mode
     (बुध); it now names it in the label mode (`pointName`), as the rows and the hub do.
21. **The legend's keys are one block.** Each legend swatch hung 18 px left of its own right-aligned text, so the
   swatches stood on ragged edges. The keys (`asta (C)`, `vakra (R)`: the rows with a swatch) are now one block, flush
   right: their texts left-aligned at the widest key's start, their swatches in one column 18 px before it. A row with
   no swatch (`lanes: outer far, inner near`, the kālāṃśa line) is a note and stays flush right. One text column for
   every row did not fit: the corner narrows toward the dial, and under kālāṃśa `vakra (R)` set at the start of `orb in
   kālāṃśa: no asta arc` met the numerals' ring (`CaptionError`, at B = 600 and 520).
22. **The State cell marks each flag by its own key.** One Varies mark covered the whole State cell, so Guru's `C:
   undetermined · R` under kālāṃśa greyed the R, which holds all day (`bodies.Ju.motion` is not indeterminate). C and R
   now each carry their own mark, as the planet table marks each chip.

23. **The almanac under an unknown time, and the conjunction that closes the cycle (R-K).**
   - `next` was the first event after the window's start (00:00). On the reference unknown-time day (1987-08-23,
     Chennai) Candra's asta at 15:18 and Śukra's superior conjunction at 11:54 were `next` and `in the day` at once: for
     a birth at 16:00 neither comes next. Whether an event inside the day falls before or after the birth depends on the
     unknown time, so `next` now goes to the first event after the window's end, as the prototype had it (`cycleRows`:
     `first` only where neither past nor in the day). An event inside the day carries only `in the day`, and its title
     says `within the birth day: whether before or after the birth is unknown`.
   - SU1's events open with the cycle's conjunction; the conjunction that closes it is the next cycle's first event. A
     graha near the end of its cycle therefore had no next event: at the reference birth Maṅgala (combust, its
     conjunction two days later) and Śukra (combust, its superior conjunction seven hours later), and Candra's
     amāvāsyā after its asta. The dial now asks SU1 at the last drawn cycle's `end` for the almanac's graha and lists
     that cycle's first event, the engine's own, as the last row.
24. **A chip clears strokes as painted; a lane never ends under a chip.**
   - `chipClear` tested the text box grown by 1 px against stroke centrelines, while the chip is painted 2 px around the
     text and an asta stroke reaches 1.5 px past its centreline: a chip could pass and knock out up to about 2.5 px of
     ink. Over a year of Transit days 3 to 13 frames at each width had a chip over at least 1 px of an asta stroke (JD
     2461049 at 1280: Maṅgala's chip over 1.13 px of Guru's). The chip is now tested as painted, against each stroke's
     centreline grown by its half width.
   - A graha's own lanes pass under its chip (rule 2), so Budha's or Śukra's chip could stand over its lane's end at ±GE
     and the connector to the other lane: the band ended open (32 of 365 Transit days at 1440). The last 6 px of each
     lane at each end are now strokes along the track for every chip.
25. **A leader does not run along its own track.** A leader could leave its dot nearly along its own lane and stay
   within 1 to 3 device px of it for about 20 px, so the two lines read as one frayed wedge (Budha's at the Transit
   shot `130`). A leader that stays within 2 px of one of its own graha's tracks or lanes for more than 4 px (read every
   0.25 px) is not taken while any order of the labels places every label without one.
   - As a hard rule it failed closed on Candra near the new moon at the 1280 body (LabelPlacementError: Transit JD
     2461207 in both directions, 2461295 clockwise, and 2461029.5 under Devanagari labels), with Candra 0.8° to 5.4° from
     the Sun inside its own asta arc. It is therefore ranked as delta 18's rule is: the tier groups are, off the other
     tracks with no leader along its own; the same with one allowed; on another track with none along; the same with
     one allowed. Every order is tried with the first group, then the first two, three and four. A leader placed along
     its own track is counted in the scene (`leadersAlongOwn`), and the unit sweep's own reading of the drawn leaders
     must agree with that count.
26. **The hub readout fits the keep-out.** At B = 520 a day range on one line (`−119°24′ to −120°23′`, 124 px at
   12 px) is wider than the keep-out (58 px radius), and Candra's track crossed it (the kit's audit failed with Śani or
   Guru focused). The readout's lines are laid out at the centre and each corner is tested against the keep-out; where
   a line does not fit, the value takes two lines (the path's `to`, or the span's en dash, ends the first). The unit
   sweep asserts `readoutOutside` 0 and the audit for every focus at the six widths, at birth, over the birth day and
   in Transit.
27. **A short capsule is a ring.** At the reference birth day most capsules were 10 to 14 px long and 9.5 px wide with a
   hairline at each end: they read as a crossed circle (⊕), and for Śukra (0.76 px apart) and Maṅgala (1.16 px) the two
   hairlines merged into one bar. A piece under 4 px along its track is now drawn as what a capsule of no length is, a
   ring of the capsule's half width about the piece's middle, with a 1.5 px dot at its centre (the range's middle; the
   range lies inside the ring) and no hairlines; a longer piece keeps its hairlines, at least 4 px apart. The legend had
   no key for the capsule or its caution colour: under Birth day it keys it, `day’s range`, beside a capsule swatch, in
   the keys' block. `day’s range (time unknown)` was too wide for that block: its start set the asta key's, which then
   met the numerals' ring (`CaptionError` at B = 600 and 520); the mode line in the other corner says `Birth day`.
28. **The side column under an unknown time.** From Sun at 88 px broke every day range in two (`−18°58′ →` over
   `−8°01′`): 7 of 9 rows were double height, and the bounds no longer read as one value.
   - The first fix gave From Sun 124 px, from State (68) and Ceṣṭā (56). It did not hold: the widest ranges, Guru's
     `−119°24′ → −120°23′` and Śani's, are 131 px with the cell's padding, so they still broke after the arrow at 1440
     and 1280 (shots `48` and `52` of `S16-fix3-r3`). The e2e check missed it: it read the second bound, a text node,
     as no line. State at 68 was also narrower than `undetermined` (78 px), which it prints under kālāṃśa.
   - Under `data-kind="day"` the columns are now Graha 44 · From Sun 132 · Motion / day 88 · State 88 · Orb 40 · Ceṣṭā
     48: 440 px, within the 1440 column's table (441.5 px) and, without Motion / day, 352 px within the 1280 one's.
     Each width holds its widest text with its padding (`Graha`, `undetermined`, `17°`, `44.84`).
   - A range is one value: it does not break (`white-space: nowrap`), so a range too wide for its cell shows as an
     overflow that the e2e check reports, not as a second line. The check reads the range's line boxes. Under kālāṃśa
     over the birth day the e2e checks every cell holds its content too.
   - The almanac's `next` and `in the day` stood on their own line by a container rule at 1280 even where they fit
     after the name; they now follow the name and wrap to the next line only where they do not fit (a wrapping flex
     line).
29. **Names.** The hub readout and the almanac heading wrote Guru as `Guru (Bṛhaspati)` (`pointName`), where the app's
   instruments write `Guru` (`grahaName`, model/nameForms.ts); both now use `grahaName`. The spoken list's pending line
   named the graha in IAST (`Budha: computing`) and its landed line in English (`Mercury …`): the pending line is now
   `Mercury: computing`, so a screen reader hears one name.
30. **The hover ring clears the chevron.** The ring (r 6.5, outer edge 7.0) met a chevron placed behind its dot (tip 7 px
   from the centre, 1.5 px stroke). The ring is now r 6 about a dot (outer edge 6.5) and, about a capsule, its outline
   2 px wider each way; the chevron stands 4 px from its mark (was 3), so the nearest chevron stroke is 0.75 px clear.
   The unit test audits the hovered state of every graha.
31. **A Transit scrub keeps the dial drawn and keeps the keyboard.** Review 3 found the dial blank and the keys dead
   during a scrub. Under kālāṃśa every ← or → asked a new chart, no graha was drawn until it landed, every hit target
   left the DOM and focus fell to `<body>`: the next press did nothing. At now the same happened once a minute. Under
   longitude every motion-table cell read `computing` on each step. The chart requests had no `coalesceKey`, so a held →
   queued one computeChart per step on host A. The prefetch read only the tab and the chart, so a tab kept in Transit
   was prefetched in Birth.
   - At now, Transit reads the minute the time bar names: the dial's instant is the start of the current minute (the
     time bar's `Now` and the mode line both name the minute). The chart, SU2 and SU1 at now therefore have keys the
     prefetcher can ask before the dial needs them, and the next minute's chart is asked ahead on the prefetch route.
   - The chart at the instant is keyed by its whole-second UTC instant, the instant its input is built from.
   - The kit's prefetch reads the tab's bus. Where the tab keeps the dial in Transit (R-Q), it asks the chart at the
     instant, its GO4 bucket and the six SU1 calls (through the cycles known), not Birth's SU1 calls.
   - Once a Transit instant's chart has landed, the charts at the instant ±1 day are asked on the prefetch route, so a
     single ← or → finds its chart in the cache.
   - The view route's chart request carries the `coalesceKey` `su-chart-<tab>`, so a held → drops the stale charts on
     host A. A superseded chart's `CANCELLED` answer is not a failure: the card does not report it, and when the dial
     comes back to that instant it asks for the chart again.
   - Where a ←, → or N leaves the cursor's graha pending (under kālāṃśa, until the chart lands), the dial marks where
     focus was (kit `markFocus`). On the first paint where the cursor's target is back, focus returns to it (kit
     `restoreFocus`), unless focus has moved to another control meanwhile.
   - ←, → and N announce the new instant in the live region: `Transit · <date time zone>`, the spoken mode line's words.
32. **N in Transit only.** N was bound in Birth and Birth day too. There it reset the tab's time-bar instant, which other
   views read, while the dial showed no change; the shortcuts sheet says `Transit: back to now`. N is now bound in
   Transit only, as ← and → are.
33. **The dial's targets are buttons and say what they hold.**
   - Each hit target has the role `button` and `aria-pressed`, true for the tab's focus graha. Before, a screen reader
     heard no change on Enter or Space: the focus was marked only by `data-selected`.
   - The motion table's Graha buttons press for any graha the tab has selected, the Sun and the nodes included. Before,
     after pressing Rāhu the inspector showed Rāhu while the button said `not pressed` and the row had no `sel`.
34. **A pending cell names its series and keeps its width.** In Transit, while the chart at the instant was in flight,
   every value cell read `Motion: computing`, so the From Sun, State, Orb and Ceṣṭā cells named a value they do not
   hold, and the long words did not fit their cells. A pending cell now names its series in a visually hidden prefix
   and in its title (`Transit chart: computing`), and shows `computing` where its column holds the word (From Sun,
   Motion / day, State). The Orb and Ceṣṭā columns (40 to 72 px) are narrower than the word (55 px at 11 px), so their
   pending cells show nothing beside the row's `computing` and keep their width. The chart at the instant is the
   series `Transit chart`; over the birth day From Sun's series is `From Sun`.
35. **A focused graha that is pending keeps its readout.** The hub readout of a focused graha whose series has not
   landed was empty. It now reads the graha's name, then `computing` (R-R: the readout says the series is computing).
   Grahas that are pending while no graha is focused are said in the spoken list only. The kit's `PendingSeries` draws
   no words, and words drawn in the scene would move as each graha lands (request to the kit's owner, §11).
36. **A series that cannot be read fails closed.** A reply that had landed but could not be read left its graha
   pending for good: an SU2 `maxErrorDeg` over the kit's limit (0.01°), a dialled body missing from `elongation`, or
   samples that do not cover the instant or the birth day. The check `Series` (`SU2 series read`) now names the graha
   and the reason, and the card withholds the drawing (T-FAIL). It runs where the dial reads SU2: in Transit and over
   the birth day.
37. **The Orb title gives one orb where the two are equal.** The title gave Candra a retrograde orb (`direct 12°,
   retrograde 12°`), but the Moon is never retrograde. Where the engine's direct and retrograde orbs are equal (Candra
   and Śani always; Maṅgala, Budha, Guru and Śukra unless `useRetrogradeOrbs` is on), the title gives the one orb: `in
   longitude: 12°`. Where they differ, it gives both.
38. **The chevron stays on its lane.** Budha's or Śukra's chevron placed ahead of the dot near a greatest elongation
   stood past the lane's end at ±GE, where no track is drawn, so it said the graha travels past the point where it
   turns. A chevron ahead or behind on Budha's or Śukra's lane is now taken only where its whole run lies within the
   lane's [−GE, +GE]. Otherwise the next place is taken, and beside last.
   - Beside on the near lane goes inward. The beside chevron stands 13.5 px out from its mark's track, and the far lane
     stands 16·k out from the near lane (13.9 px at B = 520), so an outward chevron beside a near-lane mark stood on the
     graha's own far lane, where it read as travel on that lane: past the lane's end beside a dot at a greatest
     elongation (the sweeps' 2461092 to 2461097 at the 1280 body), and over the far-lane capsule on Budha's
     greatest-elongation birth day, where the hover ring crossed it. A first build tried inward, then outward where
     inward met another box: the sweeps then put Budha's chevron on its far lane in 12 whole-day frames and 12
     Devanagari frames, each with Candra's dot or chevron inward, so the near lane's beside is inward always, as the
     other tracks' is outward always.
39. **The legend's swatches.** The asta and vakra swatches were 14 px. The vakra swatch's dash pattern (4 · 3) then
   ended in a gap, so its visible gap to its word was 8 px where the asta swatch's was 5 px. The line swatches are now
   11 px (the vakra's dash · gap · dash, 4 · 3 · 4, exactly). The capsule swatch keeps its 14 px. Every swatch ends 5
   px before its word.
40. **The side column, review 3.**
   - The almanac's next event carried a 2 px accent rule. Under Birth and Birth day the dial's moment is the birth, not
     now, so the accent took a meaning beside the focus. The 2 px rule also shifted the rows between by 1 px whenever
     the next event moved. The rule is now ink (`--text-1`), as thick as before, drawn as a 1 px border with a 1 px
     inset shadow beneath it, so every row keeps one height. The word `next` still marks the row.
   - The almanac's rules now bleed 8 px each side, as the motion table's do, so the panel's two lists share one pair
     of edges.
   - The `Gati` heading took 600 13/20. Every Strength panel heading is 500 15/20 in the UI face (strength.css
     `.st-head h2`), and `Gati` now takes that rule. Its row is 28 px from the panel's 12 px top, as the card's title
     row is, so the two headings stand level.
41. **The zone of the dial's times.** No time on the Gati surface named its zone, while the time bar prints `IST`. At
   Tromsø, or with a display zone other than the birth's, a reader could not tell which clock was meant.
   - The dial states the zone in its own caption, `Times IST`, the row above the mode line in the bottom-left corner:
     the zone's short name at the dial's moment (the instant, the birth, or the birth day's start), else its offset
     (`Times UTC+05:30`). The zone does not join the mode line: at B = 600 the corner's second row holds 169 px clear of
     the numerals' ring, and `Transit · 2026-12-11 22:30 IST` (180 px) or `Birth day · 1987-08-23 · times IST` (204 px)
     would raise `CaptionError`. The third row holds 143 px; `Times UTC+05:30` takes 90 px.
   - The spoken mode line names the zone: `Transit · 2026-12-12 17:43 IST`, `Birth · 1987-08-23 04:52 IST`, and under
     an unknown time `Birth day · 1987-08-23 · times IST`, which states the zone of the part-day words. The announcement
     after ←, → or N uses the Transit form.
   - The almanac's heading row states the zone of its dates in the same words, `Times IST`, as the kit's time caption
     begins.
42. **The mean nodes' Motion / day under an unknown time (ruling C15).** The motion table printed `undetermined` for
   Rāhu and Ketu on every unknown-time chart, while the planet table and the inspector print a mean node's motion
   (−0°03′10″ every day) as known: C15's rule has one home, `planetFacts.cellVaries(chart, p, 'mot')`, and the motion
   table now reads it. Under mean nodes the nodes' Motion / day is the chart's `speedLon`, unmarked; under true nodes it
   is `undetermined` in the Varies mark, as every other row's.
43. **The zone over the times a surface prints (amends delta 41).** Delta 41 named the zone at one instant (the dial's
   moment), while each almanac row and each part-day time is printed in the zone's offset at its own instant. Where
   summer time begins or ends inside the cycle or the birth day, the caption misnamed the rows on the other side: at
   Tromsø the 2026 cycle under `Times CET` printed its August to October rows in CEST.
   - Each caption now covers every time its surface prints: the almanac's caption its rows; the dial's corner, the
     spoken mode line and the State column's title (which said `local time`) the dial's moment, or over the birth day
     the window's two ends.
   - Where one offset holds for all of them, the caption is delta 41's: `Times CEST`.
   - Where the offset changes, the caption names each zone in time order, `Times CET, CEST`, and its title says
     `Europe/Oslo: each time is shown in the zone’s offset at that time (CET UTC+01:00, CEST UTC+02:00)`. A zone with no
     short name is named by its offset, an offset after an offset without its `UTC` (`Times UTC+03:30, +04:30`: the
     whole `Times UTC+03:30, UTC+04:30` stands on the numerals at B = 600); the title gives both whole. The Daśā view's
     `Times in Oslo, offset varies` names neither offset, and a place's name does not fit the dial's corner
     (`CaptionError` at B = 520).
44. **The pending series in the hub (amends delta 35).** R-R's readout says which series is computing. With no graha
   focused, nothing on screen said so: an empty `PendingSeries` stood over each pending track, and the words were in the
   spoken list alone. The hub, empty when no graha is focused, now lists the pending series in the label mode, its last
   line `computing` (`Śani, Guru,` / `Maṅgala` / `computing`), each line 10 px and inside the keep-out (the lines are
   broken to fit it). The hub is already a keep-out for the labels, so nothing else moves as the series land. A focused
   graha keeps its readout (delta 35).
45. **A short capsule is a hollow ring (amends delta 27).** The ring with a 1.5 px dot at its centre is the shape of the
   ☉ glyph, drawn on the same axis: over a birth day with Maṅgala, Śukra and Budha near the Sun the dial showed four
   suns, told apart by colour alone. A piece under 4 px is now a hollow `--caution` ring of the capsule's half width
   about the piece's middle, as the prototype drew it, with no dot and no hairlines. The legend's `day’s range` key
   shows both forms: the ring, then the stadium.
46. **Candra's conjunction and opposition by their names (amends delta 12).** In Candra's almanac the conjunction is
   `amāvāsyā` and the opposition `pūrṇimā`, each with its English gloss (`conjunction`, `opposition`), set in IAST as the
   other terms are. Every other graha keeps the English names.
47. **From Sun in Transit before the chart lands.** While the chart at the instant was in flight, the dial drew each
   graha at SU2's e and the motion table's From Sun read `computing`: the two disagreed on whether e was known. From Sun
   now prints the e the dial draws (SU2 at the instant) until the chart lands, and the chart's after. Motion / day,
   State, Orb and Ceṣṭā still wait on the chart.
48. **The side column states its moment and its columns.**
   - The `Gati` heading did not say which moment the motion table and the almanac read; in Transit they change while it
     reads the same. The heading now carries the card's mode line after it in the text-3 colour (`Gati गति Transit ·
     2026-12-13 14:33`).
   - The gloss गति inherited base.css's Devanagari 1.1em and 1.5 line, which stretched the heading's line and set its
     baseline 4 px below the card title's beside it. It now takes the Strength titles' gloss: 13 px on a line-height of
     1 (`.st-head h2 .deva-gloss`), so the two titles share a baseline.
   - The almanac's zone caption stood flush right over the e column, where it read as that column's head. The almanac
     now has a head row on its own columns: the zone caption heads the date column (`Times IST`), then `Event` and
     `From Sun`. The rows and the head share one grid (subgrid), so each head stands over its column.
49. **The State cell in the planet table's tags (amends delta 22).** The State cell wrote bare letters: a screen reader
   heard `C`, and the Devanagari letters had no language. A flag that holds the moment or the day is now the planet
   table's tag (`.tag`, the label script's letter, its word read to a screen reader, `lang` on a Devanagari letter); at a
   moment its title is the planet table's (`StateTags`: the distance and the orb of the chart the dial reads), over the
   birth day a title with no value of the working chart (`Combust (asta) all day`). A flag open over the day with no
   time is the greyed tag (`.tag.vy`) alone, as the planet table draws the same open flag, heard `combust,
   undetermined`, its title `Combust (asta): undetermined.` and why; the dial's label keeps `C: undetermined` (delta
   16). `C undetermined` took 104 px with the cell's padding, past any State width the side column has. A flag that
   changes is the tag followed by its times (`until 18:24`), joined to it by a no-break space, so a tag never ends a
   line alone; the words break at their spaces only where a line cannot hold them (a refused cycle's `R changes at
   14:52`). Under an unknown time State takes 4 px from Orb (92 and 36), so `C from 15:18` (89 px) stands on one line.
50. **A refused cycle (INSTRUMENTS T1-10 States; IR-SU Request 14; rulings C2, C3).** A graha whose SU1 call failed
   stayed a `PendingSeries` for good. It is now drawn in its refused state:
   - A graha is refused where its SU1 call fails with `DATE_OUT_OF_RANGE`; over the birth day, where its call at the
     window's start or at its end does, for the whole day (C2).
   - Its track is plain: no asta or vakra arc, no end tick, no orb mark. Budha's and Śukra's lanes, whose ends (±GE)
     come from SU1, are drawn as whole circles at their two radii.
   - Its lane and chevron come from SU2's `sense` (C3): at a moment the last `turns` entry at or before it, else
     `atStart`; over the birth day `atStart`, changed at each turn inside the window. SU2 gives the sense of Candra,
     Maṅgala, Guru and Śani too, so their chevrons are drawn from it (ruling 3's first branch). In Birth with a known
     time the dial asks GO4 over one day from the birth instant for it, once SU1 has refused.
   - Its e, C and R at a moment are the chart's (Birth) or the transit chart's (Transit). Over the birth day its capsule
     and From Sun are SU2's as for a served graha; C is the chart's for the whole day where `dignity.combustion.<P>` is
     not indeterminate, else open with no time; R is the chart's for the whole day where
     `unknownTime.arcs.<P>.stations` is empty, else open, its change times those stations (`R changes at 14:52`, with
     no direction word).
   - The label's title, its spoken line and Copy as text end `beyond ephemeris`; its almanac reads `beyond ephemeris`
     in place of the rows.
51. **Kālāṃśa in Transit keeps the keys while the chart is in flight (amends delta 31).** Under kālāṃśa every graha
   waits on the chart at the instant (C has no SU1 event). A ← or → past the instant's prefetched neighbours left no
   graha and no hit target: focus fell to `<body>` and the next press was lost. While no target stands, focus now
   rests on the dial's host (`.sy-host`, `tabindex="-1"`), which takes the dial's keys (it handles a key whose target is
   itself or a hit target, never the mode control's); when the cursor's graha lands, focus returns to its target. The
   cursor (`view.reference`) is never rewritten by a fallback: each target carries `data-key`, and focus returns to the
   cursor's own target.
52. **Labels near the Sun and near chevrons; end ticks closer than 3 px.**
   - A chip stands at least 4 px further from the ☉ glyph than from other boxes, so a label beside the Sun is not read
     as the Sun's, wherever a place holds so: each tier group of deltas 18 and 25 is tried first with the gap, then
     without it. A label placed without it is counted (`labelsNearSun`) and listed with the sweeps' other tiers
     (ruling C22): near a new moon with Budha and Śukra beside the Sun, Devanagari labels at the narrow bodies find no
     place with it.
   - A leader ends at the abbreviation's or a words line's glyph box, not the superscript's raised box, unless that
     leader would cross the superscript; it keeps 2 px from another graha's chevron.
   - Over the birth day, where a caution stub between the two cycles' ends is shorter than 3 px, one end tick is drawn
     at the outer end in the stub's caution colour, its title naming both ends' e; two ticks 1.5 px apart read as one
     thick tick.
53. **N in Birth is the time bar's.** Delta 32 binds the dial's N in Transit only. In Birth and Birth day the shell's N
   (`instant.now`, the time bar's own) applies: it returns the tab's instant to now, and the dial, which shows no
   instant there, does not change.
54. **Collapsed, the rail keeps the card's height (I1; T-TRAD).** The collapsed card was a 48 px rail of its content's
   height (`height: auto`). At a 900 px window the view then stopped scrolling, its 10.5 px scroll bar gutter went
   (delta 8), and the side column grew from 445.5 to 456 px at 1440 and from 365.5 to 376 at 1280: the companion moved
   on a collapse. The rail now keeps the card's 683 px, so a collapse changes the card's width alone and the side
   column, its table and its almanac stand as they stood at every window.
55. **The focus ring crosses no label.** The focus ring was the kit's default, the edge of the 24 × 24 px hit box
   about the dot. A label stands as close as 3.5 px from its mark's box (its chip 1.5 px clear of it, the glyphs 2 px
   inside the chip), so the box's edge, 8 px from the mark, ran through the label's first glyph whenever the graha took
   keyboard focus (Śani's `S` in the reference chart's High contrast shot). The target now keeps its box as the hit
   area and draws its ring on the mark (the kit's `hitOutlined`): 2 px wide, its outer edge the hover ring's (6.5 px
   from a dot's centre, 2.5 px outside a capsule's outline), so it clears every label's glyphs by at least 1 px and
   its chevron by 0.75 px.
56. **A rule-line tag's words carry no brackets (IK.md §11).** The tags read `[orb longitude]`, `[geocentric]`,
   `[kālāṃśa fell back]` and `[kālāṃśa may fall back]`: INSTRUMENTS' brackets are notation for a tag, and the kit's
   chip is the tag's bracket, so the chip drew a bracket inside a bracket. The words are now `orb longitude` (or
   `orb kālāṃśa`), `geocentric` (or `topocentric`), `kālāṃśa fell back` and `kālāṃśa may fall back`; T-AUDIT fails a
   tag whose drawn words start with `[`. The deltas above keep the bracketed words they were written with.

57. **Transit near the ephemeris's ends (review green 2).** Transit asked GO4 over its 60-day bucket and one bucket each
   side, and nothing kept that window inside the ephemeris (`JD_UT_MIN` 2378496.548, `JD_UT_MAX` 2597641.493). For an
   instant the app accepts within about 60 days of either end (2399-10-31 to 2399-11-30; 1800-02-01 to about
   1800-03-24) the window crossed it, the validator refused the request (`INVALID_INPUT`), and with no series no graha
   was drawn: six `PendingSeries` stood for good beside `a series could not be computed` (against R-R). The landed
   neighbour that covered the instant was read only if it had landed before the instant changed.
   - The fetched window is clamped to [`JD_UT_MIN`, `JD_UT_MAX`] (as the Kakṣyā Field's is); the visible bucket always
     holds an accepted instant, so the clamped window does too.
   - The series is picked at each landing: the bucket's own once it lands, else a landed neighbour that covers the
     instant, read again whenever the cache changes, so a neighbour that lands later is drawn at once.
   - At Transit 2399-11-20 12:00 UT on the reference chart every graha is drawn: Śani and Candra served, Guru and
     Maṅgala refused on their tracks with their chevrons west, Śukra refused on its far lane (east), Budha refused on its
     near lane (west); at 1800-02-15 12:00 UT every graha but Candra is refused, Budha and Śukra on their far lanes
     (east). INSTRUMENTS T1-10 T-STATE's Transit at 2399-12-29 12:00 UT has no transit chart (the engine refuses its
     UTC date, IR-SU §4.1), and since SCOPE C90 the tab's instant cannot be set there (delta 88); 2399-11-20 12:00 UT,
     with Budha refused, takes its place (request to the lead).
58. **A refused Budha's or Śukra's lanes span its greatest reach (amends delta 50).** Delta 50 drew both lanes of a
   refused Budha or Śukra as whole circles, through ±90° and 180°, where neither graha can stand: a jyotiṣī reads a lane
   as the graha's possible places. With no ±GE from SU1, each lane now spans [−R, +R], R the widest the graha's e
   reaches in the app's range rounded up to a whole degree: Budha 28°, Śukra 48° (`LANE_REACH` in model.ts). Its ends
   are open (no connector), since where the graha changes lane is not known. R is a drawing bound only: it is never
   printed, spoken or checked as a value. Working (provenance derived): pyswisseph 2.10.03, |λ − λ☉| sampled every
   0.5 day over [`JD_UT_MIN`, `JD_UT_MAX`] (2 days topocentric) and refined by golden-section search at each local
   maximum: Mercury 27.7926° (geocentric, JD 2581299.126, 2355-04-04), 27.7930° topocentric at Tromsø, 27.7927° at
   Chennai; Venus 47.2768° (geocentric, JD 2404045.649, 1869-12-14), 47.2766° at Tromsø, 47.2789° at Chennai. The
   ayanāṃśa cancels in e, so the bound holds under every one. The chevron ahead or behind stays within [−R, +R] (delta
   38), and the last 6 px of each end stay clear of chips (delta 24).
59. **A flag's time stands on one line with its tag (amends deltas 49 and §1).** Delta 49 gave State 92 px over the
   birth day and said `C from 15:18` (89 px) stood on one line. Measured in the 2x shots it needs about 83 px of content
   (95 with the padding), and the 92 px column scaled to the table gave 80 at 1440 and 82 at 1280: Candra's cell broke
   `C from` / `15:18` at both widths, its row two lines tall. State now takes 4 px more from Orb (96 and 32; `12°` and
   the head `Orb` are about 19 px), and a flag's time phrase (`from 15:18`, `until 18:24`) is joined by no-break spaces,
   so it never breaks; a longer phrase (a refused cycle's `changes at 14:52`) still breaks at its other spaces. The e2e
   holds each flag on one line box at 1440 and 1280.
60. **Candra's tithis in the label mode (amends delta 46).** Delta 46 set Candra's conjunction and opposition as
   `amāvāsyā` and `pūrṇimā`, fixed lower-case IAST under every label mode, while the app writes these tithis' names as
   `Amāvāsyā` and `Pūrṇimā`, and `अमावास्या` and `पूर्णिमा` under Devanagari labels (`AMAVASYA_NAME`, `PURNIMA_NAME`).
   The almanac now takes those names in the label mode's script (`sanskritMode`: IAST under English and IAST labels),
   `lang` set to match, the English gloss kept. Asta, udaya, vakrī and mārgī follow the label mode too (ruling C65,
   delta 70).
61. **The tracks under Increase Contrast.** Under the High contrast themes and the OS's `prefers-contrast: more`,
   `--chart-line` steps up to the frame ink and that to `--text-1`, the vakra arc's own ink: the arc's dashes filled in
   with its track and read as plain track, while the legend still showed a dashed key. There the tracks and lanes take
   `--line` (`--line-strong`, which is darker than the default `--chart-line`), so a dash stands on a lighter track; the
   focus graha's track keeps the accent. The e2e reads the two strokes apart under each contrast mode.
62. **A caution stub is dotted and keyed (amends §7 and delta 52).** A stub where the birth day's two cycles differ was
   told from the rest by its caution colour alone, and a stub under 3 px was one end tick of the ordinary shape: colour
   was its only signal, and the legend did not key it. A stub is now drawn in round dots in the caution colour (the
   app's dotted Varies rule), its arc at its kind's width, and a short stub's one tick dotted alike; wherever a stub is
   drawn the legend adds `end varies` with a dotted swatch, titled `The birth day’s two cycles differ here: the arc’s
   end moves over the day`. The key is no wider than `day’s range`, so the keys' block keeps its column: a wider key
   (`end moves over the day`, 132 px in the test metric against 66) moved the block's top row into the numerals'
   ring at every width (CaptionError).
63. **A refused cycle is stated on the card (amends delta 50).** A refused graha's plain track was explained only in
   titles, the spoken list and Copy as text: a sighted reader could not tell a refused graha from one with no event
   near. With no graha focused, the hub now names the refused grahas in the label mode, the last line `beyond
   ephemeris`, as delta 44 names pending series (while any series is pending the hub lists those alone, the refused once
   none is); a focused refused graha's readout ends with the line `beyond ephemeris`. The card's note line cannot hold
   the words: at 1280 it has about 60 px left beside the title and the controls, and it clips. The hub's lines, pending
   or refused, are marked `data-list` (`pending`, `refused`) and `data-line` (`names`, `last`), not `data-pending`
   (delta 44 marked them so), which marks a series' held area: the kit's view switch reads each `[data-pending]` in the
   card as a pending series, and a cold switch would have named the hub's `names` and `computing` as series outside
   the named exceptions.
64. **The minute tick commits nothing outside Transit at now (T-IDLE).** The dial read the app's clock in every mode,
   so at each minute boundary it re-rendered, and React 19 writes a radio's `name` and `type` again on every commit:
   the two radios of `Dial instant` gave T-IDLE's `input name ×4, input type ×2`. The clock is now read by the card's
   thin wrapper and passed in only in Transit at now, the body memoised, and the mode control memoised with stable
   props, so a re-render of the body commits no radio either. In Transit at now the dial still moves once a minute (I5).
65. **The host keeps its keys but Enter and Space; it is named (amends §5 and delta 51).** The host (delta 51) passed
   Enter and Space to the cursor's graha, so a click on the card's blank part (which focuses the host) and then Space
   selected a graha that was never focused, against §5's `acts on the focused graha only`. On the host Enter and Space
   now do nothing the dial binds. The host is a group named `Sūryāntara Dial`, and `Sūryāntara Dial: computing` while
   no target stands, so a screen reader does not announce an unnamed group; its focus ring is the global one, rounded to
   the card's corners.
66. **The almanac's type and its date column.**
   - The almanac stays at 11 px on 20 px rows, a step under the motion table's 12 / 24, as a deliberate difference from
     the prototype's `.ptable`: at 12 px its widest row (`1987-10-16 22:15 vakrī station, retrograde from here +20°25′`,
     345 px at 11 px in the 1280 shot) would need about 376 px against the 1280 column's 365.5 and its name would wrap
     (delta 20), and twelve rows at 24 px would stand 48 px taller than the card.
   - The date column is sized by the dates alone: the zone head contributes no width (`contain: inline-size`) and
     wraps at its spaces where it is wider (`Times UTC+05:21:07` on a birthplace clock), so the Event column stands
     where it stands on any chart with dates of the same width.
67. **Focus moved off the dial in flight is not taken back (amends deltas 31 and 51).** Focus came back to the cursor's
   target whenever it stood on `<body>` when the new instant's paint came, so a blur in flight (Escape to the page, a
   click on a blank part outside the card) was undone when the chart landed: focus was taken from the page. Focus now
   comes back only when it fell to `<body>` because the dial's own commit took the focused element away; where the
   element focused at the key press (a target or the host) is still in the page and focus has left it, the dial gives
   nothing back. The motion step's day step blurs in flight and holds its last frame equal to the cold render's.
68. **A landing moves nothing already drawn (R-H; amends deltas 21, 44, 62 and 63).** Once the kit could empty its
   cache (IK.md §13), the e2e's view switch was cold for the first time, and each landing moved what stood: the
   legend's rows are set from the bottom, so the lanes' row, shown only once Budha or Śukra had landed, and the stubs'
   key, shown once a stub was drawn, lifted the rows above them; Budha's and Śukra's lane connectors were one path, so
   Budha's landing changed Śukra's; the hub's pending list, marked `data-list`, was read as drawing and its lines left
   as each series landed.
   - The lanes' row (`lanes: outer far, inner near`) stands in every state: Budha and Śukra are dialled in every mode.
   - The stubs' key is the legend's top row, so its arrival moves no other row; the key block's column is the widest
     key's, `day’s range` (66 px in the test metric) against `end varies` (60), both in the birth day alone.
   - Each graha's lane connectors are a path of their own (`data-graha`).
   - Each line of the hub's pending list is marked `data-pending` with the series name of a graha it lists (the last
     named on it; the `computing` line, the list's last), so the list is part of those series' held areas: from the
     commit where a series lands no line lists it, so none is marked with it, and the kit's view switch reads only the
     dial's own series' names.
     `data-list` and `data-line` stay. The refused list is drawing and is not so marked.
69. **A label that stands keeps its place when another graha lands (R-H, R-R; amends §4 and §11; withdrawn by delta 72).** The labels were
   placed together over every landed graha's marks, the fewest places first, so a landing moved a label that stood:
   on the reference chart Budha's when Śukra landed after it, and one label near the Sun when Maṅgala, Śukra or Budha
   landed last, at both widths in Birth and Birth day (the cold view switch's 8 `nothing moves` failures in
   `S16-green-b2rev3-r4`). A scene now records the places it made, and the next scene of the same tab at the same box,
   mode and instant starts from them:
   - A graha whose mark stands as it stood (its place, lane, extent and sense) and whose label reads the same keeps its
     chevron where that place is still clear, and its label (chip, leader and words) where it still meets rules 1 to 3
     and a leader's terms among the marks now drawn. A kept label is held to the hard rules only: a lane that lands
     under it, or a chip that now stands within the ☉'s extra gap, does not move it, and the scene counts it as delta
     18's and 52's last tiers count theirs (`labelsOnTracks`, `labelsNearSun`, `leadersAlongOwn`; C22).
   - The grahas that land are placed about the kept labels and chevrons: the fewest places first among them, at the
     tiers §4 orders. Where none of the orders places them, every label is placed afresh, as at a first paint; that
     landing moves labels, and the scene counts each label so placed again (`labelsPlacedAgain`). A landing graha's
     chevron takes a place on another graha's kept label only where it has no other (beside, its last place).
   - While a graha's series is pending, no label stands where its marks may stand once it lands, and no leader
     crosses there (its zone): within `RESERVE` of its track (the farthest of its dot, capsule and end ticks from the
     track, and 1 px: 6 px at the 1440 body, 5.75 at the 1280), and for Budha and Śukra the band from `RESERVE` inside
     the near lane to `RESERVE` outside the far one, within the lanes' reach of the ☉ (`LANE_REACH`, 28° and 48°) and a
     dot and 1 px past it. A landed graha whose label has no place off the zones (no order of §4 places it) waits: its
     dot, chevron and hit target are drawn, its label is not, until a landing leaves it a place; the scene counts each
     (`labelsWaiting`). A label appearing moves nothing that stood. Only a chevron beside its mark (its last place)
     reaches past its own zone; a landing that draws a mark under one moves it.
   - The record is the tab's, not the mount's, and holds the last 64 boxes, modes and instants laid out. A card
     mounted again (a segment switch away and back, a cold view switch) starts from it, so its labels stand where they
     stood before, whatever order its series land in this time. The first layout at a box, mode and instant places
     every label together, as before.
70. **The almanac's terms in the label mode (ruling C65; amends deltas 12 and 60).** The almanac wrote asta, udaya,
   vakrī and mārgī in IAST under every label mode, beside Candra's tithis in the label mode's script. Under Devanagari
   labels they are now अस्त, उदय, वक्री and मार्गी (`lang="sa-Deva"`); under English and IAST labels they stay IAST
   (`sanskritMode`), each with its English gloss. The dial's legend and captions are English with IAST terms
   (`asta (C)`, `vakra (R)`, `orb in kālāṃśa: no asta arc`), the letters in the label mode, as before.
71. **The `Gati` heading on the card title's baseline under C58 (amends deltas 40 and 48).** Delta 40 set the heading
   1 px high in a 28 px row, so its baseline met the 13 px card title on that title's own centred 18 px line. Ruling
   C58 moved the card title onto the host cards' baseline: the kit gives the title an empty inline box carrying the
   host title's strut (`--inst-title-strut` on `--inst-title-line`, 19/24 by default), whose line starts
   `--inst-title-top` (10 px) from the card's top. The title now stands 29 px in, and the heading 30.5 px in: 1.5 px
   low (e2e run S16-w3-r1: 204.5 against 203.0 at 1440 and 1280).
   - The heading takes the same three properties and the same empty box. Its line starts `--inst-title-top` from the
     panel's top (the panel's 12 px top padding less 2 px) and takes the strut, so its baseline is the card title's by
     construction, whatever font metrics apply. Its 15/20 words, its gloss and its mode line sit on that baseline,
     unchanged.
   - The row keeps its place: the line's 24 px and 6 px under it, then the 8 px margin, end where the 3 + 20 + 5 px
     row did. Nothing below the heading moves.
72. **The grahas land together (R-R; amends §3, §4 and deltas 44, 68 and 69; delta 69 is withdrawn).** A label is
   placed about every other dialled graha's marks (rule 3: its dot or capsule, its arcs, end ticks and lanes, its
   chevron and its label), so the place of one graha's label reads every graha's SU1 call, not only its own. Delta 69
   drew each graha as its own call landed and kept each label where it stood, so the last scene depended on the order
   the calls landed in. Review 1 of wave 3 laid the reference chart out over all 720 landing orders: at the reference
   birth, clockwise, at the 1440 body, 16 distinct last scenes, none of them the layout of all six at once, and the
   issue order's with one label on another track and two leaders along their own (against S16-A1's `none at the
   reference birth`). A graha whose label had no place off the pending grahas' zones was drawn without it
   (`labelsWaiting`): a dot without its label, a wrong paint under R-R.
   - No dialled graha is drawn until every dialled graha's series has resolved: landed, refused beyond the ephemeris
     (§9 delta 50), or settled without a drawing (every request it reads answered, landed or failed, none of them
     superseded and asked again; where one failed the card's note says a series could not be computed). The others are
     then drawn without it, and it stays a `PendingSeries`. Until then each graha is a
     `PendingSeries`, the hub lists all six (delta 44), and the motion-table cells that read the dial's series (State
     over the birth day) stay pending. Then all land in one commit, laid out once: the scene is the layout of the full
     set, whatever order the calls landed in, and its tier counts are that layout's.
   - Delta 69's record of the places a scene made, the pending grahas' zones, `labelsWaiting` and `labelsPlacedAgain`
     are gone. A card mounted again lays out the same inputs and stands as it stood.
   - Each graha's series now reads the six SU1 calls, so it lands with the last of them. The view switch's named
     exceptions keep the figure INSTRUMENTS-PORT §6.8 gives each graha, so Budha's series, the first, is held to
     200 ms with all six calls in it (request to the lead: §6.8 names each graha's series as pending on its own SU1
     call).
73. **A Budha or Śukra label stays off its own other lane (amends §4 rule 2 and delta 38).** Rule 2 barred a chip from
   its own lane past one of its own end ticks, and the other lane usually has no tick between, so the chip could
   stand on the lane the graha's mark is not on. There the name reads as the graha on that side of the Sun: Śukra's
   `Ve` on its far lane while its dot is on the near lane, heading for its inferior conjunction (review 1 of wave 3: 276
   such chips in 2920 whole-day Transit frames, Śukra on its near lane with its chip on the far lane on 68 whole days,
   JD 2461299–2461331 and 2461344–2461378; Budha at JD 2461472 and 2461708 and at the 1800-02-15 edge). A chip of
   Budha or Śukra never meets the lane its mark does not stand on, as drawn (within [−GE, +GE], or the greatest reach
   for a refused cycle), its 1 px stroke included, as delta 38 keeps the chevron off it. A capsule whose day runs on
   both lanes stands on both, and neither is barred. The rule is hard, as rule 2 is: the chip gives way, never the
   lane.
74. **The legend's terms in the label mode (ruling C65; amends delta 70).** Delta 70 kept the legend in IAST under
   Devanagari labels: `asta (अ)` and `vakra (व)` beside the almanac's अस्त and वक्री on the same surface. C65's terms
   follow the label mode wherever the Gati surface writes them. Under Devanagari labels the legend's keys read
   `अस्त (अ)` and `वक्र (व)` (the arc's own word, vakra, in the label script), each key `lang="sa-Deva"`, and the
   kālāṃśa rows' term follows (`orb in kālāṃśa: no अस्त arc`, `kālāṃśa undefined: no अस्त arc`). Under English and
   IAST labels the legend is unchanged.
75. **Transit beyond the charts' range is refused and stated (ruling C65, S16-A4; amends §3 and delta 57).** → steps
   the time bar's instant a day with no bound, and the time bar may hold any instant, so Transit reached instants
   whose chart the engine refuses: it computes a chart only for a civil date from 1800-02-01 to 2399-11-30
   (astro-core §1.3.1), and Transit's chart is built at its UTC date. There the transit chart was refused
   (`DATE_OUT_OF_RANGE`), a graha whose SU1 call was refused waited on that chart for good, and past the ephemeris's
   own end (JD 2597641.493) the IPC validator refused every request, so all six stayed pending (review 1 of wave 3:
   2399-12-15 and 2400-01-10). Transit reads the chart at the instant (each graha's e, C, R and Motion / day;
   INSTRUMENTS T1-10 States), so an instant whose chart is refused is refused as a whole:
   - The instant is beyond the charts where its UTC date is before 1800-02-01 or after 2399-11-30, or where the engine
     refuses its chart (`DATE_OUT_OF_RANGE`).
   - The dial asks nothing at that instant (no chart, GO4 or SU1; the prefetch neither, and the charts asked ahead are
     only those inside the range). It draws its frame and no graha, and nothing is pending.
   - It is stated: the hub lists the six grahas with `beyond ephemeris` last (delta 63), and a focused graha's
     readout reads `beyond ephemeris`; under the table a note reads `Beyond the ephemeris: charts are computed from
     …` (its bounds as instants in the dial's zone since delta 81); every cell that reads the
     transit chart is the empty value with that reason in its title; each graha's spoken line reads `<graha>: beyond
     ephemeris`, and the spoken list and Copy as text end with the sentence; the host is named `<mode line>: beyond
     ephemeris` (delta 79).
   - The civil range lies more than 30 days inside the ephemeris's own (JD 2378496.548 to 2597641.493, astro-core
     §1.3.1), so every request the dial asks at an instant inside it passes the IPC validator; an SU1 call whose cycle
     reaches past the ephemeris is refused and drawn plain as before (delta 50).
   - ←, → and N still move the instant, and ← brings the dial back inside the range. (Since SCOPE C90, delta 88, a
     step out of the range is refused; this state is reached where the bus holds an instant the engine does not
     chart.)
   - INSTRUMENTS T1-10 T-STATE's Transit at 2399-12-29 12:00 UT is such an instant: the transit chart, which a refused
     graha reads in Transit, is refused there, so the dial states the refusal instead of drawing Budha from `sense`
     (request to the lead). Since C90 the tab's instant cannot be set there (delta 88).
76. **The Ceṣṭā cell's reason by mode and cause.** The empty Ceṣṭā cell read `Ṣaḍbala is not defined for this birth (no
   sunrise or sunset)` in every mode. In Transit it read the transit chart (Tromsø on 2026-12-14, in the polar night),
   so it named the birth for a fact of the instant, and the engine's other cause, a reserved setting
   (`UNVERIFIED_RULE`), got the polar reason. The title now reads `Ṣaḍbala is not defined for this birth: ` in Birth
   and Birth day and `Ṣaḍbala is not defined at this instant: ` in Transit, followed by the engine's own words for the
   cause: the warning the chart carries from strength §B3.0 (`SUNRISE_POLAR`) or §B4 (`UNVERIFIED_RULE`), after its
   first colon.
77. **A lane's connectors with its lanes.** Each of Budha's and Śukra's connectors, which join its far and near lanes at
   ±GE, kept the line ink while its lanes took the accent under the focus, so the focus read as two broken lanes, and
   under Increase Contrast they kept the full ink while the lanes took `--line` (delta 61). The connectors now take
   their lanes' stroke in every state: the accent under the focus (`sy-focus-conn`), as the frozen prototype draws them,
   and `--line` under Increase Contrast.
78. **The side column does not follow the scroll bar (amends delta 8).** The right column was `minmax(0, 456px)` at
   1440 and `minmax(0, 376px)` at 1280, so it was 456 px or 445 px as the workspace showed its scroll bar or not (a
   chart's warning banner dismissed, a shorter card), and the motion table's columns moved about 9 px between charts.
   Its widest is now the width it has beside the scroll bar, 445 px and 365 px: from a 1280 px window up, the column is
   that width whether the workspace scrolls or not. Where it does not, the 11 px is left at the row's end. The e2e
   reads the column beside the scroll bar as 445 px and 365 px (the review's shot: 890 device px at 2×), not delta 8's
   445.5 and 365.5, which a first fix took as the widest and which left the column half a pixel narrower on a
   scrolling chart than on one that does not scroll.
79. **One name per container (amends §5 and delta 65).** The host, a group named `Sūryāntara Dial`, wraps the card's
   region, named by its title `Sūryāntara Dial सूर्यान्तर`, so a screen reader said the instrument's name twice on
   entry. The host is named by the dial's instant, its mode line (`Birth · 1987-08-23 04:52`, `Birth day ·
   1987-08-23`, `Transit · …`), which the region's name does not carry, and `<mode line>: computing` while no target
   stands. Focus on the host still says where it is and what the keys act on.

80. **The view switch reads the motion table in Transit too (amends §11's note on the view switch).** Transit's cold
   view switch read the card alone (`companion: null`), because the motion table's cells that read the transit chart
   are pending at the first paint and §6.8 names no exception for them; so those cells were never held to a figure
   (review 1 of wave 3). §6.8 lands that chart within the switch's 150 ms: the table paints by 34 + 15 + 50 = 99 ms from
   the key press. The switch now reads the side column in every mode, and in Transit names those cells' series,
   `Transit chart` (`computeChart` at the instant, `sensitivity: false`), with the figure the kit times from the view's
   first request: 15 + 50 = 65 ms (the shell's 34 ms is not in a figure, §6.8). SCOPE C96 keeps this named exception.
   Its derivation, term by term: INSTRUMENTS-PORT §6.8 lands the motion table, Motion / day included, 99 ms after the
   key press, as 34 + 15 + 50 ms: 34 ms is the shell's, from the press to the view's first request; 15 ms is
   `computeChart`'s budget at an instant with `sensitivity: false` (§5.4, `bench:host`); 50 ms is the first paint's
   budget after the reply (S16-A5). The kit's `viewSwitch` times each named exception from the first view request
   after the press, not from the press, as §6.8's other figures are written (the k-th graha in Transit at
   15 + 150 + k × 150 + 50 ms, with no 34), so the figure is 99 − 34 = 15 + 50 = 65 ms. The
   exception is needed because the table's cells that read the chart are pending at the first paint in 18 to 20 of
   20 cold runs (§10), and the kit fails every pending label that is not named.
81. **The beyond note gives the range as instants in the dial's zone (amends delta 75).** Delta 75's note gave two
   bare dates, `charts are computed from 1800-02-01 to 2399-11-30`, but those are UTC dates (Transit's chart is built
   at the instant's UTC date) while the mode line beside the note is in the dial's zone, so near either end the two
   disagreed (review 2 of wave 3): at Chennai, Transit at 1800-02-01 03:00 local is 1800-01-31 21:06:32 UT (in
   Asia/Kolkata's tz database offset for 1800, +05:53:28, which is Kolkata's local mean time, not Chennai's) and refused while its mode line reads a date the note said was computed; in a zone west of
   Greenwich, 2399-11-30 18:00 local is refused likewise. The note now names the first instant the engine computes,
   1800-02-01 00:00:00 UT, and the first it does not, 2399-12-01 00:00:00 UT, as the mode line prints an instant: the
   date and time in the dial's zone, with the seconds where the wall time has them (an offset in seconds, such as a
   tz database zone's local mean time before standard time),
   each bound followed by its own zone word (`zoneWord`), since the two may stand in different offsets, all in the
   display's numerals. `until` names the first instant refused, as a flag's `until 18:24` does. At Chennai: `Beyond
   the ephemeris: charts are computed from 1800-02-01 05:53:28 UTC+05:53:28 until 2399-12-01 05:30 IST.` The cells'
   titles, the spoken list and Copy as text carry the same sentence.
82. **No orb mark where no graha or lane is drawn (amends deltas 50 and 75).** Beyond the charts' range the dial drew
   every graha's orb marks although delta 75 draws `its frame and no graha`, and Budha's and Śukra's eight marks stood
   in empty space where their lanes are not drawn; at a pending first paint Budha's and Śukra's marks stood so too,
   before their lanes landed (review 2 of wave 3, the shot `162-…-beyond-2399-12-01-card`). An orb mark marks a
   graha's track at ±orb:
   - Śani's, Guru's, Maṅgala's and Candra's tracks come with the chart (INSTRUMENTS-PORT §6.8), so their marks are
     drawn while those grahas are pending, as before.
   - Budha's and Śukra's lanes come with their SU1 calls (their ±GE), so their marks wait for their lanes and land
     with them (delta 72).
   - Beyond the charts' range no orb mark is drawn: the motion table's Orb is the empty value there (delta 75), and the
     dial says no more than the table.
   - A refused graha's track stays plain (delta 50).
83. **A series that will not land is stated, not pending (amends §3 and delta 72; IK.md §13).** Delta 72 left a graha
   whose requests were all answered without a drawing (one of them failed) a `PendingSeries` for good: the hub listed
   it as pending, its spoken line and Copy as text read `<graha>: computing`, and over the birth day its State cell
   read `computing`, while the card's note said that a series could not be computed. A screen reader heard work in
   progress that would never end (review 2 of wave 3). IK.md §13 reads a failed series as failed, named. Now:
   - Such a graha is not drawn and no `PendingSeries` stands over its track. Its spoken line and Copy as text read
     `<graha>: could not be computed`, and a focused one's hub readout reads its name and `could not be computed`.
   - With no graha focused, the hub lists the failed grahas in the label mode, then `could not be computed`: on one
     line where it holds inside the keep-out, else broken at its last space (`could not be` / `computed`; at 1280 the
     one line overran the keep-out). The word's lines are `data-line="word"` (delta 63's `last`), the names' lines
     `data-line="names"`; the pending and refused lists' word takes the same rule. One list stands in the hub: the
     pending one while any graha is pending, then the failed one, then the refused one (delta 63). A refused graha still says so in its label's title, its spoken line and its almanac.
   - A motion-table cell whose series failed for good (a failed graha's State over the birth day, the birth day's
     `From Sun`, the transit chart's cells in Transit) is the empty value, its title `<series>: could not be computed`.
   - The card's note still says `a series could not be computed`.
84. **The host is the Tab stop while no target stands (amends §5 and deltas 51 and 65).** Beyond the charts' range
   (delta 75) no target is drawn and the host kept `tabindex="-1"`, so once focus left it the dial had no Tab stop.
   Its ←, → and N, the dial's only way back inside the range, could not be reached until the instant was changed from
   the time bar (review 2 of wave 3). While no target stands (beyond the range, every graha pending or failed, or the
   drawing withheld), the host takes `tabindex="0"` and is the dial's one Tab stop. It takes the dial's keys but Enter
   and Space (delta 65). Once a target stands, the host returns to `tabindex="-1"` and the cursor's target is the
   stop.
85. **A focused target is the cursor (amends §5 and delta 51).** On a tab with no cursor yet (`view.reference` null)
   the cursor fell back to the outermost landed graha. Delta 51 writes the reference on a target's focus only while
   the cursor stands on its own graha, so a target focused without a click or an arrow (VoiceOver moves keyboard
   focus with its cursor; all six targets are buttons) left the cursor on Śani, and Enter or Space then selected Śani,
   not the focused graha, against §5's `acts on the focused graha only` (review 2 of wave 3). Now:
   - Focus on a target writes the reference, except while the reference's graha is pending (delta 51's fallback,
     which a focus never rewrites).
   - The keys act from the focused target: Enter and Space select its graha, and ↑, ↓, Home and End move from it.
86. **The almanac's heading keeps its line under Devanagari labels.** `Cycle · बुध` set the name at base.css's 1.1 em
   on a line-height of 1.5 (I8), a 19.8 px box on the heading's 16 px line, so under Devanagari labels the heading and
   everything under it stood 4 px lower than under English or IAST (review 2 of wave 3: the side shot 1200 device px
   tall against 1192). The name takes a line-height of 1, as the Gati heading's gloss does (delta 71). The heading's
   line is 16 px in every label mode, and nothing clips its glyphs.
87. **Where the State titles' terms come from (amends delta 74).** Delta 74 sets C65's terms in the label mode wherever
   the Gati surface writes them. Two places are named here:
   - The State tags' titles. Over the birth day `DayTag` wrote `Combust (asta)` and `Retrograde (vakrī)` under every
     label mode. Under Devanagari labels they now read `Combust (अस्त)` and `Retrograde (वक्री)`. At a moment the cell
     is the planet table's own `StateTags` (delta 49), which takes the label script (`script`) and names the flags
     with the same `flagName`: under Devanagari labels its titles read `Combust (अस्त): <distance> from the Sun, orb
     <orb>°` and `Retrograde (वक्री)` too. The e2e reads both titles at the reference birth under `labels=hi`.
   - The legend's kālāṃśa rows (`orb in kālāṃśa: no अस्त arc`) are English sentences with the term in the label
     script, one text each, and carry no `lang`. The scene's text is hidden from assistive technology (the spoken list
     carries the words), and the UI family (`--font-ui: Inter, 'Noto Sans Devanagari', …`) draws the term in the same
     face as the keys' `lang="sa-Deva"` does (`--font-deva`). A `lang` on the row would change neither what is drawn
     nor what is heard. The keys carry it because their whole text is in the label script.
88. **The tab's instant is held to the charts' range (SCOPE C90; amends §3, §5 and deltas 57, 75 and 81).** C90 holds
   every view instant to [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT in the kit's `setInstant`, so every writer is
   bound, the dial's ← and → among them, and the kit's status announces `DATE_RANGE_MESSAGE` for a refused move. The
   dial announced `Transit · <date time zone>` after every step, the refused ones too: that came after the kit's words
   and replaced them inside the shell's 250 ms debounce, so a screen reader heard an instant the dial does not show.
   - ← and → ask `setInstant` for the instant ± 1 day. Where it refuses, the instant stays, nothing is asked, the
     focus stays where it was, and the dial announces nothing of its own: the app says only `Dates from 1 February
     1800 to 30 November 2399 are supported.` (IK.md's wave-4 note: a dial step reads the return, never a second
     message). N always returns to now.
   - Delta 75's state stays for an instant the bus holds and the engine does not chart: `now` with the device's clock
     outside the range (`setInstant` takes `now` whatever the clock reads, and the dial's now is the start of the
     clock's minute, delta 31), and the engine's own refusal of the transit chart. ← and → from it are bound as any
     step: ← from now at 2399-12-01 00:00 UT reaches 2399-11-30 00:00 UT, and → from it is refused.
   - The cost C90 names, for the dial: the bound is in UT and the dial's times are in the chart's zone, so the two
     edge days are cut where the zone is not UT. For the reference chart (zone Asia/Kolkata, whose tz database offset
     in 1800 is +05:53:28, Kolkata's local mean time; Chennai's own, at 80°16′42″ E, is +05:21:07), Transit cannot be
     set before 1800-02-01 05:53:28 in that offset, so the first hours of that local date are lost; in a zone behind UT, the last local evening is lost
     from 2399-12-01 00:00 UT (at UTC−08:00, 2399-11-30 from 16:00). The note under the table states both bounds in
     the dial's zone (delta 81).
   - The dial's `chartCovers` is the kit's `instantInRange`, so the dial and the bus read one bound. Transit's chart
     input is the shared `transitInput` (model/transitInput.ts), the one `instantInRange` names.
   - Tests (e2e, the step's edge block, on the reference chart at Chennai, each mode line read in its zone): → from
     2399-11-30 12:00 UT and from 2399-11-30 00:00:00 UT (C90's bound itself), ← from 1800-02-01 00:00:00 UT, and ←
     from 1800-02-01 23:59:00 UT (to 1800-01-31 23:59:00 UT), each refused: the mode line unchanged, the six drawn,
     the focus on its target, and the live region taking only `DATE_RANGE_MESSAGE`. → from 2399-11-29 23:59:00 UT (to
     2399-11-30 23:59:00 UT) and ← from 1800-02-02 00:00:00 UT (to 1800-02-01 00:00:00 UT), each taken: the mode line
     moves to the target and the six are drawn there. Each of those four steps starts from now, the clock frozen at
     its instant (now is the start of the minute, delta 31). Each press is heard from once the live region has
     stood still for the shell's debounce and two frames, so the words of the step before it (the accepted →, N, Copy
     as text) are not taken for the press's (review 2 of wave 4: the accepted step's `Transit · 2399-11-30 17:30 IST`,
     announced 250 ms after its press, once fell inside the refused press's window). The beyond state with the clock frozen at
     2399-12-01 00:00:00 UT, at 2400-01-10 12:00 UT (past the ephemeris's own end) and at 1800-01-31 23:59:30 UT (at
     1800-02-01 05:52 in Asia/Kolkata's offset of +05:53:28, delta 81's case); → from the host there refused too, and ← (high end)
     or → (low end) back inside the range. IR-SU Request 23 asked for the four steps from now on a natal chart at a
     UTC place, so that the mode line reads the UT instant. They run on the reference chart at Chennai: each check
     names the UT instant of its step and reads the mode line at that instant in the zone's offset, which is constant
     over each step (+05:30 in 2399, +05:53:28 in 1800). They pin the same bounds, and IR-SU accepts this form
     (Request 14's Tests; Request 23, S16 item 1): the zone does not move the targets, and an east zone also tells a
     bound in UT from one on the local date. The bus's own bounds are the kit's tests (`test/ui/instruments/kit/bus.test.ts`):
     2399-12-01 00:00:00.000 UT refused and 2399-11-30 23:59:59.999 UT taken; 1800-02-01 00:00:00.000 UT taken and
     1800-01-31 23:59:59.999 UT refused, each instant read to the millisecond (a JD less than 0.5 ms before 1800-02-01
     00:00 UT reads 00:00:00.000 and is taken; IR-SU Requests 14 and 23).
89. **The cold view switch is timed on the Gati pick (SCOPE C59; amends §11's note on the view switch; amended by delta
   98, which times key 5 again).** §11 held the
   view's key, `5` from another view into Strength with Gati its segment, as the press R-R times, waiting on the kit to
   open a tab afresh on that segment. The kit now does (`freshTab(ctx, name, { section, sub })`), and the open itself
   mounts Strength on Gati: no key is pressed. In the app no key press mounts the dial. A tab's sub-view is written only
   by its view's own segment control (`AppShell` `onSub`) and by a section opened on a sub-view (`showSection`, which
   only the time bar's Daśā chain uses, on `vimshottari`); a new tab's Strength opens on Ṣaḍbala (T-TRAD); and every
   view a tab has shown stays mounted in an `<Activity>` (`TabContent`), so a tab whose Strength stands on Gati has
   the dial mounted, and `5` into it shows the same mount again, which the kit fails as warm (C59). The dial's one
   first mount is the Gati pick on a Strength view showing Ṣaḍbala or Aṣṭakavarga, so that is the press the step times,
   each run cold as C59 defines it: a first mount, the cache emptied, the prefetcher paused. The check that a tab
   opened afresh on Strength · Gati shows Gati stands, as the kit's hook, not as a timed switch.
90. **A refused graha keeps the orb marks it stood with while pending (amends deltas 50 and 82).** Delta 82 draws
   Śani's, Guru's, Maṅgala's and Candra's orb marks while those grahas are pending, because the marks come with the
   chart. Delta 50 took a refused graha's marks away. So where one of those grahas landed refused, its marks stood at
   the first paint and were gone once the series landed. R-R does not allow that: nothing drawn moves as a series
   lands. The step's cold view switch found it at 2399-08-15 12:00 UT, where SU1 refuses Guru and Śukra (wave 4's runs
   `S16-w4-r1` and `S16-w4-r2`, run 5 at 1280: `1 elements moved as the series landed (path.sy-orb …)`).
   INSTRUMENTS T1-10 draws a refused graha's track `plain, with no asta or vakra arc and no arc end ticks`, and names
   no orb mark. Its orb is the chart's (SU3), and the motion table's Orb cell gives it for a refused graha too. Now:
   - A refused Śani, Guru, Maṅgala or Candra keeps its orb marks where they stood while it was pending. Its track
     still has no asta or vakra arc and no end tick.
   - A refused Budha or Śukra still draws its lanes at their two radii over its greatest reach, `LANE_REACH` (delta
     58), with no orb mark.
     No mark of its stood while it was pending (delta 82), so the landing moves nothing.
   - Tests: the unit test of delta 50 at 1800-06-01, where Śani, Guru, Maṅgala and Śukra are refused. The four
     marks of the pending first paint stand unchanged once all six land, and Budha's land with its lanes.
   - The step's cold switch moved Transit's now 1,000 days per run from 2030-01-01, and the kit makes some 170 runs.
     From run 136 (2402-05-11) now was beyond the charts' range, where the dial asks nothing. Those runs read warm, and
     S16-A1's watch saw the six land in only 135 of 173 runs. The runs' instants now wrap within 2030-01-01 12:00 UT
     to 2399-11-30 12:00 UT, the last noon the charts cover (SCOPE C90). So every run is inside the range, and run 135
     (2399-08-15) still lands Guru and Śukra refused, under the kit's check that nothing moves.
91. **No leader shorter than 8 px (amends §4 rule 4 and delta 18).** A leader was drawn wherever a chip stood more than
   2.5 px from its mark's box. A label set a few px from its dot got a stub of 3.5 to 5 px, which read as a hyphen or a
   stray tick (Candra at the reference birth, Śukra at 1800-06-01; review 1 of wave 4, shots 121, 144, 158). The kit's
   ring labels draw a leader only for a label moved off its point (IK.md §6). Now:
   - A leader shorter than `LEADER_MIN` (8 px) as drawn, from 1.5 px outside its dot (1 px outside a capsule's box) to
     1 px outside the label's nearest glyph box, is not drawn. That label stands beside its mark and is placed as one
     with no leader, its reach the chip's gap (rule 4). Every candidate place is read so; a chip's gap from the mark no
     longer decides it.
   - Not changed: a leader still ends 1 px outside the label's em box (its ascent and descent), so where it meets a
     label from above or below it stops up to 3.9 px from the letters (2.9 px of em box at 12 px, and its 1 px). The
     review asked for the end at the ink: the bundled Inter's round capitals and figures rise to 1514 of 2048 units (its
     cap height 1490 and the overshoot), its lowercase ascenders to 1490, and its round letters fall 24 units below the
     baseline (the canvas's `actualBoundingBox` on `inter-latin-opsz-normal-tnumfix.woff2` and
     `inter-latin-ext-opsz-normal.woff2`, weights 500 and 600; `Ś` and `Ā` reach 1930). But the kit's scene audit holds
     every stroke off every text's em box (`auditScene`'s crossings, kit/audit.ts), and a leader ending at the ink
     enters its own label's em box: built, it failed that audit in 12 frames of the unit sweep (`a path (.inst-leader)
     crosses “Ve”`). A leader may end at the letters once the kit lets a leader enter its own label's box, up to 1 px
     from the ink (request to IK's owner, §11).
   - Tests: the unit sweeps (S16-A1) hold every leader at least 8 px long, and every leaderless label of a dot within
     8 px of where its leader would start. The e2e reads each drawn leader's length on the page, at the reference birth
     at 1440 and 1280, over the birth day, and at 1800-06-01.
92. **The side panel stands as tall as the card (amends deltas 20, 40 and 48).** The side panel ended at its content:
   87 px above the card at the reference birth and 151 px above it at Tromsø, so the two bottom edges were ragged. The
   prototype stretches its cycle panel to the column (`.sy-p.grow-y`) and scrolls a long almanac under a sticky head
   (review 1 of wave 4). Now:
   - The panel takes the card's height, 683 px, one custom property (`--sy-card-h`) for both.
   - The heading and the motion table keep their places. The almanac takes the rest of the panel. Where its rows are
     taller than that, they scroll inside it, and its head row stays at the top (`position: sticky`).
   - The panel's height never follows its content, so a landing in the almanac moves nothing outside it.
93. **The host says `could not be computed` where every graha failed (amends §5 and deltas 79, 83 and 84).** Where no
   graha was drawn because each dialled graha's series had failed for good (delta 83), the host was still named
   `<mode line>: computing` (delta 79). The hub, the spoken list and the cells said `could not be computed`, so a
   screen reader heard work in progress that would never end (review 1 of wave 4). The host's name (`hostLabel`,
   view.ts) is now:
   - the mode line, where a graha is drawn;
   - `<mode line>: beyond ephemeris`, beyond the charts' range;
   - `<mode line>: computing`, while a graha is pending;
   - `<mode line>: could not be computed`, where no graha is drawn and none is pending.
   The unit tests hold the last against the spoken list's word with all six SU1 calls failed. The e2e has no case for
   it: no way exists in the app to make SU1 fail (the kit's `hold` delays a series, it does not fail it).
94. **A failed reference gives focus to the cursor (amends deltas 31, 51 and 85).** Focus that came back after a change
   of instant looked for the tab's reference graha's target. Where that graha's series had failed for good (delta
   83), it found none and rested on the host. Once the other targets stand, the host takes no Enter or Space and has
   `tabindex="-1"`, so the next Tab left the card (review 1 of wave 4). Delta 51's wait for the reference holds only
   while its graha is pending. A failed reference is passed over, and focus goes to the cursor's target (the outermost
   landed graha), as the Tab stop does (`focusOwn`, keys.ts). The unit test holds `focusOwn` itself: the reference
   while its graha is drawn or pending, the cursor where its series failed. The component's two calls of it (the paint
   and the layout effect) are not exercised: the unit tests render no component, and no way exists in the app to make
   an SU1 call fail (delta 93).
95. **Beyond the charts' range the legend and the checks say only what is drawn (amends deltas 75 and 82).** Beyond the
   range the face holds the frame alone (delta 75). The legend still keyed `asta (C)`, `vakra (R)` and `lanes: outer
   far, inner near`, though no arc, lane or capsule was drawn. The rule line said `4 checks ✓`. Two of those checks
   read the birth chart, which is not drawn: the transit chart is refused, and the flags and the Sun at the top fell
   back to the birth chart. The series check passed with no series asked (review 1 of wave 4, shot 162). Now:
   - Beyond the range the legend draws no row (`captions.legend`). Under kālāṃśa its kālāṃśa row goes too.
   - Beyond the range the rule line carries no check: nothing a check reads is drawn.
   - In Transit inside the range, `C/R = engine` and `Sun at top` read the transit chart. They are computing (the
     kit's `pendingCheck`, SCOPE C76) until it lands, and are not run where it fails for good (delta 83). They never
     read the birth chart in Transit.
96. **The Sun's and the Moon's Ceṣṭā cells name their bookkeeping.** In the motion table, the Sun's and the Moon's
   Ceṣṭā cells hold no motional strength. Under the default bookkeeping (strength §B3.2, BPHS 27.18) the Sun's Ceṣṭā
   bala is his Ayana bala and the Moon's is her Pakṣa bala; under `sunMoonCheshta = raman` both read 0. The Ṣaḍbala
   view's Kāla bala context says so, but the Gati table did not. Beside her Motion / day of +11°53′44″, the Moon's
   5.58 (her phase, 16°45′ / 3) read as a contradiction (review 1 of wave 4). Now each of those two cells has a title
   naming the bookkeeping in force (`cheshtaTitle`, view.ts):
   - BPHS: `The Sun’s Ceṣṭā bala is his Ayana bala (BPHS 27.18; strength §B3.2)`, and `The Moon’s Ceṣṭā bala is her
     Pakṣa bala (BPHS 27.18; strength §B3.2)`.
   - Raman: `Ceṣṭā bala 0: the Sun’s Ayana bala counts twice in Kāla bala instead (Sun/Moon ceṣṭā: Raman; strength
     §B3.2)`, and the Moon's in the same words with her Pakṣa bala.
   - The other grahas' cells carry no title: the column head's `Ceṣṭā bala, virūpas (strength §B4)` covers them.
   - Tests: the e2e holds the Gati table's seven Ceṣṭā cells equal to the Ṣaḍbala Components' `Ceṣṭā bala` row (T-EQ)
     at the reference birth, and reads the Sun's and the Moon's titles.
97. **The almanac's head row stands on its last line (amends delta 66).** Delta 66 lets the zone head wrap where it is
   wider than the dates (`Times UTC+05:21:07` on a birthplace clock). The row then took two lines, with `Event` and
   `From Sun` on the first, over an empty line (review 1 of wave 4, shot 157). The head row's cells now stand on its
   last baseline (`align-items: last baseline`). `Event` and `From Sun` then stand beside `UTC+05:21:07`, directly over
   their columns. Delta 66's column stays as it was: the dates alone size it.
98. **The cold view switch is timed on key 5 again, and the Gati pick besides (amends delta 89 and §11).** Delta 89
   timed the Gati pick inside Strength in place of the press INSTRUMENTS-PORT §6.8 names: key 5 from the Overview,
   landing on Strength with Gati as the tab's segment. Since then the kit's `freshTab` has taken a fourth option,
   `subs`, which presets another view's sub-view in a tab opened afresh on the Overview, so that key 5 is a first
   mount of Strength on Gati (IK.md §16, named for this case). Ruling C59 allows no waiver, and a check that waits on
   the hooks fails with its reason until they land (review 1 of wave 4). Now:
   - The step times key 5 from the Overview in Birth, Transit (the dial's mode preset through `prepare`) and Birth day,
     each run a tab opened afresh with `{ section: 'overview', subs: { strength: 'gati' } }`.
   - Until the app's `__verify.openChart` takes that fourth argument (IK's `OpenHook` and the shell's open action), the
     check fails with `freshTab`'s own reason and times nothing. The hook took it during this round: the step's run
     after review 1 of wave 4 timed key 5 in all three modes (§10).
   - The Gati pick inside Strength stays as a second timing of the same mount, with its own checks. It no longer
     stands in for the key.
   - Delta 72's landing watch reads both presses: in every run of key 5 and of the Gati pick, each state of the drawing
     holds none of the six or all six, each with its mark, its label and its chevron (S16-A1's cold-switch clause;
     review 2 of wave 4 found it read on the Gati pick alone).
99. **The nodes' R follows display §6.1 (amends deltas 42 and 49 and §7).** The motion table's State cell tagged Rāhu
   and Ketu R wherever the chart had them retrograde, so under mean nodes both rows always read R. The planet table,
   whose `StateTags` the cell is at a moment (delta 49), marks a mean node's R only under the display's
   `markers.nodesRetro` (display §6.1, `planetFacts.showsRetro`), off by default. At the reference birth under
   Devanagari labels the motion table had six C and R titles where the planet table had four (the e2e's T-EQ of the
   titles, delta 87). The nodes' R now follows the same rule (`showsRetro`, at the moment and over the birth day): under
   mean nodes it is drawn only with that marker on; under true nodes it stays the chart's, and where the engine lists
   `bodies.<P>.motion` as indeterminate over the birth day it keeps its Varies mark (§7). The unit tests hold the rows
   under mean nodes with the marker off and on, and under true nodes.
100. **A mean node's unmarked R is stated, not denied (amends delta 99).** Under mean nodes with `markers.nodesRetro`
   off, delta 99 set Rāhu's and Ketu's R off, so their State cell fell through to the empty value titled `neither
   combust nor retrograde`. The engine flags the mean nodes retrograde, and the same row's Motion / day (−0°03′10″ at
   the reference birth) says so. Display §6.1 hides the marker because it carries no information, not because the flag
   is off. The State head's title, `(the engine’s flags)`, was not true of those two cells (review 2 of wave 4). Now:
   - Where the display rule hides a node's R (the chart has it retrograde and `showsRetro` does not show it), the row's
     R is the empty value with its reason: `the mean nodes are always retrograde, so the marker is not shown (display
     §6.1)`.
   - Where C and R are both empty values, the cell's one empty value is titled with both reasons, joined by `; `, and
     with one where they are the same (beyond the charts' range, a series that will not land): Rāhu's cell reads `the
     nodes are never combust; the mean nodes are always retrograde, so the marker is not shown (display §6.1)`, the
     Sun's `the Sun is never combust; the Sun is never retrograde` (`stateNoneTitle`, view.ts).
   - `neither combust nor retrograde` titles the empty value only where a flag is read and neither holds.
   - The State head's title at a moment is `C combust · R retrograde (the engine’s flags; a mean node’s R only under
     the nodes’ retrograde marker, display §6.1)`.
   - What the cell shows and says is unchanged: `—`, heard `none`, as the planet table's node cell.
   - Tests: delta 99's unit test holds Rāhu's and Ketu's R and the cell's title under mean nodes with the marker off,
     and the R value under the marker on and under true nodes. The e2e reads both cells' titles at the reference birth.
101. **A leader points at its label's letters (amends §4 rule 4 and deltas 18, 52 and 91).** A leader ended 1 px outside
   the nearest point of its label's nearest em box. Where the mark stood level with the em box's top or bottom band,
   above the cap line or under the baseline, the leader ran along that edge. It then ended in the empty band beside the
   letters and, at 1×, read as a stray tick, not as a tether to the abbreviation (review 2 of wave 4: Budha at
   1800-06-01, Guru at the reference birth, Candra's `C from 15:18` over the birth day; in the review's sweep 331 of 1160
   leaders, carried on 8 px past their ends, missed their labels' letters). Now:
   - A glyph's ink box is its advance, from its baseline up to the bundled Inter's cap height (1490 of 2048 units, the
     figure delta 91 records).
   - A leader is drawn from its mark toward the nearest point of a glyph's ink box. It ends where it first comes within
     1 px of that glyph's em box, so it still enters no text's box (the kit's audit), and its line, carried on, meets
     the letters.
   - The glyph is the abbreviation or a words line whose leader is the shortest and enters no other glyph box of the
     label. The superscript is the glyph only where each of those enters one (delta 52). Where every glyph's leader
     enters another's box, the leader ends 1 px from the nearest glyph box, as before; the sweeps' aim test would
     name such a leader where it misses the letters.
   - Not changed: the end stands up to about 4 px from the letters above a capital or below the baseline (delta 91's
     em box), until the kit lets a leader enter its own label's box (§11).
   - Tests: the unit sweeps (S16-A1 and delta 91's cases) hold each leader's line, carried on 5 px past its end,
     meeting an ink box of its own label.
102. **A dot's leader leaves at an angle to its own track (amends §4 rule 4 and delta 25).** Delta 25 counts a leader as
   running along its own track where it stays within 2 px of it for more than 4 px. A dot's leader starts 1.5 px outside
   the dot, so one leaving at about 20° to the track stayed within 2 px of it for under 4 px and passed. It and the
   track then left the dot as two lines about 2 px apart that split only some 5 px out, a forked track (review 2 of
   wave 4: Budha's leader to `Me C` at the 1800-02-15 edge). Now a dot's leader that leaves the dot less than 20° off its
   track's tangent (`ALONG_ANGLE`) also runs along its own track: delta 25's tiers place it only where no order of the
   labels places every label without one, and the scene counts it (`leadersAlongOwn`). A capsule's leader starts at the
   edge of the capsule's box, off its track, and keeps delta 25's reading alone. Tests: the sweeps read the angle from
   the drawn scene and hold the count to it, none at the reference birth, and none at the 1800-02-15 edge.
103. **The almanac's scroll bar is the app's, and its columns keep their places under it (amends delta 92).** Delta 92
   lets the almanac's rows scroll under their head row. That scroll bar was the browser's thin one (base.css's
   `scrollbar-width: thin`, an 11 px gutter with classic scroll bars), not the app's 6 px gutter with a 3 px thumb
   (the planet table's, the Daśā tree's). It also took its width from the almanac's columns, so `From Sun` would have
   moved off the motion table's right edge as the rows began to scroll. No state the e2e loaded scrolled the almanac, so
   neither was seen (review 2 of wave 4). Now:
   - The rows scroll in a box of their own (`.sy-alm-scroll`) with the app's scroll bar: a 6 px gutter and a 3 px
     `--line-strong` thumb. Nothing scrolls sideways.
   - The grid keeps the panel's width with its two 8 px bleeds (`calc(100cqw + 16px)`) whether the bar shows or not.
     The bar then covers the last 6 px of the right bleed, past every text, and `From Sun`'s right edge stays on the
     motion table's Ceṣṭā column.
   - Tests: the e2e gives the side panel alone a shorter card height (`--sy-card-h`), so the almanac overflows. It
     scrolls the rows and reads that the head row keeps its place, the gutter is 6 px, and `From Sun`'s right edge
     stands on the Ceṣṭā column's before and after the scroll. Sideways it reads that the box is never scrolled, hides
     no more than the bar's width (the bleed under the bar), and holds every cell's right edge inside its client area.
104. **No spec id in a visible string (SCOPE C46; amends INSTRUMENTS T1-10's rule line and deltas 15, 96, 99 and 100).**
   The rule line's source read `combustion astro-core §7.2 · stations transits §3`. Titles cited `(astro-core §7.2)`
   (the Orb head and the kālāṃśa fallback tags), `display §6.1` (the State head and a mean node's hidden R),
   `strength §B3.2` (the Sun's and the Moon's Ceṣṭā cells) and `(strength §B4)` (the Ceṣṭā head). C46 allows no `§` in
   any visible string, titles included (IK's review of wave 4, its problem 8). Now:
   - The rule line's source says where the orbs in force come from (`view.ts` `ruleSource`), in the terms of the
     Settings catalogue's orb help, `The defaults are the Sūrya Siddhānta’s (9.6–9.8, 10.1) and R. Santhanam’s notes to
     BPHS 7.28–29.` The Sūrya Siddhānta's distances are kālāṃśas, degrees of time and not of ecliptic longitude
     (astro-core §7.2, after Burgess); BPHS 7.28–29 states the rule in longitude, and R. Santhanam's notes to it give the
     same table (their Saturn read 15 or 16). So the source follows the measure and the orbs (the close-out review,
     its items 4 and 8: a single `Sūrya Siddhānta 9.6–9.8, 10.1` stood beside `orb longitude`, and stood for orbs the
     user had edited):
     - every orb setting at its default, under longitude (the default measure): `Sūrya Siddhānta 9.6–9.8, 10.1; BPHS
       7.28–29 (Santhanam)`, as the catalogue cites them;
     - every orb setting at its default, under kālāṃśa, with no dialled graha fallen back: `Sūrya Siddhānta 9.6–9.8,
       10.1`, whose measure it is;
     - every orb setting at its default, under kālāṃśa, where a dialled graha fell back to longitude on the chart the
       dial reads (kālāṃśa undefined at the place and instant; the fallback is the engine's, astro-core §7.2, which the
       `kālāṃśa fell back` or `kālāṃśa may fall back` tag states): its orb is applied in longitude, so the line cites
       both, as under longitude, `Sūrya Siddhānta 9.6–9.8, 10.1; BPHS 7.28–29 (Santhanam)`. The source reads the
       graha list the tag reads (`Fallback.fell`). The close-out wave's review 2, its items 3 and 9: at Tromsø under
       kālāṃśa every graha fell back, the fit ladder moved the fallback tag to the rule's title, and the drawn line
       credited the kālāṃśa text alone for six orbs applied in longitude;
     - any orb setting off its default (an edited orb, `Combustion orb: Saturn` at 16°, `Use retrograde orbs` off):
       `orbs from the settings`. No text is credited with orbs it does not give; Saturn's 16° is the catalogue's
       `Unverified reading` of R. Santhanam's notes, so the line names the settings for it too.
     The stations need no citation: they are the engine's own, from the sign of the speed. The engine's SU1 source
     (`SYNODIC_SOURCE`, src/engine/synodic.ts, which the dial does not show) cites `Sūrya Siddhānta 9.2–9.9, 10.1`:
     the chapter's procedure, its horizon rule (from which C33's hour-angle rule deviates) and 9.9's strict comparison
     with the distances. The dial cites the verses of the distances alone, as the catalogue and astro-core §7.2 do.
     Where the line is short of room, C72's give-way order moves the tags to the rule's title before the source
     (SCOPE C132, as C110 applied it to S14). The kit's `ruleLadder` moves them one at a time, the last first, and
     moves the source only where `Rule · Elongation from the Sun · <source>` does not fit with every tag moved; once
     the source is in the title, the tags are tried again beside `Elongation from the Sun` (C89). The dial gives no
     short form of the source: a rung that keeps a short source drawn is a kit change, 2B for IK (C132; §11).
   - The Orb head's title (`ORB_HEAD`) reads `The combustion orb in force, from the settings. The defaults are the Sūrya
     Siddhānta’s (9.6–9.8, 10.1) and R. Santhanam’s notes to BPHS 7.28–29.`, the catalogue's sentence.
   - The kālāṃśa fallback tags' titles end at their reason (`… their combustion is measured in longitude`), with no
     citation.
   - A setting is named by its words in the Settings catalogue. A mean node's hidden R reads `the mean nodes are always
     retrograde, so the marker is not shown (setting: Retrograde marker for the nodes)`, and the State head at a moment
     `C combust · R retrograde (the engine’s flags; a mean node’s R only under the setting Retrograde marker for the
     nodes)`. The Sun's and the Moon's Ceṣṭā titles name the setting `Sun/Moon ceṣṭā`: `The Sun’s Ceṣṭā bala is his
     Ayana bala (BPHS 27.18; Sun/Moon ceṣṭā: BPHS)` and `Ceṣṭā bala 0: the Sun’s Ayana bala counts twice in Kāla bala
     instead (Sun/Moon ceṣṭā: Raman)`, the Moon's alike.
   - The Ceṣṭā head's title (`CESHTA_HEAD`) cites strength §B4's verses: `Ceṣṭā bala, virūpas (BPHS 27.18, 21–25)`.
   - The State head's title is `stateHead` (view.ts), at a moment and over the birth day alike.
   - The engine's own words, which delta 76 quotes after the first colon of its warning, carry no spec id either. Under
     the reserved Ceṣṭā settings the reason names the setting in its Settings catalogue words: `the Sūrya Siddhānta
     Ceṣṭā mean model is reserved and not specified` (`Ceṣṭā mean model`) or `the motion-state Ceṣṭā method is
     reserved and not specified` (`Ceṣṭā method`) (`src/engine/shadbala.ts` `reservedProblem`; the strength engine's
     owner made the change).
   - Tests: the unit tests hold the words of every string above and that none carries `§`: the rule line's source in
     its four cases (the defaults under longitude, under kālāṃśa with none fallen back, and under kālāṃśa with every
     graha fallen back at Tromsø's birth and with some at the working moment of Tromsø's 2025-03-04, time unknown;
     Saturn at 16°, an edited orb and `Use retrograde orbs` off, each under both measures), the Orb and Ceṣṭā heads, the State head at a moment and over the birth day
     (with and without kālāṃśa's limit, in both scripts), the two kālāṃśa fallback tags, the mean node's hidden R, the
     limit, the four Ceṣṭā cell titles and the empty Ceṣṭā cell's title under each reserved Ceṣṭā setting (30
     strings). The e2e reads the whole rule as a screen reader hears it, and as drawn or in
     its title, at the reference birth (`… · Sūrya Siddhānta 9.6–9.8, 10.1; BPHS 7.28–29 (Santhanam)`), over the
     birth day under kālāṃśa (`… · Sūrya Siddhānta 9.6–9.8, 10.1`) and at Tromsø under kālāṃśa, every graha fallen
     back (`… · Sūrya Siddhānta 9.6–9.8, 10.1; BPHS 7.28–29 (Santhanam)`), and the Orb and Ceṣṭā heads' titles at the
     reference birth. It holds that no text, title or accessible name in the card or the side panel carries `§`, at
     the reference birth, over the birth day under kālāṃśa and in Transit.
105. **Kālāṃśa over the birth day: the open C is a known limit, stated next to the State column (SCOPE C105; amends §7
   and deltas 15, 16 and 49).** Under kālāṃśa the engine lists `dignity.combustion.<P>` as indeterminate for all six
   dialled grahas without following the flag through the day (unknown-time UT-7.2), so the State column greyed C for
   each. Guru and Śani stand more than 100° from the Sun all day at the reference birth, where no orb reaches, yet the
   open C's title read the shared `The birth time is unknown: this changes within the birth day, so no value is
   shown.`, a reason that is not true of them (S16 review 2 of wave 4, its items 3, 6 and 9). C105 keeps the engine's
   conservative list and has the limit stated. Now, over the birth day under kālāṃśa:
   - The State head's title ends `. C: under kālāṃśa the engine does not follow the combustion flag through the birth
     day, so it is open for all six grahas, even one outside its orb all day (a known limit)`, its letter in the label
     script.
   - An open C's title reads `Combust (asta): undetermined. The birth time is unknown, and under kālāṃśa the engine
     does not follow the combustion flag through the birth day, so it is open for all six grahas, even one outside its
     orb all day (a known limit).`, its term in the label script (delta 87). An open R, and an open C under longitude
     (a refused graha's, delta 50), keep the shared words, which are true of them.
   - The note under the table states it too, so a reader who does not hover sees why every C is greyed (the close-out
     review, its item 3: Guru's and Śani's greyed C stood with nothing drawn to say why). After `Orb in kālāṃśa; From
     Sun in longitude.` it reads `C: under kālāṃśa the engine does not follow the combustion flag through the birth
     day, so it is open for all six grahas, even one outside its orb all day (a known limit).`, the letter in the label
     script with its `lang`: the head's words, drawn under the State column. The note sets the closing `(a known
     limit)` with no-break spaces, so the parenthesis never breaks across lines (the close-out wave's review 2, its
     items 2 and 8: at 1280 a line ended `(a`); the constant and the titles keep plain spaces. At a moment the note is
     unchanged.
   - The cells are unchanged: the greyed tag, heard `combust, undetermined`; the label's `C: undetermined`; the spoken
     list and Copy as text.
   - Tests: the unit test holds the limit's words (`KALAMSHA_DAY_LIMIT`, view.ts). The e2e reads the State head's
     title, Guru's open C title and the note under the table (its parenthesis in no-break spaces) at the reference
     birth day under kālāṃśa, and the head's title under longitude without them. It shoots the side panel there at
     1440 and 1280 in light and at 1440 in dark.
106. **The printed From Sun over the birth day is a value e takes (SCOPE C162; amends §7 and delta 14).** The motion
   table, the spoken list, Copy as text, the hub's readout and the inspector's |e| range printed the day range after
   SU2's declared error had widened it (M_B + M_Su: 0.006001° for Guru and Śani, 0.002001° for Maṅgala). A bound so
   widened is not e at the window's end, and is often a minute e never reaches that day: Śani on the reference birth
   day read `+105°25′ → +104°26′`, where e runs from 105°24′47″ at 00:00 to 104°27′20″ at 24:00 (detail-QA round 2,
   its pyswisseph check). Near a conjunction or an opposition the widening put the graha on the wrong side of the Sun:
   at Chennai with the time unknown, Śani on 2012-04-16 read `−179°59′ → +178°56′` (`from 179°59′ west to 178°56′ east
   of the Sun`), where the engine's e is +179.99730° at 00:00 IST, the opposition having fallen at 23:56 the day
   before; Guru on 2019-12-28 read `+0°00′ → −0°47′`, where e is −0.00252° at 00:00, after the conjunction at 23:55.
   Now:
   - A path (e runs one way all day) prints e at U0 and at U1 from the engine's positions at those instants: the
     chart's `unknownTime.arcs.<P>` and `unknownTime.arcs.Su`, whose `startLon` and `endLon` are λ at U0 and at U1
     (unknown-time UT-7.1(a)), so e = wrap180(λ − λ☉) at each end (`dayEnds`, model.ts). Its order is those two
     values' (east where e at U1 is the greater).
   - A span (e turns inside the day) prints the least and the greatest e over the window, unwidened: a bound reached
     at a window's end is the engine's e there, and the turn inside the day is the SU2 interpolant's (IR-SKY §3.9's
     candidates, without the widening).
   - Which of the two it is, and where each bound is reached, is still read from the interpolant (delta 14).
   - Each bound is set at the printed precision, truncated to the minute, as every other day range is (C145, C149).
     The east/west words, the spoken line, Copy as text, the hub's readout and the inspector's |e| range (U3 §3.1,
     `absRange` of this range) all read this range (`DayRange`, model.ts).
   - The declared error widens only the drawn capsule (`angleRange`, IR-SKY §3.9; `drawn` in the model), which still
     encloses e at every instant of the day; the label's placement reads the same enclosure.
   - Tests: the unit test pins Śani on the reference birth day `+105°24′ → +104°27′` (`from 105°24′ to 104°27′ east of
     the Sun`), Śani at Chennai on 2012-04-16 `+179°59′ → +178°56′` (`from 179°59′ to 178°56′ east of the Sun`, |e|
     `178°56′–179°59′`) and Guru on 2019-12-28 `−0°00′ → −0°47′` (`from 0°00′ to 0°47′ west of the Sun`), and holds
     every path's printed bounds equal to the engine's e at the window's ends as printed, from the charts computed at
     those instants. For a span it holds the bound reached at an end equal to the engine's e there and the turn equal
     to the interpolant's extreme, the enclosure less the declared error, within 1e-9° (Budha on 1987-10-04 and on
     1993-11-22), and pins Budha's greatest elongation west on 1993-11-22, where the widening moves a printed minute:
     `−19°36′–−19°34′` (`between 19°34′ and 19°36′ west of the Sun`, |e| `19°34′–19°36′`), e −19.57613° at 00:00 and
     the turn −19.61398° at 22:19 IST, where the widened turn would print `−19°37′` (pyswisseph on the same ephemeris
     files: −19.576127° at 00:00, −19.613983° at 22:19). The e2e computes the chart at each end of the reference birth
     day and requires each printed path bound to equal its e as printed; a span's bound reached at an end (the low one
     east of the Sun, the high one west) to equal the engine's e there as printed; and each span to hold both ends.

## 10. Evidence the acceptance tests cite (the prototype's, under `$EV`, a throwaway working folder)

- **S16-A1 / S16-A2:**
  - The prototype's label faults on Transit days: shots in `$EV/inst3/10-suryantara-dial/rev-truth-r3/shots/` (12
    JSON readings: `d14_1280`, `d469_1280`, `d590p67_1440`, `d591_hi1280`, …).
  - Crops in `$EV/inst3/10-suryantara-dial/rev-craft-read-r3/crops/`:
    - `B_d660.333_Me_top.png`: Budha's label dropped at days 660.167–660.5 at 1280 (`at=2461642.054166667`).
    - `B_hid662_1280_top.png`.
    - `A_z121_1440_me.png` and `A_z591_1440_wide.png`: rule 2 tested on the radius only.
  - The port's sweep tests these instants (days 120–122, 590–592 and 659–661 at 2-hour steps, and 2461642.054166667)
    at the six widths.
- **S16-A3:** `$EV/inst3/10-suryantara-dial/rev-craft-read-r3/pill/res.json`. The prototype's pill read
  `Now 2026-12-07 10:48 IST` while the dial showed `Transit 2027-02-14 10:48 IST` (`pill_in`); it was fixed when set
  through the bus (`pill_in_emit`: `At 2027-02-14 10:48 IST`).
  - In the port the dial has no instant of its own: Transit reads the time bar's instant through the bus. The pill
    is the app's `InstantChip`, which `TimeBar` now mounts (`at <date time> · Now`). The e2e reads it after → (the
    chip names the dial's instant) and after N (the chip is gone).
- **S16-A4:** `$EV/inst3/10-suryantara-dial/rev-truth-r3/rg.log`. Readings 12–15 (`?at=` of `Infinity`, `NaN`, `null`,
  `undefined`) raised "the note prints a value it does not have" on a correct note. The port has no `?at=` deep link,
  and S16-A4 takes its port form (ruling C65): an instant outside coverage reached through the bus is refused and
  stated (delta 50). Tested: unit `S16-A4, delta 50` (INSTRUMENTS T1-10 T-STATE's refused charts: every graha drawn,
  none pending, the refused ones plain) and `S16-A4, delta 57` (Transit within 60 days of either end: every window
  clamped and served); e2e `S16-A4 (ruling C65 …): Transit at 2399-11-20T12:00:00Z` and `… 1800-02-15T12:00:00Z`, now
  frozen there so the time bar's instant reaches the dial through the bus: all six drawn, the refused ones named
  `beyond ephemeris` in their spoken line and the hub, no `could not be computed`. Past the charts' last day (§9 delta
  75): unit `chartCovers` and `beyond the charts …`; e2e `S16-A4, §9 delta 75: Transit at 2399-12-01 …` and `… at
  2400-01-10 …`, reached by → from now frozen at 2399-11-29 12:00 UT (and ← and N back inside): no graha drawn, nothing
  pending, the hub, the note, the cells and the host stating it, Copy as text equal to the spoken list.
- **S16-A5:** `$EV/inst3/final/gate-10-suryantara-dial/`, `$EV/inst3/critic3/gate-10-suryantara-dial/` and
  `$EV/inst3/10-suryantara-dial/gate-r3/`. The prototype scrubbed at 12.2 / 11.5 ms and first-painted in 62.0 ms at 1280
  (final run). The port's figures are in the S16 e2e log (`S16 perf …`).
- **S16-A6:** unit test `S16-A6`. In e2e: `Birth day` (the Motion / day column, the spoken names) and `noNoonValues`.
- **The port's final targeted run** (after review 1), `$EV/port/c/runs/S16-fix1-r5.log` with shots in
  `$EV/port/c/runs/S16-fix1-r5/` (`E2E_STEPS=strength,instruments/suryantara,instruments/suryantara.motion`):
  - 689 checks, 3 failures:
    - S16-A3 (the time bar names the dial's instant after →) fails until `TimeBar` mounts `InstantChip` (§11).
    - Two are `new-chart`'s intake preview at 1280 (`chart.chart-south 284>273`, `chart.chart-east 284>273`). They are
      not this package's: they first failed after `chart.css`, `ChartView.tsx` and `chartScene.ts` changed in another
      lane (they passed in `S16-fix1-r3`).
  - Every other Strength and Sūryāntara check passes, among them the review's: T-EQ under `labels=hi` (shots
    `128-suryantara-hi-card`, `129-…-hi-side`); the polar place at birth (`140`–`143`) and under kālāṃśa (`144`, `145`,
    `146`: the engine fell back for all six, `[orb kalamsha]`, no orb mark or asta arc, the legend
    `vakra (R) | lanes: outer far, inner near | orb in kālāṃśa: no asta arc`, the note under the table, and the tag set
    equal to the Orb cells' at Transit); the almanac's `next` tag (`133-…-unknown-1440-light-side`).
  - Tromsø's card is taller than the pane, so its card shot stops above the legend corner. The next run
    (`$EV/port/c/runs/S16-fix1-r6.log`, `E2E_STEPS=instruments/suryantara`: 508 checks, the same 3 failures) scrolls the legend in:
    `60-suryantara-polar-kalamsha-legend` shows the three rows in the bottom-right corner, clear of `+150°` and `180°`.
  - Perf: each figure is the p95, the median of 3 runs, with load 10–13 on a shared host. They are reported, not
    judged.
    - Birth first paint: 16.2 / 16.0 ms (1440 / 1280).
    - Transit first paint: 15.5 / 16.4 ms. Transit scrub: 4.2 / 4.3 ms.
    - View switch: cold 24.9 / 19.8 ms; busy host B 21.3 / 18.5 ms.
    - Nodes: 135–142, against a budget of 600.
    - The run before the review (`s16-e2e-5`, load about 35) gave a first paint of 18.9 ms and a scrub of 6.8 / 6.4 ms.
  - Layout at 1440: card 634 × 683, side column 445, Motion / day shown. At 1280: card 554, side column 365. No cell is
    past its box, and nothing overflows (`S16 layout`).
  - Mode line (§9 delta 10): `Birth · 1987-08-23 04:52` and `Birth day · 1987-08-23`.
- **The targeted runs after review 2**, `$EV/port/c/runs/S16-fix2-r1.log` (shots `$EV/port/c/runs/S16-fix2-r1/`,
  `E2E_STEPS=strength,instruments/suryantara,instruments/suryantara.motion`): 699 checks, 7 failures.
  - S16-A3 (`InstantChip` not mounted by `TimeBar`, §11) and `new-chart`'s two intake previews at 1280 (not this
    package's, as in `S16-fix1-r5`).
  - Four were the almanac wrap check reading an inline box's per-child rects as lines (shots 133 and 137 show no
    phrase wrapping); the check now counts a rect below the first line's middle as a second line.
  - Passing among the review's: S16-A6 in the inspector (`Sa 104°26′–105°25′ … Mo 8°01′–18°58′`: that build printed
    the widened range in the table and the inspector alike, so they agreed; since §9 delta 106 the table prints Śani's
    `104°27′–105°24′` while the inspector still prints the widened `104°26′–105°25′`, and S16-A6 fails until §11's
    request lands; Motion `undetermined` in the Varies mark, From Sun `undetermined` under kālāṃśa); Guru's
    `C: undetermined · R` greying only the C; each label `C: undetermined`; `[orb kālāṃśa]` with no fallback at Chennai;
    Tromsø's legend `vakra (R) | lanes: outer far, inner near | kālāṃśa undefined: no asta arc` (shot `146`) and the
    engine's reason in the tag's title; the legend's keys at one x (559.0 at 1440, 479.0 at 1280); the headings in
    Inter and the Graha cells in ink; at 1280 the inspector's Motion equals the 1440 table's (`Me +1°57′04″,
    Ju −0°00′37″`); the almanac heading `Cycle · बुध` under `labels=hi` (shot `129`).
  - Perf (p95, load 5.7–7.5; reported, not judged): Birth first paint 15.9 / 16.9 ms (1440 / 1280); Transit first
    paint 16.7 / 17.6 ms, scrub 6.1 / 5.9 ms; nodes 136–143.
  - The shots show the capsules as stadiums (`132`, Maṅgala's a short round-ended capsule with its two hairlines), the
    leaders reaching the names (`121`, `128`), and the From Sun paths breaking after the arrow in the side column
    (`133`, `137`); the arrow is now held to the bound it leaves (`sy-rng-a`; review 3 made the range one line and
    removed it, §9 delta 28).
  - The run after those two fixes, `$EV/port/c/runs/S16-fix2-r2.log` (shots `$EV/port/c/runs/S16-fix2-r2/`,
    `E2E_STEPS=strength,instruments/suryantara`): 695 checks, 3 failures (S16-A3 and the two intake previews, as
    above); no almanac phrase wraps at 1440 or 1280, at birth or over the birth day. Perf (load 8.8–10.6): Birth first
    paint 17.8 / 16.5 ms, Transit 16.2 / 16.8 ms, scrub 5.3 / 5.2 ms.
- **Rule 3's tiers after review 2 (§9 delta 18)**, the unit sweeps (`$EV/s16f2-sweep2.log`) and a probe of the
  unknown-time day frames (`$EV/s16f2-probe/ot.test.ts`); a label is counted where it stands on another graha's drawn
  track or lane, and the sweep's reading of the drawn scene equals the layout's `labelsOnTracks` in every frame:
  - The reference birth at the 1440 and 1280 bodies, both directions, English and Devanagari: none (unit test, strict).
  - Transit, whole days over two years at the 1440 and 1280 bodies: 4 labels in 2920 frames, every one Maṅgala on
    Guru's track on JD 2461048–2461049 (Maṅgala at its conjunction, January 2026, its label with a words line).
  - Transit, 2-hour steps over the prototype's failing days at the six widths: none in 1320 frames.
  - Transit under Devanagari labels, a year of whole days at the six widths: 21 in 4380 frames, Maṅgala on Guru's
    track at JD 2461048.5 (the first eight listed).
  - The unknown-time day frames at the 1440 and 1280 bodies, both directions, English and Devanagari: the reference
    day none; 1987-10-04 (Budha's greatest elongation) none; 2026-02-19 (SU1-UT-3) none at 1440 and Budha's three-line
    label (`far until 20:05`, `near from then`) at 1280; the reference day under kālāṃśa three in every frame: Śani,
    Maṅgala and Śukra, each with `C: undetermined`.
  - Why these cannot be off the tracks: a label with a words line is a chip 32 px tall (46 px with two), and the gaps
    between Śani's, Guru's and Maṅgala's tracks are 22 px at B = 600 and 19 px at B = 520, so such a chip fits only
    outside Śani's track (where the bezel's numerals stand) or inside Maṅgala's; Śani's leader to inside Maṅgala's
    track would cross two other tracks, against rule 4. The hard rule failed closed (LabelPlacementError on Śani and
    Candra in T-STATE); the tiers keep every label off another track wherever a place within rule 4 holds.
- **Review 2's other fixes**, unit tests (each named in `test/ui/instruments/suryantara.test.ts`):
  - From Sun over the birth day: Śani `+105°24′ → +104°27′` (§9 delta 106; `+105°25′ → +104°26′` before it), Guru and
    Maṅgala run west, Candra east, each bound the chart's e at the day's ends as printed; Budha on 1987-10-04
    `+25°31′–+25°32′` (`between 25°31′ and 25°32′ east of the Sun`).
  - Tromsø 2025-03-04, time unknown, kālāṃśa: Candra falls back at 18:00 and not at 03:00; the day's tag is
    `[kālāṃśa may fall back]`, each Orb title carries `may be undefined over the birth day`; at 18:00 the moment's tag
    `[kālāṃśa fell back]` names Candra.
  - The polar place where all six fell back: the legend's last row `kālāṃśa undefined: no asta arc`, the spoken line
    `kālāṃśa undefined here for every graha: each orb measured in longitude, no asta arc drawn`, the tag's title the
    engine's reason.
  - Guru's State under kālāṃśa over the day: `C: undetermined` marked, `R` in ink; every label `C: undetermined`.
  - S16-A6: the |e| day range the inspector is to print (U3 §3.1, `absRange` of the table's range) equals the |e| of
    the table's printed bounds (unit). The e2e reads the inspector itself, which still prints the widened range, so it
    fails until §11's request lands.
  - The legend's keys one block: texts at one x, swatches 18 px before them, flush right.
  - Rule 4 in the sweep: each leader within LEADER_MAX, ending 0–1.5 px from its label's glyphs, crossing at most one
    other graha's drawn track.
- **The review's unit cases**, `test/ui/instruments/suryantara.test.ts`, describe “the review’s cases (IN-suryantara
  §7, §9 deltas 11–13)”: the full-moon day range, Tromsø under kālāṃśa (audited at the six widths in both directions),
  the true nodes' R as varies, the Devanagari letters, the almanac's words and e's, and the toward / away words.
- **Review 3 (§9 deltas 23–30)**, unit tests in describe “review 3 (IN-suryantara §9 deltas 23–30)” and the sweeps
  (32 tests pass):
  - Delta 23: on the reference unknown-time day one row is `next`, never one inside the day; Candra's asta at 15:18 and
    Śukra's superior conjunction at 11:54 are `in the day` and not `next`; Candra's `next` is the amāvāsyā at
    `1987-08-24 17:28`. At the reference birth Maṅgala's almanac ends with its conjunction and Śukra's with its superior
    conjunction, each the one `next`; without the closing cycle no row is `next`.
  - Delta 24: in every sweep frame below the test reads each chip against each drawn stroke's painted half width and
    against the first and last 7 points of each lane: no chip covers ink, and no lane ends under a chip.
  - Delta 25, rule 3's tiers and the leaders along their own track, the unit sweeps (`$EV/s16fix3/sweep.log`,
    `$EV/s16fix3/sweep3.log`); the sweep's own reading of the drawn leaders (every 0.25 px) equals the layout's
    `leadersAlongOwn` in every frame:
    - The reference birth at the 1440 and 1280 bodies, both directions, English and Devanagari: no label on another
      track and no leader along its own (strict).
    - Transit, whole days over two years at the 1440 and 1280 bodies: 5 labels on another track in 2920 frames
      (Śukra's on Candra's at JD 2461048–2461049, Candra's on Śukra's at 2461532); 16 leaders along their own track,
      all but one Candra's within days of the new moon (4.5 to 11.9 px), one Śukra's (4.5 px).
    - Transit, 2-hour steps over the prototype's failing days at the six widths: none and none in 1320 frames.
    - Transit under Devanagari labels, a year of whole days at the six widths: 11 labels on another track in 4380
      frames (Śukra's on Candra's at JD 2461048.5); 35 leaders along their own track, Candra's near the new moon (8.7 to
      11.0 px at JD 2461029.5 and 2461059.5).
  - Delta 26: every focus at the six widths, both directions, at birth, over the reference and Budha's greatest
    elongation days and at four Transit instants: `readoutOutside` 0, the kit's audit passes, the hub's first line is
    the graha's `grahaName`; at the 1280 body over the reference day Guru's readout is `Guru`, `−119°24′ to`,
    `−120°23′`, `R`.
  - Delta 27: over the reference day Maṅgala's and Śukra's pieces are rings with a centre dot and no hairlines, Candra's
    keeps its hairlines; the legend reads `asta (C) | vakra (R) | day’s range | lanes: outer far, inner near`, with
    one capsule swatch, and has no `day’s range` at birth.
  - Delta 29: the pending spoken line is `Mercury: computing`.
  - Delta 30: in the same sweep every hovered graha's ring centreline stands at least 1.25 px from each chevron's (the
    ring's 0.5 px and the chevron's 0.75 px half widths: the inks do not meet), and the hovered scene passes the audit.
  - The targeted run after review 3, `$EV/port/c/runs/S16-fix3-r6.log` (shots `$EV/port/c/runs/S16-fix3-r6/`,
    `E2E_STEPS=instruments/suryantara`): 553 checks, 4 failures.
    - Not this package's: S16-A3 (`InstantChip` not mounted by `TimeBar`, §11) and `new-chart`'s two intake previews
      at 1280, as in `S16-fix1-r5`.
    - T-IDLE: `6 mutations, 0 frames` inside the card. It is a flake older than review 3: 4 of the 30 S16 runs show it
      with the same count (`s16-e2e-1`, `S16-fix1-r2`, `S16-fix3-r2`, `S16-fix3-r6`), and the runs between pass. The
      kit's `idle()` counts the mutations without naming them (request to the kit's owner).
    - Passing among review 3's: T-DIR in five style and direction cases (North and East Indian anticlockwise, South
      clockwise, each override obeyed), read from the numerals' angles on screen; the Graha inspector's combustion
      hero for Śani, Guru, Maṅgala, Śukra and Budha (distance = |From Sun|, orb = the Orb cell, C agreeing); Guru
      named `Guru` in the hub and `Cycle · Guru`; Maṅgala's and Śukra's almanacs ending with their conjunction, the one
      `next`; under the unknown time at 1440 and 1280 no row inside the day `next`, each titled, `next` after the
      day; every From Sun range on one line and every cell holding its content, under longitude and under kālāṃśa.
    - Each card shot is checked whole in its pane before it is taken: 1440 × 940 and 1280 × 940 (the tallest the hidden
      window keeps on this screen) for the reference chart's cards (card 174–857, pane 164–868); Tromsø's cards stand
      lower under a taller header and are shot as the window at 89 % zoom, 1440 × 1057 CSS px (card 238–921 and
      255–938, pane to 986).
    - The shots show each card whole with its rule line; the rings with their centre dots and the legend's
      `day’s range` capsule (`47`, `51`); the ranges on one line and the almanac's `next` after the name (`48`, `52`);
      `C: undetermined` breaking after `C:` under kālāṃśa at 1280 (`55`). In Transit (`45`, `46`) the rule line reads
      `Rule` alone with `3 checks` though about 400 px stand free: the kit's `RuleLine` kept its narrowest rung, where
      at birth it sets `Rule · Elongation from the Sun` (request to the kit's owner, §11).
    - Perf (p95, load 2.3–2.9; reported, not judged): Birth first paint 16.6 / 15.9 ms (1440 / 1280); Transit first
      paint 17.6 / 17.7 ms, scrub 5.8 / 6.0 ms; view switch cold 24.2 / 24.1 ms, busy host B 19.3 / 19.0 ms; nodes
      136–143.

- **Review 4 (§9 deltas 31–41)**, unit tests in describe “review 4 (IN-suryantara §9 deltas 31–41)” and the sweeps
  (39 tests pass; the sweeps' log `$EV/port/c/runs/S16-green-sweep.log`):
  - A partial landing (only Budha and Śukra): two dots, labels, chevrons and targets at both bodies and directions, the
    spoken `Saturn: computing` … `Moon: computing`, a focused pending Śani's hub `Śani`, `computing`, and in Transit
    with the chart in flight every chart cell of Guru's row the pending `Transit chart`.
  - Delta 38: Budha six hours before its greatest elongation east (the premise checked: a chevron ahead would stand
    past the lane's end); in every sweep frame no chevron ahead or behind stands past its lane's end and no Budha or
    Śukra chevron stands on its other lane.
  - Delta 31: the chart's key equal within a second and different a second on; at now the minute's start (41.25 s
    before the clock); the keys asked ahead equal those of ← and → and of the next minute.
  - Delta 41: `IST` and `UTC+05:30`; `Times IST`, `Times UTC+05:30` and `Times UTC−09:30` above the mode line at the six
    widths, both directions, with no `CaptionError`.
  - `dialKeys`: Space and Enter select with single keys off; ←, → and N bound only in Transit, N gated by D29.
  - T-FAIL for SU2 (delta 36): a declared error of 0.02°, a missing body, samples not covering the instant or the birth
    day each fail `SU2 series read`; Birth, which reads no series, holds.
  - Rule 3's tiers and the leaders along their own track (C22: counted and listed):
    - Whole days over two years at the 1440 and 1280 bodies: 5 labels on another track in 2920 frames (Śukra's on
      Candra's at JD 2461048–2461049, Candra's on Śukra's at 2461532); 15 leaders along their own track, 14 Candra's
      near the new moon (JD 2461236, 2461295, 2461354, 2461413, 2461443, 2461532, 2461562, 2461679, 2461708; 4.5 to 27.2
      px, the longest at 2461562 and 2461679 at the 1280 body) and one Śukra's (2461337).
    - Whole days over a year at the four widths between: 10 labels on another track in 2920 frames (Śukra's on
      Candra's at JD 2461048–2461049); 8 leaders along their own track (7 Candra's at 2461236, 2461295 and 2461354, one
      Śukra's at 2461337; 4.2 to 9.7 px).
    - 2-hour steps over the prototype's failing days at the six widths: none and none in 1320 frames.
    - Devanagari labels over a year of whole days at the six widths: 17 labels on another track in 4380 frames
      (Śukra's on Candra's at 2461048.5, Candra's on Śukra's at 2461207.5); 28 leaders along their own track (20
      Candra's, 5 Budha's at 2461235.5, 3 Śukra's at 2461337.5–2461338.5; 4.2 to 14.4 px).
    - The near lane's inward beside chevron (delta 38) takes room inside Budha's near lane, where Candra's label looked
      for a place near the new moon: Candra's leaders along its own track now run to 27.2 px (11.9 px before review 4).
      Ruling C65 accepts this trade-off under C22; it stays counted and listed here.
  - The targeted run after review 4, `$EV/port/c/runs/S16-green-r3.log` (shots `$EV/port/c/runs/S16-green-r3/`,
    `E2E_STEPS=strength,instruments/suryantara`): 759 checks, 0 failures.
    - Passing among review 4's: S16-A3 (after → the time bar's chip names the dial's instant, and after N it is gone,
      having been there); → announces `Transit · <date time> IST` with focus kept on the dial; R-Q over a view switch
      and a segment switch (Transit and its day kept); Space presses Budha's target and row; every target an
      unpressed button with no focus; the drawing's name and `elongation dial`; `Times IST` on the dial and the
      almanac at 1440 and 1280 and over the birth day; T-IDLE 0 mutations, 0 frames.
    - Strength under the unknown time (ruling C7): every listed Viṃśopaka score prints VA2's range plain with its
      dotted span (23 of them), the five the day holds print their score unmarked (shots `83`, `87`, `103`).
    - The run before it (`S16-green-r2.log`: 733 checks, 2 failures) failed on the e2e's own selector for the almanac's
      zone, since fixed, and on Transit's scrub at 1280: 8.10 ms against 8 at load 12.1 (6.00 ms in the same run's
      state coverage; reported, not judged).
    - Perf (p95, load 10.2–11.9; reported, not judged): Birth first paint 18.8 / 18.8 ms (1440 / 1280); Transit first
      paint 18.9 / 19.6 ms, scrub 6.3 / 7.0 ms; view switch cold 25.2 / 22.1 ms, busy host B 26.6 / 21.8 ms; nodes
      137–144.

- **Review 5 (§9 deltas 42–56)**, unit tests in describe “review 5 (IN-suryantara §9 deltas 42–53)” and the sweeps
  (47 tests pass; the sweeps' log `$EV/sy-sweeps-r5.log`):
  - Delta 42: under mean nodes `cellVaries(chart, Ra | Ke, 'mot')` is false and the motion table prints their
    `speedLon` while the six dialled rows read `undetermined`; under true nodes the nodes read `undetermined` too.
  - Delta 43: Śani's cycle at the Tromsø birth `CET, CEST`, titled `Europe/Oslo: each time is shown in the zone’s offset
    at that time (CET UTC+01:00, CEST UTC+02:00)`; the birth moment alone `CEST`, no title; the reference cycle `IST`;
    the Tromsø birth day of 2025-03-30 `CET, CEST`; Tehran 1995 `Times UTC+03:30, +04:30`; both captions in the dial's
    corner at the six widths and both directions, audited clean.
  - Delta 44: with Budha and Śukra landed the hub reads `Śani, Guru, Maṅgala, Candra computing`, with none landed all six,
    in 10 px lines inside the keep-out at the six widths and both directions; a focused graha, or every series landed,
    leaves no list.
  - Delta 47 and review 5's #44: in Transit with the chart in flight each From Sun is the e the dial draws, then the
    chart's; laid out at the six widths, under longitude all six stand as targets with no list, under kālāṃśa none
    stands and the hub names all six `computing`.
  - Delta 50, INSTRUMENTS T1-10 T-STATE's charts: 1800-06-01 known and unknown (Śukra, Śani, Guru, Maṅgala refused);
    2399-06-01 and 2399-04-01 known (Guru, Śukra; on 2399-04-01 Śukra near and moving west, from `sense.atStart`); at New
    Delhi with the time unknown 1801-10-23 (Maṅgala), 2399-10-01 (Maṅgala's mixed day, served at the window's start and
    refused at its end, with Guru and Śukra), 2399-02-16 (Śukra, `far side until 14:52, near side from then`, with Guru)
    and 2399-10-03 (Budha's mixed day, the far lane moving east all day, with Guru, Śukra and Maṅgala); Transit at
    1801-10-01 12:00 UT (Maṅgala at the transit chart's e, C and R). Every graha is drawn and a target, none pending,
    each refused one on a plain track titled `beyond ephemeris`, audited clean at both bodies and directions. 1800-06-20
    (Guru's C open) and 1800-02-15 (`R changes at <time>`) over the birth day.
  - Delta 52, the sun gap a tier preference, counted (C22): whole days over two years at the 1440 and 1280 bodies, 6
    labels near the ☉ in 2920 frames (Budha's at JD 2461235, 2461353 and 2461524, Śukra's at 2461338; 1.5 to 3.4 px);
    the four widths between, 13 in 2920 (Śukra's at 2461337–2461338, Budha's at 2461352–2461353); 2-hour steps, none in
    1320; Devanagari labels, 16 in 4380 (Budha's and Śukra's at JD 2461235.5 to 2461353.5, one Maṅgala's at
    2461116.5). Labels on another track: 6, 10, 0 and 11; leaders along their own track: 42 (4.2 to 31.9 px), 26 (4.2
    to 11.7 px), 0 and 59 (4.2 to 15.9 px), Candra's near the new moon. Every leader ends at the abbreviation's or a
    words line's glyphs unless that segment would cross the superscript, and its centreline keeps 2.75 px from other
    grahas' chevrons. Short stubs drawn with one tick: Śukra's on 2026-01-06.
  - Delta 55, in review 3's “the hub readout fits the keep-out, the hover ring clears the chevrons, the focus ring the
    labels and chevrons” (every focus at the six widths and both directions, at birth, over two birth days and at four
    Transit instants): every target's ring is its mark's outline, at least 2 px from every label's glyph box and 2.5 px
    from every chevron's centreline. With the box's edge as the ring (the code before it) the same test fails at the
    1280 body: Śani's ring 0.00 px from its label `Sa`, and every ring 0.00 px from a chevron.
  - Delta 56: `fallbackTag` reads `kālāṃśa fell back` and `kālāṃśa may fall back`.
  - The targeted run after review 5, `$EV/port/c/runs/S16-fixr1-r6.log` (shots `$EV/port/c/runs/S16-fixr1-r6/`,
    `E2E_STEPS=strength,instruments/suryantara,instruments/suryantara.motion`): 871 checks, 5 failures, all Transit's
    scrub frame at 1280 (p95 8.40, 8.20 and 8.40 ms against 8 at load 4.7–5.4, and the two state-coverage lines that
    count them; reported, not judged).
    - Passing among review 5's: the Gati heading on the card title's baseline (204.5 against 204.3) at 1440 and 1280;
      the nine rows' Motion / day the planet table's under an unknown time, the mean nodes' `−0°03′10″` (C15); every
      motion table cell holding its content at both widths, under longitude and kālāṃśa over the birth day; Guru's
      State `C · R` under kālāṃśa, the C tag greyed alone, heard `combust, undetermined`; the noon scan with each graha
      focused (six scans and the inspector's rows); T-STATE (`Gati Transit Me` kept over a view, a segment and a tab
      switch, the other tab `Gati Birth Sa`); Birth's → ← → and N leaving the dial and the time bar as they were;
      Śani's almanac at Tromsø `Times CET, CEST` with its title; kālāṃśa in Transit, → ×3 with focus never on
      `<body>` (0 of 28 frames, 3 on the host) and back on Śani's target; 1800-06-01 drawn with Śani, Guru, Maṅgala and
      Śukra on plain tracks `beyond ephemeris`, Budha and Candra with their cycles, no failure note; T-A11Y under the
      High contrast themes and the OS's Increase Contrast; the collapsed card a 48 × 683 px rail with the side column,
      its table and its almanac as they stood, kept over a view and a tab switch (delta 54); the tags' words with no
      bracket (delta 56); a visible focus ring at every key (delta 55); T-IDLE 0 mutations, 0 frames; the view switch
      in Transit, Birth and Birth day with host B busy at each press (4 requests in flight).
    - Shots looked at: `131`–`134` (the focus ring on Budha's dot, its readout and pressed row), `137`–`138` (Transit
      at 1280), `147` (kālāṃśa over the birth day at 1280: greyed C tags, Guru's `C R`), `148` (`Times CET, CEST`),
      `156`–`157` (1800-06-01), `158`–`160` (contrast; Śani's ring clear of its label `Sa`), `161`–`162` (collapsed).
    - Perf (p95; reported, not judged): Birth first paint 18.6 / 17.2 ms (1440 / 1280); Transit first paint 18.2 /
      19.3 ms, scrub 7.4 / 8.4 ms, in state coverage 6.9–7.3 / 7.2–8.4 ms; view switch cold and with host B busy:
      Transit 28.6 and 26.2 / 21.2 and 22.9 ms, Birth 22.4 and 22.5 / 21.2 and 21.5 ms, Birth day 22.6 and 23.8 /
      21.9 and 22.6 ms; nodes 142–154. `layoutDial` alone, timed in Node over 40 Transit days after a warm pass: median
      3.5 / 3.7 ms, p95 5.4 / 7.9 ms at the 602 / 522 bodies: the label search at the narrower body is most of the
      1280 scrub frame.
- **Wave 3 (§9 deltas 69–71; rulings C59, C65)**, unit tests in `test/ui/instruments/suryantara.test.ts` and the
  targeted runs `$EV/port/c/runs/S16-w3-r1.log` and `$EV/port/c/runs/S16-w3-r2.log` (shots in the folders of the same
  names, `E2E_STEPS=strength,instruments/suryantara`):
  - Delta 69 (withdrawn by delta 72), unit test “delta 68 / 69” (since replaced by “delta 72”): at both bodies, in
    Birth, Birth day and Transit, clockwise and anticlockwise, each graha landing last, from a fresh layout and from the
    record of a full one, and every graha in reverse order; no label or chevron that stands moved. It tested the issue
    order and each graha last, not every order: review 1 of wave 3 found 16 to 26 distinct last scenes over the 720.
  - Delta 70, unit test `the almanac: English names for conjunctions, opposition and greatest elongations; vakrī and
    mārgī; each e as solved`: अस्त, उदय, वक्री, मार्गी under Devanagari labels, IAST under English and IAST labels. In
    r2, Budha's almanac under labels=hi writes the four terms, each `lang="sa-Deva"`.
  - Delta 71: r1 (before it) 204.5 against the card title's 203.0 at 1440 and 1280; r2 203.0 against 203.0 at both.
  - S16-A4 under C65: Transit at 2399-11-20 and 1800-02-15 12:00 UT, all six drawn, the refused ones named in the hub,
    `beyond ephemeris`; 1800-06-01 in its refused state.
  - Delta 43 in Transit: Tromsø with now frozen at 2026-12-13 12:00 UT, the dial's corner `Times CET`.
  - The view switch (C59): the cache emptied and the prefetcher paused before each press, Gati mounted afresh by its
    segment: every run cold, every pending series a named exception that lands within its figure, nothing moves. Every
    exception was pending in a run at each size and mode. Where a series landed before the paint in all 20 runs (in
    Birth day From Sun, and Budha in some sets), the kit's held runs (`hold`) timed it, with no waiver.
  - r2: 962 checks, 12 failures, all the Transit scrub frame against its 8 ms (1440: 8.3–9.5 ms; 1280: 8.5–11.4 ms; load
    10.8–16.4) and the state-coverage lines that count them; reported, not judged. r1's other failures are not this
    lane's: the Overview failed to render (`twin is not defined`, in Overview.tsx as it then stood), so boot, the intake
    steps, the Strength step's charts and the two Sūryāntara steps that read the Overview's planet table failed; r2,
    with Overview.tsx fixed, passes them.
  - Shots looked at: r2 `120` (the card and the Gati heading level at 1440), `129` (the almanac under labels=hi), `87`
    (the Viṃśopaka day spans in the caution wash, dark, C65); r1 `146` (Tromsø under kālāṃśa, the tags in the rule's
    title), `152` (Transit 2399-11-20, Śukra's and Budha's lanes to their greatest reach).
  - Perf (p95; reported, not judged): r1 at load 2.7–6.7, r2 at 9.8–17.0. Birth first paint 15.7 / 17.4 ms (1440 /
    1280) and 15.8 / 14.0 ms; Transit first paint 16.4 / 16.8 and 18.0 / 13.6 ms; Transit scrub 7.7 / 8.1 and 9.5 /
    11.4 ms; view switch cold and with host B busy, r1: Transit 20.6 and 20.7 / 32.4 and 21.8 ms, Birth 19.4 and 22.8 /
    19.4 and 21.9 ms, Birth day 26.8 and 23.6 / 21.0 and 27.7 ms; r2: Transit 46.0 and 53.0 / 33.6 and 46.0 ms, Birth
    38.0 and 32.1 / 29.5 and 42.4 ms, Birth day 32.5 and 34.6 / 40.2 and 32.1 ms; nodes 143–151.
- **Review 1 of wave 3 (§9 deltas 72–80)**, unit tests in `test/ui/instruments/suryantara.test.ts` (54 pass) and the
  review's probes run again on the new code (`$EV/s16fix1/vt/`):
  - Delta 72, unit test “delta 72”: over all 720 landing orders the gate draws nothing until the sixth graha lands,
    then all six; a graha whose requests are answered without a drawing holds none back, one still in flight holds
    all. At the reference birth and day, both bodies, both directions, English and Devanagari: 6 labels,
    `labelsOnTracks` 0, `leadersAlongOwn` 0, and the same inputs laid out again give the same scene. The review's
    probe over the 720 orders (`$EV/s16fix1/vt/order720.out.txt`, Birth, Birth day and Transit, both directions, both
    bodies): one last scene in each of the twelve cases, the one-shot layout, with no tier counted; before (review
    1's `order720.out.txt`) 16 and 26 distinct last scenes at Birth and Birth day clockwise at 1440.
  - Delta 73: rules 1–4 in every sweep now read Budha's and Śukra's chips against the lane their mark does not stand
    on, as drawn; the two-year, four-width, 2-hour and Devanagari sweeps pass, and a unit test holds the 1800-02-15
    edge (five SU1 calls refused, Budha and Śukra on their far lanes) at both bodies and directions. The review's
    probe (`$EV/s16fix1/vt/lane.out.txt`), which reads the lane as its whole circle wherever a chip corner falls in
    the lane's span, finds 20 chips in 2920 frames (276 before); measured against the lane as drawn
    (`$EV/s16fix1/vt/lane2.out.txt`), every one stands clear of it, 0.53 to 3.08 px from the chip's edge to the
    lane's centreline, each beyond the lane's end at ±GE.
  - Delta 74, in “the C and R letters in the label script”: the keys `अस्त (अ)` and `वक्र (व)`, each `lang` sa-Deva;
    under English labels `asta (C)` and `vakra (R)` with no `lang`; `orb in kālāṃśa: no अस्त arc` and `kālāṃśa
    undefined: no अस्त arc` under Devanagari labels.
  - Delta 75: `chartCovers` true from 1800-02-01 00:00 UT to 2399-11-30 23:59:59 UT and false outside, the engine
    computing the chart on both last days and refusing the days beyond; the charts asked ahead only inside the range.
    Beyond (2400-01-10): every dialled graha's cells empty with the sentence, the Sun's motion too, Rāhu's R; the
    spoken list ending with the sentence and naming each graha `beyond ephemeris`, never `computing`; the hub's
    refused list naming the six, nothing marked pending, no target, and a focused graha's readout `beyond ephemeris`.
  - Delta 76: Tromsø's birth `Ṣaḍbala is not defined for this birth: this Vedic day has no …` and the same chart at an
    instant `… at this instant: …`, the engine's words after its first colon; a reserved Ceṣṭā method
    (`motionState`) `Ṣaḍbala is not defined for this birth: the motion-state Ceṣṭā method is reserved and not
    specified`.
  - Delta 77: with Budha, Śukra or Śani focused, only the focus graha's connectors carry `sy-focus-conn`, with its
    lanes' `sy-focus-trk`.
  - e2e `S16-w3-b2fix1-r1` (steps `strength`, `instruments/suryantara`, `instruments/suryantara.motion`; load 4–8):
    994 checks, 14 failures.
    - Two were the fix's own: the side column beside the scroll bar read 445 px and 365 px, not the 445.5 and 365.5
      the fix had taken from delta 8 (delta 78 now says 445 and 365). And the kālāṃśa wait at Tromsø read the rule
      line's chips alone, where the kit had moved its tags to the rule's title; it now reads the moved tags too.
    - One is the C59 check that fails with its reason: a tab opened afresh on Strength · Gati shows Ṣaḍbala (request
      to the kit's owner, §11).
    - The other 11 are the scrub frame's p95, 8.2 to 9.5 ms at 1280 and once 8.1 ms at 1440, against a budget of
      8 ms, with the audits that count them. Before the fix (`S16-w3-r1`, load 4–6), the same frame read 7.4 to
      9.5 ms at 1280. The budget is unchanged; the figures are reported.
    - The view switch, cold and busy host B, had a p95 of 18.6 to 30.5 ms against 150 in Birth, Birth day and Transit.
      In Transit, the `Transit chart` exception (65 ms, delta 80) was pending at the paint in 19 of 20 cold runs, and
      each series landed within its figure.
    - First paint, the p95 of the cold mounts: 14.7 to 20.8 ms against 50. Nodes: 144 to 151, against 600.
    - New checks that hold:
      - S16-A1's counts at the reference birth and day, at 1440 and 1280: 6 labels, 0, 0.
      - The Devanagari legend keys `अस्त (अ)` and `वक्र (व)`, each `sa-Deva`.
      - The focus connector in the accent at 1280 (shot `124-suryantara-1280-focus-me-card`).
      - Under the contrast themes, each connector in the track's ink.
      - The Transit Ceṣṭā reason at Tromsø on 2026-12-13: `Ṣaḍbala is not defined at this instant: this Vedic day has
        no sunrise …`.
      - Delta 75: → from 2399-11-29 to 11-30 draws; 12-01 and 2400-01-10 draw no graha, and the hub names all six
        `beyond ephemeris`. The note gives the range, and the host is named `Transit · 2399-12-01 17:30: beyond
        ephemeris`. ← from the host goes back to 11-30 and N back to now (shots `161`–`163`).
  - e2e `S16-w3-b2fix1-r2`, after those two fixes (same steps; load 3–6): 1016 checks, 5 failures.
    - The side column is 445 px and 365 px both where the workspace scrolls (the reference birth) and where it does
      not (Tromsø with its banner dismissed). The side shots are 890 device px wide.
    - Tromsø under kālāṃśa now runs through: the engine fell back to longitude for all six. The tags `orb kālāṃśa |
      geocentric | kālāṃśa fell back` are moved to the rule's title. The legend reads `kālāṃśa undefined: no asta arc`,
      and the note says every orb is in longitude (shots `154`–`156`).
    - The failures:
      - The C59 check, failing with its reason as above.
      - The scrub frame's p95 at 1280: 8.6 ms (load 3.9) and 10.0 ms (load 5.0), against 8. The other three
        Transit cases read 7.5 to 7.9 ms, and 1440 read 6.3 to 7.7.
      - The two audits that count those frames.
    - The view switch had a p95 of 17.7 to 29.2 ms against 150. In Transit, `Transit chart` was pending at the paint
      in 18 to 20 of 20 cold runs.
    - First paint: 15.7 to 19.0 ms. Nodes: 142 to 158.
- **Review 2 of wave 3 (deltas 81–87):**
  - Unit (`test/ui/instruments/suryantara.test.ts`, 59 tests): delta 81's bounds, `chartCovers` true at `CHARTS_FROM`
    and false a second before it, true a second before `CHARTS_UNTIL` and false at it; Chennai 1800-02-01 03:00 local
    refused; the sentence at Chennai, at Los Angeles (`… from 1800-01-31 16:07:02 UTC−07:52:58 until 2399-11-30 16:00
    PST.`), in UTC (`UTC+00:00`) and in Devanagari numerals. Delta 82: at a pending first paint only Śani's, Guru's,
    Maṅgala's and Candra's orb marks, standing where they stand once all six land; none beyond the range. Delta 83:
    Budha failed reads `Mercury: could not be computed`, the hub's one list `Budha` then the words (one line, or
    `could not be` / `computed` where one line overruns the keep-out, as at 1280), none of it `data-pending`, nothing
    of Budha drawn, its focused readout `Budha` / the words, its birth-day C and R cells the empty value; the birth
    day's `From Sun` and Transit's chart cells likewise. Delta 87: `flagName` under `en` and `hi`, the legend's
    kālāṃśa row without `lang`. The kālāṃśa T-STATE test reads the engine's list (`indeterminate`), not all six.
  - e2e `S16-w3-b2fix2-r1` (steps `strength`, `instruments/suryantara`, `instruments/suryantara.motion`; load 12–22):
    1043 checks, 19 failures.
    - Delta 81 and 82: at 2399-12-01 and 2400-01-10, 0 dots, 0 targets, 0 orb marks, the note `Beyond the ephemeris:
      charts are computed from 1800-02-01 05:53:28 UTC+05:53:28 until 2399-12-01 05:30 IST.` (shots `162`–`164`: no
      tick between the rings).
    - Delta 84: beyond the range the host is `tabindex="0"` with no target, and Tab from the stop before it reaches it;
      ← from it goes back to 2399-11-30, where the cursor's target is the one stop again.
    - Delta 85: Guru focused by a script on a fresh tab (the cursor on Śani) and Enter: Guru pressed and the Tab stop.
    - Delta 86: under Devanagari labels the side shot is 1192 device px tall, as under English (`130`, was 1200); the
      check itself read the English side on the Overview and failed, and is fixed (read on Gati).
    - S16-A1's land-together watch failed in all three modes: it watched the segment control's ancestor, which is
      the view bar, not the pane, so it saw no state of the drawing; fixed (it watches the showing pane).
    - Motion: each strip's cold render is a new mount (`first paint 2 after 1, mount`), and every last frame's DOM and
      pixels are the cold render's.
    - The C59 check fails with its reason (§11). The other 14 are the scrub frame's p95: 8.6 to 10.2 ms at 1440 and
      9.5 to 12.1 ms at 1280 (load 12–22), with the audits that count them; the budget is unchanged.
    - View switch p95 22.9 to 48.5 ms against 150; first paint 17.0 to 28.5 ms against 50; nodes 142 to 158.
  - e2e `S16-w3-b2fix2-r2`, after those two fixes (same steps; load 5–9): 1054 checks, 8 failures.
    - Delta 86: the heading 16 px tall under both label modes, the almanac's grid 336.5 px down the side panel and the
      panel 595.5 px tall under both.
    - S16-A1's watch: in Transit, Birth and Birth day, every run's six landed (80, 80 and 84 runs), and each of the
      runs' 239, 239 and 251 drawn states held none of the six or all six with mark, label and chevron.
    - Deltas 81, 82, 84 and 85 and the motion step's new mounts hold as in r1; Copy as text was announced 11 times
      of 11.
    - The failures: the C59 check with its reason (§11), and the scrub frame's p95 at 1280, 8.1 to 8.6 ms (load
      6.8–8.8), four times, with the three audits that count them; 1440 read 7.2 to 7.6 ms. The budget is unchanged.
    - View switch p95 16.4 to 33.3 ms against 150; first paint 15.8 to 19.9 ms against 50; nodes 142 to 158.
- **Wave 4 (§9 deltas 88–90; rulings C90, C96, C98):**
  - Unit: `test/ui/instruments/suryantara.test.ts`, 59 tests. Delta 50's test now holds delta 90: at 1800-06-01 the
    marks of the pending first paint (Śani, Guru, Maṅgala, Candra) stand unchanged once all six land, Budha's land
    with its lanes, and Śukra's whole lanes carry none. Before the fix the landed marks were Budha's and Candra's
    alone. `test/ui/strength.test.ts`, 54 tests: D27 with C65's one exception and the span's own rule, and W16 in
    C7's form.
  - e2e `S16-w4-r1` (steps `strength` and `instruments/suryantara`; load 5–9): 979 checks, 34 failures. The edge block
    threw at its first beyond check: the refused → left the tab at 2399-11-30 12:00 UT, so the frozen clock did not
    move the dial. The step now presses N after it freezes the clock. The tab stayed at that instant, where Budha and
    Śukra are refused, so the contrast checks found no connector, the scrub presses were refused, and T-IDLE's
    minute watch saw no change. Those failures followed from the throw.
  - e2e `S16-w4-r2` (load 7–12): 1035 checks, 18 failures.
    - Delta 88 holds: every refused step left the mode line, the six and the focus as they were, and the live region
      took only `DATE_RANGE_MESSAGE`. The beyond state held at 2399-12-01, 2400-01-10 and 1800-02-01 05:52.
    - C7: the Viṃśopaka panel's 23 ranges held every hour's score, and each score printed alone was every hour's.
    - The Transit view switch at 1280 read warm from its run 136 on, and S16-A1's watch saw the six land in 135 of 173
      runs. Run 5 at 1280 (2399-08-15) moved Guru's orb mark as the series landed. Both are §9 delta 90.
    - The other failures were the scrub frame's p95, 8.1 to 10.3 ms in seven readings, and the audits that count it.
  - e2e `S16-w4-r3`, after delta 90 (load 6–15): 1047 checks, 6 failures: the scrub frame's p95 and the two audits
    that count it.
    - The Transit view switch was cold in all 240 runs. Each run asked its transit chart after the press and had a
      series pending at its first paint, and nothing moved, run 135's refused Guru and Śukra included.
    - S16-A1: the six landed in every run (240, 80 and 84 runs in Transit, Birth and Birth day).
    - Delta 88 and C7 hold as in r2. Copy as text was announced 13 times of 13.
    - The shots `160` and `161` show the refused Guru's and Maṅgala's orb marks (and Śani's at 1800-02-15) on their
      plain tracks.
    - The scrub frame's p95 was 8.3 to 8.7 ms in four readings (two at load 6.2–6.4, two at 12.5–13.7), and 6.9 to
      7.8 ms in the other six. The budget is unchanged. The other figures: view switch p95 21.6 to 30.9 ms against
      150, first paint 15.7 to 21.3 ms against 50, nodes 142 to 158.
- **The targeted runs after review 1 of wave 4** (shots in `$EV/port/c/runs/S16-w4r1-r1/` and `…/S16-w4r1-r2/`):
  - `S16-w4r1-r1.log` (`E2E_STEPS=strength,instruments/suryantara,instruments/suryantara.motion`): 1549 checks, 21
    failures. The new checks pass: no leader under 8 px at the reference birth (shortest 16.8 px), over its birth day
    (11.4 px) and at 1800-06-01 (9.9 px; delta 91); the side panel ends at the card's bottom at the reference birth,
    over its birth day, at Tromsø and at 1800-06-01 (delta 92); beyond the range no legend row and no check (delta 95);
    in Transit with the transit chart held both chart checks read `computing` (delta 95); the Ceṣṭā T-EQ and titles
    (delta 96); the head row on one last line under `Times UTC+05:21:07` (delta 97). Failures: the key-5 switch and the
    second chart's state (the app's hooks, landed before the next run), the nodes' R titles (delta 99, fixed), one T-EQ
    over the birth day that read the dial's superscripts but not its part-day lines (the step's reading, fixed), and
    the Transit scrub's p95 at 8.2–9.0 ms at load 4–6 (reported, not judged).
  - `S16-w4r1-r2.log` (`E2E_STEPS=instruments/suryantara`): 1400 checks, 5 failures, all the Transit scrub's p95 at
    1280 (8.2–8.8 ms at load 3.4–4.3, reported, not judged) and the two state-coverage lines that count them. Key 5 is
    timed in Birth day, Birth and Transit, cold p95 31.6–36.8 ms and busy host B 30.3–39.6 ms (≤ 150); the second chart
    holds in Birth and Transit; T-EQ over the birth day and the nodes' titles under Devanagari labels pass.

- **Review 2 of wave 4 (§9 deltas 100–103):**
  - Unit (`test/ui/instruments/suryantara.test.ts`, 65 tests; the sweeps' counts from a verbose run,
    `$EV/s16b2r2-sweeps.txt`):
    - Delta 100: under mean nodes with the marker off, Rāhu's and Ketu's R is the empty value with its reason at birth
      and over the birth day, and the cell is titled `the nodes are never combust; the mean nodes are always
      retrograde, so the marker is not shown (display §6.1)` (`stateNoneTitle`); the R value under the marker on and
      under true nodes; the Sun's two reasons; `neither combust nor retrograde` where a flag is read and off.
    - Delta 101: every leader of the sweeps (whole days over two years at the 1440 and 1280 bodies, a year at the four
      widths between, the 2-hour steps at six widths, a year under Devanagari labels, the 1800-02-15 edge) and of delta
      91's cases (the reference birth, its birth day, 1800-06-01), carried on 5 px past its end, meets an ink box of its
      own label. A leader to the superscript only where each one to the abbreviation or a words line enters another
      glyph's box.
    - Delta 102: the sweeps read each dot's leader's angle off its track from the drawn scene, and the layout's
      `leadersAlongOwn` equals the reading in every frame. None at the reference birth (both bodies, both directions,
      English and Devanagari) or at the 1800-02-15 edge. Over the two years' whole days at the 1440 and 1280 bodies,
      66 leaders along their own track in 2920 frames (56 within 2 px for 4.2 to 33.3 px, 10 leaving the dot 7.8° to
      17.6° off it; 58 Candra's near the new moon, 6 Śukra's, one Budha's, one Maṅgala's); the four widths between,
      55; the 2-hour steps, none in 1320; Devanagari labels, 106 in 4380. Labels on another track: 7, 10, 0 and 12.
      The counts rose from delta 91's 42, 26, 0 and 59 because the forks are now counted: in the 2920 frames of the
      first sweep, a probe of the same layout without delta 102 (a copy with `ALONG_ANGLE` 0; `$EV/s16w4r2/vt/`) drew
      615 dot leaders less than 20° off their tracks and counted 26 leaders along; with it, 59 such leaders, every one
      counted. Delta 101 alone took the first sweep's count from 42 to 26.
    - Delta 94's test is named for what it holds (`focusOwn`).
  - e2e `S16-w4r2-r1` (steps `strength` and `instruments/suryantara`; load 3.6–6.1): 1568 checks, 17 failures.
    - Delta 88: the step now listens only once the live region has stood still for the debounce and two frames. Every
      refused press was heard saying only `DATE_RANGE_MESSAGE`: → to 2399-12-01 at 12:00 and at 00:00 UT, → from the
      host beyond the range, and ← to 1800-01-31.
    - Delta 100: Rāhu's and Ketu's State cells carry the unit test's title.
    - Delta 98: key 5 is watched as the Gati pick is. The six landed in every run (85, 80 and 80 runs in Birth day,
      Birth and Transit), and each drawn state held none of the six or all six.
    - Delta 91 holds with delta 101's ends: the shortest leader is 19.0 and 18.8 px at the reference birth (1440,
      1280), 16.3 and 11.8 px over its birth day, and 17.2 px at 1800-06-01.
    - Delta 103: its two checks failed on the step's own reading. The box hid 6 px sideways, which is the bar's width
      over the right bleed, as delta 103 designs it. `From Sun`'s right edge was 0.00 px off the Ceṣṭā column's before,
      under and after the bar; the head row stayed put; the gutter was 6 px. The check now reads that the box is never
      scrolled sideways, hides no more than the bar's width, and holds every cell inside its client area.
    - The scrub frame's p95 was 7.9 to 8.8 ms at 1440 and 8.6 to 10.4 ms at 1280 (load 3.9–6.1). That made 10 failures,
      plus the five state-coverage lines that count them. It was 0.5 to 1 ms over wave 4's readings; the bench below
      found the cause in this round's layout.
    - The shots: `158` (1800-06-01: Budha's leader runs straight down into `Me`); `161` (1800-02-15: Budha's leader
      leaves its lane at an open angle and points at its `C`, the glyph nearest it); `121` (Guru's leader
      points into the `J`); `144` (Candra's leader runs to `C from 15:18`).
  - Bench (`$EV/s16w4r2/bench/`; `layoutDial` over 120 Transit days at the 1440 and 1280 bodies, the variants
    interleaved over 8 runs):
    - Deltas 101 and 102 raised the layout's p95 from 6.8 to 7.4 ms at 1440, and from 7.3 to 9.6 ms at 1280.
    - Both made the orders be tried again more often (`count.out.txt`). At 1280 the candidate places read in a frame
      rose from 1752 to 2896 with delta 101 alone, to 2529 with delta 102 alone, and to 3524 with both. Delta 101 also
      made each of a frame's 3696 leader ends dearer.
    - The placement now reads each candidate against the held obstacles once per tier. In each order it reads only the
      labels placed so far (`placedClear`). The scenes are the same in 360 frames at three widths. The p95 is now
      6.4 ms at 1440 and 6.0 ms at 1280, under the layout before this round.
  - e2e `S16-w4r2-r3`, after that and delta 103's reading (steps `strength` and `instruments/suryantara`; load
    3.7–5.6): 1583 checks, 2 failures.
    - The failures: one scrub frame's p95 at 1280, 8.3 ms at load 4.65, and the state-coverage line that counts it.
      The budget is unchanged.
    - The other eleven scrub readings passed: 7.0 to 7.7 ms at 1440 and 7.5 to 7.9 ms at 1280. View switch p95 was
      18.2 to 36.2 ms against 150, key 5 included; first paint 15.9 to 18.7 ms against 50; nodes 142 to 157.
    - Delta 103 holds at 1440 and 1280. The rows overflow by 146 px in a 6 px gutter and scroll 146.5 px. The head
      row stays at the top of the box. Under the bar the box hides 6 px sideways, is never scrolled sideways, and
      holds every cell 2 px inside. `From Sun` sits 0.00 px off the Ceṣṭā column throughout.
    - Deltas 88, 91, 98 and 100 hold as in r1; Copy as text was announced 23 times of 23.

- **The close-out wave (§9 deltas 104 and 105; delta 88's steps; SCOPE C105):**
  - Unit (`test/ui/instruments/suryantara.test.ts`, 67 tests): delta 104, the two kālāṃśa fallback titles (Tromsø at
    birth and over 2025-03-04), the mean node's hidden R, the limit and the four Ceṣṭā titles carry no `§`; delta 105,
    under kālāṃśa the engine lists all six dialled grahas' combustion over the reference birth day, Guru and Śani stand
    more than 100° from the Sun at 00:00 and 23:59:59 local, and under longitude neither is listed.
  - e2e `S16-w5-r1` (steps `strength` and `instruments/suryantara`; load 5.1–15.2, six e2e processes): 1604 checks,
    15 failures, every one the Transit scrub frame's p95 (ten readings) or a state-coverage line that counts them.
    - Delta 104: no `§` in any text, title or accessible name of the card and the side panel at the reference birth,
      over the birth day under kālāṃśa, and at Tromsø under kālāṃśa at birth and in Transit. The rule line reads
      `Elongation from the Sun · Sūrya Siddhānta 9.6–9.8, 10.1` at 1440 and 1280 (shots `121`, `126`, `158`, `161`).
    - Delta 105: the State head's title over the birth day ends with the limit under kālāṃśa and has no kālāṃśa words
      under longitude; Guru's open C is titled `Combust (asta): undetermined. The birth time is unknown, and under
      kālāṃśa …`. The drawing and the cells are unchanged (shot `148`).
    - Delta 88: the four steps from now: ← from 1800-02-01 23:59:00 UT refused (the mode line stays at
      1800-02-02 05:52, the live region says only the range message); → from 2399-11-29 23:59:00 UT taken (to
      2399-12-01 05:29 IST); ← from 1800-02-02 00:00:00 UT taken (to 1800-02-01 05:53). The other refused steps hold as
      in wave 4, each heard saying only the range message.
    - Key 5 and the Gati pick: the six landed together in every run (85, 80 and 80 runs of key 5 in Birth day, Birth
      and Transit). View switch p95 21.6 to 45.3 ms (≤ 150); first paint 16.9 to 23.5 ms (≤ 50); nodes 144 to 150.
    - The scrub frame's p95 (reported, not judged; the budget is unchanged): 7.6 to 9.1 ms at 1440 and 8.0 to 9.7 ms at
      1280, at load 6.6 to 12.0. Copy as text was announced 23 times of 23.
- **The close-out wave's fix round (§9 delta 104's source and tests, delta 105's note, delta 88's place):**
  - Unit (`test/ui/instruments/suryantara.test.ts`, 69 tests): delta 104, `ruleSource` reads `Sūrya Siddhānta 9.6–9.8,
    10.1; BPHS 7.28–29 (Santhanam)` at the reference chart's default settings, `Sūrya Siddhānta 9.6–9.8, 10.1` under
    kālāṃśa, and `orbs from the settings` with Saturn at 16°, Guru's direct orb at 11.5° and the retrograde orbs off,
    under either measure (an orb set back to its default reads the default's source again); `ORB_HEAD`, `CESHTA_HEAD`
    and `stateHead` (at a moment and over the birth day, with and without the zone's title and kālāṃśa's limit, under
    Latin and Devanagari letters) in words; none of these, the fallback tags, the hidden R, the limit or the Ceṣṭā
    titles carries `§`.
  - e2e `S16-w6-r1` (steps `strength` and `instruments/suryantara`; load 4.2–10.9, six e2e processes): 1590 checks, 11
    failures, every one the Transit scrub frame's p95 (six readings) or a state-coverage line that counts them.
    - Delta 104: the rule is heard, and drawn whole, `Rule · Elongation from the Sun · Sūrya Siddhānta 9.6–9.8, 10.1;
      BPHS 7.28–29 (Santhanam)` at the reference birth, and `… · Sūrya Siddhānta 9.6–9.8, 10.1` over the birth day
      under kālāṃśa. The Orb and Ceṣṭā heads carry `ORB_HEAD`'s and `CESHTA_HEAD`'s words. No `§` anywhere in the card
      or the side panel, in the four states delta 104 names. By C72's order the longer source moves `geocentric` to the
      rule's title at every width the T-AUDIT reads (1280, 1366, 1440, 1512, 1600 and 1728), and `orb longitude` too at
      1366 and 1280, where the line draws no tag (shots `121`, `126`, `129`, `138`; restated after review 2 of the
      close-out wave, its item 4, which read it in its run `S16-w5-v1-r2`); under kālāṃśa, with the shorter
      source, `orb kālāṃśa` and `geocentric` stay drawn at 1440 (Tromsø, shot `154`). The kit's rule-line checks hold:
      set alike in light and dark at 1x and 2x, the same after a switch away and back, no drawn tag's words in brackets
      (44 such checks, 66 in the close-out wave's run: the line draws fewer tags).
    - Delta 105: the note under the table over the birth day under kālāṃśa reads `Orb in kālāṃśa; From Sun in
      longitude. C: under kālāṃśa the engine does not follow the combustion flag through the birth day, so it is open
      for all six grahas, even one outside its orb all day (a known limit).` (shot `148`); the State head's and Guru's
      open C titles hold as in the close-out wave.
    - Delta 88: the four steps from now hold as in the close-out wave, on Chennai's chart (2399-12-01 05:29 IST taken;
      1800-02-02 05:52 refused; 1800-02-01 05:53 taken).
    - Key 5: the six landed together in 84, 81 and 80 runs of 84, 81 and 80 (Birth day, Birth, Transit). View switch
      p95 18.3 to 46.9 ms (≤ 150); first paint 16.2 to 20.5 ms (≤ 50); nodes 142 to 157. Copy as text was announced 23
      times of 23.
    - The scrub frame's p95 (reported, not judged; the budget is unchanged): 7.4 to 8.2 ms at 1440 (8.2 once over) and
      7.5 to 9.4 ms at 1280 (five over), at load 5.1 to 9.4.
- **The close-out wave's second fix round (§9 delta 104's source under a kālāṃśa fallback, delta 105's note):**
  - Unit (`test/ui/instruments/suryantara.test.ts`, 69 tests): `ruleSource` reads `Sūrya Siddhānta 9.6–9.8, 10.1; BPHS
    7.28–29 (Santhanam)` under kālāṃśa where a graha fell back, at Tromsø's birth (all six) and over Tromsø's
    2025-03-04, time unknown (some at the working moment), `Sūrya Siddhānta 9.6–9.8, 10.1` where none did, and `orbs
    from the settings` off the defaults whatever fell back. The spec-id test is named for what it reads, the strings
    delta 104 lists; the engine's quoted reason is the stated exception.
  - e2e `S16-w7-r1` (steps `strength` and `instruments/suryantara`; load 2.5–4.7, six e2e processes): 1597 checks, 5
    failures, every one the Transit scrub frame's p95 at 1280 (three readings) or a state-coverage line that counts
    them.
    - Delta 104: at Tromsø under kālāṃśa, every graha fallen back, the rule is heard and drawn whole `Rule · Elongation
      from the Sun · Sūrya Siddhānta 9.6–9.8, 10.1; BPHS 7.28–29 (Santhanam)`, with `orb kālāṃśa` drawn and
      `geocentric` and `kālāṃśa fell back` in the rule's title at 1440, at birth and in Transit (shots `156`, `158`);
      the legend reads `kālāṃśa undefined: no asta arc` and the note under the table `Kālāṃśa is undefined here for
      every graha: each orb is in longitude, as From Sun.` The reference birth's line is as in the fix round: no tag
      drawn at 1280 and 1366, `orb longitude` at 1440 to 1728. Over the birth day under kālāṃśa at Chennai (none
      fallen back) the source is `Sūrya Siddhānta 9.6–9.8, 10.1`, drawn whole.
    - Delta 105: the note's `(a known limit)` is set in no-break spaces and reads as before once spaces are
      normalised. At 1280 it stands whole on the note's last line (shot `150`); at 1440 the note ends on its third
      line, in light and dark (shots `148`, `149`).
    - Key 5 and the Gati pick: the six landed together in every run (85, 80 and 80 runs of key 5 in Birth day, Birth
      and Transit). View switch p95 18.5 to 41.3 ms (≤ 150); first paint 19.2 to 23.0 ms (≤ 50); nodes 142 to 157.
      Delta 88 holds as in the fix round.
    - The scrub frame's p95 (reported, not judged; the budget is unchanged): 7.4 to 7.9 ms at 1440 and 7.7 to 9.1 ms
      at 1280 (three over), at load 3.0 to 4.7.
- **The freeze pass (§9 delta 104's tests, SCOPE C132):**
  - Unit (`test/ui/instruments/suryantara.test.ts`, 69 tests): the spec-id test reads the 28 strings delta 104's
    Tests bullet lists and finds no `§` in any: the two fallback tags' words and titles; the hidden R, the limit, the
    Orb and Ceṣṭā heads; the State head at a moment and over the birth day without and with kālāṃśa's limit, under
    Latin and Devanagari letters; the rule line's source at the defaults under longitude, under kālāṃśa with none
    fallen back, at Tromsø's birth (all six fallen back) and over Tromsø's 2025-03-04, time unknown (some, not all, at
    the working moment), and with Saturn at 16°, Guru's direct orb at 11.5° and the retrograde orbs off, each under
    both measures; the four Ceṣṭā titles. Delta 76's reserved case reads the engine's reason from its warning, as the
    polar case does, so the cell is held to quote the engine whatever words the strength engine's owner gives it (§11
    as it then stood; the words landed in the land pass, below).
  - e2e `S16-w8-freeze-r1` (steps `strength` and `instruments/suryantara`; load 9.5–18.1, six e2e processes): 1585
    checks, 17 failures, every one the Transit scrub frame's p95 (twelve readings) or a state-coverage line that
    counts them.
    - C132: the line keeps its citation whole at every width the T-AUDIT reads, at birth and in Transit, and the tags
      give way first. At the reference birth `orb longitude` is drawn at 1440 to 1728 with `geocentric` in the rule's
      title, and at 1280 and 1366 both tags are in the title (shots `121`, `126`; the accessible name reads `… · in
      force: geocentric ; in force: orb longitude ; checks: …`). In Transit at 1280 the line reads `Rule · Elongation
      from the Sun · Sūrya Siddhānta 9.6–9.8, 10.1; BPHS 7.28–29 (Santhanam)` with `4 checks` (shot `138`). At Tromsø
      under kālāṃśa `orb kālāṃśa` is drawn and `geocentric` and `kālāṃśa fell back` are in the title (shot `156`). No
      rung set `Rule` alone in the run's 66 rule-line checks.
    - Delta 104: no `§` in any text, title or accessible name of the card or the side panel at the reference birth,
      over the birth day under kālāṃśa, at Tromsø under kālāṃśa and in Transit there.
    - Key 5: the six landed together in 84, 81 and 80 runs of 84, 81 and 80 (Birth day, Birth, Transit). View switch
      p95 35.2 to 51.8 ms (≤ 150); first paint 16.9 to 22.8 ms (≤ 50); nodes 142 to 157. Copy as text was announced
      23 times of 23.
    - The scrub frame's p95 (reported, not judged; the budget is unchanged): 8.2 to 9.4 ms at 1440 and 9.8 to 11.9 ms
      at 1280, at load 9.5 to 18.1.
- **The land pass (SCOPE C133–C138's preamble, 2026-12-16):**
  - The strength engine's words landed (`src/engine/shadbala.ts` `reservedProblem`), so §11 no longer waits on them.
    Unit (`test/ui/instruments/suryantara.test.ts`, 69 tests, all pass): delta 76's reserved case now pins the words the
    cell quotes, `Ṣaḍbala is not defined for this birth: the motion-state Ceṣṭā method is reserved and not specified`,
    read from the warning as the polar case reads its cause; the spec-id test reads 30 strings (delta 104's Tests
    bullet), the two added being the empty Ceṣṭā cell's title under each reserved Ceṣṭā setting, and finds no `§` in
    any.
  - e2e `G3-w7-r1` (steps through `instruments/suryantara`, the Strata's step just before it; load 3.2 to 6.3): 18 of
    the Dial's checks fail, all but one the scrub frame's p95 (twelve readings, 9.7 to 12.3 ms) or a state-coverage line
    that counts them. The one is the last step's `back on E2E Strata Chennai 1987`. The Strata's step had clicked back
    to the chart it began on and ended; a chart tab activates in a transition (AppShell's `activate`), so the Dial's
    step read the tab still selected and later read the selection before the click had landed. Each step that ends on
    its first chart (Bhāveśa, Kakṣyā, Strata) now waits for that tab to be selected, and the Dial's last step waits for
    its chart to head the view before it reads the selection.
  - e2e `G3-w7-r2` (steps `instruments/kakshya`, `instruments/strata`, `instruments/suryantara`; load 1.6 to 6.0, five
    or six e2e processes): 5132 checks, 5 failures, every one the scrub frame's p95 at 1280 (three readings) or a
    state-coverage line that counts them. The Dial began on `E2E Chennai 1980` and ends on it (`back on E2E Chennai
    1980`). Delta 104: no spec id in any text, title or accessible name of the card or the side panel at the reference
    birth, over the birth day under kālāṃśa and at Tromsø under kālāṃśa. None of the 192 shots embeds a colour profile
    (IK §16, Deterministic raster).
    - The scrub frame's p95 (reported, not judged; the budget is unchanged): 7.2 to 7.7 ms at 1440 and 7.0 to 8.6 ms
      at 1280 (three over); first paint 16.4 to 23.0 ms (≤ 50).

## 11. Not built here

- The inspector's |e| day range under an unknown time (§9 delta 106, SCOPE C162) is `components/Inspector.tsx`'s
  `useSunDay`, which this package does not own. It still reads the widened `angleRange` until its owner applies the
  request: `const e = el ? dayRange(el, w.start, w.end, dayEnds(chart.unknownTime!.arcs, code)) : null` (`dayRange`
  and `dayEnds` from suryantara/model, the `angleRange` import dropped; `code` is already narrowed to a dialled graha
  there), `absRange` of that for the From Sun row, the hero's line and the dial's name, and the hero's dial drawing
  the same range, so that its opposition test (`day.abs.hi === 180`) reads the range it draws.
  `test/ui/inspector-unknown.test.ts` then expects `absRange(dayRange(el, w.start, w.end,
  dayEnds(unknown.unknownTime!.arcs, code))!)`, and U3 §3.1's "kit/series `angleRange`, then `absRange`" reads
  "suryantara/model `dayRange`, then `absRange`". On the reference birth day the inspector prints Śani's
  `104°26′–105°25′` today and `104°27′–105°24′` after the change; at Chennai on 2012-04-16, Śani's `178°56′–180°00′`
  today and `178°56′–179°59′` after it. The e2e's S16-A6 check compares the inspector with the table's printed
  bounds, so it fails until then.
- A short form of the rule line's source (SCOPE C132): where the line is short of room, the kit's `ruleLadder` moves
  the tags and then the whole source to the rule's title (C72, §9 delta 104). A rung that draws a short source, so
  that the citation stays on the line where the full one does not fit, is a kit change: a 2B item for IK.
- A leader's end at the letters (§9 delta 91): the kit's `auditScene` holds every stroke off every text's em box, so a
  leader stops 1 px outside its label's em box, up to 3.9 px from the ink above a capital or below the baseline. It
  points at the letters (§9 delta 101), so only that gap is left.
  Request to the kit's owner: let a leader name its label's texts (`SceneBuilder.leader`) and enter their boxes up to
  1 px from the ink, in the scene audit and the DOM audit alike; the dial then ends its leaders at the ink by the
  figures delta 91 records.
- The view switch's timed press is key 5 from the Overview into Strength with Gati as the tab's segment (§9 delta 98),
  each run a tab opened afresh by the kit's `freshTab(ctx, name, { section: 'overview', subs: { strength: 'gati' } })`,
  which the app's `__verify.openChart` now takes (IK's `OpenHook`, InstrumentStatus). The Gati pick inside Strength is
  timed besides (§9 delta 89): the step's runs pick Gati after
  the Ṣaḍbala segment has unmounted the dial; the kit holds the prefetcher and empties the cache after each run's
  `cold` (IK.md §13, §16), Transit's runs also move now 1,000 days on, wrapped inside the charts' range (§9 delta 90),
  and the step holds that each asked its transit chart after the press with a series pending at its first paint. The
  kit's `freshTab(ctx, name, { section, sub })` opens a tab afresh on Strength · Gati, which the step checks and uses
  for delta 85's case. The companion, the motion table and almanac, is read in every mode: Birth day's `From Sun`
  (200 ms) and Transit's `Transit chart` (65 ms, §9 delta 80, SCOPE C96) among the named exceptions. A named exception
  that lands before the paint in every run (Budha's SU1 in Birth day) is held by the kit's `hold` until the paint
  (ruling C59), no waiver.
- State coverage (IK.md §16, INSTRUMENTS-PORT §4.12) runs Birth and Transit under all five covered states. The second
  chart is test/fixtures/instrument-states.json `secondChart` (Delhi, 2000-01-01 17:30 IST), saved as `E2E Gati second
  chart` and opened afresh on the Overview. The step gives the kit its T-EQ (the dial's From Sun and State = the motion
  table's in each mode and state, and at a known birth its C and R = the planet table's chips), its companion (the side
  panel) and the inspector's focus (Budha). The kit holds the second chart by `window.__verify.activeChart()`'s instant
  and place (InstrumentStatus's chart hook).
- The Strength Viṃśopaka panel is read against VA2 and, since wave 4, against the birth day's known-time charts at
  nine hours (C7), as the Vargas step reads its own. Its day span is the Vargas view's caution wash (ruling C65), the
  one exception to Strength's ink-only bars (D27), which `test/ui/strength.test.ts` now states: no bar rule uses
  `--caution` but the span's (`i.mb-span`, its Increase Contrast forms included), and the span takes `--caution-wash`
  in a dotted `--caution` outline. Its W16 check reads the Viṃśopaka cells in C7's form (SCOPE C98 gives that test to
  this package).
- INSTRUMENTS-PORT §6.8 now names the T-STATE cases the dial can reach (Transit at 2399-11-20 12:00 UT and C90's
  edge steps, §9 delta 88), lands the six together (delta 72), carries the `Transit chart` exception of 65 ms (delta
  80, SCOPE C96) and restates S16-A4 in its port form (C65, C90). INSTRUMENTS T1-10 still lands each graha with its
  own SU1 call (T-COUNT), keeps the `?at=` sentence S16-A4 replaced, cites `combustion astro-core §7.2 · stations
  transits §3` on the rule line (delta 104), and does not carry deltas 73, 91, 101 and 102 into its label rules 2, 4
  and 5; PORT §6.8's Tradition still says the rule line cites astro-core §7.2, and its S16-A3 still names a `?at=`
  load seven lines above S16-A4's `There is no ?at= deep link` (C65) (requests to the lead). Transit at
  2399-11-20 and 1800-02-15 12:00 UT, near the ephemeris's two ends, are drawn in the refused state and tested (§9
  delta 57), as are its Transit at 1801-10-01 12:00 UT (Maṅgala from the transit chart) and its Birth and Birth day
  charts. The T-STATE chart 2399-04-06 under topocentric positions waits on IR-SU Request 7.
- Under kālāṃśa with an unknown time the engine lists `dignity.combustion.<P>` for every graha without following the
  flag through the day (`combustionFlagKeys`, unknown-time UT-7.2). SCOPE C105 keeps that conservative list as a known
  limit, which §7 and the State column state (§9 delta 105); reading the flag per graha is 2B, with C33. The e2e reads
  the engine's list (`indeterminate`) and asserts that the labels and Guru's State follow it, so it holds as the list
  changes.
