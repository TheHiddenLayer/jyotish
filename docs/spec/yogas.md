# Spec: Yogas — predicate DSL and the `core@1` catalog

Status: spec delta of package E10b (plan-final §5; plan-fixes E10 item 3; D7), written 2026-12-07 before any code.
It is the single source for the TypeScript engine (`src/engine/yogas/**`) and for the independent oracle
(`oracle/py/yogas.py`). Two programmers working only from this text must produce byte-identical `yogas-ext` dumps.

Scope: the yoga predicate DSL and the catalog `core@1` **exactly** as plan-fixes E10 item 3 lists it. **Nabhāsa yogas are
deferred** (SCOPE): no ids, stubs, channels or settings exist for them. Natural natures (strength §B0.3) and functional
natures (`docs/spec/functional.md`, E10a) are inputs here, not rules of this spec. Output is facts with pass/fail,
cancellations and participants: **no score and no prose** (NS §2.22, CAN-057, UX-019).

Labels:
- **[VERIFIED x]**: the cited text was read in this session at the place given.
- **UNVERIFIED**: no primary text was found for the rule; it rests on a project decision or a secondary source.
- **[IMPL]**: an implementation choice where the sources are silent; the choice and its reason are recorded in §11.
- **DISPUTED**: the sources read disagree: two of them give different rules for the same case, or one source gives two
  (a verse and its translator's note, an author's definition and his own remark). §11 records the decision, its reason
  and the other reading, and says what became of that reading: not applied, kept as a non-default setting value, or
  kept as a condition of its own.
- **SCOPE**: the sources add something that `core@1` does not output (grades, strength, results); §11 records what is
  left out. No rule is decided, so no `present` value depends on it.
- **PUBLISHED / TEXT / HAND**: vector tiers of `test/fixtures/external/E10b.json` (§10).

Every row of §11 carries one of the first five labels in its Label column; a row that settles two questions carries one
label for each and names the part each covers. A DISPUTED row's decision has three parts, **Decision**, **Reason** and
**Other reading**. Wherever §0–§10 point to a DISPUTED row, the pointer says so: `(§11 Qn, DISPUTED)`.

---

## 0. Sources (citation keys)

| Key | Source | Exact location read |
|---|---|---|
| BPHS-S | R. Santhanam (tr.), *Brihat Parasara Hora Sastra*, vol. 1 (Ranjan, 1984), archive.org `BPHSEnglish` ("BPHS - 1 RSanthanam"), djvu text | ch. 34 vv. 2–7, 11–17, 19–30, 41–42 with notes; ch. 36 vv. 3–6 with notes and the Amala example; ch. 36 v. 37 with notes (Lagnādhi, p. 383); ch. 37 vv. 5, 7–13; ch. 38 vv. 1–4; ch. 39 "Raja Yogas" vv. 1–48 with notes; ch. 40 v. 15; ch. 41 vv. 1–34 with notes |
| BPHS-G | *BPHS* English e-text (G.C. Sharma rendering; attribution UNVERIFIED as in strength §0), archive.org `ParasharaHoraSastra` | ch. 34 vv. 11–13, ch. 36 vv. 3–6, ch. 39 vv. 33–37, ch. 41 v. 28, ch. 75 vv. 1–2 |
| BPHS-Skt | BPHS 37.11, Devanagari with glosses, enjoylearningsanskrit.com `/scriptures/parashara/chapter-37/verse-11` | 37.11 |
| BJ | Varāhamihira, *Bṛhat Jātaka* ch. 13, tr. M.D. Neely (2007), wisdomlib `doc1501763` (13.3) and `doc1501764` (13.4) | 13.3, 13.4 |
| PD | Mantreśvara, *Phaladeepika*, tr. V. Subrahmanya Sastri (1950), archive.org djvu text | ch. 6 vv. 1–5, 12, 14, 19, 32, 42, 57, 63–69; ch. 7 vv. 26–29. Ch. 6 v. 32 and Sastri's list of its 66 pairs read again on 2026-12-13 (§11 Q24) in the same edition's text at wisdomlib, `phaladeepika-by-mantreswara-text-and-translation`, chapter 6 (`doc1621578`; OCR, not proofread) |
| JP | Vaidyanātha, *Jātaka Pārijāta* vol. I, tr. V. Subrahmanya Sastri (1932), archive.org `JatakaParijata1932` djvu text | ch. 6 v. 35 (p. 337–338); ch. 7 v. 13 (p. 386–387) |
| RAMAN-300 | B.V. Raman, *Three Hundred Important Combinations*: Motilal Banarsidass edition, archive.org `300-important-combinations-b.v.-raman`; 1947 edition, archive.org `in.ernet.dli.2015.83552` (both djvu text; chart diagrams are mostly lost in the OCR) | yogas 1–7, 12, 13, 16–24, 105–107, 118–122, 248–253; Charts 2–24, 66–68, 119–122 |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*, ch. 11 "Yogas" (text extraction of the author's PDF, as in strength §0) | §11.2–11.9 in-text examples; §11.6 "Other Popular Yogas" (Gaja-Kesari, Harsha, Vimala); §11.7.1 "Basic Raaja Yoga" (p. 133–134); §11.7.2 "Magnitude of a Raaja Yoga" (p. 134–135); §11.9 "Dhana Yogas" basic principle; Charts of Akbar and Rajiv Gandhi; §3.4.3 |
| AAPS | "Neecha Bhanga Raja Yog", aaps.space/docs/raja-yogas/cancellation-of-debilitation (modern, secondary; read 2026-12-07) | list of eight cancellation conditions |
| SWE | pyswisseph 2.10.03 with `resources/ephe` (`seas_18`, `semo_18`, `sepl_18`), run in the session scratchpad, independent of the TypeScript engine | positions of the published charts (§10) |

PyJHora 5.0.6 (`jhora/horoscope/chart/yoga.py`, `raja_yoga.py`) was read and is **not** used as an authority: its
neecha-bhanga is partial, its Sunaphā is non-exclusive and several yogas mix sign and house counting.

---

## 1. Conventions (normative)

### 1.1 Grahas, signs, counting

- Graha ids and the **canonical order** `CANON = Su Mo Ma Me Ju Ve Sa Ra Ke` (PlanetId order). Every list of grahas in
  an output is in CANON order without duplicates.
- Named sets: `SEVEN = Su Mo Ma Me Ju Ve Sa`; `TARA = Ma Me Ju Ve Sa` (the five tārā grahas, "Mars etc." of BPHS 38.1);
  `SEVEN_NOT_MO = Su Ma Me Ju Ve Sa`; `ALL` = the nine grahas.
- Signs: `SignIndex` 0..11, Aries = 0. `sign(X)` of a graha is the D1 sign of its sidereal longitude
  (vargas §1.2 `splitLongitude`: half-open `[30k, 30k+30)`; a longitude of exactly 30k is in sign k). `sign(La)` is
  the D1 sign of the ascendant longitude of the chart (`ChartContext` lagna). `La` is a reference, never a graha.
- **No yoga rule reads a degree** (CAN-057). Degree-dependent inputs reach the rules only through these upstream facts:
  the D1 dignity label (jaimini-misc §2.4), combustion (astro-core §7.2), the D9 sign (vargas §2, D9), the Moon's paksha
  and Mercury's nature (strength §B0.3). There is no floating-point arithmetic in this spec.
- Counting (jaimini-misc §0.2): the n-th sign from s is `(s + n − 1) mod 12`;
  `houseFrom(X, R) = ((sign(X) − sign(R)) mod 12) + 1`, an integer 1..12 (X in R's sign gives 1).
- Houses are whole signs from the Lagna sign (astro-core §5.2): house h is sign `(sign(La) + h − 1) mod 12`. Bhava
  cusps are never used. (Santhanam's note to BPHS 36.5–6 reckons yogas named by bhāva positions, Amala among them,
  from the bhāva chart; not adopted, §11 Q9, DISPUTED.)
- House sets: `KENDRA = {1,4,7,10}`; `TRIKONA = {1,5,9}`; `DUSTHANA = {6,8,12}`.

### 1.2 Lordship and dignity tables

- Single Parashari sign lords (jaimini-misc §1): Ar Ma, Ta Ve, Ge Me, Cn Mo, Le Su, Vi Me, Li Ve, Sc Ma, Sg Ju, Cp Sa,
  Aq Sa, Pi Ju. Co-lords are never used; **nodes own no sign**.
- `OWN[p] = {s : LORD[s] = p}`; `lordOf(h) = LORD[(sign(La) + h − 1) mod 12]`;
  `housesRuled(p)` = the ascending list of h in 1..12 with `lordOf(h) = p` (empty for nodes).
- Exaltation and debilitation signs (strength §B0.1; jaimini-misc §2):

| p | EXALT[p] | DEBIL[p] | dispositor in DEBIL `D = LORD[DEBIL[p]]` | lord of EXALT `E = LORD[EXALT[p]]` | graha exalted in DEBIL `X` |
|---|---|---|---|---|---|
| Su | Ar | Li | Ve | Ma | Sa |
| Mo | Ta | Sc | Ma | Ve | none |
| Ma | Cp | Cn | Mo | Sa | Ju |
| Me | Vi | Pi | Ju | Me (itself) | Ve |
| Ju | Cn | Cp | Sa | Mo | Ma |
| Ve | Pi | Vi | Me | Ju | Me |
| Sa | Li | Ar | Ma | Ve | Su |

  No graha among the seven is exalted in Scorpio, so `X` is undefined for the Moon. A debilitation sign is never an own
  sign of the same graha, so a graha is never its own dispositor.

---

## 2. Facts read by the predicates (L3)

Every condition names one fact by a **fact key**. Grammar: `name(arg,arg,…)` with no spaces; graha arguments are
PlanetId; `La` is the Lagna; integers are decimal; set names are the upper-case names of §1.1; the token `none`
stands for an undefined graha (only in neecha-bhanga condition c, §3.15). Values: house numbers are integers 1..12,
signs are SignIndex 0..11, graha lists are arrays of PlanetId in CANON order (`[]` when empty), house lists are
ascending integer arrays, and `null` marks a fact that is not evaluable (`houseFrom` only, below; it arises in §3.15
only).

| Fact key | Value | Definition | Upstream |
|---|---|---|---|
| `houseFrom(X,R)` | int 1..12, or `null` | §1.1; `null` when X is `none` or X = R (a body is not counted from itself, §3.15) | D1 signs |
| `grahasIn(n,R,SET)` | PlanetId[] | members of SET other than R whose sign is the n-th from `sign(R)` | D1 signs |
| `grahasInKendra(R,SET)` | PlanetId[] | members of SET other than R with `houseFrom(·,R) ∈ KENDRA` | D1 signs |
| `dignity(X)` | DignityKey | `ChartResult.dignity.dignity[X]`: jaimini-misc §2.4 under `jaimini.dignity.relationshipMode` and `jaimini.dignity.exaltationScope` | E7a |
| `combust(X)` | boolean | `ChartResult.dignity.combustion[X].combust`: astro-core §7.2 under `core.combustion.*` | E7a |
| `nature(X)` | `'benefic' \| 'malefic'` | natural nature, strength §B0.3 under `strength.common.{mercuryRule, mercuryTieRule, nodesCountForMercury}`: Ju, Ve benefic; Su, Ma, Sa malefic; Moon benefic iff waxing; Mercury by its rule; **Ra and Ke malefic** (functional §1.2, rule `node-malefic`; never anything else) | E10a (`ChartResult.natures`, all nine grahas) |
| `beneficsConjunct(X)` | PlanetId[] | grahas B ∈ SEVEN, B ≠ X, `nature(B) = benefic`, `sign(B) = sign(X)` | |
| `beneficsFullAspect(X)` | PlanetId[] | grahas B ∈ SEVEN, B ≠ X, `nature(B) = benefic`, `aspects(B, sign(X))` | jaimini-misc §4.1 |
| `sameSign(A,B)` | boolean | `sign(A) = sign(B)` | |
| `fullAspect(A,B)` | boolean | `aspects(A, sign(B))` | jaimini-misc §4.1 |
| `mutualFullAspect(A,B)` | boolean | `fullAspect(A,B) ∧ fullAspect(B,A)` | jaimini-misc §4.1 |
| `exchange(A,B)` | boolean | A ≠ B, both in SEVEN, `sign(A) ∈ OWN[B] ∧ sign(B) ∈ OWN[A]` (parivartana) | |
| `d9Sign(X)` | SignIndex | `ChartResult.vargas.charts.D9.positions[X].sign` (vargas §2, D9 under the vargas settings) | E7/vargas |
| `lordOf(h)` | PlanetId | §1.2 | |
| `housesRuled(X)` | int[] | §1.2 | |
| `rasiAspect(A,B)` | boolean | `sign(B) ∈ rasiAspects(sign(A))`, the sign aspect of jaimini-misc §5 (DSL node `rasiAspects`; no `core@1` rule reads it) | |

`aspects(B, s)` is the whole-sign graha drishti of jaimini-misc §4.1: `((s − sign(B)) mod 12) + 1` is 7 for every graha,
also 4 or 8 for Ma, 5 or 9 for Ju, 3 or 10 for Sa; nodes per `jaimini.drishti.nodes`. All of these are **full** aspects
(`GrahaAspect.grade = 1`); partial (quarter) aspects are never read. A graha never aspects its own sign (that is a
conjunction). In `core@1` an aspecting graha is always in SEVEN, so `jaimini.drishti.nodes` has no effect.

Because Su, Ma and Sa are always malefic and nodes are not in SEVEN, `beneficsConjunct(Ju)` and `beneficsFullAspect(Ju)`
can only contain Mo, Me and Ve.

"Other than R" in `grahasIn` and `grahasInKendra` never changes a `core@1` value: the counts from Mo or Su use
TARA, which leaves both out, and the one count over ALL from the Moon (`grahasIn(10,Mo,ALL)`, §3.9) is not of the 1st
house. It is stated so that a later rule (for example a kendra count from the Moon over SEVEN) has one meaning.

---

## 3. The predicate DSL and the catalog

### 3.0 DSL node types and evaluation semantics

The DSL is declarative data evaluated by one interpreter. Node types (PF E10 item 3):

| Node | Meaning | Facts |
|---|---|---|
| `inHouseFrom(X, R, H)` | `houseFrom(X,R) ∈ H` | `houseFrom` |
| `lordOf(h)` | binds the graha that rules house h | `lordOf`, `housesRuled` |
| `dignityIn(X, varga, K)` | D1: `dignity(X) ∈ K`; D9: `d9Sign(X) = EXALT[X]` (the only varga test in `core@1`) | `dignity`, `d9Sign` |
| `conjunct(A, B)` | `sameSign(A,B)` | |
| `aspects(A, B)` / `mutualAspects(A, B)` | full whole-sign graha drishti | `fullAspect`, `mutualFullAspect` |
| `rasiAspects(A, B)` | sign aspect of jaimini-misc §5 from `sign(A)` to `sign(B)` (defined for completeness; unused in `core@1`) | `rasiAspect` |
| `exchange(A, B)` | parivartana | `exchange` |
| `count(SET, n, R) op k` / `atLeast` | `|grahasIn(n,R,SET)|` compared with k (`≥ 1` = occupied, `= 0` = empty) | `grahasIn`, `grahasInKendra` |
| `occupied` / `empty` with exclusions | `count … ≥ 1` / `= 0` over a set that leaves out the excluded grahas | as above |
| `hemmed(R, SET)` | `count(SET,2,R) ≥ 1 ∧ count(SET,12,R) ≥ 1` (Durudharā and Ubhayacarī are `hemmed(Mo,TARA)` and `hemmed(Su,TARA)`) | `grahasIn` |
| `natureSet(nature)` | grahas whose `nature` equals the argument (profile-resolved) | `nature` |
| `not` / `any` / `all` | negation / OR / AND | |

**Normal form.** A rule is compiled to an ordered list of **conditions**, each
`{id, group, factKey, value, pass}`. Conditions with the same `group` are OR-ed; groups are AND-ed (conjunctive normal
form). Hence `present = ∀ group ∃ condition in group: pass`. A `not` is folded into the condition's pass test (e.g.
`notCombust` passes when `combust(Ju)` is false). **Every condition is evaluated** (no short-circuit), so every listed
condition has a definite value. The order of conditions is the order of the tables below.

**Cancellations** are listed rules `{ruleId, applies, conditions}` with the same CNF semantics (`applies` = all groups
pass). They are evaluated for every item, whether or not it is present, and **never change `present`** (NS §2.22).
**Modifiers** are `[]` for every item in `core@1` (grading rules are not adopted: §11 Q14).

**Participants** are the grahas the rule names that fill their role (per-yoga rule below), in CANON order. When
`present` is false, `participants` is `[]`.

### 3.1 Contract (types/yogas.ts; owned by E10b)

The PF result shape is kept and extended (no score, no prose):

```ts
export type YogaFactValue = string | number | boolean | null | string[] | number[]
export interface YogaCondition { id: string; group: string; factKey: string; value: YogaFactValue; pass: boolean }
export interface YogaRuleCheck { ruleId: string; applies: boolean; conditions: YogaCondition[] }
export interface YogaResultItem {
  key: string                       // unique instance key, §5.2
  id: string                        // catalog id, §3.2
  catalog: 'core@1'
  ruleVariant: string               // §3.2
  present: boolean
  applicable: boolean | 'undetermined'
  applicabilityReason?: 'birth-time-unknown' | 'positions-vary-in-window'   // §4; absent when applicable = true
  minor: boolean
  participants: PlanetId[]
  conditions: YogaCondition[]
  cancellations: YogaRuleCheck[]
  modifiers: YogaRuleCheck[]        // always [] in core@1
  source: { text: string; ref: string }
  flags: YogaFlag[]                 // §5.4: 'unverified:<component>' markers (NS R34); [] for most items
}
export type YogaFlag = 'unverified:yogas.dhana.pairTable' | 'unverified:yogas.neechabhanga.f'  // §5.4, in table order
export interface YogasResult { catalog: 'core@1'; presentCount: number | null; yogas: YogaResultItem[] }  // §5.3
```

`ChartResult.yogas` is always present for a computed chart (the seam returns a `YogasResult`, never `undefined`, once
E10b lands).

### 3.2 Catalog `core@1`

| # | id | Instances | ruleVariant | minor | source.text | source.ref |
|---|---|---|---|---|---|---|
| 1 | `mahapurusha.ruchaka`, `.bhadra`, `.hamsa`, `.malavya`, `.sasa` | 1 each | `bphs-75.1` | no | BPHS | 75.1-2 |
| 2 | `gajakesari` | 1 | `bphs-36.3` (default) / `moon-kendra` | no | BPHS / Three Hundred Important Combinations | 36.3-4 / yoga 1 |
| 3 | `sunapha`, `anapha`, `durudhara` | 1 each | `bphs-37.7` | no | BPHS | 37.7-10 |
| 4 | `kemadruma` | 1 | `bphs-37.11` (default) / `bj-13.3` | no | BPHS / Brihat Jataka | 37.11-13 / 13.3 |
| 5 | `vesi`, `vasi`, `ubhayachari` | 1 each | `bphs-38.1` | no | BPHS | 38.1-4 |
| 6 | `adhi` | 1 | `adhi.all-benefics-in-6-7-8` | no | BPHS | 37.5 |
| 7 | `amala` | 1 | `bphs-36.5` | no | BPHS | 36.5-6 |
| 8 | `sakata` | 1 | `pd-6.14` | no | Phaladeepika | 6.14 |
| 9 | `chandraMangala` | 1 | `raman-6` | no | Three Hundred Important Combinations | yoga 6 |
| 10 | `budhaditya` | 1 | `raman-24` | **yes** | Three Hundred Important Combinations | yoga 24 |
| 11 | `raja` | one per candidate pair | `kt-association` | no | BPHS | 41.28 |
| 12 | `dhana` | one per candidate pair | `dhana.2-11x1-5-9` | no | core@1 pair table | cf. BPHS 41.16 |
| 13 | `viparita.harsha`, `.sarala`, `.vimala` | 1 each | `pd-6.57` | no | Phaladeepika | 6.57 (first clause) |
| 14 | `neechabhanga` | one per debilitated graha | `nb.a-f` | no | Phaladeepika | 7.26, 7.28-29 |
| 15 | `parivartana.maha`, `.khala`, `.dainya` | one per exchange | `pd-6.32` | no | Phaladeepika | 6.32 |

All strings are ASCII (hyphen-minus in refs). `catalog` is `'core@1'` on every item. For `gajakesari` and `kemadruma`,
`ruleVariant`, `source.text` and `source.ref` follow the active setting (§6).

`source` names only what the rule implements. Row 11 cites BPHS 41.28, the verse that states the relationship of an
angular lord and a trinal lord without naming a house (§3.12); the narrower BPHS 34.11–12 is not cited (§11 Q1,
DISPUTED). Row 12 is not a classical verse: its text is the catalog's own pair table (§3.13) and its ref points to
the verse that supports it in part, and every `dhana` item carries the flag `unverified:yogas.dhana.pairTable` (§5.4).
Row 13 cites the first clause of PD 6.57 only (§3.14; §11 Q18, DISPUTED). Row 14 leaves out PD 7.27, which `nb.a-f`
does not implement (§3.15; §11 Q19, DISPUTED). PD 7.29 restates the rule of 7.26, so both are cited. Condition (f)
of row 14 has no classical source, and an item it passes is flagged (§3.15, §5.4).

Every condition and cancellation table below gives: `id`, `group`, the fact key, and the pass test on the value.

### 3.3 Pañca Mahāpuruṣa (`mahapurusha.*`)

[VERIFIED BPHS-G 75.1–2] Mars, Mercury, Jupiter, Venus or Saturn in its own or exaltation sign in a kendra from the
Lagna gives Ruchaka, Bhadra, Hamsa, Mālavya, Śaśa. Same in RAMAN-300 yogas 19–23.
For X ∈ {Ma → ruchaka, Me → bhadra, Ju → hamsa, Ve → malavya, Sa → sasa}:

| id | group | fact | pass |
|---|---|---|---|
| `dignity` | `dignity` | `dignity(X)` | value ∈ {`exalted`, `moolatrikona`, `own`} |
| `kendraFromLagna` | `kendra` | `houseFrom(X,La)` | value ∈ KENDRA |

Participants: `[X]`. For these five grahas the moolatrikona sign is also an own sign, so the dignity test is exactly
`sign(X) ∈ OWN[X] ∪ {EXALT[X]}` under every `exaltationScope` (a test invariant). Counted from the Lagna only; the
Moon reference (PD 6.4; RAMAN-300 Chart 22) is not in `core@1` (§11 Q7, DISPUTED).

### 3.4 Gajakesari (`gajakesari`)

**`bphs-36.3` (default, D7)** [VERIFIED BPHS-S 36.3–4, BPHS-G 36.3–4]: Jupiter in a kendra from the Lagna or from the
Moon, joined or aspected by a benefic, and free of debilitation, combustion and an inimical sign.

| id | group | fact | pass |
|---|---|---|---|
| `kendraFromLagna` | `kendra` | `houseFrom(Ju,La)` | ∈ KENDRA |
| `kendraFromMoon` | `kendra` | `houseFrom(Ju,Mo)` | ∈ KENDRA |
| `beneficConjunct` | `benefic` | `beneficsConjunct(Ju)` | non-empty |
| `beneficAspect` | `benefic` | `beneficsFullAspect(Ju)` | non-empty |
| `notDebilitated` | `notDebilitated` | `dignity(Ju)` | ≠ `debilitated` |
| `notCombust` | `notCombust` | `combust(Ju)` | = false |
| `notEnemySign` | `notEnemySign` | `dignity(Ju)` | ∉ {`enemy`, `greatEnemy`} |

- "Benefic" is the profile-resolved natural nature (§2): the Moon counts only when waxing, Mercury per its rule.
  [IMPL] "Drishti" means a full whole-sign aspect (§2); for Mo, Me and Ve that is the 7th sign (§11 Q4).
- "Inimical sign" is the D1 dignity label, so it follows `jaimini.dignity.relationshipMode` (default `panchadha`,
  PVR §3.4.3: "friendly/inimical house" means the compound relationship; RAMAN-300's labels fit neither relation:
  §11 Q5, DISPUTED). `notDebilitated` is equivalent to `sign(Ju) ≠ Cp`.
- Participants: Ju; Mo if `kendraFromMoon` passes; every graha in the values of `beneficConjunct` and `beneficAspect`.

**`moon-kendra` (variant)** [VERIFIED RAMAN-300 yoga 1; PD 6.14 "Kesari", the Moon in a kendra from Jupiter, is the
same relation because the kendra relation is symmetric]:

| id | group | fact | pass |
|---|---|---|---|
| `kendraFromMoon` | `kendra` | `houseFrom(Ju,Mo)` | ∈ KENDRA |

Participants: `[Mo, Ju]`.

The two values are the two sides of a dispute over the rule itself, and PVR §11.6 gives a third form that neither
value implements (§11 Q20, DISPUTED).

### 3.5 Sunaphā, Anaphā, Durudharā

[VERIFIED BPHS-S 37.7–10] A planet other than the Sun in the 2nd from the Moon (Sunaphā), in the 12th (Anaphā), in both
(Durudharā). [VERIFIED BJ 13.3–4] counts 31 Sunaphā, 31 Anaphā and 180 Durudharā combinations, which is exactly the
number of ways the five tārā grahas can fill the 2nd only / the 12th only / both: `2^5 − 1 = 31`, `3^5 − 2·2^5 + 1 = 180`.
So the counted grahas are TARA (Sun, Moon and nodes excluded, NS §2.22) and **the three are mutually exclusive**.

| yoga | conditions (id / group / fact / pass) | participants |
|---|---|---|
| `sunapha` | `second` / `second` / `grahasIn(2,Mo,TARA)` / non-empty; `twelfthEmpty` / `twelfth` / `grahasIn(12,Mo,TARA)` / empty | Mo + value of `second` |
| `anapha` | `twelfth` / `twelfth` / `grahasIn(12,Mo,TARA)` / non-empty; `secondEmpty` / `second` / `grahasIn(2,Mo,TARA)` / empty | Mo + value of `twelfth` |
| `durudhara` | `second` / `second` / `grahasIn(2,Mo,TARA)` / non-empty; `twelfth` / `twelfth` / `grahasIn(12,Mo,TARA)` / non-empty | Mo + both values |

### 3.6 Kemadruma (`kemadruma`)

**`bphs-37.11` (default, D7).** [VERIFIED BPHS-Skt 37.11] The verse excludes the Sun from the clause about the Moon's
own sign, 2nd and 12th, and excludes the Moon from the clause about the kendras from the Lagna, so the Sun counts in the
Lagna clause (PF E10 item 3; PVR §11.3.4 reads the verse the same way; Santhanam's English excepts the Sun from both
clauses: §11 Q6, DISPUTED). [IMPL] Nodes are excluded throughout (PF; §11 Q17).

| id | group | fact | pass |
|---|---|---|---|
| `moonSignEmpty` | `moonSign` | `grahasIn(1,Mo,TARA)` | empty |
| `secondEmpty` | `second` | `grahasIn(2,Mo,TARA)` | empty |
| `twelfthEmpty` | `twelfth` | `grahasIn(12,Mo,TARA)` | empty |
| `kendraFromLagnaEmpty` | `kendraLagna` | `grahasInKendra(La,SEVEN_NOT_MO)` | empty |

**`bj-13.3` (variant).** [VERIFIED BJ 13.3, RAMAN-300 yoga 5] No tārā graha in the 2nd or 12th from the Moon: only the
`secondEmpty` and `twelfthEmpty` rows above, in that order. The two values are the two sides of a dispute over the rule
itself (§11 Q21, DISPUTED).

**Cancellations** (both variants, always listed in this order; each has one condition with `group` equal to its id):

| ruleId | condition id | fact | applies when | source |
|---|---|---|---|---|
| `kemadruma.cancel.moonConjunct` | `moonConjunct` | `grahasIn(1,Mo,TARA)` | non-empty | BJ 13.3 (Moon joined by a graha); PD 6.5; RAMAN-300 yoga 5 remarks |
| `kemadruma.cancel.kendraFromLagna` | `kendraFromLagna` | `grahasInKendra(La,TARA)` | non-empty | BJ 13.3 (a graha other than Sun and Moon in a kendra); RAMAN-300 yoga 5 remarks |
| `kemadruma.cancel.kendraFromMoon` | `kendraFromMoon` | `grahasInKendra(Mo,TARA)` | non-empty | PD 6.5; RAMAN-300 yoga 5 remarks and Chart 9 |

Under `bphs-37.11` the first two can never apply while the yoga is present (rows 1 and 4 exclude them); they are still
listed. Participants: `[Mo]`.

### 3.7 Veśi, Vāśi, Ubhayacarī

[VERIFIED BPHS-S 38.1] Barring the Moon, a planet "among Mars etc." in the 2nd from the Sun (Veśi), the 12th (Vāśi),
both (Ubhayacarī). [VERIFIED RAMAN-300 yoga 16] Moon, Rahu and Ketu excluded. Mutually exclusive, as §3.5.

| yoga | conditions | participants |
|---|---|---|
| `vesi` | `second` / `second` / `grahasIn(2,Su,TARA)` / non-empty; `twelfthEmpty` / `twelfth` / `grahasIn(12,Su,TARA)` / empty | Su + value of `second` |
| `vasi` | `twelfth` / `twelfth` / `grahasIn(12,Su,TARA)` / non-empty; `secondEmpty` / `second` / `grahasIn(2,Su,TARA)` / empty | Su + value of `twelfth` |
| `ubhayachari` | `second` / `second` / `grahasIn(2,Su,TARA)` / non-empty; `twelfth` / `twelfth` / `grahasIn(12,Su,TARA)` / non-empty | Su + both values |

### 3.8 Adhi (`adhi`, rule `adhi.all-benefics-in-6-7-8`)

[VERIFIED BPHS-S 37.5] benefics in the 6th, 7th and 8th from the Moon. NS §2.22 ★: **every** natural benefic other
than the Moon, as resolved by the profile, is in the 6th, 7th or 8th from the Moon. By strength §B0.3 those are Ju and Ve
always and Me when `nature(Me) = benefic` (Su, Ma, Sa are never benefic; nodes are malefic). Hence exactly:

| id | group | fact | pass |
|---|---|---|---|
| `jupiter` | `Ju` | `houseFrom(Ju,Mo)` | ∈ {6,7,8} |
| `venus` | `Ve` | `houseFrom(Ve,Mo)` | ∈ {6,7,8} |
| `mercuryMalefic` | `Me` | `nature(Me)` | = `malefic` |
| `mercury` | `Me` | `houseFrom(Me,Mo)` | ∈ {6,7,8} |

The two `Me` rows form one OR group: a malefic Mercury is not required (ORC-B1). Participants: Mo, Ju, Ve, and Me when
`nature(Me) = benefic`. The NS variants `adhi.each-house-occupied` and `adhi.any-two` are **not** settings in this pass
(no setting exists and none is added; §11 Q10, DISPUTED).

### 3.9 Amala (`amala`)

[VERIFIED BPHS-S 36.5–6] "exclusively a benefic" in the 10th from the ascendant or the Moon; Santhanam's note: a benefic
and no malefic there. NS §2.22: only benefics. PD 6.19 and RAMAN-300 yoga 13 ask only for a benefic there (§11 Q15,
DISPUTED).

| id | group | fact | pass |
|---|---|---|---|
| `tenthFromLagna` | `tenth` | `grahasIn(10,La,ALL)` | non-empty and every member has `nature = benefic` |
| `tenthFromMoon` | `tenth` | `grahasIn(10,Mo,ALL)` | non-empty and every member has `nature = benefic` |

Nodes count as occupants and are malefic, so a node in the 10th defeats that branch. The Moon may be an occupant of the
10th from the Lagna (with its own nature). Participants: the members of the value of every passing condition.

### 3.10 Śakaṭa (`sakata`, rule `pd-6.14`)

[VERIFIED PD 6.14] The Moon in the 12th, 8th or 6th from Jupiter causes Śakaṭa; if the Moon is in a kendra from the
Lagna there is no Śakaṭa. (RAMAN-300 yoga 12 gives the same placement without the exception.)

| id | group | fact | pass |
|---|---|---|---|
| `moonFromJupiter` | `moonFromJupiter` | `houseFrom(Mo,Ju)` | ∈ {6,8,12} |

Cancellation `sakata.cancel.moonKendraFromLagna`: one condition `moonKendraFromLagna` / `moonKendraFromLagna` /
`houseFrom(Mo,La)` / ∈ KENDRA. Participants: `[Mo, Ju]`.

### 3.11 Chandra-Maṅgala and Budhāditya

| yoga | condition | participants | source |
|---|---|---|---|
| `chandraMangala` | `conjunct` / `conjunct` / `sameSign(Mo,Ma)` / true | `[Mo, Ma]` | RAMAN-300 yoga 6 ("If Mars conjoins the Moon") |
| `budhaditya` (minor) | `conjunct` / `conjunct` / `sameSign(Su,Me)` / true | `[Su, Me]` | RAMAN-300 yoga 24; PVR §11 |

Sign-based, no orb: Su in Ar 29° and Me in Ta 1° do **not** form Budhāditya. Raman's mutual-aspect extension of
Chandra-Maṅgala and his 10° rule for Budhāditya are not adopted (§11 Q12, Q13, DISPUTED). Budhāditya is `minor`
(NS §2.22).

### 3.12 Parāśarī Rāja (`raja`, rule `kt-association`)

[VERIFIED BPHS-S 41.28 with notes; BPHS-G 41.28] When the lord of an angle is related to a trinal lord, a Rāja yoga
results. The verse names no house. Santhanam's notes list the relationships: an exchange, mutual aspect and
conjunction, the three he calls more powerful, then mutual angular placement and mutual trinal placement, which give
less. Neither the verse nor the notes say where the relationship must occur, and "mutual aspect" is not qualified.
[VERIFIED BPHS-S/BPHS-G 39.37] The lord of the 4th or of the 10th joining the lord of the 5th or of the 9th gives a
kingdom. No house is named, and Santhanam's note lists the four pairs (4th + 5th, 4th + 9th, 10th + 9th, 10th + 5th)
as an angular lord joining a trinal lord. In the same chapter, 39.33–34 grants the 5th and 9th lords their conjunction
"in any house". No verse of BPHS ch. 39 or of ch. 41 vv. 17–34 denies the angular–trinal joining in any house (the
placement-specific combinations 39.36, 39.38 and 40.15 name particular houses for their own yogas and deny nothing;
§11 Q1, DISPUTED).
[VERIFIED PVR §11.7.1] "Basic Raaja Yoga" is the same rule: a quadrant lord associated with a trine lord by
conjunction, mutual graha drishti or parivartana, with no placement restriction; the Lagna counts as a quadrant and
as a trine (so does [VERIFIED BPHS-S 34.2–7]: the ascendant is both an angle and a trine). RAMAN-300 Charts 67 and 68
(yogas 121–122) count a kendra–trikona lord conjunction in the 11th.

`core@1` implements the association (PF E10 item 3; NS §2.22 ★): conjunction in one sign, mutual full aspect, or
parivartana, the three stronger relationships of Santhanam's notes to 41.28, **in any house, with no cancellation**.
`present` is the association and nothing else. The two weaker relationships of those notes (mutual angular or
trinal placement without association) and Santhanam's navāṃśa extension (which he gives without classical sanction)
are not `raja` rules (§11 Q23, DISPUTED; vector E10b-T-RJ-MA4; §12).

BPHS 34.11–12 [VERIFIED BPHS-S/BPHS-G] is narrower. It names four forms for an angular lord and a trinal lord: (i) an
exchange between them; (ii) the two lords joined "in an angle or in a trine"; (iii) a trinal lord placed in an angle,
or an angular lord in a trine; (iv) full aspect between them, which Santhanam's note (6) reads as mutual opposition
("as full aspect is required").
Forms (i), (ii) and (iv) are associations of `core@1`. The verse's placement clause for the joining and the
opposition-only reading of its aspect are **not** restrictions of `core@1`: 39.37 and 41.28 grant the joining in any
house, and Santhanam's notes to 41.28 grant mutual aspect without limiting it to the 7th, so 34.11–12 is read as
naming the strongest forms of the relationship, not the only ones. This narrower reading is the other side of a
dispute (§11 Q1, DISPUTED), and two `disagrees-by-design` vectors record it, one per restriction: E10b-T-RJ-PL1 (a
joining in the 8th, outside the placement clause) and E10b-T-RJ-AS1 (a mutual aspect by the 4th-sign aspect of Mars
and the 10th-sign aspect of Saturn, which is not an opposition). Form (iii), placement without association, is
broader than `core@1` and is not a `raja` rule (§11 Q23, DISPUTED; §12).

BPHS also denies the yoga to some kendra–trikona lord pairs, and `core@1` does not apply these denials either
(§11 Q22, DISPUTED). [VERIFIED BPHS-S 34.15] A lord of an angle or a trine that also owns an evil house does not
cause a Rājayoga by mere relation as per 34.11–12; Santhanam's note lets the evil lordship prevail when the evil house
is the lord's moolatrikona sign. [VERIFIED BPHS-S 34.19–30] For an Aries Lagna the mere conjunction of Saturn and
Jupiter gives no auspicious effects although they own a trine and an angle (34.20); Gemini is the same (34.25); for a
Leo Lagna so is the conjunction of Jupiter and Venus (34.29). PF E10 item 3 and NS ★ define `raja` by the association
alone, BPHS 41.28, 39.37 and PVR §11.7.1 state no exception, and the per-Lagna verdicts are the subject of the
functional natures (functional §2.4.3). Vector E10b-T-RJ-3420 records an Aries chart with Jupiter and Saturn joined
in the 9th: `raja:Ju-Sa` is present and counted.

Candidates: `KL = {lordOf(h) : h ∈ KENDRA}`, `TL = {lordOf(h) : h ∈ TRIKONA}`. For every unordered pair {A, B} of
distinct grahas in SEVEN with A before B in CANON and `(A ∈ KL ∧ B ∈ TL) ∨ (A ∈ TL ∧ B ∈ KL)`, one item with
`key = raja:A-B`. The Lagna lord is in both sets; it is never paired with itself. Pairs of two trikona lords that own
no kendra, or of two kendra lords that own no trikona, are not candidates (no item).

| id | group | fact | pass |
|---|---|---|---|
| `lordshipA` | `lordshipA` | `housesRuled(A)` | always (by construction) |
| `lordshipB` | `lordshipB` | `housesRuled(B)` | always |
| `conjunct` | `association` | `sameSign(A,B)` | true |
| `mutualAspect` | `association` | `mutualFullAspect(A,B)` | true |
| `exchange` | `association` | `exchange(A,B)` | true |

**The association may be in any house** (BPHS 41.28, 39.37; PVR §11.7.1; RAMAN-300 Charts 67, 68; §11 Q1, DISPUTED), and
`mutualAspect` is any full graha drishti both ways (§2: the 7th for every graha, also the special aspects of Ma, Ju
and Sa). A `raja` item has no cancellation (`cancellations = []`), so every present `raja` item counts once in
`presentCount` when the birth time is known (§5.3).

Participants: `[A, B]`. A single graha owning a kendra and a trikona (yogakāraka, BPHS 34.13) is not a `raja` item; it
is `FunctionalPlanet.flags.yogakaraka` (E10a).

### 3.13 Dhana (`dhana`, rule `dhana.2-11x1-5-9`)

PF E10 item 3: lords of the 2nd and 11th with lords of the 1st, 5th and 9th. `WL = {lordOf(2), lordOf(11)}`,
`PL = {lordOf(1), lordOf(5), lordOf(9)}`. For every unordered pair {A, B} of distinct grahas in SEVEN, A before B in
CANON, with `(A ∈ WL ∧ B ∈ PL) ∨ (A ∈ PL ∧ B ∈ WL)`, one item `key = dhana:A-B` with the five conditions of §3.12
and, as there, no cancellation (BPHS 41.16 does not restrict where a graha joins the 5th or 9th lord). A graha owning
houses of both sets is not paired with itself. Participants `[A, B]`.

Classical support is partial: [VERIFIED BPHS-S 41.16] the 9th and 5th lords give wealth, and so do grahas conjunct
such a lord. The verse names neither the Lagna lord nor the 2nd or 11th lords, nor mutual aspect or exchange, and it
does not pair the 5th lord with the 9th. BPHS ch. 41 vv. 2–15 are lagna-specific combinations, not this table.
[VERIFIED PVR §11.9] gives the same 5th/9th principle and calls the 11th and the 2nd houses important, without a pair
rule. RAMAN-300 Chart 66 (2nd lord Ma and 9th lord Me with the 11th lord Su in the 11th) is the published example. The
pair table is a project rule (UNVERIFIED as a classical verse; §11 Q2). Hence `source` is
`{text: 'core@1 pair table', ref: 'cf. BPHS 41.16'}` (§3.2), and every `dhana` item, present or not, has
`flags = ['unverified:yogas.dhana.pairTable']` (§5.4).

### 3.14 Viparīta (`viparita.harsha`, `.sarala`, `.vimala`, rule `pd-6.57`)

[VERIFIED PD 6.57] The verse has two alternative clauses for the twelve bhāvas from the Lagna: (1) the lord of a bhāva
occupies the 6th, 8th or 12th; or (2) the bhāva is "associated with or aspected by malefics". Either gives that bhāva's
yoga; for the 6th, 8th and 12th bhāvas they are (6) Harsha, (8) Sarala and (12) Vimala. `core@1` implements clause (1)
only, hence the ref `6.57 (first clause)` (§3.2). Clause (2) is not adopted (§11 Q18, DISPUTED): [VERIFIED RAMAN-300 yogas
105–107 (1947 edition 109–111)] defines the three yogas by the lords alone, PF E10 item 3 and NS §2.22 list Viparīta
by lordship, and clause (2) is a different rule about malefics in or aspecting the duḥsthāna itself. For h = 6, 8, 12
and `L = lordOf(h)`:

| id | group | fact | pass |
|---|---|---|---|
| `lord` | `lord` | `lordOf(h)` | always |
| `lordInDusthana` | `dusthana` | `houseFrom(L,La)` | ∈ DUSTHANA |

The fact key carries the resolved lord, e.g. `houseFrom(Ju,La)`. Participants: `[L]`. The narrow reading (6th lord in the
6th only, PVR §11.6) is not adopted (§11 Q3, DISPUTED). No two of the 6th, 8th and 12th signs share a lord, so the three items
never name the same graha.

### 3.15 Neecha-bhanga (`neechabhanga`, rule `nb.a-f`)

Instances: one item per P ∈ SEVEN with `dignity(P) = debilitated` (equivalently `sign(P) = DEBIL[P]`), in CANON order,
`key = neechabhanga:P`. With D, E, X from §1.2:

| id | group | fact | pass | source |
|---|---|---|---|---|
| `debilitated` | `debilitated` | `dignity(P)` | = `debilitated` (always, by construction) | |
| `a.lagna` | `bhanga` | `houseFrom(D,La)` | ∈ KENDRA | PD 7.26; JP 7.13; RAMAN-300 yoga 250 |
| `a.moon` | `bhanga` | `houseFrom(D,Mo)` | ∈ KENDRA | same |
| `b.lagna` | `bhanga` | `houseFrom(E,La)` | ∈ KENDRA | PD 7.26 (lord of the exaltation sign); JP 7.13 |
| `b.moon` | `bhanga` | `houseFrom(E,Mo)` | ∈ KENDRA | same |
| `c.lagna` | `bhanga` | `houseFrom(X,La)` | ∈ KENDRA | PD 7.26 note; RAMAN-300 yoga 250 ("thaduchchanatha") |
| `c.moon` | `bhanga` | `houseFrom(X,Mo)` | ∈ KENDRA | same |
| `d` | `bhanga` | `fullAspect(D,P)` | true | PD 7.28 (aspected by the lord of that sign) |
| `e` | `bhanga` | `d9Sign(P)` | = EXALT[P] | JP 6.35; RAMAN-300 yoga 252 |
| `f` | `bhanga` | `exchange(P,D)` | true | AAPS (modern); classical source UNVERIFIED |

- `present` = debilitated ∧ (any of a–f). Each of a–f is its own condition (PF). b and c are the two readings of
  "thaduchchanatha", kept as two conditions (§11 Q11, DISPUTED).
- [VERIFIED PD 7.26–29] PD 7.26 (and its restatement 7.29) is a–b, with c in the note to 7.26; PD 7.28 is d. **PD 7.27
  is not implemented:** the lord of the debilitation sign (D) and the lord of the exaltation sign (E) "in Kendra
  positions mutually", i.e. `houseFrom(E,D) ∈ KENDRA`. NS §2.22 and PF E10 item 3 fix the list at a–f, and an addition
  needs an approved catalog change (§11 Q19, DISPUTED). The item's `source.ref` is therefore `7.26, 7.28-29` (§3.2), and an
  item that 7.27 alone would make present is reported absent; vector E10b-T-NB-727 records this.
- Condition f has no classical source (AAPS, a modern list; §11 Q16). When `f` passes, the item has
  `flags = ['unverified:yogas.neechabhanga.f']` (§5.4), whether or not another condition passes too; otherwise
  `flags = []`.
- **Self-reference [IMPL]:** a body is not counted "from itself". When the graha named by a `.moon` condition is the
  Moon itself (D = Mo for P = Ma; E = Mo for P = Ju), that condition has `value: null, pass: false` and its fact key
  is still `houseFrom(Mo,Mo)`. When X is undefined (P = Mo), `c.lagna` and `c.moon` have fact keys `houseFrom(none,La)`
  and `houseFrom(none,Mo)`, `value: null, pass: false`. For P = Me, E is Mercury itself and `b.*` read Mercury's own
  house (literal reading of the clause). For P = Ve, D and X are both Mercury and the `a.*` and `c.*` rows repeat the
  same facts. (§11 Q11, DISPUTED for b and c; [IMPL] for this self-reference rule and Mercury's b.)
- Condition d is an aspect, not a conjunction: D in P's sign (D in its own sign) does not pass d.
- Participants: P, plus D for each passing `a.*`, `d` or `f`, E for each passing `b.*`, X for each passing `c.*`.

### 3.16 Parivartana (`parivartana.maha`, `.khala`, `.dainya`, rule `pd-6.32`)

[VERIFIED PD 6.32] 66 exchanges, one for each pair of bhāvas whose lords occupy each other's bhāva (Sastri lists them
pair by pair): 30 Dainya (one of the two bhāvas is the 6th, 8th or 12th), 8 Khala (the 3rd with one of 1, 2, 4, 5, 7,
9, 10, 11), 28 Mahā (two of 1, 2, 4, 5, 7, 9, 10, 11). 30 + 8 + 28 = 66 = C(12,2). An exchange is the pair of the two
signs its grahas occupy, so its class is read from those two bhāvas only; a graha's other lordship does not count
(§11 Q24).

Instances: one item per unordered pair {A, B} ⊂ SEVEN, A before B in CANON, with `exchange(A,B)`, `key =
parivartana:A-B`. Let `hA = houseFrom(A,La)` (the house A occupies, owned by B) and `hB = houseFrom(B,La)`. Class:
**dainya** if hA ∈ DUSTHANA or hB ∈ DUSTHANA; else **khala** if hA = 3 or hB = 3; else **maha**. `id` =
`parivartana.<class>`. Items exist only for actual exchanges, so `present` is always true; absence is "no item".
At most three exchanges can coexist (they use disjoint pairs of grahas).

| class | conditions (id / group / fact / pass) |
|---|---|
| all | `exchange` / `exchange` / `exchange(A,B)` / true |
| dainya | `dusthanaA` / `dusthana` / `houseFrom(A,La)` / ∈ DUSTHANA; `dusthanaB` / `dusthana` / `houseFrom(B,La)` / ∈ DUSTHANA |
| khala | `noDusthanaA` / `noDusthanaA` / `houseFrom(A,La)` / ∉ DUSTHANA; `noDusthanaB` / `noDusthanaB` / `houseFrom(B,La)` / ∉ DUSTHANA; `thirdA` / `third` / `houseFrom(A,La)` / = 3; `thirdB` / `third` / `houseFrom(B,La)` / = 3 |
| maha | `mahaA` / `mahaA` / `houseFrom(A,La)` / ∉ {3,6,8,12}; `mahaB` / `mahaB` / `houseFrom(B,La)` / ∉ {3,6,8,12} |

Participants `[A, B]`.

---

## 4. Applicability (unknown birth time)

- `ChartInput.timeKnown !== false`: `applicable = true` and `applicabilityReason` is absent, for every item.
- `timeKnown === false` (E15: the chart is computed at the `core.time.unknownAnchor` working moment): an item is
  `applicable = true` (no `applicabilityReason`) when **none of the facts it reads varies over the birth day**: none of
  the unknown-time keys (unknown-time UT-7.2) of the facts of its conditions and of its listed cancellations' conditions
  (table below) is in the chart's `ChartResult.indeterminate` list. Otherwise it is `applicable = 'undetermined'`.
  `present`, conditions and cancellations are always evaluated at the working moment; by the soundness of
  `indeterminate` (UT-7), an applicable item has those same values at every instant of the window.
  - `applicabilityReason = 'birth-time-unknown'` for an undetermined item whose conditions or cancellations read the
    Lagna (`mahapurusha.*`, `gajakesari` under `bphs-36.3`, `kemadruma` (both variants; `bj-13.3` through its
    `kendraFromLagna` cancellation), `amala`, `sakata`, `raja`, `dhana`, `viparita.*`, `neechabhanga`, `parivartana.*`).
    The Lagna (`lagna`) is always indeterminate (UT-7.2), so these items are always undetermined.
  - `applicabilityReason = 'positions-vary-in-window'` for an undetermined item of the rest (`gajakesari` under
    `moon-kendra`, `sunapha`, `anapha`, `durudhara`, `vesi`, `vasi`, `ubhayachari`, `adhi`, `chandraMangala`,
    `budhaditya`): within the civil day a graha it reads changes sign, or a natural nature it reads changes (the
    Moon's with her pakṣa; Mercury's with its co-tenants or its nearest-tie rule, functional §1.3). Changed 2026-12-09
    (Wave 2A close): the reason named only a sign change or the Moon's pakṣa, but Adhi can be undetermined through
    `natures.Me` alone (Chennai 1987-04-25 with an unknown time: no `bodies.<P>.sign` and no `bodies.Mo.phase` key;
    Mercury's nature comes from `mercury-tie-nearest`, and only `natures.Me` is listed), where neither occurs.
  - A chart with no window (no `indeterminate` list, e.g. a placed test chart with `timeKnown: false`): every item is
    undetermined, with the reason above.
- The instance lists of §3.12–§3.16 (the Rāja and Dhana pairs from lordship, the Viparīta lords, one Neecha-bhanga
  item per debilitated graha, one Parivartana item per exchange) are read from the Lagna, dignity and signs. Every item
  of these families reads the Lagna in its own conditions, so under an unknown time all of them are undetermined, and
  the lists need no applicability of their own.
- `presentCount` is `null` in this case (§5.3): the items that read the Lagna are undetermined, so no count is stated.

The keys each fact reads (`sign(R)` is `lagna` for R = `La` and `bodies.<R>.sign` for a graha; `nature(P)` is
`natures.<P>`):

| Fact | Unknown-time keys read |
|---|---|
| `houseFrom(X,R)` | none when X is `none` or X = R (the value is always `null`); else `sign(X)`, `sign(R)` |
| `grahasIn(n,R,SET)`, `grahasInKendra(R,SET)` | `sign(R)` and `sign(m)` of every member m of SET other than R; a condition whose test is a natureSet "only of a nature" (`allOfNature`; §3.9 Amala) also reads `nature(m)` of each such m |
| `dignity(X)` | `vargas.D1.<X>.dignity`: its rule covers every input of jaimini-misc §2.4 (X's D1 sign, its D1 partition class, the D1 sign of its sign lord) |
| `combust(X)` | `dignity.combustion.<X>` (X's `combust`, without the orb) |
| `nature(X)` | `nature(X)` |
| `beneficsConjunct(X)`, `beneficsFullAspect(X)` | `sign(X)`; `sign(B)` and `nature(B)` of every B of SEVEN other than X |
| `sameSign(A,B)`, `fullAspect(A,B)`, `mutualFullAspect(A,B)`, `exchange(A,B)`, `rasiAspect(A,B)` | `sign(A)`, `sign(B)` (whole-sign aspects read only the signs, §2) |
| `d9Sign(X)` | `vargas.D9.<X>.sign` (the D9 sign alone; changed 2026-12-09 from `vargas.D9.<X>`, which a change of part that keeps the sign also raises) |
| `lordOf(h)`, `housesRuled(X)` | `lagna` |

Vectors (§10 style; positions pyswisseph, independent of the engine): E2E Ananya, Chennai 1987-08-23 with an unknown
time (local noon). At both ends of the day Mo is in Cn; Su, Ma, Me and Ve in Le; Ju in Ar; Sa in Sc; Ra in Pi. No
`bodies.<P>.sign`, no `natures.*` and no `vargas.D9.<P>` of a graha is indeterminate, so Sunaphā (present: Ma, Me and
Ve in the 2nd from the Moon, the 12th empty), Anaphā, Durudharā, Veśi, Vāśi, Ubhayacarī, Adhi, Chandra-Maṅgala and
Budhāditya (present: Su and Me in Le) are applicable, and Gajakesari too under `moon-kendra`. The Rāja pairs Su–Ma and
Ma–Ve are present at the working moment but undetermined (`birth-time-unknown`): their lordships are read from the
Lagna. On 1987-08-24 the Moon moves from Cn to Le: Sunaphā, Anaphā, Durudharā, Adhi and Chandra-Maṅgala are
undetermined (`positions-vary-in-window`); Veśi, Vāśi, Ubhayacarī and Budhāditya stay applicable.

- Changed 2026-12-09 (Wave 2A close, ruling W8: a fact that varies over the birth day is marked wherever it is stated,
  a fact that cannot vary never is). Before, every item of an unknown-time chart was undetermined, also where nothing it
  reads varies (Sunaphā on 1987-08-23), because the yogas seam ran before the indeterminate keys existed. The seam now
  reads the keys of the base chart and natures (unknown-time UT-10.6 step 2); `combust(X)` reads the new per-graha key
  `dignity.combustion.<X>` (UT-7.2), so a combustion that cannot change that day does not make Gajakesari's
  `notCombust` vary. The [IMPL] note on the seam order is resolved and removed.

### 4.1 Presence over the window (unknown time)

An item with `applicable = 'undetermined'` carries two more fields, decided over the whole unknown-time window
`[U0, U1)` (unknown-time UT-3); an applicable item (or any item of a known time) has neither.

- `presenceVaries`: true iff the item's **outcome** differs between two instants of the window. The outcome at an
  instant is `absent` when the catalog evaluated on that instant's facts (§2) does not emit the item's key (a Rāja or
  Dhana pair is read from that instant's lordships, a Parivartana from its exchanges, a Neecha-bhanga item from its
  debilitations) or emits it with `present = false`; otherwise `present` with the item's `id` (a Parivartana's class
  is read from the houses) and whether some listed cancellation applies.
- `participantsVary`: true iff the item's `participants` differ between two instants (`[]` where it is absent).
- **Decision (exact, no sampling).** Cut the window at every instant where a fact the catalog reads can change: each
  start of a Lagna sign (the Lagna advances monotonically under astro-core §1.4.4 stability: between the samples
  `t_0 … t_24` of unknown-time UT-7.1(a) it advances by less than 360°, so each sign start it reaches is found by
  bisection, 40 halvings); each crossing by a graha of a boundary of its signs, of its D1 partition (jaimini-misc §2.2,
  the dignity breaks; for the seven grahas) or of its D9 parts (for the seven) (UT-7.1(a) pieces between stations,
  bisection); the Moon's pakṣa turn (the elongation reaching 180° or 360°, functional §1.2); and each change of a
  combust flag that the catalog reads (`core@1` reads Jupiter's alone, Gajakesari's `notCombust`, §3.4; it is cut
  under either Gajakesari variant; `COMBUST_READ` beside the catalog, which a TS test checks against the catalog's
  rules): under `core.combustion.measure = 'longitude'`, for each such graha P, between two consecutive instants of
  P's combustion points (unknown-time UT-7.2 test (c): the samples and, inside a sample step, P's conjunction with the
  Sun and P's greatest elongation) and P's stations, one orb holds and P's flag changes at most once under geocentric
  settings (test (c), with its two open topocentric cases): bisection where it differs at the two instants; with
  those stations (the orb turns there); and under `measure = 'kalamsha'` by the next bullet. Mercury's nature then
  changes only at these cuts (its co-tenants and the Moon's nature), except under the
  `nearest` tie rule. Between two consecutive cuts every fact the catalog reads is constant: those facts at the
  segment's midpoint are the facts of each of its instants. The combust flags of the other grahas are not cut: they
  are read at the midpoint and can change inside the segment, but no rule reads them. The outcome and participants
  are evaluated on each segment's facts, by the same catalog (§3). Changed 2026-12-13 (IR-SU Request 16): the
  longitude measure's instants were the samples and the stations alone, which miss a flag that changes and returns
  inside one sample step under an orb the settings accept (Jupiter's around its conjunction, where its elongation
  moves by about 0.03° in an hour, under an orb below half of that). Known limit (SCOPE C68): a station enters these instants with one
  reading, P's flag with the orb the engine picks at the bisected instant, where test (c) reads it twice (with the
  direct and with the retrograde orb). Where `|e|` at a station lies between P's two orbs, a change of the flag on the
  station's far side then goes uncut. It cannot arise in `core@1`: `COMBUST_READ` is Jupiter alone, which stations
  more than 30° from the Sun, where both orbs (at most 30°) give the same flag. A catalog that reads Mercury's or
  Venus's flag takes the station's two readings in side order, as test (c) does.
- **The kālāṃśa combust flags** (`measure = 'kalamsha'`). The steps are stated for a list of grahas P: for the
  window, the grahas whose flag the catalog reads (Decision, above); for the vectors below, all six (Mo, Ma, Me, Ju,
  Ve, Sa). The combust flag of P is `d < orb`, with d P's kālāṃśa distance from the Sun (astro-core §7.2). Every flag
  is read from astro-core §7.2's combustion at the instant; the steps below only choose the instants where it is
  read. Each bisection takes 40 halvings.
  1. **Regime changes.** d changes its formula only where P or the Sun changes side (its hour angle H = ARMC − α
     reaches 0° or 180°, which switches between oblique ascension and descension under astro-core §7.2's horizon
     rule; see The horizon, below), where the |tan φ · tan δ| of P or of the Sun reaches 1 (the fallback to
     longitude), and at a station of P (UT-7.1(a); the orb). These instants are found for the Sun and for each P of
     the list on each step [t_j, t_j+1] of the samples. H increases at ARMC's rate, 360.99° a day, less the rate of
     the body's right ascension: by 343°–363° a day, about 344°–351° for the Moon and about 360° for the Sun
     (pyswisseph 2.10.03, the seven bodies at 20 000 random instants of 1800–2400). So it increases by less than 180°
     in a step, and each instant where `H(t_j) + norm(H(t) − H(t_j))` reaches a multiple of 180° is found by
     bisection, as the Lagna's sign starts above. δ turns at most once in a step (found as in step 4). On each side of
     the turn where δ has opposite signs at the two ends, its zero is found by bisection. On each piece so made |δ|,
     and with it |tan φ · tan δ|, is monotone, so the test |tan φ · tan δ| ≤ 1 changes at most once there: bisection
     where it differs at the two ends. Without the zero the test could change twice on one piece and agree at its two
     ends, wherever |δ| ≤ 90° − |φ| lasts less than a step around δ = 0 (for the Moon, at |φ| above about 89.86°).
  2. **Across a regime change** r: a flag of the list that differs between r − 10⁻⁸ d and r + 10⁻⁸ d is cut at r.
  3. **Between two consecutive regime changes**, or U0 or U1, the d of each P of the list is continuous. Its points
     there are the two ends and the samples strictly between them; an end that is a regime change is moved 10⁻⁸ d
     inward. Between two consecutive points, d turns at most once (found as in step 4), as a longitude stations at most
     once between two samples (UT-7.1(a)). On each side of the turn the flag changes at most once: bisection where it
     differs at the two ends.
  4. **The turn** of a function q on a step [a, b]. Let h = min(10⁻⁴ d, (b − a)/2). Where `q(a + h) > q(a)` and
     `q(b) > q(b − h)` differ, the turn is found by bisection on `q(t + h/2) > q(t − h/2)` over
     [a + h/2, b − h/2]. Otherwise q does not turn on the step. Known limit (C6): a turn within h of a or b is not
     seen. There q stays within |q''|·h²/2 of its extreme, which is below 10⁻⁶° while |q''| is below 200° per day².
  - **The horizon: the hour-angle rule, a stated deviation from SS 9.2–9.5 (Port-C ruling C33; astro-core §7.2;
    IR-YO §11 R9).** The sides of step 1 are astro-core §7.2's hour-angle rule: descension when P and the Sun both have
    H in (0°, 180°), ascension otherwise. This is not SS's rule, and astro-core §7.2 says so and why the app keeps it
    (the variant measures the distance at the chart's instant, reading "both on the western side" from where the two
    bodies stand then). Under it a flag can change where P or the Sun passes the meridian. SS 9.2–9.5 choose the
    horizon by the order of the longitudes instead: a graha whose longitude is less than the Sun's is taken on the
    eastern horizon at sunrise (ascension), one whose longitude is greater on the western horizon at sunset
    (descension; SS 9.5 adds six signs to both). Under that rule the horizon does not change with the clock. The
    meridian changes in the vectors below are therefore consequences of the hour-angle rule, not of SS. C33 keeps the
    rule as built; adopting SS's rule is an open choice for the user, listed in the final report and not made here.
    If it is adopted, step 1's hour-angle instants are replaced by the instants where
    signedDiff(λ_P, λ_Sun) changes sign (conjunction and opposition, where d is far below or far above every orb), and
    the vectors that name a meridian are reworked. The instants of the Chennai 1979-11-20, Tromsø and polar vectors hold
    under both rules.
  - **Known limit at a station** (C6). Near a station of Mercury or Venus SE's speed changes sign many times (pyswisseph
    2.10.03, the 378 stations of the two from 1990 to 2039, ±250 ms scanned every 0.5 ms: up to 59 sign changes, the
    farthest 74 ms from the bisected station, |speed| at most 4.5·10⁻⁸ °/d there). The retrograde flag, and with it the
    orb, follows that noise. Within about 0.1 s of such a station the flags read at r ± 10⁻⁸ d (step 2) can be those of
    the other side, step 3 can cut again a few milliseconds from r (making pieces a few milliseconds long), and a flag
    change that the engine shows only inside that span can be missed. Steps 2 and 3 hold outside it. Every piece's
    flags are still the engine's at an instant inside the piece, and the flags on each side of the station are read
    outside the span, so every flag value that holds for longer than the span is found. The orb turns at a station only
    where it differs for retrograde motion, by default for Mercury (14/12) and Venus (10/8). No `core@1` yoga reads
    their flags (only `combust(Ju)`, Gajakesari's `notCombust`, whose two orbs are 11° by default), so the window does
    not cut at them (Decision). The limit applies where the steps run on their flags, as for the vectors below, and on
    Jupiter's where a user sets its two orbs apart (Jupiter's stations were not scanned). Example: Venus's direct
    station of 1993-04-22 at φ 66.5°, λ 180° W (UTC) at 14:14:29.735, with d between its two orbs. Venus is not combust
    before (retrograde, orb 8°) and combust after (orb 10°), but the steps run on the six flags also give a piece of
    3.78 ms where it is combust and one of 0.89 ms where it is not, between 14:14:29.731 and 14:14:29.736.
- **Conservative** (an alternative that may not occur is taken too, so `true` may be stated where the outcome holds):
  where Mercury's nature comes from the nearest-tie rule (functional §1.3 step 4) at a segment's midpoint, both
  natures are taken in that segment; when the Lagna is not stable (astro-core §1.4.4) every Lagna sign is taken in
  every segment.
- A chart with no window (no `indeterminate` list): both `true`.
- Vectors (positions pyswisseph, worked by hand; checked against known-time charts at 289 instants of the window, TS
  test/yogas/unknown-time.test.ts and oracle test_yogas.py): E2E Ananya, Chennai 1987-08-23 with an unknown time. All
  day the Sun, Mars, Mercury and Venus are in Leo, the Moon in Cancer (waning: malefic), Jupiter in Aries, Saturn in
  Scorpio, Rahu in Pisces, Ketu in Virgo; Mercury is malefic (co-tenants Su, Ma, Ve: two malefics to one benefic).
  - No Lagna puts Mars, Mercury, Jupiter, Venus or Saturn in a kendra in its own or exaltation sign (Leo is none of
    theirs; Jupiter in Aries and Saturn in Scorpio are in neutral signs under panchadha, neither own nor exaltation):
    `mahapurusha.ruchaka`, `.bhadra`, `.hamsa`,
    `.malavya`, `.sasa` are absent at every instant: `presenceVaries: false, participantsVary: false`.
  - Gajakesarī (`bphs-36.3`): Jupiter in Aries is the 10th from the Moon, but no benefic joins it or aspects Aries
    fully (Mercury and Venus in Leo aspect Aquarius; the Moon is malefic), so the `benefic` group fails at every
    instant: absent all day, false/false.
  - Kemadruma: absent (Sunaphā holds: Mars, Mercury and Venus are in the 2nd from the Moon); Śakaṭa: absent (the Moon is
    the 4th from Jupiter, not its 6th, 8th or 12th): both false/false.
  - Amala: present all day with participants `[Ju]`: Jupiter is alone in the 10th from the Moon, and the only 10th from
    a Lagna that holds benefics alone is Aries (Lagna Cancer), Jupiter again; every other sign is empty or holds a
    malefic (Leo Mars, Cancer the waning Moon, Scorpio Saturn, Pisces Rahu, Virgo Ketu): false/false.
  - `raja:Su-Ma`, `raja:Ma-Ve`, `raja:Ma-Sa`, `dhana:Ma-Me` (each present at the working moment): their pair is not
    a kendra–trikoṇa (or wealth) pair of every Lagna, so each is absent from some Lagnas: true/true. `raja:Su-Mo` and
    the other pairs emitted at the working moment and absent there are absent from every Lagna (the two grahas are
    not associated: the Sun in Leo and the Moon in Cancer are not joined, in mutual full aspect or exchanged):
    false/false.
  - `viparita.harsha`, `.sarala`, `.vimala` (absent at the working moment): present from some Lagnas (the duḥsthāna lords
    and their houses move with the Lagna): `presenceVaries: true, participantsVary: true`.
- Kālāṃśa vectors (`measure = 'kalamsha'`; pyswisseph 2.10.03, Lahiri, geocentric, true declination; worked by hand
  with astro-core §7.2's distance, scanned every 10 s (2 s for the polar day) and each change bisected; provenance
  derived). Every change of the six flags that day is listed, to the millisecond, with the grahas whose flags change
  there. Clock times are civil: the local day's midnight and each instant converted between UTC and UT1 with SE's
  `utc_to_jd` and `jdut1_to_utc` (leap seconds and ΔT, astro-core §4.1), so they differ from UT read as UTC by up to
  0.9 s (12:11:40.696 IST, not 12:11:40.241). TS test/yogas/unknown-time.test.ts asserts each list against steps 1–4
  run for the six grahas (`combustFlagCuts` with all six) to 0.01 s, and checks that the six flags read every minute
  never change between two consecutive of those cuts. The window cuts at Jupiter's flag alone (Decision): its cuts
  are the listed instants that name Jupiter (New York and Tromsø; none on the other days), and the test checks that
  Jupiter's flag read every minute never changes between two consecutive ends of the window's segments.
  - E2E Ananya: Jupiter stays 122.67°–124.09° from the Sun, never combust: its flag is false in every segment. The
    Moon enters combustion at 12:11:40.696 IST, where the Sun passes the meridian: under §7.2's hour-angle horizon the
    distance jumps from 13.88° in ascension to 9.87° in descension (orb 12°). Under SS 9.2–9.5's horizon (the Moon
    is behind the Sun: ascension all day) it would enter at 15:59:28.960 IST, where d reaches 12°.
  - New York 2021-02-15 (EST): Jupiter (Cp 19.27°, δ −17.32°) is combust in ascension (8.43° at 00:00, orb 11°) and
    not in descension. Under §7.2's hour-angle horizon it leaves at 12:10:06.714, where the Sun passes the meridian with
    Jupiter already west (8.67° → 17.88°), and enters again at 23:15:37.263, where Jupiter passes the lower meridian
    (18.34° → 8.90°). The same horizon changes Venus's and Saturn's flags: both leave at 12:10:06.714 (Venus 5.06° →
    12.86°, orb 10°; Saturn 13.68° → 26.19°, orb 15°); Saturn enters again at 22:48:49.519 (26.70° → 13.93°) and
    Venus at 23:34:47.036 (12.71° → 4.94°), each where it passes the lower meridian. Under SS 9.2–9.5's horizon
    (all three are behind the Sun: ascension all day) the three are combust all day and no flag changes. In
    longitude Jupiter stays 13.31°–14.09° away: never combust.
  - Tromsø 2012-05-21 (CEST, φ 69.65°): the Sun's δ reaches 90° − φ = 20.35° at 17:28:46.822, and every distance
    falls back to longitude. Jupiter goes from 33.00° in descension (21.23° in ascension under SS's horizon) to 5.88°
    in longitude (orb 11°), and Mercury from 34.26° (20.03°) to 7.01° (orb 14°): both are combust from then on,
    under either horizon.
  - Chennai 1979-11-20 (IST; step 3): the Moon is new at 23:33:38 IST on the 19th (Sc 3.47° at 00:00, the Sun Sc
    3.25°; Sc 16.60° at 24:00). It leaves combustion at 19:12:37.463, where its distance in descension reaches 12°.
    The regime changes of the Moon and the Sun nearest that instant are the Moon passing the meridian at
    12:25:13.329 (6.79° in ascension → 8.63° in descension) and the Sun passing the lower meridian at 23:54:29.022
    (14.36° → 13.00°); the Moon's flag changes at neither. With the six grahas, step 1 also has the regime changes of
    Venus (meridian, 13:28:52.813), Mars (18:25:28.665), Jupiter (18:54:00.093), Saturn (19:57:52.831) and Mercury
    (23:49:35.543; these four the lower meridian) between them, and step 3's piece around the instant is
    [18:54:00.093, 19:57:52.831]. No flag differs across either end, so only step 3's bisection finds it. Under SS's
    horizon the Moon, ahead of the Sun, is in descension from conjunction on, and the instant is the same.
  - Polar 2340-09-22 (UTC, φ 89.95°, λ 7.5° E; step 1's δ zero): the Moon (Vi 3.8°–4.0°, about 2.5° ahead of the Sun)
    crosses the equator at 22:35:53, and |δ| ≤ 0.05° holds for it from 22:24:47.856 to 22:46:57.983. The Sun's δ
    (+0.020° to +0.014° then) has held |δ| ≤ 0.05° since 20:34:40. Within the hour-long sample step 22:00–23:00 the
    Moon's test is false at both ends, so only the zero at 22:35:53 reveals it. The Moon's flag: combust in
    longitude (2.48°) until 22:24:47.856, then 68.39° in descension; combust again from 22:30:05.439 to 22:34:44.304,
    where d passes 12° (step 3); and from 22:46:57.983 in longitude again (2.67°), combust. These are the same under
    either horizon.
- Changed 2026-12-12 (IR-YO §11 R8, IR3 review 2): the window was cut at the changes of all six combust flags, under
  both measures, although `core@1` reads Jupiter's alone; the other five cost more than half of the kālāṃśa cuts
  and changed no outcome. It is now cut at the flags the catalog reads (Decision). No item's fields change.
- Changed 2026-12-12 (IR-YO §11 R8): under the kālāṃśa measure each combust flag took both values in every segment
  (conservative), so a flag that holds all day was marked (IR-YO §4.4 Known over-marks: Jupiter on E2E Ananya). The
  window is now cut where each kālāṃśa flag changes (the kālāṃśa bullet above).
- Changed 2026-12-09 (Wave 2A close, ruling W8; S2 §12 R14): an undetermined item was read as varying although its
  outcome is the same at every instant (Rucaka on Ananya: Mars in Leo, absent from every Lagna). `presentCount` stays
  `null` (§5.3).

## 5. Output assembly

### 5.1 Item order

Items appear in this order: (1) `mahapurusha.ruchaka`, `.bhadra`, `.hamsa`, `.malavya`, `.sasa`; (2) `gajakesari`;
(3) `sunapha`, `anapha`, `durudhara`; (4) `kemadruma`; (5) `vesi`, `vasi`, `ubhayachari`; (6) `adhi`; (7) `amala`;
(8) `sakata`; (9) `chandraMangala`; (10) `budhaditya`; (11) `raja` items; (12) `dhana` items; (13) `viparita.harsha`,
`.sarala`, `.vimala`; (14) `neechabhanga` items; (15) `parivartana` items. Pair items (11, 12, 15) are sorted by
(CANON index of A, CANON index of B); neecha-bhanga items by CANON index of P. Single-instance yogas always emit their
item, present or not; `raja` and `dhana` emit every candidate pair; `neechabhanga` emits one item per debilitated graha;
`parivartana` emits one item per exchange.

### 5.2 Instance keys

`key` = `id` for single-instance yogas; `raja:A-B`, `dhana:A-B`, `parivartana:A-B` (A before B in CANON),
`neechabhanga:P`. Keys are unique within a result.

### 5.3 presentCount

`presentCount` = the number of items with `present = true`, `applicable = true`, `minor = false` and no cancellation
with `applies = true` (NS §2.22: minor yogas are excluded from the count; a yoga whose listed cancellation applies is
shown but not counted). Each `raja`, `dhana`, `neechabhanga` and `parivartana` item counts once.

When `ChartInput.timeKnown === false`, `presentCount` is `null`, not 0. The items that read the Lagna are then
`undetermined` (§4), and a 0 or a partial count would read as "no yogas" or as the whole count for a chart whose working
moment has more (the Overview flags line, UX-012, shows the count). `null` means "not stated". The items are still listed with `present` evaluated at the working moment. Flags (§5.4) do
not affect the count.

### 5.4 Flags

`flags` lists `unverified:<component>` markers (NS R34: an output that uses an unverified component carries
`unverified:<component>` and renders with an "unverified component" marker; it is never hidden). In `core@1`:

| flag | on | when |
|---|---|---|
| `unverified:yogas.dhana.pairTable` | every `dhana` item | always (the candidate pairs themselves come from the unverified table, §3.13) |
| `unverified:yogas.neechabhanga.f` | a `neechabhanga` item | condition `f` passes (§3.15) |

Every other item has `flags = []`. A list holds each flag once, in the order of this table. The contract type
`YogaFlag` (§3.1) is the closed union of exactly the flags of this table; a new flag changes the contract.

## 6. Settings, defaults, D21/D37

Unit `yogas` (src/shared/settings/yogas.ts), unchanged by E10b:

| Key | Values | Default | Effect |
|---|---|---|---|
| `yogas.catalog` | `core@1` | `core@1` | the only catalog |
| `yogas.gajakesari` | `bphs-36.3`, `moon-kendra` | `bphs-36.3` (D7) | §3.4 |
| `yogas.kemadruma` | `bphs-37.11`, `bj-13.3` | `bphs-37.11` (D7) | §3.6 |
| `yogas.functional.basis` | — | — | E10a (functional.md) |

The Settings view (settingsMeta unit `yogas`) shows `yogas.catalog` (fixed, §3.2) and marks `yogas.gajakesari` and
`yogas.kemadruma` as disputed, each option with the source that holds it (§3.4 and §11 Q20, DISPUTED; §3.6 and
§11 Q21, Q6, DISPUTED).

Upstream settings that change yoga facts (read through the chart, never re-implemented): `strength.common.mercuryRule`,
`.mercuryTieRule`, `.nodesCountForMercury` (natures); `jaimini.dignity.relationshipMode`, `.exaltationScope` (dignity
label); `core.combustion.*` (Jupiter's combustion); the vargas D9 settings (condition e); `core.ayanamsa.*`,
`core.nodes.*` (positions). `jaimini.drishti.nodes` has no effect in `core@1` (§2).

No key is added, removed or re-defaulted: `DEFAULT_CHANGES = []`, `REMOVED = []` (D21/D37). The group was added at
epoch 1 (C1) before anything computed from it, so saved charts see no change of result from a settings upgrade.

## 7. Warnings

None new. Mercury's `nearest` tie-break note `NATURE_TIE_BREAK` belongs to the natures unit (E10a) and is not repeated
per yoga.

The two UNVERIFIED rules of the default catalog (§12) are marked on the items they affect by `flags` (§5.4), not by a
chart warning. `UNVERIFIED_RULE` is defined as "a non-default, UNVERIFIED setting is active, or a secondary-source-only
varga is charted" (`src/shared/types/warnings.ts`), and the modules emit it for a non-default setting
(`jaiminiSettingWarnings` in `src/engine/jaimini.ts`: "Default settings produce no warnings"; transits §9 settings
table; strength §B3.2 `alwaysBenefic`). These two rules are not settings. They belong to single items, and a chart-wide
note would not say which item. NS R34 (and NS §2.19 `flags`, e.g. `unverified:cheshta`) prescribes the per-output flag.

## 8. Cross-check dump `yogas-ext`

TypeScript `yogasExtDump(ctx)` and oracle `yogas.yogas_ext(case)` both emit:

```
{ "catalog": "core@1",
  "ruleVariants": { "gajakesari": <active>, "kemadruma": <active> },
  "presentCount": <int, or null when the birth time is unknown>,
  "items": [ { "key", "id", "catalog", "ruleVariant", "present", "applicable", "applicabilityReason" (null when absent),
               "minor", "participants", "conditions": [{"id","group","factKey","value","pass"}],
               "cancellations": [{"ruleId","applies","conditions":[…]}], "modifiers": [],
               "source": {"text","ref"}, "flags": [<string>, …] }, … ] }
```

Items in §5.1 order; condition and cancellation order as in §3. Every leaf is an integer, string, boolean, null or an
array of them: **exact comparison**, no `TOLERANCE` hook. Oracle `VARIANTS` for `yogas-ext`: `yogas.gajakesari`,
`yogas.kemadruma`, `strength.common.mercuryRule`, `strength.common.mercuryTieRule`,
`strength.common.nodesCountForMercury`, `jaimini.dignity.relationshipMode`, `jaimini.dignity.exaltationScope`.

Variant sweep file `oracle/variants/yogas.json` (§9.5).

## 9. Tests

### 9.1 Fixtures per yoga (built from placed longitudes)

For every id of §3.2 at least one positive and one negative fixture, taken from `E10b.json` (§10) where one exists and
otherwise constructed from the clause. In addition: the Kemadruma cancellations `kendraFromLagna` and `kendraFromMoon`
each applying alone, and `moonConjunct` applying (it cannot apply alone: a graha in the Moon's sign is in the 1st
kendra from the Moon, so `kendraFromMoon` applies with it); each neecha-bhanga
condition a.lagna, a.moon, b.lagna, b.moon, c.lagna, c.moon, d, e, f passing at least once; the self-reference nulls of
§3.15; one item of each parivartana class; Budhāditya across a sign boundary (negative); a node in the 10th defeating
Amala; the Sun alone in the 2nd from the Moon (Sunaphā absent, Kemadruma present). Rāja (§3.12): a kendra lord and
a trikona lord joined in each of the twelve houses, present, with `cancellations = []` and counted in `presentCount`;
a mutual aspect by special aspects (not the 7th); an association by exchange in a duḥsthāna; no association (absent).
The flags of §5.4: on every `dhana` item; on a `neechabhanga` item exactly when `f` passes (alone and
with another condition); on no other item. `presentCount` is `null` for an unknown birth time and an integer otherwise.

### 9.2 ORC-B1

Two charts identical except that the Sun is moved into Mercury's sign (Mercury otherwise alone): Mercury's nature flips
from benefic to malefic and `adhi` flips from absent (Mercury outside the 6th–8th from the Moon) to present (vector
E10b-T-AD3/AD4).

### 9.3 Invariants (all 300 incidence charts and both variant settings)

- INV-Y1: exactly one of `sunapha`, `anapha`, `durudhara`, `kemadruma`(`bj-13.3`) is present in every chart.
- INV-Y2: at most one of `vesi`, `vasi`, `ubhayachari` is present.
- INV-Y3: `kemadruma`(`bphs-37.11`) present ⇒ `kemadruma`(`bj-13.3`) present.
- INV-Y4: `participants = []` ⇔ `present = false` (every item has at least one participant when present).
- INV-Y5: Mahāpuruṣa dignity test ⇔ `sign(X) ∈ OWN[X] ∪ {EXALT[X]}` (§3.3).
- INV-Y6: the number of `raja` and `dhana` candidate items depends only on the Lagna sign.
- INV-Y7: at most three `parivartana` items; enumerating the 66 house pairs with §3.16 gives 30 / 8 / 28.
- INV-Y8: keys unique; order as §5.1; `modifiers = []`.
- INV-Y9: flags as §5.4 (every `dhana` item flagged; a `neechabhanga` item flagged iff `f` passes; no other flag);
  every `raja` and `dhana` item has `cancellations = []` (§3.12, §3.13).

### 9.4 Incidence guards (300 seeded charts)

Cases: `python -I oracle/gen_cases.py 300 <out> --seed 1010 --edge-fraction 0`, default settings. The guard counts the
charts in which at least one item of the id is present, computed from the **shipped** predicates, and must fall in the
band (fraction of 300). Bands are a-priori sign-probability estimates widened to ±4σ (σ = √(p(1−p)/300)) or more;
they catch a rule that is always or never true, not small errors (the dump cross-check catches those).

| id | expected p (reasoning) | band |
|---|---|---|
| each `mahapurusha.*` | (own+exalt signs)/12 × 1/3 ≈ 0.06–0.08 | [0.02, 0.16] |
| `gajakesari` `bphs-36.3` | kendra (≈ 0.55) × benefic contact × dignity | [0.05, 0.28] |
| `gajakesari` `moon-kendra` | 4/12 | [0.24, 0.43] |
| `sunapha`, `anapha` | ≈ (1 − 0.40 − p(durudhara)) / 2 ≈ 0.25 | [0.12, 0.36] each |
| `durudhara` | both sides occupied | [0.04, 0.20] |
| `kemadruma` `bj-13.3` | ≈ (10/12)^5 ≈ 0.40 | [0.28, 0.52] |
| `kemadruma` `bphs-37.11` | also needs the kendras from the Lagna empty | [0.003, 0.10] |
| `vesi`, `vasi`, `ubhayachari` | Me/Ve near the Sun | [0.15, 0.45] each |
| `adhi` | Ju and Ve (and a benefic Me) in 3 of 12 signs | [0.02, 0.15] |
| `amala` | two 10ths, occupied and only by benefics | [0.08, 0.30] |
| `sakata` | 3/12 | [0.16, 0.35] |
| `chandraMangala` | 1/12 | [0.03, 0.15] |
| `budhaditya` | ≈ 0.5 (NS: "about half") | [0.40, 0.62] |
| any `raja` | many candidate pairs per lagna | [0.72, 0.98] |
| any `dhana` | several candidate pairs per lagna | [0.58, 0.88] |
| each `viparita.*` | 3/12 | [0.14, 0.36] |
| any `neechabhanga` | P(some graha debilitated) × P(any of a–f) | [0.25, 0.55] |
| any `parivartana.*` | 21 graha pairs, small chance each | [0.25, 0.55] |

A scratch evaluator written from this text (Lahiri, mean node, the same 300 cases) gave: mahāpuruṣa 0.063–0.110,
Gajakesari 0.137 / 0.310, Sunaphā 0.243, Anaphā 0.223, Durudharā 0.110, Kemadruma 0.033 / 0.423, Veśi 0.287, Vāśi 0.290,
Ubhayacarī 0.310, Adhi 0.070, Amala 0.180, Śakaṭa 0.270, Chandra-Maṅgala 0.070, Budhāditya 0.507, Rāja 0.873,
Dhana 0.740, Viparīta 0.220 / 0.243 / 0.233, neecha-bhanga 0.390, parivartana 0.403 (any class); INV-Y1 and INV-Y2 held in all 300 charts. These are a sanity
reference only, not expected values.

### 9.5 Variant sweep

`oracle/variants/yogas.json`: `sections: ["yogas-ext"]`, patches `{yogas:{gajakesari:'moon-kendra'}}`,
`{yogas:{kemadruma:'bj-13.3'}}`, `{yogas:{gajakesari:'moon-kendra', kemadruma:'bj-13.3'}}`,
`{strength:{common:{mercuryRule:'anyMalefic'}}}`, `{strength:{common:{nodesCountForMercury:false}}}`,
`{jaimini:{dignity:{relationshipMode:'naisargika'}}}`, `{jaimini:{dignity:{exaltationScope:'wholeSign'}}}`. Acceptance:
0 diffs. (`exaltationScope` changes only the labels of the Moon in Taurus and Mercury in Virgo, jaimini-misc §2.4. No
`core@1` pass changes: the Moon's label is read only as `debilitated`, and Mercury's label in Virgo stays within
{`exalted`, `moolatrikona`, `own`}. The reported value of `dignity(Me)` in `mahapurusha.bhadra` does change, and the
sweep checks it.)

### 9.6 Raman hand-check (5 charts, PF external)

RAMAN-300 Charts 9, 12, 21, 67 and 119, positions from SWE with Raman's ayanamsa (§10). Each published claim must hold
under the rule and variant named in its vector; claims that `core@1` rejects by design are asserted as such (§10).

## 10. External vectors (`test/fixtures/external/E10b.json`)

Tiers: **text-clause** (input built so that the named clause decides; expected value read from the clause),
**published-example** (a third party's stated yoga for a stated chart; positions recomputed with SWE from the printed
birth data and checked against every placement the source states), **enumeration** (a count printed by the source).
`handWorked` entries are not external. Each vector records `agreement`: `agrees`; `variant` when the claim holds only
under a non-default `yogas.gajakesari` or `yogas.kemadruma` value (the vector runs the default and that variant and
asserts both); or `disagrees-by-design` when the source's yoga definition differs from the `core@1` rule (the vector then
asserts the `core@1` result and records the claim). Assertions are partial: only the item keys, fields and conditions
listed are checked, and an item key mapped to `null` asserts that no such item exists. Published vectors also record
`robustness`, the smallest uniform sidereal shift and Lagna-only shift that would change an assertion (informational).
Raman's charts use SWE `SIDM_RAMAN`; Santhanam's and PVR's use Lahiri; for "ghaṭikās after sunrise" both disc centre
without refraction and upper limb with refraction were computed, and every sign-level fact was identical. Tests feed the
recorded longitudes (`input.lagna`, `input.lon`), not the birth data, so a vector never depends on the ephemeris.

## 11. Source disagreements and decisions

Labels as defined at the top of this spec. Rows Q20–Q22 were added in fix round 4 (§17), Q23 in fix round 5 (§18) and
Q24 in the instrument port (§19); the numbers of the earlier rows are unchanged.

| Q | Question | Sources | Label | Decision and reason |
|---|---|---|---|---|
| Q1 | Rāja: must the kendra–trikona association be in a particular house, and which mutual aspects count? | House-free: BPHS 41.28 with Santhanam's notes (exchange, mutual aspect or conjunction, the stronger three; no house; mutual aspect not limited to the 7th); BPHS 39.37 with Santhanam's note (the 4th or 10th lord joining the 5th or 9th lord; no house); BPHS 39.33–34 (the 5th and 9th lords conjunct "in any house": two trinal lords, not a `core@1` candidate, but the same house-free joining); PVR §11.7.1 (conjunction, mutual graha drishti or exchange; no restriction); RAMAN-300 yogas 121–122, Charts 67, 68 (the 11th); NS §2.22 ★ and PF (association = conjunction, mutual full aspect, parivartana). Narrower on these two points: BPHS 34.11–12 with Santhanam's notes (the joining "in an angle or in a trine"; note (6) reads the full aspect as mutual opposition, "as full aspect is required"). The same verse is broader in its form (iii), a lord's placement without association (Q23). Placement-specific combinations that are not denials: BPHS 39.36 (the lords of 5, 10, 4 and 1 joined in the 9th), 39.38 (the 5th lord in the 1st, 4th or 10th with the 9th or Lagna lord), and 40.15 (the Lagna lord or ātmakāraka joined with the 5th lord in an angle or a trine makes a king's minister, a yoga of royal association). No verse of BPHS ch. 39 or ch. 41 vv. 17–34 denies the joining in any house. | **DISPUTED** | **Decision:** association in any house, by any full mutual graha drishti, with no cancellation and no setting (§3.12). **Reason:** BPHS 41.28 and 39.37, PVR, Raman and NS ★ agree, and BPHS's own Rāja yoga verses grant the joining without a house; 34.11–12 is read as naming the strongest forms of the relationship, not the only ones. **Other reading:** BPHS 34.11–12 as Santhanam reads it (the joining only in an angle or a trine; full aspect only as mutual opposition), not applied. Two `disagrees-by-design` vectors record what it would not grant: E10b-T-RJ-PL1, a joining in the 8th (the placement clause), and E10b-T-RJ-AS1, Mars and Saturn in mutual aspect by Mars's 4th-sign and Saturn's 10th-sign aspects, a square, with neither lord in an angle or a trine (the opposition-only reading of note (6)). E10b-T-RJ-3937 and E10b-T-RJ-4128 are the house-free clauses. Fix round 1 had shipped the 34.11–12 placement clause as the cancellation `raja.cancel.conjunctionPlacement`, on a survey that had not read BPHS ch. 39 or 41.28; it was withdrawn in fix round 2 (§15). BPHS's denials of particular pairs are Q22; the relationships beyond the three associations (34.11–12 form (iii), Santhanam's weaker relationships to 41.28) are Q23. |
| Q2 | Dhana pair table | no single verse; BPHS 41.16 principle (5th/9th lords and grahas joined to them); PVR §11.9 (same principle; 2nd and 11th houses important); RAMAN-300 Chart 66 | UNVERIFIED | PF table kept, UNVERIFIED as a classical verse: `source` names it as the catalog's table (`core@1 pair table`, `cf. BPHS 41.16`), and every item carries `unverified:yogas.dhana.pairTable` (§5.4). |
| Q3 | Harsha/Sarala/Vimala: lord in its own duḥsthāna, or in any of 6/8/12 | Any: PD 6.57 (the lord of a bhāva in the 6th, 8th or 12th) and RAMAN-300 yogas 105–107 (the lords of the 6th, 8th and 12th occupying the 6th, 8th and 12th; his remarks speak of duḥsthāna lords occupying duḥsthānas). Own only: PVR §11.6 (Harsha the 6th lord in the 6th, Sarala the 8th in the 8th, Vimala the 12th in the 12th) | **DISPUTED** | **Decision:** any of 6/8/12 (§3.14). **Reason:** PD is the oldest text read, and Raman's remarks read the three yogas as duḥsthāna lords in duḥsthānas. **Other reading:** PVR's own house only, not applied; under it E10b-T-VP1 (the 6th lord in the 12th, the 12th lord in the 6th) would have no Harsha and no Vimala. |
| Q4 | Gajakesari "drishti": full only, or partial grades too | BPHS 36.3 silent | [IMPL] | Full whole-sign aspect only (consistent with every other aspect test here). |
| Q5 | Gajakesari "inimical sign": natural or compound relation | BPHS 36.3 (the term, undefined); PVR §3.4.3 (friendly and inimical houses mean the compound relationship); RAMAN-300 Charts 2, 3 use labels that fit neither scheme consistently (the Moon in Sagittarius "friendly" in Chart 2, the Moon in Capricorn in an enemy's house in Chart 3) | **DISPUTED** | **Decision:** the D1 dignity label, so `jaimini.dignity.relationshipMode` decides (default compound, `panchadha`; §3.4). **Reason:** PVR states the rule, and the dignity label is the chart's one fact for a graha's sign (jaimini-misc §2.4). **Other reading:** Raman's labels, not applied (no single scheme reproduces them); the natural relation is the non-default value `naisargika` of that upstream setting. E10b-T-GK2 shows the compound label (a great enemy). |
| Q6 | Kemadruma: does the Sun count in the Lagna-kendra clause? | Yes: BPHS-Skt 37.11 (the Sun is excepted from the Moon's clause, the Moon from the kendra clause) and PVR §11.3.4 (no planet other than the Moon in the quadrants from the Lagna). No: Santhanam's English 37.11–13 excepts the Sun from both clauses | **DISPUTED** | **Decision:** the Sun counts in the Lagna clause (PF, D7; §3.6). **Reason:** the Sanskrit names its exception clause by clause, and PVR reads it so. **Other reading:** Santhanam's English, not applied; under it E10b-T-KD1 (the Sun alone in a kendra from the Lagna) would have Kemadruma present under `bphs-37.11`. |
| Q7 | Mahāpuruṣa also from the Moon | PD 6.4 ("even from the Moon"); RAMAN-300 Chart 22 (Śaśa from the Moon); BPHS 75.1 (Lagna) | **DISPUTED** | **Decision:** from the Lagna only (§3.3). **Reason:** BPHS 75.1–2, the verse `mahapurusha.*` cites, counts the kendras from the Lagna, and PF follows it. **Other reading:** PD 6.4 and Raman (also from the Moon), not applied; R22 is a `disagrees-by-design` vector. |
| Q8 | Sunaphā/Anaphā/Durudharā exclusive? | BJ 13.4 counts 31/31/180 (exclusive); BPHS 37.7–10 fits either; PyJHora non-exclusive (software, not an authority, §0) | [VERIFIED BJ 13.4] | Exclusive. No source read disagrees with BJ 13.4. |
| Q9 | Whole-sign or bhāva houses for Amala and the house tests | BPHS 36.5 names the 10th from the ascendant or the Moon and no house system; Santhanam's note to 36.5–6, offered "for what it is worth", reckons yogas named by bhāva positions from the bhāva chart; astro-core §5.2 reads BPHS (BPHS-G ch. 6) as counting the houses of every chart sign by sign | **DISPUTED** | **Decision:** whole sign everywhere (§1.1, astro-core §5.2). **Reason:** one house convention for the whole engine, from astro-core's reading of BPHS; the note cites no verse. **Other reading:** the bhāva chart of Santhanam's note, not applied. |
| Q10 | Adhi: all benefics, or any | BPHS 37.5 ("benefics" in the 6th, 7th and 8th from the Moon, no count); NS ★ (all, profile-resolved); RAMAN-300 yoga 7 remarks and Chart 11 (one benefic in strength suffices, the yoga graded by their number); PD 6.42 (also from the Lagna); Santhanam's note to BPHS 36.37 (Lagnādhi): the three benefics anywhere in the 6th–8th, no malefic in or aspecting them, the 4th from the Lagna or the Moon vacant, the benefics free of combustion and debilitation | **DISPUTED** | **Decision:** NS ★: every natural benefic other than the Moon in the 6th, 7th or 8th from the Moon (§3.8); no variant setting this pass. **Reason:** BPHS 37.5 names the benefics as a class, without a count, and NS fixes the rule. **Other reading:** Raman's one or two, PD 6.42's count from the Lagna and Santhanam's extra conditions, not applied; R11 is `disagrees-by-design`. NS's variants `adhi.each-house-occupied` and `adhi.any-two` are not settings (§3.8). |
| Q11 | Neecha-bhanga (b) vs (c) ("thaduchchanatha"), the Moon self-reference, Mercury's b | RAMAN-300 yoga 250 remark (disputed; Suryanarain Rao: the graha exalted there); PD 7.26 text (lord of exaltation sign) with its note; JP 7.13 (lord of exaltation sign) | **DISPUTED** (b or c); [IMPL] (the Moon self-reference, Mercury's b) | **Decision:** both readings, as separate conditions b and c; `.moon` conditions naming the Moon are null/false; Mercury's b literal (§3.15). **Reason:** the texts split (PD 7.26's text and JP 7.13: the lord of the exaltation sign; PD's note and Suryanarain Rao, as Raman reports him: the graha exalted there), Raman leaves the question open, and PF lists both as conditions; every source is silent on the self-reference cases. **Other reading:** none dropped: each reading is a condition of its own. |
| Q12 | Chandra-Maṅgala by mutual aspect | RAMAN-300 yoga 6: the definition (Mars conjoins the Moon) and Raman's own remark (mutual aspect also forms it); PVR §11.3.5 (the Moon and Mars together in one sign) | **DISPUTED** | **Decision:** conjunction only (§3.11). **Reason:** the definition Raman reports and PVR agree; the aspect is Raman's own view. **Other reading:** mutual aspect, not applied; E10b-T-CM1 (the Moon in Taurus, Mars in Scorpio) is absent. |
| Q13 | Budhāditya orb (Mercury not within 10° of the Sun) | RAMAN-300 yoga 24: the definition (Mercury with the Sun) and Raman's remark (no yoga with Mercury within 10° of the Sun); PVR §11.2.4 (the Sun and Mercury together in one sign) | **DISPUTED** | **Decision:** sign-based, no orb; `minor` (NS §2.22; §3.11). **Reason:** the definition and PVR agree, and no yoga rule reads a degree (§1.1, CAN-057). **Other reading:** Raman's 10° rule, not applied. |
| Q14 | Grading, strength of yoga-forming grahas, amśa conditions | RAMAN-300 throughout (graded judgements, strength and amśa remarks); BPHS 41.29–34 (the related lords' divisional dignities decide the extent of a Rāja yoga's effects); PVR §11.7.2 (afflictions, closeness and amśas set its magnitude) | SCOPE | Not adopted: `core@1` outputs conditions, not grades (no score, no modifiers; §3.1, NS §2.22). Until fix round 4 this row also listed BPHS 34.15, which denies a yoga rather than grading it (now Q22), and Santhanam's Adhi conditions (now Q10). |
| Q15 | Amala: "only benefics" or "a benefic" | BPHS 36.5 and Santhanam's note (only); PD 6.19, RAMAN-300 yoga 13 (a benefic; Raman's remarks do not rule out a malefic) | **DISPUTED** | **Decision:** only benefics (§3.9). **Reason:** BPHS's verse and Santhanam's note say exclusively, and NS agrees. **Other reading:** PD 6.19 and Raman, not applied; R16 is `disagrees-by-design`. |
| Q16 | Neecha-bhanga (f) exchange with the dispositor | AAPS (modern list); no classical verse found in BPHS, PD, JP (PD 7.26–29 read: kendra lords, mutual kendras, aspect by the dispositor; no exchange) | UNVERIFIED | Kept (PF/NS), UNVERIFIED: an item whose `f` passes carries `unverified:yogas.neechabhanga.f` (§5.4), and the item's source does not cite f. |
| Q17 | Kemadruma nodes | BPHS "grahaḥ" (silent); PF, NS | [IMPL] | Excluded in both variants (PF). |
| Q18 | Viparīta: PD 6.57's second clause (the duḥsthāna bhāva "associated with or aspected by malefics") | PD 6.57 (both clauses); RAMAN-300 yogas 105–107 (lords only); PF, NS (lordship) | **DISPUTED** | **Decision:** the lord clause only, and `source.ref` says `6.57 (first clause)` (§3.14). **Reason:** Raman, PF and NS define the three yogas by lordship; the second clause is a different rule (occupation or aspect of the bhāva by malefics), not the Viparīta of Raman, PF or NS, and adding it would be a catalog change. **Other reading:** PD 6.57's second clause, not applied; E10b-T-VP-PD2 (`disagrees-by-design`) records a chart it would decide. |
| Q19 | Neecha-bhanga: PD 7.27 (D and E in mutual kendras) | PD 7.27 (Sastri: "in Kendra positions mutually"); JP 7.13 and RAMAN-300 yogas 250, 252 list other conditions and not this one; NS §2.22 and PF E10 item 3 (a–f only) | **DISPUTED** | **Decision:** not implemented in `core@1`; `source.ref` is narrowed to `7.26, 7.28-29` (§3.15). **Reason:** the NS/PF list is exact and "additions need a spec PR" (plan-final §5 E10b). **Other reading:** PD 7.27, not applied; vector E10b-T-NB-727 (`disagrees-by-design`) records a chart that PD 7.27 alone makes a neecha-bhanga. Adding it as condition `g` (`houseFrom(E,D)` ∈ KENDRA; D ≠ E for every graha, so no self-reference) is requested from the orchestrator. |
| Q20 | Gajakesari: which rule is the default of `yogas.gajakesari`? | BPHS 36.3–4 (Jupiter in a kendra from the Lagna or the Moon, joined or aspected by a benefic, free of debilitation, combustion and an inimical sign); RAMAN-300 yoga 1 (Jupiter in a kendra from the Moon); PD 6.14 (Kesari: the Moon in a kendra from Jupiter, the same relation); PVR §11.6 (from the Moon only, with BPHS's benefic and dignity clauses); Santhanam's note to 36.3–4 (the Moon–Jupiter mutual angle is the yoga commonly known by this name; he also reports two forms in Jātaka Pārijāta and a waxing-Moon form in Kumāra Swāmīyam, which were not read) | **DISPUTED** | **Decision:** default `bphs-36.3`, with `moon-kendra` a named variant (D7; §3.4, §6). **Reason:** the project's BPHS-first canon (plan-fixes D7). **Other reading:** RAMAN-300 yoga 1 and PD 6.14, kept as the non-default value `moon-kendra`: R03, R18 and R67 are `variant` vectors, Raman's Gajakesari holding only there. PVR's form (from the Moon only, with the BPHS clauses) is neither value, not applied. |
| Q21 | Kemadruma: which rule is the default of `yogas.kemadruma`? | BPHS 37.11 (BPHS-Skt; PVR §11.3.4; Santhanam 37.11–13): the Moon's sign, the 2nd and 12th from it and the kendras from the Lagna empty; BJ 13.3 and RAMAN-300 yoga 5: the 2nd and 12th from the Moon empty, cancelled by a graha with the Moon or in a kendra from the Lagna or the Moon (BJ 13.3, PD 6.5, Raman's remarks) | **DISPUTED** | **Decision:** default `bphs-37.11`, with `bj-13.3` a named variant (D7; §3.6, §6); the three cancellations are listed under both. **Reason:** the project's BPHS-first canon (plan-fixes D7). **Other reading:** BJ 13.3 and RAMAN-300 yoga 5, kept as the non-default value `bj-13.3`; R09 is a `variant` vector (Raman's "present but cancelled"). Which grahas count in the Lagna clause of `bphs-37.11` is Q6. |
| Q22 | Rāja: does BPHS deny the yoga to some kendra–trikona lord pairs? | Denials: BPHS-S 34.15 (a lord of an angle or a trine that also owns an evil house does not cause a Rājayoga by mere relation, as per 34.11–12; Santhanam's note: the evil lordship prevails when the evil house is the lord's moolatrikona sign, and gives way when the angle or trine is); BPHS 34.20 (Aries Lagna: the mere conjunction of Saturn and Jupiter gives no auspicious effects, although they own a trine and an angle; Santhanam's note: because Saturn's 11th lordship, Aquarius, prevails), 34.25 (Gemini: the Jupiter–Saturn conjunction as for Aries; Santhanam's note: it does not yield a yoga) and 34.29 (Leo: the conjunction of Jupiter and Venus gives no auspicious results, though they are kendra and kona lords) [VERIFIED BPHS-S 34.15, 34.19–30; the Devanagari of 34.20, 34.25 and 34.29 as functional §2.4.3 records it]. No exception: BPHS 41.28 with notes and 39.37 (its four pairs include the 9th and 10th lords); PVR §11.7.1 (any quadrant lord with any trine lord; the 9th and 10th lords are Dharma-Karmadhipati) and §11.7.2 (afflictions and weak amśas reduce the magnitude only); NS §2.22 ★ and PF | **DISPUTED** | **Decision:** no exception: `present` is the association alone, and no `raja` item lists a cancellation (§3.12). **Reason:** PF E10 item 3 and NS ★ define `raja` as the association, and the verses it implements (41.28, 39.37) and PVR state no exception; the per-Lagna verdicts of BPHS 34.19–44 are the subject of the functional natures (E10a: functional §2.4.3 names no rājayoga-kāraka for Aries, Gemini or Leo, citing these verses). A cancellation for these denials would be a catalog change ("additions need a spec PR", plan-final §5 E10b); it is requested from the orchestrator. **Other reading:** BPHS 34.15, 34.20, 34.25 and 34.29, not applied. E10b-T-RJ-3420 (`disagrees-by-design`): Aries Lagna, Jupiter (lord of the 9th and 12th) and Saturn (lord of the 10th and 11th) joined in Sagittarius, the 9th, a placement 34.11–12 also grants; `raja:Ju-Sa` is present and counted. |
| Q23 | Rāja: which relationships between a kendra lord and a trikona lord form the yoga? | The three associations only: PVR §11.7.1 (conjunction, mutual graha drishti or parivartana); NS §2.22 ★ and PF E10 item 3 (association = conjunction, mutual full aspect, parivartana). Broader: BPHS-S 41.28 with Santhanam's notes (pp. 410–411: after an exchange, mutual aspects and conjunction, "the first three kinds of relationships are more powerful", come "4. Mutual angular placement existing between these two. 5. Mutual trinal placement between these two.", which "cannot be equally powerful but in a lesser degree"; and a sixth, by navāṃśa exchange, which he extends "though I have no specific classic sanction for this"); BPHS 34.11–12 [VERIFIED BPHS-S/BPHS-G] form (iii), "if a trinal lord is in angle or vice versa" (Santhanam's notes (4) and (5): a trinal lord in an angle, an angular lord in a trine, "whether he owns or not"), which names one lord's placement and no relation between the two lords | **DISPUTED** | **Decision:** the three associations only: `present` is `conjunct`, `mutualAspect` or `exchange`, and `source.ref` `41.28` covers those three relationships (§3.12, §12). **Reason:** PF E10 item 3 and NS ★ define `raja` by the association, and PVR §11.7.1 counts exactly these three; Santhanam ranks them above the others, gives relationships 4 and 5 only "in a lesser degree" (a grade, which `core@1` does not output, Q14) and the navāṃśa form without classical sanction; 34.11–12's form (iii) needs no relation between the two lords, so it has no pair item to attach to. Adding any of them would be a catalog change ("additions need a spec PR", plan-final §5 E10b). **Other reading:** Santhanam's relationships 4 and 5 and his navāṃśa extension to 41.28, and BPHS 34.11–12 form (iii), not applied. E10b-T-RJ-MA4 (`disagrees-by-design`): Aries Lagna, the Sun (lord of the 5th) in Leo and the Moon (lord of the 4th) in Scorpio, the 4th sign from the Sun, with no conjunction, mutual aspect or exchange; `raja:Su-Mo` is not present (relationship 4 would grant it; form (iii) does not apply, the Sun being in a trine and the Moon in the 8th). |
| Q24 | Parivartana: is the class read from the two exchanged bhāvas, or from every bhāva the two grahas lord? | PD 6.32. The verse (Sastri): an interchange of places by "two planets each owning a Bhava" is Parivartana, "66 such interchanges caused by the several pairs of Bhava-lords beginning from the Lagna and ending with the 12th"; 30 "are caused by the lords of the 6th, 8th and 12th" (Dainya), 8 "are caused by the lord of the 3rd" (Khala), and the remaining 28 are Mahā. The counts are the verse's own: its Sanskrit, in the page's OCR, reads `trimsadainyamudiritam` (thirty are declared Dainya) and `sesa mahakhyah smrtah` (the rest are called Mahā). Sastri's explanation lists the 66 pair by pair, by the bhāva each lord occupies: the Lagna lord with the lords of 2, 4, 5, 7, 9, 10 and 11, and so on to the 10th lord with the 11th (the 28 Mahā); "The lord of the 12th occupying any one of the other 11 houses", the 6th lord any one of the remaining ten and the 8th lord any one of the remaining nine (the 30 Dainya); the 3rd lord any one of the remaining eight (the 8 Khala), so that no pair is counted twice. Each of the 66 is a pair of bhāvas, and its class is the pair's. The reading the count rules out (raised by the instrument port's reviews; no source read states it): a graha lords each of its signs, so read word by word the verse could make an exchange Dainya when either graha also lords the 6th, 8th or 12th, and otherwise Khala when either also lords the 3rd. Under it E10b-T-PV1 (Aries Lagna: Mercury, lord of the 3rd and the 6th, in Aquarius, the 11th; Saturn, lord of the 10th and the 11th, in Gemini, the 3rd), Khala here, and E10b-T-RJ1 (Aries Lagna: Jupiter, lord of the 9th and the 12th, in Capricorn, the 10th; Saturn, lord of the 10th and the 11th, in Sagittarius, the 9th), Mahā here, would be Dainya, as would the exchange of the app's sample chart (New Delhi 2000-01-01 17:30 IST, display §13.3 Chart A; Gemini Lagna: Saturn in Aries, the 11th, and Mars in Aquarius, the 9th), Mahā here; and the Sun–Venus exchange from a Leo Lagna (the Sun, lord of the 1st, in Taurus, the 10th; Venus, lord of the 3rd and the 10th, in Leo, the 1st), Mahā here, would be Khala. No other vector of E10b.json asserts a class that reading changes. | [VERIFIED PD 6.32] | The class of the two exchanged bhāvas, `hA` and `hB` (§3.16); a graha's other lordship does not count. PD 6.32's counts decide, as BJ 13.4's decide Q8: of the 66 pairs of bhāvas, 30 hold the 6th, 8th or 12th (66 − C(9,2) = 66 − 36), 8 hold the 3rd and none of those (the 3rd with each of 1, 2, 4, 5, 7, 9, 10 and 11), and the other 28 (C(8,2)) are Mahā. An exchange of two grahas is exactly one of Sastri's pairs (the two bhāvas whose signs they occupy, each graha the lord of the other's), and the verse's 30 + 8 + 28 class the 66 pairs with no Lagna named (E10b-E-PD6.32 counts them), which the class of the pair does and a class read by every lordship cannot: by every lordship a pair's class can change with the Lagna, the 9th and 11th lords exchanged being Dainya from a Gemini Lagna (Saturn also lords the 8th, Mars the 6th) and Mahā from a Leo Lagna (Mars also lords the 4th, Mercury the 2nd). Counted from one Lagna, of the 61 exchanges possible there (the 66 pairs less the 5 whose two signs have one lord), 27 or 28 are Dainya by the two bhāvas (the verse's 30 less those of the 5 that hold the 6th, 8th or 12th) and 43 or 48 by every lordship, more than the verse's 30 Dainya among all 66. No source read disagrees with PD 6.32's count. |

## 12. UNVERIFIED and residual risk

- Neecha-bhanga (f) has no classical source (Q16). The Dhana pair table is not a classical verse (Q2). Both are in the
  default catalog, so their outputs carry the §5.4 flags (NS R34) until a source is found or they leave the catalog.
- Known narrowings of cited verses, recorded so that no citation claims more than the rule: PD 6.57 clause 2 (Q18) and
  PD 7.27 (Q19) are not implemented; BPHS 34.11–12 form (iii), a trinal lord in an angle or an angular lord in a trine
  without association, is not a `raja` rule (Q23), and the verse's narrower reading (the joining only in an angle or a
  trine, full aspect only as mutual opposition) is not applied (§3.12, Q1); nor are BPHS's denials of particular
  kendra–trikona lord pairs (34.15, a lord that also owns an evil house; 34.20, 34.25, 34.29, named conjunctions for
  Aries, Gemini and Leo; §3.12, Q22); the two weaker relationships of
  Santhanam's notes to BPHS 41.28 (mutual angular or mutual trinal placement without association) and his navāṃśa
  extension are not `raja` rules (§3.12, Q23), so `source.ref` `41.28` covers the three stronger relationships only.
  Other Rāja yogas of BPHS ch. 39 are not in `core@1` (the catalog is exactly PF E10 item 3): among them 39.33–34,
  the 5th and 9th lords in association (two trinal lords, so no `raja` candidate; vector E10b-T-RJ2).
- Raman's chart diagrams are lost in the OCR; positions are recomputed. Raman's ayanamsa is SWE `SIDM_RAMAN`, which may
  differ from Raman's own tables by a few arcminutes. Ayanamsa-sensitive vectors say so in `assumptions`: R122 (Mars in
  Cancer 23°14′; the Capricorn navāṃśa ends at 23°20′, margin 9′), R06 (Saturn Capricorn 1°12′) and R68 (Mars Virgo
  1°21′); under Lahiri the last two claims would fail, under SWE Raman they reproduce Raman's text.
- Akbar's date (PVR) is used as printed, 4 Dec 1542, which PVR himself notes is 24 Nov 1542 in the old (Julian)
  calendar, so it is a Gregorian date; every placement PVR states is reproduced.

## 13. Changes made during the implementation (E10b step 2)

1. §2: `houseFrom(X,R)` is `null` when X = R as well as for `none` (the §3.15 self-reference rule stated once, where the
   fact is defined; no value changes). `grahasIn` and `grahasInKendra` never count R itself (no `core@1` value changes;
   the note under the table says why).
2. §2: added the fact key `rasiAspect(A,B)` for the DSL's `rasiAspects` node, which §3.0 listed without a fact; the §3.0
   row now names it and its arguments. No `core@1` rule reads it.
3. §2: Ra and Ke natures are read from `ChartResult.natures`, which covers all nine grahas (functional §1.2,
   `node-malefic`); the earlier text said it covered only the seven. The value (`malefic`) is unchanged.
4. §9.1: "each Kemadruma cancellation applying alone" cannot hold for `moonConjunct` (a graha in the Moon's sign is in
   the 1st kendra from the Moon, so `kendraFromMoon` applies with it); the requirement now says so.
5. §6: the Settings view entries (disputed marking of the two variant keys).

Reconciliation (E10b step 3): the TypeScript and oracle `yogas-ext` dumps had 0 differences (500 cases, and the §9.5
sweep). One gap was closed: §6 names `jaimini.dignity.exaltationScope` as an upstream setting of the dignity label, but
§8 did not list it as an oracle variant, so a patch setting it would have nulled the oracle section instead of being
compared. It is now an oracle variant and the seventh §9.5 patch. No rule or value changed.

## 14. Changes made in E10b fix round 1 (review of the shipped catalog)

1. §3.12, §11 Q1: the verse's four forms are summarised, including its placement clause for the joining ("in an angle
   or in a trine") and form (iii), which is not a `raja` rule. PVR §11.7.1 is cited for the any-sign association. New
   listed cancellation `raja.cancel.conjunctionPlacement`: it applies to a conjunction outside KENDRA ∪ TRIKONA (the
   11th included), reports the house, never changes `present`, and removes the item from `presentCount`. Q1 is marked
   DISPUTED. External vectors: E10b-T-RJ-PL1 … PL3 (BPHS 34.11–12 text clause); R67 and R68 now also assert it.
   **Withdrawn in fix round 2** (§15 item 1).
2. §3.2, §3.13, §11 Q2: Dhana's `source` is `core@1 pair table` / `cf. BPHS 41.16` (the verse does not state the pair
   table), and every `dhana` item carries `unverified:yogas.dhana.pairTable`.
3. §3.2, §3.15, §11 Q16, Q19: neecha-bhanga's `source.ref` is `7.26, 7.28-29` (PD 7.27 is not implemented; vector
   E10b-T-NB-727 records it); an item whose condition `f` passes carries `unverified:yogas.neechabhanga.f`.
4. §3.2, §3.14, §11 Q18: Viparīta cites `6.57 (first clause)`; the second clause of PD 6.57 (malefic association or
   aspect of the bhāva) is summarised and recorded as not adopted (vector E10b-T-VP-PD2 records a chart it would decide).
5. §3.1, §5.4, §8: new item field `flags: string[]` (`unverified:<component>`, NS R34). §7 says why there is no chart
   warning for these rules. (§3.1 now types it `YogaFlag[]`, §16 item 1.)
6. §3.1, §4, §5.3, §8: `presentCount` is `null` when the birth time is unknown (was 0). Vector E10b-T-UT1 asserts it.
7. §4 [IMPL]: names the remaining blocker for the Moon-only applicability upgrade (seam order in `chart.ts`, E15/INT).
   (Resolved 2026-12-09: the seam reads the chart's indeterminate keys, §4 "Changed" note.)
8. §9.1, §9.3: fixtures and invariant INV-Y9 for the cancellation and the flags. (The Rāja part was replaced in fix
   round 2, §15 item 2.)

## 15. Changes made in E10b fix round 2 (review of the Rāja placement cancellation)

1. §0, §3.2, §3.12, §11 Q1, §12: BPHS-S ch. 39 vv. 1–48, ch. 40 v. 15 and ch. 41 vv. 17–34 with notes, and BPHS-G
   39.33–37 and 41.28, were read. BPHS 41.28 (an angular lord related to a trinal lord; Santhanam's notes: exchange,
   mutual aspect, conjunction, with no house) and 39.37 (the 4th or 10th lord joining the 5th or 9th lord, with no
   house) grant the association in any house. The round-1 statements that no source read names the 2nd, 3rd, 6th, 8th or 12th, and that
   Raman's charts are the only support read for the 11th, were wrong. The cancellation
   `raja.cancel.conjunctionPlacement` is withdrawn: every `raja` item has `cancellations = []`, and a present item
   counts in `presentCount`. `raja`'s `source.ref` is `41.28` (was `34.11-12`, a verse narrower than the rule). BPHS
   34.11–12 (the joining only in an angle or a trine; full aspect as mutual opposition) is the recorded narrower
   reading. No `present` value changes; `cancellations` and `presentCount` change for a chart with a kendra–trikona
   lord conjunction outside the kendras and trikonas.
2. §9.1, §9.3 (INV-Y9): the fixtures and the invariant require `cancellations = []` on every `raja` item and the
   present item counted.
3. §10 (E10b.json): E10b-T-RJ-PL1 is `disagrees-by-design` against the BPHS 34.11–12 placement clause; PL1, PL2, PL3,
   R20, R67, R68, PVR-RG and PVR-AK assert `cancellations: []` and `counted: true` on their `raja` items. New
   text-clause vectors: E10b-T-RJ-3937 (BPHS 39.37: the 4th and 9th lords joined in the 8th, the 10th and 5th lords
   in the 3rd, the two unjoined pairs absent) and E10b-T-RJ-4128 (BPHS 41.28: the 1st and 5th lords joined in the 2nd;
   the 4th/9th lord and the 7th lord in mutual aspect by the 4th and 10th sign aspects of Mars and Saturn). Fixture
   schema: `cancellations` may be a list (exactly the rule ids listed), and `counted` checks §5.3 for the item.
   RJ1, RJ2 and RJ3 also cite BPHS 41.28; RJ2 notes BPHS 39.33–34 (5th and 9th lords), which is not in `core@1` (§12).

## 16. Changes made in E10b fix round 3 (verification of fix round 2)

1. §3.1, §5.4: the contract block types the item field as `flags: YogaFlag[]` and defines
   `YogaFlag = 'unverified:yogas.dhana.pairTable' | 'unverified:yogas.neechabhanga.f'`, the closed union of the §5.4
   table, as `src/shared/types/yogas.ts` ships it. The block had said `string[]` since fix round 1 (§14 item 5).
   No value changes.
2. Labels, §3.12, §11 Q1: Q1 is marked **DISPUTED** (BPHS 34.11–12 with Santhanam's notes is narrower than 41.28 and
   39.37; the label list now defines DISPUTED), and the opposition-only reading of Santhanam's note (6) to 34.11–12
   has its own `disagrees-by-design` vector. New text-clause vector E10b-T-RJ-AS1: Taurus Lagna; Mars (7th and 12th
   lord) in Aries, the 12th, and Saturn (9th and 10th lord) in Cancer, the 3rd, aspect each other by Mars's 4th-sign
   and Saturn's 10th-sign aspects, a square. Neither lord stands in an angle or a trine and they are not exchanged, so
   no form of 34.11–12 as Santhanam reads it grants the pair; `raja:Ma-Sa` is present by `mutualAspect` alone, cites
   41.28 and is counted. Until this round the only `disagrees-by-design` vector against 34.11–12 was E10b-T-RJ-PL1,
   whose mutual aspect (Mars and Venus) is by the 7th, which the narrow reading also accepts. No rule or value
   changes.

## 17. Changes made in E10b fix round 4 (labels of §11)

1. Labels, §11: the DISPUTED definition now says what a disagreement is (two sources with different rules for the same
   case, a verse and its translator's note, or an author's definition and his own remark) and what §11 records (the
   decision, its reason, the other reading and what became of it). A new label, SCOPE, marks a row that decides no rule
   (Q14). §11 gains a Label column and every row carries a label: DISPUTED Q1, Q3, Q5–Q7, Q9–Q13, Q15, Q18–Q22 (Q11 also
   [IMPL], for its self-reference part); [IMPL] Q4, Q17; UNVERIFIED Q2, Q16; [VERIFIED BJ 13.4] Q8; SCOPE Q14. Until
   this round only Q1 carried the label, although §6 already marked the two variant settings as disputed and Q3, Q5–Q7,
   Q10, Q15, Q18 and Q19 recorded disagreeing sources. Every DISPUTED row's decision is now written as Decision, Reason
   and Other reading.
2. New rows Q20 (the Gajakesari rule: BPHS 36.3–4 against RAMAN-300 yoga 1 and PD 6.14, with PVR §11.6's Moon-only form)
   and Q21 (the Kemadruma rule: BPHS 37.11 against BJ 13.3 and RAMAN-300 yoga 5): the disputes behind the two D7
   settings, which had no row. §6 now points to them; Q6 stays the narrower question of the Sun in the Lagna clause.
3. Q14 had listed BPHS 34.15 as a grading qualification. Read again in BPHS-S, 34.15 denies a Rājayoga by mere relation
   to a kendra or trikona lord that also owns an evil house, and BPHS 34.20, 34.25 and 34.29 deny it to named
   conjunctions for Aries, Gemini and Leo (Jupiter–Saturn, Jupiter–Saturn, Jupiter–Venus). New row Q22 (DISPUTED)
   records them against BPHS 41.28, 39.37 and PVR §11.7.1–11.7.2, and §3.12 and §12 say so. `core@1` keeps the
   association alone (PF, NS), so no value changes; a cancellation for these denials is requested from the orchestrator.
   New text-clause vector E10b-T-RJ-3420 (`disagrees-by-design`): Aries Lagna, Jupiter and Saturn joined in Sagittarius,
   the 9th; `raja:Ju-Sa` is present, cites 41.28, lists no cancellation and is counted. Santhanam's extra Adhi
   conditions (his note to 36.37) moved from Q14 to Q10.
4. Pointers: wherever §0–§10 point to a DISPUTED row, the pointer reads `§11 Qn, DISPUTED` (§1.1, §3.2, §3.3, §3.4,
   §3.6, §3.8, §3.9, §3.11, §3.12, §3.14, §3.15, §6); §3.6 also marks the node exclusion [IMPL] (Q17). §0 lists the
   BPHS-S verses read this round (ch. 34 vv. 19–30 and 41–42, ch. 36 v. 37) and PVR §11.6 and §11.7.2.
5. E10b.json: VP1, GK2 and CM1 had basis `text+IMPL:Q3`, `text+IMPL:Q5` and `text+IMPL:Q12`; those rows were never
   [IMPL] (their sources disagree rather than fall silent), so the basis is `text`, and the policy says that a clause
   that is one side of a DISPUTED row keeps basis `text`. The BPHS-S source entry lists the verses read, and the
   `notUsed` entry no longer calls 34.15 a grade.

No rule and no computed value changes.

## 18. Changes made in E10b fix round 5 (Rāja relationships; one fixture tag)

1. New row Q23 (DISPUTED): which relationships form the Rāja yoga. The three associations of `core@1` (PVR §11.7.1,
   NS ★, PF) stand against the broader readings that §3.12 and §12 had recorded only as "not `raja` rules (§12)":
   Santhanam's relationships 4 and 5 to BPHS 41.28 (mutual angular and mutual trinal placement, "in a lesser
   degree"), his navāṃśa extension, and BPHS 34.11–12 form (iii) (a trinal lord in an angle or an angular lord in a
   trine). The row gives Decision, Reason and Other reading (not applied); §3.12 points to it as
   `(§11 Q23, DISPUTED)` and §12 cites it. Q1's Sources no longer call 34.11–12 simply narrower: it is narrower on the
   joining's placement and the aspect, and broader in form (iii).
2. New text-clause vector E10b-T-RJ-MA4 (`disagrees-by-design`): Aries Lagna, the Sun (5th lord) in Leo and the Moon
   (4th lord) in Scorpio, mutual angular placement without association. Expected, from §3.12's association rule, §3.0
   (no participants when not present) and §2's aspects (the Sun and the Moon aspect only the 7th sign): `raja:Su-Mo` not
   present, participants `[]`, lordships [5] and [4], no association condition passing, no cancellation, not counted,
   citing BPHS 41.28. Santhanam's relationship 4 would grant it; form (iii) does not apply (the Sun is in a trine, the
   Moon in the 8th).
3. E10b.json: E10b-T-KD2's basis was `text+IMPL:kendra includes house 1`, the only `IMPL` tag not of the
   `text+IMPL:Qn` form, against `policy[4]` and the [IMPL] label (which needs a §11 row). A graha in the Moon's sign
   is in the 1st kendra from the Moon by §1.1's definition (`KENDRA = {1,4,7,10}`, `houseFrom` = 1 for the same
   sign), not by an implementation choice, so the basis is `text`. `decisions.test.ts` now fails on any `IMPL` basis
   that is not `text+IMPL:Qn`.

No rule and no computed value changes.

## 19. Changes made in the instrument port (IR-YO, Port-C; the parivartana class)

1. New row Q24 (DISPUTED): the parivartana class. Since E10b the engine has classed an exchange by its two bhāvas
   (§3.16 `hA`, `hB`), and §3.16 paraphrased PD 6.32 as "an exchange involving the 6th, 8th or 12th lord", which does
   not say what happens when a graha lords a second bhāva. The instrument port's reviews (S13 Yoga Figures, S17
   Bhāveśa Web) found the case on the app's sample chart (New Delhi 2000-01-01 17:30 IST, display §13.3 Chart A): Mars,
   lord of the 6th and 11th, and Saturn, lord of the 8th and 9th, exchange in the 9th and the 11th, Mahā by the two
   bhāvas and Dainya by the verse read word by word. PD 6.32 and Sastri's list of its 66 pairs were read again (§0);
   the row gives the Decision (the two bhāvas, as before), the Reason (the 66 are pairs of bhāvas and 30 + 8 + 28
   partition them) and the Other reading (not applied; E10b-T-PV1 is Khala here and would be Dainya under it). §3.16
   now states the 66 as Sastri counts them and points to the row as `(§11 Q24, DISPUTED)`; §0 records where 6.32 was
   read again.
2. Spelling (SCOPE C75): the prose writes `duḥsthāna`; the identifiers `DUSTHANA` and `dusthana` are unchanged.
3. Review 1 of Q24: the row's Sources record that the counts are the verse's own (its Sanskrit names the thirty Dainya
   and calls the rest Mahā); its Reason added a count from one Lagna (corrected in item 4); its Other reading names
   E10b-T-RJ1 beside E10b-T-PV1 (the two vectors whose asserted class that reading changes) and calls New Delhi 2000
   the app's sample chart, as `model/sample.ts` does. E10b-T-PV1's and E10b-T-PV2's sources state the class by the
   pair of exchanged bhāvas, no longer by "the 6th, 8th or 12th lord". The review held that the row's own Sources
   describe no disagreement between sources (the label definitions above §0), so that its label would be [VERIFIED PD
   6.32], as BJ 13.4's counts decide Q8; S13 and S17 had asked for DISPUTED, and the label waits on the lead's ruling.
4. Review 2 of Q24. (a) The verse read word by word has two clauses, as its words name the lord of the 3rd for Khala
   just as they name the lords of the 6th, 8th and 12th for Dainya: an exchange is Dainya when either graha also lords
   the 6th, 8th or 12th, and otherwise Khala when either also lords the 3rd. The row's Sources and Other reading had
   given the first clause only; they now give both, and the Other reading adds an exchange that the second clause
   changes (the Sun–Venus exchange from a Leo Lagna, Mahā here, Khala under it; 19 of the 732 exchanges possible from
   the twelve Lagnas change from Mahā to Khala so). The vectors whose class that reading changes are the same two.
   (b) Item 3's count compared unlike totals: the verse's 30 + 8 + 28 count all 66 pairs, while the 61 exchanges
   possible from one Lagna are not 30 + 8 + 28 by the two bhāvas either (27 or 28 Dainya), so "the counts would hold
   for no Lagna" did not tell the two readings apart. The Reason now rests on what does: the verse classes the 66
   pairs with no Lagna named, which only the class of the pair can do, and it gives both counts from one Lagna (27 or
   28 Dainya by the two bhāvas, 43 or 48 by every lordship, more than the verse's 30 among all 66).
5. The lead's ruling on Q24's label (SCOPE C91): `[VERIFIED PD 6.32]`, as BJ 13.4's counts decide Q8. The verse's
   counts fit only the pair reading: of the 66 pairs of bhāvas, 30 hold the 6th, 8th or 12th (66 − C(9,2)), 8 hold
   the 3rd and none of those, and the other 28 are Mahā. No source read states the lordship reading, so no two
   sources disagree (the label definitions above §0). The row's decision is now one part, with no Decision, Reason or
   Other reading; the lordship reading, with the vectors and the sample-chart exchange it would change, moves into the
   Sources as the reading the count rules out. The pointers in §0 and §3.16 read `(§11 Q24)`, and items 1, 3 and 4
   above are history. `decisions.test.ts` expects the label its sources call for, with no exception. The app stops marking
   the class as disputed or as a convention: this wave the Yoga Figures (S13) drop the `disputed` tag and reading of
   `parivartana.*`, and the Bhāveśa Web (S17) drops `(by bhāvas)` and `(convention)`; S2.md follows at the 2B fold.

No rule and no computed value changes.
