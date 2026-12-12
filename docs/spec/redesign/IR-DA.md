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
| BPHS-G | *Brihat Parasara Hora Sastra*, English e-text (G.C. Sharma rendering; attribution as in strength §0), archive.org `ParasharaHoraSastra`, djvu text (`BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt`) | ch. 6 vv. 13–14 (the Daśāṃśa); ch. 7 vv. 1–8 (the use of the sixteen vargas); the chapter list ch. 30–43 and ch. 34 v. 16 (Rāhu and Ketu) |
| PD | Mantreśvara, *Phaladīpikā*, tr. V. Subrahmanya Sastri (2nd ed., 1950), wisdomlib `phaladeepika-by-mantreswara-text-and-translation`, doc1621587 (ch. 15, OCR not proofread) | ch. 15 ślokas 4, 5, 7, 20 |
| JM | `docs/spec/jaimini-misc.md` §1 (the single Parāśarī sign lords, [VERIFIED BPHS 4.6–4.24]; co-lords), §4.1 (whole-sign graha dṛṣṭi, [VERIFIED BPHS 26.2–5]; `drishti.nodes`) | |
| DS | `docs/spec/dashas.md` §0.3–§0.5 (settings, levels, the period record), §1.1 (subdivision), §1.2 (year lengths, incl. §1.2.1 `trueSolarSidereal` and §1.2.2 `calendarYear`), §1.3 (balance), §1.4 (first period), §1.5 (stop), §1.8 (seed sensitivity), §2–§5 (the four systems), §2.4 (`expandDasha`), §2.5 (`dashaAt`), §6 (vectors V-12, V-13, V-14, V-17, C-01, C-03, E14-SENS-01) | |
| AC | `docs/spec/astro-core.md` §1.4.2 (U), §1.4.3 (the 1-ms grid and the edge definition), §1.4.4 (monotonic motion; the polar rule), §5.1 (SE's Lagna beyond the polar circles), §5.2 (whole-sign houses) | |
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
  12th from the bhāva but makes the harm depend on such a lord **occupying** the bhāva. T1-02's negation rail draws
  "the lord rules the 6th, 8th or 12th from X" for lordship alone: that is T1-02's design rule ([IMPL], §10 Q3), not
  PD 15.5's, and the reason cites 15.5 only when the graha also occupies X (§5).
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
| `sav` | `chart.ashtakavarga.sav[Xs]` (the chart's own settings) |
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
strings.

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
  `shift_b(+U_ms) < 0` there; Chara boundaries move with the birth.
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
  steps (DA2-D-05: one piece). At a member of J_b the counterpart jumps by Yoginī's 15 years (and C more when s_b
  changes there), by C years (a change of s_b: the trial tree's first MD passes P_b's MD, or falls back to its lord a
  cycle earlier), or by a Chara step (at least 1/144 year at depth ≤ 3, the least step of the subdivided integer
  years); pieces that stay apart after merging are separated by spans in which the period cannot start.
- `pieces` is not in IC's contract yet (§12 item 7); `dashaEnvelopeFrom` returns it beside the envelope, and the dump
  writes it (§7.2).

### 3.5 The reference algorithm (exact)

Any algorithm that returns §3.4's values conforms. This one is exact:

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
  about 1.32; the Lagna seed, at least 174°/day outside the polar rule, is ≥ 13). `ydEff ≥ 300` days (the least
  `custom` year; `savana` 360; `trueSolarSidereal` at least 360 / 1.019 = 353; `calendarYear` 365 or 366), and `a`
  (the slope of the year origin) is 1, or at most 1.07 for `trueSolarSidereal` (the ratio of two Sun speeds). So the
  slope is below −250.
- Chara: inside a run the signs are fixed, so `y_b(k) = y_b` and the shift is `k / 86400000` (linear), `k / 86400000`
  plus a constant between calendar edges (`calendarYear`), or the Sun-speed ratio times k (`trueSolarSidereal`, about
  0.93..1.07): strictly increasing.

**Finding the edges on the 1-ms grid.**
- The Moon and, outside the polar rule, the Lagna move forward monotonically (AC §1.4.4). For each nakṣatra (or sign)
  boundary β crossed between −U_ms and U_ms (counted from the index at the two ends), the edge is the least k with the
  longitude past β, by bisection on integers.
- The other grahas and the nodes (Chara): split [−U_ms, U_ms] at the stations, the instants where the SE speed changes
  sign, found between samples a step apart and the ends, bisected to the ms; on each monotonic piece bisect each sign
  crossing as above. A graha stationary on a cusp may cross it twice (a retrograde re-entry), and then gives two
  edges. The step is 1 hour for the seven grahas (their stations are days apart) and for the mean node (its speed
  never changes sign). Under `core.nodes.type = 'true'` the true node's speed changes sign in pairs that can lie
  minutes apart (SWE at a 1-minute step, 2000–2019: 1120 stations, 31 pairs under an hour apart, 24 under 10 minutes,
  23 of them at the scan's own 1-minute resolution; every century 1800–2200 has pairs 1 minute apart), so the nodes'
  step is 10 minutes (`CHUNK_MS`). A closer pair is not split, and no finite step splits them all: this is the
  algorithm's stated limit. Between the two stations of each of those 31 pairs the node moves at most 0.00017°
  (0.6″), so a cusp or a degree comparison crossed twice there, and missed, needs the node within 0.00017° of it.
- The `knrao` degree comparisons: `degInSign(A) − degInSign(B)` (A, B = Ma, Ke and Sa, Ra) is the longitude
  difference plus a constant while both signs are fixed, so it is monotonic only where the two speeds do not cross:
  split [−U_ms, U_ms] also where `speed(A) − speed(B)` changes sign (Ketu's speed is Rāhu's; sampled and bisected as
  the stations, the step 10 minutes when B is a true node, else 1 hour). Saturn's speed crosses the mean node's
  −0.053°/day near each of its stations. On each piece the difference crosses 0 at most once, apart from the 30° steps
  at a sign change of A or B, which are themselves edges; bisection on the classification then finds every flip. With
  the true node the speed difference can change sign twice within minutes, as its own speed does, and the limit above
  is the same: a pair of such changes closer than 10 minutes is not split.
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
| A nakṣatra edge within ±U | Θ continuous for Viṃśottarī and Aṣṭottarī; Yoginī's jump at Revatī/Aśvinī moves every boundary by about 15 years on one side: two pieces (DA2-D-03) |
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
// IC §4, unchanged
interface BhavaLinks { reference: 'lagna' | 'moon'; houses: BhavaLinkX[]; coLordVariant: string; source: string }
```

`coLordVariant`: `parashariSingle`.

`source` (UTF-8; `ā` U+0101, `ṛ` U+1E5B, `ṣ` U+1E63, `ṭ` U+1E6D, `–` U+2013, no other non-ASCII character):
- `reference = 'lagna'`: `lords BPHS 4.6–4.24; dṛṣṭi BPHS 26.2–5; nodes BPHS 34.16; 6/8/12 counted from the bhāva PD 15.4, 15.7, 15.20, with the graha in it PD 15.5; matter varga BPHS 7.1–8`
- `reference = 'moon'`: `BPHS 74.5–9 (from the Candra lagna); lords BPHS 4.6–4.24; dṛṣṭi BPHS 26.2–5; nodes BPHS 34.16; 6/8/12 counted from the bhāva PD 15.4, 15.7, 15.20, with the graha in it PD 15.5; matter varga BPHS 7.1–8`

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
| `dusthana` | `{G} rules the {k} from house {x}` | `lordship alone (IR-DA §10 Q3); counted from the bhāva PD 15.4, 15.7, 15.20`; when `occupies` also holds, `PD 15.5: with the graha in the bhāva; counted from the bhāva PD 15.4, 15.7, 15.20` |

Example (DA1-D-01, x = 10, Jupiter): `Jupiter occupies house 10 from the Lagna`, `Jupiter aspects Mars, lord of house
10 from the Lagna`, `Jupiter rules the 12th from house 10` (source `PD 15.5: with the graha in the bhāva; counted from
the bhāva PD 15.4, 15.7, 15.20`: the 12th lord from the 10th sits in the 10th, PD 15.5's second clause). Mars's
`Mars rules the 8th from house 10` has the first source: Mars is in Leo, not in the 10th.

PD 15.5 says "or is occupied by the lord of any of these three": the harm it states needs the lord of the 6th, 8th or
12th from the bhāva **in** the bhāva. The reason cites it only then; lordship alone is the rail's own design (§10 Q3).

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
    egress) or, for Chara, the ten signs and the two degree comparisons; it never builds a whole trial chart.
- `src/engine/dumpExt/{bhavaLinks,dashaWindow}.ts` (IC §13) call the same pure functions on the dump case's chart.
- Nothing in the renderer: T1-02 receives these records through IPC (D24).

---

## 7. Cross-check sections (the ARCHITECTURE text)

### 7.1 `bhava-links-ext`

Optional top-level key `"bhava-links-ext"` of each case object in the canonical dump (IC §13; the case's input, ΔT
fixing and settings). TypeScript: `src/engine/dumpExt/bhavaLinks.ts` `bhavaLinksExtDump`. Python:
`oracle/py/bhava_links.py` `bhava_links_ext(case)`, from the oracle's own positions and Lagna (`astro.positions`),
varga signs (`vargas.varga_sign`) and SAV (`strength.ashtakavarga`); it reads nothing from the TypeScript side.

```
"bhava-links-ext": { "lagna": Record, "moon": Record }
Record = {
  "reference": "lagna" | "moon", "co_lord_variant": "parashariSingle", "source": str,
  "houses": [ 12 × {
    "x", "sign", "lord", "lord_sign", "lord_house", "house_from_lagna", "occupants", "full_drishti", "partial_drishti",
    "sav",
    "matter_varga": null | { "varga", "ref_sign", "x_sign", "lord", "lord_sign", "house", "source" },
    "lords": { "<g>": [ rules, occupies, node_with_lord, aspects, conjunct_lx, aspects_lx, dusthana ] }
  } ]
}
```
- Keys in exactly this order; `lords` keys in CANON order, only the grahas with an entry (§2.3); the seven flags are
  booleans and `dusthana` is 6, 8, 12 or `null`. Every value is an integer, a boolean, a string or `null`, compared
  exactly. The reason texts are not dumped; §9 checks them against §5.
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
  `jaimini.drishti.nodes` `none` and `jupiterLike`, `core.ayanamsa.mode` `RAMAN`) and `oracle/variants/dashaWindow.json`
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
  `partialDrishti` [Me, Ju] (Ar to Ge the 3rd, ¼; Sc to Ge the 8th, ¾). `lords`: Ma {occupies, d 6}; Me {rules};
  Ve {occupies, d 12}; Sa {aspects, d 8}. Mars in Gemini is the other half of the stated exchange.

**DA1-P-R10** (published; Raman Chart 10; E10b-P-R10, its own ayanāṃśa; claims as quoted in OV §8.1: "In the above
chart Chandra Mangala Yoga has taken place in Scorpio the 9th from Lagna."; "Mars is in his own house and the Moon is
in debilitation"). Lagna Pi; Su Le, Mo Sc, Ma Sc, Me Vi, Ju Cp, Ve Vi, Sa Le, Ra Ta, Ke Sc. `'lagna'`:
- x = 9: `sign` Sc; `lord` Ma, `lordSign` Sc **[P]**, `lordHouse` 9 **[P]**; `occupants` [Ma, Mo, Ke];
  `fullDrishti` [Ra]; `partialDrishti` [Su, Me, Ve, Sa]. `lords`: Mo {occupies **[P]**, conjunctLx **[P]**}; Ma
  {rules **[P]**, occupies **[P]**, d 6}; Me {d 8}; Ve {d 12}; Ra {aspects, aspectsLx}; Ke {occupies, nodeWithLord}
  (text: BPHS 34.16 applied).
- x = 2: `sign` Ar; `lord` Ma (Sc, `lordHouse` 9); `occupants` []; `fullDrishti` []; `partialDrishti` [Su, Me, Ju, Ve,
  Sa]. `lords`: Mo {conjunctLx}; Ma {rules, d 8}; Me {d 6}; Ju {d 12}; Ra {aspectsLx}; Ke {nodeWithLord}. Ketu links
  to the 2nd only through BPHS 34.16 (Ketu with Mars, lord of Aries): the vector for `nodeWithLord` without
  `occupies`.

**DA1-P-R11** (published; Raman Chart 11; E10b-P-R11; claim as quoted in OV §8.1: "Jupiter is exalted in the 7th and
Mercury is in the 8th from the Moon"). Lagna Li; Su Vi, Mo Cp, Ma Sc, Me Le, Ju Cn, Ve Vi, Sa Sg, Ra Ge, Ke Sg.
`'moon'` (R = Cp):
- x = 7: `sign` Cn; `lord` Mo (Cp, `lordHouse` 1); `houseFromLagna` 10; `occupants` [Ju] **[P]**; `fullDrishti` [Mo];
  `partialDrishti` [Ma, Sa]. `lords`: Mo {rules, aspects}; Me {d 12}; Ju {occupies **[P]**, aspectsLx, d 6}; Sa {d 8}.
  `matterVarga` D9 {refSign Ar, xSign Li, lord Ve, lordSign Ta, house 2} (derived).
- x = 8: `sign` Le; `lord` Su (Vi, `lordHouse` 9); `houseFromLagna` 11; `occupants` [Me] **[P]**; `fullDrishti` [];
  `partialDrishti` [Mo, Ma, Sa]. `lords`: Su {rules}; Mo {d 12}; Me {occupies **[P]**}; Ju {d 8}; Ve {conjunctLx};
  Sa {aspectsLx (Sg to Vi, the 10th), d 6}.

### 8.2 DA1, the instrument states (derived; SWE positions; `test/fixtures/instrument-states.json`)

**DA1-D-01** (the fixture's `reference`: Chennai 13.0878 N 80.2785 E, 1987-08-23 04:52 IST, jdUt 2447030.473605839).
Lagna Cn 109.40°; Su Le 125.64°, Mo Cn 108.88°, Ma Le 126.40°, Me Le 128.42°, Ju Ar 6.03°, Ve Le 125.56°, Sa Sc
230.85°, Ra Pi 340.42°, Ke Vi 160.42° (truncated, as OV §8.2). D9: Lagna Sg (floor(109.40 × 9 / 30) = 32, 32 mod 12 =
8), Moon Sg; D10: Lagna Vi (Cn is even: from its 9th, Pi, plus floor(19.40 / 3) = 6), Moon Vi. `'lagna'`:
- x = 10: Ar; `lord` Ma (Le, `lordHouse` 2); `occupants` [Ju]; `fullDrishti` []; `partialDrishti` [Su, Mo, Ma, Me,
  Ve]. `lords`: Su {conjunctLx}; Ma {rules, d 8}; Me {conjunctLx, d 6}; Ju {occupies, aspectsLx (Ar to Le, the 5th),
  d 12}; Ve {conjunctLx}; Sa {aspectsLx (Sc to Le, the 10th)}. `matterVarga` D10 {refSign Vi, xSign Ge, lord Me,
  lordSign Li (Le is odd: from itself, plus floor(8.42 / 3) = 2), house 2}. T1-02's own example reads off this row:
  the 10th lord Mars in the 2nd, Jupiter in the 10th, Venus and Mercury with its lord.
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
   `partialDrishti` equal a filter of `dignity.grahaAspects` on 50 seeded charts; the reason texts and sources of
   DA1-D-01 x = 10 equal §5's strings byte for byte (both `dusthana` sources); on the 50 charts the `dusthana` source
   cites PD 15.5 exactly when `occupies` also holds, and both cases occur; `rulesDusthanaFromX` is single-valued for
   all 12 × 12 (sign, x) pairs and equals the lord table's count on every row of the 50 charts; under `drishti.nodes`
   `seventhOnly` and `jupiterLike` each node has an `aspects` reason on exactly the bhāvas at its offsets (the 7th; the
   5th, 7th and 9th), with the setting as the source; `lords` holds no graha without a link; both references on the
   polar state; INVALID_INPUT on unknown time.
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
     the 10-minute step and neither at an hourly one; on a Chara `knrao` chart born when Saturn's speed equals the
     mean node's (1997-09-04 04:30:47 IST, Chennai; SWE: JD 2450695.4588737497), with U = 6 h, every edge is a change
     of a 1-minute scan of the classification and every changed minute holds exactly one edge. No chart has a
     comparison flipping twice within 6 h of such a crossing: SWE finds none for Saturn and the true node in
     1800–2200 (6899 crossings on an hourly scan; each whose two degrees lie within 0.05° checked on a 1-minute grid
     over ±6 h) or Mars and the true node
     in 1950–2050 (166), so the split is shown on the synthetic speed.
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
| Q3 | 6/8/12 counted from X or from the Lagna? Does lordship alone link? | [VERIFIED PD 15.4, 15.5, 15.7, 15.20]; OV §10 Q1 (DISPUTED for a lord's placement); T1-02 (the rail) | [VERIFIED PD 15.4, 15.7, 15.20] for the count; [IMPL] for lordship alone | `rulesDusthanaFromX` names the graha that rules the 6th, 8th or 12th from X, counted from the bhāva as 15.4, 15.7 and 15.20 count, wherever the graha sits: T1-02's rail, a design rule of the instrument. PD 15.5's second clause names the same lords but states harm only when such a lord **occupies** the bhāva; the reason cites 15.5 exactly then (`occupies` and `rulesDusthanaFromX` both hold, §5) and never for lordship alone. OV's other reading (from the Lagna) is about the lord's place, which is `lordHouse` here. |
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

- Measured 2026-12-11 through `npm run bench:host` (a build snapshot, `--no-control`; 11 cores under a load average of
  about 46 from other packages' tests): host p95 line 16 11.0 ms, line 17 10.8 ms, line 18 10.7 ms, line 19 11.2 ms
  (the engine 9.7 to 10.0 ms of each, the chart most of it): all four within budget.
- Each request computes one chart (line 5, ≤ 15 ms); the rest is table work (DA1), the edge search and arithmetic per
  boundary (DA2), and copying (DA3).
- DA2's cost, as coded (`src/engine/dasha/window.ts`):
  - `E_struct`: the seed's class (for Chara §3.5's tuple) at every point of a 10-minute grid over [−U, U]
    (`CHUNK_MS`; 2U / 600 s + 1 points: 2 at U = 300 s, 13 at 3600 s, 73 at 21600 s), then about 20 more
    evaluations per edge (bisection on integers inside one 600000-ms cell, log₂ 600000 ≈ 19.2). Chara also samples
    each graha's speed over [−U, U] (hourly; every 10 minutes for the true node) and, under `knrao`, the two speed
    differences, and bisects each sign change (about 22 evaluations).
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

  Under a load this high a median can exceed the first call. The review of fix round 1 measured the New York 120-year requests at
  1152 to 1590 ms (U = 21600 s) and the Chara MD at about 175 ms; before fix round 1, `calendarYear` rebuilt the
  `E_cal` candidates and a calendar model per boundary and trial instant: 155 to 1327 ms on the MD containing t₀, and
  0.8 s to 31 s on 120 years. The slowest row above, cold, is within S18's 1,100 ms for the caution bands.
- Not judged here, recorded on landing for S18 (INSTRUMENTS-PORT §6 S18, cold): the River's tints and rail from DA1
  ≤ 200 ms; the PD row through one DA3 call ≤ 350 ms; the DA2 caution bands ≤ 1,100 ms.

---

## 12. Requests (files IR-DA does not own)

1. **IC's contracts test, with IR-DA's landing** (`test/integration/instrument-contracts.test.ts`; IC / INT):
   `bhavaLinks`, `dashaBoundaryEnvelope` and `expandDashaWindow` answer from the engine once IR-DA lands, so their
   NOT_IMPLEMENTED cases fail at `:127` (the in-process host), `:139` (`CHANNEL_HANDLERS` throws
   `NotImplementedError`) and `:393` (host A). Those cases should iterate only the channels not yet landed; for these
   three assert `ok: true` with the engine function's value for `REQUESTS[n]`, through both hosts, and that
   `CHANNEL_HANDLERS[n]` returns that value. The browser-preview case (`:134`) is unchanged.
2. **Type comments** (`src/shared/types/instruments.ts`; INT; comments only): `coLordVariant` "always
   'parashariSingle' (IR-DA §2.1)"; `lords` "only the grahas with a link, CANON order; undefined = no link (IR-DA
   §2.3)"; `indirect` "[] until a sourced rule (IR-DA §10 Q5)"; `boundaries[].path` "0-based: the MD's index in
   `periods`, then child indices (IR-DA §3.2)"; `shiftMinusDays` / `shiftPlusDays` "the least and greatest shift over
   every integer ms of [−U, U]; ≤ 0 and ≥ 0; the hull of `pieces`, not itself a band when there are several (IR-DA
   §3.4)".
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
   shiftMinusDays`, the last max `shiftPlusDays`), so that S18 can draw item 4's bands. Until it lands,
   `dashaEnvelopeFrom` (the engine's own seam) returns the pieces index-aligned beside the envelope and the dump writes
   them (§7.2); `dashaBoundaryEnvelope` adds them to each row in the same change that adds the field.
