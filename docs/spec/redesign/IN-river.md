# IN-river: the Bhāva River (T1-02, Daśā view 3)

Status: written by Wave 2A package S18 (phase 2A-3, the base instrument; `docs/plan/INSTRUMENTS-PORT.md` §6.10) with
the code it describes, and extended in phase 2A-4 by its layers (§11): the DA2 caution bands, the PD row from one DA3
call, and the opt-in rows (Yoginī, Aṣṭottarī, Cara MD + AD). It is the display-spec delta of INSTRUMENTS.md T1-02 as
built in the app, for INT to fold into `docs/plan/DESIGN.md` and `docs/spec/display.md` (2B). The ST1 events band is
Tier 2.

| What | File |
|---|---|
| Pure model: levels, windows, rungs (A1), links (DA1 flags read), the all-three spans, the relation (DA4), gocara spans, checks, rule words | `src/renderer/src/instruments/river/model.ts` |
| Pure layout: rows, link bodies and rails, the relation strip, the all-three row, caption band, gocara lanes, double-transit bracket, axes, the promise card, hatches | `src/renderer/src/instruments/river/layout.ts` |
| The spoken list (and Copy as text) | `src/renderer/src/instruments/river/spoken.ts` |
| Engine requests through the kit's cache; the prefetcher; the companions' links hook | `src/renderer/src/instruments/river/data.ts` |
| The card: mount, controls, keys, selection link, window SHIFTs, the X / Ref cross-fade | `src/renderer/src/instruments/river/BhavaRiver.tsx` |
| Host: the lanes panel's `Periods · Bhāva` segment, the card in its place | `src/renderer/src/views/Dashas.tsx` |
| Companions: the treegrid's `Link to X` column; the period inspector's Link rows; Between the lords on DA4 | `src/renderer/src/components/Dasha.tsx`, `components/DashaInspector.tsx` |
| Styles, scoped `.view-dashas` | `src/renderer/src/styles/views/dashas.css` |
| Unit tests | `test/ui/instruments/river.test.ts` |
| e2e | `test/e2e/steps/instruments/river.mjs`, `river.motion.mjs` |

## 1. Placement (R11, T-TRAD)

The Daśā view bar gains a `Lanes` segmented control (`Periods · Bhāva`; INSTRUMENTS A8, a view-bar segment as Vargas
`Grid · Matrix · Strata`), Viṃśottarī only, first in the view's slot: the system control and the keys after it stand
where they stood when another system hides it, and the Periods panel's head keeps its fact line on one row at 1280 × 800
(in the panel head it pushed the line to wrap). Periods is the default (R11) and is the shipped lanes panel unchanged. On
Bhāva the panel is the river card (`data-inst="river"`, surface `dashas`, title `Bhāva River`), its title row carrying
`Ref` (Lagna · Candra), `X` (1–12, each `n Name`, its gloss in the option's title) and the `±U` chip (INSTRUMENTS T1-02
Interaction): `U ±5 min` (W11), `U assumed ±5 min` where U is the Settings default the chart does not record (W9),
`U exact` at U = 0, its title `Birth-time uncertainty U ±5 min, as recorded: …` (`…, from Settings` when assumed), its
figure in `--caution` (the ink the all-three pointer's spread takes), none under an unknown
time (the seed's span is the window, and the card says so). W9, W17: every surface that names the window says it as
the chip does, `assumed` included where the chip says it (data.ts `openWithin`): the card's line `10 depends on birth
time within the assumed ±5 min`, the Varies titles (`… within the assumed ±5 min`), the spoken summary `Within the
assumed ±5 min of the birth time, boundaries move −3.8 d per +1 min` (the engine's rate, as the header writes it; a
symmetric rate × U spread is never said, C44) and the tree's and inspector's Varies titles;
`the birth-time window` was written where the chip said `assumed ±5 min`. Under an unknown time (W10) every surface
names the seed: `within the span of seed Budha (2025-08-17 00:05 to 04:35)`, and the summary's birth `<date time>, the
middle of the span of seed Budha (…)`. The treegrid stays below in both
segments, with its periods, dates and inspector (T-TRAD); the view's fit (model/dasha `viewFit`) measures whichever
panel shows.

Card body: a 32 px control row (the link legend, fitted by width; `Rows` with its three opt-in toggles, §11.3;
`Boundary [ ]`; `Zoom − +`; `All three ⇧A A`, §6; the last group's cap flush with the drawing's right edge, as the
legend starts flush with its left: the shared `.ctl` right padding left it 8 px inside), then the drawing: 269 px high, and 275 + 82 n px with n opt-in
rows shown (the section's 6 px opening, §2, and an 82 px block each, §11.3; layout.ts `riverH`). The body takes the
control row and the drawing (`flex: none`: the lanes panel gives the card none to fill), 301 px without a block and
32 + 275 + 82 n with n, up to 483 px (`BODY_MAX_H`), past which the drawing scrolls under the control row (with three
blocks the drawing is 521 px and the body would be 553: it stops at 483, or at what the view leaves it, §11.3). The drawing's least width is 906 px (`RIVER_MIN_W`). The link legend takes the
control row's room left of the key groups, less 16 px (each read as laid out, again when the row or the groups
resize): the first of its rungs (model.ts `legendLadder`, longest first, with a key for each qualifier present) that
fits on one line, else the first that fits on two (the keys set in columns, a key under a key, 4 px between the
lines, 16 px between the columns, within the row's 32 px: the solid key over the tint key, then the rail key over the
qualifier keys that qualify it, one under it or both side by side, `excepted` then `disputed` 16 px apart, the rail
key over the two: model.ts `legendColumns`, dashas.css `.br-leg.two.q2`), else the last rung on two lines (model.ts
`legendFit`). Every key's swatch takes one 14 px slot, a qualifier's key its ring at the slot's start and the rail's
dots after it (2 px, 3 px apart), as the drawing and the card's swatch draw a qualified rail (layout.ts `qualRun`), so
the words of a column start at one x (model.ts `LEG`; **delta, S18 review 2 item 11**: a qualifier's key was its 6 px
ring alone, which set `excepted` 7–8 px left of the rail key's words over it, and `disputed` stood alone in a third
column, the two qualifiers split diagonally; set in a column of their own, `excepted` over `disputed`, they took 6 px
more than the row leaves at 1280 with the three rows on, the legend ending 11.2 px before the key groups, run
S18-w3-b3fix-r1; e2e `legendClear`, river.test.ts "the link legend never runs under the key groups …").
Its keys' words, its qualifier keys and so its lines read DA1, so the legend is drawn with the link bodies, never before
them (R-R, §4; **delta, S18 fix after review 1**: drawn from no links it took one line and moved to two when DA1
landed, `ul.br-leg.two 26,223 513×15 → 26,215 438×31` in the e2e's held switch, run S18-w3-fix1-r1; river.test.ts
"R-R: before DA1 lands …"). The legend never runs under the groups: with the `All three` caps the row at 1280 leaves the legend 346 px, under
every rung on one line, and the last rung's `excepted` key ran over `Rows`; on two lines it takes 334 (at 1440, with
the five keys at X = 10, two lines, 425 px of 506).

Rule line: `Rules or occupies X: whole sign · dṛṣṭi · AD from MD · BPHS 26.2–5; ch. 52–60` (the spec's words with each
source written once, in the readings' order: the kit's ladder sets `what · source`, so a source inside `what` was set
twice; **delta (S18 review 1 item 2)**: dṛṣṭi's verses, then the antardaśā chapters, Sūrya's ch. 52 to Śukra's ch. 60,
each named as what it is: `BPHS 26.2–5, 52–60` read as verses 52–60 of chapter 26, and the relation glyph's title
`BPHS 52–60` as a verse range; the shared `citedNumerals` keeps `ch. 52–60` in Latin digits, display §4.4), then
`gocara aspects: K. N. Rao` (short `gocara aspects`, its author in its title; its kind, modern, said by the kit and
drawn in its dashed ring: a tag's words hold no bracket, IK §11; it read `gocara aspects [modern: K. N. Rao]`, short
`gocara [modern]`, until T-AUDIT failed a bracket in a tag's words, run S18-w3-r3 at 1440 and 1280; **delta, S18 review
2 item 21**: the short form was `gocara: K. N. Rao`, which named gocara as a whole K. N. Rao's, where only the aspects in
transit are his and the occupation of X, read from the Janma Rāśi, is classical), then `ref Lagna`, `node dṛṣṭi
seventh only` (its title `Rāhu and Ketu dṛṣṭi in force (Settings › Dignity, aspects, Jaimini › Node aspects)`, the
catalogue's path, model/gochara `settingPointer`; **delta, S18 review 2 item 16**: it named `Settings › Jaimini`,
no such section; the Daśā view's and the card's Lagna-seed words likewise, §8); no Unverified Badge (below); checks `MD years 120 ✓ · boundaries contiguous ✓`, their figures in the
numerals setting (as the Sandhi Ladder's). Short of room the line gives way in ruling C72's order (the kit's
`kit/rule.ts` `ruleLadder`), the citation outranking the tags and the checks: the checks fold behind the first, then to
their count; the tags take their short forms; the tags move to the title one at a time from the last (the kit's ladder since IK's change of 14 December: the first of them, here `gocara aspects: K. N. Rao`,
is drawn longest); then the source moves to the title, and the tags come back in the room it leaves (in
their words, then short, then to the title again one at a time; IK §11 rungs 6–8); and last `what` takes its short
form, `Rules or occupies X` (without the source: a short `what` that held it set it twice), the tags again in their
words, short, then in the title (rungs 9–11), before `Rule` alone.
Before C72 the ladder dropped the source before it shortened the tags, so at 1280, and at 1440 with the opt-in rows on
(the `Cara [convention]` tag added) or at the polar place (`ref Candra`), the line had no source (port-C run
S18-b3-fix1, shots 120, 131 and 136). river.test.ts "the rule line keeps its source until the tags have gone to the
title (C72) …" holds the order over both references, three BAV settings and the Cara tag; the e2e reads the source
exactly once at 1440 and 1280, rows off and on, and in each state-coverage pass. Where the source has gone to the
title, it is in the line's title and its screen-reader words (`ruleText`). The promise card's SAV as the
settings make it (INSTRUMENTS T1-02 Promise card) is tagged in the Settings catalogue's words: `BAV Varāhamihira` or
`BAV BPHS literal text` when the tables are not BPHS's; the SAV row's title names the tables the same way, never the
setting's code. `savIncludesLagna` is never tagged and never said: the engine does not apply it (it is reserved and
unspecified, engine/ashtakavarga.ts warns and keeps the SAV the sum of the seven planetary BAVs; the setting is
read-only, model/settingsMeta), so a tag or a title that said the Lagna's bindus were added stated a rule the engine
refuses. Delta to INSTRUMENTS T1-02 Promise card's `savIncludesLagna` tag (request to the spec's owner).

The double transit is an unverified component (GO3 returns `unverified: true` always, and the lane is always drawn):
its rule follows K. N. Rao as two of his readers state it, and his book was not read. The shared Unverified Badge
marks it in the caption band, beside the double-transit key (§2; layout.ts `UB`: the word `Unverified` 600 in
`--caution`, 4 px in from a `--bg-sunken` box with a `--line-strong` outline and the badge's corners, 6 px after the
key's words `double transit`, or `both` on the legend's short rungs; as the Kakṣyā Field's `kx-ub`), titled
model.ts `BOTH_UNVERIFIED`: `Unverified: the double transit (the both lane) follows K. N. Rao's rule as two of his
readers state it; his book (Ups and Downs in Career, 1993) was not read`. The lane's key and the legend's item end
`(K. N. Rao, modern; unverified: the source book was not read)`, and the spoken line says the same (`BOTH_PROVENANCE`).
The rule line carries no Unverified Badge. **Delta, S18 port-C review 2 items 4 and 14** (ruling C102 accepts it as
an amendment to INSTRUMENTS §1.9, which put an unverified component's tag on the rule line: a Badge stands next to the
words of what it qualifies, and never directly after another author's tag; the kit is unchanged): the kit
draws an unverified tag as the Badge's word alone, on every rung (`kit/rule.ts` `BADGE_WORD`, IK §11), so on the
rule line `Unverified` stood right after the dashed `gocara aspects: K. N. Rao` chip and read as qualifying that
tag, while the double transit was named only in the title and the hidden words (shots 112, 117 and 132 of run
S18-w4-b2rev2-r2). Any place on the line sets the bare word beside another tag (last, it reads as the nodes' or
Cara's). In the caption band the Badge's drawn neighbour is its component's key. river.test.ts "a rule-line tag’s
words …" holds that no rule-line tag is unverified; the e2e checks "T-TRAD: the rule line carries no Unverified Badge (0 drawn); the double transit's Badge stands in the
caption band, its drawn neighbour the double-transit key, …" and "the caption band: … the Unverified Badge … px after the
double transit's key (≥ 6), its drawn neighbour the key b, …" read it on screen. Before this delta the rule line carried the Badge (S18 review 1 item 3), its words `double transit` heard
after it (review 2 item 10).

The caption band's Badge is the caption band's size: 10 px words in a 13 px box (the words' box and 1.5 px each way),
as the Kakṣyā Field's `kx-ub` is set at its hub line's size. The HTML badge (`.badge`, 10.5 px words in a 17 px box)
would fill the band's 20 px from its rule to the Guru lane. The rule line no longer draws a Badge beside it, so the
card shows one Badge size. It gives way last (C73): the ±U key's short form, then the key (its swatch and words,
counted and named, C21), then the Badge (counted and named in the card's note and the summary, `the Unverified Badge
after the double-transit key`). **Delta, S18 port-C review 2 item 10**: the Badge gave way before the key's short
form. At 1280, where a pin pushes the legend into the key (9 of 100 instants over the 744 px Mahādaśā window), the
card lost its one drawn `Unverified`, while the ±U figure the key kept stands on the title row's chip as well.
river.test.ts "C73 …" holds, at 1280 and 1440, that the Badge is never absent while a form of the key is drawn.

## 2. Geometry (layout.ts `G`)

- Time axis x0 = 164 (keys start at 136, left-aligned, `text-anchor: start`; the promise card 0–120). The selected
  period is marked as the Periods lanes mark theirs (DESIGN §4.7, model/dasha's `.sel-w` and `.sel-bar`): the wash over
  its segment and a 2 px `--accent` bar on its lane's bottom edge (`br-sel-bar`), its key set in `--accent` and bold
  (`br-lab-sel`, INSTRUMENTS T1-02 Colour: the selection is the wash and the bold accent key; layout.ts `riverState`).
  The period at the view instant on each row carries the Periods lanes' running mark, a 1 px `--accent` outline inset
  half a pixel (`br-cur-o`, as `.tl .cur-o`; drawn where the segment is 3 px or more), its key in `--accent`, a past
  period's key in `--text-3` and one to come in `--text-2` (`br-cur`, `br-past`; `.tl .seg-t.cur`, `.past`). The
  selection was a 1 px accent outline (`br-sel-o`), the Periods lanes' running mark, so the same mark meant now on one
  segment and selected on the other, and every key was `--text-2` whatever its time (e2e "the selection is a wash and
  a 2 px accent bar …; the period at the view instant a 1 px accent outline …", "a segment's key in the Periods lanes'
  ink on Bhāva, by its time …").
- Rows MD, AD, PD at y 20, 70, 112: each a 22 px lane (segments, boundaries, the key + `yyyy-mm` label on one line,
  R11), then a 12 px promise zone (the link body), a 2 px gap and a 2 px rail.
- The relation strip at y 58 between MD and AD (▾ filled: the AD lord in the 6th, 8th or 12th from the MD lord; ▵
  outlined: a kendra, trikoṇa or the 11th; none for the same lord, the 2nd or 3rd). n/m are DA4 `lordRelation`. A glyph
  the now pin's stem crosses stands on a knock-out chip in `--bg-surface` (`br-rel-ko`) drawn after the pin, the glyph
  after it (DESIGN §4.7 rule 3, as a text the pin crosses): the stem half covered the ▵ at an AD start under the view
  instant (river.test.ts "a relation glyph the now pin crosses stands on its own chip …"). **Delta, S18 port-C review
  1 item 23**: a rail's qualifier ring (C5) the stem crosses does the same, on a 7 × 7 chip (`br-lq-ko`, the ring and
  its stroke with 1 px to spare) drawn after the pin, the ring after it; a disputed ring at the PD that starts under
  the view instant read as a half-disc at 2x (river.test.ts "a rail’s qualifier ring the now pin crosses …").
- The all-three row at y 159.5 (`all 3`; at 157.5 its texts' boxes stood 1.4 px under the PD row's foot, where the row's
  focus ring runs, inside the kit's 2 px ring check: river.test.ts "a row’s focus ring clears every text …", the polar and
  unknown-time passes of run S18-w3-r1): 3 px bars where the MD, AD and PD lords all rule or occupy X, from birth; its
  pointer `next YYYY-MM ±N d ›` / `‹ last YYYY-MM ±N d` where no span is in view, `none in this life` with none
  (`next` 4 px inside the drawing's right edge; `‹ last` 4 px into life and 4 px after the row's key `all 3`, whose words
  can run past the time field's edge: **delta, S18 port-C review 2 fix**, river.test.ts "the pointer’s spread is its own
  --caution run …" found `‹ last` 0.5 px from the key, an overlap the audit fails). The
  spread (ruling C44; IR-DA §12 item 4) is DA2's own piece `[lo, hi]` (the piece holding 0) of the boundary the
  pointer's span starts at, from one depth-3 call over a second either side of that instant (model.ts `pointerWindow`,
  `pointerPiece`; the periods starting there share the instant, the highest level read): its two sides in whole days
  rounded up, N = ⌈−lo⌉ and M = ⌈hi⌉, written `±N d` where they are equal and `−N d / +M d` where they differ
  (`pieceSpread`, `spreadFigure`). A symmetric rate × U is never shown (it was, `±20 d` from the seed's rate × U, while
  DA2's piece can be asymmetric). Under an unknown time the sides are the seed's span's (§8, `seedSpread`). No spread at
  U = 0, for a Lagna seed beyond the polar rule (DA2 refuses it, §8), or for a span that starts at birth (no boundary
  there). The DA2 call is joined to the `All three levels` series (§4): the row paints with its spread or not at all.
  The pointer is set in runs: its words in `--text-1`, then the spread in `--caution`, the ink of the `±U` chip's figure
  (INSTRUMENTS T1-02), then ` ›`, one word space between runs (measured as `0 0` less `00`; the page's measurer gives an
  end space no width, so the space is a gap between texts, never ink); its title and the spoken list say it whole, the
  spread in words (`within the assumed ±5 min its start can fall up to 3 d earlier or 4 d later`, `up to 20 d either
  way`; `spreadSay`). Where its words find no room (beside the now pin, or between birth and the window's end) it is
  not drawn, never silently (ruling C21): the scene counts it (`stkPtrLeft`), the card's note leads with `Not drawn for
  want of room: the all-three pointer, next 2047-10 ±5 d`, and the summary (the drawing's name, the spoken list's first
  line, Copy as text) ends with the same sentence; the spoken list's all-three line says the pointer as ever
  (river.test.ts "C21: an all-three pointer with no room …"). It was dropped with no word. **Delta, S18 port-C review
  1 (run S18-w4-fix1-r1)**: the note takes the kit's left-out ladder (C64; model.ts `noteRungs`, BhavaRiver
  `RiverNote`): the words, `1 not drawn for want of room`, `1 not drawn`, `+1`, each followed by the rate (` · boundaries
  move −4.0 d per +1 min`), the widest that the title row's room holds, its title the whole note wherever a shorter
  rung stands (river.test.ts "the card’s note takes the kit’s left-out ladder …"). It drew the words whole and let the
  header clip them, which the kit's chrome audit reads as cut: in the polar state at 1280 the caption band's
  Unverified Badge gave way and the note's 651 px of words stood in 398 px.
- Caption band (rule at 166.5 in `--line-faint`, INSTRUMENTS T1-02's geometry table `rule 1 px --line-faint`; it
  was `--line-strong`, a heavier rule than the spec's; words at 176.75): `Gocara to X from Lagna · whole sign ·
  gocara aspects: K. N. Rao`, stepping to `… from Lagna · gocara aspects: K. N. Rao`, then `Gocara to X from Lagna ·
  gocara aspects`, then `Gocara to X from Lagna` (`from Candra` under Candra: every rung names the reference, as the
  lanes count from it; model.ts `gocaraCaption`). The transit aspects are named in the rule line's tag's words, its
  full form and then its short one, with no bracket (W17, one wording; IK §11), never gocara itself: gocara from the
  Janma Rāśi is classical, and the aspects in transit are K. N. Rao's modern reading, so the last rung, with no room to
  name the aspects, drops them (the rule line's `gocara aspects` tag and the caption's title, `… whole sign; the gocara
  aspects follow K. N. Rao, a modern convention: …`, still say it), and is taken only once the ±U key has taken its
  short form (layout.ts `captionBand`). **Delta, S18 review 1 items 6 and 12**: the rungs read `… aspect-in-transit
  [modern]` and `… aspects [modern]`, the tag's provenance worded a second way and bracketed (river.test.ts "the gocara
  caption names the reference at every rung …" holds each rung to the tag's words and no bracket). The double-transit
  key carries the Unverified Badge after it (§1).
  **Delta, S18 review 2 items 5 and 21**: the last rung was `Gocara to X from Lagna [modern]`, which tagged gocara
  itself modern, as the frozen prototype does (02-bhava-river.js:783, a defect not copied); with `· aspects` on the
  third rung alone the ±U key was left out at 1280 in 36 of the 202 instants C73's test sweeps, against C73 (river.test.ts
  "the gocara caption names the reference at every rung …" and "C73: the ±U key stands at the caption band’s right end
  …"), with the gocara legend `in X · aspects X in transit · double transit` → `… · double transit` → `in X
  · aspects X · both`, kept clear of the now pin: the caption, then the legend as one group, its keys 12 px apart
  wherever the pin stands (a key pushed past the pin alone stood ~90 px from the key before it; river.test.ts "the
  gocara legend stays one group …"). The caption's, the outline key's and the lane keys' titles say the
  transit aspects in words (`Guru aspects the 5th, 7th and 9th signs from its own; Śani the 3rd, 7th and 10th from its
  own`, model.ts `transitAspectWords`; R-P, S18-A1: `(Ju 5/7/9, Sa 3/7/10)` was a bare list after a graha) and the
  reference (`…, counted from the Lagna`).
  The ±U key (ruling C73; INSTRUMENTS T1-02, as the frozen prototype draws it) stands at the band's right end, its
  words ending at the drawing's edge (4 px before the now pin where the pin would cross it): the wash swatch (a 12 × 8 px segment chip under `--caution-wash`, its two
  ends 1 px dotted `--caution` lines, as a band is drawn, §11.2) 18 px before `±5 min: where a boundary can fall`
  (`assumed ±5 min: …` where the chip says `assumed`, W9; the window as the chip writes it, W11; layout.ts `uKeyPlan`),
  titled `The wash over a row's label band: within the assumed ±5 min of the birth time a boundary can fall anywhere
  under it; each band's title gives its dates`. It gives no day figure: a symmetric `rate × U` is never shown (C44),
  and the prototype's `±15m: boundaries ±57.7 d` wrote one. It is drawn wherever the chip gives a figure (a known
  time, U > 0), so it never comes or goes as the bands land (C62); none at U = 0 (`U exact`) or under an unknown time
  (no chip, no band). The caption and the gocara legend end 16 px or more before its swatch: the ladder above tries
  each of its rungs against that edge, then the key's short form (the swatch and the window as the chip writes it,
  `±5 min` or `assumed ±5 min`, its title the same words); where even that meets the legend (never at the card's widths, 744 px of time field and up; a
  narrower drawing) the key is not drawn and is named in the card's note and the summary, `the ±U key, ±5 min: where a boundary
  can fall` (ruling C21, as the all-three pointer, §2; the scene's `uKeyLeft` count). At 1440 and at 1280 the full
  words stand from the running MD's window (the e2e reads `assumed ±5 min: where a boundary can fall` at both, runs
  S18-w3-r2 to r4); the short form only where the gocara legend's last rung, or a now pin that pushes the legend or
  the key, leaves the legend less than 16 px before the full words' swatch (**delta, S18 review 1 item 21**: this
  line said the 1280 width takes the short form, which the drawing never did). river.test.ts
  "C73: the ±U key stands at the caption band's right end …"; e2e "C73: the ±U key …". The title-row chip stays (C73). Before C73 the band ended at the legend and the wash had no key
  (S18 reviews 0 to 2).
- Gocara lanes Ju (186.5) and Sa (213.5): a 10 px bar per span, filled for occupying X, outlined for aspecting it
  (shape, not colour alone), the sign abbreviation where it fits. The span at the view instant always carries its sign:
  inside it where the label fits clear of the now pin, else right-aligned to its end, else just right of the pin's stem
  (4 px), else just left of it (a span under the pin lost its label, so the running sign was the one a reader could
  not read). An empty lane says
  `no relation to X in view` (+ ` after birth` when the view holds birth) → `none in view after birth` → `none`.
- The double-transit bracket at 245.5 (`both`), GO3's spans.
- With an opt-in row shown (§11.3): the section's opening, 6 px under the bracket's row (249–255) with a 1 px
  `--line-faint` rule at 251.5 from the time axis to the drawing's end (the caption band's rule, `br-cap-r`), then the
  82 px blocks from 255; the bottom axis below the last.
- Ink across `Periods · Bhāva`: the row and lane keys `--text-2` (as `.tl .lane-l`, the prototype's `.row-k`) and the
  now label `--accent` (as `.tl .now-t`, the prototype's `.now-t`); they were `--text-3` and `--text-1`, so the same key
  and the now label changed ink with the segment (e2e "the row keys and the now label in the Periods lanes' ink …").
- Axes: the top axis (the now label, the birth line, the balance, the scale `1 px = n d`, year ticks) and the bottom
  axis (`age`, the age at the pin, birthday ticks). The balance chip (`Me 14y 2m 3d`, the first mahādaśā's balance at
  birth) under a picked seed whose span moves the first mahādaśā's end (model/dashaCandidates `seedBalanceOpen`, as the
  Daśā view's fact line reads it) carries the shared Varies rule (a dotted rule under the words), the range in its title
  (`seedRangeTitle`), and the spoken list says `Birth: the balance of the first mahādaśā is Me 14y 2m 3d, which varies
  with the birth time` while the window holds birth.
  **Delta, S18 port-C review 1 item 11**: the scale stands at the axis's right end, else its left end, else in the
  first place 16 px or more from the now label and the balance (after each, then before each); with no such place
  (never at the card's widths, 744 px of time field and up) it is counted (`scaleLeft`) and named in the card's note
  and the summary, `the scale, 1 px = n d` (ruling C21). A balance with no room beside the birth line (the now label
  standing on it) is likewise counted (`balLeft`) and named, `the balance at birth, Me 14y 2m 3d`. Both were dropped
  with no word: a window twice the running MD's, birth near its start and the pin near its end, held both ends, and
  the scale was not drawn in 320 of 2,000 such instants at 904 px and 400 at 744 px (river.test.ts "the scale stands on
  the top axis at the right end, else the left, else between …").
- Hatch: before birth over the rows and the lanes; past the transits' reach (120 years after birth, the engine's
  GO1–GO3 window, which a tree's tenth Mahādaśā always runs past) over the lanes and the bracket, never read as empty.
  The spoken list likewise: a window that holds the reach says `Gocara: the transits are computed up to <date>, 120
  years after birth; after it the lanes are hatched and state nothing.` and scopes its empty lines `… in view up to
  <date>.`; one wholly past it says only `Gocara: this view is past the transits' reach (<date>, 120 years after
  birth); they are not computed here and state nothing.` (river.test.ts "past the transits’ reach the spoken list never
  says the lanes are empty"). It said `Guru in gocara: no relation to 10 in view.` there, a fact the engine never computed.

## 3. Links and words (R-P, R-I)

- Solid (`--link-solid`): the lord rules X, occupies it, or is a node with its lord (BPHS 34.16; IR-DA §3).
- Tint (`--link-tint` under a 1 px `--link-solid` rule): it casts full dṛṣṭi on X, is with the lord of X, or aspects it.
  Under Increase Contrast the tokens set `--link-tint` to `--link-solid` (tokens.css), so a filled tint would read as
  solid: there the tint body is an outline, no fill and a 1 px `--link-solid` stroke (dashed 1.5 1.5 where open), and
  the legend's tint swatch an outlined box (dashas.css, both the `prefers-contrast: more` query and
  `:root[data-contrast='more']`); the solid stays filled (shape, not colour alone, I6).
- Rail: a 2 px bar in `--text-1` (INSTRUMENTS T1-02 Link body: the negation rail is `--text-1`; `--link-solid` means a
  link that holds, §1.13) under the body when the lord also rules the 6th, 8th or 12th from X; written `L8 from 10` after
  the segment's label where it fits; the legend's key is `L6/L8/L12 from X` (**delta, S18 review 1 items 6 and 11**: it
  was `L6/8/12 from X`, whose `8` and `12` the shared rule read as plain figures, C23 below); spoken `also rules the 8th
  from 10`.
- The qualified rail (rulings C5, C31 and C54; IR-DA §5, §12 item 8). DA1's `dusthana` reason carries a `qualifier` (read
  as `reasons.find(r => r.kind === 'dusthana')?.qualifier`, never parsed from `source`): `excepted` for an 8th lord BPHS
  34.2–7 excepts (the Sun or the Moon, or a graha that also rules the 1st, 5th or 9th from X); `disputed` where the
  reason is lordship alone (the 12th lord, and a 6th lord that also rules the 1st, 5th or 9th from X, outside X;
  IR-DA §5 steps 5 and 8) and for a 6th or 12th lord in X that also rules the 1st, 5th or 9th from X (IR-DA §5 step 3:
  PD 15.1 against PD 15.5 for X's own lord, BPHS 34.2–7 against PD 15.5 for the lord of its 5th or 9th, as Jupiter at
  X = 10 of the reference chart, in Meṣa, the 12th and 9th lord from it); null otherwise. The `Link` carries the
  entry's `occupies` and `rules` beside `qual` (model.ts `linkOf`): a `disputed` reason is step 3's exactly when
  `occupies` holds, and the bhāva's own lord's exactly when `rules` holds too (IR-DA §5, C54). The rail is drawn for every such lord (the lordship is a fact); a non-null qualifier takes the qualified
  stroke of the instrument's vocabulary (§1.13 Dotted, "conditional: holds only under a named variant": the rail dotted,
  2 px round dots in `--text-1`, the line inset by the dot's radius, 1 px, at each end of its run, so the first and
  last dots stand inside the run: centred on the run's ends, they reached 1 px past them, before the period's boundary
  and left of the card swatch; layout.ts `RAIL_DOT_R`) and a small mark, a ring (r 2, 1 px `--text-1`) on the rail at
  its run's start, its stroke's left edge on the run's start (only on a run 8 px or wider, layout.ts `qualRun`: the
  ring's 5 px, a 1 px gap and one 2 px dot; the run's dots and title still carry it below that). On a ringed run the
  dotted line starts past the ring, its first dot 0.99 px clear of the ring's stroke and at least one dot long, so the
  ring never hides a dot (**delta, S18 review 1 item 10**: the dots ran from the run's start under the ring, which
  hid them, the card swatch's two first dots among them; the ring stood on a run 5 px or wider): `excepted` an open ring on the
  surface (`br-lq br-lq-x`), `disputed` a filled one (`br-lq br-lq-d`, fill `--text-1`), so the two read apart by shape
  (layout.ts `QUAL_CLS`; one ring for both said only that a qualifier stood). A rail run is one lordship, one
  qualifier, one reading and one openness. The card's rail swatch takes the same
  dotted rail and its ring, 1.5 px lower than the plain rail's (layout.ts `QUAL_RING_DROP`), so the ring's stroke keeps
  1 px clear of the 8 px swatch above it (centred on the plain rail it overlapped the swatch by 0.5 px); within the
  swatch's 8 px the ring and one dot clear of it, as any 8 px run (river.test.ts "the card: a value the birth time can
  change carries the Varies rule; a qualified rail swatch is dotted with its ring …"); and a note under that row drops
  3 px with it (layout.ts `QUAL_NOTE_DROP`, so its box clears the lowered ring by 1 px or more; this line said 2 px); the link legend adds a key for each qualifier present at X (`excepted` open, `disputed`
  filled; model.ts `qualsAt`); the tree cell's and inspector row's 6 px ring is open or filled likewise
  (`.lk-q[data-qual]`). The words name the book that names the graha, never a developer id and never `§` (C31 as C54
  amends it; model.ts `qualWords`): `excepted (BPHS 34.2–7)`; for `disputed`, by the entry's `occupies` and `rules`,
  `disputed (PD 15.1 against PD 15.5)` with both (the bhāva's own lord in it), `disputed (BPHS 34.2–7 against PD
  15.5)` with `occupies` and without `rules` (the lord of its 5th or 9th in it) and `disputed (lordship alone)` without
  `occupies`. They follow the rail's sentence in every title, the spoken list and Copy
  as text (`rules 10 and also rules the 8th from 10, excepted (BPHS 34.2–7)`), in the ring's title, and in the tree
  cell's and the inspector row's title and screen-reader text. The titles of a disputed rail (the rail's run and its
  ring, the segment, the opt-in Yoginī and Aṣṭottarī periods, the card swatch's ring, the tree cell and the inspector
  row) add IR-DA §5's reading after the words, one of its four sentences by `occupies`, `rules` and the rail's k alone
  (model.ts `qualReading`, in typographic apostrophes; a `disputed` rail never has k = 8): with `occupies` and `rules`,
  `PD 15.1 names a bhāva’s own lord in that bhāva for its good results if the bhāva is free from malefics’ association
  and aspect, says the same of a malefic that owns the bhāva, and asks that the planet be neither in depression,
  eclipsed nor in an inimical sign; PD 15.5 names the lord of a bhāva’s 6th, 8th or 12th, in that bhāva, for its
  annihilation, and a benefic’s aspect on such a bhāva for its flourishing. This graha is the bhāva’s own lord, in it,
  and rules the 6th or 12th counted from it.`; with `occupies` and without `rules`, `BPHS 34.2–7 says the lord of a
  koṇa (the 1st, 5th or 9th) gives auspicious results and the 6th lord evil ones, and makes the 12th lord’s effects
  depend on its association; PD 15.5 names the lord of a bhāva’s 6th, 8th or 12th, in that bhāva, for its
  annihilation, and a benefic’s aspect on such a bhāva for its flourishing. This graha is in the bhāva and, counted from
  it, rules both its 5th or 9th and its 6th or 12th.`; without `occupies` and k = 6, `BPHS 34.2–7 says the lord of a koṇa (the 1st,
  5th or 9th) gives auspicious results and the 6th lord evil ones, and this graha is both, counted from the bhāva; BPHS
  34’s lines for each Lagna differ, so the rail shows the lordship alone.`; without `occupies` and k = 12, `BPHS 34.2–7 makes the 12th lord’s
  effects depend on its association; the rail shows the lordship alone.` (The step-3 sentence was one before C54,
  ending `this graha is both.`, and put this spec's reading of PD 15.1 under its citation; the k = 6 sentence lacked
  `counted from the bhāva`, though BPHS 34 counts from the Lagna.) The spoken list and Copy as text carry the words
  only. The legend's `disputed` key stands for every disputed rail at X, so its title names the three words
  (model.ts `qualKeyTitle`); the `excepted` key's title is its words. The card swatch's ring stands for its grahas:
  its title is their words and reading, each graha's named where they differ. The tree cell and the inspector row
  carry the same ring (6 px, `aria-hidden`, after the cell's words); the cell's text stays the river's `data-cell`.
  Vectors (engine-derived, IR-DA §5 and §12 item 8 (b); river.test.ts "C5" and "C54"): the reference chart, Ref
  Lagna, X = 10: Ma `rules · L8 from 10` excepted (Meṣa's lord also rules Vṛścika, the 8th from it, and BPHS 34.2–7
  excepts an 8th lord that rules the 1st from the bhāva), Me `with L10 · L6 from 10` null, Ju `occupies · L12 from 10`
  disputed, said `occupies 10 and also rules the 12th from 10, disputed (BPHS 34.2–7 against PD 15.5)` with the second
  sentence (Jupiter rules Mīna and Dhanus, the 12th and the 9th from Meṣa, not Meṣa); X = 7: Su `L8 from
  7` excepted, Me `L6 from 7` and Ju `L12 from 7` disputed, Ju said `has no link to 7 and also rules the 12th from 7,
  disputed (lordship alone)`; X = 5 Ma and X = 1 Ju `disputed (lordship alone)` with k = 6; the polar state, Ref Lagna
  X = 11 and Ref Candra X = 3, Ve `rules 11 and also rules the 6th from 11, disputed (PD 15.1 against PD 15.5)` (the
  same with 3), with the first sentence (Śukra rules Vṛṣabha itself).
- The tree's `Link to X` column (one column, 160 px, shown from 1600 px; read by a screen reader below, the period
  inspector's Link rows showing it; the row's 4th cell, after Lord natal, in the DOM as on screen, so a screen reader
  and a caret read the row in the order it is seen, WCAG 1.3.2: it was last in the DOM and 4th on screen, Dasha.tsx
  `LINK_AT`; e2e step one "… read after Lord natal …" and "… every column seen in the order a screen reader reads it";
  delta to INSTRUMENTS-PORT §6.10 R11 "at 1280 the Source and Within-parent columns drop": no column drops at 1280,
  since the drop made room for the Link column there and R-P sets that column from 1600 px only, so at 1280 the Bhāva
  tree keeps the ten columns the Periods tree shows at the same width) and the inspector's rows write the river's own cell: `rules`, `occupies`,
  `node with L10`, `aspects`, `with L10`, `aspects L10`, then ` · L8 from 10` when the rail is on (`rules · L8 from
  10`, `with L10 · L6 from 10`. The inspector finds the tab's reference and X through the river's own registry (data.ts
  `noteRiverTab` when the card mounts on a chart, `useRiverTab` in the inspector): the shell's Inspector passes it no
  tab, so its rows never rendered. Joined by a bare space the cell read as one phrase, `rules L8` as "rules the 8th lord",
  `with L10 L6` as two lords); a lord with no link whose rail is on, the rail alone (`L8 from 7`: W15, a value never
  starts with `—` followed by words; it said `— · L8 from 7`), its sentence still `has no link to 7 and also rules the
  8th from 7`; `before birth`; `—`. An empty value is `—` on screen and `none` to a screen reader only (W15), the
  open case too (Varies with no link at either end: `—` with the Varies rule; it showed the word `none`). The river's label beside a segment keeps `L8 from 10` alone (the key and date before
  it are not a link word). Delta to INSTRUMENTS T1-02 Companion (request to the spec's owner).
  The column is as wide as the widest cell any chart can give, `aspects L10 · L12 from 10` with its ring (an `aspects
  L<X>` lord that also rules the 12th from X, two-digit X, whose rail is always `disputed`: it neither rules nor occupies
  X; a node rules no sign, so `node with L<X>` never carries the rail): 150.7 px in the tree's Inter 12 px with tabular
  figures, then the ring's 3 px gap and 6 px, so 160 px (151 px before C5's ring; 139 px, the prototype's widest on its
  reference charts, left `aspects L11 · L8 from 11` 4 px over once the ` · ` came in). The tree's minimum is 1190 px
  (1018 + 160 + 12), held at 1600 px without a sideways scroll.
- Never a bare ordinal or a bare `6/8/12` straight after a graha or a link verb (S18-A1); nor an ordinal one word after
  one (`Ju 2018-12 12th`; `the` and a following `from` excepted, `aspects the 5th, 7th and 9th signs from its own`), nor
  a bare house number after a link verb other than X (`rules 8`), as the frozen prototype's notation audit rejects them
  (`ORD_AFTER`, `NUM_AFTER`); the check's pattern (river.test.ts and river.mjs `BARE`) let both through.
- The promise card's values in the prototype's weights: a graha list (holds, dṛṣṭi) and the SAV figure 600; a `graha
  in house` phrase (the lord `Ma in 2`, the matter varga `L10 Me in 2`) in runs as the prototype sets it, its graha 600
  in `--text-1` and the words before and after it 400 in `--text-2` (`br-pc-r`, the prototype's `.pc-r`), one word
  space apart, the graha's text carrying the row's data and the Varies rule under the three (layout.ts `valueRuns`,
  `CardRow.runs`); a phrase (`varies`) 400; an empty value `—` as the shared None, `--text-3` 400 (`br-pc-none`, the
  prototype's `.pc-v.none`): `—` was `--text-1` and the SAV figure 400 (river.test.ts "the card’s values take the
  prototype’s weights …"). **Delta, S18 review 2 item 22**: one text took one weight, so the lord's `Ma in 2` was 600
  whole and the matter varga's `L10 Me in 2` 400 whole, one phrase in two weights on one card. A label's rail lordship (`L6 from 10`) is
  `--text-2` (`br-rl`, the prototype's `.rv-rl`), apart from the date's `--text-3`, with which it read as one phrase.
- The promise card's SAV row: its value, a 28 px bar of 0–56 with the mean's tick, and `mean 28.0`: the SAV mean
  truncated to one place (R-I). An empty value (`holds`, `dṛṣṭi`) is `—`, `none` in its title (W15). Titles count from
  `the Lagna` and from `Candra` (a proper name takes no article; `from the Candra` was written).
- The card's titles agree in number with what they list and name what every ordinal counts from (S18-A1): the holds
  row `In Meṣa: Guru (Bṛhaspati); its periods are drawn solid (it occupies 10)` with one occupant, `their periods …
  (they occupy 10)` with more (model.ts `holdsWords`); the matter varga `The 10th from the Lagna in D10; its lord
  Budha stands there in the 2nd from the Lagna (…)` (`matterVargaTitle`; under Candra `from Candra`, the varga's Moon;
  where the span leaves the varga's signs open, `The 10th from the Lagna in D10, or where its lord stands there,
  changes with the birth time …`, `matterVargaOpenWhat`). The holds row was plural with one occupant, and the varga
  lord's `stands in the 2nd` named no anchor (S18 review 2). The varga is named in the words, never as a `D10:` head:
  the spoken line puts the row's key before its title, and `Promise card, D10: D10: the 10th …` said it twice.
  river.test.ts "the card's holds and matter-varga titles …"; e2e "the card's holds title agrees with its one
  occupant and the matter varga's ordinals name their anchor" and "the spoken list says the promise card: … none
  saying its key twice".
- The relation strip in words (W17: one wording with Between the lords, model/dasha `COUNT_NAMES`): the spoken list
  says `on the relation strip, the 8th from the mahādaśā lord, a duḥsthāna`, `the 4th from the mahādaśā lord, a
  kendra`, `the 5th from the mahādaśā lord, a trikoṇa`, `the 11th from the mahādaśā lord`, `in the same sign as the
  mahādaśā lord`; a glyph's title `Me AD in Ve MD: Me is the 8th from Ve, a duḥsthāna; Ve the 6th from Me · ▾ a
  duḥsthāna (6th, 8th or 12th) (BPHS ch. 52–60; one condition among several)` (`BPHS 52–60` until review 1 item 2, §1). Delta to INSTRUMENTS T1-02's spoken format
  (`the 4th from the Mahādaśā lord, a kendra, trikoṇa or 11th` named the whole group, not the count; request to the
  spec's owner).
- Labels follow the label mode (`signName`, `pointName` as the sister instruments): the card's sign line (`Ar Aries`,
  `Ar Meṣa`, Devanagari under `hi`), the card's titles, the lane titles and the spoken list, the double transit's words
  included (`Double transit (Jupiter and Saturn both occupy or aspect 10)` in English labels, `Guru (Bṛhaspati) and Śani
  …` in IAST; the caption's, the legend's and the `both` key's titles likewise): one list says one name. The pending
  gocara lanes' labels too (model.ts `laneLabel`: `Jupiter in gocara` in English; a fixed IAST `Guru` was written).
- Numerals follow the numerals setting on every figure the card sets, through `fmt.num`: the rail notes, the card's
  title, sign line and rows (the matter varga `L10 Me in 2`), the caption, the legend and its titles, the X options, the
  lane keys' and the empty lanes' words, every title and the spoken list. Under Devanagari numerals a figure was written
  in Latin digits beside Devanagari ones in the tree. The rule line's checks (`MD years 120`, `boundaries contiguous`)
  take the setting too, as the Sandhi Ladder's do (model.ts `ruleChecks`; they were passed raw, Latin beside the card's
  Devanagari figures), and so do its tags, as the Varga Strata's (model.ts `ruleTagsIn`: the Unverified Badge's title
  names its book's year, `1993`, which was the one Latin figure of the card under Devanagari numerals, run
  S18-w3-fix1-r1; the Badge now stands in the caption band alone, its title set by `fmt.num` there, §1).
- Citations and identifiers keep their Latin digits under every numerals setting (C23; display §4.4: they are copied
  and searched as printed). `fmt.num`, the tree cell's and the inspector row's titles and screen-reader words
  (Dasha.tsx `RailQual`, `LinkCell`; DashaInspector.tsx `RiverLinkRows`) write through C23's one shared helper,
  `@shared/format` `citedNumerals`, display §4.4's rule: a citation (`BPHS 26.2–5; ch. 52–60`, `BPHS ch. 52–60`,
  `BPHS 46.195–199`, `BPHS 34.2–7`, `PD 15.1 against PD 15.5`, `BPHS 34.2–7 against PD 15.5`, `BPHS 34`'s chapter) and
  an identifier, a figure joined to a letter before it: a varga key (`D9`) and the river's lord notation (`L8 from 10`
  is `L8 from १०`, `L10 Me in 2` is `L10 Me in २`). The river's own helper, which took only BPHS and PD verses and varga
  keys, is gone (its `L८` gave the house figure the setting's digits inside the notation). The legend's key writes
  each figure as an identifier, `L6/L8/L12 from 10`, which reads `L6/L8/L12 from १०` under the shared rule (**delta,
  S18 review 1 items 6 and 11**: `L6/8/12 from 10` read `L6/८/१२ from १०`, two scripts in one notation, as the shared
  rule's identifier ends at the `/`; the request to display §4.4's owner to carry `/`-joined figures is withdrawn, the
  key now meeting the rule as it stands). `toNumerals` alone turned `BPHS 52–60` into Devanagari digits in every title,
  the spoken list and Copy as text.
- A level's name (mahādaśā, antardaśā, pratyantardaśā) is a common noun (ruling C46): it takes a capital only where a
  line, sentence, label, heading or title starts (`Mahādaśā Venus (Ve), …` as a spoken line's head, `Pratyantardaśā
  row`, a row key's title `Antardaśā`), and is lower case in running text (`the balance of the first mahādaśā`, `the
  mahādaśā lord`, the summary's `…from Lagna: mahādaśā Ve is with the lord of 10; antardaśā Me …`, an opt-in period's
  line and title `Yoginī antardaśā Siddhā (Śukra) · …`, the fold cue's `Yoginī antardaśā`, `Show the Yoginī mahādaśā
  and antardaśā rows`), as the Daśā view and the keymap write it (`the first mahādaśā began`, `its first
  pratyantardaśā selected`). Before C46 the river capitalised a level as a label before a lord's name or after a
  system's (`Yoginī Antardaśā`, the summary's `Mahādaśā Ve …`), so one view wrote both. river.test.ts "the level names
  are lower case in running prose" holds the rule over the relation words and the control row's words, and "S18 2A-4
  spoken" over the spoken list and every title and text of the drawing with the three blocks (a capital only at a
  string's or a sentence's start).
- Solids stay the exception (INSTRUMENTS T1-02 Link body). Threshold: over the generated charts of
  `test/ui/instruments/river.test.ts` (24 births, 1930–2024, five places, seed 4242), both references and X 1–12 (576
  cases a level), the share of each level's time from birth whose lord is solid by DA1 has a mean of at most 1/3, and
  is above 1/2 in at most 10 % of the cases. Measured: means 0.223 (MD), 0.218 (AD), 0.219 (PD); above 1/2 in 26, 16
  and 16 of 576.

## 4. Requests, pending series (R-R) and the cold view switch

The MD and AD rows, the relation strip (DA4, a pure function) and the card's top (OV1, in the chart) paint at once.
Each series below paints only when every request it reads has landed, until then a `PendingSeries` at its final size:

| Series (`data-pending`) | Requests | Named exception |
|---|---|---|
| `Link bodies` | DA1 `bhavaLinks` (the reference; all twelve houses, so an X change asks nothing), and while X itself is open DA1 at the reads (§8's per-fact rule) | 200 ms |
| `Pratyantardaśā row` | one DA3 `expandDashaWindow` call for the ADs in view; under the working moment's seed the tree's loader, one call per AD in view (§11.1) | 350 ms |
| `All three levels` | DA1 and the PDs of the ADs whose MD and AD lords are both solid (the treegrid's loader, §11.1); where the pointer is drawn and its span starts after birth at U > 0 (not a Lagna seed beyond the polar rule), one DA2 `dashaBoundaryEnvelope` call at depth 3 over a second either side of that span's start, for the pointer's spread (ruling C44, §2) | 350 ms |
| `Guru (Bṛhaspati) in gocara` (the graha named in the label mode, `laneLabel`: `Jupiter in gocara` in English labels) | GO1 (Ju, Sa) and GO2 for Ju, asked once `All three levels` has settled (below) | 650 ms |
| `Śani in gocara` (`Saturn in gocara` in English labels) | GO1 and GO2 for Sa, likewise | 800 ms |
| `Double transit` | GO3 (variant `x`), likewise | 950 ms |
| `Caution bands` | DA2 `dashaBoundaryEnvelope` for the window in view, one call per system drawn (§11.2), likewise | 1,100 ms |
| `Promise card` (the card's DA1 rows: dṛṣṭi, SAV, the matter varga; under Candra, or while X itself is open, the lord and holds too), where the card reads the span's ends or §8's reads; elsewhere the same rows wait as `Link bodies`, the one request they read | DA1 at the reads: where a graha's sign is open, or X itself (below; §8) | 200 ms |
| `Aṣṭottarī applicability` (the Aṣṭottarī block's Varies rule on its applicability word, §11.3; only with that row on under `rahuFromLagnaLord` where a D1 sign changes within ±U) | a trial chart (`computeChart`, `opts.trialOffsetMs`) at the middle of each other stretch of ±U | 200 ms |

The figures are INSTRUMENTS-PORT §6.10's for 2A-4, issued in this order (the DA2 call last). Engine host A answers in
the order it is asked, so the gocara calls and the caution bands' DA2 are asked only once `All three levels` has
settled, or one of its calls (DA1, the PD loads, the pointer's DA2) has failed. The caution bands' DA2 reads neither X
nor the reference, so once asked it is kept for the chart (BhavaRiver.tsx `lateChart`); a lane's GO1 and GO2 and the
bracket's GO3 are asked once the row has settled for this X and reference (`late`), or at once where the tab's cache
holds them (data.ts `cached`: asking sends nothing), so a new X or reference never blanks a band, and a lane whose
requests the cache holds paints them as soon as X's sign is known (under a new reference that is when its DA1 lands,
since the renderer reads X's sign from the engine) (**delta, S18 review 2 item 16**: `late` was kept per chart, X and reference alone, so
each first visit to an X or a reference took back the bands and the lanes it held, `Caution bands: computing` in the
spoken list, until the row settled again; e2e river.mjs `atChange`, `atRef`); **delta (S18 review 1 item 13)**: they were asked at mount, ahead of the PD loads and the pointer's
DA2, and the gocara's work (GO1, GO2 for Ju and Sa and GO3 together about 330 ms in the engine on the reference
chart's default window, against about 45 ms for DA1, the PD loads and the pointer's DA2) held `All three levels` to
405–450 ms against its 350 ms. The opt-in rows (§11.3) read the chart's own trees and paint at once, their link bodies with DA1. The e2e's cold switch (river.mjs `riverSwitch`) is
the kit's `viewSwitch` under ruling C59: each run opens the reference chart's tab afresh (`freshTab`: the Daśā view an
`<Activity>` kept goes with the old tab, so the press of `3` mounts the view and the river for the first time), the
tab's request cache emptied and the prefetcher paused (`window.__verify.cache`), the river's segment preset to Bhāva
(`window.__verify.prepare('river', { segment: 'bhava' }, open)`, its third argument the tab's `open` keys, where the
opt-in rows are kept); every series pending at the paint must be a row of this table and land within its figure, and
each row named must be pending at the paint in some run (the kit holds a series until the paint where none of the 20
saw it pending). Three switches are measured (**delta, S18 review 1 items 1, 8 and 12**: the second and third waited
on a kit hook and were never run; `prepare` now takes the open keys): the rows off, which names the first seven rows;
the three opt-in rows on (river.mjs `ROWS_ON`), the same seven; and the Aṣṭottarī state, on a chart of its own,
`E2E Astottari Chennai 0535` (23 August 1987, 05:35, Chennai: Aṣṭottarī under `rahuFromLagnaLord`, a D1 sign changing
within ±U), with its row on, which names `Promise card` and `Aṣṭottarī applicability` too, as they are pending only
there (river.mjs `CARD_READS`; **delta, S18 review 2 items 3 and 8**: every switch named `Promise card`, which on the
reference chart, its D1 signs holding within ±U, asks nothing of its own, so the kit's hold on it held nothing and
failed each run; the card's rows there wait on DA1 and name it, `Link bodies`, BhavaRiver.tsx `pendingLabel`). Before C59 the switch went to the Overview and back, a re-show of
the view the `<Activity>` kept, with the tab's entries in the cache and the prefetcher refilling them, so no named
exception was ever pending and its cold figure timed a warm cache (S18 reviews 0 to 2).

The card's rows wait for DA1 in a `PendingSeries` at their least final size (the dṛṣṭi row and the SAV row with its
mean, and under Candra the lord and holds rows above them), under the card's lines from OV1; they never appear late and
unannounced (R-R). Where a graha's sign is open within the span the birth can fall in (a picked seed's span, or ±U
about a known time) and X itself is not, the card also reads DA1 at that span's two ends (2 s inside each), for the
dṛṣṭi row's openness (§8): every graha's sign changes at most once within such a span (a seed's span lies within one
nakṣatra of the Moon, under a day; U is at most 6 h), and full dṛṣṭi on X reads the aspecting graha's sign alone, so a
dṛṣṭi set equal at both ends and at the birth holds over the span. A station that sends a graha back over a sign's cusp
within the span is the one case outside that premise. Where X itself is open (the reference's sign, §8), the card
reads DA1 at §8's reads (an unknown time's seed span's two ends while the Moon is the one graha open; each other
stretch's middle about a known time), for each fact's openness, and the links, the lord and holds rows wait for them
in their series (`Link bodies`, `Promise card`; BhavaRiver.tsx `linksHeld`); with no reads to be had, every fact is
open (**delta, S18 review 1 item 5**: §8).

Under an unknown time every request that reads an input asks the picked seed's birth with its time known,
`candidateInput(natal, row.at)` (model.ts `riverAsk`), but one: under the working moment's seed the PD row reads the
tree's own loader, never DA3 at that birth (§11.1; **delta, Port-C ruling C172(a)**). DA1, DA2 and DA3 refuse an
unknown time (IR-DA §3.1, §4), and GO3 refuses one where the Moon's sign changes on the birth date. Every seed's chart
but the working moment's is computed at that birth already; the working seed's chart is the tab's own (**delta,
Port-C ruling C165**: its requests sent the unknown input, so under seed Ketu on New Delhi 2025-10-08 the card drew no
link body, no DA1 row, no PD row and no gocara lane, and said only `Link bodies could not be computed`). A request that
fails is never spoken or drawn as running (C165): its series and every series that waits on it say `<label>: could not
be computed` (the Orrery's `standInText`) in the spoken list, the card's words and the PD row's name, and the summary
says `Daśā links to bhāva 10 from Candra: could not be computed.`; its pending hatch is dropped; and the card's note
names every such series, the link bodies and the card first, then in the table's order (spoken.ts `FAIL_ORDER`),
`Link bodies, Promise card, All three levels, Guru (Bṛhaspati) in gocara and Śani in gocara could not be computed; the
daśā tree below is the engine's output.` (spoken.ts `failedNote`; it named the first failed request only). A failed series has one name on every surface: the note names the card's DA1
rows `Promise card` when they failed, as the spoken list and Copy as text do, also where, pending, they are held as
`Link bodies`, the one request they read (**delta, Port-C ruling C172(b)**: the note folded them into `Link bodies`,
so on screen the card's dṛṣṭi, SAV and matter-varga rows went with no word, while the spoken list said `Promise card:
could not be computed`). The note's line, or its lines where its words wrap, counts in the card body's height: the
drawing is shown in what the note leaves of the body's room (`bodyMax`, §11.3 Height), so the body grows by the note
where the view leaves it room, and where it does not the drawing scrolls (§6: `.scroll`, its Tab stop and name), never
cut (**delta, Port-C ruling C172(c)**: the note took its 20 px from the drawing's box, which neither grew nor
scrolled, so the age row and the foot of the double transit's brackets were cut off and out of the keyboard's reach).
What waits on what: the links on DA1 and, while X itself is open, on DA1 at the reads; the card's DA1 rows on both;
the all-three row on DA1, its PD loads and the pointer's DA2; a gocara lane on its GO1 and GO2 and, under Candra, where
X's sign is DA1's alone, on DA1; the bracket on GO3; the caution bands on their DA2. The tree's `Link to X` cells and
the period inspector's Link rows read the same state (data.ts `useRiverLinks` `failed`) and say `could not be
computed`, never `computing`. river-working-seed.test.ts; e2e dashas.mjs "the working seed's River …" (each Link to
10 cell and inspector row equal to the River's link for its period, T-EQ, C172(e)), and river.mjs "a failed series …"
(DA1 and the double transit's GO3 forced to fail in the app through the kit's `window.__verify.cache.fail`, IK §13,
C172(d): the failed series' hatch gone, their words, the note naming each, the body scrolling rather than cut).

The transits are asked for the window in view from birth, snapped out to a power-of-two span (a pan inside it asks
nothing new), at most 120 years from birth; never the 120-year call on the default view. The prefetcher asks DA1 and
the default window's GO1 and GO2 while the tab's lanes are on Bhāva and its birth time is known.

## 5. Rungs (A1)

A row's median segment width in view decides its rung: `label` (≥ 24 px, kept to 22), `fill` (≥ 2 px, a midline kept
until 3), `mid`: a 1 px midline with `below resolution · zoom in`. On a labelled row a segment narrower than its key is
fill only, its `<title>` its words. The PD row's rung is estimated from the ADs in view (median AD × 16/120); on its
midline no PD request is made. The rungs carry their hysteresis across renders.

## 6. Keys, focus and selection (T-LINK, T-A11Y)

- The drawing has one Tab stop (IK): the rows, one roving stop (the selected period's row: a Viṃśottarī row, or an
  opt-in row while its blocks are shown, ruling C45; the targets in the drawing's order, the Viṃśottarī rows first,
  layout.ts `optRowKey`). A focused row's field the drawing takes away (its row gone to its midline: `−`, a drag)
  gives the focus to the roving row, never to the page; so do rows that change under a focused row other than the
  roving one. The focus is read from the page at each commit, never from focus or blur events, which Chromium does not
  fire in a window that is not focused (the e2e's quiet window, and a reader's second window): the row the focus was
  on, kept after each commit, is moved from only where it is gone and the page's focus is on `<body>`, so a click on
  the page or Tab to another control is never undone (model.ts `rowFocusTo`; river.test.ts "the row focus is read from
  the page at each commit …"; e2e river.mjs "zoomed out by − alone, from the PD row's field …"). An events flag
  (`rowFocused`, set on focus) was never set in that window, and the focus fell to `<body>` there. A selection below
  the PD level (`↓` on the PD row selects a sūkṣmadaśā) stays on the PD row (model.ts `vimRowOf`: level 4 is row 2;
  the selected key, wash and bar stand on the PD row, the focus stays on it and `↑` goes back; e2e "↓ on the PD row
  …"); the roving stop lost its row there. The all-three pointer and
  the card's title are pointer targets only (`tabindex="-1"`); their keys are the control row's: the `All three` caps
  `⇧A` (the last span) and `A` (the next), buttons that work with D29's single keys off, where `A` / `⇧A` do not, and
  the X picker, on which Enter sets the bhāva focus of the X it shows (a choice sets it too). The pointer and the title
  were once said to be stops of their own, but the roving index gave them `tabindex="-1"`, so their key handlers never
  ran. While the drawing scrolls (§11.3 Height) its scroller is a Tab stop before the rows (`role="group"`, named with
  its keys, `The drawing, scrolled: Page Up, Page Down, Space, Home and End scroll it`; it named Page Up and Page Down
  only), its 2 px focus ring in `--accent` drawn by an overlay after it in the body's column (dashas.css `.br-ring`,
  `aria-hidden`, no pointer events; the river sets its height and margins), whose box stands 2 px out past the
  drawing's left, right and bottom edges and is level with its top, outlined at offset 0 while the drawing has the
  keyboard's focus (`:focus-visible ~ .br-ring`; the drawing's own outline is off): so the ring's inner edge lies 2 px
  clear of the drawing's left edge, where the block labels' words start, and its outer edge 2 px above the top, under
  the control row's legend, all in the card body's room, which reaches 4 px past the drawing left and below and 10 px
  right (the margins give it back). A ring inside the edge ran over the block labels' first letters and under the
  sticky top axis; one on the edge touched those letters' antialiased ink; an outline 2 px out all round
  (`outline-offset: 2px`) crossed the legend's descenders (review 3: 2 px over the control row). e2e "the scrolling
  drawing is a Tab stop …" holds the name, the ring on or outside every edge, inside the body, 2 px or more from every
  text the drawing shows and under the control row's legend and caps, and each key: `Page Up` / `Page Down`, `Space`,
  `Home` / `End` scroll it (Page Down, Home, End, Page Up back from the end, Home, Space), so the rows past the body's
  room and the age axis are reached by keyboard (the arrows stay the explorer's); Space on a row inside it selects and
  scrolls nothing, and the drawing's ring is off while the row has the focus.
- A click on a row selects the period under the pointer (the tree's row and the period inspector follow); Enter or Space
  on a row selects that row's period at the view instant, or at the window's nearer end when the instant is outside it,
  whether or not the row holds the selection (it re-selected the row's selected period, so from the roving stop, the
  selected level's row, it did nothing). The row's name ends `Enter or Space selects the period at the view instant`
  (it named Enter only; e2e "Space on the row selects …"). The PD row while DA3 is on its way is named `PD row:
  Pratyantardaśā row: computing` (its pending label, no key) and Enter or Space there selects nothing; it promised a
  period (spoken.ts `rowName`; river.test.ts "a row whose periods are on their way … names no key"); once DA3 could not
  be computed, `PD row: Pratyantardaśā row: could not be computed` (C165, §4). A row with no
  period at the view instant (before the birth, or after a shorter opt-in system's tree ends) says so on Enter or
  Space, as its arrows do: `The Yoginī MD row has no period at this instant` (model.ts `rowNoPeriod`, which
  `rowArrowMiss` says for a row; **delta, S18 port-C review 2 item 26**: Enter and Space were silent there;
  river.test.ts "an opt-in row’s arrow that selects nothing says so …"). A tree row, the
  time bar or the view bar's keys select it in the river (its outline and wash); a period off the window is brought
  into view (a SHIFT).
- The opt-in rows' periods are selectable as the main rows' are (ruling C45: a drawn period never leads nowhere). A
  click on an opt-in row selects its period under the pointer, and Enter or Space its period at the view instant, the
  row's name the main rows' (`Yoginī MD row: …, Enter or Space selects the period at the view instant`, with
  the selected period said as the block says it). The period becomes the Daśā view's focus: the wash, outline and
  accent key fall on its own row (layout.ts `RiverSel`, the row's top `optTop(k) + OPT_ROW_Y[lvl]`), and the period
  inspector shows it with its Link rows read as the river draws it (Yoginī by her graha, `her graha Śukra rules 10`;
  Aṣṭottarī by its lord; Cara by its sign's lord and occupants, `charaSay`, Varies wherever `charaVaries` holds; MD and
  AD only, the levels the river draws; model.ts `periodLink` with `OptLinkFacts`, data.ts `useRiverLinks`). The tree
  shows its own system, so nothing in it opens or scrolls (Dashas.tsx `focusPeriod`: `ancestorsOf` matches by key and
  time, so a Viṃśottarī MD of the same graha opened); the system control's tree of that system reveals it. Before C45
  the opt-in rows had no target: their periods could be read but not selected. A selection by a key is said in the
  polite live region (the explorer's grammar); a click's is not (the inspector shows it). river.test.ts "C45: an
  opt-in row is a stop …" and "C45: an opt-in period's Link rows …"; e2e "C45: …".
- On a Viṃśottarī row `←` `→` sibling, `↑` `↓` level, `N` now (the explorer's). On an opt-in row the arrows are the
  river's (the explorer steps the Viṃśottarī tree): `↑` `↓` the row above or below, its period under the selected
  period's anchor (the view instant inside it, else its start), `←` `→` the system's period before or after at that
  level, each selected and said; and while the opt-in rows are shown, `↓` on the deepest Viṃśottarī row drawn goes on
  to the first opt-in row (the explorer's `↓` there selects a period no drawn row holds; the tree and the view bar's
  Level control keep it). Where an opt-in row's arrow has nowhere to go it says why, as the Viṃśottarī rows do, and
  moves nothing: `No earlier period at this level` or `No later period at this level` at the system's first or last
  period, `No row above` or `No row below` past the first or last row, and `The Aṣṭottarī AD row has no period at this
  instant` where the row above or below holds none under the anchor (model.ts `rowArrowMiss`; **delta, S18 review 2
  item 25**: these arrows did nothing and said nothing; river.test.ts "an opt-in row’s arrow that selects nothing says
  so …", e2e "C45: …"). Each is the keymap's `river.rows`. `[` `]` the previous or next boundary at the deepest drawn
  level, an event stepper (ruling C74: INSTRUMENTS §1 I5 holds): it sets the tab's instant to the last boundary before
  it or the first after it, and the window follows to keep it in view, a SHIFT that centres the boundary with the
  window's span kept, only where the boundary is not inside the window (model.ts `boundaryStep`, `followWindow`; as
  the Gocara Strands' `Event [ ]`). The now pin and its label, the time bar's `at …` (the kit's InstantChip) and the tab's
  other instruments follow the instant (the tree's running rows stay the periods running now, as the explorer's), and
  `N` puts it back to now: the Daśā view's `N` and its Now button call the bus's `toNow` as they select the running
  period (Dashas.tsx `focusNow`; the shell's request: the keymap's `instant.now` yields to the view's own `N`), as the
  time bar's Now does. The levels are read deepest first: the PD row's boundaries while the instant lies within the PDs it holds
  (those of the antardaśās in view, §11.1), else the AD row's, else the MD row's; a step from an instant the window
  was panned away from, past the PDs the row holds, reads the antardaśās. Before C74 `[ ]` centred the boundary after
  the window's middle and left the instant where it was (a delta to I5, open to ruling as S18 item 86); `+` `−` zoom
  (×2, one month to the whole life) about the selected period's middle when it meets the window, else
  the view instant when the window holds it, else the window's middle, the anchor keeping its place (`zoomAnchor`;
  about the middle, `+` from the running MD's window left the now pin and the selection out of view); `A` / `⇧A` the next / last all-three span (its PD selected).
- A key or cap of the control row says what it did in the polite live region, whether the focus is on a row or on the
  cap. `+` `−` and the Zoom caps (model.ts `zoomStepSay`): the window they moved to, `Window 2024-10 to 2027-02, 2.3
  years` (its ends' `yyyy-mm` as the time axis writes them; its span in years to one place, truncated, from a year up,
  else in whole days, `Window 2026-11 to 2026-12, 30 days`; `the whole life` where it spans the tree), or why it did not
  move: `+` at one month `No zoom in: the window is one month, the narrowest`, `−` at the whole life `No zoom out: the
  window is the whole life`. `[` `]` and the Boundary caps (model.ts `boundaryStepSay`): the instant they set and the
  period that starts there, `Instant 2026-03-14 05:12, where Ve › Su › Ma begins` (the time bar's date and time; the
  deepest period read that starts there, its path as the tree writes it; `where the last mahādaśā ends` at the tree's
  end, where no period runs, and the summary says `Daśā links to bhāva 10 from Lagna: no period runs at the view
  instant.`; it said `from Lagna: .`, run S18-w3-r1's T-A11Y with the instant past the tree), or why the instant did not move: `No earlier boundary: the instant is at the first mahādaśā’s start or before
  it`, `No later boundary: the instant is at the last mahādaśā’s end or after it`. A boundary outside the
  range the tab's instant holds, [1800-02-01 00:00, 2399-12-01 00:00) UT, is refused by the bus (ruling C90; daśā
  boundaries reach past it, 2404-08-20 for a chart dated 2399-11-30, 1793-10-17 for one dated 1800-02-01):
  `setInstant` returns false and the kit's status item says the range (`DATE_RANGE_MESSAGE`), so the instant and the
  window stay where they were and the River says nothing of its own, never a second message (model.ts `boundaryMove`,
  which the keys and the caps call; river.test.ts "C90: a boundary step the tab bus refuses …", which asserts the
  window kept and no words; **delta, S18 port-C review 1 item 16**: the test read `boundaryGo` alone, and the window
  kept and the silence were the component's, unasserted). The figures follow the numerals
  setting. Before, the keys and caps moved the window in silence (S18 review 2; the Sandhi Ladder says `Window …` the
  same way, the host `No later period at this level`), and before C74 `[ ]` said the window they moved to. A cap at
  its end (Zoom `−` at the whole life, `+` at one month; All three with no span) is `aria-disabled`, never `disabled`,
  so it keeps its Tab stop and its press, and says why nothing moved as its key does: the zoom's words above, `No
  all-three span: no period of this life links to 10 at every level`, or `All three levels: computing` (the kit's
  pending words, `pendingText`) while the spans are on their way (model.ts `stackMissSay`; **delta, S18 review 1 item
  23**: a press on such a cap did nothing and said nothing; this line said `pending`, which the card never said).
  river.test.ts "zoomStepSay …", "C74: boundaryStep …" and "the keys' no-ops …"; e2e "the zoom keys say the window
  they move to …", "C74: ] and [ set the tab's instant to the next and the last boundary …" and "at the whole life −
  and the Zoom out cap, and at the tree's start [ and the Boundary [ cap, move nothing and say why in the polite live
  region …".
- The X picker (a choice, Enter on it, or a click on the card's title) sets the bhāva focus (Overview fills it if visited): from the
  Lagna the D1 bhāva X (`ov-D1`), from Candra the Candra lagna chart's house X (`ov-moon`, the Rāśi of X's sign
  counted from the Moon), each with its lagna sign 1-based as the selection model reads it (model.ts `xFocus`; the
  0-based sign focused the sign before X). Under an unknown time Ref is Candra, so the focus never reads a seed's Lagna
  (R-K).
- `A` / `⇧A` step from the span that holds the selected PD while the window shows that span, else from the window's
  middle: `A` the first span that starts after it, `⇧A` the last that starts before it, wrapping (model.ts `stackStep`).
  Stepping from the middle alone went wrong once a span was reached: the window then fits the span's AD, whose middle
  lies past the span's start, so `⇧A` gave the same span again and `A` skipped any span between the two. They select
  the span's first PD from the PDs the spans were read from (the PD row in view may not hold it) and the window fits
  its AD; the selection does not re-centre the window.
- Plain keys obey D29: with single-key shortcuts off, `[` `]` `+` `=` `−` `A` `⇧A` do nothing on a row and the control
  row's caps (Boundary, Zoom, All three) still act (e2e "D29: …"). The arrows are not plain keys (D29 covers letters
  and digits, plan-final.md, as `chart.cells`): the view's ← → (sibling) and ↑ ↓ (level) and the opt-in rows' arrows
  act with single keys off (**delta, S18 review 1 item 17**: the view's arrows were gated with the letters; e2e "D29:
  with single-key shortcuts off the Daśā view's arrows still act …"; Dashas.tsx). The way to the next span is said as the keys stand
  (model.ts `stackHint`): the all-three pointer's title, its target's name and the spoken list's all-three line end
  `(press A)` / `(press A with ⇧)` (`with Shift` in the spoken list) with single keys on, and `(the Next span button
  under All three)` / `(the Last span button under All three)` with them off; they said `press A` with the key off
  (river.test.ts "D29: the way to the next all-three span …"; e2e "D29, single keys off: …").
- Wheel with ⌘ or Ctrl zooms about the pointer; a horizontal wheel or a drag pans (SCRUB). The wheel is a native
  listener on the card, not passive (BhavaRiver.tsx: React adds its `wheel` listener passive at the root, so the
  `preventDefault` of an `onWheel` prop did nothing, and a ⌘-wheel over the scrolled drawing zoomed and scrolled it at
  once, the rows moving under the pointer). Over the drawing a ⌘ or Ctrl wheel zooms and nothing scrolls; a mostly
  vertical wheel without a modifier scrolls the drawing (or the page) as the browser does. e2e "⌘-wheel …" holds it
  with the opt-in rows shown: the window narrows and the scroller's `scrollTop` is unchanged.
- The keymap's `Bhāva River` group (the Shortcuts sheet, after Varga Strata in the view bar's order of the hosts):
  `river.boundary` `[` `]` (`The instant to the previous or next boundary at the deepest drawn level, the window
  following`; C74, before which it read `The window to …`), `river.zoom` `+` `=` `−` (`=`, the `+` key unshifted, zooms in
  as the card's handler has always taken it; the sheet left it out), `river.allThree` `A` `⇧A` (gated, D29), `river.select` Enter or Space
  (on a row, its period at the view instant; Enter on the X picker, the bhāva focus), `river.rows` the arrows on an
  opt-in row (C45, not gated: the arrows are not printable) and `river.scroll` Page Up, Page
  Down, Space, Home, End (the scrolled drawing's own keys while the opt-in rows are shown, the browser's scrolling; the
  sheet listed neither Space on a row nor these). river.test.ts "the keymap's Bhāva River group …" holds the group's
  chords, the gated three read from the card's own key table (model.ts `RIVER_KEYS`, which the handler dispatches by),
  so a key the handler takes and the sheet leaves out fails it (**delta, S18 review 1 item 24**: the test listed the
  chords by hand and could not fail when the handler and the sheet parted). The control row's groups, in order: `Rows`,
  `Boundary` `[` `]`, `Zoom` `−` `+`, `All three` `⇧A` `A`, each the same distance from the next (from the last
  control's edge to the next label).

## 7. Motion

- Window steps (zoom, the window following a boundary step out of it, all three, a selection brought into view) are
  SHIFTs over `--dur-shift`; the instant a boundary step sets moves the now pin at once.
- An X or Ref change: the new scene is committed at once and the link bodies it changes cross-fade, the old out over
  the new in, over `--dur-fast` (120 ms; INSTRUMENTS T1-02 Motion: `link bodies cross-fade --dur-fast, the promise card's
  text snaps`) in the motion layer. The fade is keyed by the body as drawn (layout.ts `bodyKey`: its kind, class and
  geometry, its title and data left out): a body both scenes draw alike stands at full opacity throughout, and a change
  that moves no body draws no fade (`sameBodies`; Ref Candra on a chart whose Moon is in the Lagna's sign). Every body
  faded over `--dur-shift`, so the unchanged ones dimmed to half at mid-fade (motion strips x-7, x-10, ref-candra;
  river.test.ts "a body both scenes draw alike stands at full opacity …"). Where the change's bodies are on their way
  (DA1 for the new reference), the bodies on screen stand, undimmed, in the motion layer until they land (or the request
  fails), and the fade is decided then against them: none where the new bodies are drawn alike, else the cross-fade
  from the held bodies. Deciding at the change compared the old bodies with none and faded them out, so a Ref change on
  a chart whose Moon is in the Lagna's sign dimmed every body and brought it back (motion step "ref-candra on E2E River
  Chennai 1987: the bodies are the Lagna's …, so none is dimmed …").
- A fade frame stands in for the static layer and the state layer both: the latest scene's static marks, then the
  selection's wash and bar as the committed scene draws them over the static layer. Over the state layer, the frame's
  static marks covered the selection's 2 px bar, so the frame at p = 1 differed from the cold render there (motion
  strips ref-candra and ref-lagna at p = 1, 368 px over `br-sel-bar` and `br-cur-o`; C24). Every frame is drawn from the latest scene, so a series that lands mid-fade
  (GO2 and GO3 for the new X) shows in the frame on screen at once (it was drawn from the scene of the X change, the
  lanes empty to the fade's end); the first frame is drawn before the paint, so the committed scene never shows alone
  first.
- The fade frame keeps the static layer's order (layout.ts `fadeMarks`): the marks before the first link body, the old
  bodies fading out, the new bodies fading in, then every later mark (the now pin, the knock-out chips) where the
  static layer has it. At p = 1 the frame is the committed static marks, in order and opacity, so its raster is the
  cold render's (C24). The frame once set every body after every other mark, so mid-fade the bodies crossed the now pin
  and the p = 1 frame differed from the cold render in the pin's column (motion strips x-7 and x-10).
  A link body's every mark carries `br-lb` (layout.ts `LINK_BODY`), so the fade finds the rows' bodies by class, never
  the lanes' perforations or the all-three row's dots, which take the same drawing classes.
- The fade takes the link bodies only (layout.ts `isLinkBody`): the solids, tints, rails, perforations, dots and the
  qualifier rings on the rails; the promise card's swatches (`br-pc-sw`) snap with the card's text (INSTRUMENTS T1-02
  Motion: the promise card's text snaps), so a swatch never shows the old X beside the new row's words.
- Reduced motion: each is one discrete frame; pan and zoom by pointer unchanged.
- The motion strips (river.motion.mjs) run under Playwright's clock paused 1 s past a minute boundary of the page's
  clock, so the app's minute tick (state.tsx `NowProvider`) never falls inside a strip; in a partial run without
  `dashas-clock` (which installs the clock and reloads, so the tick's timer is the clock's) they start only after the
  tick's timer set before the clock was installed has fired, on the real clock. The now pin, and the gocara legend kept
  clear of it, move with the tick: one between a strip's last frame and its cold render failed the comparison (S18 fix
  1, the second motion run: `ref-candra` on E2E River Delhi 2000, the legend's `br-trs` swatch 5.6e-5 px apart, the pin
  with it, now 38 s later in the cold render).

## 8. States

- Unknown time: the S4 candidate chooser replaces the panel and the tree until a seed is picked; the river then draws
  that candidate's tree, every request asked at the seed's birth with its time known (§4, C165) but the working
  seed's PD row, which reads the tree's own loader (§11.1, C172(a)). There is no Lagna (INSTRUMENTS T-STATE; R-K: the seed's birth is one moment of a span the
  Lagna sweeps through, so its Lagna would be a guess): Ref is forced to Candra, the Ref control says `Candra` with no
  choice, and the card says `Candra: the birth time is unknown, so there is no Lagna`, its title `(a picked seed holds
  the Moon to its nakṣatra, never the Lagna)`: a seed fixes the Moon's nakṣatra lord, and a nakṣatra can cross a sign
  (model.ts `lagnaOff`, `FORCED_UNKNOWN`). The tree's `Link to X` column and the period inspector's Link rows read the
  same reference (data.ts `useRiverLinks` takes the tab's chart). The seed's span holds the Moon's sign and each
  graha's or leaves one open (unknown-time UT-6.4: the seed's `bodies.<P>.sign` keys, the day's where it has none;
  model.ts `openSigns`, `riverOpen`). W8, W14: a fact is marked where it varies and never where it cannot, per lord
  (model.ts `linkOpen`): when X is open (the Moon's sign open: `10 depends on birth time within the seed's span`) a
  lord's link is open where DA1 at the reads gives it another link (another tier, reason, rail, qualifier, node pairing,
  `occupies` or `rules`; model.ts `sameLink`), or where no reads can be had; otherwise a lord's link is open when its own
  sign is, or when L_X's sign is and the link shown can turn on a flag that reads it (all but `rules`, `occupies` not
  by a node with L_X, and a graha's `aspects`). The reads while X is open: under an unknown time the seed span's two
  ends (2 s inside each), only while the Moon is the one graha open (every graha's sign changes at most once within
  the span, §4, so a link equal at both ends and at the birth holds over it; with another graha open too, no reads, and
  every link open); about a known time the middle of each stretch of ±U between the engine's D1 changes (model.ts
  `riverOpen` `reads`). The card's lord, holds and dṛṣṭi rows likewise compare L_X and its house, X's occupants and
  the full dṛṣṭi set at the reads (model.ts `cardOpen`); the opt-in rows' links take each lord's openness (`optOpen`).
  **Delta (S18 review 1 item 5)**: every link and every card row was marked open whenever X was, the facts that hold
  over the span among them (Chennai 2000-01-16 12:00, time unknown, seed Sūrya JD 2451559.9859–2451560.2708, X = 1
  from Candra: the Moon enters Mīna within the span, and DA1 at both ends and at the birth gives Su, Mo, Ra and Ke the
  same link; river.test.ts "X itself open …"). Only those
  lords' bodies are perforated or dotted, their swatches on the card, the all-three spans they stand in and their tree
  cells and inspector rows (the Varies mark); the card's `--caution` line names the grahas (`Su changes sign within the
  seed's span`), the reason in its `title` and the spoken list (`Links drawn dotted: …`). The relation strip's count
  of an AD whose MD or AD lord's sign is open carries the Varies rule (a dotted rule under the glyph), `varies with the
  birth time: …` in its title and `, which varies with the birth time` in its spoken line, as Between the lords marks
  the pair (model.ts `relationOpen`). Vector (engine-derived, river.test.ts "seed Sūrya"): Chennai 2025-08-17, time
  unknown, seed Sūrya JD 2460904.2708–2460904.4645, `bodies.Su.sign` the one key open; X = 10 from Candra is Kumbha
  (L_X Śani); the engine's charts at 00:05, the seed's middle and 04:35 give every lord but the Sun the same link and
  every MD–AD count without the Sun the same count, and the Sun's link and some of its counts change: only the Sun is
  marked. The spoken summary says `The birth time is unknown: these periods are for a birth at <the seed's birth>, …`
  and `Over the seed's span every boundary can fall up to N d earlier or M d later` (`up to N d either way` where they
  are equal), never that the time is exact; the all-three pointer carries the same sides (`next 2047-10 −N d / +M d ›`,
  `±N d` where equal; C44): N is the distance from the tree's first mahādaśā end back to the engine's earliest end over
  the span and M on to its latest (UT-6.3 `md1EndEarliest`, `md1EndLatest`; every boundary follows that end by fixed
  lengths), each in whole days rounded up (model.ts `seedSpread`; it was the larger of the two, said `±`).
  The card's SAV of X (the Lagna is one of its contributors) and its matter-varga row read `varies` / `with birth time`
  where the span leaves `ashtakavarga.sav.<X's sign>`, or the reference's or the lord's `vargas.<K>.<P>.sign`, open.
  The card's other rows are decided from the engine's facts, never from the grahas they list (W8: an open graha that
  enters or leaves X's sign, or its dṛṣṭi on X, leaves a listed value changed): `lord` is open when L_X's sign is;
  `holds` when the span leaves X's occupants open (`vargas.D1.occupants.<X's sign>`; under ±U, X's sign is one a graha
  takes in the engine's D1 `vargaCells` within ±U); `dṛṣṭi` when DA1 at either end of the span (§4) gives another full
  dṛṣṭi set. Under an unknown time the holds row lists X's grahas in graha order (Su Mo Ma Me Ju Ve Sa Ra Ke; ruling
  C80: a degree order the day can reverse is not a birth fact), its title stating the basis where two or more stand
  (`; graha order: birth time unknown`, `GRAHA_ORDER_TITLE`; model.ts `holdsOrder`); under a known time by degree, as
  the engine lists them (**delta, S18 review 1 item 4**: it listed them by degree under an unknown time too; vector,
  engine-derived, river.test.ts "C80 …": Chennai 1987-08-23, time unknown, seed Budha, Ref Candra, X = 2 in Siṃha holds
  `Su Ve Ma Me` by degree at the seed's birth and `Ve Su Ma Me` 2 s into its span, `Su Ma Me Ve` in graha order). Each open value, `varies` included, carries the shared Varies rule (a dotted `--text-3` rule 3 px under
  its words, as the Kakṣyā Field's), the reason in its title (`… varies with the birth time: Su changes sign within the
  picked seed's span …`); the swatch keeps its own meaning (dotted where a listed graha's link can change). Vector
  (engine-derived, river.test.ts "the card’s rows: holds, dṛṣṭi and lord are marked exactly where …"): §8's seed Sūrya, Ref Candra (the Moon in Vṛṣabha): X = 3 (Karka)
  holds `Me` open (the Sun enters Siṃha within the span: `Me Su`, then `Me`), X = 9 (Makara) dṛṣṭi `Me` open (`Su Me`
  then `Me`), X = 4 (Siṃha) lord `Su` open; over twelve instants of the span every row the engine changes is marked and
  every other row is not.
  The noon scan (R-K) runs on the tab's chart over the card, the inspector and the tree (the companion).
  The seed's dates (R-K, W8; IK.md §9). Every boundary of the seed's tree follows the first mahādaśā's end by the
  tree's own lengths, so over the seed's span it moves as that end does: from the tree's instant by the engine's
  earliest and latest first end less the tree's (model/dasha `seedShift`). No date of a boundary is said as known.
  The spoken list, a segment's and a row's names, the all-three spans' and the pointer's titles say a span as the
  months each end can fall between, in the labels' month form: `starting between 2011-08 and 2011-12, ending between
  2014-10 and 2015-02` (`in 2011-10` where both fall in one month; model.ts `boundarySaid`, `spanSaid`). A label's
  date and the pointer's date are drawn in the Varies mark (greyed, the dotted rule under the date alone, the months in
  the title with `varies with birth time`), and the summary names a pointer it has no room for by its months. The
  tree's Start and End cells and the period inspector's Starts, Ends, Derivation instants and Next changes are in the
  shared Varies mark, titled `The birth time is unknown: over the span of seed <name> this boundary falls between
  <date> and <date>, and it changes with the birth time.` (Dasha.tsx `boundaryVary`, `BoundaryDate`). The noon scan
  registers each start and end of a period in view, of an all-three span in view and of the pointer's span
  (`boundaryInstants`, the kit's `noonInstants` printing the months), so the e2e holds every scope to it; it sets
  aside as dates no birth time moves the view instant's label, the transits' dates (Guru's and Śani's spans, the
  double transit's, the transits' reach) and the birth's own date. Not set aside: the axis's ticks, whose month form
  at the deepest zooms reads as a boundary's month (state coverage reads the default window, in years). **Delta, S18
  review 1 items 1, 8, 15**: the river and its companions printed every boundary as a known date under a picked seed,
  and the scan registered none. Vector (engine-derived, river.test.ts "under a picked seed every boundary moves …"):
  the E2E Chennai 1987 chart, time unknown, each Viṃśottarī seed: the engine's trees 1 s inside each end of the
  seed's span move every antardaśā boundary by their first end's shift to within 1e-6 d, inside `seedShift`; the
  spoken list then says each as its months and the kit's `scanInstants` finds none, where the known time's dates are
  found.
  The words said for a boundary follow (R-K; **delta, S18 port-C review 2 items 3 and 12**: `[` `]` and the selection
  said each boundary to the minute, as known): `]` and `[` say the instant they set, the tab's own, and the boundary
  there for the seed's birth with the months the span moves it between, `Instant 2026-03-14 05:12, where Ve › Su › Ma
  begins for the picked seed's birth; over the seed's span it begins between 2025-11 and 2027-06` (model.ts
  `boundaryStepSay` with `boundarySaid`); a period said after a key moves the focus (A, ⇧A, the rows' arrows, Enter and
  Space, the tree's keys) says each end as the dates its Start and End cells' titles give, `Antardaśā Ketu, Venus:
  starting between <date> and <date>, ending between <date> and <date>` (Dasha.tsx `spokenPeriod` with `boundaryVary`;
  Dashas.tsx `focusPeriod`); the card's note and the summary name a balance at birth they had no room for with `,
  which varies with the birth time` where the span moves it, as the spoken list's `Birth:` line does (model.ts
  `leftOutNames`). river.test.ts "C74: boundaryStepSay …", "a period said after a key moves the focus …", "the card’s
  note takes the kit’s left-out ladder …"; e2e "R-K unknown time: ] and A say the seed's boundaries as the dates they
  can fall between, never as known …".
  Every value worked out from the boundaries moves with them (R-K, W8; **delta, S18 port-C review 2 items 1 and 13**:
  the tree and the inspector printed them as known while the dates they come from were marked): the tree's Age at
  start, its Status (`past`, `running`, `NOW`, a countdown) and now's place on its span bar; the period inspector's NOW
  tag, its Starts and Ends countdowns, `% elapsed`, Remaining, the elapsed bar, and Next changes' countdowns. Each is
  the value for the tree's own birth, in the shared Varies mark where its forms at the shift's two ends differ, titled
  `The birth time is unknown: over the span of seed <name> it is <form> at the earliest boundaries and <form> at the
  latest, and it changes with the birth time.` (Dasha.tsx `ShiftedValue`, `BoundaryVary.derived`; a phase says `this
  period is running at the earliest boundaries and still to come at the latest`). Each only moves on as the boundaries
  do (an age, a phase, a countdown, a share, now's place), so the two ends hold every form between, and a value the
  shift leaves in one form is plain (W8): a period past at both ends, or running at both. The Status and the NOW tag are
  marked, not withheld: the row's `cur` highlight and `aria-current` stay the tree's, and the mark says the phase can
  differ. The bar's elapsed fill is dotted in `--text-3` (`.mbar.vy-bar`) and the span bar's now tick dotted
  (`.span-bar b.vy-tick`), each with the Varies words for a screen reader, so the mark is never colour alone. Vector
  (engine-derived; river.test.ts "the tree marks the Age at start, the Status and now’s place …", "the period
  inspector marks NOW, the countdowns, % elapsed, Remaining and the bar …"): E15-V02, New Delhi 2025-10-08, time
  unknown, seed Budha (00:00 to 01:28 IST), its shift −214.47 to +213.37 d, the view instant 2026-12-11 00:00 UT: of the
  tree's 100 rows, 90 ages, 89 statuses and 2 ticks marked (the first mahādaśā and its antardaśās start before the
  birth and are past at both ends; Ketu's MD runs at both ends); Ketu's MD's NOW plain, Ketu–Śukra's AD's NOW marked
  (running, then still to come); with the time known nothing is marked. The e2e's unknown-time step holds the tree's
  and the inspector's marks the same way (dashas.mjs "unknown time, picked seed: …").
  The Daśā view's Periods lanes mark a zoomed lane's dates as the river marks its labels' (R-K, W17; **delta, S18
  port-C review 2 items 2 and 7**: they printed each `yyyy-mm` plain beside the tree's marked Start cells): a date
  whose form at the shift's two ends differs is greyed with a dotted `--text-3` rule under the date alone (model/dasha
  `LanesInput.shift`, the classes `seg-d vy` and `seg-vy`), and the lane's two-line labels stand `LANE_VY_LIFT` (2 px)
  higher, so the rule stands 1.6 px clear of the lane's bottom stroke; a segment's title adds the boundary's range, as
  the tree's Start cell's title says it (Dashas.tsx `laneTitle`). river.test.ts "the Periods lanes draw a zoomed lane’s
  date in the Varies mark …"; e2e dashas.mjs "unknown time, picked seed: the Periods lanes …".
- X not resolvable within ±U (the reference's sign is not stable in the engine's sensitivity facts): the card says
  `10 depends on birth time within ±15 min` (W11) in `--caution`, every body perforated and the tints, rails, spans,
  gocara bars and brackets dotted. A graha's sign not stable while X holds (Ref Lagna; the engine's D1 `vargaCells`
  within ±U, the Moon's also its `moonSign` fact): that graha's links and its MD–AD counts only, as above, and the
  card's rows as above. The matter-varga row reads `varies` where the engine's sensitivity leaves its signs open within
  ±U: the varga's Lagna (`lagna` fact of that varga not stable, Ref Lagna; the Moon's varga cell under Candra) or the
  lord's varga sign (its `vargaCells` entry), and on that alone, while X itself is open too: the engine's matter varga
  reads the varga's own Lagna or Moon and the lord's varga sign, never the D1 sign of X (bhavaLinks.ts `matterVarga`;
  model.ts `matterVargaOpen`). Vector (derived, from the engine's own facts; river.test.ts "X itself open leaves the
  matter varga to the varga’s signs …"): Chennai 1987-08-23 03:28, U 300 s, Ref Lagna, X = 10. The D1 Lagna goes from
  Mithuna to Karka within ±U, so X is open (Mīna, then Meṣa). The D10 Lagna holds Mīna across it: Mithuna's last
  tenth, an odd sign, counts from Mithuna itself, its 10th sign Mīna; Karka's first tenth, an even sign, from the 9th
  from Karka, Mīna. So the 10th from the D10 Lagna is Dhanus, its lord Guru in D10 Mithuna, the 4th from Mīna: the
  row holds `L10 Ju in 4`, and the engine over 41 instants of ±U gives X two signs and that one matter varga.
  On the reference chart (U 300 s) D9's Lagna changes 2 min 33 s after the
  birth, so at X = 7 the D9 row (`L7 Me in 7`) reads `varies` with the window in its title (river.test.ts).
  The SAV of X under ±U (the Lagna is one of its contributors): the card reads DA1 at the middle of each stretch of
  ±U between the engine's D1 changes (the Lagna's and the Moon's sign facts and the D1 `vargaCells`, the birth's own
  stretch left out; model.ts `riverOpen` `reads`), and the SAV reads `varies` when any of them gives another SAV of X
  (model.ts `savOpen`); a known time has no seed keys, so the SAV was never marked. Vector (engine-derived, river.test.ts
  "±U: the card’s SAV varies exactly where the engine’s SAV of X changes within ±U …"): Chennai 1987-08-23 01:12, U
  300 s, Ref Candra, X = 10: the SAV of X is 24 at the birth and 30 within the window; the engine's DA1 sampled every
  15 s over ±U changes the SAV exactly when the card marks it. While X itself is open the same reads decide it (each
  read's X is the sign X is at that read, its SAV that sign's): `varies` where a read gives another SAV of X, or, under an
  unknown time, where the picked seed's span leaves open the SAV of X's sign at the birth or at a read (its
  `ashtakavarga.sav.<sign>` key), and `varies` while the reads are on their way or are not to be
  had. In the same vector under Ref Lagna, X takes two signs at every X and the SAV of X = 10 holds 30 at both
  (Kumbha, then Mīna), so it is not marked; the eleven others are. **Delta, S18 review 2 item 1**: the SAV and the
  matter varga read `varies` whenever X itself was open, where the engine keeps them across ±U.
  The `reads` serve the dṛṣṭi row likewise (§4).
- A time recorded as exact: the summary says `The birth time is recorded as exact, so no spread is drawn (boundaries
  move −3.8 d per +1 min)`: every boundary depends on the birth time; only its spread is zero.
- The rate (the card header's title note and the exact-time summary) is the engine's Viṃśottarī `seedSensitivity`,
  truncated to one place (model.ts `rateWords`). While an opt-in row is shown it names its system, `Viṃśottarī
  boundaries move −3.8 d per +1 min`, as the ±U summary says `every Viṃśottarī boundary`: the other systems move at
  their own rates (on the reference chart Yoginī −0.905, Aṣṭottarī −0.339 d per min, Cara by U itself), and an
  unnamed figure beside their rows read as theirs.
- An unknown time's rate (R-K, W8; **delta, Port-C ruling C145**: the header printed it plain under every seed) is the
  rate of the birth the picked seed's periods assume, and it moves with the birth over the seed's span. Its figure and
  unit (`−2.0 d per +1 min`) are in the shared Varies mark where the engine's least and greatest over the span
  (unknown-time UT-6.5 `sensitivityRange`) print otherwise at one place, truncated (components/Dasha `seedRate` with
  model.ts `rateFigure`): greyed over the dotted rule, titled `The birth time is unknown: this is the value for a
  birth at 2025-10-08 12:00, the working moment, in the span of seed Ketu, and it changes with the birth time; over
  that span it is between −2.0 d per +1 min and −1.9 d per +1 min.` (`seedRateTitle`), spoken `, varies with birth
  time`; plain where they print alike. Without the engine's range a span of any length marks it, with no range in its
  title; under a year that is not linear, which the engine gives no range for (UT-6.5), the title says so after the
  birth, naming the setting and its option as Settings labels them (**delta, Port-C rulings C150, C158**: it gave no
  reason, then named the year as the status bar does): `…, and it changes with the birth time; its range over that
  span is not worked out under the Daśā year length “Calendar years (birth anniversaries)”.` The summary says the rate after the birth, `At that birth boundaries move −2.0 d per +1 min,
  varying with the birth time over the seed's span, between −2.0 and −1.9 d per +1 min.` (spoken.ts `rateVaries`;
  without the range it ends at `over the seed's span.`), `At that birth boundaries move −4.8 d per +1 min.` where
  plain. Vector (UT-6.5, pyswisseph, derived): New Delhi 2025-10-08, the working seed Ketu −2.003844 to −1.997154 (the
  Moon's speed turning at 20:46 IST), −2.0 and −1.9: marked; Budha −4.851223 to −4.848668 and Śukra −5.726357 to
  −5.726023, −4.8 and −5.7 at both ends: plain. river.test.ts "C145: the header’s rate is drawn in the Varies mark
  under seed Ketu …", which renders the card under Ketu (marked) and Śukra (plain) and reads the note's mark, its
  title, its spoken words and the summary, "C150: under a year that is not linear …" (Ketu and Śukra under
  `calendarYear` and `trueSolarSidereal`, both marked) and "the summary for a time recorded as exact …" (QA dashas-40,
  blocker). Updated (detail-QA G3 minors 4 and 9): the C145 test asserted only the deciding helpers, so a note that
  dropped the mark passed it.
- Polar Lagna: Ref forced to Candra and the card says so in the engine's words (W4): the note `Candra: the Lagna can
  move backwards or jump this close to the pole`, the Ref title and the spoken summary `X is counted from Candra.` and
  the engine's `SENSITIVITY_LAGNA_POLAR` message (`Lagna stability windows are not computed this close to the pole: the
  Lagna can move backwards or jump`). The engine computes the Lagna there; the old words said it did not.
  With Viṃśottarī seeded by the Lagna there (Settings › Daśā systems › Viṃśottarī seed; DA2 refused, `no caution bands`), the card gives no
  spread and no rate: the summary's rate, the pointer's spread and the header's `d per +1 min` are dropped (DA2 refuses
  that seed there, so the pointer asks it nothing), since the engine's rate there is the Lagna's instantaneous speed (64.28° a day in the
  vector below), which it flags `SENSITIVITY_LAGNA_POLAR`; the polar words above say why (model.ts `polarSeeded`,
  `rateWords`). They said ±117 d and −23.2 d per +1 min beside `no caution bands`. Vector (engine-derived,
  river.test.ts "the rate names Viṃśottarī while an opt-in row shows another system, and is dropped where Viṃśottarī
  is seeded by the Lagna beyond the polar rule"): the polar fixture with seed `lagna`, whose
  `seedSensitivity.daysPerMinute` is −23.23 and whose warnings hold `SENSITIVITY_LAGNA_POLAR`.
  On the same ground as Cara's (§11.3: the Lagna is not reliable there), every Viṃśottarī period, its lord and its
  dates, can change with the birth time: the card adds `varies with birth time` in `--caution` under `no caution bands:
  Lagna seed`, titled `Every Viṃśottarī period, its lord and its dates, can change with the birth time: the periods
  run from the Lagna (Settings › Daśā systems › Viṃśottarī seed).` and the engine's polar words, and every label of the MD, AD and PD rows
  carries the shared Varies rule (layout.ts `RiverInput.vimVaries`; river.test.ts "Viṃśottarī seeded by the Lagna
  beyond the polar rule …"). It said only `no caution bands: Lagna seed`, a sequence read as fixed beside Cara's
  `varies with birth time`.
  On that ground too the card's SAV of X reads `varies` / `with birth time` at a polar place under either seed (the
  Lagna is one of its contributors, and its stability windows are not computed there, so no read of ±U can show it
  holds): model.ts `savOpen(…, polar)`, its title `Sarvāṣṭakavarga of X can change with the birth time: the Lagna is
  one of its contributors.` and the engine's polar words (river.test.ts "±U at a polar birth: the card's SAV of X is
  marked varies …"; e2e step "state coverage", shot `river-card-polar-1440-light`). It printed one SAV there, a figure
  the Lagna's unknown sign could change.

## 9. Checks (T-FAIL)

`Viṃśottarī · MD years 120` over each whole cycle of nine Mahādaśās the tree holds (it runs on to the settings'
greatest age), and `boundaries contiguous` (MD, AD and the PD row in view, and each opt-in row's MD and AD (§11.3), within
1 ms; one check, a failure naming its system). A failure withholds the
drawing (the shared Withheld panel) and the tree below stays the engine's output. river.test.ts renders the river
(BhavaRiver under the mock app) with a corrupted tree, an MD's end moved half a year and an AD's start moved a day:
no drawing (`br-river`), the Withheld panel with the failing check's sentence, and no table (**delta, S18 review 1
item 18**: the checks were tested as functions only). An opt-in row's failure (Yoginī's first period moved) is held by
the function test (`ruleChecks`), as its rows are drawn from the tab's `open` keys, which a render outside a tab does
not hold.

## 10. Acceptance evidence

- **S18-A1** (R-P): `test/ui/instruments/river.test.ts` "S18-A1: no bare ordinal or bare 6/8/12 after a graha or a
  link verb in the drawing, the legend, the tree cells or the spoken list" at W 904 and 744 and the four zooms; the
  e2e (`river.mjs`, step one) applies the same pattern to the page's card, its titles, the legend, the spoken list, the
  tree's Link cells and the inspector's Link rows. The pattern is checked not vacuous (`Ve 8th`, `rules 6/8/12`, and
  since S18 item 28 `rules 8`, `Ju 2018-12 12th` fail; `also rules the 8th from 10`, `L6/L8/L12 from 10`, `rules 10`,
  `aspects the 5th, 7th and 9th signs from its own` pass).
  The prototype read that guards it, copied here (PORT §6: the scratchpad is not durable; `$EV/inst3/02-bhava-river/`
  `rev-truth-r3/spk.txt`, `rev-truth-r3/rail.txt`, `rev-craft-read-r3/D/resD.json`). Its spoken list in four states,
  lines / lines with an ordinal / bare: `lanes=bhava` 132 / 37 / 0; `chart=c2` 122 / 33 / 0; `view=life&x=6`
  217 / 34 / 0; `chart=polar` 134 / 38 / 0. Its rail lines give every ordinal its anchor, at X = 10 from the Lagna:
  `Mahādaśā Venus is with the lord of 10; Antardaśā Mercury is with the lord of 10 and also rules the 6th from 10;
  Pratyantardaśā Jupiter occupies 10 and also rules the 12th from 10`, and per AD, `Antardaśā Moon (Ve › Mo), …: has
  no link to 10; on the relation strip, the 12th from the Mahādaśā lord, a 6th, 8th or 12th`; the tree's cells
  `with L10 L6 from 10`, `rules L8 from 10`, `occupies L12 from 10` and the river's rail key `L6 from 10`; on the
  second chart `with L10 L12 from 10`, `— L8 from 10`, `— L6 from 10`; at X = 1 `— L12 from 1`, `— L6 from 1`,
  `— L8 from 1`. Its Link column, each cell with its title (the reference chart at X = 10): Budha `with L10 L6 from
  10` / `is with the lord of 10 and also rules the 6th from 10`; Ketu, Candra, Rāhu `—` / `has no link to 10`; Śukra,
  Sūrya `with L10` / `is with the lord of 10`; Maṅgala `rules L8 from 10` / `rules 10 and also rules the 8th from 10`;
  Guru `occupies L12 from 10` / `occupies 10 and also rules the 12th from 10`; Śani `aspects L10` / `aspects the lord
  of 10`. The river's words are these (§3), each ordinal with its anchor.
- **Solids the exception**: river.test.ts "the solid share of each level's time from birth, over 24 generated charts ×
  both references × X 1–12, is the minority" (§3's threshold and figures).
- **Bhāva focus**: river.test.ts "the X picker's focus is house X from the reference …" (every X, both references,
  against DA1's sign through the inspector's own `houseFocusKind`, on the reference chart and on the second chart,
  whose Moon (Tulā) is not in the Lagna's sign (Mithuna): X = 10 is Mīna from the Lagna, Karka from Candra); e2e step
  two "X = 7 / X = 10: … the bhāva focus is Bhāva X <sign>", "Ref Candra, X = 10: the focus is the Rāśi …" and "Ref on
  E2E River Delhi 2000, X = 10: Candra reads sign … (DA1 …)" (the two references told apart against DA1).
- **C5, the qualified rail**: river.test.ts "C5 (engine-derived …)" (§3's vector; every house and lord's qualifier is
  its `dusthana` reason's; the cell and the sentence carry the words) and "C5: a qualified rail is drawn dotted with its
  ring …" (W 904 and 744, the four zooms); e2e step one "C5 at X = 10: Mars's rail excepted (BPHS 34.2–7), Jupiter's disputed …"
  (the rings, the card's lord swatch, the tree's ringed cells) and "C5 at X = 7: the tree's rings read Ju disputed, Me disputed, Su excepted".
- **W15 and the column**: river.test.ts "W15: no Link cell starts with `—` followed by words …" (the reference and
  second charts, both references, X 1–12); e2e step one "the Link column holds its widest possible cell … with its
  ring" at 1600 and 1680.
- **The card's rows under a seed and ±U**: river.test.ts "the card's rows: holds, dṛṣṭi and lord are marked exactly
  where the engine's charts across the seed's span change them" (§8's vector against DA1 at twelve instants of the
  span), "±U: the matter-varga row varies where the engine's sensitivity leaves the varga's Lagna open …" and "the card:
  a value the birth time can change carries the Varies rule …" (the rule's place, the qualified swatch, the
  `cardPending` region).
- **The pointer, the balance chip, the running span's label and the names**: river.test.ts "the pointer's spread is
  its own --caution run …" (and the balance chip's Varies rule and spoken line), "the running gocara span always carries
  its sign, beside the pin …" and "one list says one name …"; e2e step one "the ±U chip reads … in --caution", step four
  "… no ±U chip" under an unknown time.
- **W8 per lord**: river.test.ts "seed Sūrya: …" (§8's vector) and "the drawing dots only an open lord's bodies and
  marks only an open count"; e2e step four "S18 R-K / W8 unknown time: the tree marks Varies exactly the cells the river
  draws dotted …, the lords the seed's keys leave open".
- **Ladders**: river.test.ts "the gocara legend steps by width through every rung" (the layout from 904 px down to 300)
  and "an empty lane keeps the window's scope and steps by its room after birth" (`no relation to 10 in view after
  birth` → `none in view after birth` → `none` → nothing), never an ellipsis; e2e step one reads the legend and any
  empty lane at 1440 and 1280 against the ladders.
- **Review 3**: river.test.ts "review 3" (the SAV under ±U against the engine every 15 s, §8's vector; the C5 ring
  classes at X = 7 and `qualsAt`; the selected key in the accent; the fade's bodies without the card's swatches and with
  the rings; Devanagari numerals on the rail notes, caption, legend, lane keys and ring titles; the caption and key
  titles naming the reference; the W9 summary and the pending lane's label); e2e step one "Increase Contrast (…): the
  tint body is an outline in the link's ink and the solid stays filled …", "numerals: Devanagari …", "the selected period's key is the bold accent …", "W15: no Link cell or inspector
  row shows the word none" and "W9: …assumed…".
- **Keys and DA4**: e2e step two "A / ⇧A and the All three caps go to the next / last all-three span and select its first PD …"; step one
  "Between the lords n/m = the strip's DA4 counts" (each glyph's AD selected in the tree) and "T-EQ: the period
  inspector's Link to 10 rows equal the river's cells".
- **2A-4, the PD row from DA3 (§11.1)**: river.test.ts "S18 2A-4 DA3 (T-EQ) …" (at the four zooms, every AD in view's
  PDs from one `expandDashaWindow` call per ≤ 120-year chunk equal the shipped `expandDasha`'s, ids and instants; the
  row contiguous; a pan of half the AD before keeps the window); e2e step "the 2A-4 layers" "DA3: the PD row draws the
  PDs expandDasha gives for the ADs in view".
- **2A-4, the caution bands (§11.2)**: river.test.ts "S18 2A-4 DA2 (T-TIME) …" (W 904 and 744, the four zooms, against
  the engine's `dashaBoundaryEnvelope` at the chart's U: each wash's ends within 1 s, a one-piece wash's half-widths
  |shift|·W/(t₁ − t₀) ± 0.25 px (INSTRUMENTS-PORT §6.10), every piece inside a wash and no wash wider than its pieces,
  the mode's rule, the row note, the knock-out chip of each label an end cuts, the scene audit clean) and "… one band per
  piece, never the hull …"; e2e "DA2 (U … s): every wash is a union of the engine's pieces from birth"; the view switch's
  named exception `Caution bands` 1,100 ms (§4).
- **2A-4, the opt-in rows (§11.3)**: river.test.ts "S18 2A-4 opt-in rows: Yoginī reads DA1 on her graha …" (every
  period of the three trees; Cara's lord and occupants against the chart's signs; no rail; the convention tag),
  "S18 2A-4 opt-in rows drawn …" (the blocks' place, segments and links, the axis moved down, no text overlap, the
  heights), "S18 2A-4 spoken …" (each period said, S18-A1 over the new words) and "S18 2A-4 one contiguity check over
  every system shown …" (a gap in an opt-in row fails the one check, naming its system); e2e "the opt-in rows: …", "three
  blocks: the drawing 521 px … scrolls under the control row in a body of at most 483 px and at least the base
  drawing's 301 that leaves the view unscrolled" (358 px at 1440 × 900), "the rule line tags Cara by lord and
  occupants (a convention) …" and "R-Q: the rows stay on across a view switch and per tab".
- **2A-4 review 1 (§11.2, §11.3)**: river.test.ts "Bhāva River: 2A-4 review 1": "polar: DA2 refuses a system the Lagna
  seeds …" (the engine's refusal of Cara and of Viṃśottarī under seed `lagna` beyond the polar rule, the others
  answered), "the DA2 window reaches past the view by the widest shift …" (U 15 min and 1 h, the one-month, review
  one-month and AD zooms against one wide engine call; the old window missed a wash at U 15 min), "row mode reads the
  pieces as drawn …" (`21 d` at Aśleṣā 00:26, the jump words at Yoginī Aśvinī), "Cara's boundaries move by U alone …"
  (`5 min`), "row mode by local density …" (1 px = 4.2 d and 6.7 d), "an unknown time offers no opt-in row …" (the
  Kṛttikā vector), "Cara varies where the Lagna changes sign within ±U …" (05:35) and "the card body's room keeps the
  view inside its region; the sticky top axis …"; the T-TIME test now checks every drawn row of every system and needs
  each system to show both modes. E2e step "the 2A-4 layers": "DA2 on the opt-in rows: each drawn row's washes are the
  union of its system's pieces from birth" (depth 2, each end within 1 s), "IN-river §11.3: the opt-in rows toggled one
  by one at 1440 and all three at 1280 move no boundary, keep W (…) and leave the view unscrolled" and
  "IN-river §11.3 sticky keys: … the top axis stays at the river's top", "the AD zoom (… y): the AD row draws its bands
  each, every wash the engine's" (shot `river-card-ad-zoom-bands-1440-light`); step "state coverage": "polar with the three
  rows: the Viṃśottarī bands and Yoginī's land, Cara draws none and says no caution bands, no failure note, nothing
  held", "unknown time: the three toggles are withheld and titled why" and the coverage run again with the rows on
  (`Bhāva with the opt-in rows`).
- **2A-4 review 1, second round (§1, §2, §6, §11)**: river.test.ts "S18-A1 … in each label mode" (English, IAST and
  Devanagari names, the pattern checked not vacuous in each: `Śukra 8th`, `शु ८th` fail), "S18 2A-4 DA2 (T-TIME) …"
  (each dotted end a label's chip meets is covered whole, ±0.5 px, ends beside the box counted so the case is met),
  "S18 2A-4 opt-in rows drawn …" (the section's 6 px opening and its rule at `OPT_RULE_Y`), "T-PERF with the 2A-4
  layers, counted as the kit counts …" (rendered SVG elements) and "the link legend never runs under the key groups
  …" (`legendFit` at every room, X 10 and X 7); e2e step one "S18-A1: N texts of the card, the tree, the inspector and the spoken list, none with a bare ordinal or
  6/8/12 after a graha or a link verb", "the link legend
  ends 16 px or more before the key groups"; step two "the river's five window keys each move its window …", "+ and = halve the span and − doubles it", "A / ⇧A and
  the All three caps …", "N from the river selects the period running now …", "→ steps to the next period … and ←
  back", "Enter on the row selects its period at the view instant", "↑ selects the parent and ↓ a child", "Enter on the
  X picker sets the bhāva focus"; step three "the river back at its default window …", "the river has N nodes at its
  default zoom, every layer landed …" and "… nodes at the 120-year zoom …", "an instant scrub at … y …", T-PERF and the view switch from the default window, with
  the record of each named exception seen pending (the kit's `viewSwitch` check "… each named exception pending at the
  paint in a cold run, so its landing is timed …"); step four "S18-A1 with the opt-in rows", "no text or title of the card with the
  opt-in rows names a request code", "IN-river §1 with the three rows: the link legend …", "the control row's groups
  Rows · Boundary · Zoom · All three stand one distance apart", "the scrolling drawing is a Tab stop before the rows
  (…, ring … outside the edge, inside the body)", the audit, Copy as text, T-IDLE (held clear of the clock's minute)
  and the view switch with the three rows, "with no opt-in row the drawing does not scroll and is no Tab stop", "the
  opt-in rows at the AD zoom: each drawn row's washes are its system's DA2 pieces" and "the river with the three opt-in
  rows has N nodes at the whole life" (C43, Nodes above); shots `river-card-rows-{1440,1280}-parchment-{light,dark}`,
  `river-view-rows-{1440,1280}`, `river-card-rows-scrolled-1280-parchment-dark`, `river-card-ad-zoom-bands-1440-{light,dark}`
  and `river-card-ad-zoom-rows-1440-light`.
- **2A-4 review 2 (§1, §3, §6, §7, §8, §11)**: river.test.ts "Bhāva River: 2A-4 review 2": "the rule line keeps
  its source until the tags have gone to the title (C72) …" (both references, three BAV settings, with and without the Cara tag; the old short form set it
  twice), "C23: a citation keeps its Latin digits …", "the rule line's checks take the numerals setting …", "the rate
  names Viṃśottarī while an opt-in row shows another system, and is dropped where Viṃśottarī is seeded by the Lagna beyond the polar rule"
  (§8's polar vector), "the fade frame keeps the static order …" (p = 0, 0.3, 0.5, 0.9 and 1), "only the rows' link
  bodies carry br-lb …", "the promise card's qualified rail keeps its ring 1 px clear of the swatch …", "the level
  names are lower case in running prose …" and "the keymap's Bhāva River group lists every key the river handles …";
  "Bhāva River: 2A-4 review 1" "Cara has no other cycle …" (§11.2's Cara vector). e2e: step two "R-Q: the segment,
  Ref, X and the window kept per tab (…)" (Candra, X = 7 and a window zoomed and moved, after a view switch and a tab
  switch, the other tab's river on its defaults); a step "D29: with single-key shortcuts off, ] [ + = − A ⇧A on a row
  leave the window, the selection and the tab's instant as they were …" (`=` added, S18 port-C review 2 item 25: §6
  lists it among the keys that do nothing there) and "D29: the caps still act with single keys off: …"; step four
  "IN-river §1: the rule line sets BPHS 26.2–5; ch. 52–60 exactly once at 1440 and 1280, rows off and on", "⌘-wheel over
  the scrolled drawing (the three rows on, 1280): the window narrows … and the drawing does not scroll", T-PERF with
  the three rows on (first paint and the scrub at 1440 and 1280); step five "C23 under Devanagari numerals: … every one
  in Latin digits", the rule line's figures read with the card's, the shots `river-card-1440-labels-hi`,
  `river-card-rows-{1440,1280}-labels-hi`, the polar rows shot scrolled to its blocks, and "IN-river §1 in every
  state-coverage pass: the rule line sets BPHS 26.2–5; ch. 52–60 exactly once". T-IDLE with the three rows on (the
  drawing a scroll box), and each motion strip (river.motion.mjs): after a failure the step prints C25's diagnostics
  (the kit's `idle` and `frameStrip` since Port-C wave 3, `captureFacts` from a `layerWatch` begun before the captures;
  before, river.mjs's own `withC25`: the DPR, the card's, the scroller's and the drawing's origins and their device-pixel
  fractions, which of the three is a composited layer of its own and the compositor's reasons for it, CDP
  `LayerTree.compositingReasons`, from a layer watch enabled before the idle window or the strip, since one asked for
  after an idle wait saw no tree: no frame comes while idle; and two full-viewport captures 500 ms apart). The probes
  behind it (port-C runs S18-b3-probe1 to 3): with
  0 mutations and 0 frames, two clipped captures of the card alternate between two rasters over the rows' 1 px rails
  while two full-viewport captures are byte-identical, and the same alternation shows with `isolation`, `contain:
  paint` or `z-index` on the scroller: the page does not change and the clipped capture of the card re-rasters it.
  That was first put down to a composited scroll box; it is not specific to one: the motion strips fail the same way
  with the rows off, where `.br-river` is no scroll box (review 3: run S18-layers-b2rev0-r3-motion, x-7, zoom-in and
  boundary-next at p = 1), and two clipped captures of the static, committed cold DOM differ from each other there
  too. The noise is the clipped element capture's. Snapping the rails to device pixels is no fix: it moves a boundary by up to 0.25 px, a day at the whole
  life, against T-TIME's 1 s. Request to IK: `settledShot` and `rasterShot` capture the full viewport and crop. The
  motion strips show the same (run S18-b3-fix1): x-7's frame at p = 1 and zoom-in's last frame failed by up to 10 and
  11 levels over 1 px rails, yet each is byte-identical to the cold render's first capture, and the cold render's two
  captures differ from each other in the same 287 and 93 pixels: the capture alternates, and the frame equals the
  commit (C24). x-10's frame at p = 1, whose bodies the fade had set over the now pin (§7's order), now passes. Run
  S18-b3-fix2 again: T-IDLE with the rows on failed by up to 10 levels, its four captures two rasters (the first equal
  to the fourth, the second to the third), and C25's note read DPR 2, every origin on whole device pixels, no frame
  while idle, two full-viewport captures byte-identical; the strips that failed there (x-7's last frame, boundary-next
  at p = 1 and last, the reduced x-7's last) are each byte-identical to one of the cold render's two captures, and the
  strips that failed in fix1 passed. The same check passes and fails from run to run on an unchanged DOM. Not every
  failing frame equals a cold capture, though (review 3, the same run): x-7's cold capture, its p = 1 frame and the
  frame before it are three distinct rasters (100 px differ by up to 17, and 261 px by up to 10, in disjoint regions),
  boundary-next's p = 1 frame differs from both cold captures (1,084 and 953 px), and zoom-in's p = 1 frame differs from
  a settled cold capture in 2 px at a segment's edge (device 951, 291–292), which could be a real p = 1 offset (C24)
  rather than noise: it stays a failure until the full-viewport capture (IK's) tells the two apart. The last
  targeted run (port-C S18-b3-fix3, steps dashas, dashas-clock, instruments/river and its motion): 1,258 checks, 13
  failures, each one named here: R-R twice (IK's cache), §1's source twice (IK's ladder: 1280 with the rows, the polar
  place with the rows), T-IDLE with the rows and the x-7 and x-10 strips (the alternating capture: each failing frame
  byte-identical to one of the cold render's captures), the scrub with the rows twice and the nodes at the whole life
  (§11.3 Nodes, since ruled: C43), and C5's `§` (since ruled: C31, §3); no console error (fix2's negative widths gone).
- **Port-C green (rulings C21, C31, C43, C44, C45, C46; S18's review items)**: river.test.ts "C54 (engine-derived, IR-DA §5 and §12 item 8(b)): a disputed rail’s words …" (C31's
  book citations, no developer id and no `§`),
  "C44 (engine-derived): the pointer reads DA2’s own piece …", "C45: an opt-in row is a stop of the roving focus …" and
  "C45: an opt-in period’s Link rows read as the river draws it …", "C43: the whole life with the three opt-in rows and
  the caution bands keeps the kit’s budgets …" (1,717 / 1,552 nodes at W 904 / 744; the layout p95 3.1 / 2.4 ms), "C21:
  an all-three pointer with no room …", the C46 checks in "S18 2A-4 spoken …" (no level name capitalised mid-sentence in
  the spoken list or any title or text of the drawing), "a relation glyph the now pin crosses stands on its own chip …",
  "the gocara legend stays one group …", "past the transits’ reach the spoken list never says the lanes are empty",
  "the card’s values take the prototype’s weights …" and S18-A1's two added forms; e2e river.mjs: the C45 opt-in
  selection (click unsaid, inspector rows, ← → Enter ↑), the C43 hover title from the plot (no segment `<title>`), the
  A / ⇧A live region, "C74: ] and [ set the tab's instant to the next and the last boundary of the deepest row drawn …", "zoomed out by − alone …", the Link column's
  reading order and past-row ink, the Periods ink of the keys and the now label, the flush control row; motion: the
  `ref-candra` and `ref-lagna` strips.
- **Port-C fix after review 1 (S18's 42 problems)**: river.test.ts "the window clamps to the tree …" and "C74: boundaryStep sets the
  instant to the last boundary before it or the first after it …" (the window helpers at the life's first and last boundary, between
  close boundaries, within span·1e-6 of one, and the caps' thresholds), "the row focus is read from the page at each
  commit …" (§6: the PD row removed while it holds the focus, with no focus or blur event, gives the running row),
  "D29: the way to the next all-three span …", "±U at a polar birth: the card's SAV of X is marked varies …" (§8), "the
  open reference is named as the sentence counts from it …" (model.ts `openWhy`: `Candra changes sign …, so X from
  Candra …`; it said `the Moon changes sign …` beside `X from Candra`),
  "T-TIME (GO1/GO2): each transit bar that ends inside the window ends at its span's end within 1 s …" (the bars' right
  ends; the GO1/GO2 test read only the left), "a body both scenes draw alike stands at full opacity …" and "the fade
  frame keeps the static order …" (§7's keyed fade), "the fold cue names exactly …" (§11.3, by the key: by the lane it named Yoginī's AD row with its key in view), and "S18-A1 at
  the X the picker sets (1, 7, 12) …" (the pattern's allowed house number is X's; it was 10's alone). e2e river.mjs:
  "zoomed out by − alone, from the PD row's field …" and "↓ on the PD row selects a sūkṣmadaśā …" (§6), "C44: …" (each
  pointer run read by its own text nodes: its `<title>` child's words were read with it), "the selection is a wash and
  a 2 px accent bar …", "a segment's key in the Periods lanes' ink on Bhāva, by its time …" (§2), "from 1600 px a past
  row's ring takes the row's dimmed ink …", "the caption band's rule in --line-faint …", "the card's title carries its
  Devanagari gloss …" (`भाव`, as the sister cards' `गोचर`, `वर्ग`, `सन्धि`), "R-Q: the segment, Ref, X and
  the window kept per tab …" (the tab reached by its tab, the segment read before anything checks the radio, the second
  tab opening on Periods), "S18-A1 at X = 7 …" and "… at X = 10 …", "labels=hi: …" (§2's label mode, the level keys
  Latin), "the rows' shot at … is taken from the river's top …", "T-A11Y 1440, rows off: …" and "… the three rows on:
  …" (the drawing a group, `bhāva river`, named by the summary, its details the spoken list: `aria-details` the list's
  id and no `aria-describedby`, the list in the accessibility tree, a screen reader reaching each of its lines, the
  kit's `axTree` and `spokenInTree`; a button per hit row; `axTree` logged for IQ's VoiceOver pass). Until Port-C wave
  3 (IK's InstrumentCard keeps the list in the tree and MeasuredMount wires it as `aria-details`) the drawing was
  described by the list, and these two checks failed: the card hid
  the list while the drawing claims it (InstrumentCard `aria-hidden`), and Chromium stops the drawing's computed
  description after about 100 descendants, so a screen reader heard the first 1,552 of 16,456 characters with the
  three rows on and 1,672 of 10,342 with them off, never the later periods, the all-three line, the gocara lines or
  the opt-in blocks' readings. The check passed on such a prefix (`its first … characters`), which hid the loss (S18
  review 2), "D29, single keys on: …" and "D29, single keys off: …"; the busy-host-B load given as the lib's
  `hostBLoad` requests, which the kit's `viewSwitch` sends (IK's contract). river.motion.mjs: the tokens
  (`--dur-fast` inside `--dur-shift`), the x-7 and x-10 strips over `--dur-fast`, each moving the link bodies,
  `ref-candra` on the reference chart (Moon and Lagna in Karka) drawing no fade, and the `ref-candra` / `ref-lagna`
  strips on E2E River Delhi 2000, whose Moon is not in the Lagna's sign, over `--dur-fast`; the clock paused past a
  minute boundary (§7). The host step dashas.mjs is
  HEAD's again (its cells read by fixed index): it runs before the instrument steps on the Periods segment, where the
  tree has no Link column, so the header lookups changed nothing there.
- **Port-C wave 3 (rulings C54, C59, C72, C73, C74, C75; C23's shared helper)**: river.test.ts "C54 (engine-derived,
  IR-DA §5 and §12 item 8(b)) …" (the disputed words by `occupies` and `rules`, the four readings by occupies, rules and
  k, on the reference chart and the polar one), "the rule line keeps its source until the tags have gone to the title
  (C72) …", "C23: a citation keeps its Latin digits …" (`@shared/format` `citedNumerals`), "C73: the ±U key stands at
  the caption band’s right end …" (1440 the full form, 1280 the short one where the pin pushes it, 400 px left out and
  named), "C74: boundaryStep …", "C74: boundaryStepSay …", "zoomStepSay …", "the keys’ no-ops …", "a row’s focus ring
  clears every text it does not hold by more than 2 px …" (§2's all-three row and §11.2's notes), "the now pin’s chip
  stands as it stood when the caution bands land …" (§11.2) and the summary's
  `no period runs at the view instant` past the tree (§6); e2e river.mjs "C54 at X = 10 …", "C73: the ±U key …" and "C73
  unknown time: no ±U key …", "C74: ] and [ set the tab's instant …", "at the whole life − and the Zoom out cap, and at
  the tree's start [ and the Boundary [ cap, move nothing and say why in the polite live region …", "N puts the tab's instant back to now …" and "the Daśā view's Now button puts the tab's instant back to now …"
  (the shell's request), T-A11Y through the kit's `axTree` and `aria-details`, R-R from a fresh tab under C59 (the rows
  on and `Aṣṭottarī applicability`'s state failing with their reason, request to IK), T-PERF from the kit's
  `coldMount`, the scrub 120 presses of `]` from now; river.motion.mjs the kit's `frameStrip`, the `boundary-next` strip
  from a window that ends before now. Run S18-w3-r1 (dashas, dashas-clock, instruments/river) ran on a build that
  carried another lane's broken Overview (`twin is not defined`), so its boot, new-chart, Overview and dashas-clock
  failures are not the river's; its river checks found the defects fixed after it (the C74 checks reading the now label
  from the static layer and the live region before `announce`'s 250 ms, `perf` reading an unaudited entry and running
  out of boundaries, the state coverage's cold mount an `<Activity>` re-show, the Now button looked for in the view,
  `Guru (Bṛhaspati) in gocara` named `Guru in gocara`) and the figures R-R now measures cold: the switch p95 65.7 ms
  (1440) and 62.6 ms (1280) cold, 77.9 and 83.5 ms with host B busy (≤ 150), `All three levels` landing 398 to 407 ms
  after its first request against §4's 350 ms, the scrub p95 8.90 ms at 1440 and 6.90 ms at 1280 (load 5.3 and 4.8)
  with `]` now setting the instant (each press lays the scene out again: pin, outlines, card), first paint 48.3 and
  38.9 ms with the cache emptied at each mount; no budget or figure changed. Run S18-w3-r2 (the same steps, a clean
  build): dashas and dashas-clock pass, and its 25 failures are the river's figures and IK's wait: the cold switch p95
  66.8 ms (1440) and 74.0 ms (1280), 79.5 and 86.0 ms with host B busy (≤ 150), `All three levels` landing 411.9 to
  438.1 ms against §4's 350 ms, the now pin's chip moving as the caution bands landed at 1440 (two chips since, §11.2),
  the switches with the rows on and in `Aṣṭottarī applicability`'s state not measured cold (C59, IK's prepare), the
  scrub p95 with the three opt-in rows on 11.50 ms (1440) and 10.90 ms (1280) at load 7.7 and 8.0 (4.80 and 4.60 ms
  with them off, load 12.5 and 10.9), first paint 51.4 and 50.8 ms in T-PERF (load 12.5 and 10.9) and 64.8 to 74.0 ms
  in the five state-coverage passes with the rows on (load 12.0 to 18.9; 36.5 to 44.0 ms with them off). river.motion
  (run S18-w3-r2-motion): 236 checks, no failure. Run S18-w3-r3 (instruments/river, the two chips of §11.2 and the
  kit's ladder as rebuilt): no element moved at 1440 in eight switches; the kit's T-AUDIT, tightened to fail a bracket
  anywhere in a tag's words (IK §11), failed `gocara aspects [modern: K. N. Rao]`, `gocara [modern]` and `Cara
  [convention]` in every pass (28 of its 60 failures; the words since, §1, §11.3); one switch at 1280 counted the now
  label, the age at the pin and the ±U key as moved, the pin having followed the app's minute tick (state.tsx
  `NowProvider`) while `All three levels` landed (request to IK); first paint with the three opt-in rows on in state
  coverage 65.5 to 73.7 ms at load 9.6 to 15.6, the drawing 1,141 nodes at 1440 against 713 in the 2A-4 step's pass
  (43.2 ms); the switch p95 73.7 and 80.0 ms cold, 82.2 and 84.1 ms with host B busy; `All three levels` 408.5 to
  437.7 ms. Run S18-w3-r4 (instruments/river, the tags' words without brackets): 768 checks, 25 failures, none a
  bracket and nothing moved; they are the figures and IK's wait: `All three levels` landing 411.2 to 442.6 ms against
  350 in all 16 switches, the switch p95 74.3 and 80.3 ms cold, 87.4 and 84.8 ms with host B busy (≤ 150), the rows-on
  and `Aṣṭottarī applicability` switches not measured cold, the scrub p95 with the three rows on 11.20 ms (1440) and
  9.90 ms (1280) at load 12.0 and 13.5, first paint 54.9 and 56.2 ms in T-PERF (load 12.7, 13.3) and 65.0 to 72.4 ms
  in the five state-coverage passes with the rows on (load 10.5 to 14.9); no budget or figure changed.
- **Port-C fix after review 1 (S18 review 1's 24 problems)**: river.test.ts "X itself open …" (§8's per-fact rule,
  Chennai 2000-01-16), "C80 …" (§8), "renders the Withheld panel in the drawing's place …" (§9), "R-R: before DA1 lands
  …" (§1, §4), the rail and card-swatch ring cases (§3: a dot 0.99 px clear of the ring), the legend's `L6/L8/L12 from
  10` and `RULE_SOURCE` under Devanagari numerals (C23), the Unverified Badge and `ruleTagsIn` (§1, §3), the ±U
  per-fact case against 41 engine samples, and the keymap's Bhāva River group read from `RIVER_KEYS` (§6). E2e runs
  S18-w3-fix1-r1 and r2 (instruments/river): the cold switch now also runs with the three opt-in rows on and in
  `Aṣṭottarī applicability`'s state on `E2E Astottari Chennai 0535` (§4), `Aṣṭottarī applicability` pending at the
  paint in 5 and 3 of 20 cold runs and landing within 200 ms; `All three levels` lands within 350 ms in every run of
  r1's four switch passes and r2's twelve (320 runs; 405 to 450 ms before the issue order, §4); the Unverified Badge on every
  rule line; the Zoom out cap at the whole life says `No zoom out: the window is the whole life`; with single keys off
  the view's arrows walk Enter, →, ←, ↓, ↑ (§6); a yoginī named once in 51 lines and titles (§11.3); the now pin
  `now २०२६-१२-१४ …` and the age `३९y ३m` in Devanagari digits, every state-coverage pass at now; 355 texts with
  Devanagari figures and none with Latin ones, 163 citations and identifiers in Latin digits. Figures as measured (no
  budget changed): first paint with the rows off 46.0 and 47.8 ms at load 3.3 (r1), 54.2 and 55.4 at load 10 to 11
  (r2); with the three rows on at the default window (1,268 to 1,308 nodes) 60.4 to 71.1 ms in every pass at load 4 to
  9 (≤ 50: a cost of the node count, not of the load); the `]` scrub 4.70 and 5.30 ms with the rows off (load 3.3,
  10.9) and 6.90 to 7.50 ms with them on (load 4.4 to 8.8, ≤ 8); the window scrub (`+` and `−` in turn, review 1 item 16) 6.90 and 9.30 ms with the
  rows off (load 4.4, 10.9) and 31.90 and 34.40 ms with them on (load 4.4, 8.6), against 8; the view switch p95 86 to
  112 ms with the rows off, 152 to 181 ms with them on and 140 to 160 ms in the Aṣṭottarī state (≤ 150). Left to the
  kit (IK requests): a held `Promise card` reads DA1, whose request is `Link bodies`'s, so the kit's check that a held
  series was asked after the press fails although the card was pending at the paint; and the app's minute tick moved
  the now pin, its label, the age at it and the ±U key within one run of the Aṣṭottarī state's switch (`3 elements
  moved`).
- **Port-C wave 4 (rulings C90, C97, C99; IK's CapButton and leftOut; I1)**: river.test.ts "C90: a boundary step the
  tab bus refuses …" (§6: the instant and the window kept, one message, the kit's), "S18 2A-4 DA2 (T-TIME) …" (§11.2:
  no wash or dotted end draws a `<title>`, and the pointer title over each wash's middle ends with the band's words)
  and "C43: the whole life with the three opt-in rows …" (a labelled row's boundaries one path, no title on a fill
  row's caution band; §11.3's node figures, C97); e2e step one "the X picker is the kit's head select …" (22 px line
  height, 24 px high, the title row's face and size, 500 and tabular: I1, no `font` shorthand).
- **Port-C close-out (rulings C102, C104)**: river.test.ts "under a picked seed every boundary moves …" also holds
  each date the scan registers to the words the River says for that boundary, word for word (`boundarySaid` speaks the
  kit's `instantRangeSaid` of the entry `boundaryInstants` registers; IK wave 4 problem 10). A label's Varies title
  says the same by construction, not by that test: BhavaRiver's `startVaries` writes `Starts ${boundarySaid(…)} over the
  span of seed <name>: varies with birth time`, and no test reads the title it builds (QA dashas-39). river.test.ts "the
  fold cue names exactly …" holds every rung to a count of rows that says so (`↓ 2 rows: Aṣṭottarī`, §11.3 Height; IK
  problem 40), as the e2e's fold check reads it. The e2e puts back the label mode it found after its Devanagari pass and
  its `labels=hi` state (`modeNow`; IK problem 20), and its Copy checks rest on the kit's own wait for the button at
  rest (`pressCopy`; IKe). §1 records C102, §11.3 C104's known limit. Run S18-w5-r1 (dashas, dashas-clock,
  instruments/river; load 5.0 to 13.8): 2,028 checks, 42 failures, every one a timed figure (first paint, the `]` and
  window scrubs, the view switch, four named exceptions' landings in busy runs) or a state-coverage pass that carries
  one (§11.3); dashas' "unknown time, picked seed: …" checks (the tree's Age at start and Status, the inspector's
  countdowns, share, Remaining and bar, the Periods lanes, 18 of 18 dates), the River's "R-K unknown time: ] and A say
  the seed's boundaries …", the pointer's Varies rule under its date alone, and the kit's scan, "none of the 103 dates
  the birth time moves stands as known …" in both numeral systems, pass; the fold cue reads `↓ 4 rows: Aṣṭottarī, Cara`
  at the top of 1440 and 1280 with the three rows.

## 11. The 2A-4 layers (INSTRUMENTS-PORT §6.10 Phase; IR-DA §3, §4, §12 items 4 and 6)

### 11.1 The PD row from one DA3 call

The Pratyantardaśā row reads one DA3 `expandDashaWindow` call (`system: 'vimshottari'`, depth 3) in place of 2A-3's
`expandDasha` call per AD in view (IR-DA §12 item 6). Its window runs from the start of the AD before the first AD in
view to the end of the AD after the last (clamped to the tree), so every AD in view comes back with all its PDs (the
contiguity check reads them) and a pan of less than one AD asks nothing new; it is kept while it holds every AD in view
(model.ts `pdFetchWindow`, `holdsAds`). The row is the returned ADs' children (copies of the tree's periods, bit
identical but for `children`, IR-DA §4: their ids are the tree's). On its midline the row asks nothing (§5). The
all-three row keeps the treegrid's loader for the ADs whose MD and AD lords are both solid, over the whole life (a
handful of ADs, shared with the tree's cache): one DA3 call over the life at depth 3 costs up to 500 ms (IR-DA §11
line 19), past its 350 ms. A seed's tree under an unknown time is a chart computed at the seed's birth with its time
known (`candidateInput`), so DA3 answers it, but for the working moment's seed, whose tree is the tab's own chart's,
computed at the working moment (unknown-time UT-4). No birth in whole seconds gives that tree again: the input keeps
whole seconds, a sunrise falls between them, and a noon's UT1 can read a fraction of a second before the clock's second
(New Delhi 1987-08-23: the asked birth is 11:59:59, and DA3 there answers no AD of the tree, their ids differing). So
under the working seed the PD row reads the tree's own loader, one `expandDasha` call per AD in view without its PDs,
as the all-three row does (BhavaRiver.tsx `pdByLoad`; **delta, Port-C ruling C172(a)**, the one exception to C165's
rule that every request asks at `candidateInput`, §4; river-working-seed.test.ts "no birth in whole seconds …").

### 11.2 The caution bands (DA2)

Requests. DA2 `dashaBoundaryEnvelope` with the chart's U (`sensitivity.uncertaintySec`) for Viṃśottarī at the depth of
its deepest row drawn (1–3; a row on its midline draws no boundary), and for each opt-in system shown (§11.3) at depth
2 (1 while its AD row is on its midline). The window is the view widened on each side by a margin, snapped out to a
power-of-two grid of days and clipped to the tree, split into calls of at most 120 × 365.25 days (the validator's
bound); it is kept while it holds the view widened by that margin at the same depths (model.ts `bandWindow`,
`holdsView`, `chunks`). The margin is the greatest of the view's span, 1.25 × the shift each system asked can take
(the engine's rate × U, `seedSensitivity.daysPerMinute`; Cara, which has no balance, U itself) and 1.25 × the widest
reach DA2 has returned. When a returned boundary's own piece (the one that holds shift 0) reaches further than the
margin the window was asked with, the window is asked again with the wider margin, and the bands stay pending until
it lands (model.ts `bandMargin`, `ownReach`): a boundary outside the window whose own piece reached into the view went
undrawn (at U = 15 min the one-month zoom's margin, its span, was 30 d and a Viṃśottarī boundary moves ±57.7 d). Each
system's calls are joined on their own: a call still on its way holds only its system's rows' bands and its own
`Caution bands` box, and a refused call never holds another system's bands. Not asked: U = 0 (a time recorded as
exact: no band; the summary says so, §8), an unknown time (DA2 refuses it, IR-DA §3.1; the seed's spread is the
pointer's and the summary's, §8), and, beyond the polar rule (`lagnaOff` `polar`), a system the Lagna seeds (Cara, and
Viṃśottarī under `dasha.vimshottari.seed = 'lagna'`; model.ts `lagnaSeeded`), which DA2 refuses there (IR-DA §3.1 item
2: the Lagna's ±U positions are not facts). Such a system's rows draw no band; the block's reading (Viṃśottarī's: the
card's note, `no caution bands: Lagna seed`) says `no caution bands` in `--caution`, its title and the spoken list the
engine's polar words
(`SENSITIVITY_LAGNA_POLAR`, as §8's note). A counterpart's jump piece (IR-DA §3.3) of a boundary outside the fetched
window that reaches into the view is not drawn: a known limit.

Drawing (the prototype's design, with IR-DA §12 item 4's ruling: one band per piece, never the hull). Per row, the
union of the pieces `[jdUt + lo, jdUt + hi]` of the level's boundaries (model.ts `bandIntervals`; a boundary before birth
counts where a piece reaches past birth), clipped to the window from birth, is drawn in `--caution-wash` over the label
band (y + 0.5, 21 px), under the boundaries and the labels, each end a 1 px dotted `--caution` line where the interval
is 3 px wide or more (dotted: conditional, §1.13; the wash is never the only signal). Each end is framed at its instant
(T-TIME). A label an interval's end would cut, or stand within 2 px of (layout.ts `CUT_CLEAR`: an end 0.5 to 1 px
left of a label's first glyph, uncut, stood against it at 2x, at 1280 and under labels `hi`; review 3), sits on a
knock-out chip of its segment's tone, wide enough to cover that end's 1 px stroke whole (to the end's x ± 1 px; a chip
of the label's box ± 1 px left 0.24 px of a dotted end beside the first glyph at 1440); river.test.ts holds every end
2 px or more clear of every label it does not chip. The wash is laid back over a chip where an interval covers it
(`br-ko-w`, after the chips, the chip's box within the interval and the label band): the end's stroke stays hidden
behind the words and the words read on the wash, as their neighbours do. The segment's tone alone hid the wash behind
a date whose key stood on it, so the date read as highlighted and the band looked broken there (`Su 2025-11`, `Ma
2026-03` at the AD zoom with the three rows; S18 review 2); a chip under the now pin (DESIGN §4.7 rule 3) inside an
interval takes the wash back the same way. A label both the pin and an end cross has two chips, the pin's and the
end's, each with its wash: the pin's chip stands as it stood before the bands landed (R-R, §4: one chip grown to hold
both moved as the `Caution bands` series landed: `rect.inst-ko inst-seg-b 943.68 74.94 55.54 12.11`, the cold switch
of runs S18-w3-r1 and r2 at 1440). river.test.ts "S18 2A-4 DA2 (T-TIME): each caution band’s ends map back …" and "the
now pin’s chip stands as it stood when the caution bands land …". Row
mode (model.ts
`bandMode`): the intervals are not drawn where they cover more than half the row after birth; where six or more
boundaries stand in view after birth at one per 12 px or less on average (counted before close bands merge); or where
a quarter or more of the intervals drawn with their ends (3 px wide or more) stand under 6 px from a neighbouring
interval, so that dotted ends crowd in pairs. The last is a local rule: the PD row's short periods crowd where the
row's average pitch does not show it (at 1 px = 4.2 d on the reference chart 16 of 34 intervals stood under 6 px from a
neighbour, some 1.5 px, at an average pitch over 12 px). A barcode says nothing one statement does not: the row key
turns `--caution` with `±` after it in `--caution` (the prototype's "its key turns caution with '±' after it"; the key
stayed in the keys' ink with only `±` and the figure in `--caution`, a delta no line recorded; S18 review 2), `±`
right-aligned 3 px short of the time axis (`NOTE_CLEAR`; it was 1 px, inside the 2 px the kit's ring check keeps
between a focus ring and a text it does not hold, so the row's ring crossed its own note when the row had the focus:
river.test.ts "a row’s focus ring clears every text it does not hold by more than 2 px …"; the e2e's state coverage
under the unknown time, run S18-w3-r1), and under it in the promise zone's height the
widest shift of the row's boundaries (`20 d`, `--caution`), both titled `Within the assumed ±5 min of the birth time
every pratyantardaśā boundary in view moves from 19.2 d earlier to 19.2 d later: their 95 bands would stand too close
together to draw one by one` (model.ts `bandsInView`; the reference chart, instrument-states `reference`, U 300 s, the
PD row at the running Mahādaśā's zoom, engine-derived: every piece is ±19.23 d); where the bands cover more than half
the row instead: `their bands would cover ⟨n⟩ % of the row after birth, so they are not drawn one by one`
(⟨format⟩). The figure and the title's range are read from the
pieces as they would be drawn: each piece clipped to the window from birth, a piece wholly outside it left out
(model.ts `drawnShifts`). A counterpart's jump piece that falls before birth or outside the view is named only in its
own boundary's band title (`, or from …`); taken whole, the AD row of a birth 2 min after the Moon enters Aśleṣā read
`43823 d` and `43822.4 d earlier`, a cycle's jump that falls before birth, where every drawn interval is within ±20.5
d. The title's range is the own pieces' (the piece that holds shift 0); a drawn jump piece is said after it, never
folded into one range (the hull, IR-DA §12 item 4): `… moves from 5.2 d earlier to 2.4 d later, or jumps to another
cycle as far as 5476.4 d earlier or 7677.0 d later` (model.ts `jumpWords`; Yoginī at a birth 2 min after the Moon
enters Aśvinī, where each boundary's other cycle falls in view). Cara has no cycle to jump to: where the Lagna changes
sign within ±U the whole sequence (its signs, direction and years) runs from another sign, so a Cara row's title says
`…, or, where the Lagna changes sign within the assumed ±5 min, the whole sequence changes and it moves as far as
22280.6 d (61.0 y) earlier or 22280.6 d (61.0 y) later`, the reach in years beside the days from a year up (model.ts
`BandText.sequence`; Chennai 1987-08-23 05:35 IST, U 300 s, the Cara AD row, engine-derived; it said `jumps to another
cycle`). And the figure is the widest drawn piece, the jump's
included (`7678 d`). A shift is written in the unit that holds it, as the ±U chip writes U (W11): whole days rounded up from one day
(`20 d`), else whole hours, else whole minutes, rounded up (`5 min`; model.ts `shiftFigure`); Cara's boundaries move
by U alone, and its row note read `1 d` over a title of `0.0 d`.

Words. A band's title names each boundary it holds: `Within the assumed ±5 min of the birth time the start of Ve › Su
can fall from 2012-02-06 to 2012-03-15 (19.2 d earlier to 19.2 d later)` (the reference chart, U 300 s,
engine-derived); a piece away from its boundary (the period after its counterpart's jump within ±U) adds `, or from
⟨date⟩ to ⟨date⟩` (⟨format⟩: the reference chart has no jump). Shifts of a day or more are written
with one decimal, truncated; under a day in whole hours or minutes, truncated (`5 min earlier to 5 min later`), and a
piece under a day long gives its ends' times (`from 1999-08-23 06:36 to 1999-08-23 06:46`, the reference chart's
Cara boundary into Mithuna at U 300 s; model.ts `shiftWords`, `bandDates`).
The band's title is the plot's pointer title, never a `<title>` on the wash or its dotted ends: over a wash the pointer
reads the period under it, a line break, then the band's words (layout.ts `rowTitleAt`, as the segments', C43). The
row's hit lay over every wash and end, so their `<title>`s never showed, and each wash cost six nodes for them (C97:
fewer nodes per block).
The spoken list (and Copy as text) gives each period line whose start is a drawn boundary after birth `; within the
assumed ±5 min its start can fall from 2012-02-06 to 2012-03-15` (`, or from … to …` for a further piece), in row mode
too. The all-three pointer's spread is its own boundary's DA2 piece (§2, ruling C44), joined to the `All three levels`
series (350 ms, §4); the summary says the engine's rate within ±U and no spread figure (a symmetric rate × U is never
shown). A series paints only when every request it reads has landed (R-R).

Pending: `Caution bands`, one box per system (the label bands of its rows drawn), until that system's DA2 calls have
landed (named exception 1,100 ms, §4).

### 11.3 The opt-in rows

The control row's `Rows` group holds three toggle buttons (`aria-pressed`), `Yoginī`, `Aṣṭottarī` and `Cara`, off by
default and kept per tab (R-Q; the tab bus's `open`, keys `river.rows.<system>`). Under an unknown time none is offered:
the three toggles stand disabled (`aria-disabled`, drawn quiet: `--text-3`, no fill, as the app's other withheld
buttons), each titled why (model.ts `optOffer`). The river's tree there is
the picked Viṃśottarī seed's chart, and its birth, a moment of that seed's span, would date a Yoginī or an Aṣṭottarī
period with no spread of its own: over a Kṛttikā seed's span (Chennai 2000-01-16, seed Sūrya, 6.84 h) every
Viṃśottarī boundary moves by up to ±338 d and every Aṣṭottarī one by up to ±393 d, so the summary's spread was false
for them, and the Daśā view's own Aṣṭottarī tree, read from its own candidates, starts a period 240 d from the date the
river drew (R-K, W8; the Daśā view's system control shows each system's tree from its own seeds). Cara's Mahādaśās run
from the Lagna's sign, which a seed does not fix. Each toggle on adds an 82 px block (INSTRUMENTS
T1-02 Data) under the double-transit bracket and above the bottom axis, in that order, the first after the section's
6 px opening (§2: a 1 px `--line-faint` rule at 251.5, as the caption band opens the gocara section; with nothing
there the bracket's `both` and the first block's `MD` ran together, their keys 11 px apart against the lanes' 27 px
pitch): the system's MD row at the
block's top + 2 and its AD row at + 42, each as the Viṃśottarī rows (label band 22, promise zone 12, gap 2, rail 2;
keys `MD` and `AD`; the A1 rungs and their hysteresis; boundaries; the pre-birth hatch), and in the card column, level
with the MD row, the system's name (12 px 600) with its reading under it (10 px, `--text-3`, at most two lines): Yoginī `by her graha`,
Aṣṭottarī `by its lord` and, for a known time under a rule other than `always`, `applies` / `does not apply` /
`undecided` (the tree's `applicable`; its title the Daśā view's note, model/dasha `ashtottariApplicabilityNote`), Cara
`by lord and occupants` and `a convention` (the rule line's tag's kind in words, no bracket, W17; **delta, S18 review
1 item 12**: it read `[convention]`), then the notes below in `--caution` (at most four lines in all, 14 px
apart). Aṣṭottarī's applicability is a fact of the birth time where its rule reads what ±U moves (W8): under
`rahuFromLagnaLord` (the Lagna's sign, and the D1 signs of its lord and of Rāhu; engine dasha/ashtottari.ts) the river
reads the engine's flag again at the middle of each stretch of ±U between the D1 sign changes other than the birth's
(model.ts `ashtottariOpen`, `stretchReads`, the same instants as the card's: every combination of those three signs
within ±U), each by a trial chart (`computeChart` with `opts.trialOffsetMs`, BT6; its `dashas.ashtottari.applicable`;
data.ts `useAshtottariSpread`, through the kit's cache); where one reads another value, the word (`applies`) carries
the shared Varies rule and the reading's title adds why: `It varies with the birth time: within the assumed ±5 min, at
some instants it does not apply.` At a polar place (the Lagna's stability windows not computed, `lagnaOff` `polar`)
the word carries the rule with no read, the title giving the engine's polar words (as Cara's). While a read is on its
way the word stands and the rule waits in a `PendingSeries` over it (`Aṣṭottarī applicability`, §4), the spoken list
saying `Aṣṭottarī applicability: computing`; a read that fails leaves the word unmarked, the block's notes say
`Aṣṭottarī applicability: could not be computed` and the card names the failure (C165, §4).
Not decided by the river: the rule `always`; an unknown time (the Daśā view's note reads the engine's indeterminate
key); U = 0; and `pakshaDayNight`, whose pakṣa and day or night have no change instants among the engine's facts:
under it the word is left unmarked, and the ±U applicability fact (the sunrise, sunset and pakṣa-change instants within
±U) is deferred to 2B (ruling C99, INSTRUMENTS-PORT §7). The Daśā view's Aṣṭottarī note (Dashas.tsx) reads the same requests
for a known time and marks the same word in the shared Varies mark, its title the same why; its text does not change
when the reads land. The spoken list says the reading with its title, so the why too. Vector (engine-derived,
river.test.ts "Aṣṭottarī’s applicability varies where the engine reads another value within ±U …"): Chennai 1987-08-23 05:35 IST, U 300 s: it applies at the birth
(Karka Lagna); from 05:37 the Lagna is Siṃha and it does not apply, so the word is marked; at the reference chart's
04:52 no D1 sign changes within ±U, nothing is read and nothing marked. Everything below moves down by the
opening's 6 px and 82 px a block; the now pin's stem runs through the blocks.

Links (INSTRUMENTS T1-02 Data: the same rule on the period's graha). Yoginī reads DA1 for her graha (the engine's
`planet`), Aṣṭottarī for its lord, each with the rail and its qualifier (C5); their labels are the graha's key (as the
explorer's lanes write a yoginī, `shortKey`), their titles the period's name (`Siddhā (Śukra)`). Cara reads the sign's
lord and its occupants (DA1's row of that sign, the engine's): solid where one of them rules or occupies X, else tint
where one of them has a tint link, else none; no rail; its words name each graha that links (`its lord Maṅgala rules
10; Guru, in it, occupies 10`), and the rule line tags it `Cara by lord and occupants` (short `Cara: lord,
occupants`; a convention, not a classical rule, the kind said by the kit and drawn in the dashed ring, never written in
brackets into its words, IK §11: it read `Cara by lord and occupants [convention]`, short `Cara [convention]`, until
run S18-w3-r3; INSTRUMENTS T1-02 Data; model.ts `optLink`, `charaSay`, `ruleTags`); the reading's title says it in words
(`its sign's lord and the grahas in it, as the engine gives them`; it named the request, `DA1's row of that sign`).
Their links are open (dotted) where a graha they read is (`linkOpen`), and a Cara period's also where its sign's
occupants are (`optOpen`). Cara's sequence runs from the Lagna's sign, so where that sign is not stable within ±U (the
engine's sensitivity `lagna` fact for D1, the one `riverOpen` reads for Ref Lagna), or its stability is not computed
(a polar place), every Cara period, its sign, its direction and its years, depends on the birth time, under either
reference (model.ts `charaVaries`): every Cara segment's link body is dotted, every Cara label carries the shared
Varies rule (a dotted `--text-3` rule under its words), and the block's notes say `varies with birth time` in
`--caution` (at a polar place after `no caution bands`, §11.2; one line, so the reading and the notes keep within the
block's four), titled why: `Every Cara period, its sign, its direction and its years, depends on the birth time: the
Lagna changes sign within the assumed ±5 min` (the window as the chip says it, W9, W11), or at a polar place the
engine's polar words. The spoken list says each note before the block's periods. Vector (engine-derived, river.test.ts "Cara varies"): Chennai 1987-08-23 05:35 IST, U 300 s; the Lagna
moves from Karka to Siṃha at 05:37: the Cara Mahādaśās at the birth run Karka 12 y, Mithuna 2 y, Vṛṣabha 3 y, at +5 min
Siṃha 12 y, Kanyā 1 y, Tulā 10 y; under Ref Candra no Cara period was marked.

Not on the opt-in rows: the relation strip and the all-three row. Their periods are selectable (ruling C45, §6): the
period inspector shows an opt-in period with its Link rows; the treegrid stays the view's system's (the view bar's
system control shows another system's tree). Before C45 selection was listed here as not offered, and their drawn
periods led nowhere. Their boundaries get their own DA2 bands
(§11.2). The one `boundaries contiguous` check (§9) covers their MD and AD levels too, a failure naming its system
(`Yoginī: the first period under …`); `Σ MD 120 y` is Viṃśottarī's only. The spoken list adds,
after the gocara lines, for each block its reading with the reading's title (`Aṣṭottarī rows, by its lord: each period
reads its lord's link to 10, …; Aṣṭottarī does not apply to this chart under the rule “Rāhu from the Lagna lord”; …`;
Cara's `by lord and occupants, a convention`), its notes, then `<System> mahādaśā <name> (<path>), <date> to <date>:
<link words>` for each period drawn, the midline's `below resolution` line where a row is on it. The path, there and
in the row's titles, is in the grahas' keys, a yoginī by the key of the graha born of her (`shortKey`, as the
explorer's lanes and the inspector's path write her), so her name is said once, at the line's head (`Yoginī mahādaśā
Dhanyā (Guru) (Ju)`; **delta, S18 review 1 item 20**: the path wrote her name, `Yoginī mahādaśā Dhanyā (Guru)
(Dhanyā)`; e2e "a yoginī's period names her once, its path in keys"). The reading was set
as `aria-hidden` text only, so a screen reader heard the periods with their links and never that Aṣṭottarī did not
apply or that Cara's rule is a convention (IK.md §11: the hit targets and the description carry every fact; review 3).

The promise card is spoken too (spoken.ts `cardLines`), after the summary: its head, `Promise card: bhāva 10, Karma,
Meṣa, the 10th from the Lagna: <gloss> (<source>).`, then a line per row it sets, `Promise card, <row>: <its title>.`
(the SAV row with its mean, `; mean 28.0`), and `Promise card: computing` while DA1 is on its way. Its rows were
spoken nowhere and the card's name carried the gloss only (review 3); river.test.ts "the spoken list says the promise
card …", e2e step one "the spoken list says the promise card: its head second (…), then a line per row …". The card's
`varies` titles end `… not drawn as one value` (`(R-K)` left them: a rule's id is no word for the reader).

Fold cue (as T1-06's, INSTRUMENTS.md): while the drawing scrolls, a 14 px line at the body's foot (after the scroller
in the body's column, laid over its last 14 px by a negative top margin: outside the scroll box, which holds the drawing
alone: the kit's chrome audit reads HTML words inside a scroll box as text the box cuts, `“↓ 5 more rows” is cut by its
box below`, when the cue was sticky inside it); over the card and key columns, 160 px,
10 px `--text-2` on the card's surface, `aria-hidden`; layout.ts `foldCue`, `FOLD_H`, `FOLD_W`) names the opt-in rows
whose key (`MD`, `AD`: capitals, the ink ending on the baseline, 14.8 px under the lane's top) is not wholly above it, by block:
`↓ 5 more rows: Yoginī AD, Aṣṭottarī, Cara` (a block with only its AD row below named `<name> AD`), then without
`more` (`↓ 4 rows: Aṣṭottarī, Cara`), then the count alone (`↓ 4 more rows`), the first that fits its words' room, its
title `Below the fold:` and every row by its level's name (**delta, S18 port-C close-out, IK wave 4 problem 40**: the
middle rung dropped `rows`, `↓ 4 more: Aṣṭottarī, Cara`, a count of rows beside the names of two blocks, read as four
of what it names; every rung now counts rows and says so); it follows the scroll and is gone at the end. Its words end 8 px short of
the key column (`FOLD_TEXT_W`, `G.keyX` − 8 = 128 px; the box keeps 160 px, so a key under the fold stays covered): a
key in view stands 3 px over the cue's top, and with the words reaching 6 px under that key (`↓ 4 more rows:
Aṣṭottarī, Cara` under Yoginī's `AD` at 1440 × 900 with the three rows) the two read as one stacked label (S18 review
2). A row whose key stands above the cue is in view, its lane too: the cue lies over the key column
alone, and the lane's foot is then at most 7.7 px under the cue's top, above the body's foot 14 px under it, so the
lane's labels on the time axis are in view though its link body or rail lie under the cue. The cue counted a row by its
lane and body together (`ROW_H`), so it named a row whose key and labels were in view (review 3); counted by the lane's
foot (review 1's fix), it still named Yoginī's AD row at the top of 1440 × 900 with the three rows, `↓ 5 more rows`,
its key and the lane's labels in view, the lane's foot 7 px under the cue's top over the empty key column (S18 fix 1,
the e2e shot `river-card-rows-1440`; river.test.ts "the fold cue names exactly …": with the cue's top at Cara's AD
row's top + `ROW_H` − 1 or + the key's foot, none; 1 px less, `Cara antardaśā`; a cue 15 px under Yoginī's AD row's
top, its lane's foot under the cue, names Aṣṭottarī and Cara alone; the C45 test holds each opt-in key's drawn baseline
to that foot). At 1440 × 900 with the three rows on
the body showed Yoginī's AD row cut mid-bar and Aṣṭottarī and Cara wholly below with no cue but the 6 px scroll bar
(review 3). river.test.ts "the fold cue names exactly …" (every 7 px of scroll at three body heights); e2e step four
"IN-river §11.3 Height, 1440 with the three rows: the fold cue names exactly the opt-in rows below the body's foot
and follows the scroll, none at the end" (and its 1280 twin) (at the top, after Page Down and at End, against the drawing's own rows:
a row is below where its key's baseline, the drawn `y`, is under the cue's top or its lane's foot under the body's
foot).

Height (§1 gives the same formula): the drawing is 269 px, and 275 + 82 n px with n blocks; with three blocks (521
px, the body 553 px) the drawing scrolls under the control row past a 483 px body (INSTRUMENTS T1-02 Data), or past what the view leaves it above the tree's least height
(model/dasha `TREE_MIN`), whichever is less, never below the drawing without a block (Dashas.tsx passes the room,
`riverBodyRoom`): a body that grew past the content region gave the region its scroll bar, which took 11 px from the
card, so turning a row on narrowed W (by 11 px at 1440 × 900) and moved every mark with no SHIFT. The failure note
(§4), where there is one, stands in the body between the control row and the drawing and counts in its height: the
drawing is shown in the body's room less the control row and the note, and scrolls where that is less than its height
(C172(c)). The drawing's own
scroll bar is the app's thin 6 px bar in a gutter kept whether or not it scrolls, in the card's right padding
(dashas.css `.br-river`), so W is read from the same box either way: it took another 11 px (at 1280 that put W under
`RIVER_MIN_W`'s). The page's W is 904 px at 1440 and 744 at 1280 (the card 1,100 and 940 css px less its padding,
the card column and the keys); the unit tests lay the river out at those widths (river.test.ts `W1440`, `W1280`; they
said 902 and 742, a width the page never had) and the e2e reads them (step one "IN-river §2: W is 904 px at 1440 and
744 at 1280 …"). A scroll box clips at W, so no stroke of the drawing reaches past it: the rows'
outlines and an outlined gocara bar that runs on past the window end with their right stroke centred 0.5 px inside W
(layout.ts `outline`, the lanes' `xr`; river.test.ts "no stroke of the drawing reaches past W …"). A bar that starts
within W's last 1.5 px keeps its 1 px least width instead, its left side at its instant (T-TIME), so its right stroke
may reach 1.5 px past W and be clipped there; clamped to W it had a negative width, which the SVG rejects (port-C run
S18-b3-fix2: 110 console errors; river.test.ts "a gocara bar that starts within W's last px …"). Centred on W, the
clip took the outer half of every row's right outline (2 device px at 2x with the rows off, 1 with them on). Padding
past W in the scroll box was no fix: its margin then reached 9 px into the card's padding with the focus ring, past the
8 px the body leaves (§6). "Sticky keys" (INSTRUMENTS T1-02 Data) means: the control row's caps stand above the
scroller, and the top axis (the now label, the balance, the scale and the year ticks, y 0 to the pin's top) stays in
view in a sticky band over the drawing's top (`.br-axis-sticky`, the same scene's marks, `aria-hidden`, no pointer
events), so a scrolled opt-in row is read against the year ticks, not the age axis alone; the row keys scroll with
their rows.

Nodes, counted as the kit counts them (every SVG element the drawing renders: the marks, their `<title>`s, the texts
and spans, the groups and the hits; MeasuredMount's registry): the 1,500-node budget at the 120-year zoom
(INSTRUMENTS-PORT §6.10) holds with the caution bands and the PD row (878 at W 904 and 880 at 744 in river.test.ts;
the page 983 over 137.0 years at 1440, the bands landed; 860 at the running Mahādaśā, every layer landed). With the
three blocks shown, at the running Mahādaśā the drawing holds 1,681 (W 904; 1,640 at 744), under INSTRUMENTS §1.11's
2,500; at the whole life it held 3,470 (W 904; 3,211 at 744; the page 3,578 over 137.0 years at 1440), over both
(the reference chart at X = 10, Jupiter's rail disputed, IR-DA §12 item 8): each AD row of about 200 periods drew per
period a segment with its title, a boundary and its link bodies (the earlier figures, 592 and 2,267, counted the
scene's items and left the titles out). Ruling C43: the budgets stand (2,500 nodes; the scrub's 8 ms p95 with the rows
on). So a fill row draws its boundaries as one path (`inst-fu`, each boundary a piece whose frame point is its engine
instant, so the kit's time audit still reads each within 1 s) and its link bodies as one path per class and data
(`br-ls`, `br-lt`, `br-ltr`, `br-lr`, `br-perf`, `br-dot`, `br-dot br-dot-r`, an open body's `data-open` and a rail's
lordship and qualifier kept on its path; a run a closed four-point piece, a dotted line an open two-point one, whose
dashes start again at each piece as the line's did; layout.ts `bodySink`); a labelled row's link bodies keep a mark
each. Ruling C97 (the budgets stand; first, fewer nodes per block): a labelled row draws its boundaries as one path too,
and no caution band's wash or dotted end draws a `<title>` (§11.2; the pointer title says the band's words). With the
bands landed, the drawing (`riverBase` and `riverState` with no selection, MeasuredMount's `SceneSvg` rendered) went
from 1,017 to 829 nodes at the running Mahādaśā with the three blocks at W 904 (991 to 803 at 744), from 1,691 to 1,497
at the 120-year zoom (1,535 to 1,414), from 529 to 438 at the running Antardaśā (511 to 420), and from 449 to 399 at
the running Mahādaśā with the blocks off (port-C S18 wave 4 probe, the reference chart at X = 10). No segment
draws a `<title>`, at any rung: the row's hit target lay over every segment, so a hover never showed one, and the plot
carries the period's words as its pointer title (`.br-river`'s `title`, set on a pointer move over a row and cleared
when it leaves: layout.ts `rowTitleAt`, the Viṃśottarī `segTitle` or the block's `title` of the period under the
pointer; as the Sandhi Ladder's `stretchTitleAt`, C36). A qualified rail's ring keeps its title; on a fill row its
dotted rail, a piece of the path, does not (the pointer title says the period's link with its rail and reading). Now
the whole life with the three blocks and their bands holds 1,717 nodes at W 904 and 1,552 at 744, and a frame's layout
(`riverBase` and the selection) takes 3.1 and 2.4 ms p95 (river.test.ts "C43: the whole life with the three opt-in
rows …", which asserts ≤ 2,500 and ≤ 8 ms at both widths, the fill rows' one boundary path and one path per body class,
and no title on them); C43's last step, periods under 2 px as one run mark per run, is not needed. The e2e "the river
with the three opt-in rows has N nodes at the whole life" holds the page's count to 2,500, and "C43: no segment draws a
title …" hovers a narrow Viṃśottarī AD and a Yoginī AD and reads the plot's title as each period's words. Before C43
the scrub with the three rows on missed T-PERF's 8 ms on a quiet machine too (port-C run S18-b3-fix3: the p95 12.3 ms
at 1440 at load 3.3, 13.0 ms at 1280 at load 4.0; with the rows off 6.9 and 7.1 ms in the same run); the commit was the
cost (each `]` moves the window, so the commit writes every mark, and the kit keys a layer's marks by their index,
`MeasuredMount` `Layer`, so a period entering or leaving the view rewrites every mark after it). Fewer marks a row
lower it; the e2e's figures with the rows on stand as measured (§10), and a request to IK keys marks by a stable id.

**Delta, S18 port-C review 1 items 3, 9 and 17 (C97)**: a window SHIFT (the zoom keys and caps, `[` `]` where the
window follows, All three, the selection's fit) draws its frames from the River's own state, and the tab bus's window
is written once, at the commit; a SHIFT under way turns to a new target from the frame on screen (`retarget`), and one
that stops short (a drag or a window-moving wheel takes the window, or the River unmounts) commits the frame on screen.
Each frame wrote the bus before, so every subscriber of the tab's bus (the time bar among them) re-rendered inside the
frame's time. Each frame lays the River out again and commits it; the kit's scale SHIFT, which moves the static layer
during a scale Shift and lays it out again only at the commit, is not adopted in 2A. Ruling C104 amends C97: the River
adopts it in 2B, and IK removed it (`scaleShiftTween`, `axisScale`, the mount's `scaleStatic`) while it had no caller.
What 2B's adoption takes: the River's static layer holds circles (the relation glyphs, the qualifier rings), the now
pin's path and the hatch, which a scale along x would draw as ellipses and a widened pin, and marks that do not belong
to the time axis (the card, the row keys, the caption band's and the opt-in section's full-width rules), which it would
move or stretch, as the mount neither clipped the scaled layer to the time field nor moved the texts with it. So those
marks move to the dynamic layer (drawn after the static layer and before the selection, so the order holds), every
text whose x is a time is hidden and drawn per frame through `frame(state)` with its packing redone, the marks outside
the time field are covered per frame, and the kit clips the scaled layer; river.test.ts reads the scene's static layer
in 59 places and the e2e reads `[data-layer="static"]` in two, all of which change with it.

**Known limit for 2B (C97, C104): the River with the three opt-in rows on misses its T-PERF and R-R budgets.** No
budget is changed (C43, C97). The lead's quiet bench of 2026-12-14 (`npm run bench:host`, load average 2.5 to 3.6;
SCOPE C88) times the River's engine requests, each within its budget at host p95: DA1 `bhavaLinks` 11.9 ms, DA2 `dashaBoundaryEnvelope` 12.4 ms, DA3 `expandDashaWindow` 12.2 ms (120 years 12.6
ms), GO1 `transitSignSpans` 4.38 ms (120 years 259.0 ms against 500), GO2 `gocaraAspectSpans` 2.00 ms, GO3
`doubleTransitSpans` 16.1 ms (each other against 150), and the shipped `expandDasha` 0.18 ms. That bench times no
renderer frame, so the misses are the River's own layout and commit per frame, neither the engine nor the tab bus. The
renderer's figures are the e2e's, each measured on a shared machine under load (advisory; the lead re-measures them on a
quiet machine at the gate): runs S18-w4-fix1-r1 to r3 (load 3 to 10) read the window scrub's p95 with the three rows on
at 24.2, 31.9 and 34.6 ms (≤ 8; 33.3 ms before, run S18-w4-b2rev2-r1), with them off at 7.6, 7.7 and 10.3 ms (8.7
before); the rows-on first paint 58 to 71 ms (≤ 50) and view switch 147.7 to 183.8 ms (≤ 150). Run S18-w4-b2rev1-r2
(load 3.6 to 6.5) read, with the rows on, T-PERF's first paint 63.6 and 64.3 ms at 1440 and 1280 (≤ 50), 57.4 to
70.4 ms in the five state-coverage passes that draw the rows, the `]` scrub 8.80 and 8.50 ms (≤ 8), the window scrub
29.00 ms (≤ 8) and the view switch's p95 over its eight rows-on and Aṣṭottarī passes 135.5 to 181.6 ms, six of them
over 150; with the rows off, in the same run, first paint 48.5 and 49.5 ms, the `]` scrub 5.60 and 5.40 ms and the
window scrub 6.60 ms, each within its budget. Run S18-w5-r1 (the close-out, load 5.0 to 13.8) read, with the rows on,
first paint 70.0 and 74.4 ms in T-PERF and 56.5 to 82.7 ms over the state-coverage passes, the `]` scrub 9.60 and
8.70 ms, the window scrub 29.00 ms and the view switch's p95 over its eight rows-on and Aṣṭottarī passes 172.7 to
226.0 ms (`Guru (Bṛhaspati) in gocara` and `Śani in gocara` landing 892.5 ms after their first request in one busy
run against 650 and 800, and `Link bodies` and `Aṣṭottarī applicability` 201.9 and 202.2 ms against 200); with the
rows off the view switch 121.5 to 142.3 ms, within 150, and first paint 71.5 and 57.4 ms, the `]` scrub 9.00 ms at
1440 (≤ 8, load 13.80) and the window scrub 9.00 ms at load 13.6 to 13.8; a later QA run read the rows-off `]` scrub
9.10 ms at 1440 at load 9.02 (QA dashas-38). The lead re-measures them on a quiet host.
