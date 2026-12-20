# IR-OV: the bhāveśa table and its lordship cycles (OV1 + OV2, `ChartResult.bhavesha`)

Status: spec delta of Wave 2A package IR-OV (phase 2A-1; `docs/plan/INSTRUMENTS-PORT.md` §3.1, §5.3, §5.4;
`docs/plan/INSTRUMENTS.md` T1-08 and §5 OV1, OV2; ruling R-N), written 2026-12-10 before any code. No unit spec under
`docs/spec/` owns the bhāveśa, so the rules live here. This file is the single source for the TypeScript engine
(`src/engine/bhavesha.ts`, `src/engine/dumpExt/bhavesha.ts`) and for the independent oracle (`oracle/py/bhavesha.py`).
Two programmers working only from this text must produce byte-identical `bhavesha-ext` dumps (§7). The contract
(types, the seam, the dump key) is IC's and is not changed here: `docs/spec/redesign/IC.md` §4 (`BhaveshaHouse`,
`BhaveshaResult`), §9 (the seam), §13 (the key). INT folds this file into `docs/ARCHITECTURE.md` ("Extension:
bhavesha-ext", §7 here) and the unit specs in 2B.

Changed 2026-12-11 (fix round 1): the §5 source strings cite PD 15.7 and 15.20 for the count from the bhāva and PD 15.5
for the 6th, 8th and 12th only; §8 marks provenance per house and quotes the authors' own words; the degrees §8 quotes
are truncated, as the app writes angles; OV-D-08 (a sign left and re-entered within the unknown birth day) is added;
§6, §9 and §11 now say what the tests and the seam do (each side's chart set, the window's last instant, the second
`varying` call and its measured cost); §10 Q7 records the search for a complete published lordship table.

Changed 2026-12-11 (fix round 2; no rule changes): §0 and §10 Q1 cite PD 15.4, the chapter's explicit count from each
bhāva; §3.4 says what the engine builds and what it emits; §6 names `chartYogaKeys`; §8.1 quotes Raman's own sentence
placing OV-P-R10's yoga and no longer names Chart 21's native as if Raman did; §8.2 gives OV-D-04's crossing on the IST
clock and on a UT1 clock, and OV-D-08's quoted Mercury degrees their instants; §9 states each side's draw of the random
instants, the allow-list of the degree check and OV-D-08's probes to the second; §11 records IC §14 lines 1 and 5
measured with the seam landed.

Changed 2026-12-11 (fix round 3): §0, §5 and §10 Q1 no longer cite PD 15.7 for the count from the bhāva: 15.7 lists the
planets that destroy a bhāva in their daśās, so the §5 source strings cite PD 15.4 and 15.20, and §0 and Q1 record
PD 15.3 (a lord in the 8th, the point not named) and say what 15.7 is about; §8.2 names the clock of every instant it
gives (OV-D-02, -03, -04), its sub-second readings are truncated as its degrees are (OV-D-04, OV-D-08), and the
fixture's positions for OV-D-02 and OV-D-05 are taken on the app's clock, as OV-D-01's and OV-D-07's already were (no
quoted degree changes); §4.2 cites §12 item 2; §9 numbers the properties P-1 to P-6, checks every sub-second reading
against the engine, and records the variant sweep and the true-node path (item 9); §12 items 1 and 6 are applied, and
item 7 is new.

Changed 2026-12-12 (fix round 4): §8.2 OV-D-08 gives Mercury's station to the second only and withdraws its
millisecond figure, because SWE's speed, and the engine's, changes sign 25 times within 11 ms there, so the millisecond
a bisection finds depends on its bracket; its motion sentence says that Mercury is retrograde at 00:00 UT and direct
after its station (it called Mercury retrograde for the whole window, which is not so at 24:00 UT); the fixture's
`quotedLongitudes` labels the station's instant `16:26:00 UT, the station`, and its `working` says the same as §8.2.
OV-D-04 drops its clause on UT §7.2's two rows, which printed the UT1 reading rounded until INT corrected them
(§12 item 7). §9 item 1 checks the chart's station to the second, and the fixture's quoted station instant against it,
and lists SWE's millisecond figures for the three crossings only. §12 items 3, 7 and the T1-08 half of item 4 are
marked applied, and item 8 (the comments of INSTRUMENTS-PORT §5.4's `BhaveshaResult`) is new.

Changed 2026-12-12 (fix round 5; no rule changes): §8.2 OV-D-08 says why the station is not fixed to the millisecond
in full: besides its noise (up to about 2.5e-8 °/d, the measured maximum; it said about 2e-8), SWE's speed, and the
engine's, runs about 9e-8 °/d below the derivative of the longitude, so the station (the speed's zero, which the
quoted instant is) falls about 40 ms after the longitude turns, in the same second; the fixture's `working` says the
same. Its ΔT sentence gives the app's ΔT at the working instant and its
range over the window (it gave one figure for the day). §9 item 1 adds the engine check of that offset and says that
SWE's millisecond figures are checked by the oracle's OV-D-08 test.

Changed 2026-12-12 (Port-C, ruling C4 of `docs/plan/SCOPE.md`; no rule changes): the lead rewords INSTRUMENTS-PORT
§5.3's OV row, which closes the plan half of §12 item 4. The row's acceptance is the per-house published entries of
§8.1 and `houses[].lord` equal to the derived lords on the 500-case cross-check. §10 Q7 and §12 item 4 record the
ruling. §9 item 8 says how the 500-case cross-check covers the lords, and adds a check to each twin's dump test: the
lords it dumps are the lords derived from the dumped signs. After review 1 (no rule changes), §9 item 8 also says where
the oracle test reads R when its dump prints `bodies` as `null` (the yogas, jaimini and `RAMAN` patches).

Labels, as in `docs/spec/yogas.md`:
- **[VERIFIED x]**: the cited text was read in this session at the place given.
- **[IMPL]**: an implementation choice where the sources are silent; §10 records the choice and its reason.
- **DISPUTED**: the sources read disagree; §10 records the **Decision**, its **Reason** and the **Other reading**, and
  what became of the other reading.
- Vector provenance (§8): **published** (a printed chart and the author's own statement about it), **text** (a verse
  or a rule clause applied to a constructed chart), **derived** (worked by hand in this file, the working shown).

---

## 0. Sources (citation keys)

| Key | Source | Exact location read (2026-12-10) |
|---|---|---|
| BPHS-G | *Brihat Parasara Hora Sastra*, English e-text (G.C. Sharma rendering; attribution as in strength §0), archive.org `ParasharaHoraSastra`, djvu text | contents (ch. 1–30, 74); ch. 13 vv. 1–2; ch. 18 v. 2; ch. 24 vv. 1, 6, 14, 21, 32, 45, 60, 78, 104, 118, 126, 131; ch. 74 vv. 4–9 |
| BPHS-S | R. Santhanam (tr.), *Brihat Parasara Hora Sastra*, vols. 1–2 (Ranjan), archive.org `BPHSEnglish`, djvu text | vol. 1 contents (ch. 11 "Judgement of Houses", ch. 24 "Effects of the Bhava Lords"); ch. 11 vv. 14–16 with notes; vol. 2 contents (ch. 74 "Effects of the Sudarshana Chakra"); 2026-12-11: vol. 1 ch. 36 vv. 5–6 notes (the Amala example, OV-P-SAN) |
| RAMAN-300 | B.V. Raman, *Three Hundred Important Combinations* (Motilal Banarsidass ed.), archive.org `300-important-combinations-b.v.-raman`, djvu text | 2026-12-11: the remarks on Charts 10, 11, 20, 21, 67 and 68 and the text of combination 121 (the claims of OV-P-R10 … OV-P-R68) |
| PD | Mantreśvara, *Phaladīpikā*, tr. V. Subrahmanya Sastri (2nd ed., 1950), wisdomlib `phaladeepika-by-mantreswara-text-and-translation`, doc1621587 (ch. 15, OCR not proofread) | ch. 15 ślokas 5, 7, 9, 20; 2026-12-11: ch. 15 ślokas 4–7 and the absence of a translator's note under them; ch. 6 v. 32 as read for `docs/spec/yogas.md` §3.16; 2026-12-11 (fix round 3): ch. 15 ślokas 1–10 in the same translation's text at siva.sh `phaladeepika/15/1-5` and `phaladeepika/15/6-10` (ślokas 3 and 7 read whole) |
| JM | `docs/spec/jaimini-misc.md` §1 (the single Parāśarī sign lords, [VERIFIED BPHS 4.6–4.24], PVR Table 6; co-lords) | |
| Y | `docs/spec/yogas.md` §1.1 (counting), §1.2 (lordship; nodes own no sign), §3.16 (parivartana), §4 (unknown time), §5.2 (instance keys) | |
| AC | `docs/spec/astro-core.md` §5.1 (Lagna; SE places the ascendant on the eastern horizon also beyond the polar circles), §5.2 (whole-sign houses), §5.4 (high latitudes) | |
| UT | `docs/spec/unknown-time.md` §3 (window), §7 (indeterminate keys), §10.6 (seam order) | |
| E10b | `test/fixtures/external/E10b.json`: the published charts of the yogas package, positions recomputed with pyswisseph from the printed birth data and checked against every placement the author states | vectors E10b-P-SAN, -R02, -R10, -R11, -R20, -R21, -R67, -R68, -PVR-AK, -PVR-RG; text clause E10b-T-RJ1 |
| SWE | pyswisseph 2.10.03 with `resources/ephe`, Lahiri, mean node, geocentric, run in the session scratchpad, independent of the TypeScript engine | the reference, second, polar and unknown-time states (§8.2) |

What the sources say, in short:
- **BPHS 24** (both editions: "Effects of the Bhava Lords") gives the lord of each bhāva in each of the twelve bhāvas,
  counted from the Lagna: [VERIFIED BPHS-G 24.1] "Should Lagn's Lord be in Lagn itself, the native will be endowed with
  physical happiness and prowess"; 24.14 "If Dhan's Lord is in Dhan Bhava …"; 24.60 "If Putr's Lord is in Vyaya
  Bhava …". This is OV1: for each bhāva, its lord and the bhāva the lord occupies.
- **Lords**: [VERIFIED JM §1, BPHS 4.6–4.24] one Parāśarī lord per sign; Rāhu and Ketu own no sign for this purpose
  (Y §1.2: co-lords are never used).
- **From the bhāva**: [VERIFIED PD 15.20] "that Bhava should be considered as the Lagna and the effects of the 12
  houses reckoned therefrom"; [VERIFIED PD 15.4], the verse before 15.5 and the chapter's most explicit statement that
  its 6th, 8th and 12th are counted from each bhāva: "Mal-fics posited in the 6 th, 8 th and 12 th places counted from
  the Lagna or other Bhava under consideration cause the destruction of the said Bhava" (OCR "Mal-fics", and a stray
  "myma" before "consideration" at the page break); [VERIFIED PD 15.3], a placement of a bhāva's own lord: "Of the
  Lagna and other Bhavas examined in succession, whichever Bhava has its lord occupying the 8 th place" (or a lord
  combust, debilitated or in an enemy's sign, "while no benefic planets aspect or are associated with it"), "the total
  destruction of such a Bhava"; it examines each bhāva in turn but does not name the point its 8th is counted from;
  [VERIFIED PD 15.5] "When a Bhava has its lord in the 6 th, the 8 th or the 12 th … it suffers annihilation" (the
  verse does not name the point it counts from either, and no translator's note stands under ślokas 4–7; §10 Q1,
  DISPUTED). [VERIFIED PD 15.7] is a daśā clause, not a rule about where a bhāva's lord stands: "In the case of any
  Bhava, the following planets cause the destruction of the Bhava during their Dasa periods", the first of them "the
  lord of the 8 th house reckoned from the Bhava". It counts from the bhāva, but of a lord's daśā, so the §5 source
  strings do not cite it.
- **From the Moon**: [VERIFIED BPHS-G 74.5–9] the Sudarśana cakra places "the 12 Bhavas from the Rasi of" Candra in a
  circle of their own, and "Lagn, Candr and Surya represent the first Bhava", the bhāvas from each carrying the same
  significations. Ruling R-N (INSTRUMENTS-PORT §9.2) makes the Candra lagna the web's reference under an unknown birth
  time when every sign holds over the day.
- **Exchange**: [VERIFIED PD 6.32] (Y §3.16): parivartana, the two lords each in the other's sign.

---

## 1. Conventions (normative)

- Graha ids and the canonical order `CANON = Su Mo Ma Me Ju Ve Sa Ra Ke` (`PLANET_IDS`). `SEVEN = Su Mo Ma Me Ju Ve Sa`.
- Signs are `SignIndex` 0..11, Aries = 0 (IC §2). `sign(P)` is the chart's own `bodies[P].sign` (= `floor(lon / 30)`,
  half-open `[30k, 30k + 30)`, AC; a longitude of exactly 30k is in sign k). This spec never recomputes a sign from a
  longitude: OV1 reads the chart's fields, so it agrees with every other surface by construction.
- `LORD[s]` (JM §1, Y §1.2): Ar Ma, Ta Ve, Ge Me, Cn Mo, Le Su, Vi Me, Li Ve, Sc Ma, Sg Ju, Cp Sa, Aq Sa, Pi Ju. Every
  lord is in SEVEN. Rāhu and Ketu own no sign; the co-lords of Scorpio and Aquarius (JM §1) are not used (§10 Q2).
- Inclusive count (Y §1.1): `count(s, r) = ((s − r) mod 12) + 1`, with `mod` giving 0..11, so a sign counted from
  itself is 1. TypeScript calls GO6's `houseFrom(sign, refSign)` (`src/shared/astro/houseFrom.ts`, IR-SKY), which is
  this function, and adds no copy of its own (INSTRUMENTS-PORT §1.3); if GO6 has not landed when IR-OV codes, IR-OV
  files a request instead of copying the count. The oracle uses its own count.
- Houses are whole signs (AC §5.2): house h counted from a reference sign R is sign `(R + h − 1) mod 12`. Bhāva cusps
  and the chalit placement are never read (OV3, §10 Q5).
- `DUSTHANA = {6, 8, 12}`.
- No rule of this spec reads a degree, a speed, a latitude, a dignity or a setting. The only degree-dependent input is
  the order of the occupants of a house (§2.4), which is a listing order, not a fact.

---

## 2. OV1: the bhāveśa table

### 2.1 Reference

`reference` is `'lagna'` or `'moon'`, decided by §4.1. The reference sign R is:
- `'lagna'`: `chart.lagna.sign` (AC §5.1 `lagnaSign`; equal to `houses.wholeSign.lagnaSign`).
- `'moon'`: `bodies.Mo.sign` (the Candra lagna).

### 2.2 The twelve rows

`houses` has twelve rows, h = 1..12 in that order. For each h:

| Field | Value |
|---|---|
| `h` | h |
| `sign` | `(R + h − 1) mod 12` |
| `lord` | `LORD[sign]` |
| `lordHouse` | `count(sign(lord), R)`: the house, counted from R, of the sign the lord occupies |
| `countFromHouse` | `count(sign(lord), sign)` = `((lordHouse − h) mod 12) + 1`: the same sign counted from house h itself (PD 15.20) |
| `ownHouse` | `lordHouse = h` (equivalently `countFromHouse = 1`) |
| `dusthanaFrom` | `countFromHouse` when it is 6, 8 or 12; otherwise `null` |
| `occupants` | the grahas P of CANON with `sign(P) = sign`, ordered by §2.4; `[]` when none |

- `dusthanaFrom` is a count, never a verdict: it says that the lord stands 6th, 8th or 12th **from the bhāva it
  rules** (the count from the bhāva of PD 15.4 and 15.20, applied to the 6th, 8th and 12th that PD 15.5 names). The
  other reading, the lord in the 6th, 8th or 12th **from the Lagna**,
  is `lordHouse ∈ DUSTHANA` and needs no field of its own (§10 Q1, DISPUTED).
- The Lagna (`As`) is not an occupant: `occupants` holds grahas only (`PlanetId[]`, IC §4). The chart beside the web
  draws `As` in house 1 itself.
- With `reference = 'lagna'`, `lordHouse` equals the chart's `houses.houseOf[lord]` and `sign` equals
  `houses.wholeSign.cuspSigns[h − 1]` (AC §5.2), and the occupants of house h are the grahas with
  `houses.houseOf[P] = h`: §9 tests both equalities on every chart.

### 2.3 What OV1 does not read

- Motion: a retrograde or stationary lord is placed by its sign like any other. BPHS 24 names no exception, and no
  "retrograde in the previous sign" reading is applied.
- Aspects, conjunctions with other lords, dignity, combustion, strength: none (those are DA1's, `bhavaLinks`).
- The chalit (bhāva-cusp) placement: OV3, Tier 2, not in this wave (INSTRUMENTS-PORT §3.1 "Later").

### 2.4 Order of the occupants

Within a house the occupants are listed by ascending `bodies[P].lon` of the chart (its working instant), ties (equal
doubles) broken by CANON order. This is the order of the D1 chart's cell under the default
`display.labels.order = 'longitude'` (`src/renderer/src/model/labels.ts` `sortInCell`: grahas by in-sign degree,
then canonical), because in one sign the order of `lon` and of `degInSign = lon − 30·sign` are the same (the
subtraction is exact for doubles in `[30k, 30k + 30)`). Under an unknown birth time the order is the working instant's
(local noon by default, UT §4) and is a listing only: two occupants of one sign can change places during the day
(§8.2 vector OV-D-02: Venus passes the Sun at 11:54:37 IST on 1987-08-23, on the app's clock), and ruling R-N says
that nothing claims an order kept (§4.3).

---

## 3. OV2: the lordship cycles

### 3.1 The map

`f(h) = houses[h − 1].lordHouse` maps {1..12} into itself: each bhāva sends one thread to the bhāva its lord occupies.
Every walk h, f(h), f(f(h)), … reaches a cycle, because the set is finite; the cycles are the map's **terminals**.

### 3.2 Paths

`paths[h − 1]` (h = 1..12) is the walk from h: `x0 = h`, `x(i+1) = f(x(i))`, ending with the first `x(k)` that equals an
earlier `x(j)` (j < k). The repeated house is included, so the last step is the one that closes the cycle, and the
number of hops is `length − 1` (1 ≤ hops ≤ 12). Examples: a lord at home `[h, h]`; a house leading to a lord at home
`[3, 2, 2]`; an exchange `[10, 12, 10]`; a house leading into a 3-cycle `[5, 8, 9, 2, 8]`. T1-08's Follow takes one hop
per press along this list.

### 3.3 Terminals

- **Members.** For each distinct cycle C reached by some walk: the members of C, starting at its smallest house and
  then in the map's direction (`m0 = min C`, `m(i+1) = f(m(i))`), so `[3, 10, 4]` means 3 → 10 → 4 → 3. The members of
  an exchange are therefore `[a, b]` with a < b.
- **Kind.** `'own'` when C has one member (the lord in its own bhāva, BPHS 24.1, 24.14, …), `'exchange'` when two
  (parivartana, §3.4), `'cycle'` when three or more. A cycle has at most seven members: its lords `LORD[sign of m(i)]`
  are pairwise distinct (`LORD` of m(i) occupies the sign of m(i + 1), and a graha occupies one sign), and there are
  seven lords. No source read names a cycle of three or more (§10 Q4).
- **Basin.** The ascending list of the houses whose walk reaches C, C's members included.
- **Order.** `terminals` are sorted by their first member, ascending.
- `terminalOf[h − 1]` is the index in `terminals` of the terminal house h reaches.

Properties (each a test, §9): there is at least one terminal; the basins partition {1..12}; every house's walk ends in
its terminal (`paths[h − 1]`'s last house is a member of `terminals[terminalOf[h − 1]]`); every member m of a terminal
has `f(m)` in the same terminal; a terminal of kind `'own'` has `ownHouse` true for its member, and no other house has.

### 3.4 Exchanges

`exchanges` lists one record per terminal of kind `'exchange'`, in the order of `terminals`: `{a, b, yogaKey}` with
`[a, b]` the terminal's members (a < b).

**A two-member cycle is exactly a parivartana.** Let `{a, b}` be a 2-cycle with signs `s_a`, `s_b` and lords
`A = LORD[s_a]`, `B = LORD[s_b]`. Then A occupies `s_b` and B occupies `s_a`, so `sign(A) ∈ OWN[B]` and
`sign(B) ∈ OWN[A]`; A ≠ B, because one graha cannot occupy two signs. That is Y §2 `exchange(A, B)`. Conversely, an
exchange of A and B maps `sign(B)` to `sign(A)` and back, and `sign(A) ≠ sign(B)` (else A and B would both own that
sign). Both directions hold whatever the reference: the map is the same map of signs, relabelled.

`yogaKey` is the key of the chart's yoga item for that exchange: `'parivartana:' + X + '-' + Y`, where {X, Y} = {A, B}
with X before Y in CANON (Y §5.2). The engine builds that string from A and B, and `yogaKey` is the string only when the
chart's yoga items include an item with that key, otherwise `null`: the engine never emits a key the yoga items do not
carry. Because Y §3.16 emits one item per exchange of the D1 signs, `null` occurs only for a chart without its `yogas`
field, which `computeChart` never returns; the T1-08 check `exchanges = engine` (and §9 test P-4) reads both fields and fails closed if they ever differ.
The class word (Mahā, Khala, Dainya) is the item's `id`, read by the renderer through `yogaKey`; this record carries
no class, because Y §3.16 reads the class from the houses counted from the Lagna.

---

## 4. Which reference, and the states

### 4.1 The rule

`chartBhavesha(ctx, chart, varying)` (IC §9) returns:
1. `ctx.input.timeKnown !== false` (a known birth time, whatever the latitude, the time mode or a BT6 trial offset):
   the record with `reference = 'lagna'`.
2. `ctx.input.timeKnown === false`, and `varying` contains none of the nine keys `bodies.<P>.sign` (P in CANON): the
   record with `reference = 'moon'` (R-N).
3. `ctx.input.timeKnown === false` and some `bodies.<P>.sign` is in `varying`: `undefined`, so the chart has no
   `bhavesha` field and T1-08 shows the S1 unknown-time banner text in its place (R19 as amended by R-N).

`varying` is the set the composition passes (IC §9: `unknown.varying(chart)`, the always-flagged keys and the base
conditional keys of UT §10.6 step 2). An unknown-time chart without `varying` is a contract error and throws, as the
yogas seam does (Y §4).

`bodies.Mo.sign` is listed exactly when `unknownTime.moonSigns` has more than one entry (UT §7.2), so case 2 is
INSTRUMENTS T1-08's "no `bodies.<P>.sign` indeterminate key and a single `unknownTime.moonSigns` entry". All nine
grahas count, the nodes included: they are never lords, but they are occupants.

### 4.2 Why case 2 is a fact over the whole day

In case 2 the Moon's sign holds, so R holds; every lord's sign holds, so every `lordHouse`, `countFromHouse`,
`ownHouse` and `dusthanaFrom` holds; every graha's sign holds, so every house's occupant **set** holds; f holds, so
`cycles` holds; the exchanges are sign relations of grahas whose signs hold, so `exchanges` and their `yogaKey` hold.
The record is therefore the same at every instant of the window `[U0, U1)` except for the order of `occupants`
(§2.4), within the exceptions UT §7 already states for SE's numerics (a true node's boundary within 6e-5° of its arc).
No `indeterminate` key is added for `bhavesha` (this answers IC §18.9): a key would mark as varying a record whose
facts cannot vary (ruling W8), and the order is a listing that no surface states as a fact (R-N). §12 item 2 asks INT to
say so in UT §7.2.

### 4.3 States

| State | Record | Vector (§8) |
|---|---|---|
| Known time | `reference: 'lagna'` | OV-D-01, OV-P-* |
| Unknown time, every sign held | `reference: 'moon'`, counted from the Moon's sign at the working instant | OV-D-02 |
| Unknown time, the Moon changes sign | absent | OV-D-03 |
| Unknown time, another graha changes sign (a retrograde re-entry included) | absent | OV-D-04 |
| Unknown time, a graha leaves its sign and returns to it within the day (the same sign at both ends of the window) | absent | OV-D-08 |
| Polar place (the Lagna computed, `SENSITIVITY_LAGNA_POLAR`) | `reference: 'lagna'`, from the D1 Lagna the chart beside it draws (AC §5.1, §5.4) | OV-D-05 |
| BT6 trial chart (IC §10) | `reference: 'lagna'`, from the trial chart's own signs | the seam runs in every chart |

- **DST and repeated dates.** OV1 reads one chart's signs; the clock that resolved the instant (AC §4) is not read.
  Under an unknown time the window is UT §3's (23 h or 25 h on a clock-change day, up to 50 h on a repeated date) and
  case 2 reads the keys over that window: no rule of its own.
- **Stations, retrograde re-entries.** Not read (§2.3), except through the sign keys of case 3: a graha that
  re-enters the previous sign during the unknown birth day makes the record absent (OV-D-04, Saturn on 1980-03-15).
  The sign keys come from UT §7's walk over the whole window, not from the signs at its two ends, so a graha that
  leaves its sign and comes back within the day also makes the record absent although both ends agree (OV-D-08,
  Mercury at its station on 1913-12-02).
- **Sign boundaries.** A graha or Lagna at exactly 30k° is in sign k (AC, via the chart's `sign` fields; OV-T-02).
- **Nakṣatra boundaries.** Not read.
- **Settings.** No setting of its own. Any setting that moves a sign (ayanāṃśa, node type, topocentric positions)
  moves the map with it, because OV1 reads the chart's signs. The cross-check sweeps the ayanāṃśa and topocentric
  positions; the node type is checked on the TypeScript side only, because the oracle computes the mean node only
  (§9 item 9).

---

## 5. Output (exact)

```ts
// IC §4, unchanged
interface BhaveshaResult {
  reference: 'lagna' | 'moon'
  houses: BhaveshaHouse[]              // §2.2, h = 1..12
  cycles: { terminals: { members: number[]; kind: 'own' | 'exchange' | 'cycle'; basin: number[] }[]   // §3.3
            terminalOf: number[]       // 12 entries
            paths: number[][] }        // 12 entries, §3.2
  exchanges: { a: number; b: number; yogaKey: string | null }[]   // §3.4
  source: string                       // below
}
```

`source` is one of two fixed strings (UTF-8; `ā` U+0101, `–` U+2013, no other non-ASCII character), shown by T1-08
on its rule line after `f(X) = bhāva of X's lord · whole sign · counted inclusively`:

- `reference = 'lagna'`: `BPHS 24; lords BPHS 4.6–4.24; count from the bhāva PD 15.4, 15.20; 6/8/12 PD 15.5; exchange PD 6.32`
- `reference = 'moon'`: `BPHS 74.5–9 (from the Candra lagna); BPHS 24; lords BPHS 4.6–4.24; count from the bhāva PD 15.4, 15.20; 6/8/12 PD 15.5; exchange PD 6.32`

Each citation is a verse that says what it is cited for (§0): PD 15.4 ("counted from the Lagna or other Bhava under
consideration") and 15.20 ("that Bhava should be considered as the Lagna") name the bhāva as the point counted from;
PD 15.5 names the 6th, 8th and 12th and no reference point, so it is cited for those three counts only (§10 Q1).
PD 15.3 (a lord in the 8th, no point named) adds nothing 15.5 does not say, and PD 15.7 is a daśā clause (§0): neither
is cited.

The record carries no degree, no strength, no class word and no judgement ("harmed", "strong"): T1-08 states counts
and lordships, and the yoga items state the classes.

---

## 6. The seam and its cost

- `src/engine/bhavesha.ts` keeps IC's export `chartBhavesha(ctx, chart, varying)` (IC §9) and adds two pure functions
  that the seam, the dump unit and the tests call:
  - `bhaveshaFrom(reference: 'lagna' | 'moon', refSign: SignIndex, bodies: Readonly<Record<PlanetId, { sign: SignIndex;
    lon: number }>>, yogaKeys: ReadonlySet<string>): BhaveshaResult` (§2–§3, §5);
  - `chartYogaKeys(chart): ReadonlySet<string>`: the keys of `chart.yogas.yogas`, empty when the chart has no `yogas`.
    It is the `yogaKeys` argument of every call of `bhaveshaFrom` on a chart (the seam, the dump unit's `'moon'`
    record, the tests, and §12 item 6's extractor).
- `src/engine/chart.ts` needs no change: IC's call already passes the yogas-bearing chart and `varying` (IC §9).
- Cost: twelve rows over nine grahas and one walk per house, no ephemeris call and no window walk of its own. Under an
  unknown time, IC's composition calls `unknown.varying(chart)` a second time for this seam (the yogas seam's call is
  the first): the base conditional keys are cached from the first call (UT §10.6), but the call allocates a new set
  and rebuilds the always-flagged keys (`alwaysKeys`, over every varga of the chart). §11 records what that costs.

---

## 7. Cross-check section `bhavesha-ext` (the ARCHITECTURE text)

Optional top-level key `"bhavesha-ext"` of each case object in the canonical dump (IC §13; same case input, same ΔT
fixing, default settings with the case's `calc` patch). It cross-checks OV1 and OV2 on the case's chart. Rules: this
file (IR-OV). TypeScript: `src/engine/dumpExt/bhavesha.ts` `bhaveshaExtDump`. Python: `oracle/py/bhavesha.py`
`bhavesha_ext(case)`, from the oracle's own positions and Lagna (`astro.positions(case)`) and the oracle's own yoga
items (`yogas.evaluate`, for `yoga_key`); it reads nothing from the TypeScript side. Every value is an integer, a
boolean, a string, `null` or a list of these, compared exactly.

A dump case is an instant with a known time, so the case chart's `bhavesha.reference` is `'lagna'`. The section holds
that record and, from the same chart, the record counted from its Moon's sign, so the `'moon'` path (§2.1, §5) is
cross-checked on all 500 cases. Which reference an unknown-time chart takes (§4.1) is not dumped: it is a function of
the `bodies.<P>.sign` keys, which `unknown-ext`'s `indeterminate_conditional` already cross-checks for every case.

```
"bhavesha-ext": {
  "lagna": Record,   // TS: ctx.chart.bhavesha (the seam's own output; absent is an error of the section)
  "moon": Record     // TS: bhaveshaFrom('moon', bodies.Mo.sign, …) on the same chart
}
Record = {
  "reference": "lagna" | "moon",
  "houses": [ 12 × { "h", "sign", "lord", "lord_house", "count_from_house", "own_house", "dusthana_from", "occupants" } ],
  "terminals": [ { "members": [int], "kind": "own" | "exchange" | "cycle", "basin": [int] } ],
  "terminal_of": [ 12 × int ],
  "paths": [ 12 × [int] ],
  "exchanges": [ { "a": int, "b": int, "yoga_key": str | null } ],
  "source": str
}
```

- Keys in exactly this order. `sign` 0..11; `h`, `lord_house`, `count_from_house`, `members`, `basin`, `paths`, `a`,
  `b` 1..12; `terminal_of` 0-based indices into `terminals`; `lord` one of `Su Mo Ma Me Ju Ve Sa`; `occupants` graha
  codes `Su … Ke`; `dusthana_from` 6, 8, 12 or `null`; `source` the §5 string of the record's reference.
- Python computes `sign(P) = floor(lon / 30)` of its own longitudes, the Lagna sign of its own Lagna, the counts with
  its own inclusive count, and orders occupants by its own longitudes (ties by CANON). An occupant order that differs
  because two grahas of one sign are within the two sides' longitude difference (about 1e-9°) is reported as a
  mismatch, not tolerated.
- `null` for the whole key means the section raised (IC §13); no case nulls it by contract.

---

## 8. External vectors (`test/fixtures/external/IR-OV.json`)

Each vector gives the reference sign R and the nine signs (and longitudes where the occupant order matters). The
expected values below are complete for the fields named. Provenance is marked per house: an entry a publication
states is marked **[P]** (one house's lord placement, its own-house flag, or the exchange its lord makes), and every
other value, the other entries of the same field included, is derived by §2–§3 with the working shown. A published
claim quotes the author's own words (an OCR slip corrected and noted); a sign or a house number the working adds to
them (counted from the Lagna recomputed from the printed birth data) is the working's, not the author's. Degrees are
truncated, as the app writes angles, from the fixture's longitudes. Clock readings are truncated too, and each names
its clock: the app's (the zone's civil time, the UTC the app converts to JD UT1 with ΔT and leap seconds) or a UT1
clock (a JD UT1 read as if it were UTC, at the same offset); the two differ by UT1 − UTC. Notation: `f` = `lordHouse`
for h = 1..12; `c` = `countFromHouse` for h = 1..12; `occ` lists the non-empty houses; a terminal is written
`kind [members] ← basin`.

The fixture's `published` list has one marker per stated entry: `<reference>.<field>:<h>` names house h's entry of
a field (an element of `ownHouse`; the value at h of `lords`, `lordHouse`, `countFromHouse`, `lordsOf` or
`lordHouseOf`; for `exchanges`, the record with `a` or `b` equal to h, which states that h's lord exchanges with the
other lord its `yogaKey` names, the other house number being derived). `<reference>.<field>` names a whole field and
is used only for `lordsOf` and `lordHouseOf` whose every listed entry is stated. No source read states a complete
field (`lords`, `lordHouse`, `countFromHouse`, `ownHouse`, `dusthanaFrom`, `occupants`, `terminals`, `terminalOf`,
`exchanges`), so none is marked whole (§10 Q7); an occupant set or order is never marked.

### 8.1 Published charts (positions from E10b, which reproduced every placement the author states)

**OV-P-SAN** (published; Santhanam, BPHS vol. 1, note to 36.5–6; E10b-P-SAN, Lahiri). Lagna Cancer; Su Ta, Mo Le,
Ma Ge, Me Ar, Ju Sc, Ve Ge, Sa Sg, Ra Vi, Ke Pi. Published claims (Santhanam's notes, read at BPHS-S ch. 36):
"Amala Yoga caused by Mercury in the 10th from ascendant"; "there is an exchange between Mars and Mercury".
- Working: houses from Cn: 1 Cn, 2 Le, 3 Vi, 4 Li, 5 Sc, 6 Sg, 7 Cp, 8 Aq, 9 Pi, 10 Ar, 11 Ta, 12 Ge. Graha houses:
  Su 11, Mo 2, Ma 12, Me 10, Ju 5, Ve 12, Sa 6, Ra 3, Ke 9. Lords h = 1..12: Mo Su Me Ve Ma Ju Sa Sa Ju Ma Ve Me.
- `f = [2, 11, 10, 12, 12, 5, 6, 6, 5, 12, 12, 10]`: **[P]** `lordHouse` of 3 and of 12 (Mercury's houses) is 10;
  `c = [2, 10, 8, 9, 8, 12, 12, 11, 9, 3, 2, 11]`; `dusthanaFrom` 3: 8, 5: 8, 6: 12, 7: 12; no `ownHouse`.
- `occ`: 2 [Mo], 3 [Ra], 5 [Ju], 6 [Sa], 9 [Ke], 10 [Me], 11 [Su], 12 [Ve, Ma] (Ve 72.97°, Ma 87.28°).
- `terminals`: exchange [10, 12] ← 1..12. `exchanges`: `{a: 10, b: 12, yogaKey: 'parivartana:Ma-Me'}`, of which
  **[P]** the lord of 10 (Mars, lord of Aries) exchanges with Mercury. `b` is derived: the words also allow Mars in
  Virgo, the 3rd; E10b's recomputed Mars in Gemini (27°17′, as Santhanam prints the degrees) makes it the 12th. The
  item's `id` is `parivartana.dainya` (E10b, Y §3.16: Mars in the 12th).
- `paths`: 1 [1, 2, 11, 12, 10, 12]; 7 [7, 6, 5, 12, 10, 12]; 10 [10, 12, 10]; 12 [12, 10, 12].
- The `'moon'` record (R = Leo, every house number one less): exchange [9, 11] ← 1..12, `yogaKey` the same.

**OV-P-R10** (published; B.V. Raman, *Three Hundred Important Combinations*, Chart 10; E10b-P-R10, Raman ayanāṃśa).
Lagna Pisces; Su Le, Mo Sc, Ma Sc, Me Vi, Ju Cp, Ve Vi, Sa Le, Ra Ta, Ke Sc. Published claims (Raman's remarks on
the chart): "In the above chart Chandra Mangala Yoga has taken place in Scorpio the 9th from Lagna."; "Mars is in his
own house and the Moon is in debilitation".
- Working: none for the [P] entry: Raman states the sign (Scorpio) and the house (the 9th from the Lagna) of the yoga
  of the Moon and Mars, and that Mars is in his own house there, so the lord of the 9th stands in the 9th. The
  recomputed Pisces Lagna agrees.
- Lords h = 1..12: Ju Ma Ve Me Mo Su Me Ve Ma Ju Sa Sa. `f = [11, 9, 7, 7, 9, 6, 7, 7, 9, 11, 6, 6]`;
  `c = [11, 8, 5, 4, 5, 1, 1, 12, 1, 2, 8, 7]`; `ownHouse` 6, 7 and **[P]** 9; `dusthanaFrom` 2: 8, 8: 12, 11: 8.
- `occ`: 3 [Ra], 6 [Su, Sa], 7 [Me, Ve], 9 [Ma, Mo, Ke], 11 [Ju].
- `terminals`: own [6] ← [1, 6, 10, 11, 12]; own [7] ← [3, 4, 7, 8]; own [9] ← [2, 5, 9]. No exchange.
- Mars rules the 2nd (Aries) and the 9th: in Scorpio it is at home for the 9th and the 8th from the 2nd, a vector
  where one lord carries a loop and a count tag.

**OV-P-R11** (published; Raman Chart 11; E10b-P-R11). Lagna Libra; Su Vi, Mo Cp, Ma Sc, Me Le, Ju Cn, Ve Vi, Sa Sg,
Ra Ge, Ke Sg. Published claim: "Jupiter is exalted in the 7th and Mercury is in the 8th from the Moon" (a count from
the Candra lagna).
- `'lagna'` record: lords Ve Ma Ju Sa Sa Ju Ma Ve Me Mo Su Me; `f = [12, 2, 10, 3, 3, 10, 2, 12, 11, 4, 12, 11]`;
  `c = [12, 1, 8, 12, 11, 5, 8, 5, 3, 7, 2, 12]`. `terminals`: own [2] ← [2, 7]; cycle [3, 10, 4] ← [3, 4, 5, 6, 10];
  exchange [11, 12] ← [1, 8, 9, 11, 12]. `exchanges`: `{a: 11, b: 12, yogaKey: 'parivartana:Su-Me'}`. Paths: 3
  [3, 10, 4, 3]; 5 [5, 3, 10, 4, 3]; 6 [6, 10, 4, 3, 10]. All three kinds in one chart; the cycle's members are in the
  map's order (3 → 10 → 4), not ascending.
- `'moon'` record (R = Capricorn): houses ruled by Jupiter (3 Pisces, 12 Sagittarius) have `lordHouse` **[P]** 7, and
  houses ruled by Mercury (6 Gemini, 9 Virgo) have `lordHouse` **[P]** 8. `terminals`: cycle [1, 12, 7] ←
  [1, 2, 3, 7, 12]; exchange [8, 9] ← [5, 6, 8, 9, 10]; own [11] ← [4, 11].

**OV-P-R20** (published; Raman Chart 20; E10b-P-R20). Lagna Gemini; Su Ar, Mo Ar, Ma Ge, Me Pi, Ju Pi, Ve Pi, Sa Pi,
Ra Sg, Ke Ge. Published claims (Raman's remarks): "the disposition of Jupiter in his own sign in 10th from Lagna";
"Jupiter is in conjunction with lords of Lagna, 5th and 9th".
- Lords Me Mo Su Me Ve Ma Ju Sa Sa Ju Ma Ve; `f = [10, 11, 11, 10, 10, 1, 10, 10, 10, 10, 1, 10]`;
  `c = [10, 10, 9, 7, 6, 8, 4, 3, 2, 1, 3, 11]`. **[P]** `ownHouse` 10; **[P]** `lordHouse` of 1 (Mercury), 5 (Venus)
  and 9 (Saturn) is 10. `occ` 10 [Ve, Me, Ju, Sa] (Ve 336.19°, Me 340.72°, Ju 341.23°, Sa 358.36°): the claims name
  Jupiter and the three lords; that no other graha is there, and the order, are derived; 1 [Ma, Ke]; 7 [Ra];
  11 [Su, Mo].
- `terminals`: own [10] ← 1..12. `dusthanaFrom` 5: 6, 6: 8.

**OV-P-R21** (published; Raman Chart 21; E10b-P-R21). Raman does not name the native; the printed birth data
(14-12-1895 at 3-5 a.m.) are King George VI's, an identification of the working's, not Raman's. Lagna Libra; Su Sg, Mo Sc, Ma Sc, Me Sc, Ju Cn,
Ve Li, Sa Li, Ra Aq, Ke Le. Published claims (Raman's remarks): "The Lagna is Libra and Jupiter is in a Kendra in
exaltation in the 10th house" (OCR "ina", "{0th"); "Venus and Saturn are respectively in Kendras identical with their
Swakshetra and Swauccha".
- Working: Venus in a kendra in its own sign is in Libra, the 1st (Taurus, its other sign, is the 8th); Saturn
  exalted is in Libra; Jupiter exalted is in Cancer, the 10th.
- `f = [1, 2, 10, 1, 1, 10, 2, 1, 2, 2, 3, 2]`: **[P]** `lordHouse` of 1 and 8 (Venus) and of 4 and 5 (Saturn) is 1,
  of 3 and 6 (Jupiter) is 10; the other six are derived. **[P]** `ownHouse` 1; 2 (Mars in Scorpio) is derived.
  `terminals`: own [1] ← [1, 4, 5, 8]; own [2] ← [2, 3, 6, 7, 9, 10, 11, 12].

**OV-P-R67** (published; Raman Chart 67; E10b-P-R67). Lagna Aries; Su Le, Mo Aq, Ma Cn, Me Vi, Ju Aq, Ve Cn, Sa Le,
Ra Ta, Ke Sc. Published claims (Raman's remarks on the chart and the text of combination 121): "The Sun occupies the
5th which is his own sign"; "the Moon and Jupiter are together in the 11th"; "the Moon lord of the 4th and Jupiter
lord of the 9th".
- `f = [4, 4, 6, 11, 5, 6, 4, 4, 11, 5, 5, 11]`; **[P]** `ownHouse` 5 (6, Mercury in Virgo, is derived); **[P]**
  `lordHouse` of 4 and of 9 is 11. `terminals`: own [5] ← [1, 2, 4, 5, 7, 8, 9, 10, 11, 12]; own [6] ← [3, 6].

**OV-P-R68** (published; Raman Chart 68; E10b-P-R68). Lagna Scorpio; Su Le, Mo Vi, Ma Vi, Me Le, Ju Pi, Ve Vi, Sa Sc,
Ra Ge, Ke Sg. Published claims (Raman's remarks): "Jupiter in the 5th (in his own sign)"; "Moon and Mars in the 11th"
(OCR "llth"); "lords of the 1st and 9th respectively" (OCR "Ist").
- `f = [11, 5, 1, 1, 5, 11, 11, 10, 11, 10, 10, 11]`; **[P]** `ownHouse` 5 (10, the Sun in Leo, is derived); **[P]**
  `lordHouse` of 1 and of 9 is 11; `occ` 11 [Ma, Ve, Mo] (151.34°, 151.71°, 168.37°; Venus is not named, so the set
  and the order are derived). `terminals`: own [5] ← [2, 5]; own [10] ← [1, 3, 4, 6, 7, 8, 9, 10, 11, 12]. Under
  Raman's ayanāṃśa Mars is 1°20′ into Virgo (E10b's positions): under Lahiri it would be in Leo, so this vector is
  computed with the vector's own signs, not the app default.

**OV-P-PVR-RG** (published; P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*, ch. 11, Rajiv Gandhi;
E10b-P-PVR-RG, Lahiri). Lagna Leo; Su Le, Mo Le, Ma Vi, Me Le, Ju Le, Ve Le, Sa Ge, Ra Cn, Ke Cp. Published claim:
"Lagna lord Sun and 5th lord Jupiter conjoined in the Lagna".
- `f = [1, 1, 1, 2, 1, 11, 11, 1, 2, 1, 1, 1]`; **[P]** `ownHouse` 1, **[P]** `lordHouse` of 5 is 1; `occ` 1
  [Su, Ju, Mo, Ve, Me]. `terminals`: own [1] ← 1..12. `dusthanaFrom` 2: 12, 6: 6, 8: 6, 9: 6.

**OV-P-PVR-AK** (published; PVR ch. 11, Akbar; E10b-P-PVR-AK). Lagna Libra; Su Sc, Mo Ge, Ma Cp, Me Sg, Ju Li, Ve Li,
Sa Li, Ra Aq, Ke Le. Published claims: "Venus (Lagna lord) and Saturn (4th and 5th lord) in the Lagna"; "the Moon
and Mercury (10th and 9th lords)".
- **[P]** lords of 4 and 5 are Sa, of 10 Mo, of 9 Me. `f = [1, 4, 1, 1, 1, 1, 4, 1, 3, 9, 2, 3]`; **[P]**
  `ownHouse` 1, **[P]** `lordHouse` of 4 and of 5 is 1; `occ` 1 [Ju, Sa, Ve] (185.70°, 207.47°, 208.16°).
  `terminals`: own [1] ← 1..12; path 10 [10, 9, 3, 1, 1].

**OV-D-06** (derived on published positions; Raman Chart 2; E10b-P-R02; Raman says nothing of these lords). Lagna
Scorpio; Su Cn, Mo Sg, Ma Ar, Me Cn, Ju Ge, Ve Cn, Sa Vi, Ra Pi, Ke Vi.
- Working: Sagittarius (2) → Jupiter in Gemini (8) → Mercury in Cancer (9) → the Moon in Sagittarius (2).
  `f = [6, 8, 11, 11, 8, 6, 9, 9, 2, 9, 9, 9]`. `terminals`: cycle [2, 8, 9] ← [2, 3, 4, 5, 7, 8, 9, 10, 11, 12];
  own [6] ← [1, 6]; `terminalOf = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]`. Paths: 5 [5, 8, 9, 2, 8]; 3
  [3, 11, 9, 2, 8, 9]; 1 [1, 6, 6]. `occ` 9 [Ve, Me, Su]. No exchange (a three-member cycle is not one).

### 8.2 The instrument states (derived; SWE positions; the prototype generator's oracle data agrees)

The inputs are `test/fixtures/instrument-states.json` (IC §16). The prototype data
`docs/plan/design/prototype/instruments/data/08-bhavesha-web.js` (generated by the oracle, frozen) holds the same
tables for `ref`, `c2`, `polar` and `unknown`; it is a design reference, not an authority.

**OV-D-01** (reference chart, Chennai 1987-08-23 04:52 IST). Lagna Cancer (109.40°); Su Le 125.64°, Mo Cn 108.88°,
Ma Le 126.40°, Me Le 128.42°, Ju Ar 6.03°, Ve Le 125.56°, Sa Sc 230.85°, Ra Pi 340.42°, Ke Vi 160.42°.
- Working: graha houses Su 2, Mo 1, Ma 2, Me 2, Ju 10, Ve 2, Sa 5, Ra 9, Ke 3. Lords h = 1..12: Mo Su Me Ve Ma Ju Sa
  Sa Ju Ma Ve Me. `f = [1, 2, 2, 2, 2, 10, 5, 5, 10, 2, 2, 2]`; `c = [1, 1, 12, 11, 10, 5, 11, 10, 2, 5, 4, 3]`;
  `ownHouse` 1, 2; `dusthanaFrom` 3: 12.
- `occ`: 1 [Mo], 2 [Ve, Su, Ma, Me], 3 [Ke], 5 [Sa], 9 [Ra], 10 [Ju].
- `terminals`: own [1] ← [1]; own [2] ← [2..12]; `terminalOf = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]`.
  Paths: 1 [1, 1]; 2 [2, 2]; 3 [3, 2, 2]; 6 [6, 10, 2, 2]; 7 [7, 5, 2, 2]; 9 [9, 10, 2, 2]. No exchange.
- T1-08's readout from these fields: `Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2`.

**OV-D-02** (unknown time: the reference chart with `timeKnown: false`). Window 1987-08-23 00:00 to 24:00 IST (the
fixture's `window`); SWE at every 10 minutes and at both ends: Su, Ma, Me, Ve in Leo, Mo in Cancer, Ju in Aries, Sa in
Scorpio, Ra in Pisces, Ke in Virgo all day (as Y §4.1's vector states), so no `bodies.<P>.sign` key and one
`moonSigns` entry: case 2, `reference: 'moon'`, R = Cancer (the Moon), which is also the known-time Lagna sign.
- Every field equals OV-D-01's except `reference`, `source` (the `'moon'` string) and `occ` 2 = [Su, Ve, Ma, Me] at the
  working instant, local noon on the app's clock (JD UT1 2447030.770828056; Su 125.9273°, Ve 125.9283°:
  Ve − Su = +0.00102°). Venus passes the Sun at 1987-08-23 11:54:37 IST on the app's clock (SWE bisection:
  11:54:37.365, and 11:54:36.909 on a UT1 clock at +05:30, UT1 − UTC being −0.455 s that day), so the order differs
  from the 04:52 chart's: the listing order of §2.4.

**OV-D-03** (unknown time, the Moon changes sign: Chennai 1987-08-24, `timeKnown: false`). The Moon enters Leo at
03:14:27 IST on the app's clock (SWE: 03:14:27.778; 03:14:27.321 on a UT1 clock at +05:30), so `bodies.Mo.sign` is
listed and `moonSigns` has two entries: case 3, no `bhavesha` field.

**OV-D-04** (unknown time, a retrograde re-entry: Chennai 1980-03-15, `timeKnown: false`). The Moon is in Aquarius all
day; Saturn moves retrograde from Virgo into Leo at 05:07:39 IST on the app's clock (SWE: 05:07:39.289 IST, the
app's clock, UTC+05:30; 05:07:39.756 on a UT1 clock at +05:30, UT1 − UTC being +0.467 s that day; UT §7.2's vector),
so `bodies.Sa.sign` is listed: case 3, no field, although the Moon's sign holds (the lord of the 1st and 12th from
Aquarius changes house).

**OV-D-05** (polar: Tromsø 1995-06-21 03:30 CEST, the fixture's `polar`; `SENSITIVITY_LAGNA_POLAR`). The Lagna is
computed (AC §5.1): Cancer 96.13°. Su Ge, Mo Pi 348.81°, Ma Le, Me Ta 46.56°, Ju Sc, Ve Ta 48.84°, Sa Pi 330.76°,
Ra Li, Ke Ar. `reference: 'lagna'`.
- `f = [9, 12, 11, 11, 2, 5, 9, 9, 5, 2, 11, 11]`; `c = [9, 11, 9, 8, 10, 12, 3, 2, 9, 5, 1, 12]`; `ownHouse` 11;
  `dusthanaFrom` 4: 8, 6: 12, 12: 12. `occ` 2 [Ma], 4 [Ra], 5 [Ju], 9 [Sa, Mo], 10 [Ke], 11 [Me, Ve], 12 [Su].
- `terminals`: own [11] ← 1..12. The longest path, six hops: 1 [1, 9, 5, 2, 12, 11, 11] (7 and 8 likewise).

**OV-D-07** (second chart: New Delhi 2000-01-01 17:30 IST, the fixture's `secondChart`). Lagna Gemini 76.33°; Su Sg
256.51°, Mo Li, Ma Aq, Me Sg 248.03°, Ju Ar 1.39°, Ve Sc, Sa Ar 16.54°, Ra Cn, Ke Cp.
- `f = [7, 5, 7, 7, 6, 9, 11, 11, 11, 11, 9, 6]`; `c = [7, 4, 5, 4, 2, 4, 5, 4, 3, 2, 11, 7]`; no `ownHouse`, no
  `dusthanaFrom`. `occ` 2 [Ra], 5 [Mo], 6 [Ve], 7 [Me, Su], 8 [Ke], 9 [Ma], 11 [Ju, Sa].
- `terminals`: exchange [9, 11] ← 1..12; `exchanges`: `{a: 9, b: 11, yogaKey: 'parivartana:Ma-Sa'}` (Saturn, lord of
  Aquarius, the 9th, in Aries, the 11th; Mars, lord of Aries, in Aquarius; the item's `id` is `parivartana.maha`).
  Paths: 2 [2, 5, 6, 9, 11, 9]; 9 [9, 11, 9]; 11 [11, 9, 11].
- `'moon'` record (R = Libra, house numbers four less): exchange [5, 7] ← 1..12, the same `yogaKey`.

**OV-D-08** (unknown time, a sign left and re-entered within the day: London 1913-12-02, `timeKnown: false`, zone
Europe/London, on GMT that day, so the window is 00:00 to 24:00 UT; not an instrument state, so the fixture carries
its `chartInput`). SWE at every minute, the crossings and the station bisected: Mercury, retrograde at 00:00 UT and
direct after its station, is in Scorpio at both ends of the window (210.04° at 00:00 UT, 210.00° at 24:00 UT), enters
Libra at 14:03:12 UT, stations at 16:26:00 UT at 209.9991°, and re-enters Scorpio at 18:49:06 UT. Venus enters Scorpio
at 12:11:15 UT. The Moon is in Capricorn all day. The instants are truncated to the second (SWE, truncated to the
millisecond: 14:03:12.037, 18:49:06.675; Venus 12:11:15.015); civil GMT in 1913 is read as UT, as the app's window is.
The station is given to the second only. SWE's speed is not exactly the derivative of its longitude: its noise there,
up to about 2.5e-8 °/d, exceeds Mercury's change of speed over 10 ms, so its sign changes 25 times within 11 ms
(sampled every 100 µs) and a bisection's millisecond depends on its bracket; it also runs about 9e-8 °/d below the
derivative of the longitude, so its zero, the station, falls about 40 ms after the instant at which the longitude
turns, within the same second. The engine's speed behaves the same way. The app's ΔT at the working instant (local
noon) is 16.235 s; over the window it runs from 16.234 s at 00:00 UT to 16.237 s at 24:00 UT, 0.005 s more than
SWE's default throughout, so the app's crossings fall 0.005 s earlier, within the same seconds. The fixture's
`quotedLongitudes` holds the three Mercury longitudes quoted here, to nine decimals, with their instants (SWE; the
station's instant is one bisection's root of the speed within those 11 ms, about 40 ms after the longitude turns;
over those 11 ms and the 40 ms before them Mercury's longitude does not change at nine decimals).
- So `moonSigns` has one entry, `bodies.Mo.sign` is not listed, and `bodies.Me.sign` and `bodies.Ve.sign` are: case 3,
  no `bhavesha` field. A rule that compared the signs at the window's two ends would leave Mercury's key out. The
  vector asserts the `bodies.Me.sign` key itself, not only the absence of the record, which Venus alone would cause.

### 8.3 Text clauses and boundaries

**OV-T-01** (text; E10b-T-RJ1, BPHS-S 34.11–12, PD 6.32). Aries Lagna 5.0°; Su 40, Mo 130, Ma 80, Me 55, Ju 280,
Ve 70, Sa 250, Ra 345, Ke 165 (degrees). E10b's statement: "9th lord Jupiter in Capricorn (10th), 10th lord Saturn
in Sagittarius (9th) … a Maha parivartana".
- `f = [3, 3, 2, 5, 2, 2, 3, 3, 10, 9, 9, 10]`. `terminals`: exchange [2, 3] ← [1..8]; exchange [9, 10] ←
  [9, 10, 11, 12]. `exchanges`: `{a: 2, b: 3, yogaKey: 'parivartana:Me-Ve'}`, `{a: 9, b: 10, yogaKey:
  'parivartana:Ju-Sa'}`. Two exchanges coexist (Mercury in Taurus and Venus in Gemini as well).

**OV-T-02** (boundary; AC half-open signs, vargas §1.2, E10b's text vector "Mercury at exactly 30.0 deg (Taurus
0 deg)"). Aries Lagna 5.0°; Su 29.0, Mo 100.0, Ma 200.0, Me 30.0, Ju 250.0, Ve 70.0, Sa 300.0, Ra 345.0, Ke 165.0.
Mercury is in Taurus, house 2: `lordHouse` of 3 (Gemini) and of 6 (Virgo) is 2, not 1; `occ` 2 [Me], 1 [Su].
`f = [7, 3, 2, 4, 1, 2, 3, 7, 9, 11, 11, 9]`; `terminals`: exchange [2, 3] ← [1, 2, 3, 5, 6, 7, 8]; own [4] ← [4];
own [9] ← [9, 12]; own [11] ← [10, 11]. `exchanges`: `{a: 2, b: 3, yogaKey: 'parivartana:Me-Ve'}` (with Mercury in
Aries there would be no exchange: Venus in Gemini alone is a one-way placement).

**OV-T-03** (text; the count from the bhāva, §10 Q1). Aries Lagna 5.0°; as OV-T-01 but Venus at 250.0° (Sagittarius).
- Venus rules Taurus (2) and Libra (7) and stands in the 9th: row 2 (`houses[1]`): `lordHouse` 9, `countFromHouse` 8,
  `dusthanaFrom` 8 (the 8th from the 2nd), while the 9th from the Lagna is a trikoṇa. BPHS-G 24.21 reads this
  placement from the Lagna ("If Dhan's Lord is in Dharm Bhava, the native will be wealthy …"): the field states the
  count from the bhāva (PD 15.4, 15.20) at a count PD 15.5 names, and `lordHouse` keeps the Lagna reading.
- Row 3 (`houses[2]`; Gemini, Mercury in Taurus): `lordHouse` 2, `countFromHouse` 12, `dusthanaFrom` 12: again a count from
  the bhāva where the Lagna reading sees no duḥsthāna.
- `f = [3, 9, 2, 5, 2, 2, 9, 3, 10, 9, 9, 10]`; `terminals`: exchange [9, 10] ← 1..12.

**OV-T-04** (text; BPHS-G 24.78, "If Yuvati's Lord is in Ari Bhava, the native will beget a sickly wife"). Aries
Lagna 5.0°; as OV-T-01 but Venus at 160.0° (Virgo, the 6th). Row 7 (`houses[6]`; Libra): `lordHouse` 6, `countFromHouse`
12, `dusthanaFrom` 12, a placement both readings of Q1 call a duḥsthāna: a check of the count's arithmetic.
`f = [3, 6, 2, 5, 2, 2, 6, 3, 10, 9, 9, 10]`; `occ` 6 [Ve, Ke]; `terminals`: exchange [2, 6] ← [1..8]; exchange
[9, 10] ← [9, 10, 11, 12]; `exchanges`: `{a: 2, b: 6, yogaKey: 'parivartana:Me-Ve'}` (Venus in Virgo, Mercury in
Taurus; the item's `id` is `parivartana.dainya`), `{a: 9, b: 10, yogaKey: 'parivartana:Ju-Sa'}`.

---

## 9. Tests

TypeScript (`test/bhavesha/*.test.ts`, new) and oracle (`oracle/tests/test_bhavesha.py`, new), each from this file:

1. **Vectors.** Every §8 vector through `bhaveshaFrom` (the pure core) on its signs and longitudes, every field
   stated; OV-D-01, -02, -03, -04, -05, -07 and -08 also through `computeChart` on the fixture inputs with
   `DEFAULT_CALC_SETTINGS` (OV-D-03, -04 and -08: `'bhavesha' in chart` is false, with the vector's sign keys listed).
   The fixture's `published` markers follow §8 (one house's entry each; no complete field marked whole), and every
   degree §8 and the fixture's strings quote is the truncation of one of the vector's longitudes (its Lagna and nine
   grahas, or its `quotedLongitudes`, OV-D-08): every decimal of a vector's text is checked, and a decimal that is no
   longitude fails unless the test's allow-list names it for that vector, as a verse or section number, a time in
   seconds (OV-D-02's and OV-D-04's UT1 − UTC), a JD UT1 (OV-D-02's working instant), or a difference of two of the
   vector's longitudes checked as the truncation of that difference (OV-D-02's Ve − Su).
   OV-D-08 is probed to the second: Mercury is retrograde at 00:00 UT and direct at 24:00 UT; it is in Scorpio at
   14:03:12 and in Libra at 14:03:13 UT, in Libra at 18:49:06 and in Scorpio at 18:49:07 UT; Venus is in Libra at
   12:11:15 and in Scorpio at 12:11:16 UT; the chart's `unknownTime.arcs.Me.stations` is one instant within 1 s of
   16:26:00 UT, and the fixture's quoted station instant is in that second and within 1 s of the chart's (the station
   is defined to the second only, §8.2); at that station the derivative of Mercury's longitude (central differences
   over ±600 s and ±1 200 s, extrapolated by Richardson's rule) exceeds the speed by 6e-8 to 1.2e-7 °/d (about
   9e-8 °/d, give or take the speed's noise), and that derivative divided by the change of speed per second (the
   speed's central difference over ±600 s) puts the longitude's turn 30 ms to 55 ms before the station, in the same
   second (§8.2; the engine's speed on the TypeScript side, SWE's on the oracle's); and the engine's Mercury at each
   `quotedLongitudes` instant is within 5e-7° of the fixture's. The app's ΔT §8.2 gives at the working instant, at 00:00
   UT and at 24:00 UT is the engine's, truncated to the millisecond. Every sub-second clock reading of §8.2 is the
   truncation, to its printed decimals, of the engine's instant bisected to 1e-5 s and read on the clock the text names:
   OV-D-02's Venus–Sun crossing (the app's clock and a UT1 clock), OV-D-03's Moon and OV-D-04's Saturn (both clocks);
   the test reads the figures from §8.2's text, so a figure §8.2 rounds fails. OV-D-08's millisecond figures, the three
   crossings (the station has none), are SWE's, whose ΔT differs from the app's that day: each is the engine's crossing
   plus 0.004 s to 0.006 s, and the same second (its truncation is checked against SWE by the oracle's OV-D-08 test,
   `test_state_unknown_time_reentry`, not by the engine).
2. **P-1 rows.** On 317 charts: 300 random known-time charts (instants over the ephemeris range, latitudes −60° to
   66°; each side draws its own with its own seed: TypeScript from 12:00 UT of 1800-02-01 to 12:00 UT of 2399-11-30,
   the civil dates the app accepts (astro-core §1.3), so that every chart's zone date is inside them; the oracle from
   `astro.JD_MIN` + 1 d to `astro.JD_MAX` − 1 d), the reference, second and polar states, and the fourteen charts
   of §8.1 and §8.3 with their own longitudes (OV-P-*, OV-D-06, OV-T-*): 12 rows; §2.2's identities; `lord` in SEVEN;
   with `'lagna'`, `lordHouse` is the house of the lord's sign and `sign` is house h's sign (on a computed chart:
   `houses.houseOf[lord]` and `houses.wholeSign.cuspSigns[h − 1]`), and the occupants of h are the grahas whose sign is
   house h's, in §2.4's order; every graha is an occupant exactly once.
3. **P-2 cycles.** The §3.3 properties: basins partition 1..12; each path starts at h, follows f, ends at its first
   repeat, and its last house is a member of its terminal; members start at their minimum and follow f; kinds by size;
   at least one terminal; at most seven members; terminals sorted by first member.
4. **P-3 rotation.** For each chart, the `'moon'` record equals the `'lagna'` record with every house number h
   replaced by `((h − 1 − δ) mod 12) + 1`, δ = `(bodies.Mo.sign − lagna.sign) mod 12`, and its terminals and exchanges
   re-sorted by §3.3 and §3.4 (signs, lords, counts, occupants and kinds unchanged).
5. **P-4 exchanges = yoga items.** The `yogaKey` of `exchanges` equal, as a set, the keys of the `parivartana.*`
   items of the chart's yoga evaluation (`chart.yogas` on a computed chart; the yoga evaluator on the placed charts;
   INSTRUMENTS-PORT §5.3), on every chart of P-1, under both references; `yogaKey` is never `null` there.
6. **P-5 unknown time.** Over 60 Chennai unknown-time dates (1987-08-01 to 1987-09-29), the field is present exactly
   when no `bodies.<P>.sign` is in `chart.indeterminate`; where present, its `reference` is `'moon'` and the §4.2
   claim holds: the record of known-time charts at 49 instants of the window `[U0, U1)` (`U0 + j(U1 − U0)/48` for
   j = 0..47, and U1 − 1e-9 d, the window being half-open) counted from their Moon has the same fields, `occupants`
   compared as sets. OV-D-08 (item 1) is the case where the signs at the two ends agree and a graha's key is still
   listed.
7. **P-6 trial chart.** `computeChart` with `opts.trialOffsetMs` gives the record of the trial chart's signs
   (`reference: 'lagna'`).
8. **Dump.** `bhavesha-ext` present in every case, with the §7 keys; `test/integration/dump.test.ts`'s row
   `'bhavesha-ext': ['lagna', 'moon']` and its oracle twin's row (ruling 16); the 500-case cross-check at
   0 mismatches with the key. That cross-check is ruling C4's acceptance of the lords (§10 Q7). On every case it
   compares each `houses[].lord` of both records exactly with the other twin's value, and each twin derives its lords
   independently (§7). Each twin's dump test also checks that the lords it dumps are the derived lords. In every case
   the test dumps, for both records, house h's `sign` must be `(R + h − 1) mod 12` and its `lord` must be `LORD[sign]`.
   R is `floor(lon / 30)` of the Lagna (`lagna`) or of the Moon (`moon`), read from the same case's `bodies` section.
   Where the oracle dump prints `bodies` as `null` because that section does not declare the leaves of the case's calc
   patch (the yogas and jaimini patches of `test_dump_settings`, and its ayanāṃśa `RAMAN` patch while
   `core.ayanamsa.mode` is in `astro.PENDING_LEAVES`), the oracle test reads R from the positions `dump.core_dump`
   computes for that case (`astro.positions` under the case's calc patch and ΔT). `LORD` is read from §1's text, not
   from the twin's own table. The tests are `test/bhavesha/dump.test.ts` and, in `oracle/tests/test_bhavesha.py`,
   every `bhavesha-ext` section that `test_dump_section`, `test_dump_settings` and `test_trial_chart` dump, a `null`
   one excepted (the true node's, item 9).
9. **Settings (§4.3).** The variant sweep `oracle/variants/bhavesha.json` cross-checks `bhavesha-ext` under four calc
   patches: ayanāṃśa `RAMAN` and `KRISHNAMURTI`, topocentric positions (each moves signs and the Lagna) and a yogas
   setting (it changes no parivartana key), at 0 mismatches. The true node (`core.nodes.type: 'true'`) is not swept:
   the oracle's `astro.positions` computes the mean node only, so its `bhavesha-ext` is `null` under that patch
   (`test_dump_settings`). The true-node path is therefore checked on the TypeScript side only: on a chart whose true
   and mean Rāhu are in different signs, the record under each node type has P-1's identities against that chart's
   own signs, and the two records differ in the nodes' occupancy.

The oracle's tests 1–6 use its own positions, Lagna, yoga items and unknown-time keys (`oracle/py/unknown_time.py`).

---

## 10. Decisions

| Q | Question | Sources | Label | Decision |
|---|---|---|---|---|
| Q1 | Is a lord "in the 6th, 8th or 12th" counted from the bhāva it rules or from the Lagna? | From the bhāva: PD 15.20 (the bhāva taken as the Lagna), [VERIFIED PD 15.4] (the verse before 15.5: "Mal-fics posited in the 6 th, 8 th and 12 th places counted from the Lagna or other Bhava under consideration cause the destruction of the said Bhava"). No reference named: [VERIFIED PD 15.3] ("Of the Lagna and other Bhavas examined in succession, whichever Bhava has its lord occupying the 8 th place": each bhāva is examined in turn, but the point its 8th is counted from is not named), PD 15.5 (no translator's note under ślokas 4–7). Not about a lord's place: [VERIFIED PD 15.7] lists the planets that destroy a bhāva "during their Dasa periods", among them "the lord of the 8 th house reckoned from the Bhava", a count from the bhāva of a daśā lord (§0). From the Lagna: BPHS-G 13.1–2 ("Should he be in Ari/8th/12th, financial conditions will decline"), 18.2 ("Should Yuvati Lord be in Ari, 8th, or Vyaya, the wife will be sickly"), and BPHS 24's results for placements that are 6th or 8th from the bhāva but not duḥsthānas from the Lagna: 24.21 (the 2nd lord in the 9th, "wealthy"), 24.45 (the 4th lord in the 9th, "dear to one and all"). BPHS-S 11.14–16 (with notes) names the lord's association with the lords of 6, 8, 12, not its place. | **DISPUTED** | **Decision:** `dusthanaFrom` is the count from the bhāva (INSTRUMENTS T1-08's question, "which lords fall 6/8/12 from their own house?"), a count and never a verdict. **Reason:** PD 15.20 and 15.4 count from the bhāva, and 15.3 and 15.5, which name no point, stand in the same chapter between them; T1-08 asks that question; the field names its reference. **Other reading:** from the Lagna, which is `lordHouse ∈ {6, 8, 12}`: kept as the `lordHouse` field itself (the thread's target), no field of its own. OV-T-03 records a case where the two differ. |
| Q2 | Do Rāhu and Ketu rule Aquarius and Scorpio (co-lords)? | JM §1 (co-lords: PVR §9.2, BPHS 47.34–39½; used only where a section says so); Y §1.2 (co-lords never used); BPHS 24 (lords of the bhāvas, the seven) | [VERIFIED JM §1]; decision as Y §1.2 | Single Parāśarī lords; nodes own no sign; T1-08's rule line says `[nodes: no lordship]`. Co-lords would give Scorpio and Aquarius two threads each; not applied. |
| Q3 | Which reference under an unknown birth time? | R-N; BPHS-G 74.5–9 (bhāvas from Candra's rāśi); UT §7 | ruling | §4.1. The Lagna is never assumed (it is undetermined); the Candra lagna only when every sign holds; otherwise no record. |
| Q4 | A cycle of three or more lords: a named relation? | No source read names one; PD 6.32 names the two-lord exchange only | [IMPL] | Kind `'cycle'`, no class and no yoga item; T1-08 draws it as a cycle. |
| Q5 | Bhāva chalit lordship (OV3) | INSTRUMENTS §5 OV3 | SCOPE | Not in this wave; this record is whole-sign only. |
| Q6 | Orders: members from the smallest house in the map's direction; terminals by first member; exchanges in terminal order; occupants by longitude | none | [IMPL] | As §2.4, §3.3, §3.4: one deterministic order for both sides; the occupant order matches the D1 cell. |
| Q7 | INSTRUMENTS-PORT §5.3 asks for a JHora lordship table on 5 charts | Searched 2026-12-11 for a published source that states every bhāva lord's placement for one chart, reading web pages only (no downloads): B.V. Raman, *Astrology for Beginners* (archive.org djvu text; its worked charts discuss only the lords a topic needs, e.g. the 4th, 9th, 3rd and 6th lords of one chart); Raman, *How to Judge a Horoscope* vol. 1 (archive.org djvu text, ch. I–IV; Charts 9 and 11 discuss the Lagna lord and the 1st house only); *Three Hundred Important Combinations* and BPHS-S (one to seven stated entries per chart, §8.1). No JHora or other software printout in the literature could be read without downloading it. Searched again 2026-12-11 (fix round 2), web search for a worked chart that places all twelve lords: the one page found with such a table (ishvaram.com "houses in astrology") is an unattributed web guide whose example chart comes from the site's own calculation engine and whose text the page says is machine-drafted and unreviewed: not a book, an almanac page or a printout cited in the literature, so not used. | ruling C4 | No source read states a complete lordship table, so no complete field is marked published (§8). §8.1 uses nine printed charts whose authors state single entries (lords' placements, own houses, one exchange), marked per house; every other entry is derived, by the spec's working and by each implementation independently. **Ruled** (C4, `docs/plan/SCOPE.md`, 2026-12-12): INSTRUMENTS-PORT §5.3's OV row reads "the lordship entries the authors of nine printed charts state, marked per house (IR-OV §8.1), and `houses[].lord` equal to the derived lords on the 500-case cross-check; no complete published lordship table could be read without downloading (IR-OV §10 Q7)". The cross-check half is §9 item 8. A JHora printout is a download, which needs the user's permission, and C4 does not seek one for this pass (§12 item 4). |

---

## 11. Bench budget

- No new bench line: OV1 and OV2 are computed with the chart (IC §9). The judged figures are IC §14 line 5
  (`computeChart`, `sensitivity: false`, host A, p95 ≤ 15 ms, D36) and line 1 (the BT6 trial chart, p95 ≤ 15 ms),
  which must hold with the seam landed. IC §14 has no line for the unknown-time chart. Measured 2026-12-11 with
  `scripts/bench-host.mjs` (default run, 100 requests a line) on a build of the tree with the seam landed (the engine
  as it stands after fix round 1; fix round 2 changed no engine file), Apple M3 Pro, the machine at load 35.9: line 5
  host p95 12.2 ms (renderer round trip p95 17.1 ms), line 1 host p95 12.5 ms, both within 15 ms (landing evidence
  `irov-fix1/bench.txt`, lines "computeChart without sensitivity" and "1. BT6 trial chart"). The run's other failures
  (the 80-year ledger, main-thread stalls) are not IR-OV's and are listed there.
- The seam's own cost is recorded in the landing evidence, not judged by a wall-time vitest file (the gate's timed
  lane is a fixed list): `chartBhavesha` on the reference chart, 2 000 calls after 200 warm-up calls, p95 per call
  ≤ 0.1 ms (under 1% of the 15 ms chart budget). Measured 2026-12-11 with f read from the rows' `lordHouse` (§3.1,
  fix round 1), three runs interleaved with the earlier f that worked the house out again at each step, the machine at
  load 6: median 5.0–5.6 µs, p95 7.2–16.4 µs, against median 7.3–7.9 µs, p95 10.6–12.7 µs before.
- The unknown-time chart, measured 2026-12-11 (`computeChart` of the `unknownTime` state, `sensitivity: false`, three
  runs of 20 charts after 3 warm-up charts, the machine at load 19–23): `computeChart` median 222–328 ms, p95
  324–364 ms. The bhāveśa seam's share of it: the second `unknown.varying(chart)` call (§6) median 0.26–0.33 ms, p95
  0.42–1.07 ms, and `chartBhavesha` itself median 0.05–0.06 ms, p95 0.09–0.39 ms, so about 0.1 % of the chart's
  median. No change of IC's composition is requested for it: passing the yogas seam's set to this seam would save
  that 0.3 ms only.

---

## 12. Requests (files IR-OV does not own)

1. **IC's contracts test, with IR-OV's landing** (`test/integration/instrument-contracts.test.ts`; INT): the test
   `ChartResult.bhavesha is absent until IR-OV lands (IC §9)` (lines 353–355) fails once the seam lands. Replace it
   with `it('ChartResult.bhavesha is present from IR-OV (IR-OV §4.1)', () => { expect(computeChart(INPUT,
   settings).bhavesha?.reference).toBe('lagna') })`, and in the header comment (line 16) drop "`ChartResult.bhavesha`
   and" so that it names VA2's field only. Applied by INT (fix round 3 found the test `ChartResult.bhavesha is present
   from IR-OV (IR-OV §4.1)` in the tree, passing).
2. **Unknown-time spec** (`docs/spec/unknown-time.md` §7.2, after the "Always flagged" table; INT, answering IC
   §18.9): add "Not keyed: `bhavesha` (IR-OV §4.2). Under an unknown time the record exists only when no
   `bodies.<P>.sign` key is listed, and then every field holds over the window except the order of each house's
   `occupants`, which is the working instant's listing order (ruling R-N), not a fact."
3. **Type comments** (`src/shared/types/instruments.ts`, IC's hub; INT; comments only): `terminals` "members from the
   smallest house in the map's direction; sorted by first member (IR-OV §3.3)"; `paths` "per house h (index h − 1):
   h, f(h), … up to and including the first repeated house (IR-OV §3.2)"; `exchanges` "one per terminal of kind
   'exchange', a < b; yogaKey the chart's `parivartana:X-Y` item key, null only without `yogas` (IR-OV §3.4)".
   Applied by INT (fix round 4 found the three comments in `instruments.ts` and in IC §4).
4. **Plan text** (the lead; ruled, C4): INSTRUMENTS-PORT §5.3's OV row, "JHora lordship table for 5 charts",
   becomes "the lordship entries the authors of nine printed charts state, marked per house (IR-OV §8.1), and
   `houses[].lord` equal to the derived lords on the 500-case cross-check; no complete published lordship table could
   be read without downloading (IR-OV §10 Q7)". This is ruling C4's wording (`docs/plan/SCOPE.md`, Port-C rulings,
   2026-12-12), which closes the item. The lead applies it to the row, because INSTRUMENTS-PORT.md is the lead's
   file. The cross-check half is §9 item 8. A JHora printout is a download, which needs the user's permission, and
   C4 does not seek one for this pass. INSTRUMENTS T1-08's "engine `countFromX`" becomes "engine `countFromHouse`"
   (applied: fix round 4 found T1-08 reading `countFromHouse`).
5. **S17** (informative, no file change now): the count tag is a count from the bhāva (`12th from 3`), never a word of
   harm (§10 Q1); the class word comes from the yoga item named by `yogaKey`, hidden under `reference: 'moon'`; the
   planet table's Owns column reads `houses[].lord`, and under `'moon'` those are houses counted from the Candra lagna,
   which the column must say; T-EQ compares occupants with the D1 cell's grahas (`As` excluded), and under
   `display.labels.order = 'canonical'` the renderer reorders both the same way.
6. **The unknown-time soundness test, with IR-OV's landing** (`test/unknown-time/soundness.test.ts`; INT): the test
   rejects the new top-level field (`top-level field bhavesha has no key family`). Give `bhavesha` a family that
   holds no key (§4.2): add `'bhavesha'` to `KEYED_TOP`; list `bhavesha` among a chart's always-compared facts when
   the chart has the field; and compare it, known-time chart against unknown-time chart, as the record counted from
   the Moon with each house's `occupants` as a set (the extractor `/^bhavesha$/`: the chart's own record when its
   reference is `'moon'`, otherwise `bhaveshaFrom('moon', c.bodies.Mo.sign, c.bodies, chartYogaKeys(c))`). The diff
   is in the landing evidence (`irov/request-soundness.diff`); it claims what §4.2 claims and nothing more. Applied
   by INT (fix round 3 found `KEYED_TOP` listing `bhavesha`, with the `/^bhavesha$/` extractor; 31 of 31 cases pass).
7. **The unknown-time spec's Saturn vector** (`docs/spec/unknown-time.md` §7.2, the rows `vargas.<K>.<P>.sign` and
   `vargas.<K>.<P>.sameAsD1`; INT): both rows give Saturn's Leo ingress on 1980-03-15 as "05:07:40 IST", the UT1
   reading rounded. On the app's clock, truncated as the app writes times, it is 05:07:39 IST (OV-D-04, §8.2), as the
   spec's other rows for that date give it: write "05:07:39 IST" in both rows. Applied by INT (fix round 4 found both
   rows printing 05:07:39 IST).
8. **Plan contract text** (the lead): INSTRUMENTS-PORT §5.4's `BhaveshaResult` still comments `paths` as "per house,
   the hops to its terminal", which is not this record's path (§3.2: for a house on a cycle the path goes once round
   the cycle, as house 3's [3, 10, 4, 3] in OV-P-R11, although the house is zero hops from its terminal), and has no
   comment on `terminals` or `exchanges`. Replace the three with IC §4's comments, word for word: `terminals`
   "members from the smallest house in the map's direction; sorted by first member (IR-OV §3.3)"; `paths` "per house
   h (index h − 1): h, f(h), … up to and including the first repeated house (IR-OV §3.2)"; `exchanges` "one per
   terminal of kind 'exchange', a < b; yogaKey the chart's `parivartana:X-Y` item key, null only without `yogas`
   (IR-OV §3.4)".
