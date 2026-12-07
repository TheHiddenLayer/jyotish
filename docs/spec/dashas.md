# Spec: Dasha Systems (Vimshottari, Yogini, Ashtottari, Chara; Kalachakra deferred)

Status: research spec (authoritative for implementation). Topic owner: `dashas`.
Every dasha here is a deterministic function of these inputs:

- the birth instant `jdBirthUt` (Julian Day, UT), from the astro-core spec §4;
- the sidereal Moon longitude `λ_MO` at birth, from astro-core §2 (geocentric, apparent, `SEFLG_SIDEREAL`, the ayanamsa set by `ayanamsa.mode`);
- for Chara dasha and the Ashtottari applicability flag only: the rasi (D1) sign of the Lagna and of SU MO MA ME JU VE SA RA KE, plus degrees in sign. The node type comes from `nodes.type` (astro-core §3);
- for the `trueSolarSidereal` year option only: the sidereal Sun longitude as a function of time;
- for `dasha.balanceMethod = "time"` only: Moon ingress and egress times (root finding on `λ_MO(t)`).

Out of scope: interpretation, conditional-dasha selection advice, and the rarer nakshatra dashas (Shodashottari, Dwadashottari, Panchottari, Shatabdika, Chaturashiti-sama, Dwisaptati-sama, Shashtihayani, Shat-trimshat-sama). BPHS 46.23-43 lists them, and the BPHS text read for §0.1 contains their definitions. They are not specified here.

---------------------------------------------------------------------------------------------------

## 0. Conventions, sources, notation

### 0.1 Source abbreviations

| Key | Source | How consulted |
|---|---|---|
| BPHS | *Brihat Parashara Hora Shastra*, English tr. attributed to G.C. Sharma (Sagar). Chapter/verse numbering matches Santhanam. | Full text read: archive.org item `ParasharaHoraSastra`, file `BrihatParasharaHoraSastraVedicAstrologyEbook_djvu.txt`. Ch. 46 "Dashas of Grahas", ch. 51 "Working out of Antar Dashas", ch. 61.1, 62.1, 63.1. |
| BPHS-S | Same text, tr. R. Santhanam, Vol. 2 (Ranjan Publications), with translator's notes and tables | OCR read: archive.org item `BPHSEnglish`, file `BPHS - 2 RSanthanam_djvu.txt`. Ch. 46 pp. 506-517 (Vimshottari, Ashtottari), pp. 553-556 (Chara), Yogini v. 195-199. |
| PD | Mantreswara, *Phaladeepika*, tr. V. Subrahmanya Sastri | OCR read: archive.org item `in.ernet.dli.2015.92117`, Adhyaya XIX slokas 1-4. |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach* (Sagar 2000; free PDF re-issued by the author 2010). PVR is the author of Jagannatha Hora (JHora). | Full text extracted: https://www.vedicastrologer.org/articles/vedic_astro_textbook.pdf. §2.2.3; ch. 16 (pp. 209-214), ch. 17 (pp. 226-230), ch. 18.2.2 (p. 235), Example 66 (pp. 235-247). |
| PVR-CD | P.V.R. Narasimha Rao, "Unlocking the Power of Parasara's Chara Dasa", v1, 2014-04-14 | Full text: https://www.vedicastrologer.org/articles/pp_chara_dasa.pdf |
| AIFAS | Shalini Dhasmana, *Jaimini* (AIFAS / Future Point course book). The acknowledgements say it was written under K.N. Rao's guidance ("grateful to Shri K.N. Rao for Teaching me Jaimini Astrology and also for Guiding me in the composition of this book"). | OCR read: archive.org item `AIFASBooks`, file `Jaimini System AIFAS_djvu.txt`. Ch. 5-8 "Computation of Char Dasha I-III" (book pp. 20-34), Examples 1 and 3. |
| KNR | K.N. Rao, *Predicting Through Jaimini's Chara Dasha* | **Not read.** Every "K.N. Rao" claim rests on AIFAS. Any claim that AIFAS equals K.N. Rao's own text is UNVERIFIED. |
| PYJH | PyJHora (Python port that claims to match JHora), source files `const.py`, `vimsottari.py`, `ashtottari.py`, `yogini.py`, `chara.py`, read from GitHub mirror `alyssNitin/PyJHora` (main branch, fetched 2026-12-06) | Secondary evidence for JHora behaviour only. Never authoritative. |
| JHora | Jagannatha Hora software defaults | **Not inspectable here.** A "JHora default" claim is UNVERIFIED unless PVR states it. |
| SCRIPT | Values computed by this spec's author | pyswisseph 2.10.03 (same SE 2.10 algorithms as npm `sweph` 2.10.4), SE files `resources/ephe`, `SIDM_LAHIRI`, `FLG_SWIEPH|FLG_SIDEREAL`, mean node. Scripts are in `/private/tmp/claude-502/s/678853720157/scratchpad/research/dasha/`: `vim.py`, `vim2.py`, `run5.py` (Vimshottari), `ay.py`, `tl.py` (Ashtottari, Yogini, timelines), `chara.py`, `chara_test.py` (Chara), `tables.py` (tables in this file). These are throwaway files. The independent N-version implementation must re-derive them from this spec. |

Labels:

- **[VERIFIED]**: the text was read in the named source.
- **[PUBLISHED]**: a test vector's expected values are printed in the named source.
- **[PUBLISHED-RECOMPUTED]**: printed in the source, then re-derived by SCRIPT. Any discrepancy is stated.
- **[COMPUTED]**: produced by SCRIPT from the rules in this spec.
- **[IMPL]**: an implementation convention where sources are silent.
- **UNVERIFIED**: not confirmed in a primary source. Never treat it as fact.

### 0.2 Numeric conventions (consistent with astro-core §1.4 and jaimini-misc §0.2)

- `norm(x)` lies in `[0, 360)`. Use the astro-core §1.4 definition, including the `r >= 360 → r − 360` guard.
- Sign index `s = floor(norm(λ)/30)`: 0 = Aries … 11 = Pisces. Sign number = `s+1`.
- **Nakshatra index and elapsed fraction (exact-first form, no epsilon) [IMPL, matches jaimini-misc §0.2 / §10.1]:**
  ```
  q    = norm(λ) * 27 / 360          // multiply FIRST; never λ / (360/27)
  nak  = floor(q)                    // 0 = Ashwini … 26 = Revati
  if nak > 26: nak = 26              // defensive; cannot occur after norm() in IEEE double, keep anyway
  frac = q − nak                     // elapsed fraction of the nakshatra, in [0, 1)
  ```
  A longitude exactly on a nakshatra start belongs to the **later** nakshatra, with `frac = 0`, so the full first dasha remains. No epsilon snapping is applied. The dasha lord therefore always agrees with the nakshatra shown in the chart (jaimini-misc §10.1).
- Counting signs "from A to B" (inclusive) gives `((B − A) mod 12) + 1` forward (zodiacal) and `((A − B) mod 12) + 1` backward. Both lie in 1..12.
- Planet ids: `SU MO MA ME JU VE SA RA KE`.
- **Odd-footed / even-footed signs** (Jaimini "pada" groups of three signs). Odd-footed (vishamapada) = Ar Ta Ge Li Sc Sg (indices 0,1,2,6,7,8). Even-footed (samapada) = Cn Le Vi Cp Aq Pi (3,4,5,9,10,11).
  [VERIFIED PVR §2.2.3: "Ar, Ta, Ge, Li, Sc and Sg are called odd-footed rasis or vishamapada rasis"]
  [VERIFIED BPHS-S 46.155-156: "every three signs from Aries etc. have four padas. For the odd (1,3) padas … For the even padas (2,4)"]
  [VERIFIED AIFAS ch. 8: "Vishampada (Direct order) group has Aries-Taurus-Gemini and Libra-Scorpio-Sagittarius"]
  Do not confuse these with odd/even **signs** (Ar Ge Le Li Sg Aq).
- **Time base.** All dasha arithmetic uses Julian Day numbers in **UT** as float64 days: `jdEnd = jdStart + years × yearDays`. Local civil time is applied only for display (§1.6). **[IMPL]** Classical texts count in civil days. UT days are mean solar days, which is the closest modern equivalent. TT would differ by the ΔT drift (about 66 s from 1900 to 2000; up to a few minutes over 120-year spans into the future), which is negligible against the dasha's sensitivity to Moon longitude (§1.3) but is avoided for clarity.
- All intervals are half-open `[start, end)`. At an exact boundary instant, the later period is running. **[IMPL]**

### 0.3 Settings introduced by this spec

| Key | Values (default first) | Section |
|---|---|---|
| `dasha.yearLength` | `"sidereal"` \| `"julian"` \| `"gregorian"` \| `"tropical"` \| `"savana"` \| `"trueSolarSidereal"` \| `"custom"` | §1.2 |
| `dasha.customYearDays` | number > 0 (default 365.256363004), used only with `"custom"` | §1.2 |
| `dasha.balanceMethod` | `"longitude"` \| `"time"` | §1.3 |
| `dasha.displayTimeZone` | `"birthPlace"` \| `"system"` \| `"utc"` | §1.6 |
| `dasha.maxAgeYears` | number (default 120) | §1.5 |
| `vimshottari.levels` | integer 1..6 (default 5; 6 = deha) | §2.4 |
| `vimshottari.seed` | `"moon"` \| `"lagna"` | §2.6 |
| `vimshottari.startStar` | `1` \| `4` \| `5` \| `8` | §2.6 |
| `yogini.levels` | 1..5 (default 3) | §3 |
| `yogini.subdivision` | `"proportional"` \| `"equal"` | §3 |
| `ashtottari.applicability` | `"rahuFromLagnaLord"` \| `"pakshaDayNight"` \| `"always"` | §4.4 |
| `ashtottari.nakshatraScheme` | `"arc27"` \| `"bphs28Abhijit"` | §4.2 |
| `ashtottari.antardashaStart` | `"dashaLord"` \| `"nextLord"` | §4.3 |
| `ashtottari.levels` | 1..5 (default 3) | §4 |
| `chara.variant` | `"knrao"` \| `"bphs"` | §5 |
| `chara.secondCycle` | `"twelveMinusFirst"` \| `"repeatSame"` | §5.5 |
| `chara.ketuInSeedReverses` | `false` \| `true` | §5.9 |
| `chara.levels` | 1..3 (default 2) | §5.6 |

### 0.4 Level names

[VERIFIED PVR §16.1] lists Mahadasa (MD), Antardasa (AD), Pratyantardasa (PD), Sookshma-antardasa (SD), Prana-antardasa (PAD) and Deha-antardasa (DAD).
[VERIFIED BPHS 51.1, 61.1, 62.1, 63.1] gives the rule for AD, PD, Sukshma and Prana. Deha is named only by PVR.

| Level | Key | Name | Synonyms |
|---|---|---|---|
| 1 | `md` | Mahadasha | Dasha |
| 2 | `ad` | Antardasha | Bhukti |
| 3 | `pd` | Pratyantardasha | Antara |
| 4 | `sd` | Sookshma (antar)dasha | Sukshma |
| 5 | `pr` | Prana (antar)dasha | |
| 6 | `de` | Deha (antar)dasha | |

### 0.5 Output data model (all systems)

```
DashaPeriod {
  system: "vimshottari" | "yogini" | "ashtottari" | "chara"
  level: 1..6
  key: PlanetId | YoginiName | SignIndex      // the ruler of this period
  path: key[]                                  // keys from level 1 down to this level
  startJdUt: number
  endJdUt: number                              // exactly equals the next sibling's startJdUt
  beforeBirth: boolean                         // endJdUt <= jdBirthUt
  cycle?: 1 | 2 | ...                          // chara second cycle, repeated nakshatra cycles
}
```

---------------------------------------------------------------------------------------------------

## 1. Common machinery

### 1.1 Proportional subdivision (Vimshottari, Yogini, Ashtottari)

[VERIFIED BPHS 51.1] "multiply the Dasha years of the former with the Dasha years of the latter and divide the product by the total Dasha years of all the Grahas". The same rule is applied to Pratyantar.
[VERIFIED BPHS 61.1, 62.1, 63.1] apply it again for Pratyantar, Sukshma and Prana, each "divided by 120".
[VERIFIED BPHS 51.2] "In every Dasha the first Antar Dasha belongs to the Lord of the Dasha. Then the further Antar Dashas belong to the other … Grahas in the same order, as followed for the Dashas. The same applies to Pratyantar Dasha."

```
subdivide(parent, order[], years{}, total, startIndexOf(parent.key)):
  // order: cyclic list of rulers; years: full-cycle years per ruler; total = Σ years
  k0 = startIndex                        // index of the first child in `order`
  cum = 0
  D = parent.endJdUt − parent.startJdUt  // parent duration in days (do NOT recompute from years)
  for i in 0 .. len(order)−1:
     r = order[(k0 + i) mod len(order)]
     s = parent.startJdUt + D * cum / total
     cum += years[r]
     e = (i == last) ? parent.endJdUt : parent.startJdUt + D * cum / total
     emit child(r, s, e)
```

- **[IMPL] Exactness rules.** Each child boundary is `parentStart + D × (integer cumulative sum) / total`. It is not a running sum of child durations, and the last child's end is set exactly to `parent.endJdUt`. The cumulative sums are integers ≤ 120, so the only rounding is one multiply and one divide per boundary. The boundaries are reproducible bit-for-bit across TS and Python float64. Tolerance for N-version comparison: |Δ| ≤ 1e-6 day (0.0864 s) on every boundary. In practice they agree exactly.
- A child duration equals `parentYears × years[r] / total` years. For Vimshottari, `total = 120` at every level.
  [VERIFIED BPHS 61.1] "dividing the product by the total span of the Vimshottari Dasha, namely 120 years".

### 1.2 Year length (`dasha.yearLength`)

BPHS ch. 46 gives dasha periods only as "years" and never defines the year. [VERIFIED: BPHS 46.12-16 and 51.1 contain no year definition. Both translations were searched for "Savan", "Saura" and "360". Santhanam's notes use Savanamana/Sauramana only for longevity (Vol. 1), not for dashas.]

| Value | Days per year | Definition | Source / who uses it |
|---|---|---|---|
| `sidereal` (**DEFAULT**) | 365.256363004 | Mean sidereal year (J2000.0) | [VERIFIED PD XIX.4] "Note the exact position of the Sun in the zodiac at the time of birth. When the Sun in his next round arrives at the same position, it is considered as one solar year, which is also the year taken for the Ududasa [nakshatra-dasa] system." PYJH `const.py`: `sidereal_year = 365.256364  # From JHora`; `vimsottari.py`, `ashtottari.py`, `yogini.py` and `chara.py` all use `const.sidereal_year` (secondary evidence that JHora defaults to the mean sidereal year; UNVERIFIED in JHora itself). The numeric value 365.256363004 d is the IERS/Astronomical Almanac J2000 figure as quoted in reference works (UNVERIFIED against the Almanac itself). PYJH's 365.256364 differs by 9.96e-7 d/yr, which is 1.2e-4 d ≈ 10.3 s over 120 years (enough to change a date string near midnight, so an N-version test must use the identical constant). |
| `trueSolarSidereal` | variable | Literal PD XIX.4: a dasha year ends when the true sidereal Sun returns to its natal longitude | [VERIFIED PD XIX.4] "By sub-dividing the same, days are also calculated." The subdivision rule inside a year is UNVERIFIED. This spec subdivides by Sun-longitude advance (see the algorithm below). |
| `julian` | 365.25 | Julian year | Wikipedia "Dasha (astrology)" attributes 365.25 to PD 19.4. That attribution is **contradicted** by PD XIX.4 as read (a sidereal solar return, not 365.25). A web page (dekhopanchang.com) claims Parashara's Light and K.N. Rao/Sanjay Rath book tables use 365.25 (UNVERIFIED). |
| `gregorian` | 365.2425 | Gregorian mean year | [VERIFIED PVR §16.2 Controversy] names "the normal solar year, i.e. 365.2425 days". A JHora options list on a Scribd copy mentions 365.2425 (UNVERIFIED). |
| `tropical` | 365.24219 | Mean tropical year | [VERIFIED PVR-CD] "True tropical solar years are recommended in dasa calculations" (PVR, 2014, for his Chara dasa). PYJH: `tropical_year = 365.242190 # JHora value`. |
| `savana` | 360 | Savana year: 12 months × 30 days | [VERIFIED PVR §16.2] "this author prefers savana years based on the teachings of his father. Savana years will be used with nakshatra dasas in all the calculations given in this book. This is not meant to be a recommendation." [VERIFIED AIFAS ch. 8] "Normally 1 yr. is taken as 360 days for Dashas" (for antar/pratyantar arithmetic). |
| `custom` | `dasha.customYearDays` | user-defined | |

**Why sidereal is the default.** PD XIX.4 is the only classical statement found, and it defines the nakshatra-dasha year as the Sun's return to its natal sidereal position. The mean value of that return is the sidereal year. The available evidence (PYJH) says JHora uses the same constant. The mean year is chosen over the literal true return so that every implementation is a pure linear function of `jdBirthUt` and `λ_MO`. The literal true return is available as `trueSolarSidereal`. Its offset from the mean comes mainly from the Sun's equation of centre at the boundary minus that at birth (amplitude about 1.92° each, so up to about 3.8°). It is up to about ±3.9 days at sub-year boundaries [COMPUTED by reviewer: max 3.86 d over 20 random births × 30 years at 1/16-year steps]. Whole-year anniversaries differ from the mean by only minutes.

Over 120 years the alternatives move boundaries relative to `sidereal`: `gregorian` −1.67 d, `julian` −0.76 d, `tropical` −1.70 d, `savana` −630.8 d (about 1.73 years). The savana shift accumulates as `(yearDays − 365.256363) × elapsed years`.

**`trueSolarSidereal` algorithm [IMPL]:**
```
A(t) = unwrapped sidereal Sun longitude advance since birth
     = Σ signedDiff steps of λ_SU(t), a continuous function with A(jdBirthUt) = 0   (Sun never retrogrades)
instant(Y years relative to birth, Y may be negative) = the t with A(t) = 360 * Y
  solve by Newton: t ← t − (A(t) − 360Y) / λ̇_SU(t), start t0 = jdBirthUt + Y*365.256363004, stop |Δt| < 1e-7 d
```
In this mode every period boundary is an instant `instant(Y_b)`, where `Y_b` is that boundary's offset in years from birth under the linear model. Compute `Y_b` as in §1.1 in "years" units, then map each boundary through `instant()`. This mode is excluded from the N-version zero-mismatch gate. It is cross-checked only against an independent root finder, with tolerance 1e-5 d.

### 1.3 Balance at birth for nakshatra dashas (`dasha.balanceMethod`)

| Value | Rule | Source |
|---|---|---|
| `longitude` (**DEFAULT**) | `elapsed = frac` from §0.2, the fraction of the nakshatra's 13°20' already traversed by the Moon | [VERIFIED PVR §16.2 steps (2)-(3), (6)] "Find the advancement of Moon in the constellation … Find the part of the constellation that is yet to be traversed by Moon, as a fraction of the length of the constellation … Multiply the length of the first dasa by the fraction". BPHS-S translator's note to 46.16 says "Modern researchers … calculate the balance of Dasa at birth based on the longitude of the Moon". PYJH uses this method. |
| `time` | `elapsed = bhayat / bhabhog` = (birth − Moon's ingress into the nakshatra) / (egress − ingress), in time | [VERIFIED BPHS 46.16] "Multiply the Dasha period of the Grah concerned by the period of the stay of Candr in Janm Nakshatr, that has expired and divide that amount by the total period of the stay of Candr in that Nakshatr." |

`time` algorithm [IMPL]:
```
ingress = root of norm(λ_MO(t)) = nak*40/3        searched backward from jdBirthUt
egress  = root of norm(λ_MO(t)) = ((nak+1) mod 27)*40/3   searched forward
Newton on signedDiff(λ_MO(t), target) / λ̇_MO(t), stop |Δt| < 1e-10 d.
Start guesses: ingress jdBirthUt − 0.5 d, egress jdBirthUt + 0.5 d.
The Moon never retrogrades, so each root is unique within ±1.5 d.
elapsed = (jdBirthUt − ingress) / (egress − ingress)
```
The two methods differ because the Moon's speed varies within a nakshatra. The difference was measured at **−7.41 d** (PVR Ex. 50 chart) and **−8.93 d** (Amitabh chart) on the first-MD end date (§6.1, V-16) [COMPUTED].

[VERIFIED PD XIX.3] gives a third, historical, method: "Ghatikas still to be traversed … multiply by the years … divide the product by 60". This assumes every nakshatra lasts 60 ghatikas. It is a hand-calculation approximation and is **not implemented**.

**Sensitivity [COMPUTED].** 1″ of Moon longitude moves every boundary by `firstLordYears × yearDays / 48000` days (13°20' = 48000″), which is 0.1522 d (3.65 h) for Venus (20 y) and 0.0457 d (1.10 h) for Sun (6 y). N-version comparisons must therefore feed both implementations the identical `λ_MO` (float64 bits). The JPL cross-check of `λ_MO` (< 2″, GOALS) bounds date errors against ground truth to below 7.3 h.

### 1.4 First period, periods before birth

[VERIFIED PVR §16.3] "In the case of the first dasa, we don't divide the remainder at birth … Instead, we divide the complete duration of the first dasa … into 9 antardasas. So a few antardasas may be over before birth and only a few antardasas may be left at birth."

```
mdNominalStart = jdBirthUt − elapsed × years[firstLord] × yearDays
```
The first MD is generated at full length from `mdNominalStart`. Sub-periods that end on or before `jdBirthUt` are flagged `beforeBirth` and are greyed out in the UI, not dropped.

### 1.5 How many periods to generate

The timeline is generated until `endJdUt ≥ jdBirthUt + dasha.maxAgeYears × yearDays` (default 120). Cycles repeat as needed. **[IMPL]** BPHS 46.14 ties the 120-year total to the Kali-yuga lifespan, so 120 is the natural default.

**Evaluating the stop test (Review log, cross-check clarification C1).** The test is evaluated on the period's end offset in years from birth, not on the float JD sum: stop after the first MD with `endYears ≥ dasha.maxAgeYears`, where `endYears = startYears + Σ years` is a running sum in years. `startYears = −(elapsed × years[first])` for the nakshatra dashas (§1.4, §2.2) and `0` for Chara (§5.2). For Chara (integer years from birth) and for nakshatra dashas with `elapsed == 0` this sum is exact. A period whose exact end is age `maxAgeYears` therefore stops the list. No further period is emitted that would start at exactly age `maxAgeYears`, i.e. outside the half-open window `[birth, birth + maxAgeYears)`. The float JD running sum `start + years × yd` misses `jdBirthUt + maxAgeYears × yd` by a few ulp in either direction (for Chara it lands below in about 99.5% of charts), so a JD comparison would add a spurious period depending on the chart. JD boundaries are still computed as the running float sum. Only the stop decision uses years. The same rule applies to the Chara cycle-2 gate in §5.5: cycle 2 is generated iff `Σ years₁ < maxAgeYears`.

| System | Periods generated with defaults |
|---|---|
| Vimshottari | 10 MDs: the 9 lords from `mdNominalStart`, then the first lord again, because its pre-birth `elapsed` part is needed to reach age 120 (exactly 9 MDs when `elapsed == 0`, since the 9th then ends exactly at the limit) |
| Yogini | 36-year cycles repeated |
| Ashtottari | 108-year cycle plus repeats |
| Chara | cycle 1, then cycle 2 per §5.5 |

### 1.6 Display time zone

Boundaries are stored as JD UT. For display they are converted with the astro-core §4 pipeline (UT → civil time via IANA tz history) to the zone selected by `dasha.displayTimeZone`. The default `"birthPlace"` uses the birth place's IANA zone at each boundary instant, so DST is applied per instant. Future instants beyond the tzdb's last rule use the zone's current rules. [IMPL]

### 1.7 Duration display (Y-M-D)

[IMPL] Show the balance at birth as both decimal years and `Y y M m D d`:
```
Y = floor(B); r = (B − Y) × 12; M = floor(r); D = (r − M) × (yearDays / 12)     // days, fractional
```
With `savana` this reduces to the classical 12 × 30-day convention. Check: PVR Ex. 50, B = 2.24875, gives `2 y 2 m 29.55 d`, which PVR prints as "2 years 2 months 29 days 33 ghatis" (0.55 d = 33 ghatis). Optionally, when `yearLength = savana`, also show days split into ghatis (1/60 day) and palas (1/60 ghati). Period start and end are always shown as calendar dates. Date strings are truncated (floor), never rounded.

---------------------------------------------------------------------------------------------------

## 2. Vimshottari dasha

### 2.1 Lords, order, years

[VERIFIED BPHS 46.12-14] "Beginning from Kritika, the Lords of Dashas are Surya, Candr, Mangal, Rahu, Guru, Sani, Budh, Ketu and Sukr in that order. Thus, if the Nakshatras from Kritika to the Janm Nakshatr are divided by nine, the remainder will signify the Lord of the commencing Dasha."
[VERIFIED BPHS 46.15] "The periods of Dashas of Surya, Candr, Mangal, Rahu, Guru, Sani, Budh, Ketu and Sukr are 6, 10, 7, 18, 16, 19, 17, 7 and 20 in that order."
The same lords and years appear in [VERIFIED PD XIX.2] "Count the stars from Krittika in groups of nine … the Sun, the Moon, Mars, Rahu, Jupiter, Saturn, Mercury, Ketu and Venus, and their respective years are 6, 10, 7, 18, 16, 19, 17, 7 and 20", and in [VERIFIED PVR Table 38]. Total 120 [VERIFIED BPHS 46.14].

Implementation order list (equivalent rotation that starts at Ashwini):
```
VIM_ORDER = [KE, VE, SU, MO, MA, RA, JU, SA, ME]
VIM_YEARS = {KE:7, VE:20, SU:6, MO:10, MA:7, RA:18, JU:16, SA:19, ME:17}   // Σ = 120
lordOfNak(nak) = VIM_ORDER[nak mod 9]          // nak 0-based, Ashwini = 0
```
Equivalence with BPHS's remainder rule: n = Krittika-based inclusive count = `((nak − 2) mod 27) + 1`. Remainder `r = n mod 9`; r = 1..8 picks positions 1..8 of [SU, MO, MA, RA, JU, SA, ME, KE], and r = 0 picks position 9 (VE). The table below shows both forms and they agree for all 27 nakshatras.

| # | idx0 | Nakshatra | Start (sid. lon) | End (excl.) | Start in sign | Lord | Years | Krittika count n | n mod 9 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0 | Ashwini | 0°00'00" | 13°20'00" | Ar 0°00' | Ketu | 7 | 26 | 8 |
| 2 | 1 | Bharani | 13°20'00" | 26°40'00" | Ar 13°20' | Venus | 20 | 27 | 0 |
| 3 | 2 | Krittika | 26°40'00" | 40°00'00" | Ar 26°40' | Sun | 6 | 1 | 1 |
| 4 | 3 | Rohini | 40°00'00" | 53°20'00" | Ta 10°00' | Moon | 10 | 2 | 2 |
| 5 | 4 | Mrigashira | 53°20'00" | 66°40'00" | Ta 23°20' | Mars | 7 | 3 | 3 |
| 6 | 5 | Ardra | 66°40'00" | 80°00'00" | Ge 6°40' | Rahu | 18 | 4 | 4 |
| 7 | 6 | Punarvasu | 80°00'00" | 93°20'00" | Ge 20°00' | Jupiter | 16 | 5 | 5 |
| 8 | 7 | Pushya | 93°20'00" | 106°40'00" | Cn 3°20' | Saturn | 19 | 6 | 6 |
| 9 | 8 | Ashlesha | 106°40'00" | 120°00'00" | Cn 16°40' | Mercury | 17 | 7 | 7 |
| 10 | 9 | Magha | 120°00'00" | 133°20'00" | Le 0°00' | Ketu | 7 | 8 | 8 |
| 11 | 10 | Purva Phalguni | 133°20'00" | 146°40'00" | Le 13°20' | Venus | 20 | 9 | 0 |
| 12 | 11 | Uttara Phalguni | 146°40'00" | 160°00'00" | Le 26°40' | Sun | 6 | 10 | 1 |
| 13 | 12 | Hasta | 160°00'00" | 173°20'00" | Vi 10°00' | Moon | 10 | 11 | 2 |
| 14 | 13 | Chitra | 173°20'00" | 186°40'00" | Vi 23°20' | Mars | 7 | 12 | 3 |
| 15 | 14 | Swati | 186°40'00" | 200°00'00" | Li 6°40' | Rahu | 18 | 13 | 4 |
| 16 | 15 | Vishakha | 200°00'00" | 213°20'00" | Li 20°00' | Jupiter | 16 | 14 | 5 |
| 17 | 16 | Anuradha | 213°20'00" | 226°40'00" | Sc 3°20' | Saturn | 19 | 15 | 6 |
| 18 | 17 | Jyeshtha | 226°40'00" | 240°00'00" | Sc 16°40' | Mercury | 17 | 16 | 7 |
| 19 | 18 | Mula | 240°00'00" | 253°20'00" | Sg 0°00' | Ketu | 7 | 17 | 8 |
| 20 | 19 | Purva Ashadha | 253°20'00" | 266°40'00" | Sg 13°20' | Venus | 20 | 18 | 0 |
| 21 | 20 | Uttara Ashadha | 266°40'00" | 280°00'00" | Sg 26°40' | Sun | 6 | 19 | 1 |
| 22 | 21 | Shravana | 280°00'00" | 293°20'00" | Cp 10°00' | Moon | 10 | 20 | 2 |
| 23 | 22 | Dhanishtha | 293°20'00" | 306°40'00" | Cp 23°20' | Mars | 7 | 21 | 3 |
| 24 | 23 | Shatabhisha | 306°40'00" | 320°00'00" | Aq 6°40' | Rahu | 18 | 22 | 4 |
| 25 | 24 | Purva Bhadrapada | 320°00'00" | 333°20'00" | Aq 20°00' | Jupiter | 16 | 23 | 5 |
| 26 | 25 | Uttara Bhadrapada | 333°20'00" | 346°40'00" | Pi 3°20' | Saturn | 19 | 24 | 6 |
| 27 | 26 | Revati | 346°40'00" | 360°00'00" | Pi 16°40' | Mercury | 17 | 25 | 7 |

The BPHS-S table on p. 508 gives the same grouping ("Krittika, Uttarphalguni, and Uttarashada — Sun — 6 …"). [VERIFIED]

### 2.2 Algorithm

```
vimshottari(jdBirthUt, λ_MO, settings):
  λ  = seedLongitude(settings)                  // §2.6; default λ_MO
  (nak, frac) = nakshatra(λ)                    // §0.2
  elapsed = (balanceMethod == "time") ? timeElapsed(jdBirthUt, nak) : frac      // §1.3
  starNak = (nak + startStar − 1) mod 27        // §2.6; default startStar = 1 → starNak = nak
  L0 = VIM_ORDER[starNak mod 9]
  yd = yearDays(settings)                        // §1.2
  t  = jdBirthUt − elapsed × VIM_YEARS[L0] × yd
  k0 = index of L0 in VIM_ORDER
  for i in 0..: L = VIM_ORDER[(k0+i) mod 9]
       md = period(L, t, t + VIM_YEARS[L] × yd); t = md.end
       stop after the period whose end ≥ jdBirthUt + maxAgeYears × yd          // §1.5
  for each md, recursively subdivide(md, VIM_ORDER, VIM_YEARS, 120, start = index(md.key))
       down to vimshottari.levels                // §1.1: each child sequence starts with the parent's own lord
  balanceYears = (1 − elapsed) × VIM_YEARS[L0]
```
[VERIFIED BPHS 46.16] Balance = full period − expired period.

### 2.3 Antardasha and deeper levels

Sources: [VERIFIED BPHS 51.1-2, 61.1, 62.1, 63.1], and [VERIFIED PVR §16.3]: "First antardasa will belong to the same planet and antardasas go in the same sequence as dasas. The complete length of the mahadasa is distributed among antardasas in the ratio of mahadasa years of planets … We use the same procedure to divide each antardasa into 9 pratyantardasas, each pratyantardasa into 9 sookshma dasas and so on."

Closed form [COMPUTED identity]. The duration in years of the level-n period on path (L1, …, Ln) is
`VIM_YEARS[L1] × Π_{j=2..n} (VIM_YEARS[Lj] / 120)`.
- Shortest prana: SU-SU-SU-SU-SU = 6⁵/120⁴ y = 3.75e-5 y (exact), which is 0.0136971 d = 19.72 min with the sidereal year. (Sun, 6 years, is the shortest Vimshottari lord, not Ketu or Mars at 7. KE⁵ = 7⁵/120⁴ = 8.10522e-5 y = 42.63 min is only the shortest 7-year path.)
- Longest prana: VE⁵ = 20⁵/120⁴ = 0.0154321 y = 5.6367 d.

### 2.4 Levels

`vimshottari.levels` default 5 (MD..Prana), as required by GOALS. Level 6 (Deha) is optional; it uses the same rule and source PVR §16.1. The UI computes deep levels lazily, only for the expanded node and the "running now" path. A full 5-level tree has 9⁵ = 59049 nodes per 120 years. That is cheap, but lazy generation keeps IPC payloads small. [IMPL]

### 2.5 Running-period lookup

`running(jd)` descends from level 1, picking at each level the child with `start ≤ jd < end` (§0.2 half-open).

### 2.6 Variations (settings)

- `vimshottari.startStar` ∈ {1, 4, 5, 8}. [VERIFIED PVR §16.4.1] "we need not always take the lord of Moon's constellation as the planet ruling the first dasa. We can take the lord of the 4th, 5th or 8th constellation from Moon's constellation … These 3 stars are called kshema, utpanna and adhana stars." The balance fraction is still the Moon's own remaining fraction (PVR Ex. 51: "the part of Saturn dasa left at birth is 19 x 0.32125"). Default 1.
- `vimshottari.seed` ∈ {`moon`, `lagna`}. [VERIFIED PVR §16.4.2] "Some authorities have also recommended Vimsottari dasa from the longitude of lagna instead of Moon." With `lagna`, use the sidereal Ascendant longitude in place of `λ_MO` for both nakshatra and fraction. `balanceMethod = "time"` is not defined for `lagna` and is ignored, falling back to longitude. Default `moon`.
- Other PYJH options (tribhagi, seed-star shifts, Mandi/Gulika seeds) are not specified. They are out of scope.

---------------------------------------------------------------------------------------------------

## 3. Yogini dasha

[VERIFIED BPHS 46.195-199 (BPHS-S wording)]: "There are 8 Yoginis namely, 1. Mangala, 2. Pingala, 3. Dhanya, 4. Bhramari, 5. Bhadrika, 6. Ulka, 7. Siddha and 8. Sankata. The Moon, the Sun, Jupiter, Mars, Mercury, Saturn, Venus and Rahu, are born from Mangala, Pingala, Dhanya, Bhramari, Bhadrika, Ulka, Siddha and Sankata, in that order. Add 3 to the Janma nakshatra and divide it by 8. The remainder 1 etc. will indicate the Yogini Dasa of Mangala etc. The Dasas … are of 1, 2, 3, 4, 5, 6, 7 and 8 years respectively. The balance of Dasa at birth should be worked out from the Bhayat and Bhabhog etc., as already explained earlier."
Worked example in the same source: "The Janma Nakshatra is Mrigasira. Its number is 5. By adding 3 … we get 8. By dividing 8 by 8 we will get zero as remainder which means that the birth took place in the Dasa of 8th Yogini, namely Sankata."

```
YOGINI = [ (Mangala, MO, 1), (Pingala, SU, 2), (Dhanya, JU, 3), (Bhramari, MA, 4),
           (Bhadrika, ME, 5), (Ulka, SA, 6), (Siddha, VE, 7), (Sankata, RA, 8) ]   // Σ = 36
n = nak + 1                       // Ashwini = 1
r = (n + 3) mod 8;  if r == 0: r = 8
first = YOGINI[r − 1]
elapsed = frac (or time-based per §1.3);  start = jdBirthUt − elapsed × years(first) × yd
MDs cycle through YOGINI in order (Mangala follows Sankata), repeated until §1.5 is met
AD/PD: subdivide(parent, YOGINI order, years, total = 36, start = parent's own yogini)      // yogini.subdivision = "proportional"
       or, with yogini.subdivision = "equal": 8 children of parent duration / 8 each, same order and start,
       boundaries parentStart + D*i/8, last = parent end
```
- The AD rule is **[IMPL by extension]**. BPHS 46.195-199 gives only mahadashas. BPHS 51.1-2 states the proportional rule for "Vimshottari etc." and is applied here with the total = 36. PYJH `yogini.py` starts antardashas from the dasha yogini (`antardhasa_option=1`). **Correction (review):** PYJH `yogini.py` (fetched 2026-12-06) splits **equally at the AD level as well** ("L2: your legacy logic (equal split among bhukthis)"), not only at deeper levels. JHora's behaviour is UNVERIFIED. The default stays `proportional` because BPHS 51.1 is the only textual rule. `yogini.subdivision = "equal"` reproduces PYJH.
- Default `yogini.levels = 3`, `yogini.subdivision = "proportional"`.

Complete nakshatra → first yogini table (derived from the rule above; matches the BPHS-S Mrigashira example):

| # | Nakshatra | (n+3) mod 8 | Yogini | Planet | Years |
|---|---|---|---|---|---|
| 1 | Ashwini | 4 | Bhramari | Mars | 4 |
| 2 | Bharani | 5 | Bhadrika | Mercury | 5 |
| 3 | Krittika | 6 | Ulka | Saturn | 6 |
| 4 | Rohini | 7 | Siddha | Venus | 7 |
| 5 | Mrigashira | 0 | Sankata | Rahu | 8 |
| 6 | Ardra | 1 | Mangala | Moon | 1 |
| 7 | Punarvasu | 2 | Pingala | Sun | 2 |
| 8 | Pushya | 3 | Dhanya | Jupiter | 3 |
| 9 | Ashlesha | 4 | Bhramari | Mars | 4 |
| 10 | Magha | 5 | Bhadrika | Mercury | 5 |
| 11 | Purva Phalguni | 6 | Ulka | Saturn | 6 |
| 12 | Uttara Phalguni | 7 | Siddha | Venus | 7 |
| 13 | Hasta | 0 | Sankata | Rahu | 8 |
| 14 | Chitra | 1 | Mangala | Moon | 1 |
| 15 | Swati | 2 | Pingala | Sun | 2 |
| 16 | Vishakha | 3 | Dhanya | Jupiter | 3 |
| 17 | Anuradha | 4 | Bhramari | Mars | 4 |
| 18 | Jyeshtha | 5 | Bhadrika | Mercury | 5 |
| 19 | Mula | 6 | Ulka | Saturn | 6 |
| 20 | Purva Ashadha | 7 | Siddha | Venus | 7 |
| 21 | Uttara Ashadha | 0 | Sankata | Rahu | 8 |
| 22 | Shravana | 1 | Mangala | Moon | 1 |
| 23 | Dhanishtha | 2 | Pingala | Sun | 2 |
| 24 | Shatabhisha | 3 | Dhanya | Jupiter | 3 |
| 25 | Purva Bhadrapada | 4 | Bhramari | Mars | 4 |
| 26 | Uttara Bhadrapada | 5 | Bhadrika | Mercury | 5 |
| 27 | Revati | 6 | Ulka | Saturn | 6 |

Note (corrected in review): PYJH `yogini.py` uses `seed_star=7` (Punarvasu, 1-based) with `seed_lord = 0`, which is the **Sun (Pingala)** in PYJH's planet numbering (0 = Sun, 1 = Moon). It therefore maps Punarvasu → Pingala and, by its own commented table `1: [6, 14, 22]`, Ardra/Chitra/Shravana → Mangala (Moon). That **agrees** with the BPHS rule and this table. There is no PYJH discrepancy.

---------------------------------------------------------------------------------------------------

## 4. Ashtottari dasha (108 years)

### 4.1 Lords, order, years

[VERIFIED BPHS 46.17-20] "From 4 Nakshatras from Ardra commences the Dasha of Surya, from 3 after that begins the Dasha of Candr, 4 after that … Mangal, 3 after that … Budh, 4 therefrom … Sani, 3 thereafter … Guru, Rahu … 4 Nakshatras after that and then Sukr … 3 Nakshatras … The duration of Ashtottari Dasha for Surya, Candr, Mangal, Budh, Sani, Guru, Rahu and Sukr are 6, 15, 8, 17, 10, 19, 12 and 21 in that order. … Ketu having been denied this privilege."

```
ASH_ORDER = [SU, MO, MA, ME, SA, JU, RA, VE]
ASH_YEARS = {SU:6, MO:15, MA:8, ME:17, SA:10, JU:19, RA:12, VE:21}   // Σ = 108
```

### 4.2 Nakshatra groups and balance (`ashtottari.nakshatraScheme`)

BPHS counts **28** nakshatras, including Abhijit (4+3+4+3+4+3+4+3 = 28). The Saturn group is P.Ashadha, U.Ashadha, Abhijit, Shravana.
[VERIFIED BPHS 46.21-22] "In the case of malefic Grahas the Dasha span of one Nakshatr is ¼ of the Dasha of the Grah. It is 1/3rd in the case of benefics." The four 4-nakshatra lords (SU, MA, SA, RA) are the malefics and the 3-nakshatra lords (MO, ME, JU, VE) are the benefics.
On Abhijit, [VERIFIED BPHS 46.21-22 as printed in the Sharma text] and [BPHS-S "Special Note", flagged by Santhanam as a note, so possibly not verse text]: "If Uttarashadha happens to be the Janm Nakshatr, the duration of its first three Padas is taken, as Bhabhog … for Abhijit Nakshatr … the 4th Pad of Uttarashadha plus the 15th part of the beginning of Shravan. For Shravan the Bhabhog would be the total … minus the 1/15th part."

**`arc27` (DEFAULT).** Each lord rules a contiguous arc of 3 or 4 of the 27 equal nakshatras (Saturn: P.Ashadha, U.Ashadha, Shravana = 40°). The balance is the untraversed fraction of the **whole arc**.
[VERIFIED PVR §17.2.1, Table 39] "Each planet covers an arc of either 53°20' (4 nakshatras) or 40°0' (3 nakshatras) … The fraction of the arc that is yet to be traversed by natal Moon is calculated and the same fraction of the dasa length of the first dasa lord is left at birth." PYJH `ashtottari.py` uses the same rule.
Implementation via nakshatra index, so it is consistent with §0.2 and free of float boundary drift:
```
(nak, frac) = nakshatra(λ_MO)
(L, k, c) = ASH_GROUP[nak]          // lord, 0-based position within the lord's group, group size (table below)
elapsed = (k + frac) / c          // with balanceMethod = "time": frac := bhayat/bhabhog of the janma nakshatra (§1.3), per BPHS 46.21-22
start = jdBirthUt − elapsed × ASH_YEARS[L] × yd
```
**`bphs28Abhijit`.** This scheme differs from `arc27` **only for Moon in 253°20' ≤ λ < 293°20'** (Saturn group). It splits that arc into BPHS's 4 equal-time parts of 2.5 years each:

| Part | Arc | Length |
|---|---|---|
| P.Ashadha | [253°20', 266°40') | 13°20' |
| U.Ashadha padas 1-3 | [266°40', 276°40') | 10°00' |
| Abhijit (UAs pada 4 + first 1/15 of Shravana) | [276°40', 280°53'20") | 4°13'20" |
| Shravana remainder | [280°53'20", 293°20') | 12°26'40" |

```
if L == SA and scheme == bphs28Abhijit:
   b = [253+1/3, 266+2/3, 276+2/3, 280+8/9, 293+1/3]; find j with b[j] ≤ λ < b[j+1]
   elapsed = (j + (λ − b[j]) / (b[j+1] − b[j])) / 4
```
With `balanceMethod = "time"`, use each part's ingress/egress times in the same way.

Why `arc27` is the default: it is the published method of the JHora author (PVR) and his worked examples, and the PYJH evidence indicates JHora uses it. The Abhijit clause appears in the Sharma verse translation, but Santhanam presents it as a "Special Note". The BPHS reading is exposed as the alternative.

Complete group table (27-nakshatra scheme):

| # | Nakshatra | Lord | Years | k (0-based in group) | c (group size) | Group arc start | Group arc end |
|---|---|---|---|---|---|---|---|
| 1 | Ashwini | Rahu | 12 | 2 | 4 | 333°20'00" | 26°40'00" |
| 2 | Bharani | Rahu | 12 | 3 | 4 | 333°20'00" | 26°40'00" |
| 3 | Krittika | Venus | 21 | 0 | 3 | 26°40'00" | 66°40'00" |
| 4 | Rohini | Venus | 21 | 1 | 3 | 26°40'00" | 66°40'00" |
| 5 | Mrigashira | Venus | 21 | 2 | 3 | 26°40'00" | 66°40'00" |
| 6 | Ardra | Sun | 6 | 0 | 4 | 66°40'00" | 120°00'00" |
| 7 | Punarvasu | Sun | 6 | 1 | 4 | 66°40'00" | 120°00'00" |
| 8 | Pushya | Sun | 6 | 2 | 4 | 66°40'00" | 120°00'00" |
| 9 | Ashlesha | Sun | 6 | 3 | 4 | 66°40'00" | 120°00'00" |
| 10 | Magha | Moon | 15 | 0 | 3 | 120°00'00" | 160°00'00" |
| 11 | Purva Phalguni | Moon | 15 | 1 | 3 | 120°00'00" | 160°00'00" |
| 12 | Uttara Phalguni | Moon | 15 | 2 | 3 | 120°00'00" | 160°00'00" |
| 13 | Hasta | Mars | 8 | 0 | 4 | 160°00'00" | 213°20'00" |
| 14 | Chitra | Mars | 8 | 1 | 4 | 160°00'00" | 213°20'00" |
| 15 | Swati | Mars | 8 | 2 | 4 | 160°00'00" | 213°20'00" |
| 16 | Vishakha | Mars | 8 | 3 | 4 | 160°00'00" | 213°20'00" |
| 17 | Anuradha | Mercury | 17 | 0 | 3 | 213°20'00" | 253°20'00" |
| 18 | Jyeshtha | Mercury | 17 | 1 | 3 | 213°20'00" | 253°20'00" |
| 19 | Mula | Mercury | 17 | 2 | 3 | 213°20'00" | 253°20'00" |
| 20 | Purva Ashadha | Saturn | 10 | 0 | 3 | 253°20'00" | 293°20'00" |
| 21 | Uttara Ashadha | Saturn | 10 | 1 | 3 | 253°20'00" | 293°20'00" |
| 22 | Shravana | Saturn | 10 | 2 | 3 | 253°20'00" | 293°20'00" |
| 23 | Dhanishtha | Jupiter | 19 | 0 | 3 | 293°20'00" | 333°20'00" |
| 24 | Shatabhisha | Jupiter | 19 | 1 | 3 | 293°20'00" | 333°20'00" |
| 25 | Purva Bhadrapada | Jupiter | 19 | 2 | 3 | 293°20'00" | 333°20'00" |
| 26 | Uttara Bhadrapada | Rahu | 12 | 0 | 4 | 333°20'00" | 26°40'00" |
| 27 | Revati | Rahu | 12 | 1 | 4 | 333°20'00" | 26°40'00" |

Consistency check: under `arc27`, a 4-nakshatra lord's nakshatra carries ¼ of the lord's years and a 3-nakshatra lord's carries ⅓. This equals BPHS 46.21-22 everywhere except the Saturn group, where BPHS has 4 parts (¼ each) because Abhijit is the fourth. [VERIFIED BPHS-S Note 2, p. 516]: "If Mrigasira be the Janma Nakshatra … its lord will be Venus … One third viz., 7 years will be the Dasa span of Mrigasira … Krittika and Rohini have already passed their Dasa … 14 years". This agrees with the table.

### 4.3 Antardasha order (`ashtottari.antardashaStart`)

| Value | Rule | Source |
|---|---|---|
| `dashaLord` (**DEFAULT**) | first AD = MD lord, then ASH_ORDER | [VERIFIED BPHS 51.2] (general rule for "Vimshottari etc."); PYJH `const.py`: `ashtottari_bhukthi_starts_from_dhasa_lord = True #PVR Book says this should be False. But JHora has this True` (secondary) |
| `nextLord` | first AD = next lord after MD lord; MD lord's AD last | [VERIFIED PVR §17.2.2] "The first antardasa belongs to the planet that comes in the table after the dasa lord … the last antardasa belongs to dasa lord. For example, antardasas in Jupiter dasa go as: Rahu, Venus, Sun, Moon, Mars, Mercury, Saturn and Jupiter." |

Durations are always proportional with total = 108 [VERIFIED PVR §17.2.2: "Moon antardasa in Sun dasa is of 6 x 15/108 = 0.8333 year = 10 months"]. Deeper levels use the same rule recursively [IMPL by extension of BPHS 51.1]. Default `ashtottari.levels = 3`.

### 4.4 Applicability flag (`ashtottari.applicability`)

The engine always computes Ashtottari. Applicability is only a **flag** shown in the UI. It is never used to hide data. [IMPL]

| Value | Rule | Source |
|---|---|---|
| `rahuFromLagnaLord` (**DEFAULT**) | applicable ⇔ sign(RA) ≠ sign(Lagna) AND count(sign(LL) → sign(RA)) ∈ {1, 4, 7, 10, 5, 9} | [VERIFIED BPHS 46.17-20] "when Rahu not being in Lagn, in any other Kendr, or Trikon to the Lord of the Lagn". [VERIFIED PVR §17.2.3 view (2)]: "applicable if Rahu, who is not in lagna, is in a quadrant or a trine from lagna lord". PYJH `applicability_check` uses the same rule. |
| `pakshaDayNight` | applicable ⇔ (day birth AND Krishna paksha) OR (night birth AND Shukla paksha) | [VERIFIED BPHS-S 46.23]: "advisable to adopt the Astottari Dasa if the birth be in the day in Krishna Paksha … or at night in Shukla Paksha". [VERIFIED PVR §17.2.3 view (3)]. **Note:** the Sharma text attaches this same verse 23 to *Shodashottari*, not Ashtottari. The translations disagree. |
| `always` | always applicable | [VERIFIED PVR §17.2.3 view (1)] "Ashtottari dasa is applicable in all charts." |

Implementation details [IMPL]:
- LL = single Parashari lord of the Lagna sign (Sc → MA, Aq → SA; co-lords not used).
- "count" is the inclusive count from §0.2, so Rahu conjunct the LL (count 1) qualifies if it is not in the Lagna.
- Day/night uses the panchanga sunrise/sunset of the birth date. Paksha comes from the tithi: Shukla = tithis 1-15, Krishna = 16-30. Both are defined in the panchanga spec.

---------------------------------------------------------------------------------------------------

## 5. Chara dasha (Jaimini rasi dasha)

### 5.1 The variants

| Variant | Seed | MD direction | Years | Co-lords Sc (MA/KE), Aq (SA/RA) | Exalt/debil adjustment | AD rule | Source |
|---|---|---|---|---|---|---|---|
| `knrao` (**DEFAULT**) | Lagna sign | forward iff the 9th from Lagna is odd-footed | count from sign to lord: forward if the sign is odd-footed, backward if even-footed; years = count − 1; lord in sign → 12 | both in sign → 12; one in sign → count to the other; else the one with more grahas in its sign, then higher degree in sign | **none** | 12 equal ADs; start from the next sign, going in the direction §5.2 would give if the MD sign were the Lagna (forward iff the 9th from the MD sign is odd-footed; this is **not** the MD sign's own footedness, e.g. Leo MD runs forward); the MD sign is last | AIFAS ch. 5-8 (ch. 6 MD order, ch. 7 AD order, ch. 8 years); verified 12/12 against AIFAS Example 3 (§6.4 C-01) |
| `bphs` | Lagna sign | as `knrao` | as `knrao` (count − 1 inferred from the BPHS-S example, §6.4 C-06) | BPHS 46.158-166 strength order (§5.3) | **+1 if lord exalted, −1 if debilitated** | as `knrao` (BPHS 51.5-12 deferred, §5.6) | BPHS 46.155-167, BPHS-S pp. 553-556 |
| `pvr2014` | strongest of Lagna/Moon/Sun signs by lord strength | 9th from the seed | as `knrao` | PVR-CD rules (1)-(6) | none | not given | PVR-CD. **NOT IMPLEMENTED**: seed rule (f) needs undefined thresholds ("deeply combust … deep gandanta … deep debilitation"). Documented only. |
| Raghava Bhatta / Nrisimha Suri / Iranganti Rangacharya | various (padakrama progressions) | | | | | | Mentioned by PYJH `chara.py` and blogs (sutramritam.blogspot.com). **NOT SPECIFIED**: no primary text was read. |

**Why `knrao` is the default.**
1. It is the most widely taught Chara dasha in North Indian practice (K.N. Rao / Bharatiya Vidya Bhavan lineage). That statement is UNVERIFIED as a statistic.
2. AIFAS is a textbook written under K.N. Rao's guidance. Its worked Example 3 matches this spec's algorithm on all 12 dasha lengths, including both co-lord decisions and three exaltation/debilitation cases that discriminate it from `bphs`.
3. Its rules match BPHS 46.155-157 and 46.167 except for the exaltation clause, which is ambiguous in BPHS ("a Rasi with an exalted Grah").
4. PVR-CD also drops the exaltation adjustment: "We get better results by avoiding it."

JHora's default Chara variant is UNVERIFIED.

### 5.2 MD sequence (both implemented variants)

[VERIFIED BPHS 46.167] "If the Rasi in Dharm Bhava is in an odd Pad, the counting should be from the Rasi in the Lagn onwards. The counting would be in the reverse order, if the Pad is even."
[VERIFIED AIFAS ch. 6 Rules 1-2] "If 5-6-7-11-12-1 Rashis are in Lagna the Mahadashas will move in DIRECT ORDER … If 2-3-4-8-9-10 Rashis are in Lagna the Mahadasha will move in an INDIRECT ORDER." This is the same rule expressed through the Lagna sign, because the 9th from Le is Ar (odd-footed), and so on.

```
asc = sign(Lagna)
forward = ((asc + 8) mod 12) ∈ ODD_FOOTED          // ODD_FOOTED = {0,1,2,6,7,8}
seq[i] = (asc + (forward ? i : −i)) mod 12,  i = 0..11
```
| Lagna | 9th | MD direction |
|---|---|---|
| Ar | Sg | forward |
| Ta | Cp | backward |
| Ge | Aq | backward |
| Cn | Pi | backward |
| Le | Ar | forward |
| Vi | Ta | forward |
| Li | Ge | forward |
| Sc | Cn | backward |
| Sg | Le | backward |
| Cp | Vi | backward |
| Aq | Li | forward |
| Pi | Sc | forward |

There is **no balance at birth**: the first MD (the Lagna sign) starts at `jdBirthUt` with its full length. [VERIFIED AIFAS Examples 1 and 3, where the dasha table begins "11 10 1942 DC Aquarius (9)", with DC = dasha commencement on the birth date. BPHS 46.155-167 gives no balance rule.]

### 5.3 MD years

[VERIFIED BPHS-S 46.155-156] "the number of years of Dasa is reckoned from the Rasi up to the house in which its lord is posited … For the odd (1,3) padas, the counting is done from Rasi onwards up to the Rasi in which its lord is housed. For the even padas (2, 4) this counting is done in the reverse order."
[VERIFIED BPHS-S 46.157] "In this system Mars and Ketu are both lords of Scorpio. Similarly Saturn and Rahu are lords of Aquarius."
[VERIFIED AIFAS ch. 8 steps 3-6] "For the Direct order group Count from the rashi up to the lord of the rashi in the direct way. For the Indirect order group count … in the Indirect way. From the total deduct 1. The resultant number will be the years of the dasha. If lord of the rashis is in his own Rashi, give full 12 years."
[VERIFIED PVR §18.2.2], for Narayana dasa (same counting family): "Count houses from dasa rasi to its lord. Subtract one from the count … If … dasa rasi contains its lord … dasa length becomes 12 years."

```
LORD = {Ar:MA, Ta:VE, Ge:ME, Cn:MO, Le:SU, Vi:ME, Li:VE, Sc:(MA,KE), Sg:JU, Cp:SA, Aq:(SA,RA), Pi:JU}
years(S):
  fwd = S ∈ ODD_FOOTED
  L = resolveLord(S)                      // returns a planet, or the token BOTH_IN
  if L == BOTH_IN: return 12
  if sign(L) == S: return 12               // own sign; no exaltation adjustment applies
  n = fwd ? ((sign(L) − S) mod 12) + 1 : ((S − sign(L)) mod 12) + 1      // 2..12
  y = n − 1                                // 1..11
  if variant == bphs:
      if sign(L) == EXALT[L]: y += 1       // L ∈ SU..SA only; nodes are never adjusted [IMPL]
      if sign(L) == DEBIL[L]: y −= 1
  return y                                  // knrao: 1..12; bphs: 0..12
```
EXALT sign: SU Ar, MO Ta, MA Cp, ME Vi, JU Cn, VE Pi, SA Li. DEBIL = EXALT + 6 (SU Li, MO Sc, MA Cn, ME Pi, JU Cp, VE Vi, SA Ar). Sign-level dignity per jaimini-misc §2.3.

**DISPUTED (node dignity in `bphs`).** The pseudo-code never adjusts RA/KE [IMPL]. PVR (jyotish-blog.blogspot.com, 2005-02-28, "Chara dasa lords of Aq and Sc") says JHora's "Parasara's chara dasa" *does* subtract a year when the chosen lord Ketu is debilitated (Ketu debilitated in Ge for dasa purposes, Ta for longevity dasas), while "KN Rao's Chara dasa" does not. The same post says "Sri KN Rao ignores this exception", which independently supports `knrao` having no exaltation/debilitation adjustment. If node dignity is wanted for `bphs`, it needs a node exaltation/debilitation table that no spec defines yet. It is left out of v1.

**Co-lord resolution `resolveLord(S)` for S ∈ {Sc, Aq}** (lords (A, B) = (MA, KE) or (SA, RA)):

`knrao` [VERIFIED AIFAS ch. 8 "Rule 1-3"]:
1. Both A and B in S → BOTH_IN (12 years). ("If both Mars and Ketu are in Scorpio then the dasha will be of 12 years.")
2. Exactly one is in S → the other. ("If Ketu is in Scorpio and Mars is elsewhere, then Ignore ketu and count up to Mars.")
3. Otherwise the one "placed with more number of planets": count the other grahas among SU..KE in the same sign, excluding itself and the Lagna. Counting the nodes as planets is [IMPL], since AIFAS does not say.
4. Tie → "which ever planet's degree is higher is stronger … If they both have the same degree also then differentiate on the basis of minutes & seconds." Use `degInSign` (plain, not reversed for nodes) [IMPL literal reading]. Final tie (bit-identical degree): take the Parashari lord (MA/SA) [IMPL].

`bphs` [VERIFIED BPHS-S 46.158-166]:
1. Both in own sign → 12.
2. One in own sign → count to the other ("from the above first sign to the other").
3. Otherwise compare the **signs occupied by** A and B: "The sign which has a planet posited in it is considered more powerful … the one with more planets would be considered more powerful". Count grahas SU..KE in that sign, including the co-lord itself [IMPL].
4. Then modality: "the fixed sign is considered stronger than the movable one and the dual sign is considered more powerful than the fixed sign" (dual > fixed > movable).
5. Then "counting should be done up to the sign with bigger number" (the co-lord giving more years).
6. The special clause "If one sign be occupied by a planet in exaltation, the counting should be done up to that sign only" is applied **before** step 3: if exactly one of the two lords' signs contains any exalted graha, choose that lord [IMPL reading].

This interpretation is UNVERIFIED against any worked BPHS example. The co-lord rules of jaimini-misc (`pvrStrength`, for arudhas) are **not** used here. They come from a different source and purpose.

### 5.4 Years: notes and edge cases

- `knrao` years are always in 1..12. `bphs` years can be 0 (count 2 with debilitated lord). [VERIFIED PVR Example 66 for Narayana dasa: "We get 2−1=1. However, Jupiter is debilitated and we have to subtract one year. So Sg dasa is of zero years. However, Sg dasa of 12 years will come in the second cycle."] A 0-year MD is emitted with zero duration and flagged `zeroLength`, and the UI hides it [IMPL]. Hiding is a display rule only: in the data model the MD still has its 12 ADs per §5.6 (D = 0, so every AD is zero-length, starts and ends at the MD's instant, and is flagged `zeroLength` too), and so on at deeper levels (Review log, cross-check clarification "zero-length Chara MD children"). `bphs` years can reach 12 by exaltation: count 12 (lord in 12th) → 11 + 1.
- Lord in own sign and exalted (ME in Vi) → 12 in both variants. No +1 [IMPL]: the "12" rule is not a count. PVR §18.2.2 lists the exceptions without ordering them, so this is UNVERIFIED.

### 5.5 Second cycle (`chara.secondCycle`)

After the 12 first-cycle MDs, the same 12-sign sequence restarts.
[VERIFIED BPHS-S illustrative table note]: "After the expiry of these Dasas once, Aquarius will again become the starting point." [VERIFIED AIFAS ch. 6]: "After Cancer the Second cycle will start again with Leo."

| Value | Rule | Source |
|---|---|---|
| `twelveMinusFirst` (**DEFAULT**) | years₂(S) = max(0, 12 − years₁(S)); zero-length periods flagged | [VERIFIED PVR §18.2.2 Special Note (2)] for **Narayana** dasa: "In the second cycle, dasa lengths of various rasis are obtained by subtracting the dasa length in the first cycle from 12 years." Applying it to Chara dasa is UNVERIFIED in AIFAS/KNR. PYJH labels its PVR-method Chara "two cycles, 2nd = 12 − first" and its K.N. Rao method "single cycle". |
| `repeatSame` | years₂(S) = years₁(S) | no source found (UNVERIFIED) |

The 12−first rule makes the two cycles total exactly 144 years, which always covers `maxAgeYears = 120`. Generation stops when §1.5 is met. If the first cycle already exceeds `maxAgeYears`, cycle 2 is still generated until §1.5 is satisfied, which is a no-op.

### 5.6 Antardasha and pratyantar

[VERIFIED AIFAS ch. 7]:
- "Rule 1: The Antardashas of the Direct lagna Rashis [Le Vi Li Aq Pi Ar] will move in Direct Order."
- "Rule 2: … of Taurus- Gemini- Cancer- Scorpio- Sagittarius- Capricorn will move in Indirect Order."
- "Rule 3: Each Mahadasha will have its own Antardasha in the End."
- Examples: "Leo Mahadasha … First Ad Virgo … Twelfth Ad Leo"; "Scorpio Mahadasha … First Ad Libra, Second Ad Virgo, … Eighth Ad Pisces …".

[VERIFIED AIFAS ch. 8] "The Period of Antardasha will be As many months as are the years of the Mahadasha" (equal twelfths).

```
adOrder(P): fwd = ((P + 8) mod 12) ∈ ODD_FOOTED
            return [(P + (fwd ? i : −i)) mod 12 for i = 1..12]      // last element = P
AD duration = MD duration / 12 (equal split, boundaries start + D*i/12, last = parent end)
```
PD (level 3, optional): AIFAS ch. 8 says "convert the Antardasha period into days and Divide by 12 Rashis". [VERIFIED BPHS 51.5] agrees on the equal split: "The Antar Dashas of Rasis is worked out by dividing the Dasha years by 12. Pratyantar Dashas of the Antar Dashas are also calculated in the same manner." The PD **order** is not stated; this spec applies `adOrder(AD sign)` recursively [IMPL, UNVERIFIED].

BPHS 51.5-12 gives a different, strength-dependent AD rule: "The Antar Dashas will start from the Dasha Rasi, or from the Rasi 7th therefrom, whichever is stronger … onwards order, if the Dasha Rasi is odd and in the reverse order, if it is even", plus movable/fixed/dual padakrama and Paka/Bhoga rasis. It is **deferred**: it needs a rasi-strength definition that no spec provides yet. Both `knrao` and `bphs` use `adOrder` above. Documented, not silently chosen.

### 5.7 Chart inputs

D1 signs of Lagna and the nine grahas. Use the sidereal settings of astro-core: ayanamsa, `nodes.type` (KE = RA + 180°). Degrees in sign are needed only for the `knrao` co-lord tie-break.

### 5.8 Chara years and year length

Chara uses the same `dasha.yearLength`. AIFAS prints MD dates as calendar anniversaries of the birth date (e.g. "11 10 1951" after 9 years) and uses 360-day years for AD/PD arithmetic. Those are hand-calculation conventions. With `yearLength = gregorian`, our MD starts fall within ±1 day of such anniversaries [COMPUTED §6.4 C-01].

### 5.9 Possible Ketu reversal (`chara.ketuInSeedReverses`, default `false`)

PVR-CD lists among the open questions "whether to reverse the dasa order if Ketu (or Rahu) occupies the starting sign". AIFAS Example 3 (Ketu in the Aq Lagna) prints the MD sequence **backward** (Aq, Cp, Sg, …), while its own text for that example says "The Rashi in lagna is Aquarius. So the Mahadashas will move in the Direct order". The source contradicts itself. A Ketu exception would explain the printed table, but no source states that rule for Chara dasha. The setting exists so the behaviour is testable. When `true`: if KE is in the seed sign, invert `forward` from §5.2 (MD order only). UNVERIFIED.

---------------------------------------------------------------------------------------------------

## 6. Reference test vectors

Conventions:
- Longitudes are sidereal degrees (float64 literals as written).
- Times are UT unless marked "local".
- "sid" means `yearLength = sidereal` (365.256363004).
- Durations are in years unless stated.
- Chart data: SE 2.10 via pyswisseph, Lahiri (`SIDM_LAHIRI`), mean node, whole-sign D1.
- Tolerances: pure-arithmetic vectors must match exactly (or ≤ 1e-12 relative). Ephemeris-dependent dates must match to ≤ 1 s when the TS engine uses identical settings, because λ_MO agrees to about 1e-9° between pyswisseph 2.10.03 and sweph 2.10.4.

### 6.1 Vimshottari

| ID | Input | Expected | Provenance |
|---|---|---|---|
| V-01 | λ = 0.0 | nak 0 Ashwini, lord KE, frac 0.0, balance 7.0 | COMPUTED (rule) |
| V-02 | λ = 13.333333333333334 (float of 40/3) | q = 1.0 exactly → nak 1 Bharani, VE, frac 0, balance 20.0 | COMPUTED (Python and Node agree) |
| V-03 | λ = 13.3333333 | nak 0 Ashwini, KE, frac 0.9999999974999999, balance 1.7500000670800375e-08 | COMPUTED |
| V-04 | λ = 53.33333333333333 (decimal literal, just below 160/3) | q = 3.9999999999999996 → nak 3 Rohini, MO, balance 4.440892098500626e-15. **Not** Mrigashira: no epsilon snapping (§0.2) | COMPUTED |
| V-05 | λ = 359.9999999 | nak 26 Revati, ME, frac 0.9999999924999976, balance 1.2750004074746357e-07 | COMPUTED |
| V-06 | λ = 360.0 → norm 0 | as V-01 | COMPUTED |
| V-07 | λ = −0.5 → 359.5 | q = 26.9625, Revati, ME, frac 0.9625, balance 0.6375 (±1e-12) | COMPUTED |
| V-08 | λ = 120.0; λ = 240.0; λ = 200.0; λ = 40.0; λ = 346.6666666666667 | Magha KE 7.0; Mula KE 7.0; Vishakha JU 16.0; Rohini MO 10.0; Revati ME 17.0 (all frac 0). Note: these integer/float inputs give the same index with `λ/(360/27)` (e.g. 120/(360/27) = 9.0 exactly in IEEE double), so they do **not** catch the divide-first bug; V-08b does | COMPUTED |
| V-08b | λ = 93.33333333333333 (float of 7·40/3); λ = 186.66666666666666 (14·40/3); λ = 333.3333333333333 (25·40/3) | multiply-first q = 7.0 / 14.0 / 25.0 exactly → Pushya SA 19.0 / Swati RA 18.0 / Uttara Bhadrapada SA 19.0, frac 0. The divide-first form `λ/(360/27)` wrongly gives 6 (Ashlesha ME) / 13 (Chitra MA) / 24 (P.Bhadrapada JU) | COMPUTED (reviewer script, Python; JS identical IEEE arithmetic) |
| V-09 | PVR Ex. 50: Moon 2°23' Aq = λ 302.3833333333333 | Dhanishtha, MA; remaining fraction 257/800 = 0.32125; balance 7 × 0.32125 = 2.24875 y; with `savana`: "2 years 2 months 29 days 33 ghatis" (§1.7 gives 2 y 2 m 29.55 d) | PUBLISHED [PVR §16.2 Ex. 50]; SCRIPT float result 2.248750000000019 |
| V-10 | PVR Ex. 51, same Moon; `startStar` = 4 / 5 / 8 | first lord SA, balance 19 × 0.32125 = 6.10375; ME, 17 × 0.32125 = 5.46125; SU, 6 × 0.32125 = 1.9275. Star names: Uttarabhadrapada / Revati / Krittika | PUBLISHED [PVR §16.4.1 Ex. 51] |
| V-11 | `balanceMethod = time`, BPHS-S 46.16 example: Mrigashira (lord MA, 7 y), bhayat 58 ghatis 15 palas, bhabhog 59 gh 31 pa | expired = 7 × 3495/3571 = 6.851022122654719 y = 6 y 10 m 6 d 22 gh 4.67 pa (12 m × 30 d, 60 gh/d, 60 pa/gh); balance = 0.14897787734528142 y = 0 y 1 m 23 d 37 gh 55.3 pa | PUBLISHED-RECOMPUTED. Santhanam prints expired "6/10/6/22/5" and balance "0/1/23/37/55", which matches. His text says "58/15 … or 3415 Palas"; 58×60+15 = **3495**, so "3415" is a misprint, and the printed results correspond to 3495. |
| V-12 | Venus MD, AD lengths | VE 20×20/120 = 3.3333 y (3 y 4 m); SU 1 y; MO 1 y 8 m; MA 1 y 2 m; AD order VE SU MO MA RA JU SA ME KE | PUBLISHED [PVR §16.3] |
| V-13 | Chart "Ex50": 2000-04-28 05:50 local, UTC−4 (PVR Ex. 50 birth data; place not given, Lagna not needed) → jdBirthUt = 2451662.909722222 | λ_MO = 302.38761203488144 (Dhanishtha, MA); frac = 0.6790709026161075; balance = 2.2465036816872477 y. MD (sid, UT): MA 1995-07-28 03:57:31.29 → 2002-07-27 23:01:39.63; RA → 2020-07-27 13:46:35.37; JU → 2036-07-27 16:13:11.59; SA → 2055-07-28 13:07:17.10; ME → 2072-07-27 21:43:03.08; KE → 2079-07-28 16:47:11.42; VE → 2099-07-28 19:50:26.69; SU → 2105-07-29 08:45:25.28; MO → 2115-07-29 22:17:02.91; MA (10th) → 2122-07-29 17:21:11.26 | COMPUTED |
| V-14 | Ex50, ADs of the first MD (MA), sid | MA-MA 1995-07-28 03:57:31.29 → 1995-12-24 07:28:15.77 (beforeBirth); MA-RA → 1997-01-10 19:55:53.02 (bB); MA-JU → 1997-12-17 17:40:26.14 (bB); MA-SA → 1999-01-26 13:29:35.46 (bB); MA-ME → 2000-01-23 18:35:40.64 (bB); MA-KE → 2000-06-20 22:06:25.13 (running at birth); MA-VE → 2001-08-21 01:17:06.52; MA-SU → 2001-12-26 21:26:18.94; MA-MO → 2002-07-27 23:01:39.63 | COMPUTED |
| V-15 | Ex50, `savana` | MA MD end = 2002-07-16 03:37:30.5 UT = **2002-07-15 23:37 local**. PVR prints "about 7 pm on 2002 July 15". PVR's own inputs (Moon 2°23' Aq rounded to the arcminute, fraction 257/800, balance 809.55 savana days) give **2002-07-16 19:02 local** [reviewer recomputed]. That matches PVR's "7 pm" exactly but is one day later than his printed date, so the most likely explanation is a one-day slip in PVR's hand arithmetic. An alternative explanation, about 3.6″ of Moon-longitude difference between PVR's software and SE (1″ ≈ 1.26 h for a 7-year savana lord), would reconcile 4.6 h but not the exact 7 pm; UNVERIFIED either way. Because PVR's Moon is rounded to 1′ (±30″ ≈ ±38 h), this vector binds only to ±2 d. JU MD start (savana) = 2020-04-12 03:37:30.52 UT | PUBLISHED anchor (date, ±1 d) + COMPUTED |
| V-16 | Ex50, `balanceMethod = time` | Dhanishtha ingress 2000-04-27 16:05:20.41, egress 2000-04-28 18:06:29.83; bhayat 0.7393471244722605 d; bhabhog 1.084136868827045 d; elapsed 0.6819684356571867; balance 2.2262209503996933 y; first-MD end 7.408 d earlier than the longitude method (sid) | COMPUTED |
| V-17 | Chart "Amitabh": 1942-10-11 15:00 IST (UTC+5:30), Allahabad 25.45 N 81.85 E (AIFAS Example 3 data "DOB 11.10.1942 TOB 3 PM (War time Corrected) POB Allahabad"; interpreted as 15:00 IST = 09:30 UT) → jdBirthUt = 2430643.8958333335 | λ_MO = 190.31712702634854 (Swati, RA); frac = 0.27378452697614186; balance = 13.071878514429446 y. MD (sid, UT): RA 1937-11-06 08:50:04.11 → 1955-11-06 23:34:59.85; JU → 1971-11-07 02:01:36.07; SA → 1990-11-06 22:55:41.57; ME → 2007-11-07 07:31:27.55; KE → 2014-11-07 02:35:35.90; VE → 2034-11-07 05:38:51.17; SU → 2040-11-06 18:33:49.75; MO → 2050-11-07 08:05:27.39; MA → 2057-11-07 03:09:35.73; RA → 2075-11-07 17:54:31.47 | COMPUTED |
| V-18 | Amitabh, ADs of the first MD (RA), sid | RA-RA → 1940-07-19 13:26:48.47 (bB); RA-JU → 1942-12-13 04:12:47.90 (running at birth); RA-SA → 1945-10-19 03:44:54.73; RA-ME → 1948-05-07 13:26:16.62; RA-KE → 1949-05-26 01:53:53.87; RA-VE → 1952-05-25 20:21:23.17; RA-SU → 1953-04-19 13:53:37.95; RA-MO → 1954-10-19 11:07:22.60; RA-MA → 1955-11-06 23:34:59.85 | COMPUTED |
| V-19 | Amitabh, `balanceMethod = time` | Swati ingress 1942-10-11 03:17:52.21, egress 1942-10-12 01:50:22.27; bhayat 0.25842352118343115 d; bhabhog 0.939236824400723 d; elapsed 0.2751420243220526; balance 13.047443562203053 y (−8.925 d vs longitude) | COMPUTED |
| V-20 | Ex50, running 5-level path at 2025-01-01 00:00 UT | sid: JU[2020-07-27 13:46:35.37..2036-07-27 16:13:11.59] / SA[2022-09-14 18:54:08.20..2025-03-28 02:29:20.94] / JU[2024-11-24 17:28:39.24..2025-03-28 02:29:20.94] / ME[2024-12-30 17:06:21.40..2025-01-17 04:34:57.31] / ME[2024-12-30 17:06:21.40..2025-01-02 04:31:54.49]. savana: JU / ME / ME / SU / JU, the last being [2024-12-31 12:18:04.12..2025-01-01 06:47:49.72]. julian: JU / SA / JU / ME / ME [..2025-01-02 00:45:45.95]. gregorian: JU / SA / JU / ME / ME [2024-12-30 08:53:47.89..2025-01-01 20:19:12.86] | COMPUTED |
| V-21 | Amitabh, running path at 2000-01-01 00:00 UT | sid: ME[1990-11-06 22:55:41.57..2007-11-07 07:31:27.55] / MA[1999-05-08 15:13:34.56..2000-05-04 20:19:39.75] / KE[1999-12-27 01:17:58.89..2000-01-17 04:23:50.19] / SU[1999-12-31 19:23:47.93..2000-01-01 20:45:05.50] / MA[1999-12-31 22:46:38.27..2000-01-01 00:15:22.80]. julian: … / SU / SA[1999-12-31 22:42:05.88..2000-01-01 02:42:57.91]. gregorian: … / SU / VE[1999-12-31 21:29:12.20..2000-01-01 01:42:44.55]. savana: ME / RA / JU / ME / VE. The prana lord changes with year length, which is why the year length must be identical in N-version tests. | COMPUTED |
| V-22 | Prana extremes | shortest SU⁵: 6⁵/120⁴ = 3.75e-05 y (sid: 0.013697114 d = 19.72 min); KE⁵ (for reference): 7⁵/120⁴ = 8.105227623456790e-05 y (sid: 0.029605 d = 42.63 min); longest VE⁵: 20⁵/120⁴ = 0.015432098765432098 y (sid: 5.6367 d) | COMPUTED (closed form §2.3) |
| V-23 | Invariants (property tests, any chart) | (a) Σ children durations = parent duration (boundaries exact by construction); (b) child[0].key == parent.key; (c) exactly one MD contains jdBirthUt; (d) MD(n+1).start == MD(n).end bit-exact; (e) 9 consecutive MDs span 120 × yd to within 1e-9 d (MD boundaries are a running float sum `t += years × yd`, so this is **not** bit-exact: reviewer measured |Δ| up to 2.2e-11 d over 2000 random charts). For bit-identical N-version results, evaluate `elapsed × years × yd` left to right, i.e. `(elapsed × years) × yd` | COMPUTED (rule) |

### 6.2 Yogini

| ID | Input | Expected | Provenance |
|---|---|---|---|
| Y-01 | Janma nakshatra Mrigashira (#5) | (5+3) mod 8 = 0 → Sankata (RA, 8 y) | PUBLISHED [BPHS-S 46.195-199 example] |
| Y-02 | Table §3, 27 rows | as tabulated | COMPUTED (rule) |
| Y-03 | λ = 0.0 | Ashwini → Bhramari (MA) 4 y, frac 0, balance 4.0 | COMPUTED |
| Y-04 | λ = 60.0 | Mrigashira, frac 0.5 → Sankata, balance 4.0 | COMPUTED |
| Y-05 | λ = 66.66666666666667 | q = 5.000000000000001 → Ardra, Mangala, frac 8.881784197001252e-16, balance 0.9999999999999991 | COMPUTED |
| Y-06 | λ = 359.99 | Revati → Ulka (SA 6), frac 0.99925, balance 0.0045 (±1e-12) | COMPUTED |
| Y-07 | λ = 13.333333333333334 | Bharani → Bhadrika (ME 5), balance 5.0 | COMPUTED |
| Y-08 | Amitabh (V-17) | Swati → Pingala (SU 2); balance 1.4524309460477163 y. MD sid UT: Pingala 1942-03-25 09:25:33.79 → 1944-03-24 21:43:53.32; Dhanya → 1947-03-25 16:11:22.61; Bhramari → 1951-03-25 16:48:01.66; Bhadrika → 1956-03-24 23:33:50.48; Ulka → 1962-03-25 12:28:49.06; Siddha → 1969-03-25 07:32:57.41; Sankata → 1977-03-25 08:46:15.51; Mangala → 1978-03-25 14:55:25.28; Pingala → 1980-03-25 03:13:44.80; Dhanya → 1983-03-25 21:41:14.09; Bhramari → 1987-03-25 22:17:53.15; Bhadrika → 1992-03-25 05:03:41.97 | COMPUTED |
| Y-09 | Amitabh, ADs of the first Pingala MD | Pingala → 1942-05-04 23:26:34.87; Dhanya → 1942-07-04 20:28:06.50; Bhramari → 1942-09-24 00:30:08.67; Bhadrika → 1943-01-03 11:32:41.38 (running at birth); Ulka → 1943-05-05 05:35:44.64; Siddha → 1943-09-24 06:39:18.43; Sankata → 1944-03-04 14:43:22.77; Mangala → 1944-03-24 21:43:53.32 | COMPUTED |
| Y-10 | Ex50 (V-13) | Dhanishtha → Pingala; frac 0.6790709026161075; balance 0.641858194767785 y. Pingala 1998-12-19 08:09:17.51 → 2000-12-18 20:27:37.04; Dhanya → 2003-12-19 14:55:06.33; Bhramari → 2007-12-19 15:31:45.38 | COMPUTED |

### 6.3 Ashtottari

| ID | Input | Expected | Provenance |
|---|---|---|---|
| A-01 | λ = 144.0 (Moon 24° Leo) | Moon group (120°-160°), remaining 16°/40° = 0.4 → MO dasa 15 × 0.4 = 6 y; then MA 8, ME 17, SA 10 | PUBLISHED [PVR §17.2.1 Ex. 59] |
| A-02 | λ = 10.0 | Rahu group (333°20'-26°40'); remaining arc 26°40' − 10° = 16°40' → elapsed 0.6875, balance 12 × 0.3125 = 3.75 | arc PUBLISHED [PVR §17.2.1 NOTE]; balance COMPUTED |
| A-03 | λ = 350.0 | remaining arc 386°40' − 350° = 36°40' → elapsed 0.3125, balance 8.25 | arc PUBLISHED [PVR NOTE]; balance COMPUTED |
| A-04 | Sun MD, AD lengths | MO 6×15/108 = 0.8333 y = 10 m; MA 6×8/108 = 0.4444 y = 5 m 10 d; ME 6×17/108 = 0.9444 y = 11 m 10 d | PUBLISHED [PVR §17.2.2] |
| A-05 | AD order in JU MD | `dashaLord`: JU RA VE SU MO MA ME SA. `nextLord`: RA VE SU MO MA ME SA JU | PUBLISHED [PVR §17.2.2] (nextLord); dashaLord COMPUTED (rule) |
| A-06 | λ = 60.0 (Mrigashira, half) | VE; Krittika + Rohini expired 14 y (2 × 7) + 3.5 = 17.5 expired; balance 3.5. arc27: (2 + 0.5)/3 = 0.833333 × 21 = 17.5 | PUBLISHED [BPHS-S Note 2: "14 years — the expired period of Krittika and Rohini"]; numbers COMPUTED |
| A-07 | λ = 66.66666666666667 | Ardra, SU, k = 0, frac ≈ 0 → balance 6.0 (to 1e-14) | COMPUTED |
| A-08 | λ = 120.0 | Magha, MO, elapsed 0, balance 15.0. Not "end of the Sun group": a naive arc comparison `d < 53.333…` fails here in float64; use the nakshatra index | COMPUTED |
| A-09 | Saturn group, arc27 vs bphs28Abhijit | λ 260: 0.1666667 / 0.125 → balance 8.333333333 / 8.75. λ 270: 0.4166667 / 0.3333333 → 5.833333333 / 6.666666667. λ 278: 0.6166667 / 0.5789474 → 3.833333333 / 4.210526316. λ 285: 0.7916667 / 0.8325893 → 2.083333333 / 1.674107143. λ 293.3: 0.9991667 / 0.9993304 → 0.008333333 / 0.006696429 | COMPUTED |
| A-10 | λ = 59.0, either scheme | VE, elapsed 0.808333333, balance 4.025 | COMPUTED |
| A-11 | Amitabh (V-17) | Swati: Mars group k = 2, c = 4 → elapsed (2 + 0.27378452697614186)/4 = 0.5684461317440355; balance 3.4524309460477163. MD sid UT: MA 1938-03-25 08:48:54.74 → 1946-03-25 10:02:12.84; ME → 1963-03-25 18:37:58.82; SA → 1973-03-25 08:09:36.46; JU → 1992-03-25 05:03:41.97; RA → 2004-03-25 06:53:39.13; VE → 2025-03-25 16:06:04.16; SU → 2031-03-26 05:01:02.75; MO → 2046-03-26 01:18:29.20; MA → 2054-03-26 02:31:47.31 | COMPUTED |
| A-12 | Amitabh, ADs of the MA MD (`dashaLord`) | MA → 1938-10-27 19:34:20.52; ME → 1940-01-30 18:25:52.82; SA → 1940-10-27 07:52:40.05; JU → 1942-03-25 09:25:33.79; RA → 1943-02-13 01:33:42.47 (running at birth); VE → 1944-09-03 05:47:57.66; SU → 1945-02-12 13:52:02.00; MO → 1946-03-25 10:02:12.84 | COMPUTED |
| A-13 | Ex50 (V-13) | Dhanishtha: JU group k = 0 → elapsed 0.2263569675387025; balance 14.699217616764653; JU 1996-01-09 12:31:05.45 → 2015-01-09 09:25:10.96; RA → 2027-01-09 11:15:08.12; VE → 2048-01-09 20:27:33.15 | COMPUTED |

Applicability (`rahuFromLagnaLord`). Placements are given as signs. The vectors are constructed, and the expected values are COMPUTED from the §4.4 rule.

| ID | Lagna | LL (sign) | RA | count LL→RA | Applicable |
|---|---|---|---|---|---|
| AP-01 | Aq | SA (Ta) | Le | 4 | true (this is the Amitabh chart) |
| AP-02 | Ar | MA (Cn) | Ar | 10 | **false**: Rahu in Lagna |
| AP-03 | Ar | MA (Cn) | Cn | 1 | true |
| AP-04 | Ar | MA (Cn) | Sc | 5 | true |
| AP-05 | Ar | MA (Cn) | Le | 2 | false |
| AP-06 | Ar | MA (Cn) | Pi | 9 | true |
| AP-07 | Ar | MA (Cn) | Vi | 3 | false |
| AP-08 | Ta | VE (Ta) | Le | 4 | true |
| AP-09 | Ta | VE (Ta) | Ta | 1 | **false**: Rahu in Lagna |
| AP-10 | Aq | SA (Sc) | Ta | 7 | true (LL = SA, never RA) |
| AP-11 | Cn | MO (Cp) | Li | 10 | true |
| AP-12 | Cn | MO (Cp) | Sg | 12 | false |

### 6.4 Chara (default `knrao` unless stated)

| ID | Input | Expected | Provenance |
|---|---|---|---|
| C-01 | Amitabh chart (V-17). D1: Lagna Aq 1.9°, SU Vi 24.4°, MO Li 10.3°, MA Vi 22.6°, ME Vi 23.7°, JU Cn 0.5°, VE Vi 15.2°, SA Ta 19.2°, RA Le 8.8°, KE Aq 8.8° | Years: Aq 9 (co-lord SA: SA and RA each have 0 companions, so the tie goes to the higher degree, 19.2° > 8.8°), Pi 8, Ar 5, Ta 4, Ge 3, Cn 9, Le 11, Vi 12 (ME own sign), Li 11, Sc 10 (co-lord MA: 3 companions vs KE 0), Sg 7, Cp 8. Sum 97 | **PUBLISHED** [AIFAS Example 3 table: "Aquarius 9 upto Saturn … Capricorn 8 … Sagittarius 7 … Scorpio 10 upto Mars … Libra 11 … Virgo 12 … Leo 11 … Cancer 9 … Gemini 3 … Taurus 4 … Aries 5 … Pisces 8"]. All 12 match the SCRIPT. Three of them discriminate against `bphs`: Ge 3 (ME exalted, bphs 4), Pi/Sg 8/7 (JU exalted, bphs 9/8), Ta/Li 4/11 (VE debilitated, bphs 3/10). The Lagna is 1.9° into Aq. At 14:00 IST it would be Cp 14°, so the AIFAS "3 PM" is consistent only with 15:00 IST. |
| C-02 | C-01, MD order | `knrao` rule §5.2: Lagna Aq → 9th Li odd-footed → **forward**: Aq Pi Ar Ta Ge Cn Le Vi Li Sc Sg Cp. MD starts (gregorian year, local IST): Aq 1942-10-11, Pi 1951-10-11, Ar 1959-10-11, Ta 1964-10-10, Ge 1968-10-10, Cn 1971-10-11, Le 1980-10-10, Vi 1991-10-11, Li 2003-10-11, Sc 2014-10-11, Sg 2024-10-10, Cp 2031-10-11, cycle-1 end 2039-10-11 03:32 IST. With sid: … Cp 2031-10-12, end 2039-10-12 11:48 IST | COMPUTED. **Source conflict:** AIFAS prints the backward sequence (Aq 1942, Cp 1951, Sg 1959, Sc 1966, Li 1976, Vi 1987, Le 1999, Cn 2010, Ge 2019, Ta 2022, Ar 2026, Pi 2031-2039) while its text states "Direct order" (see §5.9). With `chara.ketuInSeedReverses = true` (KE in Aq), the engine must reproduce the printed AIFAS order and calendar-anniversary dates to ±1 day using `gregorian` years. |
| C-03 | Second cycle for C-01 (`twelveMinusFirst`) | Aq 3, Pi 4, Ar 7, Ta 8, Ge 9, Cn 3, Le 1, Vi 0 (zeroLength), Li 1, Sc 2, Sg 5, Cp 4. Sum 47; total 144 | COMPUTED |
| C-04 | C-01 with `variant = bphs` | Aq 9, Pi 9, Ar 5, Ta 3, Ge 4, Cn 9, Le 11, Vi 12, Li 10, Sc 10, Sg 8, Cp 8 | COMPUTED |
| C-05 | MD direction for each Lagna | table §5.2 | PUBLISHED [AIFAS ch. 6 Rules 1-2] |
| C-06 | AIFAS Example 1: Gemini Lagna (chart image not OCR-readable) | MD order Ge Ta Ar Pi Aq Cp Sg Sc Li Vi Le Cn ("The Rashi in Lagna is Gemini, So the Mahadashas will move in the Indirect order") | PUBLISHED (order only) |
| C-07 | AD order, Leo MD | Vi Li Sc Sg Cp Aq Pi Ar Ta Ge Cn **Le** | PUBLISHED [AIFAS ch. 7 Example 1]; SCRIPT agrees |
| C-08 | AD order, Scorpio MD | Li Vi Le Cn Ge Ta Ar Pi Aq Cp Sg **Sc** | PUBLISHED [AIFAS ch. 7 Example 2]; SCRIPT agrees |
| C-09 | AD order, Aries MD; Taurus MD | Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi Ar; Ar Pi Aq Cp Sg Sc Li Vi Le Cn Ge Ta | COMPUTED (rule) |
| C-10 | AD/PD durations | MD 11 y → each AD 11/12 y ("11 Month"); MD 7 → 7 months; with `savana`, AD of 11 months = 330 d → PD 27.5 d ("27d 12 hrs") | PUBLISHED [AIFAS ch. 8] |
| C-11 | BPHS example: Aquarius Lagna, Libra in 9th (odd pada) | forward from Aq; Aq: stronger co-lord RA ("Rahu is associated with a Grah"), counted backward ("Kumbh is in even Pad") → 8 years; Ar → 1 year | PUBLISHED [BPHS 46.167 example; BPHS-S p. 556]. The BPHS-S illustrative table (OCR) gives Aq 8, Pi 1, Ar 1, Ta 9, Ge 8, Cn 1, Le 7, Vi 7, Li 4, Sc 6, Sg 2, Cp 5. The chart drawing is not OCR-readable; reconstructing it (MA Ta, MO+RA Ge, SU Cp, SA Le, ME VE JU Aq, KE Sg) reproduces 11 of 12 with count − 1, but Sc = 6 needs MA where the BPHS strength text implies KE. That reconstruction is **inferred**, so only the Aq and Ar values are binding. |
| C-12 | AIFAS "Example Lata Mangeshkar": DOB 28-09-1929, TOB 22:44:59, Indore (22.72 N, 75.86 E); read as UTC+5:30. SE/Lahiri/mean node gives Lagna Ta 29.74° (AIFAS prints 29°43'), SU Vi 12.2, MO Cn 17.1, MA Li 1.9, ME Vi 30.0, JU Ta 23.5, VE Le 10.8, SA Sg 1.8, RA Ar 21.1, KE Li 21.1 | MD order **indirect** (Ta → 9th Cp even-footed): Ta 3, Ar 6, Pi 10, Aq 10 (co-lord RA: SA and RA each alone, so the tie goes to the higher degree, RA 21.1° > SA 1.8°), Cp 1, Sg 5, Sc 11 (MA and KE both in Li, 1 companion each, KE higher degree; both give 11), Li 10, Vi 12, Le 11, Cn 12, Ge 3 (Ge not printed) | **PUBLISHED** [AIFAS Example, "Char Dasha (Indirect order) … Taurus (3 yrs.) … Aries (6 yrs.) … Pisces (10 yrs.) … Aquarius (10 yrs.) (Count up to Rahu) … Capricorn (1 yr.) … Sagittarius (5 yrs.) … Scorpio (11 yrs.) … Libra (10 yrs.) … Virgo (12 yrs.) … Leo (11 yrs.) … Cancer (12 yrs.)"]. The reviewer's script reproduces all 11 printed values and the printed order. This is a second independent confirmation of the `knrao` algorithm, and its order agrees with §5.2 (no Ketu in the Lagna sign). |

Constructed edge cases (both variants unless noted; COMPUTED from §5.3):

| ID | Dasha sign | Placement | Expected years |
|---|---|---|---|
| CE-01 | Ar | MA in Ar | 12 |
| CE-02 | Ar | MA in Pi | 11 (forward count 12 − 1) |
| CE-03 | Ta | VE in Ge | 1 |
| CE-04 | Cn | MO in Ge | 1 (backward count 2 − 1) |
| CE-05 | Cn | MO in Le | 11 (backward count 12 − 1) |
| CE-06 | Sc | MA in Sc, KE in Sc | 12 |
| CE-07 | Sc | KE in Sc, MA in Ge | 7 (count to MA, forward Sc→Ge = 8, minus 1) |
| CE-08 | Aq | SA in Aq, RA in Le | 6 (count to RA, backward 7 − 1) |
| CE-09 | Vi | ME in Vi (own + exalted) | 12 (no +1) |
| CE-10 | Pi | JU in Cn (exalted) | knrao 8; bphs 9 |
| CE-11 | Li | VE in Vi (debilitated) | knrao 11; bphs 10 |
| CE-12 | Sg | JU in Cp (debilitated) | knrao 1; bphs 0 (zeroLength), second cycle 12 |
| CE-13 | Sc | MA in Ta alone at 5°, KE in Sg alone at 20° | knrao: tie on companions, KE higher degree → forward Sc→Sg 2 − 1 = 1. bphs: tie on companions (1 vs 1), modality dual (Sg) > fixed (Ta) → KE → 1 |
| CE-14 | Aq | SA in Ge with JU, RA in Cn with MO and VE | knrao: RA (2 companions > 1) → backward Aq→Cn 8 − 1 = 7 |

### 6.5 Vector count

Vimshottari 24 (incl. V-08b), Yogini 10, Ashtottari 13 + 12 applicability, Chara 12 (incl. C-12) + 14 edge cases. Total 85.

---------------------------------------------------------------------------------------------------

## 7. Kalachakra dasha — DEFERRED

BPHS 46.52-95 and ch. 49 and 64 describe Kalachakra (Savya/Apasavya chakras, Deha/Jiva, 9-sign sequences per pada, years SU 5, MO 21, MA 7, ME 9, JU 10, VE 16, SA 4, gati jumps). It is deferred for v1 because it is not fully citable from the texts read:

- The Sharma translation's pada lists contain evident corruptions. Example: BPHS 46.73-76, second pada of Rohini: "Kanya, Tula, Vrischik, Meen, Kumbh, Makar, Dhanu, **Vrischik and Vrischik**". A 9-sign sequence cannot repeat Vrischik twice at the end.
- The BPHS-S OCR tables are unreadable.
- The worked examples (Mrigashira pada 4; Krittika 1s4°50') are internally consistent but cover only 2 of 108 padas.

A complete spec would need PVR ch. 24 (pp. 289-312, "Kalachakra Dasa", full tables, readable in the PDF) and PVR's article https://www.vedicastrologer.org/articles/kc_dasas.pdf, cross-checked cell by cell against BPHS-S. That work belongs in a follow-up spec, `dashas-kalachakra.md`. Until then the UI must not show Kalachakra.

---------------------------------------------------------------------------------------------------

## 8. Open issues / UNVERIFIED summary

1. JHora defaults for: year length (PYJH evidence says mean sidereal 365.256364), Ashtottari AD start (PYJH says MD lord), Chara variant, Yogini deeper-level split. None of these were inspected in JHora itself.
2. Parashara's Light year length: UNVERIFIED (one web page claims 365.25).
3. The PD XIX.4 subdivision rule inside a true solar year (`trueSolarSidereal`): §1.2 uses longitude-proportional subdivision [IMPL].
4. Chara `knrao` equals K.N. Rao's own book: UNVERIFIED. Rests on AIFAS.
5. Chara second-cycle rule for `knrao` (default `twelveMinusFirst` is borrowed from PVR's Narayana dasa).
6. Chara PD order (recursive `adOrder`) [IMPL].
7. AIFAS Example 3 MD order contradicts its own stated rule (§5.9, C-02).
8. BPHS co-lord strength reading for the `bphs` variant (§5.3 steps 3-6) and the exaltation-clause reading ("Rasi with an exalted Grah" read as "lord exalted").
9. BPHS 46.23 paksha/day-night condition: Ashtottari (Santhanam) vs Shodashottari (Sharma).
10. Whether nodes count as "planets" in the co-lord companion counts [IMPL: counted].
11. The sidereal year constant 365.256363004 d is quoted from secondary references, not the Astronomical Almanac itself.
12. Kalachakra deferred (§7).
13. Yogini AD split: PYJH splits equally at the AD level and below, while this spec defaults to proportional (BPHS 51.1 by extension). Exposed as `yogini.subdivision`. JHora behaviour UNVERIFIED.
14. Node exaltation/debilitation in the `bphs` Chara variant (DISPUTED, §5.3): JHora's "Parasara's chara dasa" reportedly adjusts for Ketu; this spec does not.

---------------------------------------------------------------------------------------------------

## Review log

Adversarial review, 2026-12-06. Reviewer scripts are in `/private/tmp/claude-502/s/678853720157/scratchpad/research/dashrev/` (`v.py`…`v5.py`, `f.py`, `lata.py`; throwaway). They use pyswisseph, `resources/ephe`, Lahiri and the mean node, and were written independently of the researcher's scripts.

**Independently re-confirmed, no change:** V-01..V-07, V-09..V-14, V-16..V-21 (all MD/AD dates to 0.01 s, all 5-level running paths for sid/savana/julian/gregorian); Y-03..Y-10 including every Yogini MD/AD date; A-01..A-13 including every Ashtottari MD/AD date; AP-01..AP-12; C-01, C-03, C-04, C-09, CE-01..CE-14; the Chara gregorian/sid dates in C-02; the Amitabh chart positions (Lagna Aq 1.95°; at 14:00 IST the Lagna is Cp 14.03°). The Vimshottari, Yogini and Ashtottari lord/years tables were checked against the BPHS Sharma text (archive.org `ParasharaHoraSastra`, ch. 46 v. 12-22, 195-199; ch. 51 v. 1-6), and the Ashtottari 40° Saturn arc against PVR Table 39. PD XIX.4 and PVR §16.2 quotes were checked against the researcher's downloaded texts. PYJH constants (`sidereal_year = 365.256364  # From JHora`, `tropical_year = 365.242190`, `ashtottari_bhukthi_starts_from_dhasa_lord = True`) were confirmed from `alyssNitin/PyJHora` `const.py`.

**Changes made:**

1. **§2.3, V-22: shortest prana was wrong.** The spec said KE⁵ (7 y lord). The shortest Vimshottari lord is the Sun (6 y), so the shortest prana is SU⁵ = 6⁵/120⁴ = 3.75e-5 y = 0.013697 d = 19.72 min (sidereal year). Source: BPHS 46.15 years table; arithmetic by reviewer script.
2. **V-08: false claim about catching the divide-first bug.** The spec claimed 120/(360/27) = 8.999999999999998. In IEEE double it is exactly 9.0, and none of V-08's inputs distinguish `λ·27/360` from `λ/(360/27)`. Added **V-08b** (93.33333333333333, 186.66666666666666, 333.3333333333333), where divide-first gives the wrong nakshatra (6/13/24 instead of 7/14/25). Source: reviewer script `f.py` (exhaustive over k·40/3 literals and integer degrees).
3. **§1.2: PYJH-vs-spec sidereal constant drift misstated.** It said "0.1 s over 120 years". The correct figure is 9.96e-7 d/yr × 120 = 1.2e-4 d ≈ 10.3 s. Arithmetic.
4. **§1.2: `trueSolarSidereal` offset bound misstated.** It said "about ±2.5 days". Measured max |true return − mean| = 3.86 d at sub-year boundaries, because the equation-of-centre difference between birth and boundary can reach about 3.8°. Source: reviewer script `v4.py` (Newton on SE sidereal Sun).
5. **V-23(e): invariant claimed bit-exactness that does not hold.** MD boundaries are a running float sum, so 9 MDs span 120·yd only to about 2e-11 d. Changed to a 1e-9 d tolerance and specified the evaluation order `(elapsed × years) × yd`. Source: reviewer script `v5.py` (2000 random charts).
6. **§3 Yogini PYJH note was wrong.** PYJH `seed_lord = 0` is the Sun (Pingala), not Mangala, so Punarvasu → Pingala agrees with BPHS. The "discrepancy" note was removed. Source: PyJHora `yogini.py` (fetched 2026-12-06).
7. **§3 Yogini subdivision.** PYJH splits equally already at the AD level, not only at deeper levels as the spec said. Added the setting `yogini.subdivision` (`proportional` default | `equal`) so the alternative is exposed per GOALS. Source: PyJHora `yogini.py`.
8. **V-15: explanation of the PVR Ex. 50 discrepancy.** PVR's own rounded inputs give 2002-07-16 19:02 local, which matches "7 pm" exactly but one day later than printed. The Moon-difference hypothesis was kept only as an alternative, and the vector's binding tolerance was set to ±2 d. Source: PVR §16.2 Ex. 50 text plus reviewer arithmetic.
9. **§5.1 Chara AD direction wording.** "the MD sign's own direction" was ambiguous and contradicted the pseudo-code: Leo is even-footed yet its ADs run forward. It is reworded to the "9th from the MD sign" rule. Source: AIFAS ch. 7 Rules 1-2, Examples 1-2.
10. **§5.3: added a DISPUTED note on node dignity in the `bphs` variant,** citing PVR's 2005 blog post (JHora's "Parasara's chara dasa" subtracts a year for debilitated Ketu). The same post states "Sri KN Rao ignores this exception", which corroborates the `knrao` default of no exaltation/debilitation adjustment.
11. **§5.6: added the BPHS 51.5 citation** for the equal 1/12 split of rasi ADs and PDs (verified in the Sharma text).
12. **§4.2: clarified the Ashtottari `arc27` time-method balance** (frac := bhayat/bhabhog), per BPHS 46.21-22.
13. **§0.2: ΔT drift wording** changed from "under one minute per century" (false: about 66 s over 1900-2000) to the correct magnitude.
14. **§1.5:** 9 MDs (not 10) when `elapsed == 0`.
15. **Added C-12**, a second PUBLISHED Chara vector (AIFAS Lata Mangeshkar example). The `knrao` algorithm reproduces all 11 printed MD years and the printed indirect order. Vector count updated to 85.

**Not changed, still open:** the AIFAS Example 3 MD order conflict (§5.9), the K.N. Rao primary text (KNR not read; PVR's 2005 post and AIFAS both indicate no exaltation adjustment), and JHora defaults.

**Cross-check clarifications (N-version round 1, 2026-12-06):**

- **C1. §1.5 stop test: years, not float JD** (group `dashas-ext.chara.<len>`, 93 of 500 cases). The §1.5 sentence `endJdUt ≥ jdBirthUt + maxAgeYears × yearDays` was ambiguous at float precision. The Python oracle evaluated it on the float JD running sum. The TS engine evaluated it on the year offset from birth. In Chara the years from birth are integers, so cycle 2 often ends at exactly age 120. The float sum `start + years × yd` then lands 1-5 ulp below the limit, by 4.7e-10 to 2.3e-9 d. The JD test therefore emitted one extra cycle-2 MD starting at exactly age 120, or two when that MD had 0 years. Example: R0009, jd_ut 2443992.816252517, MD Pi cycle 2 (4 y) ends at 2487823.5798129947 < limit 2487823.579812997, and the oracle added Ar cycle 2 (1 y). On random integer sequences summing to 120, the float sum lands below the limit in 99.5% of draws (reviewer probe, 20,000 draws). Resolved in favour of the year test, which is now stated in §1.5. The reasons: (a) §1.5's own Vimshottari row and change 14 above require exactly 9 MDs when the 9th "ends exactly at the limit", which is a statement about exact years, not float sums. (b) Periods are half-open (§0.2), so an MD starting at exactly birth + 120 y lies wholly outside the 120-year window. (c) The year test is deterministic, while the JD test depends on the chart through rounding. Both implementations now use it: `src/engine/dasha/common.ts` `layoutMahadashas` already did, and `oracle/py/chara.py` and `oracle/py/dashas.py` were changed to match. The contract in `docs/ARCHITECTURE.md` was updated.
- **Zero-length Chara MD children** (group `dashas-ext.chara[*].sub.<len>`, 213 MDs in 169 of 500 cases). Every affected MD was a cycle-2 MD with 0 years (`twelveMinusFirst`: 12 − 12 = 0). The Python oracle gave it 12 zero-length ADs; the TS engine gave it none (`charaChildren` returned no children for a zero-length parent, citing the §5.4 "UI hides it" sentence). Example: R0000, jd_ut 2485883.4447737844, chara[14] = Pi cycle 2, 0 y, start = end = 2518391.261081139; oracle sub = 12 ADs Ar..Pi all at 2518391.261081139, TS sub = []. Resolved in favour of 12 zero-length ADs, now stated in §5.4: (a) §5.6 defines the ADs of every MD as `adOrder(P)` with boundaries `start + D·i/12`, with no exception for D = 0; (b) §5.4 says only that the UI hides the MD, which is a presentation rule, not a data-model rule; (c) `docs/ARCHITECTURE.md` ("Extension: dashas-ext", chara) already required "still has 12 (zero-length) ADs". The TS engine was changed (`src/engine/dasha/chara.ts` `charaChildren`; `src/engine/dasha/common.ts` `subdivide` sets every boundary of a zero-length parent to its start and flags the children `zeroLength`), and `src/engine/dump.ts` no longer special-cases zero-length MDs. The oracle already followed this reading.

**Implementation review (2026-12-06):**

- **R1. §1.2 `trueSolarSidereal` near the ends of the supported range.**
  - **Problem.** In this mode every boundary is an instant of the Sun ephemeris. The first MD starts up to about
    21 years before birth (Vimshottari, Venus), and the list runs `maxAgeYears` past birth. For births near either
    end of 1800-02-01..2399-11-30, some boundaries need the Sun outside the usable range (astro-core §1.3), and the
    whole chart failed with `DATE_OUT_OF_RANGE`.
  - **Rule.**
    - `instant(Y)` is undefined (null) when `t0 = jdBirthUt + Y × 365.256363004` is within 10 days of the
      usable range ends (`t0 − 10 < JD_UT_MIN` or `t0 + 10 > JD_UT_MAX`). The Newton root and iterates stay
      well inside ±10 d of `t0`. No substitute value is ever used.
    - A mahadasha with an undefined start or end is omitted, and the count of omitted MDs before and after the
      range is kept.
    - The tree carries a `DASHA_RANGE_LIMITED` warning, which names those counts and suggests another year
      length. The chart and every in-range period are unaffected.
    - An interior boundary of a kept MD is always in range. If one is undefined, that is an internal error.
    - The same applies to the lazy `expandDasha` path.
  - **Scope.** The other year lengths are linear and do not depend on the ephemeris.
  - **Implementation.** `makeTrueSolarInstant`, `layoutMahadashas` and `rangeLimitedWarning` in
    `src/engine/dasha/common.ts`, and `addTrueSolarWarning` in `vimshottari.ts`. Test:
    `test/regression/true-solar-dasha-range.test.ts`.
- **R2. Topocentric lazy expansion.** With `core.positions.topocentric = true`, the Sun used by
  `trueSolarSidereal` boundaries is topocentric. The lazy `expandDasha` request had no observer position, so the
  handler threw INTERNAL and no period below the eager levels could be opened. A geocentric fallback would not
  nest inside the eager periods either. `ExpandDashaRequest` now carries the chart's `geo`, and the lazy
  boundaries are bit-identical to an eager computation. It is required when topocentric is on, and the main process validates it. Implementation:
  `src/main/validate.ts`, `src/main/handlers.ts` and `src/renderer/src/components/Dasha.tsx`. Test:
  `test/regression/expand-dasha-topocentric.test.ts`.
