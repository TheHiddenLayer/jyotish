# Strength: Ashtakavarga, Shadbala, Ishta/Kashta, Bhava Bala — implementation spec

Status: research output for the engine (`docs/spec/*.md` are authoritative for implementation).
Scope: (A) Ashtakavarga per BPHS ch. 66–69 and 72. (B) Shadbala per BPHS ch. 26–27, Ishta/Kashta per ch. 28, Bhava bala per ch. 27 vv. 26–31.
Not in scope: interpretation or prediction.

Labels used in this document:
- **[V]** means verified in this research against the source named in the same row or sentence.
- **UNVERIFIED** means taken from memory or from a secondary source that could not be checked against a primary text. Do not treat it as established.
- **COMPUTED** marks test vectors produced by the throwaway reference implementation described in §D. These check consistency with this spec. They are not published values.
- **PUBLISHED** marks test vectors taken from a book. In this spec every published vector reached us through a third-party transcription, and the provenance is stated for each one.

---

## 0. Conventions (apply to every section)

| Item | Rule |
|---|---|
| Longitude | Sidereal geocentric apparent ecliptic longitude λ in degrees, normalised to [0, 360). `norm360(x) = x - 360*floor(x/360)`. A value of exactly 360 becomes 0. |
| Sign index | `s = floor(λ/30)`, giving 0..11 with Aries = 0. Human-facing sign number = s+1 (Aries = 1). Lower bound inclusive, upper bound exclusive: 30.000000° is Taurus. |
| Degree in sign | `d = λ - 30*s` ∈ [0,30). |
| Odd/even sign | Counted from Aries = 1. **Odd** signs are Ar, Ge, Le, Li, Sg, Aq (s = 0,2,4,6,8,10). **Even** signs are Ta, Cn, Vi, Sc, Cp, Pi. In code: `isOdd(s) = (s % 2 === 0)` with 0-based s. |
| House counting "n-th from X" | Inclusive count. X's own sign is the 1st. Target sign = `(s_X + n - 1) mod 12`. |
| `fold(x)` | `x = norm360(x); return x > 180 ? 360 - x : x`. This implements the classical "if it exceeds 6 signs, subtract from 12 signs" (BPHS 27 vv. 1–2, 7, 10–11) [V, jyotishvidya ch27; Santhanam vol. 1 ch. 27]. |
| Planets | Su, Mo, Ma, Me, Ju, Ve, Sa (index 0..6). Rahu/Ketu receive no Shadbala and contribute no bindus. Their only role here is as occupants (A6) and in Mercury's benefic/malefic test (B0.3). |
| Units | Strength is in **virupas**, also called **shashtiamsas**. 1 rupa = 60 virupas. All internal arithmetic uses IEEE double with **no intermediate rounding**. Display rounds to 2 decimals. |
| Ashtakavarga values | Integers. Bindu = benefic point = "rekha" in Santhanam's rendering. Santhanam's note on ch. 66 says lines (rekhas) mark auspicious places and dots mark inauspicious ones. Engine terminology: **bindu = benefic point = 1**. |
| Divisional charts | The 7 vargas used in Saptavargaja bala are defined in B1.2. They must agree with `docs/spec/vargas.md` defaults. If the two specs conflict, flag it. Do not silently pick one. |

Primary sources consulted (URLs as accessed 2026-12-06):

| Key | Source | Used for |
|---|---|---|
| BPHS-S1 | R. Santhanam (tr.), *Brihat Parasara Hora Sastra* vol. 1, archive.org `BPHSEnglish` ("BPHS - 1 RSanthanam"), ch. 26 p. 254, ch. 27 p. 263, ch. 28 p. 289 — https://archive.org/details/BPHSEnglish | aspects, Shadbala, translator notes |
| BPHS-S2 | R. Santhanam (tr.), *BPHS* vol. 2, same item ("BPHS - 2 RSanthanam"), ch. 66 p. 842, ch. 67 p. 867, ch. 68 p. 875, ch. 69 p. 878, ch. 72 p. ~893 | Ashtakavarga |
| BPHS-G | archive.org e-text `ParasharaHoraSastra` (*BrihatParasharaHoraSastraVedicAstrologyEbook*). The translator is not named on the page. The transliteration style ("Surya, Candr, Rekhaprad") is that of the G.C. Sharma edition. That attribution is **UNVERIFIED**. — https://archive.org/stream/ParasharaHoraSastra/BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt | second rendering of ch. 66–69 |
| BPHS-JV | "Chapter 27. Evaluation of Strengths" and "Chapter 28", jyotishvidya.com, translator not named — https://jyotishvidya.com/ch27.htm, https://jyotishvidya.com/ch28.htm | verse-numbered ch. 27/28 text |
| BJ | Varahamihira, *Brihat Jataka* ch. 9 (Ashtakavarga), tr. M. D. Neely (2007), wisdomlib: 9.2 https://www.wisdomlib.org/hinduism/book/brihat-jataka-by-varahamihira-sanskrit-english/d/doc1501711.html, 9.4 …/doc1501713.html, 9.5 …/doc1501714.html, 9.6 …/doc1501715.html, 9.7 …/doc1501716.html | independent second bindu table |
| SS | *Surya Siddhanta*, tr. E. Burgess (1860), swaveda.com ch. 1 https://www.swaveda.com/texts/surya-siddhanta/1/ and ch. 7 https://www.swaveda.com/texts/surya-siddhanta/7/ | ahargana and year/month lords (1.51–52), planetary war (7.18–23) |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*, ch. 12 (Ashtakavarga), Exercises 18–22, Examples 40–43, Charts 6, 7, 11, 12. The researcher accessed it only through the PyJHora transcription. **Review (2026-12-06): checked against a text extraction of a PDF of the book** (edition whose preface opens "In the last ten years since writing this book…"; extraction at `research/dl/pvr2.txt`). Pages: §12.7 Sodhya Pindas pp. 157–160, §12.8 Controversies pp. 160–162, Exercise answers pp. 164–165. All BAV/SAV/PAV/SoAV/pinda vectors in A8.1–A8.4 equal the printed book values. | published Ashtakavarga vectors |
| PYJ | PyJHora 5.0.6 (PyPI wheel `pyjhora-5.0.6-py3-none-any.whl`, AGPL), `jhora/const.py`, `jhora/horoscope/chart/ashtakavarga.py`, `jhora/horoscope/chart/strength.py`, `jhora/tests/pvr_tests.py`. An open-source Python program that tries to reproduce Jagannatha Hora (JHora). It is **not** JHora itself. | secondary transcriptions; variant flags |
| RAMAN | B.V. Raman, *Graha and Bhava Balas*. **Not accessed.** Every statement attributed to Raman is UNVERIFIED unless a transcription in PYJ corroborates it, and that is said explicitly. | divergences |
| MEEUS | J. Meeus, *Astronomical Algorithms* (2nd ed.), Table 31.A, mean planetary longitudes referred to the mean equinox of date. The coefficients were quoted from memory and then **empirically validated** in §D.3. The citation of the table number is UNVERIFIED. | mean longitudes for Cheshta bala |

---

# PART A — ASHTAKAVARGA

## A1. Benefic-point (bindu) tables, BPHS ch. 66

Definition. For each **target** planet T ∈ {Su..Sa} there are 8 **contributors** C ∈ {Su, Mo, Ma, Me, Ju, Ve, Sa, La}, where La is the Lagna. Each contributor gives one bindu to T's Bhinnashtakavarga (BAV) in each sign that is the n-th sign from C's own sign, for every n in the list `BAV[T][C]` (BPHS 66; Santhanam vol. 2 pp. 854–866; BPHS-G ch. 66 vv. 43–60).

Source verse ranges, identical in BPHS-S2 and BPHS-G: Sun vv. 43–45, Moon vv. 46–48, Mars vv. 49–50, Mercury vv. 51–52, Jupiter vv. 53–55, Venus vv. 56–58, Saturn vv. 59–60.

The text gives the table "by house": for each house 1..12 it lists which contributors are rekha-prada (bindu-giving). The table below is the **DEFAULT** (`strength.ashtakavarga.bavVariant = "bphs"`), transposed to "by contributor". It is a complete machine-readable 0/1 matrix: Hn = 1 means C gives a bindu in the n-th sign from itself.

| target | contributor | H1 | H2 | H3 | H4 | H5 | H6 | H7 | H8 | H9 | H10 | H11 | H12 | count |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Su | Su | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | 8 |
| Su | Mo | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 4 |
| Su | Ma | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | 8 |
| Su | Me | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 7 |
| Su | Ju | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 1 | 0 | 1 | 0 | 4 |
| Su | Ve | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 3 |
| Su | Sa | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | 8 |
| Su | La | 0 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 1 | 6 |
| Su | TOTAL | 3 | 3 | 3 | 4 | 2 | 5 | 4 | 3 | 5 | 6 | 7 | 3 | 48 |
| Mo | Su | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 0 | 1 | 1 | 0 | 6 |
| Mo | Mo | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 1 | 0 | 7 |
| Mo | Ma | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 6 |
| Mo | Me | 1 | 0 | 1 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 8 |
| Mo | Ju | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 7 |
| Mo | Ve | 0 | 0 | 1 | 1 | 1 | 0 | 1 | 0 | 1 | 1 | 1 | 0 | 7 |
| Mo | Sa | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 4 |
| Mo | La | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 4 |
| Mo | TOTAL | 3 | 2 | 7 | 3 | 4 | 5 | 5 | 3 | 2 | 7 | 8 | 0 | 49 |
| Ma | Su | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 5 |
| Ma | Mo | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 3 |
| Ma | Ma | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 7 |
| Ma | Me | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 4 |
| Ma | Ju | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 1 | 4 |
| Ma | Ve | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 4 |
| Ma | Sa | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | 7 |
| Ma | La | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 5 |
| Ma | TOTAL | 3 | 1 | 4 | 2 | 2 | 6 | 2 | 3 | 1 | 5 | 8 | 2 | 39 |
| Me | Su | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 1 | 0 | 1 | 1 | 5 |
| Me | Mo | 0 | 1 | 0 | 1 | 0 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 6 |
| Me | Ma | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | 8 |
| Me | Me | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 8 |
| Me | Ju | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 4 |
| Me | Ve | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 0 | 8 |
| Me | Sa | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | 8 |
| Me | La | 1 | 1 | 0 | 1 | 0 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 7 |
| Me | TOTAL | 5 | 5 | 2 | 5 | 3 | 5 | 2 | 6 | 5 | 5 | 8 | 3 | 54 |
| Ju | Su | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | 9 |
| Ju | Mo | 0 | 1 | 0 | 0 | 1 | 0 | 1 | 0 | 1 | 0 | 1 | 0 | 5 |
| Ju | Ma | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 7 |
| Ju | Me | 1 | 1 | 0 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 1 | 0 | 8 |
| Ju | Ju | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 8 |
| Ju | Ve | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 1 | 1 | 1 | 0 | 6 |
| Ju | Sa | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 4 |
| Ju | La | 1 | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | 1 | 1 | 0 | 9 |
| Ju | TOTAL | 5 | 7 | 3 | 5 | 5 | 4 | 5 | 3 | 5 | 6 | 7 | 1 | 56 |
| Ve | Su | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 3 |
| Ve | Mo | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 9 |
| Ve | Ma | 0 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 1 | 1 | 6 |
| Ve | Me | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 1 | 0 | 1 | 0 | 5 |
| Ve | Ju | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 0 | 5 |
| Ve | Ve | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 0 | 9 |
| Ve | Sa | 0 | 0 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 0 | 7 |
| Ve | La | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 0 | 8 |
| Ve | TOTAL | 3 | 3 | 6 | 5 | 6 | 2 | 0 | 6 | 7 | 3 | 8 | 3 | 52 |
| Sa | Su | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 7 |
| Sa | Mo | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 3 |
| Sa | Ma | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 1 | 1 | 1 | 6 |
| Sa | Me | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 6 |
| Sa | Ju | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 4 |
| Sa | Ve | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 3 |
| Sa | Sa | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 4 |
| Sa | La | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 6 |
| Sa | TOTAL | 2 | 1 | 4 | 2 | 3 | 7 | 1 | 2 | 1 | 4 | 8 | 4 | 39 |

Totals check [V, computed from the matrix above]: Su 48, Mo 49, Ma 39, Me 54, Ju 56, Ve 52, Sa 39. **SAV total = 337.** These totals do not depend on the chart.

Per-house "TOTAL" rows: each TOTAL row above equals the number of contributors that BPHS-S2/BPHS-G list for that house. This was checked house by house for all 7 targets. The two exceptions are the BPHS-literal errata in A2.2.

## A2. Textual variants and how they are resolved

### A2.1 Parashara (BPHS) vs Varahamihira (Brihat Jataka 9.1–9.7)

The two traditions differ in exactly four cells. Count totals are the same either way.

| Cell (target ← contributor) | BPHS ch. 66 (BPHS-S2 and BPHS-G agree) [V] | Brihat Jataka ch. 9 (Neely) [V] | PYJ flag (default) |
|---|---|---|---|
| Moon ← Moon | 1,3,6,7,**9**,10,11 (7 bindus) | 1,3,6,7,10,11 (6) — BJ 9.2 | `p_v_moon_benefic_9_from_moon = True` |
| Moon ← Mars | 2,3,5,6,10,11 (6) | 2,3,5,6,**9**,10,11 (7) — BJ 9.2 | `p_v_moon_malefic_9_from_mars = True` |
| Moon ← Jupiter | 1,**2**,4,7,8,10,11 (7) | 1,4,7,8,10,11,**12** (7) — BJ 9.2 | `p_v_moon_benefic_2_from_jupiter = True`, `p_v_moon_malefic_12_from_jupiter = True` |
| Venus ← Mars | 3,**4**,6,9,11,12 (6) | 3,**5**,6,9,11,12 (6) — BJ 9.6 word-glossary | `p_v_venus_benefic_4_from_mars = True`, `p_v_venus_malefic_5_from_mars = True` |

PYJ's `const.py` labels these six booleans "Parasara-Varahamihira Discrepancy checkboxes". It presents them as mirroring JHora's options. Whether JHora's own defaults match is UNVERIFIED.

**DEFAULT = BPHS** (`bavVariant = "bphs"`). Reasons:
- (a) It is the BPHS text, and two independent translations agree.
- (b) It reproduces every published BAV/SAV value in PVR's book (A8.1–A8.3, 100% cell match). The BJ variant fails on 6 cells of Chart 6 and 6 cells of Chart 7. PVR is the author of JHora.
- (c) PVR §12.8 (pp. 161–162) lists exactly these Parashara-vs-Varahamihira conflicts and says the book "strictly follow[s] Parasara" [V, PVR book text].

Alternative: `bavVariant = "varahamihira"` swaps the four cells to the BJ column.

### A2.2 BPHS-literal errata (both translations)

Two BPHS readings conflict with the totals 54 and 56 and with Brihat Jataka. Both BPHS-S2 and BPHS-G contain them:

| Cell | BPHS literal reading | Standard reading (used in DEFAULT) | Evidence for the standard reading |
|---|---|---|---|
| Mercury, 5th house | contributors "Mercury, **Saturn**, Venus" | "Mercury, **Sun**, Venus". So Me←Su = 5,6,9,11,12 and Me←Sa = 1,2,4,7,8,9,10,11. | BJ 9.4 (Sun 5,6,9,11,12; Saturn/Mars 1,2,4,7,8,9,10,11) [V]. PYJ table [V]. PVR Charts 6/7 reproduce only with the standard reading [V]. |
| Jupiter, 1st and 4th houses | "Lagna, Mars, Sun, Mercury" (Jupiter missing). Jupiter's total would be 54. | Ju←Ju = 1,2,3,4,7,8,10,11, total 56 | BJ 9.5 ("Mars list … in addition to the 3rd from one's own position") [V]. PYJ [V]. PVR charts [V]. |

Setting `bavVariant = "bphsLiteralText"` applies both literal readings on top of "bphs". It exists only for traceability. It makes Ju total 54, so SAV = 335. **Never use it as a default.**

### A2.3 Lagna's own Ashtakavarga and SAV composition

PYJ carries an 8th table (Lagna as target). It is not part of BPHS ch. 66's seven tables (UNVERIFIED that BPHS omits it entirely; we did not find it in the verses read).

**DEFAULT**: SAV = sum of the 7 planetary BAVs only (`savIncludesLagna = false`). This is required to reproduce PVR's SAV values (A8). Setting `savIncludesLagna = true` is reserved and not specified here.

## A3. Algorithms: BAV, SAV, Prastara

```ts
// signs: Record<'Su'|'Mo'|'Ma'|'Me'|'Ju'|'Ve'|'Sa'|'La', 0..11>   (D1 sign of each contributor; La = sign of ascendant)
function prastara(T): number[8][12]        // rows = contributors in CONTRIB order, cols = signs Aries..Pisces
  for each contributor C, for n in BAV[T][C]: P[C][(signs[C] + n - 1) % 12] = 1
function bav(T): number[12] = column sums of prastara(T)             // 0..8 per sign
function sav(): number[12] = Σ_{T∈Su..Sa} bav(T)                       // 0..56 per sign; Σ = 337 always
```

- Rows of the Prastara are displayed in **Kakshya order**: Sa, Ju, Ma, Su, Ve, Me, Mo, La, each covering 3°45′ of a sign. Display-only. The source of this order is **UNVERIFIED**. It affects no computed number.
- BPHS ch. 72 ("Aggregational Ashtakavarga", Santhanam vol. 2 p. ~893) is the basis of SAV. That chapter's verses were not read; SAV-by-summation is corroborated by PVR's published SAVs (A8).
- Invariants. Implementers must assert each of these:
  - Σ bav(T) = {48, 49, 39, 54, 56, 52, 39}[T].
  - Σ sav = 337.
  - 0 ≤ bav(T)[s] ≤ 8.

## A4. Trikona Shodhana (BPHS ch. 67, vv. 1–5) [V BPHS-S2, BPHS-G]

Applied to each planet's BAV separately: 7 rows, never to SAV. Trine groups are (Ar, Le, Sg), (Ta, Vi, Cp), (Ge, Li, Aq), (Cn, Sc, Pi), i.e. sign indices {g, g+4, g+8} for g = 0..3.

```ts
function trikona(row: int[12]): int[12]
  r = copy(row)
  for g in 0..3:
    idx = [g, g+4, g+8]; v = idx.map(i => r[i])
    if (min(v) == 0) continue                                  // v.5: "no shodhana if any of the trikona rasis has no rekha"
    if (v[0] == v[1] && v[1] == v[2]) { idx.forEach(i => r[i] = 0); continue }   // v.5: all equal -> all zero
    m = min(v); idx.forEach(i => r[i] -= m)                    // vv.3-4: subtract the smallest from all three
  return r
```

Santhanam's own example in the chapter: Capricorn 5, Taurus 3, Virgo 2 → 3, 1, 0 [V]. The general rule yields exactly that. The equal-values rule is the general rule's limiting case and is stated separately in the text. PVR §12.7.1 (p. 157) states the same three rules in the same order [V, PVR book text].

Variant (PVR p. 157, footnote 44 [V]): "Some authors suggest that this applies only if there is zero in exactly one rasi. If two rasis have a zero, they suggest making the third one also zero." PVR rejects it and follows Parashara.
- Setting `strength.ashtakavarga.trikona.twoZerosRule ∈ {"noChange" (DEFAULT), "zeroThird"}`.
- With "zeroThird", if exactly two of the three values are 0, the third becomes 0. With one zero there is still no change.
- Vector: (0, 0, 5) → DEFAULT (0, 0, 5); zeroThird (0, 0, 0).

## A5. Ekadhipatya Shodhana (BPHS ch. 68, vv. 1–5)

This step is applied to the Trikona-reduced row of each planet.

Sign pairs with a common lord:

| Lord | Pair |
|---|---|
| Ma | (Ar 0, Sc 7) |
| Ve | (Ta 1, Li 6) |
| Me | (Ge 2, Vi 5) |
| Ju | (Sg 8, Pi 11) |
| Sa | (Cp 9, Aq 10) |

Cancer (Moon) and Leo (Sun) are **never** touched. The text says "The Sun and the Moon own one rasi only (Leo and Cancer), their numbers should be kept unchanged" [V BPHS-S2 v.5; BPHS-G v.5].

Text rules, Santhanam [V], paraphrased with verse anchors:
- (pre) Do it only if **both** signs have a number after trikona. If either is 0, there is no change.
- (1) Both signs without planets, numbers unequal → both get the smaller number.
- (2) Both signs with planets → no change.
- (3) One with a planet and the smaller number, the other empty with the bigger number → "deduct the smaller number from the bigger number". The occupied sign is unchanged.
- (4) Occupied sign has the bigger number → the shodhana is done to the empty sign. The occupied sign is unchanged.
- (5) Both empty and equal → both zero.
- (6) One occupied and the other empty → the empty sign "should be reduced to zero". This elaborates (4).
- The equal case with one sign occupied is **not stated**.

```ts
function ekadhipatya(r: int[12], occupied: bool[12], S): int[12]
  for (a, b) of PAIRS:
    if (r[a] == 0 || r[b] == 0) continue
    if (occupied[a] && occupied[b]) continue
    if (!occupied[a] && !occupied[b]) {
      if (r[a] == r[b]) r[a] = r[b] = 0  else r[a] = r[b] = min(r[a], r[b]); continue }
    [occ, emp] = occupied[a] ? [a, b] : [b, a]
    if (r[emp] < r[occ]) r[emp] = 0
    else if (r[emp] == r[occ]) r[emp] = (S.equalOneOccupied == "emptyToZero") ? 0 : r[emp]
    else r[emp] = (S.emptyGreaterRule == "makeEqual") ? r[occ] : r[emp] - r[occ]
  return r
```

| Setting | DEFAULT | Alternatives | Basis |
|---|---|---|---|
| `strength.ashtakavarga.ekadhipatya.emptyGreaterRule` | `"makeEqual"` (empty := occupied value) | `"subtractOccupied"` (empty := empty − occupied). This is Santhanam's literal "deduct the smaller from the bigger", and his OCR-garbled example appears to apply it (Scorpio 3 vs Aries 1 → 2). | The default is PVR's printed rule 3(b), "If the empty rasi has a higher value, replace the value with the value in the other rasi" (PVR §12.7.2 p. 158; Example 42(c) [V, PVR book text]). PYJ `_ekadhipatya_sodhana` implements the same rule [V source read]. PVR's Chart 7 is reproduced under both rules (non-discriminating). **UNVERIFIED** for JHora itself. |
| `…ekadhipatya.equalOneOccupied` | `"emptyToZero"` | `"noChange"` | PVR's printed rules 3(a)/3(b) do not cover equal values [V, PVR p. 158]. PYJ adds the rule "following secondary references". It is **required** to reproduce PVR's own printed Exercise 22 answer (SoAV and pindas, p. 165): Jupiter rasi pinda 68 with this rule, 92 without [V, §A8.2; re-verified by the reviewer against the book text]. |
| `…ekadhipatya.occupants` | `"planetsLagnaNodes"`: a sign counts as occupied if it holds any of Su..Sa, Rahu, Ketu, **or the Lagna** | `"planetsLagna"`, `"planetsNodes"`, `"planetsOnly"` | Counting the Lagna is **required** to reproduce PVR Chart 7 (Scorpio holds only the Lagna): 14/14 pinda values match with Lagna counted, 11/14 without [V, §A8.2]. Nodes: PYJ counts them. Astrobix (secondary) says they do not block. PVR data is non-discriminating, so this is **UNVERIFIED**. |

Edge cases covered by vectors A8.6: either value zero; both occupied; both empty and equal; both empty and unequal; occupied > empty; occupied < empty (both rule variants); occupied = empty; pair order reversed; Cancer/Leo untouched.

## A6. Shodhya Pinda (BPHS ch. 69, vv. 1–4)

Input: the row after Ekadhipatya (the "Shodhita" BAV) of planet T.

```
RasiPinda(T)   = Σ_{s=0..11} reduced_T[s] × RASI_MULT[s]
GrahaPinda(T)  = Σ_{P∈Su..Sa} reduced_T[sign(P)] × GRAHA_MULT[P]     // value in the sign occupied by P (P's D1 sign)
ShodhyaPinda(T)= RasiPinda(T) + GrahaPinda(T)
```

Several planets in the same sign each count separately in GrahaPinda. Rahu, Ketu and Lagna do not contribute to GrahaPinda.

Rasi multipliers (rasimana):

| Sign | Ar | Ta | Ge | Cn | Le | Vi | Li | Sc | Sg | Cp | Aq | Pi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DEFAULT | 7 | 10 | 8 | 4 | 10 | **5** | 7 | 8 | 9 | **5** | 11 | 12 |

Graha multipliers (grahamana):

| Planet | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| DEFAULT | 5 | 5 | 8 | 5 | 10 | 7 | 5 |

Variant evidence:
- **Virgo.** BPHS-S2 says Virgo = 6 in its text, with a garbled chart reading 6. BPHS-G's chart reads Kanya 6. PVR's printed Table 28 (p. 159) gives Vi = **6** [V, PVR book text; PYJ `RASIMANA_PVR` agrees]. However, PVR's own printed Exercise 22 pindas (p. 165) reproduce only with **Virgo = 5**: with 6, only 1 of the 7 shodhya-pinda triples matches (§A8.2 [V, re-verified]). Horosoft and Astrobix, cited in PYJ, give 5.
  - DEFAULT 5. Setting `strength.ashtakavarga.rasiMultiplier.virgo ∈ {5, 6}`.
- **Capricorn.** BPHS-S2's verse text says 6, but its chart and worked example use 5. BPHS-G is likewise inconsistent.
  - DEFAULT 5, as in the worked example. Setting `…rasiMultiplier.capricorn ∈ {5, 6}`.
- **Graha multipliers.** The verse text in both translations reads 6 for Su/Mo/Me/Sa, while both chakras (tables) and Santhanam's worked examples use 5. Mars appears as "3" in BPHS-G's verse text, an OCR garble; it is 8 in the tables.
  - DEFAULT is the table values above.
  - Setting `…grahaMultiplierSet ∈ {"table", "verseText"}`. "verseText" means Su = Mo = Me = Sa = 6, Ma = 8, Ju = 10, Ve = 7.
  - The PVR graha pindas (A8.2) all match the table values [V].

---

## A8. Ashtakavarga test vectors

Inputs are sign placements only. Sign indices use Aries = 1 in these tables.

### A8.1 PUBLISHED — PVR Chart 6 (Exercises 19–20), via PYJ transcription

Occupants: Ar Ke, Ve · Ge Ma, Su, Me · Le Sa, Ju · Vi **Lagna** · Li Ra · Pi Mo.

| BAV | Ar | Ta | Ge | Cn | Le | Vi | Li | Sc | Sg | Cp | Aq | Pi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Su | 5 | 3 | 5 | 3 | 4 | 4 | 2 | 3 | 5 | 4 | 5 | 5 |
| Mo | 3 | 2 | 5 | 3 | 6 | 3 | 4 | 5 | 5 | 5 | 3 | 5 |
| Ma | 4 | 3 | 4 | 3 | 4 | 3 | 2 | 5 | 1 | 3 | 3 | 4 |
| Me | 7 | 4 | 7 | 4 | 4 | 3 | 4 | 4 | 4 | 3 | 6 | 4 |
| Ju | 4 | 3 | 5 | 6 | 3 | 7 | 4 | 3 | 5 | 6 | 5 | 5 |
| Ve | 8 | 7 | 4 | 3 | 3 | 2 | 4 | 6 | 4 | 4 | 4 | 3 |
| Sa | 3 | 3 | 4 | 3 | 2 | 3 | 2 | 3 | 4 | 5 | 3 | 4 |
| **SAV** | 34 | 25 | 34 | 25 | 26 | 25 | 22 | 29 | 28 | 30 | 29 | 30 |

Prastara for Chart 6, Sun's and Mercury's rows. The full 7×8×12 Prastara for this chart is reproduced exactly by A3 [V].

| Sun's Prastara | Ar | Ta | Ge | Cn | Le | Vi | Li | Sc | Sg | Cp | Aq | Pi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Su | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 |
| Mo | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 0 |
| Ma | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 |
| Me | 1 | 1 | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 1 | 1 |
| Ju | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 |
| Ve | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 |
| Sa | 1 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 |
| La | 0 | 0 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 0 |

| Mercury's Prastara | Ar | Ta | Ge | Cn | Le | Vi | Li | Sc | Sg | Cp | Aq | Pi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Su | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 1 | 0 |
| Mo | 1 | 0 | 1 | 0 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 0 |
| Ma | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 1 | 1 |
| Me | 1 | 1 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 1 | 1 |
| Ju | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| Ve | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 0 |
| Sa | 1 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 |
| La | 1 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 1 | 0 |

### A8.2 PUBLISHED — PVR Chart 7 (Exercise 22), via PYJ transcription

Occupants: Ar Sa, Mo, Ra · Li Ke, Ju · Sc **Lagna** · Sg Me, Ma · Cp Su · Aq Ve.

| BAV | Ar | Ta | Ge | Cn | Le | Vi | Li | Sc | Sg | Cp | Aq | Pi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Su | 4 | 2 | 3 | 4 | 6 | 5 | 5 | 3 | 2 | 6 | 6 | 2 |
| Mo | 6 | 3 | 5 | 3 | 5 | 5 | 6 | 3 | 3 | 4 | 4 | 2 |
| Ma | 3 | 2 | 3 | 4 | 2 | 5 | 4 | 3 | 3 | 4 | 3 | 3 |
| Me | 4 | 6 | 4 | 3 | 4 | 7 | 4 | 5 | 6 | 3 | 5 | 3 |
| Ju | 4 | 4 | 3 | 5 | 6 | 5 | 6 | 4 | 6 | 4 | 3 | 6 |
| Ve | 3 | 5 | 5 | 4 | 6 | 2 | 3 | 6 | 5 | 2 | 7 | 4 |
| Sa | 3 | 2 | 2 | 3 | 5 | 6 | 3 | 4 | 1 | 3 | 6 | 1 |
| **SAV** | 27 | 24 | 25 | 26 | 34 | 35 | 31 | 28 | 26 | 26 | 34 | 21 |

Published Sodhita Ashtakavarga (SoAV, after trikona and ekadhipatya), PVR p. 165 [V, PVR book text]:

| SoAV | Ar | Ta | Ge | Cn | Le | Vi | Li | Sc | Sg | Cp | Aq | Pi |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Su | 2 | 0 | 0 | 2 | 4 | 3 | 2 | 1 | 0 | 4 | 3 | 0 |
| Mo | 3 | 0 | 1 | 1 | 2 | 1 | 2 | 1 | 0 | 1 | 0 | 0 |
| Ma | 1 | 0 | 0 | 1 | 0 | 3 | 1 | 0 | 1 | 2 | 0 | 0 |
| Me | 0 | 3 | 0 | 0 | 0 | 4 | 0 | 2 | 2 | 0 | 1 | 0 |
| Ju | 0 | 0 | 0 | 1 | 2 | 1 | 3 | 0 | 2 | 0 | 0 | 0 |
| Ve | 0 | 3 | 2 | 0 | 3 | 0 | 0 | 2 | 2 | 0 | 4 | 0 |
| Sa | 2 | 0 | 0 | 2 | 4 | 4 | 1 | 3 | 0 | 1 | 4 | 0 |

Published pindas (PVR p. 165 [V, book text]; also PYJ `sp_e_book`):

| | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| Rasi pinda | 152 | 85 | 52 | 95 | 68 | 154 | 162 |
| Graha pinda | 81 | 55 | 43 | 33 | 56 | 54 | 63 |
| Shodhya pinda | 233 | 140 | 95 | 128 | 124 | 208 | 225 |

All 21 pinda values and all 7 SoAV rows are reproduced with the DEFAULT settings: Virgo = 5, Lagna counts as occupant, equal-with-one-occupied → 0 [V, script §D.1; independently re-verified in review, `research/rev_strength/chk7.py`]. With the Lagna counted, node occupancy does not change any row (non-discriminating). Without the Lagna, only 4 of 7 SoAV rows match.

Sensitivity, i.e. how many of the 14 rasi + graha pinda values match:

| Settings | Matches out of 14 |
|---|---|
| Virgo = 6 (any occupancy rule) | 8 |
| Lagna not counted as occupant | 11 |
| `equalOneOccupied = noChange` | 13 (Ju becomes 92) |

### A8.3 PUBLISHED — PVR Chart 12 (Exercise 21), SAV only, via PYJ

Occupants: Ar Ke · Ta Ve · Vi Lagna · Li Ra · Sc Ma, Ju · Sg Su, Me · Cp Mo · Pi Sa.

SAV (Ar..Pi): **24, 25, 31, 28, 27, 39, 33, 29, 26, 22, 28, 25** (Σ 337). Reproduced [V].

### A8.4 PUBLISHED — PVR Examples 40, 41 and 43 (Mercury's BAV of Chart 6, shown as Chart 11)

Input row (Ar..Pi) = 7,4,7,4,4,3,4,4,4,3,6,4.

| Step | Expected |
|---|---|
| After trikona (Example 40, p. 157) | 3,1,3,0,0,0,0,0,0,0,2,0 |
| Ekadhipatya (Example 41, p. 158) | No change (every pair has a zero) |
| Rasi pinda (Example 43, p. 160) | 3·7 + 1·10 + 3·8 + 2·11 = **77** |
| Graha pinda (Example 43) | Su, Ma, Me in Ge (3 each); Ve in Ar (3); Mo in Pi (0); Ju, Sa in Le (0): 5·3 + 8·3 + 5·3 + 7·3 = **75** |
| Shodhya pinda (Example 43) | **152** |

Reproduced [V]. Example numbers and pages were corrected in review against the book text.

### A8.4b PUBLISHED — PVR Example 42 (p. 158–159), hypothetical Ekadhipatya cases [V, PVR book text]

Pair (Ta, Li), values after trikona:

| Case | Ta | Li | Expected (Ta, Li) | Rule |
|---|---|---|---|---|
| (a) | 4, Ma in Ta | 2, Ju and Sa in Li | (4, 2) | both occupied |
| (b) | 4, Ma in Ta | 2, empty | (4, 0) | empty lower → 0 |
| (c) | 4, empty | 2, Ju and Sa in Li | (2, 2) | empty higher → made equal (`makeEqual`) |
| (d) | 4, empty | 2, empty | (2, 2) | both empty, unequal → lower |
| (e) | 2, empty | 2, empty | (0, 0) | both empty, equal → 0 |

No published case discriminates `emptyGreaterRule`. In case (c), "subtractOccupied" also gives Ta = 4 − 2 = 2. The text of PVR rule 3(b), not the example, is what supports the `makeEqual` default.

### A8.5 Variant check: Varahamihira — COMPUTED

With `bavVariant = "varahamihira"`, Chart 6 differs from the published table in Moon cells (Cn, Vi, Sc, Aq) and Venus cells (Vi, Li). Chart 7 differs in Moon cells (Le, Vi, Sc, Sg) and Venus cells (Ar, Pi). Totals stay 337 in both charts. These mismatches are themselves a test: the variant switch must change exactly these cells.

### A8.6 Unit vectors for the shodhana branches — COMPUTED

Trikona, as (Ar, Le, Sg) → result:

| Input | Output | Rule exercised |
|---|---|---|
| (0, 3, 5) | (0, 3, 5) | zero present |
| (4, 4, 4) | (0, 0, 0) | all equal |
| (5, 3, 2) | (3, 1, 0) | general case |
| (7, 4, 4) | (3, 0, 0) | general case with a tie at the minimum |
| (1, 1, 2) | (0, 0, 1) | general case |
| (2, 9, 9) | (0, 7, 7) | general case |

Ekadhipatya, using the Mars pair (Ar, Sc). Inputs are values after trikona; "occ" means occupied.

| Case | Ar | Sc | Default result (Ar, Sc) | `emptyGreaterRule = subtractOccupied` |
|---|---|---|---|---|
| either zero | 3 empty | 0 empty | (3, 0) | (3, 0) |
| both occupied | 5 occ | 2 occ | (5, 2) | (5, 2) |
| both empty, equal | 4 empty | 4 empty | (0, 0) | (0, 0) |
| both empty, unequal | 5 empty | 2 empty | (2, 2) | (2, 2) |
| occ > empty | 5 occ | 2 empty | (5, 0) | (5, 0) |
| occ < empty | 2 occ | 5 empty | (2, 2) | (2, 3) |
| occ = empty | 3 occ | 3 empty | (3, 0) | (3, 0) |
| empty listed first | 6 empty | 1 occ | (1, 1) | (5, 1) |

Cancer 4, Leo 2 with nothing occupied → unchanged (4, 2).

### A8.7 Real-chart vectors — COMPUTED

These use the same instants as Shadbala charts V1 and V2 (§B12). Settings are DEFAULT. Occupancy includes Lagna and the nodes.

#### AV-V1 (same instant as V1): sign numbers (Aries=1): Su 4, Mo 4, Ma 3, Me 4, Ju 7, Ve 4, Sa 4, Ra 2, Ke 8, La 2

| row | Ar | Ta | Ge | Cn | Le | Vi | Li | Sc | Sg | Cp | Aq | Pi | sum | Rasi pinda | Graha pinda | Shodhya pinda |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BAV Su | 6 | 4 | 4 | 4 | 4 | 3 | 3 | 1 | 4 | 4 | 5 | 6 | 48 | | | |
| BAV Mo | 6 | 6 | 0 | 5 | 2 | 5 | 5 | 5 | 3 | 5 | 3 | 4 | 49 | | | |
| BAV Ma | 3 | 6 | 2 | 4 | 1 | 5 | 2 | 2 | 5 | 2 | 3 | 4 | 39 | | | |
| BAV Me | 4 | 7 | 4 | 4 | 5 | 4 | 4 | 3 | 5 | 2 | 5 | 7 | 54 | | | |
| BAV Ju | 5 | 6 | 3 | 4 | 6 | 4 | 4 | 6 | 5 | 5 | 2 | 6 | 56 | | | |
| BAV Ve | 3 | 8 | 4 | 4 | 5 | 6 | 3 | 5 | 2 | 1 | 6 | 5 | 52 | | | |
| BAV Sa | 3 | 7 | 2 | 2 | 4 | 3 | 3 | 2 | 4 | 1 | 4 | 4 | 39 | | | |
| SAV | 30 | 44 | 19 | 27 | 27 | 30 | 24 | 24 | 28 | 20 | 28 | 36 | 337 | | | |
| SAV (bavVariant=varahamihira) | 30 | 44 | 19 | 27 | 27 | 30 | 25 | 23 | 28 | 20 | 29 | 35 | 337 | | | |
| Su after trikona | 2 | 1 | 1 | 3 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 5 | 15 | | | |
| Su after ekadhipatya | 2 | 1 | 1 | 3 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 5 | 14 | 120 | 89 | 209 |
| Mo after trikona | 4 | 1 | 0 | 1 | 0 | 0 | 5 | 1 | 1 | 0 | 3 | 0 | 16 | | | |
| Mo after ekadhipatya | 1 | 1 | 0 | 1 | 0 | 0 | 5 | 1 | 1 | 0 | 3 | 0 | 13 | 106 | 77 | 183 |
| Ma after trikona | 2 | 4 | 0 | 2 | 0 | 3 | 0 | 0 | 4 | 0 | 1 | 2 | 18 | | | |
| Ma after ekadhipatya | 2 | 4 | 0 | 2 | 0 | 3 | 0 | 0 | 2 | 0 | 1 | 2 | 16 | 130 | 54 | 184 |
| Me after trikona | 0 | 5 | 0 | 1 | 1 | 2 | 0 | 0 | 1 | 0 | 1 | 4 | 15 | | | |
| Me after ekadhipatya | 0 | 5 | 0 | 1 | 1 | 2 | 0 | 0 | 1 | 0 | 1 | 1 | 12 | 106 | 27 | 133 |
| Ju after trikona | 0 | 2 | 1 | 0 | 1 | 0 | 2 | 2 | 0 | 1 | 0 | 2 | 11 | | | |
| Ju after ekadhipatya | 0 | 2 | 1 | 0 | 1 | 0 | 2 | 2 | 0 | 1 | 0 | 2 | 11 | 97 | 28 | 125 |
| Ve after trikona | 1 | 7 | 1 | 0 | 3 | 5 | 0 | 1 | 0 | 0 | 3 | 1 | 22 | | | |
| Ve after ekadhipatya | 0 | 7 | 1 | 0 | 3 | 1 | 0 | 1 | 0 | 0 | 3 | 1 | 17 | 166 | 8 | 174 |
| Sa after trikona | 0 | 6 | 0 | 0 | 1 | 2 | 1 | 0 | 1 | 0 | 2 | 2 | 15 | | | |
| Sa after ekadhipatya | 0 | 6 | 0 | 0 | 1 | 2 | 1 | 0 | 1 | 0 | 2 | 1 | 14 | 130 | 10 | 140 |

#### AV-V2 (same instant as V2): sign numbers (Aries=1): Su 9, Mo 7, Ma 11, Me 9, Ju 1, Ve 8, Sa 1, Ra 4, Ke 10, La 3

| row | Ar | Ta | Ge | Cn | Le | Vi | Li | Sc | Sg | Cp | Aq | Pi | sum | Rasi pinda | Graha pinda | Shodhya pinda |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BAV Su | 4 | 5 | 1 | 3 | 6 | 5 | 5 | 4 | 5 | 2 | 4 | 4 | 48 | | | |
| BAV Mo | 5 | 3 | 5 | 6 | 4 | 4 | 4 | 3 | 3 | 2 | 5 | 5 | 49 | | | |
| BAV Ma | 5 | 3 | 2 | 1 | 3 | 4 | 4 | 3 | 3 | 2 | 5 | 4 | 39 | | | |
| BAV Me | 4 | 5 | 2 | 4 | 4 | 5 | 4 | 8 | 4 | 4 | 5 | 5 | 54 | | | |
| BAV Ju | 5 | 3 | 5 | 4 | 6 | 6 | 4 | 4 | 5 | 3 | 5 | 6 | 56 | | | |
| BAV Ve | 3 | 3 | 4 | 5 | 6 | 3 | 5 | 5 | 5 | 6 | 6 | 1 | 52 | | | |
| BAV Sa | 3 | 1 | 4 | 3 | 5 | 6 | 3 | 3 | 3 | 2 | 2 | 4 | 39 | | | |
| SAV | 29 | 23 | 23 | 26 | 34 | 33 | 29 | 30 | 28 | 21 | 32 | 29 | 337 | | | |
| SAV (bavVariant=varahamihira) | 29 | 21 | 23 | 26 | 34 | 33 | 30 | 30 | 28 | 21 | 32 | 30 | 337 | | | |
| Su after trikona | 0 | 3 | 0 | 0 | 2 | 3 | 4 | 1 | 1 | 0 | 3 | 1 | 18 | | | |
| Su after ekadhipatya | 0 | 0 | 0 | 0 | 2 | 3 | 4 | 1 | 1 | 0 | 3 | 0 | 14 | 113 | 61 | 174 |
| Mo after trikona | 2 | 1 | 1 | 3 | 1 | 2 | 0 | 0 | 0 | 0 | 1 | 2 | 13 | | | |
| Mo after ekadhipatya | 2 | 1 | 1 | 3 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 2 | 12 | 94 | 38 | 132 |
| Ma after trikona | 2 | 1 | 0 | 0 | 0 | 2 | 2 | 2 | 0 | 0 | 3 | 3 | 15 | | | |
| Ma after ekadhipatya | 2 | 0 | 0 | 0 | 0 | 2 | 2 | 2 | 0 | 0 | 3 | 3 | 14 | 123 | 78 | 201 |
| Me after trikona | 0 | 1 | 0 | 0 | 0 | 1 | 2 | 4 | 0 | 0 | 3 | 1 | 12 | | | |
| Me after ekadhipatya | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 4 | 0 | 0 | 3 | 1 | 11 | 96 | 62 | 158 |
| Ju after trikona | 0 | 0 | 1 | 0 | 1 | 3 | 0 | 0 | 0 | 0 | 1 | 2 | 8 | | | |
| Ju after ekadhipatya | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 2 | 6 | 58 | 8 | 66 |
| Ve after trikona | 0 | 0 | 0 | 4 | 3 | 0 | 1 | 4 | 2 | 3 | 2 | 0 | 19 | | | |
| Ve after ekadhipatya | 0 | 0 | 0 | 4 | 3 | 0 | 1 | 4 | 2 | 3 | 2 | 0 | 19 | 140 | 69 | 209 |
| Sa after trikona | 0 | 0 | 2 | 0 | 2 | 5 | 1 | 0 | 0 | 1 | 0 | 1 | 12 | | | |
| Sa after ekadhipatya | 0 | 0 | 2 | 0 | 2 | 2 | 1 | 0 | 0 | 1 | 0 | 1 | 9 | 70 | 5 | 75 |

---

# PART B — SHADBALA (BPHS ch. 27; aspects ch. 26)

## B0. Shared definitions

### B0.1 Exaltation, debilitation, Moolatrikona (BPHS ch. 3)

Exaltation points are standard. They are corroborated by PYJ `planet_deep_exaltation_longitudes` and its pancha-vargeeya docstring "Sun: 10º Ar, Moon: 3º Ta, Mars: 28º Cp, Mercury: 15º Vi, Jupiter: 5º Cn, Venus: 27º Pi, Saturn: 20º Li" [V source read]. The BPHS ch. 3 verse numbers are UNVERIFIED. Debilitation = exaltation + 180°.

| Planet | Exaltation λ | Debilitation λ | Moolatrikona (sign, degrees [from, to)) |
|---|---|---|---|
| Su | 10 (Ar 10°) | 190 | Le [0, 20) |
| Mo | 33 (Ta 3°) | 213 | Ta [3, 30) |
| Ma | 298 (Cp 28°) | 118 | Ar [0, 12) |
| Me | 165 (Vi 15°) | 345 | Vi [15, 20) |
| Ju | 95 (Cn 5°) | 275 | Sg [0, 10) |
| Ve | 357 (Pi 27°) | 177 | Li [0, 15) |
| Sa | 200 (Li 20°) | 20 | Aq [0, 20) |

The Moolatrikona degree spans are UNVERIFIED in this research; they come from memory of BPHS ch. 3. PYJ's `moola_trikona_of_planets` agrees on the signs only [V]. Some authors give the Moon [4, 30) and Mercury [16, 20) (UNVERIFIED). Setting `strength.common.moolatrikonaRanges` keeps the table above as default.

### B0.2 Natural (naisargika) relationships, BPHS ch. 3

Corroborated by PYJ `_friendly_planets/_neutral_planets/_enemy_planets` [V source read]. BPHS verse numbers UNVERIFIED.

| Planet | Friends | Neutral | Enemies |
|---|---|---|---|
| Su | Mo, Ma, Ju | Me | Ve, Sa |
| Mo | Su, Me | Ma, Ju, Ve, Sa | — |
| Ma | Su, Mo, Ju | Ve, Sa | Me |
| Me | Su, Ve | Ma, Ju, Sa | Mo |
| Ju | Su, Mo, Ma | Sa | Me, Ve |
| Ve | Me, Sa | Ma, Ju | Su, Mo |
| Sa | Me, Ve | Ju | Su, Mo, Ma |

Temporary (tatkalika) relationship. Count n = the house of B counted from A (A's sign is 1st). B is a temporary friend of A if n ∈ {2, 3, 4, 10, 11, 12}. Otherwise (n ∈ {1, 5, 6, 7, 8, 9}) B is a temporary enemy.

Compound (panchadha) relationship = natural + temporary, scored as natural friend +1, neutral 0, enemy −1 and temporary friend +1, enemy −1:

| Score | Relationship |
|---|---|
| +2 | Adhimitra (great friend) |
| +1 | Mitra (friend) |
| 0 | Sama (neutral) |
| −1 | Shatru (enemy) |
| −2 | Adhishatru (great enemy) |

The relationship is always from the point of view of the planet occupying the sign (A) toward the sign lord (B).

Sign lords (0-based sign → lord): Ar Ma, Ta Ve, Ge Me, Cn Mo, Le Su, Vi Me, Li Ve, Sc Ma, Sg Ju, Cp Sa, Aq Sa, Pi Ju.

### B0.3 Benefic or malefic nature (used by Paksha and Drik bala)

| Planet | Nature |
|---|---|
| Ju, Ve | Benefic |
| Su, Ma, Sa | Malefic |
| Mo | Benefic iff waxing. Let e = norm360(λMo − λSu). Waxing iff 0 ≤ e < 180. At e = 180 exactly the Moon is waning. Santhanam's note on ch. 27 vv. 10–11 says "the Moon in the dark half is a malefic" [V BPHS-S1 notes]. |
| Me | Santhanam's note says Mercury is malefic "when conjunct a malefic" [V BPHS-S1 notes]. DEFAULT is PVR's refinement, quoted in PYJ `benefics_and_malefics` docstring [V source read]: count, in Mercury's D1 sign, natural benefics (Ju, Ve, waxing Mo) and natural malefics (Su, Ma, Sa, waning Mo, Rahu, Ketu). If malefics > benefics, Mercury is malefic. If benefics > malefics or none are present, Mercury is benefic. On a tie with both counts > 0, Mercury takes the nature of the co-tenant nearest in longitude (V.P. Jain, as cited in PYJ; UNVERIFIED primary). |

Mercury settings:
- `strength.common.mercuryTieRule ∈ {"nearest", "benefic", "malefic"}`.
- `strength.common.nodesCountForMercury`, default true.
- `strength.common.mercuryRule ∈ {"majority" (default), "anyMalefic"}`. "anyMalefic" is Santhanam's literal reading.

### B0.4 Aspect value (drishti) in virupas (BPHS ch. 26 vv. 6–8 base rules; special aspects from Santhanam's notes, **not** the verses — see "DISPUTED" below) [V BPHS-S1]

Let `a = norm360(λ_aspected − λ_aspecting)`. Each band is lower-inclusive and upper-exclusive.

| a range | Base value D(a) |
|---|---|
| [0, 30) | 0 |
| [30, 60) | (a − 30)/2 |
| [60, 90) | (a − 60) + 15 |
| [90, 120) | (120 − a)/2 + 30 |
| [120, 150) | 150 − a ★ |
| [150, 180) | 2(a − 150) |
| [180, 300) | (300 − a)/2 |
| [300, 360) | 0 |

★ BPHS-S1 vv. 6–8 ("If the difference is in excess of 4 signs deduct it from 5 signs") and Santhanam's Rule 4 ("reduce the angle of aspect from 150") both state this piece [V, review]. It is the unique linear piece that is continuous with its neighbours (30 at 120, 0 at 150), and it is the one in PYJ [V].

Special aspects (DEFAULT `strength.drishti.specialModel = "bphsAdditive"`) are added to the base value. **Source: Santhanam's explanatory notes to ch. 26 ("the following additions may be noted as a simple formula"), not the verses** [V BPHS-S1 p. 257–258]:

| Aspecting planet | Ranges | Added |
|---|---|---|
| Mars | [90, 120) and [210, 240) | +15 |
| Jupiter | [120, 150) and [240, 270) | +30 |
| Saturn | [60, 90) and [270, 300) | +45 |

Santhanam's notes give these additions. Mars's second range is OCR-garbled there ("240–249"). The geometric 8th-house range [210, 240), which also gives Mars a full 60 at 210°, is used; PYJ uses the same.

Results:
- The special aspects give exactly 60 at 90°/210° (Mars), 120°/240° (Jupiter) and 60°/270° (Saturn).
- The function is discontinuous at the upper edges of the special ranges. This is intentional and classical.
- Rahu and Ketu have no aspect value here.

**DISPUTED (review): verse model vs notes model.** The BPHS **verses** 9–12 of ch. 26 do not add 15/30/45. They give replacement piecewise formulas for Saturn, Mars and Jupiter. BPHS-S1 (Santhanam) and BPHS-G (Sharma-style e-text) agree on the wording [V, both texts read in review]. Only Santhanam's *notes* give the additive model.
- Positions: the DEFAULT stays `"bphsAdditive"`. It is Santhanam's own simplification and Raman's method. It is what PYJ's default `__drik_bala_calc_1` computes, and the Raman-example Drik values are reproduced with it (§B12.4).
- Opposing position: `"bphsVerse"` is the literal Parashara text.
- Neither JHora's choice nor Raman's book was checked.

Alternative `strength.drishti.specialModel = "bphsVerse"`. Base D(a) is as above, **replaced** (not added to) in these ranges, with a = norm360(aspected − aspecting):

| Aspecting | Range of a | Value | Verse wording (BPHS-S1) |
|---|---|---|---|
| Sa | [30, 60) | 2(a − 30) | v. 9–10 "above 1 sign, multiply the degrees … by 2" |
| Sa | [60, 90) | 60 − (a − 60)/2 | "above 2 signs, the degrees … halved and deducted from 60" |
| Sa | [240, 270) | (a − 240) + 30 | "exceeds 8 signs, add to the degrees … 30" |
| Sa | [270, 300) | 2(300 − a) | "above nine signs, the degrees to elapse be doubled" |
| Ma | [60, 90) | 1.5(a − 60) + 15 | v. 11 "above 2 Rasis, the degrees … increased by half of it … and superadd 15" |
| Ma | [90, 120) | 60 − (a − 90) | "3 Rasis &c … degrees … reduced from 60" |
| Ma | [180, 210) | 60 | "If the sum is 6 signs, one Rupa" (the range [180, 210) is the reviewer's reading of "6 signs") |
| Ma | [210, 240) | 60 − (a − 210) | "7 Rasis &c … reduced from 60" |
| Ju | [90, 120) | (a − 90)/2 + 45 | v. 12 "3 Rasis &c or 7 Rasis &c, halve the degrees … and increase it by 45" (BPHS-G prints "15", inconsistent with the 60 peak; 45 adopted) |
| Ju | [210, 240) | (a − 210)/2 + 45 | same |
| Ju | [120, 150) | 60 − (a − 120) | "4 Rasis &c or 8 Rasis &c, the degrees … subtracted from 60" |
| Ju | [240, 270) | 60 − (a − 240) | same |

Properties:
- Saturn's and Mars's curves are continuous.
- Jupiter's curve jumps at 150 (30 → 0) and at 270 (30 → 15). This is literal and intended.

Unit vectors for `"bphsVerse"` are in §B12.1b (COMPUTED by the reviewer).

`"pvrOverride"` is a third, smooth peak model coded in PYJ `__drik_bala_calc_1_pvr`. It is **not** the verse model:
- Mars [90, 120) is 45 + (a − 90)/2, against the verse's 60 − (a − 90).
- It adds Ma/Ju [120, 150) = 2(150 − a).
- It omits Sa [240, 270), Ma [60, 90) and Ma [180, 210).

Its own source is UNVERIFIED. It is documented only so the setting key exists; prefer `"bphsVerse"` for a literal BPHS reading.

---

## B1. Sthana bala (positional) = Uchcha + Saptavargaja + Ojayugmarasyamsa + Kendradi + Drekkana

### B1.1 Uchcha bala (BPHS 27 vv. 1–2) [V BPHS-JV]

`uchcha = fold(λ − debilitation)/3`, range 0..60.

### B1.2 Saptavargaja bala (BPHS 27 vv. 2–4) [V BPHS-JV, BPHS-S1]

Vargas used: D1, D2 (Hora), D3 (Drekkana), D7 (Saptamsa), D9 (Navamsa), D12 (Dvadasamsa), D30 (Trimsamsa). Each varga contributes one score. Sum the 7 scores.

```ts
for each varga V in [D1,D2,D3,D7,D9,D12,D30]:
  vs = V.sign(λ); L = lord(vs)
  if (V == D1 && inMoolatrikona(P, λ))            score = 45     // degree-based MT, D1 only (DEFAULT)
  else if (L == P)                                 score = 30     // own sign ("swavarga")
  else score = POINTS[compound(P, L)]                              // compound relation P -> L; temporary part from D1 signs (DEFAULT)
```

| Compound relation | BPHS (DEFAULT) [V BPHS-JV, BPHS-S1] | Raman (`saptavargaPoints = "raman"`) |
|---|---|---|
| Moolatrikona | 45 | 45 |
| Own | 30 | 30 |
| Adhimitra | 20 | 22.5 |
| Mitra | 15 | 15 |
| Sama | 10 | 7.5 |
| Shatru | 4 | 3.75 |
| Adhishatru | 2 | 1.875 |

The Raman column is UNVERIFIED against the book. It is corroborated indirectly: PYJ codes these values, and PYJ's Raman-example transcription (§B12.4) is reproduced exactly with them.

Settings:
- `strength.shadbala.saptavargaja.points ∈ {"bphs", "raman"}`.
- `…moolatrikonaScope ∈ {"d1Degrees" (DEFAULT), "d1Sign", "allVargasSign"}`. In "d1Sign", the whole MT sign counts as MT in D1. This is PYJ's behaviour [V source]. In "allVargasSign", the MT sign counts as MT in every varga.
- `…temporalBasis ∈ {"d1" (DEFAULT), "eachVarga"}`. "d1" is PYJ `_sapthavargaja_bala1`; saravali.github.io (secondary) notes both opinions exist. "eachVarga" computes the temporary relationship from the planets' signs in the same varga.

Varga sign functions. These are the Parashari defaults (BPHS ch. 6) and must equal `vargas.md`. Here s = D1 sign (0-based), d = degree in sign, `isOdd(s) = s%2==0`.

| Varga | Definition |
|---|---|
| D1 | s |
| D2 | If isOdd(s): d < 15 → Leo (4), else Cancer (3). If even: d < 15 → Cancer, else Leo. So the lord is always Sun or Moon. |
| D3 | (s + 4·floor(d/10)) mod 12 |
| D7 | k = floor(7d/30) (integer-safe), clamped to 6. If isOdd(s): (s + k) mod 12, else (s + 6 + k) mod 12. |
| D9 | floor(λ / (10/3)) mod 12. Use `floor(3λ/10)` to avoid float error at boundaries. |
| D12 | (s + floor(d/2.5)) mod 12. Use `floor(2d/5)`. |
| D30 | Odd signs: [0,5) Ar, [5,10) Aq, [10,18) Sg, [18,25) Ge, [25,30) Li. Even signs: [0,5) Ta, [5,12) Vi, [12,20) Pi, [20,25) Cp, [25,30) Sc. |

Correctness evidence: with Raman points, the 7-varga sums for Raman's example equal the transcription exactly for all 7 planets (90, 48.75, 90, 135, 71.25, 116.25, 97.5) [V, §B12.4]. This exercises D2, D7, D30 and the compound relations.

### B1.3 Ojayugmarasyamsa bala (BPHS 27 v. 4½) [V BPHS-JV]

For each of the D1 sign and the D9 sign:
- Mo and Ve get 15 if the sign is even.
- Every other planet gets 15 if the sign is odd.

Sum of the two: 0, 15 or 30.

### B1.4 Kendradi bala (BPHS 27 v. 5) [V BPHS-JV]

h = house of the planet counted from the Lagna. Kendra (1, 4, 7, 10) → 60. Panaphara (2, 5, 8, 11) → 30. Apoklima (3, 6, 9, 12) → 15. The verse states "quarter rupa" for apoklima; 60 and 30 follow by proportion.

Setting `strength.shadbala.kendradi.houseBasis`:
- DEFAULT `"rasi"`: whole-sign count from the Lagna sign. PYJ uses this, and the Raman-example transcription matches it [V].
- Alternative `"bhava"`: the planet's Sripati bhava (B9.1). Raman is often said to use the bhava chart (UNVERIFIED).
  This is always Sripati. It does not follow `strength.bhavaBala.bhavaSystem`, whose alternatives apply to Bhava
  bala only (Review log, implementation review I1).

### B1.5 Drekkana bala (BPHS 27 v. 6)

k = floor(d/10), giving 0, 1, 2.

| Gender | Planets | BPHS (DEFAULT) | Raman (`drekkanaOrder = "raman"`) |
|---|---|---|---|
| Male | Su, Ma, Ju | k = 0 → 15 | k = 0 → 15 |
| Female | Mo, Ve | k = 1 → 15 | k = 2 → 15 |
| Neuter | Me, Sa | k = 2 → 15 | k = 1 → 15 |

BPHS-S1 v. 6 reads "male in the 1st, female in the 2nd, eunuch in the 3rd"; its note classes Venus and Moon female and Saturn and Mercury eunuch [V]. BPHS-JV agrees. saravali.github.io (secondary) also says Moon/Venus get 15 in 10–20°.

The Raman order is coded in PYJ (`dreshkon_bala_list = [(Su,Ma,Ju),(Me,Sa),(Mo,Ve)]`) and matches the Raman-example transcription: Venus at Vi 21° gets 15 and Moon at Aq 11° gets 0 [V]. Attribution to Raman's book is UNVERIFIED.

## B2. Dig bala (BPHS 27 vv. 7–7½) [V BPHS-JV]

Each planet has a point of zero strength:

| Planets | Zero point |
|---|---|
| Su, Ma | 4th house point (Nadir, IC) |
| Ju, Me | 7th house point (Descendant) |
| Mo, Ve | 10th house point (Meridian, MC) |
| Sa | Ascendant |

`dig = fold(λ − zeroPoint)/3`, range 0..60.

Setting `strength.shadbala.dig.reference`:
- DEFAULT `"cusps"`: Asc and MC from Swiss Ephemeris `swe_houses_ex` (sidereal), Desc = Asc + 180, IC = MC + 180. These are also the Sripati 1st and 10th bhava madhyas.
- Alternative `"equalHouse"`: MC := Asc − 90, IC := Asc + 90.

PYJ divergence (do not copy): `_dig_bala` computes `abs(zero − λ)/3` **without folding**. That yields values above 60, for example Mars 64.30 in the Raman example (§B12.4). This is a defect.

## B3. Kala bala = Natonnata + Paksha + Tribhaga + Abda + Masa + Vara + Hora + Ayana + Yuddha

### B3.1 Natonnata (Divaratri) bala (BPHS 27 vv. 8–9) [V BPHS-JV, BPHS-S1]

The text: "Unnata = difference between midnight and apparent birth time (in ghatis); Nata = 30 − Unnata; Natha bala of Mo, Ma, Sa = 2 × Nata; Unnatha bala of Su, Ju, Ve = 60 − Natha; Mercury always 60."

Exact closed form. Let H be the Sun's local hour angle in degrees, in (−180, 180], with 0 at upper transit:
- Time from apparent midnight = 12 − |H|/15 hours.
- Unnata = 2.5·(12 − |H|/15) ghatis.
- Nata = |H|/6 ghatis.

Therefore:

```
H = norm180( 15*GAST_hours + geoLon_east_deg − RA_sun_apparent_deg )   // swe_sidtime(jd_ut)*15 + lon − RA(SEFLG_EQUATORIAL)
nightGroup (Mo, Ma, Sa) = |H| / 3            // 60 at apparent midnight, 0 at apparent noon
dayGroup   (Su, Ju, Ve) = 60 − |H| / 3
Me = 60
```

Setting `strength.shadbala.natonnata.timeBasis`:
- DEFAULT `"apparent"`, per BPHS "apparent birth time".
- Alternative `"localMean"`: H = 15·(LMT_hours − 12).

PYJ uses "midnight = midpoint of previous sunset and sunrise", another approximation; values differ by about 0.3 virupa in the Raman example.

### B3.2 Paksha bala (BPHS 27 vv. 10–11) [V BPHS-JV, BPHS-S1]

```
x = fold(λMo − λSu) / 3                     // 0..60
benefic planet: x ;  malefic planet: 60 − x   (nature from B0.3)
```

Santhanam's notes: the Moon's Paksha bala is **doubled**, and so is the Sun's Ayana bala [V BPHS-S1 notes]. BPHS v. 18 says the Sun's Cheshta bala **is** his Ayana bala and the Moon's Cheshta bala **is** her Paksha bala [V BPHS-JV]. The two readings give the same Shadbala total; only the component bookkeeping differs.

Setting `strength.shadbala.sunMoonCheshta`:
- DEFAULT `"bphs"`: Kala uses the single Paksha (Moon) and single Ayana (Sun), and Cheshta(Sun) = Ayana(Sun), Cheshta(Moon) = Paksha(Moon).
- Alternative `"raman"`: Kala uses Paksha(Moon) × 2 and Ayana(Sun) × 2, and Cheshta(Sun) = Cheshta(Moon) = 0. This is how the Raman-example transcription presents it (Moon Paksha 86.92, Sun Cheshta 0) [V].
- **Invariant**: totals are identical under both. This is tested (§B12.3).

Setting `strength.shadbala.paksha.moonMode`:
- DEFAULT `"byNature"`: a waning Moon is malefic and gets 60 − x, per Santhanam's note. Its Paksha bala is therefore 60 at both New and Full Moon, and 30 at the quarters.
- Alternative `"alwaysBenefic"`: the Moon gets x. Raman's practice is reportedly this (UNVERIFIED).
- **DISPUTED (review).**
  - For "byNature":
    - Santhanam's note to vv. 10–11 says "The Moon in dark half is a malefic … Whether the Moon is in a group of benefics or otherwise, her Paksha bala is always doubled" [V BPHS-S1]. This implies the Moon can take the malefic value.
    - PYJ `_paksha_bala` also classes a waning Moon as malefic [V source read].
  - For "alwaysBenefic":
    - BPHS ch. 27 v. 18 makes the Moon's Cheshta bala equal her Paksha bala.
    - BPHS ch. 28 vv. 3–4 defines the Moon's *Cheshta kendra* as "The sidereal longitude of the Sun should be deducted from the Moon", folded to ≤ 6 signs [V BPHS-S1, BPHS-G]. That is the benefic value x, not 60 − x.
    - Consequence under "byNature": a Moon 24° before New Moon (V1) gets Paksha 52, and 104 when doubled. Under ch. 28 its cheshta measure is 8.
  - The DEFAULT is kept, because it matches the only explicit translator rule. Implementers must expose the setting.

PYJ divergence (do not copy): `_paksha_bala` computes `abs(sun_long − moon_long)/3` **without folding** to ≤ 180°, so values above 60 (and negative 60 − x) occur when Mo − Su exceeds 180° [V source read].

### B3.3 Tribhaga bala (BPHS 27 v. 12) [V BPHS-JV]

The day runs from sunrise to sunset and the night from sunset to the next sunrise. Each is split into three equal parts, part index k = 0, 1, 2.

| Period | Part 1 | Part 2 | Part 3 |
|---|---|---|---|
| Day | Me | Su | Sa |
| Night | Mo | Ve | Ma |

The lord of the current part gets 60. **Jupiter always gets 60.** All others get 0.

Boundary rules: part index = floor(elapsed / (length/3)), clamped to 2. A birth exactly at sunset is night part 0.

Sunrise and sunset come from `docs/spec/panchanga.md` (`panchanga.sunriseDefinition`). The vectors here use the Swiss Ephemeris default: upper limb, standard refraction, `swe_rise_trans`.

### B3.4 Abda, Masa, Vara, Hora bala (BPHS 27 v. 13; lords via SS 1.51–52)

Values: year lord 15, month lord 30, day lord 45, hora lord 60 [V BPHS-JV]. BPHS does not say how to find the lords [V BPHS-JV]. They are defined by Surya Siddhanta 1.51–52 [V SS]: "divide the ahargana by 7 → lord of day (counted from Sunday); quotient of ahargana ÷ 30, ×2 + 1, mod 7 → lord of month; quotient of ahargana ÷ 360, ×3 + 1, mod 7 → lord of year". Here "+1" makes the count 1-based from Sunday.

The ahargana A counts civil days from creation (the start of planetary motion):
- N_KALI = **714 402 296 627**. Derived from SS: 1,955,880,000 sidereal years from creation to the Kali epoch (SS 1.24, 1.46: 47,400 divine years subtracted) × 1,577,917,828 civil days per Mahayuga ÷ 4,320,000 (SS 1.34–1.39).
- Computed: 452.75 × 1,577,917,828 = 714,402,296,627.
- Check: N_KALI mod 7 = 5, so the Kali epoch is a **Friday** counted from Sunday = 0 [V computed]. This matches the traditional Friday start of Kali.

```
JDN_KALI = 588466                         // civil day number of the Kali epoch (18 Feb 3102 BCE Julian; weekday Friday)
jdnLocal = floor(JD_UT + 0.5 + geoLon_east/360)      // civil date at the place (local mean time), midnight-to-midnight
A        = N_KALI + (jdnLocal − JDN_KALI)
weekday(A) = A mod 7                      // 0 = Sunday … 6 = Saturday ; equals (jdnLocal+1) mod 7
abdaLord = WEEKDAY_LORD[ (A − A mod 360) mod 7 ]     // weekday of the first day of the current 360-day year
masaLord = WEEKDAY_LORD[ (A − A mod 30)  mod 7 ]     // weekday of the first day of the current 30-day month
WEEKDAY_LORD = [Su, Mo, Ma, Me, Ju, Ve, Sa]
// S.abdaMasa.aharganaCount == "inclusive" (DISPUTED alternative, see below):
//   A' = A + 1;  abdaLord = WEEKDAY_LORD[ (floor(A'/360)*360) mod 7 ];  masaLord = WEEKDAY_LORD[ (floor(A'/30)*30) mod 7 ]
//   vara (weekday) is unchanged by this setting.
```

The weekday form is algebraically equal to SS's "(3q+1) mod 7 counted from Sunday = 1", because 360 ≡ 3 and 30 ≡ 2 (mod 7).

Verification [V computed]:
1. For 1918-10-16 this gives abda = **Saturn** and masa = **Mercury**, equal to the Raman-example transcription (§B12.4).
2. It places a 360-day year boundary on **1951-07-11 (Wednesday)**, with year lord Wednesday.

**DISPUTED (review): the ahargana count is off by one between conventions.** The researcher's claim that PYJ's Raman "Table I" encoding agrees with the formula above is **wrong**.
- PYJ (`_abdadhipathi`, `_masadhipathi`) switches to the Wednesday year on **1951-07-10** (D = 0), not 07-11.
- Over every civil day from 1951-07-01 to 2099-12-31, PYJ differs from the formula above on 151 days for abda (every 360th day) and on 1808 days for masa (every 30th day, about 3.3% of all births). Script: `research/rev_strength/abda.py`.
- PYJ agrees on **all** of those days (0 mismatches) with the "inclusive" count A′ = A + 1, i.e. lords = weekday-index of `floor(A′/360)·360` and `floor(A′/30)·30` (0 = Sunday).
- (PYJ's encoding is wrong before 1951, because it does not count leap years backwards. Compare only from 1951 on.)

Evidence for each convention:
- **"elapsed"** (A = days elapsed at the start of the civil day; DEFAULT, as above):
  - It is internally consistent with the translator's definition "The Varsh Lord is the Lord of the day, on which the astrological year … starts" (BPHS-G ch. 27 note to v. 13) [V].
  - It gives Kali epoch = Friday with remainder 0 = Sunday.
- **"inclusive"** (A′ = A + 1, remainder 1 = Sunday):
  - The same BPHS-G note quotes Burgess's ahargana for 1 Jan 1860 as **714,404,108,573**. The "elapsed" count gives 714,404,108,572 for that date, and 573 mod 7 = 1 = Sunday under "remainder 1 indicates Sunday" [V BPHS-G text; Burgess's own note not located, UNVERIFIED].
  - Raman's Table I, as encoded in PYJ, follows this count.
  - Under this count the year lord is the weekday of the year's **second** day. That is not self-consistent with the "first day" definition, which is why it is not the default.

Setting `strength.shadbala.abdaMasa.aharganaCount ∈ {"elapsed" (DEFAULT), "inclusive"}`. Vectors for both are in §B12.1. Charts V1–V5 are not near a boundary (A mod 30 ∈ {13, 6, 17, 16, 6}), so their values are the same under both.

Vara (day lord): the weekday of the **Vedic day**, which begins at local sunrise. Births before sunrise use the previous civil date's weekday [B3.3 sunrise]. Abda and masa use the civil date (midnight-based) as in SS. PYJ adjusts only vara for pre-sunrise births; the same applies here.

Hora lord: the first hora after sunrise belongs to the vara lord. Successive horas follow the Chaldean order Sa → Ju → Ma → Su → Ve → Me → Mo, cyclically.

```
k = floor( (t − sunrise_of_vedic_day) × 24 )         // DEFAULT horaMode = "equal" (1-hour horas from sunrise)
horaLord = CHALDEAN[(indexOf(varaLord) + k) mod 7]
```

Setting `strength.shadbala.hora.mode`:
- DEFAULT `"equal"` (PYJ). The Raman-example transcription (Moon hora at 14:22 on a Wednesday) is consistent with it [V], though the case does not discriminate. The BPHS-G translator's note to ch. 27 v. 13 also says "Each day from sunrise to sunrise is divided into 24 equal parts of one hour … The first Hora of the day is ruled by the Lord of the week day" [V BPHS-G]. That is a translator note, not a verse.
- Alternative `"unequal"`: day horas = (sunset − sunrise)/12, night horas = (next sunrise − sunset)/12.

### B3.5 Ayana bala (BPHS 27 vv. 15–17) [V BPHS-JV, BPHS-S1]

The text works on the **sayana (tropical) longitude**. It takes the bhuja (distance from the nearest equinox), maps it through the khandas 45, 33, 12, and adds or subtracts 3 signs by planet and hemisphere. The result divided by 3 is the bala.

This is a piecewise-linear approximation of 90·sin(bhuja). In closed form, with signed δ (north +), using only the ecliptic point's longitude and ignoring the planet's latitude:

| Planet | Ayana bala |
|---|---|
| Su, Ma, Ju, Ve | (24 + δ)·60/48 |
| Mo, Sa | (24 − δ)·60/48 |
| Me | (24 + \|δ\|)·60/48 |

Here δ = asin(sin 24° · sin λ_tropical), i.e. ε fixed at 24°. Range 0..60.

| `strength.shadbala.ayana.method` | Definition | Basis |
|---|---|---|
| `"ramanTable24"` (DEFAULT) | δ as above | Raman's kranti table: 0, 362′, 703′, 1002′, 1238′, 1388′, 1440′ at bhuja 0, 15, …, 90° (PYJ `declination_of_planets` [V source]). These equal asin(sin 24° sin b) to 1′ [V computed]. |
| `"bphsKhanda"` | K(b) = piecewise-linear through (0, 0), (30, 45), (60, 78), (90, 90). bala = (90 ± K)/3 with the same sign rules as above, Mercury always +. | BPHS literal |
| `"trueDeclination"` | (ε_true ± δ_true)·60/(2ε_true), δ_true = apparent equatorial declination including latitude | Santhanam's note "(23°27′ ± declination) × 1.2793" [V BPHS-S1 notes]. The Moon can leave the 0..60 range; no clamping. |

The Sun's doubling (Santhanam's note) is handled by `sunMoonCheshta` (B3.2). Do not double it a second time.

### B3.6 Yuddha bala (BPHS 27 v. 20; war rules SS 7.18–23)

War condition: two of {Ma, Me, Ju, Ve, Sa} with |norm180(λa − λb)| < 1° (sidereal longitude). SS 7.19–20 [V]: "less than a degree apart". Sun and Moon never take part.

Victor:
- DEFAULT `"northernLatitude"`: the planet with the larger geocentric ecliptic latitude wins. SS 7.21: "a planet situated to the north … is victor" [V].
- Alternatives:
  - `"higherLongitude"`: saravali.github.io (secondary) says "planet with higher longitude is the winner". UNVERIFIED primary.
  - `"venusAlwaysWins"` modifier: Burgess's note to SS 7.23 says Venus is "generally victor" [V, translator note only].

Amount:
- DEFAULT `yuddha.method = "bphs"`: Δ = |S_a − S_b|, where S = Sthana + Dig + Kala(without yuddha) + Cheshta + Naisargika + Drik. Add Δ to the victor's Yuddha bala and subtract it from the loser's (BPHS v. 20: "difference between the Shadbalas of the two should be added to the victor's … deducted from … the vanquished") [V BPHS-JV].
- Multiple simultaneous wars: compute each pair independently from the **pre-yuddha** totals and sum the ±Δ per planet.
- Alternative `"ramanDiameter"`: Δ = (difference of partial totals) / (difference of disc diameters). PYJ uses diameters Ma 9.4, Me 6.6, Ju 190.4, Ve 16.6, Sa 158.0 and sums Sthana + Dig + Natonnata + Paksha + Tribhaga + Hora. Attribution to Raman is UNVERIFIED. PYJ's pair detection is also defective (it flagged Me–Ju 97° apart in the Raman example). Not recommended.

## B4. Cheshta bala (BPHS 27 vv. 18, 21–25) [V BPHS-JV, BPHS-S1]

- Sun: Cheshta = Ayana bala.
- Moon: Cheshta = Paksha bala (v. 18). See B3.2 for bookkeeping.
- Mars..Saturn (vv. 24–25): Cheshta kendra = Seeghrocha − ½(Madhya + Sphuta). If it exceeds 180°, take 360 − it. Bala = kendra/3.

| Planet | Madhya (mean) | Seeghrocha | Sphuta |
|---|---|---|---|
| Ma, Ju, Sa (superior) | mean heliocentric longitude of the planet | mean Sun | true geocentric longitude |
| Me, Ve (inferior) | mean Sun | mean heliocentric longitude of the planet | true geocentric longitude |

This assignment follows the Surya Siddhanta model as coded in PYJ `_cheshta_bala` [V source].

```
T = (JD_TT − 2451545.0)/36525
L_X(T) = a + bT + cT² + dT³ (deg, mean equinox of date)            // MEEUS Table 31.A
meanSun = norm360(L_Earth + 180)
avg     = norm360(madhya + norm180(sphuta_trop − madhya)/2)          // circular mean — never (m+t)/2 naively
CK      = fold(seeghrocha − avg);  cheshta = CK/3                     // 0..60
```

All three angles use the **tropical** frame (equinox of date). The formula is frame-invariant: s − (m+t)/2 is unchanged when the same offset is added to all three, so no ayanamsa is needed.

| X | a | b | c | d |
|---|---|---|---|---|
| Mercury | 252.250906 | 149474.0722491 | 0.00030397 | 0.000000018 |
| Venus | 181.979801 | 58519.2130302 | 0.00031060 | 0.000000015 |
| Earth | 100.466449 | 36000.7698231 | 0.00030368 | 0.000000021 |
| Mars | 355.433275 | 19141.6964746 | 0.00031097 | 0.000000015 |
| Jupiter | 34.351484 | 3036.3027889 | 0.00022374 | 0.000000025 |
| Saturn | 50.077471 | 1223.5110141 | 0.00051952 | −0.000000003 |

Coefficients: quoted from memory of MEEUS Table 31.A and **empirically validated** in §D.3. Over 3000 random instants in 1800–2200, (SE heliocentric true − mean) stays within each planet's equation-of-centre bound: Me ±23.9°, Ve ±0.83°, Earth ±1.94°, Ma ±10.7°, Ju ±5.9°, Sa ±7.1°, with means ≈ 0. A digit error in a or b would show up as drift.

Physical sanity vectors [V computed, §B12.1]:
- At opposition, superior planets have CK ≈ 180 (bala ≈ 60).
- At conjunction, CK ≈ 0.
- At Venus's inferior conjunction, CK ≈ 180; at superior conjunction, CK ≈ 0.

Divergence: Raman and PYJ use Surya-Siddhanta mean planets with Raman's epoch tables. Their Mercury and Venus values differ from the modern mean elements by several virupas (Raman example: Me 2.30 vs ours 6.60). The setting key `strength.shadbala.cheshta.meanModel ∈ {"meeus" (DEFAULT), "suryaSiddhanta"}` is reserved. The SS model is **not specified here** (UNVERIFIED tables).

BPHS vv. 21–23 also list 8 motion states: Vakra 60, Anuvakra 30, Vikala 15, Manda 30, Mandatara 15, Sama 7.5, Chara 45, Atichara 30 [V BPHS-S1, BPHS-JV]. The classification criteria are not defined in the text read, so this is **not implemented**. Reserved key: `cheshta.method = "motionState"`.

## B5. Naisargika bala (BPHS 27 v. 14) [V BPHS-JV]

60·k/7 with k = Sa 1, Ma 2, Me 3, Ju 4, Ve 5, Mo 6, Su 7.

| Planet | Su | Mo | Ve | Ju | Me | Ma | Sa |
|---|---|---|---|---|---|---|---|
| Value | 60 | 51.428571 | 42.857143 | 34.285714 | 25.714286 | 17.142857 | 8.571429 |

Use the exact fractions; do not use the 2-decimal table values.

## B6. Drik bala (BPHS 27 v. 19) [V BPHS-JV, BPHS-S1]

The text: "Subtract a fourth of the Drishti Pinda if malefics aspect, add a fourth if benefics aspect; add the entire aspect of Mercury and Jupiter."

```
drik(P) = Σ_{Y ∈ Su..Sa, Y ≠ P} nature(Y) × w(Y) × D( norm360(λP − λY), Y )
w(Y) = 1 if (S.drik.jupiterMercuryFull && Y ∈ {Ju, Me}) else 1/4        // nature(Y) = +1 benefic, −1 malefic (B0.3)
```

Setting `strength.shadbala.drik.jupiterMercuryFull`:
- DEFAULT `true` (BPHS text). Mercury's full aspect carries Mercury's sign: if Mercury is malefic, its full aspect is subtracted. That case is an interpretation; it is **UNVERIFIED**.
- Alternative `false` ("quarter everything"): this is PYJ's code, and the Raman-example transcription's Drik values are reproduced exactly with it (§B12.4).

The literal combination of "¼ of benefic" with "Jupiter/Mercury in full" is ambiguous about whether Jupiter is counted at ¼ + 1. The DEFAULT counts each aspect exactly once, with weight 1 for Ju/Me.

## B7. Totals and required strength

```
Sthana = uchcha + saptavargaja + ojayugma + kendradi + drekkana
Kala   = natonnata + paksha + tribhaga + abda + masa + vara + hora + ayana + yuddha
Total  = Sthana + Dig + Kala + Cheshta + Naisargika + Drik           (virupas);  rupas = Total/60
ratio  = Total / Required
```

Required Shadbala pinda (BPHS 27 vv. 32–33) [V BPHS-JV]:

| Planet | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| BPHS (DEFAULT), virupas | 390 | 360 | 300 | 420 | 390 | 330 | 300 |
| BPHS, rupas | 6.5 | 6 | 5 | 7 | 6.5 | 5.5 | 5 |
| PYJ `shad_bala_factors`, rupas | **5** | 6 | 5 | 7 | 6.5 | 5.5 | 5 |

PYJ's Sun = 5 is commonly attributed to Raman (UNVERIFIED). Setting `strength.shadbala.required ∈ {"bphs", "sun5"}`.

Component minimums (BPHS 27 vv. 34–36) [V BPHS-JV; re-verified in review against BPHS-S1 verse and Santhanam's tabulated note (p. 287–288), and BPHS-G]. The order in the text is Sthana, Dig, Kala, Cheshta, Ayana:

| Group | Sthana | Dig | Kala | Cheshta | Ayana |
|---|---|---|---|---|---|
| Ju, Me, Su | 165 | 35 | 50 | 112 | 30 |
| Mo, Ve | 133 | 50 | 30 | 100 | 40 |
| Ma, Sa | 96 | 30 | 40 | 67 | 20 |

Several secondary sources print Kala and Cheshta swapped (Kala 112, Cheshta 50 for Ju/Me/Su). Three translations of the verse (BPHS-JV, BPHS-S1, BPHS-G) and Santhanam's own table all give Kala 50/30/40 and Cheshta 112/100/67. The table above is therefore [V]. The swapped version is a secondary-source variant only.

Display the minimums. Do not feed them into any computation.

## B8. Ishta and Kashta phala

| Setting `strength.ishtaKashta.method` | Ishta | Kashta | Basis |
|---|---|---|---|
| `"geometric"` (DEFAULT) | √(U·C) | √((60 − U)(60 − C)) | Widespread secondary usage (panchangbodh, astrosight). Attributed to Raman. UNVERIFIED primary. |
| `"bphsRashmi"` | (U + C)/2 | 60 − Ishta | BPHS ch. 28 vv. 2–6 [V BPHS-JV]: "reduce 1 from each of Cheshta rasmi and Uchcha rasmi, multiply by 10, add; half is Ishta; Kashta = 60 − Ishta". The rasmi scale is not unambiguous in the rendering read. The reduction to (U + C)/2 assumes rasmi = 1 + arc/30 and is an **interpretation** (UNVERIFIED). |

In both rows, U = Uchcha bala. C for Mars–Saturn = Cheshta bala (B4). C for the Sun and Moon depends on the method (**corrected in review**):

| Method | C(Sun) | C(Moon) | Basis |
|---|---|---|---|
| `"geometric"` | single Ayana bala (B3.5) | single Paksha bala (B3.2), i.e. the value of `sunMoonCheshta = "bphs"` regardless of the display setting | follows BPHS ch. 27 v. 18; attribution UNVERIFIED |
| `"bphsRashmi"` | fold(λ_Sun,tropical + 90°)/3 | fold(λ_Moon − λ_Sun)/3 (= x of B3.2, the benefic value even when the Moon is waning) | BPHS ch. 28 vv. 3–4: "Add 3 Rasis to Sayana Sun … Cheshta Kendra for the Sun. The sidereal longitude of the Sun should be deducted from the Moon to get the Moon's Cheshta Kendra. If … in excess of 6 signs, deduct it from 12 signs" [V BPHS-S1 p. 289, BPHS-G] |

The ch. 28 Sun value is linear in sayana longitude: 0 at sayana 270°, 60 at sayana 90°. It is **not** the declination-based Ayana bala. The researcher's version applied Ayana/Paksha to "bphsRashmi"; that contradicted the chapter it cites.

Vectors for `"bphsRashmi"` (COMPUTED in review, `research/rev_strength/extra.py`; inputs from §B12.2; order Su Mo Ma Me Ju Ve Sa):

| Chart | C(Sun) | C(Moon) | Ishta | Kashta |
|---|---|---|---|---|
| V1 | 42.9631 | 8.0018 | 33.48 23.84 20.56 29.89 27.20 12.56 16.91 | 26.52 36.16 39.44 30.11 32.80 47.44 43.09 |
| V2 | 3.4563 | 19.0151 | 12.81 11.76 39.19 20.15 32.62 19.96 21.37 | 47.19 48.24 20.81 39.85 27.38 40.04 38.63 |
| V3 | 1.3420 | 54.6654 | 10.73 53.77 24.15 32.97 11.14 13.20 31.99 | 49.27 6.23 35.85 27.03 48.86 46.80 28.01 |

## B9. Bhava bala (BPHS 27 vv. 26–31) [V BPHS-JV]

### B9.1 Bhava definition

DEFAULT `strength.bhavaBala.bhavaSystem = "sripati"`:
- Bhava madhyas = Porphyry cusps (`swe_houses_ex` with 'O', sidereal). Madhya 1 = Asc, madhya 10 = MC, and each quadrant is trisected.
- Bhava h spans from sandhi(h−1, h) = midpoint of madhyas h−1 and h, to sandhi(h, h+1). Start inclusive, end exclusive, handling the wrap.

Alternatives: `"equalFromLagna"` (madhya_h = Asc + 30(h−1), sandhis ±15°) and `"wholeSign"`.

### B9.2 Components

| Component | Rule |
|---|---|
| Bhavadhipati bala | Total Shadbala (B7, virupas) of the lord of the sign containing the bhava madhya. |
| Bhava dig bala | Uses the sign of the madhya m (B9.3) to pick a reference point; bala = fold(m − ref)/3. |
| Bhava drishti bala | drik_on_point(m) = Σ_{Y∈Su..Sa} nature(Y)·w(Y)·D(norm360(m − λY), Y), with the same weights as B6. The text says "increased by a fourth … benefic aspect … malefic … one fourth reduction … If Jupiter or Mercury aspect a bhava, add the planet's aspectual strength". |
| Occupation (vv. 30–31) | +60 for each of Ju, Me in the bhava. −60 for each of Sa, Ma, Su in the bhava. Occupancy is by bhava span (B9.1). |
| Day/night (vv. 30–31) | +15 if: birth by day and madhya sign Sirshodaya; birth at night and madhya sign Prishtodaya; birth in twilight and madhya sign dual. |

Total = sum of the five rows.

### B9.3 Bhava dig bala reference points

| Madhya sign class | Signs | Reference point subtracted | Strongest when the bhava is at |
|---|---|---|---|
| Nara (human) | Ge, Vi, Li, Aq, Sg [0, 15) | Descendant (Asc + 180) | Asc |
| Chatushpada (quadruped) | Ar, Ta, Le, Cp [0, 15), Sg [15, 30) | Nadir (MC + 180) | MC |
| Keeta | Cn, Sc | Ascendant | Desc |
| Jalachara (water) | Cp [15, 30), Pi | Meridian (MC) | IC |

The text lists Cancer under the Ascendant rule ("Should the Bhava be in Cancer or in Scorpio, deduct from it the ascendant") [V BPHS-JV].

### B9.4 Sign classes for the day/night addition

These are standard (BPHS ch. 4); verse numbers UNVERIFIED.

| Class | Signs |
|---|---|
| Sirshodaya | Ge, Le, Vi, Li, Sc, Aq |
| Prishtodaya | Ar, Ta, Cn, Sg, Cp |
| Ubhayodaya | Pi |

The translation says twilight adds to "dual (or common) rasis". DEFAULT `bhavaBala.twilightSigns = "dual"` (Ge, Vi, Sg, Pi). Alternative `"ubhayodaya"` (Pi only).

Twilight = birth within 1 ghati (24 min) of sunrise or sunset. This window is a convention (UNVERIFIED); setting `bhavaBala.twilightMinutes = 24`.

Raman's tabular bhava-digbala (decrements of 10 per house) is reported in secondary literature and is UNVERIFIED. It is not implemented.

---

## B10. Known divergences (summary)

| Item | BPHS (default here) | Raman (UNVERIFIED unless noted) | PyJHora 5.0.6 code [V source read] |
|---|---|---|---|
| Saptavargaja points | 45/30/20/15/10/4/2 | 45/30/22.5/15/7.5/3.75/1.875 (corroborated via transcription) | Raman points |
| Drekkana genders | male 1st, female 2nd, neuter 3rd | male 1st, neuter 2nd, female 3rd (corroborated) | Raman order |
| Sun/Moon Cheshta | = Ayana / = Paksha (v. 18) | doubled inside Kala, Cheshta 0 (corroborated) | doubled Paksha; Sun Ayana ×2 |
| Ayana | khanda 45/33/12 | kranti table ε = 24° | Raman table |
| Drik | Ju/Me full, others ¼ | ? | all ¼ |
| Special aspects (B0.4) | verses: replacement curves (`bphsVerse`); Santhanam's notes: +15/+30/+45 (DEFAULT) | +15/+30/+45 (via transcription) | +15/+30/+45 default; `pvrOverride` variant differs from the verses |
| Paksha fold | fold to ≤ 180° | fold | **no fold (bug)** |
| Dig | fold to ≤180 | fold | **no fold (bug)** |
| Required, Sun | 390 | 300 | 300 |
| Natonnata midnight | apparent | apparent? | midpoint of sunset and sunrise |
| Abda/masa | SS 1.51–52 creation ahargana, "elapsed" count | Table I = "inclusive" count (one day earlier at every 30/360-day boundary; DISPUTED, §B3.4) | Table I encoding ("inclusive") |
| Mean planets (Cheshta) | — | SS + Raman tables | SS epoch table |
| Ishta | rasmi average (interpretation) | √(U·C) | — |

JHora's own choices for each row are **UNVERIFIED**: the program was not available to this research.

## B11. Settings (all keys; DEFAULT first)

| Key | Values |
|---|---|
| `strength.ashtakavarga.bavVariant` | `bphs` \| `varahamihira` \| `bphsLiteralText` |
| `strength.ashtakavarga.savIncludesLagna` | `false` \| `true` (reserved) |
| `strength.ashtakavarga.ekadhipatya.emptyGreaterRule` | `makeEqual` \| `subtractOccupied` |
| `strength.ashtakavarga.ekadhipatya.equalOneOccupied` | `emptyToZero` \| `noChange` |
| `strength.ashtakavarga.ekadhipatya.occupants` | `planetsLagnaNodes` \| `planetsLagna` \| `planetsNodes` \| `planetsOnly` |
| `strength.ashtakavarga.rasiMultiplier.virgo` | `5` \| `6` |
| `strength.ashtakavarga.rasiMultiplier.capricorn` | `5` \| `6` |
| `strength.ashtakavarga.grahaMultiplierSet` | `table` \| `verseText` |
| `strength.ashtakavarga.trikona.twoZerosRule` | `noChange` \| `zeroThird` |
| `strength.common.moolatrikonaRanges` | `bphsDefault` (B0.1 table) |
| `strength.common.mercuryRule` | `majority` \| `anyMalefic` |
| `strength.common.mercuryTieRule` | `nearest` \| `benefic` \| `malefic` |
| `strength.common.nodesCountForMercury` | `true` \| `false` |
| `strength.drishti.specialModel` | `bphsAdditive` \| `bphsVerse` \| `pvrOverride` |
| `strength.shadbala.saptavargaja.points` | `bphs` \| `raman` |
| `strength.shadbala.saptavargaja.moolatrikonaScope` | `d1Degrees` \| `d1Sign` \| `allVargasSign` |
| `strength.shadbala.saptavargaja.temporalBasis` | `d1` \| `eachVarga` |
| `strength.shadbala.kendradi.houseBasis` | `rasi` \| `bhava` |
| `strength.shadbala.drekkanaOrder` | `bphs` \| `raman` |
| `strength.shadbala.dig.reference` | `cusps` \| `equalHouse` |
| `strength.shadbala.natonnata.timeBasis` | `apparent` \| `localMean` |
| `strength.shadbala.sunMoonCheshta` | `bphs` \| `raman` |
| `strength.shadbala.paksha.moonMode` | `byNature` \| `alwaysBenefic` |
| `strength.shadbala.abdaMasa.aharganaCount` | `elapsed` \| `inclusive` (DISPUTED) |
| `strength.shadbala.hora.mode` | `equal` \| `unequal` |
| `strength.shadbala.ayana.method` | `ramanTable24` \| `bphsKhanda` \| `trueDeclination` |
| `strength.shadbala.yuddha.victor` | `northernLatitude` \| `higherLongitude` (+ `venusAlwaysWins` modifier) |
| `strength.shadbala.yuddha.method` | `bphs` \| `ramanDiameter` |
| `strength.shadbala.cheshta.meanModel` | `meeus` \| `suryaSiddhanta` (reserved) |
| `strength.shadbala.cheshta.method` | `kendra` \| `motionState` (reserved) |
| `strength.shadbala.drik.jupiterMercuryFull` | `true` \| `false` |
| `strength.shadbala.required` | `bphs` \| `sun5` |
| `strength.ishtaKashta.method` | `geometric` \| `bphsRashmi` |
| `strength.bhavaBala.bhavaSystem` | `sripati` \| `equalFromLagna` \| `wholeSign` |
| `strength.bhavaBala.twilightSigns` | `dual` \| `ubhayodaya` |
| `strength.bhavaBala.twilightMinutes` | `24` (number) |

Shared with other specs:
- `panchanga.sunriseDefinition` (B3.3).
- Ayanamsa (`ayanamsa.mode`, Lahiri default per `docs/spec/` positions spec).
- Varga definitions (`vargas.md`).

---

## B12. Shadbala and Bhava bala test vectors

Tolerances:
- Formula-level unit vectors: 1e-4 virupa.
- Full-chart vectors with the same ephemeris (SE 2.10, files `sepl_18/semo_18`): 0.01 virupa per component. Exception: when an input lies within 1e-6° of a band edge (none in these charts), the comparison must be made on the band choice.
- Against independent ephemerides (JPL oracle): 0.05 virupa, except Natonnata, Tribhaga and Hora, which are discrete at boundaries and must be checked away from boundaries.

### B12.1 Unit vectors — COMPUTED (formula only, no ephemeris)

Drishti D(a, aspecting planet) (B0.4). "normal" = Su/Mo/Me/Ve.

| a | normal | Ma | Ju | Sa |
|---|---|---|---|---|
| 0 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 15 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 29.999 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 30 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 45 | 7.5000 | 7.5000 | 7.5000 | 7.5000 |
| 59.999 | 14.9995 | 14.9995 | 14.9995 | 14.9995 |
| 60 | 15.0000 | 15.0000 | 15.0000 | 60.0000 |
| 75 | 30.0000 | 30.0000 | 30.0000 | 75.0000 |
| 89.999 | 44.9990 | 44.9990 | 44.9990 | 89.9990 |
| 90 | 45.0000 | 60.0000 | 45.0000 | 45.0000 |
| 105 | 37.5000 | 52.5000 | 37.5000 | 37.5000 |
| 119.999 | 30.0005 | 45.0005 | 30.0005 | 30.0005 |
| 120 | 30.0000 | 30.0000 | 60.0000 | 30.0000 |
| 135 | 15.0000 | 15.0000 | 45.0000 | 15.0000 |
| 149.999 | 0.0010 | 0.0010 | 30.0010 | 0.0010 |
| 150 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 165 | 30.0000 | 30.0000 | 30.0000 | 30.0000 |
| 179.999 | 59.9980 | 59.9980 | 59.9980 | 59.9980 |
| 180 | 60.0000 | 60.0000 | 60.0000 | 60.0000 |
| 195 | 52.5000 | 52.5000 | 52.5000 | 52.5000 |
| 209.999 | 45.0005 | 45.0005 | 45.0005 | 45.0005 |
| 210 | 45.0000 | 60.0000 | 45.0000 | 45.0000 |
| 225 | 37.5000 | 52.5000 | 37.5000 | 37.5000 |
| 239.999 | 30.0005 | 45.0005 | 30.0005 | 30.0005 |
| 240 | 30.0000 | 30.0000 | 60.0000 | 30.0000 |
| 255 | 22.5000 | 22.5000 | 52.5000 | 22.5000 |
| 269.999 | 15.0005 | 15.0005 | 45.0005 | 15.0005 |
| 270 | 15.0000 | 15.0000 | 15.0000 | 60.0000 |
| 285 | 7.5000 | 7.5000 | 7.5000 | 52.5000 |
| 299.999 | 0.0005 | 0.0005 | 0.0005 | 45.0005 |
| 300 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 330 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 359.999 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |

#### B12.1b Drishti with `specialModel = "bphsVerse"` — COMPUTED in review (`research/rev_strength/extra.py`)

"normal" = Su/Mo/Me/Ve, identical to the DEFAULT table above. Differences from the DEFAULT are in the Ma/Ju/Sa columns.

| a | normal | Ma | Ju | Sa |
|---|---|---|---|---|
| 0 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 30 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 45 | 7.5000 | 7.5000 | 7.5000 | 30.0000 |
| 59.999 | 14.9995 | 14.9995 | 14.9995 | 59.9980 |
| 60 | 15.0000 | 15.0000 | 15.0000 | 60.0000 |
| 75 | 30.0000 | 37.5000 | 30.0000 | 52.5000 |
| 89.999 | 44.9990 | 59.9985 | 44.9990 | 45.0005 |
| 90 | 45.0000 | 60.0000 | 45.0000 | 45.0000 |
| 105 | 37.5000 | 45.0000 | 52.5000 | 37.5000 |
| 119.999 | 30.0005 | 30.0010 | 59.9995 | 30.0005 |
| 120 | 30.0000 | 30.0000 | 60.0000 | 30.0000 |
| 135 | 15.0000 | 15.0000 | 45.0000 | 15.0000 |
| 149.999 | 0.0010 | 0.0010 | 30.0010 | 0.0010 |
| 150 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 165 | 30.0000 | 30.0000 | 30.0000 | 30.0000 |
| 180 | 60.0000 | 60.0000 | 60.0000 | 60.0000 |
| 195 | 52.5000 | 60.0000 | 52.5000 | 52.5000 |
| 209.999 | 45.0005 | 60.0000 | 45.0005 | 45.0005 |
| 210 | 45.0000 | 60.0000 | 45.0000 | 45.0000 |
| 225 | 37.5000 | 45.0000 | 52.5000 | 37.5000 |
| 239.999 | 30.0005 | 30.0010 | 59.9995 | 30.0005 |
| 240 | 30.0000 | 30.0000 | 60.0000 | 30.0000 |
| 255 | 22.5000 | 22.5000 | 45.0000 | 45.0000 |
| 269.999 | 15.0005 | 15.0005 | 30.0010 | 59.9990 |
| 270 | 15.0000 | 15.0000 | 15.0000 | 60.0000 |
| 285 | 7.5000 | 7.5000 | 7.5000 | 30.0000 |
| 299.999 | 0.0005 | 0.0005 | 0.0005 | 0.0020 |
| 300 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |

#### B12.1c Further unit vectors (continuation of B12.1, researcher's COMPUTED vectors)

Ayana bala as a function of **tropical** longitude (B3.5). Columns:
- "delta24" = asin(sin 24° sin λ).
- The next three columns are `ramanTable24` for Su/Ma/Ju/Ve, Mo/Sa and Me.
- The last three are `bphsKhanda`.

| trop lon | delta24 | Su,Ma,Ju,Ve | Mo,Sa | Me | khanda Su | khanda Mo | khanda Me |
|---|---|---|---|---|---|---|---|
| 0 | 0.0000 | 30.0000 | 30.0000 | 30.0000 | 30.0000 | 30.0000 | 30.0000 |
| 15 | 6.0428 | 37.5535 | 22.4465 | 37.5535 | 37.5000 | 22.5000 | 37.5000 |
| 30 | 11.7340 | 44.6675 | 15.3325 | 44.6675 | 45.0000 | 15.0000 | 45.0000 |
| 45 | 16.7147 | 50.8934 | 9.1066 | 50.8934 | 50.5000 | 9.5000 | 50.5000 |
| 60 | 20.6246 | 55.7808 | 4.2192 | 55.7808 | 56.0000 | 4.0000 | 56.0000 |
| 75 | 23.1337 | 58.9171 | 1.0829 | 58.9171 | 58.0000 | 2.0000 | 58.0000 |
| 90 | 24.0000 | 60.0000 | -0.0000 | 60.0000 | 60.0000 | 0.0000 | 60.0000 |
| 120 | 20.6246 | 55.7808 | 4.2192 | 55.7808 | 56.0000 | 4.0000 | 56.0000 |
| 150 | 11.7340 | 44.6675 | 15.3325 | 44.6675 | 45.0000 | 15.0000 | 45.0000 |
| 180 | 0.0000 | 30.0000 | 30.0000 | 30.0000 | 30.0000 | 30.0000 | 30.0000 |
| 210 | -11.7340 | 15.3325 | 44.6675 | 44.6675 | 15.0000 | 45.0000 | 45.0000 |
| 240 | -20.6246 | 4.2192 | 55.7808 | 55.7808 | 4.0000 | 56.0000 | 56.0000 |
| 270 | -24.0000 | -0.0000 | 60.0000 | 60.0000 | 0.0000 | 60.0000 | 60.0000 |
| 300 | -20.6246 | 4.2192 | 55.7808 | 55.7808 | 4.0000 | 56.0000 | 56.0000 |
| 330 | -11.7340 | 15.3325 | 44.6675 | 44.6675 | 15.0000 | 45.0000 | 45.0000 |
| 359.5 | -0.2034 | 29.7458 | 30.2542 | 30.2542 | 29.7500 | 30.2500 | 30.2500 |

Uchcha bala (B1.1). Inputs are (planet, sidereal λ):

| Input | Expected |
|---|---|
| (Su, 10) | 60 |
| (Su, 190) | 0 |
| (Su, 100) | 30 |
| (Su, 280) | 30 |
| (Mo, 33) | 60 |
| (Mo, 213.5) | 0.166667 |
| (Ma, 298) | 60 |
| (Ma, 0) | 39.333333 |
| (Me, 165) | 60 |
| (Me, 345) | 0 |
| (Ju, 95) | 60 |
| (Ju, 275) | 0 |
| (Ve, 357) | 60 |
| (Ve, 2) | 58.333333 (0/360 wrap) |
| (Sa, 200) | 60 |
| (Sa, 20) | 0 |

Abda, masa and weekday lords (B3.4). The input is a civil date at a place with |lon| small enough that jdnLocal = JDN of the date. A = creation ahargana.

| Date | JDN | A | A mod 360 | A mod 30 | weekday | abda | masa |
|---|---|---|---|---|---|---|---|
| 1918-10-16 | 2421883 | 714404130044 | 284 | 14 | Me | **Sa** | **Me** |
| 1951-07-10 | 2433838 | 714404141999 | 359 | 29 | Ma | Su | Mo |
| 1951-07-11 | 2433839 | 714404142000 | 0 | 0 | Me | Me | Me |
| 2000-01-01 | 2451545 | 714404159706 | 66 | 6 | Sa | Me | Su |
| 2024-02-29 | 2460370 | 714404168531 | 251 | 11 | Ju | Ve | Su |
| 1900-01-01 | 2415021 | 714404123182 | 262 | 22 | Mo | Ve | Su |
| 2100-12-31 | 2488434 | 714404196595 | 235 | 25 | Ve | Mo | Mo |

Year boundaries after 2000-01-01 fall on 2000-10-21 (year lord Sa) and 2001-10-16 (Ma). The 1951-07-10 → 07-11 rows are the boundary edge case.

`aharganaCount = "inclusive"` (DISPUTED alternative, §B3.4). COMPUTED in review (`research/rev_strength/extra.py`) and cross-checked against the PYJ Table-I encoding, which gave 0 mismatches over 1951-07-01..2099-12-31. It differs from the table above only on the last day of each 30- or 360-day period:

| Date | A (elapsed) | A mod 360 | A mod 30 | elapsed: abda / masa | inclusive: abda / masa |
|---|---|---|---|---|---|
| 1951-07-09 | 714404141998 | 358 | 28 | Su / Mo | Su / Mo |
| 1951-07-10 | 714404141999 | 359 | 29 | Su / Mo | **Me / Me** |
| 1951-07-11 | 714404142000 | 0 | 0 | Me / Me | Me / Me |
| 2000-10-20 | 714404159999 | 359 | 29 | Me / Ju | **Sa / Sa** |
| 2000-10-21 | 714404160000 | 0 | 0 | Sa / Sa | Sa / Sa |
| 1918-10-16 | 714404130044 | 284 | 14 | Sa / Me | Sa / Me |

Cheshta kendra at astronomical events (B4). Each is computed at the stated UT; the place is irrelevant.

| Planet / event (UT) | CK (deg) | bala | daily speed (deg/day) |
|---|---|---|---|
| Ma opposition 2003-08-28 17:56 | 178.559 | 59.520 | −0.267 |
| Ma conjunction 2004-09-15 12:00 | 0.144 | 0.048 | +0.642 |
| Ve inferior conj. 2004-06-08 08:43 | 179.790 | 59.930 | −0.629 |
| Ve superior conj. 2005-03-31 12:00 | 1.774 | 0.591 | +1.242 |
| Me inferior conj. 2016-05-09 14:57 | 167.884 | 55.961 | −0.609 |
| Ju conjunction 2004-09-21 12:00 | 2.228 | 0.743 | +0.216 |
| Ju opposition 2023-11-03 05:00 | 177.111 | 59.037 | −0.136 |
| Sa opposition 2023-08-27 08:00 | 178.662 | 59.554 | −0.076 |
| Sa conjunction 2024-02-28 12:00 | 4.877 | 1.626 | +0.122 |

Natonnata at Ujjain (23.1765 N, 75.7885 E) on 2000-03-20 (B3.1, apparent):

| UT | H (deg) | Su group | Mo group |
|---|---|---|---|
| 06:57 | −1.822 | 59.393 | 0.607 |
| 18:57 | 178.216 | 0.595 | 59.405 |
| 00:00 | −106.093 | 24.636 | 35.364 |
| 12:00 | 73.944 | 35.352 | 24.648 |

### B12.2 Full-chart vectors — COMPUTED, DEFAULT settings

Planet inputs are listed so the formula layer can be tested without an ephemeris. Bhava bala is given for V1 and V2. V3 is a pre-sunrise birth: vara = previous civil day. V4 and V5 contain planetary wars.

#### V1 — 1947-08-14 18:30 UT (= 15 Aug 1947 00:00 IST), New Delhi; lat 28.6139, lon 77.2090 (east +)

Inputs (Swiss Ephemeris 2.10 via pyswisseph, SEFLG_SWIEPH, apparent geocentric, Lahiri `SE_SIDM_LAHIRI`; JD in UT):

| quantity | value |
|---|---|
| JD_UT | 2432412.270833 |
| ayanamsa | 23.125451 |
| Asc (sid) | 37.732270 |
| MC (sid) | 291.453260 |
| sunrise / sunset / next sunrise (JD_UT) | 2432411.513120 / 2432412.064260 / 2432412.513501 |
| Sun hour angle H (deg, + west) | 173.5431 |
| Su sid / trop / lat | 117.989017 / 141.110839 / 0.000026 |
| Mo sid / trop / lat | 93.983569 / 117.105390 / 4.267247 |
| Ma sid / trop / lat | 67.456238 / 90.578059 / 0.248151 |
| Me sid / trop / lat | 103.674277 / 126.796099 / 0.773369 |
| Ju sid / trop / lat | 205.877686 / 228.999508 / 0.850959 |
| Ve sid / trop / lat | 112.561196 / 135.683017 / 1.114561 |
| Sa sid / trop / lat | 110.473051 / 133.594872 / 0.751375 |
| Rahu (true node, sid) | 35.745807 |

Derived: nature (+1 benefic/-1 malefic) Su -1, Mo -1, Ma -1, Me -1, Ju +1, Ve +1, Sa -1; tribhaga part ('night', 1); abda Ve; masa Ve; vara Ju; hora Me (index 18); yuddha none.

| component (virupas) | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| uchcha | 24.00 | 39.67 | 16.85 | 39.56 | 23.04 | 21.48 | 30.16 |
| saptavargaja | 114.00 | 118.00 | 105.00 | 79.00 | 90.00 | 64.00 | 104.00 |
| ojayugma | 0.00 | 15.00 | 30.00 | 0.00 | 15.00 | 30.00 | 0.00 |
| kendradi | 15.00 | 15.00 | 30.00 | 15.00 | 15.00 | 15.00 | 15.00 |
| drekkana | 0.00 | 0.00 | 15.00 | 0.00 | 0.00 | 0.00 | 15.00 |
| sthana | 153.00 | 187.67 | 196.85 | 133.56 | 143.04 | 130.48 | 164.16 |
| dig | 2.18 | 54.18 | 14.67 | 38.02 | 3.95 | 59.63 | 24.25 |
| natonnata | 2.15 | 57.85 | 57.85 | 60.00 | 2.15 | 2.15 | 57.85 |
| paksha | 52.00 | 52.00 | 52.00 | 52.00 | 8.00 | 8.00 | 52.00 |
| tribhaga | 0.00 | 0.00 | 0.00 | 0.00 | 60.00 | 60.00 | 0.00 |
| abda | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 15.00 | 0.00 |
| masa | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 30.00 | 0.00 |
| vara | 0.00 | 0.00 | 0.00 | 0.00 | 45.00 | 0.00 | 0.00 |
| hora | 0.00 | 0.00 | 0.00 | 60.00 | 0.00 | 0.00 | 0.00 |
| ayana | 48.49 | 3.47 | 60.00 | 53.76 | 7.65 | 50.64 | 8.59 |
| yuddha | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| kala | 102.64 | 113.31 | 169.84 | 225.76 | 122.81 | 165.79 | 118.43 |
| cheshta | 48.49 | 52.00 | 24.26 | 20.22 | 31.36 | 3.63 | 3.65 |
| naisargika | 60.00 | 51.43 | 17.14 | 25.71 | 34.29 | 42.86 | 8.57 |
| drik | 11.38 | 55.95 | 39.21 | 50.32 | -60.77 | 44.77 | 46.08 |
| total | 377.70 | 514.53 | 461.98 | 493.59 | 274.68 | 447.16 | 365.14 |
| rupas | 6.29 | 8.58 | 7.70 | 8.23 | 4.58 | 7.45 | 6.09 |
| ratio | 0.97 | 1.43 | 1.54 | 1.18 | 0.70 | 1.36 | 1.22 |
| ishta | 34.12 | 45.42 | 20.22 | 28.28 | 26.88 | 8.83 | 10.50 |
| kashta | 20.35 | 12.75 | 39.27 | 28.52 | 32.53 | 46.60 | 41.01 |
| cheshta kendra (deg) | – | – | 72.792 | 60.659 | 94.086 | 10.893 | 10.960 |

Saptavargaja per varga (D1,D2,D3,D7,D9,D12,D30): Su 10,30,20,10,20,4,20; Mo 30,30,30,4,10,10,4; Ma 10,20,10,20,10,20,15; Me 2,2,15,15,15,15,15; Ju 10,20,10,10,10,20,10; Ve 2,2,15,10,10,15,10; Sa 2,2,15,10,30,15,30

Bhava bala (V1; birth-time class = night; Porphyry/Sripati madhyas):

| bhava | madhya | sign# | dig class | adhipati | dig | drishti | occupation | day/night | total |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 37.7323 | 2 | chatushpada | 447.16 | 24.57 | 37.58 | +0 | 15 | 524.31 |
| 2 | 62.3059 | 3 | nara | 493.59 | 51.81 | 41.79 | -60 | 0 | 527.19 |
| 3 | 86.8796 | 3 | nara | 493.59 | 43.62 | 59.50 | +0 | 0 | 596.71 |
| 4 | 111.4533 | 4 | keeta | 514.53 | 24.57 | 45.46 | -60 | 15 | 539.57 |
| 5 | 146.8796 | 5 | chatushpada | 377.70 | 11.81 | -18.33 | +0 | 0 | 371.17 |
| 6 | 182.3059 | 7 | nara | 447.16 | 11.81 | -72.96 | +0 | 0 | 386.01 |
| 7 | 217.7323 | 8 | keeta | 461.98 | 60.00 | -49.44 | +60 | 0 | 532.53 |
| 8 | 242.3059 | 9 | nara | 274.68 | 8.19 | -26.90 | +0 | 15 | 270.98 |
| 9 | 266.8796 | 9 | chatushpada | 274.68 | 51.81 | -35.75 | +0 | 15 | 305.74 |
| 10 | 291.4533 | 10 | jalachara | 365.14 | 0.00 | -53.77 | +0 | 15 | 326.37 |
| 11 | 326.8796 | 11 | nara | 365.14 | 36.38 | -3.99 | +0 | 0 | 397.53 |
| 12 | 2.3059 | 1 | chatushpada | 461.98 | 36.38 | -19.13 | +0 | 15 | 494.23 |

#### V2 — 2000-01-01 12:00 UT, Ujjain; lat 23.1765, lon 75.7885 (east +)

Inputs (Swiss Ephemeris 2.10 via pyswisseph, SEFLG_SWIEPH, apparent geocentric, Lahiri `SE_SIDM_LAHIRI`; JD in UT):

| quantity | value |
|---|---|
| JD_UT | 2451545.000000 |
| ayanamsa | 23.857092 |
| Asc (sid) | 72.449136 |
| MC (sid) | 332.055828 |
| sunrise / sunset / next sunrise (JD_UT) | 2451544.567856 / 2451545.015571 / 2451545.568073 |
| Sun hour angle H (deg, + west) | 74.9672 |
| Su sid / trop / lat | 256.515696 / 280.368919 / 0.000227 |
| Mo sid / trop / lat | 199.470529 / 223.323751 / 5.170741 |
| Ma sid / trop / lat | 304.110080 / 327.963303 / -1.067785 |
| Me sid / trop / lat | 248.036054 / 271.889277 / -0.994829 |
| Ju sid / trop / lat | 1.399865 / 25.253087 / -1.262188 |
| Ve sid / trop / lat | 217.712566 / 241.565788 / 2.066349 |
| Sa sid / trop / lat | 16.542441 / 40.395663 / -2.444855 |
| Rahu (true node, sid) | 100.100800 |

Derived: nature (+1 benefic/-1 malefic) Su -1, Mo -1, Ma -1, Me -1, Ju +1, Ve +1, Sa -1; tribhaga part ('day', 2); abda Me; masa Su; vara Sa; hora Su (index 10); yuddha none.

| component (virupas) | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| uchcha | 22.17 | 4.51 | 57.96 | 32.32 | 28.80 | 13.57 | 1.15 |
| saptavargaja | 104.00 | 92.00 | 145.00 | 60.00 | 130.00 | 110.00 | 32.00 |
| ojayugma | 30.00 | 15.00 | 15.00 | 30.00 | 30.00 | 30.00 | 30.00 |
| kendradi | 60.00 | 30.00 | 15.00 | 60.00 | 30.00 | 15.00 | 30.00 |
| drekkana | 0.00 | 15.00 | 15.00 | 0.00 | 15.00 | 0.00 | 0.00 |
| sthana | 216.17 | 156.51 | 247.96 | 182.32 | 233.80 | 168.57 | 93.15 |
| dig | 34.82 | 44.20 | 50.68 | 1.47 | 36.32 | 38.11 | 18.64 |
| natonnata | 35.01 | 24.99 | 24.99 | 60.00 | 35.01 | 35.01 | 24.99 |
| paksha | 40.98 | 40.98 | 40.98 | 40.98 | 19.02 | 19.02 | 40.98 |
| tribhaga | 0.00 | 0.00 | 0.00 | 0.00 | 60.00 | 0.00 | 60.00 |
| abda | 0.00 | 0.00 | 0.00 | 15.00 | 0.00 | 0.00 | 0.00 |
| masa | 30.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| vara | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 45.00 |
| hora | 60.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| ayana | 0.52 | 50.26 | 14.42 | 59.98 | 42.49 | 3.80 | 10.90 |
| yuddha | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| kala | 166.52 | 116.23 | 80.40 | 175.97 | 156.52 | 57.83 | 181.87 |
| cheshta | 0.52 | 40.98 | 20.41 | 7.97 | 36.45 | 26.35 | 41.59 |
| naisargika | 60.00 | 51.43 | 17.14 | 25.71 | 34.29 | 42.86 | 8.57 |
| drik | 42.66 | 30.75 | -27.11 | 45.84 | -50.51 | 26.19 | -44.97 |
| total | 520.69 | 440.10 | 389.49 | 439.29 | 446.86 | 359.91 | 298.85 |
| rupas | 8.68 | 7.33 | 6.49 | 7.32 | 7.45 | 6.00 | 4.98 |
| ratio | 1.34 | 1.22 | 1.30 | 1.05 | 1.15 | 1.09 | 1.00 |
| ishta | 3.40 | 13.60 | 34.40 | 16.05 | 32.40 | 18.91 | 6.92 |
| kashta | 47.43 | 32.48 | 8.98 | 37.95 | 27.11 | 39.53 | 32.91 |
| cheshta kendra (deg) | – | – | 61.231 | 23.924 | 109.335 | 79.035 | 124.769 |

Saptavargaja per varga (D1,D2,D3,D7,D9,D12,D30): Su 10,20,20,10,30,4,10; Mo 15,30,4,4,4,15,20; Ma 15,20,15,15,30,20,30; Me 4,10,4,4,30,4,4; Ju 20,10,20,20,20,20,20; Ve 15,10,15,20,20,10,20; Sa 10,2,2,2,2,10,4

Bhava bala (V2; birth-time class = twilight; Porphyry/Sripati madhyas):

| bhava | madhya | sign# | dig class | adhipati | dig | drishti | occupation | day/night | total |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 72.4491 | 3 | nara | 439.29 | 60.00 | -51.08 | +0 | 15 | 463.20 |
| 2 | 98.9847 | 4 | keeta | 440.10 | 8.85 | -36.28 | +0 | 0 | 412.67 |
| 3 | 125.5203 | 5 | chatushpada | 520.69 | 8.85 | -5.67 | +0 | 0 | 523.86 |
| 4 | 152.0558 | 6 | nara | 439.29 | 33.46 | -36.66 | +0 | 15 | 451.09 |
| 5 | 185.5203 | 7 | nara | 359.91 | 22.31 | 38.49 | +0 | 0 | 420.71 |
| 6 | 218.9847 | 8 | keeta | 389.49 | 48.85 | 25.87 | +0 | 0 | 464.21 |
| 7 | 252.4491 | 9 | nara | 446.86 | 0.00 | 44.18 | +0 | 15 | 506.04 |
| 8 | 278.9847 | 10 | chatushpada | 298.85 | 42.31 | 1.48 | +0 | 0 | 342.64 |
| 9 | 305.5203 | 11 | nara | 298.85 | 17.69 | -27.29 | -60 | 0 | 229.26 |
| 10 | 332.0558 | 12 | jalachara | 446.86 | 0.00 | -42.80 | +0 | 15 | 419.06 |
| 11 | 5.5203 | 1 | chatushpada | 389.49 | 48.85 | -51.71 | +0 | 0 | 386.62 |
| 12 | 38.9847 | 2 | chatushpada | 359.91 | 37.69 | -12.10 | +0 | 0 | 385.50 |

#### V3 — 1985-12-25 21:00 UT (= 26 Dec 02:30 IST, pre-sunrise), Mumbai; lat 19.0760, lon 72.8777 (east +)

Inputs (Swiss Ephemeris 2.10 via pyswisseph, SEFLG_SWIEPH, apparent geocentric, Lahiri `SE_SIDM_LAHIRI`; JD in UT):

| quantity | value |
|---|---|
| JD_UT | 2446425.375000 |
| ayanamsa | 23.661300 |
| Asc (sid) | 186.578046 |
| MC (sid) | 96.350039 |
| sunrise / sunset / next sunrise (JD_UT) | 2446424.568551 / 2446425.026598 / 2446425.568862 |
| Sun hour angle H (deg, + west) | -152.1958 |
| Su sid / trop / lat | 250.367341 / 274.025890 / 0.000112 |
| Mo sid / trop / lat | 54.363575 / 78.022124 / 3.289165 |
| Ma sid / trop / lat | 193.162128 / 216.820678 / 1.058989 |
| Me sid / trop / lat | 230.668460 / 254.327009 / 1.097282 |
| Ju sid / trop / lat | 293.312743 / 316.971292 / -0.803570 |
| Ve sid / trop / lat | 244.438845 / 268.097395 / -0.089086 |
| Sa sid / trop / lat | 220.847654 / 244.506204 / 1.801830 |
| Rahu (true node, sid) | 14.179821 |

Derived: nature (+1 benefic/-1 malefic) Su -1, Mo +1, Ma -1, Me -1, Ju +1, Ve +1, Sa -1; tribhaga part ('night', 1); abda Su; masa Mo; vara Me; hora Su (index 19); yuddha none.

| component (virupas) | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| uchcha | 20.12 | 52.88 | 25.05 | 38.11 | 6.10 | 22.48 | 53.05 |
| saptavargaja | 130.00 | 81.00 | 120.00 | 77.00 | 110.00 | 117.00 | 74.00 |
| ojayugma | 15.00 | 15.00 | 15.00 | 0.00 | 0.00 | 15.00 | 15.00 |
| kendradi | 15.00 | 30.00 | 60.00 | 30.00 | 60.00 | 15.00 | 30.00 |
| drekkana | 0.00 | 0.00 | 0.00 | 15.00 | 0.00 | 0.00 | 0.00 |
| sthana | 180.12 | 178.88 | 220.05 | 160.11 | 176.10 | 169.48 | 172.05 |
| dig | 8.66 | 14.00 | 27.73 | 45.30 | 24.42 | 49.36 | 11.42 |
| natonnata | 9.27 | 50.73 | 50.73 | 60.00 | 9.27 | 9.27 | 50.73 |
| paksha | 5.33 | 54.67 | 5.33 | 5.33 | 54.67 | 54.67 | 5.33 |
| tribhaga | 0.00 | 0.00 | 0.00 | 0.00 | 60.00 | 60.00 | 0.00 |
| abda | 15.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| masa | 0.00 | 30.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| vara | 0.00 | 0.00 | 0.00 | 45.00 | 0.00 | 0.00 | 0.00 |
| hora | 60.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| ayana | 0.08 | 0.69 | 12.36 | 58.82 | 9.86 | 0.02 | 56.92 |
| yuddha | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| kala | 89.68 | 136.09 | 68.43 | 169.15 | 133.79 | 123.95 | 112.99 |
| cheshta | 0.08 | 54.67 | 23.24 | 27.84 | 16.18 | 3.91 | 10.93 |
| naisargika | 60.00 | 51.43 | 17.14 | 25.71 | 34.29 | 42.86 | 8.57 |
| drik | 9.60 | -23.15 | 52.88 | 13.54 | -41.12 | 11.08 | 14.47 |
| total | 348.14 | 411.91 | 409.47 | 441.65 | 343.67 | 400.64 | 330.44 |
| rupas | 5.80 | 6.87 | 6.82 | 7.36 | 5.73 | 6.68 | 5.51 |
| ratio | 0.89 | 1.14 | 1.36 | 1.05 | 0.88 | 1.21 | 1.10 |
| ishta | 1.26 | 53.76 | 24.13 | 32.57 | 9.94 | 9.38 | 24.08 |
| kashta | 48.88 | 6.16 | 35.84 | 26.53 | 48.60 | 45.87 | 18.47 |
| cheshta kendra (deg) | – | – | 69.719 | 83.507 | 48.543 | 11.732 | 32.779 |

Saptavargaja per varga (D1,D2,D3,D7,D9,D12,D30): Su 20,30,20,10,10,20,20; Mo 45,10,4,4,10,4,4; Ma 15,20,15,15,15,20,20; Me 15,20,2,30,4,2,4; Ju 15,20,10,30,10,10,15; Ve 15,2,15,20,30,20,15; Sa 10,2,15,2,20,15,10

#### V4 — 2020-12-21 18:30 UT (Jupiter-Saturn yuddha), New Delhi; lat 28.6139, lon 77.2090 (east +)

Inputs (Swiss Ephemeris 2.10 via pyswisseph, SEFLG_SWIEPH, apparent geocentric, Lahiri `SE_SIDM_LAHIRI`; JD in UT):

| quantity | value |
|---|---|
| JD_UT | 2459205.270833 |
| ayanamsa | 24.150071 |
| Asc (sid) | 151.880701 |
| MC (sid) | 61.716346 |
| sunrise / sunset / next sunrise (JD_UT) | 2459204.569082 / 2459204.999471 / 2459205.569425 |
| Sun hour angle H (deg, + west) | 175.0998 |
| Su sid / trop / lat | 246.213629 / 270.359054 / -0.000219 |
| Mo sid / trop / lat | 333.814170 / 357.959596 / -5.233394 |
| Ma sid / trop / lat | 359.069180 / 23.214605 / 0.641422 |
| Me sid / trop / lat | 247.134696 / 271.280121 / -1.578750 |
| Ju sid / trop / lat | 276.342116 / 300.487541 / -0.480297 |
| Ve sid / trop / lat | 223.465139 / 247.610564 / 1.059129 |
| Sa sid / trop / lat | 276.341387 / 300.486812 / -0.378525 |
| Rahu (true node, sid) | 55.728380 |

Derived: nature (+1 benefic/-1 malefic) Su -1, Mo +1, Ma -1, Me -1, Ju +1, Ve +1, Sa -1; tribhaga part ('night', 1); abda Me; masa Sa; vara Mo; hora Ju (index 16); yuddha Sa beats Ju by 77.25.

| component (virupas) | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| uchcha | 18.74 | 40.27 | 39.64 | 32.62 | 0.45 | 15.49 | 34.55 |
| saptavargaja | 110.00 | 108.00 | 155.00 | 115.00 | 92.00 | 54.00 | 134.00 |
| ojayugma | 15.00 | 15.00 | 0.00 | 30.00 | 15.00 | 30.00 | 15.00 |
| kendradi | 60.00 | 60.00 | 60.00 | 60.00 | 30.00 | 15.00 | 30.00 |
| drekkana | 15.00 | 0.00 | 0.00 | 0.00 | 15.00 | 15.00 | 0.00 |
| sthana | 218.74 | 223.27 | 254.64 | 237.62 | 152.45 | 129.49 | 213.55 |
| dig | 1.50 | 29.30 | 39.12 | 28.25 | 18.51 | 53.92 | 41.49 |
| natonnata | 1.63 | 58.37 | 58.37 | 60.00 | 1.63 | 1.63 | 58.37 |
| paksha | 30.80 | 29.20 | 30.80 | 30.80 | 29.20 | 29.20 | 30.80 |
| tribhaga | 0.00 | 0.00 | 0.00 | 0.00 | 60.00 | 60.00 | 0.00 |
| abda | 0.00 | 0.00 | 0.00 | 15.00 | 0.00 | 0.00 | 0.00 |
| masa | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 30.00 |
| vara | 0.00 | 45.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| hora | 0.00 | 0.00 | 0.00 | 0.00 | 60.00 | 0.00 | 0.00 |
| ayana | 0.00 | 31.04 | 41.53 | 59.99 | 4.35 | 2.39 | 55.65 |
| yuddha | 0.00 | 0.00 | 0.00 | 0.00 | -77.25 | 0.00 | 77.25 |
| kala | 32.43 | 163.60 | 130.70 | 165.79 | 77.94 | 93.22 | 252.06 |
| cheshta | 0.00 | 29.20 | 41.93 | 3.31 | 11.67 | 14.72 | 10.93 |
| naisargika | 60.00 | 51.43 | 17.14 | 25.71 | 34.29 | 42.86 | 8.57 |
| drik | -3.16 | -33.32 | -21.78 | -3.16 | 0.00 | -6.91 | 0.00 |
| total | 309.51 | 463.48 | 461.75 | 457.53 | 294.86 | 327.30 | 526.61 |
| rupas | 5.16 | 7.72 | 7.70 | 7.63 | 4.91 | 5.45 | 8.78 |
| ratio | 0.79 | 1.29 | 1.54 | 1.09 | 0.76 | 0.99 | 1.76 |
| ishta | 0.11 | 34.29 | 40.77 | 10.39 | 2.29 | 15.10 | 19.43 |
| kashta | 49.76 | 24.65 | 19.18 | 39.40 | 53.65 | 44.89 | 35.34 |
| cheshta kendra (deg) | – | – | 125.794 | 9.934 | 35.024 | 44.174 | 32.791 |

Saptavargaja per varga (D1,D2,D3,D7,D9,D12,D30): Su 20,30,20,10,10,10,10; Mo 15,30,15,20,20,4,4; Ma 20,20,30,20,20,15,30; Me 15,10,15,15,30,15,15; Ju 4,20,4,20,4,30,10; Ve 4,2,15,10,4,4,15; Sa 30,10,30,10,30,4,20

#### V5 — 2022-04-05 06:00 UT (Mars-Saturn yuddha; Sun near sunrise), London; lat 51.5074, lon -0.1278 (east +)

Inputs (Swiss Ephemeris 2.10 via pyswisseph, SEFLG_SWIEPH, apparent geocentric, Lahiri `SE_SIDM_LAHIRI`; JD in UT):

| quantity | value |
|---|---|
| JD_UT | 2459674.750000 |
| ayanamsa | 24.168027 |
| Asc (sid) | 6.397344 |
| MC (sid) | 258.161759 |
| sunrise / sunset / next sunrise (JD_UT) | 2459674.726969 / 2459675.278248 / 2459675.725413 |
| Sun hour angle H (deg, + west) | -90.8220 |
| Su sid / trop / lat | 351.273768 / 15.437758 / -0.000018 |
| Mo sid / trop / lat | 37.310423 / 61.474414 / 0.774340 |
| Ma sid / trop / lat | 298.370833 / 322.534824 / -1.261873 |
| Me sid / trop / lat | 353.723198 / 17.887189 / -0.689621 |
| Ju sid / trop / lat | 328.126354 / 352.290345 / -1.015247 |
| Ve sid / trop / lat | 305.421570 / 329.585560 / 0.479156 |
| Sa sid / trop / lat | 298.255474 / 322.419464 / -0.954238 |
| Rahu (true node, sid) | 28.763643 |

Derived: nature (+1 benefic/-1 malefic) Su -1, Mo +1, Ma -1, Me -1, Ju +1, Ve +1, Sa -1; tribhaga part ('day', 0); abda Sa; masa Me; vara Ma; hora Ma (index 0); yuddha Sa beats Ma by 79.59.

| component (virupas) | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| uchcha | 53.76 | 58.56 | 59.88 | 2.91 | 17.71 | 42.81 | 27.25 |
| saptavargaja | 120.00 | 170.00 | 98.00 | 100.00 | 84.00 | 104.00 | 127.00 |
| ojayugma | 0.00 | 30.00 | 0.00 | 15.00 | 30.00 | 15.00 | 0.00 |
| kendradi | 15.00 | 30.00 | 60.00 | 15.00 | 30.00 | 30.00 | 60.00 |
| drekkana | 0.00 | 0.00 | 0.00 | 15.00 | 0.00 | 0.00 | 15.00 |
| sthana | 188.76 | 288.56 | 217.88 | 147.91 | 161.71 | 191.81 | 229.25 |
| dig | 28.96 | 46.38 | 46.60 | 55.78 | 47.24 | 15.75 | 22.71 |
| natonnata | 29.73 | 30.27 | 30.27 | 60.00 | 29.73 | 29.73 | 30.27 |
| paksha | 44.65 | 15.35 | 44.65 | 44.65 | 15.35 | 15.35 | 44.65 |
| tribhaga | 0.00 | 0.00 | 0.00 | 60.00 | 60.00 | 0.00 | 0.00 |
| abda | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 15.00 |
| masa | 0.00 | 0.00 | 0.00 | 30.00 | 0.00 | 0.00 | 0.00 |
| vara | 0.00 | 0.00 | 45.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| hora | 0.00 | 0.00 | 60.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| ayana | 37.77 | 3.83 | 12.09 | 38.97 | 26.09 | 15.15 | 47.95 |
| yuddha | 0.00 | 0.00 | -79.59 | 0.00 | 0.00 | 0.00 | 79.59 |
| kala | 112.15 | 49.45 | 112.43 | 233.63 | 131.16 | 60.22 | 217.47 |
| cheshta | 37.77 | 15.35 | 21.42 | 8.85 | 7.43 | 34.78 | 17.04 |
| naisargika | 60.00 | 51.43 | 17.14 | 25.71 | 34.29 | 42.86 | 8.57 |
| drik | -3.76 | 2.40 | 4.87 | -4.06 | 1.15 | 3.99 | 4.88 |
| total | 423.88 | 453.57 | 420.34 | 467.81 | 382.98 | 349.40 | 499.93 |
| rupas | 7.06 | 7.56 | 7.01 | 7.80 | 6.38 | 5.82 | 8.33 |
| ratio | 1.09 | 1.26 | 1.40 | 1.11 | 0.98 | 1.06 | 1.67 |
| ishta | 45.06 | 29.98 | 35.81 | 5.07 | 11.47 | 38.59 | 21.55 |
| kashta | 11.78 | 8.01 | 2.18 | 54.04 | 47.15 | 20.82 | 37.51 |
| cheshta kendra (deg) | – | – | 64.266 | 26.546 | 22.302 | 104.347 | 51.121 |

Saptavargaja per varga (D1,D2,D3,D7,D9,D12,D30): Su 20,30,20,10,10,20,10; Mo 45,30,15,15,15,30,20; Ma 4,20,10,4,10,20,30; Me 15,10,15,15,15,15,15; Ju 15,20,2,20,10,15,2; Ve 20,10,20,4,15,15,20; Sa 30,10,20,30,20,15,2

### B12.3 Invariant vectors — COMPUTED

For V1–V5, Total(`sunMoonCheshta = "raman"`) − Total(`"bphs"`) = 0 for every planet, to |Δ| < 1e-9 [V].

### B12.4 B.V. Raman's worked example (*Graha and Bhava Balas*) — secondary transcription cross-check

The book itself was **not located** in an accessible copy, so no page references can be given (UNVERIFIED).

PYJ `tests/pvr_tests.py::shadbala_BVRamanBook_tests` transcribes the following:
- Chart: 1918-10-16, 14:22:16 IST (UTC+5:30), lat 13°00′ N, long 77°35′ E, Raman ayanamsa.
- Planet longitudes: Su 180°53′55″, Mo 311°17′19″, Ma 229°30′34″, Me 181°31′34″, Ju 84°00′49″, Ve 171°09′56″, Sa 124°22′41″.
- Expected component values, shown in the table below.

Caution: some of the "expected" values are demonstrably PYJ program output, not book values:
- Mars Dig bala 64.30 exceeds the 60 maximum and equals PYJ's unfolded dig formula.
- The test's Yuddha row (Me −0.80, Ju +0.80) pairs planets 97° apart.

So the transcription is used **only as a corroborating cross-check**, never as ground truth.

Below:
- "ours (Raman settings)" = this spec with `saptavargaja.points = raman`, `drekkanaOrder = raman`, `sunMoonCheshta = raman`, `drik.jupiterMercuryFull = false`.
- Planet longitudes = the transcribed book values.
- Asc, MC and Sun hour angle come from SE for that instant.

| component | source | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|---|
| uchcha | transcription | 3.00 | 32.75 | 37.06 | 54.50 | 56.33 | 1.95 | 34.08 |
| uchcha | ours (Raman settings) | 3.03 | 32.76 | 37.17 | 54.49 | 56.34 | 1.94 | 34.79 |
| saptavargaja | transcription | 90.00 | 48.75 | 90.00 | 135.00 | 71.25 | 116.25 | 97.50 |
| saptavargaja | ours (Raman settings) | 90.00 | 48.75 | 90.00 | 135.00 | 71.25 | 116.25 | 97.50 |
| ojayugma | transcription | 30.00 | 15.00 | 15.00 | 30.00 | 15.00 | 30.00 | 15.00 |
| ojayugma | ours (Raman settings) | 30.00 | 15.00 | 15.00 | 30.00 | 15.00 | 30.00 | 15.00 |
| kendradi | transcription | 60.00 | 30.00 | 30.00 | 60.00 | 15.00 | 15.00 | 30.00 |
| kendradi | ours (Raman settings) | 60.00 | 30.00 | 30.00 | 60.00 | 15.00 | 15.00 | 30.00 |
| drekkana | transcription | 15.00 | 0.00 | 0.00 | 0.00 | 0.00 | 15.00 | 0.00 |
| drekkana | ours (Raman settings) | 15.00 | 0.00 | 0.00 | 0.00 | 0.00 | 15.00 | 0.00 |
| sthana | transcription | 198.00 | 126.50 | 172.06 | 279.50 | 157.58 | 178.20 | 177.30 |
| sthana | ours (Raman settings) | 198.03 | 126.51 | 172.17 | 279.49 | 157.59 | 178.19 | 177.29 |
| paksha | transcription | 16.54 | 86.92 | 16.54 | 16.54 | 43.46 | 43.46 | 16.54 |
| paksha | ours (Raman settings) | 16.54 | 86.93 | 16.54 | 16.54 | 43.46 | 43.46 | 16.54 |
| tribhaga | transcription | 0.00 | 0.00 | 0.00 | 0.00 | 60.00 | 0.00 | 60.00 |
| tribhaga | ours (Raman settings) | 0.00 | 0.00 | 0.00 | 0.00 | 60.00 | 0.00 | 60.00 |
| abda | transcription | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 15.00 |
| abda | ours (Raman settings) | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 15.00 |
| masa | transcription | 0.00 | 0.00 | 0.00 | 30.00 | 0.00 | 0.00 | 0.00 |
| masa | ours (Raman settings) | 0.00 | 0.00 | 0.00 | 30.00 | 0.00 | 0.00 | 0.00 |
| vara | transcription | 0.00 | 0.00 | 0.00 | 45.00 | 0.00 | 0.00 | 0.00 |
| vara | ours (Raman settings) | 0.00 | 0.00 | 0.00 | 45.00 | 0.00 | 0.00 | 0.00 |
| hora | transcription | 0.00 | 60.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| hora | ours (Raman settings) | 0.00 | 60.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| ayana | transcription | 38.12 | 43.44 | 1.84 | 41.25 | 59.40 | 23.75 | 13.75 |
| ayana | ours (Raman settings) | 37.92 | 43.50 | 1.77 | 41.34 | 58.87 | 23.71 | 13.42 |
| naisargika | transcription | 60.00 | 51.43 | 17.14 | 25.70 | 34.28 | 42.85 | 8.57 |
| naisargika | ours (Raman settings) | 60.00 | 51.43 | 17.14 | 25.71 | 34.29 | 42.86 | 8.57 |
| drik | transcription | 15.86 | -21.73 | 0.95 | 15.64 | -16.04 | 18.47 | 7.21 |
| drik | ours (Raman settings) | 15.87 | -21.73 | 0.96 | 15.64 | -16.02 | 18.45 | 7.20 |
| dig | transcription | 48.10 | 31.56 | 64.30 | 21.09 | 11.50 | 15.15 | 58.02 |
| dig | ours (Raman settings) | 48.39 | 31.85 | 55.41 | 21.38 | 11.13 | 14.85 | 57.67 |
| natonnata | transcription | 48.32 | 11.68 | 11.68 | 60.00 | 48.32 | 48.32 | 11.68 |
| natonnata | ours (Raman settings) | 48.60 | 11.40 | 11.40 | 60.00 | 48.60 | 48.60 | 11.40 |
| cheshta | transcription | 0.00 | 0.00 | 22.23 | 2.30 | 35.26 | 5.95 | 21.14 |
| cheshta | ours (Raman settings) | 0.00 | 0.00 | 22.17 | 6.60 | 35.71 | 6.67 | 21.00 |
| saptavargaja | ours (DEFAULT bphs points) | 100.00 | 57.00 | 100.00 | 125.00 | 79.00 | 114.00 | 100.00 |
| drekkana | ours (DEFAULT bphs order) | 15.00 | 15.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |

Our Asc/MC for this instant (SE, SIDM_RAMAN): Asc 297.396, MC 215.727; Sun hour angle 34.202 deg.

Reading the comparison:

| Agreement | Components |
|---|---|
| Exact | Saptavargaja, Ojayugma, Kendradi, Drekkana, Paksha, Tribhaga, Abda, Masa, Vara, Hora, Naisargika |
| Within 0.02 | Drik (quarter-all weighting) |
| Within 0.11 | Sthana totals; Uchcha except Saturn (the transcription's Saturn Uchcha 34.08 is inconsistent with its own Sthana total, which matches ours) |
| Small, expected differences | Dig and Natonnata (different Asc/MC and midnight conventions); Ayana (ayanamsa and ephemeris differences, ≤ 0.53); Cheshta for Me and Ve (SS vs modern mean planets, B4) |

---

## C. UNVERIFIED items (consolidated)

1. JHora's actual defaults for every setting. JHora was not available. PyJHora is a re-implementation, not JHora.
2. B.V. Raman, *Graha and Bhava Balas*: the book was not accessed. Every "Raman" attribution, page reference and the worked-example values themselves are unverified (B12.4).
3. ~~PVR book page numbers~~: resolved in review. The vectors were checked against a text extraction of the book (pp. 157–165). The edition and printing are still unconfirmed.
4. Moolatrikona degree ranges (B0.1); BPHS ch. 3 and ch. 4 verse numbers; the Kakshya order (A3).
5. The Ekadhipatya `emptyGreaterRule` default (makeEqual vs Santhanam's literal subtraction) and node occupancy (A5).
6. Graha/rasi multiplier text-vs-table conflicts (A6). Defaults follow the worked examples.
7. ~~Component-minimum column order Kala/Cheshta (B7)~~: resolved in review (three translations agree).
7a. DISPUTED: the ahargana count for abda/masa, "elapsed" vs "inclusive" (B3.4); the special-aspect model, Santhanam's notes vs the BPHS verses (B0.4); the Moon's Paksha nature (B3.2).
8. Ishta/Kashta formula attribution (B8). The BPHS rasmi scale interpretation.
9. Bhava bala: the twilight window, "dual" vs Ubhayodaya signs, Mercury's full aspect when malefic, and Raman's tabular bhava digbala (B9).
10. The Meeus Table 31.A citation. The coefficients themselves were empirically validated.
11. Yuddha victor criteria beyond SS 7.21; the Raman diameter method (B3.6).
12. The Surya-Siddhanta/Raman mean-planet model for Cheshta (reserved, not specified).

## D. How the COMPUTED vectors were produced (reproducibility)

Scripts live in `/private/tmp/claude-502/s/678853720157/scratchpad/research/strength/`. They are throwaway and not part of the engine. They were run with the oracle venv (`python -I`), pyswisseph against SE 2.10 data in `jyotish/resources/ephe`.

| Script | What it does |
|---|---|
| `av.py` | Ashtakavarga reference written from A1–A6. |
| `av_check.py`, `av_check2.py` | Reproduce the PVR Charts 6, 7 and 12 BAV/SAV, the Chart 6 Prastara, and the Chart 7 pinda sensitivity grid (Virgo 5/6 × occupancy × rule variants). |
| `shadbala.py` | Shadbala and Bhava bala reference written from Part B. Uses `swe_calc_ut` (apparent geocentric, SEFLG_SIDEREAL with SE_SIDM_LAHIRI; tropical for Ayana/Cheshta), `swe_houses_ex(…,'O', SEFLG_SIDEREAL)`, `swe_rise_trans` (defaults), `swe_sidtime`. |
| `gen_vectors.py`, `gen_units.py`, `gen_frag.py` | Emit the B12 tables. |
| `meanlon_check.py` | §D.3 validation of the Meeus coefficients. |
| `run_raman.py` | Raman cross-check. |

- **D.1** Pinda sensitivity: see A8.2. With all defaults the result is 21/21 values equal to PVR's book.
- **D.2** Raman Table I alignment. PYJ `_abdadhipathi` uses `day = (floor(D/360)*3+1) % 7` with `abdahipathi_weekdays = [Ma, Me, Ju, Ve, Sa, Su, Mo]` (index 0 = Tuesday), where D = 174 + 365/366-day year sums from 1951 + day-of-year. The 360-day boundary is at D = 0, i.e. 1951-07-10, with lord Wednesday.
  - *Review correction:* the researcher concluded "hence the effective year start is 1951-07-11". That does not follow. PYJ already assigns Wednesday on 07-10, a Tuesday.
  - PYJ therefore equals the "inclusive" count A + 1, not the "elapsed" formula. See §B3.4 (DISPUTED) and `research/rev_strength/abda.py`.
- **D.3** Mean longitudes: 3000 uniformly random JD_TT in [1800, 2200]. Extremes of (SE heliocentric − Meeus mean):

| Body | Min | Max | Mean |
|---|---|---|---|
| Me | −23.56 | +23.89 | 0.49 |
| Ve | −0.75 | +0.83 | 0.005 |
| Earth | −1.94 | +1.92 | −0.02 |
| Ma | −10.74 | +10.73 | 0.05 |
| Ju | −5.95 | +5.91 | 0.12 |
| Sa | −7.14 | +7.13 | 0.14 |

These are consistent with the equation of centre plus the Jupiter–Saturn great inequality.

---

## Review log

Adversarial review, 2026-12-06. Scripts are in `/private/tmp/claude-502/s/678853720157/scratchpad/research/rev_strength/`: `av.py`, `chk6.py`, `chk7.py`, `chkspec.py`, `vm.py`, `inputs.py`, `sb.py`, `bb.py`, `units.py`, `ml.py`, `abda.py` and `extra.py`. They were written independently from the researcher's scripts and run with the oracle venv (`python -I`).

The primary texts were read directly:
- BPHS-S1, Santhanam vol. 1, ch. 26–28: `research/dl/s1.txt`.
- BPHS-G e-text, ch. 26–28: `research/rev/bphs_plain.txt`.
- The PVR book text, §12.6–12.8 and the exercise answers: `research/dl/pvr2.txt`.

### Confirmed correct (no change)

**Ashtakavarga**
- The A1 bindu matrix was compared cell by cell with an independent table: 0 differences.
- The per-planet totals 48/49/39/54/56/52/39 and SAV 337 hold. The per-house TOTAL rows are correct.

**PVR published values**
- Every PVR value reproduces. Each was compared with the printed book, not the PyJHora copy:
  - Chart 6 BAV and SAV.
  - Chart 6 Mercury PAV (Table 27).
  - Chart 12 SAV.
  - Chart 7 BAV, the SoAV rows, and the rasi, graha and shodhya pindas.
  - The Example 40/41/43 Mercury pinda (77 + 75 = 152).

**Computed vectors**
- The AV-V1 and AV-V2 tables were recomputed in full: BAV, SAV, the Varahamihira SAV, the after-trikona and after-ekadhipatya rows, and the pindas. 0 differences.
- The full-chart inputs for V1–V5 were recomputed with pyswisseph and are identical: positions, Asc, MC, sunrise/sunset and hour angle.
- An independent Shadbala implementation reproduced every component of V1–V5 within 0.006 virupa: 0 mismatches over 5 charts × 7 planets × 24 rows.
- Bhava bala for V1 and V2 was recomputed independently. All 12 × 2 rows match.

**Unit vectors**
- Recomputed and matching: Natonnata at Ujjain; Cheshta kendra at the 9 astronomical events; the Meeus mean-longitude validation (2000 random instants); the Uchcha and Ayana tables (spot-checked by hand).

**Ahargana and texts**
- The N_KALI derivation (452.75 × 1,577,917,828) and the weekday arithmetic are correct.
- BPHS ch. 27 verse texts for Natonnata, Paksha, Tribhaga, Abda–Hora values, Ayana, v. 18, Drik v. 19, Yuddha v. 20, Cheshta vv. 24–25, Bhava bala vv. 26–31 and Required vv. 32–33 match the spec. Both translations were read.

### Changes made

| # | Section | Change | Source |
|---|---|---|---|
| 1 | B3.4, B10, D.2, B11, B12.1 | **Corrected a false claim.** The spec said its SS ahargana and PYJ's Raman "Table I" encoding "agree". They differ by one day at every 30- and 360-day boundary. That is about 3.3% of births for the Masa lord and 0.28% for the Abda lord. PYJ equals the "inclusive" count A + 1 exactly (0 mismatches over 1951–2099). Marked **DISPUTED**. Added setting `strength.shadbala.abdaMasa.aharganaCount`, kept DEFAULT "elapsed", and added boundary vectors for both. | PYJ `strength.py` `_abdadhipathi/_masadhipathi` (read); BPHS-G ch. 27 v. 13 translator note (Burgess's 1-Jan-1860 ahargana 714,404,108,573 against our 714,404,108,572); `abda.py` |
| 2 | B0.4, B11, B12.1b, B10 | **Mis-attribution corrected.** The +15/+30/+45 special-aspect model comes from Santhanam's *notes*. The BPHS *verses* 26.9–12 give different replacement curves. The spec had called the verse-like `pvrOverride` model "source UNVERIFIED". Added a `bphsVerse` model (full piecewise table and 28 × 4 unit vectors). Showed that PYJ's `pvrOverride` is not the verse model. Marked the default choice **DISPUTED** and kept `bphsAdditive`. | BPHS-S1 ch. 26 vv. 9–12 and notes pp. 255–258; BPHS-G ch. 26 vv. 9–12 |
| 3 | B8 | **Error fixed.** The `bphsRashmi` Ishta/Kashta variant used Ayana/Paksha as the Sun's and Moon's Cheshta. BPHS ch. 28 vv. 3–4 defines the Sun's Cheshta kendra as sayana Sun + 90° and the Moon's as Moon − Sun, folded. Rewrote the rule and added V1–V3 vectors. | BPHS-S1 ch. 28 vv. 3–4 (p. 289); BPHS-G ch. 28 vv. 3–4 |
| 4 | B3.2 | Marked Moon `paksha.moonMode` **DISPUTED**, with Santhanam's note ("always doubled whether in benefics or otherwise") against ch. 28 v. 4 (Moon's cheshta kendra = Mo − Su). Kept the default. Documented PYJ's unfolded Paksha bug. | BPHS-S1 ch. 27 notes to vv. 10–11; ch. 28 vv. 3–4; PYJ `_paksha_bala` |
| 5 | B7, C.7 | Component minimums (Kala 50/30/40, Cheshta 112/100/67) moved from UNVERIFIED to [V]. Three translations and Santhanam's table agree. | BPHS-S1 ch. 27 vv. 34–36 and note table; BPHS-G |
| 6 | §0 PVR row, A2.1, A4, A5, A6, A8.2, A8.4, A8.4b, C.3 | PVR provenance upgraded from "PyJHora transcription only" to "checked against book text", with page numbers. Example numbering fixed: the pinda example is **Example 43**, and Example 42 is the set of hypothetical ekadhipatya cases (the spec had "Graha pinda (Ex. 41)", "Shodhya pinda (Ex. 42)"). Added the published Chart 7 SoAV rows and the Example 42(a)–(e) vectors. The `makeEqual` default is now cited to PVR's printed rule 3(b). Recorded that PVR's printed Table 28 has Virgo = 6 while his own answers need 5. | PVR book pp. 157–165 |
| 7 | A4, B11 | Added the trikona variant "two zeros → third zero" (PVR fn. 44, "some authors") as setting `strength.ashtakavarga.trikona.twoZerosRule`, DEFAULT `noChange`, with a vector. | PVR p. 157 fn. 44 |
| 8 | B3.4 hora | Added BPHS-G translator-note support for equal 1-hour horas from sunrise. | BPHS-G ch. 27 v. 13 note |

### Implementation review (2026-12-06)
| # | Section | Change |
|---|---|---|
| I1 | B1.4 | Kendradi bala with `houseBasis = "bhava"` used the Bhava-bala house system (`strength.bhavaBala.bhavaSystem`). Changing that system therefore changed Kendradi, Sthana and total Shadbala. It now always uses the Sripati bhavas, as B1.4 says. Test: `test/regression/kendradi-sripati.test.ts`. |
| I2 | B3.4 | The civil date at the place used for the ahargana is `floor(JD_UT + 0.5 + λ/360) + k`, where k is the date-line shift of astro-core §6.2 Review log 10. k is 0 except where the zone is a whole day away from local mean time, as at Kiritimati and Apia. The vara lord is the vara of the canonical sunrise from the same Review log entry. Implementation: `aharganaLords` in `src/engine/shadbala.ts`, and `oracle/py/strength.py`. |
| I3 | A2, display | The expected BAV totals and the SAV total depend on `bavVariant`. For example, `bphsLiteralText` gives Ju 54 and SAV 335. The engine returns the totals of the table in force as `AshtakavargaResult.expectedTotals`, and the display checks its invariants against them, not against the constants 56 and 337. Test: `test/regression/av-expected-totals.test.ts`. |

### Not changed, noted for implementers
- Drik `jupiterMercuryFull = true` (DEFAULT) follows the verse literally. PYJ and the Raman transcription use all ¼. JHora's choice is still UNVERIFIED.
- The BPHS-G (Sharma-style) e-text gives Jupiter's 3/7-sign rule as "+15", which is inconsistent with the 60 peak. Santhanam gives "+45", and that value was adopted in `bphsVerse`.
- The twilight 24-minute window, Raman's required 5 rupas for the Sun, and Raman's Saptavargaja points remain UNVERIFIED, as the spec already says.
