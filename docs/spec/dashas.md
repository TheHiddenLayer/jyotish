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
| SSB | E. Burgess (tr.), *Translation of the Sûrya-Siddhânta, a Text-book of Hindu Astronomy* (1860) | OCR read: archive.org item `in.ernet.dli.2015.96668`, file `2015.96668.Translation-Of-The-Surya-siddhanta_djvu.txt` (accessed 2026-12-07). Ch. I v. 29, 34, 37 and the comparative table of sidereal revolutions. |
| JT | Java SE 21 API documentation, `java.time.LocalDate` (`until`, `plusMonths`, `plusYears`) and `java.time.ZonedDateTime` (`plusYears`), docs.oracle.com; OpenJDK `LocalDate.java` source (`until`) | Read 2026-12-07. Used as the published reference for civil-calendar arithmetic (anniversaries, calendar differences, DST gap/overlap). Not astrology. |
| SCRIPT | Values computed by this spec's author | pyswisseph 2.10.03 (same SE 2.10 algorithms as npm `sweph` 2.10.4), SE files `resources/ephe`, `SIDM_LAHIRI`, `FLG_SWIEPH|FLG_SIDEREAL`, mean node. Scripts are in `$SCRATCH/research/dasha/`: `vim.py`, `vim2.py`, `run5.py` (Vimshottari), `ay.py`, `tl.py` (Ashtottari, Yogini, timelines), `chara.py`, `chara_test.py` (Chara), `tables.py` (tables in this file). These are throwaway files. The independent N-version implementation must re-derive them from this spec. |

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
- **Time base.** All dasha arithmetic uses Julian Day numbers in **UT** as float64 days: `jdEnd = jdStart + years × yearDays` for the linear year lengths. The two non-linear year lengths (`trueSolarSidereal`, §1.2.1; `calendarYear`, §1.2.2) map each boundary's offset in years from birth to an instant through `instant(Y)`. Local civil time is applied only for display (§1.6), and, under `calendarYear`, to find the birth anniversaries (§1.2.2). **[IMPL]** Classical texts count in civil days. UT days are mean solar days, which is the closest modern equivalent. TT would differ by the ΔT drift (about 66 s from 1900 to 2000; up to a few minutes over 120-year spans into the future), which is negligible against the dasha's sensitivity to Moon longitude (§1.3) but is avoided for clarity.
- All intervals are half-open `[start, end)`. At an exact boundary instant, the later period is running. **[IMPL]**

### 0.3 Settings introduced by this spec

| Key | Values (default first) | Section |
|---|---|---|
| `dasha.yearLength` | `"sidereal"` \| `"julian"` \| `"gregorian"` \| `"tropical"` \| `"savana"` \| `"suryaSiddhanta"` \| `"calendarYear"` \| `"trueSolarSidereal"` \| `"custom"` | §1.2 |
| `dasha.customYearDays` | number 300 … 400 (default 365.256363004), used only with `"custom"` (by any system whose effective year length is `"custom"`) | §1.2 |
| `dasha.balanceMethod` | `"longitude"` \| `"time"` | §1.3 |
| `dasha.displayTimeZone` | `"birthPlace"` \| `"system"` \| `"utc"` | §1.6 |
| `dasha.maxAgeYears` | integer 1 … 250 (default 120) | §1.5, §5.5 |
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
| `chara.yearLength` | `"inherit"` \| any `dasha.yearLength` value | §1.2.3, §5.8 |

Adding the values `suryaSiddhanta` and `calendarYear`, and the non-`inherit` values of `chara.yearLength`, changes no default and no stored value, so no settings upgrade or default-change notice is needed (settings `epochs.ts` rules: only added keys and changed defaults are recorded).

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
| `suryaSiddhanta` | 365.2587564814815 = 1577917828 / 4320000 (exact ratio, evaluated as that float64 division) | Sūrya Siddhānta sidereal year: civil days in a Mahāyuga divided by the Sun's revolutions in a Mahāyuga = 365 d 15 ghaṭī 31 pala 31 vipala 24 prativipala exactly (1 ghaṭī = 60 pala, also called vighaṭī or vināḍī; 1 pala = 60 vipala; 1 vipala = 60 prativipala) = 365 d 6 h 12 m 36.56 s | [VERIFIED SSB I.29] the revolutions of the Sun in an Age "are four million, three hundred and twenty thousand"; [VERIFIED SSB I.37] civil days in an Age: "one billion, five hundred and seventy-seven million, nine hundred and seventeen thousand, eight hundred and twenty-eight" (the OCR labels the verse "87"; the translator's cross-references place it at 37). Burgess's comparative table gives 365 d 6 h 12 m 36.6 s (OCR; the exact ratio is 36.56 s) and his note says "the sidereal year is about three minutes and a half too long". Plan text (PF E14) quoted 365.258756, a rounding of this ratio (0.0416 s per year, 4.99 s over 120 years); the exact ratio is used (§8 item 16). |
| `calendarYear` | civil: 365 or 366 d. `DashaTree.yearDays` reports 365.2425, used only to express fractions of a month as days (§1.7); it is not the length of a daśā year, so a surface that states the year length prints "civil calendar years" (`dashaYearModel`, src/shared/settings/dasha.ts), never 365.2425 d | One daśā year is one civil year in the chart's calendar zone: whole years from birth land on the birth anniversary at the birth wall time (29 Feb → 28 Feb in common years); a fraction of a year is scaled by the civil year that follows the last whole anniversary | [VERIFIED AIFAS Examples 1 and 3 and "Example Lata Mangeshkar"]: every printed Chara MD date is a calendar anniversary of the birth date ("11 10 1942 … 11 10 1951 … 11 10 1959 …"); NORTH-STAR §2.17. Algorithm §1.2.2. Of the year lengths, only this one reproduces all 34 printed dates of the three AIFAS examples (E14-CY-01..03, §5.8). |
| `custom` | `dasha.customYearDays` | user-defined | |

**Why sidereal is the default.** PD XIX.4 is the only classical statement found, and it defines the nakshatra-dasha year as the Sun's return to its natal sidereal position. The mean value of that return is the sidereal year. The available evidence (PYJH) says JHora uses the same constant. The mean year is chosen over the literal true return so that every implementation is a pure linear function of `jdBirthUt` and `λ_MO`. The literal true return is available as `trueSolarSidereal`. Its offset from the mean comes mainly from the Sun's equation of centre at the boundary minus that at birth (amplitude about 1.92° each, so up to about 3.8°). It is up to about ±3.9 days at sub-year boundaries [COMPUTED by reviewer: max 3.86 d over 20 random births × 30 years at 1/16-year steps]. Whole-year anniversaries differ from the mean by only minutes.

Over 120 years the alternatives move boundaries relative to `sidereal`: `gregorian` −1.67 d, `julian` −0.76 d, `tropical` −1.70 d, `suryaSiddhanta` +0.287 d, `savana` −630.8 d (about 1.73 years). The linear shifts accumulate as `(yearDays − 365.256363004) × elapsed years`. `calendarYear` is not linear: the N-th birthday (N ≤ 120, births 1800–2400) lies between 3.51 d before and 0.74 d after the `sidereal` boundary of the same N, and between 1.95 d before and 1.63 d after the `gregorian` one [COMPUTED: daily sweep of all birth dates 1800-01-01..2400-12-31 × N = 1..120, `$SCRATCH/e14/greg_miss_daily.py`].

#### 1.2.1 `trueSolarSidereal` algorithm [IMPL]
```
A(t) = unwrapped sidereal Sun longitude advance since birth
     = Σ signedDiff steps of λ_SU(t), a continuous function with A(jdBirthUt) = 0   (Sun never retrogrades)
instant(Y years relative to birth, Y may be negative) = the t with A(t) = 360 * Y
  solve by Newton: t ← t − (A(t) − 360Y) / λ̇_SU(t), start t0 = jdBirthUt + Y*365.256363004, stop |Δt| < 1e-7 d
```
In this mode every period boundary is an instant `instant(Y_b)`, where `Y_b` is that boundary's offset in years from birth under the linear model. Compute `Y_b` as in §1.1 in "years" units, then map each boundary through `instant()`. This mode is excluded from the N-version zero-mismatch gate. It is cross-checked only against an independent root finder, with tolerance 1e-5 d.

**Year offsets (both non-linear modes).** `Y_b` is computed exactly as the engine records it in `startYearsFromBirth` / `endYearsFromBirth`: the first MD starts at `Y = −(elapsed × years[L0])` for the nakshatra dashas (§1.4) and at `Y = 0` for Chara (§5.2); each MD ends at `startY + years` (running sum, §1.5); a child boundary is `parentStartY + (DY × cum) / total` with `DY = parentEndY − parentStartY` and `cum` the integer cumulative sum of §1.1 (Chara: `cum = i`, `total = 12`); the last child's end is the parent's end, and every boundary of a zero-length parent is the parent's start (§5.4). Only the mapping `Y → instant` differs between the modes.

#### 1.2.2 `calendarYear` algorithm [IMPL; rule from AIFAS, NORTH-STAR §2.17, PF E14 item 1]

A whole number of daśā years after birth is the birth wall time on the same calendar date (the birth anniversary) in the chart's calendar zone. A fraction of a year is a linear fraction of the civil year that follows the last whole anniversary ("scaled by the following civil year").

**Calendar zone `Z`.** The chart's civil zone, the zone `dasha.displayTimeZone = "birthPlace"` displays in (§1.6). One implementation, `chartWallZone(input, time)` in `src/shared/format.ts` (E14 fix round 3), which `dashaCalendarZone` uses; the renderer does not use it yet (see "Renderer under drift" below):
- the birthplace's clock `{kind: 'clock', segments}` (SCOPE rulings 9 and 11, 2026-12-08: "The daśā calendar-year boundaries of such charts follow the same clock") when the time resolution carries `birthplaceClock` (astro-core §4.4 LM-10 "Display of other dates": a chart entered in zone mode, a clock time, an iṣṭakāla or an unknown time, whose clock over time is not simply its IANA zone, i.e. an LMT-era birth, a birth at a territory birthplace (every Irish birthplace and Alsace-Moselle), or a birth whose shown instants, from the look-back bound of SCOPE ruling 13 on, reach the LMT era: an unknown time's window, an iṣṭakāla's sunrise, a daśā period begun before the birth (astro-core §4.4 LM-10 "Which charts"; the bound is the longest period any offered daśā can have begun before the birth, §1.4, exported as `MAX_PRE_BIRTH_PERIOD_YEARS` and `MAX_PRE_BIRTH_PERIOD_DAYS` from `src/engine/dasha/lookBack.ts`), the birth is resolved (`offsetMinutes` not null) and `input.timeMode` is neither `fixedOffset` nor `lmt` (those keep one clock for every instant: the user chose it). The segments (display §9.6.0) are read with `clockSegmentAt`: an instant takes the last segment whose start is null or at or before it. The engine's clock reads the offset used at birth at the birth itself (a pinned saved birth keeps its pinned offset, a reading chosen in a gap its offset: a fixed segment over the second on either side of the birth, astro-core §4.4 LM-10), so `o0` below is that offset and `A(n)` is the birth wall time on the anniversary date on the clock in force then. This case comes before the two below, the drift rule included: a drifted pin on such a chart is its birth segment. Vector E14-CY-12;
- the birth place's IANA zone (`place.tz`) when the chart is a zone chart, `input.timeMode` = `"zone"` or `"ishtakala"` (SCOPE ruling 13, 2026-12-08: an iṣṭakāla whose offset comes from the zone is a zone chart for rulings 9 and 11, its sunrise and later dates on the birthplace's clock, never the birth's one offset; Omaha 1883-11-18 under `zoneLmt` and Niort 1911-03-10, whose clocks changed between the sunrise and the birth, in `test/regression/chart-zone-lmt.test.ts`), the offset actually used at birth came from that zone's rules (time-resolution `offsetSource` ∈ {`iana`, `iana-choice`, `iana-zoneLmt`}) and, for a reopened chart with a pinned resolution (astro-core §4.7 ZR-4), today's zone rules still give that offset (`unpinned.drift` is not true);
- otherwise the fixed offset actually used at birth (`offsetMinutes` of the time resolution: birthplace LMT under `lmtPolicy = birthplaceLongitude`, LMT mode, a user/war-time-corrected offset, or a pinned offset that today's zone rules no longer give).

Why the drift case is fixed [IMPL, E14 fix round 1]: under drift the IANA zone reads the birth instant at another wall time than the one entered, and every anniversary moves with it. Measured: 1943-06-15 23:45 Kolkata pinned at +05:30 while the runtime's tzdata gives +06:30 for that date; with the IANA zone the Chara MDs started on 16 June at 00:45, a date after the entered birthday. With the pinned fixed offset they start on 15 June at 23:45. A gap birth resolved by the user's choice (`iana-choice`) also has an offset that differs from the zone's offset at its own instant, but it is not drift (`unpinned` absent, or present with `drift = false` when the pin repeats the choice); it keeps the IANA zone, whose reading of the instant is what clocks showed (02:30 EST in a spring-forward gap = 03:30 EDT).

Renderer under drift [E14 fix round 3; R2 #1]: the Daśā views take their `birthPlace` zone from the renderer's own copy of this rule (`src/renderer/src/model/time.ts` `chartZone`, owned by INT/U1), which has no drift clause, so under drift a view reads the engine's anniversaries in the IANA zone instead of `Z`. Measured: 1943-06-15 23:45 Kolkata pinned at +05:30 (the zone's rules give +06:30, war time 1942-09-01 – 1945-10-15) shows its first Chara MD start at 1943-06-16 00:45 instead of 1943-06-15 23:45; 2009-07-01 23:30 Dhaka pinned at +06:00 (rules +07:00, the 2009 DST of 2009-06-19 – 2009-12-31) shows 2009-07-02 00:30 instead of 2009-07-01 23:30. E14 fix round 4 adds a third case (the round-3 verifier's): 2015-07-04 23:30 America/New_York pinned at −05:00 while the rules give EDT, where every Chara MD start reads 23:30 on 4 July in `Z` and 00:30 on 5 July in the renderer (vector E14-ZONE-01). Anniversaries outside the war time or DST read the same in both zones. Until `chartZone` is built on `chartWallZone` (request to INT/U1, `docs/spec/redesign/E14.md` "Not for merge" item 4) the displayed start of these periods differs from §1.2.2 under drift; the engine's instants are unaffected. A chart with a birthplace clock is not affected: `chartZone` takes the clock first, as `chartWallZone` does (display §9.6.0, 2026-12-08). An iṣṭakāla whose offset came from the zone's rules is a zone chart in both copies (SCOPE ruling 13, 2026-12-08).

**`Z.birthUtcMs`** (optional; set when the time resolution has a `utcIso`): the birth's UTC millisecond, chosen so that its wall reading under the offset used at birth is exactly the entered wall time [IMPL, E14 fix round 2]:
- an entered clock time (`timeMode` ≠ `"ishtakala"`, `timeKnown` not false) whose `dateTime` is the wall time the resolution resolved: `birthUtcMs = wallMs(dateTime) − round(60000 × offsetMinutes)`, with `wallMs(dateTime)` the entered date and time as UTC-encoded ms (`dayIndex(y, m, d) × MS + ((h × 60 + min) × 60 + s) × 1000`) and `offsetMinutes` the time resolution's. `utcIso` is `wall − 60000 × offsetMinutes` cut to a whole millisecond (truncated or rounded), so for the resolved wall time the two never differ by more than 1 ms; "is the resolved wall time" is tested as exactly that, |`birthUtcMs` − ms of `utcIso`| ≤ 1;
- otherwise the millisecond of `utcIso`: an iṣṭakāla birth (its wall time is derived from the iṣṭakāla), an unknown time (its clock fields are ignored), and a resolution passed with an input whose `dateTime` is not its wall time. The last is legitimate: `computeChartAt(input, time)` needs only the civil date in `input.dateTime` (the cross-check runner, which has no `utcIso`; unknown-time candidate charts, whose `dateTime` is the date `D` with the candidate's time of day cut to the second).

Why not simply the millisecond of `utcIso`: an offset that is not a whole number of milliseconds (LMT at 4 min per degree, a user offset such as +05:21:10.3) makes `wall − offset` fall between two milliseconds, and `utcIso` cuts it. Read back with the offset rounded to whole ms (`offMs`, display §9.6.0) it gave the entered wall time ± 1 ms: after 1970 Date truncation reads 1 ms early, which the truncating display shows as the previous second, minute and, for a midnight birth, date. Measured (E14 fix round 2): 1990-06-15 15:00 LMT at 70.2469882° E (offset 280.9879528 min = 16 859 277.168 ms, `utcIso` …10:19:00.722Z) showed every Chara MD at 14:59:59; 1981-03-01 00:00 LMT at the same place showed every one on 28 Feb at 23:59:59 (on 28 Feb also in leap years); in the test sweep (`test/dasha/calendarYear.test.ts`: 120 longitudes 68–97.5° E, 8 LMT births and one birthplace-LMT birth) 186 of the 360 charts whose UTC instant is after 1970 were 1 ms early and 342 of the 720 earlier ones 1 ms late (Date truncates toward zero, i.e. up before 1970: harmless to the eye, wrong to the millisecond). For an offset in whole seconds (every IANA offset) the two definitions give the same number. For an iṣṭakāla birth the derived wall time has no entered millisecond; `utcIso` is rounded to the nearest ms (astro-core IK-8), so its anniversaries read the derived wall time within 1 ms (§8 item 20).

`Z` does not depend on `dasha.displayTimeZone` or `display.format.timeZone`. Dates are proleptic Gregorian (the app's only input calendar; Julian-calendar input is deferred, SCOPE). Zone offsets come through the tz seam (`src/shared/tz`, `zoneOffsetMinutes`). For instants after the zone rules' last explicit transition, the zone's current rules apply (as in §1.6). The mode never needs the ephemeris, so `instant(Y)` is never undefined (R1 does not apply).

```
MS = 86400000                                       // ms per day
offMs(u)      = offset of Z at the UTC instant u (integer ms since 1970-01-01T00:00Z), integer ms east of UTC:
                IANA:  round(60000 × zoneOffsetMinutes(zone, u))     // tz offsets are whole seconds; round removes float noise
                fixed: round(60000 × offsetMinutes)                  // constant
                clock: offMs of clockSegmentAt(segments, u)         // its segment at u: a zone (IANA) or a fixed offset
dayIndex(y,m,d) = days from 1970-01-01 to (y,m,d), proleptic Gregorian, integer (e.g. Hinnant's days_from_civil)
civil(D)        = the inverse of dayIndex
leap(y)         = (y mod 4 = 0 and y mod 100 ≠ 0) or y mod 400 = 0

// Birth wall time, computed once per tree
uJ = floor((jdBirthUt − 2440587.5) × MS + 0.5)     // nearest ms: removes the ~40 µs float noise of a JD near 2.4e6
u0 = Z.birthUtcMs if Z carries it, else uJ          // the birth's UTC millisecond (Z.birthUtcMs above; "UT1 and UTC" below)
     INVALID_INPUT if |u0 − uJ| > 2000              // different births: |UT1 − UTC| stays under about 1 s (below)
o0 = offMs(u0)
w0 = u0 + o0                                        // wall time as UTC-encoded ms
D0 = floor(w0 / MS);  t0 = w0 − D0 × MS             // wall day index; ms into the wall day (0 ≤ t0 < MS)
(y0, m0, d0) = civil(D0)
B  = 2440587.5 + Z.birthUtcMs / MS  if Z carries it  // the birth's UTC millisecond as a JD (one division, one addition)
     jdBirthUt                      otherwise

// Anniversary n (integer, any sign; n < 0 = before birth, needed for the first nakshatra-dasha MD)
A(0) = jdBirthUt                                    // exactly, never recomputed
for n ≠ 0:
   y = y0 + n;  m = m0;  d = d0
   if m = 2 and d = 29 and not leap(y): d = 28      // 29 Feb birth: 28 Feb in common years
   Dn = dayIndex(y, m, d)
   L  = Dn × MS + t0                                // the birth wall time on that date, UTC-encoded
   O  = { offMs(L + k × 3600000) : k = −36 … 36 }    // every offset in force within ±36 h of L
   V  = [ o ∈ O : offMs(L − o) = o ]                // offsets under which the wall time L exists
   if V is not empty:                               // 1 element normally; 2 in a DST overlap
        oStar = o0 if o0 ∈ V else max(V)            // overlap: keep the birth offset if possible, else the earlier offset
   else:                                            // L falls in a DST gap
        oStar = offMs(L − max(O))                   // the offset before the transition: the wall time moves forward by the gap
   A(n) = (B + (Dn − D0)) + (o0 − oStar) / MS     // evaluate in this order, float64

instant(Y):  n = floor(Y);  f = Y − n
             return A(n)                                if f = 0
             return A(n) + f × (A(n + 1) − A(n))        otherwise   // evaluate exactly in this form
```

Notes [IMPL]:
- **Overlap and gap.** The rule is java.time's `ZonedDateTime.plusYears`: "if the local date-time is in an overlap, then the offset will be retained if possible, otherwise the earlier offset will be used. If in a gap, the local date-time will be adjusted forward by the length of the gap" [VERIFIED JT, `ZonedDateTime.plusYears`]. In an overlap the earlier offset is the larger one (the offset before the clocks went back), hence `max(V)`. In a gap `L − max(O)` is an instant before the transition, so `oStar` is the pre-transition offset and the instant `L − oStar` reads, after the transition, as the birth wall time plus the gap. Vectors E14-CY-04 (gap), E14-CY-05 (overlap).
- **29 February** follows java.time `LocalDate.plusYears`: "2008-02-29 (leap year) plus one year would result in the invalid date 2009-02-29 (standard year). Instead of returning an invalid result, the last valid day of the month, 2009-02-28, is selected instead" [VERIFIED JT] and NORTH-STAR §2.17 (★ 28 Feb). Some jurisdictions use 1 March as a leapling's legal birthday (§8 item 17). Vector E14-CY-07.
- **Birthplace clock.** A clock is read like an IANA zone (its `O`, `V` and `oStar` from `offMs`); a clock change between the birth and an anniversary moves the anniversary's UTC instant by the offset difference, so that its wall time on the clock then is the birth wall time. Belfast 1900-03-10 06:00 (Dublin Mean Time −0:25:21, 06:25:21Z): `A(20)` = 1920-03-10 06:00 GMT = 06:00:00Z, where the birth's fixed offset gave 06:25:21Z; Strasbourg 1900-06-01 12:00 (German time +1:00): `A(17)` = 1917-06-01 12:00 CEST = 10:00Z, `A(25)` = 1925-06-01 12:00 WEST (Europe/Paris) = 11:00Z [zdump -v Europe/Dublin, Europe/London, Europe/Berlin, Europe/Paris]. Vector E14-CY-12.
- **Fixed zones** give `oStar = o0`, so `A(n) = B + (Dn − D0)` exactly (an integer number of days after `B`; `B = jdBirthUt` when Z carries no `birthUtcMs`), bit-identical across float64 implementations.
- **Monotone.** Consecutive anniversaries are 365 or 366 civil days apart, offsets differ by far less than a day and `B − A(0)` is under 2 s, so `A` is strictly increasing and the boundaries of §1.1 keep their order; children still tile their parent exactly (the last child's end is the parent's end).
- **Display.** With the default display zone (§1.6 `birthPlace` = `Z`) and the display rule of display §9.6.0 (nearest millisecond, the JD read as UTC), every boundary at a whole-year offset n ≠ 0 prints on the birth date's anniversary at exactly the birth wall time, to the millisecond (moved forward by the gap length in a DST gap), when Z carries `birthUtcMs`: `instantMs(A(n)) + offMs = birthUtcMs + (Dn − D0) × MS + o0 = w0 + (Dn − D0) × MS`, and `w0` is the entered wall time by the definition of `birthUtcMs`, also for an offset with a fraction of a millisecond (LMT). Chara MD boundaries are always at whole years. The first Chara MD starts at `A(0) = jdBirthUt`, the birth instant itself, and so do its first AD and, with `chara.levels = 3`, the first PD of that AD (under every year length). That instant is UT1 and reads up to |UT1 − UTC| off as UTC (1981-03-01 00:00 IST reads 1981-02-28 23:59:59.673), so a view must show such a start from the entered wall time; `startJdUt === jdBirthUt` (exact) identifies it. The renderer does not do this yet (display §9.6.5 item 6, request to S4/U4).
- **UT1 and UTC [IMPL, E14 implementation; anchoring changed in E14 fix round 1].** The engine's `jdBirthUt` is UT1 (SE `swe_utc_to_jd`, astro-core §4.1), while every view reads a JD as UTC (display §9.6.0). |UT1 − UTC| is 0 before 1972 and under 0.9 s while SE has measured values (at most 0.81 s, sampled twice a month 1972–2025); after the last of them SE extrapolates ΔT, so the difference grows until it reaches about 1 s and then drops to 0, as SE then reads UTC as UT1 (bundled SE 2.10.04: −0.98 s in July 2030, at most 1.0007 s on 2030-08-07, 0 from 2030-08-08; pyswisseph 2.10.03: at most 1.000 s on 2033-09-16) [E14 fix round 3, measured; R2 #3]. The 2000 ms guard on |u0 − uJ| above leaves about 1 s for that. Two consequences, both fixed by the birth's UTC millisecond `birthUtcMs` (from the entered wall time and the offset used, else the time resolution's `utcIso`; see `Z.birthUtcMs` above), which the calendar zone carries:
  - *The birth date.* Reading the birth wall date from UT1 puts a birth entered within |UT1 − UTC| after local midnight on the previous date, and every anniversary moves with it: 1981-03-01 00:00:00 IST has UT1 − UTC = −0.33 s, its UT1 reads 1981-02-28 23:59:59.67, and `A(3)` would fall on 28 Feb 1984 instead of 1 Mar 1984. Hence `u0 = birthUtcMs`.
  - *The displayed wall time.* With `A(n) = jdBirthUt + whole days`, an anniversary carries the birth's UT1 − UTC into the UTC reading: 30 of 54 births at 15:00:00 IST on 15 June 1972–2025 displayed their anniversaries at 14:59 (e.g. 2015, UT1 − UTC = −0.657 s: 2020-06-15 14:59:59.343), and the midnight birth above displayed every MD start on 28 or 29 February at 23:59:59.673. Hence `B`: for n ≠ 0 the anniversary is based on the birth's UTC millisecond, so its UTC reading is exactly the birth wall time. An anniversary is a civil instant ("the birth time on the birthday"), so its UTC reading is the one that must be exact; as a UT1 instant it is off by that date's UT1 − UTC (up to about 1 s), which no boundary depends on.
  `A(0)` stays `jdBirthUt`, so the birth instant lies in the first period and a lookup at the birth instant finds it. A JD of `instant(Y)` for 0 < Y < 1 interpolates between the two frames (a sub-second difference across a year). Cases without `utcIso` (the fixed-offset cross-check cases, unknown-time working moments) carry no `birthUtcMs`; for them `B = jdBirthUt` and nothing changes. Vectors: E14-CY-08 (date), E14-CY-10 (wall time, three post-1972 births with UT1 − UTC −0.33 s, −0.66 s and +0.54 s).
- **Where `Z` comes from at run time.** `dashaCalendarZone(input, time)` (`src/engine/dasha/calendarYear.ts`) builds it from the chart input and its time resolution by the rule above (`chartWallZone`, including the pinned-drift case; `INVALID_INPUT` when the time is not resolved), adding `birthUtcMs` by the rule above when `utcIso` is set (the oracle's `chart_calendar_zone` in `oracle/py/dashas.py` is the same rule). The tree records `calendarZone` (`{kind: 'iana', zone, birthUtcMs?} | {kind: 'fixed', offsetMinutes, birthUtcMs?} | {kind: 'clock', segments, birthUtcMs?}`) when its effective year length is `calendarYear`, and only then; lazy expansion (§2.4: `ExpandDashaRequest.calendarZone`) and `dashaAt` (§2.5) take it from there, so a lazily generated child is bit-identical to an eager one. Building a `calendarYear` tree without `Z`, with an unknown IANA zone, or with a fixed offset that is not finite or not under 24 h is `INVALID_INPUT`; so is a clock with no segment or more than 256 (`MAX_CLOCK_SEGMENTS`), whose first segment does not start at null or whose later starts are not safe integers in non-decreasing order, or with a segment that is not a known IANA zone or a fixed offset under 24 h (the main process's request validator checks each segment's shape, the engine the order and the zones).
- **Warning.** Every `calendarYear` tree carries the info warning `UNVERIFIED_RULE` (source `dashas §1.2.2, §8 item 15`): its whole-year boundaries are verified against AIFAS, its sub-year boundaries are not.
- **N-version check.** The oracle receives `Z` as a case input: a fixed offset, or the IANA zone's offset history over the span needed (an initial offset plus `[utcMs, offsetMs]` transitions, exported from the same zone rules the TS side uses), so that the two sides never compare two different tzdata versions; a clock as its segments, each zone segment with that history. Gate: bit-identical for fixed zones; |Δ| ≤ 1e-6 d otherwise (expected 0).
- `DashaTree.yearDays` is reported as 365.2425 (the mean Gregorian year) for display (§1.7) only; no boundary uses it.

Vectors: E14-CY-01..12 (§6.6).

#### 1.2.3 Per-system year length for Chara (`chara.yearLength`)

`chara.yearLength = "inherit"` (DEFAULT) uses `dasha.yearLength`; any other value replaces it for Chara dasha only (Vimśottarī, Yoginī and Aṣṭottarī always use `dasha.yearLength`). `"custom"` uses `dasha.customYearDays`; `"trueSolarSidereal"` follows §1.2.1 including R1; `"calendarYear"` follows §1.2.2. The Chara tree reports the effective `yearLength` and `yearDays`, never `"inherit"`.

Why a separate key: practitioners pair different year lengths with different dasha families. PVR uses savana years "with nakshatra dasas" [VERIFIED PVR §16.2] but recommends "True tropical solar years" for his Chara dasa [VERIFIED PVR-CD], and the AIFAS (K.N. Rao school) Chara tables run on calendar anniversaries [VERIFIED AIFAS Examples 1, 3, Lata] while the same book does AD/PD arithmetic in 360-day years (§5.8). The default stays `"inherit"`, so existing charts are unchanged. Vector E14-YL-02.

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
**A birth at the end of the arc [IMPL].** The janma nakṣatra is read from λ_MO at the birth, so λ_MO(jdBirthUt) < b,
the arc's end. When the Moon is within float resolution of b, the egress root can still round onto jdBirthUt itself.
Example: cross-check case R0022 (seed 4242; jd_ut 2474968.284995602, lat 39.950042810769546, lon −89.1033168659466, ΔT
0.0009218955301240456 d) under `time`, its trial chart at −20 525 361 ms (BT6, docs/spec/redesign/IC.md §10): egress =
jdBirthUt = 2474968.0474335533. Then `elapsed = 1`: the first lord's balance is 0, and its first MD, generated at full
length from `mdNominalStart` (§1.4), ends at the birth. In the same way an ingress root at or just after the birth
gives `elapsed = 0`. The engine accepts either root up to 1e-6 d on the wrong side of the birth and clamps `elapsed`
to [0, 1]. Roots that do not bracket the birth within that slack, or that lie 1.5 d or more from it, are an internal
error. The oracle's `time_elapsed` returns the quotient unclamped, so the two can differ only inside the slack.
The two methods differ because the Moon's speed varies within a nakshatra. The difference was measured at **−7.41 d** (PVR Ex. 50 chart) and **−8.93 d** (Amitabh chart) on the first-MD end date (§6.1, V-16) [COMPUTED].

[VERIFIED PD XIX.3] gives a third, historical, method: "Ghatikas still to be traversed … multiply by the years … divide the product by 60". This assumes every nakshatra lasts 60 ghatikas. It is a hand-calculation approximation and is **not implemented**.

**Sensitivity [COMPUTED].** 1″ of Moon longitude moves every boundary by `firstLordYears × yearDays / 48000` days (13°20' = 48000″), which is 0.1522 d (3.65 h) for Venus (20 y) and 0.0457 d (1.10 h) for Sun (6 y). N-version comparisons must therefore feed both implementations the identical `λ_MO` (float64 bits). The JPL cross-check of `λ_MO` (< 2″, GOALS) bounds date errors against ground truth to below 7.3 h.

### 1.4 First period, periods before birth

[VERIFIED PVR §16.3] "In the case of the first dasa, we don't divide the remainder at birth … Instead, we divide the complete duration of the first dasa … into 9 antardasas. So a few antardasas may be over before birth and only a few antardasas may be left at birth."

```
mdNominalStart = jdBirthUt − elapsed × years[firstLord] × yearDays
```
The first MD is generated at full length from `mdNominalStart`. Sub-periods that end on or before `jdBirthUt` are flagged `beforeBirth` and are greyed out in the UI, not dropped.

**Look-back bound (SCOPE ruling 13, 2026-12-08) [IMPL].** Since `elapsed ≤ 1` (§1.3), no first MD of a nakṣatra daśā starts more than its lord's full years before the birth, and Chara starts at the birth (§5.2), so no period of any offered daśā begins more than the longest MD of the three tables before the birth: Aṣṭottarī's Venus, 21 years (Vimśottarī's longest is Venus 20, Yoginī's Saṅkaṭā 8). `src/engine/dasha/lookBack.ts` derives it from the tables (`VIM_YEARS`, `YOGINI`, `ASH_YEARS`), never as a typed literal: `MAX_PRE_BIRTH_PERIOD_YEARS` = 21 daśā years, and `MAX_PRE_BIRTH_PERIOD_DAYS` = that times the longest year any `dasha.yearLength` can have, whatever the chart's settings: `custom` at the schema's 400 days (§0.3; a leap civil year of `calendarYear` has 366, a true solar return the sidereal year within `TRUE_SOLAR_MARGIN_DAYS`), 8400 days, about 23 Gregorian years. The presence test of a chart's birthplace clock (astro-core §4.4 LM-10 "Which charts"; `withBirthplaceClock` / `shownSpan` in `src/engine/time/birthplaceClock.ts`, called by `resolveChartTime` in `src/engine/chart.ts`; it imports `MAX_PRE_BIRTH_PERIOD_DAYS`, so there is one derivation) reaches back this far before the birth, which also covers the birth day's sunrise and the start of its tithi and nakṣatra (about 27 h at most). Vectors: `test/dasha/lookBack.test.ts` (the tables' values; every first period of the four systems under four year lengths, the Moon every half degree, starts within the bound, and Aṣṭottarī under the 400-day year comes within 2 % of it).

### 1.5 How many periods to generate

The timeline is generated until `endJdUt ≥ jdBirthUt + dasha.maxAgeYears × yearDays` (default 120). Cycles repeat as needed. **[IMPL]** BPHS 46.14 ties the 120-year total to the Kali-yuga lifespan, so 120 is the natural default.

**Evaluating the stop test (Review log, cross-check clarification C1).** The test is evaluated on the period's end offset in years from birth, not on the float JD sum: stop after the first MD with `endYears ≥ dasha.maxAgeYears`, where `endYears = startYears + Σ years` is a running sum in years. `startYears = −(elapsed × years[first])` for the nakshatra dashas (§1.4, §2.2) and `0` for Chara (§5.2). For Chara (integer years from birth) and for nakshatra dashas with `elapsed == 0` this sum is exact. A period whose exact end is age `maxAgeYears` therefore stops the list. No further period is emitted that would start at exactly age `maxAgeYears`, i.e. outside the half-open window `[birth, birth + maxAgeYears)`. The float JD running sum `start + years × yd` misses `jdBirthUt + maxAgeYears × yd` by a few ulp in either direction (for Chara it lands below in about 99.5% of charts), so a JD comparison would add a spurious period depending on the chart. JD boundaries are still computed as the running float sum. Only the stop decision uses years. The same rule applies to the Chara cycle gates in §5.5: cycle 2 is generated iff `Σ years₁ < maxAgeYears`, and each further cycle iff the previous cycle ended before `maxAgeYears`.

| System | Periods generated with defaults |
|---|---|
| Vimshottari | 10 MDs: the 9 lords from `mdNominalStart`, then the first lord again, because its pre-birth `elapsed` part is needed to reach age 120 (exactly 9 MDs when `elapsed == 0`, since the 9th then ends exactly at the limit) |
| Yogini | 36-year cycles repeated |
| Ashtottari | 108-year cycle plus repeats |
| Chara | cycle 1, then cycle 2 per §5.5 (cycles 3, 4, … only when `maxAgeYears` exceeds the first two cycles, §5.5) |

### 1.6 Display time zone

Boundaries are stored as JD UT. For display they are converted with the astro-core §4 pipeline (UT → civil time via IANA tz history) to the zone selected by `dasha.displayTimeZone`. The default `"birthPlace"` uses the chart's civil zone (the calendar zone `Z` of §1.2.2): the birthplace's clock when the chart carries one (SCOPE rulings 9, 11 and 13: a chart entered in zone mode, a clock time, an iṣṭakāla or an unknown time, that is an LMT-era birth, a territory birthplace, or a birth whose shown instants, from the look-back bound of SCOPE ruling 13 on, reach the LMT era: an unknown time's window, an iṣṭakāla's sunrise, a daśā period begun before the birth; each instant shown on the clock the birthplace kept then, display §9.6.0); else, for a clock time or an iṣṭakāla in zone mode (SCOPE ruling 13), the birth place's IANA zone when the birth offset came from that zone's rules (offset source `iana`, `iana-choice`, `iana-zoneLmt`) and is not a pinned offset that today's rules no longer give (`unpinned.drift`), with DST applied per instant; otherwise the fixed offset the birth time was resolved with (LMT, user offset, drifted pin). `"system"` uses the computer's zone and `"utc"` UTC. Future instants beyond the tzdb's last rule use the zone's current rules. Wall times are taken from the instant rounded to the nearest millisecond, then truncated to the displayed unit (display §9.6.0). [IMPL; the rule is `chartWallZone` in `src/shared/format.ts`. The renderer's `dashaZone` (components/Dasha.tsx, through model/time.ts `chartZone`) has its own copy without the drift clause (§1.2.2 "Renderer under drift"); E14 fix round 3 corrected the earlier claim that it already does this. It takes the birthplace clock first, as `chartWallZone` does (2026-12-08); the Daśā view's "Times" fact names the clock's zone when the tree and today lie in one segment, else reads "Times on the birthplace clock", its clocks in the title. A pinned saved birth's own second on its pinned offset (the engine's birth segment, astro-core §4.4 LM-10, `BIRTH_SEGMENT_MS`) is no clock the birthplace kept: the title leaves it out and merges its neighbours, and the one-segment test does not count it as a change of clock (SCOPE ruling 13; `keptClockSegments`, display §9.6.0)]

### 1.7 Duration display (Y-M-D)

[IMPL] Every daśā duration (a period's length, the balance at birth) is shown in **daśā years** of the tree's year length, split into years, months of `Y/12` days and days, by display §9.6.1 (`ymdFromYears`). The input is the **nominal length in years**, never a JD difference:
- a period: `L = endYearsFromBirth − startYearsFromBirth` (the engine's own year offsets, §1.2 "Year offsets");
- the balance at birth: `L = balanceYears`;
- `Y = DashaTree.yearDays` (for `calendarYear` 365.2425, for `trueSolarSidereal` 365.256363004: under these two modes `Y` only converts the fraction of a month to days).

The one call for a period is `formatDashaPeriodDuration(p, tree.yearDays)` (display §9.6.1), which reads `L` and the elapsed days from the period itself; the days-based helpers (`formatPeriodDuration`, `formatDurationYmd`, `durationYmd`) are deprecated for daśā periods. So a period of a whole number of years prints `Ny 0m 0d` under every year length, including the two non-linear ones, whose actual spans in days vary (an MD of 20 calendar years is 7304 or 7305 civil days). The exact start and end instants are authoritative and are always shown alongside. Periods under one day switch to clock units from the actual elapsed time (display §9.6.1).

```
Lp = L + 1e-6 / Y;  y = floor(Lp);  r = (Lp − y) × 12;  m = floor(r);  f = (r − m) × (Y / 12);  d = floor(f);  fd = f − d
```
With `savana` this is the classical 12 × 30-day convention. Optionally, under `savana`, the day fraction `fd` is also shown as ghaṭī (1/60 day) and pala (1/60 ghaṭī), truncated: `gh = floor(fd × 60)`, `pa = floor((fd × 60 − gh) × 60)`.
Checks [PUBLISHED, E14-DUR-03/04]: PVR Ex. 50, B = 2.24875 → `2y 2m 29d`, fd = 0.550001 → 33 gh 0 pa; PVR prints "2 years 2 months 29 days 33 ghatis". BPHS-S 46.16 balance 0.14897787734528142 y → `0y 1m 23d 37 gh 55 pa`, printed "0/1/23/37/55". The same source's expired part 6.851022122654719 y → `6y 10m 6d 22 gh 4 pa` (4.67 truncated); Santhanam prints "6/10/6/22/5", rounding the last unit. This spec truncates, like every other displayed value. Period start and end are always shown as calendar dates. Date strings are truncated (floor), never rounded.

### 1.8 Seed sensitivity (`dashaSeedSensitivity`)

How far the dasha dates move per minute of birth time, from the true balance span of the seed (plan E14, D24: one engine implementation; the renderer only formats it). Reported as `DashaTree.seedSensitivity` for Vimśottarī, Yoginī and Aṣṭottarī; `null` for Chara (its MDs start at birth and depend on signs, not on a balance).

[VERIFIED PVR §32.2.2, p. 425] "Moon stays in the nakshatra for about 24x60 minutes (24 hours) and the error in the fraction of Moon's constellation that is yet to be traversed is m/(24x60). The error in the number of days of dasa left is nx360xm/(24x60) = (n x m)/4. If we add m minutes to the birthtime, we should subtract (n x m)/4 days from dasa dates and vice versa." [VERIFIED PVR §16.7] "an error of 5 minutes in the birthtime results in an error of 5x20/4 = 25 days in dasas (this is approximate)". PVR's rule assumes a 24-hour nakshatra and savana years. This spec uses the chart's own seed speed and span and the tree's own year model:

```
E    = endJdUt of the MD that contains jdBirthUt (the first MD); Y_E = its endYearsFromBirth = (1 − elapsed) × n
n    = full years of the first lord (VIM_YEARS[L0], the Yogini's years, ASH_YEARS[L])
edot = d(elapsed)/d(birth time), per day:
       balanceMethod = longitude (and every lagna seed):  edot = λdot / spanDeg
          vimshottari, yogini:                       spanDeg = 40/3                       basis 'nakshatra'
          ashtottari arc27, and bphs28Abhijit outside the Saturn group:
                                                     spanDeg = c × 40/3  (c = 3 or 4)      basis 'ashtottariGroup'
          ashtottari bphs28Abhijit, Saturn group:    spanDeg = 4 × (b[j+1] − b[j])         basis 'abhijitPart'
       balanceMethod = time (Moon seed):               edot = 1 / spanDays
          vimshottari, yogini:                       spanDays = egress − ingress (bhabhog, §1.3)    basis 'nakshatra'
          ashtottari arc27 (and outside the Saturn group): spanDays = c × bhabhog                    basis 'ashtottariGroup'
          ashtottari bphs28Abhijit, Saturn group:    spanDays = 4 × (part egress − part ingress)   basis 'abhijitPart'
λdot = seed speed, degrees per day:
          Moon seed:  the sidereal Moon longitude speed at birth from the same SE call that gave λ_MO
                      (SEFLG_SPEED; topocentric when core.positions.topocentric is on)
          Lagna seed: signedDiff(λ_LAGNA(jdBirthUt + 60 s), λ_LAGNA(jdBirthUt − 60 s)) / (120 / 86400)
(a, ydEff) from the effective year length:
          linear (sidereal, julian, gregorian, tropical, savana, suryaSiddhanta, custom):  a = 1,  ydEff = yearDays
          calendarYear (§1.2.2):  k = ceil(Y_E) − 1;  a = 1,  ydEff = A(k + 1) − A(k)
          trueSolarSidereal (§1.2.1):  a = λdot_SU(jdBirthUt) / λdot_SU(E),  ydEff = 360 / λdot_SU(E)
daysPerMinute = (a − edot × n × ydEff) / 1440      // signed: negative = a later birth time moves the dates earlier
```

Derivation: in the linear modes `E = jdBirthUt + (1 − elapsed) × n × yd`, so `dE/dt = 1 − edot × n × yd` per day of birth-time shift. Every other boundary of a linear tree is `E` plus a constant, so the whole timeline moves by the same amount. Under `calendarYear` the anniversaries move with the birth instant (`a = 1`) and the year offset `Y_E` moves at `−edot × n` years per day across the civil year that contains the boundary approached from below (`k = ceil(Y_E) − 1`, the side a later birth moves it to). Under `trueSolarSidereal` the boundary satisfies `λ_SU(E) − λ_SU(birth) = 360 × Y_E`. In the two non-linear modes the shift of other boundaries differs slightly; only the first-MD end is reported.

`null` also when `E` is undefined (`trueSolarSidereal`, R1: the first MD is omitted), and when the seed speed is unavailable: the engine was given no ephemeris, or the Lagna seed has no observer position (no Lagna function). The engine passes both when it builds a chart (`seDashaEphemeris(settings, geo)`), so a chart's nakshatra-dasha trees always carry the value. Under the Lagna seed the balance is always by longitude (§2.6), so `method` is `longitude` there.

Output (`DashaSeedSensitivity`, replacing the free-text `basis`):
```
{ system, daysPerMinute, basis: 'nakshatra' | 'ashtottariGroup' | 'abhijitPart', method: 'longitude' | 'time',
  seed: 'moon' | 'lagna', spanDeg: number | null (longitude method), spanDays: number | null (time method),
  seedSpeedDegPerDay: λdot (Moon or Lagna speed, reported for both methods), firstLordYears: n, yearDaysEff: ydEff,
  measuredAt: E }
```

Check against PVR [E14-SENS-01, PUBLISHED]: with PVR's assumptions (a 24-hour nakshatra, so `edot = 1` per day; savana `ydEff = 360`) the formula gives `(1 − 360n)/1440` days per minute: n = 20 → −4.99931 (PVR: subtract 5 days per minute, "10 days" for 2 minutes); n = 10 → −2.49931 (PVR: "10x2/4 = 5 days" for 2 minutes). The `+1/1440` term is the birth instant's own shift, which PVR's approximation omits. For a real chart the Moon's sidereal speed (11.760° to 15.395° per day over 1900–2100 [COMPUTED, SE, 6-hour steps]) makes the true rate differ from PVR's `n/4` by −11.8% to +15.5% (savana).

Test [IMPL, plan E14]: for each of the three nakshatra systems, both balance methods, the Moon and Lagna seeds and every year length, build the tree at `jdBirthUt ± 60 s` with all other inputs equal; the finite difference `(E(+60 s) − E(−60 s)) / 2` (days per minute) must be within 2% of `daysPerMinute`. Skip a chart when the seed changes nakshatra, Aṣṭottarī group or Abhijit part within ±60 s, or (calendarYear) when the birth wall date or zone offset changes within ±60 s.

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

### 2.5 Running-period lookup (`dashaAt`, all four systems)

The engine's single implementation of "which periods run at instant t" (plan E14; D24: the renderer never searches the tree itself). It applies to every system's tree, Vimśottarī, Yoginī, Aṣṭottarī and Chara alike.

```
dashaAt(tree, t, { depth, side }) → { system, jdUt: t, side, depth, status, chain }
  depth: integer, default min(3, tree.maxLevels) (MD / AD / PD); clamped to 1 … tree.maxLevels
         tree.maxLevels = the system's configured level count (§0.3: vimshottari.levels, yogini.levels,
         ashtottari.levels, chara.levels), not the system's largest possible depth (6 / 5 / 5 / 3); lazy
         expansion (§2.4) also stops there, so no chain is deeper than the levels the user configured
  side:  'right' (DEFAULT): a period matches iff start ≤ t < end        // §0.2 half-open: the period running at t
         'left':            a period matches iff start < t ≤ end        // the period running just before t
  A zero-length period (start = end, §5.4) never matches.

  list = tree.periods; chain = []
  for level = 1 … depth:
     p = the period of `list` that matches t             // at most one: siblings tile their parent exactly (§1.1, §5.6)
     if none: stop
     append p to chain, without its children (all other fields as in §0.5)
     if level < depth: list = p.children if the tree has them, else the children of p from the system's child
                        rule (§1.1 / §3 / §4.3 / §5.6) through lazy expansion (§2.4), bit-identical to an eager tree
  status = 'noTimeline'     if tree.periods is empty (e.g. every MD omitted under R1)
           'running'        if chain is not empty
           'beforeTimeline' if t < first MD start ('right') or t ≤ first MD start ('left')
           'afterTimeline'  otherwise
```

Properties (NORTH-STAR INV-032, INV-059):
- For `side = 'right'` and any t inside the timeline, the chain has exactly `depth` entries. A non-zero-length parent is tiled by its children, so one child always matches, and a zero-length child is never needed.
- At an exact boundary `b`: `dashaAt(b, right)` gives the later period and `dashaAt(b, left)` the earlier one. `dashaAt(b − 1 ms)` gives the earlier period. A JD near 2.4e6 resolves about 40 µs, so `b − 1 ms` is a distinct instant.
- **Next change** after t (side right): `chain[last].endJdUt`. That is the earliest boundary strictly after t at any level ≤ depth, because every ancestor ends at or after its child's end. **Previous change** strictly before t: `chain[last].startJdUt` if it is `< t`, else `dashaAt(t, left).chain[last].startJdUt`. These drive the time bar's ← / → (SCOPE: select the previous / next change). [IMPL] Both are `null` when the chain they read is empty: no next change at or after the timeline's end, no previous change at or before its start (`nextDashaChange`, `previousDashaChange`).
- [IMPL] `t` must be finite and `depth` an integer (before clamping); otherwise `INVALID_INPUT`. The chain entries are copies; the tree is not modified.
- The lookup needs the same context as lazy expansion: settings, the ephemeris and observer (`trueSolarSidereal`, `balanceMethod = time`), and `tree.calendarZone` (`calendarYear`).

Engine home: `src/engine/dasha/at.ts`. `runningPath` (used by the dump) is `dashaAt(tree, t, {depth: levels, side: 'right'}).chain`. Vectors E14-AT-01..06 (published running periods) and E14-AT-07 (boundary semantics).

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
- Under `pakshaDayNight`, a birth without a day or night (polar, astro-core §6.4.3) or without a pakṣa gives `applicable: null` and one `UNVERIFIED_RULE` warning (source `dashas §4.4`): "Aṣṭottarī applicability (pakṣa and a day or night birth) is not determined: the birth's day or night, or its pakṣa, is not known." Until 2026-12-09 it read "… is undefined: day/night or pakṣa of the birth is unavailable."; "undefined" is a developer's word in a message.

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
5. Then "counting should be done up to the sign with bigger number": the co-lord whose count `n` (§5.3 pseudo-code, from S to the co-lord's sign, 2..12) is larger. The count is compared **before** the `bphs` exaltation/debilitation ±1 of the years, because the text compares the signs, not the resulting years [IMPL, E14 reconciliation: the earlier gloss "the co-lord giving more years" was read both ways]. Two co-lords in the same sign therefore tie here (equal counts) and go to the final tie, even when one of them is debilitated there.
6. The special clause "If one sign be occupied by a planet in exaltation, the counting should be done up to that sign only" is applied **before** step 3: if exactly one of the two lords' signs contains any exalted graha, choose that lord [IMPL reading].
7. Final tie (equal after steps 6, 3, 4 and 5): the Parashari lord (MA/SA) [IMPL, as for `knrao`].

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

**Cycles 3, 4, … [IMPL, E14 reconciliation].** `dasha.maxAgeYears` may be up to 250, beyond the two cycles (144 years under `twelveMinusFirst`; `2 × Σ years₁` under `repeatSame`, which can be under 120). No source describes a third cycle. While the previous cycle ended before `maxAgeYears`, the two-cycle pattern repeats: odd cycles (1, 3, 5, …) use `years₁`, even cycles (2, 4, …) use `years₂`, in the same 12-sign sequence, each stopping by §1.5. Under `repeatSame` every cycle therefore repeats `years₁`. Rationale: PVR's Narayana-dasa rule makes cycles 1 + 2 one 144-year whole, so repeating that whole assumes the least. The default `maxAgeYears = 120` never reaches cycle 3 under `twelveMinusFirst`.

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

Chara uses `chara.yearLength` (§1.2.3; DEFAULT `"inherit"` = `dasha.yearLength`). AIFAS prints MD dates as calendar anniversaries of the birth date (e.g. "11 10 1951" after 9 years) and does AD/PD arithmetic in 360-day years ("Normally 1 yr. is taken as 360 days for Dashas"; "330d Divided by 12 PDS = 27.5d=27d-12hr"). `calendarYear` (§1.2.2) reproduces the printed MD dates exactly, by construction: all 34 dates of the three AIFAS examples (E14-CY-01..03). Linear years miss some of them, measured on the same birth instants [COMPUTED, `$SCRATCH/e14/aifas_check.py`; date in the chart zone]:

| Year length | Ex. 3 (13 dates) | Lata (11) | Ex. 1 (10) | Missed |
|---|---|---|---|---|
| `calendarYear` | all | all | all | 0 |
| `julian` | all | misses 1938, 1958, 1959, 1975 (+1 date) | all | 4 |
| `gregorian` | misses 1976, 2026 (−1) | misses 1938, 1959, 1975 (+1) | misses 1976 (−1) | 6 |
| `tropical` | misses 1976, 2026 (−1) | misses 1938, 1959, 1975 (+1), 2020 (−1) | misses 1976 (−1) | 7 |
| `sidereal` | misses 1987–2039, 8 dates (+1) | misses 8 dates (+1) | misses 1987, 1995, 2007 (+1) | 19 |
| `suryaSiddhanta` | misses 9 (+1) | misses 9 (+1) | misses 4 (+1) | 22 |
| `savana` | misses every date after birth | misses all | misses every date after birth | 32 |

**Correction (plan E14 item 4).** The earlier sentence here, "With `yearLength = gregorian`, our MD starts fall within ±1 day of such anniversaries", held for C-01 only. In general a `gregorian` boundary N years after birth lies between 1.63 d before and 1.95 d after the N-th calendar anniversary (births 1800–2400, N ≤ 120; extremes at birth 1903-03-01, N = 117 and birth 2096-02-29, N = 107) [COMPUTED, daily sweep], so its date can miss the anniversary by **two** dates. Example (PF E14): birth 1980-01-13, N = 53: the calendar anniversary is 19359 d after birth, the gregorian boundary 53 × 365.2425 = 19357.8525 d, 1.1475 d (1 d 3 h 32 min 24 s) early, so a birth before 03:32:24 local time prints two dates early (2033-01-11 instead of 2033-01-13).

Under `calendarYear` the Chara AD and PD boundaries are linear fractions of the civil year (§1.2.2), not AIFAS's 30-day months (§8 item 15).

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
| C-02 | C-01, MD order | `knrao` rule §5.2: Lagna Aq → 9th Li odd-footed → **forward**: Aq Pi Ar Ta Ge Cn Le Vi Li Sc Sg Cp. MD starts (gregorian year, local IST): Aq 1942-10-11, Pi 1951-10-11, Ar 1959-10-11, Ta 1964-10-10, Ge 1968-10-10, Cn 1971-10-11, Le 1980-10-10, Vi 1991-10-11, Li 2003-10-11, Sc 2014-10-11, Sg 2024-10-10, Cp 2031-10-11, cycle-1 end 2039-10-11 03:32 IST. With sid: … Cp 2031-10-12, end 2039-10-12 11:48 IST | COMPUTED. **Source conflict:** AIFAS prints the backward sequence (Aq 1942, Cp 1951, Sg 1959, Sc 1966, Li 1976, Vi 1987, Le 1999, Cn 2010, Ge 2019, Ta 2022, Ar 2026, Pi 2031-2039) while its text states "Direct order" (see §5.9). With `chara.ketuInSeedReverses = true` (KE in Aq), the engine must reproduce the printed AIFAS order; with `calendarYear` (dasha or chara year length) it reproduces all 13 printed dates exactly (E14-CY-01), and with `gregorian` it misses 1976 and 2026 by one date (§5.8). |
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

Vimshottari 24 (incl. V-08b), Yogini 10, Ashtottari 13 + 12 applicability, Chara 12 (incl. C-12) + 14 edge cases. Total 85. Plus the 25 E14 rule vectors of §6.6 (E14-CY-01..12, E14-YL-01..03, E14-SENS-01, E14-AT-01..07, E14-ZONE-01, E14-BIRTH-01), total 110. The 14 E14 formatting vectors (E14-DUR, -CAL, -AGE, -CD, -WALL, -DAYS) are listed in display §9.6.0 – §9.6.4. All 39 are in `test/fixtures/external/E14.json` (20 of them PUBLISHED).

### 6.6 Year modes, seed sensitivity, running lookup (plan E14)

Full records (inputs, expected values, tolerance, citation, how obtained) are in `test/fixtures/external/E14.json`. **[PUBLISHED]** rows are the external vectors; **[DERIVED]** rows follow from a rule whose source is cited, with the arithmetic done by hand or by an independent script from this spec's text (never from the TS code).

| ID | Rule | Input (summary) | Expected (summary) | Provenance |
|---|---|---|---|---|
| E14-CY-01 | §1.2.2, §5.8 | AIFAS Example 3 (V-17/C-01 chart: 1942-10-11 09:30 UT, Allahabad; entered as 15:00 at fixed +05:30, or 16:00 in Asia/Kolkata, whose 1942 war-time offset was +06:30), Chara `knrao`, `ketuInSeedReverses = true`, `calendarYear` | MD order Aq Cp Sg Sc Li Vi Le Cn Ge Ta Ar Pi, years 9 8 7 10 11 12 11 9 3 4 5 8; MD starts on 11 Oct of 1942, 1951, 1959, 1966, 1976, 1987, 1999, 2010, 2019, 2022, 2026, 2031, cycle-1 end 2039 (local date) | PUBLISHED [AIFAS Ex. 3 table] |
| E14-CY-02 | §1.2.2, §5.8 | AIFAS "Example Lata Mangeshkar" (C-12 chart: 1929-09-28 22:44:59 IST, Indore), `knrao`, `calendarYear` | MD ends on 28 Sep of 1932, 1938, 1948, 1958, 1959, 1964, 1975, 1985, 1997, 2008, 2020 | PUBLISHED [AIFAS] |
| E14-CY-03 | §1.2.2 | AIFAS Example 1: 1947-10-26 20:00 America/Chicago (CST), boundary offsets Y = 0, 4, 9, 12, 16, 23, 29, 40, 48, 60 years | `instant(Y)` local dates: 26 Oct of 1947, 1951, 1956, 1959, 1963, 1970, 1976, 1987, 1995, 2007, all at 20:00 local (CDT years included) | PUBLISHED [AIFAS Ex. 1 table; chart not OCR-readable, so a boundary-map vector] |
| E14-CY-04 | §1.2.2 gap | 2015-03-13 02:30 America/New_York (EDT, 06:30Z), Y = 1 | 2016-03-13 07:30Z = 03:30 EDT (02:30 does not exist that day) | DERIVED [JT `ZonedDateTime.plusYears`] |
| E14-CY-05 | §1.2.2 overlap | 2015-11-01 01:30 EDT (05:30Z) / 01:30 EST (06:30Z), America/New_York; Y = 5 and 4.5 | EDT birth: Y 5 → 2020-11-01 05:30Z (EDT kept). EST birth: Y 5 → 2020-11-01 06:30Z (EST kept); Y 4.5 → 2020-05-02 06:00Z (A(4) = 2019-11-01 05:30Z, EST invalid that day, + 0.5 × 366 d 1 h) | DERIVED [JT] |
| E14-CY-06 | §1.2.2 fraction | 2000-01-01 00:00 UTC (fixed 0) | Y 0.5 → 2000-07-02 00:00Z (183 d of a 366-d year); 1.5 → 2001-07-02 12:00Z; −0.5 → 1999-07-02 12:00Z; −1.25 → 1998-10-01 18:00Z | DERIVED |
| E14-CY-07 | §1.2.2 29 Feb | 2000-02-29 10:00 Asia/Kolkata | Y 1, 2, 3 → 28 Feb 10:00 IST of 2001, 2002, 2003; 4 → 2004-02-29; 3.5 → 2003-08-30 10:00 (half of 366 d after 2003-02-28); −1 → 1999-02-28 | DERIVED [JT `LocalDate.plusYears`, NORTH-STAR §2.17] |
| E14-CY-08 | §1.2.2 midnight | 1981-03-01 00:00:00 IST; 1981-02-28 23:59:59 IST (Asia/Kolkata) | Y 3 → 1984-03-01 00:00:00 IST (not 29 Feb); Y 3 → 1984-02-28 23:59:59 IST | DERIVED |
| E14-CY-09 | §1.2.2 fixed zone | 1890-06-15 23:30 at fixed LMT +05:21:10 | Y 10 → jdBirthUt + 3652 exactly (1900-06-15 23:30 LMT; 1900 is not a leap year); Y 10.5 → 1900-12-15 11:30 LMT | DERIVED |
| E14-CY-10 | §1.2.2 `B` and `Z.birthUtcMs`, display §9.6.0 | Post-1972 births in Asia/Kolkata with `birthUtcMs` and the UT1 `jdUt` of pyswisseph `utc_to_jd`: 1981-03-01 00:00:00 IST (UT1 − UTC −0.33 s), 2015-06-15 15:00:00 IST (−0.66 s), 1999-06-15 15:00:00 IST (+0.54 s). LMT births (`lmtCases`, chart inputs, `timeMode = "lmt"`, offset 4 × longitude with a fraction of a ms): 1981-03-01 00:00:00 and 1990-06-15 15:00:00 at 70.2469882° E (280.9879528 min), 1955-06-15 15:00:00 at 70.24699° E (280.98796 min) | `wallPartsAt(instant(Y))` = the entered wall time on each anniversary date to the millisecond: 00:00:00.000 on 1 March of 1979 … 2100; 15:00:00.000 on 15 June of 1995 … 2135 and 2000 … 2100. LMT: 00:00:00.000 on 1 March of 1979 … 2100, 15:00:00.000 on 15 June of 1985 … 2100 and of 1954 … 2055 (with `birthUtcMs` from `utcIso`: 1 ms early for the first two, 1 ms late for the third) | DERIVED [round trip of the entered time; JT `LocalDate.plusYears`] |
| E14-CY-11 | §1.2.2, §8 item 22 | AIFAS Example 3 (1942-10-11 09:30 UT) entered as 15:00 at fixed +05:30 and as 16:00 in Asia/Kolkata (+06:30 war time until 1945-10-15) | Each keeps its wall time: anniversaries n = 1, 2, 3 (1943–1945) both 09:30 UT; n = 4, 9, 20 (1946, 1951, 1962): fixed 09:30 UT, Asia/Kolkata 10:30 UT | DERIVED [IANA tzdata `asia`; AIFAS "War time Corrected"; JT `ZonedDateTime.plusYears`] |
| E14-CY-12 | §1.2.2 Z (birthplace clock; SCOPE rulings 9, 11) | Zone-mode births at territory birthplaces on their legal clock: Belfast (GN 2655984, Europe/London) 1900-03-10 06:00 and 1900-06-01 12:00 on Dublin Mean Time (−0:25:21); Strasbourg (GN 2973783, Europe/Paris) 1900-03-10 06:00 and 1900-06-01 12:00 on German time (+1:00); the birthplace clocks written by hand (mean time before From, the legal clock, the zone after the territory's end) | Anniversaries at the entered wall time on the clock in force: Belfast A(20) 1920-03-10 06:00:00Z (GMT; the birth's fixed offset gives 06:25:21Z), A(16) 1916-06-01 11:25:21Z (Irish summer time), A(20) 1920-06-01 11:00Z (BST); Strasbourg A(21) 1921-03-10 06:00Z (WET), A(17) 1917-06-01 10:00Z (CEST), A(25) 1925-06-01 11:00Z (WEST); the engine's chart carries the same clock and its Chara MD starts read the entered wall time | DERIVED [zdump -v Europe/Dublin, Europe/London, Europe/Berlin, Europe/Paris; Time (Ireland) Act 1916; JT `ZonedDateTime.plusYears`] |
| E14-YL-01 | §1.2 | `suryaSiddhanta` | yearDays = 1577917828 / 4320000 = 365.2587564814815; = 365 d 6 h 12 m 36.56 s; +0.2872 d vs `sidereal` over 120 y | PUBLISHED [SSB I.29, I.37] |
| E14-YL-02 | §1.2.3 | Lata chart, `dasha.yearLength = sidereal`, `chara.yearLength = calendarYear` | Chara tree as E14-CY-02 (effective yearLength `calendarYear`); Vimśottarī tree unchanged (`sidereal`) | PUBLISHED dates + DERIVED setting semantics |
| E14-YL-03 | §5.8 | gregorian vs calendar anniversary | range −1.6275 … +1.9475 d (linear − calendar); 1980-01-13, N = 53: 19359 vs 19357.8525 d | COMPUTED (pure date arithmetic) |
| E14-SENS-01 | §1.8 | PVR's assumptions: edot = 1/d, ydEff = 360, n = 20 and 10 | daysPerMinute = (1 − 360n)/1440 = −4.999306 and −2.499306; PVR: 5 and 2.5 days per minute, subtracted for a later birth (tolerance 1/1440 d) | PUBLISHED [PVR §32.2.2, §16.7] |
| E14-AT-01 | §2.5 | PVR Chart 20 ("an engineer in USA": 1954-11-12 07:52 IST, 78E50 12N30; Moon 17°12′ Ta), Moon star, at 1995-12-15 | MD Ju, AD Mo (every year length; savana: Ju 1984-01-12..1999-10-20, Mo 1995-03-15..1996-07-07) | PUBLISHED ["Jupiter-Moon antardasa … at the end of 1995"] |
| E14-AT-02 | §2.5, §2.6 | Chart 20, `startStar = 5` (Pushya; first dasa Saturn), `savana` | Ve MD 1987-02-12 19:27 UT .. 2006-10-30 19:27 UT (= 2006-10-31 00:57 IST); PVR: "February 1987 to October 2006". `sidereal` gives Aug 1987 .. Aug 2007, so this binds the year length. Month-level check only: the end is 0.96 d before 1 Nov IST, i.e. 6.7″ of Moon longitude at 0.1425 d per arcsecond; PVR's printed Moon (17°12′, 40″ below SE) would give 5 Nov | PUBLISHED [PVR §16.6, Chart 20] |
| E14-AT-03 | §2.5 | PVR Chart 21 (J.F. Kennedy Jr.: 1960-11-25 00:22, UTC−5, 77W02 38N54; Moon 4°06′ Aq), at 1999-07-17 01:40Z (night of 16 July, EDT) | MD Sa, AD Me (every year length) | PUBLISHED [PVR Ex. 56] |
| E14-AT-04 | §2.5, §2.6 | PVR Chart 22 (1954-12-07 02:13, UTC−6, 93W15 44N58; Moon 13°29′ Ar), `startStar = 4`, at 1988-04-06 12:00Z | first MD lord Ma; MD Ju, AD Ve (every year length) | PUBLISHED [PVR Ex. 57] |
| E14-AT-05 | §2.5, §2.6 | PVR Chart 23 (B.V. Raman: 1912-08-08 19:38 IST, 77E35 13N00; Moon 23°38′ Ta), at 1998-12-20 06:00Z | Moon star, `savana`: MD Ve, AD Su (`sidereal` gives Ve-Ve); `startStar = 8`: MD Me, AD Ra (every year length) | PUBLISHED [PVR Ex. 58] |
| E14-AT-06 | §2.5 | AIFAS Indira Gandhi: 1917-11-19 23:11 IST, Allahabad, at 1984-10-31 10:00 IST | MD Sa, AD Ra (sidereal, julian, gregorian, savana) | PUBLISHED [AIFAS: "Dasha at her death was Saturn Rahu"] |
| E14-AT-07 | §2.5 | Any tree; b = an MD boundary | `dashaAt(b, right)` = later MD; `dashaAt(b, left)` and `dashaAt(b − 1 ms)` = earlier MD; next change of `dashaAt(t)` = `chain[last].end`; zero-length Chara MDs never returned | DERIVED [NORTH-STAR INV-032, INV-059] |
| E14-ZONE-01 | §1.2.2 Z | 1943-06-15 23:45 Kolkata pinned +05:30 (rules +06:30); 2009-07-01 23:30 Dhaka pinned +06:00 (rules +07:00, 2009 DST); 2015-07-04 23:30 New York pinned −05:00 (rules −04:00, EDT; a synthetic pin, E14 fix round 4); time resolutions with `unpinned.drift = true` | Z fixed +05:30 / +06:00 / −05:00 (engine and `chartWallZone`); first anniversary 1944-06-15 18:15 UT / 2010-07-01 17:30 UT / 2016-07-05 04:30 UT; without the pin, Z = the IANA zone | DERIVED [rule text; IANA tzdata `asia`, `northamerica`] |
| E14-BIRTH-01 | §1.2.2 A(0), §1.1, §5.6; display §9.6.0, §9.6.2, §9.6.5 item 6 | Local-midnight births with UT1 − UTC < 0: 2005-01-01 00:00 America/New_York, 1998-07-01 00:00 Asia/Tokyo, 2012-03-01 00:00 LMT at 72.8777° E; Chara `levels = 3`, `chara.yearLength` inherit (sidereal) and `calendarYear` | Exactly MD 1, its AD 1 and that AD's PD 1 start at `jdBirthUt`, all later periods after it; read as UTC that instant is 23:59:59 on 2004-12-31 / 1998-06-30 / 2012-02-29 (UT1 − UTC −503.9 / −52.4 / −465.3 ms), so the row age from that date is calDiff(a, b) with a > b; from the entered date it is `0y 0m 0d` | DERIVED [rules; IERS leap seconds and ΔT, pyswisseph `utc_to_jd`] |
| E14-DUR-01..05 | §1.7, display §9.6.1 | Published period lengths (PVR §16.3, §17.2.2, Ex. 50; BPHS-S 46.16; AIFAS ch. 8) | see display §9.6.1 (cross-reference; counted there) | PUBLISHED |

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
15. `calendarYear` sub-year boundaries (§1.2.2) are linear fractions of the civil year that follows the last anniversary (PF E14). AIFAS does AD/PD arithmetic in 30-day months and 360-day years, and a "calendar months" reading (each Chara AD = N calendar months) would land up to about 2 days away. No published AIFAS AD date was available to decide; the linear rule is kept and flagged UNVERIFIED for sub-year boundaries. MD dates are verified (E14-CY-01..03).
16. `suryaSiddhanta` uses the exact ratio 1577917828/4320000 = 365.2587564814815 (SSB I.29, I.37). The plan text's 365.258756 is a rounding (0.0416 s per year, 4.99 s over 120 years). Chosen: the exact ratio, because it is the text's own definition and the rounding has no source.
17. 29 February births: anniversaries on 28 February in common years (NORTH-STAR §2.17 ★; java.time `plusYears`). The UK, Hong Kong and Taiwan treat 1 March as a leapling's legal birthday (Wikipedia "Leap year", section "Birthdays", read 2026-12-07). No astrological source was found either way. Kept 28 Feb (the anniversary stays inside the birth month, and calendar age agrees with it, display §9.6.2).
18. DST overlap on an anniversary: the birth offset is kept when valid, otherwise the earlier (pre-transition) offset; in a gap the wall time moves forward by the gap (java.time `ZonedDateTime.plusYears`). This rule has no astrological source; it is the published java.time convention. ECMAScript Temporal's `ZonedDateTime.add` differs in the overlap only: its "compatible" disambiguation always takes the earlier offset. The two conventions give different instants only for a birth in the later (standard-time) half of an overlap whose anniversary falls in an overlap again (one hour apart, same wall time). Chosen: keep the birth offset, so the anniversary is the same wall time under the same offset whenever that exists.
19. Seed sensitivity (§1.8) is reported at the first-MD end only. Under `calendarYear` and `trueSolarSidereal` other boundaries move by slightly different amounts (a, ydEff vary per boundary).
20. UT1 and UTC (§1.2.2). The anniversary date is taken from the birth's UTC millisecond (`birthUtcMs`), and since E14 fix round 1 every anniversary n ≠ 0 is anchored to it (`B`), so a view that reads a JD as UTC (display §9.6.0) shows it at exactly the birth wall time: before, 30 of 54 post-1972 test births showed their anniversaries one minute early, and a midnight birth showed every one on the previous date. Since E14 fix round 2 `birthUtcMs` is the entered wall time minus the offset in whole ms (§1.2.2 `Z.birthUtcMs`), so this also holds for an offset with a fraction of a millisecond (LMT), where the cut `utcIso` read 1 ms early after 1970 (every MD at 14:59:59 for a 15:00 birth). Remaining: other engine instants (the birth itself, linear-mode boundaries, `A(0)` as the start of the first Chara MD and of its first AD and PD) are UT1 and read up to |UT1 − UTC| off as UTC: 0 before 1972, under 0.9 s while SE has measured values (at most 0.81 s over 1972–2025), up to about 1 s where SE extrapolates (1.0007 s in August 2030 with SE 2.10.04; §1.2.2 "UT1 and UTC"; restated in E14 fix round 3, which measured the extrapolated range). The 2000 ms guard of §1.2.2 stays. None of these instants is defined as a wall time except the birth and the periods that start at it: the renderer shows the birth from the entered wall time, but not yet those periods, whose Daśā-tree age throws for a local-midnight birth after 1971 with UT1 − UTC < 0, under every year length including the default, so the Chara tree falls to the error boundary (display §9.6.5 item 6, request to S4/U4; vector E14-BIRTH-01, which also checks that `startJdUt === tree.jdBirthUt` picks out exactly those three periods). An iṣṭakāla birth has no entered wall time: its anniversaries read the derived wall time within 1 ms (`utcIso` and `offMs` each rounded to whole ms), so their truncated seconds can differ from the echo's (astro-core IK-8) by one second when the derived time lies within 1 ms of a whole second.

21. Chara cycles 3, 4, … (§5.5) and the `bphs` co-lord step 5 (§5.3) are [IMPL] readings fixed during the E14 TS/oracle reconciliation; neither has a source beyond the quoted text.
22. Wall time across a war-time or standard-offset change [IMPL, E14 fix round 3; R2 #5]. A `calendarYear` anniversary keeps the entered wall time in `Z` (java.time `ZonedDateTime.plusYears` keeps the local date-time, §1.2.2), so the same birth instant entered two ways can have anniversaries an offset difference apart. AIFAS Example 3 records "TOB 3 PM (War time Corrected)" (V-17), i.e. standard time: entered as 15:00 at a fixed +05:30 its anniversaries are at 15:00 +05:30 (09:30 UT); entered as 16:00 in Asia/Kolkata, whose rules give +06:30 from 1942-09-01 to 1945-10-15 (IANA tzdata, war time), they are at 16:00 local, the same instant on 11 Oct 1943, 1944 and 1945 and one hour later (10:30 UT) from 1946 on. AIFAS prints dates only, which both modes reproduce (E14-CY-01); the hour is not sourced either way. Rule kept: the entered wall time, in the zone it was entered in (vector E14-CY-11). A user who wants AIFAS's standard-time reading enters the war-time-corrected time with a fixed offset.
23. `calendarYear` is offered in Settings again [hidden in E14 fix round 3; R2 #10; restated 2026-12-09]. The three paths a calendar-year tree takes in the app all work as of 2026-12-08. (1) Works: a level the app expands on demand needs the tree's `calendarZone` (§2.4), and the main-process validator keeps it. `src/main/validate/engine.ts` `expandDashaRequest` reads an optional `calendarZone` through `dashaCalendarZone`, which accepts all three kinds: `{kind: 'iana', zone}` with an IANA zone id (the engine checks that the zone exists, §1.2.2); `{kind: 'fixed', offsetMinutes}` with a finite |offsetMinutes| < 1440; and `{kind: 'clock', segments}` with 1 to `MAX_CLOCK_SEGMENTS` (256) birthplace-clock segments, each `{fromUtcMs, kind: 'zone', zone}` or `{fromUtcMs, kind: 'fixed', offsetMinutes}` (SCOPE rulings 9 and 11; the engine checks their order and zones). Each kind takes an optional safe-integer `birthUtcMs`. (2) Works: the workspace's period restore (`src/renderer/src/shell/workspace.tsx` `refocusPeriod`) builds its request with `src/renderer/src/model/dasha.ts` `expandRequest`, which carries the tree's `calendarZone`. (3) Works: the renderer's shared wall-time reader (`src/renderer/src/model/time.ts` `wallParts`, INT/U1) reads an IANA zone, and a birthplace-clock segment that names one, through `wallPartsAt` (display §9.6.0, the nearest millisecond), so a Chara MD that starts on a later anniversary shows the entered birth time. Until 2026-12-08 it read them through the floor rule `jdUtToWallParts` (removed 2026-12-09), which read many anniversaries a fraction of a millisecond early: of the Chara MDs that start on a later anniversary, all 19 of 1985-06-15 15:00 America/New_York (the test's 40.71 N, 74.01 W) showed 14:59 and none of the 21 of 1990-06-15 15:00 Asia/Kolkata (28.61 N, 77.21 E) did (measured 2026-12-08, with `dasha.dasha.yearLength` = `calendarYear` and Chara inheriting it; New York has 20 MDs, starting at years 0, 3, 9, 16, 17, 20, 24, 26, 28, 39, 51, 53, 55, 64, 70, 75, 86, 95, 103 and 113 from birth). `dasha.dasha.yearLength` and `dasha.chara.yearLength` offer the value, and the AIFAS position in the `dasha.chara.yearLength` DISPUTED list no longer ends with "Not offered yet" [the clause was E14 fix round 4's]. `test/dasha/settings-meta.test.ts` checks the three paths (a cloned request through the validator into `expandDasha`; `refocusPeriod` of a PD through the same path; `wallParts` on the Chara anniversaries of a Delhi and a New York birth, expected at the entered 15:00:00). It fails if the option is offered while one path is broken, or hidden (or the clause back) while all three work [E14 fix round 4; round 3 watched the validator only, so fixing it alone would have brought the option back with the other two broken]. An e2e step that expands an AD to its PDs under calendar years is requested with it.

---------------------------------------------------------------------------------------------------

## Review log

Adversarial review, 2026-12-06. Reviewer scripts are in `$SCRATCH/research/dashrev/` (`v.py`…`v5.py`, `f.py`, `lata.py`; throwaway). They use pyswisseph, `resources/ephe`, Lahiri and the mean node, and were written independently of the researcher's scripts.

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
  `src/main/validate/engine.ts` (`expandDashaRequest`), `src/main/handlers/engine.ts` and
  `src/renderer/src/components/Dasha.tsx` (`expandRequest`). Before C2 split the main process into per-domain files,
  the first two were single `validate` and `handlers` modules in `src/main/`. Test:
  `test/regression/expand-dasha-topocentric.test.ts`.

**E14 changes (plan E14, 2026-12-07).** Spec delta written before code; external vectors in
`test/fixtures/external/E14.json` (§6.6, display §9.6.0 – §9.6.4).

1. **Year lengths `suryaSiddhanta` and `calendarYear`** (§0.3, §1.2, §1.2.2). `suryaSiddhanta` is the exact Sūrya Siddhānta
   ratio 1577917828/4320000 d (SSB I.29, I.37). `calendarYear` puts whole years on the birth anniversary at the birth
   wall time in the chart's calendar zone (29 Feb → 28 Feb; DST gap and overlap by java.time `ZonedDateTime.plusYears`),
   and scales fractions by the following civil year. It reproduces all 34 printed MD dates of AIFAS Examples 1 and 3 and
   the Lata Mangeshkar example; no linear year length does (§5.8 table).
2. **`chara.yearLength`** (§1.2.3): `inherit` (default, unchanged results) or any year length, for Chara only. PVR uses
   savana years for nakshatra dasas and recommends tropical years for Chara; AIFAS dates Chara on calendar anniversaries.
3. **§5.8 corrected.** "Within ±1 day with gregorian" was true for C-01 only; gregorian boundaries lie 1.63 d before to
   1.95 d after the calendar anniversary (births 1800–2400, N ≤ 120), so a printed date can be missed by two dates
   (PF example 1980-01-13, N = 53).
4. **§1.6** states the `birthPlace` display zone as the chart's civil zone (IANA when the birth offset came from the
   zone's rules, else the fixed offset used), which is what the renderer already did; wall times from the nearest ms.
5. **§1.7** durations come from the nominal length in years (`endYearsFromBirth − startYearsFromBirth`), not from JD
   differences, so whole-year periods print `Ny 0m 0d` under the non-linear year lengths too; the formula and its single
   epsilon are in display §9.6.1. The ghaṭī split is truncated (BPHS-S rounds its last unit; noted).
6. **§1.8 seed sensitivity** (new): signed days of boundary shift per minute of birth time, from the seed speed, the true
   balance span (13°20′, the Aṣṭottarī group, or the Abhijit part; bhabhog under the time method) and the year model;
   null for Chara. Checked against PVR §32.2.2's `(n × m)/4` rule.
7. **§2.5 `dashaAt`** (rewritten, all systems): MD/AD/PD chain at an instant with half-open matching, a left-side
   variant for "the period just before", status outside the timeline, and next/previous change.
8. **§0.1** sources SSB and JT added; §6.6 vectors and §8 items 15–19 added.

**E14 implementation (2026-12-07).** Code: `src/engine/dasha/{calendarYear,sensitivity,at,expand}.ts`, the four system
builders, `src/shared/format.ts` §9.6 functions. Tests: `test/dasha/{e14-external,calendarYear,sensitivity,at}.test.ts`
(all 34 E14 vectors; the PF tests; the §1.8 finite difference: 810 trees measured, none skipped, worst 0.79%).
Spec corrections found while implementing:

1. **§1.2.2 UT1 vs UTC (spec defect).** `u0` was derived from `jdBirthUt`, which is UT1. For a birth entered within
   |UT1 − UTC| (< 0.9 s) after local midnight this read the previous date, so every anniversary moved by a day in leap
   years (measured: 1981-03-01 00:00:00 IST, UT1 − UTC = −0.327 s, A(3) − A(0) = 1095 d instead of 1096 d). Fixed by
   `Z.birthUtcMs` (the time resolution's `utcIso`) with a 2 s consistency guard; `dashaCalendarZone(input, time)`
   builds `Z`. Fixed-offset cross-check cases (no `utcIso`) are unchanged. §8 item 20 records the remaining
   display-layer sub-second difference.
2. **§2.5** next/previous change are `null` outside the timeline; `t` finite and `depth` integer are validated.
3. **§1.8** the seed sensitivity is also `null` without an ephemeris or (Lagna seed) without an observer.
4. **§1.2.2** the calendar zone is validated (`INVALID_INPUT`) and every `calendarYear` tree carries the §8 item 15
   info warning.
5. **display §9.6.3** a civil day count whose sign disagrees with Δ (a clock set back across midnight) reads in the
   clock form; **§9.6.4** domains of `formatPercent` / `formatDays` stated (RangeError outside).

**E14 TS/oracle reconciliation (2026-12-07).** The `dashas-ext`/`vimshottari` variant sweep (`oracle/variants/dashas.json`)
had 0 diffs with its first 10 patches (year lengths, incl. `calendarYear` for all four systems). The oracle dump then
honoured only those leaves, so it was widened to every §0.3 leaf except the level counts (`oracle/py/dashas.py`
`DUMP_LEAVES`) and the sweep to 17 patches (balance method, maxAgeYears 250 with Chara cycles to 6, lagna seed, start
stars, Yoginī equal, Ashtottarī scheme/AD start, `bphs`, and a combined patch): 100 cases × 17 patches, 0 diffs. A wider
differential run (2,000 random charts × random settings of every §0.3 key, half in IANA DST zones with the offset
history exported from the TS zone rules; 296,000 `dashaAt`/next/previous probes at random instants and at exact
boundaries ± 1 ms; every §1.8 field) found three spec ambiguities, now resolved here and on both sides:
1. **§2.5 `tree.maxLevels`** was undefined. The TS engine clamped `depth` to the configured `*.levels`, the oracle to the
   system's largest depth (6/5/5/3), so e.g. `dashaAt(depth 5)` on a default Yoginī tree gave 3 vs 5 levels. Resolved:
   the configured level count (the shared type's definition, and where lazy expansion already stopped). Oracle changed.
2. **§5.5 cycles beyond two.** With `maxAgeYears` above the two-cycle total (allowed up to 250), the TS engine went on
   alternating years₁/years₂, the oracle stopped after cycle 2. Resolved: the two-cycle pattern repeats (TS behaviour).
   Oracle changed; vector in `oracle/tests/test_chara.py` C-03 and `test/dasha/chara.test.ts` (max age 200 → cycle 3 Aq 9
   … Vi 12, end 205 y).
3. **§5.3 `bphs` step 5.** "The sign with bigger number" was compared on the dignity-adjusted years in TS and on the
   count in the oracle; they differ when both co-lords share a sign and one is exalted/debilitated there (e.g. SA and RA
   in Ar: TS chose RA, 10 y; oracle SA, 9 y). Resolved: the count, before the ±1 (the text compares signs). TS changed.
Also: the oracle's `calendarYear` now reads `Z.birthUtcMs` (§1.2.2 "UT1 and UTC"; it was TS-only), tested with the
1981 UT1 birth of "E14 implementation" item 1 (A(3) − A(0) = 1096 d with it, 1095 d without). Formatting (display
§9.6.0–9.6.4): 85,536 random inputs, TS and oracle strings identical.

**E14 fix round 1 (adversarial review, 2026-12-07).** Each finding was reproduced with the reviewer's probe before the
change; TS and the oracle changed together, and the cross-check was re-run (`dashas-ext` and the calendarYear variants).

1. **§1.2.2 anniversaries read one minute early (spec defect).** `A(n) = jdBirthUt + whole days` carried the birth's
   UT1 − UTC into every anniversary, and views read a JD as UTC: 30 of 54 births at 15:00 IST on 15 June 1972–2025
   showed 14:59; the 1981-03-01 00:00 IST birth showed every Chara MD on 28/29 Feb at 23:59:59.673. Fixed by the base
   `B` (the birth's UTC millisecond as a JD) for n ≠ 0; `A(0)` stays `jdBirthUt`. No change without `birthUtcMs` (the
   cross-check cases, unknown-time working moments). New vector E14-CY-10 (three post-1972 births, both signs of
   UT1 − UTC, `wallPartsAt` read-back) and tests over the 54 births. §1.2.2 "Display", "UT1 and UTC", §8 item 20 and
   display §9.6.0 / §9.6.5 item 6 rewritten (they understated the effect as 0.9 s at midnight only).
2. **§1.2.2 calendar zone under a pinned resolution with tzdata drift.** The IANA zone was taken whenever the pinned
   offset's source was a zone source, although today's rules read the birth at another wall time (1943-06-15 23:45
   Kolkata pinned at +05:30, today +06:30: Chara MDs on 16 June 00:45). `unpinned.drift` now selects the pinned fixed
   offset (§1.2.2 `Z`, §1.6). Test with that chart.
3. **§1.2 Sūrya Siddhānta units.** "31 vighaṭī 31.4 pala" named one unit twice (vighaṭī = pala = 1/60 ghaṭī); the year
   is 365 d 15 ghaṭī 31 pala 31 vipala 24 prativipala exactly (the fraction 1117828/4320000 d × 60⁴ = 3353484 = 15·60³ + 31·60² + 31·60 + 24).
4. **§0.3** states the schema bounds (`customYearDays` 300 … 400; `maxAgeYears` integer 1 … 250, which §5.5 relies on).
5. **§1.2, §1.7** `yearDays` of the two non-linear modes is not a year length (`dashaYearModel` for surfaces), and the
   duration of a period has one call, `formatDashaPeriodDuration`; the days-based helpers are deprecated for periods.
Rejected: none. Not changed here (other packages' files): the expand-dasha IPC validator drops `calendarZone`, the
renderer still formats durations with the days-based helper and reads wall times with the floor rule, and the engine
lookup `dashaAt` is not yet exported or reachable over IPC; filed as requests.

**E14 fix round 2 (adversarial review, 2026-12-07).** Reproduced with the reviewer's probes first (LMT mode at
70.2469882° E through `computeChart`); TS and the oracle changed together.

1. **§1.2.2 `birthUtcMs` for an offset with a fraction of a millisecond (spec defect).** `birthUtcMs` was the
   millisecond of `utcIso`, which cuts `wall − offset` (Date truncation in the clock path). An LMT offset (4 ×
   longitude) is not a whole number of ms, so `u0 + round(o)` was the entered wall time ± 1 ms and, after 1970, 1 ms
   early: 1990-06-15 15:00 LMT showed every Chara MD at 14:59:59, 1981-03-01 00:00 LMT on 28 Feb at 23:59:59 (two
   dates early in leap years). The round-1 claim "to the millisecond" therefore held only for whole-ms offsets. Now
   `birthUtcMs = wallMs(dateTime) − round(60000 × offsetMinutes)` for an entered clock time, with a 1 ms consistency
   test against `utcIso` (further apart, `dateTime` is not the resolved wall time and the `utcIso` millisecond is
   kept, as for iṣṭakāla and unknown-time births). A first version raised `INVALID_INPUT` beyond 1 ms; the full suite
   showed that `computeChartAt` legitimately receives such inputs (27 unknown-time property tests failed), hence the
   fallback. TS `dashaCalendarZone` (now reads `dateTime` and `timeKnown`), oracle `chart_calendar_zone` (new; the
   oracle's model already took `Z` as an input). The anniversary formula is unchanged. Tests: E14-CY-10 `lmtCases`
   (three LMT births, both directions of the old error; TS through `resolveChartTime`, the oracle from `4 × lon` and
   pyswisseph `utc_to_jd` with `utcIso` truncated, floored and rounded), a longitude sweep (1080 charts, every
   anniversary `.000`), two charts through `computeChart`, `utcIso` .722/.723/.724 vs .721/.725, and the iṣṭakāla /
   unknown-time / drift cases. The dump cross-check cases carry no `utcIso` and are unaffected (re-run: 0 diffs).

**E14 fix round 4 (adversarial review of fix round 3, 2026-12-07).** No engine rule changed; the findings concern the
surfaces and the requests. Reproduced first with the verifier's probes.

1. **Settings tripwire (§8 item 23).** Round 3 hid `calendarYear` and made `test/dasha/settings-meta.test.ts` demand it
   back as soon as the IPC validator keeps `calendarZone`. The workspace's period restore and the renderer's
   wall-time reader are broken too, so a validator-only fix would have brought the option back with two defects. The
   test now requires all three paths (cloned request → validator → `expandDasha`; `refocusPeriod` of a PD through a
   fake api that does the same; `model/time.ts` `wallParts` at the Chara anniversaries of 1990-06-15 15:00 Delhi and
   1985-06-15 15:00 New York, expected at 15:00:00, the entered time). Each path was checked to be detected: with
   each fix simulated in a scratch copy the test reports it working, and with all three it fails until the option
   returns.
2. **DISPUTED chip names an option that cannot be picked.** The AIFAS position of `dasha.chara.yearLength` now ends
   with "Not offered yet: sub-periods loaded on demand cannot use calendar years (dashas §8 item 23)"; the same test
   requires the clause exactly while the option is hidden.
3. **Periods that start at the birth (§8 item 20).** New vector E14-BIRTH-01 (three local-midnight births with
   UT1 − UTC < 0, default and calendar years, TS and oracle): exactly MD 1, its AD 1 and that AD's PD 1 start at
   `jdBirthUt`, which is what request 6 (S4/U4) keys on; read as UTC they fall on the previous date, where the Daśā
   tree's row age throws today.
4. **Renderer zone under drift (§1.2.2).** A third E14-ZONE-01 case, 2015-07-04 23:30 New York pinned at −05:00
   (rules −04:00); engine and oracle agree on `Z`. The renderer's copy stays a request (INT/U1).
5. **display.md.** The three duration bullets E14 had replaced there (HEAD's "Duration formatting" and H2's
   "Tolerance" and "Periods shorter than one day") are back, so display.md holds no E14 edit; the replacement bullet
   and the merge steps are in `docs/spec/redesign/E14.md` ("Merge instructions").

**Orchestrator rulings 12 and 13 (2026-12-08, zone group).**

1. **An iṣṭakāla is a zone chart (§1.2.2 `Z`, §1.6; SCOPE ruling 13).** An iṣṭakāla whose offset came from the zone's
   rules (`iana`, `iana-choice`, `iana-zoneLmt`) now gets the IANA zone in `chartWallZone` (src/shared/format.ts, so
   `dashaCalendarZone` too) and in the renderer's `chartZone`; before, it fell through to the birth's fixed offset, so
   where the clock changed between the sunrise and the birth the views read the sunrise on another clock than the
   iṣṭakāla note (IK-8): Omaha 1883-11-18 + 20 ghaṭī under `zoneLmt` showed 07:20:21 for the note's 07:29:45 (LMT
   −5:50:36), Niort 1911-03-10 + 59 ghaṭī 06:31:33 for 06:40:54 (PMT +0:09:21). Both are regression cases now
   (`test/regression/chart-zone-lmt.test.ts`, expected offsets from zdump -v); `test/dasha/calendarYear.test.ts` checks
   the three sources and an engine-resolved Ujjain iṣṭakāla, and its iṣṭakāla `birthUtcMs` case now carries the
   realistic `birthplaceLmt` (fixed). The oracle's `chart_calendar_zone` (oracle/py/dashas.py) needs the same change;
   requested from its owner.
2. **Look-back bound (§1.4; SCOPE ruling 13).** `MAX_PRE_BIRTH_PERIOD_YEARS` (21) and `MAX_PRE_BIRTH_PERIOD_DAYS`
   (8400) are exported from `src/engine/dasha/lookBack.ts`, derived from the tables and the settings schema, for the
   presence test of a chart's birthplace clock (astro-core §4.4 LM-10 "Which charts", `resolveChartTime`). The time
   group had derived the same 8400 days in `src/engine/chart.ts` as a local constant in the same pass; it now imports
   `MAX_PRE_BIRTH_PERIOD_DAYS` from `./dasha` (`shownSpan`) and the local copy is gone, so there is one derivation
   (`test/core/time.test.ts` "ruling 13: the look-back bound L" checks it at 8400 against hand arithmetic, 21 × 400).
3. **Descriptor passages (§1.2.2, §1.6).** They named only an LMT-era birth or a territory birthplace; they now add a
   birth whose shown instants, from the look-back bound on, reach the LMT era.
4. **Times title (§1.6; SCOPE ruling 13, last bullet).** The Daśā "Times" title and the one-segment test leave out a
   pinned birth's own second (display §9.6.0 `keptClockSegments`): pinned Belfast 1900-06-01 12:00 at +0:00 named
   `UTC−00:23:42, UTC−00:25:21, UTC+00:00, UTC−00:25:21, UTC+00:34:39, then Europe/London` and now names the
   unpinned clocks, `UTC−00:23:42, UTC−00:25:21, UTC+00:34:39, then Europe/London`.
5. **Civil days on the chart's clock (display §9.6.3; SCOPE ruling 12).** A committed pair: 1916-09-30T23:10Z to
   1916-10-01T23:20Z reads `in 1 d` / `1d` on Belfast's clock (IST, then Europe/London's GMT) and `in 24h 10m` /
   `24h 10m` on Europe/London (BST, then GMT); `test/dasha/e14-external.test.ts` and
   `oracle/tests/test_dasha_format.py`, both clocks written by hand from zdump -v.
