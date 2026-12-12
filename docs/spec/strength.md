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
| SS | *Sūrya Siddhānta*, tr. E. Burgess (1860), swaveda.com ch. 1 https://www.swaveda.com/texts/surya-siddhanta/1/ and ch. 7 https://www.swaveda.com/texts/surya-siddhanta/7/ | ahargana and year/month lords (1.51–52), planetary war (7.18–23) |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*, ch. 12 (Ashtakavarga), Exercises 18–22, Examples 40–43, Charts 6, 7, 11, 12. The researcher accessed it only through the PyJHora transcription. **Review (2026-12-06): checked against a text extraction of a PDF of the book** (edition whose preface opens "In the last ten years since writing this book…"; extraction at `research/dl/pvr2.txt`). Pages: §12.7 Sodhya Pindas pp. 157–160, §12.8 Controversies pp. 160–162, Exercise answers pp. 164–165. All BAV/SAV/PAV/SoAV/pinda vectors in A8.1–A8.4 equal the printed book values. | published Ashtakavarga vectors |
| PYJ | PyJHora 5.0.6 (PyPI wheel `pyjhora-5.0.6-py3-none-any.whl`, AGPL), `jhora/const.py`, `jhora/horoscope/chart/ashtakavarga.py`, `jhora/horoscope/chart/strength.py`, `jhora/tests/pvr_tests.py`. An open-source Python program that tries to reproduce Jagannatha Hora (JHora). It is **not** JHora itself. | secondary transcriptions; variant flags |
| RAMAN | B.V. Raman, *Graha and Bhava Balas*, 13th edition (UBS Publishers' Distributors, New Delhi; preface dated 1 February 1992), archive.org item `1050-jyotish-books-with-siderial-zodiac`, file "Bhava and Graha Balas_B.V.Raman 1996.pdf". **E7b (2026-12-07): the PDF's text layer was read** for §46–55 (Kala bala, Paksha bala, pp. 34–39), §68–77 (hora and the hora table, Ayana bala, Yuddha bala, pp. 49–62), §117–122 (Drik bala with Ex. 54–55, required strength, pp. 86–90), §132 with Ex. 59 (Bhava drishti bala, pp. 96–99; read by fix round 3) and ch. X §135–140 (Ishta/Kashta, pp. 101–104), plus the Uchcha table (p. 13), Ex. 13 and Ex. 15 (Sthana and Dig bala, pp. 28–33) where B12.4 cites them. E7b fix round 2 added §36–39 with Ex. 12 (Drekkana bala, pp. 27–28) and the ch. XI Summary (pp. 105–109), a compressed restatement of the chapters that contradicts them in two places used here (B1.5, B3.2). The text layer is OCR of a scan: numbers quoted here were checked for arithmetic consistency, and printed values that fail that check are flagged where they are cited. Before E7b the book was not accessed; statements in this spec that still say "Raman … UNVERIFIED" were not re-checked unless a section says so. Raman's preface: fractions under 30″ of arc or time were rejected in his worked examples. | divergences; Drekkana order and value (§36–39, Ex. 12); Moon Paksha nature (§53, and the ch. XI Summary p. 106, which contradicts it); hora (§69–70); Yuddha bala (§76–77); Drik weights (§120 for planets, §132 for bhāvas); Ishta/Kashta (§136–139) |
| AIFAS-SB | Er. Anil Kumar Jain and B. R. Tamar, *A Text Book on Shadbala*, 2nd edition 2008, All India Federation of Astrologers' Societies, New Delhi. archive.org item `AIFASBooks`, file "Shadbala Eng AIFAS.pdf" (https://archive.org/details/AIFASBooks). Text layer read (E7b). Example horoscope: born 16:40 IST, 22 January 2000, New Delhi (p. 2). | the only printed worked example found with a **waning** Moon (Paksha bala, pp. 18–19; Table XV p. 25); hora example (p. 20) |
| VPJ | V. P. Jain, *Shadbala and Bhavabala* (Sagar Publications). **Not accessed.** Known only through PYJ `tests/pvr_tests.py::shadbala_VPJainBook_tests` (chart 1981-09-13 01:30 IST, 28°39′ N 77°13′ E). Whether those expected values are printed book values or PyJHora output is not established (corroborating only). | Mercury tie rule `nearest` |
| TAD | timeanddate.com sunrise/sunset tables (upper limb, standard refraction), accessed 2026-12-07: London October 2024 (https://www.timeanddate.com/sun/uk/london?month=10&year=2024), Tromsø November 2025 (https://www.timeanddate.com/sun/norway/tromso?month=11&year=2025). | inputs of the hora-clamp and polar vectors |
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
- **Graha multipliers.** The verse text in both translations reads 6 for Su/Mo/Me/Sa, while both cakras (tables) and Santhanam's worked examples use 5. Mars appears as "3" in BPHS-G's verse text, an OCR garble; it is 8 in the tables.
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
| Mo | Benefic iff waxing. Let e = norm360(λMo − λSu). Waxing iff 0 ≤ e < 180. At e = 180 exactly the Moon is waning. Santhanam's note on ch. 27 vv. 10–11 says "the Moon in the dark half is a malefic" [V BPHS-S1 notes]. **Scope (E7b):** this row is the Moon's nature as an *aspecting* graha in Drik bala and bhava drishti (B6, B9) and as a co-tenant in Mercury's test below. It is the rule of functional §1.2, which the whole chart uses (one implementation, `natures.ts`). The Moon's **own** Paksha bala uses `strength.shadbala.paksha.moonMode` instead (B3.2). **DISPUTED** (see below the table). |
| Me | Santhanam's note says Mercury is malefic "when conjunct a malefic" [V BPHS-S1 notes]. DEFAULT is PVR's refinement, quoted in PYJ `benefics_and_malefics` docstring [V source read]: count, in Mercury's D1 sign, natural benefics (Ju, Ve, waxing Mo) and natural malefics (Su, Ma, Sa, waning Mo, Rahu, Ketu). If malefics > benefics, Mercury is malefic. If benefics > malefics or none are present, Mercury is benefic. On a tie with both counts > 0, Mercury takes the nature of the co-tenant nearest in longitude (V.P. Jain, as cited in PYJ; UNVERIFIED primary), with the distance of functional §1.3 step 4. |

**DISPUTED: the Moon's nature for aspects and for Mercury (E7b fix round 1).** The sources split on where the benefic Moon ends:
- Raman is ambiguous [V RAMAN]. §52 (p. 37): "It is Sukla Paksha (bright half of the lunar month) when the Moon is increasing and Krishna Paksha (dark half) when the Moon is decreasing". §53 (pp. 37–38): "The increasing Moon is a benefic and the decreasing Moon is a malefic, i.e., he is a benefic from the 8th day of the bright half of the lunar month to the 8th day of the dark half". §117–118 (p. 86) list "Ksheena Chandra (wanning Moon)" among the Papas and "Vriddhi Chandra (waxing Moon)" among the Subhas without defining either. Read with §52, the benefic Moon is the Śukla-pakṣa Moon (this row). Read with §53's "i.e.", it is the Moon from Śukla Aṣṭamī to Kṛṣṇa Aṣṭamī (84 ≤ e < 264). His ch. XI Summary (p. 106) lists the Moon with Jupiter, Venus and Mercury, with no phase condition, as the planets strong in Śukla pakṣa; that is in its Pakṣa-bala item only (B3.2), and it says nothing of her aspects. Raman's only chart (e = 130°23′) is benefic under both readings.
- AIFAS-SB states the Aṣṭamī rule as the Moon's nature (p. 18: "As far as Moon is concerned it is benefic from 8th day of bright half to 8th day of dark half") and applies it to Drik bala as well as Paksha bala [V AIFAS-SB]. p. 38: "In the example horoscope Moon is benefic while Mercury is malefic. The Drishti Pinda will be calculated as under", for a waning Moon (e = 197°26′). Its Table XXXI follows B0.4 with every aspect weighted ¼ (B6 with `jupiterMercuryFull = false`), with that benefic Moon. Mars and Mercury, the cells the Moon's aspect decides, come out at 17.18 and 7.79 exactly when Table XXIX's own three angle slips are used (Ve→Ma 76°6′, Me→Ma 37°13′ and Sa→Me 265°16′, where its printed longitudes give 77°6′, 38°13′ and 265°36′). With the Moon malefic, as in this row, they would be −6.43 and −9.00. Vector: E7b.json `E7b-DR-01` (kind `contrast`).
- Santhanam's note (above) and PYJ use the waxing test.

Decision: this row keeps the waxing test. It is also functional §1.2's rule for the chart's natural natures (yogas, argalā, avasthās and the unknown-time analysis read them). The strength unit cannot change that rule on its own (one implementation, plan D24). The Aṣṭamī reading is recorded as the contrast vector and left to the orchestrator (C.7a).

Consequences:
- Under `moonMode = ramanAshtami` (B3.2), the Moon's own Paksha bala follows the Aṣṭamī rule while her aspects and her vote in Mercury's test follow this row. AIFAS-SB does not use that mix: it applies the Aṣṭamī rule to both.
- Under the DEFAULT `alwaysBenefic`, the Moon's own Paksha bala is her phase value (B3.2), not a nature judgement, so nothing in a table disagrees with this row.

Mercury settings:
- `strength.common.mercuryTieRule ∈ {"nearest", "benefic", "malefic"}`.
- `strength.common.nodesCountForMercury`, default true.
- `strength.common.mercuryRule ∈ {"majority" (default), "anyMalefic"}`. "anyMalefic" is Santhanam's literal reading. **DISPUTED**: each rule has its own source (table below; the B11.1 help names both), and no worked example found separates them (paragraph after the table). Marked DISPUTED in B11 and C.7a by E7b fix round 4; B11.1 already gave its DISPUTED sources.

Sources per Mercury option (E7b; the settings help text in B11.1 is written from this table):

| Option | Rule | Source | Status |
|---|---|---|---|
| `mercuryRule = majority` (DEFAULT) | count benefic and malefic co-tenants in Mercury's D1 sign; more malefics → malefic; more benefics or none → benefic; equal (both > 0) → `mercuryTieRule` | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach* ("benefic when alone or with more natural benefics … malefic when joined by more natural malefics"), quoted in the PYJ `benefics_and_malefics` docstring | wording [V PYJ source read]; book page not located (UNVERIFIED) |
| `mercuryRule = anyMalefic` | malefic if any malefic co-tenant, else benefic | BPHS 3.11, *krūraḥ krūrayuto budhaḥ* ("Mercury joined with a malefic is malefic"; the printed Sanskrit as jaimini-misc §11.3 transcribes it, BPHS-Skt ch. 3; added by the strength+settings round at E7c's request); Santhanam's note to BPHS 27.10–11 [V BPHS-S1]; Brihat Jataka ch. 2 lists Mercury "in conjunction with" the malefics among the malefics (verse number UNVERIFIED); Raman §53 and §117 speak of "afflicted" / "badly associated" Budha without a counting rule [V RAMAN pp. 37–38, 86] | rule [V]; the BJ verse number UNVERIFIED |
| `mercuryTieRule = nearest` (DEFAULT) | on a tie, the nature of the co-tenant nearest in longitude. The distance is functional §1.3 step 4's d(g) = abs(λg − λMe): one subtraction of the chart's longitudes (each in [0, 360), both in Mercury's sign, so no wrap) and an absolute value. This exact expression is normative, because `signedDiff` / `norm180` forms can differ from it in the last bit and so disagree on an exact tie (corrected by E7b fix round 1; the earlier text said `\|signedDiff(λ, λMe)\|`). If the nearest co-tenants are exactly equidistant with opposite natures, Mercury is benefic | V. P. Jain, *Shadbala and Bhavabala*, cited in the PYJ docstring; VPJ chart (E7b.json `E7b-ME-03`) corroborates | primary not accessed (UNVERIFIED); the equidistant fallback is this spec's (the engine must not throw) |
| `mercuryTieRule = benefic` / `malefic` | fixed result on a tie | none (named variants) | — |
| `nodesCountForMercury = true` (DEFAULT) | Rahu and Ketu count as malefic co-tenants | PVR/PYJ list "Rahu, Ketu" among natural malefics [V PYJ source read] | — |

Raman's own examples do not discriminate between the two Mercury rules: in his Standard Horoscope Mercury shares Libra only with the Sun and is Papa (Ex. 18 p. 39; Ex. 55 note p. 88: malefic "as he is very closely associated with Sun or cumbusted"); in AIFAS-SB Mercury shares Capricorn with the Sun and Ketu and is malefic (p. 19). Both rules give malefic in both charts.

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

The Raman order is coded in PYJ (`dreshkon_bala_list = [(Su,Ma,Ju),(Me,Sa),(Mo,Ve)]`) and matches the Raman-example transcription: Venus at Vi 21° gets 15 and Moon at Aq 11° gets 0 [V].

Raman's book (read by E7b fix round 2) [V RAMAN]:
- §36–39 (p. 27): a male planet in the first drekkana, a hermaphrodite in the middle one and a female in the last each get 15 shashtiamsas. The male planets are Ravi, Guru and Kuja; the hermaphrodites Sani and Budha; the females Chandra and Sukra. This is the `raman` column.
- Ex. 12 (p. 28): Ravi (first) 15 and Sukra (third) 15; Chandra and Kuja (second), Budha and Sani (first) and Guru (third) 0. The transcription agrees (B12.4).
- The ch. XI Summary (p. 105) gives the same order but says these planets "get full strength of 60 shashtiamsas". That contradicts §36 and Ex. 12, so the value stays 15. (The same Summary also contradicts §53 on the Moon's Pakṣa nature, B3.2.)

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

### B3.0 Sunrise context: the Vedic day and the polar case (E7b)

Every sunrise-anchored quantity of Part B reads one record: Tribhaga (B3.3), Vara and Hora (B3.4), and the Bhava-bala birth-time class (B9.2, B9.4). That record is `day = vedicDayAt(jdUt, geo, settings)` (astro-core §6.2, the single polar predicate; `core.sunrise.definition` and its refraction settings apply). The strength unit derives no sunrise, sunset or weekday of its own.

Notation: t = JD_UT of the chart; sr = `day.sunrise`, ss = `day.sunset`, nsr = `day.nextSunrise` (JD_UT or null). By construction of `vedicDayAt`, sr ≤ t when sr exists, and t < nsr when nsr exists. Periods are half-open: day = [sr, ss), night = [ss, nsr). A birth exactly at sunset is a night birth.

```
dayBirth   = day.flags.dayParts && t <  ss                        // needs sr, ss (sr < ss); day.vara exists with sr
nightBirth = day.flags.dayParts && t >= ss && day.flags.night     // also needs nsr
defined    = dayBirth || nightBirth                               // = (day.dayNight ≠ null), astro-core §6.4.3
period     = dayBirth ? 'day' : 'night'                           // = day.dayNight
varaLord   = day.vara.lord                                        // astro-core §6.2 (canonical sunrise, date-line shift)
```

When `defined`:
- Shadbala, Ishta/Kashta and Bhava bala are computed in full.
- A day birth needs no next sunrise. Nothing it uses reads nsr: the day thirds (B3.3), Vara, Hora in either mode (day horas only, B3.4), and the day/twilight class. The `|t − nsr|` term of the twilight test (B9.2) is skipped when nsr is null.
- **Behaviour change (E7b).** Before E7b, any missing event made Shadbala null. Day births on the last day before a polar night now get Shadbala; nothing else changes.

When not `defined`:
- `shadbala`, `bhavaBala` and `context` are null. No partial totals are produced: a total without Tribhaga, Vara or Hora would still be read against the required minimum as if it were complete.
- Ishta and Kashta (B8) are fields of the Shadbala record, so they are null too, although U and C need no sunrise. The cross-check's `strength-ext.ishta_kashta` follows: null exactly when `shadbala` is.
- Exactly one warning is emitted:
  - `code: 'SUNRISE_POLAR'`, `severity: 'warning'`, `source: 'strength §B3.0'`.
  - `data.missing`: the entries of `day.missing` joined with `,` in the order sunrise, sunset, nextSunrise, e.g. `'nextSunrise'`. Under astro-core §6.4.3 that is `'sunrise'` when t lies in no Vedic day, else the missing members of sunset and nextSunrise (`'sunset'`, `'nextSunrise'` or `'sunset,nextSunrise'`). The string encoding is the one the other `SUNRISE_POLAR` raisers use (jaimini-misc §8.7, §9.4); `ChartWarning.data` holds no arrays.
  - `data.period`: `'night'` when `day.flags.dayParts && t ≥ ss`, else `null`.
  - `message`: `Ṣaḍbala and Bhāva bala are not computed: this Vedic day has no <list> at this place (<needs>).` The terms are
    IAST, as the screens write them (strings pass, 2026-12-08: the message began `Shadbala and Bhava bala`).
    - `<list>` renders the missing events, in `day.missing` order, as `sunrise`, `sunset` and `next sunrise`. One event is shown alone, two as `a or b` (e.g. `no sunset or next sunrise`), three as `a, b or c` (e.g. `no sunrise, sunset or next sunrise`). Three events and an empty `day.missing` are not reachable under astro-core §6.4.3; for an empty list `<list>` is `usable sunrise and sunset`.
    - `<needs>` names what needs the missing event, by the first matching row (revised by E7b fix round 1: it used to name Tribhāga, Vāra and Horā bala whatever was missing, although Vāra and equal Horā read only the sunrise):

      | `day.missing` | `hora.mode = equal` | `hora.mode = unequal` |
      |---|---|---|
      | contains `sunrise`, or is empty | `Tribhāga, Vāra and Horā bala need it` | `Tribhāga, Vāra and Horā bala need it` |
      | contains `sunset` | `Tribhāga bala needs it` | `Tribhāga and Horā bala need it` |
      | `nextSunrise` alone (a night birth) | `the night thirds of Tribhāga bala need it` | `the night thirds of Tribhāga bala and the night horās need it` |

      Why: Vāra needs only the sunrise (`day.vara` exists whenever the sunrise does, astro-core §6.2), and so does an equal horā (B3.4). Tribhāga needs the sunset for the day thirds and the next sunrise for the night thirds (B3.3), and an unequal horā needs the same events (B3.4).

Vectors: E7b.json `E7b-PO-01` … `E7b-PO-03` (Tromsø, the last sunrise before the 2025–26 polar night).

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

Setting `strength.shadbala.paksha.moonMode` (revised by E7b and its fix round 1). It decides only which value the Moon's **own** Paksha bala takes. Every other planet's Paksha bala, and the Moon's nature as an aspecting planet or as Mercury's co-tenant, follow B0.3 (DISPUTED there).

Let e = norm360(λMo − λSu), from the same sidereal longitudes as x (so x = fold(e)/3). The Moon's single Paksha bala is x when the rule below calls it benefic, else 60 − x.

| `moonMode` | Moon takes x for its own Paksha bala iff | Basis |
|---|---|---|
| `"alwaysBenefic"` (DEFAULT for new settings; existing settings keep their stored value until the user adopts it, D21) | always: her Paksha bala is her phase value x, greatest at Full Moon and least at New Moon | Raman's ch. XI Summary, p. 106, Pakṣa-bala item [V RAMAN] (corrected by E7b fix round 2; this cell used to say that no source states the rule). The distance from the Sun to the Moon when she waxes, and from the Moon to the Sun when she wanes (i.e. folded), divided by 3, "is the Pakshabala". The Moon, Jupiter, Venus and Mercury are then "strong in Sukla Paksha" and the others in Kṛṣṇa pakṣa. The Moon is listed with no phase condition, so she takes x in every phase. His §53 gives the Aṣṭamī rule instead (next row), so the book is internally inconsistent. The Summary is compressed. In the same sentence it lists Mercury without §53's condition ("well-associated Budha"). It omits §55(c)'s doubling. And its Drekkana item (p. 105) says 60 where §36 and Ex. 12 say 15 (B1.5). It may therefore abbreviate §53 rather than state a second rule; read as written, it is this rule. Vector E7b-PK-05 (rule text). The rule is also an **inference** from BPHS: 27.18 makes the Moon's Cheshta bala her Paksha bala, and BPHS 28.3–4 and Raman §137 define the Moon's cheshta kendra *for Ishta/Kashta* as Mo − Su folded, i.e. x (B8). It gives the value AIFAS-SB prints for its waning Moon (E7b-PK-02). North Star §2.19 states the same rule ("Moon: e/3, then ×2"). |
| `"ramanAshtami"` | 84 ≤ e < 264 | Raman §53 (p. 38) [V RAMAN]. He calls the increasing Moon a benefic and the decreasing Moon a malefic, "i.e." a benefic from the 8th day of the bright half to the 8th day of the dark half, and a malefic on the other days. §55 rules (a)–(c) (p. 39) then give Subhas x, Papas 60 − x, and double the Moon's value [V RAMAN]. AIFAS-SB pp. 18–19 states the same Moon rule and applies it to a **waning** Moon: e = 197°26′, Moon benefic, 54.2 × 2 = 108.4 (Table XV p. 25: 108.4) [V AIFAS-SB]. Raman's *Hindu Predictive Astrology*, as quoted in the PYJ `benefics_and_malefics` docstring, makes the Moon strong from Śukla Aṣṭamī and weak from Kṛṣṇa Aṣṭamī, which gives the same boundaries. Both books also use this rule for the Moon's aspects; B0.3 does not (DISPUTED there). Raman's own ch. XI Summary (p. 106) states `alwaysBenefic` instead (previous row). Vector E7b-PK-03 (rule text). |
| `"byNature"` | e < 180 (the B0.3 waxing test) | Santhanam's note to vv. 10–11: "The Moon in dark half is a malefic … Whether the Moon is in a group of benefics or otherwise, her Paksha bala is always doubled" [V BPHS-S1]. PYJ `_paksha_bala` (tithi > 15 ⇒ malefic) [V source read]. |

Boundaries (`ramanAshtami`):
- The rule uses the tithi in force **at the birth instant**: tithi = floor(e/12) + 1. Śukla Aṣṭamī is tithi 8, which begins at e = 84°. Kṛṣṇa Aṣṭamī is tithi 23, which begins at e = 264°.
- The interval is half-open. e = 84 exactly is benefic; e = 264 exactly is malefic.
- The udaya-tithi reading (the tithi at the sunrise of the Vedic day) is not offered.
- The elongation is the chart's own (geocentric, or topocentric when `core.positions.topocentric`), like every other input of B3.2.

Shape of the Moon's single value. The Shadbala total counts it twice under either `sunMoonCheshta` bookkeeping, so each step below is doubled in the total.

| e | `ramanAshtami` | `byNature` | `alwaysBenefic` |
|---|---|---|---|
| 0 (New Moon) | 60 (malefic, 60 − 0) | 0 (waxing, x = 0) | 0 |
| 0 < e < 84 | 60 − e/3, falling to 32 | e/3 | e/3 |
| 84 | **28** (step −4 from 32) | 28 | 28 |
| 90 (first quarter) | 30 | 30 | 30 |
| 180⁻ / 180 (Full Moon) | 60 / 60 (continuous) | 60 / **0** (step −60) | 60 / 60 |
| 264⁻ / 264 | 32 / **28** (step −4) | 28 / 28 | 32 / 32 |
| 270 (last quarter) | 30 | 30 | 30 |
| 360⁻ | → 60 | → 60, then **0** at e = 0 (step −60) | → 0 |

Range: `ramanAshtami` [28, 60]; `byNature` and `alwaysBenefic` [0, 60].

Correction (E7b). The previous revision said that under `byNature` the Moon's Paksha bala "is therefore 60 at both New and Full Moon". That is false. Under `byNature` the value is 60 just before each syzygy and 0 just after it, a drop of 60 (120 in the total) at every New and Full Moon. The sentence describes `ramanAshtami`.

**DISPUTED.** Pairwise, the modes give different Moon values on these elongations (apart from the isolated points e = 90° and 270°, where x = 60 − x = 30):
- `byNature` vs `ramanAshtami`: e ∈ [0, 84) ∪ [180, 264), i.e. 46.7%.
- `ramanAshtami` vs `alwaysBenefic`: e ∈ [264, 360) ∪ [0, 84), i.e. 50%.
- `byNature` vs `alwaysBenefic`: e ∈ [180, 360), i.e. 50%.

Why `alwaysBenefic` is the default (plan D1′; E7b fix round 1):
1. Plan D1′ flips the default from `byNature` to `alwaysBenefic` only if a printed waning-Moon worked example, or JHora output for a waning Moon, gives the benefic value. AIFAS-SB's example does (e = 197°26′; Moon 54.2, doubled 108.4; E7b-PK-02), and it refutes `byNature` in that chart. It is the only printed waning-Moon example found.
2. Raman's book has no waning-Moon example: all its examples use one chart, with e = 130°23′.
3. `ramanAshtami` matches the AIFAS example too. It is the rule of Raman §53 and of AIFAS-SB p. 18. `alwaysBenefic` is the rule of Raman's ch. XI Summary (p. 106), so Raman's book states both (the basis column above says how far each statement can be trusted). `ramanAshtami` is offered but is not the default, for two reasons. Plan D1′ names `alwaysBenefic`. And where the two modes differ (e ∈ [264, 360) ∪ [0, 84), half of all births) there is no worked example, only rule text on each side (E7b-PK-03, PK-05). In that range `ramanAshtami` gives the Moon near New Moon the malefic value 60 − x. An Amāvāsyā Moon then takes the maximum, 60 (120 in the total), the same as a Pūrṇimā Moon. Under `alwaysBenefic` the Moon at New Moon takes 0.
4. `alwaysBenefic` and `ramanAshtami` are both continuous at the syzygies. `byNature` falls by 60 (120 in the total) at every Full and every New Moon. `ramanAshtami` steps by 4 (8 in the total) at each Aṣṭamī.
5. JHora's output for a waning Moon was **not** obtained (C.7a).
6. E7b first made `ramanAshtami` the default. The fix round 1 review held that this is not an outcome D1′ allows, so the default is now D1′'s. The choice between `alwaysBenefic` and `ramanAshtami` is flagged for the orchestrator with the evidence above (Review log, fix round 1; the evidence was revised by fix round 2).

Default change (D21; declared in `src/shared/settings/strength.ts` `DEFAULT_CHANGES`):

| key | from | to | epoch |
|---|---|---|---|
| `strength.shadbala.paksha.moonMode` | `byNature` | `alwaysBenefic` | 1 (`CURRENT_DEFAULTS_EPOCH`) |

- `rationale` (user-facing): "The Moon's Pakṣa bala now follows her phase through the whole month: (Moon − Sun, folded to 180°) ÷ 3, greatest at Full Moon and least at New Moon. The previous default counted a waning Moon as a malefic and gave her 60 minus that value, so her Ṣaḍbala fell by 120 virūpas at every Full Moon and at every New Moon. Charts with a waning Moon (about half) change: just after Full Moon the Moon gains up to 120 virūpas, and just before New Moon she loses up to 120. The Bhāva bala of any house whose middle lies in Cancer, her sign, changes by the same amount. Her nature for aspects and for Mercury is unchanged: a waning Moon is still a malefic there."
  - The Bhāva-bala sentence was added by E7b fix round 3. Bhāvādhipati bala is the lord's Ṣaḍbala (B9.2), so the change reaches every house whose madhya lies in Cancer: from none to four houses under Śrīpati (corrected in the strength+settings round; this note used to say "0, 1 or 2 houses", which is false at high latitudes).
    - Why at most four. The Śrīpati madhyas are the Porphyry cusps (B9.1): each quadrant is trisected, and opposite quadrants are equal, so of the two adjacent quadrants one spans s ≤ 90° and the other 180° − s ≥ 90°. Madhyas in the longer quadrant are at least 30° apart, so two madhyas share a sign only inside the shorter one, which holds four madhyas (both its ends included) s/3 apart. Three can share a sign only when s < 45°, four only when s < 30°, and no sign can hold five.
    - Examples: one house in B12.2 V1 (bhava 4) and V2 (bhava 2) and in E7b-PK-02 (bhava 2 of the AIFAS chart). E7b-BB-01: bhavas 2–4 at Oslo (59.91 N, 10.75 E, JD 2460696.0403, s = 41.70°) and bhavas 1–4 at 66.3 N, 25.7 E (JD 2460695.9993, s = 28.08°); both Moons wane, and each of those houses moves by the Moon's own change (4x − 120: 18.91 and 19.50 virūpas).
- `source`: "strength §B3.2; B. V. Raman, Graha and Bhava Balas, ch. XI Summary, p. 106 (its section 53, p. 38, gives the Aṣṭamī rule); Bṛhat Parāśara Horā Śāstra 27.18 with 28.3–4 (inference); Anil Kumar Jain and B. R. Tamar, A Text Book on Shadbala (AIFAS), Table XV, p. 25, for the value it gives a waning Moon (its stated rule, pp. 18–19, is Aṣṭamī to Aṣṭamī)".
  - Each `;` part names what the source supports (E7b fix round 3). Raman's Summary (added by fix round 2) is the one published text found that states this rule; his §53 states the Aṣṭamī rule. The BPHS verses imply it and do not state it (the basis column above). AIFAS-SB states the Aṣṭamī rule (pp. 18–19) and supports this change only through the value it prints for a waning Moon (E7b-PK-02), which refutes `byNature`.
  - The BPHS part is written out in full because the notice's Technical details expand only a part that is exactly `BPHS <verse>`, and they must not show a bare citation key.
- An epoch-0 `settings.json` (which stores `byNature`) upgrades with no issue and no value change until the user adopts.
- A stored `ramanAshtami` or `alwaysBenefic` is never offered the change (D21 offers it only to a stored `from`).

Doubling and echoes:
- The doubling (Santhanam's note; Raman §55(c)) applies to whatever single value `moonMode` gives. Under the DEFAULT `sunMoonCheshta = "bphs"` the Paksha row shows the single value, and the second copy is the Moon's Cheshta bala.
- Ishta/Kashta's C(Moon) ignores `moonMode` (B8). It equals the Moon's single Paksha bala exactly when the Moon takes x, i.e. always under `alwaysBenefic`.
- `StrengthResult.context.moonPakshaMode` echoes the mode used, and `context.moonPakshaBenefic` (boolean) says whether the Moon took x. It is true for every chart under `alwaysBenefic`.

Warnings: none, for every `moonMode` (revised by E7b fix round 1). `alwaysBenefic` used to add an `UNVERIFIED_RULE` info. As the DEFAULT, that info would have sat on every chart. The disagreement is shown by the UI's DISPUTED chip, which reads `context.moonPakshaMode` and names the sources of all three modes (B11.1), Raman's two contradictory statements included.

Vectors: E7b.json `E7b-PK-01` … `E7b-PK-05` (PK-02 is the waning-Moon vector; PK-03 and PK-05 are Raman's two rule statements, §53 and the ch. XI Summary); `E7b-DR-01` (the same AIFAS chart's Drik bala, a contrast for B0.3); `E7b-BB-01` (the Bhāva-bala reach of the D21 change at high latitudes: three and four houses in Cancer).

PYJ divergence (do not copy): `_paksha_bala` computes `abs(sun_long − moon_long)/3` **without folding** to ≤ 180°, so values above 60 (and negative 60 − x) occur when Mo − Su exceeds 180° [V source read].

### B3.3 Tribhaga bala (BPHS 27 v. 12) [V BPHS-JV]

The day runs from sunrise to sunset and the night from sunset to the next sunrise. Each is split into three equal parts, part index k = 0, 1, 2.

| Period | Part 1 | Part 2 | Part 3 |
|---|---|---|---|
| Day | Me | Su | Sa |
| Night | Mo | Ve | Ma |

The lord of the current part gets 60. **Jupiter always gets 60.** All others get 0.

Boundary rules (sr, ss, nsr and the day/night split from B3.0):

```
day birth   (t < ss):  part = min(2, floor( 3·(t − sr)  / (ss − sr)  ))
night birth (t ≥ ss):  part = min(2, floor( 3·(t − ss)  / (nsr − ss) ))
```

- Each third is half-open. A birth exactly at sunset is night part 0.
- The `min(2, …)` clamp only guards floating-point rounding, because t < ss and t < nsr by B3.0.
- A day birth needs no nsr.

Sunrise, sunset and next sunrise come only from the Vedic day (B3.0), under `core.sunrise.definition` (DEFAULT `hinduGeometric`, astro-core §6.1). (Corrected by E7b: an earlier revision named a `panchanga.sunriseDefinition` key that does not exist.)

The §B12.2 vectors list their own sunrise instants. Those were computed with `swe_rise_trans` defaults (upper limb, standard refraction), i.e. `core.sunrise.definition = 'upperLimbRefracted'`. Tests that reuse those inputs must pass that setting or the listed instants.

### B3.4 Abda, Masa, Vara, Hora bala (BPHS 27 v. 13; lords via SS 1.51–52)

Values: year lord 15, month lord 30, day lord 45, hora lord 60 [V BPHS-JV]. BPHS does not say how to find the lords [V BPHS-JV]. They are defined by Sūrya Siddhānta 1.51–52 [V SS]: "divide the ahargana by 7 → lord of day (counted from Sunday); quotient of ahargana ÷ 30, ×2 + 1, mod 7 → lord of month; quotient of ahargana ÷ 360, ×3 + 1, mod 7 → lord of year". Here "+1" makes the count 1-based from Sunday.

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

Vara (day lord): the weekday of the **Vedic day**, which begins at local sunrise. Births before sunrise use the previous civil date's weekday.
- **E7b:** varaLord = `day.vara.lord` (B3.0, astro-core §6.2). The strength unit computes no weekday of its own.
- Abda and masa use the civil date (midnight-based) as in SS.
- PYJ adjusts only vara for pre-sunrise births; the same applies here.

Hora lord: the first hora after sunrise belongs to the vara lord. Successive horas follow the Chaldean order Sa → Ju → Ma → Su → Ve → Me → Mo, cyclically. Raman §69 (p. 50) [V RAMAN]: Sunday's 1st hora is the Sun's, then Venus, Mercury, Moon, Saturn, Jupiter, Mars, the Sun again. The 24th belongs to Budha, and the 25th, which is the first hora of Monday, to Chandra. The table on pp. 51–52 gives all 7 × 24 lords.

```
CHALDEAN = [Sa, Ju, Ma, Su, Ve, Me, Mo]
// DEFAULT hora.mode = "equal": 1-hour horas from the Vedic-day sunrise; the 24th runs to the next sunrise (E7b clamp)
k = min( 23, floor( (t − sr) × 24 ) )          // t, sr in JD_UT days; (t − sr) ≥ 0 by B3.0
// hora.mode = "unequal":
//   day birth:   k =      min(11, floor( 12·(t − sr) / (ss − sr)  ))
//   night birth: k = 12 + min(11, floor( 12·(t − ss) / (nsr − ss) ))
horaLord = CHALDEAN[ (indexOf(CHALDEAN, varaLord) + k) mod 7 ]
```

Boundaries and the clamp (E7b, plan-fixes E7 item 4):
- Each hora is half-open, [sr + k h, sr + (k+1) h).
- The 24th hora (k = 23) is [sr + 23 h, nsr). It is longer than an hour when the Vedic day lasts more than 24 h, and shorter when it lasts less.
- Raman §69 (p. 49) [V RAMAN]: "the last hora, the hour before sunrise the next day". Only 24 horas belong to a Vedic day, and the 25th is "the first hora on the next day".
- Without the clamp, a birth in [sr + 24 h, nsr) would get k = 24 and the lord of the next day's first hora. For a Sunday that is the Moon where Raman's table has Mercury.
- Day lengths above 24 h are common. Under `hinduGeometric` (pyswisseph 2.10), 2024-10-06 London lasts 24 h 01 m 40 s, and 2024-10-01 at 51.5° N 18° E lasts 24 h 01 m 39 s. Even New Delhi's 2024-10-01 lasts 24 h 00 m 32 s.
- k is computed in double precision from JD_UT differences, with no rounding to seconds.
- A Vedic day shorter than 23 h (possible only at high latitude near the polar seasons) never reaches k = 23. The clamp then never fires, and the last hora before nsr is shorter than an hour.

Rule of thumb, Raman §70 Rule 1 (p. 53) [V RAMAN]: LMT of birth − LMT of sunrise = the number of horas from sunrise. Ex. 31 (p. 53) is a Wednesday birth 20 gh 16 vig = 8 h 06 m after sunrise, so k = 8, the 9th hora, which belongs to Chandra.

Setting `strength.shadbala.hora.mode`:
- DEFAULT `"equal"`: clock hours counted from sunrise, the 24th clamped to the next sunrise. This is a **convention**, plan D18 ("Clamp the index to 23 and keep clock-hour horas"). Its 24 parts are equal only in a Vedic day of exactly 24 h. (Revised by E7b fix round 1: the text used to say that the BPHS-G note "agrees".)
  - Raman counts clock hours in his rule and example: §70 Rule 1 and Ex. 31 (p. 53) [V RAMAN]. His definition is less exact. §69 (p. 49) says both "A hora is equal to 1/24th part of a day … The Hindu day begins with sunrise and continues till next sunrise" and "The first hora on any day will be the first hour after sunrise and the last hora, the hour before sunrise the next day" [V RAMAN].
  - The BPHS-G translator's note to ch. 27 v. 13 reads "Each day from sunrise to sunrise is divided into 24 equal parts of one hour … The first Hora of the day is ruled by the Lord of the week day" [V BPHS-G]. Read literally, "24 equal parts" of the day from sunrise to sunrise is ahoratra/24, and "of one hour" is the clock hour. The two agree only in a 24-h day. That is a translator note, not a verse.
  - PYJ `_hora_bala` uses `int(tobh − srise)` hours with no clamp [V source read]. That is the divergence the clamp fixes.
- Alternative `"unequal"`: day horas = (ss − sr)/12, night horas = (nsr − ss)/12. Index as in the block above.
- Not offered: a hora of (nsr − sr)/24 (ahoratra/24, the North Star R8 reading of Raman's "1/24th part of a day"; plan D18 leaves it out because it moves every hora boundary). Against the `equal` mode it moves the boundary after hora k by |L − 24 h|·(k + 1)/24, where L is the length of the Vedic day. The largest move is the boundary before the 24th hora, 23/24 · |L − 24 h|. Within about 45° of the equator that is under 2 min: in 2025 at 0° E the largest |L − 24 h| is 1.88 min at 45° N (a move of 1.80 min), against 2.18 min at 50° N and 3.03 min at 60° N (§D.5; figures added by E7b fix round 4). Near the polar circles it is much more. Under `hinduGeometric` (pyswisseph 2.10.03; E7b fix round 1, coordinates added by fix round 3; Longyearbyen, the moves, the figures nearer the edge and the last bullet added by fix round 4), the first Vedic days after the midnight sun are, for example:
  - Tromsø (69.6492 N, 18.9553 E): from the sunrise at 2025-07-21 23:12 UT (07-22 on the local clock), 24 h 18.7 min.
  - Murmansk (68.97 N, 33.08 E): from the sunrise at 2025-07-17 21:57 UT (00:57 on 07-18, Moscow time), 24 h 28.6 min (vector E7b-HR-06).
  - Longyearbyen (78.22 N, 15.65 E): from the sunrise at 2025-08-21 23:08 UT (01:08 on 08-22, Norwegian summer time), 24 h 48.9 min (vector E7b-HR-07).
  - On those days the clamped 24th hora lasts 1 h 19 min, 1 h 29 min and 1 h 49 min, and ahoratra/24 would move the boundary before it by 17.9, 27.4 and 46.9 min.
  - Near the end of the midnight sun the length is ill-conditioned in latitude: it changes by minutes per 0.01°. At 33.08 E, 68.96 N gives 24 h 24.4 min, and at 68.98 N the Sun does not rise that night at all (its first sunrise is a day later). Closer to that edge the day is longer: 24 h 31.2 min at 68.97149 N (a move of 29.9 min), while from 68.971493 N northwards there is no sunrise that night. Longyearbyen is as sensitive: 78.21 N gives 24 h 44.9 min, and at 78.23 N the first sunrise is a day later and its day lasts 24 h 23.3 min. A day length quoted for such a place is reproducible only with its coordinates.
  - None of these is a bound. The excess grows toward the poles, though not steadily, since it depends on how near a place lies to the edge above: on a 0.02° grid at 15.65 E in 2025 the first day after the midnight sun is 60.5 min over 24 h at 81.72 N (a move of 57.9 min) and 119.8 min over at 88.80 N (a move of 114.8 min) (§D.5).

Vectors: E7b.json `E7b-HR-01` … `E7b-HR-07`.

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

### B3.6 Yuddha bala (BPHS 27 v. 20; Raman §76–77; war rules astro-core §7.4)

**Revised by E7b (plan D20, plan-fixes E7 item 2): which planets are at war, and who wins, is not decided here.**
- The strength unit performs **no** war detection. It reads `DignityResult.yuddha: YuddhaPair[]`, the single implementation of astro-core §7.4 under `core.grahaYuddha`:
  - participants Ma, Me, Ju, Ve, Sa;
  - separation strictly below `maxSeparationDeg`;
  - `victorRule`, the `venusAlwaysWins` modifier, and `excludeCombust`.
- It uses the pairs computed for the same chart instant and the same settings. For each pair, victor = `winner` and loser = the other of {`a`, `b`}.
- It never throws on a pair that `DignityResult.yuddha` can contain. Equal latitude or equal longitude is resolved by astro-core §7.4, and the pair's `rule` names the rule that decided. (A pair whose `winner` is neither `a` nor `b` breaks the `YuddhaPair` contract; the engine rejects it as a programming error rather than guessing a victor.)
- Input seam (E7b): `StrengthInput.yuddha` carries the pairs. `computeStrength` takes them from its caller (`opts.yuddha`, i.e. the chart's `dignity.yuddha`) or, when none are passed, computes `computeDignity(...).yuddha` from the same bodies, combustion and apparent magnitudes the chart uses. Either way the pairs are the chart's.
- Consequence: the planet table's "Yd won/lost" chip and Shadbala always name the same wars and the same winners (plan-fixes E7 yuddha-equality test).
- Settings: `strength.shadbala.yuddha.victor` and `strength.shadbala.yuddha.venusAlwaysWins` are **removed**. E7a declares them `REMOVED` with `mapTo` onto `core.grahaYuddha` in `src/shared/settings/yuddha.ts` (D37, silent). `strength.shadbala.yuddha.method` is the only key left in the group.

Amount Δ (virupas, ≥ 0, unrounded double). The victor's Yuddha bala gets +Δ and the loser's −Δ. Yuddha bala is a Kala component (B3), so Raman's "add to the Kalabala" and BPHS's "add to the Shadbala" give the same total.

| `strength.shadbala.yuddha.method` | Δ for a pair (a, b) | Basis |
|---|---|---|
| `"bphs"` (DEFAULT) | \|T_a − T_b\|, T = Sthana + Dig + Kala(without Yuddha) + Cheshta + Naisargika + Drik | BPHS 27.20: "difference between the Shadbalas of the two should be added to the victor's … deducted from … the vanquished" [V BPHS-JV] |
| `"ramanDiameter"` | \|P_a − P_b\| / \|D_a − D_b\|, P = Sthana + Dig + Natonnata + Paksha + Tribhaga + Abda + Masa + Vara + Hora | Raman §76 (pp. 60–61) [V RAMAN], quoted below; diameters §77 (p. 61) [V RAMAN] |

- Raman §76 (pp. 60–61) sums the Sthana bala, the Dik bala and "the Kalabala (up to Horabala) described hitherto". He takes the difference of the two sums, "the less must be subtracted from the greater". That difference is divided "by the difference between the diameters of the discs".
- In Raman's order (§47–70), "up to Horabala" means Natonnata, Paksha, Tribhaga, Abda, Masa, Vara and Hora. It excludes Ayana (§71–75) and Yuddha itself.
- **Corrected (E7b).** The previous text, following PYJ, summed only Sthana + Dig + Natonnata + Paksha + Tribhaga + Hora and left out Abda, Masa and Vara. When only a vara lord differs between Me and Ju, the omission changes Δ by 45/183.8 = 0.2448 virupa.
- D, the Bimba parimāṇa of Raman §77 (arc-seconds; only differences enter): Ma 9.4, Me 6.6, Ju 190.4, Ve 16.6, Sa 158.0. All five differ, so the divisor is never 0. This passes North Star VER-004 (diameter table read from the book).
- Raman's victor is "the one whose longitude is less" (§76). That rule is `core.grahaYuddha.victorRule = 'lesserLongitude'` (astro-core §7.4). `method` never changes the victor, so reproducing Raman needs both settings.
- The default victor rule (`northernLatitude`) and `venusAlwaysWins` are DISPUTED (astro-core §7.4.11 items 7–8). Latitude first and brightness first name different victors in about half of real wars (astro-core §7.4.4), Δ does not depend on who wins, so swapping the victor changes each planet's Kala bala by 2Δ, in opposite directions.
- Multiple simultaneous wars: compute each pair independently from the **pre-yuddha** values (T or P) and sum the ±Δ per planet.
- The Sun and the Moon never take part. Their Yuddha bala is 0.

Output: `StrengthResult.context.yuddha` holds one `{ victor, loser, amount, rule }` per pair.
- Order: the order of `DignityResult.yuddha`.
- `amount` = Δ.
- `rule` echoes `YuddhaPair.rule`.
- An empty array means no war.

Warnings: none. E7b drops the former `UNVERIFIED_RULE` notes for `ramanDiameter` (now read from Raman) and `higherLongitude` (key removed).

PYJ divergence (do not copy):
- PYJ's pair detection is defective. In the Raman example it flags Me–Ju, 97° apart, and the transcription prints Me −0.80 / Ju +0.80.
- Raman's own Ex. 34 (p. 62) says: "No two planets are in the same longitude. Therefore there is no Yuddhabala" [V RAMAN].
- PYJ's P omits Abda, Masa and Vara (see the correction above).

Not offered: North Star §2.19's "pre-yuddha totals divided by the difference of disc diameters". It mixes the two sources, and neither states it.

Vectors: E7b.json `E7b-YD-01` … `E7b-YD-03`.

## B4. Cheshta bala (BPHS 27 vv. 18, 21–25) [V BPHS-JV, BPHS-S1]

- Sun: Cheshta = Ayana bala.
- Moon: Cheshta = Paksha bala (v. 18). See B3.2 for bookkeeping.
- Mars..Saturn (vv. 24–25): Cheshta kendra = Seeghrocha − ½(Madhya + Sphuta). If it exceeds 180°, take 360 − it. Bala = kendra/3.

| Planet | Madhya (mean) | Seeghrocha | Sphuta |
|---|---|---|---|
| Ma, Ju, Sa (superior) | mean heliocentric longitude of the planet | mean Sun | true geocentric longitude |
| Me, Ve (inferior) | mean Sun | mean heliocentric longitude of the planet | true geocentric longitude |

This assignment follows the Sūrya Siddhānta model as coded in PYJ `_cheshta_bala` [V source].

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

Divergence: Raman and PYJ use Sūrya Siddhānta mean planets with Raman's epoch tables. Their Mercury and Venus values differ from the modern mean elements by several virupas (Raman example: Me 2.30 vs ours 6.60). The setting key `strength.shadbala.cheshta.meanModel ∈ {"meeus" (DEFAULT), "suryaSiddhanta"}` is reserved. The SS model is **not specified here** (UNVERIFIED tables).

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

Setting `strength.shadbala.drik.jupiterMercuryFull` (**DISPUTED**; sources recorded by E7b fix round 3):
- DEFAULT `true` (BPHS text). Mercury's full aspect carries Mercury's sign: if Mercury is malefic, its full aspect is subtracted. That case is an interpretation; it is **UNVERIFIED**.
- Alternative `false` ("quarter everything"). Its printed sources:
  - Raman §120 (p. 88) [V RAMAN]: "The Drik Bala of a Graha is one-fourth of the Drishti Pinda on it". His Drishti Pinda (§119, Ex. 54, pp. 86–88) sums every aspect in full, Jupiter's included, so every aspect counts at ¼. Ex. 55 (p. 88) prints Ravi +15.86 for a pinda of +63.45, of which Guru's aspect is 41.50; with Jupiter in full Ravi would get 46.99 (vector E7b-DK-01). The Raman-example transcription's Drik values (§B12.4) are Ex. 55's, and this setting reproduces them to 0.02.
  - AIFAS-SB p. 41 [V AIFAS-SB]: "Drik bala of any planet is 1/4th of Drishti Pinda on it". Table XXXI is every pinda of Table XXX divided by 4, Jupiter's aspects included (E7b-DR-01 uses this setting).
  - PYJ's code.
- Bhāva drishti bala (B9.2) uses the same weights. There Raman §132 (pp. 96–97) [V RAMAN] takes Guru's and Budha's aspects on a bhāva madhya in full and the others at ¼, as BPHS does. So `false` follows Raman for planets (§120, Ex. 55) and `true` follows him for houses (§132). For houses he also counts Mercury as a full benefic (the note to Ex. 59, pp. 98–99), which B0.3 does not. One setting cannot follow him in both places; splitting it is noted for implementers (Review log).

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

The Sun = 5 rupas row is Raman's [V RAMAN §122 (p. 90), checked by E7b]: Ravi is powerful at a Shadbala Pinda of "5 or more rupas". Ex. 57 (same page) tabulates the requirements Ravi 5, Chandra 6, Kuja 5, Budha 7.0, Guru 6.5, Sukra 5.5, Sani 5.0. Setting `strength.shadbala.required ∈ {"bphs" (DEFAULT), "sun5"}`; `"sun5"` = Raman. Applying the setting is unchanged: `required` and `ratio` use the row in force, with no rounding.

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
| `"geometric"` (DEFAULT) | √(U·C) | √((60 − U)(60 − C)) | Raman §138–139 (pp. 102–103) [V RAMAN, checked by E7b]: Ishta is the square root of Ochcha bala × Chesta bala, and Kashta the square root of (60 − Ochcha bala) × (60 − Chesta bala). Also panchangbodh and astrosight (secondary). |
| `"bphsRashmi"` | (U + C)/2 | 60 − Ishta | BPHS ch. 28 vv. 2–6 [V BPHS-JV]: "reduce 1 from each of Cheshta rasmi and Uchcha rasmi, multiply by 10, add; half is Ishta; Kashta = 60 − Ishta". The rasmi scale is not unambiguous in the rendering read. The reduction to (U + C)/2 assumes rasmi = 1 + arc/30 and is an **interpretation** (UNVERIFIED). |

In both rows, U = Uchcha bala (B1.1). C for Mars–Saturn = Cheshta bala (B4) = CK/3. For the Sun and the Moon, C is the same under **both** methods (**revised by E7b**, plan D1′ and plan-fixes E7 item 3; the VER gate on Raman Ex. 60/62 passed):

```
C(Sun)  = fold( λSun,tropical + 90 ) / 3       // λSun,tropical = the chart's apparent tropical longitude (= sidereal + the chart's ayanamsa)
C(Moon) = fold( λMo − λSu ) / 3                // sidereal (any common frame); = x of B3.2, whatever moonMode says
fold(a) = let b = norm360(a) in (b > 180 ? 360 − b : b)
```

| Value | Basis |
|---|---|
| C(Sun) | BPHS ch. 28 vv. 3–4: "Add 3 Rasis to Sayana Sun … Cheshta Kendra for the Sun" [V BPHS-S1 p. 289, BPHS-G]. Raman §136 (p. 102), Ex. 60: Sayana Sun 202°10′ + 90° = 292°10′ > 180°, so 360° − 292°10′ = 67°50′, ÷ 3, printed "22.66" [V RAMAN]. The exact quotient is 22.6111 (a print slip in Raman). Ex. 62–63 then use that C, not his Ayana bala (19.06 single, Ex. 33). |
| C(Moon) | BPHS ch. 28 vv. 3–4: "The sidereal longitude of the Sun should be deducted from the Moon to get the Moon's Cheshta Kendra. If … in excess of 6 signs, deduct it from 12 signs" [V BPHS-S1 p. 289, BPHS-G]. Raman §137 (p. 102), Ex. 61: 311°17′ − 180°54′ = 130°23′, ÷ 3 = 43.46 [V RAMAN]. |

Consequences:
- C ignores `moonMode`, `sunMoonCheshta` and `ayana.method`.
- The Sun's C is linear in sayana longitude: 0 at sayana 270°, 60 at sayana 90°. It is **not** the declination-based Ayana bala.
- **Behaviour change (E7b), `geometric` only.**
  - C(Sun) was the single Ayana bala. It now differs for every chart.
  - C(Moon) was the Moon's single Paksha bala. It now differs whenever `moonMode` gives the Moon 60 − x.
  - `bphsRashmi` already used these values and is unchanged.
- Range and warnings:
  - U, C ∈ [0, 60], so Ishta, Kashta ∈ [0, 60] under both methods.
  - No clamp is applied.
  - The former `UNVERIFIED_RULE` warning ("cheshta value outside 0..60; negative product taken as 0") is removed. It can no longer be reached, because `ayana.method = "trueDeclination"` no longer feeds C.
- Precision: unrounded doubles. The UI shows 2 decimals.
- Existence: with Shadbala (B3.0). In a chart where B3.0 is undefined, Ishta and Kashta are null.

Vectors: E7b.json `E7b-IK-01` … `E7b-IK-04`. These are Raman Ex. 60–63, with the printed U and C as inputs. They test the formulas and the choice of C, not the ephemeris. The C(Sun) and C(Moon) columns of the table below are also the `geometric` C values of V1–V3.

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
| Day/night (vv. 30–31) | +15 if: birth by day and madhya sign Sirshodaya; birth at night and madhya sign Prishtodaya; birth in twilight and madhya sign dual. The birth-time class is defined in B9.4. |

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

Birth-time class (E7b: sr, ss, nsr come from the Vedic day, B3.0; the class exists only when B3.0's `defined` holds):

```
w = twilightMinutes / 1440                                   // days
twilight iff |t − sr| < w  or  |t − ss| < w  or  (nsr ≠ null and |t − nsr| < w)     // strict <, checked first
else day   iff t < ss                                         // sr ≤ t always (B3.0)
else night
```

The `nsr` term matters only for night births. For a day birth, t < ss < nsr, so |t − nsr| < w already implies |t − ss| < w. Skipping the term when nsr is null (a day birth on the last day before a polar night, B3.0) therefore changes no class. `context.birthTimeClass` echoes the class.

Raman's tabular bhava-digbala (decrements of 10 per house) is reported in secondary literature and is UNVERIFIED. It is not implemented.

---

## B10. Known divergences (summary)

Revised by E7b. Raman column: [V] = read in *Graha and Bhava Balas* (RAMAN); otherwise known only through the PYJ transcription. The DEFAULT column names whose rule the DEFAULT follows.

| Item | BPHS | Raman | PyJHora 5.0.6 code [V source read] | DEFAULT here |
|---|---|---|---|---|
| Saptavargaja points | 45/30/20/15/10/4/2 | 45/30/22.5/15/7.5/3.75/1.875 (corroborated via transcription) | Raman points | BPHS |
| Drekkana genders | male 1st, female 2nd, neuter 3rd | male 1st, neuter 2nd, female 3rd, 15 each [V §36–39, Ex. 12]; the ch. XI Summary (p. 105) says 60 (B1.5) | Raman order | BPHS |
| Sun/Moon Cheshta | = Ayana / = Paksha (v. 18) | doubled inside Kala, Cheshta 0 (corroborated) | doubled Paksha; Sun Ayana ×2 | BPHS bookkeeping (totals identical, B12.3) |
| Moon's own Paksha nature (B3.2) | waning Moon malefic (Santhanam's note); vv. 18 with 28.3–4 suggest the phase value x (an inference) | §53: benefic from Śukla Aṣṭamī (e = 84°) to Kṛṣṇa Aṣṭamī (e = 264°) [V]; ch. XI Summary p. 106: the Moon listed with the benefics, i.e. the phase value x [V]; the book is internally inconsistent. AIFAS-SB: the Aṣṭamī rule, with a waning-Moon example [V] | waning Moon malefic (tithi > 15) | the phase value (`alwaysBenefic`; Raman's Summary p. 106) for new settings; existing settings keep `byNature` until the user adopts (D21) |
| Moon's nature for aspects and for Mercury (B0.3) | waning Moon malefic (Santhanam's note) | ambiguous: §52 vs §53, §117–118 [V]; AIFAS-SB applies the Aṣṭamī rule to Drik bala [V p. 38, Table XXXI] | waning Moon malefic | waning Moon malefic (DISPUTED, B0.3) |
| Ayana | khanda 45/33/12 | kranti table ε = 24° [V §72–75, Ex. 33] | Raman table | Raman table |
| Drik | Ju/Me full, others ¼ | all ¼ for planets [V §119–120, Ex. 54–55]; Ju/Me full for bhāvas [V §132]. AIFAS-SB: all ¼ for planets [V p. 41, Table XXXI] | all ¼ | BPHS (DISPUTED, B6) |
| Special aspects (B0.4) | verses: replacement curves (`bphsVerse`); Santhanam's notes: +15/+30/+45 (DEFAULT) | +15/+30/+45 (via transcription) | +15/+30/+45 default; `pvrOverride` variant differs from the verses | Santhanam's notes |
| Paksha fold | fold to ≤ 180° | fold [V §55] | **no fold (bug)** | fold |
| Dig | fold to ≤180 | fold | **no fold (bug)** | fold |
| Required, Sun | 390 | 300 [V §122, Ex. 57] | 300 | BPHS (390) |
| Natonnata midnight | apparent | apparent? | midpoint of sunset and sunrise | apparent |
| Abda/masa | SS 1.51–52 creation ahargana, "elapsed" count | Table I = "inclusive" count (one day earlier at every 30/360-day boundary; DISPUTED, §B3.4) | Table I encoding ("inclusive") | "elapsed" |
| Hora | 1-hour horas from sunrise (BPHS-G translator's note only) | 1-hour horas from sunrise; the 24th ends at the next sunrise [V §69–70, Ex. 31] | whole hours since sunrise, **no clamp** (k = 24 possible) | Raman (`equal`, clamped, B3.4) |
| Yuddha victor | — (SS 7.21: the northern, brilliant, large planet, "and even in the south if powerful"; BS 17.10: the bright planet, even if southern) | lesser longitude [V §76] | not checked | `core.grahaYuddha.victorRule` (DEFAULT northern latitude, DISPUTED against brightness first: astro-core §7.4.11 item 7) |
| Yuddha amount | \|T_a − T_b\| of Shadbala totals | \|P_a − P_b\| / \|D_a − D_b\|, P = Sthana + Dig + Kala up to Hora [V §76–77] | Raman's formula with P lacking Abda/Masa/Vara; **defective pair detection** | BPHS |
| Mean planets (Cheshta) | — | SS + Raman tables | SS epoch table | modern mean elements (Meeus) |
| Ishta/Kashta | rasmi average (interpretation) | √(U·C), √((60 − U)(60 − C)); C(Sun) = fold(sayana Sun + 90°)/3, C(Moon) = fold(Mo − Su)/3 [V §136–139, Ex. 60–63]. AIFAS-SB: the same √ formulas with C = the Cheṣṭā bala of Table XXXII (Sun 8.36, its Ayana bala; Moon 108.40, her doubled Pakṣa bala) and \|60 − C\| in Kashta [V pp. 44–45, Table XXXIII] | — | Raman (`geometric`) |
| No next sunrise (polar) | — | — | — | day births computed, otherwise null with `SUNRISE_POLAR` (B3.0) |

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
| `strength.common.mercuryRule` | `majority` \| `anyMalefic` (DISPUTED, B0.3) |
| `strength.common.mercuryTieRule` | `nearest` \| `benefic` \| `malefic` |
| `strength.common.nodesCountForMercury` | `true` \| `false` |
| `strength.drishti.specialModel` | `bphsAdditive` \| `bphsVerse` \| `pvrOverride` (DISPUTED, B0.4) |
| `strength.shadbala.saptavargaja.points` | `bphs` \| `raman` |
| `strength.shadbala.saptavargaja.moolatrikonaScope` | `d1Degrees` \| `d1Sign` \| `allVargasSign` |
| `strength.shadbala.saptavargaja.temporalBasis` | `d1` \| `eachVarga` |
| `strength.shadbala.kendradi.houseBasis` | `rasi` \| `bhava` |
| `strength.shadbala.drekkanaOrder` | `bphs` \| `raman` |
| `strength.shadbala.dig.reference` | `cusps` \| `equalHouse` |
| `strength.shadbala.natonnata.timeBasis` | `apparent` \| `localMean` |
| `strength.shadbala.sunMoonCheshta` | `bphs` \| `raman` |
| `strength.shadbala.paksha.moonMode` | `alwaysBenefic` \| `ramanAshtami` \| `byNature` (DISPUTED; `alwaysBenefic` made DEFAULT and `ramanAshtami` added by E7b at epoch 1, D21 entry from `byNature`, B3.2) |
| `strength.shadbala.abdaMasa.aharganaCount` | `elapsed` \| `inclusive` (DISPUTED) |
| `strength.shadbala.hora.mode` | `equal` (24th hora clamped to the next sunrise, B3.4) \| `unequal` |
| `strength.shadbala.ayana.method` | `ramanTable24` \| `bphsKhanda` \| `trueDeclination` |
| ~~`strength.shadbala.yuddha.victor`~~, ~~`strength.shadbala.yuddha.venusAlwaysWins`~~ | **Removed at epoch 1** (D20, D37): the victor comes from `core.grahaYuddha` (astro-core §7.4). E7a declares the `REMOVED` entries with `mapTo` in `src/shared/settings/yuddha.ts` (B3.6). |
| `strength.shadbala.yuddha.method` | `bphs` \| `ramanDiameter` (Raman §76–77, B3.6; defaults and schema live in the `yuddha` settings unit) |
| `strength.shadbala.cheshta.meanModel` | `meeus` \| `suryaSiddhanta` (reserved) |
| `strength.shadbala.cheshta.method` | `kendra` \| `motionState` (reserved) |
| `strength.shadbala.drik.jupiterMercuryFull` | `true` \| `false` (DISPUTED, B6) |
| `strength.shadbala.required` | `bphs` \| `sun5` (Raman §122) |
| `strength.ishtaKashta.method` | `geometric` (Raman §138–139) \| `bphsRashmi` |
| `strength.bhavaBala.bhavaSystem` | `sripati` \| `equalFromLagna` \| `wholeSign` |
| `strength.bhavaBala.twilightSigns` | `dual` \| `ubhayodaya` |
| `strength.bhavaBala.twilightMinutes` | `24` (number, 0–120) |

Shared with other specs (read, never redefined here):
- `core.sunrise.*` (definition, pressure, temperature, elevation, polar fallback), through `vedicDayAt` (B3.0; astro-core §6). Revised by E7b: the former reference to `panchanga.sunriseDefinition` named a key that does not exist.
- `core.grahaYuddha.*` (maxSeparationDeg, victorRule, venusAlwaysWins, excludeCombust), through `DignityResult.yuddha` (B3.6; astro-core §7.4).
- `core.ayanamsa.mode` (DEFAULT `LAHIRI`) and `core.positions.topocentric` (astro-core §2).
- Varga definitions (`vargas.md`).

### B11.1 Settings help text (normative for `settingsMeta/strength.ts`; E7b, plan-fixes E7 item 8)

The strings below are user-facing. They are to be used verbatim: label, help, option label, option note, and DISPUTED sources. Options are listed DEFAULT first. They contain no plan or process references. One paragraph, marked **advisory**, is for a key whose meta lives in another unit's file; it binds nothing in `settingsMeta/strength.ts`. `test/strength/settings-meta.test.ts` checks every other paragraph against the file.

**`strength.shadbala.paksha.moonMode`**: label "Pakṣa bala: Moon"; cite `strength §B3.2`.
- Help: "Whether the Moon’s own Pakṣa bala takes the benefic value, (Moon − Sun, folded to 180°) ÷ 3, or the malefic value, 60 minus that. Her value counts twice in the total: as Pakṣa bala and as Ceṣṭā bala (both inside Pakṣa bala when “Sun/Moon ceṣṭā” follows B. V. Raman). Her nature for aspects and for Mercury does not change: a waning Moon stays a malefic there."
- Options:
  - `alwaysBenefic`: "Always benefic", with note "Follows the phase: highest at Full Moon, lowest at New Moon".
  - `ramanAshtami`: "Aṣṭamī to Aṣṭamī", with note "Benefic from Śukla Aṣṭamī to Kṛṣṇa Aṣṭamī".
  - `byNature`: "Waxing only", with note "Benefic in Śukla pakṣa".
- DISPUTED sources:
  1. "Always benefic: B. V. Raman, Graha and Bhava Balas, ch. XI Summary (p. 106), lists the Moon with the benefics for Pakṣa bala (his section 53 gives the Aṣṭamī rule instead). It is also inferred from BPHS 27.18 (the Moon’s ceṣṭā bala is her Pakṣa bala) with 28.3–4 (her ceṣṭā kendra is Moon − Sun), and it gives the value the AIFAS Text Book on Shadbala prints for a waning Moon"
  2. "Aṣṭamī to Aṣṭamī: B. V. Raman, Graha and Bhava Balas, sections 53 and 55; the AIFAS Text Book on Shadbala applies it to a waning Moon, in Pakṣa and in Dṛk bala"
  3. "Waxing only: R. Santhanam’s note to BPHS 27.10–11; also PyJHora"

**`strength.shadbala.sunMoonCheshta`**: label "Sun/Moon ceṣṭā"; cite `strength §B3.2`.
- Help: "Where the second copy of the Sun’s Ayana bala and of the Moon’s Pakṣa bala is shown; the totals are the same either way."
- Options:
  - `bphs`: "BPHS", with note "As their Ceṣṭā bala (BPHS 27.18)".
  - `raman`: "Raman", with note "Doubled inside Kāla bala; Ceṣṭā bala 0".

**`strength.common.mercuryRule`**: label "Mercury: benefic or malefic"; cite `strength §B0.3`.
- Help: "How Mercury’s natural nature is judged from the planets in its sign. It is used wherever that nature matters: Pakṣa, Dṛk and Bhāva bala, yogas, argalā, the Dīptādi avasthās and the chart’s list of natures."
- Options:
  - `majority`: "Majority of co-tenants", with note "P. V. R. Narasimha Rao".
  - `anyMalefic`: "Any malefic co-tenant", with note "BPHS 3.11; R. Santhanam’s note to BPHS 27.10–11".
- DISPUTED sources:
  1. "Majority: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach (as quoted in PyJHora)"
  2. "Any malefic: BPHS 3.11, krūraḥ krūrayuto budhaḥ (Mercury joined with a malefic is malefic); R. Santhanam’s note to BPHS 27.10–11; Bṛhat Jātaka ch. 2 (verse not located)"

**`strength.common.mercuryTieRule`**: label "Mercury: equal count"; cite `strength §B0.3`; `unverified: true`.
- Help: "When Mercury’s sign holds as many benefics as malefics. “Nearest” gives Mercury the nature of the co-tenant closest in longitude; if the two closest are exactly as far, Mercury is benefic."
- Options:
  - `nearest`: "Nearest co-tenant", with note "V. P. Jain, as cited in PyJHora; not confirmed in the book".
  - `benefic`: "Benefic".
  - `malefic`: "Malefic".

**`strength.common.nodesCountForMercury`**: label "Rāhu and Ketu count for Mercury"; cite `strength §B0.3`.
- Help: "When on, Rāhu and Ketu in Mercury’s sign count as malefics."

**`strength.shadbala.hora.mode`**: label "Horā bala horās"; cite `strength §B3.4`.
- Help: "Equal: one-hour horās from sunrise, the 24th lasting until the next sunrise (a convention; the horās are equal only in a 24-hour day). Unequal: the day and the night are each divided into 12."
- Options:
  - `equal`: "Equal (one hour)", with note "B. V. Raman, Graha and Bhava Balas, sections 69–70".
  - `unequal`: "Unequal (day ÷ 12, night ÷ 12)".

**`strength.shadbala.drik.jupiterMercuryFull`**: label "Dṛk bala: Jupiter and Mercury in full"; cite `strength §B6`. (Help and DISPUTED sources added by E7b fix round 3.)
- Help: "When on, Jupiter’s and Mercury’s aspects count in full and every other aspect at a quarter; when off, every aspect counts at a quarter. The same weights apply to the aspects on each house in Bhāva bala."
- DISPUTED sources:
  1. "Jupiter and Mercury in full: BPHS 27.19 (for houses, BPHS ch. 27 on Bhāva bala and B. V. Raman, Graha and Bhava Balas, section 132 say the same)"
  2. "Every aspect at a quarter: B. V. Raman, Graha and Bhava Balas, section 120 and Ex. 55 (for planets; for houses he takes Jupiter and Mercury in full); the AIFAS Text Book on Shadbala, p. 41 and Table XXXI; also PyJHora"

**`strength.shadbala.required`**: label "Required Ṣaḍbala"; cite `strength §B7`. (Help added 2026-12-09, with the uniform citation form: every B. V. Raman source is "Graha and Bhava Balas, section N" or "sections N–M", as `settingsMeta/yuddha.ts` writes it; every translator in full, "R. Santhanam’s". Label recased 2026-12-09, Wave 2A close: Ṣaḍbala is the name of the system and is capitalised mid-label as the help text writes it, "The total Ṣaḍbala"; test/ui/settings.test.ts pins one form on every shown item.)
- Help: "The total Ṣaḍbala a graha needs, in rūpas, which its strength is measured against: BPHS 27.32–33 gives the Sun 6.5, the Moon 6, Mars 5, Mercury 7, Jupiter 6.5, Venus 5.5 and Saturn 5; B. V. Raman gives the Sun 5 and the others the same."
- Options:
  - `bphs`: "BPHS (Sun 6.5 rūpas)", with note "BPHS 27.32–33".
  - `sun5`: "Raman (Sun 5 rūpas)", with note "B. V. Raman, Graha and Bhava Balas, section 122".

**`strength.ishtaKashta.method`**: label "Iṣṭa and kaṣṭa"; cite `strength §B8`.
- Help: "The Sun’s ceṣṭā here is its sāyana longitude plus 90°, and the Moon’s is Moon − Sun, each folded to 180° and divided by 3 (BPHS ch. 28)."
- Options:
  - `geometric`: "Geometric mean", with note "B. V. Raman, Graha and Bhava Balas, sections 138–139".
  - `bphsRashmi`: "BPHS raśmi average", with note "An interpretation of BPHS 28.2–6".

**`strength.shadbala.yuddha.method`** (**advisory**). This key lives in `settingsMeta/yuddha.ts`, owned by E7a in Wave 1 and by S8 in Wave 2A, and that file is authoritative for its strings. The text below is proposed to that owner; it is not normative here. (Marked advisory by E7b fix round 3: the shipped meta reads "Yuddha bala method", another help text, and the options "BPHS" and "Raman (diameter)" without notes; the proposal was sent to E7a/S8.) Label "Yuddha bala amount"; cite `strength §B3.6`.
- Help: "Who is at war and who wins follows the Planetary war settings. This sets only how much strength passes from the loser to the winner."
- Options:
  - `bphs`: "Difference of Ṣaḍbala totals", with note "BPHS 27.20".
  - `ramanDiameter`: "Raman: divided by disc diameters", with note "B. V. Raman, Graha and Bhava Balas, sections 76–77".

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

**Stale cells after E7b.** The tables below predate E7b. E7b changed two things that reach them: the B8 C(Sun) and C(Moon) correction, and the DEFAULT `moonMode`, now `alwaysBenefic` (B3.2).

How the changed cells were found (E7b fix round 1):
- The oracle (`oracle/py/strength.py`, `strength_ext.py`) regenerated every cell of V1–V5 from the inputs printed in each table, under the DEFAULT settings after E7b: each component row, and the Bhava-bala adhipati, dig, drishti and total columns. The recipe (entry points, settings, diff rule) is §D.4, and the oracle tests listed there assert its result.
- The regeneration was diffed against the print. It differs by more than the print's rounding (0.005) in exactly the cells of the two tables below. Every other cell agrees, including every yuddha amount and every other Bhava-bala row.
- Hand checks used Python arithmetic only, with no repository code:
  - The C(Sun) and C(Moon) cells were derived by hand from the printed inputs and the formulas of B1.1 and B8 (`e7b/py/b12delta.py`, `e7b-ts/stale.py`).
  - The Moon cells of V1 and V2 were derived from the printed cells and the B3.2 rule (`e7b-fix1/hand_moon.py`).
  - Both agree with the regeneration within the print's rounding.
- The TypeScript engine reproduces every regenerated cell within 0.01 (`test/strength/integration.test.ts`).

| Chart | e = norm360(Mo − Su) | C(Sun) | C(Moon) |
|---|---|---|---|
| V1 | 335.9946 | 42.9631 | 8.0018 |
| V2 | 302.9548 | 3.4563 | 19.0151 |
| V3 | 163.9962 | 1.3420 | 54.6654 |
| V4 | 87.6005 | 0.1197 | 29.2002 |
| V5 | 46.0367 | 35.1459 | 15.3456 |

Changed cells (DEFAULT settings after E7b; the tests read this table and replace exactly these cells):

| Chart | Row | Planet | Printed (before E7b) | After E7b |
|---|---|---|---|---|
| V1 | paksha | Mo | 52.00 | 8.00 |
| V1 | kala | Mo | 113.31 | 69.32 |
| V1 | cheshta | Mo | 52.00 | 8.00 |
| V1 | total | Mo | 514.53 | 426.54 |
| V1 | rupas | Mo | 8.58 | 7.11 |
| V1 | ratio | Mo | 1.43 | 1.18 |
| V1 | ishta | Su | 34.12 | 32.11 |
| V1 | ishta | Mo | 45.42 | 17.82 |
| V1 | kashta | Su | 20.35 | 24.76 |
| V1 | kashta | Mo | 12.75 | 32.51 |
| V2 | paksha | Mo | 40.98 | 19.02 |
| V2 | kala | Mo | 116.23 | 94.26 |
| V2 | cheshta | Mo | 40.98 | 19.02 |
| V2 | total | Mo | 440.10 | 396.16 |
| V2 | rupas | Mo | 7.33 | 6.60 |
| V2 | ratio | Mo | 1.22 | 1.10 |
| V2 | ishta | Su | 3.40 | 8.75 |
| V2 | ishta | Mo | 13.60 | 9.26 |
| V2 | kashta | Su | 47.43 | 46.25 |
| V2 | kashta | Mo | 32.48 | 47.69 |
| V3 | ishta | Su | 1.26 | 5.20 |
| V3 | kashta | Su | 48.88 | 48.36 |
| V4 | ishta | Su | 0.11 | 1.50 |
| V4 | kashta | Su | 49.76 | 49.71 |
| V5 | ishta | Su | 45.06 | 43.47 |
| V5 | kashta | Su | 11.78 | 12.46 |

Changed Bhava-bala cells (DEFAULT settings after E7b; read and replaced by the tests in the same way):

| Chart | Bhava | Column | Printed (before E7b) | After E7b |
|---|---|---|---|---|
| V1 | 4 | adhipati | 514.53 | 426.54 |
| V1 | 4 | total | 539.57 | 451.58 |
| V2 | 2 | adhipati | 440.10 | 396.16 |
| V2 | 2 | total | 412.67 | 368.73 |

Notes:
- V1 and V2 have a waning Moon (e ≥ 180). The old default made her a malefic (60 − x); `alwaysBenefic` gives her x.
  - V1: 51.9982 → 8.0018, −43.9964 single and −87.9927 in the total.
  - V2: 40.9849 → 19.0151, −21.9698 single and −43.9397 in the total.
  - Kala and Cheshta (`bphs` bookkeeping) follow the single value. Rupas and ratio (Required 360) follow the total.
  - The Moon rules the bhava whose madhya lies in Cancer (V1 bhava 4, V2 bhava 2). That bhava's adhipati and total change by the Moon's change in total.
  - Their Moon Ishta and Kashta change through C(Moon), which was the old malefic Paksha value.
- V3, V4 and V5 have a waxing Moon (e < 180), benefic under the old and the new default. Only the Sun's Ishta and Kashta change, through C(Sun). The Moon's do not change, because C(Moon) = x was already her Paksha value.
- In a chart test pinned to the pre-E7b default (`moonMode = byNature`), only the 14 Ishta and Kashta rows change. The Paksha, Kala, Cheshta, total, rupas and ratio rows, and the Bhava-bala cells, keep their printed values.
- Under `ramanAshtami` (not the default), V1 and V2 keep their printed Moon rows (e ≥ 264, malefic), and so do V3 and V4 (84 ≤ e < 180, benefic). The V5 Moon (e = 46.0367 < 84) is malefic and takes 60 − 15.3456 = 44.6544. Oracle regeneration: paksha and cheshta 44.65, kala 78.76, total 512.18 (exact 512.18392), rupas 8.54, ratio 1.42. (Corrected by E7b fix round 1: the earlier table printed the total as 512.19, which is the delta added to the rounded 453.57.)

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

**Revised by E7b.** The book was read (source RAMAN, §46–55, §68–77, §117–122, §135–140; fix round 2 added §36–39 with Ex. 12 and the ch. XI Summary). The facts below are [V RAMAN]; everything else in this section is still only the transcription.

| Item | Book | Transcription | Verdict |
|---|---|---|---|
| Drekkana (Ex. 12, p. 28) | Ravi (first) 15, Sukra (third) 15; Chandra and Kuja (second), Budha and Sani (first), Guru (third) 0 | Su 15, Ve 15, others 0 | agrees (`drekkanaOrder = raman`, B1.5) |
| Paksha (Ex. 18, p. 39) | Subhas 43.46, Papas 16.54, Chandra 43.46 × 2 = 86.92; Ravi, Kuja, Budha, Sani Papa; Guru, Sukra Subha | same | agrees |
| Vara, Hora (Ex. 30–31, pp. 48–53) | Budha (Wednesday); 20 gh 16 vig after sunrise = 8 h 06 m, 9th hora = Chandra | Me 45, Mo 60 | agrees |
| Ayana (Ex. 33, p. 60) | Ravi 19.06 × 2 = 38.12, Chandra 43.44, Kuja 1.84, Budha 41.25, Guru 59.4, Sukra 23.75, Sani 13.75 | same | agrees |
| Dig, Kuja (Ex. 15, p. 33) | 167°5′ ÷ 3 = 55.70 | 64.30 | **transcription wrong** (PYJ output, unfolded) |
| Uchcha, Sani (p. 13 table vs Ex. 62) | the p. 13 table prints 34.08 for 104°22′41″ ÷ 3 = 34.79; Ex. 62 uses 34.80 | 34.08 | **book misprint copied** (ours 34.79) |
| Yuddha (Ex. 34, p. 62) | "No two planets are in the same longitude", so there is no Yuddha bala | Me −0.80, Ju +0.80 | **transcription wrong** (PYJ pair detection) |
| Required (Ex. 57, p. 90) | Ravi 5, Chandra 6, Kuja 5, Budha 7, Guru 6.5, Sukra 5.5, Sani 5 rupas | Sun 5 | agrees (`required = sun5`) |
| Ishta/Kashta (Ex. 60–63, pp. 102–103) | C(Sun) = fold(202°10′ + 90°)/3 (printed 22.66; exact 22.6111); C(Moon) 43.46; Ishta Su 8.25, Mo 37.73, Ma 28.70, Me 11.20, Ju 44.57; Kashta Su 46.13, Mo 21.23, Ma 29.44 | not transcribed | E7b.json `E7b-IK-*` |

Under `sunMoonCheshta = raman` the Moon's 86.92 is 2 × 43.46. All three `moonMode` values give that here, because e = 130°23′ lies inside every benefic span. So this chart cannot discriminate between them (B3.2).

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


### B12.5 External vectors (E7b) — `test/fixtures/external/E7b.json`

The vectors are EXTERNAL: printed values, or the arithmetic of a printed rule on printed or almanac inputs. None was produced by this repository's code. Each entry carries the input, the expected values, a tolerance with its reason, how it was obtained, what it discriminates, and the full citation.

| IDs | Rule | Source | Discriminates |
|---|---|---|---|
| E7b-PK-01 | B3.2 x, 60 − x, Moon doubled | RAMAN Ex. 18 (p. 39) | formula only (waxing Moon) |
| E7b-PK-02 | B3.2 `moonMode`; B9.2 with the D21 rationale | AIFAS-SB pp. 18–19, Table XV p. 25; Tables XXXII (p. 42), XXXIV (p. 46) and XXXVI (p. 50) for bhava II | **waning Moon (e = 197°26′) benefic**: refutes `byNature`; the plan D1′ external vector (consistent with `alwaysBenefic` and `ramanAshtami`). Bhava II (madhya in Cancer, lord the Moon) carries the Moon's total as its adhipati bala (printed values added by fix round 4) |
| E7b-DR-01 | B0.3 Moon's nature for aspects, B0.4, B6 | AIFAS-SB p. 38, Tables XXIX–XXXI pp. 39–41 | **contrast**: AIFAS treats the same waning Moon as benefic in Drik bala; B0.3 (waxing test) does not. Mars and Mercury match the print exactly with the Moon benefic and AIFAS's own angle slips |
| E7b-DK-01 | B6 `drik.jupiterMercuryFull` (DISPUTED) | RAMAN §119–120, Ex. 54–55 (pp. 86–88) | `false` (all ¼) reproduces Ravi 15.86 and Budha 15.64; `true` would give 46.99 and 46.58 (added by fix round 3) |
| E7b-PK-03 | B3.2 `ramanAshtami` boundaries | RAMAN §53, §55 (rule) | all three modes; the −4 steps at 84° and 264° (rule text only: no worked example has e ∈ [264, 360) ∪ [0, 84), where `ramanAshtami` and `alwaysBenefic` differ) |
| E7b-PK-04 | B3.2 structure | VPJ via PYJ (corroborating) | none (waxing Moon) |
| E7b-PK-05 | B3.2 `alwaysBenefic` | RAMAN ch. XI Summary p. 106 (rule) | `alwaysBenefic` vs `ramanAshtami` as rule text only: the same book's §53 (PK-03, and the contrast row here) gives the other value on e ∈ [264, 360) ∪ [0, 84) |
| E7b-BB-01 | B3.2 D21 rationale with B9.1–B9.2 | Swiss Ephemeris (pyswisseph `houses_ex` 'O' sidereal, `calc_ut`; Lahiri) | the count of Cancer houses the `moonMode` change reaches: three at Oslo (bhavas 2–4) and four at 66.3 N (bhavas 1–4), each moving by the waning Moon's 4x − 120, no other house moving (added by the strength+settings round) |
| E7b-IK-01 … IK-04 | B8 C(Sun), C(Moon), √(U·C), √((60 − U)(60 − C)) | RAMAN Ex. 60–63 (pp. 102–103) | C(Sun) ≠ Ayana bala (22.61 vs 19.06) |
| E7b-HR-01, HR-02 | B3.4 sequence and index | RAMAN Ex. 31 (p. 53); AIFAS-SB p. 20 | Chaldean order, k origin |
| E7b-HR-03 … HR-07 | B3.4 clamp | RAMAN §69 and table row 24 (pp. 49–52); TAD; Swiss Ephemeris sunrise instants | clamp vs PYJ's unclamped k = 24; HR-06 (Murmansk, added by fix round 3): a polar-circle day 28.6 min over 24 h, and its latitude sensitivity (§D.5); HR-07 (Longyearbyen, added by fix round 4): a day 48.9 min over 24 h, where ahoratra/24 would move the 24th hora by 46.9 min, so C.14's polar figures are examples, not a bound |
| E7b-PO-01 … PO-03 | B3.0 polar context | TAD Tromsø Nov 2025; Swiss Ephemeris | the E7b day-birth change; both `SUNRISE_POLAR` branches; the `<needs>` text for a night birth (PO-02) |
| E7b-YD-01 … YD-03 | B3.6 pairs and the `ramanDiameter` amount | RAMAN Ex. 34 (p. 62), §76–77 (pp. 60–61); AIFAS-SB p. 24 | refutes the PYJ transcription's Me/Ju war; Abda/Masa/Vara in P |
| E7b-ME-01 … ME-03 | B0.3 Mercury | RAMAN Ex. 18 and 55; AIFAS-SB p. 19; VPJ via PYJ | the tie rule (`nearest` vs `malefic`), `majority` vs `anyMalefic` |

Not obtained: JHora output for a waning-Moon chart. No JHora screenshot or export was found online, so the plan D1′ JHora route stays open (C.7a).

---

## C. UNVERIFIED items (consolidated)

1. JHora's actual defaults for every setting. JHora was not available. PyJHora is a re-implementation, not JHora.
2. B.V. Raman, *Graha and Bhava Balas*: **read by E7b** (source RAMAN) for §36–39 with Ex. 12, §46–55, §68–77, §117–122 (with Ex. 54–55), §132 with Ex. 59 (Bhava drishti, pp. 96–99; fix round 3), §135–140 and the ch. XI Summary (pp. 105–109). The Summary is a compressed restatement of the chapters. It contradicts them on two rules used here: the Drekkana value (60 against §36's 15, B1.5) and the Moon's Pakṣa nature (unconditionally benefic against §53's Aṣṭamī rule, B3.2). It also shortens §76's "Kalabala (up to Horabala)" to "Kalabala" in its Yuddha item. Every other "Raman" attribution in this spec still rests on the PYJ transcription and is unverified: Saptavargaja points (B1.2), Kendradi by bhava (B1.4), Bhava bala apart from its drishti (B9). Drik weighting (B6) was read by fix round 3: all ¼ for planets (§120, Ex. 55), Jupiter and Mercury in full for bhāvas (§132). The book's printed slips found so far are listed in B12.4 and E7b.json.
3. ~~PVR book page numbers~~: resolved in review. The vectors were checked against a text extraction of the book (pp. 157–165). The edition and printing are still unconfirmed.
4. Moolatrikona degree ranges (B0.1); BPHS ch. 3 and ch. 4 verse numbers; the Kakshya order (A3).
5. The Ekadhipatya `emptyGreaterRule` default (makeEqual vs Santhanam's literal subtraction) and node occupancy (A5).
6. Graha/rasi multiplier text-vs-table conflicts (A6). Defaults follow the worked examples.
7. ~~Component-minimum column order Kala/Cheshta (B7)~~: resolved in review (three translations agree).
7a. DISPUTED: the ahargana count for abda/masa, "elapsed" vs "inclusive" (B3.4); the special-aspect model, Santhanam's notes vs the BPHS verses (B0.4); the Moon's own Paksha nature (B3.2); the Moon's nature for aspects and for Mercury (B0.3); Mercury's own nature, `majority` vs `anyMalefic` (B0.3); the Drik weights, Jupiter's and Mercury's aspects in full (BPHS 27.19) vs every aspect at ¼ (Raman §120, AIFAS-SB p. 41) (B6). (The last two added by E7b fix round 4.) Each of these that is a setting (all but the Moon's nature for aspects and for Mercury, which is functional §1.2's rule) is marked DISPUTED in B11 and `// DISPUTED` in the DEFAULTS of `src/shared/settings/strength.ts`, and its settings meta names the sources; `test/strength/settings-meta.test.ts` checks that the lists agree.
   - Paksha: the DEFAULT for new settings is `alwaysBenefic` (plan D1′; AIFAS-SB's waning-Moon example gives its value; Raman's ch. XI Summary p. 106 states it). `ramanAshtami` is the rule Raman §53 and AIFAS-SB p. 18 state. Raman's book therefore states both (E7b-PK-05, PK-03). No worked example separates the two (e ∈ [264, 360) ∪ [0, 84)). Open for the orchestrator: which of the two is the default (evidence: Review log, the fix round 1 flag as revised by fix round 2).
   - Aspects and Mercury: B0.3 keeps the waxing test (functional §1.2, one rule for the chart). Raman is ambiguous (§52 vs §53; §117–118 do not define Ksheena or Vriddhi). AIFAS-SB applies the Aṣṭamī rule to Drik bala (p. 38, Table XXXI; vector E7b-DR-01, contrast). Open for the orchestrator: whether `ramanAshtami` should also set the Moon's nature for aspects and for Mercury. That needs a Moon-nature input to functional §1.2–1.3 (`natures.ts`).
   - Status of a Moon-nature setting (the strength + settings round 2, at E7c's request; functional Q1, jaimini-misc §11.3.9 Q11): none ships in this pass. No plan item asks for one: plan-fixes D1 and plan-final D1′ give `byNature`, `alwaysBenefic` and `ramanAshtami` to the Moon's own Pakṣa bala only, and plan-fixes E10 item 1 (plan-final E10a) keeps the default nature rule unchanged (D13). The orchestrator has deferred it (docs/plan/SCOPE.md, "Orchestrator rulings after the Wave 1 engine integration" (2026-12-08), ruling 6), so B0.3's pakṣa split stays the one rule for the Moon's nature. If it is taken up later, these change together: a delta here (B0.3) and in functional §1.2–1.3, a key in `src/shared/settings/strength.ts` with its D21 handling, `natures.ts` and every oracle nature rule (`oracle/py/strength.py`, `functional.py`, `avastha.py`), the settings meta, and an external vector (Raman §53, AIFAS-SB p. 18 and p. 38 with Table XXXI, as E7b-DR-01 already records).
   - JHora's choice for either is unknown: no JHora output for a waning Moon was obtained.
8. ~~Ishta/Kashta formula attribution (B8)~~: resolved by E7b. The `geometric` formula and the Sun/Moon C are Raman §136–139. Still open: the BPHS rasmi scale interpretation (`bphsRashmi`).
9. Bhava bala: the twilight window, "dual" vs Ubhayodaya signs, Mercury's full aspect when malefic, and Raman's tabular bhava digbala (B9). (Fix round 3: Raman's note to Ex. 59, pp. 98–99, counts Mercury as a full benefic for Bhava drishti whatever his nature; B6, implementer notes.)
10. The Meeus Table 31.A citation. The coefficients themselves were empirically validated.
11. ~~Yuddha victor criteria; the Raman diameter method (B3.6)~~: the victor belongs to astro-core §7.4. The diameter method and table were read in Raman §76–77 (E7b). Still open: the measurement plane of the latitude rule (astro-core §7.4).
12. The Sūrya Siddhānta / Raman mean-planet model for Cheshta (reserved, not specified).
13. Mercury: the `nearest` tie rule (V. P. Jain, not accessed), the Brihat Jataka ch. 2 verse number for `anyMalefic`, and the PVR book page for `majority` (B0.3). The equidistant fallback (benefic) is this spec's own rule.
14. Hora: North Star R8 reads Raman's "1/24th part of a day" as (next sunrise − sunrise)/24. This spec follows Raman's Rule 1 and Ex. 31 (clock hours) with the 24th hora clamped to the next sunrise, a convention (plan D18, B3.4). The two put the boundary before the 24th hora 23/24 · |L − 24 h| apart, L being the length of the Vedic day. That is under 2 min within about 45° of the equator (1.80 min at 45° N, 0° E, in 2025). Near the polar circles it is much more, and the figures that follow are examples, not a bound (B3.4; revised by E7b fix round 4, which removed an "up to"): about 27 min at Murmansk (68.97 N, 33.08 E), whose Vedic day from the sunrise of 2025-07-17 21:57 UT exceeds 24 h by 28.6 min; 30 min just south of 68.9715 N on the same meridian, where that night's sunrise disappears (29.9 min at 68.97149 N); 47 min at Longyearbyen (78.22 N, 15.65 E), whose day from the sunrise of 2025-08-21 23:08 UT exceeds 24 h by 48.9 min. Near the end of the midnight sun the excess changes by minutes per 0.01° of latitude, and it grows toward the poles (at 88.80 N, 15.65 E a day 119.8 min over 24 h, a move of 114.8 min; §D.5).

## D. How the COMPUTED vectors were produced (reproducibility)

Scripts live in `$SCRATCH/research/strength/`. They are throwaway and not part of the engine. They were run with the oracle venv (`python -I`), pyswisseph against SE 2.10 data in `jyotish/resources/ephe`.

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

- **D.4** B12.2 changed cells (E7b fix round 1; recipe written out by fix round 3). The regeneration uses only in-repo code, so anyone can repeat it. Run with the oracle venv (`python -I`), from `oracle/tests` with `oracle/py` on the path.
  - Inputs: `test_strength.parse_full_chart(tag)` for V1–V5. It reads the printed inputs of each B12.2 table, takes JD_UT from the heading's "YYYY-MM-DD HH:MM UT" (`swe.julday`) and checks it against the printed JD_UT within 1e-6.
  - Chart: `strength.chart_inputs(case, VECTOR_SETTINGS)`, where `test_strength.VECTOR_SETTINGS` = `{nodes.type: true, sunrise.definition: upperLimbRefracted, sunrise.pressureHPa: 0, sunrise.temperatureC: 0}`. These are the settings the tables were generated with (true node, SE default upper-limb sunrise with `rise_trans` atpress = attemp = 0).
  - Shadbala: `strength.shadbala_from_inputs(inp, None)`. `None` means the DEFAULT strength settings, so `moonMode = alwaysBenefic` and the corrected B8 C(Sun) and C(Moon). Rows are the keys of `test_strength.ROW_KEY`; ratio is total ÷ Required (`test_strength.REQUIRED`).
  - Bhava bala (V1, V2): `strength_ext.porphyry_madhyas(jd, lat, lon)`, `strength_ext.birth_period(jd, sunrise, sunset, next_sunrise)` and `strength_ext.bhava_bala_from(madhyas, sid, asc, mc, totals, strength.natures(sid), period)`, with `totals` from the Shadbala step. Columns: `test_strength.BHAVA_COLUMN`.
  - Diff: a cell is changed when |regenerated − printed| > 0.005, the print's rounding. Its "After E7b" value is the regenerated value formatted with `"%.2f"`. The "cheshta kendra (deg)" row is not part of the diff.
  - Result: exactly the 26 cells of "Changed cells" and the 4 of "Changed Bhava-bala cells", with the same "After E7b" strings. Repeated by fix round 3 (`$SCRATCH/e7b-fix3/recipe_b12_2.py`, the steps above and nothing else).
  - Tests that assert the result, so that it cannot go stale silently: `oracle/tests/test_strength.py` `test_B12_2_V1` … `test_B12_2_V5` (every row within 0.01, rupas and ratio 0.006), `test_B12_2_pinned_pre_e7b_moon_mode` and `test_B12_2_moon_mode_deltas`; `oracle/tests/test_strength_ext.py` `test_B12_2_bhava_bala_V1_V2`; `test/strength/integration.test.ts` on the TypeScript side (it reads the same tables through `test/strength/vectors.ts`). The hand checks of the C(Sun), C(Moon) and V1/V2 Moon cells used Python arithmetic only (B12.2).
- **D.5** Polar-circle day lengths (B3.4, C.14, E7b-HR-06). pyswisseph 2.10.03 only, with no repository code. SE files from `resources/ephe`.
  - Sunrise: `swe.rise_trans(jd0, swe.SUN, swe.CALC_RISE | swe.BIT_HINDU_RISING, (lon, lat, 0), 1013.25, 15, swe.FLG_SWIEPH)`, which is the `hinduGeometric` sunrise (astro-core §6). Next sunrise: the same call from sunrise + 1e-4 d. L = next sunrise − sunrise.
  - First sunrise after the midnight sun: the search from sunrise − 1 d finds the same sunrise (within 0.01 s), and searches from 2, 3, 5 and 10 days earlier return −2 (the Sun does not set).
  - Tromsø, 69.6492 N 18.9553 E, jd0 = 2025-07-21 00:00 UT: sunrise 23:12:06 UT, next 2025-07-22 23:30:50 UT, L − 24 h = 18.7266 min.
  - Murmansk, 68.97 N 33.08 E, jd0 = 2025-07-17 12:00 UT: sunrise 21:57:07 UT, next 2025-07-18 22:25:44 UT, L − 24 h = 28.6152 min.
  - 68.96 N 33.08 E, same jd0: 24.3978 min. 68.98 N 33.08 E: −2 (no sunrise) from that jd0; the search from a day later gives 2025-07-18 22:24:51 UT.
  - The clamped 24th horā lasts 60 min + (L − 24 h): 78.7 and 88.6 min. Repeated by fix round 3: `$SCRATCH/e7b-fix3/recipe_polar.py`. The Murmansk instants are those of E7b-HR-06, which both test suites check against their own sunrise code within 0.5 s.
  - Added by fix round 4 (`$SCRATCH/e7b-fix4/polar.py`, `thresh.py`, `lyr.py`, `canon.py`, `envelope.py`, `midlat.py`; the same call throughout):
    - Edge of the 2025-07-17 sunrise at 33.08 E, same jd0, latitude stepped by 1e-5° and then 1e-6°: 68.97149 N gives sunrise 21:54:22.40 UT and L − 24 h = 31.2260 min (move 29.92 min); 68.971492 N gives 31.2890 min; 68.971493 N to 68.9715 N return −2.
    - Longyearbyen, 78.22 N 15.65 E, jd0 = 2025-08-21 00:00 UT: sunrise 23:08:29.06 UT, next 2025-08-22 23:57:24.11 UT, L − 24 h = 48.9175 min (move 46.88 min; 24th horā 108.9 min). Searches from 2, 3, 5 and 10 days before that sunrise return −2. 78.21 N: 44.8656 min. 78.23 N: −2 from that jd0; from a day later, sunrise 2025-08-22 23:56:35.79 UT and L − 24 h = 23.2914 min. These are the instants of E7b-HR-07.
    - Toward the pole: latitudes 67.00 … 89.00 N in steps of 0.02° at 15.65 E, the first sunrise after the 2025 midnight sun (searched from 2025-06-25 00:00 UT) and its day. The largest L − 24 h in some whole-degree bands: 45.52 min (77.88 N), 52.05 (78.90 N), 60.47 (81.72 N), 87.95 (85.82 N), 119.75 (88.80 N, sunrise 2025-09-20 00:41:15.91 UT).
    - Mid-latitudes: 0° E, searches from 2024-12-31 18:00 UT and then each day for 366 days, L being the difference of consecutive sunrises; the largest |L − 24 h| in 2025 is 0.499 min at 0°, 1.622 at 40° N, 1.876 at 45° N (2025-03-23), 1.906 at 45° S, 2.178 at 50° N and 3.028 at 60° N.
    - The polar instants above agree within 0.02 s with searches started at 18:00 local mean time of the evening before (the engine's canonical window start, astro-core §6.2), and the window before each first sunrise has none (−2).
- **D.6** Cancer houses at high latitudes (B3.2 D21 notes, E7b-BB-01; strength+settings round, `$SCRATCH/g-strength-settings/cancer_bhavas.py`). pyswisseph 2.10.03 only, with no repository code; SE files from `resources/ephe`, `swe.set_sid_mode(swe.SIDM_LAHIRI)`.
  - Madhyas: `swe.houses_ex(jd, lat, lon, b'O', swe.FLG_SIDEREAL)`, cusps 1–12 normalised to [0, 360); the sign of each is floor(madhya / 30). The quadrant s is norm360(madhya 4 − madhya 1).
  - Sun and Moon: `swe.calc_ut(jd, body, swe.FLG_SWIEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED)`; e = norm360(λMo − λSu), x = fold(e) / 3, Moon change = 4x − 120 (a waning Moon, e ≥ 180).
  - Oslo, 59.91 N 10.75 E, JD 2460696.0402777777 (2025-01-20 12:58 UT): madhyas 77.17, 91.07, 104.96, 118.86, …, s = 41.6973°, bhavas 2–4 in Cancer; e = 255.8197, x = 34.7268, change 18.9071. 66.3 N 25.7 E, JD 2460695.9993055556 (11:59 UT): madhyas 90.95, 100.31, 109.67, 119.03, …, s = 28.0773°, bhavas 1–4 in Cancer; e = 255.3773, x = 34.8742, change 19.4970. Every madhya is at least 0.95° from a sign edge.
  - Helsinki (60.17 N 24.94 E, JD 2460677.0524, s = 41.17°) and Fairbanks (64.84 N 147.72 W, JD 2460676.5231, s = 29.68°) also have bhavas 2–4 in Cancer, but their Moon waxes (e = 19.99 and 13.39), so `moonMode` changes nothing there. Fairbanks shows that s < 30° allows four, not that it gives four: its madhya 1 (85.21) is in Gemini.

---

## Review log

Adversarial review, 2026-12-06. Scripts are in `$SCRATCH/research/rev_strength/`: `av.py`, `chk6.py`, `chk7.py`, `chkspec.py`, `vm.py`, `inputs.py`, `sb.py`, `bb.py`, `units.py`, `ml.py`, `abda.py` and `extra.py`. They were written independently from the researcher's scripts and run with the oracle venv (`python -I`).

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

### E7b spec delta (2026-12-07)

Primary texts read: RAMAN (sections listed in §0) and AIFAS-SB (pp. 2, 13–25). External vectors: `test/fixtures/external/E7b.json` (22 vectors, B12.5). Arithmetic and sunrise checks used scratch scripts with pyswisseph 2.10.03 only, never the repo's code.

| # | Section | Change | Source |
|---|---|---|---|
| E1 | B3.0 (new) | One sunrise context: `vedicDayAt`. Shadbala and Bhava bala are defined iff `dayParts && (t < sunset \|\| night)`. A day birth with no next sunrise is now computed. Otherwise all three results are null and exactly one `SUNRISE_POLAR` is emitted (`data.missing`, `data.period`). | astro-core §6.2; TAD; E7b-PO-* |
| E2 | B3.2 | Added `moonMode = ramanAshtami` (benefic iff 84 ≤ e < 264). It is the DEFAULT for new settings through a D21 `DEFAULT_CHANGES` entry from `byNature` at epoch 1. Corrected the false sentence about `byNature` (60 at both syzygies). Documented the shape and steps of each mode. Added the `context.moonPakshaBenefic` echo. `UNVERIFIED_RULE` is emitted for `alwaysBenefic` only. (Superseded by F1 and F2: the DEFAULT is `alwaysBenefic`, the D21 entry goes `byNature` → `alwaysBenefic`, and no `moonMode` emits a warning.) | Raman §53, §55; AIFAS-SB pp. 18–19, Table XV; E7b-PK-* |
| E3 | B3.3, B11 | Sunrise source corrected: the old reference was to a nonexistent `panchanga.sunriseDefinition`; it is now `core.sunrise.*` via B3.0. Tribhaga formulas are written out per period. | astro-core §6 |
| E4 | B3.4 | Hora clamp k = min(23, ⌊24(t − sr)⌋). The `unequal` index is written out. Vara comes from `day.vara.lord`. | Raman §69–70, table pp. 51–52, Ex. 31; E7b-HR-* |
| E5 | B3.6 | Pairs, winner and loser come from `DignityResult.yuddha`: no detection here and no throws. `yuddha.victor` and `venusAlwaysWins` are removed (E7a declares them). `ramanDiameter` P now includes Abda, Masa and Vara. The diameter table is verified. `context.yuddha` gains `rule`. Two `UNVERIFIED_RULE` notes are dropped. | Raman §76–77, Ex. 34; AIFAS-SB p. 24; E7b-YD-* |
| E6 | B7 | `sun5` attributed to Raman §122 [V]. | Raman §122, Ex. 57 |
| E7 | B8 | `geometric` C(Sun) = fold(sayana Sun + 90)/3 and C(Moon) = fold(Mo − Su)/3, as already used by `bphsRashmi`. The `geometric` formula is attributed to Raman [V]. The unreachable negative-product warning is removed. | Raman §136–139, Ex. 60–63; BPHS 28.3–4; E7b-IK-* |
| E8 | B0.3, B11.1 | Sources table for the Mercury options. Equidistant tie → benefic (the engine must not throw). Normative settings help text. | PYJ docstring; BPHS-S1 notes; VPJ via PYJ; E7b-ME-* |
| E9 | B9.2, B9.4 | Birth-time class written out, with the `nsr` term skipped when the next sunrise is null (no class changes). | B3.0 |
| E10 | B10, B12.2, B12.4, C | Divergence table gains a DEFAULT column and the Raman [V] marks. Stale B12.2 cells listed with their E7b values. Book check of the Raman transcription: Kuja Dig 55.70 and no yuddha in the book; Sani Uchcha 34.08 is the book's own misprint. | RAMAN |

Deviation from plan D1′, flagged for the orchestrator: D1′ names `alwaysBenefic` as the flip target, and the one waning-Moon vector found (AIFAS-SB) satisfies its gate. That vector agrees with `alwaysBenefic` and `ramanAshtami` alike. Of the two, `ramanAshtami` is stated by Raman §53 and AIFAS-SB p. 18, and `alwaysBenefic` by Raman's ch. XI Summary, p. 106. (Corrected by fix round 2: this note first said that only `ramanAshtami` is stated by a source. The Summary had not been read.) `alwaysBenefic` contradicts Raman §53 and AIFAS-SB p. 18 for e ∈ [264°, 84°). If the orchestrator holds D1′ to its letter, change the B3.2 default row, the D21 entry and the B12.2 notice to `alwaysBenefic`. The B3.2 shape table already gives that mode's values. **Resolved by the fix round 1 below: D1′ is followed (`alwaysBenefic`), and the choice is flagged instead.**

### E7b implementation (2026-12-07)

| # | Section | Change |
|---|---|---|
| T1 | B12.2 | The stale-cell prose became the "Changed cells" table (chart, row, planet, printed, after E7b). The tests read it and replace exactly those cells of the printed V1–V5 tables, and fail if a "Printed" value does not match the table it replaces. Every "After E7b" value was recomputed from the printed V-chart inputs by an independent scratch script (`$SCRATCH/e7b-ts/stale.py`: Python arithmetic only, no repository code) and agrees to 0.005. |
| T2 | B3.6 | "Never throws" scoped to pairs `DignityResult.yuddha` can contain; a pair whose winner is not one of its two planets is a contract violation and is rejected. The input seam (`StrengthInput.yuddha`, `opts.yuddha`, the `computeDignity` fallback) is written out. |
| T3 | B12.5 | E7b.json `E7b-PK-02` `swissEphemerisCheck.jdUt` read 2451566.0 (12:00 UT); its own `utc` (11:10 UT) and its values belong to 2451565.96527778. pyswisseph 2.10.03 (Lahiri): 2451566.0 gives Su 277.9096, Mo 115.8465; 2451565.96527778 gives the recorded 277.8743, 115.3405 (e = 197.4662, tithi 17). Corrected; no expected value changed. |
| T4 | B12.5 | Tests: `test/strength/e7b-external.test.ts` asserts every vector of E7b.json (and fails if one is left out); `test/strength/yuddha-equality.test.ts` sweeps `computeChart` over every `core.grahaYuddha` option of the schema × orb 0.5/1/1.5 × `yuddha.method` and requires Shadbala's wars to equal `dignity.yuddha`; `test/strength/settings-epoch.test.ts` pins the D21 entry (epoch-0 file keeps `byNature`, change pending, adoption gives `ramanAshtami`). Variant sweep: `oracle/variants/strength.json`. (Superseded by F1: adoption gives `alwaysBenefic`, and the test pins that. E7b.json grew to 26 vectors in fix round 3 (H2, H7), 27 in fix round 4 (J1) and 28 in the strength+settings round (`E7b-BB-01`); B12.5 lists them.) |
| T5 | B3.0 | Aligned with the revised `VedicDay` contract (astro-core §6.4.3): `vara` exists whenever the sunrise does, `dayNight` is new, and `missing` is `['sunrise']` for no day, else the null members of [sunset, nextSunrise]. `defined` and `period` are restated as `day.dayNight`; the reachable `data.missing` values and messages are listed. The rule itself is unchanged. |
| T6 | B3.0, B8 | Ishta/Kashta stated to be null with Shadbala when B3.0 is undefined (they live in the Shadbala record). The oracle's `strength-ext.ishta_kashta` emitted values for a polar chart while the engine (and the TypeScript dump) gave null; `oracle/py/strength_ext.py` and its test now follow the spec. Found by cross-checking the E7b-PO instants through both dumps. ARCHITECTURE's "Always present" line is left to its owner. (Fix round 3, H3: the full contract change is sent to INT as a Request; this package does not own `docs/ARCHITECTURE.md`.) |

### E7b fix round 1 (2026-12-07)

Adversarial review of E7b. Every change below is in this spec, in the TypeScript (`shadbala.ts`, `settings/strength.ts`, `settingsMeta/strength.ts`, `types/strength.ts`) and in the oracle (`strength.py`, `strength_ext.py`), with tests on both sides.

| # | Section | Change | Evidence |
|---|---|---|---|
| F1 | B3.2, B10, B11, B11.1, B12.2, C.7a | DEFAULT `moonMode` is now `alwaysBenefic`, as plan D1′ names, with the D21 entry `byNature` → `alwaysBenefic` at epoch 1 and a new rationale and source. Each published source is its own `;` part of `source`, so the changed-defaults notice names it in full under Technical details. `ramanAshtami` stays an option. The B3.2 reasons now say that `ramanAshtami` gives an Amāvāsyā Moon the maximum Paksha bala. The choice between the two is flagged for the orchestrator (below). | plan-final D1′; plan-fixes E7 item 3; North Star §2.19; E7b-PK-02, PK-03 |
| F2 | B3.2 | No `moonMode` emits a warning. As the DEFAULT, `alwaysBenefic`'s `UNVERIFIED_RULE` info would have sat on every chart. The DISPUTED chip names the three sources. | — |
| F3 | B0.3, B10, C.7a, B12.5 | The Moon row is marked DISPUTED: Raman §52 vs §53 (and §117–118); AIFAS-SB p. 38 applies the Aṣṭamī rule to Drik bala. The rule itself is unchanged: functional §1.2 shares it, and the strength unit cannot change it alone. New contrast vector `E7b-DR-01` (AIFAS Table XXXI: Ma 17.18 and Me 7.79, reproduced exactly with the Moon benefic and AIFAS's own angle slips; −6.43 and −9.00 with the Moon malefic). The moonMode help and the D21 rationale say that aspects keep the pakṣa split. | RAMAN pp. 37–38, 86; AIFAS-SB pp. 18, 38–41; `e7b-fix1/aifas_drik.py` |
| F4 | B0.3 | The `nearest` tie distance is functional §1.3 step 4's d(g) = abs(λg − λMe), not `\|signedDiff\|`. The engine already used it (`natures.ts`). The oracle's `natures()` now does too. | functional §1.2–1.3; E10a's Request |
| F5 | B3.0, E7b.json PO-02 | The `SUNRISE_POLAR` parenthetical names what needs the missing event (`<needs>` table). Vāra and an equal horā read only the sunrise. | astro-core §6.2; B3.3, B3.4 |
| F6 | B3.4, B11.1, C.14 | `equal` horās are a convention (plan D18). The BPHS-G note and Raman §69 describe ahoratra/24 as much as clock hours. The polar-circle magnitude is given (Tromsø, 69.6492 N 18.9553 E, +18.7 min; Murmansk, 68.97 N 33.08 E, +28.6 min; coordinates and the latitude sensitivity added by fix round 3, H2), and the help text says the horās are equal only in a 24-hour day. | BPHS-G ch. 27 v. 13 note; RAMAN §69–70; pyswisseph 2.10.03 `rise_trans(…, CALC_RISE \| BIT_HINDU_RISING)` at those coordinates (recipe: §D.5) |
| F7 | B12.2 | The stale cells were regenerated by the oracle (every V1–V5 cell, Bhava bala included) and diffed against the print, under the new DEFAULT. The changed-cell tables are the result. A Bhava-bala table was added, because the Moon rules a bhava in V1 and V2. The `ramanAshtami` V5 total is 512.18 (exact 512.1839), not 512.19. Both sides test the DEFAULT cells, the pinned `byNature` case (only the 14 Ishta and Kashta cells change) and the V1/V2 Moon deltas. | `e7b-fix1/regen_b12_2.py`, `hand_moon.py`; recipe written out in §D.4 (fix round 3, H8) |
| F8 | B11.1 | Help text: `moonMode` no longer says the Pakṣa value "is then doubled" (under `sunMoonCheshta = bphs` the second copy is Cheṣṭā bala). `mercuryRule` names everything Mercury's nature reaches (yogas, argalā, Dīptādi, natures). `sunMoonCheshta` gains help and option notes, cited to §B3.2. | `natures.ts`, `yogas/index.ts`, `argala.ts`, `deeptadi.ts` |

Flagged for the orchestrator (no change made here):
- The DEFAULT `moonMode` (evidence revised by fix round 2). F1 follows D1′. If `ramanAshtami` is preferred, these change together: DEFAULTS and DEFAULT_CHANGES `to` and `source`, the B3.2 default row, the reasons and rationale, the B12.2 changed cells (V1/V2 Moon rows back to print, V5 Moon rows as in the last note there), the oracle DEFAULTS, `settings-epoch.test.ts`, and the meta option order. The evidence, all [V]:
  - For `ramanAshtami`: Raman §53 (p. 38), the section that defines the Moon's nature for Pakṣa bala, with an explicit "i.e." to the Aṣṭamī bounds; AIFAS-SB p. 18 states the same rule, and p. 38 applies it to Drik bala too. Raman's *Hindu Predictive Astrology*, as quoted in PYJ, gives the same bounds (that book was not read).
  - For `alwaysBenefic`: Raman's ch. XI Summary (p. 106) lists the Moon with Jupiter, Venus and Mercury, with no phase condition, as strong in Śukla pakṣa, and defines Pakṣa bala as the folded distance ÷ 3; read as written, the Moon takes x in every phase. The BPHS 27.18 with 28.3–4 inference, North Star §2.19 and plan D1′ point the same way.
  - The weight of the Summary. It is a compressed restatement of the chapters. The same sentence lists Mercury without §53's condition. It omits §55(c)'s doubling of the Moon's value. On p. 105 it gives Drekkana bala as 60, where §36 and Ex. 12 give 15. It may therefore abbreviate §53 rather than state a second rule.
  - Neither: no worked example covers e ∈ [264, 360) ∪ [0, 84). `ramanAshtami` gives the Moon the maximum Paksha bala (60, 120 in the total) at Amāvāsyā; `alwaysBenefic` gives her 0 there.
  - Net. The earlier record ("only `ramanAshtami` is stated by a source"; "no text states" `alwaysBenefic`) was wrong: Raman's book states both rules. The defining section and a second book support `ramanAshtami`. The Summary, the BPHS inference and plan D1′ support `alwaysBenefic`. In this package's reading the Summary does not outweigh §53, because it is shown to be loose elsewhere. But the DEFAULT now has a printed statement in a primary source, which the record had denied. The DEFAULT is unchanged; the choice stays with the orchestrator.
- If `ramanAshtami` is kept as an option, its Moon should arguably also take the Aṣṭamī nature for aspects and for Mercury (B0.3 DISPUTED; E7b-DR-01). That needs a Moon-nature input to functional §1.2–1.3 (`natures.ts`, E10a).

### E7b fix round 2 (2026-12-07)

Adversarial review of fix round 1. Finding: the record said that no text states `alwaysBenefic` and that only `ramanAshtami` is stated by a source. Raman's own ch. XI Summary (p. 106), in the book this spec cites as read, states `alwaysBenefic`. The Summary had not been read. No rule, default or computed value changes.

| # | Section | Change | Evidence |
|---|---|---|---|
| G1 | B3.2, B0.3, B10, B11.1, C.7a, sources (RAMAN) | Raman's ch. XI Summary p. 106 is recorded as a printed statement of `alwaysBenefic` [V], next to §53's Aṣṭamī rule: the book is internally inconsistent. The false or one-sided sentences are rewritten: B3.2's "No source found states this", reason 3 (which named Raman only for `ramanAshtami`), the B11.1 and `settingsMeta/strength.ts` DISPUTED source 1 ("no text states it"), and the spec-delta deviation note's "only `ramanAshtami` is stated by a source". B3.2 also says how far the Summary can be trusted: it drops §53's condition on Mercury, omits §55(c)'s doubling, and misstates the Drekkana value (G3). | RAMAN p. 106 (text layer; Summary III (ii)), pp. 37–39 (§52–55) |
| G2 | B3.2 (D21 table) | The `DEFAULT_CHANGES` `source` names Raman's Summary p. 106 as its own `;` part, since it is the one published text found that states the rule. `settings-epoch.test.ts` pins the new string. The rationale is unchanged. | — |
| G3 | B1.5, B10, B12.4, C.2 | Raman §36–39 (p. 27) and Ex. 12 (p. 28) read: the `raman` Drekkana order and its value 15 are now [V], and Ex. 12 agrees with the transcription. The Summary (p. 105) says 60 for the same rule; recorded as the Summary's error, no change. C.2 lists both new readings and the Summary's three departures from the chapters. | RAMAN pp. 27–28, 105 |
| G4 | B12.5, E7b.json | New vector `E7b-PK-05` (kind `printed-rule`): the Summary's rule on ten elongations, with §53's values as the in-book contrast row. They differ on exactly the eight elongations in [264, 360) ∪ [0, 84). PK-03's note now points to it. Both sides assert it: `e7b-external.test.ts` and `oracle/tests/test_strength_e7b.py` (24 vectors). | RAMAN p. 106, p. 38 |
| G5 | Review log | The fix round 1 flag for the orchestrator was revised in place: it now gives the evidence on both sides and says how the weighing changed. | — |

### E7b fix round 3 (2026-12-07)

Adversarial review of fix round 2. TypeScript and the oracle were changed independently; every expected value below comes from a printed source or from pyswisseph alone.

| # | Section | Change | Evidence |
|---|---|---|---|
| H1 | B3.2 (D21 `source`) | Each `;` part of the D21 `source` now says what it supports. Raman's Summary p. 106 states the rule, with his §53 (p. 38) named as giving the Aṣṭamī rule. The BPHS part is marked an inference and spelt out ("Bṛhat Parāśara Horā Śāstra 27.18 with 28.3–4"), so the notice never shows a bare citation key. AIFAS-SB is cited for the value of Table XV p. 25, with its stated rule (pp. 18–19, Aṣṭamī to Aṣṭamī). `settings-epoch.test.ts` pins the string and checks that the notice's Technical details give exactly the three parts. | RAMAN pp. 38, 106; AIFAS-SB pp. 18–19, 25 |
| H2 | B3.4, C.14, F6, B12.5 | The polar-circle day lengths carry their coordinates (Tromsø 69.6492 N 18.9553 E; Murmansk 68.97 N 33.08 E) and the latitude sensitivity: at 33.08 E, 68.96 N gives 24 h 24.4 min and 68.98 N has no sunrise that night. New vector `E7b-HR-06` (Murmansk: clamp to the 24th horā, Friday's Chandra where the unclamped k = 24 gives Sani; the day length; the 68.96 N instants). Recipe: §D.5. | pyswisseph 2.10.03 `rise_trans`; RAMAN §69, table row 24 (pp. 49–52) |
| H3 | B3.0, B8, T6 | The strength-ext contract in `docs/ARCHITECTURE.md` (owned by INT) is sent as a Request: C(Sun) and C(Moon) as B8, no clamp, `ishta_kashta` null exactly when `shadbala` is, the strict twilight test with the `nsr` term skipped when it is null (B9.4). New tests: Raman's chart end to end under every `moonMode` (Su and Mo Ishta and Kashta within 0.05 of Ex. 62–63; the old C(Sun) misses by more than 0.5), and a Tromsø dump whose `ishta_kashta` is null exactly when `shadbala` is. AIFAS-SB's different Iṣṭa inputs are noted for implementers. | RAMAN Ex. 60–63 (pp. 102–103); AIFAS-SB Tables XIV–XV (pp. 24–25), XXXII (p. 42), XXXIII (pp. 44–45) |
| H4 | B11.1 | The `yuddha.method` paragraph is marked **advisory**: `settingsMeta/yuddha.ts` (E7a, then S8) is authoritative and ships other strings; the proposal is sent to its owner. New test `test/strength/settings-meta.test.ts` parses B11.1 and checks every other paragraph verbatim against `settingsMeta/strength.ts` (label, cite, help, options and notes, DISPUTED sources, UNVERIFIED notes), and that the advisory key lives only in the yuddha meta. | — |
| H5 | B11 | `test/core/settings.test.ts:90` still expects the old DEFAULT `byNature`, against B11 and F1. That file belongs to C1/INT: sent as a Request (a merge precondition), not edited here. | B11; F1 |
| H6 | B3.2 (D21 `rationale`) | The rationale says that the Bhāva bala of a house whose madhya lies in Cancer changes by the Moon's amount (Bhāvādhipati bala is the lord's Ṣaḍbala, B9.2). Tested on both sides with `E7b-PK-02`'s chart: only bhava 2 (Cancer) moves, by exactly the Moon's change, which equals 4x − 120 = 96.76 from AIFAS's printed inputs within 0.05. AIFAS-SB's Table XXXIV (p. 46) names the Moon as the lord of bhava II (madhya 3 S 19°03′, 8.28 rūpas), and its Table XXXVI (p. 50) gives bhava II the Moon's total, 496.63, as its adhipati bala (total 518.67). The book titles Table XXXVI "Bhava Digbala", although its columns are adhipati, dig and drishti bala and their total. (Corrected by fix round 4: this cell first cited Table XXXV on p. 48, which is the Bhava Digbala table and has no adhipati values.) A release-notes entry for the B8 C(Sun)/C(Moon) correction, which applies under every `moonMode`, is sent to INT. | B9.2; AIFAS-SB Table XXXII (p. 42), Table XXXIV (p. 46) and Table XXXVI (p. 50) |
| H7 | B6, B10, B11.1, C.2, sources (RAMAN) | `drik.jupiterMercuryFull` is DISPUTED. `false` (all ¼) is printed by Raman §120 with Ex. 54–55 and by AIFAS-SB p. 41 with Table XXXI; `true` is BPHS 27.19, and Raman §132 for bhāvas. The meta gains help and DISPUTED sources (B11.1). New vector `E7b-DK-01` (Raman Ex. 54–55: Ravi 15.86 and Budha 15.64 printed; 46.99 and 46.58 with Jupiter in full), asserted on both sides. The variant sweep (`oracle/variants/strength.json`) gains a `false` patch. The DEFAULT is unchanged. | RAMAN §119–120, §132, Ex. 54–55, 59 (pp. 86–88, 96–99); AIFAS-SB p. 41 |
| H8 | B12.2, §D | The B12.2 regeneration recipe is written out in §D.4 in place of a pointer to a session script; followed again, it gives exactly the 26 changed cells and the 4 changed Bhava-bala cells. §D.5 gives the polar day-length recipe. | `$SCRATCH/e7b-fix3/recipe_b12_2.py`, `recipe_polar.py` |
| H9 | Review log | E2 and T4 are marked as superseded by F1; T6 and F7 point to H3 and §D.4; the implementer notes are updated (Drik, splitting its weights, AIFAS Iṣṭa/Kaṣṭa). | — |

### E7b fix round 4 (2026-12-07)

Adversarial review of fix round 3. No rule, default or computed value changes. Every new number comes from a printed source or from pyswisseph alone.

| # | Section | Change | Evidence |
|---|---|---|---|
| J1 | B3.4, C.14, §D.5, B12.5, E7b.json | C.14 said ahoratra/24 and the clamped `equal` horās differ "by up to about 27 min near the polar circles". That was one place's figure (Murmansk) given as a bound, and it is not one. C.14 and B3.4 now give examples: 27.4 min at Murmansk (68.97 N, 33.08 E); 29.9 min at 68.97149 N on that meridian, just south of where that night's sunrise disappears; 46.9 min at Longyearbyen (78.22 N, 15.65 E). The excess grows toward the poles (119.8 min over 24 h at 88.80 N, 15.65 E). "Under 2 min at mid-latitudes" now has numbers: within about 45° of the equator (1.80 min at 45° N; 2.09 at 50° N). New vector `E7b-HR-07` (Longyearbyen: the clamp to Friday's 24th horā, Chandra, the day length, the 46.9-min move, and 78.21 N), asserted on both sides; the clamp loops of both suites include it. | pyswisseph 2.10.03 `rise_trans` (§D.5 recipe); `$SCRATCH/advrev-e7b-r4v/polar_scan.py`, `polar_scan2.py` (review); `$SCRATCH/e7b-fix4/*.py` (this round). The review's 31.33 min at 68.97149 N is 31.23 min with this recipe; the excess just before the edge is about 31.3 min (31.29 at 68.971492 N). |
| J2 | Review log (H6), B12.5, E7b.json | H6 cited AIFAS-SB "Table XXXV" (p. 48) for bhava II's adhipati bala. Table XXXV is the Bhava Digbala table (1 60, 2 40, 3 10, …) and has no adhipati values. Now cited: Table XXXIV (p. 46: bhava II, madhya 3 S 19°03′, lord Moon, 8.28 rūpas) and Table XXXVI (p. 50: bhava II adhipati 496.63, total 518.67), which the book also titles "Bhava Digbala". `E7b-PK-02` records those printed values; both suites check that the engine's (and the oracle's) bhava II is the house in Cancer with the Moon as lord and carries the Moon's own total as its adhipati bala, under both modes. Table XXXVI's row II adds to 518.97, not its printed 518.67 (a 0.30 print slip; rows I and III add up); recorded, not used as an expected value. | AIFAS-SB text layer pp. 42, 46, 48, 50 |
| J3 | B0.3, B11, C.7a; `src/shared/settings/strength.ts` | `drik.jupiterMercuryFull` was DISPUTED in B6, B10, B11.1 and the settings meta, but not in B11, C.7a or the DEFAULTS comment. The same was true of `common.mercuryRule` (DISPUTED sources in B11.1 and the meta; plan-final S8 names the Mercury rule among the DISPUTED chips), and B11 also lacked the mark for `drishti.specialModel`. B11 now marks all five DISPUTED keys, with their sections; C.7a adds Mercury's nature (B0.3) and the Drik weights (B6); B0.3 marks `mercuryRule` DISPUTED; the DEFAULTS carry `// DISPUTED` on `mercuryRule` and `drik`. New tests in `test/strength/settings-meta.test.ts` check that the defining sections, the meta, B11, the DEFAULTS comments and C.7a name the same five keys. `test/core/settings.test.ts` "DISPUTED items carry the stated default" (C1's file) lacks `drik.jupiterMercuryFull` (`true`) and `common.mercuryRule` (`majority`): sent as a Request. | B6; B0.3; B11.1; plan-final S8 |

### Strength + settings round (2026-12-07)

Closes the E7b items the engine verification left open. No rule, default or computed value changes.

| # | Section | Change | Evidence |
|---|---|---|---|
| K1 | B3.2 (D21 notes), B12.5, E7b.json | The note under the D21 `rationale` said the `moonMode` change reaches "0, 1 or 2 houses under Śrīpati". At high latitudes it reaches three or four: a Porphyry quadrant shorter than 45° puts three madhyas in one sign, and one shorter than 30° can put four there (never five; the note now gives the reason). The user-facing rationale ("any house whose middle lies in Cancer") was already right and is unchanged. New vector `E7b-BB-01` (Oslo 59.91 N, 10.75 E, JD 2460696.0403: bhavas 2–4; 66.3 N, 25.7 E, JD 2460695.9993: bhavas 1–4; both Moons waning), asserted on both sides: the madhya signs, the Moon's change 4x − 120 (18.9071 and 19.4970 virūpas, within 0.001), each Cancer house moving by exactly the Moon's change and no other house moving. | pyswisseph 2.10.03 `houses_ex` ('O', sidereal) and `calc_ut` only (`$SCRATCH/g-strength-settings/cancer_bhavas.py`); found by the round-5 review (`$SCRATCH/advrev-e7b-r5v`), whose TS and oracle dumps agree |
| K2 | Review log T4 | T4 said "E7b.json now has 26 vectors"; fix round 4 added HR-07 (27) and K1 adds BB-01 (28). The note now gives the history; B12.5 lists every vector. | E7b.json; `oracle/tests/test_strength_e7b.py` (vector count 28) |
| K3 | H3, H5, J3 (Requests) | Done in this round, which owns the files: `docs/ARCHITECTURE.md` "Extension: strength-ext" now states C(Sun) and C(Moon) as B8 with no clamp, `ishta_kashta` null exactly when `shadbala` is (B3.0), the B3.0 `defined` test for `bhava_bala`, and the strict twilight test with the `nsr` term skipped when it is null (B9.4). `test/core/settings.test.ts` "DISPUTED items carry the stated default" now expects `moonMode = alwaysBenefic` and adds `drik.jupiterMercuryFull = true` and `common.mercuryRule = majority`, with a guard that every key a settings unit marks `// DISPUTED` has its spec default pinned there. Still open, outside this round's files: `docs/VERIFICATION.md` item 2 still gives `byNature` as the default. | B3.0, B8, B9.4, B11 |
| K4 | B0.3 (Mercury sources) | E7c asked E7b and E10a to cite BPHS 3.11 for `anyMalefic`: *krūraḥ krūrayuto budhaḥ*, Mercury joined with a malefic is malefic. Added to the B0.3 source table. B11.1's DISPUTED source strings are unchanged, because they are checked verbatim against `settingsMeta/strength.ts`, which this round does not own; adding the verse there is sent as a request so that both change together. | jaimini-misc §11.3 (the printed Sanskrit of BPHS 3.11) |

### Strength + settings round 2 (2026-12-07)

Closes what the review of the round above left open. No rule, default or computed value changes.

| # | Section | Change | Evidence |
|---|---|---|---|
| L1 | C.7a | The Moon-nature setting E7c asked for (functional Q1, jaimini-misc §11.3.9 Q11) is recorded as not shipped in this pass, with the plan items that leave it out and the list of what would change together if the owner wants it. The decision itself stays with the owner. | plan-fixes D1, E10 item 1 (D13); plan-final D1′, E10a |
| L2 | B11.1 `strength.common.mercuryRule` (pending) | K4's BPHS 3.11 citation is still missing from B11.1 and from `settingsMeta/strength.ts`, which `test/strength/settings-meta.test.ts` compares word for word. The renderer change is requested with the exact text; B11.1 changes in the same change, to: option note of `anyMalefic` "BPHS 3.11; Santhanam's note to BPHS 27.10–11", and DISPUTED source 2 "Any malefic: BPHS 3.11, krūraḥ krūrayuto budhaḥ (Mercury joined with a malefic is malefic); Santhanam's note to BPHS 27.10–11; Bṛhat Jātaka ch. 2 (verse not located)". Until then B11.1 keeps the current strings, so the check stays green. | B0.3; jaimini-misc §11.3 |
| L3 | (settings guard) | `test/core/settings.test.ts`: a `// … DISPUTED` mark written as a comment-only line above its key (as `src/shared/settings/transits.ts` now does for `transits.gochara.nodes`) is attached to the first code line after its comment block; the "exactly one listed key" check is kept. `transits.gochara.nodes` is pinned at the transits DEFAULT, which the orchestrator has since set to `asSun` (Phaladīpikā 26.2, *tigmāṃśuvad bhoginau*; `asSaturn` stays a DISPUTED variant that raises `UNVERIFIED_RULE`). This note used to pin `asSaturn` and say that transits §9 and §12 item 1 still named `asSun`; the wording was corrected by the integration-leftovers round below. | docs/plan/SCOPE.md ruling 1 (overrides plan-final E13a); transits §5.2, §9 |

### Integration leftovers (2026-12-08)

Closes the strength items the Wave 1 integration review left open. No rule, default or computed value changes.

| # | Section | Change | Evidence |
|---|---|---|---|
| M1 | B11.1 `strength.common.mercuryRule` | L2's strings are applied: the `anyMalefic` option note is "BPHS 3.11; Santhanam's note to BPHS 27.10–11", and DISPUTED source 2 begins "Any malefic: BPHS 3.11, krūraḥ krūrayuto budhaḥ (Mercury joined with a malefic is malefic); …". `settingsMeta/strength.ts` (renderer-owned) takes the identical strings in the same change through a renderer request; until it does, `test/strength/settings-meta.test.ts` reports exactly these two strings. | BPHS 3.11 (Sharma tr.: "Budh, however, is a malefic, if he joins a malefic"); the Sanskrit as jaimini-misc §11.3 transcribes it; B0.3 |
| M2 | Review log L3 | Wording only: the transits note now gives the DEFAULT `asSun` of SCOPE.md ruling 1 instead of the superseded `asSaturn` and "still name `asSun` and ask the owner". | docs/plan/SCOPE.md ruling 1 |
| M3 | C.7a | The Moon-nature (Aṣṭamī) setting for natures that L1 left to the owner is recorded as deferred by SCOPE.md ruling 6; the list of what would change together is kept for when it is taken up. jaimini-misc §11.3.9 Q11 and §15 item 20 say the same. | docs/plan/SCOPE.md ruling 6 |
| M4 | (release notes) | The §B8 C(Sun)/C(Moon) correction and the D21 `moonMode` reach (every bhāva whose madhya lies in Cancer, up to four at high latitudes) are listed in `docs/RELEASE-NOTES.md`, which this round creates. | B8; B3.2 D21 notes; vector E7b-BB-01 |

### Integration leftovers, round 2 (2026-12-08)

No rule, default or computed value changes.

| # | Section | Change | Evidence |
|---|---|---|---|
| N1 | B11.1 `strength.common.mercuryRule` | M1 is undone. M1 changed B11.1 alone, the renderer change it relied on has not landed, and the gate's vitest stage failed on `test/strength/settings-meta.test.ts` (the `anyMalefic` note). B11.1 again gives the strings `settingsMeta/strength.ts` carries: the `anyMalefic` note "Santhanam's note to BPHS 27.10–11" and DISPUTED source 2 "Any malefic: Santhanam's note to BPHS 27.10–11; Bṛhat Jātaka ch. 2 (verse not located)". The check passes again (16 of 16). L2 stands as written: B11.1 and `settingsMeta/strength.ts` take L2's strings with BPHS 3.11 in one change, which the renderer request names together with these two B11.1 lines. BPHS 3.11 stays cited in B0.3, the section that defines the setting. | BPHS 3.11 (Sharma tr.: "Budh, however, is a malefic, if he joins a malefic"); B0.3; L2 |

### Not changed, noted for implementers
- Drik `jupiterMercuryFull = true` (DEFAULT) follows the verse literally. ~~PYJ and the Raman transcription use all ¼.~~ (Revised by fix round 3, H7: Raman §120 with Ex. 55 and AIFAS-SB p. 41 with Table XXXI print all ¼ for planets, and PYJ codes it; the setting is DISPUTED, B6.) JHora's choice is still UNVERIFIED.
- Splitting the Drik weights (fix round 3, H7). Raman takes all ¼ for a planet's Drik bala (§120) but Jupiter's and Mercury's aspects in full on a bhāva (§132), and counts Mercury as a full benefic there (note to Ex. 59). One key, `drik.jupiterMercuryFull`, sets both (B6, B9.2). Following Raman in both places needs a second key for Bhāva drishti (and a Mercury-nature rule for it). Not added: it is a new setting, outside this package's fixes.
- AIFAS-SB's Iṣṭa and Kaṣṭa (fix round 3, H3). Table XXXIII takes C from the Cheṣṭā column of Table XXXII: the Sun's 8.36 is his Ayana bala (Table XIV, 4.18 × 2), and the Moon's 108.40 is her doubled Pakṣa bala (Table XV), above 60. Kaṣṭa then uses |60 − C| (48.40 for the Moon). Raman §137 (Ex. 60–63) uses C(Sun) = fold(sayana Sun + 90°)/3 and C(Moon) = fold(Mo − Su)/3, which B8 follows; AIFAS's Sun and Moon values are not reachable under either method here. AIFAS also counts the Moon's Pakṣa value four times in her total (108.4 in Kāla bala, Table XV, and 108.40 as Cheṣṭā bala, Table XXXII), where B3.2 counts it twice. No change: noted so that an AIFAS-printed Iṣṭa, Kaṣṭa or Moon total is not used as an expected value for this spec.
- The BPHS-G (Sharma-style) e-text gives Jupiter's 3/7-sign rule as "+15", which is inconsistent with the 60 peak. Santhanam gives "+45", and that value was adopted in `bphsVerse`.
- The twilight 24-minute window and Raman's Saptavargaja points remain UNVERIFIED, as the spec already says. (Raman's required 5 rupas for the Sun was verified by E7b, §122.)
