# IR-YO: yoga condition refs, figure templates, labels and facts (YO1 + YO2 + YO3)

Status: spec delta of Wave 2A package IR-YO (phase 2A-1; `docs/plan/INSTRUMENTS-PORT.md` §3, §5.3 row YO1–YO3, §6.5
S13; `docs/plan/INSTRUMENTS.md` T1-09 and §5 YO1, YO2, YO3), written 2026-12-11 before any code. No unit spec under
`docs/spec/` owns these fields: `docs/spec/yogas.md` (Y) owns the catalog and its conditions, not their drawing or
wording. The rules therefore live here. This file is the single source for the TypeScript engine
(`src/engine/yogas/{catalog,dsl,facts,index}.ts`, the new `src/engine/yogas/figures.ts`, `src/engine/dumpExt/yogas.ts`)
and for the independent oracle (`oracle/py/yogas.py` `yogas_ext`). Two programmers who work only from this text and Y
must produce byte-identical `yogas-ext` dumps (§6).

The contract is IC's and does not change here (`docs/spec/redesign/IC.md` §4, §5):

```ts
interface YogaCondition {          // also every condition of a cancellation or modifier record (YogaRuleCheck)
  refs?: { grahas: PlanetId[]; houses: number[]; signs: number[]; from: PlanetId | 'As' | null; count: number | null; role: string | null; veto: boolean }
  label?: string                   // YO3
  fact?: string                    // YO3
}
interface YogaResultItem { figure?: { template: string } }   // YO2
```

The fields are optional in the type so that a chart computed before IR-YO lands still typechecks. Once IR-YO lands,
the engine sets `refs`, `label` and `fact` on every condition (of the item's own rule and of every cancellation), and
`figure` on every item, including absent and undetermined items. The tests assert that they are present (§8). INT
folds this file into `docs/spec/yogas.md` (a new §5.5) and into `docs/ARCHITECTURE.md` ("Extension: yogas-ext", §6
here) in 2B.

Labels, as in Y:
- **[VERIFIED x]**: the cited text was read in this session at the place given.
- **[IMPL]**: an implementation choice where the sources say nothing. §9 records the choice and its reason.
- **DISPUTED**: the sources read disagree. §9 records the **Decision**, its **Reason** and the **Other reading**.
- Vector provenance (§7):
  - **published**: a printed chart and the author's own statement about it;
  - **text**: a rule clause applied to a constructed chart;
  - **derived**: worked by hand in this file, with the working shown.

---

## 0. Sources (citation keys)

| Key | Source | Exact location read (2026-12-11) |
|---|---|---|
| RAMAN-300 | B. V. Raman, *Three Hundred Important Combinations* (Motilal Banarsidass ed.), archive.org `300-important-combinations-b.v.-raman`, djvu text (`archive.org/stream/…/300_important_combinations_b.v._raman_djvu.txt`) | the remarks on Charts 2 (yoga 1), 6 (yoga 3), 8 (yoga 5), 10 (yoga 6), 12 (yoga 7), 20 (yoga 19) and 66 (yogas 118–122) |
| E10b | `test/fixtures/external/E10b.json`: the published charts of the yogas package. Positions were recomputed with pyswisseph (`SIDM_RAMAN` for Raman) from the printed birth data and checked against every placement the author states | vectors E10b-P-R02, -R06, -R08, -R10, -R12, -R20, -R66 (positions and `publishedClaim`); text clauses E10b-T-PV1, -PV2, -VP1, -NB-d, -NB-e, -NB-moon (inputs) |
| Y | `docs/spec/yogas.md`: §1.1 (counting, sets), §1.2 (lords; D, E, X of Neecha-bhanga), §2 (facts and keys), §3.0–§3.16 (conditions, tests, participants), §4 and §4.1 (unknown time), §5.1 (item order), §8 (the dump) | as shipped |
| JM | `docs/spec/jaimini-misc.md` §2.1–§2.4 (exaltation, debilitation, mūlatrikoṇa and own signs; the dignity label algorithm and its precedence), §3.1–§3.3 (the natural, temporal and compound relations), §4.1 (full whole-sign graha drishti) | §2.4 read for the sign sets of §2.2 here; §3.1–§3.3 for the relations §7.1 works |
| T1-09 | `docs/plan/INSTRUMENTS.md` T1-09 "Yoga Figures": figure, badges, per-family templates, clause table, accessibility, tests; §5 rows YO1–YO3 | the requirement this package serves |
| PORT | `docs/plan/INSTRUMENTS-PORT.md` §5.3 row YO1–YO3 (acceptance: refs and labels for the Raman yogas on 5 charts; every condition has refs; `yogas-ext` extended); §6.5 S13 (unit tests: lit, dashed, badges, hatched; T-FAIL a clause without refs; performance) | |
| S2 | `docs/spec/redesign/S2.md` §6.4 (condition labels), §6.5 (cancellation labels), §12 R10 (labels move to the engine), R16 (per-condition varies, specified and built here, §4.4) | the label wording mirrored by §4.1; the varies fields of §4.4 |
| LBL | `src/shared/constants/labels.ts` `POINT_NAMES[*].english`, `SIGN_NAMES[*].english`, `DIGNITY_NAMES[*].english` (display §2.5) | the English names of §1 and the dignity words of §4.2 |
| SKY | `docs/spec/redesign/IR-SKY.md` §5.4 (the shared `houseFrom(xSign, rSign)`), §12 R4 (addressed to IR-YO) | |
| IN-yoga | `docs/spec/redesign/IN-yoga.md` §5 (S13's spoken lines of the Yoga Figures card) | the line §4.2's clause sentences join |

The Rāja and Dhana pairs, the Neecha-bhanga clauses and the other rules are Y's, with Y's verses (BPHS 36.3–6,
37.5–13, 38.1, 41.28, 75.1–2; PD 6.14, 6.32, 6.57, 7.26–29; BJ 13.3–4; RAMAN-300 yogas 1, 6, 24). None was re-read for
this file. Nothing here changes a rule, a condition, a value, `pass`, `present`, the participants or an item list. IR-YO
only describes each evaluated condition.

What the published charts give this package ([VERIFIED RAMAN-300] at the places above; paraphrased, as E10b's
`publishedClaim` records them):
- **Chart 2**: Gajakesari. Jupiter is in a neutral sign, with no association. "Neutral" is also the default
  (`relationshipMode = panchadha`) compound value, but it does not verify that rule: see Chart 12.
- **Chart 6**: Anaphā. Jupiter and Saturn are in the 12th from the Moon. Jupiter is debilitated, and its debility is
  cancelled because Saturn is in a kendra from the Lagna.
- **Chart 8**: a typical Kemadruma. No graha is on either side of the Moon, and none is in a kendra from the Lagna or
  from the Moon.
- **Chart 10**: Chandra-Maṅgala, in Scorpio, the 9th from the Lagna. Mars is in its own sign, and the Moon is
  debilitated.
- **Chart 12**: Adhi. Venus is 7th from the Moon and Jupiter 8th. Raman adds that Jupiter is "in an inimical house".
  This disagrees with the default `relationshipMode = panchadha`, which gives Jupiter in Libra the compound value
  neutral: Venus is Jupiter's natural enemy, and Venus in Virgo, the 12th from Libra, is its temporal friend. Raman's
  word matches the natural (`naisargika`) relation alone. On Chart 2, though, the natural relation gives Jupiter in
  Gemini an enemy (Mercury) and Raman says neutral. His relation scheme is therefore neither of the two settings, and
  neither statement is cited as corroboration of the dignity algorithm (§7.1 YO-P-R02, YO-P-R12).
- **Chart 20**: Haṃsa. Jupiter is in his own sign in the 10th from the Lagna, joined by the lords of the Lagna, the 5th
  and the 9th.
- **Chart 66**: Dhana. Mars, lord of the 2nd, and Mercury, lord of the 9th, are in the 11th with the Sun, lord of the
  11th.

Each statement locates one condition's grahas and bhāvas, or words its fact, and §7 asserts it. The one exception is
Chart 12's "inimical house": §7.1 asserts the engine's default value beside it and records the disagreement.

---

## 1. Conventions (normative)

- **Grahas.** `CANON = Su Mo Ma Me Ju Ve Sa Ra Ke` (Y §1.1). Every graha list here is in CANON order, without
  duplicates.
- **Signs.** `SignIndex` 0..11, Aries = 0. `sign(P)` is the chart's own D1 sign of P (`YogaFacts.sign`). `λ` is the D1
  Lagna sign (`YogaFacts.lagnaSign`). This file never computes a sign from a longitude.
- **Bhāva of a sign**, counted from the Lagna: `bh(s) = houseFrom(s, λ) = ((s − λ) mod 12) + 1`. `mod` returns
  0..11, so the result is 1..12. This is the shared count (SKY §5.4, same argument order) and Y §1.1's counting.
- **The n-th sign from a reference R** (R a graha or `La`, the Lagna): `nth(n, R) = (sign(R) + n − 1) mod 12`, where
  `sign(La) = λ`.
- **A set of bhāvas from R**: `B(R, H) = sorted { bh(nth(n, R)) : n ∈ H }`. For example, `B(La, KENDRA) = [1, 4, 7, 10]`.
- **References in output.** `R* = 'As'` for `La` (IC's spelling of the Lagna point), and `R* = R` for a graha.
- **Lists.** Every list of houses (1..12) and of signs (0..11) in a `refs` is ascending, without duplicates.
- **Sets** (Y §1.1):
  - `TARA = Ma Me Ju Ve Sa`, `SEVEN = Su … Sa`, `SEVEN_NOT_MO = Su Ma Me Ju Ve Sa`, `ALL` = the nine;
  - `KENDRA = 1 4 7 10`, `TRIKONA = 1 5 9`, `DUSTHANA = 6 8 12`.
- **Sign tables** (JM §2.1–§2.2):
  - `EXALT`: Su 0, Mo 1, Ma 9, Me 5, Ju 3, Ve 11, Sa 6.
  - `DEBIL[P] = (EXALT[P] + 6) mod 12`.
  - `OWN`: Su {4}, Mo {3}, Ma {0, 7}, Me {2, 5}, Ju {8, 11}, Ve {1, 6}, Sa {9, 10}.
  - `MT_SIGN`: Su 4, Mo 1, Ma 0, Me 5, Ju 8, Ve 6, Sa 10.
- **English names** (LBL; used in every `label` and `fact`):
  - `N(Su) = "the Sun"`, `N(Mo) = "the Moon"`, `N(Ma) = "Mars"`, `N(Me) = "Mercury"`, `N(Ju) = "Jupiter"`,
    `N(Ve) = "Venus"`, `N(Sa) = "Saturn"`, `N(Ra) = "Rāhu"`, `N(Ke) = "Ketu"`, `N(La) = "the Lagna"`.
  - `SIGN(s)` = `Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces` for s = 0..11.
- **Strings.**
  - **Capital.** `Cap(t)` uppercases the first character of t and leaves the rest as written. It is applied once, to
    the whole finished string: "the Moon in …" becomes "The Moon in …", and "Jupiter and the Moon …" keeps its
    lowercase "the".
  - **Ordinals**, in labels only: `ord(n)` = `1st 2nd 3rd 4th 5th 6th 7th 8th 9th 10th 11th 12th`.
  - **Ordinal lists**: `ords([a, …, z])` joins the ordinals with ", " and the last with " or " ("6th, 8th or 12th",
    "3rd, 6th, 8th or 12th"). There is no Oxford comma.
  - **Graha lists**, in facts: `L([p])` = `N(p)`, `L([p, q])` = `N(p) + " and " + N(q)`, and `L([p1 … pk])` for k ≥ 3
    = `N(p1) + ", " + … + N(pk−1) + " and " + N(pk)`.
  - **Numbers** in facts are cardinal Latin digits with no padding ("house 10").
  - **Encoding.** Strings are Unicode NFC. The only non-ASCII characters used are ā U+0101, ū U+016B, ṃ U+1E43, ṇ U+1E47,
    ś U+015B (in "tārāgraha", "navāṃśa", "Rāhu", and "mūlatrikoṇa" of S2's Mahāpuruṣa label) and ’ U+2019 (the
    possessive, "Jupiter’s", "Mars’s", "the Moon’s"). A spoken line folds the marks (§4.2).

---

## 2. YO1: `refs`

### 2.1 Common fields

- `veto` is `true` exactly for the conditions inside `cancellations[]` (and inside `modifiers[]`, which is empty in
  `core@1`). It is `false` for every condition of an item's own rule.
- A condition's **test** is the pass test of Y §3, with a folded `not`:
  - `∈ H` and `∉ H` (`houseFrom`);
  - `≥ 1` and `= 0` (a graha list);
  - `only benefics` (Y §3.9's natureSet: non-empty, and every member a natural benefic);
  - `= v` and `≠ v`;
  - `always` (a lordship read as a value).

  §2.4 lists the test of every condition of `core@1`.
- `from` is set only for the counted facts `houseFrom`, `grahasIn` and `grahasInKendra`, where it is `R*`. It is `null`
  for every other fact.
- `count` is "the house counted from `from`". It is the value v of `houseFrom` (`null` when v is `null`) and the n of
  `grahasIn`. It is `null` for every other fact.

### 2.2 By fact and test

`v` is the condition's value. `L` is a graha-list value. `bhX` is `bh(sign(X))`.

| Fact (Y §2) | Test | `grahas` | `houses` | `signs` | `role` |
|---|---|---|---|---|---|
| `houseFrom(X,R)`, X a graha, v ≠ null | `∈ H` | `[X]` | `B(R, H)` | `[]` | `null` |
| `houseFrom(X,R)`, X a graha, v ≠ null | `∉ H` | `[X]` | `[]` | `[]` | `null` |
| `houseFrom(X,R)`, v = null (X = R, or X is `none`) | any | `[X]`, or `[]` for `none` | `[]` | `[]` | `null` |
| `grahasIn(n,R,SET)` | `≥ 1` | `L` | `[bh(nth(n, R))]` | `[]` | `null` |
| `grahasIn(n,R,SET)` | `= 0` | `L` | `[bh(nth(n, R))]` | `[]` | `'none'` |
| `grahasIn(n,R,SET)` | `only benefics` | `L` | `[bh(nth(n, R))]` | `[]` | `'onlyBenefic'` |
| `grahasInKendra(R,SET)` | `≥ 1` | `L` | `B(R, KENDRA)` | `[]` | `'occupied'` |
| `grahasInKendra(R,SET)` | `= 0` | `L` | `B(R, KENDRA)` | `[]` | `'none'` |
| `dignity(X)` | `∈ K` | `[X]` | `[]` | `S(X, K)` (below) | `'dignity'` |
| `dignity(X)` | `∉ K` | `[X]` | `[]` | `[]` | `'dignity'` |
| `combust(X)` | `= true`, `≠ true` | `[X]` | `[]` | `[]` | `'combust'` |
| `nature(X)` | `= v` | `[X]` | `[]` | `[]` | `'nature'` |
| `beneficsConjunct(X)` | `≥ 1` | `[X] ∪ L` | `[bhX]` | `[]` | `'conjunct'` |
| `beneficsFullAspect(X)` | `≥ 1` | `[X] ∪ L` | `[bhX]` | `[]` | `'aspect'` |
| `sameSign(A,B)` | `= true` | `[A, B]` | v true: `[bhA]`; v false: `[bhA, bhB]` | `[]` | `'conjunct'` |
| `fullAspect(A,B)` | `= true` | `[A, B]` | `[bhB]` (the aspected bhāva) | `[]` | `'aspect'` |
| `mutualFullAspect(A,B)` | `= true` | `[A, B]` | `[bhA, bhB]` | `[]` | `'aspect'` |
| `exchange(A,B)` | `= true` | `[A, B]` | `[bhA, bhB]` | `[]` | `'exchange'` |
| `d9Sign(X)` | `= EXALT[X]` | `[X]` | `[]` | `[EXALT[X]]` | `'navamsha'` |
| `lordOf(h)` | `always` | `[v]` | `[h]` | `[]` | `'lord'` |
| `housesRuled(X)` | `always` | `[X]` | the qualifying lordships, §2.3 | `[]` | `'lord'` |

The table is applied as follows:
- **Normalisation.** Every list is then put in CANON or ascending order without duplicates. For example, `[bhA, bhB]`
  becomes one bhāva when A and B share a sign.
- **Roles.** The `role` values form a closed set of ASCII ids: `none occupied onlyBenefic dignity combust nature
  conjunct aspect exchange navamsha lord`.
- **`S(X, K)`** is the sorted union, over the dignity keys k ∈ K, of the signs where X's D1 dignity label can be k
  (JM §2.4):
  - `exalted` gives `{EXALT[X]}`;
  - `moolatrikona` gives `{MT_SIGN[X]}`;
  - `own` gives `OWN[X]`;
  - `debilitated` gives `{DEBIL[X]}`;
  - the relational keys (`greatFriend` … `greatEnemy`) give `∅`.

  The label table gives the sign sets. The degree ranges inside a sign (the mūlatrikoṇa range, the Moon's and
  Mercury's split exaltation) only decide which of the listed keys applies. Every sign of `EXALT[X] ∪ OWN[X] ∪
  {MT_SIGN[X]}` gives one of `exalted`, `moolatrikona` or `own` (JM §2.4 precedence; the mūlatrikoṇa sign is an own or
  exaltation sign for each of the seven). So for the two positive dignity tests of `core@1`, `pass ⇔ sign(X) ∈ signs`
  (§2.5).
- **What `signs` holds depends on the role.** For role `dignity`, `signs` are rāśi (D1) signs: `S(X, K)`, the signs
  where X would satisfy the clause in the D1 chart. For role `navamsha`, `signs` are navāṃśa (D9) signs: `[EXALT[X]]`,
  the D9 sign the clause asks for, and `pass ⇔ d9Sign(X) ∈ signs` (§2.5 Y3). A navamsha ref's sign is not a place on
  the D1 chart: on YO-P-R06 Jupiter stands in Capricorn in the rāśi, its D9 sign is Gemini, and its ref's `signs` is
  `[3]` (Cancer, its exaltation sign) (§3.2).
- **`rasiAspect`** (Y §2, defined but read by no `core@1` condition) has no `refs` rule. An evaluation that meets it
  is a programming error and throws, as a malformed fact does (`checkFact`). A catalog that reads it needs a spec delta
  here first.

### 2.3 The lordships of a Rāja or Dhana pair

For item `raja:A-B` the family sets are `(P, Q) = (KENDRA, TRIKONA)`. For `dhana:A-B` they are `(P, Q) = ({2, 11},
{1, 5, 9})` (Y §3.12, §3.13).

1. Let `rA = housesRuled(A)` and `rB = housesRuled(B)`. These are the values of `lordshipA` and `lordshipB`: the houses
   each graha rules from the Lagna, ascending (Y §1.2).
2. Let `o1 = (rA ∩ P ≠ ∅) ∧ (rB ∩ Q ≠ ∅)` (A on the P side) and `o2 = (rA ∩ Q ≠ ∅) ∧ (rB ∩ P ≠ ∅)` (A on the Q side).
3. Then:
   - `houses(lordshipA) = sorted((o1 ? rA ∩ P : ∅) ∪ (o2 ? rA ∩ Q : ∅))`
   - `houses(lordshipB) = sorted((o1 ? rB ∩ Q : ∅) ∪ (o2 ? rB ∩ P : ∅))`

An emitted pair always has `o1 ∨ o2` (Y §3.12 `lordPairs`), so both lists are non-empty. A lordship that makes neither
side of the pair is not listed: for Rāja, the 12th of a kendra lord, or a duḥsthāna of a trikoṇa lord. The value still
lists it (§9 D5).

### 2.4 The conditions of `core@1`: fact, test and label

The columns are:
- placeholders, as in S2 §6.4:
  - `{X}` is the graha of the row's fact;
  - `{A}`, `{B}` are the grahas of the key (`raja:A-B`, `dhana:A-B`, `parivartana:A-B`);
  - `{P}` is the key's graha (`neechabhanga:P`);
  - `{D}`, `{E}`, `{Xc}` are Y §1.2's dispositor, exaltation-sign lord and graha exalted in P's debilitation sign;
  - `{h}` is the argument of `lordOf(h)`;
  - `{L}` is the value of the item's `lord` condition;
- `R` is the counted reference;
- the label is built by §4.1 from the template shown.

| Catalog ids | Condition | Fact | Test | Label template |
|---|---|---|---|---|
| `mahapurusha.*` (X = Ma, Me, Ju, Ve, Sa) | `dignity` | `dignity(X)` | `∈ {exalted, moolatrikona, own}` | `{X} in own, mūlatrikoṇa or exaltation sign` |
| | `kendraFromLagna` | `houseFrom(X,La)` | `∈ KENDRA` | `{X} in a kendra from the Lagna` |
| `gajakesari` (`bphs-36.3`) | `kendraFromLagna` | `houseFrom(Ju,La)` | `∈ KENDRA` | `{Ju} in a kendra from the Lagna` |
| | `kendraFromMoon` | `houseFrom(Ju,Mo)` | `∈ KENDRA` | `{Ju} in a kendra from {Mo}` |
| | `beneficConjunct` | `beneficsConjunct(Ju)` | `≥ 1` | `A benefic with {Ju}` |
| | `beneficAspect` | `beneficsFullAspect(Ju)` | `≥ 1` | `A benefic aspecting {Ju}` |
| | `notDebilitated` | `dignity(Ju)` | `∉ {debilitated}` | `{Ju} not debilitated` |
| | `notCombust` | `combust(Ju)` | `≠ true` | `{Ju} not combust` |
| | `notEnemySign` | `dignity(Ju)` | `∉ {enemy, greatEnemy}` | `{Ju} not in an inimical sign` |
| `gajakesari` (`moon-kendra`) | `kendraFromMoon` | `houseFrom(Ju,Mo)` | `∈ KENDRA` | `{Ju} in a kendra from {Mo}` |
| `sunapha`, `anapha`, `durudhara` (R = Mo); `vesi`, `vasi`, `ubhayachari` (R = Su) | `second` | `grahasIn(2,R,TARA)` | `≥ 1` | `A tārāgraha in the 2nd from {R}` |
| | `twelfth` | `grahasIn(12,R,TARA)` | `≥ 1` | `A tārāgraha in the 12th from {R}` |
| | `secondEmpty` | `grahasIn(2,R,TARA)` | `= 0` | `No tārāgraha in the 2nd from {R}` |
| | `twelfthEmpty` | `grahasIn(12,R,TARA)` | `= 0` | `No tārāgraha in the 12th from {R}` |
| `kemadruma` (`bphs-37.11`; `bj-13.3` has the middle two only) | `moonSignEmpty` | `grahasIn(1,Mo,TARA)` | `= 0` | `No tārāgraha with {Mo}` |
| | `secondEmpty` | `grahasIn(2,Mo,TARA)` | `= 0` | `No tārāgraha in the 2nd from {Mo}` |
| | `twelfthEmpty` | `grahasIn(12,Mo,TARA)` | `= 0` | `No tārāgraha in the 12th from {Mo}` |
| | `kendraFromLagnaEmpty` | `grahasInKendra(La,SEVEN_NOT_MO)` | `= 0` | `None of the seven grahas but {Mo} in a kendra from the Lagna` |
| cancellation `kemadruma.cancel.moonConjunct` | `moonConjunct` | `grahasIn(1,Mo,TARA)` | `≥ 1` | `A tārāgraha with {Mo}` |
| cancellation `kemadruma.cancel.kendraFromLagna` | `kendraFromLagna` | `grahasInKendra(La,TARA)` | `≥ 1` | `A tārāgraha in a kendra from the Lagna` |
| cancellation `kemadruma.cancel.kendraFromMoon` | `kendraFromMoon` | `grahasInKendra(Mo,TARA)` | `≥ 1` | `A tārāgraha in a kendra from {Mo}` |
| `adhi` | `jupiter` | `houseFrom(Ju,Mo)` | `∈ {6,7,8}` | `{Ju} in the 6th, 7th or 8th from {Mo}` |
| | `venus` | `houseFrom(Ve,Mo)` | `∈ {6,7,8}` | `{Ve} in the 6th, 7th or 8th from {Mo}` |
| | `mercuryMalefic` | `nature(Me)` | `= malefic` | `{Me} a malefic, so not required` |
| | `mercury` | `houseFrom(Me,Mo)` | `∈ {6,7,8}` | `{Me} in the 6th, 7th or 8th from {Mo}` |
| `amala` | `tenthFromLagna` | `grahasIn(10,La,ALL)` | `only benefics` | `The 10th from the Lagna occupied, by benefics only` |
| | `tenthFromMoon` | `grahasIn(10,Mo,ALL)` | `only benefics` | `The 10th from {Mo} occupied, by benefics only` |
| `sakata` | `moonFromJupiter` | `houseFrom(Mo,Ju)` | `∈ {6,8,12}` | `{Mo} in the 6th, 8th or 12th from {Ju}` |
| cancellation `sakata.cancel.moonKendraFromLagna` | `moonKendraFromLagna` | `houseFrom(Mo,La)` | `∈ KENDRA` | `{Mo} in a kendra from the Lagna` |
| `chandraMangala` | `conjunct` | `sameSign(Mo,Ma)` | `= true` | `{Mo} and {Ma} in one sign` |
| `budhaditya` | `conjunct` | `sameSign(Su,Me)` | `= true` | `{Su} and {Me} in one sign` |
| `raja`, `dhana` | `lordshipA` | `housesRuled(A)` | `always` | `Houses {A} rules` |
| | `lordshipB` | `housesRuled(B)` | `always` | `Houses {B} rules` |
| | `conjunct` | `sameSign(A,B)` | `= true` | `{A} and {B} in one sign` |
| | `mutualAspect` | `mutualFullAspect(A,B)` | `= true` | `{A} and {B} in mutual full aspect` |
| | `exchange` | `exchange(A,B)` | `= true` | `{A} and {B} in exchange` |
| `viparita.harsha` (h = 6), `.sarala` (8), `.vimala` (12) | `lord` | `lordOf(h)` | `always` | `Lord of the {ord(h)}` |
| | `lordInDusthana` | `houseFrom(L,La)` | `∈ {6,8,12}` | `{L} in the 6th, 8th or 12th` |
| `neechabhanga` | `debilitated` | `dignity(P)` | `∈ {debilitated}` | `{P} debilitated` |
| | `a.lagna` / `a.moon` | `houseFrom(D,La)` / `houseFrom(D,Mo)` | `∈ KENDRA` | `Dispositor {D} in a kendra from the Lagna` / `… from {Mo}` |
| | `b.lagna` / `b.moon` | `houseFrom(E,La)` / `houseFrom(E,Mo)` | `∈ KENDRA` | `{E}, lord of {P}’s exaltation sign, in a kendra from the Lagna` / `… from {Mo}` |
| | `c.lagna` / `c.moon` | `houseFrom(Xc,La)` / `houseFrom(Xc,Mo)`, `Xc` = `none` for P = Mo | `∈ KENDRA` | `{Xc}, exalted in {P}’s debilitation sign, in a kendra from the Lagna` / `… from {Mo}`; with `none`: `A graha exalted in {P}’s debilitation sign, in a kendra from the Lagna` / `… from {Mo}` |
| | `d` | `fullAspect(D,P)` | `= true` | `Dispositor {D} aspecting {P}` |
| | `e` | `d9Sign(P)` | `= EXALT[P]` | `{P} in its exaltation sign in the navāṃśa` |
| | `f` | `exchange(P,D)` | `= true` | `{P} and its dispositor {D} in exchange` |
| `parivartana.dainya` | `exchange` | `exchange(A,B)` | `= true` | `{A} and {B} exchange signs` |
| | `dusthanaA` / `dusthanaB` | `houseFrom(A,La)` / `houseFrom(B,La)` | `∈ {6,8,12}` | `{A} in the 6th, 8th or 12th` / `{B} …` |
| `parivartana.khala` | `exchange` | as above | | as above |
| | `noDusthanaA` / `noDusthanaB` | `houseFrom(A,La)` / `houseFrom(B,La)` | `∉ {6,8,12}` | `{A} not in the 6th, 8th or 12th` / `{B} …` |
| | `thirdA` / `thirdB` | `houseFrom(A,La)` / `houseFrom(B,La)` | `∈ {3}` | `{A} in the 3rd` / `{B} in the 3rd` |
| `parivartana.maha` | `exchange` | as above | | as above |
| | `mahaA` / `mahaB` | `houseFrom(A,La)` / `houseFrom(B,La)` | `∉ {3,6,8,12}` | `{A} not in the 3rd, 6th, 8th or 12th` / `{B} …` |

The fact column is Y §3's, with Y's argument order (`exchange(P,D)` names P first). The oracle reads each condition's
test from this table by (family, condition id). The TypeScript engine reads it from the condition's DSL node. Both
must agree with the table.

### 2.5 Identities (asserted over every evaluated condition, §8)

- **Y1 (counted, `∈ H`).** `count = v`. `pass ⇔ v ≠ null ∧ bh(sign(X)) ∈ houses`. `|houses| = |H|` when `v ≠ null`;
  `houses = []` when `v = null` (§2.2).
- **Y2 (graha list: `grahasIn`, `grahasInKendra`).**
  - For `≥ 1` tests: `pass ⇔ grahas ≠ []`. For `= 0` tests: `pass ⇔ grahas = []`.
  - `grahas` equals the value, as a set.
  - Every member g has `bh(sign(g)) ∈ houses`.
  - `beneficsConjunct(X)` and `beneficsFullAspect(X)` are not graha lists in this sense: their `grahas` is `[X] ∪ v`,
    so their `≥ 1` test reads `pass ⇔ |grahas| ≥ 2`.
- **Y3 (`signs`).** For `dignity(X)` under a positive test: `pass ⇔ sign(X) ∈ signs`, the D1 sign. For `d9Sign(X)`:
  `pass ⇔ v ∈ signs`, where v, the value, is X's D9 sign (§2.2, what `signs` holds by role).
- **Y4 (`sameSign`).** `pass ⇔ |houses| = 1`.
- **Y5 (participants).** Every participant of an item appears in `grahas` or `from` of some passing condition of that
  item's own rule. This holds for every family of `core@1` by Y §3's participant terms. For example, Gajakesari's
  Moon is the `from` of `kendraFromMoon`, and the flank yogas' Moon or Sun is the `from` of `second` or `twelfth`.
  S13's T-FAIL "a participant missing from the chart's bodies" therefore cannot be caused by refs.
- **Y6 (veto).** `veto ⇔` the condition is in `cancellations[]`.

---

## 3. YO2: `figure.template`

### 3.1 The template of each catalog id

| Catalog ids (Y §3.2) | `template` | Why these share a figure |
|---|---|---|
| `mahapurusha.ruchaka`, `.bhadra`, `.hamsa`, `.malavya`, `.sasa` | `mahapurusha` | one rule over five grahas (BPHS 75.1–2): a graha in its own or exaltation sign, in a kendra from the Lagna |
| `gajakesari` | `gajakesari` | Jupiter in a kendra from the Lagna or the Moon (BPHS 36.3–4; RAMAN-300 yoga 1) |
| `sunapha`, `anapha`, `durudhara`, `vesi`, `vasi`, `ubhayachari` | `flank` | the 2nd and 12th from the Moon (BPHS 37.7–10) or from the Sun (BPHS 38.1), one geometry; BJ 13.4 counts Sunaphā, Anaphā and Durudharā together |
| `kemadruma` | `kemadruma` | the Moon's sign, its 2nd and 12th, and the kendras empty (BPHS 37.11–13; BJ 13.3) |
| `adhi` | `adhi` | benefics in the 6th, 7th and 8th from the Moon (BPHS 37.5) |
| `amala` | `amala` | the 10th from the Lagna or the Moon (BPHS 36.5–6) |
| `sakata` | `sakata` | the Moon from Jupiter (PD 6.14) |
| `chandraMangala`, `budhaditya` | `conjunction` | two named grahas in one sign (RAMAN-300 yogas 6 and 24) |
| `raja`, `dhana` | `lordPair` | two lords and their association (BPHS 41.28; Y §3.13's pair table) |
| `viparita.harsha`, `.sarala`, `.vimala` | `viparita` | a duḥsthāna lord in a duḥsthāna (PD 6.57) |
| `neechabhanga` | `neechabhanga` | a debilitated graha and the grahas that cancel it (PD 7.26–29) |
| `parivartana.maha`, `.khala`, `.dainya` | `parivartana` | two lords in each other's sign (PD 6.32) |

- **When it is set.** `figure.template` is set on every item, present or absent, applicable or undetermined, and
  depends on the catalog id alone. It does not depend on the `ruleVariant`: the two Gajakesari and two Kemadruma
  variants share their family's figure.
- **Completeness.** The twelve ids `mahapurusha gajakesari flank kemadruma adhi amala sakata conjunction lordPair
  viparita neechabhanga parivartana` are all the templates of `core@1`. Every id of `CORE_1_IDS` has exactly one.
- **Families.** Each template groups the families T1-09's per-family list names: Mahāpuruṣa, Gajakesari, Rāja and
  Dhana, Parivartana, Nīcabhaṅga, Kemadruma, Śakaṭa and Budhāditya; Budhāditya shares `conjunction` with
  Chandra-Maṅgala. The marks of every template are §3.2's, derived from `refs` over the drawn clauses: a badge naming
  the absent set, never `empty`; Gajakesari's one badge per drawn clause with a count or a role (§3.2); a present Rāja
  or Dhana's qualifying lordships lit; a present Kemadruma's bhāvas of its passing clauses lit. T1-09's per-family
  list predates SCOPE C94: it gives Gajakesari one badge per clause ("seven under `bphs-36.3`"), and the lead amends
  it to §3.2's drawn clauses at the 2B fold (§11 R4). Until then, §3.2 decides.

### 3.2 The marks a figure draws (derived from `refs`; normative for S13)

The figure is a pure function of the item's fields. These are T1-09's rules and PORT §6.5's States, as SCOPE C94
amends them, stated over the fields.

**The drawn clauses** (SCOPE C94). A group of the item's own conditions (Y §3: conditions with one `group` are OR-ed,
the groups AND-ed) **holds** when one of its conditions has `pass = true`, and **fails** when none has. The figure
draws:
- of an item with `present = true`, its own conditions with `pass = true`;
- of an item with `present = false`, the own conditions of the groups that fail (each of them has `pass = false`).

A failing alternative of a group that holds is drawn in neither case. It is not a reason an absent yoga is absent,
and it is no part of why a present one is present (on E2E Ananya, Gajakesari's `kendraFromLagna` fails while its
`kendra` group holds through `kendraFromMoon`, Jupiter in house 10 from the Moon). Every group of a present item
holds, so a present item draws no failing clause. The conditions card keeps every clause in its groups (IN-yoga).

| Mark | Defined as |
|---|---|
| ringed grahas | `participants` |
| lit bhāvas | `present = true`: `∪ refs.houses` over the drawn clauses (all pass); `present = false`: none |
| dashed bhāvas | `present = false`: `∪ refs.houses` over the drawn clauses (all fail); `present = true`: none |
| badges | one per drawn clause with `count ≠ null` or `role ≠ null`, in that condition's bhāvas or by its grahas |
| hatched bhāvas (when that cancellation's row is selected) | `∪ refs.houses` over the conditions of the selected cancellation (`veto = true`). The hatch has a shape for each result of that cancellation's `applies` (IN-yoga §13.1, §13.7): `true`, it applies (a present item) or holds (an absent one), the hatch is drawn whole; `false`, it is drawn broken (the same lines dashed), keyed `broken hatch: a cancellation that does not apply` (`does not hold` on an absent item), so the step's word is never the only signal |
| dotted, caution | every mark of an item with `applicable = 'undetermined'` |

- **Absent items.** PORT §6.5 States, as SCOPE C94 amends it: an absent yoga's figure draws, steps and speaks only
  the failing clauses of the groups that fail, dashed. A passing clause of an absent item draws nothing (an absent
  Gajakesari whose `kendraFromLagna` passes lights no kendra), and neither does a failing alternative of a group that
  holds. An undetermined item is absent or present as at the working moment (Y §4), its groups hold or fail as at
  that moment, and its marks are dotted.
- **Present items.** A present item draws its passing clauses only, so none of its bhāvas is dashed by its own rule
  (before C94, CHART1's Rāja Ma–Ve lit bhāva 2 by its `conjunct` clause and dashed it by its failing `mutualAspect`
  and `exchange`).
- **A clause with no place.** A condition whose `refs.houses` and `refs.signs` are empty and whose `count` and `role`
  are null has no mark in the figure. `refs.grahas` alone draws nothing: the rings are the participants, a badge needs
  a count or a role, and lit, dashed and hatched need bhāvas. In `core@1` these are exactly the conditions whose value
  is null (§5):
  - Neecha-bhanga's `c.lagna` and `c.moon` for P = Mo, whose graha is `none` (`houseFrom(none,·)`; §5 `none`);
  - a graha counted from itself (§5 Self-reference), which in `core@1` is only `houseFrom(Mo,Mo)`: Neecha-bhanga's
    `b.moon` for P = Ju (E = Mo; YO-P-R06) and `a.moon` for P = Ma (D = Mo). No other condition counts a graha from
    itself: every other `houseFrom` of the catalog counts from the Lagna, or counts one named graha from another.

  Where the figure draws such a clause (the drawn clauses, above), it is listed under the chart in words (its `fact`
  and its result), as T1-09 lists a clause for which no place is left, and it counts as drawn for the rule line's
  check `every clause drawn`. §8 (b) asserts that the set of no-place conditions over the sample is exactly these.
- **Signs draw no mark of their own.** No mark above reads `refs.signs`. If S13 marks them (a sign the clause asks
  for), it marks a `dignity` ref's signs on the rāśi chart only, and never marks a `navamsha` ref's signs on the D1
  chart: those are navāṃśa signs (§2.2, what `signs` holds by role).
- **Overlaps.** An item's lit and dashed sets never meet: a present item dashes nothing and an absent one lights
  nothing. A hatched bhāva can be lit or dashed as well. How a hatch is drawn over the other two is S13's choice. The
  sets above are not reduced.
- **No astrology in the renderer.** The renderer forms these unions, and finds the groups that hold from the
  conditions' `group` and `pass` fields, and nothing else. It never counts houses, reads a lordship or decides a sign
  (D24).
- **Badge words.** Badge words are S13's copy. A role `none` badge names the set that is absent (for example "no
  tārāgraha") and never says "empty". T1-09's word "empty" is wrong for this rule (§9 D3).

---

## 4. YO3: `label` and `fact`

### 4.1 `label`: the condition in words

`label` is the requirement, the same for every chart. It is produced as follows:
1. Take the row's template from §2.4.
2. Replace each placeholder by `N(·)` and each `{ord(h)}` by `ord(h)`.
3. Apply `Cap`.

Examples:
- `{Mo} in the 6th, 8th or 12th from {Ju}` gives "The Moon in the 6th, 8th or 12th from Jupiter".
- `Houses {A} rules` on `dhana:Su-Me` gives "Houses the Sun rules".
- `{E}, lord of {P}’s exaltation sign, in a kendra from {Mo}` on `neechabhanga:Ju` (E = Mo) gives "The Moon, lord of
  Jupiter’s exaltation sign, in a kendra from the Moon".

It is exactly the English plain text of S2 §6.4 and §6.5, with Latin ordinals (`plainText(parts, 'latin')` of
`src/renderer/src/model/yogas.ts`; S2 R10). It holds neither S2's row titles (tooltips) nor its run styling. Those
stay with the renderer (§11 R3).

A label is a function of (catalog id, condition id, fact key) alone, with one exception. Neecha-bhanga's labels also
read `{P}`, the key's graha, and one fact key serves two keys: E = Venus is the lord of the Moon's exaltation sign
(Taurus) and of Saturn's (Libra), so `b.lagna` on `houseFrom(Ve,La)` reads "Venus, lord of the Moon’s exaltation
sign, …" on `neechabhanga:Mo` and "Venus, lord of Saturn’s exaltation sign, …" on `neechabhanga:Sa`. Viparīta's
`{L}` is no exception: `lordInDusthana`'s fact is `houseFrom(L,La)`, so L is in its fact key.

### 4.2 `fact`: the evaluated fact in words

`fact` states the value as found on this chart. It is a fragment with no verb "is", in the form of IC's example
"Jupiter in house 10 from the Moon". `Cap` is applied to the finished string.

| Fact | Value | `fact` (before `Cap`) |
|---|---|---|
| `houseFrom(X,R)` | v (1..12) | `N(X) W(v, R)` |
| | null, X = R | `N(X) not counted from itself` |
| | null, X = `none` (Neecha-bhanga c.*, P = Mo) | `no graha of the seven exalted in N(P)’s debilitation sign` |
| `grahasIn(n,R,SET)`, test `≥ 1` or `= 0` | L ≠ [] | `L(L) W(n, R)` |
| | L = [] | `E(SET) W(n, R)` |
| `grahasIn(n,R,SET)`, test `only benefics` | L ≠ [] | as above, with each name followed by ` (benefic)` or ` (malefic)` (its nature in the chart, `YogaFacts.nature`) |
| | L = [] | `E(SET) W(n, R)` |
| `grahasInKendra(R,SET)` | L ≠ [] | `G` |
| | L = [] | `E(SET) in a kendra from N(R)` |
| `dignity(X)` | `exalted` / `moolatrikona` / `own` | `N(X) exalted` / `N(X) in its moolatrikona sign` / `N(X) in its own sign` |
| | `greatFriend` / `friend` / `neutral` | `N(X) in a great friend’s sign` / `… in a friend’s sign` / `… in a neutral sign` |
| | `enemy` / `greatEnemy` / `debilitated` | `N(X) in an enemy’s sign` / `… in a great enemy’s sign` / `N(X) debilitated` |
| `combust(X)` | true / false | `N(X) combust` / `N(X) not combust` |
| `nature(X)` | benefic / malefic | `N(X) a natural benefic` / `N(X) a natural malefic` |
| `beneficsConjunct(X)` | L ≠ [] / [] | `L(L) with N(X)` / `no benefic with N(X)` |
| `beneficsFullAspect(X)` | L ≠ [] / [] | `L(L) aspecting N(X)` / `no benefic aspecting N(X)` |
| `sameSign(A,B)` | true / false | `N(A) and N(B) in one sign` / `N(A) and N(B) in different signs` |
| `fullAspect(A,B)` | true / false | `N(A) aspecting N(B)` / `N(A) not aspecting N(B)` |
| `mutualFullAspect(A,B)` | true / false | `N(A) and N(B) in mutual full aspect` / `N(A) and N(B) not in mutual full aspect` |
| `exchange(A,B)` | true / false | `N(A) and N(B) in exchange` / `N(A) and N(B) not in exchange` |
| `d9Sign(X)` | s | `N(X) in SIGN(s) in the navāṃśa` |
| `lordOf(h)` | graha G | `N(G) rules house h` |
| `housesRuled(X)` | [] / [h] / [h1, h2] | `N(X) rules no house` / `N(X) rules house h` / `N(X) rules houses h1 and h2` |

The helper terms in the table are:
- **`W(n, R)`**, the place n counted from R: `with N(R)` when n = 1 and R is a graha; otherwise `in house n from
  N(R)`. A graha in the 1st from a graha shares its sign, and the labels say this with "with" ("A tārāgraha with the
  Moon"). The Lagna's own sign stays "house 1 from the Lagna". One rule serves `houseFrom`, `grahasIn` and `G`, so a
  relation is worded one way in every clause (§9 D14).
- **`E(SET)`**, the empty set in words. Each names the set counted, so that it is true of the chart as stated (§9 D15):
  - TARA: `no tārāgraha`;
  - ALL: `no graha`;
  - SEVEN: `none of the seven grahas`;
  - SEVEN_NOT_MO: `none of the Sun, Mars, Mercury, Jupiter, Venus and Saturn`.
- **`G`**, the members grouped by their house from R:
  - for each n of KENDRA in ascending order that holds members, the group phrase is `L(members in CANON order) with
    N(R)` when n = 1 and R is a graha (as `W`), otherwise `L(members in CANON order) in house n`;
  - the phrases are joined with `"; "` (a semicolon and a space), never with ", " or " and ". `L` already joins the
    names inside a group with those words, so a group joined by them would read as more names of the group before it:
    "Jupiter with the Moon and Saturn in house 10" reads as Jupiter with both (§9 D12);
  - ` from N(R)` follows the last phrase when at least one phrase is of the second form. It is the reference of every
    "in house n" of the fact.

  Examples: "Mars in house 4; Saturn in house 7 from the Lagna"; "Mars in house 1; Saturn in house 4 from the Lagna";
  "Mars and Venus with the Moon"; "Mars with the Moon; Saturn in house 10 from the Moon" (YO-P-R10); "Jupiter with
  the Moon; Mars and Mercury in house 4; Saturn in house 7 from the Moon".
- **Dignity words** (W2). The words of a `dignity` fact are display §2.5's English names (`DIGNITY_NAMES[k].english`,
  LBL), lower-cased: "exalted", "moolatrikona", "own sign", "great friend", "friend", "neutral", "enemy", "great
  enemy", "debilitated". S2's Value cell prints the same name in the English label mode, so the fact and the cell name
  a relation one way (§9 D18).
- **Argument order.** Names follow the fact key's argument order (`exchange(P,D)` reads "Jupiter and Saturn in
  exchange" for P = Ju, D = Sa). Graha lists are in CANON order.
- **Nodes.** A node in a list is `Rāhu` or `Ketu` (Amala's ALL counts them, as malefics).
- **`none`.** The dignity value `none` does not occur, because every dignity fact of `core@1` names one of the seven.

**The accessible figure line** (T1-09 Accessibility). The engine supplies each clause's words (`label`, `fact`, `pass`)
and their order; the line itself is S13's (IN-yoga §5, §11 R4):
- **The clauses spoken** are the clauses the figure draws (§3.2 The drawn clauses; §9 D17; SCOPE C94): the passing
  own conditions of a present item, and the own conditions of the groups that fail of an absent item; then the
  conditions of each entry of `cancellations`. A failing alternative of a group that holds is not spoken. The clause
  table lists every condition in its groups (T1-09: "The clause table is the full text").
- **The order** is the order of the fields: the item's `conditions` (rule order: group by group, and within a group
  as the rule lists them), then each entry of `cancellations` in its order, with its `conditions` in theirs.
- **A clause** is spoken as two sentences: its requirement and its result, then the fact found (§9 D19):
  - `fold(label) + ": passes. " + fold(fact) + "."` for a passing clause, for example "Jupiter in a kendra from the
    Moon: passes. Jupiter in house 10 from the Moon.";
  - `fold(label) + ": fails. " + fold(fact) + "."` for a failing one, for example "A benefic with Jupiter: fails. No
    benefic with Jupiter.".

  The label is the requirement, the same on every chart, and the result says whether this chart meets it. The fact is
  the value found, which is true of the chart whatever the result. So every sentence spoken is true of the chart. The
  fact stands as its own sentence because it begins with a capital (`Cap`, §1), and the renderer does not re-case the
  engine's text. `fold` folds the marks into Latin letters, as IN-yoga §5 folds names (`latinName`: "tārāgraha" →
  "taragraha", "navāṃśa" → "navamsa", "Rāhu" → "Rahu"), because a spoken line is in Latin letters only (NORTH-STAR
  A11Y-008). Copy as text uses the same words. Folding is formatting, so D24 holds.
- **Unknown birth time** (R-K, R-U, W8, W14, W16). Every `value`, `pass`, `fact` and `applies` of an `undetermined`
  item is a working-moment value (§5). The clauses of an applicable item are spoken plain: none of their fields varies
  (§4.3). For an undetermined item, the engine decides which working-moment values can differ within the window
  (§4.4: `valueVaries`, `passVaries`, `appliesVaries`; W8, W14), and S13 marks exactly those. It draws each in the
  shared varies mark and speaks it followed by the shared varies words (", varies with birth time"):
  1. **The fact**, exactly when the condition's `valueVaries` is true. `valueVaries` is true exactly when the `fact`
     string differs between two alternatives of the window (§4.4).
  2. **The result** ("passes" or "fails"), exactly when the condition's `passVaries` is true.
  3. **The label.** A label is the same at every instant (§4.1), with one exception in `core@1`: Viparīta's
     `lordInDusthana`, whose `{L}` restates the value of the item's `lord` condition (§2.4, §4.3). S13 marks that
     label exactly when the item's `lord` condition has `valueVaries` true. It finds the label by figure template
     `viparita` and condition id `lordInDusthana`, and the `lord` condition by its id in the same item: lookups with no
     astrology (D24). It draws the label as S2 draws the `{L}` run (S2 §6.4, the Value that run restates).
  4. **Whether a cancellation applies**, wherever S13 states it, exactly when that cancellation's `appliesVaries` is
     true.

  The decisions follow from the fields alone. A condition whose value is null (`houseFrom(X,X)`, `houseFrom(none,·)`;
  §5) has both fields false, so its fact ("The Moon not counted from itself", "No graha of the seven exalted in the
  Moon’s debilitation sign") and its "fails" stay plain. A lordship (`lordOf`, `housesRuled`) has `passVaries` false,
  so its "passes" stays plain. A fact that cannot change within the day stays plain even when it is counted from a
  graha (W14): on E2E Ananya no graha changes sign or nature within the day, and no undetermined item reads a navāṃśa
  or a combust flag that changes, so only the facts and results that read the Lagna are marked (§4.4 vectors).

  The varies words go before each sentence's full stop: after the result where the result varies, and after the fact
  where the fact varies. A marked label takes them before its colon. For example, on E2E Ananya: for Haṃsa (absent:
  Jupiter in Aries is in neither its own nor its exaltation sign, and is in the 6th from the Lagna), "Jupiter in a
  kendra from the Lagna: fails, varies with birth time. Jupiter in house 6 from the Lagna, varies with birth time.";
  for Gajakesari, "A benefic with Jupiter: fails. No benefic with Jupiter."; and, for Viparīta's Harṣa
  (working-moment Lagna Scorpio, so `{L}` is Mars, the lord of Aries), "Mars in the 6th, 8th or 12th, varies with
  birth time: fails, varies with birth time. Mars in house 10 from the Lagna, varies with birth time."
- **Latin-mode text** (W2). `fact` is English, the same in every label mode, with LBL's English names. It serves
  Copy as text and the spoken line (folded) in every label mode. Where S13 shows it on screen (T1-09's clause table,
  "the fact in words"), it does so in the English label mode only. In the IAST and Devanagari modes the clause table
  keeps S2's label-mode cells (its Value cells by `DIGNITY_NAMES` and the graha names of the mode), so one relation
  vocabulary holds per mode. An on-screen fact in those modes needs a parts form of `fact`, which is a contract
  change through IC §4 and §5.4, not a string (§11 R4).
- **Between clauses.** Each clause ends with its full stop, so the clauses follow one another, and the line's other
  sentences, with a space.
- **Not fixed here**: the words before the clauses (`"Figure: "` and S2 §6.1's name, which the renderer owns) and the
  words that introduce a cancellation. These are S13's copy.
- **T1-09's example** "Figure: Gajakesari. Jupiter in house 10 from the Moon: passes" is the whole line under the
  `moon-kendra` rule, in the clause form that §9 D19 replaces (§11 R4 asks the lead to amend it). In this file's form
  its clause reads "Jupiter in a kendra from the Moon: passes. Jupiter in house 10 from the Moon."
  - **Its reference chart** is CHART1 (INSTRUMENTS "Example values (I3)"; the e2e's "Ananya Rao",
    `test/e2e/steps/shell.mjs`): Chennai, 1987-08-23 04:52 IST, a known time, Lagna Cancer. YO-D-AN has its signs (λ =
    Cn, Mo Cn, Ju Ar; §7.3). Gajakesari is present there under `moon-kendra`, and its one clause is `kendraFromMoon`.
  - Under the default `bphs-36.3` the same Gajakesari is absent. No benefic is with Jupiter or aspects it. The Moon is
    waning, and Mercury shares Leo with more malefics (the Sun, Mars) than benefics (Venus), so both are malefics (Y
    §2); Venus, in Leo, aspects Aquarius. `beneficConjunct` and `beneficAspect` therefore fail. The line then speaks
    only those two: "A benefic with Jupiter: fails. No benefic with Jupiter." and "A benefic aspecting Jupiter: fails.
    No benefic aspecting Jupiter." The passing `kendraFromLagna` and `kendraFromMoon` are rows of the clause table,
    not clauses of the line (§7.3).
  - **E2E Ananya is a different chart.** "E2E Ananya, time unknown" (the e2e's yogas step) has the same date and place
    with an unknown time. Its working moment is local noon, where the Lagna is Scorpio (about Sc 2.7°), not Cancer.
    Under `bphs-36.3` its Gajakesari is absent and undetermined, and three own clauses fail at the working moment:
    `kendraFromLagna` ("Jupiter in house 6 from the Lagna"), `beneficConjunct` and `beneficAspect`. Its `kendra`
    group holds through `kendraFromMoon` (Jupiter in house 10 from the Moon, all day), and its `benefic` group fails,
    so its line speaks the `benefic` group's two clauses only (§3.2, SCOPE C94): "A benefic with Jupiter: fails. No
    benefic with Jupiter." and "A benefic aspecting Jupiter: fails. No benefic aspecting Jupiter." No benefic joins or
    aspects Jupiter at any instant of that day, so neither carries the varies words. `kendraFromLagna`, which reads
    the Lagna, has `valueVaries` and `passVaries` true (§4.4); it is a row of the clause table, marked there, and not
    a clause of the line. §8 (h) asserts the clauses, facts and fields of both charts.

### 4.3 What varies under an unknown birth time

- `label` varies only through Viparīta's `{L}`. That item reads the Lagna, so it is always undetermined (Y §4).
  §4.2 (Unknown birth time, item 3) says how S13 marks that label.
- `fact` names the Lagna only for facts that read it: `houseFrom(X,La)`, `grahasIn(n,La,·)`, `grahasInKendra(La,·)`,
  `lordOf`, `housesRuled`.
- Therefore every `label` and `fact` of an applicable item is the same at every instant of the window. §5 gives the
  proof.
- Every `fact` of an undetermined item is a working-moment value. §4.4 decides which of them can differ within the
  window, and §4.2 (Unknown birth time) says how S13 marks them (R-K).

### 4.4 `valueVaries`, `passVaries` and `appliesVaries` (S2 R16; IC §4, §18.17)

These fields say which working-moment values of an undetermined item can differ within the unknown-time window. They
are decided over Y §4.1's window, as `presenceVaries` is, and never by sampling.
- **Where they are set.** Every condition of an item with `applicable = 'undetermined'` has `valueVaries` and
  `passVaries`: the conditions of its own rule and of each of its cancellations. Each cancellation of such an item has
  `appliesVaries`. An applicable item, and every item of a chart with a known time, has none of the three (IC §4:
  present exactly when the item's `applicable` is `'undetermined'`).
- **The alternatives.** These are Y §4.1's: the facts of each window segment, each with its conservative alternatives
  (every Lagna sign when the Lagna is not stable; both natures of Mercury where they came from the nearest-tie rule).
  They are the alternatives that decide `presenceVaries`. The second is taken over a whole segment, so it can mark a
  fact that holds all day (Known over-marks, below). Y §4.1 cuts the window where a combust flag that the catalog
  reads changes (Jupiter's; under `measure = 'kalamsha'` by its steps 1–4), so a combust flag has no alternative of
  its own.
- **The rules evaluated.** These are the item's own rule and each of its cancellation rules **as built at the working
  moment**, with the working moment's fact keys. Viparīta's `lordInDusthana` keeps `houseFrom(L,La)` with the working
  moment's L. A Parivartana keeps the rule of its working-moment class. Each rule is evaluated by Y §3 on the facts of
  every alternative.
- **A segment where the catalog does not emit the item** counts like every other segment. The rule evaluated there is
  the working moment's, not that segment's instance. A fact names its own grahas, and it is true or false at an
  instant whatever the catalog emits there. "The Sun and Mars in one sign" holds all day on E2E Ananya, also at the
  Lagnas whose lordships make no Rāja pair of the two. "The Moon debilitated" is false on Chennai 1987-08-04 before
  the Moon enters Scorpio, although the catalog emits no Neecha-bhanga item for the Moon there (vectors below).
- **`valueVaries`** is true exactly when the condition's `fact` (§4.2), built from the working moment's fact key on an
  alternative's facts, differs between two alternatives. The `fact` reads the condition's value and, in two cases,
  more of the chart: for a `grahasIn` condition tested `only benefics`, the nature of each graha of the value (the
  ` (benefic)` and ` (malefic)` notes); for `grahasInKendra`, the house from R of each graha of the value (the groups
  of `G`). So a change of the value always sets `valueVaries`, and a change of one of these alone sets it too. S2's
  Value cell, which shows the value without these notes and groups, is marked by the same field (S2 R16). It is then
  marked conservatively where only a listed graha's nature or kendra differs, as Y §4.1's alternatives are
  conservative.
- **`passVaries`** is true exactly when the condition's `pass` differs between two alternatives.
- **`appliesVaries`** is true exactly when the cancellation's `applies` differs between two alternatives.
- **Consequences.** A condition whose value is null at the working moment (`houseFrom(X,X)`, `houseFrom(none,·)`; §5)
  is null at every alternative, because its fact key, not the chart, makes it null. Its `valueVaries` and `passVaries`
  are therefore false. A condition tested `always` (`lordOf`, `housesRuled`) passes at every alternative, so its
  `passVaries` is false.
- **Known over-marks** (2026-12-12). One of Y §4.1's conservative alternatives is not cut at the instant a fact
  changes: it holds for a whole segment. Where it applies, a field can be true for a fact that is the same at every
  instant of the window. R-K holds, because a field is never false where a value differs. W14 does not hold there:
  S2 and S13 then mark the fact, or the result, with the varies words although it holds all day. §11 R8 asks Y §4.1
  to cut at the change; when it does, the fields follow with no change here.
  - **A kālāṃśa combust flag: removed** (2026-12-12, §11 R8). Each combust flag took both values in every segment
    under `measure = 'kalamsha'`, so Gajakesari's `notCombust` ("Jupiter not combust") was marked on E2E Ananya,
    although Jupiter (Ar 6.03° all day) stands about 120° from the Sun all day. Y §4.1 now cuts at each change of a
    kālāṃśa flag that the catalog reads (Jupiter's), and that `notCombust` has both fields false. Vectors
    (pyswisseph, Y §4.1's kālāṃśa vectors, worked in `test/yogas/unknown-time.test.ts`): on New York 2021-02-15
    Jupiter is combust in oblique ascension and not in descension, so under astro-core §7.2's hour-angle horizon
    (`ephemeris.ts` marks it [IMPL]; Y §4.1 The horizon) its flag changes twice, where the
    Sun and then Jupiter pass a meridian, and `notCombust` has both fields true (false under `longitude`, where
    Jupiter stays out of its orb all day). Under SS 9.2–9.5's horizon (by the order of the longitudes; not adopted, C33, §11 R9)
    Jupiter would be combust all day and both fields false. On Tromsø 2012-05-21 the Sun's fallback to longitude
    makes Jupiter combust under either horizon, and both fields are true.
  - **A nearest-tie Mercury.** In a segment where Mercury's nature came from the nearest-tie rule (functional §1.3
    step 4), both natures are taken. Every condition whose fact or stated value reads Mercury's nature (`nature(Me)`;
    `beneficsConjunct(X)` and `beneficsFullAspect(X)`, whose lists can hold Mercury; a `grahasIn` list tested `only
    benefics` that holds Mercury) can then have `valueVaries` true, and `passVaries` where the pass follows the
    nature, even when the tie is decided the same way all through the segment. Example: New York, 2021-03-14, unknown
    time, default settings. Until the Sun enters Pisces in the morning, Aquarius holds the Sun (Aq 29.69° at 00:00
    EST), Venus (Aq 26.65°) and Mercury (Aq 3.60°; pyswisseph, Lahiri). Venus is the nearer by about 3° all through
    that stretch, so the tie makes Mercury a benefic, and afterwards Mercury shares Aquarius with Venus alone. Mercury
    is a benefic all day, yet Adhi's `mercuryMalefic` (`nature(Me)`, "Mercury a natural benefic") has `valueVaries`
    and `passVaries` true.
- **A chart with no window** (no `indeterminate` list, Y §4.1): every `valueVaries`, `passVaries` and `appliesVaries`
  is true, except where the consequences above decide a field whatever the window: the two fields of a null-valued
  condition are false, and an `always` condition's `passVaries` is false.
- **No words in the window.** Deciding `valueVaries` needs no `fact` string. The engine compares the value and the
  two readings above, which determine the fact when the fact key is fixed. It builds no `refs`, `label` or `fact` in
  the window (§9 D13).
- **Not in `yogas-ext`.** The fields are not in the cross-check section, as Y §4.1's `presenceVaries` and
  `participantsVary` are not: the dump cases have known birth times, so no item there is undetermined. The oracle
  builds them and checks the vectors below in `oracle/tests/test_yogas.py` (§8; §9 D20).
- **Vectors** (positions as in Y §4.1, pyswisseph, worked by hand):
  - **E2E Ananya** (Chennai, 1987-08-23, unknown time; both Gajakesari variants). All day the Sun, Mars, Mercury and
    Venus are in Leo, the Moon in Cancer (waning, a malefic: its elongation from the Sun runs from 341° to 352°),
    Jupiter in Aries, Saturn in Scorpio, Rāhu in Pisces and Ketu in Virgo. Mercury is a malefic all day. No graha is
    debilitated, so no Neecha-bhanga item is emitted, and no navāṃśa is read. Jupiter is not combust. The window's
    segments take all twelve Lagna signs (Y §4.1).
    - `valueVaries` is true exactly for the conditions of the undetermined items whose fact key reads the Lagna and
      whose value is not null: `houseFrom(X,La)` with X a graha, `grahasIn(n,La,·)`, `grahasInKendra(La,·)`,
      `lordOf`, `housesRuled`. It is false for every other condition. Each of these facts takes another value at
      another Lagna sign. `houseFrom(X,La)` takes twelve. The lord of the h-th house takes seven. Over the twelve
      Lagnas, each graha is in a kendra for four of them, and the three classes of Lagna signs (sign index mod 3) hold
      disjoint sets of grahas, so `grahasInKendra(La,·)` takes at least two values.
    - `passVaries` is true exactly for those conditions whose test is not `always`. At the twelve Lagna signs a kendra
      test passes four times and fails eight times; `∈ {6, 8, 12}`, `∉ {6, 8, 12}`, `∈ {3}` and `∉ {3, 6, 8, 12}` each
      both pass and fail. `tenthFromLagna` passes only under Lagna Cancer, whose 10th, Aries, holds Jupiter alone.
      `kendraFromLagnaEmpty` passes under Lagnas Gemini, Virgo, Sagittarius and Pisces, whose kendras hold none of
      the six grahas, and fails under the others.
    - `appliesVaries` is true exactly for the cancellations with a condition that reads the Lagna:
      `kemadruma.cancel.kendraFromLagna` (Mars, Mercury, Venus and Saturn are in signs of class 1 and Jupiter in
      class 0, so it applies under eight Lagnas and not under the four of class 2) and
      `sakata.cancel.moonKendraFromLagna`. `kemadruma.cancel.moonConjunct` fails all day (no tārāgraha in Cancer) and
      `kemadruma.cancel.kendraFromMoon` applies all day (Jupiter in Aries, the 10th from Cancer): both false.
    - On the spoken line, Gajakesari's `beneficConjunct` and `beneficAspect` (`bphs-36.3`) have both fields false. Its
      `kendraFromLagna`, a row of the clause table and not of the line (§3.2, SCOPE C94), has both fields true (§4.2).
  - **Chennai 1987-08-24, unknown time.** The Moon enters Leo early in the day (Cn 28.39° at 00:00, Le 10.38° at
    24:00, about 0.5° an hour), and no other graha changes sign. At the working moment (noon) the Moon is in Leo.
    - Sunaphā's `second`, `grahasIn(2,Mo,TARA)`: `[]` at the working moment (Virgo holds no tārāgraha) and
      `[Ma, Me, Ve]` before the Moon leaves Cancer (Leo holds Mars, Mercury and Venus). `valueVaries` and
      `passVaries` are true.
    - Sunaphā's `twelfthEmpty`, `grahasIn(12,Mo,TARA)`: `[]` from the Moon in Cancer (Gemini) and in Leo (Cancer, which
      holds no tārāgraha). `valueVaries` and `passVaries` are false: a fact counted from the Moon that does not vary
      although the Moon changes sign.
  - **Chennai 1987-08-04 and 08-05, unknown time** (a segment where the catalog emits no item). The Moon is at Li
    29.25° at 00:00 on the 4th, Sc 13.16° at 24:00, and Sc 27.52° at 24:00 on the 5th (pyswisseph, Lahiri). On the
    4th it enters Scorpio, its debilitation sign, a little after midnight. In the segment before, the catalog emits no
    `neechabhanga:Mo`, and the working-moment rule's `debilitated`, `dignity(Mo)`, is not `debilitated` there: its
    `valueVaries` and `passVaries` are true. On the 5th the Moon is in Scorpio all day: both are false.

---

## 5. Edge cases and states

- **Unknown birth time (Y §4, §4.1).**
  - `refs`, `label` and `fact` are computed from the working-moment facts, exactly as `value` and `pass` are. They are
    not decided over the window. The window decides only `valueVaries`, `passVaries` and `appliesVaries` (§4.4),
    besides Y §4.1's `presenceVaries` and `participantsVary`.
  - **R-K.** A working-moment `fact`, result, Viparīta label or cancellation outcome of an undetermined item is never
    spoken or printed as known where it can differ within the window. §4.2 (Unknown birth time) gives where the
    varies words go: exactly where §4.4's fields are true.
  - The keys a condition's `refs`, `label` and `fact` read are the keys its fact reads (Y §4 table), plus `lagna`
    whenever `houses` is non-empty, because `bh` reads λ.
  - The Lagna is always indeterminate (UT-7.2), so a bhāva number can change over the day. Even so, the bhāvas an
    applicable item's figure lights stand on the same **signs** at every instant: an applicable item reads no Lagna
    fact, so `nth(n, R)` and the graha signs are fixed, and only their numbering from the drawn Lagna changes.
  - The figure is drawn on the working-moment chart, the one whose Lagna `bh` counts from. Its lit cells are therefore
    the right signs in every chart style.
  - An item that reads the Lagna is undetermined, and T1-09 draws all of its marks dotted in the caution colour.
  - The §4.1 window evaluation (`windowRecords`) does not build `refs`, `label` or `fact` (§9 D13).
- **High latitude and an unstable Lagna** (astro-core §5.4, §1.4.4; Y §4.1 `lagnaFree`). `refs` follow the chart's
  own `lagnaSign`, whatever its stability. There is no special case.
- **DST, time zones.** These are upstream of the chart's signs. Nothing here reads a time.
- **A station, a retrograde graha, and a retrograde re-entry into a sign.** `core@1` reads no motion (Y §2). A graha
  that leaves a sign and re-enters it changes only `sign(P)`, and `refs` follow the chart's sign at the chart's
  instant. Under an unknown time, the re-entries are the sign-key pieces between stations of UT-7.1(a) and Y §4.1. The
  item is then undetermined and its marks are dotted.
- **Sign boundary.** Signs are half-open `[30k, 30k + 30)` (Y §1.1; E10b-T-BA2). A graha at exactly 30k is in sign
  k, and its `bh` follows.
- **Nakṣatra and pāda boundaries.** These are read through `d9Sign` (Neecha-bhanga `e`). A navāṃśa is exactly one
  pāda (3°20′), so every pāda boundary, and so every nakṣatra boundary, is a navāṃśa boundary, half-open as in
  vargas §1.3 (a body on the boundary is in the later part). `e`'s value and `fact` change there. Its `pass` changes
  only where the exaltation navāṃśa begins or ends: at 20°00′ and 23°20′ of Libra, Cancer, Capricorn and Aries for the
  Sun, Mars, Jupiter and Saturn, and at 6°40′ and 10°00′ of Pisces and Virgo for Mercury and Venus. It never changes
  for the Moon, because Scorpio holds no Taurus navāṃśa: Scorpio is a fixed sign, so its navāṃśas run from its 9th,
  Cancer, to Pisces. For example, Saturn, debilitated in Aries (a movable sign, whose navāṃśas start from Aries):
  - at Ar 13°19′59″ the part is ⌊13.333 × 9 / 30⌋ = 3, so the D9 sign is Cancer, and at Ar 13°20′00″ (the
    Aśvinī–Bharaṇī boundary) it is 4, Leo;
  - at Ar 19°59′59″ the part is 5 (Virgo), and at Ar 20°00′00″ (a pāda boundary of Bharaṇī) it is 6, Libra, Saturn's
    exaltation sign, so `e` fails and then passes (§8 (g)).

  The gate's moon-nak edge cases exercise the change of value and fact, not a change of `pass`: two of them put the
  debilitated Moon at Sc 16°40′ (Anurādhā–Jyeṣṭhā) + 1 s, where the Moon's navāṃśa turns from Scorpio (part 4) to
  Sagittarius (part 5), and `e` fails on both sides.
- **Self-reference** (`houseFrom(X,X)`, Y §3.15). Examples are Neecha-bhanga's `b.moon` for P = Ju (E = Mo) and
  `a.moon` for P = Ma (D = Mo). The value is null, and the refs are `grahas [X]`, `houses []`, `count null`. The fact
  is "The Moon not counted from itself".
- **`none`** (c.* for P = Mo; E10b-T-NB-moon). The refs are `grahas []`, `houses []`, `count null`, `from` R*. The
  fact is "No graha of the seven exalted in the Moon’s debilitation sign". The label takes the indefinite form.
  - "Of the seven" is Y §1.2's own qualifier ("No graha among the seven is exalted in Scorpio"). Without it the fact
    would be false on charts the app draws: under the default node scheme `bphs47`, Ketu is exalted in Scorpio (JM
    §2.3, where BPHS 47.34–39½ is marked verified), and the chart's dignity column says so. On YO-P-R10 Ketu stands
    in Scorpio with the Moon.
  - The clause has no place in the figure and is listed in words (§3.2).
- **A reference with no other occupant.** `grahasIn(1,Mo,TARA) = []` is the Moon's own sign. It is not empty, because
  the Moon is there, and the Sun or a node may be too. Hence role `none` and not "empty" (§9 D3).
- **Mercury's nature, and the Moon's by pakṣa.** These come from the chart's natures (Y §2). `L` of the benefic facts
  and the ` (benefic)`/` (malefic)` notes follow them. Under a `nearest` tie, the working moment's nature is used, as
  for `value`.
- **A graha that is a lord on both sides of a Rāja pair.** An example is the Lagna lord, in KENDRA ∩ TRIKONA. Both
  orientations can hold, and the qualifying lordships are their union (§2.3; the derived vector `raja:Mo-Ma`, §7.3).
- **Two grahas in one sign.** For `exchange` and `mutualFullAspect` this is impossible when the value is true. When
  `sameSign` is true, the duplicate bhāva is merged by the normalisation of §2.2.
- **Absent items.** These are evaluated and described in full: every condition has its `refs`, `label` and `fact`.
  Their figures show the failing clauses of the groups that fail only, dashed, with no lit bhāva and no ringed graha
  (`participants = []`; §3.2, PORT §6.5 States as SCOPE C94 amends it).

---

## 6. Output and the cross-check section (the ARCHITECTURE text)

`yogas-ext` keeps its top-level keys (`catalog`, `ruleVariants`, `presentCount`, `items`). Its row of
`ORACLE_EXT_SECTION_KEYS` in `test/integration/dump.test.ts` (`'yogas-ext': ['catalog', 'ruleVariants',
'presentCount', 'items']`) needs no edit (IC §13: a shipped section gaining fields needs no registration). §4.4's
`valueVaries`, `passVaries` and `appliesVaries` are not in the section (§9 D20). The text that replaces Y §8's block,
for `docs/ARCHITECTURE.md` "Extension: yogas-ext" (INT, 2B):

```
{ "catalog": "core@1",
  "ruleVariants": { "gajakesari": <active>, "kemadruma": <active> },
  "presentCount": <int, or null when the birth time is unknown>,
  "items": [ { "key", "id", "catalog", "ruleVariant", "present", "applicable", "applicabilityReason" (null when absent),
               "minor", "participants", "conditions": [Condition, …],
               "cancellations": [{"ruleId","applies","conditions":[Condition, …]}], "modifiers": [],
               "source": {"text","ref"}, "flags": [<string>, …],
               "figure": {"template": <string>} }, … ] }
Condition = { "id", "group", "factKey", "value", "pass",
              "refs": { "grahas": [<graha>], "houses": [<1..12>], "signs": [<0..11>], "from": <graha> | "As" | null,
                        "count": <1..12> | null, "role": <string> | null, "veto": <bool> },
              "label": <string>, "fact": <string> }
```

- **Values and order.** Every leaf is an integer, a string, a boolean, `null` or a list of these, and is compared
  exactly. Strings are compared code point by code point with no normalisation: each side emits NFC (§1), and a string
  that is not NFC is a mismatch. Keys appear in the order shown. Rules: §2 (refs), §3.1 (template), §4 (label, fact).
- **TypeScript.** `src/engine/dumpExt/yogas.ts` copies `refs`, `label`, `fact` and `figure` from `ChartResult.yogas`.
  A field missing there is an error of the section, not `null`.
- **Python.** `oracle/py/yogas.py` `yogas_ext(case)` builds them from its own evaluation (its own signs, Lagna,
  natures and lordships, and §2.4's test table by condition id). It reads nothing from the TypeScript side.
- **Example.** One condition of RAMAN-300 Chart 2 (§7.1):

  ```json
  {"id":"kendraFromMoon","group":"kendra","factKey":"houseFrom(Ju,Mo)","value":7,"pass":true,
   "refs":{"grahas":["Ju"],"houses":[2,5,8,11],"signs":[],"from":"Mo","count":7,"role":null,"veto":false},
   "label":"Jupiter in a kendra from the Moon","fact":"Jupiter in house 7 from the Moon"}
  ```

---

## 7. External vectors (`test/fixtures/external/IR-YO.json`, new)

The inputs are placed longitudes (`input.lagna`, `input.lon`), fed as Y §10 feeds them, so a vector never depends on
the ephemeris: E10b's for §7.1 and §7.2 (`input.positionsFrom`), and for §7.3 each body at 15°00′ of the sign given
there (`input.positions`). Assertions are partial: only the listed fields of the listed conditions are checked. The
default settings apply (`gajakesari = bphs-36.3`, `kemadruma = bphs-37.11`, `relationshipMode = panchadha`). Every bhāva
is worked as `bh(s) = ((s − λ) mod 12) + 1`.

### 7.1 Published (RAMAN-300; positions from E10b, which reproduced every placement Raman states)

The published claim is §0's paraphrase. Each value below is worked from the E10b signs, and Raman's statement is the
check, except for YO-P-R12's `notEnemySign`, where it is a recorded disagreement (§0).

**YO-P-R02** (Chart 2, yoga 1; E10b-P-R02)
- Signs: λ = Sc (7); Mo Sg (8); Ju Ge (2); Su, Me, Ve Cn; Ma Ar; Sa Vi.
- Item `gajakesari`, template `gajakesari`.
- `kendraFromMoon`: `houseFrom(Ju,Mo) = ((2 − 8) mod 12) + 1 = 7`, and it passes (Raman names the yoga, whose
  kendra clause this is).
  - The kendras from the Moon are Sg, Pi, Ge, Vi, so `bh = 2, 5, 8, 11` and `houses [2, 5, 8, 11]`.
  - Refs: `from 'Mo'`, `count 7`, `role null`.
  - Fact "Jupiter in house 7 from the Moon"; label "Jupiter in a kendra from the Moon".
- `kendraFromLagna`: `houseFrom(Ju,La) = ((2 − 7) mod 12) + 1 = 8`, and it fails.
  - Refs: `houses [1, 4, 7, 10]`, `from 'As'`, `count 8`.
  - Fact "Jupiter in house 8 from the Lagna".
- `beneficAspect`: the waxing Moon (elongation 145°, a benefic) in Sg fully aspects its 7th, Ge.
  - Refs: `grahas ['Mo','Ju']`, `houses [bh(Ge)] = [8]`, `role 'aspect'`.
  - Fact "The Moon aspecting Jupiter".
- `beneficConjunct`: no benefic of the seven is in Ge.
  - Refs: `grahas ['Ju']`, `houses [8]`, `role 'conjunct'`, and it fails.
  - Fact "No benefic with Jupiter" (Raman: no association).
- `notEnemySign`: Jupiter's dignity is `neutral`. Mercury is Jupiter's natural enemy and its temporal friend (Cn is the
  2nd from Ge), and the compound is neutral.
  - Refs: `signs []` (a negated test), `role 'dignity'`.
  - Fact "Jupiter in a neutral sign" (Raman: "a neutral sign"). Raman's word matches this value, but it does not
    verify the relation rule. Under `naisargika` the value would be `enemy` (JM §3.1: Mercury is Jupiter's natural
    enemy), and on Chart 12 Raman's word matches the natural relation instead (YO-P-R12).
- `notCombust`: Jupiter is 51.6° from the Sun.
  - Refs: `grahas ['Ju']`, `role 'combust'`, and it passes.
  - Fact "Jupiter not combust".
- Y5: participants `[Mo, Ju]` ⊆ {Ju (grahas), Mo (`from` of `kendraFromMoon`; grahas of `beneficAspect`)}.
- Marks (§3.2, SCOPE C94): the item is present (Raman names the yoga). `kendraFromLagna` and `beneficConjunct` are
  failing alternatives of groups that hold (`kendra` through `kendraFromMoon`, `benefic` through `beneficAspect`), so
  the figure does not draw them. It lights `[2, 5, 8, 11]` (`kendraFromMoon`'s `[2, 5, 8, 11]` and `beneficAspect`'s
  `[8]`; the dignity and combustion clauses give no bhāvas) and dashes nothing.

**YO-P-R06** (Chart 6, yoga 3; E10b-P-R06)
- Signs: λ = Li (6); Mo Aq (10); Ju Cp (9, 19.42°); Sa Cp (9, 1.20°); Ma Ge (2); Su, Me Le; Ve Cn.
- Item `anapha`, template `flank`.
- `twelfth`: `grahasIn(12,Mo,TARA)`. The 12th from Aq is Cp, holding `[Ju, Sa]`.
  - Refs: `grahas ['Ju','Sa']`, `houses [bh(Cp)] = [4]`, `from 'Mo'`, `count 12`, `role null`.
  - Fact "Jupiter and Saturn in house 12 from the Moon" (Raman: Jupiter and Saturn in the 12th from the Moon).
- `secondEmpty`: the 2nd from Aq is Pi, with no tārāgraha.
  - Refs: `grahas []`, `houses [bh(Pi)] = [6]`, `count 2`, `role 'none'`.
  - Fact "No tārāgraha in house 2 from the Moon"; label "No tārāgraha in the 2nd from the Moon".
- Item `neechabhanga:Ju`, template `neechabhanga`. P = Ju, D = lord of Cp = Sa, E = lord of Cn = Mo, Xc = Ma (exalted in
  Cp).
  - `debilitated`: refs `grahas ['Ju']`, `signs [DEBIL[Ju]] = [9]`, `role 'dignity'`. Fact "Jupiter debilitated" (Raman:
    Jupiter is debilitated).
  - `a.lagna`: `houseFrom(Sa,La) = ((9 − 6) mod 12) + 1 = 4`, and it passes.
    - Refs: `grahas ['Sa']`, `houses [1, 4, 7, 10]`, `from 'As'`, `count 4`.
    - Fact "Saturn in house 4 from the Lagna"; label "Dispositor Saturn in a kendra from the Lagna" (Raman: Saturn in
      a kendra from the Lagna cancels the debility).
  - `a.moon`: `houseFrom(Sa,Mo) = ((9 − 10) mod 12) + 1 = 12`, and it fails.
    - The kendras from Aq are Aq, Ta, Le, Sc, so `bh = 5, 8, 11, 2` and `houses [2, 5, 8, 11]`.
  - `b.moon`: E = Mo counted from Mo, so the value is null.
    - Refs: `grahas ['Mo']`, `houses []`, `count null`, `from 'Mo'`.
    - Fact "The Moon not counted from itself"; label "The Moon, lord of Jupiter’s exaltation sign, in a kendra from the
      Moon".
  - `e`: Ju at Cp 19.42°, Cp movable, part ⌊19.42 × 9 / 30⌋ = 5, so the D9 sign is Cp + 5 = Ge (2) and the clause
    fails.
    - Refs: `signs [EXALT[Ju]] = [3]`, `role 'navamsha'`.
    - Fact "Jupiter in Gemini in the navāṃśa".
  - `d`: `fullAspect(Sa,Ju)`. Both are in Cp, and a graha never aspects its own sign, so the clause fails.
    - Refs: `grahas ['Ju','Sa']`, `houses [bh(Cp)] = [4]`.
    - Fact "Saturn not aspecting Jupiter".
  - `f`: `exchange(Ju,Sa)` fails. Refs: `houses [4]` (both in Cp). Fact "Jupiter and Saturn not in exchange".

**YO-P-R08** (Chart 8, yoga 5; E10b-P-R08)
- Signs: λ = Vi (5); Mo Aq (10); Su, Me, Ju, Ve Cn; Ma Ar; Sa Li; Ra Aq; Ke Le.
- Item `kemadruma` (`bphs-37.11`, present), template `kemadruma`.
- `moonSignEmpty`: no tārāgraha in Aq (Rāhu is there and is not counted).
  - Refs: `houses [bh(Aq)] = [6]`, `count 1`, `role 'none'`.
  - Fact "No tārāgraha with the Moon".
- `secondEmpty`: Pi, `houses [7]`, `count 2`. `twelfthEmpty`: Cp, `houses [5]`, `count 12`. Raman: no graha on either side
  of the Moon.
- `kendraFromLagnaEmpty`: the kendras Vi, Sg, Pi, Ge hold none of Su Ma Me Ju Ve Sa.
  - Refs: `grahas []`, `houses [1, 4, 7, 10]`, `from 'As'`, `count null`, `role 'none'`.
  - Fact "None of the Sun, Mars, Mercury, Jupiter, Venus and Saturn in a kendra from the Lagna" (Raman: no planets
    in the kendras). The Moon is in bhāva 6, and the fact does not place it.
- Cancellations. All have `veto true` and all fail:
  - `moonConjunct`: `houses [6]`, `count 1`, `role null`. Fact "No tārāgraha with the Moon".
  - `kendraFromLagna`: `houses [1, 4, 7, 10]`, `role 'occupied'`.
  - `kendraFromMoon`: the kendras from Aq are Aq, Ta, Le, Sc, so `bh = 6, 9, 12, 3` and `houses [3, 6, 9, 12]`.
    `role 'occupied'`. Fact "No tārāgraha in a kendra from the Moon".
  - Raman: none in the kendras from the Lagna or from the Moon.
- The figure has hatched `[6]`, `[1, 4, 7, 10]` and `[3, 6, 9, 12]` when each cancellation is selected.

**YO-P-R10** (Chart 10, yoga 6; E10b-P-R10)
- Signs: λ = Pi (11); Mo Sc (7); Ma Sc (7).
- Item `chandraMangala`, template `conjunction`.
- `conjunct`: refs `grahas ['Mo','Ma']`, `houses [((7 − 11) mod 12) + 1] = [9]`, `role 'conjunct'`.
- Fact "The Moon and Mars in one sign"; label "The Moon and Mars in one sign".
- Raman: in Scorpio, the 9th from the Lagna. The lit bhāva is 9, and its sign is Sc.
- The rest of the chart (E10b signs): Su, Sa Le (4); Me, Ve Vi (5); Ju Cp (9); Ra Ta (1); Ke Sc (7). The kendras from
  Sc are Sc, Aq, Ta, Le, so `bh = 9, 12, 3, 6` and `B(Mo, KENDRA) = [3, 6, 9, 12]`. These assertions are the §4.2
  words at a count of 1 from a graha (`W`, `G`), on the conjunction Raman names:
  - Item `kemadruma`, cancellation `moonConjunct`: `grahasIn(1,Mo,TARA) = [Ma]`, so it passes and the cancellation
    applies. Refs `grahas ['Ma']`, `houses [9]`, `from 'Mo'`, `count 1`, `role null`, `veto true`. Fact "Mars with the
    Moon".
  - Cancellation `kendraFromMoon`: `grahasInKendra(Mo,TARA) = [Ma, Sa]` (Ma in Sc, the 1st; Sa in Le, the
    ((4 − 7) mod 12) + 1 = 10th), so it passes and the cancellation applies. Refs `grahas ['Ma','Sa']`,
    `houses [3, 6, 9, 12]`, `from 'Mo'`, `count null`, `role 'occupied'`, `veto true`. Fact "Mars with the Moon;
    Saturn in house 10 from the Moon" (the groups of `G` are separated by "; ", so Saturn is not read as with the
    Moon).
- Item `neechabhanga:Mo` (Raman: the Moon debilitated), template `neechabhanga`. P = Mo, D = lord of Sc = Ma,
  Xc = `none`.
  - `a.moon`: `houseFrom(Ma,Mo) = ((7 − 7) mod 12) + 1 = 1`, and it passes. Refs `grahas ['Ma']`,
    `houses [3, 6, 9, 12]`, `from 'Mo'`, `count 1`. Fact "Mars with the Moon"; label "Dispositor Mars in a kendra from
    the Moon".
  - `c.lagna`: value null, and it fails. Refs `grahas []`, `houses []`, `signs []`, `from 'As'`, `count null`,
    `role null`. Fact "No graha of the seven exalted in the Moon’s debilitation sign". Ketu stands in Scorpio here and
    is exalted there under the default node scheme (§5 `none`), so the fact must name the seven.

**YO-P-R12** (Chart 12, yoga 7; E10b-P-R12)
- Signs: λ = Sc (7); Mo Pi (11); Ju Li (6); Ve Vi (5); Me Cn (3).
- Item `adhi`, template `adhi`.
- The 6th, 7th and 8th from Pi are Le, Vi, Li, so `bh = 10, 11, 12` and `B(Mo, {6,7,8}) = [10, 11, 12]`.
- `jupiter`: `count 8`, passes, `houses [10, 11, 12]`. Fact "Jupiter in house 8 from the Moon".
- `venus`: `count 7`, passes. Fact "Venus in house 7 from the Moon". Raman: Venus and Jupiter in the 7th and 8th from
  the Moon.
- `mercury`: `count 5`, fails, `houses [10, 11, 12]`. Fact "Mercury in house 5 from the Moon".
- `mercuryMalefic`: value `malefic` (E10b), passes. Refs `grahas ['Me']`, `role 'nature'`. Fact "Mercury a natural
  malefic"; label "Mercury a malefic, so not required".
- The item is present (Raman names the yoga). `mercury` is a failing alternative of the `Me` group, which holds
  through `mercuryMalefic`, so the figure does not draw it: it lights `[10, 11, 12]` (`jupiter`, `venus`) and dashes
  nothing (§3.2, SCOPE C94).
- Item `neechabhanga:Ve` (Venus in Vi): `debilitated` signs `[DEBIL[Ve]] = [5]`.
- Item `gajakesari`, `notEnemySign`: a published disagreement with the default setting (`agreement` in the fixture is
  `disagrees-by-setting`).
  - Jupiter in Li: Venus, the lord, is Jupiter's natural enemy (JM §3.1) and, in Vi, the 12th from Li, its temporal
    friend (JM §3.2). The compound of the default `relationshipMode = panchadha` is `neutral` (JM §3.3).
  - Value `neutral`, and it passes. Refs `grahas ['Ju']`, `signs []`, `role 'dignity'`. Fact "Jupiter in a neutral
    sign".
  - Raman: Jupiter "in an inimical house". His word matches the natural relation alone: under `relationshipMode =
    naisargika` the value is `enemy`, the fact "Jupiter in an enemy’s sign", and the clause fails. The vector asserts
    the default value, and Raman's statement is recorded as a disagreement, not as a check of the dignity algorithm.
  - §8 (a) evaluates both Raman charts under `naisargika` too: Chart 12 gives `enemy` (Raman's word) and Chart 2
    gives `enemy` (against Raman's "neutral"). No setting reproduces both statements (§0).

**YO-P-R20** (Chart 20, yoga 19; E10b-P-R20)
- Signs: λ = Ge (2); Ju, Me, Ve, Sa Pi (11).
- Lords from Ge: 1 Me, 2 Mo, 3 Su, 4 Me, 5 Ve, 6 Ma, 7 Ju, 8 Sa, 9 Sa, 10 Ju, 11 Ma, 12 Ve.
- Item `mahapurusha.hamsa`, template `mahapurusha`.
  - `kendraFromLagna`: `count ((11 − 2) mod 12) + 1 = 10`, passes, `houses [1, 4, 7, 10]`. Fact "Jupiter in house 10
    from the Lagna".
  - `dignity`: value `own`, passes. Refs `signs = EXALT {3} ∪ MT {8} ∪ OWN {8, 11} = [3, 8, 11]`, and sign(Ju) = 11 is
    in it (Y3). Fact "Jupiter in its own sign".
  - Raman: Jupiter in his own sign in the 10th from the Lagna.
- Item `raja:Ju-Ve`, template `lordPair`.
  - rA = [7, 10] and rB = [5, 12]. o1 = ({7, 10} ≠ ∅) ∧ ({5} ≠ ∅) holds; o2 = ({} ≠ ∅) does not.
  - `lordshipA` houses `[7, 10]`; `lordshipB` houses `[5]`. The 12th is not listed (§2.3).
  - Facts "Jupiter rules houses 7 and 10" and "Venus rules houses 5 and 12".
  - `conjunct` `houses [10]`, passes. `mutualAspect`: both in Pi, so it fails with `houses [10]`. Fact "Jupiter and
    Venus not in mutual full aspect".
- Item `raja:Ju-Sa`: `lordshipB` houses `[9]` (rB = [8, 9]; 8 is in neither set).
- Item `raja:Me-Ju`.
  - rA = [1, 4] and rB = [7, 10]. o1 = (rA ∩ KENDRA ≠ ∅) ∧ (rB ∩ TRIKONA = ∅) is false. o2 = (rA ∩ TRIKONA = {1}) ∧
    (rB ∩ KENDRA = {7, 10}) holds.
  - `lordshipA` houses `[1]`, `lordshipB` houses `[7, 10]`.
  - Raman: joined by the lords of the Lagna (Mercury), the 5th (Venus) and the 9th (Saturn). These are the
    `lordshipA`/`lordshipB` houses 1, 5, 9 of the three pairs with Jupiter.

**YO-P-R66** (Chart 66, yogas 118–122; E10b-P-R66)
- Signs: λ = Li (6); Su, Ma, Me Le (4); Sa Aq.
- Lords from Li: 2 Ma, 7 Ma, 9 Me, 11 Su, 12 Me.
- Dhana sets P = {2, 11}, Q = {1, 5, 9}.
- Item `dhana:Ma-Me`, template `lordPair`.
  - rA = [2, 7] and rB = [9, 12]. o1 = ({2}) ∧ ({9}) holds; o2 does not.
  - `lordshipA` houses `[2]`, `lordshipB` houses `[9]`.
  - `conjunct` houses `[((4 − 6) mod 12) + 1] = [11]`.
  - Raman: Mars, lord of the 2nd, and Mercury, lord of the 9th, in the 11th. The 7th and 12th are not lit (§9 D5).
- Item `dhana:Su-Me`: `lordshipA` houses `[11]`, `lordshipB` houses `[9]`, `conjunct` houses `[11]` (Raman: with the
  Sun, lord of the 11th). Label "Houses the Sun rules".

These are seven published charts. PORT §5.3 asks for five.

### 7.2 Text clauses (E10b inputs; Y's clause decides the value; the refs are worked here)

- **YO-T-PV1** (E10b-T-PV1, PD 6.32 Khala)
  - Signs: λ = Ar (0); Me Aq (10); Sa Ge (2).
  - Item `parivartana:Me-Sa`, id `parivartana.khala`, template `parivartana`.
  - `exchange`: `grahas ['Me','Sa']`, `houses [3, 11]`, `role 'exchange'`. Label "Mercury and Saturn exchange signs".
  - `noDusthanaA`: `count 11`, `houses []` (a negated test), passes. Fact "Mercury in house 11 from the Lagna"; label
    "Mercury not in the 6th, 8th or 12th".
  - `thirdA`: `count 11`, `houses [3]`, fails. `thirdB`: `count 3`, `houses [3]`, passes. Fact "Saturn in house 3 from
    the Lagna".
- **YO-T-PV2** (E10b-T-PV2, Dainya)
  - Signs: Me Sg (8), Ju Vi (5), λ = Ar.
  - Item `parivartana:Me-Ju`, id `parivartana.dainya`.
  - `exchange` `houses [6, 9]`.
  - `dusthanaA`: `count 9`, `houses [6, 8, 12]`, fails. `dusthanaB`: `count 6`, `houses [6, 8, 12]`, passes.
- **YO-T-VP1** (E10b-T-VP1, PD 6.57)
  - Signs: λ = Ar; Me Pi (11).
  - Item `viparita.harsha`, template `viparita`.
  - `lord`: value `Me`, refs `grahas ['Me']`, `houses [6]`, `role 'lord'`, `count null`. Fact "Mercury rules house 6";
    label "Lord of the 6th".
  - `lordInDusthana`: `count 12`, `houses [6, 8, 12]`, passes. Fact "Mercury in house 12 from the Lagna"; label
    "Mercury in the 6th, 8th or 12th".
- **YO-T-NB-d** (E10b-T-NB-d, PD 7.28)
  - Signs: λ = Ta (1); Su Li (6), debilitated; Ve Ar (0).
  - Item `neechabhanga:Su`, so D = Ve.
  - `d`: Venus in Ar fully aspects its 7th, Li, so it passes. Refs `grahas ['Su','Ve']`, `houses [bh(Li)] = [6]`,
    `role 'aspect'`.
  - Fact "Venus aspecting the Sun"; label "Dispositor Venus aspecting the Sun".
- **YO-T-NB-e** (E10b-T-NB-e, JP 6.35)
  - Signs: Su Li 21° (6), λ = Ar.
  - The D9 part is ⌊21 × 9 / 30⌋ = 6, and Li + 6 = Ar (0) = EXALT[Su], so the clause passes.
  - `e`: refs `grahas ['Su']`, `signs [0]`, `role 'navamsha'`.
  - Fact "The Sun in Aries in the navāṃśa"; label "The Sun in its exaltation sign in the navāṃśa".
- **YO-T-NB-moon** (E10b-T-NB-moon)
  - Signs: Mo Sc (7), debilitated; λ = Ar.
  - Item `neechabhanga:Mo`.
  - `c.lagna`: factKey `houseFrom(none,La)`, value null, fails. Refs `grahas []`, `houses []`, `from 'As'`,
    `count null`, `role null`.
  - Fact "No graha of the seven exalted in the Moon’s debilitation sign"; label "A graha exalted in the Moon’s
    debilitation sign, in a kendra from the Lagna".
  - `c.moon`: the same, with `from 'Mo'`.
- **YO-T-TPL** (YO2; the family texts of §3.1, and T1-09's per-family list)
  - For each id of `CORE_1_IDS`, `figure.template` equals the §3.1 row, on the vectors above and on every incidence
    chart.

### 7.3 Derived (worked here)

**YO-D-AN** is the reference chart CHART1 at sign level: Ananya Rao, Chennai 1987-08-23 04:52 IST, a known time,
Lagna Cancer (§4.2, T1-09's example). On that date every graha keeps its sign all day (Y §4, §4.1, pyswisseph), so the
graha signs are also those of E2E Ananya, the unknown-time chart of the same date and place. The Lagna is CHART1's:
E2E Ananya's working-moment Lagna is Scorpio, and §4.2 gives its line.
- Input: λ = Cn (3); Mo Cn (3); Su, Ma, Me, Ve Le (4); Ju Ar (0); Sa Sc (7); Ra Pi (11); Ke Vi (5).
- Each body is placed at 15°00′ of its sign. Only sign-level fields are asserted.
- Lords from Cn: 1 Mo, 2 Su, 3 Me, 4 Ve, 5 Ma, 6 Ju, 7 Sa, 8 Sa, 9 Ju, 10 Ma, 11 Ve, 12 Me.

The assertions:
- **`gajakesari`** under the default `bphs-36.3`: absent.
  - `kendraFromMoon`: `houseFrom(Ju,Mo) = ((0 − 3) mod 12) + 1 = 10`, and it passes. The kendras from Cn are Cn, Li,
    Cp, Ar, so `bh = 1, 4, 7, 10` and `houses [1, 4, 7, 10]`. Fact "Jupiter in house 10 from the Moon", IC's example
    string.
  - `kendraFromLagna`: `houseFrom(Ju,La) = ((0 − 3) mod 12) + 1 = 10`, and it passes. Refs `houses [1, 4, 7, 10]` (λ
    is the Moon's sign, so the kendras are the same), `from 'As'`, `count 10`. Fact "Jupiter in house 10 from the
    Lagna".
  - The natures (Y §2): the Moon is 30° behind the Sun, so it is waning and a malefic; Mercury shares Leo with two
    malefics (the Sun, Mars) and one benefic (Venus), so it is a malefic. Venus is the only benefic besides Jupiter.
  - `beneficConjunct`: no benefic is in Ar, so it fails. Refs `houses [bh(Ar)] = [10]`, `role 'conjunct'`. Fact "No
    benefic with Jupiter".
  - `beneficAspect`: Li, the 7th from Ar, is empty, and Venus in Le aspects Aq, so no benefic fully aspects Ar and it
    fails. Refs `houses [10]`, `role 'aspect'`. Fact "No benefic aspecting Jupiter".
  - The `benefic` group fails, so the item is absent. Its `kendra` group holds, so its two passing clauses draw
    nothing. Its figure lights nothing and dashes `[10]` (§3.2), and its accessible line speaks the `benefic` group's
    two failing clauses (§4.2).
  - Under `moon-kendra` the item is present, with the one clause `kendraFromMoon`. Its line speaks that clause,
    T1-09's example in §4.2's form: "Jupiter in a kendra from the Moon: passes. Jupiter in house 10 from the Moon."
    (§4.2; §8 (h)).
- **`amala` `tenthFromLagna`.**
  - The 10th from Cn is Ar, holding `[Ju]` (a benefic), so it passes.
  - Refs: `grahas ['Ju']`, `houses [10]`, `from 'As'`, `count 10`, `role 'onlyBenefic'`.
  - Fact "Jupiter (benefic) in house 10 from the Lagna".
- **`raja:Ma-Ve`.**
  - rA = [5, 10] and rB = [4, 11]. o1 = ({10} ≠ ∅) ∧ (rB ∩ TRIKONA = ∅) is false. o2 = ({5}) ∧ ({4}) holds.
  - `lordshipA` `[5]`, `lordshipB` `[4]`. `conjunct` (both Le) passes with `houses [2]`.
- **`raja:Ma-Sa`.** rB = [7, 8]. o1 is false; o2 = ({5}) ∧ ({7}) holds. `lordshipA` `[5]`, `lordshipB` `[7]`.
- **`raja:Mo-Ma`.**
  - rA = [1] and rB = [5, 10]. o1 = ({1}) ∧ ({5}) holds. o2 = ({1}) ∧ ({10}) holds.
  - `lordshipA` = {1} ∪ {1} = `[1]`; `lordshipB` = {5} ∪ {10} = `[5, 10]`. Fact "Mars rules houses 5 and 10".
  - `conjunct`: Mo Cn, Ma Le, so it fails with `houses [1, 2]`. Fact "The Moon and Mars in different signs".
  - `mutualAspect`: the Moon aspects Cp, and Mars aspects Sc, Aq, Pi, so it fails with `houses [1, 2]`.
- **`dhana:Su-Ma`.**
  - P = {2, 11} and Q = {1, 5, 9}. rA = [2] and rB = [5, 10]. o1 = ({2}) ∧ ({5}) holds; o2 = (∅) does not.
  - `lordshipA` `[2]`, `lordshipB` `[5]`. Fact "The Sun rules house 2".
- **`viparita.harsha`.**
  - `lord` = Ju, with `houses [6]`. It passes (`always`).
  - `lordInDusthana`: `houseFrom(Ju,La) = 10`, so it fails with `houses [6, 8, 12]` and `count 10`.
  - Label "Jupiter in the 6th, 8th or 12th"; fact "Jupiter in house 10 from the Lagna".
  - The item is absent, so its figure lights nothing, although `lord` passes with `houses [6]`. Its dashed bhāvas
    are `[6, 8, 12]` (§3.2, Absent items).
- **`sakata`.**
  - `moonFromJupiter`: `houseFrom(Mo,Ju) = ((3 − 0) mod 12) + 1 = 4`, and it fails. Y §4.1 also says the Moon is the
    4th from Jupiter.
  - The 6th, 8th and 12th from Ar are Vi, Sc, Pi, so `bh = 3, 5, 9` and `houses [3, 5, 9]`. Refs `from 'Ju'`,
    `count 4`.
  - Cancellation `moonKendraFromLagna`: `count 1`, passes, `houses [1, 4, 7, 10]`, `veto true`.

**YO-D-AN-Sc** is YO-D-AN's graha signs with the Lagna in Scorpio, the working-moment Lagna of E2E Ananya (§4.2), each
body at 15°00′ of its sign. It is the case SCOPE C94 rules on: an absent item with a failing alternative in a group
that holds (§3.2 The drawn clauses, §9 D21). §8 (h) checks the same Gajakesari on the computed E2E Ananya chart; this
vector fixes it at sign level, worked by hand, for both twins. Only sign-level fields are asserted.
- Input: λ = Sc (7); Mo Cn (3); Su, Ma, Me, Ve Le (4); Ju Ar (0); Sa Sc (7); Ra Pi (11); Ke Vi (5).
- The bhāvas from Sc: Cp 3, Ar 6, Cn 9, Le 10, Li 12.

The assertions:
- **`gajakesari`** under the default `bphs-36.3`: absent.
  - `kendraFromLagna`, group `kendra`: `houseFrom(Ju,La) = ((0 − 7) mod 12) + 1 = 6`, not a kendra, so it fails. Refs
    `grahas ['Ju']`, `houses [1, 4, 7, 10]`, `from 'As'`, `count 6`. Fact "Jupiter in house 6 from the Lagna".
  - `kendraFromMoon`, group `kendra`: `houseFrom(Ju,Mo) = ((0 − 3) mod 12) + 1 = 10`, and it passes. The kendras from
    Cn are Cn, Li, Cp, Ar, so `bh = 9, 12, 3, 6` and `houses [3, 6, 9, 12]`. Refs `from 'Mo'`, `count 10`. Fact
    "Jupiter in house 10 from the Moon". The `kendra` group holds.
  - The natures read no Lagna (Y §2), so they are YO-D-AN's: the Moon and Mercury are malefics, and Venus is the only
    benefic besides Jupiter.
  - `beneficConjunct`, group `benefic`: no benefic is in Ar, so it fails. Refs `grahas ['Ju']`, `houses [bh(Ar)] =
    [6]`, `role 'conjunct'`. Fact "No benefic with Jupiter".
  - `beneficAspect`, group `benefic`: Li, the 7th from Ar, is empty, and Venus in Le aspects Aq, so it fails. Refs
    `grahas ['Ju']`, `houses [6]`, `role 'aspect'`. Fact "No benefic aspecting Jupiter".
  - The `benefic` group fails, so the item is absent. The drawn clauses are that group's two. `kendraFromLagna` fails,
    but it is an alternative of the `kendra` group, which holds through `kendraFromMoon`, so it is not drawn. The
    figure lights nothing and dashes `[6]` (§3.2). Under PORT §6.5 States as first written (every failing own clause of
    an absent item, §9 D21's Other reading) it would dash `[1, 4, 6, 7, 10]`, so the vector tells the two rules apart.
  - Its accessible line speaks the two `benefic` clauses only (§4.2): "A benefic with Jupiter: fails. No benefic with
    Jupiter." and "A benefic aspecting Jupiter: fails. No benefic aspecting Jupiter." (§8 (h)).

---

## 8. Tests

- **TypeScript, `test/yogas/figures.test.ts`** (new):
  - (a) Every vector of §7, read from `test/fixtures/external/IR-YO.json`. A vector's `source` that quotes Y in
    parentheses ("yogas §1.2 (…)") quotes Y's own words. A published vector whose `agreement` is
    `disagrees-by-setting` (YO-P-R12) names the disagreement, and both Raman charts' `notEnemySign` are evaluated under
    `relationshipMode = naisargika` as §7.1 works them: `enemy` on Chart 12 and on Chart 2.
  - (b) Over the 300 incidence charts of Y §9.3, both values of each variant setting, and the unknown-time charts of
    Y §9:
    - every condition of every item and every cancellation has `refs`, `label` and `fact`;
    - every item has `figure.template` equal to §3.1;
    - identities Y1–Y6 (§2.5) hold, Y3 for `d9Sign` too;
    - the conditions with no place (§3.2: no houses, no signs, `count` and `role` null) are exactly those whose value
      is null, and their fact keys are exactly `houseFrom(none,La)`, `houseFrom(none,Mo)` and `houseFrom(Mo,Mo)`;
    - lists are sorted, without duplicates and in range;
    - `role` is in §2.2's set;
    - `label` equals §2.4's template for its row (the strings typed from this file, not from code);
    - strings are NFC, and a fact with its marks folded (§4.2 `fold`) is in Latin letters;
    - a `dignity` fact names its value by display §2.5's English name (§4.2 Dignity words; W2).
  - (c) `label` is constant across charts for each (catalog id, condition id, fact key), and for Neecha-bhanga for
    each (key, condition id, fact key) (§4.1).
  - (d) For an applicable item of an unknown-time chart, the signs of its lit and dashed bhāvas (§3.2, over the drawn
    clauses), its `label`s and its `fact`s equal those of the same item evaluated at the window's last instant (§4.3,
    §5). R-K (§4.2 Unknown birth time), over instants spread across the window of each unknown-time chart:
    - every condition whose `fact` or `pass` differs from the working moment's belongs to an undetermined item, and
      has `valueVaries` or `passVaries` true (§4.4; a sample can miss a change but never invent one);
    - where the instance at another instant has another fact key for the condition (Viparīta's `{L}`), the item's
      `lord` condition has `valueVaries` true, so S13 marks the label (§4.2 item 3);
    - a lordship's `pass` and `houseFrom(none,La)`'s never differ (their results stay plain);
    - a condition whose value is null keeps the working moment's null, fact and "fails" wherever it is listed
      (on Chennai 1987-08-04 and 08-05 the Moon is debilitated in Scorpio and Mars in Cancer, so Neecha-bhanga lists
      `houseFrom(none,La)`, `houseFrom(none,Mo)` and `houseFrom(Mo,Mo)`), and has both fields false;
    - on 1987-08-24, when the Moon changes sign, some condition that reads no Lagna varies.
  - (e) A `rasiAspect` fact given to the refs builder throws.
  - (f) The §4.2 words on constructed rules and a computed chart:
    - `W` and `G` at a count of 1, from a graha ("with the Moon") and from the Lagna ("in house 1 from the Lagna");
    - `G`'s groups separated by "; ", so no group's grahas follow "with" ("Jupiter with the Moon; Mars and Mercury in
      house 4; Saturn in house 7 from the Moon");
    - `E(SEVEN_NOT_MO)`, which names the six grahas and never the Moon;
    - the `none` fact on a chart whose Ketu stands in Scorpio, exalted under the default node scheme
      (`computeChart`, Delhi, 2021-06-22 12:00 Asia/Kolkata: Lagna Vi, the Moon and Ketu in Sc);
    - every dignity value's words, `moolatrikona` included (§4.2 Dignity words).
  - (g) The navāṃśa boundaries of §5: Saturn in Aries at 13°19′59″, 13°20′00″, 19°59′59″ and 20°00′00″ gives the D9
    signs Cancer, Leo, Virgo and Libra, `e` passing only at the last, and the facts change with them.
  - (h) The clauses the accessible line speaks (§4.2), each in §4.2's two sentences:
    - on YO-D-AN, Gajakesari under `bphs-36.3` speaks `beneficConjunct` and `beneficAspect`, both failing ("A benefic
      with Jupiter: fails. No benefic with Jupiter."), and under `moon-kendra` the one passing clause ("Jupiter in a
      kendra from the Moon: passes. Jupiter in house 10 from the Moon.");
    - on YO-D-AN-Sc (§7.3), Gajakesari under `bphs-36.3` is absent and speaks the same two clauses, the failing
      `benefic` group, and not `kendraFromLagna` ("Jupiter in house 6 from the Lagna"), a failing alternative of the
      `kendra` group, which holds (§3.2, SCOPE C94);
    - on YO-P-R02 (§7.1), the present Gajakesari speaks its five passing clauses in the order of the fields, and
      neither failing alternative (`kendraFromLagna`, `beneficConjunct`): "Jupiter in a kendra from the Moon: passes.
      Jupiter in house 7 from the Moon.", "A benefic aspecting Jupiter: passes. The Moon aspecting Jupiter.", "Jupiter
      not debilitated: passes. Jupiter in a neutral sign.", "Jupiter not combust: passes. Jupiter not combust." and
      "Jupiter not in an inimical sign: passes. Jupiter in a neutral sign.";
    - on CHART1 computed (Chennai 1987-08-23 04:52 IST, Lagna Cancer) the same two clauses under `bphs-36.3`;
    - on E2E Ananya (the same date and place, unknown time; working-moment Lagna Scorpio), Gajakesari under
      `bphs-36.3` is absent and undetermined. It speaks `beneficConjunct` and `beneficAspect`, the failing `benefic`
      group, with no varies words. It does not speak `kendraFromLagna` ("Jupiter in house 6 from the Lagna"), which
      fails, and whose `passVaries` and `valueVaries` are true, because its `kendra` group holds through
      `kendraFromMoon` (§3.2, SCOPE C94). Its figure dashes `[6]`, Jupiter's bhāva (Aries from Scorpio), and not the
      kendras from the Lagna;
    - on E2E Ananya, Haṃsa (absent) speaks its two failing groups: `dignity`, then `kendraFromLagna` with the varies
      words after its result and its fact ("Jupiter in a kendra from the Lagna: fails, varies with birth time. Jupiter
      in house 6 from the Lagna, varies with birth time.");
    - on E2E Ananya, Viparīta's Harṣa speaks "Mars in the 6th, 8th or 12th, varies with birth time: fails, varies
      with birth time. Mars in house 10 from the Lagna, varies with birth time." (§4.2 item 3).
  - (i) §4.4's fields:
    - present on every condition and cancellation of an undetermined item, absent from every applicable item;
    - E2E Ananya under both Gajakesari variants: §4.4's vectors (`valueVaries` exactly where the fact key reads the
      Lagna and the value is not null; `passVaries` exactly there but for the tests `always`; `appliesVaries`
      exactly for the cancellations with a condition that reads the Lagna);
    - Chennai 1987-08-24: Sunaphā's `second` true and true, its `twelfthEmpty` false and false;
    - Chennai 1987-08-04 and 08-05: `neechabhanga:Mo`'s `debilitated` true and true on the 4th, decided in the segment
      where the catalog emits no item for the Moon, and false and false on the 5th;
    - without a window: every field true, but a null value's two fields and an `always` test's `passVaries` false;
    - under `measure = 'kalamsha'` (`test/yogas/unknown-time.test.ts`, the vectors of §4.4 Known over-marks): E2E
      Ananya's `notCombust` false and false; New York 2021-02-15 true and true (false and false under `longitude`);
      Tromsø 2012-05-21 true and true.
    - the kālāṃśa cuts (`combustFlagCuts` run for the six grahas) against Y §4.1's kālāṃśa vectors, worked by hand
      with pyswisseph: on E2E Ananya, New York 2021-02-15, Tromsø 2012-05-21, Chennai 1979-11-20 (a change that only
      step 3 finds) and the polar day 2340-09-22 (changes that only step 1's δ zero reveals), the cuts are exactly the
      listed instants, each to 0.01 s, and at each the flags that change (read 10⁻⁷ d to each side) are exactly the
      listed grahas'.
    - per piece, on each of those days and on New York 2021-02-15 under `longitude`: the six flags of the engine's
      own combustion, read every minute of the day, never differ between two consecutive minutes unless one of the
      six's cuts lies between them, and the flags at the pieces' midpoints, in time order with repeats folded, equal
      the minutes' flags folded. The same for the window (`yogaWindowEnds`, `yogaWindow`) and the flags the catalog
      reads (`COMBUST_READ`, Jupiter's): an end of its segments lies between two minutes whose Jupiter flags differ,
      and its segments' Jupiter flags folded equal the minutes' folded.
    - `COMBUST_READ` is exactly the set of grahas X with a `dignity.combustion.<X>` key read by some rule or listed
      cancellation of `core@1` (`instanceKeysRead`), over the instances of every segment of E2E Ananya's window under
      both Gajakesari variants.
  - The marks of §3.2 that the vectors state (`lit`, `dashed`, `hatched`) are formed in the test from `refs`,
    `pass`, `group` and `present`, as §3.2 defines them (the drawn clauses). Two vectors are present items with a
    failing clause in a group that holds, each lighting its passing clauses and dashing nothing: YO-P-R02's
    Gajakesari (its `kendra` and `benefic` groups each hold with one clause failing) and YO-P-R12's Adhi (its `Me`
    group holds through `mercuryMalefic`). One is an absent item with a failing clause in a group that holds, which
    dashes the groups that fail only: YO-D-AN-Sc's Gajakesari (`[6]`, not `kendraFromLagna`'s kendras).
- **Python, `oracle/tests/test_yogas.py`:** the same §7 vectors, the §4 strings for every fact kind, (g)'s navāṃśa
  boundaries, (d)'s R-K checks between the working moment and the window's last instant, and (i)'s §4.4 vectors from
  the oracle's own window (`window_presence`'s segments), except (i)'s kālāṃśa fields, cuts and pieces, which have no
  oracle twin because the oracle implements only the longitude measure (§11 R8). `COMBUST_READ` and the window's cuts
  at Jupiter's flag under `longitude` have one: `test_combust_read` checks `yogas.COMBUST_READ` against the grahas
  whose `dignity.combustion.<X>` key the oracle catalog's items read (300 charts under the defaults and every sweep
  patch, and every segment of E2E Ananya's window under both Gajakesari variants), and `test_window_combust_cuts`
  checks on Chennai 1994-11-04 that Jupiter's flag holds on each segment of the window and that the Moon's flag change
  lies inside one. As the file already does for Y's tables, it reads §2.4's test and label table and §3.1's template table from this markdown at
  test time, so a slip in transcribing them into `yogas.py` shows up.
- **Cross-check:** `yogas-ext` exact over every dump case and the variant sweep (Y §8, §9.5).
- **Never weakened:** expected values come from this file and from the published charts, never from the TypeScript
  output.
- **Fast loop** (the package's own work):
  1. `npx vitest run test/yogas`;
  2. `python -I -m pytest oracle/tests/test_yogas.py`;
  3. the dump comparison of `yogas-ext`;
  4. the full gate as the final evidence.

---

## 9. Decisions

- **D1 [IMPL] `∈ H` lights the whole set `B(R, H)`.**
  - Decision: the bhāvas lit are the whole required set, not X's bhāva alone.
  - Reason: T1-09's Mahāpuruṣa template says "kendras from the reference lit", and a failing clause's dashed set is
    what the rule asks for. X's own bhāva comes from `grahas`.
  - Other reading: X's bhāva only (the frozen prototype's badge place). It is not adopted. The badge still stands by X.
- **D2 [IMPL] Negated tests give no houses or signs.**
  - Decision: `∉ H`, `∉ K` and `≠ true` give `houses []` and `signs []`.
  - Reason: lighting or dashing a forbidden set reads as a requirement. The `count` (houseFrom) or the `role` still
    gives the clause its badge.
- **D3 [IMPL] Role `none`, not `empty`.**
  - Decision: an `= 0` test has role `none`, and the badge must name the set.
  - Reason: T1-09's badge word "empty" (Kemadruma) is false where the Sun, the Moon, a node or the reference itself
    stands in the bhāva. Kemadruma's `moonSignEmpty` bhāva always holds the Moon.
- **D4 [IMPL] The reference is in `from`, not in `grahas`.**
  - Decision: `grahas` holds the grahas the clause tests, and the reference is reported in `from` only.
  - Reason: it keeps Y1–Y2 exact. The frozen prototype repeats the reference in `grahas`; Y5 (§2.5) reads
    `grahas ∪ from`.
- **D5 [IMPL] Rāja and Dhana light only the qualifying lordships.**
  - Decision: the lit bhāvas are the lordships that make the pair (§2.3). The `fact` still states every ruled house
    ("Venus rules houses 5 and 12"), and so does the value.
  - Reason: this follows `core@1`'s association-only reading of the pair (Y §3.12, §3.13; Y §11 Q22, DISPUTED). A
    pair is made by one lordship on each side, and no other lordship of either lord enters the rule, so the figure
    lights the lordships the rule counts. Raman's remarks agree with this without deciding it. Chart 66 names Mars as
    lord of the 2nd and Mercury as lord of the 9th, and Chart 20 names the lords of the Lagna, the 5th and the 9th.
    Neither remark states a rule about the other lordships: Chart 20 calls the yoga not wholly pure and names no cause.
  - Other reading: BPHS 34.15 (Y §3.12, [VERIFIED BPHS-S 34.15] there; Q22's other reading, not applied by `core@1`).
    A lord of a kendra or a trikoṇa that also owns an evil house does not cause a Rājayoga by mere relation. Under that
    reading a 12th or an 8th lordship can deny the pair, and the figure would have to show it. T1-09's "their ruled
    bhāvas lit" is not adopted either: it would light a 12th or an 8th that `core@1`'s rule does not count.
- **D6 [IMPL] `dignity` signs are the sign sets of the tested keys** (§2.2 `S(X, K)`).
  - Reason: the figure can mark where X would satisfy the clause. Relational keys have no fixed sign, so they give
    none.
- **D7 The label wording is S2's.**
  - Decision: `label` is S2 §6.4–§6.5 word for word (S2 R10).
  - Reason: the e2e copy checks stay green when S2 adopts it. The IAST and Devanagari modes, the titles and the run
    styling stay in the renderer (they are names and display, not astrology; D24).
- **D8 [IMPL] Labels use ordinals; facts use cardinals.**
  - Decision: facts say "house N" with a cardinal number, as IC's example "Jupiter in house 10 from the Moon" does,
    except that a count of 1 from a graha says "with" (§9 D14). Labels keep S2's ordinals.
  - Reason: the label is the requirement ("in the 6th, 8th or 12th"), and the fact is the count found.
- **D9 The template depends only on the catalog id** (§3.1). It does not depend on the variant or on presence.
- **D10 [IMPL] `sameSign` lights one bhāva or dashes two.**
  - Decision: a true `sameSign` gives the shared bhāva. A false one gives both bhāvas, dashed.
  - Reason: the dashed pair shows where each graha stands.
- **D11 [IMPL] `lordOf` has `count null`.**
  - Decision: the lordship house goes in `houses`, with role `lord`.
  - Reason: `count` is reserved for "house n from `from`".
- **D12 [IMPL] The `grahasInKendra` fact groups its members by house, and "; " separates the groups.**
  - Decision: "Mars in house 4; Saturn in house 7 from the Lagna"; "Jupiter with the Moon; Mars and Mercury in house
    4; Saturn in house 7 from the Moon".
  - Reason: "in a kendra" alone would hide where each graha is. The groups cannot be joined with ", " and " and ",
    because `L` joins the names inside a group with the same words. "Jupiter with the Moon and Saturn in house 10 from
    the Moon" reads as Jupiter with both the Moon and Saturn, and "Saturn in house 1, the Sun and Mercury in house 4
    and Jupiter in house 10" nests one list in another. The fact is the text a screen-reader user hears, with no chart
    to settle the reading.
  - Other reading: the with-group last ("Saturn in house 10 from the Moon and Mars with the Moon"). It is not adopted:
    it leaves the kendra order, and the groups with several members still nest " and " lists.
- **D13 [IMPL] The fields are built once.**
  - Decision: `refs`, `label` and `fact` are built for the working-moment evaluation only (`evaluateInstance`). They
    are not built in `windowRecords`. §4.4's `valueVaries` is decided there from what the fact reads (the value, and
    the natures or kendras of §4.4), never from the words.
  - Reason: no field carries a window value. It also keeps the unknown-time window free of string building (§10).
- **D14 [IMPL] A count of 1 from a graha reads "with".**
  - Decision: `W(n, R)` (§4.2) says `with N(R)` for n = 1 when R is a graha, and `houseFrom`, `grahasIn` and the
    groups of `G` all use it. From the Lagna, n = 1 stays "in house 1 from the Lagna".
  - Reason: one relation must be worded one way in one clause table. Kemadruma's `moonConjunct` and its
    `kendraFromMoon` cancellation can name the same graha in the Moon's sign. "In house 1 from the Moon" is not how
    jyotiṣa says that a graha is with the Moon, and S2's labels say "with" ("A tārāgraha with the Moon").
  - Other reading: "in house 1 from N(R)" everywhere. It is not adopted, for the idiom.
- **D15 [IMPL] A fact that says "none" names the set counted.**
  - Decision: `E(SEVEN_NOT_MO)` lists the six grahas counted ("none of the Sun, Mars, Mercury, Jupiter, Venus and
    Saturn"), and the `none` fact of Neecha-bhanga says "no graha of the seven" (§5).
  - Reason: a fact states what this chart has. "None of the seven grahas but the Moon in a kendra" reads as "only the
    Moon in a kendra", which is false whenever the Moon is not in one (YO-P-R08: the Moon in bhāva 6). "No graha
    exalted in Scorpio" is false under the default node scheme, which exalts Ketu there (§5; YO-P-R10).
- **D16 `label` and `fact` are descriptions, not prose** (NORTH-STAR §2.22).
  - Decision: NS §2.22's yoga output has "no prose and no numeric score". `label` and `fact` keep that rule. The label
    restates the rule's condition and the fact states the value found. Both are built from the fixed templates of §2.4
    and §4.2 over the condition's own fact key and value. Neither interprets a result, gives a reading or a judgement,
    or adds a score.
  - Reason: T1-09 asks for "the fact in words (YO3)" so that the clause table and the spoken figure need no
    astrology in the renderer (D24). §2.22 forbids interpretive text about what a yoga means. A condition named in
    words is not that.
- **D17 [IMPL] The accessible line speaks the clauses the figure draws.**
  - Decision: a present item's line speaks its passing own clauses, and an absent item's the own clauses of the
    groups that fail; the cancellations follow (§4.2; the drawn clauses of §3.2, SCOPE C94).
  - Reason: the line is the figure in words (T1-09: "The chart's spoken list gains the figure"), and T1-09 makes the
    clause table "the full text". An absent item's figure draws the failing clauses of the groups that fail only
    (PORT §6.5 States as C94 amends it), so its line names the clauses that keep the yoga from forming.
  - Other reading: every clause after the status, as in the clause table. It is not adopted: the line would speak
    clauses the figure does not draw, and T1-09's own example (the whole line under `moon-kendra`) would no longer be
    a line of the figure.
- **D18 The dignity words of a fact are display §2.5's English names** (W2).
  - Decision: "Jupiter in its moolatrikona sign", "Jupiter in a great friend’s sign", and so on, with the names of
    `DIGNITY_NAMES[k].english` lower-cased (§4.2).
  - Reason: W2 asks for one relation vocabulary, built on `DIGNITY_NAMES`, per label mode. In the English label mode
    S2's Value cell prints `Moolatrikona`, so the fact must not say "mūlatrikoṇa". S2's Mahāpuruṣa label says
    "mūlatrikoṇa", and §11 R3 asks S2 to rule on it.
- **D19 [IMPL] A spoken clause states the requirement, its result, then the fact found** (changed 2026-12-11).
  - Decision: `fold(label): passes. fold(fact).` and `fold(label): fails. fold(fact).` (§4.2 A clause).
  - Reason: the fact is the value found, true of the chart whatever the result, and the label is the requirement the
    result is about. The earlier form, `fold(fact): passes` / `fold(fact): fails`, joined the finding to the
    requirement's result. For a failing clause it then said the opposite of the chart: "No benefic with Jupiter:
    fails" is heard as "it is false that no benefic is with Jupiter", on a chart where none is. On E2E Ananya's absent
    Anaphā the failing fact "Mars, Mercury and Venus in house 2 from the Moon" would have been followed by "fails"
    although all three are there. T1-09's own example was a passing clause, where fact and requirement agree, so it
    never showed the fault.
  - Why two sentences: the fact begins with a capital (`Cap`, §1). Joined after a comma ("…: fails, no benefic with
    Jupiter") it would need its first letter lower-cased, and a renderer that re-cases engine text would have to know
    which words are names ("Jupiter", "Mars") and which are not ("The Moon", "No benefic"). As its own sentence it
    keeps the engine's text as it is.
  - Other reading: keep `fold(fact): passes` for passing clauses and use `fold(label): fails (fold(fact))` for
    failing ones. It is not adopted: one clause would be worded two ways by its result, and the passing form would
    never say what the clause requires.
- **D20 [IMPL] §4.4's fields evaluate the working-moment rules, and are not in `yogas-ext`** (2026-12-12).
  - Decision: `valueVaries`, `passVaries` and `appliesVaries` evaluate the item's working-moment rules (its own and
    its cancellations') on every alternative of Y §4.1's window, wherever the catalog emits the item or not.
    `valueVaries` compares what the `fact` states, not the value alone. `yogas-ext` does not carry the fields.
  - Reason: the fields say whether a stated value can be otherwise at another instant, and the stated value is the
    working moment's fact about its own grahas. A segment where the catalog emits no such item still has that fact,
    true or false: skipping it would speak "The Moon debilitated" as known on Chennai 1987-08-04, when the Moon enters
    Scorpio after midnight (R-K), and counting it as varying would mark "The Sun and Mars in one sign" on E2E Ananya,
    where it holds all day (W14). The fact is what S13 speaks: its nature notes and its kendra groups are part of it,
    so a change of those alone sets `valueVaries`. The dump cases all have a known time, so the fields would never
    appear in `yogas-ext`. Both sides check them on §4.4's vectors, as they check `presenceVaries`.
  - Other readings: decide each condition on the instance the catalog emits in each segment (Y §4.1's outcome),
    with a segment where it is absent counted as varying (it marks facts that cannot vary, against W14) or skipped (it
    misses changes, against R-K); compare the value alone (it speaks a working-moment nature note as known when only
    Mercury's nearest-tie nature differs).
- **D21 The figure draws the clauses that decide the item's state** (SCOPE C94, 2026-12-14).
  - Decision: a present item draws its passing own clauses, and an absent item the own clauses of the groups that
    fail (§3.2 The drawn clauses). The figure, its steps and its spoken line follow this; the conditions card keeps
    every clause in its groups.
  - Reason: a group is an OR of its clauses (Y §3), so a failing alternative of a group that holds is not a reason
    for absence. Drawn as one, it contradicts the rule: on E2E Ananya the figure said that Gajakesari fails on
    "Jupiter in a kendra from the Lagna" while Jupiter stands in the 10th from the Moon all day, which satisfies the
    same group, and on CHART1 it gave the failing "Mercury in the 6th, 7th or 8th from the Moon" as a reason Adhi
    fails while Adhi's own `mercuryMalefic` clause ("Mercury a malefic, so not required") passes. On a present item a failing alternative was dashed on a
    bhāva the item also lit (CHART1 Rāja Ma–Ve, bhāva 2).
  - Other reading: PORT §6.5 States as first written, "the failing clauses only", every failing own clause of an
    absent item and every own clause of a present one. It is not adopted (C94).

---

## 10. Bench budget

- **Baseline.** `evaluateYogas` alone was measured on 300 seeded charts × 5 rounds after one warm-up round (a scratch
  vitest file outside the repo; Apple M3 Pro; 2026-12-11). Each chart has 31–42 items and 102–175 conditions.
  - The first run, at an unrecorded load: median 0.12 ms, p95 0.32 ms.
  - Three runs at load 23–31: median 0.056–0.058 ms, p95 0.073–0.076 ms.
- **Budget with YO1–YO3.** `evaluateYogas` p95 ≤ 0.5 ms per chart, measured the same way, which is under 4% of the
  15 ms chart budget. The figures are recorded in the landing evidence, not judged by a timed vitest file (the gate's
  timed lane is a fixed list).
- **Measured with the package landed** (2026-12-11, the same method; "without" is the same process with
  `describeConditions` replaced by a pass-through, so the two are compared at one load). The machine ran about
  twenty-five agents (load 29–35), so no figure here judges the budget; the quiet measurement, and `npm run
  bench:host`, are the lead's at the phase barrier.
  - Before this round's cost cuts (label templates split once instead of a regular-expression replace per condition;
    no Set and sort for a list that is already ascending; no case copy where `Cap` changes nothing), one run at load
    30: median 0.215 ms and p95 1.80 ms with the fields; median 0.066 ms and p95 0.189 ms without.
  - After, three runs: median 0.149–0.157 ms and p95 0.56–0.62 ms with the fields; median 0.065–0.069 ms and p95
    0.22–0.35 ms without. The fields' share of the median fell from 0.149 ms to 0.084–0.088 ms.
  - A review run (2026-12-12, the same method, load 30.6 and 33.9): median 0.191–0.299 ms and p95 1.02–1.34 ms with
    the fields; median 0.068–0.127 ms and p95 0.35–0.36 ms without.
  - If the quiet p95 is over 0.5 ms, the remedy is to cache each label per process: by §4.1 it is a pure function of
    (template, condition id, fact key, item key), so it need not be rebuilt per chart.
- **Unchanged.**
  - IC §14 line 5: `computeChart`, host A, p95 ≤ 15 ms with `sensitivity: false` and ≤ 35 ms with it on (D36). This
    must hold with the package landed, and is measured with `scripts/bench-host.mjs`.
  - The Yogas cold view switch, 150 ms, with no named exception (PORT §6.5).
- **The unknown-time window** (§4.4). It now also evaluates each undetermined item's working-moment rules on every
  alternative, and builds no words there (§9 D13). It has no budget of its own, and no IC §14 line measures it: it is
  part of `computeChart` for an unknown-time chart, while line 5 measures the bench's natal chart, whose birth time is
  known (`scripts/bench-host.mjs`; only line 24, the kāraka day, sends `timeKnown: false`). An unknown-time
  `computeChart` took about 180–400 ms in the measurements below, so no IC §14 budget covers it. Its figures are
  recorded here for the lead's quiet measurement; no budget is set or changed here.
  - Measured at load 34–35 (2026-12-12; Chennai 1987-08-23, 08-24 and 08-04, 17–27 segments, 28–35 undetermined
    items, 60 rounds): `evaluateYogas` with its window, median 6.0–7.5 ms; the §4.4 evaluation alone (each
    working-moment rule's facts, passes and stated values over the segments), median 1.3–1.9 ms.
  - The kālāṃśa cuts (Y §4.1 steps 1–4, §11 R8), medians at load 16 (2026-12-12, after the δ-zero split; 15 rounds
    of the window, 7 of the chart; `cost.probe.ts` in the IR3 fix round's scratch), `longitude` against `kalamsha`:
    `yogaWindow` 20.7 against 62.2 ms on E2E Ananya, 14.6 against 65.7 ms on New York 2021-02-15, 4.4 against 58.5
    ms on Tromsø 2012-05-21; `kalamshaCombustCuts` alone 50.8, 49.5 and 51.6 ms; `computeChart` 194 against 260 ms,
    184 against 205 ms and 261 against 292 ms. The IR3 review measured, at load 24.7, `yogaWindow` 31.1 against 78.4,
    17.9 against 103.5 and 6.8 against 73.3 ms, and `computeChart` 269 against 292, 258 against 318 and 335 against
    398 ms (kalamshaCombustCuts alone 43–54 ms at load 17.3).
  - Those figures cut at all six flags. Since IR3 review 2 the window cuts at the flags the catalog reads (Jupiter's;
    Y §4.1 Decision, §11 R8). Medians at load 12.5–13.4 (2026-12-12; 9 rounds of the cuts and the window, 7 of the
    chart; `cost.probe.ts` in the IR-YO TS fix round's scratch), on E2E Ananya, New York 2021-02-15 and Tromsø
    2012-05-21: under `kalamsha` the cuts (`combustFlagCuts`) 47.3, 46.8 and 58.1 ms for the six grahas against
    16.7, 18.7 and 21.4 ms for Jupiter's flag alone; `yogaWindow` 34.7, 35.9 and 20.4 ms; `computeChart` 235, 218
    and 268 ms. Under `longitude`: the cuts 6.1, 2.2 and 1.6 ms against 2.9, 2.0 and 1.6 ms; `yogaWindow` 14.8, 18.1
    and 4.7 ms; `computeChart` 175, 175 and 243 ms. These are noisy figures for the lead's quiet measurement.
  - Where the cuts cost most: step 1 reads ARMC with `lagnaAndMc` (a houses call, 13–21 µs) once per body (now the
    Sun and Jupiter) at every sample and in every halving of each bisection, and step 3 reads the flags with a full
    `bodyPositions` and `combustion` at every point. If the lead wants them cheaper still, ARMC can be read once per
    instant for the bodies, or from sidereal time as `combustion` does (that needs an export from `ephemeris.ts`,
    AC's file).
- **Dump size.** This is informational. The added fields are about seven short leaves per condition and one string
  per item.

---

## 11. Requests (files IR-YO does not own) and what is not done here

1. **INT, `docs/ARCHITECTURE.md` "Extension: yogas-ext".** Replace the record block with §6's, and add "Rules:
   IR-YO §2–§4 (refs, figure, label, fact)". In 2B, fold §1–§5 into `docs/spec/yogas.md` as §5.5 and replace Y §8's
   block with §6's.
2. **IR-SKY R4, done** (IR-YO's own files, one merge; guarded by `test/shared/houseFrom.test.ts`):
   - `src/engine/yogas/catalog.ts` (Parivartana's class, `:520` as landed) calls `houseFrom(facts.sign[a],
     facts.lagnaSign)` and `houseFrom(facts.sign[b], facts.lagnaSign)`, imported from `@shared/astro/houseFrom`;
   - `countFrom` leaves the `./facts` import (`:41–48` as landed);
   - `facts.ts` `countFrom` is deleted in the same merge.

   No request to another package.
3. **S2 (owner of `src/renderer/src/model/yogas.ts`; R10).**
   - `label` is the English plain text only. The label modes (IAST, Devanagari), the row titles and the `{L}` run's
     unknown-time drawing need S2's parts, so the §6.4–§6.5 tables cannot be retired without losing them.
   - Proposed instead: keep the parts, and add to S2's unit test an assertion that `plainText(conditionLabel(item, c),
     'latin') === c.label` (and likewise `CANCEL_LABELS[ruleId]` against each cancellation condition's `label`) for
     every condition of the e2e charts. The two then cannot drift.
   - R10's second half, a `source` per `YogaRuleCheck`, is not in IC's contract. It needs IC first and is not done
     here.
   - Four labels of S2 §6.4 need S2's ruling (D7: S2 owns the wording): two say less than the rule (§9 D15 corrected
     the matching facts), and two more read badly on some charts. The proposals are below. When S2 rules, IR-YO
     mirrors the ruled label in §2.4, in `figures.ts` (`LABELS`, `NONE_LABELS`) and in `yogas.py` (the §2.4 table,
     `LABEL_NONE`), in one merge. The two that say less than the rule:
     - Kemadruma `kendraFromLagnaEmpty`, "None of the seven grahas but {Mo} in a kendra from the Lagna", can be read
       as "only the Moon in a kendra". Proposed: "None of the Sun, Mars, Mercury, Jupiter, Venus and Saturn in a
       kendra from the Lagna", keeping the title "Rāhu and Ketu are not counted; the Sun is."
     - Neecha-bhanga `c.lagna` and `c.moon` with `none`, "A graha exalted in {P}’s debilitation sign, in a kendra from
       …", leads a reader to expect a pass when Ketu, exalted in Scorpio under the default node scheme, stands in a
       kendra. Proposed: "A graha of the seven exalted in {P}’s debilitation sign, in a kendra from …".

     The two that read badly:
     - Neecha-bhanga `b.lagna` and `b.moon` when E = P. This holds for Mercury alone: Virgo, its exaltation sign, is
       also its own sign. The label then reads "Mercury, lord of Mercury’s exaltation sign, in a kendra from the
       Lagna". The condition is right, but the self-reference reads as a template slip. Proposed: when E = P, "{P},
       lord of its own exaltation sign, in a kendra from …" ("Mercury, lord of its own exaltation sign, in a kendra
       from the Lagna").
     - Mahāpuruṣa `dignity`, "{X} in own, mūlatrikoṇa or exaltation sign". Display §2.5's English name of the relation
       is "Moolatrikona" (`DIGNITY_NAMES.moolatrikona.english`), which S2's own Value cell prints in the English label
       mode and which the fact now uses (§9 D18, W2). S2 to rule which word the English label mode uses for the
       relation; the label and the fact then follow it.
   - S2's Value-cell title for `houseFrom(none,·)` (S2 §6.4's value table, "No graha is exalted in this sign";
     `model/yogas.ts` `factValue`) makes the claim §9 D15 corrected in the fact: under the default node scheme Ketu is
     exalted in Scorpio (YO-P-R10, and the Delhi 2021-06-22 chart of §8 (f), whose dignity column shows Ketu
     exalted). Proposed: "No graha of the seven is exalted in this sign".
4. **S13 (T1-09 figure; IN-yoga).**
   - The badge word of role `none` names the set ("no tārāgraha", "none of the Sun, Mars, Mercury, Jupiter, Venus and
     Saturn"), never "empty" (§9 D3).
   - A Rāja/Dhana figure lights `refs.houses` of `lordshipA`/`lordshipB`, the qualifying lordships (§9 D5), not
     every ruled house.
   - The lit, dashed, badge and hatch sets are §3.2's. An absent item draws the failing clauses of the groups that
     fail only, and a present item its passing clauses only (§3.2 The drawn clauses, §9 D21, SCOPE C94). The lead
     amends PORT §6.5 States to match at the 2B fold.
   - A clause with no place (§3.2: no houses, no signs, `count` and `role` null) is listed under the chart in words
     and counts as drawn. In `core@1` these are the conditions whose value is null: `houseFrom(none,·)` (Neecha-bhanga
     c.* for P = Mo) and `houseFrom(Mo,Mo)` (Neecha-bhanga `b.moon` for P = Ju, `a.moon` for P = Ma). A ref whose
     only content is `grahas` has no mark of its own, so the `every clause drawn` check must count these as drawn by
     the words, not look for a mark.
   - `refs.signs` are rāśi signs for role `dignity` and navāṃśa signs for role `navamsha` (§2.2). S13 never draws a
     D1 mark from a `navamsha` ref's signs.
   - The accessible figure line speaks each clause as §4.2 gives it, in the order of the fields: `fold(label) + ":
     passes. " + fold(fact) + "."` or `… ": fails. " …`, two sentences, each clause ending with its full stop, so
     clauses follow one another with a space (§9 D19; the earlier `fold(fact): passes` form is withdrawn). The words
     before the clauses and the words that introduce a cancellation are S13's (IN-yoga §5). It speaks the clauses the
     figure draws: the passing own clauses of a present item, the own clauses of the groups that fail of an absent
     item, then the cancellations (§9 D17, D21; SCOPE C94). It folds the marks of `label` and `fact` into Latin
     letters (`latinName`; IN-yoga §5, A11Y-008), as Copy as text does. Where the varies words apply (§4.2 Unknown birth time), they go before the
     full stop of the result's sentence and of the fact's sentence, and before a marked label's colon.
   - **Unknown birth time (R-K, W8, W14, W16), §4.2.** Under an unknown birth time every `fact` and result of an
     `undetermined` item is a working-moment value, and §4.4's fields say which can differ within the window. S13
     draws in the shared varies mark, and speaks followed by ", varies with birth time", exactly: a fact whose
     condition has `valueVaries` true; a result ("passes", "fails") whose condition has `passVaries` true; Viparīta's
     `lordInDusthana` label, before its colon, when the item's `lord` condition has `valueVaries` true (found by
     figure template `viparita` and the two condition ids); and whether a cancellation applies, wherever S13 states
     it, when its `appliesVaries` is true. Nothing else is marked: the clauses of an applicable item have no such
     fields and stay plain, and so do a clause whose value is null and a lordship's "passes". The earlier interim
     (every clause of an undetermined item marked) and its W14 exception are withdrawn.
     - The lines to assert, on E2E Ananya under `bphs-36.3`: Gajakesari's "A benefic with Jupiter: fails. No benefic
       with Jupiter." and "A benefic aspecting Jupiter: fails. No benefic aspecting Jupiter." (its `kendraFromLagna`
       is a failing alternative of a group that holds, and is not spoken: SCOPE C94); Haṃsa's two failing groups,
       its dignity clause first, "Jupiter in own, mulatrikona or exaltation sign: fails. Jupiter in a neutral sign."
       and then "Jupiter in a kendra from the Lagna: fails, varies with birth time. Jupiter in house 6 from the Lagna,
       varies with birth time."; Viparīta's Harṣa "Mars in the 6th, 8th or 12th, varies with birth time: fails, varies with birth time. Mars in
       house 10 from the Lagna, varies with birth time." (§8 (h)).
     - S2 (R16): its Value and Result cells are marked by the same `valueVaries` and `passVaries`, and its
       `valueReadsLagna` and `passReadsLagna` stop deciding them. On E2E Ananya the two give the same marks (§4.4
       vectors). On Chennai 1987-08-24 the fields also mark Sunaphā's `second`, which reads no Lagna.
   - **Label modes (W2), §4.2.** `fact` is English Latin-mode text, for Copy as text and the spoken line in every
     label mode. S13 shows it on screen in the English label mode only. In the IAST and Devanagari modes the clause
     table keeps S2's label-mode cells. An on-screen fact in those modes needs a parts form of `fact`, a contract
     change through IC §4 and §5.4.
   - T1-09's spoken example (INSTRUMENTS.md T1-09 Accessibility), for the lead to amend (R-E):
     - its reference chart is CHART1, Ananya Rao, Chennai 1987-08-23 04:52 IST, Lagna Cancer (§4.2), not E2E Ananya,
       the unknown-time chart of the same date and place, whose working-moment Lagna is Scorpio;
     - its clauses take §4.2's form (§9 D19): under `moon-kendra` "Figure: Gajakesari. Jupiter in a kendra from the
       Moon: passes. Jupiter in house 10 from the Moon."; under the default `bphs-36.3` the two failing clauses "A
       benefic with Jupiter: fails. No benefic with Jupiter." and "A benefic aspecting Jupiter: fails. No benefic
       aspecting Jupiter." (§7.3);
     - on E2E Ananya the `bphs-36.3` line speaks the two failing clauses of the `benefic` group, with no varies
       words: the failing `kendraFromLagna`, which reads the Lagna, is an alternative of the `kendra` group, which
       holds through `kendraFromMoon` (§4.2, §4.4, SCOPE C94). S13's e2e must be written against the chart it
       names.
   - The other plan text that SCOPE C94 changes, for the lead to amend at the 2B fold with PORT §6.5 States (R-E):
     - PORT §6.5 Unit tests ("lit bhāvas = ∪ `refs.houses` of passing clauses; dashed bhāvas = refs of failing
       clauses; badges = clauses with `count` or `role`"): the lit and dashed bhāvas and the badges are §3.2's, over
       the drawn clauses. A present item dashes nothing, an absent item lights nothing and dashes only the groups that
       fail, and a failing alternative of a group that holds has no badge.
     - INSTRUMENTS T1-09's per-family list (Gajakesari: "seven under `bphs-36.3`") and its Tests line ("lit bhāvas =
       ∪ refs of passing clauses; badges = clauses with a count or role"): the same wording, one badge per drawn clause
       with a count or a role. Gajakesari has seven only when it is present with all seven clauses passing. YO-P-R02's
       present Gajakesari draws five clauses, each with a role or a count (§8 (h)); E2E Ananya's and YO-D-AN-Sc's
       absent one draws the two `benefic` clauses (§7.3).
5. **S2 R16's per-condition varies fields: specified and built here** (§4.4, §9 D20; 2026-12-12).
   - Built in the engine (`src/engine/yogas/index.ts` `windowRecords`, `recordRule`, `markRule`; `figures.ts`
     `statedValue`; Y §3's one walk of a rule, `dsl.ts` `walkRule`, shared with `evaluateRule`) with §8 (i)'s tests.
     They are not in `yogas-ext` (§6).
   - **IR-YO-oracle** (`oracle/py/yogas.py`, `oracle/tests/test_yogas.py`), opened after review 2 (2026-12-12), when
     the oracle had no twin of §4.4 and the fields had no independent check (§8 (Python) and §9 D20 require one).
     Done: checked 2026-12-15 against the file as it stands, `test_yo_varies_fields` (items 1 and 2), `_yo_rk` (item
     3), `test_yo_spoken_clauses`' Harṣa line (item 4) and the cross-references (item 5); the file passes whole.
     1. In `evaluate` and `window_presence`, evaluate each undetermined item's working-moment own and cancellation
        rules on every alternative of its window, whether the catalog emits the item there or not (§4.4 "The rules
        evaluated", "A segment where the catalog does not emit the item"). `valueVaries` compares the §4.2 `fact`
        string or §4.4's stated value; `passVaries` and `appliesVaries` compare `pass` and `applies`. Apply the
        no-window rule: every field true but a null value's two fields and a test `always`'s `passVaries`.
     2. Assert §4.4's vectors and §8 (i): E2E Ananya under both Gajakesari variants; on 1987-08-24 Sunaphā's `second`
        true and true and its `twelfthEmpty` false and false; `neechabhanga:Mo`'s `debilitated` true and true on
        1987-08-04 and false and false on 08-05; the no-window rule.
     3. Make `_yo_rk` require, for every sampled change of a condition's fact or pass, that the condition's
        `valueVaries` or `passVaries` is true (§8 (d)), not only that the item is undetermined.
     4. Add Viparīta's Harṣa line on E2E Ananya to `test_yo_spoken_clauses` (§4.2 item 3, §8 (h)): "Mars in the 6th,
        8th or 12th, varies with birth time: fails, varies with birth time. Mars in house 10 from the Lagna, varies
        with birth time."
     5. Fix the stale cross-references of `test_yogas.py` in the same edit: `:1930` "(YO §4.2 item 3)" and `:1976`
        "(item 3)" cite the null-value rule, now §4.4 Consequences and §5 ("`none`", "Self-reference"); `:1956` "YO
        §4.2 item 2" cites the withdrawn interim, now §4.4's 1987-08-24 vector.

     Read also §5's reworded nakṣatra paragraph (`e`'s `pass` changes only at the edges of the exaltation navāṃśa,
     never for the Moon), and §4.4's Known over-marks, which the oracle's window reproduces as long as it takes Y
     §4.1's alternatives as the TypeScript side does (§11 R8).
   - **IC** (`src/shared/types/yogas.ts`, `docs/spec/redesign/IC.md` §4 and the §5.4 row of `YogaCondition`,
     `YogaRuleCheck`): `valueVaries`' comment says "true when `value` differs at some instant of the unknown-time
     window, decided per segment as `presenceVaries`". §4.4 decides it differently in three ways: on the `fact`
     (which also carries the nature notes of an only-benefics list and the kendra groups of `G`), on Y §4.1's
     conservative alternatives (Known over-marks), and as true when there is no window. Proposed comment for
     `valueVaries`: "true when the condition's `fact`, built from the working moment's fact key, differs between two
     alternatives of the unknown-time window (IR-YO §4.4), which includes every change of `value` and is conservative
     where yogas §4.1's alternatives are; with no window, true for every field except the two fields of a null-valued
     condition and the `passVaries` of a test `always`." `passVaries` and `appliesVaries` keep "as `valueVaries`, for
     `pass`" and "for `applies`", which then read correctly.
   - **Lead** (`docs/plan/INSTRUMENTS-PORT.md` §5.4, the YO block): add `valueVaries?`, `passVaries?` and
     `appliesVaries?`, or point the block to IC §4 for them.
6. **IC, `docs/spec/redesign/IC.md` §4 (the `refs` line).** Note the per-role meaning of `signs`: rāśi (D1) signs for
   role `dignity`, navāṃśa (D9) signs for role `navamsha` (§2.2). A renderer that marks `signs` on the D1 chart would
   otherwise put Jupiter's exaltation navāṃśa (Cancer) on YO-P-R06's rāśi chart, where Jupiter stands in Capricorn.
   Applied (INT, Port-C 2026-12-13): IC §4's `refs` line and the `refs` comment of `src/shared/types/yogas.ts`.
7. **INT (or E10b), `docs/spec/yogas.md` §4.1's E2E Ananya vector.** "Jupiter in Aries and Saturn in Scorpio are in
   friends' signs" is not the default value: under `panchadha` both are neutral (Jupiter in Aries: Mars a natural
   friend, in Leo the 5th from Aries, a temporal enemy; Saturn in Scorpio: Mars a natural enemy, in Leo the 10th from
   Scorpio, a temporal friend; JM §3.1–§3.3), and Saturn is in no friend's sign even by the natural relation. Replace
   the parenthesis with "(Leo is none of theirs; Jupiter in Aries and Saturn in Scorpio are in neutral signs under
   panchadha, neither own nor exaltation)". The vector's conclusion, no Mahāpuruṣa, stands; IR-YO changes nothing.
   Applied (INT, Port-C 2026-12-13).
8. **INT (the unknown-time lane: `docs/spec/yogas.md` §4.1, `src/engine/unknownTime.ts` `yogaWindow`, and the oracle's
   twin of the window).** Cut the window at the two changes it covered with conservative alternatives (§4.4 Known
   over-marks):
   - **Done** (2026-12-12, by IR-YO in Port-C, the `yogaWindow` edit the lead assigned): under
     `measure = 'kalamsha'` Y §4.1 cuts at each combust flag change (its steps 1–4: the regime changes where a graha
     or the Sun changes side or falls back to longitude, and P's stations; the flag compared across each regime
     change; between regime changes, bisection on each monotone stretch of the distance). `combustFree` and its
     alternatives are removed from `YogaWindow` and `index.ts`. The oracle reads combustion under the default measure
     only (`oracle/py/yogas.py` `_alternatives`), so these cuts have no oracle twin. Their only check is the TS test
     of §8 (i): the cut instants of five hand-worked pyswisseph vectors to 0.01 s, with the grahas whose flags change
     at each, and a per-segment check against the engine's combustion read every minute.
   - **Done** (2026-12-12, IR3 review 1 of the cuts): step 1 also splits each monotone piece of δ at its zero, so the
     fallback test changes at most once on each piece (it could change twice unseen within one sample step for the
     Moon at |φ| above about 89.86°; Y §4.1's polar vector). Y §4.1 records two known limits (C6): a turn within h of
     a step's end (step 4), and the speed noise within a fraction of a second of a station of Mercury or Venus
     (Known limit at a station).
   - **Done** (2026-12-12, IR3 review 2 of the cuts): the window cuts at the combust flags the catalog reads, under
     both measures (Y §4.1 Decision: `core@1` reads Jupiter's alone), not at all six. The other five cost more than
     half of the kālāṃśa cuts and changed no outcome (§10). The steps take the list of grahas as an argument
     (`combustFlagCuts`); the TS test runs them on all six for Y §4.1's vectors, and checks the window on Jupiter's
     flag. The oracle's window (`oracle/py/unknown_time.py` `yoga_window`) follows: under `longitude` it cuts at
     each change of the combust flags of `yogas.COMBUST_READ` (`["Ju"]`, beside the oracle's catalog), found between
     consecutive combustion points and stations of those grahas, and at their stations. `test_combust_read` checks the list against the oracle catalog's rules, and
     `test_window_combust_cuts` checks the window's Jupiter cuts on Chennai 1994-11-04. The oracle twin reports that
     on 10 Chennai unknown-time days under both Gajakesari variants its old and new windows give the same Y §4.1 and
     §4.4 fields (592 undetermined items).
   - **Open:** cut at the instant Mercury's nearest-tie decision changes (the deciding graha's distance crossing
     another's, or a co-tenant's arrival or departure), instead of adding a segment with the other nature wherever the
     tie rule decided (`mercuryTie`).

   IR-YO's fields then lose the remaining over-mark with no change to §4.4 or to `index.ts`. Until then §4.4 names it,
   so S2, S13 and the lead know that the varies words can appear there on a fact that holds all day.
9. **Lead and AC (`docs/spec/astro-core.md` §7.2, `src/engine/ephemeris.ts` `combustion`): the kālāṃśa horizon.** Open,
   needs a lead ruling, because the variant is marked research and UNVERIFIED. §7.2's hour-angle rule uses descension
   when the graha and the Sun both have an hour angle in (0°, 180°), so a kālāṃśa flag can change where a body passes
   the meridian. §7.2 states the rule ("when both are on the western side") without a source or a tag. Only
   `ephemeris.ts` marks it [IMPL], a tag that means the sources are silent, while SS gives another rule; the ruling
   settles the rule's status in §7.2 (Recommended, below). SS 9.2–9.5 (Burgess, swaveda.com) choose the horizon by the
   order of the longitudes: a graha whose longitude is less than the Sun's is taken on the eastern horizon at sunrise
   (ascension), one whose longitude is greater on the western horizon at sunset (descension; SS 9.5 adds six signs to
   both). Under that rule the horizon never depends on the clock. On New York 2021-02-15 the hour-angle rule makes
   Jupiter, Venus and Saturn leave combustion at 12:10:06.714 EST and enter again where each passes the lower meridian,
   while under SS's rule all three are combust all day; on E2E Ananya the Moon enters at 12:11:40.696 IST under it and
   at 15:59:28.960 IST under SS (Y §4.1's vectors).
   - Recommended: adopt SS's rule in §7.2, ascension when signedDiff(λ_P, λ_Sun) < 0 and descension when it is > 0,
     or record the hour-angle rule in §7.2 as a stated deviation from SS 9.2–9.5.
   - If SS's rule is adopted, IR-YO replaces Y §4.1 step 1's hour-angle instants by the instants where
     signedDiff(λ_P, λ_Sun) changes sign, reworks the E2E Ananya and New York vectors (and §4.4's), and picks another
     day for a Jupiter flag that changes. The Chennai 1979-11-20, Tromsø and polar vectors hold under both rules.
   - Until the ruling, Y §4.1 (The horizon) and §4.4 describe the meridian changes as consequences of §7.2's
     hour-angle rule, not of SS.
   - Ruled (Port-C ruling C33, 2026-12-13): the hour-angle rule stays, as a stated deviation. astro-core §7.2 records
     it as one and why; Y §4.1 (The horizon) carries the same tag (INT). Adopting SS's rule is an open choice for the
     user, listed in the final report.
10. **IR-YO-oracle (`oracle/tests/test_yogas.py`): the drawn clauses (SCOPE C94, 2026-12-14).** Done: checked
    2026-12-15 against the file as it stands, which forms the marks and the spoken line over the drawn clauses
    (`_yo_drawn`, `_yo_marks`, `_yo_spoken`) and passes whole (35 tests). When opened, the oracle formed them by the
    rule C94 replaced (every failing own clause of an absent item, every own clause of a present one), so
    `test_yo_fixture` failed on the fixture's marks and `test_yo_spoken_clauses` asserted a line §4.2 withdraws. The
    request, from the spec text: §3.2 "The drawn clauses" (when a group holds and when it fails, and the two
    bullets), the §3.2 table's lit, dashed and badge rows, §4.2 "The clauses spoken", §8 (h) and §9 D21.
    1. `_yo_fixture_pairs`: lit and dashed over the drawn clauses, as the fixture's schema (`marks.lit`,
       `marks.dashed`) and §3.2 state them. Expected: YO-P-R02's Gajakesari lit `[2, 5, 8, 11]`, dashed `[]`;
       YO-P-R12's Adhi lit `[10, 11, 12]`, dashed `[]`; YO-D-AN's Gajakesari lit `[]`, dashed `[10]`, and its Harṣa
       lit `[]`, dashed `[6, 8, 12]`; YO-D-AN-Sc's Gajakesari lit `[]`, dashed `[6]`.
    2. YO-D-AN-Sc (§7.3), new in `IR-YO.json`: add it to the oracle's own transcription of §7 (`YO_VECTORS`). Its
       graha longitudes are YO-D-AN's and its Lagna is 225.0 (Scorpio, 15°00′), so the check that a derived vector's
       positions are YO-D-AN's holds for the graha longitudes only.
    3. `_yo_spoken` and its docstring: the clauses spoken are §4.2's, those the figure draws, then the cancellations'.
    4. `test_yo_spoken_clauses` (§8 (h)): E2E Ananya's Gajakesari under `bphs-36.3` speaks the two `benefic` sentences
       only, "A benefic with Jupiter: fails. No benefic with Jupiter." and "A benefic aspecting Jupiter: fails. No
       benefic aspecting Jupiter.", and not `kendraFromLagna`. Add E2E Ananya's Haṃsa, two sentences, the dignity
       clause first: "Jupiter in own, mulatrikona or exaltation sign: fails. Jupiter in a neutral sign." and "Jupiter
       in a kendra from the Lagna: fails, varies with birth time. Jupiter in house 6 from the Lagna, varies with birth
       time.". Add YO-D-AN-Sc's Gajakesari (the same two `benefic` sentences) and YO-P-R02's present Gajakesari, whose
       five passing clauses §8 (h) gives in order.
    5. `test_yo_unknown_time` (§8 (d)): the lit and dashed signs compared between the working moment and the window's
       last instant are §3.2's, over the drawn clauses.
