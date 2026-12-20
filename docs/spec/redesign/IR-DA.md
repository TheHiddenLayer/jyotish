# IR-DA: the bhāva link table, the daśā boundary envelope and the daśā window (DA1 `bhavaLinks`, DA2 `dashaBoundaryEnvelope`, DA3 `expandDashaWindow`)

Status: spec delta of Wave 2A package IR-DA (phase 2A-1; `docs/plan/INSTRUMENTS-PORT.md` §3.1, §5.3, §5.4;
`docs/plan/INSTRUMENTS.md` T1-02), written 2026-12-11 before any code. No unit spec under `docs/spec/` owns these
three requests. `docs/spec/dashas.md` owns the trees, `expandDasha`, `dashaAt` and the seed sensitivity; this file
reads them and changes none of them. So the rules live here. This file is the single source for the TypeScript engine
(`src/engine/bhavaLinks.ts`, `src/engine/dasha/window.ts`, `src/engine/dumpExt/bhavaLinks.ts`,
`src/engine/dumpExt/dashaWindow.ts`) and for the independent oracle (`oracle/py/bhava_links.py`,
`oracle/py/dasha_window.py`). Two programmers working only from this text must produce the same `bhava-links-ext` and
`dasha-window-ext` dumps (§7). The contract is IC's and is not changed here: `docs/spec/redesign/IC.md` §4 (the types),
§6 (the validators), §7.2 (the stubs), §10 (BT6, the trial offset DA2 reuses), §13 (the dump keys), §14 lines 16–19
(the bench). INT folds this file into `docs/ARCHITECTURE.md` ("Extension: bhava-links-ext" and "Extension:
dasha-window-ext", §7 here) and into the unit specs in 2B.

Changed 2026-12-15 (Port-C close-out; wording only, no rule and no engine value changes):
- §12 item 8: (f) and (h) are marked applied by the lead, with the files read, and (e) follows. Nothing of item 8 is
  pending.

Changed 2026-12-14 (Port-C green-up, wave 4; wording only, no rule and no engine value changes):
- §9 item 1 (ruling C75): the spellings the check takes are stated as its guard takes them. An optional h stands
  between s or ṣ and t or ṭ, so that sh stands for ṣ; the guard's own cases `dushthana` and `dushtana` need it. Before,
  §9 and the guard's comment left that h out. The guard and its cases are unchanged.
- §12 item 8: (g) is marked applied by the oracle twin, with the files read, its test run and the 100-case
  cross-check, and (e) follows. (b) gives S18's files as read again and its later e2e runs; (f) and (h) give the reads
  that find the lead's texts unchanged.

Changed 2026-12-14 (Port-C green-up, wave 3, the fixes after its reviews 1 and 2; wording and tests only, no rule and no
engine value changes):
- §9 item 1 (ruling C75), the fix after review 1: the check that no string spells duḥsthāna another way covers both of
  DA1-D-01's tables, reads in NFC and has its own cases. The fix after review 2: it walks every string value of each
  table but a `kind` (the contract's identifier), `coLordVariant` and the matter-varga sources among them (before, the
  table's `source` and the reasons' texts and sources alone), and §9 states the spellings it takes: in Latin, besides
  each diacritic, the split forms (a hyphen or a space after ḥ, h, s, ṣ or sh), the doubled vowel and `sh`; in
  Devanagari, an ASCII colon for the visarga and the split forms; in both scripts only at the start of a word, so that
  हिन्दुस्थान and हिंदुस्थान (Hindustan) are not such spellings. Its cases assert each.
- §12 item 8, the fix after review 1: (d) is marked applied, and (g) records that the oracle twin's test module fails
  at collection. The fix after review 2: (b) is marked applied by S18, with the files read and the e2e runs, and the
  item's head and (e) follow; (f) gives each plan file's date. (b), (f) and (g) are rewrapped.

Changed 2026-12-13 (Port-C green-up, wave 3; rulings C54 and C75 of `docs/plan/SCOPE.md`; the rule before its code):
- §5, §7.1, §10 Q3, §12 item 8 (ruling C54, which amends C31 by this file's option (2)): a `'disputed'` reason in the
  bhāva (step 3) cites the book that names the graha in its own words, by the entry's `rules`. String 7 has two forms:
  with `rules`, the bhāva's own lord, `PD 15.1 against PD 15.5: the bhāva's own lord in the bhāva (IR-DA §10 Q3); …`;
  without it, the lord of the bhāva's 5th or 9th, `BPHS 34.2–7 against PD 15.5: a lord of the 5th or 9th from the
  bhāva in the bhāva (IR-DA §10 Q3); …`. Before, both cited `PD 15.1 against PD 15.5: a lord of the 1st, 5th or 9th
  from the bhāva in the bhāva (IR-DA §10 Q3); …`, which put this spec's reading of PD 15.1's "planets owning benefic
  Bhavas" under PD 15.1's citation for seven of step 3's ten lords (Jupiter at the reference chart's x = 10 among
  them). The visible words follow: `disputed (PD 15.1 against PD 15.5)` with `occupies` and `rules`, `disputed (BPHS
  34.2–7 against PD 15.5)` with `occupies` and without `rules`, `disputed (lordship alone)` without `occupies`. The
  step-3 title sentence splits in two, one per book, so the title has four sentences. The step, the qualifier,
  `dusthana_source` (7 for both forms; §7.1: the entry's `rules`, its first element, names the form) and the dump are
  unchanged. The reason's `source` changes for the lord of the 5th or 9th; the oracle twin's §9 text check and its
  reasons follow (§12 item 8 (g)), and S18 (item 8 (b)).
- §0, §5, §8.1, §8.2, §9 item 1, §10 Q3: the lord of the 5th or 9th in the bhāva stands against PD 15.5 by BPHS
  34.2–7's "The Lord of a Kon will give auspicious results", applied from the bhāva [IMPL] as the 8th lord's koṇa
  exception is. The reading of PD 15.1's "planets owning benefic Bhavas" as the koṇa's owner is no longer used; §10 Q3
  lists it among the other readings, set aside by C54. The header comment of `src/engine/bhavaLinks.ts` follows. §12
  item 8 (e) is closed; the lead is asked to restate C32's ground (item 8 (h)), and (f)'s plan texts take C54's words.
- C75: the one spelling is `duḥsthāna`. This file uses no other; the engine's one string that named it (the error of
  `dusthanaSourceNumber`) and the tests' prose follow. `dusthana` stays only as the contract's identifier (the reason
  `kind`, `rulesDusthanaFromX`, the dump's `dusthana` and `dusthana_source`).

Changed 2026-12-13 (Port-C green-up, fix after review 2; wording only, no rule and no engine value changes):
- §5, §12 item 8 (b): the step-3 title sentence of the fix after review 1 left out PD 15.1's second sentence ("The
  same will be the result in the case of malefics if they happen to be the owners of the Bhavas concerned") and PD
  15.5's next sentence (a benefic's aspect makes such a bhāva flourish). So it made PD 15.1 conditional and PD 15.5
  absolute, and for a malefic of step 3 (Mars in Sc or Sg, Saturn in Aq or Vi) PD 15.1's condition seemed to fail on
  the graha itself. The sentence now reports both, with PD 15.1's conditions in the book's order. The k = 6 sentence
  says `and this graha is both, counted from the bhāva`: BPHS 34.2–7 counts from the Lagna, and on the reference
  chart's x = 5 Mars is the Lagna's 5th and 10th lord. §12 item 8 (b) is rewrapped. S18 sets both sentences.
- §0, §8.1, §10 Q3: PD 15.1 is cited [VERIFIED] for the bhāva's own lord in it ("their own lords") and for its words
  "planets owning benefic Bhavas", which do not say which bhāvas are benefic. That a lord of the 5th or 9th from the
  bhāva is such a planet is this spec's reading [IMPL]: the koṇa is the bhāva whose lordship BPHS 34.2–7 calls
  auspicious, and ruling C32 keeps step 3's widening, which rests on that reading. Before, §0 and §8.1 put the reading
  under PD 15.1's citation. The header comment of `src/engine/bhavaLinks.ts` follows. Whether C31's words `disputed (PD
  15.1 against PD 15.5)` stand for the lord of the 5th or 9th is asked of the lead (§12 item 8 (e), new). §12 item 8
  (f) records the lead's two plan texts that still give C5's words.

Changed 2026-12-13 (Port-C green-up, fix after review 1; wording and tests only, no rule and no engine value changes):
- §5, §12 item 8 (b): the title sentence of a `'disputed'` rail with `occupies` (step 3) no longer puts this spec's
  reading inside PD 15.1. It gives PD 15.1's words as the book has them, with its conditions (no malefic joins or
  aspects the bhāva; the planet not in depression, eclipsed or in an inimical sign), puts the koṇa (the 1st, 5th or
  9th) under BPHS 34.2–7's citation, and ends with the graha's place and lordships (`This graha is in the bhāva and
  rules both a koṇa and the 6th or 12th counted from it.`) instead of `this graha is both`, which for Saturn in Vi and
  Mars in Sg rested on the reading. §5 states the rule (never a reading under a book's citation). The x = 10 example and
  §5's paragraph on PD 15.5 mark the koṇa as this spec's reading of PD 15.1's benefic bhāva. S18 sets the new sentence.
- §10 Q3: a further reading, not taken: PD 15.1's "planets owning benefic Bhavas" as natural benefics only, a malefic
  named by 15.1 only as the bhāva's owner; Saturn in Vi and Mars in Sg would then cite PD 15.5 with `null`.
- §12 item 8: S18 has applied C31 (the words by `occupies`, the three sentences, the legend key; the river e2e's
  developer-string check passes at X = 10); the record says so, and (b) lists the one change pending, the new step-3
  sentence, with the x = 5 Mars and x = 1 Jupiter vectors of the k = 6 sentence.
- §9 item 1: the check that a `'disputed'` reason's k is never 8 and that its source follows `occupies` runs on the
  engine over all 12 bhāva signs × the seven grahas × in the bhāva or not. Before, it restated the 50-chart step check
  (whose qualifier already fixed both), so it could not fail on its own.

Changed 2026-12-13 (Port-C green-up; rulings C31 and C32 of `docs/plan/SCOPE.md`; the rule before its code):
- §5, §10 Q3, §12 item 8 (a), (b): the words of a `'disputed'` rail are ruled (C31). By the entry's `occupies`:
  `disputed (PD 15.1 against PD 15.5)` with it (step 3), `disputed (lordship alone)` without it (steps 5 and 8); book
  citations only, so no `IR-DA §10 Q3` and no `§` in visible text. The title spells out the two readings in three fixed
  sentences, chosen by `occupies` and the rail's k (a `'disputed'` reason never has k = 8). §12 item 8 (a) is closed
  and (b) lists S18's changes with their vectors. C32 keeps step 3's widening to the lord of the 5th or 9th; §10 Q3
  marks the set-aside reading so. The `qualifier` and every engine value are unchanged; the dump is unchanged.
- §5: the examples' qualifier sentence comes before the words, in its own paragraph. §9 item 1: the test also checks
  that a `'disputed'` reason's k is never 8. §12 item 8: its list of the disputed lordships names step 3, and (c) is
  marked applied (INSTRUMENTS-PORT §5.4 carries the union).

Changed 2026-12-12 (Port-C, fix after IR3 review 2; each rule change before its code):
- §0, §5, §8.1, §8.2, §10 Q3 (DISPUTED), §9 item 1: §5's step 3 is widened from the bhāva's own lord to every 6th or
  12th lord in the bhāva that also rules the 1st, 5th or 9th from it (the lord of its 5th or 9th: Jupiter for Ar and
  Cn, Venus for Ge, Saturn for Vi, Mercury for Li and Cp, Mars for Sg). PD 15.1, now quoted whole, names "planets
  owning benefic Bhavas" beside "their own lords"; BPHS 34.2–7 says "The Lord of a Kon will give auspicious results",
  and six of its seven per-Lagna lines call that lord auspicious. Before, such a lord in the bhāva cited PD 15.5 with
  `null` on the ground that PD 15.1 does not name it, which was false. String 7's words become "a lord of the 1st,
  5th or 9th from the bhāva in the bhāva"; no step or string number changes. The x = 10 example (Jupiter in Aries)
  becomes step 3, `'disputed'`; DA1-D-03's x = 9 (Saturn in Pisces, PD 15.5) is the new example of step 4, with its
  row in §8.2; §8.1 names the step-3 reasons of DA1-P-R11 x = 7 and DA1-P-SAN x = 12. A lord in the bhāva that rules
  the 7th from it stays PD 15.5 (§10 Q3's other readings).
- §5: a `'disputed'` reason is step 3's exactly when the entry's `occupies` holds, stated for S18 (§12 item 8).
- §7.1: each `lords` entry of the dump gains an eighth element, `dusthana_source`, the number of §5's string that the
  `dusthana` reason cites, so the cross-check compares the reason's source and the rail's mark. The dump changes.
- §8.2: DA1-D-03's longitudes are truncated, as the section's others are (Ma 139.204°, Ju 224.328°, Ve 48.846°).
- §12 item 8 (a), (b): the open words and S18's vectors follow step 3; the proposed words carry book citations only,
  since C5's "IR-DA §10 Q3" fails the e2e's developer-string check. The comment on the `reasons` line of IC §4 and
  `src/shared/types/instruments.ts` (C5's grant to IR-DA) names the widened case.
- §5, §9 item 1: lines rewrapped at 120 characters.

Changed 2026-12-12 (Port-C, fix after IR3 review 1; each rule change before its code):
- §0, §5, §10 Q3 (DISPUTED), §8.1, §8.2, §9 item 1: the bhāva's own lord in the bhāva, also its 6th or 12th lord
  (Venus in Ta, Mars in Sc, Saturn in Aq). PD 15.1, read now, names that lord in that place for the bhāva's good
  results (its own lord, a malefic owner included), against PD 15.5's annihilation; BPHS 34.2–7 makes the Lagna's lord
  "specially auspicious", and BPHS 34's per-Lagna lines disagree (34.23–24 Venus a malefic, 34.35–36 Mars neutral,
  34.41–42 Saturn auspicious). Its `dusthana` reason cites a seventh string, PD 15.1 against PD 15.5, with the
  qualifier `'disputed'`; before, it cited PD 15.5 with `null`, so the rail lost the mark it has with the lord outside
  the bhāva. §5's order has eight steps over the cell's seven strings. §8.1's DA1-P-R10 x = 9 states Mars's reason (Ar,
  the 6th from Sc, Mars in his own Sc) as step 3, `'disputed'`, a new vector. §8.2 gains DA1-D-03's x = 11 row
  (`'lagna'`) and x = 3 row (`'moon'`). No dumped value changes (§7.1 does not dump the reasons; the record's `source`
  is unchanged).
- §0, §5, §10 Q3, wording only: PD 15.5's next sentence (a benefic's aspect makes such a bhāva flourish) and PD 15.1's
  conditions are quoted, and the qualifier is stated not to read them (an Other reading of §10 Q3).
- §12 item 8: the contract texts that follow C5 outside this file (INSTRUMENTS-PORT §5.4, IC §18 item 17, IN-river)
  are listed as requests. The comment on the `reasons` line of IC §4 and `src/shared/types/instruments.ts` (C5's grant
  to IR-DA) names the new case. The words C5 gives for `'disputed'` do not fit it; they wait on the lead's ruling.

Changed 2026-12-12 (Port-C, ruling C5 of `docs/plan/SCOPE.md`; the rule before its code):
- §2.4, §5, §10 Q3, §12 item 8 (ruled): the `dusthana` reason gains a field `qualifier`, set by the string its source
  is: `'excepted'` for BPHS 34.2–7's two 8th-lord exceptions, `'disputed'` for lordship alone (a 6th lord that also
  rules a koṇa, and the 12th lord, outside the bhāva), `null` for PD 15.5 and BPHS 34.2–7's 6th and 8th lords. T1-02
  draws the rail for every lordship and marks it by this field; the renderer never parses `source`. No other value
  changes; the dump is unchanged (§7.1: the reasons are not dumped). Under C5, IC §4's reason type is edited by IR-DA
  (`docs/spec/redesign/IC.md` §4 and `src/shared/types/instruments.ts`, the `reasons` line only).
- §0, §7.1, §9 item 1: the qualifier is named where the source is, and tested with it.

Changed 2026-12-12 (Port-C, fix after review 2; each rule change before its code):
- §0, §5, §10 Q3 (DISPUTED): a 6th lord that also rules the 1st, 5th or 9th from the bhāva. BPHS 34.2–7 gives no
  rule for it, and BPHS 34's per-Lagna lines disagree (34.27–28 and 34.39–40 auspicious, 34.35–36 neutral, 34.23–24
  a malefic, 34.31–32 silent). Its `dusthana` reason cites lordship alone, no longer BPHS 34.2–7's 6th lord, unless it
  occupies the bhāva (PD 15.5). The claim "BPHS 34 states no such exception for the 6th lord" is withdrawn. §5's
  order has seven steps over the cell's six strings; the x = 5 example changes and x = 1 gains Jupiter. The record's
  `source` is unchanged.
- §0, §5, §10 Q3: for the 12th, BPHS 34.2–7 makes the lord's effects "depend on their association"; the rail's
  lordship alone is a design choice against that reading (DISPUTED), not a choice where the sources are silent.
  34.27–28 is no longer cited for the 8th lord's harm: its "killers" are Saturn and the Sun, Karka's 7th and 2nd
  lords, the māraka role (BPHS 44.2–5); 34.23–24 is the per-Lagna line that agrees with the 8th lord's harm.
- §3.5 and the header of `src/engine/dasha/window.ts`, wording only: the stated limit is two changes between the same
  two samples (so less than `CHUNK_MS` apart), not every pair closer than `CHUNK_MS`; the class `speed < 0` is
  astro-core's `retrograde` for Ma–Sa only, and for Rāhu the sign of its speed, not its reported `retrograde` (also
  corrected in the entry below).
- §3.4, §3.5, §9 item 1, §11: lines rewrapped at 120 characters.

Changed 2026-12-12 (Port-C, fix after review 1; each rule change before its code):
- §0, §5, §10 Q3: BPHS-G 34.2–7 states the harm of the 6th lord and of the 8th lord by lordship alone, and the
  `dusthana` reason now cites it. Where the graha does not occupy the bhāva and no exception applies, a 6th lord cites
  "the lord of the 6th", and an 8th lord cites "an 8th lord that also rules the 3rd, 7th or 11th from the bhāva" (every
  such 8th lord does, §5). "lordship alone" [IMPL] is left for the 12th only. PD 15.5 keeps its place before them. The
  record's `source` names the 6th and 8th lords under BPHS 34.2–7, so the dumped `source` string changes. §10 Q3's
  labels follow. The 34.19–22 quote is whole, and 34.29–30 is cited.
- §3.5: the class whose change is a station is stated (speed < 0, astro-core's retrograde flag for Ma–Sa; for a knrao
  pair the difference of the two speeds), and so is the ms the edge is placed at; no value changes. The step sentence
  names the five grahas sampled hourly.
- §9 item 1: the reason texts and sources are checked on every row of the §8.1 and §8.2 vectors and of the 50 seeded
  charts, both references, so every kind is compared with §5.
- §12 items 1 and 2: marked applied.

Changed 2026-12-11 (Port-C; each rule change before its code):
- §0, §5, §10 Q3 (DISPUTED): the `dusthana` reason of an 8th lord under BPHS 34's exceptions (the Sun or the Moon; a
  graha that also rules the 1st, 5th or 9th from the bhāva) cites the exception, never PD 15.5, and the record's
  `source` names BPHS 34.2–7. `rulesDusthanaFromX`, and with it T1-02's rail, is unchanged: whether the rail is drawn
  for those lords is the lead's ruling (§12 item 8).
- §2.2, §7.1: the SAV follows the chart's `strength.ashtakavarga.bavVariant` (stated; the engine always did), so the
  oracle reads the same leaf and the variant sweep patches it.
- §3.4: the sign convention holds where the counterpart does not jump; §3.6: Yoginī's jump moves a boundary by 15
  years, or by 21 the other way where s_b changes with it.
- §3.5: the algorithm is exact except for its stated limit, which the opening now says; the stations are those of Ma,
  Me, Ju, Ve, Sa and Rāhu (the Sun and the Moon never station; Ketu's are Rāhu's); the Lagna's least speed outside the
  polar rule is 167°/day (SWE), and the bound on its Θ′ is restated.
- §9 item 2: the split is tested through `charaSplits` and `charaEdges` on synthetic skies; a real chart where Mars
  passes Ketu in degree within ±U gives the comparison edge; the Saturn chart claims only its sign edges.
- §11: DA2 over 120 years is compared with the 150 ms request budget, not with S18's 1,100 ms deadline; the bench
  figures name their run (§12 item 9).

Changed 2026-12-11 (fix round 2; each rule change before its code):
- §3.3, §10 Q9: a nakṣatra system's counterpart is the period of the trial tree with P_b's **MD cycle number and key
  path**, the same rule as Chara's: the same lord chain in the same cycle, counted from the trial tree's own first MD.
  It replaces fix round 1's recurrence nearest the boundary, which put pieces where no trial tree has the period and
  left real starts outside every piece (DA2-D-13). Evaluated as `y_b(k) = y_b − Θ(k) + C × s_b(k)`, `s_b(k) =
  ⌈(g(k) − r_b) / m⌉` from the trial tree's first-MD ordinal g. `N(k)` and `E_wrap` are gone; `J_b` holds the edges
  where s_b changes (the trial tree's first MD passes P_b's MD). New vector DA2-D-14 (the Moon seed); DA2-D-13
  recomputed; §3.7's check reads the counterpart off the trial tree by cycle and key path.
- §3.5: `calendarYear` reads the zone through its transitions, found once per clock hour per request (the premise of
  E_cal's hourly scan, now stated); the knrao degree comparisons are bisected on pieces split also where the two
  grahas' speeds are equal; the nodes' stations under `core.nodes.type = 'true'` are sampled every 10 minutes, and the
  limit is stated.
- §8.3: DA2-D-04's late birth reads 121.448 s; DA2-D-11's Chara years are counted by hand; §9 and §10 Q8 no longer
  name a DA2-D-02, which never existed.
- §11: rows for a DST zone (New York) and the Lagna seed, and first-call figures beside the medians; the cost of
  `calendarYear` is the zone clock's, held by a count of zone look-ups (`test/dasha/window.cost.test.ts`).

Changed 2026-12-11 (fix round 1; each rule change before its code):
- §3.3: a nakṣatra system's counterpart is the same lord chain at its **recurrence nearest the boundary**,
  `y_b(k) = y_b − (Θ(k) − C × N(k))` with `N(k) = ⌊Θ(k) / C + ½⌋`, so `|y_b(k) − y_b| ≤ C/2`. Values change only
  where |Θ| reaches C/2 (in practice the Lagna seed with U of hours). §3.5 gains the edges `E_wrap` of N. (Withdrawn
  in fix round 2.)
- §3.4: each boundary also has `pieces`, the shift's values grouped by the stretches of trial instants on which its
  counterpart does not jump (DA2-D-03, D-04 and D-13 have two or more). The hull `[shiftMinusDays, shiftPlusDays]` is
  unchanged; `pieces` waits on an IC contract field (§12 item 7) and is in the dump now (§7.2).
- §3.5: `M_b` is taken per run (tighter; a superset still conforms), and the cost statement of §11 is the code's.
- §3.6, §8.3: the DST gap and overlap at an anniversary have vectors (DA2-O-DST, DA2-D-11, DA2-D-12).
- §0, §5, §10 Q3: the `dusthana` reason cites PD 15.5 only when the graha also occupies the bhāva (15.5 makes the
  harm depend on that occupation); the rail itself, lordship alone, is labelled [IMPL]. The record's `source` cites PD
  15.4, 15.7 and 15.20 for the count from the bhāva.
- §7.2: the variant sweep gains `dasha.chara.secondCycle`, `dasha.chara.ketuInSeedReverses`, `dasha.chara.yearLength`
  and `core.nodes.type` `true` (the only setting under which Rāhu and Ketu have stations).

Labels, as in `docs/spec/yogas.md` and IR-OV:
- **[VERIFIED x]**: the cited text was read in this session at the place given.
- **[IMPL]**: an implementation choice where the sources are silent; §10 records the choice and its reason.
- **DISPUTED**: the sources or readings disagree; §10 records the **Decision**, its **Reason** and the **Other
  reading**, and what became of the other reading.
- Vector provenance (§8): **published** (a printed chart and the author's own statement about it), **text** (a verse,
  a rule clause or a published worked rule applied to a stated or constructed chart), **derived** (worked in this file
  with SWE, the working shown). An entry a published claim states is marked **[P]**; every other entry of a published
  chart is derived from the chart's positions.

---

## 0. Sources (citation keys)

| Key | Source | Exact location read (2026-12-11) |
|---|---|---|
| BPHS-G | *Brihat Parasara Hora Sastra*, English e-text (G.C. Sharma rendering; attribution as in strength §0), archive.org `ParasharaHoraSastra`, djvu text (`BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt`) | ch. 6 vv. 13–14 (the Daśāṃśa); ch. 7 vv. 1–8 (the use of the sixteen vargas); the chapter list ch. 30–43 and ch. 34 v. 16 (Rāhu and Ketu); ch. 34 vv. 2–7 (the lords by the houses they own) and vv. 19–42 (the lines per Lagna), read again in Port-C; vv. 2–7 and 19–30 read again 2026-12-12, vv. 2–7 and 23–40 again in the fix after review 2, vv. 2–7, 23–24, 35–36 and 41–42 again in the fix after IR3 review 1, vv. 2–7 and 19–42 again in the fix after IR3 review 2; ch. 44 vv. 2–5 (the māraka bhāvas) |
| PD | Mantreśvara, *Phaladīpikā*, tr. V. Subrahmanya Sastri (2nd ed., 1950), wisdomlib `phaladeepika-by-mantreswara-text-and-translation`, doc1621587 (ch. 15, OCR not proofread) | ch. 15 ślokas 1, 4, 5, 7, 20; ślokas 1–5 read again 2026-12-12 in the fix after IR3 review 1, ślokas 1 and 5 in the fix after IR3 review 2 |
| JM | `docs/spec/jaimini-misc.md` §1 (the single Parāśarī sign lords, [VERIFIED BPHS 4.6–4.24]; co-lords), §4.1 (whole-sign graha dṛṣṭi, [VERIFIED BPHS 26.2–5]; `drishti.nodes`) | |
| DS | `docs/spec/dashas.md` §0.3–§0.5 (settings, levels, the period record), §1.1 (subdivision), §1.2 (year lengths, incl. §1.2.1 `trueSolarSidereal` and §1.2.2 `calendarYear`), §1.3 (balance), §1.4 (first period), §1.5 (stop), §1.8 (seed sensitivity), §2–§5 (the four systems), §2.4 (`expandDasha`), §2.5 (`dashaAt`), §6 (vectors V-12, V-13, V-14, V-17, C-01, C-03, E14-SENS-01) | |
| AC | `docs/spec/astro-core.md` §1.4.2 (U), §1.4.3 (the 1-ms grid and the edge definition), §1.4.4 (monotonic motion; the polar rule), §3.2 (`nodes.alwaysRetrograde`), §5.1 (SE's Lagna beyond the polar circles), §5.2 (whole-sign houses), §7.1 (`retrograde = speed < 0` for Ma–Sa) | |
| UT | `docs/spec/unknown-time.md` §6 (daśā seed candidates), §7.2 (`dashas.*`: "No tree is chosen until the user picks a candidate") | |
| IC | `docs/spec/redesign/IC.md` §4, §6, §7.2, §10, §13, §14 | |
| SKY | `docs/spec/redesign/IR-SKY.md` §5 (GO6 `houseFrom(sign, refSign)`, `src/shared/astro/houseFrom.ts`) | |
| OV | `docs/spec/redesign/IR-OV.md` §2.4 (occupant order), §8.1 (the published charts and the authors' quoted claims), §8.2 (the instrument states), §10 Q1 (6/8/12 counted from the bhāva) | |
| E10b | `test/fixtures/external/E10b.json`: the published charts of the yogas package, positions recomputed with pyswisseph from the printed birth data and checked against every placement the author states | E10b-P-SAN, -R10, -R11, -R20 (with each vector's own settings, e.g. its ayanāṃśa) |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*, as quoted [VERIFIED] in DS §1.4, §1.8 and §6 | §16.3 (the first daśā and its antardaśās; V-12), §32.2.2 (seed sensitivity; E14-SENS-01) |
| SWE | pyswisseph 2.10.03 with `resources/ephe`, Lahiri unless stated, mean node, geocentric, `swe.utc_to_jd` for UT1 and TT, run in the session scratchpad, independent of the TypeScript engine | the derived vectors of §8 |

What the sources say, in short:
- **Lords**: [VERIFIED JM §1, BPHS 4.6–4.24] one Parāśarī lord per sign. Rāhu and Ketu own no sign here (Y §1.2;
  OV §10 Q2).
- **Dṛṣṭi**: [VERIFIED JM §4.1, BPHS 26.2–5] "All Grahas give a Drishti to the 7th fully. Sani, Guru and Mangal have
  special Drishtis, respectively, on the 3rd and the 10th, the 5th and the 9th and the 4th and the 8th." The partial
  grades (¼ on the 3rd and 10th, ½ on the 5th and 9th, ¾ on the 4th and 8th, the seven grahas only) are
  `dignity.grahaAspects` (`src/engine/dignity.ts`). The nodes aspect per `drishti.nodes` (default `seventhOnly`).
- **A node with a lord**: [VERIFIED BPHS-G 34.16] "Rahu and Ketu give predominantly the effects, as due to their yuti
  with a Bhava Lord, or, as due to the Bhava they occupy." T1-02 draws it as SOLID: "a node conjunct L_X counts as
  occupying per BPHS 34.16".
- **The 6th, 8th and 12th from the bhāva**: [VERIFIED PD 15.5] "When a Bhava has its lord in the 6 th, the 8 th or the
  12 th, or is occupied by the lord of any of these three … it suffers annihilation"; [VERIFIED PD 15.4] "counted from
  the Lagna or other Bhava under consideration"; [VERIFIED PD 15.7] "the lord of the 8 th house reckoned from the
  Bhava"; [VERIFIED PD 15.20] "that Bhava should be considered as the Lagna and the effects of the 12 houses reckoned
  therefrom". 15.4, 15.7 and 15.20 count from the bhāva. The second clause of 15.5 names the lords of the 6th, 8th and
  12th from the bhāva but makes the harm depend on such a lord **occupying** the bhāva. 15.5 goes on: such a bhāva,
  if "aspected by a benefic planet", "will be in a flourishing condition". The rail does not read that sentence: it
  draws a lordship, and the row's `fullDrishti` and `partialDrishti` show the aspect (§5, §10 Q3).
- **The 6th and 8th lords by lordship alone**: [VERIFIED BPHS-G 34.2–7] "Any Grah, owning Sahaj, Ari, or Labh Bhava,
  will give evil effects" (Ari is the 6th; Sahaj and Labh, the 3rd and the 11th). The 8th lord "is not auspicious, as
  he owns the 12th from Dharm Bhava"; if he "simultaneously owns Sahaj, Yuvati, or Labh Bhava, he will prove
  specifically harmful" (the 3rd, 7th or 11th). The per-Lagna line that agrees for the 8th lord: [VERIFIED BPHS-G
  34.23–24] for Vṛṣabha Lagna Jupiter (the 8th and 11th lord) is among the malefics. [VERIFIED BPHS-G 34.27–28] for
  Karka Lagna "Sani and Surya are killers": Saturn rules the 7th and the 8th and the Sun the 2nd, and [VERIFIED BPHS-G
  44.2–5] "Dhan and Yuvati Bhava are Marak" (the 2nd and the 7th), so that line names the māraka role, not the 8th
  lordship, and is not cited for it. So T1-02's negation rail, "the lord rules the 6th, 8th or 12th from X" for
  lordship alone, is BPHS 34.2–7's rule for the 6th and the 8th, stated from the Lagna and applied from the bhāva (§10
  Q3), except for a 6th lord that also rules a koṇa (below).
- **The 12th lord**: [VERIFIED BPHS-G 34.2–7] "The effects, due to the Lords of Vyaya and Randhr Bhava, will depend on
  their association." For the 8th the verse goes on to state the effects of the lordship itself (above); for the 12th
  it states none. So the rail's link by lordship alone for the 12th is T1-02's design, made against that reading
  (DISPUTED, §10 Q3).
- **The 8th lord's exceptions**: [VERIFIED BPHS-G 34.2–7] "Randhr's lordship of Surya and Candr is not evil", and the
  8th lord's "simultaneous ownership of a Kon will bestow auspicious effects" (a koṇa is the 1st, 5th or 9th; "Lagn is
  a Kendr, as well as a Kon"). [VERIFIED BPHS-G 34.29–30] for Siṃha Lagna Jupiter (the 5th and 8th lord) is among the
  auspicious; [VERIFIED BPHS-G 34.19–22] for Meṣa Lagna, "Even though Mangal is the Lord of Randhr Bhava, he will be
  helpful to auspicious Grahas" (the same line names Jupiter and the Sun as the auspicious). BPHS 34 states these from
  the Lagna; the rail counts from each bhāva as PD 15.20 makes the bhāva the Lagna, so they are applied from the bhāva
  (§10 Q3).
- **A 6th lord that also rules a koṇa** (from the bhāva's sign: Ta, Venus, the 1st; Cn, Jupiter, the 9th; Vi, Saturn,
  the 5th; Sc, Mars, the 1st; Cp, Mercury, the 9th): [VERIFIED BPHS-G 34.2–7] gives both "The Lord of a Kon will give
  auspicious results" and the 6th lord's evil effects, and does not say which prevails. The per-Lagna lines disagree.
  [VERIFIED BPHS-G 34.27–28] Karka Lagna: "Mangal, Guru and Candr are auspicious" (Jupiter); [VERIFIED BPHS-G 34.39–40]
  Makara Lagna: "Sukr and Budh are auspicious" (Mercury); [VERIFIED BPHS-G 34.35–36] Vṛścika Lagna: "Mangal is neutral"
  (Mars); [VERIFIED BPHS-G 34.23–24] Vṛṣabha Lagna: "Guru, Sukr and Candr are malefics" (Venus); [VERIFIED BPHS-G
  34.31–32] the Kanyā line does not name Saturn. So the reason of such a lord outside the bhāva cites neither the 6th
  lord's harm nor an exception, but lordship alone (DISPUTED, §10 Q3); in the bhāva it cites PD 15.1 against PD 15.5
  as the bhāva's own lord (Ta, Sc) and BPHS 34.2–7 against PD 15.5 as the lord of its 5th or 9th (Cn, Vi, Cp) (below).
- **A 6th or 12th lord in the bhāva that also rules the 1st, 5th or 9th from it** (from the bhāva's sign, one graha
  each: the bhāva's own lord, Venus for Ta, Mars for Sc, Saturn for Aq; the lord of its 5th or 9th, Jupiter for Ar and
  Cn, Venus for Ge, Saturn for Vi, Mercury for Li and Cp, Mars for Sg; none for Le and Pi). PD 15.5 names this graha in
  this place for the bhāva's annihilation ("occupied by the lord of any of these three"). [VERIFIED PD 15.1] names the
  bhāva's own lord in it for the opposite, and beside it "planets owning benefic Bhavas", without saying which bhāvas
  are benefic: "All Bhavas will produce completely their good results if they are occupied or aspected by benefics or
  their own lords, or planets owning benefic Bhavas and are free from association or aspect of malefics"; "the same" for
  malefics that "happen to be the owners of the Bhavas concerned"; and the good effect holds for all the planets when
  they are not in depression, not "eclipsed" and not in inimical signs. [VERIFIED BPHS-G 34.2–7] names the koṇa as the
  bhāva whose lordship is auspicious by itself: "The Lord of a Kon will give auspicious results", and "The Lord of Lagn
  is specially auspicious, as Lagn is a Kendr, as well as a Kon"; it judges a kendra's lordship by the graha's nature
  ("Benefics, owning Kendras, will not give benefic effects"). So the book that names the graha in its own words is PD
  15.1 for the bhāva's own lord ("their own lords") and BPHS 34.2–7 for the lord of its 5th or 9th, the lord of a koṇa,
  a rule BPHS states from the Lagna and this spec applies from the bhāva as it applies the 8th lord's koṇa exception
  [IMPL] (ruling C32 keeps step 3's widening to this lord; ruling C54 cites BPHS 34.2–7 for it). PD 15.1's "planets
  owning benefic Bhavas" is not read as the koṇa's owner (§10 Q3's other readings). The per-Lagna lines disagree. For
  the own lord: [VERIFIED BPHS-G 34.23–24] Vṛṣabha: "Guru, Sukr and Candr are malefics" (Venus); [VERIFIED BPHS-G
  34.35–36] Vṛścika: "Mangal is neutral"; [VERIFIED BPHS-G 34.41–42] Kumbha: "Sukr and Sani are auspicious" (Saturn, the
  1st and 12th lord). For the lord of the 5th or 9th, six lines call it auspicious and one is silent: [VERIFIED BPHS-G
  34.19–22] Meṣa names Jupiter among the auspicious; [VERIFIED BPHS-G 34.25–26] Mithuna: "Sukr is the only auspicious
  Grah"; [VERIFIED BPHS-G 34.27–28] Karka: "Mangal, Guru and Candr are auspicious"; [VERIFIED BPHS-G 34.31–32] Kanyā:
  "Budh and Sukr are auspicious", Saturn not named; [VERIFIED BPHS-G 34.33–34] Tulā names Mercury among the auspicious;
  [VERIFIED BPHS-G 34.37–38] Dhanu: "Mangal and Surya are auspicious"; [VERIFIED BPHS-G 34.39–40] Makara: "Sukr and Budh
  are auspicious". So the reason of such a lord cites PD 15.1 against PD 15.5 for the bhāva's own lord and BPHS 34.2–7
  against PD 15.5 for the lord of its 5th or 9th (DISPUTED, §10 Q3; ruling C54). An 8th lord that rules the 1st, 5th or
  9th from the bhāva (Ar, Ge, Le, Li, Aq) is BPHS 34.2–7's koṇa exception, in the bhāva or not.
- **The reason's source**: BPHS 34.2–7's exception for an 8th lord it excepts; else, for a 6th or 12th lord in the bhāva
  that also rules the 1st, 5th or 9th from it, PD 15.1 against PD 15.5 as its own lord and BPHS 34.2–7 against PD 15.5
  as the lord of its 5th or 9th; else PD 15.5 when the graha also occupies X; else BPHS 34.2–7 for the 6th lord that
  rules no koṇa from X and for the 8th lord; else lordship alone (§5). Its `qualifier` (ruling C5) is `'excepted'` with
  an 8th-lord exception, `'disputed'` with a book against PD 15.5 or with lordship alone, and `null` otherwise (§5).
- **The matter varga**: [VERIFIED BPHS-G 7.1–8] "spouse from Navahs, power (and position) from Dashahs" (the Navāṃśa
  and the Daśāṃśa); [VERIFIED BPHS-G 6.13–14] the Daśāṃśa counts "from the same Rasi for an odd Rasi and from the 9th
  with reference to an even Rasi". T1-02 asks for "D9 for 7, D10 for 10; BPHS 7".
- **From the Moon**: [VERIFIED BPHS-G 74.5–9, as read for OV §0] the bhāvas counted from the Candra's rāśi.
- **Seed sensitivity**: [VERIFIED PVR §32.2.2, DS §1.8] "If we add m minutes to the birthtime, we should subtract
  (n x m)/4 days from dasa dates and vice versa." PVR's figure assumes a 24-hour nakṣatra and savana years; DA2 is
  the exact version of the same quantity, taken over the whole window [−U, U] instead of its first derivative.
- **The first daśā**: [VERIFIED PVR §16.3, DS §1.4] the first MD is generated at full length from its nominal start,
  so a few antardaśās may be over before the birth.

---

## 1. Conventions (normative)

- Signs are integers 0..11 (Ar = 0). `sign(P) = floor(lon / 30)` of the chart's sidereal longitude in [0, 360). The
  Lagna sign is `lagna.sign`. All counts are inclusive whole-sign counts: `houseFrom(sign, refSign) = ((sign −
  refSign) mod 12) + 1` (SKY §5; `mod` is non-negative).
- `LORD` = Ar Ma, Ta Ve, Ge Me, Cn Mo, Le Su, Vi Me, Li Ve, Sc Ma, Sg Ju, Cp Sa, Aq Sa, Pi Ju (JM §1).
- `CANON` = Su Mo Ma Me Ju Ve Sa Ra Ke (`PLANET_IDS`); `SEVEN` = its first seven.
- `fullAspectOffsets(g)` (sign offsets; JM §4.1, `dignity.ts`): every graha 6; Ma 3, 6, 7; Ju 4, 6, 8; Sa 2, 6, 9; Ra
  and Ke by `jaimini.drishti.nodes` (`seventhOnly` 6; `none` nothing; `jupiterLike` 4, 6, 8). An offset of 0 is never an
  aspect.
- `MS = 86400000` (ms per day). `jd(k) = jdUt + k / 86400000` for an integer k in ms, the quotient first, then the sum
  (AC §1.4.3; `jdAtMs`).
- `yd` = the tree's linear year length in days (DS §1.2). "Linear model": every `dasha.yearLength` except
  `calendarYear` and `trueSolarSidereal`.
- A **trial chart** at k is IC §10's BT6 chart with `trialOffsetMs = k`: `jdUt + k / 86400000`, `jdTt + k / 86400000`
  (ΔT held), every other input unchanged; its daśā calendar zone is the recorded zone with `birthUtcMs + k` when the
  zone carries `birthUtcMs` (DS §1.2.2), and the recorded zone otherwise (its `u0` is then `uJ` of `jd(k)`).
- Every result is a pure function of `(input, settings)` and the request's own fields. None of the three requests
  writes anything.

---

## 2. DA1: the bhāva link table (`bhavaLinks`)

### 2.1 Request, refusals, reference

`bhavaLinks(req: BhavaLinksRequest, opts: { signal?: CancelSignal } = {}): BhavaLinks` (IC §4; validator IC §6:
`reference` is `'lagna'` or `'moon'`).

1. **Unknown time.** `input.timeKnown === false` is INVALID_INPUT (`TimeError('INVALID_INPUT')`), message
   `bhavaLinks: the birth time is unknown`. The Lagna, `houseFromLagna`, the SAV and the D9 and D10 reference signs
   all change over the day; T1-02 under an unknown time shows the daśā candidates (UT §6, §7.2), and each candidate is a
   known-time input. [IMPL; §10 Q7]
2. **Polar births** are computed. The Lagna is SE's (AC §5.1, as every chart's); DA1 reads only signs (§2.6).
3. **Reference.** `R = lagna.sign` for `'lagna'`, `R = bodies.Mo.sign` for `'moon'` (BPHS 74.5–9; OV §4.1).
4. **The chart** is `computeChart(input, settings, { sensitivity: false })`; DA1 reads its `bodies`, `lagna`,
   `ashtakavarga.sav` and the D9 and D10 signs of its `vargas`, and nothing else.
5. `coLordVariant` is always `'parashariSingle'`: one lord per sign, no node co-lordship (§10 Q1).

### 2.2 The row of bhāva x (x = 1..12, `houses[x − 1]`)

| Field | Value |
|---|---|
| `x` | x |
| `sign` | `Xs = (R + x − 1) mod 12` |
| `lord` | `L = LORD[Xs]` |
| `lordSign` | `sign(L)` |
| `lordHouse` | `houseFrom(sign(L), R)` |
| `houseFromLagna` | `houseFrom(Xs, lagna.sign)` (equals x when `reference = 'lagna'`) |
| `occupants` | the nine grahas with `sign(g) = Xs`, by ascending longitude, ties in CANON order (OV §2.4; the Lagna is not a graha) |
| `fullDrishti` | the grahas g with `(Xs − sign(g)) mod 12 ∈ fullAspectOffsets(g)`, in CANON order (the `grade: 1` entries of `grahaAspects` whose `toSign` is Xs) |
| `partialDrishti` | the grahas with an entry of `grahaAspects` on Xs with `grade < 1`, in CANON order (the seven grahas only) |
| `sav` | `chart.ashtakavarga.sav[Xs]` (the chart's own settings: its `strength.ashtakavarga.bavVariant` table) |
| `matterVarga` | §2.5 |
| `lords` | §2.3 |

### 2.3 The link flags of each graha g on bhāva x

For each g in CANON:

| Flag | True iff | T1-02 tier |
|---|---|---|
| `rules` | `L = g` | SOLID |
| `occupies` | `sign(g) = Xs` | SOLID |
| `nodeWithLord` | `g ∈ {Ra, Ke}` and `sign(g) = sign(L)` (BPHS 34.16) | SOLID |
| `aspects` | `(Xs − sign(g)) mod 12 ∈ fullAspectOffsets(g)` | TINT |
| `conjunctLx` | `g ∈ SEVEN`, `g ≠ L` and `sign(g) = sign(L)` | TINT |
| `aspectsLx` | `g ≠ L` and `(sign(L) − sign(g)) mod 12 ∈ fullAspectOffsets(g)` | TINT |
| `rulesDusthanaFromX` | the k ∈ {6, 8, 12} with `LORD[(Xs + k − 1) mod 12] = g`; `null` if none | negation rail |

- `rulesDusthanaFromX` is single-valued. A graha that rules two signs rules a pair whose difference is 1, 3, 5, 7, 9
  or 11 signs (Ma Ar–Sc 7; Ve Ta–Li 5; Me Ge–Vi 3; Ju Sg–Pi 3; Sa Cp–Aq 1, all mod 12 both ways); the 6th, 8th and
  12th from one sign differ by 2, 4, 6, 8 or 10 signs. An odd difference never equals an even one. Rāhu and Ketu rule
  nothing, so theirs is always `null`.
- `lords` holds an entry for g only when at least one flag is true or `rulesDusthanaFromX` is not `null`; the keys are
  inserted in CANON order. A graha with no link has no entry, so `lords[g] === undefined` means "no link".
- `indirect` is `[]` for every entry: no source read names the star-lord or dispositor links T1-02 lists on hover
  (§10 Q5).
- `rules` and `aspects` may both hold (the lord aspects its own bhāva: Saturn in Scorpio and Capricorn in DA1-D-01);
  `rules` and `occupies` both hold when the lord is in X. `conjunctLx` and `aspectsLx` never hold for L itself.

### 2.4 Reasons

`reasons` holds one item per true flag, then one for a non-null `rulesDusthanaFromX`, in this order: `rules`,
`occupies`, `nodeWithLord`, `aspects`, `conjunctLx`, `aspectsLx`, `dusthana`. `text` and `source` are §5's exact
strings. The `dusthana` reason also carries §5's `qualifier` (ruling C5); no other kind has that field.

### 2.5 The matter varga (x = 7 and x = 10 only)

| x | `varga` | Source string |
|---|---|---|
| 7 | `'D9'` | `BPHS 7.1–8: spouse from the Navāṃśa` |
| 10 | `'D10'` | `BPHS 7.1–8: power and position from the Daśāṃśa` |

- `refSign` = the varga sign of the Lagna (`'lagna'`) or of the Moon (`'moon'`), from the chart's `vargas`
  (`docs/spec/vargas.md`; D9: `floor(lon × 9 / 30) mod 12`; D10: BPHS 6.13–14, an odd sign from itself, an even sign
  from its 9th, 3° parts).
- `xSign = (refSign + x − 1) mod 12`; `lord = LORD[xSign]`; `lordSign` = the varga sign of that lord;
  `house = houseFrom(lordSign, refSign)`.
- Every other x has `matterVarga: null`. The pairing is [VERIFIED BPHS-G 7.1–8]; counting the house within the varga
  from its own Lagna or Moon is [IMPL] (T1-02's `D10: 10th lord <graha> in <n>`).

### 2.6 What DA1 does not read, and the edge cases

- Motion: a retrograde or stationary graha, or a retrograde re-entry into a sign, changes nothing; every flag reads
  `sign(g)` at the chart's instant. A graha exactly on a cusp (lon = 30·s) is in sign s.
- The bhāva chalit (OV §10 Q5), degrees, strengths, dignities and the bhāva kāraka (IC §4, R11: added only with a
  sourced table and an external vector) are not read and not emitted.
- DST and the zone affect only the chart's instant, which DA1 takes as computed.
- Polar: computed (§2.1); DA1-D-03 is the fixture's polar state.

---

## 3. DA2: the daśā boundary envelope (`dashaBoundaryEnvelope`)

### 3.1 Request and refusals

`dashaBoundaryEnvelope(req: DashaBoundaryEnvelopeRequest, opts: { signal?: CancelSignal } = {}):
DashaBoundaryEnvelope` (IC §4; validator IC §6: `system` one of the four; `uncertaintySec` an integer 0..21600;
`depth` 1, 2 or 3; the window `startJdUt < endJdUt`, at most 120 × 365.25 days).

INVALID_INPUT (`TimeError('INVALID_INPUT')`) when:
1. `input.timeKnown === false` (UT §7.2: no tree is chosen until a candidate is picked);
2. the seed is the Lagna (`system = 'chara'`, or `'vimshottari'` with `dasha.vimshottari.seed = 'lagna'`) and the
   chart's latitude fails AC §1.4.4's rule, `|lat| + ε_true(jdUt) ≥ 89.99°` (the Lagna is then not monotonic, and the
   ±U Lagna is not a fact; the chart itself is still computed).

DATE_OUT_OF_RANGE when a trial instant `jd(k)` of §3.5's set K is outside the ephemeris, or when an `inst_k` of §3.4
is undefined (`trueSolarSidereal`, DS §1.2 R1).

### 3.2 The boundaries

- `T0` = the chart's own tree, `chart.dashas[system]`; deeper levels than `T0.levelsComputed` come from `expandDasha`
  (bit-identical to an eager tree, DS §2.4). `d = min(depth, T0.maxLevels)`.
- A **boundary** is a period P of T0 with `P.level ≤ d`, `P.startJdUt < P.endJdUt` (a `zeroLength` period draws
  nothing and is not a boundary, DS §5.4) and `startJdUt ≤ P.startJdUt < endJdUt` (the request's window). The end of
  the tree is not a boundary.
- `path` = the 0-based index path: the index of the MD in `T0.periods`, then the index in each parent's `children`
  (counting every child, zero-length ones included). `level = path.length`. `jdUt = P.startJdUt` exactly.
- Order: depth-first pre-order, which is ascending `jdUt` with ties by ascending `level` (a parent and its first child
  share a start).
- `system` and `uncertaintySec` echo the request. U_ms = 1000 × `uncertaintySec`.

### 3.3 The counterpart of a boundary in a trial tree

For an integer k with −U_ms ≤ k ≤ U_ms, `T(k)` is the tree of `system` of the trial chart at k (§1). Each boundary b
(period P_b, start offset `y_b` in daśā years from the birth as the engine records it, DS §1.2.1 "Year offsets") has
one counterpart offset `y_b(k)`:

**The counterpart, every system.** The period of T(k) with P_b's MD cycle number and P_b's key path below it; `y_b(k)`
is its start offset in daśā years from the trial birth. The MD cycle number is the engine's `cycle`: for Chara DS
§5.5's cycle; for a nakṣatra system `1 + ⌊j / m⌋` for the tree's j-th MD counted from its first (j = 0), m the number
of lords in the system's order table (9, 8, 8). So the counterpart is the same chain of lords in the same cycle,
counted from the trial tree's **own** first MD. If T(k) stops before that cycle (DS §1.5), the tree continues by its
cycle until the period exists (DS §5.5 for Chara; the order table repeated for a nakṣatra system). Each cycle holds
every lord (every sign) as an MD and each MD every lord as a child, so the period always exists. §10 Q9 records the
choice.

**Nakṣatra systems** (Viṃśottarī, Yoginī, Aṣṭottarī): the evaluation. The tree, in daśā years, is a fixed cycle of
length C (120, 36, 108) placed by the birth's position in it:
```
φ(k) = cum(L0(k)) + years(L0(k)) × elapsed(k)       // in [0, C)
```
where `L0(k)` and `elapsed(k)` are the first lord and the elapsed fraction of the trial chart (DS §2.2, §3, §4.2: the
seed, `startStar`, the balance method, the Aṣṭottarī scheme), `years(L)` the lord's full years, and `cum(L)` the sum
of the full years of the lords before L in the system's order table, counted from the table's first entry. `i(k)` is
the index of `L0(k)` in that table (0..m − 1; Viṃśottarī from Ketu, Yoginī from Maṅgalā, Aṣṭottarī from Sūrya), and
`i_b` the index of the lord of P_b's MD. Then
```
wrap(x, M) = x − M × ⌊x / M + ½⌋
Θ(0) = 0
Θ(k) = Θ(k − 1) + wrap(φ(k) − φ(k − 1), C)   for k > 0,   Θ(k) = Θ(k + 1) − wrap(φ(k + 1) − φ(k), C)   for k < 0
g(0) = 0
g(k) = g(k − 1) + wrap(i(k) − i(k − 1), m)   for k > 0,   g(k) = g(k + 1) − wrap(i(k + 1) − i(k), m)   for k < 0
r_b = (i_b − i(0)) mod m                             // mod non-negative
s_b(k) = ⌈(g(k) − r_b) / m⌉                          // an integer
y_b(k) = y_b − Θ(k) + C × s_b(k)                     // evaluated in this form: (y_b − Θ(k)) + C × s_b(k)
```
- Θ is φ lifted off the circle, the trial birth's place in daśā years from the birth's: inside one nakṣatra φ moves by
  far less than C/2 per ms, and at a nakṣatra edge it is continuous (Viṃśottarī, Aṣṭottarī: each lord's end is the
  next lord's start, also at the wrap to the table's first lord) or jumps by a fixed amount (Yoginī at Revatī to
  Aśvinī: Ulkā's end, φ = 21, to Bhrāmarī's start, φ = 6, a jump of −15, wrapped to −15 since |−15| < 18). No jump of
  the tables equals C/2, so the floor never meets a half there.
- g is the trial tree's first MD counted in MDs from T0's first, along T0's sequence of MDs continued both ways. It
  changes only where the first lord does: +1 at each edge of Viṃśottarī and Yoginī and at each group edge of
  Aṣṭottarī, and −2 at Yoginī's jump (Ulkā back to Bhrāmarī, the same −15 years as Θ). No step equals m/2, so the floor
  of `wrap` never meets a half.
- Why the formula is the definition: in that continued sequence the MD m places later starts C years later. P_b's MD
  is T0's MD `m × (cycle_b − 1) + r_b`; its counterpart is T(k)'s MD `j = m × (cycle_b − 1) + ((r_b − g(k)) mod m)`,
  which is MD `g(k) + j` of the sequence, and `g(k) + j − (m × (cycle_b − 1) + r_b) = m × s_b(k)`: s_b(k) cycles after
  P_b's MD. The child path sits at the same place in its MD in both trees, and offsets from the trial birth subtract
  Θ(k). Every level therefore shifts together, by the MD's r_b.
- s_b(k) is constant on each run of `E_struct` (§3.5). It is 0 while r_b − m < g(k) ≤ r_b. Where the trial tree's
  first MD passes P_b's MD (g(k) reaches r_b + 1), the trial tree starts after the place T0 has P_b at, and the
  counterpart is the next cycle's period, about C years later (s_b = 1; DA2-D-14, the Moon seed; DA2-D-13, the Lagna
  seed). Where the trial tree's first MD falls back to P_b's lord a cycle earlier (g(k) reaches r_b − m), P_b's MD is
  that first MD, about C years earlier (s_b = −1). Within ±6 hours the Moon crosses at most one nakṣatra edge on each
  side, so g(k) ∈ {−1, 0, 1} (Yoginī −2..2, with its jump): s_b ≠ 0 there only for r_b = 0 after a forward edge
  (s_b = 1) and r_b = m − 1 after a backward one (s_b = −1); under Yoginī also r_b ∈ {6, 7} after the forward jump
  (s_b = −1: T0's Bhrāmarī, about 21 years after the birth, is the first MD of a trial tree born in Aśvinī) and
  r_b ∈ {0, 1} after the backward one (s_b = 1). The Lagna seed passes many nakṣatras within hours (DA2-D-13).
- After Yoginī's forward jump with s_b = 0 the counterpart of a boundary is 15 years later (DA2-D-03).

**Chara**: the evaluation. `y_b(k)` is computed with the tree's own arithmetic on the trial chart's MD sequence and
years: MD offsets the running integer sums from 0 (DS §1.4), each deeper start `parentStart + (DY × i) / 12` of the
parent's span DY (DS §1.1, twelve equal children in the AD order).

### 3.4 The shift and the envelope

```
shift_b(k) = inst_k(y_b(k)) − inst_0(y_b)          // days; inst_k = the year-to-instant map of T(k)
  linear models:      shift_b(k) = k / 86400000 + (y_b(k) − y_b) × yd      // evaluated in this form
  calendarYear:       inst_k = DS §1.2.2's instant() with jdBirthUt = jd(k) and the trial zone (§1); A(0) = jd(k)
  trueSolarSidereal:  inst_k = DS §1.2.1's instant() with A(t) the Sun's advance since jd(k)
shiftMinusDays(b) = min { shift_b(k) : k integer, −U_ms ≤ k ≤ U_ms }      // ≤ 0, since shift_b(0) = 0
shiftPlusDays(b)  = max { shift_b(k) : … }                                // ≥ 0
maxDevDays        = max over the boundaries of max(−shiftMinusDays, shiftPlusDays); 0 when there is none
```
- A value equal to zero is written `+0`, never `−0`.
- For a nakṣatra system under a linear model, `y_b(k) − y_b = −Θ(k) + C × s_b(k)` depends on b only through r_b, so
  the boundaries of one MD, and of every MD whose s_b equals theirs on all of [−U, U], have the same pair (DA2-D-01:
  every boundary; DA2-D-14: the Mercury MD's against the Ketu MD's) and the same pieces.
- Sign convention: a later trial birth moves a nakṣatra daśā's boundaries earlier (PVR §32.2.2: "subtract"), so
  `shift_b(+U_ms) < 0` for a boundary whose counterpart does not jump within (0, U_ms] (no member of J_b there; under
  `calendarYear` apart from `E_cal`'s steps of at most a day). Where it jumps, the shift at +U can be positive
  (DA2-D-03: +5472.55 d after Yoginī's jump; DA2-D-14's Mercury–Saturn: +43816.3 d one cycle on). Chara boundaries
  move with the birth.
- U = 0 gives `{0, 0}` and the one piece `[0, 0]` for every boundary, and `maxDevDays = 0`.

**Pieces.** The hull `[shiftMinusDays, shiftPlusDays]` is not where the period can start when its counterpart jumps
within ±U: between the jumps the shift sweeps one interval, and the intervals can lie years apart (DA2-D-03: a 15-year
hull over two 3- to 11-day pieces). So each boundary also has
```
J_b    = the k ∈ (−U_ms, U_ms] at which the counterpart jumps:
           nakṣatra systems: the edges e of E_struct (§3.5) with s_b(e) ≠ s_b(e − 1), and under Yoginī the edges
             where the seed passes from Revatī to Aśvinī (c(e − 1) = 26, c(e) = 0), the tables' only jump (§3.3)
           Chara: the edges e of E_struct with y_b(e) ≠ y_b(e − 1) (the computed offsets compared exactly)
stretch = a maximal run of integers of [−U_ms, U_ms] with no member of J_b in (its first, its last]
piece   = [min, max] of shift_b over the members of K_b (§3.5) in one stretch
pieces(b) = the pieces of all stretches in ascending order of min, each merged with the one before it while its min ≤
            that one's max; every value +0 for zero
```
- `pieces(b)[0][0] = shiftMinusDays` and the greatest max is `shiftPlusDays`; one piece holds 0 (k = 0). With no jump
  (DA2-D-01, D-05, D-06, D-07, D-10, T-01; DA2-D-14's Ketu boundaries) there is one piece, equal to the hull.
- Inside a stretch the counterpart is one period whose start moves continuously and monotonically with k, except at the
  `E_cal` edges of `calendarYear`, where it steps by a day or by a zone transition (at most a day); a piece spans those
  steps (DA2-D-05: one piece). At a member of J_b the counterpart jumps by Yoginī's 15 years (or 21 years the other way
  where s_b changes there too, 15 − 36), by C years (a change of s_b: the trial tree's first MD passes P_b's MD, or
  falls back to its lord a cycle earlier), or by a Chara step (at least 1/144 year at depth ≤ 3, the least step of the
  subdivided integer years); pieces that stay apart after merging are separated by spans in which the period cannot
  start.
- `pieces` is a field of each boundary row of `DashaBoundaryEnvelope` (§12 item 7, applied by INT); the dump writes it
  (§7.2).

### 3.5 The reference algorithm (exact but for its stated limit)

Any algorithm that returns §3.4's values conforms. This one is exact except for its stated limit (below, "Finding the
edges"): under `core.nodes.type = 'true'`, two of a node's stations, or two sign changes of a knrao speed difference
with a node, that fall between the same two samples (so less than `CHUNK_MS`, 10 minutes, apart) are not split, and a
cusp or a degree comparison crossed twice between them is missed (Chara only):

1. **Edges.** An edge of a classification c is an integer k with −U_ms < k ≤ U_ms and `c(k) ≠ c(k − 1)` (AC §1.4.3,
   "a change at k"). For boundary b, `E_b = E_struct ∪ E_cal(b)`:
   - `E_struct`, nakṣatra systems: c(k) = the nakṣatra index (0..26; under `ashtottari.nakshatraScheme =
     'bphs28Abhijit'` the 28-part index of DS §4.2) of the seed longitude at `jd(k)` (the Moon's, or the Lagna's
     under `vimshottari.seed = 'lagna'`).
   - `E_struct`, Chara: c(k) = the tuple (the Lagna's sign; the nine grahas' signs; under `chara.variant = 'knrao'`
     the two booleans `degInSign(Ma) > degInSign(Ke)` and `degInSign(Sa) > degInSign(Ra)`, the final tie-break of DS
     §5.3 step 4).
   - `E_cal(b)`, `calendarYear` only: c(k) = the tuple (`D0(k)`, `o0(k)`, and for each anniversary n ∈ M_b the pair
     (`Dn(k)`, `oStar_n(k)`)) of DS §1.2.2. `M_b` = the union, over the runs [p, q] of `E_struct` (maximal runs of
     integers of [−U_ms, U_ms] with no such edge in (p, q]), of {⌊y_lo⌋, …, ⌊y_hi⌋ + 1}, y_lo and y_hi the
     least and greatest of y_b(p) and y_b(q): on such a run y_b is monotonic (constant for Chara), and `inst_k(y)`
     reads A(⌊y⌋) and A(⌊y⌋ + 1) only. These change only where `u0(k)` meets a transition τ of the zone (`o0`), where
     `w0(k)` meets a wall midnight (`D0`, and with it `Dn`), and where `L_n(k) + j × 3600000 = τ` (j = −36..36) or
     `L_n(k) − o = τ` (o an offset of the zone) (`oStar_n`). A non-edge in the list is harmless, and so is a larger
     M_b.
2. **Candidates.** `K_b = {−U_ms, 0, U_ms} ∪ {e − 1, e : e ∈ E_b}`. `J_b` (§3.4) ⊆ `E_struct`, so every stretch's
   first and last instants are in K_b.
3. **Evaluate** `shift_b(k)` at every k ∈ K_b (Θ and g by walking K_b outward from 0: between two consecutive members
   with no edge between them φ is continuous and the first lord the same, so `Θ(k2) = Θ(k1) + wrap(φ(k2) − φ(k1), C)`
   and `g(k2) = g(k1) + wrap(i(k2) − i(k1), m)` hold for every consecutive pair).
   The minimum and maximum over K_b are §3.4's values, and the minimum and maximum over each stretch's members of K_b
   its piece.

**Why K_b is enough.** On each maximal run of integers [p, q] free of edges, `shift_b` is strictly monotonic (g, and
with it s_b, is constant there), so its extremes on the run are at p and q, and every run's ends are in K_b:
- Nakṣatra systems: `d shift / dk × MS = a − Θ′ × ydEff < 0`, with `Θ′ = years(L0) × d(elapsed)/dt` in years per
  day. The least `Θ′` is Yoginī's Maṅgalā (1 year) at the Moon's slowest, 11.76°/day over 13.33°: 0.88 years per day
  (the time method's `1 / bhabhog` is the same bound; Aṣṭottarī's least, Sūrya's 6 years over a 4-nakṣatra group, is
  about 1.32; the Lagna seed, Viṃśottarī only, whose least lord is the Sun's 6 years, moves at least 167°/day outside
  the polar rule, so its Θ′ is at least 6 × 167 / 13.33 ≈ 75; SWE, the least Ascendant speed at |lat| + ε_true =
  89.99° on a 5-second grid over a day: 167.62°/day in 1900, 167.64 in 2000, 167.65 in 2100, and 220.2 at 60°).
  `ydEff ≥ 300` days (the least `custom` year; `savana` 360; `trueSolarSidereal` at least 360 / 1.019 = 353;
  `calendarYear` 365 or 366), and `a` (the slope of the year origin) is 1, or at most 1.07 for `trueSolarSidereal`
  (the ratio of two Sun speeds). So the slope is below −250.
- Chara: inside a run the signs are fixed, so `y_b(k) = y_b` and the shift is `k / 86400000` (linear), `k / 86400000`
  plus a constant between calendar edges (`calendarYear`), or the Sun-speed ratio times k (`trueSolarSidereal`, about
  0.93..1.07): strictly increasing.

**Finding the edges on the 1-ms grid.**
- The Moon and, outside the polar rule, the Lagna move forward monotonically (AC §1.4.4). For each nakṣatra (or sign)
  boundary β crossed between −U_ms and U_ms (counted from the index at the two ends), the edge is the least k with the
  longitude past β, by bisection on integers.
- The other grahas and the nodes (Chara): split [−U_ms, U_ms] at the stations, the instants where the SE speed changes
  sign, found between samples a step apart and the ends, bisected to the ms. A sign change is a change of the class
  `speed < 0` (for Ma, Me, Ju, Ve and Sa astro-core's `retrograde`, AC §7.1; for Rāhu the sign of its speed, not its
  reported `retrograde`, which `nodes.alwaysRetrograde`, true by default, holds true whatever the speed, AC §3.2; a
  speed of exactly 0 is not in the class), and the station is the least ms with the later class: a speed that falls
  through 0 at exactly k gives k + 1, one that rises through 0 at exactly k gives k (§9 item 2's synthetic node: 900000
  and 2700001). The grahas scanned are Ma, Me, Ju, Ve, Sa and Rāhu: the Sun's and the Moon's speeds never change sign,
  and Ketu's speed is Rāhu's (astro-core §3.1), so its stations are Rāhu's. On each monotonic piece bisect each sign
  crossing as above. A graha stationary on a cusp may cross it twice (a retrograde re-entry), and then gives two edges.
  The step is 1 hour for Ma, Me, Ju, Ve and Sa (their stations are days apart) and for the mean node (its speed never
  changes sign). Under `core.nodes.type = 'true'` the true node's speed changes sign in pairs that can lie minutes apart
  (SWE at a 1-minute step, 2000–2019: 1120 stations, 31 pairs under an hour apart, 24 under 10 minutes, 23 of them at
  the scan's own 1-minute resolution; every century 1800–2200 has pairs 1 minute apart), so the nodes' step is 10
  minutes (`CHUNK_MS`). Two stations between the same two samples (so less than 10 minutes apart) are not split, while a
  pair with a sample between them is split however close they are; no finite step splits them all: this is the
  algorithm's stated limit. Between the two stations of each of those 31 pairs the node moves at most 0.00017° (0.6″),
  so a cusp or a degree comparison crossed twice there, and missed, needs the node within 0.00017° of it.
- The `knrao` degree comparisons: `degInSign(A) − degInSign(B)` (A, B = Ma, Ke and Sa, Ra) is the longitude difference
  plus a constant while both signs are fixed, so it is monotonic only where the two speeds do not cross: split [−U_ms,
  U_ms] also where `speed(A) − speed(B)` changes sign (Ketu's speed is Rāhu's; sampled and bisected as the stations, the
  class `speed(A) − speed(B) < 0`, the step 10 minutes when B is a true node, else 1 hour). Saturn's speed crosses the
  mean node's −0.053°/day near each of its stations. On each piece the difference crosses 0 at most once, apart from the
  30° steps at a sign change of A or B, which are themselves edges; bisection on the classification then finds every
  flip. With the true node the speed difference can change sign twice within minutes, as its own speed does, and the
  limit above is the same: a pair of such changes between the same two samples (so less than 10 minutes apart) is not
  split.
- Under `balanceMethod = 'time'` the Moon's nakṣatra edges are the same; `elapsed(k)` uses the trial instant and the
  nakṣatra's own ingress and egress (DS §1.3). One run of `E_struct` is one nakṣatra (or Abhijit part), so its
  ingress and egress are found once, at the run's instant nearest 0 (0 itself, else e for k > 0 and e − 1 for k < 0),
  and `φ(k) = φ(anchor) + years(L0) × ((k − anchor) / 86400000) / spanDays` (DS §1.8's span: bhabhog, the Aṣṭottarī
  group's c × bhabhog, or the Abhijit part's 4 × its stay). Elapsed time is then counted in exact ms. Reading it as
  `jd(k) − ingress`, with `jd(k)` rounded to the JD's ulp (4.7e-10 d) and the roots found afresh at each trial instant,
  moves the shift by `n × yd / bhabhog` times that rounding: 1.13e-6 d on DA2-T-01.
- At an anchor, `elapsed` is DS §1.3's quotient `(jd(anchor) − ingress) / (egress − ingress)` exactly as computed, with
  DS §1.3's roots (Newton from `jd(anchor) − 0.5` d and `jd(anchor) + 0.5` d); it is never clamped and never refused.
  At e − 1 the Moon reaches the nakṣatra's end within the next ms, so the egress root can round onto `jd(e − 1)`
  itself and `elapsed` is then exactly 1 (at e the ingress root can likewise round onto `jd(e)`, `elapsed` 0 or a
  rounding below it). These are values of φ, which `wrap` carries across the edge (DA2-D-10). A check that the roots
  bracket a birth belongs to a birth's own tree, not to this rule.

**Zone offsets under `calendarYear`.** The trial year maps and the `E_cal` candidates read the zone's offset `offMs(u)`
(DS §1.2.2) at many instants, the trial anniversaries alone 73 or more per anniversary and trial instant. They read it
through the zone's transitions, found once per request for each clock hour touched: for the hour [hH, (h + 1)H) (H =
3600000, h an integer, UTC), `offMs` at its two ends, and where they differ the first ms of the new offset, by bisection
on integers; `offMs(u)` is then the start's offset before that ms and the end's from it. This equals the zone's own
`offMs(u)` wherever the zone changes its offset at most once within a clock hour and does not change it back within
the hour: the premise of `E_cal`'s hourly transition scan, stated here. The trial anniversaries are DS §1.2.2's
formulas (`D0`, `o0`, `t0`, `Dn`, `L`, O, V, `oStar`, `A(n) = B + (Dn − D0) + (o0 − oStar) / 86400000`, `instant(Y)`) on
these offsets, with `B` = the trial's `JD_UNIX_EPOCH + (birthUtcMs + k) / 86400000`, or `jd(k)` without `birthUtcMs`,
and `A(0) = jd(k)`; under the premise they are bit-identical to the tree model DS §1.2.2 builds for the trial chart
(§9 item 2).

### 3.6 The edge cases

| Case | Rule |
|---|---|
| Polar, Moon seed | Computed (the Moon is monotonic at any latitude, AC §1.4.4): DA2-D-07 |
| Polar, Lagna seed or Chara | INVALID_INPUT (§3.1 item 2) |
| Unknown time | INVALID_INPUT (§3.1 item 1); DA2-D-09 |
| A nakṣatra edge within ±U | Θ continuous for Viṃśottarī and Aṣṭottarī; Yoginī's jump at Revatī/Aśvinī moves every boundary on one side by 15 years (later after the forward jump, earlier after the backward one), or by 21 years the other way where s_b changes with it (r_b 6 and 7, Bhrāmarī and Bhadrikā, after the forward jump; r_b 0 and 1 after the backward one; §3.3): two pieces (DA2-D-03) |
| The trial tree's first MD passes P_b's MD within ±U (a nakṣatra edge; the Moon seed near the end of its nakṣatra, or the Lagna seed with U of hours) | the counterpart is the trial tree's period of P_b's cycle, about C years later (`s_b`, §3.3): two pieces (DA2-D-14; DA2-D-13 at U = 4 h, where they merge into one at 6 h) |
| Time method, an egress root that rounds onto `jd(e − 1)` | `elapsed` 1 at that anchor, a value, never a refusal (§3.5; DA2-D-10) |
| A sign edge of the Lagna within ±U (Chara) | the MD sequence restarts from the new Lagna sign; each MD's counterpart is found by cycle and key, and most boundaries have two pieces (DA2-D-04) |
| A graha's station on a cusp (Chara) | two edges; K holds both sides of each |
| DST transition or a wall midnight within ±U (`calendarYear`) | `E_cal`: the anniversaries jump by the transition or by a day (DA2-D-05, a 29 February birthday) |
| A DST gap at an anniversary | DS §1.2.2's `oStar` rule applied to the trial zone (the offset before the gap); its changes are `E_cal` edges, here the extremes (DA2-O-DST, a synthetic zone; DA2-D-11, New York) |
| A DST overlap at an anniversary | the same rule (the birth's offset if the wall time exists under it, else the earlier occurrence); the wall time leaving the overlap moves the anniversary by the hour (DA2-D-12, New York) |
| The window holds no boundary | `boundaries: []`, `maxDevDays: 0` |
| U = 0 | `K = {0}`; all zero (DA2-D-08) |

### 3.7 The checks that do not use §3.5

- **Recomputed trees** (the plan's dual computation, widened from ±U to every k ∈ K_b): for each k ∈ K_b (the tests
  take ±U, 0 and both sides of every edge of `E_struct` and of the `E_cal` edges a vector's working names), the chart
  with `trialOffsetMs = k` and its own tree. The counterpart is read off that tree by §3.3's definition, without Θ, g
  or s_b: the MD with P_b's key and `cycle`, then P_b's key at each level below it. When T(k) stops before that cycle
  (a nakṣatra system under a linear model), it is the same key path one cycle earlier moved by C × yd days (the tree
  continued by its cycle). Its start − `P_b.startJdUt` lies in one piece within 1 s (1/86400 d); the least and
  greatest of these shifts equal the hull, and each piece's least and greatest are reached, within 1 s.
- **Seed sensitivity** (linear models, nakṣatra systems, no edge in (−U_ms, U_ms], U ≤ 3600 s): `shiftPlusDays` and
  `−shiftMinusDays` are each within 2 % of `U / 60 × |daysPerMinute|` of `T0.seedSensitivity` (DS §1.8).
- **Random offsets**: for 50 integers k drawn uniformly from [−U_ms, U_ms] (seeded), the recomputed tree's shift (as
  above) of every boundary of the request lies within one of its pieces (so within [shiftMinusDays,
  shiftPlusDays]).

---

## 4. DA3: the daśā window (`expandDashaWindow`)

`expandDashaWindow(req: ExpandDashaWindowRequest, opts: { signal?: CancelSignal } = {}): DashaPeriod[]` (IC §4;
validator IC §6: `depth` an integer 1..5; the window as above).

- INVALID_INPUT when `input.timeKnown === false` (as DA2, UT §7.2).
- `T0` and `d = min(depth, T0.maxLevels)` as §3.2.
- **Meets.** A period P meets [a, b) iff `P.startJdUt < b` and (`P.endJdUt > a`, or `P.startJdUt = P.endJdUt` and
  `P.startJdUt ≥ a`). A zero-length period meets the window that holds its instant.
- **Result.** The MDs of `T0.periods` that meet the window, in tree order. Each returned period of level < d carries
  `children`: exactly its children (from T0, or from `expandDasha({parent, depth: 1, …})` below
  `T0.levelsComputed`) that meet the window, in order; a period that meets the window always has such a child, so
  `children` is never empty. A period of level d carries no `children`.
- Every returned period is a copy of T0's period, or of `expandDasha`'s, bit-identical in every field but `children`.
  MDs omitted by R1 (`trueSolarSidereal`, DS §1.2) are absent, as in T0.
- A window that meets no MD (before the first MD's start, or from the last MD's end on) returns `[]`.
- Cost: only the periods that meet the window are expanded; `opts.signal` is polled once per MD and once per expanded
  parent.
- Polar, DST, stations and boundaries need no rule of their own: DA3 reads T0, which already applies them.

---

## 5. Output (exact strings)

```ts
// IC §4; each reason is { kind, text, source }, and a `dusthana` reason also has `qualifier` (below; ruling C5)
interface BhavaLinks { reference: 'lagna' | 'moon'; houses: BhavaLinkX[]; coLordVariant: string; source: string }
```

`coLordVariant`: `parashariSingle`.

`source` (UTF-8; `ā` U+0101, `ṛ` U+1E5B, `ṣ` U+1E63, `ṭ` U+1E6D, `–` U+2013, no other non-ASCII character):
- `reference = 'lagna'`: `lords BPHS 4.6–4.24; dṛṣṭi BPHS 26.2–5; nodes BPHS 34.16; 6/8/12 counted from the bhāva PD 15.4, 15.7, 15.20, with the graha in it PD 15.5, the 6th and 8th lords and the 8th lord's exceptions BPHS 34.2–7; matter varga BPHS 7.1–8`
- `reference = 'moon'`: `BPHS 74.5–9 (from the Candra lagna); lords BPHS 4.6–4.24; dṛṣṭi BPHS 26.2–5; nodes BPHS 34.16; 6/8/12 counted from the bhāva PD 15.4, 15.7, 15.20, with the graha in it PD 15.5, the 6th and 8th lords and the 8th lord's exceptions BPHS 34.2–7; matter varga BPHS 7.1–8`

`matterVarga.source`: §2.5's two strings (`ṃ` U+1E43, `ś` U+015B).

Reason texts (ASCII but for `{G}` and `{L}`, the graha's and the lord's `POINT_NAMES[·].english`, `Sun` … `Ketu`, of
which `Rāhu` carries `ā` U+0101; `{x}` the decimal x; `{R}` `the Lagna` or `the Moon`; `{k}` `6th`, `8th` or `12th`):

| `kind` | `text` | `source` |
|---|---|---|
| `rules` | `{G} rules house {x} from {R}` | `BPHS 4.6–4.24` |
| `occupies` | `{G} occupies house {x} from {R}` | `whole sign (astro-core §5.2)` |
| `nodeWithLord` | `{G} is with {L}, lord of house {x} from {R}` | `BPHS 34.16` |
| `aspects` | `{G} aspects house {x} from {R}` | `BPHS 26.2–5` for the seven; `drishti.nodes: <value> (jaimini-misc §4.1)` for Ra and Ke, `<value>` the setting (`seventhOnly`, `jupiterLike`) |
| `conjunctLx` | `{G} is with {L}, lord of house {x} from {R}` | `conjunct, same sign (astro-core §5.2)` |
| `aspectsLx` | `{G} aspects {L}, lord of house {x} from {R}` | as `aspects` |
| `dusthana` | `{G} rules the {k} from house {x}` | one of seven, by the order below the table: 1. `BPHS 34.2–7: the exception for the Sun or the Moon as 8th lord; counted from the bhāva PD 15.4, 15.7, 15.20`; 2. `BPHS 34.2–7: the exception for an 8th lord that also rules the 1st, 5th or 9th from the bhāva; counted from the bhāva PD 15.4, 15.7, 15.20`; 3. `PD 15.5: with the graha in the bhāva; counted from the bhāva PD 15.4, 15.7, 15.20`; 4. `BPHS 34.2–7: the lord of the 6th; counted from the bhāva PD 15.4, 15.7, 15.20`; 5. `BPHS 34.2–7: an 8th lord that also rules the 3rd, 7th or 11th from the bhāva; counted from the bhāva PD 15.4, 15.7, 15.20`; 6. `lordship alone (IR-DA §10 Q3); counted from the bhāva PD 15.4, 15.7, 15.20`; 7. `PD 15.1 against PD 15.5: the bhāva's own lord in the bhāva (IR-DA §10 Q3); counted from the bhāva PD 15.4, 15.7, 15.20` with `rules`, `BPHS 34.2–7 against PD 15.5: a lord of the 5th or 9th from the bhāva in the bhāva (IR-DA §10 Q3); counted from the bhāva PD 15.4, 15.7, 15.20` without it |

Example (DA1-D-01, x = 10, Aries, Jupiter): `Jupiter occupies house 10 from the Lagna`, `Jupiter aspects Mars, lord of
house 10 from the Lagna`, `Jupiter rules the 12th from house 10` (source `BPHS 34.2–7 against PD 15.5: a lord of the 5th
or 9th from the bhāva in the bhāva (IR-DA §10 Q3); …`, string 7's form for a lord that does not rule the bhāva: the 12th
lord from the 10th sits in the 10th, PD 15.5's second clause, and also rules Sagittarius, the 9th, a koṇa, whose lord
BPHS 34.2–7 calls auspicious; BPHS 34.19–22's Meṣa line names Jupiter among the auspicious). Mars's `Mars rules the 8th
from house 10` has the exception's source `BPHS 34.2–7: the exception for an 8th lord that also rules the 1st, 5th or
9th from the bhāva; …`: Mars rules Aries itself (BPHS 34.19–22's Meṣa line). Mercury's `Mercury rules the 6th from house
10` (Virgo; Mercury is in Leo and also rules Gemini, the 3rd) cites `BPHS 34.2–7: the lord of the 6th; …`. On the same
chart x = 7, Capricorn: `Sun rules the 8th from house 7`, the Sun's exception, and `Jupiter rules the 12th from house
7`, lordship alone (Jupiter is in Aries); x = 2, Leo: `Jupiter rules the 8th from house 2`, Jupiter also ruling
Sagittarius, the 5th from Leo; x = 5, Scorpio: `Mars rules the 6th from house 5`, Mars also ruling Scorpio, the 1st, and
in Leo: lordship alone (step 5; BPHS 34.35–36's Vṛścika line calls Mars neutral); x = 1, Cancer: `Saturn rules the 8th
from house 1`, an 8th lord that also rules the 7th, Capricorn (BPHS 34.2–7: "specifically harmful"), and `Jupiter rules
the 6th from house 1`, Jupiter also ruling Pisces, the 9th, and in Aries: lordship alone (step 5; BPHS 34.27–28's Karka
line names Jupiter among the auspicious). On DA1-D-03 (the polar state): x = 11, Taurus: `Venus rules the 6th from house
11`, Venus being Taurus's own lord and in Taurus: PD 15.1 against PD 15.5 (step 3, string 7's form for the bhāva's own
lord; under `'moon'` the same bhāva is x = 3); x = 9, Pisces: `Saturn rules the 12th from house 9`, Saturn also ruling
Capricorn, the 11th, and in Pisces: `PD 15.5: with the graha in the bhāva; …` (step 4).

The source is the first step that applies, in this order (the number after the colon is the string's in the table's
cell):
1. k = 8 and g is the Sun or the Moon: 1, the Sun's or the Moon's exception;
2. k = 8 and `LORD[(Xs + j − 1) mod 12] = g` for some j ∈ {1, 5, 9}: 2, the koṇa exception (j = 1 is `rules`);
3. k ∈ {6, 12}, `occupies` and `LORD[(Xs + j − 1) mod 12] = g` for some j ∈ {1, 5, 9}: 7, in its form by `rules`;
4. `occupies`: 3, PD 15.5;
5. k = 6 and `LORD[(Xs + j − 1) mod 12] = g` for some j ∈ {1, 5, 9}: 6, lordship alone (DISPUTED, §10 Q3);
6. k = 6: 4, BPHS 34.2–7's 6th lord;
7. k = 8: 5, BPHS 34.2–7's 8th lord that also rules the 3rd, 7th or 11th from the bhāva;
8. k = 12: 6, lordship alone.
The two exceptions never meet (the Sun and the Moon rule one sign each). Step 3's string 7 takes its form from the
entry's `rules` (ruling C54): with it (j = 1), the graha is the bhāva's own lord, which PD 15.1 names in its own words
("their own lords"), and the source is PD 15.1 against PD 15.5; without it (j = 5 or 9), the graha is the lord of a
koṇa, which BPHS 34.2–7 names ("The Lord of a Kon will give auspicious results"), and the source is BPHS 34.2–7 against
PD 15.5. Step 3 (DISPUTED, §10 Q3) holds for ten signs Xs, for one graha each, a 6th or 12th lord from Xs that also
rules the 1st, 5th or 9th from it: the bhāva's own lord, Venus (Ta, and Li the 6th) for Ta, Mars (Sc, and Ar the 6th)
for Sc, Saturn (Aq, and Cp the 12th) for Aq; the lord of its 5th or 9th, Jupiter (Pi the 12th, Sg the 9th) for Ar, Venus
(Ta the 12th, Li the 5th) for Ge, Jupiter (Sg the 6th, Pi the 9th) for Cn, Saturn (Aq the 6th, Cp the 5th) for Vi,
Mercury (Vi the 12th, Ge the 9th) for Li, Mars (Sc the 12th, Ar the 5th) for Sg, Mercury (Ge the 6th, Vi the 9th) for
Cp. For Le and Pi neither lord rules a koṇa from Xs. The own lord also rules the 8th only for Ar (Mars) and Li (Venus):
step 2's exception. Step 5 holds for five signs Xs, the 6th lord and the koṇa it also rules being Venus and the 1st for
Ta, Jupiter and the 9th for Cn, Saturn and the 5th for Vi, Mars and the 1st for Sc, Mercury and the 9th for Cp; in the
bhāva the same lord is step 3's, so a 6th lord that also rules a koṇa is `'disputed'` wherever it sits. Every 8th lord
that reaches step 7 rules the 3rd, 7th or 11th from the bhāva as its other sign, so step 7 asks only k = 8. By the lord
table the 8th sign from Xs and the other sign of its lord are: Sc and Ar (the 1st) for Xs = Ar, Cp and Aq (the 9th) for
Ge, Pi and Sg (the 5th) for Le, Ta and Li (the 1st) for Li, Vi and Ge (the 5th) for Aq; Sg and Pi (the 11th) for Ta, Aq
and Cp (the 7th) for Cn, Ar and Sc (the 3rd) for Vi, Ge and Vi (the 11th) for Sc, Li and Ta (the 3rd) for Pi; Cn (the
Moon) for Sg and Le (the Sun) for Cp. PD 15.5 says "or is occupied by the lord of any of these three": the harm it
states needs the lord of the 6th, 8th or 12th from the bhāva **in** the bhāva. The reason cites it only then, and not
where BPHS 34 makes that 8th lord an exception, nor where PD 15.1 names the same graha in the same place for the bhāva's
good results as its own lord, or BPHS 34.2–7 calls its lordship auspicious as the lord of the bhāva's 5th or 9th, a koṇa
(step 3). Outside 15.5, BPHS 34.2–7 states the harm of the 6th lord and of the 8th lord by lordship alone (§0), from the
Lagna, and the reason applies it from the bhāva, except to a 6th lord that also rules a koṇa. For that lord, and for the
12th lord, whose effects BPHS 34.2–7 makes depend on association, lordship alone is the rail's own design (DISPUTED, §10
Q3).

The `dusthana` reason has a fourth field, `qualifier` (ruling C5), set by its string: 1 `'excepted'`, 2 `'excepted'`, 3
`null`, 4 `null`, 5 `null`, 6 `'disputed'`, 7 `'disputed'`. No other kind has the field. `'excepted'` marks an 8th lord
that BPHS 34.2–7 excepts (steps 1 and 2); `'disputed'` marks a placement or a lordship on which the sources disagree
(steps 3, 5 and 8: in the bhāva, a 6th or 12th lord that also rules the 1st, 5th or 9th from it, which PD 15.5 names for
the bhāva's annihilation and PD 15.1, as its own lord, or BPHS 34.2–7, as the lord of its 5th or 9th, for good results;
by lordship alone, a 6th lord that also rules a koṇa and the 12th lord, neither in the bhāva; §10 Q3); `null` marks a
harm a source states for that lord (PD 15.5, BPHS 34.2–7's 6th and 8th lords: steps 4, 6 and 7). A `'disputed'` reason
is step 3's exactly when the entry's `occupies` holds, and lordship alone (step 5 or 8) exactly when it does not. Step
3's source names PD 15.1 exactly when the entry's `rules` also holds, and BPHS 34.2–7 exactly when it does not (string
7's two forms). A 6th or 12th lord in the bhāva that rules no koṇa from it cites PD 15.5 and takes `null`: it is neither
the bhāva's own lord, which PD 15.1 names, nor the lord of a koṇa, which BPHS 34.2–7 names; PD 15.1's "planets owning
benefic Bhavas" does not say which bhāvas are benefic, and BPHS 34.2–7 judges a kendra's lord by the graha's nature
("Benefics, owning Kendras, will not give benefic effects"), which the qualifier does not read (§10 Q3's other
readings). The qualifier reads lordships and signs only: neither PD 15.5's next sentence (a benefic's aspect on the
bhāva) nor PD 15.1's conditions (no malefic's association or aspect; not eclipsed) change it, and the row's
`fullDrishti` and `partialDrishti` show the aspects (§10 Q3's other readings). In the examples above: on x = 10 Jupiter
disputed, Mars excepted, Mercury null; on x = 7 the Sun excepted, Jupiter disputed; on x = 2 Jupiter excepted; on x = 5
Mars disputed; on x = 1 Saturn null, Jupiter disputed; on DA1-D-03's x = 11 Venus disputed; on DA1-D-03's x = 9 Saturn
null.

T1-02 draws the rail for every `rulesDusthanaFromX` and marks it by `qualifier`; the renderer never parses `source`
(C5). The words after the rail's sentence in its title, its spoken list and Copy as text name the book that names the
graha, never a developer id (rulings C31 and C54; citations in Latin digits, C23): `excepted (BPHS 34.2–7)` for
`'excepted'`; for `'disputed'`, by the entry's `occupies` and `rules`, `disputed (PD 15.1 against PD 15.5)` with both
(step 3, the bhāva's own lord), `disputed (BPHS 34.2–7 against PD 15.5)` with `occupies` and without `rules` (step 3,
the lord of the bhāva's 5th or 9th), and `disputed (lordship alone)` without `occupies` (steps 5 and 8, the graha
outside the bhāva). A `'disputed'` reason never has k = 8 (steps 3, 5 and 8 ask k ∈ {6, 12}, k = 6 and k = 12), so the
title spells out the readings in words by `occupies`, `rules` and k alone, in four fixed sentences (C31, C54). Each
sentence reports what a book says under its citation, with the book's own conditions and the sentences of the same verse
that bear on this graha (PD 15.1's malefic owner, PD 15.5's benefic aspect, BPHS 34.2–7's 6th and 12th lords), says the
graha's lordships are counted from the bhāva where the book counts from the Lagna, never puts this spec's reading under
a book's citation (PD 15.1 does not say which bhāvas are benefic; the koṇa is BPHS 34.2–7's word), and adds no verdict
of its own.
- with `occupies` and `rules` (step 3, the bhāva's own lord): `PD 15.1 names a bhāva's own lord in that bhāva for its
  good results if the bhāva is free from malefics' association and aspect, says the same of a malefic that owns the
  bhāva, and asks that the planet be neither in depression, eclipsed nor in an inimical sign; PD 15.5 names the lord of
  a bhāva's 6th, 8th or 12th, in that bhāva, for its annihilation, and a benefic's aspect on such a bhāva for its
  flourishing. This graha is the bhāva's own lord, in it, and rules the 6th or 12th counted from it.`
- with `occupies`, without `rules` (step 3, the lord of the bhāva's 5th or 9th): `BPHS 34.2–7 says the lord of a koṇa
  (the 1st, 5th or 9th) gives auspicious results and the 6th lord evil ones, and makes the 12th lord's effects depend on
  its association; PD 15.5 names the lord of a bhāva's 6th, 8th or 12th, in that bhāva, for its annihilation, and a
  benefic's aspect on such a bhāva for its flourishing. This graha is in the bhāva and, counted from it, rules both its
  5th or 9th and its 6th or 12th.`
- without `occupies`, k = 6 (step 5): `BPHS 34.2–7 says the lord of a koṇa (the 1st, 5th or 9th) gives auspicious
  results and the 6th lord evil ones, and this graha is both, counted from the bhāva; BPHS 34's lines for each Lagna
  differ, so the rail shows the lordship alone.`
- without `occupies`, k = 12 (step 8): `BPHS 34.2–7 makes the 12th lord's effects depend on its association; the rail
  shows the lordship alone.`
In the examples: x = 10 Jupiter `disputed (BPHS 34.2–7 against PD 15.5)` with the second sentence; x = 7 Jupiter
`disputed (lordship alone)`, k = 12; x = 5 Mars and x = 1 Jupiter `disputed (lordship alone)`, k = 6; DA1-D-03's x = 11
Venus `disputed (PD 15.1 against PD 15.5)` with the first.

No text carries a degree, a strength or a verdict ("harmed", "strong"); T1-02 draws the tiers, and the words stay
counts and lordships.

DA2 and DA3 return numbers and the existing `DashaPeriod` shape; they have no strings.

---

## 6. The seams and their cost

- `src/engine/bhavaLinks.ts`: `bhavaLinks(req, opts)` computes the chart (§2.1) and calls the pure
  `bhavaLinksFrom(chart: ChartResult, reference: 'lagna' | 'moon', settings: CalcSettings): BhavaLinks`, which the
  dump unit and the tests also call. Cost: one chart (IC §14 line 5, ≤ 15 ms) and 12 × 9 table look-ups.
- `src/engine/dasha/window.ts`:
  - `expandDashaWindow(req, opts)` computes the chart and calls the pure `windowOf(tree: DashaTree, startJdUt, endJdUt,
    depth, expand: (parent: DashaPeriod) => DashaPeriod[]): DashaPeriod[]`, where `expand` is
    `expandDasha({parent, depth: 1, jdBirthUt, settings, geo, calendarZone}, eph)`;
  - `dashaBoundaryEnvelope(req, opts)` computes the chart, lists the boundaries (§3.2) and evaluates §3.5. Per trial
    offset it needs only the seed (one Moon or Lagna position, and for the time method the nakṣatra's ingress and
    egress) or, for Chara, the ten signs and the two degree comparisons; it never builds a whole trial chart. Chara's
    `E_struct` is the pure `charaEdges(sky: SkyAt, settings, uMs, signal?)`, `SkyAt` being a longitude and a speed per
    body and k, on the split points `charaSplits(speed, uMs, trueNodes, knrao, signal?)` (§3.5); both are exported
    for §9's synthetic skies.
- `src/engine/dumpExt/{bhavaLinks,dashaWindow}.ts` (IC §13) call the same pure functions on the dump case's chart.
- Nothing in the renderer: T1-02 receives these records through IPC (D24).

---

## 7. Cross-check sections (the ARCHITECTURE text)

### 7.1 `bhava-links-ext`

Optional top-level key `"bhava-links-ext"` of each case object in the canonical dump (IC §13; the case's input, ΔT
fixing and settings). TypeScript: `src/engine/dumpExt/bhavaLinks.ts` `bhavaLinksExtDump`. Python:
`oracle/py/bhava_links.py` `bhava_links_ext(case)`, from the oracle's own positions and Lagna (`astro.positions`),
varga signs (`vargas.varga_sign`) and SAV (`strength.ashtakavarga`, under the case's
`strength.ashtakavarga.bavVariant`, §2.2); it reads nothing from the TypeScript side.

```
"bhava-links-ext": { "lagna": Record, "moon": Record }
Record = {
  "reference": "lagna" | "moon", "co_lord_variant": "parashariSingle", "source": str,
  "houses": [ 12 × {
    "x", "sign", "lord", "lord_sign", "lord_house", "house_from_lagna", "occupants", "full_drishti", "partial_drishti",
    "sav",
    "matter_varga": null | { "varga", "ref_sign", "x_sign", "lord", "lord_sign", "house", "source" },
    "lords": { "<g>": [ rules, occupies, node_with_lord, aspects, conjunct_lx, aspects_lx, dusthana, dusthana_source ] }
  } ]
}
```
- Keys in exactly this order; `lords` keys in CANON order, only the grahas with an entry (§2.3); the six flags are
  booleans, `dusthana` is 6, 8, 12 or `null`, and `dusthana_source` is the number (1 to 7) of §5's string that the
  `dusthana` reason cites as its `source`, `null` exactly when `dusthana` is `null`; string 7's form is the entry's
  `rules`, its first element (ruling C54). Every value is an integer, a boolean, a string or `null`, compared exactly.
  The reasons' `text` and `source` are not dumped (§9 checks them against §5 in both twins); `dusthana_source` names the
  `dusthana` reason's source, and with it its `qualifier` (§5: a function of the string), so the cross-check compares
  the rail's mark (ruling C5) between the twins.
- An occupant order that differs because two grahas of one sign are within the two sides' longitude difference is a
  mismatch, not tolerated (as OV §7).
- A case with an unknown time is not a dump case (IC §13), so no section is refused.

### 7.2 `dasha-window-ext`

TypeScript: `src/engine/dumpExt/dashaWindow.ts` `dashaWindowExtDump`. Python: `oracle/py/dasha_window.py`
`dasha_window_ext(case)`, with the oracle's own trees (`oracle/py/dashas.py`), seeds and signs.

```
"dasha-window-ext": {
  "envelope_300":   { "vimshottari": Env, "yogini": Env, "ashtottari": Env, "chara": Env },  // U 300 s, depth 2,
                                                       // the window = the T0 MD that contains jdUt (DS §2.5 dashaAt)
  "envelope_21600": { … Env … },                       // U 21600 s, depth 1, [jdUt − 21 × 365.25, jdUt + 99 × 365.25)
  "window":         { "vimshottari": Win, … }          // DA3, [jdUt, jdUt + 1095.75), depth 3
}
Env = null                                             // no MD contains jdUt (R1)
    | { "refused": "INVALID_INPUT" | "DATE_OUT_OF_RANGE" }
    | { "start_jd", "end_jd", "depth", "edges_ms": [int], "boundaries": [ { "path", "level", "jd",
        "shift_minus_days", "shift_plus_days", "pieces": [ [lo, hi] ] } ], "max_dev_days" }
Win = [ { "path": [key], "start_jd", "end_jd", "before_birth", "zero_length" } ]   // pre-order, flattened
```
- `edges_ms` is `E_struct` (§3.5) in ascending order, compared exactly; `path` in `Env` the index path, in `Win` the
  key path as the shipped `dashas` section writes a period key.
- `pieces` is §3.4's, in ascending order; `edges_ms` stays `E_struct` (`E_cal` is not written).
- `TOLERANCE(path)` in `oracle/py/dasha_window.py`, by the last string key name: `start_jd`, `end_jd`, `jd`,
  `shift_minus_days`, `shift_plus_days`, `pieces`, `max_dev_days` → (1e-5, not circular); any other float (1e-9, not
  circular). The 1e-5 d matches compare.py's `_jd` default and DS §1.2.1's `trueSolarSidereal` gate; two sides that
  agree on `edges_ms` agree on the extremes to well under 1e-5 d (a 1e-9° seed difference moves Θ by about 5e-7 d).
- Variant sweeps (IR-DA's own new files): `oracle/variants/bhavaLinks.json` (sections `["bhava-links-ext"]`; patches
  `jaimini.drishti.nodes` `none` and `jupiterLike`, `core.ayanamsa.mode` `RAMAN`, `strength.ashtakavarga.bavVariant`
  `bphsLiteralText` and `varahamihira`) and `oracle/variants/dashaWindow.json`
  (sections `["dasha-window-ext"]`; patches `dasha.yearLength` `savana`, `calendarYear`, `trueSolarSidereal`;
  `dasha.balanceMethod` `time`; `dasha.vimshottari.seed` `lagna`; `dasha.vimshottari.startStar` 4;
  `dasha.ashtottari.nakshatraScheme` `bphs28Abhijit`; `dasha.chara.variant` `bphs`; `dasha.chara.secondCycle`
  `repeatSame`; `dasha.chara.ketuInSeedReverses` `true`; `dasha.chara.yearLength` `savana`, and `custom` with
  `dasha.customYearDays` 360.25; `dasha.yogini.subdivision` `equal`; `core.nodes.type` `true`, the only setting under
  which Rāhu and Ketu have stations, so the only one that splits Chara's edge search at a node's station). Each
  module's `VARIANTS` declares the leaves it honours; the oracle positions Rāhu by `core.nodes.type` (SE's mean or
  true node).

---

## 8. External vectors (`test/fixtures/external/IR-DA.json`, written in the code step)

### 8.1 DA1, published charts (positions from E10b, with each vector's own settings)

Every flag below follows from §2.3 and the positions; **[P]** marks what the author states.

**DA1-P-R20** (published; B.V. Raman, *Three Hundred Important Combinations*, Chart 20; E10b-P-R20; claims as quoted
in OV §8.1: "the disposition of Jupiter in his own sign in 10th from Lagna"; "Jupiter is in conjunction with lords of
Lagna, 5th and 9th"). Lagna Ge; Su Ar, Mo Ar, Ma Ge, Me Pi, Ju Pi, Ve Pi, Sa Pi, Ra Sg, Ke Ge. `'lagna'`, x = 10:
- `sign` Pi; `lord` Ju **[P]**; `lordSign` Pi; `lordHouse` 10 **[P]**; `houseFromLagna` 10.
- `occupants` [Ve, Me, Ju, Sa] (336.19°, 340.72°, 341.23°, 358.36°); `fullDrishti` []; `partialDrishti` [Ma] (Ge to Pi
  is the 10th, ¼).
- `lords`: Su {d 6} (6th from Pi is Le); Me {occupies, conjunctLx **[P]**}; Ju {rules **[P]**, occupies **[P]**}; Ve
  {occupies, conjunctLx **[P]**, d 8}; Sa {occupies, conjunctLx **[P]**, d 12}. Mercury, Venus and Saturn rule the
  Lagna, the 5th and the 9th: the claim is exactly their `conjunctLx`.
- `matterVarga` D10 {refSign Sc, xSign Le, lord Su, lordSign Ar, house 6} (derived).

**DA1-P-SAN** (published; R. Santhanam, BPHS vol. 1, note to 36.5–6; E10b-P-SAN, Lahiri; claims as quoted in OV
§8.1: "Amala Yoga caused by Mercury in the 10th from ascendant"; "there is an exchange between Mars and Mercury").
Lagna Cn; Su Ta, Mo Le, Ma Ge, Me Ar, Ju Sc, Ve Ge, Sa Sg, Ra Vi, Ke Pi. `'lagna'`:
- x = 10: `sign` Ar; `lord` Ma, `lordSign` Ge **[P]** (the exchange), `lordHouse` 12; `occupants` [Me] **[P]**;
  `fullDrishti` []; `partialDrishti` [Mo, Sa] (Le to Ar the 9th, ½; Sg to Ar the 5th, ½). `lords`: Ma {rules, d 8};
  Me {occupies **[P]**, d 6}; Ju {d 12}; Ve {conjunctLx}; Sa {aspectsLx} (Sg to Ge, the 7th). `matterVarga` D10
  {Ar, Cp, Sa, Ar, 1} (derived).
- x = 12: `sign` Ge; `lord` Me, `lordSign` Ar, `lordHouse` 10 **[P]**; `occupants` [Ve, Ma]; `fullDrishti` [Sa];
  `partialDrishti` [Me, Ju] (Ar to Ge the 3rd, ¼; Sc to Ge the 8th, ¾). `lords`: Ma {occupies, d 6}; Me {rules}; Ve
  {occupies, d 12}; Sa {aspects, d 8}. Mars in Gemini is the other half of the stated exchange. Venus's `dusthana`
  reason (Ta, the 12th from Ge; Venus also rules Li, the 5th) is §5's step 3, BPHS 34.2–7 against PD 15.5 (string 7
  without `rules`), `'disputed'`; Mars's (Sc, the 6th; Mars also rules Ar, the 11th) is step 4, PD 15.5, `null`
  (derived).

**DA1-P-R10** (published; Raman Chart 10; E10b-P-R10, its own ayanāṃśa; claims as quoted in OV §8.1: "In the above
chart Chandra Mangala Yoga has taken place in Scorpio the 9th from Lagna."; "Mars is in his own house and the Moon is
in debilitation"). Lagna Pi; Su Le, Mo Sc, Ma Sc, Me Vi, Ju Cp, Ve Vi, Sa Le, Ra Ta, Ke Sc. `'lagna'`:
- x = 9: `sign` Sc; `lord` Ma, `lordSign` Sc **[P]**, `lordHouse` 9 **[P]**; `occupants` [Ma, Mo, Ke]; `fullDrishti`
  [Ra]; `partialDrishti` [Su, Me, Ve, Sa]. `lords`: Mo {occupies **[P]**, conjunctLx **[P]**}; Ma {rules **[P]**,
  occupies **[P]**, d 6}; Me {d 8}; Ve {d 12}; Ra {aspects, aspectsLx}; Ke {occupies, nodeWithLord} (text: BPHS 34.16
  applied). Mars's `dusthana` reason (Ar, the 6th from Sc) is §5's step 3, PD 15.1 against PD 15.5 (string 7 with
  `rules`), `'disputed'`: "Mars is in his own house" **[P]** is the placement PD 15.1 names, the bhāva's own lord in it
  (derived from the [P] entries).
- x = 2: `sign` Ar; `lord` Ma (Sc, `lordHouse` 9); `occupants` []; `fullDrishti` []; `partialDrishti` [Su, Me, Ju, Ve,
  Sa]. `lords`: Mo {conjunctLx}; Ma {rules, d 8}; Me {d 6}; Ju {d 12}; Ra {aspectsLx}; Ke {nodeWithLord}. Ketu links
  to the 2nd only through BPHS 34.16 (Ketu with Mars, lord of Aries): the vector for `nodeWithLord` without
  `occupies`.

**DA1-P-R11** (published; Raman Chart 11; E10b-P-R11; claim as quoted in OV §8.1: "Jupiter is exalted in the 7th and
Mercury is in the 8th from the Moon"). Lagna Li; Su Vi, Mo Cp, Ma Sc, Me Le, Ju Cn, Ve Vi, Sa Sg, Ra Ge, Ke Sg.
`'moon'` (R = Cp):
- x = 7: `sign` Cn; `lord` Mo (Cp, `lordHouse` 1); `houseFromLagna` 10; `occupants` [Ju] **[P]**; `fullDrishti` [Mo];
  `partialDrishti` [Ma, Sa]. `lords`: Mo {rules, aspects}; Me {d 12}; Ju {occupies **[P]**, aspectsLx, d 6}; Sa {d 8}.
  `matterVarga` D9 {refSign Ar, xSign Li, lord Ve, lordSign Ta, house 2} (derived). Jupiter's `dusthana` reason (Sg, the
  6th from Cn; Jupiter also rules Pi, the 9th) is §5's step 3, BPHS 34.2–7 against PD 15.5 (string 7 without `rules`),
  `'disputed'`: "Jupiter is exalted in the 7th" **[P]** puts the lord of the 9th from the bhāva in it, BPHS 34.2–7's
  lord of a koṇa, counted from the bhāva (§0, [IMPL]; derived from the [P] entries).
- x = 8: `sign` Le; `lord` Su (Vi, `lordHouse` 9); `houseFromLagna` 11; `occupants` [Me] **[P]**; `fullDrishti` [];
  `partialDrishti` [Mo, Ma, Sa]. `lords`: Su {rules}; Mo {d 12}; Me {occupies **[P]**}; Ju {d 8}; Ve {conjunctLx};
  Sa {aspectsLx (Sg to Vi, the 10th), d 6}.

### 8.2 DA1, the instrument states (derived; SWE positions; `test/fixtures/instrument-states.json`)

**DA1-D-01** (the fixture's `reference`: Chennai 13.0878 N 80.2785 E, 1987-08-23 04:52 IST, jdUt 2447030.473605839).
Lagna Cn 109.40°; Su Le 125.64°, Mo Cn 108.88°, Ma Le 126.40°, Me Le 128.42°, Ju Ar 6.03°, Ve Le 125.56°, Sa Sc
230.85°, Ra Pi 340.42°, Ke Vi 160.42° (truncated, as OV §8.2). D9: Lagna Sg (floor(109.40 × 9 / 30) = 32, 32 mod 12 =
8), Moon Sg; D10: Lagna Vi (Cn is even: from its 9th, Pi, plus floor(19.40 / 3) = 6), Moon Vi. `'lagna'`:
- x = 10: Ar; `lord` Ma (Le, `lordHouse` 2); `occupants` [Ju]; `fullDrishti` []; `partialDrishti` [Su, Mo, Ma, Me, Ve].
  `lords`: Su {conjunctLx}; Ma {rules, d 8}; Me {conjunctLx, d 6}; Ju {occupies, aspectsLx (Ar to Le, the 5th), d 12};
  Ve {conjunctLx}; Sa {aspectsLx (Sc to Le, the 10th)}. `matterVarga` D10 {refSign Vi, xSign Ge, lord Me, lordSign Li
  (Le is odd: from itself, plus floor(8.42 / 3) = 2), house 2}. T1-02's own example reads off this row: the 10th lord
  Mars in the 2nd, Jupiter in the 10th, Venus and Mercury with its lord. The `dusthana` reasons (§5): Jupiter, the 12th
  lord (Pi) that also rules Sg, the 9th, in Aries, step 3, BPHS 34.2–7 against PD 15.5 (string 7 without `rules`),
  `'disputed'`; Mars, step 2, `'excepted'`; Mercury, step 6, BPHS 34.2–7's 6th lord, `null`.
- x = 7: Cp; `lord` Sa (Sc, `lordHouse` 5); `occupants` []; `fullDrishti` [Mo, Sa]; `partialDrishti` [Ju]. `lords`:
  Su {d 8}; Mo {aspects}; Ma {aspectsLx (Le to Sc, the 4th)}; Me {d 6}; Ju {d 12}; Sa {rules, aspects}.
  `matterVarga` D9 {refSign Sg, xSign Ge, lord Me, lordSign Ge (floor(128.42 × 9 / 30) = 38, 38 mod 12 = 2), house 7}.
- x = 5: Sc; Mars's entry {rules, aspects (Le to Sc, the 4th), d 6}. x = 2: Le; Jupiter's entry {aspects,
  aspectsLx, d 8}.
- `'moon'`: the Moon is in Cn, so every row equals the `'lagna'` row but for `reference`, `source` and the reasons'
  `{R}`; D9 and D10 refSigns are equal too (Sg, Vi).

**DA1-D-02** (the fixture's `secondChart`: New Delhi 2000-01-01 17:30 IST). Lagna Ge 76.33°; Su Sg 256.51°, Mo Li,
Ma Aq, Me Sg 248.03°, Ju Ar 1.39°, Ve Sc, Sa Ar 16.54°, Ra Cn, Ke Cp.
- `'moon'` (R = Li), x = 10: Cn; `lord` Mo (Li, `lordHouse` 1); `houseFromLagna` 2; `occupants` [Ra]; `fullDrishti`
  [Ke]; `partialDrishti` [Su, Mo, Me, Ju, Ve, Sa]. `lords`: Mo {rules}; Me {d 12}; Ju {aspectsLx (Ar to Li), d 6};
  Sa {aspectsLx, d 8}; Ra {occupies}; Ke {aspects}. `matterVarga` D10 {Ar, Cp, Sa, Vi, 6}. A node occupies, a node
  aspects, and the lord sits alone.
- `'lagna'`, x = 10: Pi; `lord` Ju (Ar, `lordHouse` 11); `occupants` []; `fullDrishti` []; `partialDrishti` [Su, Me,
  Ve]. `lords`: Su {d 6}; Mo {aspectsLx (Li to Ar)}; Ju {rules}; Ve {d 8}; Sa {conjunctLx, d 12}. `matterVarga` D10
  {Sc, Le, Su, Ta, 7}.

**DA1-D-03** (the fixture's `polar`: Tromsø 1995-06-21 03:30 CEST). Computed. Lagna Cn 96.13°; Su Ge, Mo Pi, Ma Le,
Me Ta, Ju Sc, Ve Ta, Sa Pi, Ra Li, Ke Ar. `'lagna'`, x = 10: Ar; `lord` Ma (Le, 2); `occupants` [Ke]; `fullDrishti`
[Ra]; `partialDrishti` [Ma]. `lords`: Ma {rules, d 8}; Me {d 6}; Ju {d 12}; Ra {aspects}; Ke {occupies}.
`matterVarga` D10 {Ta, Aq, Sa, Sc, 7}.
- `'lagna'`, x = 11 (SWE, Lahiri, mean node, JD 2449889.5625, truncated: Su 65.445°, Ma 139.204°, Me 46.561°, Ju
  224.328°, Ve 48.846°, Sa 330.760°, Mo 348.813°, Ra 188.912°): Ta; `lord` Ve (Ta, `lordHouse` 11); `houseFromLagna` 11;
  `occupants` [Me, Ve]; `fullDrishti` [Ju, Sa] (Sc to Ta the 7th; Pi to Ta the 3rd, Saturn's full dṛṣṭi);
  `partialDrishti` [Mo, Ma] (Pi to Ta the 3rd, ¼; Le to Ta the 10th, ¼). `lords`: Ma {d 12} (Ar, the 12th from Ta); Me
  {occupies, conjunctLx}; Ju {aspects, aspectsLx, d 8} (Sg, the 8th; Jupiter also rules Pi, the 11th); Ve {rules,
  occupies, d 6} (Li, the 6th); Sa {aspects, aspectsLx}. `matterVarga` null. The `dusthana` reasons (§5): Venus,
  Taurus's own lord in Taurus, step 3, PD 15.1 against PD 15.5 (string 7 with `rules`), `'disputed'`; Mars, step 8,
  lordship alone, `'disputed'`; Jupiter, step 7, BPHS 34.2–7's 8th lord, `null`.
- `'lagna'`, x = 9 (the same positions): Pi; `lord` Ju (Sc, `lordHouse` 5); `houseFromLagna` 9; `occupants` [Sa, Mo];
  `fullDrishti` [Ma, Ju] (Le to Pi the 8th, Mars's full dṛṣṭi; Sc to Pi the 5th, Jupiter's); `partialDrishti` [Su] (Ge
  to Pi the 10th, ¼). `lords`: Su {d 6} (Le, the 6th from Pi); Mo {occupies}; Ma {aspects, aspectsLx (Le to Sc, the
  4th)}; Me {aspectsLx (Ta to Sc, the 7th)}; Ju {rules, aspects}; Ve {aspectsLx, d 8} (Li, the 8th; Venus also rules
  Ta, the 3rd); Sa {occupies, d 12} (Aq, the 12th; Saturn also rules Cp, the 11th). `matterVarga` null. The `dusthana`
  reasons (§5): Saturn, in Pisces and ruling no koṇa from it, step 4, PD 15.5, `null`; Venus, step 7, BPHS 34.2–7's 8th
  lord, `null`; the Sun, step 6, BPHS 34.2–7's 6th lord, `null`.
- `'moon'` (R = Pi): x = 3 is the same bhāva as x = 11 under `'lagna'`, Ta, with `lordHouse` 3 and `houseFromLagna` 11,
  and x = 1 the same as x = 9, Pi, with `lordHouse` 9 and `houseFromLagna` 9; their occupants, dṛṣṭi lists, `lords` and
  `dusthana` sources are those rows' (§2.3 reads signs only), and `matterVarga` is null.

**DA1-D-04** (the fixture's `unknownTime`). INVALID_INPUT, both references.

### 8.3 DA2 (the working: SWE in the session scratchpad; every k in ms from the birth)

**DA2-D-01** (`reference`, Viṃśottarī defaults: Moon seed, longitude balance, sidereal year yd = 365.256363004; U =
300; the window = T0's first MD, Mercury, [MD start, MD end); depth 1, then depth 3).
- Moon at k = −U, 0, +U: 108.83960284428007°, 108.88090717866561°, 108.92221236150140° (Āśleṣā, 106.667°..120°;
  lord Me, 17 years); elapsed 0.16297021332, 0.16606803840, 0.16916592711. No edge.
- Θ(−U) = 17 × (0.16297021332 − 0.16606803840) = −0.05266302634156261; Θ(+U) = +0.05266410811562139.
- `shift(+U) = 0.0034722… − 0.05266410811562139 × 365.256363004 = −19.232428368939086`;
  `shift(−U) = −0.0034722… + 0.05266302634156261 × 365.256363004 = 19.232033244080785`.
- Depth 1: one boundary, `path` [0], {−19.232428368939086, 19.232033244080785}; `maxDevDays` 19.232428368939086.
  Depth 3: 91 boundaries (1 MD, 9 ADs, 81 PDs), each with the same pair (§3.4). The Moon's speed is 11.90°/day.
  SWE's MD is [2445999.297674647, 2452208.655845715) (informative; the test uses T0's own bounds).

**DA2-T-01** (text: PVR §32.2.2's rule with the true nakṣatra length; `reference`, `balanceMethod = 'time'`,
`yearLength = 'savana'`, U = 300). Āśleṣā's ingress and egress (TT) 2447030.2880321303 and 2447031.4065157706, so
bhabhog = 1.1184836402535439 d. `shift(±U) = ∓18.995464584026404`. PVR's rule, n = 17, m = 5: n·m/4 = 21.25 days for a
24-hour nakṣatra, so 21.25 / 1.1184836402535439 = 18.998936806 days for this one, less the birth's own shift m/1440 =
0.003472222: 18.995464584. With `sidereal` years and the time method: ∓19.27286821887001.
- The working holds ΔT at ΔT(jdUt), as the dump and the oracle do (§7, IC §13), so UT and TT differ by one constant and
  bhabhog is the same in both. The tests hold it too. Under SE's own ΔT model, as the app computes, ΔT grows by 1.5 ms
  over the stay: the UT roots are 2447030.287388157 and 2447031.4058717797, bhabhog 1.118483622558415 d, and the
  shifts ∓18.995464884603116 and ∓19.27286852383545 (3.0e-7 d more).

**DA2-D-03** (Yoginī across the Revatī/Aśvinī jump; Chennai 1987-09-10 17:19:40 IST, jdBirthUt (UT1)
2447048.992818507; defaults; U = 300; window [jdBirthUt − 7 × 365.25, jdBirthUt + 7 × 365.25); depth 1).
- The Moon is in Revatī, elapsed 0.9985526403070977; Revatī → Ulkā (6 years), balance 0.008684158157413968 years.
  Boundaries: `path` [0] Ulkā's start ≈ 2444860.626584507, [1] Siddhā's start ≈ 2447052.1647625314.
- The Moon reaches 360° at e = 121125 ms (the first ms in Aśvinī).
- φ at k = −U, 0, e − 1, e, +U: 20.969805492321065, 20.991315841842585, 20.999999978532134, 6.000000033762465,
  6.008549309523305 (Aśvinī → Bhrāmarī, cum = 1 + 2 + 3 = 6).
- Θ: −0.02151034952152031, 0, 0.008684136689549149, −14.99131580808012 (wrap(6.0000000 − 20.9999999) = −15.0),
  −14.98276653231928.
- shift: 7.853319810953118, 0, −3.17053428490617, 5475.674890613438, 5472.554283555216.
- Envelope, both boundaries: [−3.17053428490617, 5475.674890613438]. The samples at ±U and 0 alone give
  [0, 5472.554283555216]: both extremes lie at the edge. Tolerance 1e-4 d in the fixture (one ms of the edge moves the
  values by about 2.4e-5 d).
- Pieces (§3.4): the edge is Revatī → Aśvinī, so J_b = {e}. Stretch [−U, e − 1]: shift from 7.853319810953118 down to
  −3.17053428490617; stretch [e, U]: from 5475.674890613438 down to 5472.554283555216. Both boundaries: `pieces`
  [[−3.17053428490617, 7.853319810953118], [5472.554283555216, 5475.674890613438]], an 11-day piece and a 3-day piece
  15 years apart; the hull's other 14.98 years hold no start of either period.

**DA2-D-04** (Chara `knrao` across the Lagna's Cn/Le edge; Chennai 1987-08-23 05:34:56 IST, jdBirthUt
2447030.5034206533; U = 300; window [jdBirthUt, jdBirthUt + 40 × 365.25); depth 1).
- Signs, the same over ±U: Su Le, Mo Cn, Ma Le, Me Le, Ju Ar, Ve Le, Sa Sc, Ra Pi, Ke Vi. The Lagna is 119.5182° at
  k = 0 and reaches 120° at e = 121448 (119.99999723° at e − 1, 120.00000106° at e). Sc's lord: Ma (three companions)
  over Ke (none). Aq's lord: Sa and Ra are each alone, so the degrees decide (Sa 20.86°, Ra 10.42°): no degree edge.
  `E_struct` = {121448}.
- Years (the same before and after: they do not depend on the Lagna): Cn 12, Ge 2, Ta 3, Ar 4, Pi 11, Aq 3, Cp 2,
  Sg 4, Sc 9, Li 10, Vi 1, Le 12.
- T0 (Lagna Cn, backward): Cn Ge Ta Ar Pi Aq Cp Sg … at 0, 12, 14, 17, 21, 32, 35, 37 years. T(e) (Lagna Le,
  forward): Le 0, Vi 12, Li 13, Sc 23, Sg 32, Cp 36, Aq 38, Pi 41, Ar 52, Ta 56, Ge 59, Cn 61.
- `shift = k / 86400000 + (y_b(k) − y_b) × 365.256363004`; the eight boundaries:

  | MD | y_b → y_b(e) | shiftMinusDays (k) | shiftPlusDays (k) |
  |---|---|---|---|
  | Cn | 0 → 61 | −0.003472222222222222 (−U) | 22280.641615466222 (+U) |
  | Ge | 12 → 59 | −0.003472222222222222 (−U) | 17167.05253341022 (+U) |
  | Ta | 14 → 56 | −0.003472222222222222 (−U) | 15340.770718390222 (+U) |
  | Ar | 17 → 52 | −0.003472222222222222 (−U) | 12783.976177362221 (+U) |
  | Pi | 21 → 41 | −0.003472222222222222 (−U) | 7305.130732302222 (+U) |
  | Aq | 32 → 38 | −0.003472222222222222 (−U) | 2191.541650246222 (+U) |
  | Cp | 35 → 36 | −0.003472222222222222 (−U) | 365.2598352262222 (+U) |
  | Sg | 37 → 32 | −1826.2804093718516 (e) | 0.0014056365740740741 (e − 1) |

- Pieces (§3.4): every boundary's counterpart moves at e (y_b(e) ≠ y_b(e − 1)), so J_b = {e}. The stretch [−U, e − 1]
  gives [−0.003472222222222222, 0.0014056365740740741] (shift = k / 86400000); the stretch [e, U] gives
  [e / 86400000 + Δ × yd, U / 86400000 + Δ × yd], Δ = y_b(e) − y_b: Cn [22280.639548892148, 22280.641615466222], Ge
  [17167.050466836146, 17167.05253341022], Ta [15340.768651816148, 15340.770718390222], Ar [12783.974110788147,
  12783.976177362221], Pi [7305.128665728147, 7305.130732302222], Aq [2191.539583672148, 2191.541650246222], Cp
  [365.2577686521481, 365.2598352262222], Sg [−1826.2804093718516, −1826.2783427977777] (first, being the lesser). The
  Cancer MD starts at the birth, or 61 years later for a birth from 121.448 s later on: two pieces, never the 61-year
  hull.

**DA2-D-05** (Chara under `calendarYear` across a wall midnight into 29 February; Chennai, Asia/Kolkata (no DST),
2000-02-28 23:58:00 IST, jdBirthUt 2451603.2694480084; U = 300; window [jdBirthUt, jdBirthUt + 3 × 365.25); depth 1).
- Lagna Sc 218.3816° (217.2413° at −U, 219.5204° at +U: no sign edge); Su Aq, Mo Sg, Ma Pi, Me Aq, Ju Ar, Ve Cp, Sa
  Ar, Ra Cn, Ke Cp. MD order backward from Sc: Sc 2 years (co-lord Ke, with Venus, over Ma, alone; Sc counts forward
  to Cp: 3, less 1), Li 3, Vi 7.
- `E_cal`: the wall time 23:58:00 + k reaches 29 February 00:00:00 at e = 120000. For k ≥ e the birthday is 29
  February, which DS §1.2.2 moves to 28 February in common years, so `D_n − D_0` falls by one day.
- Sc start (y = 0, `A(0) = jd(k)`): [−0.003472222222222222, 0.003472222222222222].
- Li start (y = 2, 2002-02-28): `shift = k / 86400000` for k < e and `k / 86400000 − 1` for k ≥ e. Envelope
  [−0.9986111111111111 (e), 0.0013888773148148148 (e − 1)]; SWE's JD arithmetic gives −0.998611110728234 and
  0.0013888776302337646 (within 1e-9). The samples at ±U and 0 alone give [−0.9965277777777778, 0] and miss both.
- Pieces: no edge of `E_struct`, so one stretch and one piece per boundary, equal to the hull: the day's step at e is
  inside the piece (§3.4).

**DA2-D-06** (`reference`, `vimshottari.seed = 'lagna'`; U = 300; the first MD; depth 1). Lagna 108.23770967030711°,
109.40313598126671°, 110.57109640628785° (Āśleṣā, Me; 336°/day); Θ(−U) = −1.485918546473485, Θ(+U) = 1.489149541901952;
envelope [−543.9178734219576, 542.7377317828731].

**DA2-D-07** (the fixture's `polar`). Moon seed: computed; Moon 348.77000476939486°, 348.8131790036759°,
348.8563495087903° (Revatī, Me); envelope [−20.1011124288698, 20.102849108715976]. Lagna seed and Chara:
INVALID_INPUT (69.6489 + 23.44 = 93.09 ≥ 89.99).

**DA2-D-08** (`reference`, U = 0): every boundary {0, 0}; `maxDevDays` 0. **DA2-D-09** (`unknownTime`): INVALID_INPUT.

**DA2-D-10** (the time method at an anchor whose egress root rounds onto `jd(e − 1)`, §3.5; the cross-check case R0022
of `oracle/gen_cases.py` with seed 4242: jdUt 2474968.284995602, lat 39.950042810769546, lon −89.1033168659466, alt
0, UTC−6, ΔT held at 0.0009218955301240456 d; `balanceMethod = 'time'`, sidereal year yd = 365.256363004;
Viṃśottarī; U = 21600; depth 1; [jdUt − 21 × 365.25, jdUt + 99 × 365.25)).
- The Moon leaves Dhaniṣṭhā (Mars, 7 years) for Śatabhiṣā (Rāhu, 18 years) at e = −20525360: 306.6666666662927° at
  e − 1, 306.66666680484116° at e (the edge, 306.666…°). `E_struct` = {−20525360}.
- The run of 0 (Śatabhiṣā), anchor 0: elapsed 0.21132290547568816, bhabhog 1.1241661105304956 d. The run below the
  edge (Dhaniṣṭhā), anchor e − 1, jd(e − 1) = 2474968.0474335533: ingress 2474966.9321844615, and the egress root is
  2474968.0474335533, the same double, so elapsed = 1.0 and bhabhog = 1.115249091759324 d.
- φ (cum(Ma) = 43, cum(Ra) = 50) at k = −U, e − 1, e, 0, +U: 49.92193164705037, 50.0, 50.000000186979726,
  53.803812298562384, 57.80677943824643. Θ: −3.881880651512013, −3.8038122985623843, −3.8038121115826584, 0,
  4.002967139684046.
- shift = `k / 86400000 − Θ(k) × yd`: 1417.6316083868758, 1389.1290836741707, 1389.12901539021, 0,
  −1461.8592186655192. Seven boundaries (`path` [0] … [6]), each with the pair [−1461.8592186655192,
  1417.6316083868758] (§3.4; the later ones differ in the last digits by the rounding of `y_b − Θ`); `maxDevDays`
  1461.8592186655192. Tolerance 1e-5 d, §7.2's: one ulp of a root (4.7e-10 d) moves the shift by about
  `n × yd × ulp / bhabhog`, 1.1e-6 d here, and the two sides' Newton iterations may stop an ulp or two apart.

**DA2-O-DST** (the oracle's vector, `oracle/tests/test_dasha_window.py` `test_da2_o_dst_gap`, recorded in the fixture
with its working). A synthetic zone, which no chart input names: the TypeScript test computes the chart at 01:58:00
UTC (`fixedOffset` 0, jdUt 2451978.581945033 from `swe.utc_to_jd`) and recomputes its Chara tree, and each trial's,
under the zone written as a birthplace clock of fixed segments (`DashaCalendarZone` `clock`: 0 from the beginning, +60
min from 1299718800000, 0 again 200 days later; `birthUtcMs` 984189480000). DA2-D-11 is its twin on a real zone.
Chara under `calendarYear`, Chennai's place, birth 2001-03-10 01:58:00 wall time in a zone at offset 0 whose clock
springs forward to +1 h at 01:00 UTC on 2011-03-10 and back 200 days later; U = 300; the window [jdUt, jdUt + 11 ×
365.25); depth 1.
- The first MD (Pi) has 10 years, so the second boundary (Ar) is the 10th anniversary, 2011-03-10, at the wall time
  01:58 + k. For k < 120000 that wall time lies in the gap [01:00, 02:00) (off(L) = +1 h but L − 1 h reads +0, so V is
  empty): oStar = off(L − max(O)) = 0 = o0, the instant is the UTC reading 01:58 + k, and shift = k / 86400000. From
  k = 120000 (wall 02:00) off(L − 1 h) = +1 h, so V = {+1 h} and oStar = +1 h: A(10) = B + (D10 − D0) + (0 − 1 h) /
  86400000 d, one hour earlier, and shift = k / 86400000 − 1/24.
- Ar: [120000 / 86400000 − 1/24, 119999 / 86400000] = [−0.04027777777777778, 0.0013888773148148148]; the samples at
  ±U and 0 alone give [−0.03819444444444445, 0] and miss both. Only E_cal's oStar candidates (L_n(k) + j × 3600000 =
  τ, here j = −1) put e in K_b. T0's Ar start is the UTC reading of 01:58 on 2011-03-10, JD 2455630.581944444. Pi
  (A(0) = jd(k)): [−U, +U] / 86400000. One piece each.

**DA2-D-11** (a DST gap at an anniversary, New York; Chara `knrao` under `calendarYear`; America/New_York; birth
2005-03-13 02:58:00 EST, UTC 07:58:00, `birthUtcMs` 1110700680000, jdUt (UT1) 2453442.8319383455; place 40.7128 N
74.006 W; U = 300; the window [jdUt, jdUt + 12 × 365.25); depth 1).
- Signs, the same at k = −U, 0, +U: Lagna Sg (259.0239°, 260.3178°, 261.6280°), Su Aq, Mo Ar, Ma Cp, Me Pi, Ju Vi, Ve
  Aq, Sa Ge, Ra Ar, Ke Li; the two `knrao` comparisons true throughout. `E_struct` = {}.
- The MDs run backward from Sg (DS §5.2: the 9th from Sg is Le, not odd-footed): Sg, Sc, Li, … The years (DS §5.3,
  `knrao`; Sg, Sc and Li are odd-footed, so each counts forward to its lord, inclusive, less 1): Sg to Ju in Vi, Sg Cp
  Aq Pi Ar Ta Ge Cn Le Vi, 10 − 1 = 9; Sc's co-lords Ma (Cp) and Ke (Li) are each alone in their sign, so the degrees
  decide (step 4: Ma 0.7245° > Ke 0.6175° at k = 0, 0.7220° > 0.6177° at −U, 0.7270° > 0.6173° at +U), Sc to Ma in
  Cp, Sc Sg Cp, 3 − 1 = 2; Li to Ve in Aq, Li Sc Sg Cp Aq, 5 − 1 = 4. Boundaries `path` [0] Sg (y = 0), [1] Sc (y =
  9), [2] Li (y = 11); the window ends before Vi (y = 15).
- Li, the 11th anniversary, 2016-03-13 02:58 + k wall time; New York springs forward at 07:00 UTC that day (02:00 EST
  to 03:00 EDT), so 02:00–03:00 does not exist (zone offsets from the IANA database through Python's zoneinfo, DS
  §1.2.2 worked here). k < 120000: V empty (L + 5 h reads EDT, L + 4 h reads EST), oStar = off(L − max(O)) = off(L +
  4 h) = EST = o0, A(11) = 07:58:00 UTC + k (T0's start, JD 2457460.831944444). k ≥ 120000 (wall 03:00): V = {EDT},
  oStar = EDT, A(11) one hour earlier, 07:00:00 UTC + (k − 120000). Shift k / 86400000, then k / 86400000 − 1/24:
  `shiftMinusDays` −0.04027777777777778 (e), `shiftPlusDays` 0.0013888773148148148 (e − 1); one piece. The samples at
  ±U and 0 alone give [−0.03819444444444445, 0].
- Sg [−0.003472222222222222, 0.003472222222222222] (A(0) = jd(k)); Sc (2014-03-13, after that year's 9 March change, so
  EDT at every k; V = {EDT}, oStar = EDT for every k) [−0.003472222222222222, 0.003472222222222222]. Tolerance 1e-6 d
  (JD arithmetic).

**DA2-D-12** (a DST overlap at an anniversary, New York; Chara `knrao` under `calendarYear`; birth 2010-11-01 01:58:00
EDT, UTC 05:58:00, `birthUtcMs` 1288591080000, jdUt (UT1) 2455501.748609971; U = 300; the window [jdUt, jdUt + 11 ×
365.25); depth 1).
- Signs, the same at k = −U, 0, +U: Lagna Le (128.0521°, 129.0364°, 130.0213°), Su Li, Mo Le, Ma Sc, Me Li, Ju Pi, Ve
  Li, Sa Vi, Ra Sg, Ke Ge; `knrao` comparisons (false, true) throughout. `E_struct` = {}. Le counts forward: Le 10, Vi
  11, …; boundaries [0] Le (y = 0), [1] Vi (y = 10).
- Vi, the 10th anniversary, 2020-11-01 01:58 + k wall time; New York falls back at 06:00 UTC that day (02:00 EDT to
  01:00 EST), so 01:00–02:00 occurs twice. k < 120000: V = {EDT, EST} holds the birth's offset EDT, so oStar = EDT
  and A(10) = 05:58:00 UTC + k (the first occurrence; T0's start, JD 2459154.748611111). k ≥ 120000 (wall 02:00, EST
  only): V = {EST}, oStar = EST, A(10) = 07:00:00 UTC + (k − 120000), an hour later. Shift k / 86400000, then
  k / 86400000 + 1/24: `shiftMinusDays` −0.003472222222222222 (−U), `shiftPlusDays` 0.04513888888888889 (+U); one
  piece. Under the other reading of the overlap (the later occurrence) T0's start would be 06:58 UTC and every shift
  k / 86400000, so the envelope would be [−U, +U] / 86400000: the vector tells the two apart. Le [−U, +U] / 86400000.

**DA2-D-13** (the Lagna seed at U of hours, §3.3; the reference chart, Viṃśottarī with `vimshottari.seed = 'lagna'`;
the first MD, Mercury, y_b = −3.488998376115055, r_b = 0; depth 1; sidereal year; SWE's sidereal Lagna (Placidus
ascendant, Lahiri) at jd(k), edges bisected on integer ms; DA2-D-06's three Lagna longitudes reproduced).
- U = 14400: the Lagna moves from 54.33674264277366° to 167.85250087440625°. `E_struct` = {−11227516, −7715207,
  −4187679, −705425, 2697448, 6016598, 9271724, 12497507}. Θ is continuous across each (−56.489, −38.489, −22.489,
  −3.489, 13.511, 20.511, 40.511, 46.511 years there) and g steps by +1 at each: −4 (Mars first) at −U, 0 (Mercury)
  on [−705425, 2697447], 1 (Ketu) from 2697448, 4 (Moon) at +U. s_b = ⌈g / 9⌉ is 0 up to 2697447 and 1 from 2697448,
  where the Lagna leaves Āśleṣā and the trial tree's first MD passes Mercury: J_b = {2697448}.
- shift = k / 86400000 + (−Θ + 120 s_b) × yd, and each value is a start of the Mercury MD of cycle 1 in that trial
  tree, summed from its own first MD (equal to y_b(k) to 1e-14 years):
  - −U: Θ = −62.96220848865888, 22997.18061260045 (the tree begins with Mars at −0.527 years; Mercury from 59.473);
  - e − 1 = 2697447: Θ = 13.510998297825253, −4934.946878365498 (Mercury from −16.99999667394031, ending at the birth);
  - e: Θ = 13.511002350118375, s_b = 1, 38895.81520200023 (the tree begins with Ketu at the birth; Mercury from
    102.99999927376658);
  - 0: 0; +U: Θ = 52.400377279689636, 24691.359001929795 (Moon first; Mercury from 64.11062434419532).
- Hull [−4934.946878365498, 38895.81520200023]; `pieces` [[−4934.946878365498, 22997.18061260045],
  [24691.359001929795, 38895.81520200023]]; `maxDevDays` 38895.81520200023.
- U = 21600: `E_struct` adds {−21035356, −17932910, −14653324} and {15734663, 19021628}; g runs from −7 (Venus first)
  at −U to 6 (Rāhu) at +U, and J_b = {2697448} still. Shifts at −U 30410.6139530398 (Θ = −83.25895736060528; Mercury
  from 79.76995898449023) and at +U 15579.528652389827 (Θ = 77.3470027345719; Mercury from 39.16399888931305). The
  stretch pieces [−4934.946878365498, 30410.6139530398] and [15579.528652389827, 38895.81520200023] overlap and merge:
  one piece, the hull [−4934.946878365498, 38895.81520200023]. With ±6 hours the Lagna-seeded Mercury MD can start
  from 13.5 years before its own date to 106.5 years after it.
- The rules this replaces, for comparison (§10 Q9), at U = 14400: Θ lifted only (y_b − Θ) gives [−19139.404558550203,
  22997.18061260045], whose stretch from e on puts a Mercury MD that ends at or before the trial birth into trees that
  begin with Ketu and hold no Mercury MD before their 103rd year; fix round 1's nearest recurrence gave
  [[−21915.531317947443, −20833.58294787955], [−19139.404558550203, 21915.23152236075]], which holds none of the
  starts at −U, e and +U above, and whose first piece (a Mercury MD 60.5 to 63.5 years before birth) no trial tree has.

**DA2-D-14** (the Moon seed passing P_b's MD lord, §3.3; DA2-D-03's chart and instant under Viṃśottarī defaults:
longitude balance, sidereal year; U = 300; the window [jdBirthUt − 1095.75, jdBirthUt + 365.25); depth 2).
- SWE's Moon at k = −U, 0, e − 1, e, +U: 359.9329010940468°, 359.9807018707613°, 359.99999995229365°,
  1.1254154504118004e-07°, 0.028497698411016376°: Revatī (Mercury, 17 years) until e = 121125 (DA2-D-03's edge), then
  Aśvinī (Ketu, 7 years). Elapsed 0.9949675820535105, 0.9985526403070977, 0.9999999964220222, 8.440615878088503e-09,
  0.0021373273808262283.
- φ (cum(Me) = 103, cum(Ke) = 0): 119.91444889490968, 119.97539488522065, 119.99999993917437, 5.9084311146619515e-08,
  0.014961291665783598. Θ: −0.06094599031096948, 0, 0.024605053953720812, 0.024605173863662344, 0.039566406445134795
  (continuous at e: wrap(φ(e) − φ(e − 1), 120) = 1.2e-7). g: 0 up to e − 1, then 1 (Mercury, index 8, to Ketu, index
  0: wrap(0 − 8, 9) = 1).
- T0: the Mercury MD from y = −16.97539488522066, the Ketu MD from 0.02460511477934091. Boundaries in the window, in
  pre-order: `path` [0, 8] Mercury–Saturn (y_b = −2.6670615518873255, r_b = 0); [1] Ketu and [1, 0] Ketu–Ketu (y_b =
  0.02460511477934091), [1, 1] Ketu–Venus (y_b = 0.43293844811267423), each r_b = 1. s_b = ⌈(g − r_b) / 9⌉: 0 then 1
  for Mercury–Saturn (J_b = {e}), 0 throughout for the Ketu boundaries.
- shift = k / 86400000 + (−Θ + 120 s_b) × 365.256363004:
  - the Ketu boundaries: 22.257438538439512 (−U), 0, −8.985750620505106 (e − 1), −8.985794406800164 (e),
    −14.448409493065737 (+U; Ketu–Venus −14.448409493065746, the rounding of its y_b − Θ); one piece, the hull
    [−14.448409493065737, 22.257438538439512];
  - Mercury–Saturn: the same up to e − 1; from e the trial tree begins with Ketu at its birth, and its Mercury–Saturn
    antardaśā lies in its own Mercury MD 103 years on: 43821.777766073195 (e), 43816.31515098693 (+U). Pieces
    [[−8.985750620505106, 22.257438538439512], [43816.31515098693, 43821.777766073195]]; hull [−8.985750620505106,
    43821.777766073195]; `maxDevDays` 43821.777766073195.
- Under fix round 1's rule (and Θ lifted only) Mercury–Saturn had the Ketu boundaries' single piece, which from e on
  is a Mercury antardaśā 2.69 years before a birth whose tree begins with Ketu: no trial tree has it there.

### 8.4 DA3

**DA3-T-01** (text: PVR §16.3's antardaśā lengths, DS V-12; pure seam `windowOf` on a tree from
`computeDashas({jdBirthUt: J, …, lons.Mo = 13.333333333333334})`: Bharaṇī at its start, Venus MD, elapsed 0;
`savana`). Window [J + 1150, J + 1600), depth 2: `[VE {children: VE [J, J + 1200), SU [J + 1200, J + 1560), MO
[J + 1560, J + 2160)}]` (20 × 20 / 120 × 360 = 1200 days; 6 × 20 / 120 × 360 = 360; 10 × 20 / 120 × 360 = 600).

**DA3-D-01** (derived from DS V-13/V-14, Ex50: jdBirthUt 2451662.909722222, λ_MO 302.38761203488144, sidereal year).
Window [2451544.5, 2451726.5) (2000-01-01 to 2000-07-01 UT), depth 2: `[MA (1995-07-28 03:57:31.29 → 2002-07-27
23:01:39.63) {children: MA-ME (1999-01-26 13:29:35.46 → 2000-01-23 18:35:40.64), MA-KE (→ 2000-06-20 22:06:25.13),
MA-VE (→ 2001-08-21 01:17:06.52)}]`. MA-SA ends at 1999-01-26, before the window; MA-SU starts 2001-08-21, after it.

**DA3-T-02** (text: the zero-length rule on the Amitabh chart, DS V-17; C-01's published years, C-03's second cycle:
Aq 3, Pi 4, Ar 7, Ta 8, Ge 9, Cn 3, Le 1, Vi 0, Li 1, Sc 2, Sg 5, Cp 4, after a first cycle of 97 years; Chara
`knrao`, `dasha.maxAgeYears` 150). Window [inst(131.5), inst(132.5)), depth 1: Le [131, 132), Vi zero-length at 132,
Li [132, 133) (years from birth). Cn ends at 131, before the window.

**DA3-D-02** (outside): a window [x, T0.periods[0].startJdUt) returns `[]`. **DA3-D-03** (clamp): Chara with default
`chara.levels` 2 and `depth` 5 returns MDs and ADs only. **DA3-D-04** (`unknownTime`): INVALID_INPUT.

---

## 9. Tests

1. `test/engine/bhavaLinks.test.ts`: every §8.1 and §8.2 vector, field by field, through `bhavaLinksFrom` on E10b's
   positions (a chart built from them) and through `bhavaLinks` on the fixture states; `fullDrishti` and
   `partialDrishti` equal a filter of `dignity.grahaAspects` on 50 seeded charts; the reason texts and sources of every
   row of the §8.1 and §8.2 vectors and of the 50 charts, both references, equal §5's templates and sources byte for
   byte, in §2.4's order, and every one of the seven kinds occurs (a node's `aspects` and `nodeWithLord` among them);
   §5's example sources of DA1-D-01's x = 10, 7, 2, 5 and 1 and DA1-D-03's x = 11 and 9 (all eight `dusthana` steps),
   and the step-3 reasons of DA1-P-R10's x = 9 Mars, DA1-P-R11's x = 7 Jupiter (`'moon'`) and DA1-P-SAN's x = 12 Venus;
   on the 50 charts the `dusthana` source is §5's first step that applies, PD 15.5 is cited exactly when `occupies`
   holds, no exception applies and the graha rules no koṇa from the bhāva, string 7 exactly when a 6th or 12th lord that
   also rules the 1st, 5th or 9th from the bhāva occupies it, in its form with `rules` (PD 15.1 against PD 15.5) exactly
   when the graha is the bhāva's own lord and in its form without (BPHS 34.2–7 against PD 15.5) exactly when it is not,
   and all eight steps occur, an 8th lord's exception with `occupies` too, the own lord's 8th-lord exception with
   `occupies` (Ar, Li), step 3 as the bhāva's own lord and as the lord of its 5th or 9th (both a 6th and a 12th lord),
   and step 4 with a 6th, an 8th and a 12th lord; the `dusthana` reason's `qualifier` is §5's for its string on the
   examples and on every row of the vectors and the 50 charts, both references, all three values occur, and no other
   kind has the field; through `bhavaLinksFrom` on all 12 bhāva signs × the seven grahas × in the bhāva or not (one
   seeded chart, the graha moved to each sign), a `'disputed'` reason's k is never 8, it cites string 7 exactly with
   `occupies` and lordship alone exactly without, string 7's form names PD 15.1 exactly for the bhāva's own lord (Venus
   in Ta, Mars in Sc, Saturn in Aq) and BPHS 34.2–7 for the other seven, and the disputed lords are step 3's ten, step
   5's five and every sign's 12th lord outside the bhāva (§5, C31, C54: the words and the title follow `occupies`,
   `rules` and k alone); on all 12 signs every 8th lord that is neither the Sun nor the Moon rules the 1st, 5th or 9th
   or the 3rd, 7th or 11th from the bhāva (§5's step 7), a 6th or 12th lord also rules the 1st, 5th or 9th from the
   bhāva for every sign but Le and Pi, one graha each, the bhāva's own lord exactly for Ta, Sc and Aq (step 3), and the
   6th lord rules the 1st, 5th or 9th exactly for Ta, Cn, Vi, Sc and Cp (step 5); `rulesDusthanaFromX` is single-valued
   for all 12 × 12 (sign, x) pairs and equals the lord table's count on every row of the 50 charts; under
   `drishti.nodes` `seventhOnly` and `jupiterLike` each node has an `aspects` reason on exactly the bhāvas at its
   offsets (the 7th; the 5th, 7th and 9th), with the setting as the source; `lords` holds no graha without a link; no
   string value of DA1-D-01's two tables (`'lagna'` and `'moon'`; the table's `source`, `coLordVariant`, each
   matter-varga source and each reason's text and source among them; a `kind` is not walked, since C75 keeps `dusthana`
   as the reason's kind, a contract identifier), read in NFC, spells duḥsthāna another way (ruling C75). The check takes
   as such a spelling a word that starts, in any case, with d, then u or ū, then optionally ḥ, h, s, ṣ or sh followed by
   a hyphen, a space or neither, then s or ṣ once or twice, an optional h (so that sh stands for ṣ), t or ṭ, an optional
   h, a or ā once or twice and n or ṇ; or with द, then ु or ू, then optionally the visarga or an ASCII colon for it
   followed by a hyphen, a space or neither, then स् or ष् once or twice and थ or ठ; a word that starts with the ruled
   `duḥsthāna` or दुःस्थ is not one. Its own cases read the ruled form, decomposed or not, and Hindustan in both scripts
   (हिन्दुस्थान, हिंदुस्थान) as no such spelling, and the split, doubled-vowel, `sh`, ṣ, ṭ and ASCII-colon forms, two of
   them decomposed, as such spellings; both references on the polar state; INVALID_INPUT on unknown time.
   `test/engine/bhavaLinks.dump.test.ts`: §7.1's keys, order and types in every case, the eighth element of each `lords`
   entry the number of §5's string the `dusthana` reason cites (null exactly without one; string 7's form by the entry's
   first element), and DA1-D-01's x = 10 entries; `dusthanaSourceNumber` maps each of §5's strings to its number, both
   forms of string 7 to 7, and refuses another source with ruling C75's spelling.
2. `test/dasha/window.test.ts`:
   - DA2: DA2-D-01, T-01, D-03 … D-14 and the TypeScript twin of DA2-O-DST (tolerance 1e-9 d, DA2-D-03 1e-4 d,
     DA2-D-05, O-DST, D-11 and D-12 1e-6 d, DA2-D-10 1e-5 d; DA2-T-01 and DA2-D-10 with ΔT held). Every vector
     checks each boundary's `pieces` (§3.4: ascending, disjoint, the first min `shiftMinusDays`, the greatest max
     `shiftPlusDays`, one piece holding 0; the vector's pieces, else one piece equal to the pair). DA2-O-DST runs on
     the vector's chart with its Chara tree recomputed under the synthetic zone (a birthplace clock of fixed
     segments), the trial trees likewise. The calendarYear vectors also check `endsOnly` against the trial trees at
     ±U and 0.
   - Under the time method and SE's own ΔT, the pair equals `∓(n·yd·(U/86400000)/bhabhog − U/86400000)` with the
     engine's own bhabhog to 1e-10 d (one ingress and egress per nakṣatra, §3.5; φ is a sum of up to 120 years, whose
     ulp is 1.4e-14 years or 5.2e-12 d).
   - §3.7's recomputed trees on the reference chart (Viṃśottarī and Aṣṭottarī, the time method, `trueSolarSidereal`),
     DA2-D-03 (its window widened to 26 years after the birth, so that Bhrāmarī and Bhadrikā, r_b 6 and 7, take
     s_b = −1 after the jump), D-04, D-05, O-DST, D-11, D-12, D-13 (U 14400 and 21600), D-14, and §7.2's Chara variants
     on DA2-D-04's chart: `core.nodes.type` `true`, `chara.yearLength` `savana` and `custom` (360.25 days),
     `chara.secondCycle` `repeatSame` (the second cycle, `maxAgeYears` 150), and `chara.ketuInSeedReverses` on the
     same day at 07:38:00, where the Lagna enters Ketu's sign Virgo within U (the case asserts the Le/Vi edge near
     k = 119369 and the reversed MD order across it). The seed sensitivity; 50 random offsets, each checked on every
     boundary, on the reference chart, DA2-D-03, D-04, D-05, D-11, D-13 (U 14400) and D-14.
   - §3.5's zone offsets: on DA2-D-11's and D-12's New York zones (with their `birthUtcMs` and without it),
     DA2-O-DST's clock and a fixed offset, at trial offsets from −6 h to +6 h (both sides of the 120000-ms wall edge
     and of a clock hour) and year offsets from −3 to 121 by quarters (and 1e-7 or 1e-9 from an integer), the trial map
     equals the tree model (`makeCalendarYearModel` on the trial chart's instant and zone) bit for bit; the zone clock
     reads New York's 2016 and 2020 changes to the ms; and `test/dasha/window.cost.test.ts` counts the zone look-ups
     of the 120-year New York requests (§11), which a wall-clock budget under the gate's load could not judge.
   - §3.5's splits: the sign-change finder, on a synthetic speed with two sign changes 30 minutes apart, finds both at
     the 10-minute step and neither at an hourly one. The split points and the edges, through the seams `charaSplits`
     (the stations and the knrao speed-difference changes) and `charaEdges` (on a `SkyAt`, a sky of longitudes and
     speeds), on two synthetic skies: (a) Saturn's degree dips below Rāhu's for 400000 ms inside one 10-minute cell,
     the two speeds equal at its middle and no station: the split is that instant, the two flips are edges, and the
     cell's ends agree (without the split neither flip is seen); (b) a true node with stations 900000 and 2700001 ms
     (one clock hour's cell) and Mars's speed equal to it twice between them: the four splits at the 10-minute step,
     none at the hourly one, and the node's two crossings of the Le/Vi cusp inside one 10-minute cell are edges only
     under `core.nodes.type = 'true'`. Each assertion is against a scan of every ms. Two real Chara `knrao` charts,
     U = 6 h, every edge a change of a 1-minute scan of the classification and every changed minute holding exactly
     one edge: born when Saturn's speed equals the mean node's (1997-09-04 04:30:47 IST, Chennai; SWE: JD
     2450695.4588737497), where no comparison flips and every edge is a sign change; and born 28.9 minutes after Mars
     passes Ketu in degree (2000-01-10 07:00 IST, Chennai; derived, SWE with Lahiri and the mean node: degInSign(Ma) =
     degInSign(Ke) = 10.734745° at JD 2451553.5424004770, Mars 310.734745° and Ketu 280.734745°, Mars gaining
     0.828°/day, no sign of either changing within ±6 h), where exactly one edge flips `degInSign(Ma) > degInSign(Ke)`
     from false to true with every sign unchanged, within 1 s of SWE's instant. No real chart has a comparison
     flipping twice within 6 h of a speed crossing: SWE finds none for Saturn and the true node in 1800–2200 (6899
     crossings on an hourly scan; each whose two degrees lie within 0.05° checked on a 1-minute grid over ±6 h) or Mars
     and the true node in 1950–2050 (166), so the split is shown on the synthetic skies.
   - The order and `path`s of DA2-D-01 at depth 3; on the reference chart, U = 6 h, every system at depths 1..3: the
     boundaries in pre-order (each `jdUt` after the one before, or equal with a greater `level`), `level =
     path.length`, inside the window, the deepest level present; a request equal to IC §14 line 17 answers.
   - DA3: DA3-T-01, D-01, T-02, D-02, D-03, D-04; on the reference chart, for each system and depth 1..d (the
     120-year window to depth 3, as IC §14 line 19 asks), the result equals the union of `expandDasha` calls on the MDs
     that meet the window, filtered by §4's rule and compared with `toStrictEqual` (bit-identical); a cancelled
     signal aborts.
3. `oracle/tests/test_bhava_links.py`, `oracle/tests/test_dasha_window.py` (+O): the same vectors from the oracle's own
   code; the section keys of §7 (ruling 16's oracle twin row).
4. The cross-check: 500 cases, 0 mismatches for `bhava-links-ext` and `dasha-window-ext`, and the two variant sweeps.
5. On landing (ruling 16): `test/integration/dump.test.ts`'s rows `'bhava-links-ext': ['lagna', 'moon']` and
   `'dasha-window-ext': ['envelope_300', 'envelope_21600', 'window']`, and their oracle twin's rows.

---

## 10. Decisions

| Q | Question | Sources | Label | Decision |
|---|---|---|---|---|
| Q1 | Co-lords (Rāhu Aq, Ketu Sc)? | JM §1 (used only where a section says so); Y §1.2; T1-02 ("node co-lordship only under its variant") | [VERIFIED JM §1]; [IMPL] | Single Parāśarī lords, `coLordVariant: 'parashariSingle'` always. The `arudha.coLord` setting is Jaimini āruḍha-scoped and is not borrowed. A node co-lordship variant needs a setting of its own (§12 item 5). |
| Q2 | A node in L_X's sign: SOLID or TINT? | [VERIFIED BPHS-G 34.16]; T1-02 ("counts as occupying") | [VERIFIED] | Its own flag `nodeWithLord` (SOLID); `conjunctLx` is for the seven only (TINT), so no graha is counted twice. |
| Q3 | 6/8/12 counted from X or from the Lagna? Does lordship alone link? Which source does the reason cite? | [VERIFIED PD 15.1, 15.4, 15.5, 15.7, 15.20]; [VERIFIED BPHS-G 34.2–7, 34.19–42, 44.2–5]; OV §10 Q1 (DISPUTED for a lord's placement); T1-02 (the rail) | [VERIFIED PD 15.4, 15.7, 15.20] for the count; [VERIFIED BPHS-G 34.2–7] for lordship alone of the 8th and of a 6th lord that rules no koṇa from X (applied from the bhāva, [IMPL], the extension the exceptions make); **DISPUTED** for lordship alone of the 12th and of a 6th lord that also rules a koṇa, for a 6th or 12th lord in the bhāva that also rules a koṇa from it, and for the reason's source; [IMPL] for applying BPHS 34.2–7's lord of a koṇa from X to the lord of X's 5th or 9th (ruling C32 keeps the widening that rests on it; ruling C54 cites BPHS 34.2–7 for it) | `rulesDusthanaFromX` names the graha that rules the 6th, 8th or 12th from X, counted from the bhāva as 15.4, 15.7 and 15.20 count, wherever the graha sits: T1-02's rail (a lordship, not a verdict). For the 6th and the 8th the link by lordship alone is BPHS 34.2–7's: "Any Grah, owning Sahaj, Ari, or Labh Bhava, will give evil effects", and the 8th lord "is not auspicious", "specifically harmful" if he also owns the 3rd, 7th or 11th (§0; the per-Lagna line that agrees is 34.23–24, Jupiter, Vṛṣabha's 8th and 11th lord, among the malefics). Three cases are disputed. (1) The 12th: 34.2–7 makes the effects of the lords of the 12th and the 8th "depend on their association", then states the 8th lord's own effects and none for the 12th; lordship alone is the rail's design against that reading. (2) A 6th lord that also rules the 1st, 5th or 9th from X: 34.2–7 says both "The Lord of a Kon will give auspicious results" and the 6th lord's evil, and its "The Grah, owning a predominant Bhava, will stall the effects, due to another" does not say which bhāva prevails; the per-Lagna lines disagree: 34.27–28 (Karka, Jupiter the 6th and 9th lord) and 34.39–40 (Makara, Mercury the 6th and 9th) auspicious, 34.35–36 (Vṛścika, Mars the 1st and 6th) neutral, 34.23–24 (Vṛṣabha, Venus the 1st and 6th) a malefic, 34.31–32 (Kanyā, Saturn the 5th and 6th) silent. (3) A 6th or 12th lord in the bhāva that also rules the 1st, 5th or 9th from it (the bhāva's own lord: Venus in Ta, Mars in Sc, Saturn in Aq; the lord of its 5th or 9th: Jupiter in Ar or Cn, Venus in Ge, Saturn in Vi, Mercury in Li or Cp, Mars in Sg): PD 15.5 names that graha in that place for the bhāva's annihilation; PD 15.1 names the bhāva's own lord there for the bhāva's good results ("their own lords", and "the same" for a malefic owner) and, beside it, "planets owning benefic Bhavas", without saying which bhāvas are benefic; BPHS 34.2–7 says "The Lord of a Kon will give auspicious results", which names the lord of the 5th or 9th (applied from X [IMPL]), and makes the Lagna's lord "specially auspicious"; and the per-Lagna lines disagree: for the own lord 34.23–24 (Vṛṣabha, Venus) a malefic, 34.35–36 (Vṛścika, Mars) neutral, 34.41–42 (Kumbha, Saturn the 1st and 12th lord) auspicious; for the lord of the 5th or 9th six lines call it auspicious (34.19–22 Meṣa, 34.25–26 Mithuna, 34.27–28 Karka, 34.33–34 Tulā, 34.37–38 Dhanu, 34.39–40 Makara) and 34.31–32 (Kanyā, Saturn) is silent. **Decision** (the source): an 8th lord that BPHS 34.2–7 excepts, the Sun or the Moon, or a graha that also rules the 1st, 5th or 9th from X, cites that exception; otherwise, for a 6th or 12th lord from X in X that also rules the 1st, 5th or 9th from X, PD 15.1 against PD 15.5 if it is X's own lord and BPHS 34.2–7 against PD 15.5 if it is the lord of X's 5th or 9th (ruling C54); otherwise PD 15.5 when the graha also occupies X; otherwise, for a 6th lord that also rules the 1st, 5th or 9th from X, lordship alone; otherwise BPHS 34.2–7's 6th lord, or its 8th lord that also rules the 3rd, 7th or 11th from X (every 8th lord left there does, §5); else, for the 12th, lordship alone (§5's eight steps). **Reason:** PD 15.5's second clause states harm when such a lord occupies the bhāva, but BPHS 34 says the Sun's and the Moon's 8th lordship "is not evil" and an 8th lord that owns a koṇa gives auspicious effects (34.29–30: Jupiter, the 5th and 8th lord of Siṃha Lagna, is among the auspicious; 34.19–22: Mars, the 8th lord of Meṣa Lagna, "will be helpful to auspicious Grahas"); citing 15.5 there would show a harm the tradition negates. PD 15.5 comes before BPHS 34's harm clauses because it states the harm of exactly the case it names, the lord in the bhāva. A 6th lord that rules a koṇa, on which BPHS 34 does not agree with itself, cites outside the bhāva neither BPHS 34.2–7's harm, which 34.27–28, 34.35–36 and 34.39–40 contradict, nor an exception, which 34.23–24 contradicts; lordship alone says only what the rail draws. PD 15.5 does not settle a 6th or 12th lord in the bhāva that also rules a koṇa from it: as the bhāva's own lord, 15.1, in the same chapter, names the same graha in the same place for the opposite result; as the lord of the 5th or 9th, BPHS 34.2–7 calls its lordship auspicious by itself ("The Lord of a Kon will give auspicious results"); and BPHS 34's lines on these ten Lagnas run from malefic to auspicious. The reason cites the book that names the graha in its own words against PD 15.5 (ruling C54), and the mark says that the sources disagree, which is all a lordship rail can say. So a 6th lord that rules a koṇa is `'disputed'` wherever it sits. Its 8th-lord twins (an 8th lord that rules a koṇa) are BPHS 34.2–7's koṇa exception, which comes first. BPHS states its clauses from the Lagna; applying them from the bhāva is the same extension the count makes (PD 15.20: the bhāva as the Lagna) [IMPL]. 34.27–28's "Sani and Surya are killers" is not cited for the 8th lord: Saturn rules Karka's 7th and 8th and the Sun its 2nd, and 44.2–5 makes the 2nd and 7th the māraka bhāvas. **Other reading:** PD 15.5 as written, with no exception (the reason before Port-C); lordship alone [IMPL] for the 6th and the 8th too (Port-C before the fix after review 1); BPHS 34.2–7's 6th lord for every 6th lord, as 34.23–24 reads (the fix after review 1); an exception for a 6th lord that also rules a koṇa, as 34.27–28, 34.35–36 and 34.39–40 read; for the 12th, no link by lordship alone (34.2–7: by association); no rail at all for an excepted lord, or the rail with no mark (both set aside by ruling C5); PD 15.5 as written, with `null`, for the bhāva's own lord in it as its 6th or 12th lord (the reason before the fix after IR3 review 1; 34.23–24 reads so for Venus and Vṛṣabha), set aside: PD 15.1 names the same graha in the same place for the opposite; PD 15.5 with `null` for a 6th or 12th lord in X that rules the 5th or 9th from X (Ar, Ge, Cn, Vi, Li, Sg, Cp; the reason before the fix after IR3 review 2, on the ground that 15.1 does not name that lord), set aside (ruling C32): BPHS 34.2–7's "The Lord of a Kon will give auspicious results" and six of its seven per-Lagna lines stand against 15.5 (the reference chart's x = 10, Jupiter in Aries, is one); PD 15.1 against PD 15.5 for the lord of the 5th or 9th too, with 15.1's "planets owning benefic Bhavas" read as the koṇa's owner [IMPL] (string 7 and C31's words before the green-up's wave 3), set aside (ruling C54): 15.1 does not say which bhāvas are benefic, so its citation carried this spec's reading into the reason, the title, the spoken list and Copy as text; PD 15.1's "planets owning benefic Bhavas" read as natural benefics only, a malefic named by 15.1 only as the bhāva's owner ("the same" for malefics that "happen to be the owners of the Bhavas concerned"), so that the two malefics of step 3 that do not own the bhāva, Saturn in Vi (the 5th and 6th lord) and Mars in Sg (the 5th and 12th lord), cite PD 15.5 with `null` (not taken: their reason rests on BPHS 34.2–7's "The Lord of a Kon will give auspicious results", which does not ask the graha's nature, not on 15.1 (ruling C54), and the qualifier reads lordships and signs only; 34.37–38's Dhanu line names Mars among the auspicious, and 34.31–32's Kanyā line does not name Saturn); `'disputed'` also for a 6th or 12th lord in X that rules the 7th from X (Le, Saturn; Ta, Mars; Sc, Venus), as the owner of a kendra (not taken: BPHS 34.2–7 judges a kendra's lordship by the graha's nature, "Benefics, owning Kendras, will not give benefic effects", and the qualifier reads lordships and signs only; 34.29–30, Siṃha, names Saturn among the malefics); likewise for a natural benefic that is the 6th, 8th or 12th lord and occupies X, under 15.1's "occupied … by benefics" (not taken: a graha's nature is neither a lordship nor a sign, which is all the qualifier reads; for the bhāva's own lord and the koṇa's lord in X, 15.1 and BPHS 34.2–7 name the lordship itself); the qualifier read with PD 15.5's next sentence, a benefic's aspect on such a bhāva making it "flourishing", or with PD 15.1's conditions (no malefic's association or aspect, not eclipsed) (not taken: the rail draws a lordship, a fact of the signs; the row's `fullDrishti` and `partialDrishti` show the aspects, and weighing them is a verdict the table does not give, §5). **The rail (ruling C5, §12 item 8):** the flag stays a lordship and the rail is drawn for all these lords, with a mark: the `dusthana` reason's `qualifier` is `'excepted'` for the two exceptions, `'disputed'` where the reason cites lordship alone (the 12th lord, and a 6th lord that also rules a koṇa, outside the bhāva) or PD 15.1 or BPHS 34.2–7 against PD 15.5 (a 6th or 12th lord in the bhāva that also rules a koṇa from it), and `null` otherwise (§5); the words of a `'disputed'` rail follow the entry's `occupies` and `rules` and name the book that names the graha (rulings C31 and C54, §5). OV's other reading (from the Lagna) is about the lord's place, which is `lordHouse` here. |
| Q4 | Matter varga for which houses? | [VERIFIED BPHS-G 7.1–8] (also names other vargas: wealth, co-born, children, parents …); T1-02 ("D9 for 7, D10 for 10") | [VERIFIED]; scope | 7 and 10 only, as T1-02 asks; the other BPHS 7 pairings name matters, not houses, and are not mapped. |
| Q5 | `indirect` (star lord, dispositor) | none read | [IMPL] | `[]` until a source and an external vector exist (§12 item 4). |
| Q6 | The bhāva kāraka | IC §4 (R11) | ruling | Absent. |
| Q7 | Unknown time | UT §6, §7.2 | [IMPL] | All three requests refuse. The River under an unknown time shows candidates; a picked candidate is a known-time input. |
| Q8 | DA2: envelope over [−U, U] or the two ends ±U? One band or pieces? | INSTRUMENTS-PORT §5.3 ("recompute the tree at ±U"); T1-02 ("the spread every boundary takes at ±U") | **DISPUTED** | **Decision:** min and max over every integer ms of [−U, U] (§3.4), and the pieces between the counterpart's jumps. **Reason:** at an edge the shift is not monotonic in k: DA2-D-03, D-04 and D-05 put an extreme at e or e − 1, which the ends miss (D-03: [0, 5472.55] against [−3.17, 5475.67]); and where the counterpart jumps, the hull covers years in which the period cannot start (D-03: two pieces of 11 and 3 days, 15 years apart), so the pieces are what a caution band may draw (§12 item 4). **Other reading:** the two end samples; it equals the decision whenever no edge lies in ±U (DA2-D-01, D-06, D-07), and §3.7 keeps the recomputation at ±U as a check. |
| Q9 | Which trial period is a boundary's counterpart? | none read | **DISPUTED** | **Decision:** in every system, the period of the trial tree with P_b's MD cycle number and key path: the same lord chain in the same cycle, counted from the trial tree's own first MD (§3.3; for a nakṣatra system `y_b − Θ + C × s_b`). **Reason:** a boundary is the start of a named period of the tree, and each piece shows a stretch of time in which that period of a trial tree can start, so the counterpart must be a period of the trial tree (or of its cycle continued past its stop, as DS §5.5 continues Chara). One rule then serves all four systems. A consequence: once the trial tree's first MD has passed P_b's MD, the counterpart is the next cycle's period, and T0's own next-cycle period maps one cycle further on (DA2-D-14: the trial tree's Mercury MD 103 years on is the counterpart of T0's first Mercury MD). **Other readings:** (a) Θ lifted only, `y_b − Θ`: continuous, but once the trial tree starts after it, it is a period before the trial tree's start, which no trial tree has (DA2-D-14: a Mercury antardaśā before a birth whose tree begins with Ketu); (b) fix round 1's recurrence nearest the boundary, `y_b − (Θ − C × N)`: also off the trial tree, and it left the real starts outside every piece (DA2-D-13: the starts at −U, e and +U lie in no piece). Both withdrawn. |
| Q10 | Zero-length periods | DS §5.4 | [IMPL] | Not DA2 boundaries (they draw nothing); DA3 returns them when their instant is in the window. |
| Q11 | Polar births under a Lagna seed | AC §1.4.4 | [VERIFIED AC] | Refused (§3.1); the Moon seed is computed. |
| Q12 | Orders | none | [IMPL] | `occupants` by longitude (OV §2.4); dṛṣṭi lists and `lords` in CANON; boundaries in pre-order; reasons in §2.4's order. |
| Q13 | The reason wording | none | [IMPL] | §5: counts and lordships only, the traditional "lord of house x" phrasing, no verdict word. |

---

## 11. Bench budget

IC §14, host A (`scripts/bench-host.mjs`), p95, judged on landing:

| Line | Request | Budget |
|---|---|---|
| 16 | DA1 `bhavaLinks`, `lagna` | ≤ 150 ms |
| 17 | DA2 `dashaBoundaryEnvelope`, Viṃśottarī, U 300 s, depth 3, the MD containing t₀ (91 boundaries; no edge within ±300 s on this chart, DA2-D-01) | ≤ 150 ms |
| 18 | DA3 `expandDashaWindow`, Viṃśottarī, the same window, depth 3 | ≤ 150 ms |
| 19 | DA3, [t₀, t₀ + 120 × 365.25 d), depth 3 | ≤ 500 ms |

- Measured 2026-12-11 through `npm run bench:host` (a build snapshot, `--no-control`; 11 cores under the load of the
  other packages' tests), host p95, lines 16 / 17 / 18 / 19: 10.3 / 10.4 / 10.4 / 11.1 ms
  (`$S/irda/bench.log`, 08:11) and 10.5 / 10.7 / 9.94 / 11.3 ms (`$S/irbt-rev/bench.log`, 11:47; `$S` the session
  scratchpad), the engine about 10 ms of each, the chart most of it: all four within budget. Both runs predate the last
  edits of `src/engine/dasha/window.ts` (fix round 2's, and Port-C's, which touch line 17's path only in the trial
  sky's memo and lines 16, 18 and 19 not at all), so they stand for the landed code only after the lead's re-run on a
  quiet machine (§12 item 9).
- Each request computes one chart (line 5, ≤ 15 ms); the rest is table work (DA1), the edge search and arithmetic per
  boundary (DA2), and copying (DA3).
- DA2's cost, as coded (`src/engine/dasha/window.ts`):
  - `E_struct`: the seed's class (for Chara §3.5's tuple) at every point of a 10-minute grid over [−U, U]
    (`CHUNK_MS`; 2U / 600 s + 1 points: 2 at U = 300 s, 13 at 3600 s, 73 at 21600 s), then about 20 more
    evaluations per edge (bisection on integers inside one 600000-ms cell, log₂ 600000 ≈ 19.2). Chara also samples
    the speeds of Ma, Me, Ju, Ve, Sa and Rāhu over [−U, U] (hourly; every 10 minutes for the true node) and, under
    `knrao`, the two speed differences, and bisects each sign change (about 22 evaluations); one SE position per graha
    and trial instant serves both its longitude and its speed.
  - Θ and g (or, for Chara, the trial tree's offsets) at each member of `{−U, 0, U} ∪ {e − 1, e : e ∈ E_struct}`,
    memoised and shared by every boundary; then arithmetic per boundary and member (s_b and J_b per r_b, at most m
    values).
  - `calendarYear`: one `ZoneClock` per request (§3.5 "Zone offsets under `calendarYear`"): one zone look-up per clock
    hour touched and a bisection of about 22 per transition, whatever the number of boundaries and trial instants.
    The `E_cal` candidates of each anniversary n that a boundary reads are found once per request (the transitions
    over the anniversary's reach, U + 74 h either side of each base), and the trial anniversaries are DS §1.2.2's
    arithmetic on the clock, memoised per trial instant and n. Each anniversary read thus costs about 2 × (U + 74 h) /
    1 h + 1 look-ups (161 at U = 6 h). Counted on DA2-D-11's New York chart, 120 years, depth 3, U = 21600 s:
    21972 look-ups (Viṃśottarī, 819 boundaries) and 25564 (Chara, 232), against 362276 and 522166 in fix round 1,
    which built one calendar model per trial instant (73 look-ups per anniversary each) in a cache of 16 that the
    trial instants evicted. `test/dasha/window.cost.test.ts` holds these two requests to 40000 look-ups each: a count,
    not a time, so that the gate's load cannot fail it. `trueSolarSidereal`: one Sun-advance model per trial instant.
- Recorded 2026-12-11 (not judged): `dashaEnvelopeFrom` in process on a computed chart (so without the chart and the
  host), depth 3 (Chara clamps to its 2 levels); "first" the first call on the chart (cold), then the median of 5
  further calls (3 for 120 years); host A under a load average of 36 to 50 (other packages' tests running). The
  reference chart (Chennai, Asia/Kolkata, no DST), DA2-D-11's New York chart (America/New_York, born on the day the
  clocks spring forward), and the reference chart with `vimshottari.seed = 'lagna'`; the window the MD containing t₀
  or [t₀, t₀ + 120 × 365.25 d); first / median in ms:

  | Year length, chart | System | Window (boundaries) | U 300 s | U 3600 s | U 21600 s |
  |---|---|---|---|---|---|
  | `sidereal`, reference | Viṃśottarī | MD (91) | 1.7 / 0.4 | 0.3 / 0.3 | 1.1 / 0.7 |
  | `sidereal`, reference | Chara | MD (13) | 1.0 / 0.3 | 3.4 / 1.9 | 13.6 / 15.6 |
  | `sidereal`, reference, Lagna seed | Viṃśottarī | MD (91) | 0.5 / 0.4 | 1.3 / 0.8 | 8.6 / 9.7 |
  | `sidereal`, reference, Lagna seed | Viṃśottarī | 120 years (819) | 0.8 / 0.8 | | 9.0 / 8.1 |
  | `calendarYear`, reference | Viṃśottarī | MD (91) | 12.0 / 17.3 | 12.0 / 11.2 | 29.2 / 16.3 |
  | `calendarYear`, reference | Chara | MD (13) | 8.8 / 7.0 | 20.5 / 16.4 | 45.8 / 49.6 |
  | `calendarYear`, reference | Viṃśottarī | 120 years (819) | 87.2 / 85.8 | | 131.5 / 95.4 |
  | `calendarYear`, reference | Chara | 120 years (234) | 89.3 / 69.4 | | 117.7 / 118.2 |
  | `calendarYear`, New York | Viṃśottarī | MD (91) | 5.1 / 5.0 | 5.8 / 6.6 | 9.1 / 11.2 |
  | `calendarYear`, New York | Chara | MD (13) | 7.5 / 8.1 | 13.0 / 14.3 | 70.9 / 79.1 |
  | `calendarYear`, New York | Viṃśottarī | 120 years (819) | 128.7 / 142.4 | 132.0 / 123.2 | 143.1 / 172.9 |
  | `calendarYear`, New York | Chara | 120 years (232) | 116.9 / 74.7 | 103.6 / 93.4 | 153.5 / 152.1 |
  | `trueSolarSidereal`, reference | Viṃśottarī | MD (91) | 6.6 / 6.6 | 6.6 / 6.7 | 11.3 / 11.0 |
  | `trueSolarSidereal`, reference | Chara | MD (13) | 0.7 / 0.6 | 2.4 / 2.5 | 18.3 / 16.1 |
  | `trueSolarSidereal`, reference | Viṃśottarī | 120 years (818) | 48.9 / 50.4 | | 93.4 / 91.4 |
  | `trueSolarSidereal`, reference | Chara | 120 years (234) | 9.9 / 9.9 | | 68.3 / 63.6 |

  Under a load this high a median can exceed the first call. The review of fix round 1 measured the New York 120-year
  requests at 1152 to 1590 ms (U = 21600 s) and the Chara MD at about 175 ms; before fix round 1, `calendarYear` rebuilt
  the `E_cal` candidates and a calendar model per boundary and trial instant: 155 to 1327 ms on the MD containing t₀,
  and 0.8 s to 31 s on 120 years.
- S18 asks DA2 for the window in view, so at its 120-year zoom for 120 years. IC §14 names no budget for that request
  (line 17 is the MD containing t₀; IC §8 names GO1 and DA3 as the 120-year calls, ≤ 500 ms), so the figure to compare
  is INSTRUMENTS-PORT §5.4's request budget, 150 ms, not S18's 1,100 ms, which is the caution bands' deadline after
  the gocara chain. Against 150 ms, the `calendarYear` New York rows above are at or over it under this load
  (Viṃśottarī 143.1 / 172.9 ms at U 21600 s, Chara 153.5 / 152.1), and so is a scratch run of the review of fix round 2
  at a load of 30 to 39 (Viṃśottarī 154.7 / 168.1 ms); every other row is under it. The cost is the zone's: an hourly
  scan of ±(U + 74 h) around every anniversary read (161 look-ups each at U = 6 h), in a zone without transitions too
  (Asia/Kolkata, U 300 s: 78.6 / 82.1 ms in the same scratch run). A coarser scan needs a stronger premise than §3.5
  states (no offset change and change back within the coarser step), a rule change. The 120-year budget, its bench
  line and the premise are the lead's (§12 item 9).
- Not judged here, recorded on landing for S18 (INSTRUMENTS-PORT §6 S18, cold): the River's tints and rail from DA1
  ≤ 200 ms; the PD row through one DA3 call ≤ 350 ms; the DA2 caution bands ≤ 1,100 ms.

---

## 12. Requests (files IR-DA does not own)

1. **IC's contracts test, with IR-DA's landing** (`test/integration/instrument-contracts.test.ts`; IC / INT):
   `bhavaLinks`, `dashaBoundaryEnvelope` and `expandDashaWindow` answer from the engine once IR-DA lands, so their
   NOT_IMPLEMENTED cases iterate only the channels not yet landed, and the browser-preview case is unchanged. Applied
   by IC / INT: the test names this item; every channel, these three among them, answers `ok: true` with its engine
   value through both hosts and `CHANNEL_HANDLERS`, and only the browser-preview mock answers NOT_IMPLEMENTED.
2. **Type comments** (`src/shared/types/instruments.ts`; INT; comments only): `coLordVariant` "always
   'parashariSingle' (IR-DA §2.1)"; `lords` "only the grahas with a link, CANON order; undefined = no link (IR-DA
   §2.3)"; `indirect` "[] until a sourced rule (IR-DA §10 Q5)"; `boundaries[].path` "0-based: the MD's index in
   `periods`, then child indices (IR-DA §3.2)"; `shiftMinusDays` / `shiftPlusDays` "the least and greatest shift over
   every integer ms of [−U, U]; ≤ 0 and ≥ 0; the hull of `pieces`, not itself a band when there are several (IR-DA
   §3.4)". Applied by IC / INT (`src/shared/types/instruments.ts`, IC §18 item 17).
3. **Plan text** (the lead): INSTRUMENTS-PORT §5.3's DA1 row "per-lord booleans vs a hand-worked BPHS example per
   reference" becomes "per-lord booleans vs the published claims of four printed charts (Raman Charts 10, 11, 20;
   Santhanam's note to BPHS 36.5–6), marked per entry, and derived vectors with their working, both references (IR-DA
   §8.1–§8.2)"; the DA2 row "recompute the tree at ±U and compare every boundary shift within 1 s" becomes "recompute
   the tree at ±U and on both sides of every edge in the window, and compare each counterpart's start with the shift
   within 1 s (IR-DA §3.7)".
4. **T1-02 text, a ruling for S18** (the lead): draw one caution band per piece, `[jdUt + lo, jdUt + hi]` for each
   `[lo, hi]` of `pieces` (§3.4), never the hull `[jdUt + shiftMinusDays, jdUt + shiftPlusDays]` when there are
   several: the hull covers years in which the period cannot start (DA2-D-03: 15 years over two pieces of 11 and 3
   days; DA2-D-04: the Cancer MD at the birth or 61 years later; DA2-D-13: the Lagna seed, pieces across the whole
   cycle). A piece away from the boundary is the same period after its counterpart's jump, so its band needs its own
   words (for example `or from <date> if born after <time>`). A single piece is asymmetric in general; the `±N d`
   figure needs a ruling for that case too (for example `−a d / +b d`). Indirect reasons are listed on hover "when
   sourced": until then there are none (§10 Q5).
5. **A node co-lordship setting** (IC / the lead), if T1-02's "node co-lordship only under its variant" is wanted: a
   new `CalcSettings` leaf, its own spec text and vectors; `coLordVariant` would then echo it. Not in this wave.
6. **S18** (informative, no file change now): DA1, DA2 and DA3 refuse an unknown time and DA2 refuses a polar Lagna
   seed or Chara; zero-length periods come back from DA3 flagged `zeroLength` (the UI hides them, DS §5.4); one DA3
   call replaces the per-AD `expandDasha` calls of the PD row.
7. **The `pieces` field** (`src/shared/types/instruments.ts` and IC.md §4; IC / INT): the boundary row of
   `DashaBoundaryEnvelope` gains `pieces: [number, number][]` (§3.4: ascending, disjoint, `pieces[0][0] =
   shiftMinusDays`, the last max `shiftPlusDays`), so that S18 can draw item 4's bands. Applied by INT: each row of
   `dashaEnvelopeFrom`, and so of `dashaBoundaryEnvelope`, carries its pieces, and the dump writes them (§7.2).
8. **The rail for an excepted 8th lord and for the disputed lordships** (T1-02 text, S18; ruled by the lead, rulings C5,
   C31, C32 and C54 of `docs/plan/SCOPE.md`). `rulesDusthanaFromX` stays the lordship (§10 Q3), and T1-02's rail is
   drawn for every such lord, with a mark that names the exception or the dispute: for the Sun or the Moon as the 8th
   lord from X and for an 8th lord that also rules the 1st, 5th or 9th from X (BPHS 34.2–7's exceptions), and for the
   disputed lordships: a 6th lord that also rules the 1st, 5th or 9th from X and the 12th lord, outside X, whose reason
   cites lordship alone, and a 6th or 12th lord in X that also rules the 1st, 5th or 9th from X, whose reason cites PD
   15.1 (X's own lord) or BPHS 34.2–7 (the lord of X's 5th or 9th) against PD 15.5 (§5 step 3, §10 Q3). The engine
   supplies the mark as the `dusthana` reason's `qualifier` (`'excepted'`, `'disputed'` or `null`, §5); IC §4 spells it.
   Applied by IR-DA under C5: the engine, the `reasons` line of IC.md §4 and of `src/shared/types/instruments.ts`.
   Applied by S18 under C5 and C31 (read 2026-12-13: `docs/spec/redesign/IN-river.md` §3, the qualified rail;
   `src/renderer/src/instruments/river/model.ts` `linkOf`, whose `Link` carries the entry's `occupies` beside `qual`,
   and `qualWords`, `qualReading` and `qualKeyTitle`; `test/ui/instruments/river.test.ts`; the river e2e's
   developer-string check passes at X = 10, run `port/c/runs/S18-fix-r3a` in the session scratchpad): the rail of a lord
   whose `dusthana` reason has a non-null `qualifier` takes the instrument's qualified stroke and a ring, its title,
   spoken list and Copy as text say §5's words, and its titles add §5's sentence; the renderer reads `qualifier` and the
   entry's `occupies` and never parses `source`. §5's words and sentences changed after S18 set them: the step-3
   sentence in the fixes after the green-up reviews 1 and 2, the k = 6 sentence in the second, and the step-3 words and
   sentence, now chosen by the entry's `rules` too, under C54 (the green-up's wave 3). S18 has applied them, item (b).
   - (a) **Ruled by the lead (C31 and C32 of `docs/plan/SCOPE.md`).** `'disputed'` also marks §5's step 3, a 6th or 12th
     lord in the bhāva that also rules the 1st, 5th or 9th from it (PD 15.1 against PD 15.5): the bhāva's own lord
     (Venus in Ta, Mars in Sc, Saturn in Aq) since the fix after IR3 review 1, and the lord of its 5th or 9th (Ar, Ge,
     Cn, Vi, Li, Sg, Cp) since the fix after IR3 review 2, among them Jupiter at x = 10 of the reference chart. That is
     not lordship alone, so C5's words "disputed (lordship alone, IR-DA §10 Q3)" misnamed it, and their developer id
     failed the e2e's developer-string check at the reference chart's default X = 10 ("§ in … Ju occupies 10 and also
     rul…", 32 titles; run 2026-12-12 under `port/c/runs/irda-ir3r2-river` in the session scratchpad). C31 rules the
     words by the entry's `occupies`, book citations only: `disputed (PD 15.1 against PD 15.5)` with it, `disputed
     (lordship alone)` without it, and a title that spells out the two readings in words; §5 states them and the title's
     three sentences. C32 keeps the widening of step 3 to the lord of the 5th or 9th in the bhāva. No contract change:
     `occupies` is already a field of the entry. C54 amends C31's words for step 3 (item (e)).
   - (b) **S18, applied** (`docs/spec/redesign/IN-river.md` §3, `river/model.ts` `linkOf`, `qualWords`, `railSay`,
     `qualReading` and `qualKeyTitle`, `test/ui/instruments/river.test.ts` and `test/e2e/steps/instruments/river.mjs`;
     read 2026-12-14 at 13:50: IN-river §3, written at 12:50, quotes C54's three words, the four sentences and the
     vectors below; in `model.ts`, written at 12:49, `linkOf`'s `Link` carries `rules`, `qualWords` reads `occupies` and
     `rules`, `qualKeyTitle` names the three words, and `qualReading`'s four strings equal §5's sentences with
     typographic apostrophes; `river.test.ts`, written at 12:50, asserts the three words and the four sentences on the
     vectors below in its test "C54 (engine-derived, IR-DA §5 and §12 item 8(b))…", which passes; `river.mjs`, written
     at 12:50, sets `ju` to `disputed (BPHS 34.2–7 against PD 15.5)` and `both` to the second sentence's ending, and the
     river e2e passes its check "C54 at X = 10: Jupiter's rings and tree cells read …" in the session scratchpad's runs
     `port/c/runs/S18-w3-r2`, `S18-w3-r4`, `S18-w3-b3fix-r1` and `S18-w3-b3fix-r2`). (1) The words (C54): `qualWords`
     reads the entry's `rules` beside `occupies` (the `Link` carries it, or `linkOf`'s `why`, which is `'rules'` exactly
     when `rules` holds): `disputed (PD 15.1 against PD 15.5)` with `occupies` and `rules`, `disputed (BPHS 34.2–7
     against PD 15.5)` with `occupies` and without `rules`, `disputed (lordship alone)` without `occupies`; `railSay`,
     the spoken list and Copy as text follow, and the legend's `disputed` key names all three in its title. (2) The
     sentences: `qualReading` returns §5's four sentences by `occupies`, `rules` and the rail's k, with typographic
     apostrophes; IN-river §3 quotes them, and its definition of `disputed` names Jupiter at the reference chart's X =
     10 under BPHS 34.2–7 against PD 15.5. (3) The checks: river.test.ts asserts the words and each whole sentence on
     the vectors below (the k = 6 sentence with its Devanagari numerals too), and the river e2e at X = 10 reads
     `disputed (BPHS 34.2–7 against PD 15.5)` and the second sentence's ending. The vectors (engine-derived, §5 and
     §8.2): the reference chart, `'lagna'`, x = 10 Jupiter `occupies 10 and also rules the 12th from 10, disputed (BPHS
     34.2–7 against PD 15.5)` with the second sentence (`… This graha is in the bhāva and, counted from it, rules both
     its 5th or 9th and its 6th or 12th.`); x = 7 Jupiter `has no link to 7 and also rules the 12th from 7, disputed
     (lordship alone)` with the k = 12 sentence; x = 5 Mars `rules 5 and also rules the 6th from 5, disputed (lordship
     alone)` and x = 1 Jupiter `has no link to 1 and also rules the 6th from 1, disputed (lordship alone)` with the k =
     6 sentence (`… and this graha is both, counted from the bhāva; …`); the polar state, `'lagna'` x = 11 Venus `rules
     11 and also rules the 6th from 11, disputed (PD 15.1 against PD 15.5)` with the first sentence (`… This graha is
     the bhāva's own lord, in it, and rules the 6th or 12th counted from it.`), and `'moon'` x = 3 the same with 3. No
     engine field changes for S18: `rules` and `occupies` are fields of the entry. What S18 applied under C5 and C31:
     IN-river's definition of `disputed` gains step 3; the `Link` carries the entry's `occupies` beside `qual`; the
     words after the rail's sentence carry no `IR-DA` and no `§`; the rail's title, the ring's and the tree cell's and
     inspector row's titles add §5's sentence; the legend's `disputed` key has the words in its title; the e2e's
     developer-string check passes at X = 10.
   - (c) **The lead, applied** (`docs/plan/INSTRUMENTS-PORT.md` §5.4, the `reasons` line of `BhavaLinkLord`, read
     2026-12-13): replace the single-object type with IC §4's union, `({ kind: 'rules' | 'occupies' | 'nodeWithLord' |
     'aspects' | 'conjunctLx' | 'aspectsLx'; text: string; source: string } | { kind: 'dusthana'; text: string; source:
     string; qualifier: 'excepted' | 'disputed' | null })[]`, so that the two contract texts agree (IC §4 is "Exact
     contracts (INSTRUMENTS-PORT §5.4)").
   - (d) **IC / INT, applied** (`docs/spec/redesign/IC.md` §18 item 17, the list of contract edits after the IR
     landings; read 2026-12-14): the list names "the `reasons` union of `BhavaLinkLord` with the `dusthana` reason's
     `qualifier` (ruling C5; IR-DA §12 item 8, applied by IR-DA)". No computed value changes.
   - (e) **Ruled by the lead (C54): option (2).** The words follow the book that names the graha in its own words, by
     the entry's `rules` and `occupies`. Applied by IR-DA in the green-up's wave 3: §5's string 7 in two forms by
     `rules`, §5's words and the title's four sentences, §0 and §10 Q3 (the lord of the 5th or 9th stands against PD
     15.5 by BPHS 34.2–7's "The Lord of a Kon will give auspicious results", applied from X [IMPL]; PD 15.1's "planets
     owning benefic Bhavas" is no longer read as the koṇa's owner), `src/engine/bhavaLinks.ts` and its tests
     (`test/engine/bhavaLinks.test.ts`, `test/engine/bhavaLinks.dump.test.ts`). The qualifier, `dusthana_source` and the
     dump are unchanged. Applied by S18 (b), by the oracle twin (g) and by the lead (f, h).
   - (f) **The lead, applied** (`docs/plan/INSTRUMENTS.md` T1-02 Link body, `docs/plan/INSTRUMENTS-PORT.md` S18's
     unit-test line; read 2026-12-15 at 15:11, both files last written 2026-12-15 at 12:07). Before, T1-02 gave C5's
     words `disputed (lordship alone, IR-DA §10 Q3)`, called them open and put every step-3 lord under PD 15.1 against
     PD 15.5, and INSTRUMENTS-PORT said the words waited on the lead, though C31, C46 and C54 replace C5's words. Now
     T1-02 (INSTRUMENTS.md:788–790) reads "or for a dispute, by the entry's `occupies` and `rules` (rulings C31 and
     C54), `disputed (PD 15.1 against PD 15.5)` for X's own lord in X, `disputed (BPHS 34.2–7 against PD 15.5)` for the
     lord of X's 5th or 9th in X, and `disputed (lordship alone)` for a lord outside X; the title spells out the
     readings in words (IR-DA §5).", and S18's unit-test line (INSTRUMENTS-PORT.md:1803) reads "(rulings C5, C31 and
     C54, INSTRUMENTS T1-02 Link body; the words by `occupies` and `rules`, IR-DA §5)". Neither file gives C5's words
     any more.
   - (g) **IR-DA-oracle, applied** (`oracle/py/bhava_links.py`, `oracle/tests/test_bhava_links.py`; C54, §5, §7.1; read
     2026-12-14 at 13:50: `bhava_links.py`, written at 12:12, keys `DUSTHANA_SOURCE[7]` by `rules` and `reasons()` takes
     the source from `source_text(entry[7], entry[0])`; the test, written at 12:15, parses the cell's two forms and
     makes the checks below; `pytest oracle/tests/test_bhava_links.py`: 15 passed; the 100-case cross-check (seed 4242)
     at 13:52: 0 mismatches on the 30,400 leaves of `bhava-links-ext` and the 121,609 of `dasha-window-ext`, run
     `check-66450` in the session scratchpad. Before, from C54's delta to 12:12, the module failed at collection, since
     its module-level `REASONS = _reason_table()` fullmatched the `dusthana` cell against seven strings ending at string
     7's closing backtick, so none of its checks ran): string 7 has two forms. `DUSTHANA_SOURCE[7]` holds, with `rules`,
     `PD 15.1 against PD 15.5: the bhāva's own lord in the bhāva (IR-DA §10 Q3)` and, without it, `BPHS 34.2–7 against
     PD 15.5: a lord of the 5th or 9th from the bhāva in the bhāva (IR-DA §10 Q3)`, each followed by `; counted from the
     bhāva PD 15.4, 15.7, 15.20`; `reasons()` picks the form by the entry's first element (`rules`), and
     `dusthana_source` stays 7 for both. The test reads §5's cell, whose string 7 is now ``7. `…` with `rules`, `…`
     without it``, checks DA1-D-01's x = 10 Jupiter against the form without `rules` and DA1-D-03's x = 11 Venus against
     the form with it (the example paragraph keeps its 18 backticked items in their order), and checks on the 50 charts
     that string 7's form follows `rules` (PD 15.1 exactly for the bhāva's own lord, Venus in Ta, Mars in Sc, Saturn in
     Aq). The comments that cited PD 15.1 against PD 15.5 for every step-3 lord follow C54. No dumped value changes.
   - (h) **The lead, applied** (`docs/plan/SCOPE.md`, C32's ground; read 2026-12-15 at 15:11, the file last written
     2026-12-15 at 14:50). Before, C32 said "PD 15.1, quoted whole in IR-DA §5 and marked verified, names that lord in
     that place", which holds for the lord of the 5th or 9th only under the reading C54 set aside (§0: PD 15.1's
     "planets owning benefic Bhavas" is not read as the koṇa's owner; §10 Q3), and the quote stands in §0, not §5. Now
     C32 (SCOPE.md:417–420) reads "BPHS 34.2–7's 'The Lord of a Kon will give auspicious results', applied from the
     bhāva (IR-DA §0, [IMPL]), names that lord's lordship as auspicious, against PD 15.5 (C54); PD 15.1, quoted whole
     in IR-DA §0 and marked verified, names the bhāva's own lord." C5's own text (SCOPE.md:315) keeps its first words
     as the record of that ruling; C46 states that C31 replaces them. No value changes.
9. **DA2's 120-year budget and the bench** (IC.md §14, INSTRUMENTS-PORT §5.4; IC / the lead): name the budget of
   `dashaBoundaryEnvelope` over 120 years (S18's caution bands at the 120-year zoom) and add a bench line for it, for
   example New York, `calendarYear`, Viṃśottarī, depth 3, U 21600 s (§11); re-run `npm run bench:host` on a quiet
   machine for lines 16–19 and record the log in §11. If the budget is 150 ms, §3.5's zone scan needs a coarser step
   and a stronger premise (a rule change of this file, spec first).
