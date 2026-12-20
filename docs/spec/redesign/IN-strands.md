# IN-strands: T1-03 Gocara Strands as built (S14)

Status: written by Wave 2A package S14 (phase 2A-3, `docs/plan/INSTRUMENTS-PORT.md` §6.6) before the code it
describes. It is the display-spec delta of the Gocara Strands for INT to fold into `docs/plan/DESIGN.md` and
`docs/spec/display.md` §9.4 (2B). It builds INSTRUMENTS.md T1-03 as amended by R16, R-K, R-P, R-Q and R-R; where this
file says more, it records a decision the spec left open, and §10 lists every difference from T1-03.

| What | File |
|---|---|
| Data and words: strands, events in the window, checks, the rule line, the spoken list | `src/renderer/src/instruments/strands/model.ts` |
| Pure layout: geometry, the base and state scenes, label placement | `src/renderer/src/instruments/strands/layout.ts` |
| Engine requests (ledger, GO4 series, GO5 contacts), their keys and the prefetch | `src/renderer/src/instruments/strands/requests.ts` |
| The card: InstrumentCard, MeasuredMount, keys, pointer, Layers menu, SHIFT, the bus | `src/renderer/src/instruments/strands/Strands.tsx` |
| The host: the `Traditional · Strands` segment, the instant on the bus, the companion column | `src/renderer/src/views/Transits.tsx` |
| Styles (scoped `.view-transits`) | `src/renderer/src/styles/views/transits.css` |
| Unit tests | `test/ui/instruments/strands.test.ts` |
| e2e | `test/e2e/steps/instruments/strands.mjs`, `strands.motion.mjs`, `test/e2e/steps/transits.mjs` |

## 1. No astrology in the renderer (D24)

Every longitude is the engine's GO4 series (Hermite between its samples, kit/series.ts), and at an event instant the
ledger's own value (R16): a sign crossing at its boundary `30 × sign`, a station at its `lon`. Retrograde spans,
stations and sign crossings come from the shipped `transitLedger`, never from the series (IR-SKY §3.7). Contacts are
GO5's, with its pass numbers. The gutter's house count is GO6 `houseFrom`; BAV, SAV and the prastāra are the chart's
`ashtakavarga`. The renderer orders, clips, counts and words these values.

## 2. Placement (Transit, view 4)

- The view bar's right side holds the segment `Transit view: Traditional · Strands` (the shell's per-tab sub-view, so
  it is kept per tab, R-Q). Traditional, the default, is the shipped Transit view unchanged (T-TRAD); it mounts no
  strands. In Strands the zoom buttons `Window − +` stand before the segment, so the segment keeps its place at the
  bar's right end in both views (review 3: after it, they moved the segment 159 px left on the switch, under the
  pointer).
- The Strands view keeps the control row (Day, the date and time field, Now, Place): its instant is now the tab's view
  instant on the bus (§6). Below it one grid row: the strands card, and a 450 px column holding the companion panel
  `Gocara · Ledger` (R16, both traditional) over the shipped Nakṣatra wheel (natal and transit rings,
  `components/NakshatraWheel.tsx`). The gocara table stands first so that all nine of its rows, the shown strands'
  among them, stand inside the workspace's visible area at 1440 × 900 and 1280 × 800 (T-TRAD); the wheel follows, its
  upper part in view at both sizes. The Ledger list is held to 240 px (it scrolls inside), so switching the companion
  does not push the wheel out of view. The column is as tall as its content; the workspace scrolls under it.
- The companion's choice is the tab's: the strands' `segment` on the tab bus (R-Q, `setView(tab, 'strands', { segment:
  'ledger' })`, none for Gocara), so it is kept across the `Traditional · Strands` switch, another view and another tab,
  and a new tab opens on Gocara (review 3: it was the view's own state and went back to Gocara on the switch).
- The Ledger is a list (`role="list"`) of list items, each holding the row's button; the row nearest the instant is the
  current one (`aria-current="true"` on its button, class `cur`) and is scrolled into the list's view by the least
  distance whenever the instant or the rows change (the list's own scroll alone: the workspace never moves). With no row in the window the list is not drawn and its words
  (`No station or sign crossing of the shown strands in the window.`) stand in its place (review 3: the current row
  stood below the list's fold, named by a class alone, and an empty list held a paragraph). The list is one Tab stop: the
  rows rove (`tabIndex` 0 on the focused row, the current one until a key moves it; `↑`/`↓`, `Home`, `End`, a row of
  the shortcuts sheet's `Gocara Strands` group), and each
  row's name gives the graha's name in words (`<date>, Jupiter enters Siṃha`), its visible graha the charts' short form
  (review 1 of the green-up: 24 Tab stops, each named `Ju`). An entry against the graha's mean direction says so as
  the Traditional events table does (`, moving back`; `, moving forward` for a node; §4). The view bar's `Window − +` names its value in words
  (`Window: 24 months`; the visible `24 mo` is hidden from a screen reader). Its `−` and `+` are the kit's key-cap
  buttons (`ui/CapButton`, `.kcap-btn`, IK.md §11), the idiom of the Day stepper beside them and of the River's caps,
  named `Zoom out` and `Zoom in` (the key in `aria-keyshortcuts` while single-key shortcuts are on); a cap that cannot
  act (`−` at 120 months, `+` at 1 month) is `aria-disabled` and its press says why (`Window 120 months: the longest`,
  `Window 1 month: the shortest`; wave 4: they were `btn small`, a second idiom beside the Day stepper's caps). The keys
  the caps name work where the caps are, not on the plot alone: `−` and `+` (or `=`) on the zoom group, as a
  press of its cap (review 1 of wave 5: a cap named a key that did nothing while the cap had focus); a zoom key at the
  limit says the cap's words, never the unchanged window again.
- The card fills the workspace's visible height below the control row (683 px at 1440 × 900 less the control row);
  never below 449 px, where the plot is 300 px under the body's note line (§7). Its least width (`data-min-w`) is 469 px: the 1280 row (940) less a
  classic 11 px scroll bar, the 10 px gap and the 450 px column.

## 3. Geometry (F4 × F5)

- The body's first line is the note line (18 px, §7); the scene starts 7 px below it. From there: plot `HP`, gap 4,
  Śani lane 16, gap 4, axis 24. `HP = min(552, max(300, floor(body) − 55))`, the body here being the scene's box under
  the note line; a shorter body shortens the plot alone (the prototype's `setGeom`).
- x: F4 over the window `[t₀, t₁)` across the plot (`x₀ = 56`, `W = w − 56`). y: F5, `y = y_ref − k·wrap180(λ − λ_ref)`
  with `k = HP / 390` and `y_ref` the plot's middle. The 15° beyond each seam repeat the opposite edge as ghost
  margins at 35 % opacity, drawn as context: they name no frame and labels never stand in them, except the preview and
  instant dates (§6). A date's chip is centred on its ghost margin and never enters the main band: where the margin is
  lower than the chip (11.5 px against 14.1 at HP 300) the chip runs past the plot's edge, into the 7 px above it or
  the 4 px gap below it. Along x the chip is centred on its line where it can be, and held inside the plot's keyboard
  ring (§6) with its box 3 px in from the ring's centre line, so the ring's 2 px stroke stands 2 px clear of it, as of
  every other text (review 2 of wave 3: clamped at the right edge, the box ended on the ring's centre line and the date
  stood 1.5 px from its stroke).
- Sign bands alternate `--chart-fill` / `--seg-b`; boundaries 1 px `--chart-line`. Under `Background: Kakṣyā` the
  seven 3°45′ divisions inside each sign are `--line-faint` hairlines.
- Gutter, 56 px: per sign part at least 14 px tall, the sign (500 10, left at 0, on the card's text edge with the title
  and the rule line; review 3: at 2 the gutter, the lane key and the scale stood 2 px in from them), the house counted
  from the reference
  sign (GO6, 400 10, right edge 31) and the SAV (400 10, right edge 53), each column 3 px clear of the one before. A
  Devanagari sign abbreviation (`वृश्चि`, `कन्या`) runs wider than the Latin ones those edges are set for: the house
  column then moves right to stand 3 px clear of the widest, and the SAV column 3 px past it, to 54.5 at most (1.5 px
  short of the plot); where even that is too narrow the two gaps shrink alike. Their keys (400 10) stand in the
  gutter's top margin: the reference's key in the charts' short form, the form every graha and sign in the drawing is
  written in (`pointAbbr` for Candra and the Lagna, `signAbbr` for Meṣa: `Mo`, `As`, `Ar`; under Devanagari labels
  `चं`, `ल`, `मे`), right-aligned over the house column, stopping 2 px short of `SAV` where the two would come closer,
  and `SAV` over its column.
- One form of each name in the drawing (review 4): the drawing is a chart, so every graha token in it (strand, staff,
  lane and partner labels, a contact numeral's graha tokens, the gutter's reference key) and every sign in it (the
  gutter) is the charts' short form (`pointAbbr`, `signAbbr`), as the nakṣatra wheel and the gocara table beside it
  write them; the Ledger's graha column is the same. Under Devanagari labels that is `श`, `गु`, `रा`, `के`, `चं`, `ल`
  (`वृश्चि`, `मक` in the gutter), never `शनि` beside `श` in the companion, nor a name beside the gutter's
  abbreviation. Each label's title keeps the graha's name in words. (Review 2 had the key read `चं` while the labels
  read `चन्द्र`; review 3 then wrote the key whole, leaving the drawing's names against the gutter's and the
  companion's short forms.)
- Chord tolerance 0.003 px (R16): a strand is cut where its width class or dash changes (sign entries, stations) and at
  the seams (`lonStrandPath`), and each piece is subdivided until no chord leaves the interpolant by more than 0.003 px.
- The printed scale is the kit's `scaleText`, truncated: `1 px = 0.70°` at `HP = 552` (T1-03 wrote 0.71, a rounding;
  kit/frames.ts truncates so the print never claims more than is drawn). It stands in the rule line and on the axis
  row under the gutter, at the axis's left end (x 0), else at its right end, 2 em (20 px) clear of every axis text on
  its baseline, the month, year and day labels: the scale is no month label, and two texts side by side stand 2 em apart
  (ruling C21's spacing; review 1 of wave 5: at 4 px it stood 6.5 to 9 px from the first month, `1 px = 0.70° Apr`
  one run). Where neither end is so clear it stands at the end that meets no January's label, in place of the month
  labels it meets there; where a January's label stands within 2 em of each end, at the end whose nearest January
  stands farthest from it, that January kept where it stands 4 px clear or more (its year is never left out for the
  scale; the unit tests' one such state is the default window at 1280, January 2028 19.1 px from the scale by the
  tests' wider measure). The window's months are labelled to
  its end (review 2: the scale at the right end hid the last months' labels). A January's year is never left out for
  another text: every January whose label fits inside the axis (its tick more than the label's width from the plot's
  right end) carries its year (the prototype's audit; review 2 of the green-up: `Oct 2026` stood across the 2027 year
  rule and pushed `2027` out, so the rule carried the year before it). The first label the axis keeps names its
  year: a January's is the year itself; any other month is followed by its year (500 10, a word space after the month:
  `Apr 2026`), unless that year's box would come within 4 px of a January's label or stand across a January's tick (the
  January after it then names the year), and a later month label that year's box comes within 4 px of is left out
  (review 3: where the scale stood in place of the first January, or the window began after one, the axis's left end
  named no year).
- Windows of 100 days or less (the 1- and 3-month zooms) carry day-of-month marks between the month ticks, as the
  prototype's: ticks 3 px long and labels (400 10) at the days 6, 11, 16, 21 and 26, else 8, 15 and 22, else 15, the
  densest set whose labels and the month labels stand 8 px apart (a month label and the year after it one span, as
  the prototype reads its month labels alone); a day label with no month label before it on the axis
  names its month (`Mar 8`), and a day label that meets another text is left out (review 2 of the green-up: the
  1-month window had one tick and one label across 541 px).

## 4. Marks

- Staff lines: the natal Candra 1.5 px `--text-2` (under an unknown time its two day edges and the `--caution-wash`
  band between, `unknownTime.arcs.Mo`, the band painted before every rule and its edges after them, so the kakṣyā
  hairlines, the year rules and the sign rules run through it unbroken: review 1 of wave 3, the opaque band painted over
  the rules erased the year boundaries across the Moon's possible degrees, the region read most closely); the Lagna 1 px `--lagna` (known time only); up to 3 pinned natal grahas, dash
  2/2 `--chart-line`. Each is labelled on its line (600 10, the line broken about the label), at the plot's left 4 px in
  from its edge, else slid right along the line in 6 px steps, across the plot's whole width, to the first place clear
  of every strand, mark and label by 2 px; else above or below its line, 3 to 39 px off it, on a 1 px vertical leader
  from the line to 2 px short of the label that meets no other ink (the prototype's fallback); one that finds neither
  is counted (`staffLeft`). (Review 2 of the green-up: the slide stopped 160 px in, so at 1280 neither the natal
  Candra's nor the Lagna's line was labelled while the line ran free 200 px further.) A pinned graha's label names it
  as natal (`natal Ju`: `natal` untagged in the page's English, the graha in the label script), so it never reads as
  the transit strand of the same graha (`Ju`; review 2 of the green-up).
- Staff lines under 2.5 px apart read as one ink (the natal Candra and the Lagna within 1.9°, at 1.2 px/°): one of them
  runs the plot, the reference's where it is among them, else the first; each other is a 1 px end-tick from the plot's
  left edge, 10 px long (18 px where the kakṣyā dots stand, past their columns), ending 2 px short of where the group's
  label may first stand, and the label names them all on one baseline, the drawn line's name last (`As Mo` under
  Candra, `Mo As` under Lagna), its title naming each and saying which line is drawn (the prototype's chained rule;
  review 2 of the green-up: the two lines drawn 1.5 px apart read as one two-tone stripe whose upper edge was the
  Lagna's). The tick is that short whatever the label's x: a label slid along the line or set on a leader leaves it at
  the plot's edge (review 1 of wave 3: under Meṣa `As Mo` stood 230 px in, and a tick run up to it laid the Lagna's
  line 205 px over the Moon's, the stripe again). Each name in the label keeps its own point's colour, as its line or
  end-tick does, whichever line the group draws: the Lagna's `--lagna`, the Moon's and a pin's `--text-2` (review 2 of
  wave 5: the words took the drawn line's colour, so `As` read grey under Candra and `Mo` orange under the Lagna).
- Strands: Sa, Ju, Ra, Ke by default; Ma and Su offered while the window is at most 36 months, Mo, Me and Ve at most 3
  months (an offered strand is off until chosen). Width by the graha's BAV in the sign transited: under 4 1.25 px, 4
  2.25 px, over 4 3.5 px; under an unknown time one width, 1.75 px. Vakra stretches dash 4/3 over the ledger's
  retrograde spans; a vakra stretch cut at a sign entry or a station carries its dash pattern on across the cut (each
  run's dash phase continues the last run's, to the nearest px), so no sliver of a dash stands at the cut as a tick
  across the strand (review 1: Guru's Karka re-entry). Rāhu and Ketu: two 0.75 px hairlines 2 px apart about an unstroked centre path that carries the
  frame (so T-ANG reads the engine's λ), no width class, no stations; their ghosts in the margins are the two hairlines
  too, 1 px either side of the centre's ghost, inside the plot, at rest and in a SHIFT frame (review 1 of wave 5: one
  line, a third form of the node); the first label placed adds `no aṣṭakavarga` (a stretch too short for both holds
  the name alone, and the next label carries the words; so does a slot where the words would take every slot still
  free beside a station's circle or a BAV chip's entry, since a station letter or a chip outranks words that the
  labels' titles also say; review 2 of wave 5: at 1280 Ketu's words took the room of Guru's `R` on the instant line,
  and the letter was left out): `no` untagged in the page's English, the term in the label
  script (`aṣṭakavarga` as `sa-Latn`, under Devanagari labels `अष्टकवर्ग` as `sa-Deva`; review 2 of the green-up: the
  IAST term stood untagged beside Devanagari graha labels).
- Stations: open circles r 2.5, 1 px, with `R` or `D` (600 10; under Devanagari labels `व`, the shipped
  `markerText('retro', 'hi')` of the wheel and the gocara table, and `मा` for mārgī, the direct station) where the letter's nearest mark is its own circle by
  2 px, every staff line counted as another mark (T1-03: never across the staff line from its station); else on a 1 px
  vertical leader 12–40 px long, the letter 8 px clear of every other mark, the leader 0.5 px clear of a staff line's
  ink; else the letter is left to the circle's title and counted (`stationLetters`).
- Sign rules: a station letter, a contact numeral and a BAV chip each take a slot 2 px clear of every sign boundary
  where one is free (the strict pass, the strand labels' rule: every slot of its kinds, beside, in the band, about the
  group or on a leader, is tried so first), and stand on a boundary only where no such slot is (review 2: Guru's `D`
  on the Ge/Ta rule and Śani's `D` centred on the Pi/Ar rule, with free slots off them, read as either sign's and
  broke the rule). The contact numerals are placed before the station letters (review 4: placed after, letters moved
  off the rules took the slots two numerals needed in the 1987-08-24 range at 1280). Over the unit tests' 18 states
  (six charts and windows at 1440, 1280 and the least height) the letters, numerals and chips standing on a rule fell
  from 105 to 16, and those left out from 69 to 67.
- Two texts on one baseline (their baselines within a line of the larger, 10 or 11 px; review 2 of wave 3: within half
  a line, `1` 6 px above `Ke`'s baseline and 7 px left of it still read as `1 Ke`) stand 2 em of the larger
  apart side by side (20 or 22 px), whatever their kinds (ruling C21's spacing between two labels as built): a contact
  numeral, a station letter, a staff or strand label with its words; a slot nearer than that to a text placed before it is not free, and the
  label takes its next slot or is left out and counted. A BAV chip's knock-out box is no such text: its frame parts it
  from what stands beside it (review 1 of wave 3: `1 Ke`, `D Ju`, `गु मा 5` and `श व` stood 6 to 7 px apart and read as
  one word). A slot so taken is not free for the rule clearance above either: over the 15 states the unit tests build
  now (five charts and windows at 1440, 1280 and the least height), the spacing left the letters, numerals and chips on
  a rule at 8 and moved those left out from 57 to 60; Śani's `D` of 2032-02-16 in the second chart's 2032 window at 1280
  stands on the rule above its circle, its one slot off the rules (under the circle) 15.7 px right of Ketu's label with
  the two baselines 4.7 px apart; under the unknown time at 1440, Ketu's pass 1 at the Moon range's upper edge
  (2027-01-05) is counted, its slot over the ring between Guru's `R` and pass `2`, 5.6 and 10.3 px off (review 2 had
  every contact numbered at 1440 there: `R 1 2` read as one run). SCOPE C131 rules both as built (S14-w3-b2fix1 #44
  asked, C21 saying only that the spacing holds between two labels): the spacing goes before the rule clearance, since
  two texts closer than that read as one word, a worse misreading than a letter on a sign rule, and a text stands on a
  rule only where no slot is free; and a BAV chip's framed knock-out box is exempt from the spacing, its frame parting
  it from its neighbours.
- BAV chips (600 10 on a knock-out chip) at each sign entry in the window, within 8 px of it: Sa and Ju always, any other
  graha while selected, only where its entries average 24 px apart or more; one that finds no place is counted
  (`chipsLeft`) and stays in the ledger and the gocara table. The chip gives the BAV of the sign entered, so it stands
  in that sign's band, never across the boundary in the sign left: above the boundary for a direct entry, below it for
  a retrograde re-entry (review 2: Śani's 4 at 2027-10-20 and Guru's 5 at 2028-02-28 stood in the band being left).
  Its title says `<graha> enters <sign> <date>, moving back: BAV <n> in <sign>` for a re-entry, the figure in the
  display's numerals as the chip's own text and the spoken list write it (INSTRUMENTS §1.10; review 2 of wave 3: the
  title wrote `BAV 4` under a chip that read `४`): a sign entry made
  against the graha's mean direction (the ledger's `contrary`, transits §3.4) is worded as the Traditional events table
  words it (`moving back`; `moving forward` for Rāhu and Ketu, whose mean motion is retrograde), in the chip's title,
  the Ledger's row (§2), the spoken list and the `[`/`]` announcement (§6), and an entry in the mean direction carries
  no words (review 1 of wave 3: read from `motion`, every Rāhu and Ketu entry said `(retrograde)` and a direct node
  entry, the rare one, said nothing).
- Strand labels (600 11) at each strand's left end and after every seam crossing, beside the strand and nearer it than
  any other strand by 2 px, each within its own stretch (up to the strand's next seam crossing): a label that finds no
  place there is left out and counted, never set beside the strand's next stretch across the plot. Two grahas' labels
  whose baselines lie within a line (11 px) of each other stand 2 em (20 px) apart side by side (ruling C21's spacing
  between two labels beside each other; review 2 of the green-up: Śani's and Ketu's left-end labels stood 10 px apart
  and read as one run, `no aṣṭakavarga` seeming to cover Śani). A strand's labels are each a button that selects its
  graha, named apart: the first `<graha> strand`, each after a seam `<graha> strand from <date>` (review 2 of the
  green-up: two buttons named `Rāhu strand`). Where another strand runs within 2.5 px (Śani on Ketu's hairlines), a partner label beside
  the joint ink, its title saying the two run as one line; where no slot beside it is free, on a 1 px vertical leader
  from the strand's own line that crosses no third strand. No leader runs behind a label or a chip (S14-A1).
- Contacts (GO5): rings r 3 where a strand meets a staff line, numbered by `pass` (400 10) beside the ring: the
  numeral's ink 2 px from the ring's (`RING_R + 0.5 + 2` from its centre, as the station letters stand from theirs), its
  nearest ink its own ring or its own strand (the strand runs through the ring) by 2 px over any other mark, off every
  staff line. A staff line through none of the group's rings counts as another mark (the 0.75 px half width of the
  widest staff line taken off its distance), so a numeral never stands across a staff line from its rings; the line
  through a ring is the ring's own (review 3: Guru's pass 3 at the lower edge of the 1987-08-24 range stood above the
  upper edge, 5 px from it and 12.5 px from its ring; the staff lines had been a band reject only). Rings closer than 12 px to a ring of the group, their inks under the 5 px two labels keep (one graha's
  Candra and Lagna passes where the two natal points are near; two grahas meeting one natal point within days), are one
  group: they read as one mark, and one numeral beside the group gives its passes (`1`, or `1 2` where one graha's differ), its title naming each contact. Where the
  group holds two grahas whose passes differ, the numeral names each graha's (`Sa 2 Su 1`, graha tokens in the label
  mode). Its own ink is every ring of the group and every strand through one. Under an unknown time a group on an
  edge of the Moon's day range may set its digits inside the range's caution band beside it (up to 9 px along it)
  where their ink (the cap height) clears both edges by 2 px: such a slot is judged by that ink, not by the text's
  box (its ascent and descent are blank for digits), against the staff lines and every mark (its own ring or strand its
  nearest ink, 2 px over any other), no mark entering the box itself; the edges break about the box as about any text
  where the band is too thin to hold the box whole (review 2: the numeral of Guru's pass 3 against the 1987-08-24
  range had no slot off the edges, and Guru's pass 1 against the 1987-08-23 range none clear of Ketu by its box).
  Where no slot beside the group is free, the numeral stands on a 1 px vertical leader from the group's top or bottom
  ring edge, 8 px clear of every other mark, the leader meeting no ink (as a station letter's, 0.5 px clear of a staff
  line's). A group whose numeral finds neither is counted (`contactsLeft`), its passes in its rings' titles and the
  spoken list (the 1987-08-23 range at the 1280 card: Guru's pass 1 and the Ketu–Guru group on its 11.6 px band's upper
  edge, whose only free slots stood across the lower edge; the 1987-08-24 range at the 1280 card: Guru's pass 3 on the
  lower edge, the band 11.0 px under the Moon-range caption (1 px = 1.08°), too thin for the digits' 7.3 px ink and
  2 px each side, Ketu's strand under the ring and the upper edge over it, so it is counted where review 2 had it set
  across the upper edge). A contact's words (its rings' and its numeral's titles, the spoken list, Copy as text and the
  note) say its motion against the graha's mean direction, as the sign entries do: `, retrograde` for a planet's vakra
  pass, nothing for Rāhu or Ketu moving retrograde (their mean motion), `, moving forward` for a node moving direct
  (review 2 of wave 3: every node contact said `, retrograde`, a word that told nothing); under an unknown time whether
  a graha enters or leaves the Moon's day range is read from its motion as it is (§9).
- Kakṣyā dots: for the focused graha (the selected one of the seven, else Śani), a 3 px dot at the plot's left edge in
  every kakṣyā whose prastāra bindu is 1, in two columns: the first, third, fifth and seventh kakṣyā of each sign at
  x₀ + 3, the others at x₀ + 7.5. A kakṣyā is 3.75°, 2.9 px at HP 300, under the 3 px of a dot and the 4 px ink of an
  open one: in one column neighbours fused into bars and figures of eight (review 2 of the green-up, at 1280 and 1440).
  In two, a dot's nearest neighbours stand two kakṣyās above and below in its column and one kakṣyā off in the other
  (4.5 px across), so every two dots keep at least 1 px of clear space between their inks at every plot height. Under an unknown time a cell the engine lists
  (`ashtakavarga.prastara.<P>.<C>.<s>`, ruling C9: P the focus graha, C the kakṣyā's lord, s the sign), or every cell
  while the engine flags the whole record, is a dotted `--caution` open dot instead (S14-A2). A cell the tradition fixes
  for the whole day is drawn as known, a dot where its bindu is 1 and none where it is 0, never open, though its
  contributor is listed (`ashtakavarga.prastara.<C>`, the union of its cells): an open dot says `may hold a point`,
  which a fixed cell cannot (W8; review 1 of the green-up: on 1987-08-24 six of Śani's 24 open dots stood on Candra's
  cells that are 0 all day). Each dot's title names its kakṣyā, its sign and the focus graha's prastāra, and says
  `a point` or `may hold a point` (the Kakṣyā Field's words). The gutter's key row names the focus graha over the sign
  column (its short form at x 0, 400 10, as the other keys; ruling C78: it stays there while it covers no label, ring
  or stroke at any width the kit checks, under either label script and every focus), titled `Kakṣyā dots at the plot's left edge: <graha>'s
  prastāra (the selected graha of the seven, else Saturn)` (English names, one form in one sentence), so a dot column
  that falls back to Śani says so; the spoken list says it in one line (`Kakṣyā dots:
  Saturn's prastāra, <n> points[, <m> may hold a point].`). The dots are drawn under the strands (a strand passing
  there keeps its ink, as the prototype's) and are ink for placement: a staff or strand label starts clear of them. The
  horizontal furniture (sign rules, kakṣyā hairlines, staff lines and the Moon range's edges) breaks about each dot,
  1 px clear of its ink: a dot in a sign's first or last kakṣyā stands 1.875° from the sign rule, 2.25 px at 1.2 px/°,
  under its ink radius and a 1 px gap at every plot height, so the rule gives way to it as to a text (review 1: every
  open dot hung from its sign rule, and one fused with the Moon range's edge).
- Śani lane: Sāṛhe Sātī merged spans with phase ticks and numerals 1/2/3, Aṣṭama, Kaṇṭaka (`ledger.saturn.*.merged`).
  Where two zones' passages overlap (most often Aṣṭama and Kaṇṭaka, as Śani's retrograde return from the 8th into the
  7th from the Moon merges the two; Kaṇṭaka from the Lagna can meet Sāṛhe Sātī), the lane splits in halves over the
  overlap alone: Sāṛhe Sātī takes the upper half, Aṣṭama the lower, and Kaṇṭaka the half the zone it meets leaves; each
  passage stands at the lane's full height outside the overlap, its outline stepping between the two (review 2 of wave
  3: every overlapping zone but Sāṛhe Sātī took the lower half over its whole span, so Aṣṭama and Kaṇṭaka were painted
  one over the other, unnamed). Aṣṭama has its own fill (`--seg-a`), Sāṛhe Sātī `--seg-b`, Kaṇṭaka the chart fill, and
  each passage is named in its widest full-height stretch that holds the name 2 px clear of its ends (`Kaṇṭaka`; Sāṛhe
  Sātī in each phase's own stretch, `Sāṛhe Sātī 2`, else the numeral `2`); a name or a phase numeral with no such
  stretch is left out and counted (`zoneNamesLeft`), named in the card's note (ruling C21: never dropped silently).
  Where Śani is out of the zone inside a passage (between two of its raw intervals, `ledger.saturn.<zone>.raw`, which
  the merged passage bridges at a retrograde exit and return, transits §4.2), that stretch is drawn open: no fill, its
  top and foot dashed 2/2 (`st-ze-away`), the outline running on so the passage still reads as one, and no name or
  phase numeral stands in it (review 1 of wave 5: the reference chart's Kaṇṭaka of 2027-06-02 to 2030-04-17 UT was
  drawn whole though Śani stood in the 9th from 2027-10-20 to 2028-02-23 and from 2029-08-08 to 2029-10-05).
  Sāṛhe Sātī's phases are the ledger's, partitioned by first entry (transits §4.3, [CONVENTION]), and the raw
  intervals stay authoritative: where Śani goes back inside a phase into another phase's house (a raw interval of
  another phase, his retrograde return), that stretch is a return. The phase's numeral does not stand in it. A tick
  marks each end of it that lies inside the passage, the start titled with the phase Śani is back in and the stretch's
  dates (`Sāṛhe Sātī phase 2, peak (1st from the Moon), back from 2027-10-20 to 2028-02-23`), the end with the phase it
  resumes (`Sāṛhe Sātī phase 3, setting (2nd from the Moon), again from 2028-02-23`). The return carries its own
  phase's numeral alone (`2`) where a full-height stretch of it holds it 2 px clear of its ends, titled as its tick;
  one with no such stretch is counted and named in the note, as a phase numeral is. So the lane names, at every
  instant, the phase of the house Śani is in, as the raw intervals and the Traditional Śani timeline do (review 2 of
  wave 5: on the polar chart `Sāṛhe Sātī 3` stood over January and February 2028, when Śani was back in the 1st).
  A clipped search says `search clipped` at its open end. The now pin stands in the lane. The lane's key names what
  each zone is counted from (`ledger.saturn.kantaka.reference`: Kaṇṭaka from the natal Moon, or from the natal Lagna)
  and Sāṛhe Sātī's phases (`phases 1 rising, 2 peak, 3 setting`). A zone's words are a passage's: `Kaṇṭaka passage from
  <date> to <date> (10th from the Moon)`, its houses those of its raw intervals (`ledger.saturn.<zone>.raw`, from the
  Lagna for Kaṇṭaka where the settings count it so); `Sāṛhe Sātī passage from <date> to <date>: rising <date> · peak
  <date> · setting <date>`, each phase by its start, as the Traditional Śani panel writes them (Śani's retrograde
  returns inside a passage are the ledger's); an end cut by the search `<date> or earlier` / `<date> or later`. These
  are the passage's title in the lane, its line in the spoken list and Copy as text. Where Śani stands apart from the
  zone inside the passage, by its raw intervals, the words say so after its houses: out of the zone (`Kaṇṭaka passage
  from 2027-06-03 to 2030-04-17 (10th from the Moon; out of it from 2027-10-20 to 2028-02-23 and from 2029-08-08 to
  2029-10-05)`, the reference chart's on its own clock, IST, as the app prints its dates: Śani enters Meṣa 2027-06-02
  23:58 UT), or, for Sāṛhe Sātī, whose phases the ledger partitions by first entry (transits §4.3, [CONVENTION]), in
  another phase's house: a phase's title `Sāṛhe Sātī phase 3, setting (2nd from the Moon; in the 1st from 2027-10-20 to
  2028-02-23; out of it from 2029-08-08 to 2029-10-05), from …` (the polar chart's, on the Oslo clock, where these
  dates are the UT ones), and the passage's words after
  its phases (`…; out of it from 2022-07-12 to 2023-01-17 and from 2029-08-08 to 2029-10-05; in the 1st from
  2027-10-20 to 2028-02-23`), each place once, in the time order of its first stretch (review 1 of wave 5: a phase's
  title claimed its house over months Śani spent in the house before it). Each phase numeral is titled with
  its phase, `Sāṛhe Sātī phase 2, peak (1st from the Moon), from <date> to <date>` (no house under the degree-window
  basis, which has none), and each phase tick with the phase it starts, `Sāṛhe Sātī phase 3, setting (2nd from the
  Moon), from <date>` (review 2 of wave 3: the ticks had no title and the numerals the passage's, so the phases' dates
  drawn as tick positions were said nowhere in the instrument).
  A zone the window's edge cuts is drawn open on that side (its fill to the edge, no closing stroke) with `‹` or `›`
  (400 10, `--text-3`) 2 px inside the cut end where the span holds it beside its name, saying that the passage goes
  on; its title gives the passage's own dates (review 2: Kaṇṭaka was closed at the window's right edge though it runs
  to 2030, and Aṣṭama at the left).
- Axis: month ticks, month names at the widest step of 1, 2, 3, 6 or 12 months that fits, the year (500) at January
  with a `--line` year rule through the plot (the prototype's: visible on both band fills in both schemes; review 2 of
  the green-up: `--line-faint` stood at 1.07:1 against the bands), painted before the sign rules, so a sign rule runs
  whole across it. Past the ephemeris range the plot is hatched and says `beyond ephemeris`.
- Every furniture line (sign boundaries, kakṣyā hairlines, year rules, staff lines, ghost strands) passes under the
  knock-out chips; strands, rings, circles and leaders never do. A furniture line broken about texts keeps no piece
  shorter than 6 px: a stub between two labels reads as a stray dash (`-Mo-As-`, review 2), not as the line; and no
  piece shorter than 12 px that a break cuts at both ends, or that runs from a break to the plot's edge (review 2 of the
  green-up: an 8 px piece between the kakṣyā dots and `Mo` read as `•–Mo`). The
  instant, now and preview lines (§6) break about every text and every BAV chip's knock-out box, 1 px clear (review 3:
  the instant line ran over a chip's border, the box being 3 px wider than its digits each side), about every circle (a
  station, a contact ring, a kakṣyā dot), 1 px clear of its ink (review 1 of wave 5: the instant at a station drew the
  line through its open circle, `⊖`), and about every
  leader, 2 px clear, so a leader beside the line never reads as its continuation (review 1 of wave 3: a station
  letter's leader 1 px from the instant line merged with it into one stroke). Each clearance is ink to ink: from the
  line's own ink (half its width: 0.75 px for the instant, 0.5 px for now and the preview) to the mark's ink (a
  text's box, a chip's 1 px border, a circle's stroke or fill, a 1 px leader), never from either's centre line
  (review 2 of wave 5: measured from the centre lines, the instant stood half a px from Śani's `D` leader for 16 px
  and from a chip's border for its height, one doubled stroke at 1x). The lines keep no piece
  shorter than 6 px beside a text, as the furniture (review 1 of the green-up: a 1.5 px stub of the preview line above
  its date chip, a 4 px accent dash between `now` and the lane's words). The texts are placed
  before the instant is known (the base scene does not change with the instant, so a scrub frame redraws the state
  alone, T-PERF's 8 ms), so the line gives way to them rather than they to it. Ruling C86 closes the question of wave
  3 (#20: should the labels avoid the instant line?): this rule stands, and labels are never laid again when the
  instant changes.

## 5. Requests (R-R)

In issue order, each through the kit cache (`useEngineRequests`), keyed by tab, settings hash and the fetched window
(clamped to the ephemeris range: first the visible window itself, since the ledger's 150 ms budget is the default
36-month window's; kept while it covers the visible one; a pan out of that first window asks it with one span more on
each side, which holds every pan of up to a span either way; once a pan or zoom leaves that, the visible window and
one more on each side, `fetchFor`). The window the card holds is the tab's, kept across a view switch as the window
is, so a card mounted again asks what it held. Once the first window's three replies have landed, the card has the
kit's prefetcher ask the pan-out window (host B, idle time), so the first pan draws from the cache (review 2 of wave 3:
a 1 px drag left the first window, which the card had asked exactly, and the plot said `strands: computing` for the
some 270 ms of the 108-month requests). The prefetch asks what the card will: the tab's held window where it covers
the visible one, else the visible one, then that window's pan-out where it is a first window.

1. `transitLedger` for the eight grahas other than the Moon, and the Moon too while its strand shows (the Moon's
   crossings, some 13 a month, are asked only when drawn): stations, crossings, Śani zones. Until it lands the plot, gutter, staff lines
   and axis stand and the strands say `ledger: computing`.
2. GO4 `transitSeries`, one request for the shown strands (INSTRUMENTS-PORT §6.6 names it at 350 ms): until both the
   ledger and the series land, a strand is a `PendingSeries` and its label line says `<graha> strand: computing`. A
   strand turned on or off asks again for the new set; the strands already drawn keep the last landed reply meanwhile,
   so only the added strand reads computing. A kept reply stands in only for another request: while the card asks the
   very request the reply answered, it draws what the cache holds, so shown again after the cache was emptied (the kit's
   cold start, another view or tab meanwhile) the series is pending until its reply lands, as a cold switch must (R-R;
   review 2 of the green-up: the kept ledger and strands drew at once after the kit's cold start had emptied the cache,
   so a cold switch never timed them; a hidden card re-renders, so letting the replies go as it hides kept nothing).
3. GO5 `transitContacts` for the shown strands against the staff points (`Mo`, `As` under a known time, the pins).

While a series pends, the spoken list and Copy as text say it, one line each in this order after the opening line
(`ledger: computing.`, `<graha> strand: computing.`, `contacts: computing.`), as the plot's name does: a list that
leaves out the zones, the checks or the contacts unsaid would read as complete (review 1 of the green-up). In the
drawing the ledger's area, the Śani lane, says `ledger: computing` (400 10 `--text-3`, at the lane's left) until it
lands, and while every shown strand pends the plot says `strands: computing` at its middle, as it says `beyond
ephemeris`; each text is the base scene's last, so no other text moves when it goes. Each carries `data-pending` with
its series' name (`ledger`, `strands`), as the kit's held areas do, so its leaving is that series' landing, not
movement (ruling C76; `strands` lands with the first strand).

The module registers, at load, a prefetch of the tab's first requests as the card would issue them (the tab's held
window, else the default one about now, moved to hold the tab's instant; the default strands; no pins), so a switch
from Traditional to Strands usually paints whole from the cache. The kit's prefetch context (`kit/cache.ts`
`PrefetchContext`) carries no engine api, so the Transit view's mount hands the module the bridge, as the Bhāva River
does (a request to IK: `PrefetchContext.api`); until then a tab whose Transit view has not mounted in the session is
not prefetched. The default window starts at the UT midnight of now's day, so a prefetch and a later mount that day
ask for the same keys. No prefetch starts engine host B (ruling C101): the kit's prefetcher sends nothing until host B
has answered a request the user caused. The strands' ledger request says so (`hostB: true`, IK.md §13: `transitLedger`
is the one `background` channel, IC.md §8), and the Transits view's own ledgers (the Śani panel's lifetime ledger and
the events table's two years), asked outside the kit's cache, mark host B started at their answer
(`ENGINE_CACHE.markHostB()`), so a Transit view opened on Traditional lets the strands' prefetch go too.

## 6. Interaction, keys and motion

- The tab's view instant is the bus's (`useTabBus(tab).instant`): the control row, the wheel's transit ring, the gocara
  table, the strands' instant line and the ledger's highlight all read it. `N` and Now return it to `now`.
- Pointer over the plot: a 1 px `--text-3` preview line with its date (top margin, knock-out chip). A click commits the
  instant. A drag pans the window; horizontal wheel pans. A drag ends with its button: a move with the primary button
  up, `pointercancel` or a lost pointer capture ends it where it stands, so no pan goes on without a press (review 2).
- Keys on the plot (one Tab stop): `←`/`→` one day, `⇧` one month; `[`/`]` previous/next event (station or sign
  crossing of a shown strand); `+` (or `=`) and `−` zoom through 1, 3, 6, 12, 24, 36, 60, 120 months about the
  instant, the keys the shortcuts sheet's `strands.zoom` row names (`+ = -`), as the River's zoom (review 1 of the
  close-out wave: `_` was taken here and named nowhere on the sheet); `↑`/`↓` select
  the next strand's graha; `N` now; `R` cycles the reference (`⇧R` backwards); `Enter`/`Space` select the first
  strand's graha, or clear the selection. A new instant outside the window recentres it with the instant at one third
  (a set by the card, `N` at now included, at once). The window follows a change of the instant only: the same instant
  seen again (the card mounted again by Traditional ⇄ Strands, the view or the tab shown again) leaves the window where
  a pan left it, and so does the clock's next minute while the instant is now and a pan has left now outside the window
  (review 2 of the green-up: each of these threw the pan away and recentred the window on now within a minute).
  The plot's keyboard ring (the kit's `hitOutlined`, `.inst-hit-ring`) is one closed rectangle about the plot, never
  broken, that holds every text of the plot and keeps its centre line 3 px from every other text's box (its 2 px stroke
  2 px clear: the kit's ring check, IN-karaka §12): its top 5 px over the plot, in the 7 px margin above it, past the
  preview's date chip, which runs 2.6 px into that margin at HP 300 (§3); its foot 2 px under the plot, in the 4 px
  gap above the lane, its stroke 0.5 px clear of the lane's top edge (review 2 of wave 3: at 2.5 px the two strokes met
  and read as one thick rule), holding the instant's and now's dates, whose chips run 2.6 px into that gap at HP 300
  (their texts 1.6 px), its line 3.8 px from the lane's words (its stroke 2.8 px clear); its right side 1 px in, so its stroke stands inside the card; its left side on the plot's
  edge, or 3 px past the gutter's widest text where that comes nearer (57.5 under Devanagari labels, the SAV column
  standing at 54.5), and no label of the plot starts left of it by less than 0.5 px (the label slots' least x). (Wave
  3, 1280 × 720 and 1366 × 768: the plot's box drawn whole ran through the chips that run past its edge. Review 1 of
  wave 3: a ring broken about every text within 3 px read as a dashed rule, its left edge cut at each SAV figure, 3 px
  off under Latin labels, and its corner open beside the instant's chip.)
  The keys are the shortcuts sheet's `Gocara Strands` group (`shell/keymap.ts`); the gated ones (`[ ] + − N R`, D29)
  are inert while single-key shortcuts are off. Those gated keys work wherever the card's focus is (its Event caps, the
  title row, the note), as the River's do: the caps name `[` and `]` in `aria-keyshortcuts`, so a focused cap takes
  them (review 1 of wave 5: they worked on the plot alone). A field, a checkbox or a radiogroup keeps its own keys.
- T-PERF times, at 1440 and 1280, the scrub (`→`, 120 presses), a pan (120 horizontal wheel steps of 2 px over the
  plot, inside the window fetched), a zoom (120 presses of `+` and `−` in turn) and a SHIFT (9 `R` presses, each run
  to its end): each the p95 of its frames, the median of 3 runs, against the 8 ms frame budget (INSTRUMENTS §1.11;
  review 2 of wave 3: the scrub alone was timed). The figures are advisory under C55 until the lead's quiet run.
- `↑` at the first shown strand and `↓` at the last keep the selection where it is: a key steps, it never toggles
  (review 2: `↑` on Śani cleared the selection, the click's toggle). A click on a strand label toggles its graha.
- The selected strand is drawn again in the accent over its marks, and each of its labels is underlined (1 px
  `--accent`, 1 px under the label's box: the label's pressed state drawn, so colour is never the only sign of the
  selection; review 1 of the green-up: for Śani and Guru, whose chips always stand, the accent alone marked it). The
  underline moves with its label in a SHIFT frame.
- `[`/`]` step through the stations and sign crossings of the shown strands in the ledger's span. Where the ledger
  holds none past the instant in that direction and its span stops short of the ephemeris range's end, the step goes
  on: the window moves so that it starts a third of its span before the ledger's end (`]`; for `[` it ends a third
  past the ledger's start), which asks for the ledger past it (§5 `fetchFor`), and once that has landed the instant
  moves to the first event past it, the window following it (review 3: at the window's last event `]` was disabled
  though the next station was weeks away). A step whose new ledger holds no such event moves the window alone. A pan, a
  zoom or a new instant before that ledger lands ends the step, so a later ledger never moves the instant on its own
  (review 2 of the green-up). A step goes only to an event inside the span the instant is held to (below), and goes
  on past the ledger only while that span reaches past it. The stepper's `[` and `]` are the kit's key-cap buttons
  (§7), named `Previous station or sign crossing` and `Next station or sign crossing`; one that cannot act (no such
  event that way and no ledger past it, or the ledger still computing) is `aria-disabled` and its press says why (`No
  earlier station or sign crossing of the shown strands`, `No later …`, `Events: ledger: computing`; wave 4: a
  disabled button took no press and said nothing).
- What a key changes is said (the app's polite live region, as the control row's Day stepper says `Transits at
  <date>`; review 3: the focused plot's own name held the instant alone): an instant key or a click `Instant <date>`
  (`Instant now` for `N`), `[`/`]` the event moved to (`Saturn turns retrograde <date>`), `+`/`−` `Window <n> months,
  <start> to <end>` (`Window 1 month, …`; review 1 of wave 5: `Window 1 months`), and at the longest or the shortest
  window the cap's words, `Window 120 months: the longest`, `Window 1 month: the shortest`, `↑`/`↓`/`Enter`/`Space`
  `<graha> strand selected` or `Selection cleared`, `R`/`⇧R` the reference (`Centred on the natal Lagna`; `Centred on
  Meṣa 0 degrees`, a heard angle in words, DESIGN §6, review 1 of wave 5: `Meṣa 0°`; under an unknown time `Centred on
  the natal Moon’s day range`, the plot's name's words). Every announcement writes its figures in the display's
  numerals (INSTRUMENTS §1.10), the reference's degree among them, in the announcement, the drawing's name and the
  Ref option's title alike (`Centred on Meṣa ० degrees` under Devanagari numerals; review 2 of wave 5: `R` and the
  drawing's name kept a Latin `0` beside Devanagari dates). The view bar's `−` and `+` say the window as the keys do, and a Ledger row's click or Enter the instant as a
  click on the plot does (review 1 of the green-up: they changed the window or the instant unsaid). The plot's
  `aria-keyshortcuts` lists every bound chord in the keymap's names
  (`ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight ArrowUp ArrowDown Enter Space`, and with single-key
  shortcuts on `[ ] Plus - N R Shift+R`), and its name words only the keys that work under the setting.
- Reference change Candra ⇄ Lagna ⇄ Meṣa 0° (Candra ⇄ Meṣa under an unknown time): SHIFT `--dur-shift`, the plot
  translating vertically by `k·wrap180(λ_new − λ_old)`; under reduced motion it lands at once. The ghost margins keep
  their rule through it: each frame draws, in the 15° beyond each seam, the strands, sign bands and sign rules a turn
  away as ghosts (35 %), as the rest scene does, and nothing else there; the other moved marks (staff lines, the Moon's
  band, kakṣyā hairlines and dots, stations, rings, chips, leaders, the selected strand's accent) stand in the main band
  alone, as at rest, a circle (a station, a ring, a dot) whole inside it or not at all (review 1 of wave 3: the frames
  dropped the ghosts and drew full-ink copies in the margins, so the plot's ends flickered between the rest scene and
  the tween; the accent and the rings at the band's edge ran into the margins). Its texts move with
  their marks (strand and staff labels, station letters, contact numerals, BAV chips with their digits, the gutter's
  signs and SAV), each copy drawn whole inside the main band or not at all, a chip or leader only with its text; the
  gutter's house column and its key (counted from the reference) and the hover preview wait for the commit (review 3:
  the in-between frames showed empty chips, leaders without letters, a blank gutter and a `now` with no line). The
  instant and now lines stand where they stood with their date chips (a SHIFT moves y alone, and these are x marks),
  drawn unbroken while the texts move past them (review 4: the accent instant line went for the whole tween). The
  year rules stand too, each broken about the texts where they stand in the frame, with no stub under 6 px (review 4:
  a year rule kept the holes of the labels that had moved on and ran through them where they had come to). Its
  frame at p = 1 is the target reference's cold render at the same box, every layer on the motion layer (C24), so the
  commit one frame later changes no pixel. The Ref control shows the reference asked for from the SHIFT's start, the
  card's own state taking it at the commit (review 4: at p = 1 the control still marked the old reference, its thumb's
  shadow over the drawing's top 7 px), and so does the note line: what the target's drawing leaves out (§7, C21), from
  the SHIFT's start (review 1 of wave 5: with the instant pinned at 2032-06-15, the frame at p = 1 drew Meṣa's scene under
  the Lagna's `2 not drawn for want of room`; the cold render reads Meṣa's one item). The spoken list and the drawing's
  name, which say the committed drawing, take the new words at the commit. A second `R` during a SHIFT steps on from the reference the running SHIFT
  is going to, and retargets it from where the plot stands (review 2: two quick `R` presses restarted the SHIFT and
  landed on the Lagna, not Meṣa).
- The drawing's name (T1-03 Accessibility) says each shown strand's entries into the natal Moon's sign, one against the
  graha's mean direction with its words (`Jupiter enters the natal Moon's sign <date>, moving back`, as the Ledger, the
  chip and the spoken list say it; review 1 of wave 5: the name alone left them out), its reference in words (`against
  Meṣa 0 degrees`), and gives each shown strand's retrograde spans that meet the window by the
  ledger's stations, `Saturn retrograde <date> to <date>`: a station's own date wherever the ledger holds it (one
  before or after the visible window included), and where the ledger's span cuts the span (the graha retrograde at the
  span's start, or still at its end) the span's edge with `or earlier` / `or later`, as the Śani lane words a cut
  passage (review 2 of wave 3: the window's edges stood as station dates, `Saturn retrograde 2028-08-23 to 2028-12-13`
  with Śani direct only after the window, `Jupiter retrograde 2025-12-13 to …` with Guru retrograde since November).
- The instant is held to the transit chart's span, [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT (ruling C90; the kit's
  `setInstant` refuses any other, `instantInRange`, IK.md §10): every instant the tab holds has a transit chart. A
  click or a key the card turns into an instant past the span is clamped to it (its first instant, 1800-02-01 00:00
  UT, or its last, 2399-11-30 23:59:59.999 UT), as the shipped view held it to the ephemeris range before C90; a
  Ledger row whose event lies outside the span moves nothing and the app's live region says
  `DATE_RANGE_MESSAGE` (`Dates from 1 February 1800 to 30 November 2399 are supported.`). The Transits view's Day
  stepper and its typed instant refuse an instant outside the span with the same words, as they refused one past
  the ephemeris (`inRange` reads `instantInRange`). A typed instant the view refuses is the field's problem, as the
  Pañcāṅga's date field has it (IN-orrery §5): the field is marked (`bad`: a 2 px `--negative` border, which the 2 px
  focus ring, 1 px outside it, leaves whole; `aria-invalid`), and its problem stands in words beside it (`.tr-at-msg`,
  the field's description: the range's words, or `Write the date and time as YYYY-MM-DD HH:MM.`), so the mark is
  never colour alone and never a title alone; Enter says the problem once and keeps the draft, a blur or Escape puts
  the view's instant back. The words are laid over the rest of the field's own row, so nothing moves and no text is
  cut: their box runs from 8 px past the field's group (its `G` cap where single-key shortcuts are on) to the bar's
  end, 6 px in, and from 4 px over the field's top to 4 px under its foot, one line of words on its middle. It covers
  whole every other item of that row (the divider, `Now`, and where the bar is one row the Place label, field and
  link), none taller than the field. Where the bar has wrapped (a large zoom: the Place row then stands under the
  field, 8 px below it) and the words need a second line, the box grows 4 px lower, to that row's top, never over it.
  (Review 1 of the freeze pass: laid under the field over what follows a one-row bar, the
  box covered the head's date heading from its cap tops down, its lower 12.5 px and descenders showing under the box's
  foot, at 1440 and 1280. A box under the field cannot clear both the heading and the line under it by 4 px, since that
  line's ink starts some 4 px under the heading's; it would have to cover the head whole, and in the Strands view the
  first rows of both cards, which do not line up. S15's request of wave 5: the ring, drawn 1 px inside the field,
  covered all but 1 px of the border, and the problem stood only in the field's title.) The cost (C90; IR-SU §4.1,
  Request 14): the strands are drawn over
  the ephemeris range (`JD_UT_MIN`, `JD_UT_MAX`), some 31 days wider at each end than the span, and the instant cannot
  stand in those days; nor at the instants of a civil day that lie outside the span, on a clock h hours west of UTC
  the last h hours of 2399-11-30, on one h hours east the first h hours of 1800-02-01.
- Per tab (R-Q, `setView(tab, 'strands', …)`): `reference`, `zoom` (months), `window`, `mode` (`kakshya` or none),
  `segment` (the companion, §2).
  The Layers menu's strands and pins are the tab bus's open flags (`setOpen(tab, 'strands.strand.<g>', …)` where the
  strand differs from the default set, `strands.pin.<g>` for a pin), so they are kept across the
  `Traditional · Strands` switch and while the tab is open (review 2: they reset on the switch); the prefetch reads the
  same flags. (IK may give `InstrumentView` a `layers` field instead; until then the open flags hold them.)

## 7. Title row

`Gocara Strands` गोचर, then `Ref Candra · Lagna · Meṣa` in the label script (each option's title the drawing's words
for it, `Centred on the natal Moon’s day range (R)` under an unknown time; INSTRUMENTS §1.10: under Devanagari
labels `चन्द्र · लग्न · मेष`, `lang="sa-Deva"`; the IAST words `lang="sa-Latn"`; review 1 of the green-up found the
IAST words beside a Devanagari drawing at 1440), at 1280 the short keys in the charts' forms (R16: `Mo · As · Ar`,
under Devanagari labels `चं · ल · मे`, as the gutter key), each radio still named by the reference's word (the short
key `aria-hidden`, the word `Candra`, `Lagna`, `Meṣa` in a visually hidden span in its language; review 2 of wave 3:
a screen reader heard `Mo`, `As` and `Ar`, `As` as the English word), one `Layers`
disclosure (strands as checkboxes, staff pins ≤ 3, Background `None · Kakṣyā`, its track as wide as its two options;
each graha by its short name in the label script (`Guru`, as the gocara table and the events table beside write it),
`sa-Latn` or `sa-Deva`, its title its other forms where it has any (the full name with its alias, then the English
name: `Guru (Bṛhaspati) · Jupiter`; review 1 of wave 3: the full name stood in the panel alone and wrapped its row to
two lines), a pin
`natal <graha>` with `natal` untagged, and every figure in the display's numerals, INSTRUMENTS §1.10; review 2 of the
green-up: the panel alone named the grahas in English and wrote Latin digits; the button says `aria-expanded` and
`aria-controls` the panel, a group of checkboxes and a radiogroup, not a menu, so it declares no `aria-haspopup`; a
box that cannot be changed, an offered strand past its window, a pin past three or of a graha that moves 1′ or more
over the birth date, stays in the Tab order, `aria-disabled` and described by its reason, `aria-describedby` a visually
hidden text in the panel, its title the same words, as a key cap that cannot act says why; review 1 of wave 5: a
disabled box gave its reason in its title alone, out of the keyboard's and a screen reader's reach), the
`Event [ ]` stepper (its visible `Event` hidden from a screen reader, the group named `Event`: review 1 of wave 5, it
was heard twice; at 1280 the
brackets alone, the group still named `Event`, so Copy as text and Collapse keep their place in the 469 px card; its
`[` and `]` the kit's key-cap buttons, §6, as the view bar's `−` `+`), Copy as
text and Collapse. `Layers` stays a worded button (`btn small`): it opens a panel and names no key, so it is no key cap. The `Bodies` menu and the `Background` radiogroup of T1-03 are folded into `Layers` (§10).

What the drawing leaves out for want of room (a strand or staff label, a station letter, a contact's pass numeral, a
BAV chip, the Śani lane's `undetermined` words; §4, §9) is never dropped silently (ruling C21): the card's note names
each in words (`Not drawn for want of room: the station letter of Saturn turns retrograde <date>; …`, one item a mark,
a contact group's contacts joined by `and`), and where its line lacks the room the note takes the first of `<n> not
drawn for want of room`, `<n> not drawn` and the compact `+<n>` that fits (the kit's ladder, `kit/leftOut.ts`; ruling
C64: `+<n>` is never dropped, so the note is never invisible), its title the whole words (never cut). The note stands on the
body's first line, the note line (400 11 `--text-2`, 18 px, never cut), as C42 rules for the Year's note: that line
is always there, so the plot never moves when a mark is left out or comes back; under an unknown time it holds the
natal Moon's caption and range first (§9), the note after them (` · `). At a known time it ends with the Unverified
keys (§8, SCOPE C118), each Badge beside its words, set against the line's right end, and the note takes the room before
them. (Review 2 of the green-up: in the title row, beside `Ref`, `Layers` and `Event`, about 61 px stood free
at 1440 and less at 1280, too narrow for `2 not drawn`, so the note was a title alone in both reference states, against
R-S.) The line is reserved at every width and time (ruling C77): whether anything is left out is known only once the
series land, and a line that appeared then would move the plot. Where even `+<n>` does not fit beside the Moon's
caption or the Unverified keys, it takes a second row of the line (not reached at 1280 or 1440 in any label script). The same words close the drawing's name and stand as a line of the
spoken list and Copy as text. A contact's numeral left out keeps its pass in its rings' title too (C19).

## 8. Rule line and checks

`Longitude ↑ · centred on natal Candra · 1 px = 0.70° · BAV width split at 4 · Phaladīpikā 26 (gocara)` with one tag,
the settings in force (a variant's chip): `nodes: <type> · Sāṛhe Sātī: <basis>`, then `· Kaṇṭaka: from Lagna` where
Kaṇṭaka is counted from the Lagna (no words for the default, the Moon). The short statement the fit ladder
keeps where the line is short of room (at a known time the 1280 card alone, beside the 450 px column and the
inspector: the line's room against the statement, the source, the tags and the checks is printed by the e2e, §11) is
`BAV split at 4`: it names the width convention (review 2: the 1280 line read `Rule [Unverified]`). Where the line
folds, the whole rule with its source stands in the line's title and in what a screen reader hears (the kit's
RuleLine; review 3 asked for the reference at 1440, where it did not fit then). To keep it there,
the plain variants stand as one tag at every width, their words joined, short
`settings`, its title naming each Settings item (`Settings in force. Lunar nodes: Mean. Sāṛhe Sātī: By sign.`) and, for
the degree window and Kaṇṭaka from the Lagna, that the choice is unverified; every tag keeps its full words (no `SS:`
or `K:`). One tag at every
width moves as one on the kit's ladder, so a card draws all its settings or none, never the nodes without the Sāṛhe
Sātī basis that governs the lane (review 2 of wave 5: folded at 1280 alone, the ladder drew the nodes alone at 1440 and
1600). The ladder's give-way order is the kit's (C72): the tag shortens to `settings`, then moves to the title as one
piece, before the source does. The ladder is not cumulative (C89): once the source is in the title the tag is tried
again, in its words and then short, beside the long statement and then the short one, so the line draws the tag
without the citation only where the citation cannot stand even alone. At a known time under the default settings the
cards draw (the e2e's T-AUDIT prints each width's line): at 1280 `Rule · BAV split at 4` and the joined words; at 1366
the long statement and `settings`, the citation in the title; at 1440 the long statement and the citation, the tag in
the title; at 1512 the long statement, the citation and `settings`; at 1600 and 1728 all three, the tag in its joined
words. C110 upholds this order (the question was asked in review 2 of wave 5); its widths, 1366 and 1512, were read
while the Unverified Badge still stood on the line, before C118 moved it (C178).

The rule line carries no Unverified Badge (SCOPE C118; IK.md §11). On every rung that draws the source a tag's left
neighbour is the citation, so a Badge there read as `Phaladīpikā 26 (gocara)` unverified (the 1512, 1600 and 1728
cards), and on a rung that moves the source it stood after `BAV width split at 4`, words that are not its own (the 1366
and 1440 cards; run `S14-w5-v1-r1`). Each Unverified Badge (the shared Badge, W6) stands instead beside drawn words of
its own, at the end of the body's note line (§7), as the River's stands beside `double transit` and the Kakṣyā's beside
`nodes count`: an Unverified key, its words then the Badge. The keys, in this order:

- `BAV split at 4` (T1-03's `[convention · unverified]`), at a known time: the strand widths split the BAV at 4 of 8
  bindus, this instrument's convention; no classical source located.
- `Sāṛhe Sātī: degree window`, under that basis, which the engine raises as `UNVERIFIED_RULE`.
- `Kaṇṭaka: from Lagna`, where Kaṇṭaka is counted from the Lagna, which the engine raises as `UNVERIFIED_RULE`.

A zone's key stands where the lane draws the zone from the setting, that is, at a known time: under an unknown time
the degree window moves with the Moon's day arc and the Lagna varies, so the lane calls the zone undetermined (§9),
draws none of it, and no figure shown rests on the setting (as SCOPE C128 has the Kakṣyā's `nodes count`). Each key's
title is the whole account (`A convention, unverified: the strand widths split the BAV at 4 of 8 bindus …`), and the
spoken list and Copy as text say it as a line of its own after the statement. A key is heard as drawn, its words then
`Unverified`. The keys never give way to the note: where the line is short (the 1280 card under both settings), each
zone key draws the zone's name alone (`Sāṛhe Sātī`, `Kaṇṭaka`), its title still the whole account, so the keys and the
note's `+<n>` fit the card's least width (469 px) on one row; the form is chosen by the line's width alone, before the
series land, so it never changes when a mark is left out or comes back. A short key's Badge qualifies the zone as
drawn: the drawn zone's extent rests on the unverified basis, which the key's title and its spoken line name (SCOPE
C136, option (a), as built; S14's question of the freeze pass). No short form that names the basis fits: at 1280 the
room is 409.6 px, the three keys take 385.2 px with the zone names alone (24.4 px spare) and 536.0 px in full words
(run S14-w6-r1, line 568), and ruling 14 still bans `SS:` and `K:`. The keys' width it weighs is theirs as drawn,
the Badge's word with its 0.01 em letter-spacing (controls.css `.badge`; review 1 of the freeze pass: measured without
it, each Badge stood 1.05 px wider than weighed, and no test drew the zone keys on a card). (Wave 5 drew the split's
Badge on the rule line, heard `Unverified: BAV split at 4`, and the two zone Badges there, heard with words the line
never drew; review 1 of wave 5 had found the Badge heard `Unverified` alone.) Under an unknown birth time the strands
keep one width: the statement ends `one strand width (BAV varies with the birth time)` and there is no split key
(review 1 of wave 5: `no BAV` said the record was absent, where the companion's BAV cells say `varies`: the engine
gives a BAV, which changes over the birth date). Its short forms, widest first, at every width (the kit's
`whatShort` as a list, IK.md §11, built in wave 4): the statement without its scale
(`Longitude ↑ · centred on natal Candra range · one strand width (BAV varies with the birth time)`; the scale stands
on the axis row), then `one width: BAV varies`;
the ladder steps down through each before `Rule` alone (review 2 of wave 3: `Rule · one width` said neither what it
measured nor why, and at 1440 left some 465 px of the line empty; until the kit took a list, the 1440 card had the
first form alone and the 1280 card the second). Checks, run before
anything is drawn (fail closed: `Withheld`, the companion unchanged): `Ke = Ra + 180°` (the series at every common
sample; while Rāhu and Ketu are both shown), `Series` per strand (kit `checkSeries`), and `stations = ledger` (every
ledger station of a shown strand in the window lies inside its series' span). The three are on the rule line from the
first paint (ruling C76; the kit's `pendingCheck`, IK.md §11): each is pending, its final label drawn with the neutral
icon and heard `computing`, until the series it reads have landed (`Ke = Ra + 180°` the two node strands', `Series`
and `stations = ledger` every shown strand's and the ledger), so a line fitted while they pend keeps its rung when they
land (wave 3: the checks were none until the ledger landed, and at 1280 the line then refitted and its Badge moved
217 px).

Every figure the rule line writes, its statement and short forms, its checks' labels and titles, the axis's scale and
the note line's keys with their titles, is in the display's numerals, a citation's verse as written (INSTRUMENTS §1.10,
display §4.4, SCOPE C99): under Devanagari numerals `१ px = ०.८४°`, `BAV split at ४`, `Ke = Ra + १८०°`, beside
`Phaladīpikā 26 (gocara)`; the Layers menu's Kakṣyā title writes `३°४५′` (§10 item 25).

## 9. Unknown birth time (R-K)

No Lagna staff, reference, contacts with it, or house column from it (and no house column when the Moon's sign
varies). The Candra is its day range: two staff edges and the band, contacts with both edges (GO5 returns them), the
caption `natal Moon varies within the birth date` with the range in the card's note and the spoken list, never a noon
degree (`noNoonValues`). The caption and the range are visible text on the note line at the top of the card's body
(`natal Moon varies within the birth date: Cn 16°28′ to Cn 28°23′`, 400 11 `--text-2`, never cut; §7), at every width
(R-S: never only in a title). The body line
writes the range in the label script (`sa-Deva` under Devanagari labels); the titles, the spoken list and Copy as text are
English sentences, so they write it, the contacts' edges and every sign they name in Latin forms (`Cn 16°28′`; a sign
in English, or in IAST under Devanagari labels, as the gocara table's titles: `Jupiter enters Siṃha`), never a
Devanagari run inside an English sentence (review 1 of the green-up). The spoken list and Copy as text (one text, the
kit's) say degrees in words, never `°′″` (DESIGN §6; IK's request of wave 3): the range is the kit's `lonSpoken`
(`natal Moon varies within the birth date: from Cancer 16 degrees 28 minutes to Cancer 28 degrees 23 minutes over the
birth day.`, `Karka` in IAST and under Devanagari labels), a contact's edge is said alike (`Jupiter enters the natal
Moon’s day range at Cancer 16 degrees 28 minutes <date>, pass 1`), and every other angle the list prints is said in
words (the kit's `spokenAngles`: the scale `1 px = 0.70 degrees`, `Meṣa 0 degrees`); a title keeps the printed
form. What the drawing leaves out (C21) is listed twice: the note line shows its items in the titles' printed words,
and the drawing's name and the spoken list say them, so a left-out pass numeral of a contact at the range's edge says
that edge in words there (`the pass numeral of Jupiter leaves the natal Moon’s day range at Karka 28 degrees 23
minutes <date>, pass 1`; wave 4's e2e found `Cn 28°23′` in both). Each strand's line in the spoken list starts where
the strand stands at the window's start and that sign's BAV, the width the drawing gives it (the reference chart's
default window under the default IAST labels: `Saturn: in Mīna at the window’s start (BAV 4); …`, `in Pisces` under
English labels; `from <date>` where the ledger starts after the window; a node with no BAV words; under an
unknown time `(BAV varies with the birth time)`; review 1 of wave 5: the list named the entries alone, so the first
stretch's sign and width were said nowhere). The
`Mo range` staff label names the two edge lines: it tries the upper edge, then the lower, across the plot's whole
width; one that finds no place is counted (`staffLeft`). Under Devanagari labels it is two texts, the graha's name in
`sa-Deva` and `range` untagged in the page's English (review 3: one `sa-Deva` text had `range` read as Sanskrit). Under Candra the rule line says `centred on natal Candra
range`. GO5's contacts with an edge are worded by the edge (`Jupiter enters the natal Moon's day range at Cn 16°28′
<date>, pass 1`; `… leaves the natal Moon's day range at Cn 28°23′ …`: entering at the lower edge moving direct or at
the upper moving retrograde), never as a meeting with the Moon on a date. A natal graha that moves 1′ or more over the
day cannot be pinned. One strand width, no BAV chips, no gutter SAV. Kakṣyā dots per §4 (S14-A2).

Śani's zones turn on the natal Moon's sign (Sāṛhe Sātī by sign, Aṣṭama, Kaṇṭaka from the Moon), on its degree (Sāṛhe
Sātī by degree window) or on the Lagna (Kaṇṭaka from the Lagna). A zone is undetermined, and none of its spans is
drawn or spoken, where the engine says its reference varies over the birth date: `bodies.Mo.sign` in
`chart.indeterminate` (the Moon changes sign within the date) for the Moon-counted zones; the Moon's day arc
(`unknownTime.arcs.Mo`, always some 12°) under the degree-window basis; `lagna` in `chart.indeterminate` for Kaṇṭaka
from the Lagna. The lane then says `<zones> undetermined` in the shared Varies mark (W16: `--text-3` words with the
dotted rule 3 px under their baseline, under the names and the word both), in the widest stretch of the lane the drawn
zones leave free, its title giving the reason; the zones' names are the lane's own label words (`L.zone`, in the label
script and its `lang`: `साढ़े साती, अष्टम, कण्टक undetermined` under Devanagari labels; review 2 found them in IAST),
each name its own text in its own language (Sāṛhe Sātī a Hindi phrase, `hi-Latn` or `hi`; Aṣṭama and Kaṇṭaka
Sanskrit, `sa-Latn` or `sa-Deva`; review 1 of wave 3: one text took the card's Sanskrit tag for all three),
and where the stretch is short `undetermined` stands alone. The spoken list says `<zone>: undetermined (<reason>).`
The Traditional view's Śani panel follows the same rule (its timeline row and its table row say `undetermined` in the
varies mark; Ḍhaiyā with the Moon-counted zones). The table row gives the reason in visible words after it
(`undetermined (the natal Moon’s sign changes within the birth date)`), the timeline row in its title (review 2: the
reason stood in a title alone, out of the keyboard's and a screen reader's reach).

Certainty within an open zone (review 2, the target; an engine request). `undetermined` over the whole window says
less than the tradition settles: the zone's spans under each Moon sign the date holds can agree. For 1987-08-24 (the
Moon in Karka before 03:14:27 IST, in Siṃha after; the engine's `unknownTime.moonSigns`; every date here on the
chart's own clock, IST, as the app prints it) there is no Sāṛhe Sātī in 2025-12 … 2028-12 under either sign; Śani
stands in Sāṛhe Sātī's houses under both signs (in Karka or Siṃha) 2004-09-06 … 2005-01-13, 2005-05-26 … 2009-09-10,
2034-07-13 … 2038-10-22 and 2039-04-05 … 2039-07-13, by the raw intervals of both; from 2025-03-29 Aṣṭama's passage
runs to 2028-02-23 only if the Moon is in Siṃha (under Karka Aṣṭama ends that day), and Kaṇṭaka runs from 2027-06-03
(2027-06-02 23:58 UT) only if it is in Karka (the unit test reads these spans from known-time charts at 02:00 and
12:00 IST on the date; review 1 of wave 5: this paragraph said 03:13 and Aṣṭama to 2027-06-02, and mixed `born after`
with `born from`; review 2 of wave 5: it gave Kaṇṭaka's start in UT beside an IST birth time, and Sāṛhe Sātī's common
stretches as 2005-05-27 … 2009-09-10 and 2034-07-13 … 2038-10-23, which no reading of the raw intervals gives). The
rule, once the ledger carries it:

- Moon-counted zones where `bodies.Mo.sign` varies: each zone's spans under each sign of `unknownTime.moonSigns`. A
  stretch inside the zone under every sign is certain and drawn plain, as at a known time; a stretch inside it under
  some signs only is possible, drawn in the Varies mark with its condition (`Aṣṭama if the Moon is in Siṃha (born after
  03:14:27)`), the title and the spoken list saying the same; a stretch outside it under every sign holds no zone and
  draws nothing.
- Sāṛhe Sātī by degree window where the Moon has a day arc `[lo, hi]` (hi − lo under 90°): a phase is certain while Śani
  stands in `[hi − 45°, lo + 45°]` (inside the window of every Moon degree of the day) and possible over the rest of
  `[lo − 45°, hi + 45°]`.
- Kaṇṭaka from the Lagna where `lagna` varies: the same per Lagna sign, from `unknownTime` once the engine gives the
  Lagna's signs over the date.

The renderer may not compute a zone (D24), and `saturn` gives one set of spans, counted from the working moment's Moon
(R-K forbids drawing those). The ledger also gives each Moon sign's zones (`saturnByMoonSign`, transits §4.6; the
close-out wave), and the strands read it as follows (`zonesOpen`, `bySignLines`):

- A Moon-counted zone that no Moon sign of the date gives in the window (no entry of `saturnByMoonSign`, and not
  `saturn`, has a passage that meets the window) holds under no birth time. It is not undetermined: nothing is drawn
  or said for it, as at a known time with no passage. On 1987-08-24 in the default window of 2025-12 … 2028-12 the
  lane reads `Aṣṭama, Kaṇṭaka undetermined` (review 2 of wave 5: it called Sāṛhe Sātī undetermined there, and no
  Moon sign of the date gives it).
- A zone that some Moon sign gives stays `undetermined` in the lane. Its title and the spoken list follow the reason
  with each sign's passages in the window, in `moonSigns` order, each after its condition, worded as the gocara rows
  word a Moon sign: `If the natal Moon is in Karka (born before 03:14:27): no Aṣṭama in the window.`, `If the natal
  Moon is in Siṃha (born after 03:14:27): Aṣṭama passage from 2025-03-29 to 2028-02-23 (8th from the Moon; out of it
  from 2027-06-03 to 2027-10-20).` A passage is worded as at a known time (§4), from that sign's raw intervals. In the
  spoken list each condition is its own line.
- Drawing the certain stretches plain and the possible ones in the Varies mark (the rule above) is 2B. So is the
  same per-sign reading in the Traditional Śani panel, which reads `saturnByMoonSign` for the first rule over its own
  window (80 years) and otherwise keeps `undetermined` with its reason (R-U).
- The degree-window Sāṛhe Sātī and Kaṇṭaka from the Lagna have no per-sign entry (transits §4.6). They stay
  `undetermined` as above, the title naming the reason.

The Traditional gocara table and the Strands companion's `Gocara` read the transit against each Moon sign the date
holds where the Moon's sign varies (W14, W16; R-K: no noon Moon sign): the shared `gochara` once per sign
(`model/gochara.ts` `gocharaAlts`). A row whose verdict is the same under every sign is written plain, as at a known
time; a row whose verdict differs says `varies` in the Varies mark, its title and its accessible words naming each
sign's verdict and when it holds (`favourable with the Moon in Karka (born before 03:14:27), house 4 from the Moon;
not favourable with the Moon in Siṃha (born after 03:14:27), house 3 from the Moon`). Each change is named on the
chart's own birth clock (`chartZone(chart.input, chart.time)`: the zone's clock, the birthplace's LMT or the fixed
offset), the clock the birth time is entered on and the unknown-time birth date is defined on (unknown-time UT-2). The
Daśā candidates name a birth time on it too (`model/dashaCandidates.ts`), and so does the Inspector's list of Moon
signs. Under `display.format.timeZone` `system` too every Moon-sign change is named on the birth clock (SCOPE C130: a
change during the birth day answers "if born before …", and the birth time is entered on the birth clock): the lane,
the gocara rows and the Daśā candidates stand as built, and the Inspector's owner moves its Moon-sign Alternatives from
the display zone to `chartZone` (Inspector.tsx `NoFocus`; the close-out wave had them on `displayZone`, so the two named
one change at different times). It is never the place's IANA zone read alone, which differs in an LMT era under the
default `lmtPolicy`, under `timeMode` `lmt` and at a fixed offset (review 1 of the close-out wave: on Chennai
1850-03-01, time unknown, the change at 20:48:14 LMT UTC+05:21:07 was named `21:20:35`, the Asia/Kolkata reading; on
1987-08-24 under `lmt` the change is 03:05:34, at `+05:00` 02:44:27, and 03:14:27 in zone mode). The lane's conditions
(above; `moonSignWords`, the card's `Words.moonSign`) and the gocara rows read this one clock (`birthClock`). Each
change is named by its second as the app writes every instant (the JD read as UTC,
seconds truncated; display §9.6.0), the sign before it `born before <t>` and the sign after it `born after <t>` (a sign
between two changes `born after <t₁> and before <t₂>`), so the change's own second is named by both and claimed by
neither (review 1 of wave 5: `born from 03:14` put the 26 s before the change under the later sign). The Moon-house cell gives
each sign's house (`4 or 3`) in the Varies mark. The panel carries no panel-wide Varies tag (review 2: one tag
covered every row, the rows themselves from the noon Moon sign). BAV, SAV and kakṣyā cells carry the Varies mark
where `avMarks` says the record varies, each by its own key: the kakṣyā cell, one prastāra cell, by
`ashtakavarga.prastara.<P>.<C>.<s>` (ruling C9; P the row's graha, C the kakṣyā's lord, s its sign), never by the lord's
contributor key (on AV6-CHN16 the Sun in Dhanu in the Moon's kakṣyā, `prastara.Su.Mo.8`, a point all day, stands
plain while `prastara.Mo` is listed; review 1 of wave 5: no test read the mark), each with the words a screen reader hears after its value (`, varies with
birth time`, or `, may change with the birth time` where the engine judges the record as a whole, the words its title
says; review 2 of the green-up: a screen reader heard the bare number), and the kakṣyā cell's title names its lord in
English (`Kakṣyā 7 of 8 (22°30′–26°15′ of the sign), lord Moon: gave no point`), a title being an English sentence.
The Strands companion keeps its Moon-house and BAV columns under an unknown
time as the Traditional table writes them: the Moon column as wide as its widest `12 or 11` (`--moon-w`, measured at
400 12 px), R/C at the 34 px its two tags need (review 3: the companion dropped both columns and left some 165 px
blank). The Traditional view's SAV strip under the table carries the shared Varies mark on each sign's SAV the engine
lists (`ashtakavarga.sav.<s>`, or every sign where it flags the whole record), its title saying so; the total, 337 at
every birth time, stands plain (review 3: with the panel tag gone the strip's noon sums stood unmarked).

The Nakṣatra wheel beside draws each natal graha that moves over the birth date as its day range (`unknownTime.arcs`),
a 2 px `--caution` arc just inside the nakṣatra ring titled `Natal <graha>: its range over the birth date`. Such a
graha has no natal tick (the arc is its mark): its label is placed about the arc's middle and its leader, where it has
one, runs from the arc's middle to the label. The natal ring draws no Lagna under an unknown time (no Lagna radial, no
`As` label), and the caption keys no Lagna; the `Lagna at the left` orientation stands the wheel Meṣa at the top
instead (the Lagna that would turn it varies over the date; the wheel's title says so). A natal label's name gives the signs of its day arc where the sign changes
over the date (`Moon in Cancer to Leo over the birth date`).

## 10. Differences from T1-03 (deltas)

1. The printed scale truncates (`0.70°`, not `0.71°`) and follows the plot height.
2. The plot is shorter than 552 px where the body is (the control row stays above the card in the Strands view).
3. `Bodies` and `Background` are one `Layers` menu; the stepper reads `Event [ ]` (stations and sign crossings both).
4. The node strands carry their frame on an unstroked centre path between the hairlines.
5. A chip, station letter or label that finds no place is left out and counted, never forced over a mark.
6. The column holds the gocara table over the wheel (T1-03 names the wheel first): the table's rows stand in view at
   both sizes (T-TRAD).
7. The convention and Unverified tags are one Unverified Badge; Kaṇṭaka from the Lagna and the degree-window Sāṛhe Sātī
   are Unverified Badges; the short statement is `BAV split at 4` (review 2; it was `width = BAV`).
8. Under Devanagari labels the station letters are `व` and `मा`.
9. Under an unknown time the Moon's range is a line of the card's body (not the title row), the contacts with its edges
   are worded by the edge, Śani's zones whose reference varies are `undetermined`, and the companion wheel draws no
   natal tick for a graha with a day arc and no Lagna (INSTRUMENTS §1.1 item 8; T1-05).
10. Contact rings closer than 12 px are one group with one numeral (two grahas' rings included, their differing passes
    named by graha); a numeral with no slot beside its group stands on a vertical leader, as a station letter does.
11. Review 2: a BAV chip stands in the band of the sign it gives (a retrograde re-entry's below the boundary); the
    short statement names the split (item 7) and the 1280 card folds the plain variants into one
    `settings` tag; the gutter key and the 1280 Ref keys are the labels' own forms; the lane's undetermined zones are
    named in the label words; the Layers are kept on the tab bus; a second `R` chains the SHIFT; the instant is
    clamped to the ephemeris range; a Ledger row is a button inside a `listitem`; the axis labels its months to the
    end; furniture keeps no stub under 6 px; a node's first stretch too short for `no aṣṭakavarga` keeps its name;
    under an unknown time a numeral may stand inside the Moon range's band; the gocara rows follow each Moon sign.
12. The kakṣyā dots stand just inside the plot's left edge (x₀ + 3), not in the gutter T1-03 names: the gutter's
    56 px hold the sign, house and SAV columns (§3) with no free column, so the dots are drawn at the plot's edge and
    count as ink for placement (a staff or strand label starts clear of them).
13. A node's `no aṣṭakavarga` is label words (400 10) after its first strand label, not a chip: a node has no sign
    entry BAV (no aṣṭakavarga), so it has no chip to say it in; the words stand once per strand, and in its labels'
    titles.
14. Review 3: the zoom stands before the view segment (§2); the gutter, lane key and scale start at x 0 (§3); the
    axis's first label names its year (§3); a staff line not through its own mark counts as another mark for the
    station letters' and contact numerals' association, and their leaders keep 0.5 px off a staff line's ink (§4); the
    instant line breaks about the BAV chips (§4); a SHIFT frame moves the texts with their marks (§6); the 1440 card
    folds the rule line too (§8); the Moon range's label is two texts under Devanagari labels, and the companion keeps
    its Moon-house and BAV columns, the SAV strip its Varies marks, under an unknown time (§9); the Ledger's sign names
    carry their own language (`sa-Deva`, `sa-Latn`, none for an English name; it tagged `Capricorn` `sa-Latn`).
15. Review 4: every graha and sign in the drawing, the gutter key, the 1280 Ref keys and the Ledger's graha column are
    the charts' short forms (§3); station letters, contact numerals and BAV chips take the strict pass first (§4); a
    zone the window cuts is drawn open with `‹`/`›` (§4); what the drawing leaves out is named in the card's note, the
    drawing's name, the spoken list and Copy as text (§7, ruling C21); the instant and now lines stand through the SHIFT,
    whose frame at p = 1 is the target's cold render, the Ref control marking the target from its start (§6, C24); the
    keys say what they change and `↑`/`↓` never toggle; `[`/`]` step past the ledger's span; a drag ends with its
    button; the companion is the tab's `segment`; the Ledger's current row is `aria-current` and in its list's view;
    `Layers` declares `aria-controls`, no `aria-haspopup` (§2, §6, §7); the Traditional Śani table gives the
    undetermined reason in words (§9).
16. Review 2 of the green-up: the kakṣyā dots stand in two columns (§4); a January's year is never left out, and windows
    of 100 days or less carry day marks (§3); the staff labels search the plot's whole width, then a leader, a pinned
    graha's label says `natal`, and staff lines under 2.5 px apart are one drawn line and end-ticks under one label
    (§4); the year rules are `--line`, under the sign rules (§4); the note naming what is left out stands on the body's
    note line (§7, C42); the window follows a change of the instant only (§6); the Layers follow the label script
    (§7); a node's `no aṣṭakavarga` carries its own language (§4); two grahas' labels side by side stand 2 em apart and
    a strand's label buttons are named apart (§4); the gocara table's BAV, SAV and kakṣyā Varies marks carry words for a
    screen reader, and the kakṣyā cell's title names its lord in English (§9). The note line costs the plot 18 px at a
    known time too: at 1280 × 800 the reference's first passes of Sūrya and Guru over the natal Candra and Lagna (four
    rings within 10 px) are counted and named in the note where the 433 px body numbered them.
17. Wave 3 (rulings C64, C76–C79): `Sāṛhe Sātī` (साढ़े साती; ढ़ is ṛh) in every string, the lane's words, the
    titles and the spoken list taking the Saturn panel's own form (C79; §4, §9); the note's compact rung is `+<n>`,
    never dropped, and the note line is reserved at every width and time (§7; C64, C77); each pending text names its
    series in `data-pending` (§5, C76); the kakṣyā key stays at x 0 over the sign column, held clear of every label,
    ring and stroke (§4, C78); the plot's keyboard ring breaks about the texts near it, the date chips that run past
    its edge at HP 300 among them (§6).
18. Review 1 of wave 3: the Moon's day-range band is painted under the rules (§4); a staff group's end-tick is short
    whatever its label's x (§4); a sign entry against the mean direction is worded by the ledger's `contrary` (§2, §4,
    §6); two texts on one baseline stand 2 em apart whatever their kinds, and the instant line breaks about the leaders
    (§4); the plot's keyboard ring is one closed rectangle about the plot that holds its texts, never broken (§6,
    replacing item 17's break); a SHIFT frame keeps the ghost margins, the selected strand's accent and the circles in
    the main band (§6); the Layers name each graha short, its other forms in the title (§7); the lane's undetermined
    zones are each named in their own language (§9).
19. Review 2 of wave 3: overlapping Śani passages split the lane in halves over the overlap alone, each passage named
    in a full-height stretch or counted and named in the note; Aṣṭama has its own fill; the phases and houses are in
    words and the key names the phases (§4); a contact's motion is worded against the mean direction, so a node's
    contact never says `retrograde` (§4); the vakra words name the ledger's stations, `or earlier` / `or later` at a cut
    (§6); a BAV chip's title gives its figure in the display's numerals, and two texts within a line of each other's
    baseline count as one baseline (§4); the ring's foot is 2 px under the plot and the date chips are held 3 px inside
    the ring (§3, §6); a first window's pan-out window is prefetched, and the window the card holds is the tab's (§5);
    the 1280 Ref radios are named by their words (§7); under an unknown time the 1280 rule line's short form is `one
    width: birth time unknown` (§8); T-PERF times a pan, a zoom and a SHIFT (§6).
20. Wave 4 (rulings C76, C86, C90, C101; the kit's wave-4 pieces): the three checks stand pending on the rule line from
    the first paint (§8, C76); under an unknown time the rule's short forms are a list the ladder steps through (§8);
    the Event `[ ]` and Window `− +` are the kit's key caps, a cap that cannot act saying why (§2, §6, §7); the instant
    is held to the transit chart's span, the Transits view's Day stepper and typed instant with it (§6, C90); the
    ledger request starts host B and the view's own ledgers mark it, so no prefetch starts it (§5, C101); the spoken
    list says its degrees in words (§9); the labels and the instant line stand as §4 has them (C86).
21. Review 1 of wave 5: the axis scale stands 2 em clear of the axis texts (§3); a node's ghosts are its two hairlines,
    the Śani lane draws open the stretches where Śani is out of the zone, a zone's and a phase's words say where he
    stands apart from it, and the instant, now and preview lines break about every circle (§4); the gated keys work
    wherever the card's focus is and the zoom keys on the view bar's caps, a zoom at its limit says the cap's words,
    `Window 1 month`, `Meṣa 0 degrees`, and the drawing's name says a contrary entry into the Moon's sign (§2, §6); a
    Layers box that cannot change is `aria-disabled` and described by its reason, and the Event label is hidden from a
    screen reader (§7); the Unverified Badge's words name the split, and under an unknown time the BAV `varies` (§8);
    the spoken list says each strand's sign and BAV at the window's start, the gocara words name each Moon sign change
    by its second, and the worked example reads the engine's spans (§9). The card lays its base scene as it renders, not
    after its first paint, so its spoken list and Copy as text (one text) never lag the drawing (§7; review 1 of wave 5:
    under Devanagari labels and reduced motion Copy as text held the list of the previous scene for some 650 ms). A
    SHIFT's note line shows the target's words from its start, as the Ref control does (§6); the Transits view's kakṣyā
    cell is marked by its own prastāra key, read by a test (§9).
22. Review 2 of wave 5: each name in a staff group's label keeps its own point's colour, the Lagna's `--lagna` (§4);
    a strand label's words never take the last slot a station letter or a BAV chip has (§4); the instant, now and
    preview lines keep their clearances ink to ink (§4); in the Śani lane a phase's numeral never stands over a
    return, which carries its own phase's numeral and a tick at each end (§4); the plain variants stand as one
    `settings` tag at every width (§8); the reference is said in the display's numerals (§6); the worked example's dates
    are on the chart's clock, IST (§9).
23. The close-out wave: the ledger gives Śani's zones per Moon sign (transits §4.6), so under an unknown time a
    Moon-counted zone that no Moon sign gives in the window is no longer called undetermined, and the title and the
    spoken list of an open one give each sign's passages after its condition (§9), each condition's time on the chart's
    own birth clock, in the lane and in the gocara rows (§9; review 1 of the close-out wave: they read the place's IANA
    zone); `=` is named with the zoom keys, the sheet's `+ = -` (§6).
24. The freeze pass (SCOPE C118, C130, C131): the rule line carries no Unverified Badge, and item 7's three Badges stand
    at the note line's end, each beside drawn words of its own (§7, §8; C118); the settings the engine raises as
    unverified join the one settings tag, its title saying so (§8); a Moon-sign change is named on the birth clock under
    `display.format.timeZone` `system` too (§9, C130); the 2-em spacing before the rule clearance and the BAV chip's
    exemption stand as ruled (§4, C131); the Transits view's refused typed instant is marked with its problem in words
    beside the field, over the rest of its row, its border whole under the ring (§6; S15's request of wave 5; review 1
    of the freeze pass: laid under the field, the words cut the head's date heading).
25. Detail-QA round 3 (r2-10, r2-29): under Devanagari numerals the axis's scale, the rule line's statement and short
    statement, its checks and the note line's `BAV split at 4` key with its title drew Latin figures beside the axis's
    Devanagari years; each now writes the display's numerals, a citation's verse as written (§8). A unit test reads the
    scale and the rule line under both numerals, and the e2e reads every text, title and spoken label of the card at
    1440 and 1280 for a Latin digit outside a citation (§11).

## 11. Acceptance evidence

Each acceptance item names its chart, window and instant, the figures it read and its shots. The shots are e2e
screenshots in the run's directory (never `docs/screenshots`).

- **S14-A1, no leader behind a label, a chip or a pill** (the second chart: its sky over 36 months from 2032-06-08,
  2027-08-02 and 2030-06-01, and over one month from 2031-03-02, where Śani and Ketu run as one line; 1280 and 1440;
  English, IAST and Devanagari labels). The defect it holds, copied from INSTRUMENTS-PORT §6.6 (the evidence under `$EV`
  is not durable): the prototype's own cakra, by its relayout and close packing (`ringPlace`), put a leader behind
  another graha's label in 18 of its 53 English Strands states, Śani's label over Sūrya's leader at 2032-06-08
  (`$EV/inst3/03-gocara-strands/rev-craft-read-r3/shots-ck/ck-c2-2032-1280-ck.png`, `shots-ck2/`). The port does not
  carry that cakra (§9.2 of the plan, the 03 row): the tests hold the rule on the strands' partner and station leaders
  and on the shipped nakṣatra wheel beside them. The port's e2e (`test/e2e/steps/instruments/strands.mjs`) counts the
  leaders apart (review 1 of the green-up: the count summed them, and over 36 months these instants draw no partner
  leader). The same figures in runs S14-w3-r2, S14-w3-fix1-r1 and S14-w3-fix1-r2 (log lines given as r2 / fix1-r1 and
  fix1-r2): lines 661 / 662, `6 partner leaders and 131 other strand leaders (stations, contacts), 360 wheel leaders
  read; none enters another label, chip or pill`; lines 658 / 659, the month from 2031-03-02 at both widths in each
  script, `1 partner, 0 other strand, 17 wheel leaders; 2 partner labels` each, and the partner labels titled with the
  graha they run with; lines 662 / 663, under Devanagari labels the spoken list and the drawing's titles hold Latin
  forms. The reading's control (review 1 of wave 3; fix1-r1 and fix1-r2 line 644): a scratch drawing of two leaders, one
  drawn across a label and one stopping 3 px short of it, reads `1 found behind its label`; the unit test `S14-A1 no
  leader runs behind …` plants a leader across a strand label (found), one across a chip (found) and one stopping 0.5 px
  short of the label (not found). Shots 97–104 (`97-strands-s14a1-English-1440`, `98-…-English-1280`, `99-…-IAST-1440`,
  `100-…-IAST-1280`, `101-…-hi-1440`, `102-…-hi-1280`, `103-strands-s14a1-partner-hi-1440`,
  `104-…-partner-English-1440`). Śani on Ketu reads as partner labels in the unit test `S14-A1 …` over 2462795.5 + one
  month (the two 1.16° apart by the engine), each title `…; runs with Ke as one line here`. The earlier craft read
  (inst3 `rev-craft-read-r3`, `shots-ck/res.json`, copied here in brief): the companion wheel in the states
  `ck-c2-2032-1280`, `-1440`, `-1728`, `-hi-1280`, `-1280-dark`, `-trad-1280`, `ck-ref-2025-1280` and `-1440` drew 19
  graha labels and 18 ticks each, no error; the transit labels set closest were Su–Mo (−8.03°, 2.89 px) and Su–Sa
  (4.83°, −8.96 px) in the 2032 sky (Devanagari: सू–चं, सू–शु, मं–श), the natal label offsets at most 6.5° (10° in the
  2025 reference) and the transit ones at most 15°; `shots-ck2/res.json`, the 1280 zoom of the 2032 sky in both scripts:
  12 ticks, 6 leaders and 2 pills read on a 418 × 380 view box, no error. The `ck-c2-2032-1280` PNG of that read is
  lost; its figures stand in `res.json` and the e2e shots 100 and 102 show the same state.
- **S14-A2, the unknown-time kakṣyā dots and no noon value** (the unknown-time chart, 1987-08-23, Chennai, the default
  window about now, Background Kakṣyā). The frozen 03 page draws no kakṣyā dots under an unknown time: its `kakNote`
  (`js/03-gocara-strands.js`) says `kakṣyā: bindus undetermined`, a frozen-prototype limit; the port follows T1-05's
  rule instead, per cell (ruling C9): drawn where the cell holds all day, a dotted `--caution` open dot where the engine
  lists the cell (`ashtakavarga.prastara.<P>.<C>.<s>`). The e2e (runs S14-w3-r2, S14-w3-fix1-r1 and S14-w3-fix1-r2, the
  same figures on the same log lines; line 615): `the focus graha's undetermined kakṣyā dots are dotted open dots in
  --caution (12 open, 33 drawn; strokes rgb(110, 100, 0) against rgb(110, 100, 0))`, each dot's computed stroke read
  against a probe coloured `var(--caution)`; the noon scan registered 384 values (line 619) and found none in the
  instrument, its companion, the inspector, the spoken list or Copy as text (line 621); shots
  `88-strands-s14a2-kakshya-1440`, `89-…-1440-dark` (the dots at the plot's left edge, §10.12) and `90-…-1280` (the card
  beside the companion), and `87-strands-s14a2-wheel-1440`, the companion wheel's natal day arcs (line 613). On
  1987-08-24 (line 626), where Candra is a listed contributor but Śani's Candra cells in signs 0, 3, 4, 7, 10 and 11
  give no point all day: `Candra's kakṣyā of Śani's prastāra open in signs 1 2 5 6 8 9, no dot in the six it gives no
  point all day; 48 of 48 dots titled with their state`, the gutter key and the spoken line `Kakṣyā dots: Saturn’s
  prastāra, 30 points, 18 may hold a point.` (shot `92-strands-s14a2-kakshya-24-1440`); and the Traditional gocara
  table's Guru row on 2026-09-20 (line 640), in Candra's kakṣyā of Karka, a cell fixed at 0: `Kakṣyā 7 of 8
  (22°30′–26°15′ of the sign), lord Moon: gave no point`, no Varies mark (the lord in English since review 2 of the
  green-up; `lord Candra` before). The unit test `S14-A2 under an unknown time …` reads the same rule cell by cell for
  each of the seven foci on both dates.
- **The rule line's room (§8)** (the reference chart, the Transit view beside the 450 px column and the inspector; runs
  S14-w3-r2, S14-w3-fix1-r1 and S14-w3-fix1-r2, the same figures on log lines 534 and 541 of each): at 1440 the line has
  597 px, the full statement and its source alone need 468 px and the tags and checks 124 px more; at 1280, 437 px
  against 468 and 124. The line folds at both, and its title holds the whole rule with `Phaladīpikā 26 (gocara)`, then
  the tags the rung moved there (the kit's `; tags: nodes: mean …`).
- **The cold view switch (§5, R-R; SCOPE C59)** (the reference chart, 20 runs per mode at 1440 × 900 and 1280 × 900;
  four runs: S14-w3-r2, log lines 750–761; S14-w3-b2rev1-r1, S14-w3-fix1-r1 and S14-w3-fix1-r2, lines 751–762). Each run
  is a first mount: the chart's tab closed and opened afresh (`freshTab`), the Transit view opened on Traditional and
  left to settle (its gocara table, its Saturn ledger and its events landed, so the lifetime ledger does not queue ahead
  of the strands' requests), then the kit's cold start (the prefetcher paused, the request cache emptied) and the timed
  press, the Traditional ⇄ Strands segment: the segment is the tab's own sub-view in the shell, which the kit's
  `prepare` cannot preset, so it is the only cold way in (an `<Activity>` keeps a view shown once mounted, and the kit
  fails a re-show, C59). The figures vary run to run, so they are quoted as ranges over the four runs, in each mode and
  size. The ledger and the four strands were pending at the paint in 19–20 of 20 runs (19, for the ledger and every
  strand at once, only at 1280 cold in b2rev1-r1); the contacts in 13–20 of 20 (r2 15–18, b2rev1-r1 13–20, fix1-r1 and
  fix1-r2 20 in each). The p95 was 169.6–242.0 ms against 150: r2 169.9 and 177.7 ms cold, 173.4 and 180.5 ms with host
  B busy (1440, 1280); b2rev1-r1 170.0 and 169.6, 181.6 and 176.2; fix1-r1 219.2 and 215.4, 234.0 and 226.7; fix1-r2
  218.6 and 216.1, 242.0 and 232.5. The host's load, read on the first-paint lines just before, was 12.1–14.3,
  23.3–23.5, 10.1 and 9.5–10.3, with about twenty-five agents running; the figure is advisory under C55, and the budget
  is unchanged. Still open, and the kit's to fix (C76, queued with IK; fix1-r1 and fix1-r2 lines 752, 755, 758, 761): as
  the series land, the year rules and the Moon's staff line, broken about their texts, are broken anew; and at 1280 the
  rule line refits when its checks arrive (its Badge moves 217 px, from x 341 to 124). These checks fail with that
  reason until IK's line compare and pending check state land.
- **Review 2 of wave 3** (unit tests in `test/ui/instruments/strands.test.ts`; e2e runs S14-w3-b2fix-r1 and
  S14-w3-b2fix-r2, the same log lines in each). The Śani lane: the reference chart over 36 months from 2021-07-01 holds Aṣṭama (2022-04-29 to 2025-03-29)
  and Kaṇṭaka (2020-01-24 to 2023-01-17) overlapping, Śani's retrograde return from the 8th into the 7th from the Moon;
  the test `the Śani lane’s spans are …` reads, at the three sizes the kit checks over nine charts and windows, that
  each passage's stretches run end to end over its extent, each at the full height alone and in its half over an
  overlap (Sāṛhe Sātī upper, Aṣṭama lower), the outline drawn as lines, and both names placed in that window; a name
  with no full-height stretch is counted and named in the note. The test `Sāṛhe Sātī’s phases in words` reads the
  reference chart's 2032 passage: its numerals titled `Sāṛhe Sātī phase 1, rising (12th from the Moon), …`, `phase 2,
  peak (1st …)`, `phase 3, setting (2nd …)`, its ticks titled with the phase they start, and the spoken line `Sāṛhe Sātī
  passage from … : rising … · peak … · setting …`; Aṣṭama says `(8th from the Moon)`, Kaṇṭaka `(4th|7th|10th from the
  Moon)`, and from the Lagna all four kendras. The vakra words (`the vakra words name …`): over the default window
  Śani's retrograde reads `… to <date> or later` and Guru's `<date> or earlier to …`, every other end a ledger station.
  The node contacts: no Rāhu or Ketu contact says `retrograde` (unit test; e2e lines 561 and 565, `Ketu meets the natal
  Lagna 2027-06-23, pass 1`). The fetched window: a pan of 1 px or of 0.99 span from the first window asks its pan-out
  window, which the prefetch asked second (unit tests); in the e2e (line 669) a drag of 80 px from a fresh tab's first
  window, 6 s after it landed, sent no view request and showed nothing pending in its 8 moves. The ring: its foot 2 px
  under the plot, its stroke 0.5 px from the lane's top edge, its line 3.8 px from the lane's words, and each date chip
  3 px inside it at the ring's right side (unit test). The 1280 Ref radios are named Candra, Lagna and Meṣa while their
  keys read `Mo · As · Ar` (e2e lines 540 and 541); under an unknown time the 1280 rule line reads `Rule · one width:
  birth time unknown` (line 845). T-PERF's new frame times (lines 671–678, advisory under C55), at 1440 and 1280: in
  r2 (load 11.6 and 12.4; 9 SHIFTs a run) a pan frame 7.40 and 6.60 ms, a zoom frame 6.80 and 6.70, a SHIFT frame 6.00
  and 5.70 (360 pan and zoom frames and some 1120 SHIFT frames over the 3 runs at each width); in r1 (load 17.8 and
  20.0; 12 SHIFTs a run) 8.50 and 6.30, 6.70 and 8.60, 6.20 and 5.80. The first paint (lines 755–949), 1440 / 1280:
  186.9 / 71.0 ms in the reference's own pass (r1 186.4 / 69.7), then 94.3 / 93.1 under Devanagari labels and
  111.8 / 115.5 under reduced motion (r1 95.3 / 94.2, 112.6 / 108.3; r1 35.5 / 36.7 under the unknown time and
  44.8 / 37.2 at the polar place), at loads 12.1 to 24.0: the 1440 figure stands near the 1280 one in every pass but the
  reference's first.
- **Wave 4** (unit tests in `test/ui/instruments/strands.test.ts` and `test/ui/transit-instant-span.test.ts`; e2e run
  S14-w4-r3, 757 checks, 14 failures, every one named here). The checks (§8, C76): pending from the first paint in
  their landed labels (unit test `the three checks stand from the first paint …`); the rule line no longer refits when
  they land (wave 3's Badge move of 217 px at 1280 is gone), and the year rules and the Moon staff, re-broken about the
  texts that land, compare by their line. Still failing at both widths, cold and with host B busy (lines 777, 780, 783,
  786): the instant line, broken about the station letters' leaders that land with the series (`line.st-inst`,
  192.52–218.63 at 1440; 168.52–218.63 and 348.22–382.33 at 1280, `no longer inked`), a leader standing 1.7 px beside
  the line in the unit scene of that day; the kit's compare takes only text boxes as what a stroke breaks about (filed with IK). The unknown
  time's rule line (lines 612 and 615): at 1440 the statement without its scale, 467 px in 528 (the wider forms need
  656 and 534), at 1280 `one width: birth time unknown`, 171 px in 182 (shot `87-strands-unknown-rule-1440`). The caps
  (line 666): `+ Zoom in (aria-disabled), [ Previous station or sign crossing, ] Next station or sign crossing, − Zoom
  out`, each named and titled with its action; Zoom in at 1 month, pressed, says `Window 1 month: the shortest` (shot
  `106-strands-1440-light`: the view bar's Window caps beside the Day stepper's, the Event caps in the title row). The
  spoken words (lines 616, 618, 620, 638, 640): `natal Moon varies within the birth date: from Karka 16 degrees 28
  minutes to Karka 28 degrees 23 minutes over the birth day.`, seven range-edge contacts said alike, and a left-out
  pass numeral said `at Karka 28 degrees 23 minutes` while the note line shows the count. The prefetch (lines 675–676):
  landed, at most 7 queued, then a drag of 80 px sent no view request. The typed instant (C90, unit tests): UT
  1800-02-01 00:00 and 2399-11-30 23:59 stand, 1800-01-31 23:59, 2399-12-01 00:00 and 2399-12-31 12:00 are refused with
  `DATE_RANGE_MESSAGE`, alike at +05:30. Pan, zoom and SHIFT frames (lines 678–684): 7.30, 7.10 and 5.50 ms at 1440,
  6.30, 6.10 and 4.80 at 1280. Advisory under C55, budgets unchanged (load 4.0 to 6.4): the first paint 184.7 / 69.7 ms
  in the reference's pass (1440 / 1280), 86.7 / 89.4 under Devanagari labels, 106.9 / 108.3 under reduced motion,
  35.4 / 35.7 and 37.4 / 37.1 in the passes that hold (lines 765–977); the view switch 134.5 / 143.9 ms cold (holds)
  and 157.6 / 151.8 ms with host B busy.
- **Review 1 of wave 5** (unit tests in `test/ui/instruments/strands.test.ts`, the cases named here; e2e runs
  S14-w5-fix1-r2 and S14-w5-fix1-r3, transits and strands, the line numbers r2's, and the motion runs S14-w5-fix1-m1 to
  m3). The Śani lane against the raw intervals (§4): the reference chart's Kaṇṭaka passage, 2027-06-02 to 2030-04-17 UT
  (the 10th from the Moon), holds the raw stretches to 2027-10-20, from 2028-02-23 to 2029-08-08 and from 2029-10-05;
  the lane draws the two gaps with dashed top and foot lines and no fill, and its title reads `(10th from the Moon; out
  of it from 2027-10-20 to 2028-02-23 and from 2029-08-08 to 2029-10-05)`; the polar chart's setting phase reads `(2nd
  from the Moon; in the 1st from 2027-10-20 to 2028-02-23; out of it from 2029-08-08 to 2029-10-05)` (test `a
  passage’s words say where Śani stands apart from it …`; the spoken line on the place's clock, r2 line 795; shot
  `107-strands-card-1440-light` of r1: the dashed stretch from October 2027 to February 2028). The spoken list says where
  each strand starts and its BAV there (r2 line 787: `Saturn: in Mīna at the window’s start (BAV 4); …`), a node
  without one, `BAV varies` under an unknown time (test `the spoken list says where each strand stands …`). T-EQ in each
  covered state (r2 lines 926, 1006, 1086, 1182, 1262): at the instant the strands `Sa 11 w2, Ju 4 w3, Ra 9, Ke 3`
  (`w0` under the unknown time) are the gocara rows' signs and BAV classes (the engine gives Śani's BAV in Mīna 4 and
  Guru's in Siṃha 5 or 6 on all four charts), 10 station circles are the Ledger's 10 station rows to the second, and 14
  sign crossings counted are its 14 sign rows. Copy as text against the page's own write (r2 lines 866 and 946, each
  state): `the showing card's spoken list (8 lines before the copy, 8 after; 1 spoken lists in the page) is the 8 lines
  the page wrote`. The keys on the caps (r2 line 680): `-` on Zoom out says `Window 3 months, …`, `+` on Zoom in
  `Window 1 month, …`, again `Window 1 month: the shortest`, `]` and `[` the event, focus kept on each cap. The title
  row's words (r2 lines 840 and 849): `Ref` and `Event` hidden from the accessibility tree at 1440, none shown at 1280,
  the group named `Event`. The Layers (r2 line 590): Candra, Budha and Śukra off at 24 months, each in the Tab order and
  described by `Offered at a window of 3 months or less`; the Background track 113 px, 2.0 px past its option (line 593;
  r1 read 116 and 5.5 px, the reasons' spans having taken the fieldset's `:last-child`). The window words, the drawing's
  name (`, moving back`; `Meṣa 0 degrees`), the instant line's breaks about circles and the node ghosts' pair are unit
  tests of the `review 1 of wave 5` describe; the axis scale's 2 em and its January fallback, `the axis labels its
  months …`; C90 at the span's ends, `C90 at the span’s ends …` with `dayStep`. The Moon sign words: `born before
  03:14:27` and `born after 03:14:27` on 1987-08-24, and the worked example of §9 by the engine (Siṃha's Aṣṭama
  2025-03-29 to 2028-02-23; Karka's 2022-04-29 to 2025-03-29 and Kaṇṭaka from 2027-06-03 IST, 2027-06-02 23:58 UT; no
  Sāṛhe Sātī under either).
  The Transits view's kakṣyā column (§9): the test `the gocara table’s kakṣyā cell under an unknown time …` renders the
  table on AV6-CHN16 at 2027-01-08 12:00 UT, the Sun at about 23° of Dhanu in the Moon's kakṣyā: its cell
  (`prastara.Su.Mo.8`, a point all day) stands plain while `prastara.Mo` is listed, and each row whose cell key is
  listed carries the mark, its title and `, varies with birth time`; with the cell's key replaced by the lord's
  contributor key the case fails on the Sun's row (run by hand, then restored); r2 line 657, the Traditional table on
  2026-12-01: `1 of 7 kakṣyā cells marked as varying, exactly the cells the engine lists`. Motion: the instant pinned at
  2032-06-15 12:00 (m1 line 239), each strip's last frame is the cold render's DOM and pixels (m1 lines 252 to 291);
  m1 then found the frame at p = 1 under the old reference's note line (`2 not drawn for want of room` over Meṣa's
  scene), and m2 (lines 255 and 267) reads it the cold render's pixels; m2's chained strip ran 16 ms past the
  retargeted SHIFT, and its commit fell before the search for the frame at p = 1 (the step's duration is now the
  SHIFT's rest); m3 holds all 209 checks, each strip's frame at p = 1 found and the cold render's pixels (lines 250 to
  280). Still failing, not the strands' to fix: R-H's `nothing moves` at both widths, cold and busy (r2 lines
  825, 828, 833, 836; `line.st-inst …, 192.52–224.13, 379.83–387.83 no longer inked` at 1440), the breaks the instant
  line takes about the station letters' leaders and circles as they land (the kit excuses text boxes alone; filed with
  IK); and `second chart: the state holds` (r2 line 867), the app's `window.__verify.activeChart` giving no `jdUt` or
  place (IK's hook, failing alike for the other packages). Advisory under C55, budgets unchanged: pan, zoom and SHIFT
  frames 3.60, 3.90 and 3.80 ms at 1440, 3.40, 3.80 and 3.70 at 1280 (lines 694–700); the first paint 181.5 / 69.4 ms
  in the reference's pass (1440 / 1280), 88.9 / 90.0 under Devanagari labels, 109.4 / 108.7 under reduced motion, and
  35.0 / 36.0, 36.6 / 34.6 and 38.7 / 40.8 in the second-chart, unknown-time and polar passes, which hold (load 3.1 to
  5.4); the view switch 151.1 / 150.6 ms cold and 169.0 / 165.2 ms with host B busy (lines 813–835). r3, on the final
  code, read the same 1025 checks with the same 18 failures (R-H's four, the second chart's state hook, and the timed
  figures: first paint 185.7 / 67.3, 93.7 / 96.3 and 110.4 / 110.9 ms, the view switch 153.2 / 157.2 cold and
  167.8 / 171.2 busy, load 4.4 to 8.5).
- **Review 2 of wave 5** (unit tests in the `review 2 of wave 5` describe of `test/ui/instruments/strands.test.ts`, and
  the cases named here; e2e run S14-w4-b2fix2-r1, transits and strands, 1034 checks and 16 failures, every one named
  here; r2 and m1 as named). The staff group's colours (§4): under the Candra and the Lagna reference, on three charts
  at the three sizes, each word of a group's label carries its own point's class (`st-sft-lagna` for `As`,
  `st-sft-moon` for `Mo`, `st-sft-pin` for a pin), and only `.st-sft-lagna` has a fill of its own (`--lagna`); shot
  `107-strands-card-1440-light`: `As` orange beside the grey `Mo`. The instant, now and preview lines ink to ink
  (§4): each line in turn at every chip's, circle's and leader's ink edge and 1, 2, 2.4, 3 and 3.5 px beyond it (more
  than 500 instants on three charts at three sizes), every piece clear of every text's box and every chip's border and
  circle's ink by 1 px and of every leader's ink by 2 px, each line's and mark's half width read from the
  stylesheets; with the line's own half width dropped (run by hand, then restored) the case fails at 1280 on Ketu's
  words. Shots 107 (the instant broken from above Śani's `D` to below its circle) and 98 (the chip `4` beside the
  instant, the line broken over the chip's height). The Śani lane's returns (§4): on the polar chart over 96 months
  from 2022-01-01 the setting phase holds the return 2027-10-20 … 2028-02-23 (phase 2, the 1st from the Moon); at
  the three sizes phase 3's numeral stands clear of it, the return's own `2` stands inside it titled `Sāṛhe Sātī
  phase 2, peak (1st from the Moon), back from … to …`, and the ticks at its ends carry phase 2 and phase 3, the
  second titled `Sāṛhe Sātī phase 3, setting (2nd from the Moon), again from …`; over six charts and windows every
  Sāṛhe Sātī numeral, read every quarter px across its box, stands over raw intervals of its phase alone, and every
  phase tick where a raw interval of its phase begins. With the returns left in the phase numeral's room (by hand,
  then restored) both cases fail: at 1280 phase 3's numeral at x 343.3–403.3 over the return's 338.7–355.6. In the
  e2e the lane is read against the Traditional view's Śani timeline (r2 line 1188, the polar place): `the Śani lane's 3
  Sāṛhe Sātī numerals (“Sāṛhe Sātī 2”, “Sāṛhe Sātī 3”, “2”) stand over the Traditional timeline's raw bars of their own
  phases, and its 3 phase ticks where a bar of their phase begins, to the second (16 bars read)`; shot `114-strands-polar-1440`: `Sāṛhe Sātī 2`, then phase 3's tick,
  the return's ticks about its `2`, and `Sāṛhe Sātī 3` after it. Guru's `R` at 1280 (§4): over the default window
  about JD 2461389.75 with Śani, Guru, Rāhu and Ketu, the station of JD 2461387.52 keeps its letter at the three
  sizes, Ketu's words still drawn; with the words' check of the last slot left out (by hand, then restored) the letter
  is left out at 1280. The e2e's 1280 note line (r1 line 568) now counts 3 marks left out, the letter no longer among
  them; shot `111-strands-card-1280-light`. The rule line (§8, r1 lines 535, 543 and 742–747; read while the
  Unverified Badge stood on the line, before C118; §8 gives the widths as built now): `settings` at 1440 and
  1600, the joined words `nodes: mean · Sāṛhe Sātī: by sign` at 1280 and 1728, neither drawn at 1366 and 1512 (the
  kit's C72 order, upheld by C110: the tag goes to the title as one piece), the nodes never drawn alone. The numerals (§6): `Centred on Meṣa ० degrees` under
  Devanagari numerals, in `refSaid` and the drawing's name (unit test). The worked example (§9): Sāṛhe Sātī under both
  Moon signs 2004-09-06 … 2005-01-13, 2005-05-26 … 2009-09-10 (its end 00:00:45 IST), 2034-07-13 … 2038-10-22 and
  2039-04-05 … 2039-07-13 IST, read from the raw intervals of the 02:00 and 12:00 charts with their seconds; Kaṇṭaka
  under Karka from 2027-06-03 IST (2027-06-02 23:58 UT); the spoken words on the chart's clock (r1 lines 789 and 797:
  `Saturn: in Mīna at the window’s start (BAV 4); …`, `Kaṇṭaka passage from 2027-06-03 to 2030-04-17 …`). T-STATE
  (r1 lines 633, 860 and 1116): the inspector at the natal Moon's focus (`Graha, 12 rows`) for the noon scans in the
  unknown-time step and the state coverage, which now holds. `]` and `[` (r1 line 574): from the Ledger row Ju sign
  (JD 2461582.49251), `]` steps to JD 2461627.22528, the next row's, and `[` back. Still failing, not the strands' to
  fix: R-H's `nothing moves` at both widths, cold and busy (r1 lines 827, 831, 834, 838; `line.st-inst … 192.27–224.88,
  347.97–388.58 no longer inked` at 1440), the breaks the instant line takes about the circles and leaders that land
  with the series (the kit then excused landed texts alone; C109 had IK excuse landed circles, leaders and chips too,
  and the close-out run below holds it). Advisory under C55, budgets
  unchanged (load 4.9 to 11.2): the first paint 189.2 / 75.1 ms in the reference's pass (1440 / 1280), 94.1 / 90.2
  under Devanagari labels, 110.5 / 109.6 under reduced motion, and 36.5 / 36.7, 34.3 / 35.3 and 39.7 / 41.1 in the
  second-chart, unknown-time and polar passes, which hold; the view switch 173.3 / 158.5 ms cold and 176.8 / 182.6 ms
  with host B busy; pan, zoom and SHIFT frames 3.80, 4.10 and 4.10 ms at 1440, 3.90, 4.20 and 4.00 at 1280 (lines
  696–702). r2, the lane's reading taken from each numeral's laid-out box and drawn words (r1 read its box as rendered
  and its words with its title), held the same 1034 checks with the same 16 failures (first paint 184.5 / 71.6,
  93.3 / 94.8 and 114.4 / 113.4 ms; the view switch 165.2 / 161.1 cold and 175.5 / 176.2 busy; load 5.6 to 7.5). The
  motion run m1 held all 209 checks; its shot `60-strands-shift-reduced-candra-to-lagna-end` (the Lagna reference)
  shows `Mo As`, `Mo` grey beside its grey tick and `As` orange on the orange line.
- The close-out wave (§10 item 23), run S14-w5-close-r1 (`E2E_STEPS=transits,instruments/strands`, 1037 checks, 13
  failures, every one a figure under C55 or the ledger's landing time). Śani's zones per Moon sign (§9; 1987-08-24, time
  unknown, default window), line 639: `the Śani lane reads “Aṣṭama, Kaṇṭaka undetermined” over its dotted rule from the
  names' start`, its title `Aṣṭama undetermined: the natal Moon’s sign changes within the birth date. If the natal Moon is
  in Karka (born before 03:14:27): no Aṣṭama in the window. If the natal Moon is in Siṃha (born after 03:14:27): Aṣṭama
  passage from 2025-03-29 to 2028-02-23 (8th from…` (the log's cut; the unit test holds the title equal to the
  spoken lines joined); line 640, the spoken list the same lines after `Aṣṭama: undetermined (…)` and `Kaṇṭaka:
  undetermined (…)`, the Siṃha line ending `(8th from the Moon; out of it from 2027-06-03 to 2027-10-20).`, Karka's
  `Kaṇṭaka passage from 2027-06-03 to 2030-04-17 (10th from the Moon; out of it from 2027-10-20 to 2028-02-23 and from
  2029-08-08 to 2029-10-05).`, and no Sāṛhe Sātī (no Moon sign gives it in the window); line 651, under Devanagari labels `अष्टम, कण्टक undetermined` (lang sa-Deva);
  line 654, the Traditional Śani panel over birth to 80 years still 4 of 4 zones undetermined, each zone given by
  some sign in that span. Shots `92-strands-unknown-moon-sign-1440` and `94-…-1280` (the two names centred on the Śani
  lane: beside the instant at 1440, their ink beginning about 15.5 px right of the instant line, which runs on down
  through the lane; under it at 1280, where the instant line breaks about them), `95-…-hi-1440` and
  `96-transits-saturn-unknown-moon-sign-1440`. The unit test reads each sign's spans equal to those of known-time charts
  at 02:00 (Karka) and 12:00 (Siṃha), the 2005–06 window over 36 months opening Sāṛhe Sātī alone with both signs'
  passages, and 1987-08-23 (one Moon sign) opening no zone. R-H under C109, lines
  828, 831 and 838: `nothing moves` at 1440 cold and busy and at 1280 busy; line 835 (1280 cold) fails only on the
  ledger landing 206.6 and 232.6 ms after its first request (> 200) at load 14. The rule line (C110), line 743: at 1366
  the tags `Unverified` alone, `settings` folded into the title; line 745 at 1512 the same. The D1 legend under the
  card-wide caption (shell item 68), lines 483 and 494: 2 lines, 94.88 px to spare in the caption at 1440 and 54.88 at
  1280 (shot `72-transits-1440-light`). Copy as text = the spoken list now relies on the copy press's own rest (no
  second wait for `idle`). Advisory under C55, budgets unchanged (load 7.2 to 15.3): first paint 253.6 / 85.2 ms in the
  reference's pass (1440 / 1280), 96.1 / 98.5 under Devanagari labels, 115.7 / 119.6 under reduced motion, and 42.7 /
  49.0, 41.9 / 41.1 and 46.9 / 49.2 in the second-chart, unknown-time and polar passes, which hold; the view switch
  217.6 / 204.5 ms cold and 182.4 / 185.2 with host B busy; pan, zoom and SHIFT frames 5.90, 5.90 and 6.40 ms at 1440,
  5.40, 5.40 and 6.20 at 1280 (lines 696–702).
- Review 1 of the close-out wave, run S14-close-r2 (`E2E_STEPS=transits,instruments/strands`, 1039 checks, 11
  failures, every one a figure under C55). The Moon sign's clock (§9): the unit test `a Moon sign’s condition is on
  the chart’s own birth clock, in the lane’s words and the gocara rows’ …` computes three unknown-time Chennai charts
  under the default settings. On 1850-03-01 in zone mode (offsetSource `birthplaceLmt`, `LMT UTC+05:21:07`, 321.114
  minutes east for λ 80.2785° E; Kanyā, then Tulā), the change JD 2396818.1438420 reads 20:48:14 on that offset by
  hand (the JD read as UTC, 15:27:07.95 UT, plus 5:21:06.84, seconds truncated), and `birthClock` gives `born before
  20:48:14` and `born after 20:48:14`; Asia/Kolkata read alone gives 21:20:35, and the birth date's start reads
  00:00:00 on the chart's clock against 00:32:21 on the zone's. On 1987-08-24 under `timeMode` `lmt` the change reads
  03:05:34, and at a fixed `+05:00` 02:44:27 (03:14:27 on Asia/Kolkata in both). For each chart the Transits view's
  gocara table, rendered at 2027-01-08 12:00 UT, names `(born before <t>)` and `(born after <t>)` in at least 9 places
  and never the IANA reading. With the gocara rows put back on the IANA zone (by hand, then restored), the test fails
  on the 1850 chart: 0 rows name 20:48:14. The lane's spoken lines (the `an open zone’s title …` test) and the
  1987-08-24 words test now read `birthClock` too. In zone mode the e2e still reads `born before 03:14:27` and `born
  after 03:14:27` (lines 639 and 640). The zoom keys (§6): `+`, `=` and `−`, as the sheet's `strands.zoom` row names
  them (`_` is no longer taken); the caps' keys, line 682. The layout (§4): each slot's freedom is read once over one
  label's candidate boxes (`takesLast`). A node probe of `stBase` on the reference chart's carried state (Śani, Guru,
  Rāhu, Ketu and Maṅgala, Guru pinned, the default window) measured the median 20.5 ms before and 9.5 ms after at
  606 × 518, and 17.8 ms before and 11.0 ms after at 446 × 415. The default four strands take 2.9 ms. The 40 scenes of
  10 states at 4 sizes are byte-identical before and after (sha256 of each scene's JSON). The e2e's first paint did
  not move with it: 190.8 / 71.6 ms in the reference's pass (1440 / 1280; wave 5's run 192.4 / 70.8), 96.5 / 97.1
  under Devanagari labels and 111.1 / 112.9 under reduced motion. The second-chart, unknown-time and polar passes
  hold at 39.2 / 38.9, 36.7 / 37.1 and 40.8 / 42.4 ms. So the reference pass's cost lies outside `stBase`, and an
  in-browser profile of the reference pass's cold mount is still owed. Advisory under C55, budgets unchanged (load 4.9
  to 9.2). The view switch measured 155.3 ms cold and 165.7 ms with host B busy at 1440, and 144.6 ms (which holds) and
  167.7 ms at 1280. Pan, zoom and SHIFT frames measured 4.10, 4.30 and 4.60 ms at 1440, and 3.90, 4.30 and 3.90 ms at
  1280 (lines 696–702). Shots `92-strands-unknown-moon-sign-1440`, `94-…-1280` and
  `97-transits-gocara-unknown-moon-sign-1440` look as before.
- Review 2 of the close-out wave, run S14-close2-r1 (`E2E_STEPS=transits,instruments/strands`, 1050 checks, 0 failures).
  The lane's Moon-sign words (§9): StrandsCard's `Words.moonSign` (its titles, spoken list and Copy as text) is now
  `moonSignWords` in strands/model.ts, which the unit tests call: the test `a Moon sign’s condition is on the chart’s
  own birth clock, in the lane’s words and the gocara rows’ …` reads `Kanyā (born before 20:48:14)` and `Tulā (born
  after 20:48:14)` on Chennai 1850-03-01 in zone mode, `Karka (born before 03:05:34)` and `Siṃha (born after 03:05:34)`
  under `timeMode` `lmt`, and `02:44:27` at `+05:00`, with the IANA reading (`21:20:35`, `03:14:27`) in none of them;
  the `an open zone’s title …` test reads the same function. With `moonSignWords` put on the place's IANA zone (by hand,
  then restored), the test fails on the 1850 chart: `Kanyā (born before 21:20:35)`. In zone mode the e2e reads `born
  before 03:14:27` and `born after 03:14:27` (lines 639 and 640). The first paint (§5): a CPU profile (Chromium's
  sampling profiler, 0.1 ms) and the long-animation-frame entries of six cold mounts of the reference pass at 1440 and
  at 1280 (a probe run, S14-close2-probe, since removed) put 474 ms of the 910 ms sampled over the six mounts (1440,
  Gocara) in the nakṣatra wheel beside the card (`placeRing` for its transit ring, laid out afresh on every mount while
  the natal ring came from its cache), 23 ms in StrandsCard, and the same with the companion on Ledger as on Gocara
  (first paints 111 to 127 ms under the profiler either way). The wheel now keeps a transit ring's layout as it keeps
  the natal ring's (`transitPlaced`, by the labels' longitudes, widths and rise, the band and the wheel's turn), so a
  wheel mounted again with the same charts (Traditional ⇄ Strands, a view switched) draws from the kept layout; a new
  transit instant is laid out afresh, once (unit test `the nakṣatra wheel lays a transit ring out once …`, which fails
  with the cache taken out: 2 layouts for 1). The first layout at a new instant still costs what it did, paid by the
  view that shows the wheel first. Every figure now holds (load 4.1 to 6.4): first paint 28.0 / 26.1 ms in the
  reference's pass (1440 / 1280; 189.1 / 71.0 before, the probe run), 30.0 / 27.1 under Devanagari labels, 31.5 / 28.8
  under reduced motion, 24.6 / 29.0, 28.4 / 27.2 and 27.0 / 29.3 in the second-chart, unknown-time and polar passes; the
  view switch 74.9 / 76.5 ms cold and busy at 1440 and 74.0 / 77.9 at 1280 (162.2 / 169.1 and 155.5 / 156.9 before);
  pan, zoom and SHIFT frames 3.90, 4.10 and 3.90 ms at 1440, and 3.80, 4.20 and 3.80 ms at 1280 (lines 696–702). The
  lead's quiet run (C55) still decides. Shots `106-strands-1440-light`, `110-strands-1280-light`,
  `72-transits-1440-light` (the wheel in both views), `92-strands-unknown-moon-sign-1440` and
  `97-transits-gocara-unknown-moon-sign-1440` look as before.
- **The freeze pass** (SCOPE C118, C130, C131; S15's request of wave 5), run S14-w6-r1
  (`E2E_STEPS=transits,instruments/strands`, 1034 checks, 0 failures). The rule line (§8, C118): at 1440 it reads
  `Rule · Longitude ↑ · centred on natal Candra · 1 px = 0.84° · BAV width split at 4 · Phaladīpikā 26 (gocara)`, the
  settings tag in its title, and at 1280 `Rule · BAV split at 4` with the tag `nodes: mean · Sāṛhe Sātī: by sign`; no
  Badge on either (lines 556, 566; wave 5's line at 1440 was `Rule · Longitude ↑ · centred on natal Candra · 1 px =
  0.84° · BAV width split at 4` with the tags `Unverified | settings`, the citation given way, run `S14-w5-close-r1`
  line 535). The note line (§7, §8): 597 px at 1440 and 437 px at 1280, 18 px tall, ends with the key `BAV
  split at 4` and the Badge `Unverified` 4.0 px after its words, their middles level, 0.0 px from the line's end, 311 and
  151 px clear of the note (lines 557, 567). Both zone settings' three keys, cloned beside the line at its own fonts,
  take 536.0 px in full words and 385.2 px with the zone names alone, against 569.6 px at 1440 and 409.6 px at 1280
  (the line less `+99` and the gap): the full form fits at 1440, the short one at 1280 (lines 558, 568). Copy as text
  is the spoken list line for line, 13 lines with the key's (line 829). Unit tests (`test/ui/instruments/strands.test.ts`):
  `the rule line: one settings tag and no Unverified Badge (SCOPE C118) …` holds one variant tag in the defaults, under
  both zone settings and under Kaṇṭaka from the Lagna, none heard `Unverified`; `the note line’s Unverified keys, each
  a Badge with words of its own …` (so retitled in review 1 of the freeze pass: it reads the model, never the drawn
  line) holds the keys at a known time (the split; under both settings the three,
  each zone's short words its name), none under an unknown time where the two zones are undetermined, and their lines in
  the spoken list after the statement, `± 45 degrees` in words. The Transits view's refused typed instant (§6): at 1440
  and at 1280, Enter on `2399-12-02 12:00` keeps the draft marked (`bad`, `aria-invalid`), its words `Dates from 1
  February 1800 to 30 November 2399 are supported.` under the field as its description, no title, said once; under the
  focus its 2 px `--negative` border whole, the ring 1 px outside it; the words' box under the field (its foot 202 px,
  the box 206–230) inside the bar's width, the bar one row at both widths, what follows the bar unmoved (top 210 px);
  `2026-13-40` says `Write the date and time as YYYY-MM-DD HH:MM.`, and Escape puts the view's instant back unmarked
  (lines 397–409; shots `55-transits-at-refused-1440`, `56-transits-at-refused-1280`). That box cut the head's date
  heading; review 1 of the freeze pass moved the words beside the field (next item). The birth clock (§9, C130): the
  lane's words read `moonSignWords`, which the unit test drives on the 1850 LMT-era chart; with it put on the place's
  IANA zone (by hand, then restored) the test fails, `Kanyā (born before 21:20:35)` against `20:48:14`. The figures
  (C55, advisory; load 4.8 to 12.3): first paint 23.0 / 26.4 ms in the reference's pass (1440 / 1280), 32.9 / 29.8 for
  the second chart, 32.5 / 29.0 under Devanagari labels, 30.9 / 28.5 under an unknown time, 31.4 / 31.9 for the polar
  place, 29.9 / 32.6 under reduced motion; the view switch 58.1 / 76.7 ms cold and busy at 1440, 72.3 / 80.8 at 1280;
  pan, zoom and SHIFT frames 3.80, 4.10 and 4.20 ms at 1440 and 3.80, 4.10 and 3.90 ms at 1280 (lines 721–727,
  841–863, 962–1305). Shots `111-strands-card-1440-light`, `113-strands-card-1440-dark` and
  `115-strands-card-1280-light` show the key at the note line's end.
- **The freeze pass, review 1** (run S14-w6-fix1-r2, `E2E_STEPS=transits,instruments/strands`, 1081 checks, 0
  failures). The refused typed instant (§6): the box under the field had covered the head's date heading from 216.5
  to 230 px, its lower ink to 242.5 px showing under the box's foot, at 1440 and 1280 (run `S14-w6-v1-r1`, lines 404
  and 410). Now, at 1440 and 1280, in the light and dark themes, in the Traditional and the Strands views, Enter on
  `2399-12-02 12:00` puts the words' box at 280–1093 × 170–206 at 1440 and 280–933 × 170–206 at 1280: 8 px past the
  field's group (its `G` cap ends at 272), 6 px in from the bar's end, 4 px over the field's top (174) and under its
  foot (202), one line of words whose middle is 0.3 px from the field's, framed 1 px in `--negative` in both themes.
  It holds the row's five other items whole (the divider, `Now`, the Place label, field and link), and a scan of every
  visible text run and control in the page finds none the box cuts, nine held whole; `2026-13-40` alike; what follows
  the bar unmoved at 210 px (lines 399–455; shots `55-transits-at-refused-1440-light-traditional` to
  `62-transits-at-refused-1280-dark-strands`). The zone keys (§8), drawn on the card under both zone settings (set
  through Settings, then restored): at 1440 the note line draws `BAV split at 4 | Sāṛhe Sātī: degree window | Kaṇṭaka:
  from Lagna`, at 1280 `BAV split at 4 | Sāṛhe Sātī | Kaṇṭaka`, the card's choice the one the clones' widths make
  (536.0 px full, 385.2 px short, against 569.6 and 409.6 px); each Badge 4.0 px after its own words, their middles
  level, inside the line, the line one row (18 px), the keys at its end, 46.7 and 37.5 px clear of the note; each
  key's title its whole account; each key's words 0.0 px off the width of the same words set as one run (lines
  930–939; shots `124-strands-zone-keys-1440`, `125-strands-zone-keys-1280`). That last check is new: the first
  run of the pass (`S14-w6-fix1-r1`, shot `124-strands-zone-keys-1440`) drew `Sāṛhe Sātī:degree window` and
  `Kaṇṭaka:from Lagna`, each IAST run a flex item of its own and the space after it dropped; the key's words are now
  one flex item (`.st-ukw`). The keys' width the card weighs counts the Badge's letter-spacing (§8). The figures (C55,
  advisory; load 2.8 to 6.7): first paint 22.4 / 24.3 ms in the reference's pass (1440 / 1280; lines 887, 894), 26.4 /
  29.3 under reduced motion (lines 1357, 1360); pan, zoom and SHIFT frames 3.50, 3.70 and 3.80 ms at 1440 and 3.50,
  3.80 and 3.60 ms at 1280 (lines 767–773).
