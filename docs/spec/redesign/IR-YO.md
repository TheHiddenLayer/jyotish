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
| JM | `docs/spec/jaimini-misc.md` §2.1–§2.4 (exaltation, debilitation, mūlatrikoṇa and own signs; the dignity label algorithm and its precedence), §4.1 (full whole-sign graha drishti) | §2.4 read for the sign sets of §2.2 here |
| T1-09 | `docs/plan/INSTRUMENTS.md` T1-09 "Yoga Figures": figure, badges, per-family templates, clause table, accessibility, tests; §5 rows YO1–YO3 | the requirement this package serves |
| PORT | `docs/plan/INSTRUMENTS-PORT.md` §5.3 row YO1–YO3 (acceptance: refs and labels for the Raman yogas on 5 charts; every condition has refs; `yogas-ext` extended); §6.5 S13 (unit tests: lit, dashed, badges, hatched; T-FAIL a clause without refs; performance) | |
| S2 | `docs/spec/redesign/S2.md` §6.4 (condition labels), §6.5 (cancellation labels), §12 R10 (labels move to the engine), R16 (per-condition varies, open) | the label wording mirrored by §4.1 |
| LBL | `src/shared/constants/labels.ts` `POINT_NAMES[*].english`, `SIGN_NAMES[*].english`, `DIGNITY_NAMES[*].english` (display §2.5) | the English names of §1 and the dignity words of §4.2 |
| SKY | `docs/spec/redesign/IR-SKY.md` §5.4 (the shared `houseFrom(xSign, rSign)`), §12 R4 (addressed to IR-YO) | |
| IN-yoga | `docs/spec/redesign/IN-yoga.md` §5 (S13's spoken lines of the Yoga Figures card) | the line §4.2's clause sentences join |

The Rāja and Dhana pairs, the Neecha-bhanga clauses and the other rules are Y's, with Y's verses (BPHS 36.3–6,
37.5–13, 38.1, 41.28, 75.1–2; PD 6.14, 6.32, 6.57, 7.26–29; BJ 13.3–4; RAMAN-300 yogas 1, 6, 24). None was re-read for
this file. Nothing here changes a rule, a condition, a value, `pass`, `present`, the participants or an item list. IR-YO
only describes each evaluated condition.

What the published charts give this package ([VERIFIED RAMAN-300] at the places above; paraphrased, as E10b's
`publishedClaim` records them):
- **Chart 2**: Gajakesari. Jupiter is in a neutral sign, with no association.
- **Chart 6**: Anaphā. Jupiter and Saturn are in the 12th from the Moon. Jupiter is debilitated, and its debility is
  cancelled because Saturn is in a kendra from the Lagna.
- **Chart 8**: a typical Kemadruma. No graha is on either side of the Moon, and none is in a kendra from the Lagna or
  from the Moon.
- **Chart 10**: Chandra-Maṅgala, in Scorpio, the 9th from the Lagna. Mars is in its own sign, and the Moon is
  debilitated.
- **Chart 12**: Adhi. Venus is 7th from the Moon and Jupiter 8th.
- **Chart 20**: Haṃsa. Jupiter is in his own sign in the 10th from the Lagna, joined by the lords of the Lagna, the 5th
  and the 9th.
- **Chart 66**: Dhana. Mars, lord of the 2nd, and Mercury, lord of the 9th, are in the 11th with the Sun, lord of the
  11th.

Each statement locates one condition's grahas and bhāvas, or words its fact, and §7 asserts it.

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
side of the pair is not listed: for Rāja, the 12th of a kendra lord, or a dusthāna of a trikoṇa lord. The value still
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
- **Y3 (dignity, positive test).** `pass ⇔ sign(X) ∈ signs`.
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
| `viparita.harsha`, `.sarala`, `.vimala` | `viparita` | a dusthāna lord in a dusthāna (PD 6.57) |
| `neechabhanga` | `neechabhanga` | a debilitated graha and the grahas that cancel it (PD 7.26–29) |
| `parivartana.maha`, `.khala`, `.dainya` | `parivartana` | two lords in each other's sign (PD 6.32) |

- **When it is set.** `figure.template` is set on every item, present or absent, applicable or undetermined, and
  depends on the catalog id alone. It does not depend on the `ruleVariant`: the two Gajakesari and two Kemadruma
  variants share their family's figure.
- **Completeness.** The twelve ids `mahapurusha gajakesari flank kemadruma adhi amala sakata conjunction lordPair
  viparita neechabhanga parivartana` are all the templates of `core@1`. Every id of `CORE_1_IDS` has exactly one.
- **Families.** Each template groups the families T1-09's per-family list names: Mahāpuruṣa, Gajakesari, Rāja and
  Dhana, Parivartana, Nīcabhaṅga, Kemadruma, Śakaṭa and Budhāditya; Budhāditya shares `conjunction` with
  Chandra-Maṅgala. The marks of every template are §3.2's, derived from `refs`. Where T1-09's list says otherwise
  (Kemadruma's lit bhāvas, Gajakesari's one badge, the badge word `empty`, Rāja and Dhana's "ruled bhāvas lit"),
  §11 R4 lists the difference for the lead to rule, and §3.2 holds until then.

### 3.2 The marks a figure draws (derived from `refs`; normative for S13)

The figure is a pure function of the item's fields. These are T1-09's rules and PORT §6.5's States, stated over the
fields:

| Mark | Defined as |
|---|---|
| ringed grahas | `participants` |
| lit bhāvas | `present = true`: `∪ refs.houses` over the item's own conditions with `pass = true`; `present = false`: none |
| dashed bhāvas | `∪ refs.houses` over the item's own conditions with `pass = false` |
| badges | one per own condition with `count ≠ null` or `role ≠ null`, in that condition's bhāvas or by its grahas; of an item with `present = false`, only the conditions with `pass = false` |
| hatched bhāvas (when that cancellation's row is selected) | `∪ refs.houses` over the conditions of the selected cancellation (`veto = true`) |
| dotted, caution | every mark of an item with `applicable = 'undetermined'` |

- **Absent items.** PORT §6.5 States: "absent yogas show the figure of the failing clauses only (dashed)". A passing
  clause of an absent item draws nothing: an absent Gajakesari whose `kendraFromLagna` passes lights no kendra. An
  undetermined item is absent or present as at the working moment (Y §4), and its marks are dotted.
- **A clause with no place.** A condition whose refs name no graha, bhāva or sign, with `count` and `role` null, has no
  mark in the figure. In `core@1` this is only Neecha-bhanga's `c.lagna` and `c.moon` for P = Mo (§5 `none`). It is
  listed under the chart in words (its `fact` and its result), as T1-09 lists a clause for which no place is left, and
  it counts as drawn for the rule line's check `every clause drawn`.
- **Overlaps.** A bhāva can be both lit and dashed, when one clause passes there and another fails. How the two are
  drawn together is S13's choice. The sets above are not reduced.
- **No astrology in the renderer.** The renderer forms these unions and nothing else. It never counts houses, reads a
  lordship or decides a sign (D24).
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

**The accessible figure line** (T1-09 Accessibility). The engine supplies one sentence per clause and its order; the
line itself is S13's (IN-yoga §5, §11 R4):
- **The clauses spoken** are the clauses the figure draws (§3.2; §9 D17): every own condition of a present item, and
  only the failing own conditions of an absent item, whose passing clauses draw nothing; then the conditions of each
  entry of `cancellations`. The clause table lists every condition (T1-09: "The clause table is the full text").
- **The order** is the order of the fields: the item's `conditions` (rule order: group by group, and within a group
  as the rule lists them), then each entry of `cancellations` in its order, with its `conditions` in theirs.
- **A clause** is spoken as `fold(fact) + ": passes"` or `fold(fact) + ": fails"`. `fold` folds the marks into Latin
  letters, as IN-yoga §5 folds names (`latinName`: "tārāgraha" → "taragraha", "navāṃśa" → "navamsa", "Rāhu" →
  "Rahu"), because a spoken line is in Latin letters only (NORTH-STAR A11Y-008). Copy as text uses the same words.
  Folding is formatting, so D24 holds.
- **Unknown birth time** (R-K, R-U, W8, W14, W16). Every `value`, `pass`, `fact` and `applies` of an `undetermined`
  item is a working-moment value (§5). The clauses of an applicable item are spoken plain: none of their fields varies
  (§4.3). For an undetermined item, a working-moment value is never spoken or printed as known:
  1. **A condition that reads the Lagna**: its fact key counts from `La` (`houseFrom(X,La)`, `grahasIn(n,La,·)`,
     `grahasInKendra(La,·)`) or is a lordship (`lordOf`, `housesRuled`), and its value is not null. Its fact states a
     working-moment value. S13 draws it in the shared varies mark and speaks it followed by the shared varies words
     (", varies with birth time"), exactly where S2 dots that condition's Value (`valueReadsLagna`, S2 §4.2). Its
     result carries the varies words exactly where S2 dots its Result (`passReadsLagna`). A lordship passes at every
     Lagna and `houseFrom(none,La)` fails at every Lagna, so their results stay plain, as in S2.
  2. **Every other condition of an undetermined item.** Whether its fact or result varies is an astrological fact,
     decided by the engine (W8, W14) through S2 R16's per-condition `valueVaries` and `passVaries` (and `appliesVaries`
     per cancellation). IC's contract does not declare them yet (§11 R5). Once IC does, IR-YO builds them in the
     engine, the oracle and `yogas-ext`, and S13 marks each spoken fact and result by its field. Until then, each
     such clause's fact and result also carry the varies words, so that no working-moment value is spoken as known
     (R-K; R-U). This interim marks some facts that cannot vary (on E2E Ananya, Gajakesari's "Jupiter in house 10
     from the Moon"), which W14 forbids. That exception is for the lead to rule (§11 R4), and it ends when the fields
     land. A test shows the need (§8 (d)): on Chennai 1987-08-24, when the Moon changes sign, facts that do not read
     the Lagna vary within the day.
  3. **A condition whose value is null** (`houseFrom(X,X)`, `houseFrom(none,·)`; §5) reads no key: its fact ("The Moon
     not counted from itself", "No graha of the seven exalted in the Moon’s debilitation sign") and its "fails" hold
     at every instant, so they stay plain under 1 and 2 alike, as S2 leaves them.
- **Latin-mode text** (W2). `fact` is English, the same in every label mode, with LBL's English names. It serves
  Copy as text and the spoken line (folded) in every label mode. Where S13 shows it on screen (T1-09's clause table,
  "the fact in words"), it does so in the English label mode only. In the IAST and Devanagari modes the clause table
  keeps S2's label-mode cells (its Value cells by `DIGNITY_NAMES` and the graha names of the mode), so one relation
  vocabulary holds per mode. An on-screen fact in those modes needs a parts form of `fact`, which is a contract
  change through IC §4 and §5.4, not a string (§11 R4).
- **Not fixed here**: the words before the clauses (`"Figure: "` and S2 §6.1's name, which the renderer owns), the
  separator between clauses, and the words that introduce a cancellation. These are S13's copy.
- **T1-09's example** "Figure: Gajakesari. Jupiter in house 10 from the Moon: passes" is the whole line under the
  `moon-kendra` rule. On its reference chart (E2E Ananya; YO-D-AN, λ = Cn, Mo Cn, Ju Ar) Gajakesari is present under
  that rule, and its one clause is `kendraFromMoon`. Under the default `bphs-36.3` the same Gajakesari is absent. No
  benefic is with Jupiter or aspects it. The Moon is waning, and Mercury shares Leo with more malefics (the Sun, Mars)
  than benefics (Venus), so both are malefics (Y §2); Venus, in Leo, aspects Aquarius. `beneficConjunct` and
  `beneficAspect` therefore fail. The line then speaks only those two:
  "No benefic with Jupiter: fails" and "No benefic aspecting Jupiter: fails". "Jupiter in house 10 from the Moon:
  passes" is then a row of the clause table, not a clause of the line (§7.3).

### 4.3 What varies under an unknown birth time

- `label` varies only through Viparīta's `{L}`. That item reads the Lagna, so it is always undetermined (Y §4).
- `fact` names the Lagna only for facts that read it: `houseFrom(X,La)`, `grahasIn(n,La,·)`, `grahasInKendra(La,·)`,
  `lordOf`, `housesRuled`.
- Therefore every `label` and `fact` of an applicable item is the same at every instant of the window. §5 gives the
  proof.
- Every `fact` of an undetermined item is a working-moment value. §4.2 (Unknown birth time) says where S13 marks it
  as varying (R-K).

---

## 5. Edge cases and states

- **Unknown birth time (Y §4, §4.1).**
  - `refs`, `label` and `fact` are computed from the working-moment facts, exactly as `value` and `pass` are. They are
    not decided over the window: no field carries a window value. S2 R16's per-condition `valueVaries` and
    `passVaries` wait on IC's contract (§11 R5).
  - **R-K.** A working-moment `fact` or result of an undetermined item is never spoken or printed as known. §4.2
    (Unknown birth time) gives where the varies words go: at every condition that reads the Lagna, exactly where S2
    dots it, and, until R16's fields land, at every other clause of an undetermined item but those whose value is
    null.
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
  vargas §1.3 (a body on the boundary is in the later part). `e`'s value, `pass` and `fact` change there. For
  example, Saturn, debilitated in Aries (a movable sign, whose navāṃśas start from Aries):
  - at Ar 13°19′59″ the part is ⌊13.333 × 9 / 30⌋ = 3, so the D9 sign is Cancer, and at Ar 13°20′00″ (the
    Aśvinī–Bharaṇī boundary) it is 4, Leo;
  - at Ar 19°59′59″ the part is 5 (Virgo), and at Ar 20°00′00″ (a pāda boundary of Bharaṇī) it is 6, Libra, Saturn's
    exaltation sign, so `e` fails and then passes (§8 (g)).

  The gate's moon-nak edge cases exercise these boundaries: two of them put the debilitated Moon at Sc 16°40′
  (Anurādhā–Jyeṣṭhā) + 1 s.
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
  Their figures show their failing clauses only, dashed, with no lit bhāva and no ringed graha (`participants = []`;
  §3.2, PORT §6.5 States).

---

## 6. Output and the cross-check section (the ARCHITECTURE text)

`yogas-ext` keeps its top-level keys (`catalog`, `ruleVariants`, `presentCount`, `items`). Its row of
`ORACLE_EXT_SECTION_KEYS` in `test/integration/dump.test.ts` (`'yogas-ext': ['catalog', 'ruleVariants',
'presentCount', 'items']`) needs no edit (IC §13: a shipped section gaining fields needs no registration). The text that replaces Y §8's block, for `docs/ARCHITECTURE.md` "Extension: yogas-ext" (INT, 2B):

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

The inputs are the placed longitudes of E10b (`input.lagna`, `input.lon`), fed as Y §10 feeds them, so a vector never
depends on the ephemeris. Assertions are partial: only the listed fields of the listed conditions are checked. The
default settings apply (`gajakesari = bphs-36.3`, `kemadruma = bphs-37.11`, `relationshipMode = panchadha`). Every bhāva
is worked as `bh(s) = ((s − λ) mod 12) + 1`.

### 7.1 Published (RAMAN-300; positions from E10b, which reproduced every placement Raman states)

The published claim is §0's paraphrase. Each value below is worked from the E10b signs, and Raman's statement is the
check.

**YO-P-R02** (Chart 2, yoga 1; E10b-P-R02)
- Signs: λ = Sc (7); Mo Sg (8); Ju Ge (2); Su, Me, Ve Cn; Ma Ar; Sa Vi.
- Item `gajakesari`, template `gajakesari`.
- `kendraFromMoon`: `houseFrom(Ju,Mo) = ((2 − 8) mod 12) + 1 = 7`, and it passes (Raman names the yoga, whose
  kendra clause this is).
  - The kendras from the Moon are Sg, Pi, Ge, Vi, so `bh = 2, 5, 8, 11` and `houses [2, 5, 8, 11]`.
  - Refs: `from 'Mo'`, `count 7`, `role null`.
  - Fact "Jupiter in house 7 from the Moon"; label "Jupiter in a kendra from the Moon".
- `kendraFromLagna`: `houseFrom(Ju,La) = ((2 − 7) mod 12) + 1 = 8`, and it fails.
  - Refs: `houses [1, 4, 7, 10]` (dashed), `from 'As'`, `count 8`.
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
  - Fact "Jupiter in a neutral sign" (Raman: a neutral sign).
- `notCombust`: Jupiter is 51.6° from the Sun.
  - Refs: `grahas ['Ju']`, `role 'combust'`, and it passes.
  - Fact "Jupiter not combust".
- Y5: participants `[Mo, Ju]` ⊆ {Ju (grahas), Mo (`from` of `kendraFromMoon`; grahas of `beneficAspect`)}.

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
- `mercury`: `count 5`, fails, `houses [10, 11, 12]` (dashed). Fact "Mercury in house 5 from the Moon".
- `mercuryMalefic`: value `malefic` (E10b), passes. Refs `grahas ['Me']`, `role 'nature'`. Fact "Mercury a natural
  malefic"; label "Mercury a malefic, so not required".
- Item `neechabhanga:Ve` (Venus in Vi): `debilitated` signs `[DEBIL[Ve]] = [5]`.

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

**YO-D-AN** is a placed chart with the sign positions of E2E Ananya on 1987-08-23 (Y §4, §4.1: the same signs all
day, pyswisseph) and Lagna Cancer, which Y §4.1 also uses.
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
  - The `benefic` group fails, so the item is absent. Its figure lights nothing and dashes `[10]` (§3.2), and its
    accessible line speaks these two failing clauses (§4.2).
  - Under `moon-kendra` the item is present, with the one clause `kendraFromMoon`. Its line is then T1-09's example
    in full: "Figure: Gajakesari. Jupiter in house 10 from the Moon: passes" (§4.2; §8 (h)).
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

---

## 8. Tests

- **TypeScript, `test/yogas/figures.test.ts`** (new):
  - (a) Every vector of §7, read from `test/fixtures/external/IR-YO.json`. A vector's `source` that quotes Y in
    parentheses ("yogas §1.2 (…)") quotes Y's own words.
  - (b) Over the 300 incidence charts of Y §9.3, both values of each variant setting, and the unknown-time charts of
    Y §9:
    - every condition of every item and every cancellation has `refs`, `label` and `fact`;
    - every item has `figure.template` equal to §3.1;
    - identities Y1–Y6 (§2.5) hold;
    - lists are sorted, without duplicates and in range;
    - `role` is in §2.2's set;
    - `label` equals §2.4's template for its row (the strings typed from this file, not from code);
    - strings are NFC, and a fact with its marks folded (§4.2 `fold`) is in Latin letters;
    - a `dignity` fact names its value by display §2.5's English name (§4.2 Dignity words; W2).
  - (c) `label` is constant across charts for each (catalog id, condition id, fact key), and for Neecha-bhanga for
    each (key, condition id, fact key) (§4.1).
  - (d) For an applicable item of an unknown-time chart, the signs of its lit bhāvas, its `label`s and its `fact`s
    equal those of the same item evaluated at the window's last instant (§4.3, §5). R-K (§4.2 Unknown birth time),
    over instants spread across the window of each unknown-time chart:
    - every condition whose `fact` or `pass` differs from the working moment's belongs to an undetermined item;
    - a lordship's `pass` and `houseFrom(none,La)`'s never differ (their results stay plain);
    - a condition whose value is null keeps the working moment's null, fact and "fails" wherever it is listed
      (§4.2 item 3; on Chennai 1987-08-04 and 08-05 the Moon is debilitated in Scorpio and Mars in Cancer, so
      Neecha-bhanga lists `houseFrom(none,La)`, `houseFrom(none,Mo)` and `houseFrom(Mo,Mo)`);
    - on 1987-08-24, when the Moon changes sign, some such condition reads no Lagna (the reason for §4.2's item 2).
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
  - (h) The clauses the accessible line speaks (§4.2): on YO-D-AN, Gajakesari under `bphs-36.3` speaks
    `beneficConjunct` and `beneficAspect`, both failing, and under `moon-kendra` the one passing clause "Jupiter in
    house 10 from the Moon".
  - The marks of §3.2 that the vectors state (`lit`, `dashed`, `hatched`) are formed in the test from `refs`,
    `pass` and `present`, as §3.2 defines them.
- **Python, `oracle/tests/test_yogas.py`:** the same §7 vectors, the §4 strings for every fact kind, (g)'s navāṃśa
  boundaries, and (d)'s R-K checks between the working moment and the window's last instant. As the file
  already does for Y's tables, it reads §2.4's test and label table and §3.1's template table from this markdown at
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
    are not built in `windowRecords`.
  - Reason: no field carries a window value. It also keeps the unknown-time window at its current cost (§10).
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
  - Decision: a present item's line speaks every own clause, and an absent item's only its failing own clauses; the
    cancellations follow (§4.2).
  - Reason: the line is the figure in words (T1-09: "The chart's spoken list gains the figure"), and T1-09 makes the
    clause table "the full text". An absent item's figure draws its failing clauses only (PORT §6.5 States), so its
    line names the clauses that keep the yoga from forming.
  - Other reading: every clause after the status, as in the clause table. It is not adopted: the line would speak
    clauses the figure does not draw, and T1-09's own example (the whole line under `moon-kendra`) would no longer be
    a line of the figure.
- **D18 The dignity words of a fact are display §2.5's English names** (W2).
  - Decision: "Jupiter in its moolatrikona sign", "Jupiter in a great friend’s sign", and so on, with the names of
    `DIGNITY_NAMES[k].english` lower-cased (§4.2).
  - Reason: W2 asks for one relation vocabulary, built on `DIGNITY_NAMES`, per label mode. In the English label mode
    S2's Value cell prints `Moolatrikona`, so the fact must not say "mūlatrikoṇa". S2's Mahāpuruṣa label says
    "mūlatrikoṇa", and §11 R3 asks S2 to rule on it.

---

## 10. Bench budget

- **Baseline.** `evaluateYogas` alone was measured on 300 seeded charts × 5 rounds after one warm-up round (a scratch
  vitest file outside the repo; Apple M3 Pro; 2026-12-11). Each chart has 31–42 items and 102–175 conditions.
  - The first run, at an unrecorded load: median 0.12 ms, p95 0.32 ms.
  - Three runs at load 23–31: median 0.056–0.058 ms, p95 0.073–0.076 ms.
- **Budget with YO1–YO3.** `evaluateYogas` p95 ≤ 0.5 ms per chart, measured the same way, which is under 4% of the
  15 ms chart budget. The figures are recorded in the landing evidence, not judged by a timed vitest file (the gate's
  timed lane is a fixed list).
- **Unchanged.**
  - IC §14 line 5: `computeChart`, host A, p95 ≤ 15 ms with `sensitivity: false` and ≤ 35 ms with it on (D36). This
    must hold with the package landed, and is measured with `scripts/bench-host.mjs`.
  - The unknown-time window evaluation, because D13 adds nothing to it.
  - The Yogas cold view switch, 150 ms, with no named exception (PORT §6.5).
- **Dump size.** This is informational. The added fields are about seven short leaves per condition and one string
  per item.

---

## 11. Requests (files IR-YO does not own) and what is not done here

1. **INT, `docs/ARCHITECTURE.md` "Extension: yogas-ext".** Replace the record block with §6's, and add "Rules:
   IR-YO §2–§4 (refs, figure, label, fact)". In 2B, fold §1–§5 into `docs/spec/yogas.md` as §5.5 and replace Y §8's
   block with §6's.
2. **IR-SKY R4, accepted** (IR-YO's own files, same merge):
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
   - Two labels of S2 §6.4 (D7: S2 owns the wording) say less than the rule, and §9 D15 corrected the matching facts.
     The proposals for S2 to rule on are below. When S2 rules, IR-YO mirrors the ruled label in §2.4, in
     `figures.ts` (`LABELS`, `NONE_LABELS`) and in `yogas.py` (the §2.4 table, `LABEL_NONE`), in one merge.
     - Kemadruma `kendraFromLagnaEmpty`, "None of the seven grahas but {Mo} in a kendra from the Lagna", can be read
       as "only the Moon in a kendra". Proposed: "None of the Sun, Mars, Mercury, Jupiter, Venus and Saturn in a
       kendra from the Lagna", keeping the title "Rāhu and Ketu are not counted; the Sun is."
     - Neecha-bhanga `c.lagna` and `c.moon` with `none`, "A graha exalted in {P}’s debilitation sign, in a kendra from
       …", leads a reader to expect a pass when Ketu, exalted in Scorpio under the default node scheme, stands in a
       kendra. Proposed: "A graha of the seven exalted in {P}’s debilitation sign, in a kendra from …".
     - Neecha-bhanga `b.lagna` and `b.moon` when E = P. This holds for Mercury alone: Virgo, its exaltation sign, is
       also its own sign. The label then reads "Mercury, lord of Mercury’s exaltation sign, in a kendra from the
       Lagna". The condition is right, but the self-reference reads as a template slip. Proposed: when E = P, "{P},
       lord of its own exaltation sign, in a kendra from …" ("Mercury, lord of its own exaltation sign, in a kendra
       from the Lagna").
     - Mahāpuruṣa `dignity`, "{X} in own, mūlatrikoṇa or exaltation sign". Display §2.5's English name of the relation
       is "Moolatrikona" (`DIGNITY_NAMES.moolatrikona.english`), which S2's own Value cell prints in the English label
       mode and which the fact now uses (§9 D18, W2). S2 to rule which word the English label mode uses for the
       relation; the label and the fact then follow it.
4. **S13 (T1-09 figure; IN-yoga).**
   - The badge word of role `none` names the set ("no tārāgraha", "none of the Sun, Mars, Mercury, Jupiter, Venus and
     Saturn"), never "empty" (§9 D3).
   - A Rāja/Dhana figure lights `refs.houses` of `lordshipA`/`lordshipB`, the qualifying lordships (§9 D5), not
     every ruled house.
   - The lit, dashed, badge and hatch sets are §3.2's. An absent item draws its failing clauses only (PORT §6.5).
   - A clause with no place (§3.2; `none`, §5) is listed under the chart in words and counts as drawn.
   - The accessible figure line speaks each clause as §4.2 gives it, in the order of the fields. The separator, the
     words before the clauses and the words that introduce a cancellation are S13's (IN-yoga §5). It speaks the
     clauses the figure draws: all own clauses of a present item, only the failing own clauses of an absent item,
     then the cancellations (§9 D17). It folds the marks of `fact` into Latin letters (`latinName`; IN-yoga §5,
     A11Y-008), as Copy as text does.
   - **Unknown birth time (R-K, W8, W14, W16), §4.2.** Under an unknown birth time every `fact` and result of an
     `undetermined` item is a working-moment value. S13 draws and speaks a condition that reads the Lagna with the
     shared varies mark and the words ", varies with birth time" exactly where S2 dots its Value and Result
     (`valueReadsLagna`, `passReadsLagna`; a lordship's "passes" and `houseFrom(none,La)`'s "fails" stay plain). Every
     other clause of an undetermined item is marked by R16's per-condition fields once they land (R5). Until then
     S13 marks each such fact and result too (the interim of §4.2, item 2). That interim marks some facts that cannot
     vary, an exception to W14 that is for the lead to rule. The alternative is to hold S13's spoken clauses of
     undetermined items until R5 lands. The clauses of an applicable item, and a clause whose value is null (§4.2,
     item 3), stay plain.
   - **Label modes (W2), §4.2.** `fact` is English Latin-mode text, for Copy as text and the spoken line in every
     label mode. S13 shows it on screen in the English label mode only. In the IAST and Devanagari modes the clause
     table keeps S2's label-mode cells. An on-screen fact in those modes needs a parts form of `fact`, a contract
     change through IC §4 and §5.4.
   - T1-09's text differs from §3.2 in four places. These are for the lead to rule (R-E: stale T1 prose is amended),
     and §9 D3, D5 and §3.2 hold until then:
     - "badge `empty`" should read "a badge naming the absent set" (§9 D3);
     - Rāja and Dhana "their ruled bhāvas lit" should read "their qualifying lordships lit" (§9 D5);
     - Kemadruma "the 2nd and 12th from Mo lit" should read "the bhāvas of its passing clauses lit (under
       `bphs-37.11` also the Moon's bhāva and the four kendras from the Lagna)". On YO-P-R08 the lit set is
       {1, 4, 5, 6, 7, 10}, where T1-09's text gives {5, 7};
     - Gajakesari "badge `n from Mo` in Ju's bhāva" names one badge. §3.2 gives one per clause with a count or a
       role: seven under `bphs-36.3` (two counts, from the Lagna and from the Moon, and five roles: `conjunct`,
       `aspect`, `dignity` twice and `combust`), and one under `moon-kendra`.
   - T1-09's spoken example "Figure: Gajakesari. Jupiter in house 10 from the Moon: passes" is the whole line under
     the `moon-kendra` rule. Under the default `bphs-36.3`, Gajakesari is absent on its reference chart, and the line
     speaks the two failing clauses, "No benefic with Jupiter: fails" and "No benefic aspecting Jupiter: fails" (§4.2,
     §7.3). The plan text should name the rule its example is under (R-E).
5. **IC, then IR-YO: S2 R16's per-condition varies fields.** These are needed before S13 phase 2A-3 speaks the clauses
   of an undetermined item without the interim of §4.2 (W8: engine fields first).
   - IC: `src/shared/types/yogas.ts`: `YogaCondition` gains `valueVaries?: boolean` and `passVaries?: boolean`, and
     `YogaRuleCheck` gains `appliesVaries?: boolean`. Each is set exactly when the item is `undetermined` (S2 R16's
     names and rule). `docs/spec/redesign/IC.md` §4 and §5 declare them.
   - IR-YO then writes the spec delta here and builds the fields. Each is decided over the same window segments as
     `presenceVaries` (Y §4.1), never by sampling. They go into the engine (`src/engine/yogas/index.ts`
     `windowRecords`), the oracle (`oracle/py/yogas.py`) and `yogas-ext`. The vectors are S2 R16's: on E2E Ananya
     every Lagna-read Value is `true` and every Moon- or graha-read Value `false`; on a date when the Moon changes sign
     (Chennai 1987-08-24) Sunaphā's `second` is `true`.
   - Until then, `refs`, `label` and `fact` carry no window value (§9 D13), and §4.2's interim holds.
