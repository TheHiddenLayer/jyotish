# Natural and functional natures — implementation spec (E10a)

Status: authoritative for `src/engine/natures.ts`, `src/engine/functional.ts`, `src/engine/dumpExt/functional.ts` and
the oracle `oracle/py/functional.py` (plan-final §5 E10a; plan-fixes E10 items 1–2; decisions D8 and D13).
Scope: (1) the natural benefic/malefic nature of the nine grahas, stored in `ChartResult.natures`; (2) the functional
nature of the seven planets for the D1 Lagna, stored in `ChartResult.functional`, with its flags and derivation trace;
(3) the cross-check section `functional-ext`.
Not in scope: yogas (yogas.md, E10b); natures by placement or aspect; dasha results; functional natures in a varga
Lagna; maraka by occupation of the 2nd/7th; nodes as yogakarakas (BPHS 34.17).

Labels: **[V]** = checked in this research against the source named in the same row. **UNVERIFIED** = not checked
against a primary text. **DISPUTED** = sources disagree; the choice and the reason are in §5. External test vectors
are in `test/fixtures/external/E10a.json` (ids `E10a-…`).

Sources (accessed 2026-12-07):

| Key | Source | Used for |
|---|---|---|
| BPHS-S1 | R. Santhanam (tr.), *Brihat Parasara Hora Sastra* vol. 1 (Ranjan), archive.org `BPHSEnglish`, file "BPHS - 1 RSanthanam_djvu.txt" (OCR of a scan) — https://archive.org/details/BPHSEnglish. Ch. 3 v. 11 p. 27; ch. 34 pp. 340–357 (vv. 2–7 p. 341 with notes pp. 341–343; vv. 8–10 p. 344; vv. 11–17 pp. 345–347; vv. 19–22 pp. 347–348; 23–24 pp. 348–349; 25–26 pp. 349–350; 27–28 pp. 350–351; 29–30 pp. 351–352; 31–32 p. 352; 33–34 pp. 352–353; 35–36 p. 353; 37–38 p. 354; 39–40 pp. 354–355; 41–42 pp. 355–356; 43–44 p. 356; 45–46 pp. 356–357); ch. 44 vv. 2–5. **Every verse of ch. 34 was read (VER-F1).** | normative table, rules, translator notes |
| BPHS-SKT | Sanskrit text of BPHS ch. 34, one śloka per number 1–46, enjoylearningsanskrit.com — https://enjoylearningsanskrit.com/scriptures/parashara/chapter-34 (edition not named). Only the Devanagari is used; the site's English glosses are not relied on. | verse numbering; checking each nature word |
| BPHS-G | archive.org e-text `ParasharaHoraSastra` (translator not named; attribution to G. C. Sharma UNVERIFIED, as in strength.md) — https://archive.org/stream/ParasharaHoraSastra/BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt, ch. 34 | second English rendering |
| LP-JHA | *Laghu Parāśarī* with Sitaram Jha's Sanskrit/Hindi commentary, archive.org `laghu-parashari` — https://archive.org/details/laghu-parashari, vv. 6–8 and commentary | trikoṇa/kendra/2nd-12th rules |
| PVR | P. V. R. Narasimha Rao, *Vedic Astrology: An Integrated Approach* (Sagar, 2001), §13.2 "Functional Nature", Table 30, §13.3 "Baadhakas", Table 31. archive.org `vedic-astrology-integrated-approach-1` (reflowed e-book: no printed page numbers; Table 30 on scan leaves 237–238, Table 31 on leaf 239) | rules; contrast table; bādhaka table |
| PYJ | PyJHora 5.0.6 (PyPI wheel `pyjhora-5.0.6-py3-none-any.whl`, sha256 `71fa585a3be36ba1f43574e30c2816aa9d6ec073b205885f6c2855071482f1a3`, AGPL), `jhora/horoscope/chart/charts.py` `functional_benefics_and_malefics_from_planet_positions`: dict literals `pvr` (Table 30) and `bvr` ("Raman's Lagna table", book not named). Read as data, never executed. It is **not** JHora. | contrast only |
| RAMAN | B. V. Raman, *Graha and Bhava Balas*, 13th ed. (UBS), archive.org `1050-jyotish-books-with-siderial-zodiac`; Standard Horoscope Ex. 1, Ex. 18 p. 39, Ex. 55 note p. 88, Ex. 59 p. 98, §117–118 p. 86 (as in strength.md) | ORC-B1 vector |
| AIFAS-SB | A. K. Jain and B. R. Tamar, *A Text Book on Shadbala*, 2nd ed. 2008 (AIFAS), archive.org `AIFASBooks`, pp. 2, 18–19, 38 (as in strength.md) | Mercury vector; Moon dispute |
| VPJ | V. P. Jain, *Shadbala and Bhavabala* — **not accessed**; chart and Paksha values as transcribed in PYJ `tests/pvr_tests.py::shadbala_VPJainBook_tests` (corroborating only) | Mercury tie vector |
| DRIK | Drik Panchang planetary positions, sidereal Lahiri, 07/12/2025 12:00:00 IST — https://www.drikpanchang.com/planet/position/planetary-positions-sidereal.html?date=07/12/2025&time=12:00:00; day panchang, same date — https://www.drikpanchang.com/panchang/day-panchang.html?geoname-id=1261481&date=07/12/2025 | polar vector |
| TAD | timeanddate.com, Tromsø, December 2025 — https://www.timeanddate.com/sun/norway/tromso?month=12&year=2025 ("Down, doesn't rise" every day) | polar vector |

---

## 0. Conventions

| Item | Rule |
|---|---|
| Longitudes | The chart's sidereal geocentric longitudes λ in degrees (astro-core), Rahu/Ketu from the chart's node model. `norm360` is astro-core §1.4 `norm`: `r = x mod 360` (fmod, sign of x), `r += 360` if r < 0, then `r −= 360` if r ≥ 360, so the result always lies in [0, 360): a value that rounds to 360 in IEEE double is 0 (x = −2^−46: x + 360 rounds to 360, so norm360(x) = 0). The bare form `x − 360·floor(x/360)` returns 360.0 there and does not conform. No value is rounded; every output of this spec is discrete. |
| Sign | `sign(λ) = floor(norm360(λ)/30)`, 0 = Aries. Half-open: 30.000000° is Taurus. |
| Lagna sign | `L = sign(λAsc)` of the D1 ascendant. The ascendant is always numeric (polar charts included), so `functional` always exists. |
| House number | For a sign s: `h(s) = ((s − L) mod 12) + 1` (mathematical mod, result 1..12; the Lagna sign is house 1). |
| Lords | One lord per sign (CAN-006): Ar Ma, Ta Ve, Ge Me, Cn Mo, Le Su, Vi Me, Li Ve, Sc Ma, Sg Ju, Cp Sa, Aq Sa, Pi Ju. Rahu and Ketu own no sign here. |
| Graha order | `PLANET_IDS` = Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke (`src/shared/types/core.ts`). Every list in this spec follows it. |
| Sign abbreviations | Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi = signs 0..11. Movable = 0, 3, 6, 9; fixed = 1, 4, 7, 10; dual = 2, 5, 8, 11 (`L mod 3` = 0, 1, 2). |
| House sets | trikoṇa (kona) = {1, 5, 9}; kendra = {4, 7, 10} (house 1 is in the trikoṇa set only; R2 and the yogakāraka flag use {5, 9}, see §2.3 and §2.6); triṣaḍāya = {3, 6, 11}; randhra = {8}; sāhacarya = {2, 12} (BPHS 34.5 "sāhacaryāt"; the token stays `sahacarya`). |

---

## 1. Natural natures (`ChartResult.natures`)

### 1.1 When

`chartNatures` runs for **every** chart that is computed: polar charts, unknown-time charts, and charts in which other
sections are null (e.g. Shadbala with no sunrise). It needs only the nine D1 longitudes. It runs after the base
sections (`applySeams` in `computeChartAt`), so a section that throws aborts the whole chart and no natures exist for
it. Result: `NaturesResult.byPlanet` with all nine `PLANET_IDS` keys. Nothing here depends on the Lagna.

### 1.2 Rules

This is the rule of strength §B0.3, restated with record ids. strength.md B0.3 and this section must stay identical;
the engine has one implementation in `natures.ts`: `computeNatures` gives this section's records and `planetNatures`
is the same computation as ±1 for Shadbala (Pakṣa and Dṛk bala) and Deeptādi. The `nearest` tie distance is §1.3
step 4's `d(g) = abs(λg − λMe)` in both specs: strength §B0.3 adopted it in E7b fix round 1 (strength.md change F4,
which replaced its earlier `|signedDiff(λ, λMe)|` wording), and oracle `strength.py` `natures()` computes it. So
§1.2–1.3 and strength §B0.3 are identical. The engine follows the same expression (§6, 2026-12-07 step 2), as do
points §7.3 (its review R2) and the oracles `functional.py`, `points.py` and `yogas.py` (both through
`functional.chart_natures`) and `avastha.py`. §4 ("Strength unit") tests the agreement on the one-ulp tie of §6
step 2 and on seeded tie sets.

| Graha | Nature | ruleId | Source |
|---|---|---|---|
| Ju, Ve | benefic | `fixed-benefic` | BPHS 3.11; 34.8–10 [V BPHS-S1, BPHS-SKT] |
| Su, Ma, Sa | malefic | `fixed-malefic` | same |
| Ra, Ke | malefic | `node-malefic` | BPHS 3.11 (Santhanam p. 27: Rahu and Ketu among the malefics) [V]; PVR §13.2 [V] |
| Mo | benefic iff `e = norm360(λMo − λSu) < 180`; at e = 180 exactly the Moon is waning (malefic). A Moon so little behind the Sun that λMo − λSu + 360 rounds to 360 has e = 0 (§0): conjunction, waxing, benefic, as in strength §B0.3 ("waxing iff 0 ≤ e < 180" with astro-core `norm`) | `moon-paksha` | BPHS 3.11 (the decreasing Moon is malefic); strength §B0.3 [V] |
| Me | §1.3 | `mercury-*` | §1.3 |

### 1.3 Mercury

Settings (strength unit, existing keys, defaults unchanged by D13):
`strength.common.mercuryRule` ∈ {`majority` ★, `anyMalefic`}; `strength.common.mercuryTieRule` ∈ {`nearest` ★,
`benefic`, `malefic`}; `strength.common.nodesCountForMercury` (★ `true`).

1. `S = sign(λMe)`. **Co-tenants** `C` = every graha g ≠ Me, in `PLANET_IDS` order, with `sign(λg) = S`; Ra and Ke
   are left out when `nodesCountForMercury = false`. Each co-tenant has its §1.2 nature (the Moon by paksha).
2. `C` empty → **benefic**, ruleId `mercury-alone` (Santhanam's note to 34.8–10: alone, Mercury is favourable [V]).
3. `mercuryRule = anyMalefic`: malefic if any member of C is malefic, else benefic; ruleId `mercury-any-malefic`.
4. `mercuryRule = majority`: `b` = benefic count, `m` = malefic count in C. `m > b` → malefic; `b > m` → benefic;
   ruleId `mercury-majority`. `b = m` (both > 0, since C is not empty) is a **tie**:
   - `mercuryTieRule = benefic` → benefic, ruleId `mercury-tie-benefic`; `= malefic` → malefic, `mercury-tie-malefic`.
   - `mercuryTieRule = nearest`: `d(g) = abs(λg − λMe)`, one IEEE-double subtraction of the chart's longitudes (each
     in [0, 360)) and an absolute value. Both lie in sign S, so d < 30 and no wrap is needed. This exact expression is
     normative: `signedDiff` / `norm180` forms give the same angle but can differ in the last bit, which would let the
     two implementations disagree on an exact tie. `dmin = min d(g)` over C, compared exactly;
     `N = {g ∈ C : d(g) = dmin}`. If every member of N has the same nature, Mercury takes it: ruleId
     `mercury-tie-nearest`, and the **deciding graha** is the first member of N in `PLANET_IDS` order. If N holds both natures, Mercury is **benefic**: ruleId `mercury-tie-nearest-equidistant`, no deciding
     graha. (The equidistant fallback is this spec's, as in strength §B0.3; the engine must never throw.)
5. Record: `basis.coTenants` = C (step 1 order) for Mercury, `[]` for every other graha;
   `basis.tieBreakUsed` = true iff the ruleId starts with `mercury-tie-`.

### 1.4 Warning `NATURE_TIE_BREAK`

Emitted into `ChartResult.warnings` (at most one per chart) iff Mercury's ruleId is `mercury-tie-nearest` or
`mercury-tie-nearest-equidistant`. Not emitted for `mercury-tie-benefic` / `mercury-tie-malefic` (the user chose the
outcome).

| Field | Value |
|---|---|
| `code` | `NATURE_TIE_BREAK` |
| `severity` | `info` |
| `source` | `functional §1.4` |
| `data` | `{ ruleId: <the ruleId>, decidedBy: <PlanetId> \| null }` (`null` for the equidistant case) |
| `message` (`mercury-tie-nearest`) | `Mercury's natural nature was decided by its nearest co-tenant, <Graha>, because its benefic and malefic co-tenants were equal in number. This tie-break (V. P. Jain) has not been checked against its primary source.` |
| `message` (equidistant) | `Mercury's benefic and malefic co-tenants were equal in number and the nearest of them were equally far, so Mercury is taken as benefic (this program's rule).` |

`<Graha>` is the English name of display §2.1: Sun, Moon, Mars, Jupiter, Venus, Saturn, Rāhu, Ketu (the nodes have no English name, so their English column is their IAST; changed 2026-12-09 from the ASCII `Rahu`, with display §2.1 and `POINT_NAMES`).

### 1.5 Display strings (normative for U3/S2)

`benefic` "Benefic", `malefic` "Malefic". Reason line by ruleId: `fixed-benefic` "Natural benefic";
`fixed-malefic` "Natural malefic"; `node-malefic` "Node: natural malefic (BPHS 3.11)"; `moon-paksha` "Waxing Moon" /
"Waning Moon" (by nature); `mercury-alone` "No co-tenant"; `mercury-majority` "Majority of co-tenants";
`mercury-any-malefic` "Any malefic co-tenant decides"; `mercury-tie-nearest` "Tie: nearest co-tenant decides";
`mercury-tie-nearest-equidistant` "Tie, nearest co-tenants equally far: benefic"; `mercury-tie-benefic` "Tie:
benefic by setting"; `mercury-tie-malefic` "Tie: malefic by setting". Co-tenants are listed after the reason in
`PLANET_IDS` order.

---

## 2. Functional natures (`ChartResult.functional`)

### 2.1 Scope

`chartFunctional` runs for every chart (it needs only L). `FunctionalResult = { lagnaSign: L, basis, byPlanet }`
where `basis = settings.yogas.functional.basis` (`bphs34-table` ★ | `derived`, D8) and `byPlanet` has exactly the
seven keys Su..Sa. Rahu and Ketu are **omitted**: BPHS 34.16 gives them the results of their conjunctions and
houses, and Santhanam's note says the sage does not classify them per Lagna [V BPHS-S1 p. 346]. The result depends
on L and `basis` only (not on placements, paksha or the Moon's longitude).

### 2.2 Houses ruled and house classes

`housesRuled(p)` = `h(s)` for every sign s that p rules (§0), sorted ascending: one house for Su and Mo, two for the
others. Each house gets one class, for the trace:

| House | Class token |
|---|---|
| 1, 5, 9 | `kona` |
| 4, 7, 10 | `kendra-benefic` if p ∈ {Mo, Me, Ju, Ve}, else `kendra-malefic` |
| 3, 6, 11 | `trishadaya` |
| 2, 12 | `sahacarya` |
| 8 | `randhra` |

The natural-benefic set {Mo, Me, Ju, Ve} here is **static** (BPHS 34.10: the kendrādhipatya blemish of benefics, in
the ascending order Moon, Mercury, Jupiter, Venus [V BPHS-SKT "candra-jña-guru-śukrāṇām"]). It does not use the
§1 natures (DISPUTED Q6). The Moon is the one member whose kendra blemish the sources tie to its phase, so every
record in which the Moon rules a kendra carries the trace line `disputed Q6` (§2.7).

### 2.3 Derivation rules (the trace's verdict)

Applied in this order; the **first** rule that matches gives `derivedRuleId` and `derivedVerdict`. Notation: H = set
of housesRuled.

| # | ruleId | Condition | Verdict | Source |
|---|---|---|---|---|
| R1 | `34.7-luminary-randhra` | p ∈ {Su, Mo} and H = {8} | neutral | 34.7 "na randhreśatva-doṣo 'tra sūryācandramasor bhavet" [V BPHS-SKT, BPHS-S1] |
| R2 | `34.13-kendra-kona` | H ∩ {4,7,10} ≠ ∅ and H ∩ {5,9} ≠ ∅ | auspicious | 34.13 (lord of a trikoṇa and a kendra is a yogakāraka); 34.14; PVR §13.2 |
| R3 | `34.6-randhra-kona` | 8 ∈ H and H ∩ {1,5,9} ≠ ∅ | auspicious | 34.6 "koṇapatve tu satphalaḥ"; Santhanam note 4 (Saturn for Gemini) [V] |
| R4 | `34.6-randhra-trimadaya` | 8 ∈ H and H ∩ {3,7,11} ≠ ∅ | malefic | 34.6 "trimadāyādhipatve" (8th lord also ruling 3, 7 or 11 is specially harmful) [V] |
| R5 | `34.2-kona` | H ∩ {1,5,9} ≠ ∅ | auspicious | 34.2–3 (trikoṇa lords give good; the Lagna is kendra and trikoṇa); Santhanam note 4 (an evil-house lord that also owns a trine is favourable) and note 1 (the Lagna lord is never classed a malefic) [V]; LP 6 (LP-JHA) |
| R6 | `34.4-trishadaya` | H ∩ {3,6,11} ≠ ∅ | malefic | 34.4 [V]; LP 6 |
| R7 | `34.10-kendradhipatya` | H ∩ {4,7,10} ≠ ∅ and p ∈ {Mo, Me, Ju, Ve} | malefic | 34.2, 34.10; PVR §13.2 (quadrant lord: functional malefic if a natural benefic) [V] |
| R8 | `34.2-kendra-krura` | H ∩ {4,7,10} ≠ ∅ (p ∈ {Su, Ma, Sa}) | neutral | 34.2 "krūrā naivā 'śubhaṃ kuryuḥ", 34.14; Santhanam note 2 (a malefic angular lord without a trine is neutral) [V]; PVR §13.2 (functionally neutral) |
| R9 | `34.5-sahacarya` | H ⊆ {2, 12} | neutral | 34.5 (lords of 12, 2, 8 give results by association) [V]; LP 8 (LP-JHA) |

Completeness: with single lordship the rules cover every (L, p). A non-luminary owning the 8th always owns one of
1, 3, 5, 7, 9, 11 as well, so it is decided by R3 or R4; only the luminaries reach R1 or R9. An implementation must
treat "no rule matched" as an internal error.

Two-house combinations other than those of R2–R4 follow "trikoṇa prevails" (R5 before R6) and the 2nd/12th defer
to the other house (R9 last). The moolatrikoṇa-precedence reading of Santhanam's note 4 is **not** used (DISPUTED Q5).

### 2.4 The normative table (BPHS 34.19–44)

#### 2.4.1 Grading of the verse words

Each verse names planets with a nature word; the word decides the graded verdict and the cell's **kind**:

| Verse wording (Devanagari transliterated) | Verdict | Kind |
|---|---|---|
| pāpa (pāpāḥ, pāpau, pāpaḥ) | malefic | `graded` |
| śubha (śubhau, śubhāḥ, śubhāvahāḥ, śubhāvahau, subhaḥ) | auspicious | `graded` |
| alpa-śubha-pradaḥ ("giver of little good", Taurus Mercury, 34.23) | slightlyAuspicious | `graded` (Q2) |
| śubha-sahāyavān ("a helper of the good", Aries Mars, 34.19) | slightlyAuspicious | `graded` (Q3) |
| samaḥ / samaphalaḥ / madhyaphalaḥ (equal, middling results) | neutral | `graded` |
| sāhacaryāt phalapradaḥ / sāhacarya-phala-pradaḥ (results by association) | neutral | `association` |
| named only as a (rāja)yogakāraka, in no nature list | auspicious | `yoga-named` (Q4) |
| eka eva kaviḥ subhaḥ (BPHS-SKT spelling, = śubhaḥ) / eka eva kaviḥ pāpaḥ ("Venus **alone** is auspicious", 34.25 Gemini; "Venus **alone** is malefic", 34.37 Sagittarius): every other planet of that Lagna that no other word of its passage grades | neutral | `excluded` (Q14) |
| not named with a nature | — (derivation decides) | `silent` |

An `excluded` planet is outside the list that the verse closes with "eka eva" (alone), and it is not in the verse's
other nature list either, so it is neither auspicious nor malefic: neutral. Result: Ge Me, Ge Sa (34.25: not
auspicious); Sg Mo, Sg Sa (34.37: not malefic). No other verse of 34.19–44 closes a nature list: the other "eva" /
"ekaḥ" clauses (34.31, 34.35, 34.40, 34.41) restrict the yoga-givers, not a nature (§2.4.3).

Being named a killer (māraka) does not grade a planet (Ta Ma and Aq Su are silent; Sg Sa is graded only by the
exclusion of 34.37 and stays a named killer).

#### 2.4.2 Table

One row per Lagna, columns Su..Sa; `+` auspicious, `+s` slightlyAuspicious, `0` neutral, `−` malefic, `·` silent. Verse = the
verse that grades the cell (one number per śloka, as in BPHS-SKT and Santhanam). Every cell was checked word by word
against the Devanagari (VER-F1); the closing "eka eva" (alone) of 34.25 and 34.37, missed by the first pass, was added
in fix round 2 (§6, step 5).

| Lagna (verses) | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| Ar (19–22) | + 20 | · | +s 19 | − 20 | + 20 | − 20 | − 20 |
| Ta (23–24) | + 23 | − 23 | · | +s 23 | − 23 | − 23 | + 23 |
| Ge (25–26) | − 25 | 0 26 association | − 25 | 0 25 excluded | − 25 | + 25 | 0 25 excluded |
| Cn (27–28) | 0 28 association | + 27 | + 27 | − 27 | + 27 | − 27 | 0 28 association |
| Le (29–30) | + 29 | 0 30 association | + 29 | − 29 | + 29 | − 29 | − 29 |
| Vi (31–32) | 0 32 association | − 31 | − 31 | + 31 | − 31 | + 31 | · |
| Li (33–34) | − 33 | + 33 yoga-named | − 33 | + 33 | − 33 | 0 34 | + 33 |
| Sc (35–36) | + 35 yoga-named | + 35 | 0 36 | − 35 | + 35 | − 35 | − 35 |
| Sg (37–38) | + 37 | 0 37 excluded | + 37 | + 37 yoga-named | 0 38 | − 37 | 0 37 excluded |
| Cp (39–40) | 0 40 | − 39 | − 39 | + 39 | − 39 | + 39 | · |
| Aq (41–42) | · | − 41 | − 41 | 0 42 | − 41 | + 41 | + 41 |
| Pi (43–44) | − 43 | + 43 | + 43 | − 43 | + 43 yoga-named | − 43 | − 43 |

Cells without a kind word are `graded`. 79 cells are graded, association, yoga-named or excluded; 5 are silent
(Ar Mo, Ta Ma, Vi Sa, Cp Sa, Aq Su). Verses 34.45–46 close the chapter and grade nothing
[V BPHS-S1]. The Devanagari of each grading verse is in `E10a.json` (`E10a-FN-01`..`12`, field `sanskrit`).

VER-F1 corrections (plan-fixes E10 item 2) hold: for Libra the rājayoga-kārakas are the Moon and Mercury (34.33),
Saturn is the **derived** yogakāraka (R2 / §2.6), and Venus is neutral ("śukraḥ samaḥ", 34.34).

#### 2.4.3 Planets named in the verses (flags, qualified grades)

Rājayoga-/yoga-kāraka named (→ `flags.rajayogaKaraka`):

| Lagna | Named (verse) |
|---|---|
| Ar, Ge, Le | none (34.20, 34.25, 34.29 say the Saturn–Jupiter or Jupiter–Venus combination gives **no** good yoga) |
| Ta | Sa (34.23 "rājayogakaraḥ sauriḥ") |
| Cn | Ma (34.27 "pūrṇayogakaraḥ") |
| Vi | Me, Ve (34.31) |
| Li | Mo, Me (34.33) |
| Sc | Su, Mo (34.35) |
| Sg | Su, Me (34.37 "yogo bhāskara-saumyābhyām") |
| Cp | Ve (34.40 "kavir ekaḥ suyogakṛt") |
| Aq | Ve (34.41) |
| Pi | Ma, Ju (34.43) |

Killers named, with the verse's qualifier (`stated` = a killer outright; `conditional` = kills through association,
in Santhanam's rendering; `notIndependent` = "does not kill by himself"):

| Lagna | stated | conditional | notIndependent |
|---|---|---|---|
| Ar | Ve 34.21 | Me, Sa 34.22 | — |
| Ta | Mo, Ma, Ju, Ve 34.24 | — | — |
| Ge | — | Mo 34.26 (Q7) | — |
| Cn | — | Su, Sa 34.28 (Q7) | — |
| Le | — | Mo, Sa 34.30 (Q7) | — |
| Vi | Ve 34.32 | — | — |
| Li | Su, Ma, Ju 34.34 | — | — |
| Sc | Me, Ve, Sa 34.36 | — | — |
| Sg | Sa 34.37; Ve 34.38 | — | — |
| Cp | Mo, Ma, Ju 34.39 | — | Sa 34.39 |
| Aq | Su, Ma, Ju 34.42 | — | — |
| Pi | Me, Sa 34.44 | — | Ma 34.44 |

Graded planets whose grade the verse itself qualifies by a condition (→ trace line `qualified`, §2.7):

| Lagna | Planet | Verse | Condition token | Verse words |
|---|---|---|---|---|
| Ar | Ju | 34.21 | `dependence` | "pāratantryeṇa jīvasya pāpakarmāpi niścitam" (पारतन्त्र्येण जीवस्य पापकर्मापि निश्चितम्: with Jupiter dependent, evil results too are certain) |

The first half of 34.21 qualifies the Jupiter whom 34.20 grades śubha. Santhanam (p. 347): "If Jupiter is at the
disposal of a malefic, he will surely give inauspicious results", and his note (p. 348): "Even if Jupiter is captured by
another adversary, his good results will be stalled"; BPHS-G: "If Guru is at the disposal of a malefic, he will surely
give inauspicious results" [V BPHS-SKT, BPHS-S1, BPHS-G]. Whether the condition holds depends on the chart's placements,
which this spec does not examine (natures by placement are out of scope; Q13), so the verdict stays auspicious (34.20)
and the record carries `qualified 34.21 dependence` under both bases, so that the display shows the condition with the
verdict (§2.9, Q16). No other verse of 34.19–44 qualifies a graded planet's nature by a condition: the other conditions
concern killers (the table above) or combinations that give no good yoga (34.20, 34.25, 34.29) [V BPHS-SKT, every śloka
read].

### 2.5 Verdict, ref and conflict

For each p ∈ Su..Sa, with the table cell `(tableVerdict, kind, verse)`:

| basis | Cell kind | `verdict` | `ref` |
|---|---|---|---|
| `bphs34-table` ★ | graded / association / yoga-named / excluded | tableVerdict | `BPHS 34.<verse>` |
| `bphs34-table` ★ | silent | derivedVerdict | `derived:<derivedRuleId>` |
| `derived` | any | derivedVerdict | `derived:<derivedRuleId>` |

`conflict = (kind ≠ silent) and (tableVerdict ≠ derivedVerdict)`, whatever the basis (slightlyAuspicious ≠
auspicious counts as a conflict). There are **16 conflicts**: Ar Ma, Ta Su, Ta Me, Ta Ve, Ge Me, Ge Sa, Cn Sa, Li Mo,
Li Ma, Li Ve, Sc Su, Sc Ma, Sg Me, Sg Ju, Sg Sa, Aq Me. `housesRuled`, `flags`, `trace` and `conflict` do not depend on
the basis.

### 2.6 Flags

| Flag | True iff | Source |
|---|---|---|
| `yogakaraka` | H ∩ {4,7,10} ≠ ∅ and H ∩ {5,9} ≠ ∅ (= R2 matched). House 1 is not counted as the kendra or the trikoṇa, so the Lagna lord is never a yogakāraka by its own Lagna (Q8). Result: Ta Sa, Cn Ma, Le Ma, Li Sa, Cp Ve, Aq Ve. | 34.13; PVR §13.2 and Table 30; North Star §2.9 [V] |
| `rajayogaKaraka` | p is named in §2.4.3 for L | the verse |
| `maraka` | p is named as a killer in §2.4.3 for L (any qualifier) **or** p rules house 2 or 7 | 34.19–44; BPHS 44.2–5 (2nd and 7th are the maraka houses, their lords marakas) [V BPHS-S1] |
| `badhaka` | p rules house 11 (L movable), 9 (L fixed) or 7 (L dual). One lord per sign, so the co-lords Rahu (Aq) and Ketu (Sc) of PVR Table 31 are not flagged (Q9). Result: Ar Sa, Ta Sa, Ge Ju, Cn Ve, Le Ma, Vi Ju, Li Su, Sc Mo, Sg Me, Cp Ma, Aq Ve, Pi Me. | PVR §13.3, Table 31 [V scan leaf 239] |
| `kendradhipati` | p ∈ {Mo, Me, Ju, Ve}, H ∩ {4,7,10} ≠ ∅ and H ∩ {1,5,9} = ∅. Result: Ar Mo, Ar Ve, Ge Ju, Cn Ve, Le Ve, Vi Ju, Li Mo, Sc Ve, Sg Me, Cp Mo, Pi Me. | 34.10; Santhanam note 1 (the Lagna lord owning a kendra is not blemished) [V] |

`maraka` per Lagna: Ar Me Ve Sa; Ta Mo Ma Me Ju Ve; Ge Mo Ju; Cn Su Sa; Le Mo Me Sa; Vi Ju Ve; Li Su Ma Ju;
Sc Me Ju Ve Sa; Sg Me Ve Sa; Cp Mo Ma Ju Sa; Aq Su Ma Ju; Pi Ma Me Sa.

### 2.7 Trace grammar

`trace` is a list of ASCII lines, single spaces, no trailing space, in this order (lines 1–4 always present):

1. `houses <h>[,<h>]` — housesRuled ascending, comma without space.
2. `H<h> <class>` — one line per house ascending; class tokens of §2.2.
3. `derived <derivedRuleId> <derivedVerdict>`.
4. `table 34.<verse> <kind> <tableVerdict>` for a non-silent cell, or `table 34.<a>-<b> silent` with the Lagna's verse
   range: Ar 19-22, Ta 23-24, Ge 25-26, Cn 27-28, Le 29-30, Vi 31-32, Li 33-34, Sc 35-36, Sg 37-38, Cp 39-40,
   Aq 41-42, Pi 43-44.
5. Optional lines, each only when it applies, in this order:
   `qualified 34.<verse> <condition>` (§2.4.3; Ar Ju only: `qualified 34.21 dependence`); `yogakaraka <h>,<h>`
   (housesRuled); `kendradhipati <h>[,<h>]` (the owned houses among 4, 7, 10, ascending); `rajayoga 34.<verse>`;
   `maraka lord 2`; `maraka lord 7`; `maraka named 34.<verse> <stated|conditional|notIndependent>`; `badhaka <11|9|7>`;
   then the dispute lines, in this order: `disputed Q4`, `disputed Q6`, `disputed Q14`, `disputed Q15`.

**Dispute lines.** A dispute line marks a record whose default verdict, or derivation, rests on a choice of this spec
that a reading recorded in §5 contests (Santhanam's translation or notes, PVR Table 30, Raman via PYJ); §2.9 gives the
text shown with it. The
table verdict of a cell graded by a nature word of the verse (kinds `graded`, `association`) never carries a dispute
line for its verdict: there the verse decides, and the other authors' tables are contrast only (`E10a.json`); such a
cell can carry only `disputed Q6`, which concerns the derivation, class and flag (Cp Mo). A `qualified` line is not a
dispute line: it is the verse's own condition on its grade (§2.4.3), never contests the verdict, and occurs only on a
`graded` cell (Ar Ju). Like every trace line a dispute or `qualified` line does not depend on the basis. A record has at
most two dispute lines (Li Mo: Q4 and Q6).
- `disputed Q4` applies iff the cell is `yoga-named`: the table's "auspicious" is this spec's reading of a naming,
  and for each such cell a recorded reading differs (§5 Q4). Result: Li Mo, Sc Su, Sg Me, Pi Ju.
- `disputed Q6` applies iff p = Mo and H ∩ {4, 7, 10} ≠ ∅: the class `kendra-benefic`, the derivation (R7) and the
  `kendradhipati` flag then rest on the static Moon of 34.10, which §5 Q6 records as disputed (for Ar Mo, a silent
  cell, the default verdict rests on it too). Result: Ar Mo, Li Mo, Cp Mo.
- `disputed Q14` applies iff the cell is `excluded` and a reading recorded in §5 Q14, other than the derivation, gives
  the planet another verdict (Ge Me and Sg Mo have none: every such reading is neutral). Result: Ge Sa, Sg Sa.
- `disputed Q15` applies iff the cell is `silent` and the record has no `disputed Q6` line: the default is the
  derivation, and for each such cell a recorded reading differs (§5 Q15; Ar Mo's are recorded under Q6).
  Result: Ta Ma, Vi Sa, Cp Sa, Aq Su.

Verdict tokens are the `FunctionalVerdict` strings. Examples:

```
Ar Ma: houses 1,8 | H1 kona | H8 randhra | derived 34.6-randhra-kona auspicious | table 34.19 graded slightlyAuspicious
Cp Sa: houses 1,2 | H1 kona | H2 sahacarya | derived 34.2-kona auspicious | table 34.39-40 silent | maraka lord 2 | maraka named 34.39 notIndependent | disputed Q15
Ta Ve: houses 1,6 | H1 kona | H6 trishadaya | derived 34.2-kona auspicious | table 34.23 graded malefic | maraka named 34.24 stated
Cn Ve: houses 4,11 | H4 kendra-benefic | H11 trishadaya | derived 34.4-trishadaya malefic | table 34.27 graded malefic | kendradhipati 4 | badhaka 11
```
(" | " separates the list entries here only.)

### 2.8 Full grid (the 12-Lagna snapshot)

Every cell under both bases follows from §2.2–§2.7; this grid is the expected snapshot (plan test "a snapshot for all
12 lagnas"). "Default" = basis `bphs34-table`; under `derived` the verdict is the Derived column and the ref
`derived:<ruleId>`. The last column lists trace lines 5 (optional lines, dispute lines last) joined by "; ".

| Lagna | Graha | Houses | Derived (ruleId: verdict) | Table (verse kind: verdict) | Default verdict | Default ref | conflict | Trace lines after the table line |
|---|---|---|---|---|---|---|---|---|
| Ar | Su | 5 | 34.2-kona: auspicious | 34.20 graded: auspicious | auspicious | `BPHS 34.20` |  |  |
| Ar | Mo | 4 | 34.10-kendradhipatya: malefic | silent (34.19-22) | malefic | `derived:34.10-kendradhipatya` |  | kendradhipati 4; disputed Q6 |
| Ar | Ma | 1,8 | 34.6-randhra-kona: auspicious | 34.19 graded: slightlyAuspicious | slightlyAuspicious | `BPHS 34.19` | yes |  |
| Ar | Me | 3,6 | 34.4-trishadaya: malefic | 34.20 graded: malefic | malefic | `BPHS 34.20` |  | maraka named 34.22 conditional |
| Ar | Ju | 9,12 | 34.2-kona: auspicious | 34.20 graded: auspicious | auspicious | `BPHS 34.20` |  | qualified 34.21 dependence |
| Ar | Ve | 2,7 | 34.10-kendradhipatya: malefic | 34.20 graded: malefic | malefic | `BPHS 34.20` |  | kendradhipati 7; maraka lord 2; maraka lord 7; maraka named 34.21 stated |
| Ar | Sa | 10,11 | 34.4-trishadaya: malefic | 34.20 graded: malefic | malefic | `BPHS 34.20` |  | maraka named 34.22 conditional; badhaka 11 |
| Ta | Su | 4 | 34.2-kendra-krura: neutral | 34.23 graded: auspicious | auspicious | `BPHS 34.23` | yes |  |
| Ta | Mo | 3 | 34.4-trishadaya: malefic | 34.23 graded: malefic | malefic | `BPHS 34.23` |  | maraka named 34.24 stated |
| Ta | Ma | 7,12 | 34.2-kendra-krura: neutral | silent (34.23-24) | neutral | `derived:34.2-kendra-krura` |  | maraka lord 7; maraka named 34.24 stated; disputed Q15 |
| Ta | Me | 2,5 | 34.2-kona: auspicious | 34.23 graded: slightlyAuspicious | slightlyAuspicious | `BPHS 34.23` | yes | maraka lord 2 |
| Ta | Ju | 8,11 | 34.6-randhra-trimadaya: malefic | 34.23 graded: malefic | malefic | `BPHS 34.23` |  | maraka named 34.24 stated |
| Ta | Ve | 1,6 | 34.2-kona: auspicious | 34.23 graded: malefic | malefic | `BPHS 34.23` | yes | maraka named 34.24 stated |
| Ta | Sa | 9,10 | 34.13-kendra-kona: auspicious | 34.23 graded: auspicious | auspicious | `BPHS 34.23` |  | yogakaraka 9,10; rajayoga 34.23; badhaka 9 |
| Ge | Su | 3 | 34.4-trishadaya: malefic | 34.25 graded: malefic | malefic | `BPHS 34.25` |  |  |
| Ge | Mo | 2 | 34.5-sahacarya: neutral | 34.26 association: neutral | neutral | `BPHS 34.26` |  | maraka lord 2; maraka named 34.26 conditional |
| Ge | Ma | 6,11 | 34.4-trishadaya: malefic | 34.25 graded: malefic | malefic | `BPHS 34.25` |  |  |
| Ge | Me | 1,4 | 34.2-kona: auspicious | 34.25 excluded: neutral | neutral | `BPHS 34.25` | yes |  |
| Ge | Ju | 7,10 | 34.10-kendradhipatya: malefic | 34.25 graded: malefic | malefic | `BPHS 34.25` |  | kendradhipati 7,10; maraka lord 7; badhaka 7 |
| Ge | Ve | 5,12 | 34.2-kona: auspicious | 34.25 graded: auspicious | auspicious | `BPHS 34.25` |  |  |
| Ge | Sa | 8,9 | 34.6-randhra-kona: auspicious | 34.25 excluded: neutral | neutral | `BPHS 34.25` | yes | disputed Q14 |
| Cn | Su | 2 | 34.5-sahacarya: neutral | 34.28 association: neutral | neutral | `BPHS 34.28` |  | maraka lord 2; maraka named 34.28 conditional |
| Cn | Mo | 1 | 34.2-kona: auspicious | 34.27 graded: auspicious | auspicious | `BPHS 34.27` |  |  |
| Cn | Ma | 5,10 | 34.13-kendra-kona: auspicious | 34.27 graded: auspicious | auspicious | `BPHS 34.27` |  | yogakaraka 5,10; rajayoga 34.27 |
| Cn | Me | 3,12 | 34.4-trishadaya: malefic | 34.27 graded: malefic | malefic | `BPHS 34.27` |  |  |
| Cn | Ju | 6,9 | 34.2-kona: auspicious | 34.27 graded: auspicious | auspicious | `BPHS 34.27` |  |  |
| Cn | Ve | 4,11 | 34.4-trishadaya: malefic | 34.27 graded: malefic | malefic | `BPHS 34.27` |  | kendradhipati 4; badhaka 11 |
| Cn | Sa | 7,8 | 34.6-randhra-trimadaya: malefic | 34.28 association: neutral | neutral | `BPHS 34.28` | yes | maraka lord 7; maraka named 34.28 conditional |
| Le | Su | 1 | 34.2-kona: auspicious | 34.29 graded: auspicious | auspicious | `BPHS 34.29` |  |  |
| Le | Mo | 12 | 34.5-sahacarya: neutral | 34.30 association: neutral | neutral | `BPHS 34.30` |  | maraka named 34.30 conditional |
| Le | Ma | 4,9 | 34.13-kendra-kona: auspicious | 34.29 graded: auspicious | auspicious | `BPHS 34.29` |  | yogakaraka 4,9; badhaka 9 |
| Le | Me | 2,11 | 34.4-trishadaya: malefic | 34.29 graded: malefic | malefic | `BPHS 34.29` |  | maraka lord 2 |
| Le | Ju | 5,8 | 34.6-randhra-kona: auspicious | 34.29 graded: auspicious | auspicious | `BPHS 34.29` |  |  |
| Le | Ve | 3,10 | 34.4-trishadaya: malefic | 34.29 graded: malefic | malefic | `BPHS 34.29` |  | kendradhipati 10 |
| Le | Sa | 6,7 | 34.4-trishadaya: malefic | 34.29 graded: malefic | malefic | `BPHS 34.29` |  | maraka lord 7; maraka named 34.30 conditional |
| Vi | Su | 12 | 34.5-sahacarya: neutral | 34.32 association: neutral | neutral | `BPHS 34.32` |  |  |
| Vi | Mo | 11 | 34.4-trishadaya: malefic | 34.31 graded: malefic | malefic | `BPHS 34.31` |  |  |
| Vi | Ma | 3,8 | 34.6-randhra-trimadaya: malefic | 34.31 graded: malefic | malefic | `BPHS 34.31` |  |  |
| Vi | Me | 1,10 | 34.2-kona: auspicious | 34.31 graded: auspicious | auspicious | `BPHS 34.31` |  | rajayoga 34.31 |
| Vi | Ju | 4,7 | 34.10-kendradhipatya: malefic | 34.31 graded: malefic | malefic | `BPHS 34.31` |  | kendradhipati 4,7; maraka lord 7; badhaka 7 |
| Vi | Ve | 2,9 | 34.2-kona: auspicious | 34.31 graded: auspicious | auspicious | `BPHS 34.31` |  | rajayoga 34.31; maraka lord 2; maraka named 34.32 stated |
| Vi | Sa | 5,6 | 34.2-kona: auspicious | silent (34.31-32) | auspicious | `derived:34.2-kona` |  | disputed Q15 |
| Li | Su | 11 | 34.4-trishadaya: malefic | 34.33 graded: malefic | malefic | `BPHS 34.33` |  | maraka named 34.34 stated; badhaka 11 |
| Li | Mo | 10 | 34.10-kendradhipatya: malefic | 34.33 yoga-named: auspicious | auspicious | `BPHS 34.33` | yes | kendradhipati 10; rajayoga 34.33; disputed Q4; disputed Q6 |
| Li | Ma | 2,7 | 34.2-kendra-krura: neutral | 34.33 graded: malefic | malefic | `BPHS 34.33` | yes | maraka lord 2; maraka lord 7; maraka named 34.34 stated |
| Li | Me | 9,12 | 34.2-kona: auspicious | 34.33 graded: auspicious | auspicious | `BPHS 34.33` |  | rajayoga 34.33 |
| Li | Ju | 3,6 | 34.4-trishadaya: malefic | 34.33 graded: malefic | malefic | `BPHS 34.33` |  | maraka named 34.34 stated |
| Li | Ve | 1,8 | 34.6-randhra-kona: auspicious | 34.34 graded: neutral | neutral | `BPHS 34.34` | yes |  |
| Li | Sa | 4,5 | 34.13-kendra-kona: auspicious | 34.33 graded: auspicious | auspicious | `BPHS 34.33` |  | yogakaraka 4,5 |
| Sc | Su | 10 | 34.2-kendra-krura: neutral | 34.35 yoga-named: auspicious | auspicious | `BPHS 34.35` | yes | rajayoga 34.35; disputed Q4 |
| Sc | Mo | 9 | 34.2-kona: auspicious | 34.35 graded: auspicious | auspicious | `BPHS 34.35` |  | rajayoga 34.35; badhaka 9 |
| Sc | Ma | 1,6 | 34.2-kona: auspicious | 34.36 graded: neutral | neutral | `BPHS 34.36` | yes |  |
| Sc | Me | 8,11 | 34.6-randhra-trimadaya: malefic | 34.35 graded: malefic | malefic | `BPHS 34.35` |  | maraka named 34.36 stated |
| Sc | Ju | 2,5 | 34.2-kona: auspicious | 34.35 graded: auspicious | auspicious | `BPHS 34.35` |  | maraka lord 2 |
| Sc | Ve | 7,12 | 34.10-kendradhipatya: malefic | 34.35 graded: malefic | malefic | `BPHS 34.35` |  | kendradhipati 7; maraka lord 7; maraka named 34.36 stated |
| Sc | Sa | 3,4 | 34.4-trishadaya: malefic | 34.35 graded: malefic | malefic | `BPHS 34.35` |  | maraka named 34.36 stated |
| Sg | Su | 9 | 34.2-kona: auspicious | 34.37 graded: auspicious | auspicious | `BPHS 34.37` |  | rajayoga 34.37 |
| Sg | Mo | 8 | 34.7-luminary-randhra: neutral | 34.37 excluded: neutral | neutral | `BPHS 34.37` |  |  |
| Sg | Ma | 5,12 | 34.2-kona: auspicious | 34.37 graded: auspicious | auspicious | `BPHS 34.37` |  |  |
| Sg | Me | 7,10 | 34.10-kendradhipatya: malefic | 34.37 yoga-named: auspicious | auspicious | `BPHS 34.37` | yes | kendradhipati 7,10; rajayoga 34.37; maraka lord 7; badhaka 7; disputed Q4 |
| Sg | Ju | 1,4 | 34.2-kona: auspicious | 34.38 graded: neutral | neutral | `BPHS 34.38` | yes |  |
| Sg | Ve | 6,11 | 34.4-trishadaya: malefic | 34.37 graded: malefic | malefic | `BPHS 34.37` |  | maraka named 34.38 stated |
| Sg | Sa | 2,3 | 34.4-trishadaya: malefic | 34.37 excluded: neutral | neutral | `BPHS 34.37` | yes | maraka lord 2; maraka named 34.37 stated; disputed Q14 |
| Cp | Su | 8 | 34.7-luminary-randhra: neutral | 34.40 graded: neutral | neutral | `BPHS 34.40` |  |  |
| Cp | Mo | 7 | 34.10-kendradhipatya: malefic | 34.39 graded: malefic | malefic | `BPHS 34.39` |  | kendradhipati 7; maraka lord 7; maraka named 34.39 stated; disputed Q6 |
| Cp | Ma | 4,11 | 34.4-trishadaya: malefic | 34.39 graded: malefic | malefic | `BPHS 34.39` |  | maraka named 34.39 stated; badhaka 11 |
| Cp | Me | 6,9 | 34.2-kona: auspicious | 34.39 graded: auspicious | auspicious | `BPHS 34.39` |  |  |
| Cp | Ju | 3,12 | 34.4-trishadaya: malefic | 34.39 graded: malefic | malefic | `BPHS 34.39` |  | maraka named 34.39 stated |
| Cp | Ve | 5,10 | 34.13-kendra-kona: auspicious | 34.39 graded: auspicious | auspicious | `BPHS 34.39` |  | yogakaraka 5,10; rajayoga 34.40 |
| Cp | Sa | 1,2 | 34.2-kona: auspicious | silent (34.39-40) | auspicious | `derived:34.2-kona` |  | maraka lord 2; maraka named 34.39 notIndependent; disputed Q15 |
| Aq | Su | 7 | 34.2-kendra-krura: neutral | silent (34.41-42) | neutral | `derived:34.2-kendra-krura` |  | maraka lord 7; maraka named 34.42 stated; disputed Q15 |
| Aq | Mo | 6 | 34.4-trishadaya: malefic | 34.41 graded: malefic | malefic | `BPHS 34.41` |  |  |
| Aq | Ma | 3,10 | 34.4-trishadaya: malefic | 34.41 graded: malefic | malefic | `BPHS 34.41` |  | maraka named 34.42 stated |
| Aq | Me | 5,8 | 34.6-randhra-kona: auspicious | 34.42 graded: neutral | neutral | `BPHS 34.42` | yes |  |
| Aq | Ju | 2,11 | 34.4-trishadaya: malefic | 34.41 graded: malefic | malefic | `BPHS 34.41` |  | maraka lord 2; maraka named 34.42 stated |
| Aq | Ve | 4,9 | 34.13-kendra-kona: auspicious | 34.41 graded: auspicious | auspicious | `BPHS 34.41` |  | yogakaraka 4,9; rajayoga 34.41; badhaka 9 |
| Aq | Sa | 1,12 | 34.2-kona: auspicious | 34.41 graded: auspicious | auspicious | `BPHS 34.41` |  |  |
| Pi | Su | 6 | 34.4-trishadaya: malefic | 34.43 graded: malefic | malefic | `BPHS 34.43` |  |  |
| Pi | Mo | 5 | 34.2-kona: auspicious | 34.43 graded: auspicious | auspicious | `BPHS 34.43` |  |  |
| Pi | Ma | 2,9 | 34.2-kona: auspicious | 34.43 graded: auspicious | auspicious | `BPHS 34.43` |  | rajayoga 34.43; maraka lord 2; maraka named 34.44 notIndependent |
| Pi | Me | 4,7 | 34.10-kendradhipatya: malefic | 34.43 graded: malefic | malefic | `BPHS 34.43` |  | kendradhipati 4,7; maraka lord 7; maraka named 34.44 stated; badhaka 7 |
| Pi | Ju | 1,10 | 34.2-kona: auspicious | 34.43 yoga-named: auspicious | auspicious | `BPHS 34.43` |  | rajayoga 34.43; disputed Q4 |
| Pi | Ve | 3,8 | 34.6-randhra-trimadaya: malefic | 34.43 graded: malefic | malefic | `BPHS 34.43` |  |  |
| Pi | Sa | 11,12 | 34.4-trishadaya: malefic | 34.43 graded: malefic | malefic | `BPHS 34.43` |  | maraka named 34.44 stated |

### 2.9 Display strings (normative for S2 / U3)

Verdicts: `auspicious` "Auspicious", `slightlyAuspicious` "Slightly auspicious", `neutral` "Neutral", `malefic`
"Malefic". Flags: "Yogakāraka", "Rājayoga-kāraka", "Māraka", "Bādhaka", "Kendrādhipatya doṣa". Conflict badge:
"Table and derivation differ". Kinds: `graded` "Graded in the verse", `association` "Results by association",
`yoga-named` "Named as a yoga-giver", `excluded` "Excluded: the verse says Venus alone is auspicious" (verse 34.25) or
"Excluded: the verse says Venus alone is malefic" (verse 34.37), `silent` "Not graded in the verse; derived". Ref:
`BPHS 34.33` shown as is;
`derived:<ruleId>` shown as "Derived: " + the rule label. Class tokens: `kona` "trikoṇa", `kendra-benefic` "kendra
(natural benefic)", `kendra-malefic` "kendra (natural malefic)", `trishadaya` "triṣaḍāya", `sahacarya`
"sāhacarya", `randhra` "randhra" (the names of §0's house sets; a list of ordinals would repeat the house's own ordinal
before it). Named killers (`maraka named 34.<v> <qualifier>`): `stated` "Named a killer (BPHS
34.<v>)", `conditional` "Named a killer acting through association (BPHS 34.<v>)", `notIndependent` "Named a killer,
not by himself (BPHS 34.<v>)". Rule labels are below the dispute texts.

Dispute lines (§2.7), each shown with its record under the badge "Disputed". The text is chosen by the line and the
record. For `disputed Q6` on Li Mo and Cp Mo it is chosen also by the record's `ref` (it says what the shown verdict
rests on, which depends on the basis); Ar Mo, the silent cell, has one text under both bases, because no verse grades
her and the readings it names differ from her verdict whatever her phase. `<v>` is the verse of the record's ref. Every
text is true under both bases.

| Line | Record | Text |
|---|---|---|
| `disputed Q6` | Ar Mo | "BPHS 34.19–22 does not grade the Moon for Aries Lagna, so this verdict is the derivation, which follows BPHS 34.10: it counts the Moon among the benefics blemished by owning a kendra, whatever her phase. Santhanam's note to 34.19–22 says the sage does not discuss her and that, as an angular ruler, she gives mixed results according to association; B. V. Raman's table (as transcribed in PyJHora) lists her neutral; P. V. R. Narasimha Rao treats a waning Moon owning a kendra as neutral, and Santhanam's note to 34.2–7 a weak one." |
| `disputed Q4` | Li Mo | "BPHS 34.33 names the Moon only with Mercury, as the two makers of a rājayoga, and puts her in neither the auspicious nor the malefic list. The per-Lagna table reads the naming as auspicious, as it does for every planet named only as a yoga-giver, but no source consulted grades the Libra Moon so: Santhanam's translation does not grade her, B. V. Raman's table (as transcribed in PyJHora) lists her malefic, and P. V. R. Narasimha Rao malefic if waxing and neutral if waning." |
| `disputed Q4` | Sc Su | "BPHS 34.35 names the Sun only with the Moon, as the yogakārakas, and puts him in neither nature list. The per-Lagna table reads the naming as auspicious, as Santhanam does ("the best yogakarakas") and as B. V. Raman's table (as transcribed in PyJHora) lists him; P. V. R. Narasimha Rao lists the Sun neutral for Scorpio." |
| `disputed Q4` | Sg Me | "BPHS 34.37 names Mercury only in a yoga with the Sun and puts him in neither nature list. The per-Lagna table reads the naming as auspicious, as Santhanam does ("he is declared auspicious"); P. V. R. Narasimha Rao lists Mercury neutral for Sagittarius, and B. V. Raman's table (as transcribed in PyJHora) malefic." |
| `disputed Q4` | Pi Ju | "BPHS 34.43 names Jupiter only with Mars, as the yogakārakas, and puts him in neither nature list. The per-Lagna table reads the naming as auspicious, as Santhanam does ("a very favourable planet"); P. V. R. Narasimha Rao and B. V. Raman's table (as transcribed in PyJHora) list Jupiter neutral for Pisces." |
| `disputed Q6` | ref `derived:34.10-kendradhipatya` (Li Mo, Cp Mo under `derived`) | "This verdict follows BPHS 34.10, which counts the Moon among the benefics blemished by owning a kendra, whatever her phase. P. V. R. Narasimha Rao treats a waning Moon owning a kendra as neutral, and Santhanam's note to 34.2–7 a weak one." |
| `disputed Q6` | ref `BPHS 34.<v>` (Li Mo, Cp Mo under `bphs34-table`) | "The verdict shown comes from BPHS 34.<v>. Only the derivation and the Kendrādhipatya doṣa flag rest on BPHS 34.10, which counts the Moon among the benefics blemished by owning a kendra, whatever her phase; P. V. R. Narasimha Rao treats a waning Moon owning a kendra as neutral, and Santhanam's note to 34.2–7 a weak one." |
| `disputed Q14` | Ge Sa | "BPHS 34.25 says Venus alone is auspicious for Gemini Lagna, and Santhanam translates it so ("Venus is the only auspicious planet"). The per-Lagna table therefore grades Saturn, whom the verse does not name, neutral, as P. V. R. Narasimha Rao and B. V. Raman's table (as transcribed in PyJHora) also list him. Santhanam's notes to 34.2–7 call Saturn favourable for Gemini as lord of the 9th as well as the 8th, and so does the derivation." |
| `disputed Q14` | Sg Sa | "BPHS 34.37 says Venus alone is malefic for Sagittarius Lagna, and Santhanam translates it so ("Only Venus is inauspicious"). The per-Lagna table therefore grades Saturn, whom the verse names only as the killer, neutral; he is still a māraka. P. V. R. Narasimha Rao and B. V. Raman's table (as transcribed in PyJHora) list Saturn, lord of the 2nd and 3rd, malefic, and so does the derivation." |
| `disputed Q15` | Ta Ma | "BPHS 34.23–24 names Mars only as a killer for Taurus Lagna and does not grade him. This verdict is the derivation (a natural malefic ruling a kendra, the 7th, with the 12th: neutral), which P. V. R. Narasimha Rao shares; B. V. Raman's table (as transcribed in PyJHora) lists Mars a benefic." |
| `disputed Q15` | Vi Sa | "BPHS 34.31–32 does not grade Saturn for Virgo Lagna. This verdict is the derivation (lord of the 5th, a trikoṇa, which prevails over the 6th: auspicious). Santhanam's note agrees but adds that the 6th lordship stains him; P. V. R. Narasimha Rao and B. V. Raman's table (as transcribed in PyJHora) list Saturn neutral, and taking his moolatrikoṇa sign (Aquarius, the 6th) as decisive would make him malefic." |
| `disputed Q15` | Cp Sa | "BPHS 34.39–40 says only that Saturn does not kill by himself for Capricorn Lagna. This verdict is the derivation (the Lagna lord, also lord of the 2nd: auspicious), which P. V. R. Narasimha Rao and B. V. Raman's table (as transcribed in PyJHora) share. Santhanam's note calls Saturn "neither very favourable nor very adverse", and taking his moolatrikoṇa sign (Aquarius, the 2nd) as decisive would make him neutral." |
| `disputed Q15` | Aq Su | "BPHS 34.41–42 names the Sun only as a killer for Aquarius Lagna and does not grade him. This verdict is the derivation (a natural malefic ruling a kendra, the 7th: neutral), which P. V. R. Narasimha Rao shares; B. V. Raman's table (as transcribed in PyJHora) lists the Sun a benefic." |

Qualification lines (§2.7, §2.4.3), each shown with its record under the badge "Qualified by the verse". The text is
true under both bases.

| Qualification line | Record | Text |
|---|---|---|
| `qualified 34.21 dependence` | Ar Ju | "BPHS 34.21 adds that Jupiter gives evil results when he depends on a malefic: in Santhanam's translation, "If Jupiter is at the disposal of a malefic, he will surely give inauspicious results", and his note says his good results are stalled if another adversary captures him. Whether that holds depends on the chart's placements, which the per-Lagna table does not examine, so the verdict shown does not apply it." |

Rule labels:

| ruleId | Label |
|---|---|
| `34.7-luminary-randhra` | 8th lord, but the Sun and Moon carry no 8th-lord blemish (34.7) |
| `34.13-kendra-kona` | Lord of a kendra and a trikoṇa (34.13) |
| `34.6-randhra-kona` | 8th lord who also rules a trikoṇa (34.6) |
| `34.6-randhra-trimadaya` | 8th lord who also rules the 3rd, 7th or 11th (34.6) |
| `34.2-kona` | Trikoṇa lord (34.2–3) |
| `34.4-trishadaya` | Lord of the 3rd, 6th or 11th (34.4) |
| `34.10-kendradhipatya` | Natural benefic ruling a kendra (34.2, 34.10) |
| `34.2-kendra-krura` | Natural malefic ruling a kendra: not inauspicious (34.2, 34.14) |
| `34.5-sahacarya` | Lord of the 2nd or 12th only: results by association (34.5) |

Settings help text for `yogas.functional.basis` (settingsMeta, E10b): "Functional natures: the per-Lagna table of
BPHS ch. 34 (default), or derived from the general lordship rules of BPHS 34.2–14. Flags, derivation and conflicts are
the same under both." Spec ref: `functional §2.5`.

---

## 3. Cross-check section `functional-ext`

TypeScript `src/engine/dumpExt/functional.ts` `functionalExtDump`; oracle `oracle/py/functional.py` `functional_ext`.
Uses the case's chart (calc patch applied). Keys in this order:

```
"functional-ext": {
  "natures": { "<Su..Ke>": { "nature": "benefic"|"malefic", "ruleId": str, "coTenants": [PlanetId],
                             "tieBreakUsed": bool } },                       // 9 keys, PLANET_IDS order
  "natureWarnings": [ { "code": "NATURE_TIE_BREAK", "severity": "info",
                        "data": { "ruleId": str, "decidedBy": PlanetId|null } } ],   // [] or one entry
  "functional": { "lagnaSign": 0..11, "basis": str,
                  "byPlanet": { "<Su..Sa>": { "verdict": str, "ref": str, "housesRuled": [int],
                                              "flags": { "yogakaraka", "rajayogaKaraka", "maraka", "badhaka",
                                                         "kendradhipati": bool },
                                              "trace": [str], "conflict": bool } } }   // 7 keys
}
```
All values are discrete: compared exactly (no tolerance hook). Messages are not dumped.

Oracle `VARIANTS = {"functional-ext": ["strength.common.mercuryRule", "strength.common.mercuryTieRule",
"strength.common.nodesCountForMercury", "yogas.functional.basis"]}`. The oracle may take the §1 natures from its
`strength.py` implementation (plan-fixes E10) only if that returns the §1.3 ruleIds, co-tenant list and the
equidistant fallback; otherwise it implements §1 itself.

Variant file `oracle/variants/functional.json` (E10a): `sections` ["functional-ext"]; patches:
1. `yogas.functional.basis` = `derived`;
2. `strength.common.mercuryRule` = `anyMalefic`;
3. `strength.common.mercuryTieRule` = `benefic`;
4. `strength.common.mercuryTieRule` = `malefic`;
5. `strength.common.nodesCountForMercury` = `false`.

Acceptance: 0 diffs for the 500-case dump and every patch. Mercury shares the Sun's sign in about half of all charts,
so 1–1 ties (Sun against Venus or a waxing Moon) occur in random cases and the tie patches are exercised.

---

## 4. Tests (E10a)

External vectors (`test/fixtures/external/E10a.json`, 23 vectors):

| Id | Rule | Source | Expected |
|---|---|---|---|
| E10a-NAT-01 | §1.2–1.3, ORC-B1 | RAMAN Standard Horoscope (Ex. 1, 18, 55, 59) | Ravi, Kuja, Budha, Sani Papa; Chandra, Guru, Sukra Subha (Ex. 18). Mercury malefic with only the Sun in Libra, under both `mercuryRule` values and without nodes |
| E10a-NAT-02 | §1.3 | AIFAS-SB pp. 2, 19, 38 | Me malefic (Su, Ke in Capricorn); Moon published benefic is DISPUTED (Q1) |
| E10a-NAT-03 | §1.3 tie, §1.4 | VPJ via PYJ | Me with Ju (8′) and Sa (4°10′): nearest → benefic + warning `decidedBy: Ju`; tie rules benefic/malefic; anyMalefic → malefic |
| E10a-NAT-04 | §1.1 polar | DRIK + TAD (Tromsø, 2025-12-07 06:30 UT, polar night) | natures present; Mo malefic (Krishna Tritiya); Me malefic, coTenants [Su, Ma, Ve] |
| E10a-NAT-05 | §1.2 nodes | BPHS 3.11, PVR §13.2 | Ra, Ke malefic |
| E10a-FN-01..12 | §2.4 | BPHS-S1, BPHS-SKT, BPHS-G | every table cell, its kind and verse; named rājayoga-kārakas and killers; graded planets the verse qualifies (`qualifiedNamed`: Ar Ju 34.21, none elsewhere); `flags.maraka`, `flags.kendradhipati`; PVR Table 30 and Raman (via PYJ) as contrast |
| E10a-FD-01 | §2.6 yogakaraka | PVR Table 30, Santhanam notes | Ta Sa, Cn Ma, Le Ma, Li Sa, Cp Ve, Aq Ve |
| E10a-FD-02 | R3, R4/R6, R5 | Santhanam note 4, note 8 | Ge Sa auspicious (8+9), Li Ju malefic (3+6), Ar Ma derived auspicious |
| E10a-FD-03 | R7, R8 | PVR §13.2, Santhanam notes 1–2 | Ge Ju, Pi Me malefic; Ta Ma neutral |
| E10a-FD-04 | R1, R9 | 34.7, 34.40, 34.5, LP 8 | Cp Su, Sg Mo, Ge Mo, Le Mo neutral |
| E10a-BD-01 | §2.6 badhaka | PVR §13.3, Table 31 | the 12 bādhakas |
| E10a-MK-01 | §2.6 maraka, §2.7 | BPHS 44.2–5, Santhanam notes | Ar Ve, Aq Su, Cp Sa maraka with trace lines |

Unit tests (COMPUTED by hand from this spec; no external source exists):
- **Equidistant tie:** Mercury Ar 15°, Sun Ar 10°, Venus Ar 20°, every other graha outside Aries (d = 5 exactly for both) → benefic,
  `mercury-tie-nearest-equidistant`, `tieBreakUsed` true, warning with `decidedBy: null`.
- **Moon at e = 180:** Sun 10°, Moon 190° → Moon malefic.
- **Moon within rounding behind the Sun:** Sun 100°, Moon 100° − 2^−46 (the next double below 100) → e = norm360(−2^−46) = 0 → Moon benefic,
  `moon-paksha`. This pins §0 `norm360`: the bare `x − 360·floor(x/360)` gives e = 360.0 and a malefic Moon.
- **Sign boundary:** Mercury 29.999999°, Sun 30°, no other graha in Aries → no co-tenant, `mercury-alone`, benefic.
- **Strength unit (§1.2):** Mercury Ar 6.448725733350855°, Venus Ar 3.822439794252385°, Sun Ar 9.075011672449325°,
  every other graha outside Aries, defaults (the §6 step 2 case). Each difference is exact in IEEE double (Sterbenz:
  each pair is within a factor of 2), and exact rational arithmetic gives d(Ve) − d(Su) = 2^−50, so the Sun is nearer:
  Mercury malefic, `mercury-tie-nearest`, decided by the Sun. The `|signedDiff|` form calls them equidistant (benefic,
  `mercury-tie-nearest-equidistant`), so this case tells the two wordings apart. strength.md §B0.3 (read at test
  time) names the same `abs(λg − λMe)`; the Shadbala ±1 form (`planetNatures`) and oracle `strength.py` `natures()`
  give Mercury −1; and on seeded adversarial sets (exact, one-ulp and random-real ties) under all 12 Mercury
  settings, `strength.py` `natures()` equals `functional.py` for Su..Sa.
- **Nodes off:** Mercury with only Rahu, `nodesCountForMercury = false` → coTenants [], `mercury-alone`.
- **Snapshot:** §2.8 grid for L = 0..11 under both bases, including every trace line.
- **Invariants:** `byPlanet` has Su..Sa only; `yogakaraka` ⇒ derived ruleId `34.13-kendra-kona`; silent ⇒
  `conflict` false; derived verdicts never `slightlyAuspicious`.
- **Dispute lines:** each of `disputed Q4`, `Q6`, `Q14`, `Q15` on exactly its §2.7 Result list under both bases; the
  dispute lines are the last trace lines, in Q order; `disputed Q6` only where the Moon's trace has a `kendra-benefic`
  class line; every silent record carries Q6 or Q15; no `graded` or `association` record carries any but Q6. §2.9 has
  a text for every (line, record) pair the engine emits, and none for a pair it does not; the Ar Mo `disputed Q6` text
  is the same under both bases and names the Aries readings (Santhanam's mixed results, Raman's neutral).
- **Qualification (§2.4.3, Q16):** `qualified 34.21 dependence` on Ar Ju only, under both bases, as the first optional
  line, on a `graded` cell; the verdict is unchanged (auspicious, `BPHS 34.20`); §2.9 has its text.
- **Q7 readings:** what the literal reading of 34.28 / 34.30 would change (Cn Sa default, Le Mo `flags.maraka`, the
  killer lines of Cn Su, Cn Sa, Le Mo, Le Sa) holds for the records as computed: Le Mo rules only the 12th, Cn Sa's
  derivation is R4 malefic, Cn Su and Ge Mo rule the 2nd; 34.32 is read split (Vi Ve a killer, Vi Su not).
- **Exclusion (§2.4.1, Q14):** for Gemini and Sagittarius every planet that no other word of the passage grades is
  `excluded` and neutral with ref `BPHS 34.25` / `BPHS 34.37`; Ge Sa and Sg Sa keep their derived verdicts under
  `derived` (auspicious, malefic), and Sg Sa stays a māraka.
- **Polar chart:** a chart at Tromsø on 2025-12-07 has `natures` (9 keys) and `functional` (7 keys). At the E10a-NAT-04
  moment the Lagna is Libra and the Moon waning; her record is auspicious (34.33) and ends with `disputed Q4`,
  `disputed Q6`.

---

## 5. Disagreements and choices

| # | Question | Sources | Choice and reason |
|---|---|---|---|
| Q1 | Moon's natural nature | BPHS 3.11, Santhanam's note to 27.10–11, Raman §117–118 (p. 86) and strength §B0.3: waning Moon malefic (paksha split at e = 180). Raman §53 (p. 38) and AIFAS-SB p. 18 use the aṣṭamī rule (benefic for 84 ≤ e < 264) for the Moon's own Paksha bala; AIFAS-SB p. 38 then calls its Moon (e = 197°26′) benefic. | Paksha split kept (D13; one rule with strength §B0.3, which already keeps the aṣṭamī rule inside Paksha bala, `moonMode`). The AIFAS reading is recorded in E10a-NAT-02 as `contrast`, not as an expected value. A Moon-nature setting would be a strength-unit change (Request E7b); deferred (docs/plan/SCOPE.md, orchestrator ruling 6, 2026-12-08), so no such setting exists and the Paksha split is the only rule. |
| Q2 | Taurus Mercury, 34.23 | Sanskrit "budhas tv alpa-śubha-pradaḥ" (giver of little good); Santhanam "somewhat auspicious"; BPHS-G "somewhat inauspicious". | slightlyAuspicious: the Sanskrit and Santhanam agree; BPHS-G contradicts the word "śubha". |
| Q3 | Aries Mars, 34.19 | "randhreśatve 'pi bhūputro bhavec chubha-sahāyavān" (though 8th lord, helpful to the auspicious); Santhanam's note: favourable, not independently auspicious. PVR Table 30: benefic. | slightlyAuspicious. The verse puts Mars in no nature list and qualifies his good; graded below the outright śubha planets. A conflict with R3 is flagged. |
| Q4 | Planets named only as yoga-givers (Li Mo, Sc Su, Sg Me, Pi Ju) | Each verse names the planet, with a partner it grades śubha, as a maker of (rāja)yoga and puts it in neither nature list; in each pair the planet is the 10th lord and the partner the 9th lord. Readings per cell (Santhanam BPHS-S1; PVR Table 30 and Raman via PYJ; the derivation §2.3): **Li Mo** (34.33 "bhavetāṃ rājayogasya kārakau candra-tatsutau"): Santhanam translates "The Moon and Mercury will cause Rajayoga" (p. 353) and his note does not grade her (it only names Saturn, Mercury and the Moon as the planets whose company eases the three malefics); PVR malefic if waxing, neutral if waning (§13.2); Raman malefic; derived malefic (R7, the static Moon, Q6). **Sc Su** (34.35 "sūryācandramasāv eva bhavetāṃ yogakārakau"): Santhanam "the best yogakarakas" (p. 353); PVR neutral; Raman benefic; derived neutral (R8). **Sg Me** (34.37 "yogo bhāskara-saumyābhyām"): Santhanam "he is declared auspicious" (p. 354); PVR neutral; Raman malefic; derived malefic (R7). **Pi Ju** (34.43 "mahīsuta-gurū yogakārakau"): Santhanam "a very favourable planet (of course next to Mars)" (p. 356); PVR neutral; Raman neutral; derived auspicious (R5). | auspicious, kind `yoga-named`, one reading for all four, so the UI can say why. The four verses name their planets in the same way (34.33 and 34.35 with the same "bhavetāṃ … kārakau"); grading the Libra Moon apart from the Scorpio Sun would rest on the translator's notes, which do not grade cells here (Q6). For Li Mo the reading is this spec's alone: no source consulted grades the Libra Moon auspicious. Every yoga-named record therefore carries `disputed Q4` (§2.7), whose text (§2.9) names the readings and, for Li Mo, that no source grades her so. Li Mo, Sc Su and Sg Me also conflict with the derivation. Not taken: making Li Mo silent, so that the static-Moon derivation (malefic, itself disputed, Q6) would give her verdict while the verse names her a rājayoga-kāraka; `flags.rajayogaKaraka` is true either way. |
| Q5 | Two-house combinations | Santhanam note 4: the moolatrikoṇa house has prime importance; the same note: an evil-house lord that also owns a trine is favourable; LP 6 (trikoṇa lords always good). | "Trikoṇa prevails" (R5 before R6). The moolatrikoṇa reading would explain Ta Ve (Libra, his moolatrikoṇa, is the 6th) but contradicts Santhanam's own note on Cancer Jupiter (34.27–28: the 9th is preferred although the 6th, Sagittarius, is his moolatrikoṇa). The table is normative anyway; the difference shows as a conflict (Ta Ve is the plan's own example). Where no verse grades the cell, the choice decides the default: the moolatrikoṇa reading would make Vi Sa malefic (Aquarius is the 6th) and Cp Sa neutral (Aquarius is the 2nd); both records carry `disputed Q15`, which says so (§5 Q15, §2.9). |
| Q6 | Moon in the kendrādhipatya set | 34.10 lists the Moon statically; Santhanam note 1 says the *increasing* Moon, note 2 "weak Moon … just neutral"; PVR §13.2: waxing Moon malefic, waning Moon neutral for kendra lordship, so Table 30 does not list the Moon for movable Lagnas. For Aries Lagna the verse is silent on the Moon (34.19–22); Santhanam's note there (p. 348): the sage does not discuss her, and as an angular ruler she gives mixed results by association [V BPHS-S1]; Raman (via PYJ) lists the Ar Moon neutral, and his Li and Cp Moon malefic. | Static (34.10), so functional depends on L only. Affects the derivation and the `kendradhipati` flag for Ar Mo, Li Mo and Cp Mo, and the default verdict for Ar Mo (a silent cell: malefic). Li Mo's and Cp Mo's default verdicts come from their verses (34.33 yoga-named, Q4; 34.39 graded pāpa), so under `bphs34-table` only their derivation, class and flag rest on 34.10; under `derived` their verdicts do too. Each of the three records carries the trace line `disputed Q6` (§2.7). Its display text (§2.9) for Ar Mo names the Aries readings (Santhanam's mixed results by association, Raman's neutral), which differ from her "malefic" whatever her phase, so a waxing-Moon Aries chart is not shown a dispute that seems not to touch it; for Li Mo and Cp Mo the text is chosen by the record's ref and says which of these rests on 34.10, so a waning-Moon chart never shows the verdict without the other reading. Not taken: making Ar Mo a graded or `association` cell from Santhanam's note. The note is the translator's, not the verse: Santhanam himself says the sage does not discuss the Moon for Aries, so the cell's ref would be `BPHS 34.<verse>` for a passage that does not name her, and §2.4 keeps the table to the verse words. (A yoga-named cell differs: there a verse word names the planet, and the grade is this spec's reading of that word, marked `disputed Q4`.) A paksha-dependent Moon (PVR) is not taken either: it would make the result depend on the chart, not on L alone (§2.1). |
| Q7 | Killers "by association": Gemini 34.26, Cancer 34.28, Leo 34.30 | Cn, Le: the Sanskrit is singular ("nihantā 'rkasuto 'rkas tu sāhacaryāt phalapradaḥ"; "mārakas tu śaniś candraḥ …") and can read "X kills; Y acts by association". Santhanam and BPHS-G read both planets as killers acting through association. Ge: "śaśī mukha-nihantā 'sau sāhacaryāc ca pākadaḥ" (BPHS-SKT prints मुख-, read मुख्य-, "chief"; checked on the page 2026-12-07). With "ca" (and) the two predicates can stand apart: the Moon is the chief killer outright (`stated`), and gives results by association. Santhanam (pp. 349–350) and BPHS-G both render one qualified statement: the Moon is "the prime killer, but it is dependant on her association" [V]. | Santhanam's reading for all three passages, one rule for the chapter: every killer named with association is `conditional`, and the cells are `association` where graded (Ge Mo, Cn Su, Cn Sa, Le Mo; Le Sa is graded malefic by 34.29). Ge Mo rules the 2nd, so `flags.maraka` is true under either reading; only the qualifier of its trace line (`maraka named 34.26 conditional`; `stated` under the other reading) would change. The literal reading of 34.28 and 34.30 (the first planet named is the killer; the second only gives results by association) would change more: **Cn Sa** (7, 8) would be a killer `stated` but no longer graded by the association predicate, so his cell would be silent and his default the derivation's R4 `34.6-randhra-trimadaya` **malefic** instead of association neutral (no conflict; `disputed Q15` instead; `flags.maraka` true either way as lord of the 7th); **Cn Su** (2) would keep his association cell and lose `maraka named 34.28 conditional` (`flags.maraka` still true as lord of the 2nd); **Le Mo** (12 only) would keep her association cell and lose `maraka named 34.30 conditional`, and with it `flags.maraka`, which rests on that line alone; **Le Sa** (6, 7) would read `maraka named 34.30 stated` (still malefic by 34.29, and a māraka as lord of the 7th). The §2.4.2 counts would become 78 non-silent and 6 silent cells, and the conflicts 15. The same construction recurs in 34.32 ("mārako 'pi kaviḥ sūryaḥ sāhacarya-phala-pradaḥ", Virgo), and there Santhanam splits it: "Venus is a killer as well. The Sun's role will depend on his association" (p. 352; BPHS-G the same), while for 34.28 and 34.30 he makes both planets killers that act through association (pp. 350, 351). This spec follows his reading of all three: Vi Ve is a killer `stated`, and Vi Su is an association cell but no named killer (lord of the 12th only, so no māraka). PVR Table 30 and Raman (via PYJ) list Cn Sa neutral (and Cn Su and Le Mo neutral), which agrees with the association reading and not with the literal reading's malefic Cn Sa. |
| Q8 | Lagna lord + kendra as yogakāraka (Ge/Vi Mercury, Sg/Pi Jupiter) | 34.13 literally makes any trikoṇa+kendra lord a yogakāraka and the Lagna is both; PVR Table 30, Raman (via PYJ) and North Star §2.9 list none for these Lagnas. | Not a yogakāraka: kendra {4,7,10} and trikoṇa {5,9} only. |
| Q9 | Bādhaka co-lords | PVR Table 31 names Saturn & Rahu (Ar) and Mars & Ketu (Cp). | Not flagged: one lord per sign (CAN-006), and nodes are not in `functional.byPlanet`. |
| Q10 | Mercury association rule | North Star §2.9 `mercuryAssociation {basis, countSun, countWaningMoon, countNodes}`; the shipped settings are `mercuryRule`, `mercuryTieRule`, `nodesCountForMercury` (strength §B0.3). | Shipped keys kept (D13). `countSun = false` is not offered; ORC-B1 is covered by E10a-NAT-01 under both `mercuryRule` values. |
| Q11 | Equidistant tie under `nearest` | No source. | Benefic (strength §B0.3), with the info warning; never throw. No external vector exists. |
| Q12 | 8th lord | North Star §2.9: "malefic unless it is also the Lagna lord". BPHS 34.6: good with a trikoṇa, specially harmful with 3/7/11; PVR: functionally neutral (worse than 2/12). | BPHS 34.6 (R3/R4). Lagna-lord cases (Ar Ma, Li Ve) fall under R3 either way. North Star amendment requested (D8 already notes the correction). |
| Q13 | Maraka by occupation, nodes as yogakāraka (34.17), placement-based yogakāraka (34.13 second half) | BPHS 44, 34.13, 34.17 | Out of scope (lordship only). |
| Q14 | "Venus alone" (eka eva): Gemini 34.25, Sagittarius 34.37 | 34.25 "bhauma-jīvāruṇāḥ pāpāḥ eka eva kaviḥ subhaḥ" (BPHS-SKT spelling, = śubhaḥ: Mars, Jupiter and the Sun malefic; Venus *alone* auspicious); 34.37 "eka eva kaviḥ pāpaḥ śubhau bhauma-divākarau" (Venus *alone* malefic; Mars and the Sun auspicious) [V BPHS-SKT]. Santhanam translates both as exclusive: "Venus is the only auspicious planet" (p. 349), "Only Venus is inauspicious" (p. 354); BPHS-G the same ("Sukr is the only auspicious Grah", "Only Sukr is inauspicious"). Santhanam's Gemini note (pp. 349–350): "There is no hint on Saturn's role", and nothing on Mercury; his notes 4 and 8 to 34.2–7 (pp. 342–343): Saturn for Gemini, lord of the 8th and 9th, "is not evil but favourable". His Sagittarius note (p. 354): "none is akin to Venus in giving malefic effects", and "Saturn is straightaway a killer, ruling the 2nd and the 3rd". PVR Table 30 and Raman (via PYJ): Ge Me, Ge Sa, Sg Mo neutral; Sg Sa malefic. The derivation: Ge Me auspicious (R5, the Lagna lord, 34.3), Ge Sa auspicious (R3), Sg Mo neutral (R1), Sg Sa malefic (R6). The chapter's own twin of Ge Me, Sg Ju (Lagna and 4th lord, a natural benefic), is graded "guruḥ samaphalaḥ" (34.38, neutral), and Santhanam explains it by the blemish of the 4th (p. 354). | Exclusion, kind `excluded` (§2.4.1): a planet that no other word of the passage grades is outside the list the verse closes with "eka eva" and is not in its other list either, so it is neutral: Ge Me, Ge Sa (not auspicious); Sg Mo, Sg Sa (not malefic; Saturn stays a named killer, `flags.maraka`). Reason: the table is normative (D8), the verse's own word excludes the derived "auspicious" of Ge Me and Ge Sa and the derived "malefic" of Sg Sa, and every translation consulted renders the exclusion. Ge Me, Ge Sa and Sg Sa conflict with the derivation (§2.5). Ge Sa and Sg Sa carry `disputed Q14` (§2.7): a recorded reading gives them another verdict (Santhanam's notes 4 and 8: Ge Sa favourable; PVR and Raman: Sg Sa malefic). Ge Me and Sg Mo do not: every reading other than the derivation is neutral. Not taken: leaving the four cells silent, which would let the derivation contradict the verse's own word for three of them. |
| Q15 | Default of a cell no verse grades (silent) | The default is the derivation (§2.3, §2.5); no verse word supports it, and for each silent cell a recorded reading differs. **Ar Mo**: Q6. **Ta Ma** (7, 12): derived neutral (R8); Santhanam names Mars only as a killer (p. 349); PVR neutral; Raman benefic. **Vi Sa** (5, 6): derived auspicious (R5); Santhanam (p. 352): "There is no hint in the text about Saturn's role", auspicious by the 5th lordship, but "the stain due to 6th lordship will cause a change in his disposition"; PVR and Raman neutral; the moolatrikoṇa reading of Q5 (Aquarius is the 6th) would make him malefic. **Cp Sa** (1, 2): derived auspicious (R5); Santhanam (p. 355): "Saturn and the Sun are neither very favourable nor very adverse"; PVR and Raman benefic; the moolatrikoṇa reading (Aquarius is the 2nd) would make him neutral (R9). **Aq Su** (7): derived neutral (R8); Santhanam names the Sun only as a killer (p. 355); PVR neutral; Raman benefic. | The derivation, under both bases: a table cell needs a verse word (§2.4), so no other author's grade is adopted. Every silent record carries a dispute line, `disputed Q6` for Ar Mo and `disputed Q15` for Ta Ma, Vi Sa, Cp Sa and Aq Su (§2.7), so the display never shows a silent default without the other readings (§2.9). |
| Q16 | A verse's condition on a graded planet: Aries Jupiter, 34.21 | 34.20 grades Jupiter śubha ("śubhau guru-divākarau"); 34.21 (first half) "pāratantryeṇa jīvasya pāpakarmāpi niścitam" [V BPHS-SKT]. Santhanam (p. 347): "If Jupiter is at the disposal of a malefic, he will surely give inauspicious results"; his note (p. 348): "Even if Jupiter is captured by another adversary, his good results will be stalled". BPHS-G: "If Guru is at the disposal of a malefic, he will surely give inauspicious results". PVR Table 30 and Raman (via PYJ) list Ar Ju benefic, with no condition. The derivation: auspicious (R5, lord of the 9th). | The verdict stays auspicious (34.20): the condition turns on placement (dispositor or association with a malefic), and this spec classifies by lordship only (Q13). The record carries `qualified 34.21 dependence` (§2.4.3, §2.7) under both bases, and §2.9 gives the text shown with it, so the display never shows Jupiter's "auspicious" without the verse's own condition. It is not a dispute line: no reading recorded here contests the verdict. Not taken: testing the condition on the chart (natures by placement are out of scope, see the "Not in scope" line at the head of this spec); grading the cell lower, which would replace the verse's word "śubha" by its exception. |

---

## 6. Review log

- 2026-12-07 (E10a step 1, spec delta): created. VER-F1 done against BPHS-S1 and BPHS-SKT for every verse of ch. 34;
  BPHS-G read for 34.19–44. PVR Tables 30–31 checked on the scan images (leaves 237–239) where legible; Table 30 is
  reflowed and partly unreadable there, so its PYJ transcription is used for contrast only. No expected value in this
  spec or in `E10a.json` comes from this repository's code.
- 2026-12-07 (E10a step 2, TypeScript): `natures.ts` (`computeNatures`, `planetNatures`, `natureTieWarning`,
  `chartNatures`), `functional.ts` (`functionalFor`, the §2.4 tables as data) and `dumpExt/functional.ts` implemented
  to this text; tests in `test/functional/**` read the §2.2–§2.8 tables and lists from this file and assert all 23
  vectors of `E10a.json`. No change to a rule or an expected value. One cross-spec inconsistency found: strength §B0.3
  words the `nearest` tie distance as `|signedDiff(λ, λMe)|`, while §1.3 step 4 pins `abs(λg − λMe)`. They differ in
  the last bit for real inputs (example: λMe = 6.448725733350855, λVe = 3.822439794252385, λSu = 9.075011672449325:
  `abs` makes the Sun nearer by one ulp, the `signedDiff` form calls them equidistant; `natures.test.ts`). The single
  engine implementation follows §1.3, and §1.2 now says so; the strength.md text and oracle `strength.py` `natures()`
  (which uses `signed_diff`) are to be aligned by E7b. Cross-check: `functional-ext` 0 diffs over the 500-case seed-4242
  dump (70 cases carry `NATURE_TIE_BREAK`), and each of the five `oracle/variants/functional.json` patches is 0 diffs
  over the same 500 cases (one patch per batch: a 5 × 500 batch overflows the TypeScript dump runner's single JSON
  string, a harness limit outside this unit).
- 2026-12-07 (E10a step 3, reconcile): `functional-ext` cross-checked TS vs oracle: 500-case seed-4242 dump 0 diffs;
  each of the five §3 patches over the same 500 cases (one patch per batch) 0 diffs; `oracle/variants/run.py` on
  `functional.json` OK. The random cases cannot reach float-level edges, so both sides were also run on 25,000
  adversarial longitude sets (exact and one-ulp ties, conjunct co-tenants, sign boundaries, the Moon one ulp either side
  of the Sun and of e = 180) under all 12 Mercury settings, warning texts included. That found one disagreement: §0
  gave `norm360(x) = x − 360·floor(x/360)`, which in IEEE double returns 360.0 for a negative x within half an ulp of
  360 (λMo = 100 − 2^−46, λSu = 100); the oracle followed that text (e = 360.0, Moon malefic), while the engine,
  strength §B0.3 / oracle `strength.py` and astro-core §1.4 `norm` give e = 0 (Moon benefic; the same `norm` puts
  that instant in Śukla Pratipadā for the tithi). Decided for astro-core §1.4 (one `norm` for the project; §1.2 must
  equal strength §B0.3): §0 and the §1.2 Moon row now say so, §4 has the vector, the oracle's `norm360` was corrected
  and both test suites assert the case. After the fix the adversarial set is 0 diffs over 300,000 comparisons (245
  sets differed before). No rule, verdict or expected value changed. Open for other units: strength §B0.3 still words
  the tie distance as `|signedDiff|` (E7b), and oracle `avastha.py` keeps its own copy of the old §0 formula (E7c).
- 2026-12-07 (E10a step 4, fix round 1 of the adversarial review). (1) Ar Mo: the verse is silent, and the static
  34.10 Moon gives the derived default "malefic", which Santhanam's note to 34.19–22, Raman and PVR (waning Moon) do
  not share. The verdict is kept (the note is not the verse, and a paksha Moon would make the result depend on the
  chart), but every record in which the Moon rules a kendra (Ar Mo, Li Mo, Cp Mo) now carries the trace line
  `disputed Q6` (§2.2, §2.7, §2.8, §2.9 display string, §4 test, §5 Q6). (2) Gemini 34.26: rechecked on BPHS-SKT (it
  prints मुखनिहन्ता, kept verbatim in `E10a.json`, read मुख्य-) and in Santhanam and BPHS-G ("the prime killer, but it is
  dependant on her association"); the `conditional` qualifier is kept and Q7 now covers Gemini with both readings.
  (3) `E10a.json` notes cited Q4/Q5 for Q7/Q4; corrected. (4) The `nearest` distance stays `abs(λg − λMe)`: points
  §7.3 (R2), `points.py`, `yogas.py` and `avastha.py` already follow it, so reverting to `|signedDiff|` would break
  three units to fix one; §1.2 now names strength §B0.3 / `strength.py` as an INT blocker (Request to E7b). On the
  25,000 adversarial longitude sets × 12 Mercury settings, `strength.py` `natures()` and `functional.py` differ in 513
  of 300,000 pairs, every one a Mercury `nearest` tie whose two nearest distances differ by at most 1.4e-14° (below
  the rounding of `norm(d + 180) − 180`). (5) §1.1 no longer claims natures for charts whose sections threw. (6) §2.9
  gained display strings for the killer qualifiers and the dispute line. (7) The oracle's docstring records the two
  changes not made by its own +O agent (step 3 `norm360`, this step's trace line). Cross-check after the change:
  `functional-ext` over the 500-case seed-4242 dump and each of the five §3 patches (one patch per batch) 0 diffs, with
  `disputed Q6` on both sides in exactly the Ar, Li and Cp Lagna cases (37, 41, 40); `oracle/variants/run.py` on
  `functional.json` OK; the 25,000-set adversarial run 0 diffs over 300,000 natures comparisons and the 24
  (Lagna × basis) functional results. Natures rules unchanged.
- 2026-12-07 (E10a step 5, fix round 2 of the adversarial review). (1) "eka eva" (34.25, 34.37): the first VER-F1 pass
  read the nature words but not the closing of the list. 34.25 "eka eva kaviḥ subhaḥ" (Venus alone auspicious) and
  34.37 "eka eva kaviḥ pāpaḥ" (Venus alone malefic) were rechecked on BPHS-SKT, in Santhanam (pp. 349, 354: "Venus is the
  only auspicious planet", "Only Venus is inauspicious") and BPHS-G (the same). New kind `excluded` (§2.4.1, Q14): Ge Me,
  Ge Sa, Sg Mo, Sg Sa become neutral with ref `BPHS 34.25` / `BPHS 34.37` (the default verdicts of Ge Me and Ge Sa change
  from auspicious, of Sg Sa from malefic; Sg Mo stays neutral); 3 new conflicts (16); 5 silent cells remain. Ge Sa and
  Sg Sa carry `disputed Q14` (Santhanam's notes 4 and 8; PVR and Raman). (2) Li Mo: kept auspicious (`yoga-named`) with
  the reason in Q4 (34.33 and 34.35 name their planets alike; treating them apart would grade by a translator's note),
  and Q4 now records, for each yoga-named cell, Santhanam's, PVR's and Raman's readings; every yoga-named record carries
  `disputed Q4`, whose §2.9 text for Li Mo says that no source consulted grades her auspicious. The `disputed Q6` text
  is now chosen by the record's ref: "this verdict follows BPHS 34.10" only where the verdict is derived (Ar Mo; Li Mo
  and Cp Mo under `derived`); for Li Mo and Cp Mo under the table it says the verdict comes from the verse and only the
  derivation and the kendrādhipatya flag rest on 34.10. Q6's rationale no longer contradicts Q4 (a verse word names a
  yoga-named planet; no verse word names the Aries Moon). (3) Silent cells: Q15 records, per cell, the readings that
  differ from the derived default (Vi Sa: PVR and Raman neutral; Ta Ma, Aq Su: Raman benefic; Cp Sa: Santhanam "neither
  very favourable nor very adverse"), and Ta Ma, Vi Sa, Cp Sa, Aq Su carry `disputed Q15`, so every silent default is
  marked (Ar Mo by Q6). (4) §2.7 grammar, §2.8 grid (12 rows), §2.9 texts (12 dispute texts, `excluded` kind strings),
  §4, `E10a.json` FN-02/03/06/07/08/09/10/11/12 (FN-03 and FN-09 cells re-read under the §2.4.1 exclusion row), the
  oracle and both test suites updated; both suites now also require a dispute line wherever a contrast table (PVR,
  Raman) grades a yoga-named, excluded or silent default otherwise, and assert §2.9 has exactly one text per emitted
  (line, record). Natures rules unchanged; no derivation rule changed. Cross-check after the change: all 24 (Lagna ×
  basis) functional results equal between TS and oracle (key order included); `functional-ext` over the 500-case
  seed-4242 dump and each of the five §3 patches (one patch per batch) 0 diffs, with every dispute line and every
  `excluded` cell present on both sides in the matching Lagna cases (base: Ge 37, Sg 46, Li 41 cases); the
  `oracle/variants/run.py` cases (100 × 5 patches) 0 diffs, compared by hand because the runner's TypeScript dump
  step exceeded its own 60 s test timeout under load (the dump itself completed: 500 cases, 0 errors).
- 2026-12-07 (E10a step 6, fix round 3 of the adversarial review: round-2 issues 3–6). (1) BPHS 34.21: its first half
  "pāratantryeṇa jīvasya pāpakarmāpi niścitam", cut with "…" from `E10a-FN-01` since step 1, is restored there and
  rechecked on BPHS-SKT, in Santhanam (translation p. 347, note p. 348) and in BPHS-G ("If Guru is at the disposal of a
  malefic, he will surely give inauspicious results"). It qualifies the Aries Jupiter graded śubha by 34.20. The
  condition turns on placement, so the verdict is unchanged; §2.4.3 gains a table of grades the verse qualifies (Ar Ju
  only: every śloka of 34.19–44 was re-read for another such condition and none was found), §2.7 a first optional
  line `qualified 34.21 dependence` (not a dispute line; the §2.7 rule on graded cells now says so), §2.8 the Ar Ju
  row, §2.9 a "Qualified by the verse" text, §5 a new Q16, and `E10a.json` FN-01..12 an expected `qualifiedNamed` list
  (Ar Ju in FN-01, empty elsewhere). (2) Q7 now lists what the literal reading of 34.28 / 34.30 would change (Cn Sa
  silent, so derived malefic by R4; Le Mo no longer a māraka; the killer lines of Cn Su, Cn Sa, Le Mo and Le Sa; 78 / 6
  cells and 15 conflicts), the 34.32 parallel that Santhanam (p. 352) and BPHS-G split, and that PVR and Raman list Cn
  Sa, Cn Su and Le Mo neutral; FN-04, FN-05 and FN-06 notes say the same. No rule or verdict changed. (3) §2.9
  `disputed Q6`: Ar Mo, the silent cell, now has its own text under both bases, naming Santhanam's mixed results by
  association (p. 348) and Raman's neutral (PYJ `bvr[0]`), which differ from her "malefic" whatever her phase; the two
  ref-keyed texts now cover Li Mo and Cp Mo only; §5 Q6 says so, and the FN-10 notes gain the Q6 pointer for Cp Mo.
  (4) `docs/ARCHITECTURE.md` still calls `natures.ts` "moved unchanged" and `functional.ts` a stub; it is outside this
  unit, so the row and a release-note line are a Request to INT.
  Tests: both suites now also assert the qualification line (table, placement, graded cell, verdict unchanged, §2.9
  text), the three Q6 texts and their keying, the Q7 consequences against the records, and FN-01's 34.21 in full;
  each was mutation-checked (engine or oracle without the line, Ar Mo text removed, 34.21 cut again, a wrong Q7 count:
  every mutation fails the intended suite). Cross-check after the change: all 24 (Lagna × basis) functional results
  equal between TS and oracle (key order included); `functional-ext` over the 500-case seed-4242 dump and each of the
  five §3 patches (one patch per batch) 0 diffs, with `qualified 34.21 dependence` and Ar Mo's `disputed Q6` on both
  sides in all 37 Aries cases of every run.
- 2026-12-07 (E10a step 7, fix round 4: a verifier's finding). §1.2 still called strength §B0.3 and oracle
  `strength.py` `natures()` an "open blocker for INT" (Request to E7b), and the `functional.py` docstring said
  `strength.py` measures the tie distance as `|signedDiff|`. Both were stale: E7b fix round 1 had already changed
  strength §B0.3 to §1.3 step 4's `d(g) = abs(λg − λMe)` (strength.md change F4) and `strength.py` `natures()` to
  `abs(sid[b] - sid["Me"])`, and step 6 left the claim in place without re-checking it. Re-read now: strength.md §B0.3
  (its Mercury row and the `mercuryTieRule = nearest` row) and `strength.py` `natures()`. §1.2 now says the two specs
  are identical; the docstring is corrected; §4 gains the "Strength unit" test, which both suites run (the §B0.3 text
  read at test time; the §6 step 2 one-ulp case, whose expected order d(Ve) − d(Su) = 2^−50 comes from exact rational
  arithmetic; on the oracle side `strength.py` against `functional.py` on 3,000 seeded tie sets × 12 Mercury settings).
  A mutant `strength.natures` with the old `|signedDiff|` distance fails the oracle test (159 checks). On the 25,000
  adversarial sets of step 3 × 12 Mercury settings, `strength.py` `natures()`, `functional.py`, the engine's
  `computeNatures` and its Shadbala ±1 form `planetNatures` now agree in all 300,000 pairs (step 4 found 513 diffs
  between the two oracles). `functional-ext` over the 500-case seed-4242 dump and each of the five §3 patches (one
  patch per batch) 0 diffs, with the same 578 dispute and qualification lines on both sides in the base run. No rule,
  verdict or expected value changed. The historical entries above are left as written.
- 2026-12-08 (orchestrator, integration leftovers): §5 Q1 records docs/plan/SCOPE.md ruling 6 ("Orchestrator rulings
  after the Wave 1 engine integration"): a Moon-nature (Aṣṭamī) setting for natures is deferred, so the Paksha split
  stays the only rule and no setting is offered (strength §C.7a and jaimini-misc §11.3.9 Q11 record the same ruling).
  No rule, verdict or expected value changed.
- 2026-12-09 (ENGINE, Wave 2A close, S2 §12 R15, text only): §2.9's class tokens now read the house sets' names
  (`trishadaya` "triṣaḍāya", `sahacarya` "sāhacarya", `randhra` "randhra"), because the Derivation card writes them
  after the house's own ordinal and the ordinal lists repeated it ("8th 8th", "6th 3rd/6th/11th", QA S2-q1); §0 spells
  the 2/12 set "sāhacarya", the word of BPHS 34.5 ("sāhacaryāt", as Q7 quotes 34.26–34.32). No token id, trace line,
  verdict or engine output changed.
