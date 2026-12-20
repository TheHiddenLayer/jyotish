# Spec: Panchanga (tithi, nakshatra, yoga, karana, vara, transition times, masa, samvatsara, muhurta periods)

Status: research output, authoritative for the engine module `engine/panchanga/*`.
Depends on: `astro-core.md` (ephemeris flags §1, `norm()` and boundary rule §1.4, ayanamsa §2, time pipeline §4,
sunrise/sunset/vara §6). Nothing here may redefine those; where this spec needs a value from there it says
"astro-core §n".

Conventions

- All angles in degrees. `norm(x)` = astro-core §1.4 (result in `[0,360)`, IEEE `360` folded to `0`).
- Indices are **0-based** in code and in the `idx` columns; traditional numbers are `idx+1`.
  Signs: Mesha (Aries) = index 0 = sign number 1 (odd). Odd/even sign = sign number odd/even.
- Every interval is **half-open** `[start, end)`: a longitude (or elongation) exactly equal to a boundary
  belongs to the **later** element. An instant exactly equal to a transition instant belongs to the later
  element.
- Instants are `jdUt` (UT1 JD; SE's built-in ΔT, astro-core §4). Local times in tables are civil time of the
  stated zone; `→ MM-DD hh:mm:ss` means "ends at".
- Sidereal longitudes: `calc_ut(jdUt, body, SEFLG_SWIEPH|SEFLG_SIDEREAL|SEFLG_SPEED)` (astro-core §2.2),
  **geocentric**: no `SEFLG_TOPOCTR`, whatever `core.positions.topocentric` says. The only topocentric values in
  this spec are the birth "topocentric dual" of §8.2. `λS` = sidereal Sun, `λM` = sidereal Moon.
- Two ayanamsa **bases** (§2.5). The **chart** basis uses `core.ayanamsa.mode` (default `LAHIRI`, astro-core
  §2.3). The **calendar** basis uses the calendar ayanamsa `calA` = `panchanga.calendarAyanamsa`, with `'chart'`
  resolved to `core.ayanamsa.mode`. §2.5.3 fixes the basis of every ayanamsa-dependent output; a section below
  that says "sidereal" without naming a basis uses the basis §2.5.3 gives for that output.
- "COMPUTED" = produced by the author with pyswisseph 2.10.03 (same C core as sweph 2.10.04) using the scripts
  in §18; "PUBLISHED" = transcribed from the cited publication; "UNVERIFIED" = not confirmed against a primary
  source or by experiment.

## 0. Citation keys

| Key | Source |
|---|---|
| SS | Sūrya Siddhānta, tr. E. Burgess (1860), `https://www.swaveda.com/texts/surya-siddhanta/<ch>/`. Chapter.verse. |
| BPHS | Brihat Parashara Hora Shastra. 46.12 (Vimshottari lord sequence beginning from Krittika) as given word-by-word at `https://enjoylearningsanskrit.com/scriptures/parashara/chapter-46/verse-12`. |
| BS | Varahamihira, Brihat Samhita ch. 98 "Nakshatra-karmaguna", vv. 4–5 (table of presiding deities), tr. N. Chidambaram Iyer (1884), `https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229361.html`. |
| SE-PRG | Swiss Ephemeris Programmer's Documentation `https://www.astro.com/swisseph/swephprg.htm`: §7.12 `swe_rise_trans()`, §7.12.1 "Sunrise in Astronomy and in Hindu Astrology", ch. 3 "Functions to find crossings of planets over positions" (`swe_solcross_ut`, `swe_mooncross_ut`; "precision is 1 milliarcsecond"). |
| PAC-NL | Positional Astronomy Centre (IMD, Kolkata), "Sidereal (Nirayana) Longitude of Sun, Moon and all planets", `https://packolkata.imd.gov.in/download/nirlon/nlongitude.htm` → `Sun.pdf`, `Moon.pdf` (daily, 2025-12-29 .. 2027-01-11). This is the Rashtriya Panchang / IAE producer. |
| PAC-PH | PAC "Phases of the Moon", `https://packolkata.imd.gov.in/phasemoon.php` (times in IST, Dec 2025 – Jan 2027). |
| PAC-SR | PAC sunrise/sunset tables, `https://packolkata.imd.gov.in/download/smrs/Delhi.pdf` (Delhi 77.20E 28.58N, 2025-12-15 .. 2026-12-31). |
| DRIK-DP | Drik Panchang day panchang, `https://www.drikpanchang.com/panchang/day-panchang.html?geoname-id=<id>&date=DD/MM/YYYY` (New Delhi 1261481 = 28°38′08″N 77°13′28″E per the site; Chennai 1264527; Trondheim 3133880; Tromsø 3133895). Accessed 2026-12-06. Times displayed to the minute. |
| DRIK-SK | Drik Panchang Sankranti list, `https://www.drikpanchang.com/sankranti/sankranti.html?year=<Y>&geoname-id=1261481`. |
| DRIK-HO | Drik Panchang Hora, `https://www.drikpanchang.com/muhurat/hora.html?geoname-id=1261481&date=14/01/2025`. |
| DRIK-CH | Drik Panchang Choghadiya, `https://www.drikpanchang.com/muhurat/choghadiya.html?geoname-id=1261481&date=14/01/2025`. |
| ADV-L | Advaita-l mailing list, "Query on the role of karaNam", Feb 2010, `https://www.advaita-vedanta.org/archives/advaita-l/2010-February/023695.html` (secondary; quotes the SS karana verse and states the practical order swaps Naga/Chatushpada "due to the influence of ... the brAhma school"). |
| WP-KAR | Wikipedia "Karana (pancanga)" (secondary; table of karana by paksha/tithi/half). |
| SD | R. Sewell & S.B. Dikshit, *The Indian Calendar* (1896), sections on true/mean sankrantis and adhika/kshaya masas. Article numbers UNVERIFIED (book not read directly; rule cross-checked empirically, §12.6). |
| CC | E.M. Reingold & N. Dershowitz, *Calendrical Calculations*, "Modern Hindu calendars" chapter (lunisolar month = sign of the Sun at the preceding new moon + 1; leap month when unchanged). Chapter/page UNVERIFIED (from memory; rule verified empirically, §12.6). |
| SE-GEN | Swiss Ephemeris General Documentation, 2.10.04 (revision 28-nov-2026), `https://www.astro.com/swisseph/swisseph.htm`: §2.8.4 "Suryasiddhanta and Aryabhata", §2.8.5 "The Spica/Citra tradition and the Lahiri ayanamsha". Accessed 2026-12-07. |
| JPL-HZ | NASA/JPL Horizons API (DE441), `https://ssd.jpl.nasa.gov/api/horizons.api`, observer table, `QUANTITIES='31'` (`ObsEcLon`/`ObsEcLat`: "Observer-centered IAU76/80 ecliptic-of-date longitude and latitude of the target centers' apparent position, with light-time, gravitational deflection of light, and stellar aberrations"); geocentric `CENTER='500@399'`, topocentric `CENTER='coord@399'`, `COORD_TYPE='GEODETIC'`, `SITE_COORD='E-lon,lat,alt-km'`; `TIME_TYPE='UT'` (UTC after 1962); `EXTRA_PREC='YES'`. Queried 2026-12-07; raw values in `test/fixtures/external/E6a.json`. |
| E6A-X | `test/fixtures/external/E6a.json`: the external vectors of §2.5 and §8.2 (input, expected, tolerance, source, how obtained). |
| PYJH | PyJHora release notes, `https://pypi.org/project/PyJHora/` (third-party Python port of Jagannatha Hora; secondary evidence only; the same key as astro-core). Accessed 2026-12-07. |

---

## 1. Empirical calibration (why the defaults are trustworthy)

These experiments justify the default engine choices; they are not optional reading for test authors.

### 1.1 SE `LAHIRI` = the official Indian (PAC / Rashtriya Panchang / IAE) nirayana longitudes

COMPUTED (`fitt.py`): PAC-NL tabulates nirayana λ of Sun (379 days) and Moon (401 days) at **0h TT** (not 0h UT:
a free fit of the time basis gave an offset of 61–69 s = ΔT). SE `calc(jdTt, ..., SIDEREAL)` with
`SE_SIDM_LAHIRI` minus PAC:

| Body | mean | sd | min | max |
|---|---|---|---|---|
| Sun | +0.002" | 0.013" | −0.021" | +0.026" |
| Moon | −0.230" | 0.016" | −0.278" | −0.200" |

⇒ sankranti instants differ by < 0.1 s and tithi/nakshatra instants by < 0.5 s from the official source.

### 1.2 Tithi/phase instants vs PAC and JPL

- PAC-PH (28 new/full moons + 4 quarters, Dec 2025 – Jan 2027, IST to the minute) vs SE elongation crossings of
  0°/90°/180°/270°: SE − PAC ∈ [−0.39, +0.57] min, mean +0.08 min (consistent with PAC rounding). Full list §17.3.
- JPL DE440s (skyfield, same ΔT) vs SE for four tithi ends (2024-11-01, 2025-01-15, 2025-10-21, 2026-04-21):
  |Δ| ≤ 0.01 s (COMPUTED, `t17.py`).

### 1.3 Sunrise convention used by published panchangas

- PAC-SR Delhi (82 parsed rows) vs SE: `upperLimbRefracted` median Δ +0.02 min (rise) / −0.23 min (set);
  `discCentreRefracted` +1.35/−1.49 min; `hinduGeometric` +4.10/−4.30 min. ⇒ PAC tabulates the astronomical
  (upper limb + refraction) sunrise.
- DRIK-DP New Delhi, 16 dates: displayed sunrise/sunset equal SE `upperLimbRefracted` rounded to the minute
  (one sunset 33 s off). This matches DRIK-SR quoted in astro-core §6.1.
- The engine default is still the one fixed in astro-core §6.1 (`hinduGeometric`). See §2.3 for the
  consequences; every sunrise-dependent vector in §17 is given for **both** conventions.

### 1.4 Drik Panchang systematic differences (needed to set tolerances against DRIK values)

- **Tithi/karana end times** (ayanamsa-independent): DRIK is 0.5–1.1 min *earlier* than SE/JPL/PAC on every
  tithi-end comparison in §17.2 (17 values; interval analysis: if Drik truncates seconds, offset ∈ [−35, −27] s; if it rounds,
  ∈ [−65, −57] s). Cause UNVERIFIED.
- **Sankranti instants**: DRIK is 7–11 min *later* than SE `LAHIRI` (2024: +7.8…+10.6 min; 2025: +7.0…+8.6 min).
  COMPUTED (`t18.py`, 24 sankrantis 2024–2025): DRIK times are reproduced by "sidereal = SE `LAHIRI_VP285`
  sidereal + Δψ" (i.e. Lahiri-VP285 *mean* ayanamsa subtracted from the apparent longitude) with residual
  mean −0.55", sd 0.98" (≈ ±0.4 min, the size of Drik's minute display). Plain `LAHIRI` leaves a 22.9" ± 2.9"
  offset. Drik's sankranti page itself refers to "285 C.E. as per Lahiri Ayanamsha".
- **Nakshatra/yoga end times** inherit both effects (≈ +0.5 min nakshatra, ≈ +1 min yoga vs SE `LAHIRI`).
- Consequently DRIK values are *cross-checks with tolerance*, not regression oracles. PAC-consistent SE values
  are the regression oracle.

### 1.5 Which ayanamsa the Rashtriya Panchang and Drik Panchang use (basis of the §2.5 default)

- SE-GEN §2.8.5: the Lahiri ayanamsa "was introduced by the Indian Calendar Reform Committee (ICRC)" in 1955,
  when the Spica-based ayanamsa was "declared the Indian standard", and it was used thereafter "for sidereal
  ephemerides and calendars published in India".
- PAC-NL, the producer of the Rashtriya Panchang, tabulates nirayana Sun and Moon equal to SE `LAHIRI` within
  0.03″ (Sun) and 0.28″ (Moon) (§1.1).
- DRIK-DP names lunar months, years and saṃvatsaras exactly as the Lahiri calendar does, including on dates where
  a Raman, Krishnamurti or Sūrya Siddhānta calendar gives a different month, adhika status, year or ayana. The
  dates are 2021-03-20, 2021-04-14, 2023-08-01, 2025-01-13, 2025-01-14, 2026-06-20, 2029-03-20 and 2029-04-20
  (E6A-X `CAL-*`; table in §2.5.9).
- PyJHora 5.0.2 reset its default ayanamsa to `LAHIRI` "to align with regular calendars" (astro-core §2.3, PYJH).

Conclusion: in the drik (modern-ephemeris) almanacs evidenced above, the Rashtriya Panchang and Drik Panchang, the
calendar elements (masa, adhika status, year, saṃvatsara, saṃkrānti, ayana, ṛtu) are Lahiri facts. A chart drawn
with another ayanamsa does not change them. §2.5 makes this the default.

Scope of the claim. It covers those almanacs only. Almanacs computed by the traditional vākya or Sūrya Siddhānta
(ārṣa) methods, such as the Tamil vākya pañcāṅgams, use their own tables and mean motions and no modern ayanāṃśa. No
calendar ayanāṃśa setting reproduces them (§2.5.6), and none of their dates is a vector here.

---

## 2. Inputs, settings, global rules

### 2.1 Settings (all keys under `panchanga.` unless stated)

| Key | Default | Alternatives | Section |
|---|---|---|---|
| `ayanamsa.mode` (astro-core) | `LAHIRI` | astro-core §2.4; `drikCompat` is NOT provided (§1.4 fit is empirical; UNVERIFIED as Drik's actual algorithm) | 1.1 |
| `sunrise.definition` (astro-core) | `hinduGeometric` | `discCentreRefracted`, `upperLimbRefracted` (= PAC, Drik site default) | 2.3 |
| `panchanga.karana.fixedOrder` | `shakuniChatushpadaNaga` | `suryaSiddhanta` (Shakuni, Naga, Chatushpada, Kimstughna) | 6 |
| `panchanga.masa.display` | `both` | `amanta`, `purnimanta` | 12 |
| `panchanga.year.startsAtAdhikaChaitra` | `true` | `false` | 13.1 |
| `panchanga.samvatsara.north` | `jovianAtMeshaSankranti` | `fixedOffset` (VS + 9, no expunction) | 13.4 |
| `panchanga.ritu.system` | `lunar` | `solarSidereal`, `solarTropical` | 14.2 |
| `panchanga.ayana.system` | `sidereal` | `tropical` | 14.1 |
| `panchanga.hora.system` | `unequal` | `equal60` | 15.4 |
| `panchanga.abhijit.wednesday` | `none` | `show` | 15.3 |
| `panchanga.choghadiya.enabled` | `true` | `false` | 15.5 |
| `panchanga.nearBoundarySeconds` | `60` | any ≥ 0 | 9.4 |
| `panchanga.calendarAyanamsa` | `LAHIRI` for new settings; `chart` for settings written before defaults epoch 1 (D21, §2.5.7) | `chart`; any selectable `ayanamsa.mode` (astro-core §2.4, `SELECTABLE_AYANAMSA_MODES`) | 2.5 |
| `positions.topocentric` (astro-core §2.1) | `false` | `true` (adds the topocentric dual of §8.2; the panchanga itself stays geocentric) | 8.2 |

### 2.2 Element functions (all strictly increasing in time)

| Element | angle function `f(t)` | span `S` | count | index |
|---|---|---|---|---|
| tithi | `E(t) = norm(λM − λS)` | 12° | 30 | `floor(E/12)` |
| karana | `E(t)` | 6° | 60 | `floor(E/6)` |
| nakshatra | `λM` | 40/3° = 13°20′ | 27 | `floor(λM·3/40)` |
| pada (global) | `λM` | 10/3° = 3°20′ | 108 | `floor(λM·3/10)`; pada-in-nak = `that mod 4 + 1` |
| yoga | `Y(t) = norm(λM + λS)` | 40/3° | 27 | `floor(Y·3/40)` |
| Moon rashi | `λM` | 30° | 12 | `floor(λM/30)` |
| Sun rashi (sankranti) | `λS` | 30° | 12 | `floor(λS/30)` |

Sources: SS 2.64 ("The portion (bhoga) of an asterism is eight hundred minutes; of a lunar day (tithi), in
like manner, seven hundred and twenty"), SS 2.65 (yogas from the sum of the longitudes of Sun and Moon), SS 2.66
(tithis from Moon's longitude minus Sun's), SS 2.69 (karana = half the portion of a tithi). Verse wording
re-checked by reviewer at the SS URL, ch. 2.

Index arithmetic rules (MUST, for bit-identical results across TS/Python):
- Compute `norm()` first, then the index with the exact expressions in the table (`L*3/40`, not `L/13.3333`).
  Clamp the result to `count−1` (guards `norm` returning `359.99999999999994` and products rounding up).
- `E` and `Y` are recomputed from `λM`, `λS` at the same instant; never difference two separately normalised
  values without `norm`.
- Monotonicity: `dE/dt` ∈ ~[10.7, 14.4] °/day (bound used for step sizing: [10, 15.5]), `dλM/dt` ∈ ~[11.7, 15.4] °/day, `dY/dt` ∈ ~[12.7, 16.5] °/day,
  `dλS/dt` ∈ ~[0.95, 1.02] °/day (all > 0; Sun and Moon are never retrograde). Every element therefore occurs
  once per cycle and transitions are single roots.

### 2.3 Sunrise: which definition the panchanga uses

The panchanga day, vara, udaya-tithi, kshaya/vriddhi flags, Rahu kalam etc., hora and choghadiya use
`sunriseOnCivilDate`, `sunriseBefore`, and the matching sunset from astro-core §6.2 with the **global**
`sunrise.definition`. No panchanga-local override exists (one source of truth, so chart vara and panchanga vara
can never disagree).

Consequences that the UI must state in the panchanga footer: "Sunrise: <definition>". With the default
`hinduGeometric`, sunrise is 3.4–4.3 min later and sunset 3.4–4.3 min earlier than in PAC/Drik tables in India
(astro-core §6.3), so Rahu kalam etc. shift by up to ~4 min and, rarely, the udaya tithi differs (example §17.4,
2025-12-20). A user wanting Drik/Rashtriya-Panchang-identical day boundaries selects
`sunrise.definition = upperLimbRefracted`.

Element transition instants (§9) do **not** depend on sunrise or place.

### 2.4 Time zone handling

Each output instant is converted to local civil time individually with the IANA zone of the place (astro-core
§4.2), so a DST change inside a panchanga day is honoured (e.g. Trondheim vectors are in CEST = UTC+2).
Display: times after local midnight are suffixed with the next date; an element that is still running at the
next sunrise is shown with its actual end date/time (Drik prints "Full Night"; app shows the time and a
"past next sunrise" marker).

### 2.5 Calendar ayanamsa (D5, D5′; plan E6 items 1 and 3)

#### 2.5.1 Resolution

```
chartA(s)      = s.core.ayanamsa.mode
calA(s)        = (s.panchanga.calendarAyanamsa == 'chart') ? chartA(s) : s.panchanga.calendarAyanamsa
chartGeo(s)    = s with core.positions.topocentric := false
calSettings(s) = chartGeo(s) with core.ayanamsa.mode := calA(s)
```

- Every other key of `calSettings` is the one in `s`. In particular, the USER parameters (`core.ayanamsa.userT0JdTt`,
  `userAyanT0Deg`, `userAyanT0Kind`, astro-core §2.4) apply to a calendar ayanamsa of `USER` exactly as they apply to
  a chart ayanamsa of `USER`: there is only one set of USER parameters.
- `calA` is never `'chart'`. The two bases **differ** iff `calA ≠ chartA` (string comparison of the resolved modes).
- Identity: if `calA == chartA`, then `calSettings ≡ chartGeo`. So `'chart'` and the chart's own mode named
  explicitly give bit-identical output. Both reproduce the release before defaults epoch 1, which computed every
  limb with `chartGeo` (plan E6 acceptance: "`calendarAyanamsa='chart'` reproduces today's outputs exactly").
- `effectiveCalendarAyanamsa(s)` in `src/shared/settings/panchanga.ts` is `calA`.

#### 2.5.2 Rule

- **Calendar basis** (D5): the lunar month (amanta and purnimanta, with the adhika and kshaya flags), the year
  numbers and the three saṃvatsaras, the saṃkrānti instants and the Sun-sign spans, ayana and ṛtu (every system),
  and the **birth yoga** (a DISPUTED convention, see below). Every ayanamsa-dependent field of the day panchanga is
  also on this basis (§2.5.3).
- **Chart basis**: the birth nakshatra and pada (the janma nakshatra, which seeds the daśās and the tārās), and the
  birth Sun and Moon signs. These must agree with the chart's planet table.
- Reason: the calendar elements of the Lahiri almanacs (the Rashtriya Panchang and Drik Panchang) are Lahiri facts
  (§1.5). If they followed a non-Lahiri chart ayanamsa, they would contradict those almanacs. Example: under RAMAN,
  New Delhi 2021-03-20 would be Adhika Chaitra, Shaka 1943 Plava, where DRIK-DP prints Phalguna, Shaka 1942
  Sharvari (E6A-X `CAL-01`).
- **Birth yoga: DISPUTED (convention).** D5 puts it on the calendar basis, so that it is the almanac's yoga at the
  moment of birth (DRIK-DP, E6A-X `BIRTH-01`). It is the one birth limb whose basis is "calendar" while its
  neighbours are "chart", which is why every ayanamsa-dependent limb carries `basis` (D5′, §2.5.4). The convention
  is disputed because the chart does use the yoga, through the Yogī:
  - The Yogī point is `λS + λM + 93°20′` (points §3.1, JHora-verified, E9-X `YG-01`). 93°20′ is exactly 7
    nakṣatras of 13°20′, so the Yogī nakṣatra is `(nitya-yoga index + 7) mod 27`, and the Yogī graha, its lord, is
    the traditional Yogī of the birth yoga (Viṣkambha → Puṣya → Śani). The Avayogī follows from the Yogī
    (points §3.3).
  - The Yogī and Avayogī use the chart ayanāṃśa (points §3). With `calA ≠ chartA`, the yoga shown and the chart's
    Yogī can therefore belong to different yogas. In `BIRTH-01` (chart RAMAN, calendar LAHIRI) the yoga shown is
    Vaidhṛti (index 26, LAHIRI `Y` = 359.0047°), whose Yogī would be Punarvasu (Guru). The chart's Yogī point is at
    95.231° in Puṣya (Śani), the Yogī of Viṣkambha, which is the RAMAN yoga (`Y` = 1.8973°). These values were
    COMPUTED with pyswisseph 2.10.03, independently of the engine.
  - How often this happens: for births at 12:00 IST on every day of 2024 at New Delhi (RAMAN chart, LAHIRI
    calendar), 79 of 366 (21.6%) have `(calendar yoga + 7) mod 27 ≠` the chart's Yogī nakṣatra (COMPUTED,
    pyswisseph). RAMAN − LAHIRI = −1.4463° moves `Y` by 2.89°, about 22% of a 13°20′ yoga.
  - JHora and PyJHora use one ayanāṃśa for the whole chart, pañcāṅga included: since PyJHora 4.5.5 the
    "ayanamsa_mode argument has been removed as an argument from all functions" (PYJH release notes; one global
    mode). The birth yoga and the Yogī never disagree there. That JHora computes its birth pañcāṅga with the chart
    ayanāṃśa is UNVERIFIED: JHora itself was not run.
  - The alternative convention puts the birth yoga on the chart basis. Every birth limb would then use the chart
    ayanāṃśa, and the calendar basis would hold the masa, year, saṃkrānti, ayana and ṛtu. Which convention to adopt
    is open (§2.5.10 item 3). Until it is decided, the engine keeps D5, and the §2.5.5 note (item 1) says that the
    Yogī and Avayogī use the chart ayanāṃśa.
- Tithi, karana and paksha depend only on `λM − λS`, so they are ayanamsa-invariant (§3). The birth values are
  computed with `chartGeo`, which keeps them bit-identical to the earlier release.

#### 2.5.3 Basis of every output

Birth panchanga (§8):

| Output fields | Settings used | Basis |
|---|---|---|
| `tithi` (index, start, end, paksha, numberInPaksha, elapsedFraction), `karana` (index, start, end, name, elapsedFraction), `paksha` | `chartGeo` | chart (invariant) |
| `nakshatra` (index, start, end, pada, lord, elapsedFraction), `moonSign`, `sunSign` | `chartGeo` | **chart** |
| `yoga` (index, start, end, elapsedFraction) | `calSettings` | **calendar** |
| `masa` (amanta with its `start`/`end` new moons; purnimanta) and the `MASA_NEAR_BOUNDARY` test (§12.2) | `calSettings` | calendar |
| `year` (every field, §13) | `calSettings` | calendar |
| `ayana` (§14.1, both systems), `ritu` (§14.2, every system) | `calSettings` | calendar |
| `sun`, `vara`, `dayNight` | astro-core §6 | none (sunrise) |
| `topocentric` | §8.2 | each limb as its geocentric field |

Day panchanga (the §16 record; that section belongs to plan E6b, but the basis is fixed here). Every
ayanamsa-dependent field is computed with `calSettings`. These are:
- the `tithi`, `nakshatra` (with `padaEnds`), `yoga`, `karana`, `moonRashi` and `sunRashi` lists;
- `moonSignAtSunrise` and `sunSignAtSunrise`;
- the udaya values, kshaya and vriddhi (§9.3) and the near-boundary checks (§9.4);
- `masa`, `paksha`, `year`, `ayana` and `ritu`.

Tithi and karana are ayanamsa-invariant. They are computed with `calSettings` only so that one day record has one
basis. With `calA ≠ chartA`, their instants agree with chart-basis instants to within the root finder's 0.01 s
(§9.1). Sunrise, sunset, vara, kalams, muhurtas, horas and choghadiya do not depend on an ayanamsa.

The calendar functions themselves (§10 saṃkrānti, §12 masa, §13 years, §14 ayana and ṛtu) are defined on the
calendar basis. Whichever module calls them, they resolve `calSettings` from the settings they are given and
evaluate every `λS`, `λM` and `E` inside them with it. This includes:
- the saṃkrānti functions of §10: the next saṃkrānti after an instant, the saṃkrāntis in a window, and the
  saṃkrānti-within-60-s test;
- the new moons `nm1`/`nm2` and the near-boundary refinement;
- `chaitraStarts`, `yearStart` and `MeshaSankranti(G)`;
- the north-saṃvatsara bracket of Review log R2.

The element functions of §2.2 are different. All seven of them (tithi, karana, nakshatra, pada, yoga, Moon rashi and
Sun rashi) use the ayanāṃśa of the settings they are given, with topocentric positions off. They resolve nothing.
- The birth panchanga passes `chartGeo` or `calSettings` per the table above, and the day panchanga passes
  `calSettings`.
- The Sun-rashi element (whose crossings are the saṃkrāntis) is no exception. Under `chartGeo(s)` it gives the
  chart-basis Sun sign and its span, as unknown-time §7.2 requires for the birth `panchanga.sunSign` row ("the
  `sunRashi` index on chartGeo"). Under `calSettings(s)` it gives the calendar Sun-sign span and the saṃkrāntis.
- So any reader of a calendar quantity through an element function must pass `calSettings` itself. Examples are the
  day record's `sunRashi` list and the `solar_month` saṃkrānti instants of the `panchanga-ext` dump (§16.4).
- The birth `sunSign` is the chart-basis index `floor(λS/30)` at the instant. It has no span.

Test properties (each bit-exact):
- **P1.** For every mode X, `{core.ayanamsa.mode: X, calendarAyanamsa: 'chart'}` and
  `{core.ayanamsa.mode: X, calendarAyanamsa: X}` give identical output. The one exception is the §2.5.5 note when
  `X ≠ 'LAHIRI'`: it reports the raw setting, so its `data.setting` (`'chart'` vs `X`) and its sentence 2 (present
  only for `'chart'`) differ. Every computed field, and the note's `code`, `severity`, `source`, `data.calendar`
  and `data.chart`, are identical.
- **P2.** For a fixed `calA`, every calendar-basis field above is independent of `core.ayanamsa.mode` and of
  `core.positions.topocentric`.
- **P3.** Every chart-basis field is independent of `panchanga.calendarAyanamsa`.
- **P4.** `calendarAyanamsa = 'chart'` reproduces the stored values of `test/fixtures/settings-epoch0-golden.json`,
  including the cases `themeRaman` (RAMAN) and `themeKp` (KRISHNAMURTI + Placidus). That fixture's birth-panchanga
  projection was computed by the release before C1, and it is never regenerated, with one exception (Port-C ruling
  C121). Three leaves, `panchanga.sun.sunrise`, `sunset` and `nextSunrise`, were re-pinned once in all 10 cases,
  because SE's slow search at every latitude (astro-core §6.2, Port-C ruling C51) moves them.
  - Their values come from the raw-SE script `oracle/tools/golden_sun.py`, not from the app's code. It calls
    `rise_trans` for the Sun with `SE_BIT_HINDU_RISING | SE_BIT_FORCE_SLOW_METHOD`, `SEFLG_SWIEPH`, geopos altitude 0
    (`useElevation` is off), 1013.25 hPa and 15 °C. The sunrise is searched from A(n) (astro-core §6.4) of the
    birth's Vedic day, the sunset from that sunrise, and the next sunrise from A(n + 1).
  - pyswisseph 2.10.03 and sweph 2.10.04 give these values bit for bit. The release's own values, from SE's fast
    search, lay 2.45 to 5.43 ms from them.
  - Every other leaf is the release's, and the comparison is unchanged.

#### 2.5.4 Echo fields (D5′; plan E6 item 3)

The engine always emits these fields. They keep the optional `?` of the C1 seam in
`src/shared/types/panchanga.ts` only until the renderer's mock engine emits them too; consumers may rely on them
for engine output.
- `BirthPanchanga.calendarAyanamsa` and `DayPanchanga.calendarAyanamsa` = `calA` (a mode, never `'chart'`).
- `BirthPanchanga.basis = {nakshatra: 'chart', yoga: 'calendar', moonSign: 'chart', sunSign: 'chart'}`.
  - The value is constant. It states which setting each limb follows, not whether the two settings currently
    differ.
  - `nakshatra` covers the pada and the lord.
- `DayPanchanga.ayanamsaMode = chartA`, with its meaning unchanged.
  - The day record has no per-limb `basis`, because every ayanamsa-dependent field in it is calendar-basis
    (§2.5.3).
  - The UI compares `calendarAyanamsa` with `ayanamsaMode`.
- `ayanaSystem = panchanga.ayana.system` and `rituSystem = panchanga.ritu.system`, in both records (§14).
- UI contract (D5′):
  - When `calA ≠ chartA`, each ayanamsa-dependent limb is labelled with the ayanamsa of its basis, e.g.
    "Yoga · Lahiri" next to "Nakṣatra · Raman".
  - When the two are equal, no basis labels are shown.
  - Ayana and ṛtu always show their system (§14).

#### 2.5.5 Note `PANCHANGA_CALENDAR_AYANAMSA` (severity `info`, D22)

- **When.** Emitted iff `calA ≠ chartA` or `calA ≠ 'LAHIRI'`.
  - Once per birth panchanga, into the chart's warnings, after `SUNRISE_POLAR` and `MASA_NEAR_BOUNDARY` and
    before `PANCHANGA_TOPOCENTRIC_DIFFERS` (§8.2).
  - Once per day panchanga, as the last entry of its `warnings`. Polar days included: their element lists are
    still calendar-basis.
- **Fields.** `source = 'panchanga §2.5'`.
  `data = {calendar: calA, chart: chartA, setting: <raw panchanga.calendarAyanamsa value>}`.
- **Message.** The sentences below, in this order, each only when its condition holds, joined by one space.
  Ayanamsas are named by their Settings display names: the labels of the chart-ayanāṃśa list (astro-core §2.4,
  §2.4.2). The calendar-role suffix " (approximation)" of §2.5.6 is not part of the name; sentence 4 says it.

  | Mode | Name | Mode | Name |
  |---|---|---|---|
  | `LAHIRI` | Lahiri | `YUKTESHWAR` | Yukteshwar |
  | `LAHIRI_ICRC` | Lahiri (ICRC) | `TRUE_PUSHYA` | True Puṣya |
  | `LAHIRI_1940` | Lahiri (1940) | `TRUE_REVATI` | True Revatī |
  | `LAHIRI_VP285` | Lahiri (VP285) | `SURYASIDDHANTA` | Sūrya Siddhānta |
  | `TRUE_CITRA` | True Citrā | `SS_CITRA` | Sūrya Siddhānta (Citrā) |
  | `KRISHNAMURTI` | Krishnamurti | `FAGAN_BRADLEY` | Fagan-Bradley (Western sidereal) |
  | `KRISHNAMURTI_VP291` | Krishnamurti (VP291) | `USHA_SHASHI` | Usha-Shashi |
  | `RAMAN` | Raman | `USER` | User-defined |

  1. `calA ≠ chartA`:
     - birth panchanga (two sentences; the second is there because the birth yoga and the chart's Yogī can
       disagree, §2.5.2): "The calendar elements (lunar month, year, saṃvatsara, saṃkrāntis, sidereal ayana and
       ṛtu, and the yoga) use <calA>; the nakṣatra, pāda and the Sun and Moon signs use the chart's <chartA>. The
       Yogī and Avayogī also use the chart's <chartA>, so they can differ from those of the yoga shown."
     - day panchanga, where every ayanamsa-dependent field is calendar-basis: "This day's nakṣatra, yoga, Sun and
       Moon signs, saṃkrānti, lunar month, year, saṃvatsara, sidereal ayana and ṛtu use <calA>, not the chart's
       <chartA>."
     - (Strings pass, 2026-12-08, SCOPE ruling 14: *saṃkrānti* with the anusvāra ṃ, संक्रान्ति, in both sentences;
       they wrote "saṅkrānti".)
  2. `setting == 'chart'` and `calA ≠ 'LAHIRI'`: "The calendar follows the chart ayanāṃśa <chartA> (setting
     "Same as the chart")."
  3. `calA ≠ 'LAHIRI'`: "The Rāṣṭrīya Pañcāṅga and Drik Panchang use Lahiri, so the lunar month, year and
     saṃvatsara can differ from theirs." It names the two Lahiri almanacs of §1.5, not every Indian almanac:
     vākya and Sūrya Siddhānta almanacs use no modern ayanāṃśa (§1.5). (Strings pass, 2026-12-08: it began "The
     Rashtriya Panchang"; the government almanac's name is IAST, as the Settings screen writes it, and "Drik
     Panchang", a website's brand name, stays as it is.)
  4. `calA == 'SURYASIDDHANTA'`: the sentence of §2.5.6.

Sentence 2 is what keeps an upgraded non-Lahiri user's calendar from silently following the chart ayanamsa
(§2.5.7).

#### 2.5.6 `SURYASIDDHANTA` as a calendar ayanamsa is an approximation

- **Definition.** SE `SE_SIDM_SURYASIDDHANTA` (21) is defined in SE-GEN §2.8.4:
  - ayanamsa 0 at 499-03-21 7:30:31.57 UT, the ingress of the mean Sun into Aries "at point of mean equinox of
    date";
  - the mean Sun is taken from modern algorithms (Simon et al. 1994).

  A calendar computed with it is therefore the modern true Sun and Moon minus that ayanamsa.
- **Why it is only an approximation.** That calendar reproduces neither the Sūrya Siddhānta's own calendar nor
  the Lahiri almanacs.
  - The Sūrya Siddhānta's calendar uses its own mean motions and equation of centre. Its sidereal year is
    1 577 917 828 / 4 320 000 = 365.258756 days (§13.4 constants).
  - Example (COMPUTED contrast, pyswisseph 2.10.03): with this ayanamsa, Meṣa saṃkrānti 2025 is 2025-04-11
    02:50 IST. With Lahiri it is 2025-04-14 03:21 IST (DRIK-SK 03:30), and Puthandu and Vishu were observed on
    14 April 2025 (E6A-X `SS-01`).
- **Labelling.**
  - As a calendar ayanamsa, Settings labels it with its display name plus " (approximation)":
    "Sūrya Siddhānta (approximation)".
  - The §2.5.5 note adds: "Here the Sūrya Siddhānta ayanāṃśa is an approximation: modern positions with the
    Sūrya Siddhānta zero point (499 CE), not the Sūrya Siddhānta's own calendar." The ayanamsa's display name
    (§2.5.5) and the text's name are now the same, "Sūrya Siddhānta" (two words, ruling W5, Wave 2A close,
    2026-12-09; the display name was the one word "Sūryasiddhānta" before).
  - As a chart ayanamsa it is unchanged (astro-core §2.4).

#### 2.5.7 Defaults and upgrade (D21)

- New settings (a fresh install, or reset to defaults) get `LAHIRI`.
- Settings and chart snapshots written before defaults epoch 1 have no `calendarAyanamsa` key. The upgrade
  (`UPGRADES[1]` in `src/shared/settings/panchanga.ts`) fills in `'chart'`, the behaviour-preserving value,
  whatever their ayanamsa.
- `DEFAULT_CHANGES` holds `{key: 'panchanga.calendarAyanamsa', from: 'chart', to: 'LAHIRI', epoch: 1}`, with
  `source` = `'panchanga §2.5'`.
  - A stored `'chart'` therefore appears in the one-time notice.
  - Adopting it changes output only when `chartA ≠ 'LAHIRI'` (by P1).
- Saved-chart snapshots are never rewritten.
- The KP preset (astro-core §5.3) sets `core.ayanamsa.mode` and never touches `calendarAyanamsa`.
  - A new KP user's calendar stays on Lahiri.
  - An upgraded KP user's calendar (`'chart'`) follows KRISHNAMURTI until they adopt the change. The §2.5.5 note
    (sentences 2 and 3) says so.

#### 2.5.8 Boundaries

This section adds no boundary rule. The §2.2 index rules, the half-open intervals, the §9.1 root finder
(10 ms) and the §12.2 near-boundary rule all apply unchanged; only the ayanamsa used for `λS` and `λM` changes.

Consequence: a birth can have a masa built from calendar-basis new moons and a tithi built from the chart-basis
elongation. Both are ayanamsa-invariant to floating-point noise, and their instants agree to within the root
finder's 0.01 s.

#### 2.5.9 External vectors (E6A-X; New Delhi 28.63576 N, 77.22445 E, IST)

"Contrast" values are what the chart ayanamsa alone would give (`calendarAyanamsa = 'chart'`). They were
COMPUTED with an independent pyswisseph 2.10.03 script, not with this engine. They only show that the vector
discriminates between the two rules.

| ID | Input | Settings | Expected (source) | Contrast |
|---|---|---|---|---|
| CAL-01 | day 2021-03-20 | core RAMAN, cal LAHIRI | amanta and purnimanta Phalguna (not adhika); Shaka 1942 Sharvari; VS 2077 Pramadicha; Kartikadi VS 2077 Paridhavi; lunar ṛtu Shishira (DRIK-DP) | Adhika Chaitra; Shaka 1943 Plava; Vasanta |
| CAL-02 | day 2021-04-14 | core ∈ {LAHIRI, RAMAN, KRISHNAMURTI, TRUE_CITRA, YUKTESHWAR, TRUE_PUSHYA}, cal LAHIRI | Chaitra (both systems); Shaka 1943 Plava; VS 2078 Ananda; Sun sign Mesha (DRIK-DP) | cal SURYASIDDHANTA: Vaishakha |
| CAL-03 | day 2023-08-01 | core RAMAN, cal LAHIRI | Adhika Shravana (both); Shaka 1945 Shobhakrit; VS 2080 Nala (DRIK-DP) | nija Shravana |
| CAL-04 | day 2026-06-20 | core RAMAN, cal LAHIRI | nija Jyeshtha (both); Shaka 1948 Parabhava; VS 2083 Siddharthi (DRIK-DP) | Adhika Ashadha |
| CAL-05 | day 2025-01-13 | core RAMAN, cal LAHIRI | Sun Dhanu at sunrise, no saṃkrānti; sidereal ayana Dakshinayana; lunar ṛtu Hemanta; Ardra ends 10:38; Vaidhriti ends 01-14 04:39; Moon in Mithuna until 01-14 04:19 (DRIK-DP) | Sun Makara; Uttarayana; Ardra ends 08:05:50; Vaidhriti ends 23:51:47; Mithuna until 01:44:59 |
| CAL-06 | day 2025-01-14 | core RAMAN, cal LAHIRI | Sun Dhanu at sunrise, Makara saṃkrānti today (DRIK 09:03; SE-Lahiri 08:55:42, DRIK expected 5–12 min later, §1.4); Vishkambha ends 01-15 02:59; amanta Pausha / purnimanta Magha (Krishna paksha); Dakshinayana; Hemanta (DRIK-DP) | Sun Makara, no saṃkrānti today; Vishkambha ends 22:05:23; Uttarayana |
| CAL-07 | days 2029-03-20 and 2029-04-20 | core KRISHNAMURTI, cal LAHIRI | Adhika Chaitra (both), then nija Chaitra (both); Shaka 1951 Saumya; VS 2086 Rudhirodgari (DRIK-DP) | Chaitra, then Adhika Vaishakha (KP Meṣa saṃkrānti 01:31:53, before the 03:10:11 new moon) |
| AYR-01 | day 2025-01-13 | `ayana.system`, `ritu.system` swept | sidereal Dakshinayana, tropical Uttarayana; lunar Hemanta, solarTropical Shishira (DRIK-DP "Vedic"/"Drik" labels); echoes equal the settings | — |
| BIRTH-01 | birth 2025-01-14 03:00 IST | core RAMAN, cal LAHIRI | yoga Vaidhriti (calendar basis, a DISPUTED convention, §2.5.2: the chart's Yogī point, 95.231° in Pushya, is Vishkambha's; DRIK-DP "Vaidhriti upto 04:39 AM, Jan 14"); tithi Purnima; masa Pausha (both); Dakshinayana; chart basis: Moon Karka, Punarvasu pada 4, Sun Makara (DRIK-DP Lahiri: Moon enters Karka 04:19, Sun Makara 09:03; RAMAN − LAHIRI = −1.4463°; every margin ≥ 0.70°) | yoga Vishkambha; Uttarayana |
| SS-01 | Meṣa saṃkrānti 2025 | cal SURYASIDDHANTA vs LAHIRI | almanac: 2025-04-14 (DRIK-SK 03:30; Puthandu, Vishu 14 April) | SURYASIDDHANTA 2025-04-11 02:50:24 |

Tolerances: indices, booleans and years are exact. Against DRIK end times: nakshatra and Moon sign ±2 min, yoga
±3 min, saṃkrānti DRIK − engine ∈ [+5, +12] min (§1.4, §17 intro). Sunrise-dependent values use the app default
`hinduGeometric`; no listed value lies within 10 min of either sunrise convention.

#### 2.5.10 Open items

1. `SS_CITRA` (SE 26, Spica at polar 180° in 499 CE) is the same kind of modern SE construction from Sūrya
   Siddhānta star data, but the plan names only `SURYASIDDHANTA`. It gets no "approximation" label until a
   source is found that settles it.
2. Tara and Chandra bala of a day against a natal chart (plan E6 item 6, §15–§16) compare the day's
   calendar-basis Moon with the natal chart-basis janma nakshatra. When `calA ≠ chartA`, the transit Moon should
   be evaluated on the chart basis. This is a request to E6b.
3. The basis of the birth yoga is DISPUTED (§2.5.2). D5 keeps it on the calendar basis. The alternative puts it on
   the chart basis, so that every birth limb uses the chart ayanāṃśa and agrees with the chart's Yogī, as in
   JHora and PyJHora. Moving it would change `basis.yoga` to `'chart'`, the birth `yoga` fields, the topocentric
   dual's yoga (§8.2), item 1 of the §2.5.5 note, and `BIRTH-01`. The day panchanga would not change.

---

## 3. Tithi

Definition: §2.2. Paksha: `idx 0..14` = Shukla (bright), `15..29` = Krishna (dark). Tithi number in paksha
= `idx mod 15 + 1`; the 15th of Shukla is Purnima, the 15th of Krishna is Amavasya.

| idx | No. | Paksha | No. in paksha | Name | E from | E to (excl.) |
|---|---|---|---|---|---|---|
| 0 | 1 | Shukla | 1 | Pratipada | 0° | 12° |
| 1 | 2 | Shukla | 2 | Dwitiya | 12° | 24° |
| 2 | 3 | Shukla | 3 | Tritiya | 24° | 36° |
| 3 | 4 | Shukla | 4 | Chaturthi | 36° | 48° |
| 4 | 5 | Shukla | 5 | Panchami | 48° | 60° |
| 5 | 6 | Shukla | 6 | Shashthi | 60° | 72° |
| 6 | 7 | Shukla | 7 | Saptami | 72° | 84° |
| 7 | 8 | Shukla | 8 | Ashtami | 84° | 96° |
| 8 | 9 | Shukla | 9 | Navami | 96° | 108° |
| 9 | 10 | Shukla | 10 | Dashami | 108° | 120° |
| 10 | 11 | Shukla | 11 | Ekadashi | 120° | 132° |
| 11 | 12 | Shukla | 12 | Dwadashi | 132° | 144° |
| 12 | 13 | Shukla | 13 | Trayodashi | 144° | 156° |
| 13 | 14 | Shukla | 14 | Chaturdashi | 156° | 168° |
| 14 | 15 | Shukla | 15 | Purnima | 168° | 180° |
| 15 | 16 | Krishna | 1 | Pratipada | 180° | 192° |
| 16 | 17 | Krishna | 2 | Dwitiya | 192° | 204° |
| 17 | 18 | Krishna | 3 | Tritiya | 204° | 216° |
| 18 | 19 | Krishna | 4 | Chaturthi | 216° | 228° |
| 19 | 20 | Krishna | 5 | Panchami | 228° | 240° |
| 20 | 21 | Krishna | 6 | Shashthi | 240° | 252° |
| 21 | 22 | Krishna | 7 | Saptami | 252° | 264° |
| 22 | 23 | Krishna | 8 | Ashtami | 264° | 276° |
| 23 | 24 | Krishna | 9 | Navami | 276° | 288° |
| 24 | 25 | Krishna | 10 | Dashami | 288° | 300° |
| 25 | 26 | Krishna | 11 | Ekadashi | 300° | 312° |
| 26 | 27 | Krishna | 12 | Dwadashi | 312° | 324° |
| 27 | 28 | Krishna | 13 | Trayodashi | 324° | 336° |
| 28 | 29 | Krishna | 14 | Chaturdashi | 336° | 348° |
| 29 | 30 | Krishna | 15 | Amavasya | 348° | 360° |

Spelling variants accepted on input/display: Prathama = Pratipada, Dvitiya = Dwitiya, Shasthi = Shashthi,
Dvadashi = Dwadashi, Purnimasi/Pournami = Purnima, Amavasya/Amavasai.

Tithi is ayanamsa-independent (the ayanamsa cancels in `λM − λS`; SE sidereal = tropical − ayanamsa,
astro-core §2.2).

---

## 4. Nakshatra and pada

Definition §2.2. 27 equal divisions from sidereal 0° Mesha (SS 2.64). Pada = quarter = 3°20′.
Lord = Vimshottari dasha lord: BPHS 46.12 gives the sequence Sun, Moon, Mars, Rahu, Jupiter, Saturn, Mercury,
Ketu, Venus beginning from Krittika, repeated three times; hence Ashwini → Ketu. Deities: BS 98.4–5 (with the
variants noted below).

| idx | No. | Name | Start | End (excl.) | Lord | Deity (BS 98.4–5) | Pada starts (1/2/3/4) | Rashi |
|---|---|---|---|---|---|---|---|---|
| 0 | 1 | Ashwini | 0°00′00″ | 13°20′00″ | Ketu | Ashvini Kumaras (Ashvins) | 0°00′00″ / 3°20′00″ / 6°40′00″ / 10°00′00″ | Mesha |
| 1 | 2 | Bharani | 13°20′00″ | 26°40′00″ | Venus | Yama | 13°20′00″ / 16°40′00″ / 20°00′00″ / 23°20′00″ | Mesha |
| 2 | 3 | Krittika | 26°40′00″ | 40°00′00″ | Sun | Agni | 26°40′00″ / 30°00′00″ / 33°20′00″ / 36°40′00″ | Mesha (p1) → Vrishabha (p2–4) |
| 3 | 4 | Rohini | 40°00′00″ | 53°20′00″ | Moon | Prajapati (Brahma) | 40°00′00″ / 43°20′00″ / 46°40′00″ / 50°00′00″ | Vrishabha |
| 4 | 5 | Mrigashira | 53°20′00″ | 66°40′00″ | Mars | Soma | 53°20′00″ / 56°40′00″ / 60°00′00″ / 63°20′00″ | Vrishabha (p1–2) → Mithuna (p3–4) |
| 5 | 6 | Ardra | 66°40′00″ | 80°00′00″ | Rahu | Rudra | 66°40′00″ / 70°00′00″ / 73°20′00″ / 76°40′00″ | Mithuna |
| 6 | 7 | Punarvasu | 80°00′00″ | 93°20′00″ | Jupiter | Aditi | 80°00′00″ / 83°20′00″ / 86°40′00″ / 90°00′00″ | Mithuna (p1–3) → Karka (p4) |
| 7 | 8 | Pushya | 93°20′00″ | 106°40′00″ | Saturn | Brihaspati | 93°20′00″ / 96°40′00″ / 100°00′00″ / 103°20′00″ | Karka |
| 8 | 9 | Ashlesha | 106°40′00″ | 120°00′00″ | Mercury | Sarpa (Nagas) | 106°40′00″ / 110°00′00″ / 113°20′00″ / 116°40′00″ | Karka |
| 9 | 10 | Magha | 120°00′00″ | 133°20′00″ | Ketu | Pitris | 120°00′00″ / 123°20′00″ / 126°40′00″ / 130°00′00″ | Simha |
| 10 | 11 | Purva Phalguni | 133°20′00″ | 146°40′00″ | Venus | Bhaga | 133°20′00″ / 136°40′00″ / 140°00′00″ / 143°20′00″ | Simha |
| 11 | 12 | Uttara Phalguni | 146°40′00″ | 160°00′00″ | Sun | Aryaman | 146°40′00″ / 150°00′00″ / 153°20′00″ / 156°40′00″ | Simha (p1) → Kanya (p2–4) |
| 12 | 13 | Hasta | 160°00′00″ | 173°20′00″ | Moon | Savitr | 160°00′00″ / 163°20′00″ / 166°40′00″ / 170°00′00″ | Kanya |
| 13 | 14 | Chitra | 173°20′00″ | 186°40′00″ | Mars | Tvashtr | 173°20′00″ / 176°40′00″ / 180°00′00″ / 183°20′00″ | Kanya (p1–2) → Tula (p3–4) |
| 14 | 15 | Swati | 186°40′00″ | 200°00′00″ | Rahu | Vayu | 186°40′00″ / 190°00′00″ / 193°20′00″ / 196°40′00″ | Tula |
| 15 | 16 | Vishakha | 200°00′00″ | 213°20′00″ | Jupiter | Indragni (Indra-Agni) | 200°00′00″ / 203°20′00″ / 206°40′00″ / 210°00′00″ | Tula (p1–3) → Vrishchika (p4) |
| 16 | 17 | Anuradha | 213°20′00″ | 226°40′00″ | Saturn | Mitra | 213°20′00″ / 216°40′00″ / 220°00′00″ / 223°20′00″ | Vrishchika |
| 17 | 18 | Jyeshtha | 226°40′00″ | 240°00′00″ | Mercury | Indra | 226°40′00″ / 230°00′00″ / 233°20′00″ / 236°40′00″ | Vrishchika |
| 18 | 19 | Mula | 240°00′00″ | 253°20′00″ | Ketu | Nirriti (see variant) | 240°00′00″ / 243°20′00″ / 246°40′00″ / 250°00′00″ | Dhanu |
| 19 | 20 | Purva Ashadha | 253°20′00″ | 266°40′00″ | Venus | Apah (Waters) | 253°20′00″ / 256°40′00″ / 260°00′00″ / 263°20′00″ | Dhanu |
| 20 | 21 | Uttara Ashadha | 266°40′00″ | 280°00′00″ | Sun | Vishvedevas | 266°40′00″ / 270°00′00″ / 273°20′00″ / 276°40′00″ | Dhanu (p1) → Makara (p2–4) |
| 21 | 22 | Shravana | 280°00′00″ | 293°20′00″ | Moon | Vishnu | 280°00′00″ / 283°20′00″ / 286°40′00″ / 290°00′00″ | Makara |
| 22 | 23 | Dhanishta | 293°20′00″ | 306°40′00″ | Mars | Vasus | 293°20′00″ / 296°40′00″ / 300°00′00″ / 303°20′00″ | Makara (p1–2) → Kumbha (p3–4) |
| 23 | 24 | Shatabhisha | 306°40′00″ | 320°00′00″ | Rahu | Varuna | 306°40′00″ / 310°00′00″ / 313°20′00″ / 316°40′00″ | Kumbha |
| 24 | 25 | Purva Bhadrapada | 320°00′00″ | 333°20′00″ | Jupiter | Aja Ekapada | 320°00′00″ / 323°20′00″ / 326°40′00″ / 330°00′00″ | Kumbha (p1–3) → Meena (p4) |
| 25 | 26 | Uttara Bhadrapada | 333°20′00″ | 346°40′00″ | Saturn | Ahirbudhnya | 333°20′00″ / 336°40′00″ / 340°00′00″ / 343°20′00″ | Meena |
| 26 | 27 | Revati | 346°40′00″ | 360°00′00″ | Mercury | Pushan | 346°40′00″ / 350°00′00″ / 353°20′00″ / 356°40′00″ | Meena |

Deity variants:
- Mula: the Iyer 1884 English table of BS 98.4–5 prints "Prajāpati"; Nirriti is the deity in the common
  panchanga tradition. DEFAULT Nirriti; the BS-Iyer reading is UNVERIFIED against the Sanskrit (the same table
  prints "Puṣya" for Revati, an evident misprint for Pūṣan). Display-only data; no computation depends on it.
- Rohini: "Prajapati" (BS-Iyer); some texts "Brahma"/"Kamalaja" — same deity, displayed as "Prajapati (Brahma)".

Spelling variants: Ashvini, Krittika/Kritika, Mrigashirsha/Mrigasira, Aridra, Pushyami/Tishya, Aslesha,
Purvaphalguni/Pubba, Uttaraphalguni/Uttara, Swathi, Visakha, Jyeshta/Kettai, Moola, Purvashadha, Uttarashadha,
Sravana/Thiruvonam, Dhanishtha/Shravishtha, Shatataraka/Satabhisha, Purvabhadra, Uttarabhadra.

Abhijit (optional 28-nakshatra scheme, display only, OFF by default): `[276°40′, 280°53′20″)` = last pada of
Uttara Ashadha plus the first 4/60 of Shravana; deity Brahma (BS 98.4–5 lists Abhijit with Brahma). The
interval bounds are the commonly used ones and are UNVERIFIED against a primary text.

Basis (§2.5.3): the birth nakshatra and pada (the janma nakshatra) are on the **chart** ayanamsa. The day
panchanga's nakshatra spans are on the **calendar** ayanamsa.

---

## 5. Yoga

Definition §2.2 (SS 2.65). Names (no lords/deities are required by this spec).

| idx | No. | Name | Y from | Y to (excl.) |
|---|---|---|---|---|
| 0 | 1 | Vishkambha | 0°00′00″ | 13°20′00″ |
| 1 | 2 | Priti | 13°20′00″ | 26°40′00″ |
| 2 | 3 | Ayushman | 26°40′00″ | 40°00′00″ |
| 3 | 4 | Saubhagya | 40°00′00″ | 53°20′00″ |
| 4 | 5 | Shobhana | 53°20′00″ | 66°40′00″ |
| 5 | 6 | Atiganda | 66°40′00″ | 80°00′00″ |
| 6 | 7 | Sukarma | 80°00′00″ | 93°20′00″ |
| 7 | 8 | Dhriti | 93°20′00″ | 106°40′00″ |
| 8 | 9 | Shula | 106°40′00″ | 120°00′00″ |
| 9 | 10 | Ganda | 120°00′00″ | 133°20′00″ |
| 10 | 11 | Vriddhi | 133°20′00″ | 146°40′00″ |
| 11 | 12 | Dhruva | 146°40′00″ | 160°00′00″ |
| 12 | 13 | Vyaghata | 160°00′00″ | 173°20′00″ |
| 13 | 14 | Harshana | 173°20′00″ | 186°40′00″ |
| 14 | 15 | Vajra | 186°40′00″ | 200°00′00″ |
| 15 | 16 | Siddhi | 200°00′00″ | 213°20′00″ |
| 16 | 17 | Vyatipata | 213°20′00″ | 226°40′00″ |
| 17 | 18 | Variyan | 226°40′00″ | 240°00′00″ |
| 18 | 19 | Parigha | 240°00′00″ | 253°20′00″ |
| 19 | 20 | Shiva | 253°20′00″ | 266°40′00″ |
| 20 | 21 | Siddha | 266°40′00″ | 280°00′00″ |
| 21 | 22 | Sadhya | 280°00′00″ | 293°20′00″ |
| 22 | 23 | Shubha | 293°20′00″ | 306°40′00″ |
| 23 | 24 | Shukla | 306°40′00″ | 320°00′00″ |
| 24 | 25 | Brahma | 320°00′00″ | 333°20′00″ |
| 25 | 26 | Indra | 333°20′00″ | 346°40′00″ |
| 26 | 27 | Vaidhriti | 346°40′00″ | 360°00′00″ |

The names were confirmed for idx 0, 1, 3, 8, 9, 10, 19, 20, 24, 25, 26 against DRIK-DP labels (§17.2). The full
list in this order is the standard one; its classical verse source is UNVERIFIED (SS 2.65 defines yogas but the
Burgess text consulted does not list names).

Yoga depends on the ayanamsa twice (`Y = λM,trop + λS,trop − 2·ayanamsa`). Between RAMAN and LAHIRI the
difference is 2 × 1.4463° = 2.89° (2025), about 5 hours of yoga motion.

Basis (§2.5.3, D5): the birth yoga and the day panchanga's yoga spans are on the **calendar** ayanamsa.

---

## 6. Karana

Definition: half-tithi, `k = floor(E/6)`, 60 per synodic month (SS 2.69). Seven movable karanas (Bava etc.)
"each occur eight times in a month" (SS 2.68); four fixed karanas "counted from the latter half of the fourteenth
day of the dark half" (SS 2.67).

```
karanaName(k):                       // k = 0..59
  if k == 0:                return Kimstughna            // first half of Shukla Pratipada
  if 1 <= k <= 56:          return MOVABLE[(k - 1) mod 7]
  // 57, 58, 59 = 2nd half Krishna Chaturdashi, 1st half Amavasya, 2nd half Amavasya
  if fixedOrder == shakuniChatushpadaNaga (DEFAULT): return [Shakuni, Chatushpada, Naga][k - 57]
  if fixedOrder == suryaSiddhanta:                  return [Shakuni, Naga, Chatushpada][k - 57]
MOVABLE = [Bava, Balava, Kaulava, Taitila, Gara, Vanija, Vishti]
```

Variant: SS 2.67 names the fixed karanas in the order Shakuni, Naga, Chatushpada, Kimstughna (Burgess; quoted
in ADV-L, which states that in practice the 2nd and 3rd are interchanged "due to the influence of another school
of astronomy, the brAhma school"). DEFAULT = Shakuni (k57), Chatushpada (k58), Naga (k59), Kimstughna (k0)
because it is what WP-KAR tabulates and what DRIK-DP prints (2024-10-31/11-01: Shakuni → 15:52, Chatushpada →
05:06, Nagava → 18:16; 2025-10-20/21 likewise). Setting key `panchanga.karana.fixedOrder`.

Complete table (DEFAULT order):

| k | No. | Tithi | Half | E range | Name | Type |
|---|---|---|---|---|---|---|
| 0 | 1 | 1 Shukla Pratipada | 1st | 0°–6° | Kimstughna | fixed |
| 1 | 2 | 1 Shukla Pratipada | 2nd | 6°–12° | Bava | movable |
| 2 | 3 | 2 Shukla Dwitiya | 1st | 12°–18° | Balava | movable |
| 3 | 4 | 2 Shukla Dwitiya | 2nd | 18°–24° | Kaulava | movable |
| 4 | 5 | 3 Shukla Tritiya | 1st | 24°–30° | Taitila | movable |
| 5 | 6 | 3 Shukla Tritiya | 2nd | 30°–36° | Gara | movable |
| 6 | 7 | 4 Shukla Chaturthi | 1st | 36°–42° | Vanija | movable |
| 7 | 8 | 4 Shukla Chaturthi | 2nd | 42°–48° | Vishti | movable |
| 8 | 9 | 5 Shukla Panchami | 1st | 48°–54° | Bava | movable |
| 9 | 10 | 5 Shukla Panchami | 2nd | 54°–60° | Balava | movable |
| 10 | 11 | 6 Shukla Shashthi | 1st | 60°–66° | Kaulava | movable |
| 11 | 12 | 6 Shukla Shashthi | 2nd | 66°–72° | Taitila | movable |
| 12 | 13 | 7 Shukla Saptami | 1st | 72°–78° | Gara | movable |
| 13 | 14 | 7 Shukla Saptami | 2nd | 78°–84° | Vanija | movable |
| 14 | 15 | 8 Shukla Ashtami | 1st | 84°–90° | Vishti | movable |
| 15 | 16 | 8 Shukla Ashtami | 2nd | 90°–96° | Bava | movable |
| 16 | 17 | 9 Shukla Navami | 1st | 96°–102° | Balava | movable |
| 17 | 18 | 9 Shukla Navami | 2nd | 102°–108° | Kaulava | movable |
| 18 | 19 | 10 Shukla Dashami | 1st | 108°–114° | Taitila | movable |
| 19 | 20 | 10 Shukla Dashami | 2nd | 114°–120° | Gara | movable |
| 20 | 21 | 11 Shukla Ekadashi | 1st | 120°–126° | Vanija | movable |
| 21 | 22 | 11 Shukla Ekadashi | 2nd | 126°–132° | Vishti | movable |
| 22 | 23 | 12 Shukla Dwadashi | 1st | 132°–138° | Bava | movable |
| 23 | 24 | 12 Shukla Dwadashi | 2nd | 138°–144° | Balava | movable |
| 24 | 25 | 13 Shukla Trayodashi | 1st | 144°–150° | Kaulava | movable |
| 25 | 26 | 13 Shukla Trayodashi | 2nd | 150°–156° | Taitila | movable |
| 26 | 27 | 14 Shukla Chaturdashi | 1st | 156°–162° | Gara | movable |
| 27 | 28 | 14 Shukla Chaturdashi | 2nd | 162°–168° | Vanija | movable |
| 28 | 29 | 15 Shukla Purnima | 1st | 168°–174° | Vishti | movable |
| 29 | 30 | 15 Shukla Purnima | 2nd | 174°–180° | Bava | movable |
| 30 | 31 | 16 Krishna Pratipada | 1st | 180°–186° | Balava | movable |
| 31 | 32 | 16 Krishna Pratipada | 2nd | 186°–192° | Kaulava | movable |
| 32 | 33 | 17 Krishna Dwitiya | 1st | 192°–198° | Taitila | movable |
| 33 | 34 | 17 Krishna Dwitiya | 2nd | 198°–204° | Gara | movable |
| 34 | 35 | 18 Krishna Tritiya | 1st | 204°–210° | Vanija | movable |
| 35 | 36 | 18 Krishna Tritiya | 2nd | 210°–216° | Vishti | movable |
| 36 | 37 | 19 Krishna Chaturthi | 1st | 216°–222° | Bava | movable |
| 37 | 38 | 19 Krishna Chaturthi | 2nd | 222°–228° | Balava | movable |
| 38 | 39 | 20 Krishna Panchami | 1st | 228°–234° | Kaulava | movable |
| 39 | 40 | 20 Krishna Panchami | 2nd | 234°–240° | Taitila | movable |
| 40 | 41 | 21 Krishna Shashthi | 1st | 240°–246° | Gara | movable |
| 41 | 42 | 21 Krishna Shashthi | 2nd | 246°–252° | Vanija | movable |
| 42 | 43 | 22 Krishna Saptami | 1st | 252°–258° | Vishti | movable |
| 43 | 44 | 22 Krishna Saptami | 2nd | 258°–264° | Bava | movable |
| 44 | 45 | 23 Krishna Ashtami | 1st | 264°–270° | Balava | movable |
| 45 | 46 | 23 Krishna Ashtami | 2nd | 270°–276° | Kaulava | movable |
| 46 | 47 | 24 Krishna Navami | 1st | 276°–282° | Taitila | movable |
| 47 | 48 | 24 Krishna Navami | 2nd | 282°–288° | Gara | movable |
| 48 | 49 | 25 Krishna Dashami | 1st | 288°–294° | Vanija | movable |
| 49 | 50 | 25 Krishna Dashami | 2nd | 294°–300° | Vishti | movable |
| 50 | 51 | 26 Krishna Ekadashi | 1st | 300°–306° | Bava | movable |
| 51 | 52 | 26 Krishna Ekadashi | 2nd | 306°–312° | Balava | movable |
| 52 | 53 | 27 Krishna Dwadashi | 1st | 312°–318° | Kaulava | movable |
| 53 | 54 | 27 Krishna Dwadashi | 2nd | 318°–324° | Taitila | movable |
| 54 | 55 | 28 Krishna Trayodashi | 1st | 324°–330° | Gara | movable |
| 55 | 56 | 28 Krishna Trayodashi | 2nd | 330°–336° | Vanija | movable |
| 56 | 57 | 29 Krishna Chaturdashi | 1st | 336°–342° | Vishti | movable |
| 57 | 58 | 29 Krishna Chaturdashi | 2nd | 342°–348° | Shakuni | fixed |
| 58 | 59 | 30 Krishna Amavasya | 1st | 348°–354° | Chatushpada | fixed |
| 59 | 60 | 30 Krishna Amavasya | 2nd | 354°–360° | Naga | fixed |

Spelling variants: Gara = Garaja; Vanija = Vanij; Vishti = Bhadra; Naga = Nagava; Kimstughna = Kinstughna;
Chatushpada = Chatushpad.

---

## 7. Vara (weekday)

- The civil (savana) day runs from sunrise to sunrise: SS 1.36 "From rising to rising of the sun are reckoned
  terrestrial civil days".
- Vara of an instant = weekday of the sunrise that begins the Hindu day containing the instant:
  `sunriseBefore(jdUt)` and `weekday(...)` exactly as astro-core §6.2 (`0 = Sunday`). A moment between local
  midnight and sunrise belongs to the previous vara.
- Day panchanga for civil date D at place P: `sr0 = sunriseOnCivilDate(D, P)`, `sr1 =` next sunrise after
  `sr0`, `ss0 =` first sunset after `sr0` (same definition). Vara = `weekday(sr0, lon)`.

| idx | Vara | Lord |
|---|---|---|
| 0 | Ravivara (Sunday) | Sun |
| 1 | Somavara (Monday) | Moon |
| 2 | Mangalavara (Tuesday) | Mars |
| 3 | Budhavara (Wednesday) | Mercury |
| 4 | Guruvara / Brihaspativara (Thursday) | Jupiter |
| 5 | Shukravara (Friday) | Venus |
| 6 | Shanivara (Saturday) | Saturn |

Source for the lord order: SS 12.78 "Counting downward from Saturn, the fourth successively is regent of the
day" (with SS 12.31 order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon); consistency check: lord of hora 25
(§15.4) = lord of the next weekday.

Polar: if `sr0` is NONE (astro-core §6.2 flag −2), vara, udaya elements, kshaya/vriddhi, Rahu kalam etc., hora,
choghadiya and Abhijit are UNDEFINED and must be reported as such (DRIK-DP refuses: "High Latitudes are not
entertained" for Tromsø 2025-06-21). Element transition instants (§9) are still computed. A day can be partly defined
(§15.0.2): the vara needs only the sunrise (astro-core §6.4.3), the kalams, Abhijit and the day muhurtas, horas and
choghadiya need the sunrise and the sunset, and the night parts the next sunrise too.

The report is one `SUNRISE_POLAR` warning (severity `warning`):
- Birth chart (§8: `sunriseBefore(t)` is NONE, so `t` lies in no Vedic day), source `panchanga §7; astro-core §6.2`:
  `<L>` with a capital, then ` are not computed: this Vedic day has no sunrise at this place.`, `data: {missing:
  'sunrise'}` (astro-core §6.4.3: only the sunrise is missing). `<L>` = `the vāra, the values at sunrise, the
  kṣaya/vṛddhi tags, the kālas, horās, Choghaḍiyā and Abhijit`, in the names of §15.0.2's table (the IAST of the
  display labels: `the vāra`, `the values at sunrise`, `the kṣaya/vṛddhi tags` and `Abhijit` are its rows' names;
  `the kālas`, `horās` and `Choghaḍiyā` group its kāla, horā and Choghaḍiyā rows). The message is therefore `The vāra,
  the values at sunrise, the kṣaya/vṛddhi tags, the kālas, horās, Choghaḍiyā and Abhijit are not computed: this Vedic
  day has no sunrise at this place.` This is the form and the `data.missing` of a chart's other `SUNRISE_POLAR` notes
  (jaimini-misc §8.7, §9.4, strength §B3.0: `<what> … not computed: this Vedic day has no <missing> at this place.`),
  so a list of them can state the shared cause once.
- Day record (§16): a day that is not ordinary (sr0, ss0 or sr1 NONE, or not in that order) is the §16.1 record
  assembled from the §15 divisions of the date on its own clock (§16.1 "Assembly", §16.2), the record the
  `dayPanchanga` channel serves. Each item is null exactly when its events are missing (§15.0.2), and its one
  `SUNRISE_POLAR` is §15.0.2's (source `panchanga §15.0.2; astro-core §6.4`), which names only the missing events and
  the items not computed. Vector: Tromsø 2025-11-22 under the defaults (`hinduGeometric`, the last sunrise before the
  polar night: sunrise 10:03:40 UT, sunset 10:56:12 UT, no next sunrise): vāra 6 (a Saturday), Rāhu kāla from
  sr0 + 2·D/8 = JD 2461001.9283365 (Saturday's third eighth, §15.1; by hand, D = 52.5 min), Abhijit, 15 day muhūrtas,
  12 day horās from Saturn, 8 day Choghaḍiyā, and `No next sunrise at this place for 2025-11-22: the night muhūrtas,
  the night horās, the night Choghaḍiyā, Niśītha, the night length, the next day's first horā, the next day's first
  Choghaḍiyā and the kṣaya/vṛddhi tags are not computed.` (test/panchanga/polar-note.test.ts, through the channel;
  oracle/tests/test_panchanga_cal.py `test_polar_note`).

Changed in the Wave 2A engine pass (2026-12-09):
- The day-record bullet read `Day record (§16: sr0, ss0 or sr1 NONE, or not in that order): <L> with a capital, then
  are not computed for <date>: the Sun does not rise and set as usual at this place on that date.`, and E6a's record
  nulled the vāra, the values at sunrise, the kālas, Abhijit, the horās and the choghaḍiyā on every such day. That
  contradicted astro-core §6.4.3, §15.0.2 ("A day can be partly defined") and §16.2, and the record is what the
  `dayPanchanga` channel serves: at Tromsø on 2025-11-22 (defaults) the Sun rose at 11:03 and set at 11:56 CET, yet the
  view received no vāra, kālas, Abhijit or horās, and a note saying none was computed. The day record now has one
  rule, §15.0.2's, and one note, §15.0.2's.
- `<L>` read `the vāra, the values at sunrise, kṣaya and vṛddhi, the kālas, horās, choghaḍiyā and Abhijit` and called
  itself "the words of the Pañcāṅga view's own polar note". The view's note says "the elements at sunrise", and the
  day record's note (§15.0.2) writes `Choghaḍiyā` (the display label) and `the kṣaya/vṛddhi tags` (fix round 1 of
  §15.0.2: "kshaya and vriddhi" inside a list read as two items). `<L>` now uses §15.0.2's names, so the engine's two
  polar notes write each term one way.

Changed in the engine cohesion pass (2026-12-09): the message read `No sunrise/sunset at this place (<birth day or
date>): vāra, udaya elements, kṣaya/vṛddhi, Rāhu kāla, horā, choghaḍiyā and Abhijit are undefined.` "Undefined" is a
developer's word (the e2e check of developer strings failed on it); the head "No sunrise/sunset at this place" was its
own wording of the cause, so the chart's warning banner, which states the shared cause of its `SUNRISE_POLAR` notes
once, repeated it under that head; and "No sunrise/sunset" claimed both events were missing for every case. Vectors:
Tromsø 2026-12-07 12:00 (Europe/Oslo, defaults; timeanddate: polar night 2026-11-27 … 2027-01-15) gives the birth-chart
text; New Delhi 2025-11-27 gives none (test/panchanga/polar-note.test.ts).

---

## 8. Panchanga at an instant (birth chart)

```
panchangaAt(jdUt, place, s):
  G = chartGeo(s); C = calSettings(s)                       // §2.5.1
  λS, λM   = sidereal longitudes at jdUt under G             // chart basis, geocentric
  λS°, λM° = sidereal longitudes at jdUt under C             // calendar basis, geocentric (= λS, λM if calA == chartA)
  E = norm(λM − λS); Y = norm(λM° + λS°)
  tithi = floor(E/12); karana = floor(E/6); nak = floor(λM*3/40); pada = floor(λM*3/10) mod 4 + 1
  moonSign = floor(λM/30); sunSign = floor(λS/30)            // §2.2 clamps apply to every index
  yoga = floor(Y*3/40); vara = weekday(sunriseBefore(jdUt), lon)
  for each element: start = transitionBefore(f, idx*S, jdUt); end = transitionAfter(f, (idx+1)*S, jdUt)
     // f evaluated under G for tithi, karana, nakshatra; under C for yoga
  elapsedFraction = (f(jdUt) − idx*S) / S       // angular fraction, used by other modules (e.g. dasha balance)
  masa, year, ayana, ritu at jdUt under C                    // §12–§14
```

The angular fraction (not the time fraction) is the classical measure; the time fraction `(jdUt−start)/(end−start)`
may be shown for information only.

### 8.1 Echoes and notes of the birth panchanga

- `calendarAyanamsa`, `basis`, `ayanaSystem` and `rituSystem` follow §2.5.4.
- The note `PANCHANGA_CALENDAR_AYANAMSA` follows §2.5.5.
- The topocentric dual and its warning follow §8.2, and the paksha handed to the daśās follows §8.3.

### 8.2 Topocentric dual values (D6; North Star §2.2, CAN-058)

The panchanga stays geocentric when `core.positions.topocentric` is on. The reasons:
- element instants are place-independent (§2.3);
- PAC and DRIK publish geocentric values: DRIK-DP has New Delhi 2025-02-12 "Purnima upto 07:22 PM", the
  geocentric full moon, while for an observer in New Delhi the topocentric elongation passed 180° before 18:35
  (E6A-X `TOPO-03`).

The chart's own positions are topocentric, though: its planet table, the daśā seed and the tārās all use them. So
the birth panchanga also reports the limbs that the chart's topocentric Sun and Moon give.

```
if s.core.positions.topocentric:
  set_topo(place.lon, place.lat, place.elevation_m)   // astro-core §2.1: exactly the chart's observer
  flags = SEFLG_SWIEPH | SEFLG_SIDEREAL | SEFLG_SPEED | SEFLG_TOPOCTR
  λS', λM'   = calc_ut(jdUt, Sun|Moon, flags) under chartA      // = the chart's bodies Su and Mo, bit for bit
  λS'', λM'' = calc_ut(jdUt, Sun|Moon, flags) under calA        // only if calA ≠ chartA; else (λS', λM')
  E' = norm(λM' − λS');  Y'' = norm(λM'' + λS'')
  topocentric = {
    nakshatra: floor(λM'·3/40), pada: floor(λM'·3/10) mod 4 + 1, moonSign: floor(λM'/30),
    tithi: floor(E'/12), karana: floor(E'/6), yoga: floor(Y''·3/40),
    paksha: E' < 180 ? 'shukla' : 'krishna' }                 // §2.2 index expressions and clamps
else:
  topocentric = null
```

- **Same basis as the geocentric limb.** Each topocentric limb has the basis of its geocentric counterpart
  (§2.5.3). So the dual differs from the geocentric value only by parallax, never by an ayanamsa difference.
- **Sun included.** "The topocentric Moon" (plan E6 item 2) means the chart's topocentric positions. The Sun is
  topocentric too (CAN-058: one flag applied in every module). Its parallax is at most 8.8″ in λS, so it changes a
  limb only in a case within about 9″ of a boundary.
- **Elevation.** The observer elevation is the place's elevation in metres (0 if absent), the same as the chart
  positions. `core.sunrise.useElevation` plays no part here.
- **Polar births.** The dual is computed there too, because it depends only on the instant.
- **Indices.** The fields are indices only, 0-based like their geocentric counterparts, with pada 1..4. The
  nakshatra lord follows from the index (§4).

**Warning `PANCHANGA_TOPOCENTRIC_DIFFERS`** (severity `warning`, D22; this is CAN-058's `topo.momentFactDiffers`):
- **Condition.** `topocentric ≠ null` and the set `D` is non-empty. `D` holds the limbs, in the fixed order
  `nakshatra, pada, moonSign, tithi, karana, yoga, paksha`, whose topocentric value differs from the geocentric
  birth value (`nakshatra.index`, `nakshatra.pada`, `moonSign`, `tithi.index`, `karana.index`, `yoga.index`,
  `paksha`).
- **Fields.** `source = 'panchanga §8.2; astro-core §2.1'`. `data = {limbs: D joined with ','}`.
- **Message.** It names each limb in `D` with its geocentric and topocentric values, then says:
  - the pañcāṅga shows the geocentric values (almanac convention);
  - the planet table, the daśā seed, the daśā pakṣa (§8.3) and the tārās use the topocentric Moon.

  When `nakshatra` is in `D`, the message also says that the janma nakṣatra, and with it the Viṃśottarī lord and
  the tārā count (jaimini-misc §10.2), differ from a geocentric reading.

  Exact text: "With topocentric positions these birth pañcāṅga limbs differ from the geocentric ones: `<L>`. The
  pañcāṅga shows the geocentric values (almanac convention); the planet table, the daśā seed, the daśā pakṣa and
  the tārās use the topocentric Moon." When `nakshatra` ∈ `D`, it continues: " The janma nakṣatra, and with it the
  Viṃśottarī lord and the tārā count, differ from a geocentric reading."

  `<L>` is one item per limb of `D`, in the order of `D`, joined with "; ". Each item reads
  `<label> geocentric <g>, topocentric <t>`.
  - The labels are nakṣatra, pāda, Moon sign, tithi, karaṇa, yoga and pakṣa: IAST, as the screens write them (the
    limb id in `D` and `data.limbs` stays `pada`; strings pass, 2026-12-08: the label was "pada").
  - The values are the IAST names of display §2.2–§2.4. A nakṣatra or sign is named by its index + 1; a pāda by its
    number 1..4. A tithi is "<Pakṣa> <Tithi>" (display §8.3), e.g. "Kṛṣṇa Pratipadā", except that tithis 15 and 30
    (indices 14 and 29) are named alone: "Pūrṇimā", "Amāvāsyā". A karaṇa is the IAST of the name §6 gives under
    `panchanga.karana.fixedOrder` (Kiṃstughna, Bava, Bālava, Kaulava, Taitila, Gara, Vaṇija, Viṣṭi (Bhadrā),
    Śakuni, Catuṣpada, Nāga). A pakṣa is Śukla or Kṛṣṇa.
  - No arrow: U+2192 "→" is in no bundled font (display §11.5; `NOT_IN_CMAP` of `test/e2e/lib/fonts.mjs`), and
    the warning is UI text (a D22 banner).

  Example (TOPO-04): "With topocentric positions these birth pañcāṅga limbs differ from the geocentric ones: yoga
  geocentric Vajra, topocentric Siddhi. The pañcāṅga shows …".
- **Order.** It is the last panchanga entry in the chart's warnings (after the §2.5.5 note).

Why the warning and not two pañcāṅgas: North Star §2.2 says "both are reported", and "other facts are not
doubled". So masa, year and the day panchanga have no dual.

External vectors (E6A-X `TOPO-*`; JPL-HZ DE441):
- **Observer and settings.** New Delhi 28.63576 N, 77.22445 E, altitude 0; settings `core.positions.topocentric =
  true`, LAHIRI for both bases.
- **Ayanamsa.** Sidereal = Horizons `ObsEcLon` − LAHIRI true ayanamsa (SE_SIDM_LAHIRI, astro-core §2.3).
- **Precision.** Horizons and SE agree to ≤ 0.1″ on every value. Every margin to a boundary is at least 0.27°.

| ID | Instant (UT) | Geocentric limbs | Topocentric limbs | `D` / `pakshaForDashas` |
|---|---|---|---|---|
| TOPO-01 | 2024-01-01 03:40 | λM 133.6105°: P.Phalguni p1, Simha, tithi 19, karana 39, yoga 2, Krishna (DRIK-DP: Magha upto 08:36 IST) | λM 133.0482°: **Magha p4** | `nakshatra,pada` / krishna |
| TOPO-02 | 2024-02-14 04:40 | λM 359.6698°: Revati p4, Meena, tithi 4, karana 9, yoga 22 (DRIK-DP: Revati and Meena upto 10:43 IST) | λM 0.3086°: **Ashwini p1, Mesha** | `nakshatra,pada,moonSign` / shukla |
| TOPO-03 | 2025-02-12 13:05 | E 179.6082°: Purnima (14), karana 29 Bava, Shukla; λM 119.4670°: Ashlesha p4, Karka; yoga 4 (DRIK-DP: Purnima and Bava upto 19:22, Ashlesha and Karka upto 19:35 IST) | E 180.5273°: **K. Pratipada (15), karana 30 Balava, Krishna**; λM 120.3837°: **Magha p1, Simha** | `nakshatra,pada,moonSign,tithi,karana,paksha` / **krishna** (shukla with topocentric off) |
| TOPO-04 | 2025-04-14 16:20 | Y 199.5721°: yoga 14 Vajra; Swati p4, Tula, tithi 16, karana 33 (DRIK-DP: Vajra upto 22:39 IST) | Y 200.3570°: **yoga 15 Siddhi** | `yoga` / krishna |

Internal regression vector (COMPUTED, not external): the Chennai topocentric birth of plan-fixes E6 "Tests" (the
instant is kept out of this published spec because it may be a real person's birth data). The geocentric
nakshatra is index 22 (Dhanishta) pada 4; the topocentric one is index 23 (Shatabhisha) pada 1. The plan's
"23/1 vs 22/4" uses 0-based indices. For the same reason the test does not use that instant either: it uses a
synthetic Chennai instant with the same property, 2024-09-16 15:53 IST (13.08778 N, 80.27833 E, altitude 0,
LAHIRI). COMPUTED with pyswisseph 2.10.03, independently of the engine: geocentric λM 306.2528° (Dhanishta p4),
topocentric λM 307.0901° (Shatabhisha p1), boundary 306.6667°; tithi 13, karana 26, yoga 7, Kumbha and Shukla
both ways, so `D = nakshatra,pada`.

### 8.3 The paksha handed to the daśās

`pakshaForDashas(p) = (p.topocentric ≠ null) ? p.topocentric.paksha : p.paksha`.

- D6: "The dasha paksha follows the same Moon as the dasha seed." The seed is the chart's Moon, which is
  topocentric when the setting is on.
- Its consumer is Ashtottarī `pakshaDayNight` (dashas §4.4). The day/night half of that rule is sunrise-based
  and unchanged.
- **Behaviour change for existing topocentric charts.** For a birth within about 2 h of a new or full moon, the
  paksha can change (TOPO-03), and with it Ashtottarī applicability under `ashtottari.applicability =
  'pakshaDayNight'`. Before this change the daśās used the geocentric paksha while the seed used the topocentric
  Moon. This is a correction, not a settings default, so it has no D21 entry; the release notes must list it.
- The tārās (jaimini-misc §10.2) already use the chart's Moon and are unchanged. §8.2 warns when they differ
  from a geocentric reading.

### 8.4 Cross-check record `panchanga-birth-ext`

The `panchanga` dump key holds only the five limbs' indices and ends, and `panchanga-ext` holds the day record at
sunrise. Neither covers what §2.5 and §8.1–§8.3 add to the birth record, so this key does. It is computed from the
case chart's birth panchanga (default settings plus the case's `dump_settings.calc`; the observer is the case's
place at its altitude). Keys in this order; instants are `*_jd` (1e-5 d), everything else is exact:

```
"panchanga-birth-ext": {
  "calendar_ayanamsa": calA,                                  // §2.5.4
  "basis": { "nakshatra", "yoga", "moon_sign", "sun_sign" },   // §2.5.4, 'chart' | 'calendar'
  "ayana_system", "ritu_system",                               // §14.3
  "nakshatra": { "index", "pada" },                            // chart basis
  "yoga": { "index", "start_jd", "end_jd" },                   // calendar basis (§2.5.2)
  "moon_sign", "sun_sign",                                     // chart basis
  "paksha": "shukla" | "krishna",
  "masa": { "amanta", "amanta_adhika", "kshaya_follows", "amanta_start_jd", "amanta_end_jd",
            "purnimanta", "purnimanta_adhika" },               // calendar basis, at the birth instant
  "year": { "shaka", "vs_chaitradi", "vs_kartikadi", "kali", "samvatsara_south", "samvatsara_north",
            "samvatsara_kartikadi", "jovian_running" },
  "ayana": "uttarayana" | "dakshinayana", "ritu": Ritu name,
  "topocentric": null | { "nakshatra", "pada", "moon_sign", "tithi", "karana", "yoga", "paksha" },   // §8.2
  "paksha_for_dashas": "shukla" | "krishna",                   // §8.3
  "notes": [ { "code", "severity", "source", "message", "data" } ]
            // PANCHANGA_CALENDAR_AYANAMSA (§2.5.5) then PANCHANGA_TOPOCENTRIC_DIFFERS (§8.2), when emitted
}
```

- Settings leaves the oracle implements: the basis leaves (`core.ayanamsa.userT0JdTt`, `userAyanT0Deg`,
  `userAyanT0Kind`, `core.positions.topocentric`, `panchanga.calendarAyanamsa`), `panchanga.ayana.system`,
  `panchanga.ritu.system` and `panchanga.karana.fixedOrder` (karaṇa names appear in the §8.2 message).
- Implementations: `src/engine/dumpExt/panchangaBirth.ts` and `panchanga_birth_ext` in `oracle/py/panchanga_ext.py`.
  The key enters the registry (`dumpExt/index.ts`, `oracle/py/dump_registry.py`, `oracle/dump.py`,
  `test/integration/dump.test.ts`) when the registry's owner adds it. Until then it is null on both sides.

---

## 9. Transition (start/end) times — root finding

### 9.1 Algorithm

```
wrap180(x) = ((x + 180) mod 360 + 360) mod 360 − 180        // in [−180, 180)
// f: strictly increasing angle function (deg) of jdUt; target: absolute angle (deg, any real)
transitionAfter(f, target, t0):          // first t > t0 with f(t) ≡ target (mod 360)
  g(t) = wrap180(f(t) − target)
  h = STEP[f]                              // days; see table
  a = t0; ga = g(a)
  if ga == 0: a = t0 + 1e-9; ga = g(a)     // exact hit at t0 belongs to the later element; search the next one
  repeat at most 200 times:
     b = a + h; gb = g(b)
     if ga < 0 and gb >= 0: break          // bracket found (no wrap: |Δf| per step < 180°)
     a = b; ga = gb
  else throw NoBracket
  // refine: bisection, or Illinois (modified regula falsi) with bisection fallback
  while (b − a) * 86400 > 0.01:            // 10 ms
     m = (a + b)/2 (bisection) or Illinois step clamped to (a, b)
     if g(m) < 0: a = m else b = m
  return b                                 // first instant at which the NEW element holds (g >= 0)
transitionBefore(f, target, t0):         // last t <= t0 with f(t) ≡ target
  mirror image: step backward from t0 until g(b) >= 0 and g(a) < 0 with a < b <= t0, then refine; return b
```

| f | STEP | worst-case Δf per step | min element duration (COMPUTED, 2000–2010 scan) |
|---|---|---|---|
| E (tithi, karana) | 0.25 d | 3.9° | karana 10.04 h, tithi 20.06 h (max 26.76 h) |
| λM (nakshatra, pada, Moon rashi) | 0.25 d | 3.9° | nakshatra 20.83 h, so pada ≈ 5.2 h |
| Y (yoga) | 0.25 d | 4.2° | 19.53 h |
| λS (Sun rashi) | 2 d | 2.1° | sankranti spacing ≈ 29.3 d |

Notes:
- The bracket test uses the sign of `g` relative to a fixed target, so a step may pass over several element
  boundaries without error; the root found is always the first crossing of the requested target because `g`
  stays negative until that crossing and `|Δf| < 180°` per step.
- `transitionAfter(f, (idx+1)·S, t)` with `idx` = index at `t` gives the end; for idx = last, `(idx+1)·S = 360`
  ≡ 0 (wrap handled by `wrap180`).
- Sankranti may alternatively use `swe_solcross_ut(30k, jdUt, SEFLG_SWIEPH|SEFLG_SIDEREAL)` (SE-PRG ch. 3,
  "precision is 1 milliarcsecond"); COMPUTED agreement with bisection: |Δ| < 0.001 s for all 36 sankrantis
  2024–2026 (§17.5). Moon rashi/nakshatra may use `swe_mooncross_ut`. Tithi has no SE crossing function; use the
  generic solver.
- Tolerance: interval ≤ 0.01 s; the ephemeris itself is good to ~0.01 s for these quantities (§1.2). Required
  accuracy of reported instants: < 1 s. Display truncates to the displayed unit (astro-core §1.4 rule; minutes
  are floored, never rounded up).
- Cost: ≈ 25 SE evaluations per transition.

### 9.2 Day listing

```
dayElements(element, sr0, sr1):           // all elements touching [sr0, sr1)
  list = []; t = sr0
  loop:
     i = index(element, t); s = (t == sr0) ? transitionBefore(f, i*S, sr0) : t
     e = transitionAfter(f, (i+1)*S, t)
     list.append({idx: i, start: s, end: e, pastNextSunrise: e >= sr1})
     if e >= sr1: break
     t = e
  return list
```

### 9.3 Udaya (sunrise) rule, kshaya and vriddhi

- The element "of the day" (udaya tithi / nakshatra / yoga / karana) = the element prevailing at `sr0`.
  (Tradition: the tithi current at sunrise governs the civil day; SD; DRIK-DP lists the sunrise tithi first.)
- **Kshaya** (omitted) element: a list entry with `start > sr0` and `end <= sr1` (half-open rule: an element
  ending exactly at `sr1` does not prevail at `sr1`). In the generic case these are the entries other than the
  first and the last. It never prevails at any sunrise.
- **Vriddhi / adhika** (repeated) element: `list[0].end > sr1` (strictly), so the same element prevails at
  `sr0` and `sr1`; the next civil day repeats it. (If `list[0].end == sr1` exactly, the list has one entry but
  the status is normal, because the next element holds at `sr1`.)
- Equivalent integer test on udaya indices `u0 = idx(sr0)`, `u1 = idx(sr1)`, `n` = count:
  `(u1 − u0) mod n == 0` → vriddhi; `== 2` → one kshaya (`u0+1`); `== 1` → normal. (`== 3` cannot occur for
  tithi/nakshatra/yoga; can occur for karana, which is why karana is reported as a list, not a udaya value.)
- Tithi/nakshatra/yoga/karana instants are place-independent; kshaya/vriddhi status is place-dependent because
  sunrise is.

### 9.4 Near-boundary warning

If `|sr0 − t_transition| < panchanga.nearBoundarySeconds` (default 60 s) for any element, mark the udaya value
"near boundary": different sunrise definitions, coordinates, or ephemerides can flip it (example §17.4:
2025-12-20 New Delhi, Amavasya ends 1.7 s after the `hinduGeometric` sunrise).

---

## 10. Rashi of Sun and Moon; sankranti

- Moon rashi (Chandra rashi) and Sun rashi with their transition instants: §2.2 table + §9.
- **Sankranti** = instant the sidereal Sun enters a rashi (`λS = 30k`). Names: Mesha, Vrishabha, Mithuna, Karka,
  Simha, Kanya, Tula, Vrishchika, Dhanu, Makara, Kumbha, Meena Sankranti. Makara Sankranti = `λS = 270°`.
- SS 14.3 names the sankranti ("the sun's entrance into a sign") as fixed by solar time; SS 14.10: twelve solar
  months "commencing with Aries".
- Festival-day assignment (which civil day observes a sankranti), punya-kala windows (SS 14.11 gives a rule in
  nadis; regional dharmashastra rules differ) are OUT OF SCOPE; the engine reports the instant only.
- Basis (§2.5.3): sankranti instants and the day panchanga's Sun and Moon rashi spans are on the **calendar**
  ayanamsa. The birth `sunSign` and `moonSign` (§8) are on the **chart** ayanamsa. With RAMAN as the chart
  ayanamsa, a saṃkrānti comes about 1.4 days earlier than with Lahiri (2025 Makara: 2025-01-12 22:50 IST against
  2025-01-14 08:55 IST, E6A-X `CAL-06`).

---

## 11. Paksha, new moon, full moon

- Paksha = Shukla if `E < 180°`, else Krishna (idx < 15).
- New moon (Amavasya end, amanta month start) = `transitionAfter(E, 0)`; full moon (Purnima end) =
  `transitionAfter(E, 180)`.

---

## 12. Lunar month (masa)

### 12.1 Names

| idx | Masa (amanta) | Common variants |
|---|---|---|
| 0 | Chaitra | |
| 1 | Vaishakha | Vaisakha |
| 2 | Jyeshtha | Jyaistha |
| 3 | Ashadha | Asadha |
| 4 | Shravana | Sravana |
| 5 | Bhadrapada | Bhadra, Proshthapada |
| 6 | Ashwina | Ashvayuja, Ashvin |
| 7 | Kartika | Karthika |
| 8 | Margashirsha | Agrahayana, Margasira |
| 9 | Pausha | Pushya |
| 10 | Magha | |
| 11 | Phalguna | |

### 12.2 Amanta month (new moon to new moon) — DEFAULT computational definition

```
amantaMonth(t):
  nm1 = transitionBefore(E, 0, t)          // last new moon <= t
  nm2 = transitionAfter(E, 0, t)           // next new moon  > t
  r1 = floor(λS(nm1)/30); r2 = floor(λS(nm2)/30)        // sidereal Sun rashi at the two new moons
  sankrantis = (r2 − r1) mod 12            // number of sankrantis inside (nm1, nm2]
  name = (r1 + 1) mod 12                   // Sun in Meena (11) at the starting new moon -> Chaitra (0)
  adhika = (sankrantis == 0)               // no sankranti in the lunar month -> intercalary
  kshayaFollows = (sankrantis == 2)        // this lunation holds two saṃkrāntis: it is the kṣaya month, and the
                                           // name (name + 1) mod 12 = (r1 + 2) mod 12 is dropped
  return {name, adhika, kshayaFollows, start: nm1, end: nm2}
```

- Basis (§2.5.3): `E`, `λS` and the new moons are evaluated with `calSettings` (calendar ayanamsa), whoever calls
  `amantaMonth`. Another ayanamsa A moves every saṃkrānti by about `(A − A_LAHIRI) / λ̇S`, earlier when A is
  smaller. If a saṃkrānti lies within that shift of a new moon, the month names and the adhika month change.
  KRISHNAMURTI is 5.8′ below Lahiri, about 2.4 h of solar motion. In 2029, Lahiri gives Adhika Chaitra and then
  nija Chaitra; KRISHNAMURTI gives nija Chaitra and then Adhika Vaishakha (E6A-X `CAL-07`).
- Rule sources: the adhika rule "a lunar month in which no sankranti occurs is adhika and takes the name of the
  following month" (SD; CC; Wikipedia "Adhika masa" secondary) — chapter/verse references UNVERIFIED; the rule is
  confirmed empirically against DRIK-DP for Adhika Jyeshtha 2026 and Adhika Chaitra 2029 (§17.6). The month name
  via the Sun's sign at the preceding new moon is CC's formulation and is equivalent to "the month in which the
  Sun enters sign `name+1`..." for non-adhika months.
- Boundary: the rashi is evaluated at the exact new-moon instant with the half-open rule; a sankranti at exactly
  the new-moon instant counts as having occurred (`λS` already in the new sign). If `|sankranti − new moon| <
  60 s`, flag the month "near boundary" (no such case 1900–2100 in COMPUTED scan; the closest 1900–2100 is
  33 min, 1926-03-14, edge vector in §17.6; the 2029 Adhika Chaitra case in §17.6 is 44 min).
  - The flag raises `MASA_NEAR_BOUNDARY` (severity `warning`, `source` "panchanga §12.2") on the birth record and
    the day record, with the message "A saṃkrānti falls within 60 s of a new moon bounding this lunar month; the
    month name/adhika status may differ between ephemerides." (Strings pass, 2026-12-08: the text is now stated
    here; the engine wrote "saṅkrānti", SCOPE ruling 14 sets ṃ.)
- Kshaya masa naming (which name is dropped and how the remaining month is labelled) differs among almanacs; the
  engine labels the two-saṃkrānti month with `name` and sets `kshayaFollows`: this lunation holds two saṃkrāntis: it
  is the kṣaya month, and the name `name+1` (mod 12) is dropped (docs/spec/redesign/IR-PA3.md §2.2 "Terms").
  Traditional double-name labels (e.g. "Margashirsha–Pausha") are UNVERIFIED.

### 12.3 Purnimanta month (full moon to full moon) — DEFAULT shown alongside amanta

```
purnimantaMonth(t):
  A = amantaMonth(t)
  if A.adhika:          return {name: A.name, adhika: true}       // whole adhika amanta month keeps its label
  if E(t) < 180:        return {name: A.name, adhika: false}      // Shukla paksha: same as amanta
  N = amantaMonth(A.end + 1e-6)                                   // the next amanta month
  return {name: N.name, adhika: false}                            // Krishna paksha belongs to the next month
```

Verified against DRIK-DP (§17.6): Krishna paksha before an adhika month takes the *nija* name without "Adhika"
(2026-05-10: amanta Vaishakha, purnimanta Jyeshtha; 2029-03-10: amanta Phalguna, purnimanta Chaitra); both pakshas
of the adhika month are "Adhika" in both systems (2026-06-05 Krishna paksha: "Jyeshtha (Adhik)" in both).
Purnimanta handling around a kshaya masa is UNVERIFIED.

### 12.4 Day-level masa

The masa/paksha shown for a civil day = values at `sr0` (sunrise rule; DRIK-DP 2026-06-15 shows "Jyeshtha
(Adhik)" although the new moon is at 08:23 after sunrise).

---

## 13. Years and samvatsara

### 13.1 Year numbers

Basis (§2.5.3): every quantity of §13 is on the **calendar** ayanamsa. That covers the year start (through
`amantaMonth` and `chaitraStarts`), the three saṃvatsaras, and `MeshaSankranti(G)` of §13.4 together with its
Review log R2 bracket. `jovianIdx` is ayanamsa-free, because it is a mean-Jupiter count from Kali.

Year start ("Chaitradi") = start (`nm1`) of the first amanta month named Chaitra; with
`panchanga.year.startsAtAdhikaChaitra = true` (DEFAULT) an Adhika Chaitra starts the year (DRIK-DP 2029-03-20,
inside Adhika Chaitra: Shaka 1951, VS 2086; 2029-03-10, Phalguna: Shaka 1950, VS 2085). Day-level values are
taken at `sr0`.

| Era | Rule | Verified (DRIK-DP) |
|---|---|---|
| Shaka (Chaitradi) | `G − 78` from the year start in Gregorian year `G`, else `G − 79` | 1946 (2024-10-31), 1947 (2025-04-29), 1948 (2026-04-20), 1949 (2027-04-20), 1950 (2028-04-20, 2029-03-10), 1951 (2029-03-20) |
| Vikram Samvat (Chaitradi, North) | `Shaka + 135` | 2081, 2082, 2083, 2084, 2085, 2086 on the same dates |
| Vikram Samvat (Kartikadi, "Gujarati") | `Shaka + 135` from the start of amanta Kartika to the next year start; `Shaka + 134` from the year start to amanta Kartika | 2080 (2024-10-31 Ashwina), 2081 (2025-10-20 Ashwina), 2082 (2026-04-20), 2085 (2029-03-10 Phalguna and 2029-03-20) |
| Kali | `Shaka + 3179` | 5126 (2025-04-29) |

### 13.2 The 60 samvatsara names

| idx | Name | Variants |
|---|---|---|
| 0 | Prabhava | |
| 1 | Vibhava | |
| 2 | Shukla | |
| 3 | Pramoda | Pramodoota |
| 4 | Prajapati | Prajotpatti |
| 5 | Angirasa | |
| 6 | Shrimukha | |
| 7 | Bhava | |
| 8 | Yuva | |
| 9 | Dhatri | Dhata |
| 10 | Ishvara | |
| 11 | Bahudhanya | |
| 12 | Pramathi | |
| 13 | Vikrama | |
| 14 | Vrisha | Vishu |
| 15 | Chitrabhanu | |
| 16 | Svabhanu | Subhanu |
| 17 | Tarana | |
| 18 | Parthiva | |
| 19 | Vyaya | |
| 20 | Sarvajit | |
| 21 | Sarvadhari | |
| 22 | Virodhi | |
| 23 | Vikriti | |
| 24 | Khara | |
| 25 | Nandana | |
| 26 | Vijaya | |
| 27 | Jaya | |
| 28 | Manmatha | |
| 29 | Durmukhi | Durmukha |
| 30 | Hevilambi | Hemalamba |
| 31 | Vilambi | |
| 32 | Vikari | |
| 33 | Sharvari | |
| 34 | Plava | |
| 35 | Shubhakrit | |
| 36 | Shobhakrit | |
| 37 | Krodhi | |
| 38 | Vishvavasu | |
| 39 | Parabhava | |
| 40 | Plavanga | |
| 41 | Kilaka | |
| 42 | Saumya | |
| 43 | Sadharana | |
| 44 | Virodhikrit | |
| 45 | Paridhavi | |
| 46 | Pramadicha | Pramadi |
| 47 | Ananda | |
| 48 | Rakshasa | |
| 49 | Nala | Anala |
| 50 | Pingala | |
| 51 | Kalayukta | |
| 52 | Siddharthi | |
| 53 | Raudra | Raudri |
| 54 | Durmati | |
| 55 | Dundubhi | |
| 56 | Rudhirodgari | |
| 57 | Raktakshi | |
| 58 | Krodhana | |
| 59 | Akshaya | Kshaya |

Order and spellings cross-checked against every DRIK-DP name in §17.7 (Krodhi, Vishvavasu, Parabhava, Plavanga,
Kilaka, Saumya, Rakshasa, Nala, Pingala, Kalayukta, Siddharthi, Raudra, Durmati, Dundubhi, Rudhirodgari fall at
the indices above). Classical list source (e.g. Brihat Samhita ch. 8) UNVERIFIED.

### 13.3 Southern (Shaka-linked) samvatsara — DEFAULT for "Shaka Samvat" display

`southIdx = (Shaka + 11) mod 60` — a fixed 60-year luni-solar cycle starting at the year start (Ugadi).
Verified: Shaka 1946 Krodhi, 1947 Vishvavasu, 1948 Parabhava, 1949 Plavanga, 1950 Kilaka, 1951 Saumya (DRIK-DP).

Kartikadi (Gujarati) VS name: `(GujaratiVS + 8) mod 60`; verified 2080 Rakshasa, 2081 Nala, 2082 Pingala,
2083 Kalayukta, 2084 Siddharthi, 2085 Raudra (DRIK-DP). Behaviour across a Jovian expunction is UNVERIFIED.

### 13.4 Northern (Barhaspatya / Jovian) samvatsara — DEFAULT for "Vikram Samvat" display

SS 1.55: Jupiter's elapsed revolutions × 12 plus signs of its current mean position, divided by 60, "the
remainder marks the year of Jupiter's cycle, counting from Vijaya". SS 14.2: the sixty-year cycle is fixed by
Jupiter.

```
KALI_EPOCH_UT  = 588465.5 − 75.7683/360       // midnight at Ujjain (75°46′E) beginning Kali Yuga,
                                              // 3102 BCE Feb 17/18 (Julian); JD 588465.5 = 0h UT Feb 18, −3101
CIVIL_DAYS_MY  = 1577917828                   // civil days in a Mahayuga (SS 1.37; UNVERIFIED verse number)
JUP_REVS_MY    = 364212                       // SS 364220 with bija −8 (see note)
jovianSigns(t) = (t − KALI_EPOCH_UT) × JUP_REVS_MY × 12 / CIVIL_DAYS_MY
jovianIdx(t)   = (floor(jovianSigns(t)) + 26) mod 60     // 26 = Vijaya (SS 1.55: count from Vijaya)
jovianYearChange(n) = KALI_EPOCH_UT + n × CIVIL_DAYS_MY / (12 × JUP_REVS_MY)   // n = integer sign count
```

- Note on `364212`: with SS's 364220 revolutions the mean Jupiter is 3.39° ahead of the Drik transition
  instants; a bija (correction) of −8 revolutions removes that (residual −0.009°). The −8 bija attribution is
  UNVERIFIED (fitted, `t7.py`/`t9.py`); against the seven DRIK-DP year-change instants 2024–2030 (§17.7) this
  model is 2 h 08 m – 3 h 21 m late (trend ≈ +12 min/yr). Tolerance for displayed Jovian year-change instants:
  ±4 h, display to the hour only, marked "approximate".
- Count origin (MUST): `jovianSigns` counts from `KALI_EPOCH_UT` only. SS 1.55 counts Jupiter's revolutions
  since creation, but with SS's 364220 revolutions the creation-to-Kali count is 452.75 Mahayugas × 364220 =
  164 900 605 revolutions, and 12 × that ≡ 0 (mod 60), so the two origins agree. If the bija-corrected 364212
  were applied from creation instead, the count would be 164 896 983 revolutions, 12 × that ≡ 36 (mod 60), and
  every name would shift by 36. Do not do that. (Reviewer arithmetic. The 1 955 880 000 years from creation to
  Kali is the standard SS figure, SS 1.45–47, verse numbers UNVERIFIED.)
- **VS year name** = `jovianIdx(MeshaSankranti(G))`, where `G` = Gregorian year in which the VS year begins and
  `MeshaSankranti(G)` = the instant `λS = 0°` in April of `G`. This is the only simple rule found that
  reproduces all DRIK-DP names 2024–2030, including the 2028 expunction of Durmati (Jovian Durmati runs
  2027-04-17 → 2028-04-12 per DRIK; VS 2084 = Raudra, VS 2085 = Dundubhi). The alternative "Jovian year current at
  the year start (Chaitra Shukla Pratipada)" gives Durmati for VS 2085 and contradicts DRIK. Classical source of
  the Mesha rule UNVERIFIED; setting `panchanga.samvatsara.north = jovianAtMeshaSankranti` (DEFAULT) |
  `fixedOffset` (`(VS + 9) mod 60`, correct only until 2027).
- The running Jovian year at an instant (`jovianIdx(t)`) may additionally be shown as "Barhaspatya samvatsara".

---

## 14. Ayana and ritu

### 14.1 Ayana

DEFAULT `sidereal`: Uttarayana while `λS ∈ [270°, 360°) ∪ [0°, 90°)` (Makara Sankranti to Karka Sankranti),
Dakshinayana while `λS ∈ [90°, 270°)`. Source: SS 14.9 "from the sun's entrance into Capricorn ... six months are
his northern progress (uttarayana)". Drik calls this "Vedic Ayana" (DRIK-DP 2025-01-14 at sunrise 07:15, before
the 08:55 SE / 09:03 Drik Makara Sankranti: "Vedic Ayana: Dakshinayana").
Alternative `tropical` (Drik "Drik Ayana"): same test on the tropical Sun (solstices). Tropical values are
internal only (GOALS.md); label the output "Drik (tropical) ayana".

### 14.2 Ritu

| Ritu | `lunar` (DEFAULT; amanta months, adhika takes its name's ritu) | `solarSidereal` (SS 14.10) / `solarTropical` (Drik "Drik Ritu") |
|---|---|---|
| Vasanta | Chaitra, Vaishakha | Sun in Meena, Mesha |
| Grishma | Jyeshtha, Ashadha | Vrishabha, Mithuna |
| Varsha | Shravana, Bhadrapada | Karka, Simha |
| Sharad | Ashwina, Kartika | Kanya, Tula |
| Hemanta | Margashirsha, Pausha | Vrishchika, Dhanu |
| Shishira | Magha, Phalguna | Makara, Kumbha |

- SS 14.9–10 (Burgess): after "From the sun's entrance (sankranti) into Capricorn, six months are his northern
  progress" (14.9), 14.10 continues "Thence also are reckoned the seasons (rtu) by the cool season (sisira) and
  the rest, each prevailing through two signs". So Shishira = Makara + Kumbha, then Vasanta = Meena + Mesha, and
  so on, which is the `solarSidereal` column (re-checked by reviewer at the SS-URL ch. 14, 2026-12-06).
- `lunar` = Drik "Vedic Ritu": DRIK-DP 2025-01-14 (Pausha) Hemant, 2024-10-31 (Ashwina) Sharad, 2025-04-29
  (Vaishakha) Vasant. Classical source for the month pairing UNVERIFIED.
- `solarTropical` = Drik "Drik Ritu": DRIK-DP 2025-01-14 (tropical Sun ≈ 294°) Shishir, 2024-10-31 (≈ 218°)
  Hemant, 2025-04-29 (≈ 39°) Grishma — all consistent with the pairing above applied to tropical signs.
- Day-level ayana/ritu are evaluated at `sr0`.

### 14.3 Basis and system echo (plan E6 item 3)

- Basis (§2.5.3): ayana and ṛtu are evaluated with `calSettings`.
  - `sidereal` ayana and `solarSidereal` ṛtu use the calendar-basis `λS`.
  - `lunar` ṛtu uses the calendar-basis amanta month.
  - `tropical` ayana and `solarTropical` ṛtu use `λS + A_true` under `calSettings`, which is the tropical Sun.
    Mathematically it does not depend on the ayanamsa.
- `BirthPanchanga` and `DayPanchanga` always carry `ayanaSystem` = `panchanga.ayana.system` and
  `rituSystem` = `panchanga.ritu.system`.
- The UI names the system next to every ayana and ṛtu value, as Drik does with "Vedic Ayana" and "Drik Ayana"
  (§17.10):
  - `sidereal` ayana: "sidereal (Makara/Karka saṃkrānti)";
  - `tropical` ayana: "tropical (solstices)";
  - `lunar` ṛtu: "lunar months";
  - `solarSidereal` ṛtu: "sidereal Sun";
  - `solarTropical` ṛtu: "tropical Sun".
- Vector (E6A-X `AYR-01`, DRIK-DP 2025-01-13 New Delhi): "Drik Ayana: Uttarayana", "Vedic Ayana: Dakshinayana",
  "Drik Ritu: Shishir", "Vedic Ritu: Hemant".
  - `sidereal` ayana gives Dakshinayana; `tropical` gives Uttarayana.
  - `lunar` ṛtu gives Hemanta (Pausha); `solarTropical` gives Shishira; `solarSidereal` gives Hemanta (Sun in
    Dhanu, SS 14.10).
  - With RAMAN as the calendar ayanamsa the sidereal ayana would be Uttarayana: Makara saṃkrānti RAMAN
    2025-01-12 22:50 IST.

---

## 15. Day divisions and day periods (plan E6b)

This section owns everything on the day record (§16) that hangs on sunrise, sunset or the day's nakshatra list:
the kalams, muhurtas, Abhijit, horas, choghadiya, durmuhurta, Nishita, Brāhma muhūrta, Varjyam, Amrita kala,
Bhadra, moonrise/moonset, the natal tara/chandra bala of the day, and the data the Home "Today · Pañcāṅga" panel
needs (DESIGN.md, Home → Today). Element instants (§9), udaya/kshaya/vriddhi (§9.3), years (§13) and ayana/ritu
(§14) are defined elsewhere and are only referenced. External vectors: `test/fixtures/external/E6b.json` (E6B-X,
§15.16). Every rule below names its vectors there.

### 15.0 Day events, availability, the day window, arithmetic

#### 15.0.1 Day events

The day events come from astro-core §6.4 (E5), the only polar predicate: the day record does not search for sunrises
itself, so its events and availability are those of every other consumer (shadbala, special lagnas, iṣṭakāla).
`core.sunrise.definition` (§2.3) selects the definition. `w(t)`, `A(n)`, `R(n)` and `k` (date-line shift) are as in
astro-core §6.4 (notation).

```
sr0 = sunriseOnCivilDate(date)          // astro-core §6.4.1: R(n) of the date's own window n if ≥ jd0; else NONE
v   = vedicDayAt(sr0)                   // astro-core §6.4.3; G4: v.sunrise = sr0 bit for bit
ss0 = v.sunset                          // nextSet(sr0) if it falls before the day's end (sr1, else sr0 + 1); else NONE
sr1 = v.nextSunrise                     // R(n + 1); NONE if window n + 1 has no sunrise (no further look-ahead)
srP = R(n − 1), n = w(sr0)              // the sunrise of the previous Vedic day; NONE if window n − 1 has none
ssP = vedicDayAt(srP).sunset            // that day's sunset (its next sunrise is R(n) = sr0); NONE if srP is NONE
D  = ss0 − sr0        dinamana (day length), days
N  = sr1 − ss0        ratrimana (night length), days
NP = sr0 − ssP        length of the previous night, days
```

`srP` is defined by the windows, not by `sunriseBefore(sr0 − ε)`, so that no ε appears. Every event is a canonical
search (astro-core §6.2 Review log change 7), so the previous date's record has `sr0 = srP` and `ss0 = ssP` bit for
bit, and a record's `sr1` is the next date's `sr0` whenever both exist.

Change at implementation (E6b, 2026-12-07): the first text took `ss0 = nextSet(sr0)` without the day-end bound, `sr1`
from windows w + 1 and w + 2, and `srP` from windows w − 1 and w − 2 (Review log change 7). astro-core §6.4.2 (E5)
replaced those rules for every consumer: R(n + 1) only, and a sunset only before the day's end. When window n − 1 has
no sunrise, day n − 2 ends by its 1-day fallback before sr0 (astro-core §6.4.2), so no night of a Vedic day ends at
sr0; the old w − 2 look-back would have taken a "previous night" of more than a day.

#### 15.0.2 Availability

```
DAY        = sr0 ≠ NONE ∧ ss0 ≠ NONE           // = vedicDayAt(sr0).flags.dayParts (E5); sr0 < ss0 by construction
NIGHT      = DAY ∧ sr1 ≠ NONE                  // = vedicDayAt(sr0).flags.night (E5); ss0 < sr1 by construction
PREV_NIGHT = srP ≠ NONE ∧ ssP ≠ NONE           // srP < ssP < sr0 by construction (§15.0.1)
```

The engine also checks the orders `sr0 < ss0 < sr1` and `srP < ssP < sr0` as guards; E5 guarantees them.

| Record fields (§16) | Defined iff | Otherwise | Key in `flags.unavailable` |
|---|---|---|---|
| `vara` | sr0 ≠ NONE (astro-core §6.4.3: the vara needs only the sunrise) | null | `vara` |
| `rahuKalam`, `yamaganda`, `gulikaKalam` | DAY | null | `rahuKalam`, `yamaganda`, `gulikaKalam` |
| `abhijit` | DAY (and the Wednesday rule, §15.3) | null | `abhijit` (only when DAY is false, never for the Wednesday rule) |
| `muhurtas.day` (15) | DAY | `[]` (`muhurtas` is null when neither half is, §16.1) | `dayMuhurtas` |
| `muhurtas.night` (15) | NIGHT | `[]` | `nightMuhurtas` |
| `horas[0..11]` (unequal) | DAY | absent | `dayHoras` |
| `horas[12..23]` (unequal) | NIGHT | absent | `nightHoras` |
| `horas[0..23]` (equal60) | DAY | `[]` | `dayHoras` |
| `choghadiya.day` (8) | DAY | `[]` (`choghadiya` is null when neither half is, §16.1) | `dayChoghadiya` (only when `choghadiya.enabled`) |
| `choghadiya.night` (8) | NIGHT | `[]` | `nightChoghadiya` (only when `choghadiya.enabled`) |
| `periods.durmuhurta` day spans / night span | DAY / NIGHT | span omitted | `durmuhurta` (if any span of the vara's row, or the vara itself, is missing) |
| `periods.nishita` | NIGHT | null | `nishita` |
| `periods.brahmaMuhurta` | PREV_NIGHT | null | `brahmaMuhurta` |
| `dinamana` | DAY | null | `dinamana` |
| `ratrimana` | NIGHT | null | `ratrimana` |
| `horaFollowing` | NIGHT (unequal) / DAY (equal60) | null | `horaFollowing` |
| `choghadiyaFollowing` | NIGHT and `choghadiya.enabled` | null | `choghadiyaFollowing` (only when enabled) |
| values at sunrise: `udayaTithi`, `udayaNakshatra`, `udayaYoga` (§9.3), `moonSignAtSunrise`, `sunSignAtSunrise`, `masa` (§12), `paksha`, `year` (§13), `ayana`, `ritu` (§14), each at sr0 | sr0 ≠ NONE (the `vedicDayAt` flag rules of E5) | null | `udaya` |
| kshaya, vriddhi, the element near-boundary flags (§9.3–§9.4) | sr0 and sr1 exist (E5 `flags.night`) | false / `[]` | `kshayaVriddhi` |
| element lists, `following`, `moonRashi`, `sunRashi`, `periods.varjyam`, `periods.amritaKala`, `periods.bhadra`, `moonEvents`, `natal` | always, over the day window W (§15.0.3) | — | — |

`flags.unavailable` lists the keys of the last column whose condition is false, in the order of the table (a key
that appears on two rows, `dayHoras`, is listed once, at its first row). `flags.polarUndefined =
(flags.unavailable.length > 0)`. The masa's own near-boundary flag (`'masa'` in `flags.nearBoundary` with
`MASA_NEAR_BOUNDARY`, §12.2) belongs to the masa: it needs sr0 only. The element flags (§9.4: an element transition
within `nearBoundarySeconds` of sr0 or sr1) need both. The `SUNRISE_POLAR` warning is emitted exactly when
`polarUndefined` is true:

- `missing` is `['sunrise']` when sr0 is NONE (the later events are then undefined, not missing, as in astro-core
  §6.4.3). Otherwise it lists `sunset` if ss0 is NONE, `nextSunrise` if sr1 is NONE, then `previousSunrise` if srP is
  NONE, else `previousSunset` if ssP is NONE.
- `data = {missing, unavailable}`, each the comma-joined list (`ChartWarning.data` holds scalars only), for example
  `{missing: 'nextSunrise', unavailable: 'nightMuhurtas,nightHoras,…'}`. When sr0 is NONE but the Sun rises during
  the date on the record's clock (§15.0.5 `clockSunrise` ≠ null), `data` also has `clockSunrise` (the JD UT of that
  sunrise) and `clockSunriseKind` (`'startsNextDay'` or `'beforeLocalMeanMidnight'`). Otherwise, when sr0 is NONE on
  the record of a date that has a sunrise (§15.14 second branch: the instant lies before it, in no Vedic day),
  `data` has `dateSunrise` (the JD UT of the date's sunrise) instead.
- `message`: "No <missing events> at this place for <date>: <unavailable items> are not computed." ("Polar day or
  night" when `missing` is empty; "is not computed" when one item is unavailable, as in every message below);
  `source`: "panchanga §15.0.2; astro-core §6.4"; severity `warning`. The message carries no section reference
  (`source` does). The missing events are `sunrise`, `sunset`, `next sunrise`, `previous sunrise` and `previous sunset`
  (for `sunrise` … `previousSunset`), joined as the items are ("No sunset and next sunrise"). Items are named in the
  IAST of the display labels, joined with ", " and a final " and "; no name contains "and":

  | Key | Name | Key | Name |
  |---|---|---|---|
  | `vara` | the vāra | `durmuhurta` | Durmuhūrta |
  | `rahuKalam` | Rāhu kāla | `nishita` | Niśītha |
  | `yamaganda` | Yamagaṇḍa | `brahmaMuhurta` | Brāhma muhūrta |
  | `gulikaKalam` | Gulika kāla | `dinamana` | the day length |
  | `abhijit` | Abhijit | `ratrimana` | the night length |
  | `dayMuhurtas` | the day muhūrtas | `horaFollowing` | the next day's first horā |
  | `nightMuhurtas` | the night muhūrtas | `choghadiyaFollowing` | the next day's first Choghaḍiyā |
  | `dayHoras` | the day horās | `udaya` | the values at sunrise |
  | `nightHoras` | the night horās | `kshayaVriddhi` | the kṣaya/vṛddhi tags |
  | `dayChoghadiya` | the day Choghaḍiyā | | |
  | `nightChoghadiya` | the night Choghaḍiyā | | |

  Example: "No next sunrise at this place for 2025-11-26: the night muhūrtas, the night horās, the night Choghaḍiyā,
  Niśītha, the night length, the next day's first horā, the next day's first Choghaḍiyā and the kṣaya/vṛddhi tags
  are not computed."
  - With a `clockSunrise` the date is not one on which "the Sun does not rise" (astro-core §6.4.1, consumer duty), so
    the message names the reason instead of "No sunrise":
    - kind (a): "The Sun rises during <date> at this place, but that sunrise starts the next date's Vedic day:
      <unavailable items> are not computed."
    - kind (b): "The Sun rises during <date> at this place, but before local mean midnight, so it is not this
      date's sunrise: <unavailable items> are not computed."
  - With a `dateSunrise`: "At this place no Vedic day is running at this instant, which is before the sunrise that
    begins the Vedic day of <date>: <unavailable items> are not computed."

A day can be partly defined. The last sunrise before the polar night (DAY ∧ ¬NIGHT) keeps the vara, the kalams,
Abhijit, the 15 day muhurtas, the 12 day horas and the 8 day choghadiya. A sunrise without a sunset (start of the
midnight sun) keeps its vara (astro-core §6.4.3) and its Brāhma muhūrta when the previous night exists; its day
parts are undefined. Vectors: POL-TRO-2025-05-16, -05-17, -11-26, -11-27 (timeanddate, Tromsø).

Change at implementation (E6b, 2026-12-07): the vara needed DAY in the first text. E5 settled that the vara needs only
the sunrise (astro-core §6.4.3, "Conflict resolved", vector E5-VD-05); the day record follows it, and
POL-TRO-2025-05-17 now expects vara 6 (Saturday).

Changes at fix round 1 (E6b, 2026-12-07):
- The `udaya` row names every value at sunrise. The first text named only the §9.3 udaya elements and left the other
  values to E6a's record, which nulls them on every day that is not ordinary (sr0 < ss0 < sr1). A day with a sunrise
  keeps them (POL-TRO-2025-05-17: masa and year equal New Delhi's on the same date, test/panchanga-periods/
  record.test.ts).
- The near-boundary rule above. It splits the old "near-boundary" cell between the element flags and the masa flag.
- The message texts: IAST names, no section reference in the message, and "the kṣaya/vṛddhi tags" for the old
  "kshaya and vriddhi", which read as two list items. The `dateSunrise` case is new (§15.14).

Change in the engine cohesion pass (2026-12-09): every message ended "… are undefined." ("is undefined" for one item).
"Undefined" is a developer's word, flagged by the e2e check of developer strings; the messages now end "… are not
computed." ("is not computed"), the verb of every other `SUNRISE_POLAR` note (§7, jaimini-misc §8.7, §9.4, strength
§B3.0). The causes and the item names are unchanged (test/panchanga-periods/units.test.ts, record.test.ts).

#### 15.0.3 The day window W and the current item

```
W = [sr0, sr1)                 if sr0 ≠ NONE and sr1 ≠ NONE
    [sr0, sr0 + 1)             if sr0 ≠ NONE and sr1 = NONE                 // same fallback as E5 flags.ishta
    [jd0, jd0 + 1)             if sr0 = NONE,  jd0 = julday(Y,M,D,0) − k − λ/360   // local-mean midnight, astro-core §6.2 change 10
```

The element lists of the day (§9.2) are computed over W: `dayElements(element, W.start, W.end)`, calendar basis.
`record.window = {start: W.start, end: W.end}`. Their §9.3 tags follow the §15.0.2 availability over these lists:
udaya = the first entry of each list (iff sr0 ≠ NONE, else null); vriddhi = `list[0].end > sr1` and kshaya =
`start > sr0 ∧ end ≤ sr1` (iff sr0 and sr1 exist, else false); `pastNextSunrise = end ≥ W.end` on every record (with
sr1 = NONE or sr0 = NONE too, where W.end is sr0 + 1 or jd0 + 1), so it is true on the last entry of each list only.

Two records find a shared element's transitions from different search starts (§9.1), so the same occurrence can
differ between consecutive records by up to the §9.1 root tolerance (0.01 s; measured ≤ 5 ms over 60 days at four
places). Everything derived from it (varjyam, amrita kala, Bhadra ends, `following`) inherits that tolerance.

An item X (any span of this section or of the element lists) is **current** at instant t iff `X.start ≤ t < X.end`.
The **next** item of a list is the item whose `start` equals the current item's `end`: the list successor, else
`following[0]` (§15.13), `horaFollowing` (§15.4) or `choghadiyaFollowing` (§15.5).

#### 15.0.4 Arithmetic, units, display

- Instants are JD UT doubles. `D`, `N`, `NP` and nakshatra lengths `L` are in days.
- Every formula is evaluated in IEEE double exactly as written: integer multipliers are exact doubles, the product
  comes first, then the division, then the addition. Example: `sr0 + ((k − 1) * D) / 15`, never `sr0 + (k − 1) * (D/15)`.
  The end of part k uses the same expression with `k`, so consecutive parts share their boundary bit for bit. This is
  what makes the TypeScript engine and the Python oracle bit-identical (sunrise searches are bit-identical by
  astro-core §6.2 change 7). The last part ends at `sr0 + (15 * D) / 15`, which may differ from `ss0` by one ulp;
  tests compare it with `ss0` to 1e-9 d.
- Display floors every instant to the minute (§9.1) and day lengths to the second (`h:mm:ss`). Drik Panchang rounds
  to the nearest minute: over the E6B-X day pages the residual SE − Drik of every sunrise-anchored endpoint is
  symmetric within [−0.58, +0.63] min. Tests against Drik therefore use ±1 min and compare raw instants, never
  floored ones.

#### 15.0.5 The record's clock: a sunrise on another civil date (astro-core §6.4.1 "two frames")

Added at integration with E5's final output (E6b step 3b, 2026-12-07). sr0 reads the date as a local-mean-time date
(astro-core §6.4.1). A record shows a date of a **clock**: the place's zone under `time.lmtPolicy`, a fixed-offset
chart's offset, or local mean time. Within the day the clock differs from local mean time by δ = offset − 4λ − 1440·k
minutes (|δ| ≤ 12 h). On that clock:
- sr0 can fall on the **previous** civil date. Vorkuta (67.4974 N 64.0611 E) keeps Moscow time, 76 min behind local
  mean time; the sunrise of Wednesday 2020-07-08 is Tuesday 23:04 MSK (E5-VD-13).
- sr0 can be NONE although the Sun rises during the date. Kind (a): that sunrise starts the next date's Vedic day
  (Vorkuta, Tuesday 2020-07-07, E5-VD-12). Kind (b): it starts the date's own Vedic day but falls before local mean
  midnight, which the bound `r ≥ jd0` of astro-core §6.4.1 rejects (Norilsk, Saturday 2031-05-24 01:07 KRAT,
  E5-VD-15).

The record does not re-derive these facts. It carries E5's flag (`civilDaySunrise`, astro-core §6.4.1 "The flag"):

```
clock        = [c0, c1)                        // the date on the record's clock: UT of its starting and ending midnight
sunriseClock = civilDaySunrise(date, clock)    // {sunrise, sunriseClockDate, clockSunrise}
  r = R(n)                                     // n = J + 0.5 and jd0 as in astro-core §6.4.1
  if r ≠ NONE and r ≥ jd0:   {sunrise: r, sunriseClockDate: 'previous' if r < c0, 'next' if r ≥ c1, else 'same',
                              clockSunrise: null}
  elif r ≠ NONE and r ≥ c0:  {sunrise: NONE, sunriseClockDate: null, clockSunrise: {at: r, kind: 'beforeLocalMeanMidnight'}}
  elif R(n + 1) ≠ NONE and c0 ≤ R(n + 1) < c1:
                             {sunrise: NONE, sunriseClockDate: null, clockSunrise: {at: R(n + 1), kind: 'startsNextDay'}}
  else:                      {sunrise: NONE, sunriseClockDate: null, clockSunrise: null}
```

The clock's two midnights:
- **Zone:** c0 is the first UT instant at which the zone clock (the effective offset of astro-core §4.4 under
  `time.lmtPolicy`) reads the date. When local midnight occurs twice, that is the earlier reading. When it lies in a
  gap, it is the instant of the jump. c1 is the same instant for the next date. So a day with a clock change lasts
  23 or 25 h. The UTC instants become JD UT through `core.time.jdConversion`, as every clock time does (astro-core
  §4.1).
  - Example of the earlier reading: America/Havana ends summer time on Sunday 2025-11-02 at 00:00 standard time
    (tzdb Rule Cuba, Nov Sun>=1 0:00s), so 00:00 is read at 04:00 and 05:00 UTC; the date runs from 04:00 UTC to
    2025-11-03 05:00 UTC, 25 h.
  - A date the zone clock skips has c1 = c0: no clock day, no record (TimeError INVALID_INPUT). Example:
    Pacific/Apia went from −10 to +14 at 2011-12-29 24:00 (tzdb), so 2011-12-30 does not exist there; the records of
    2011-12-29 and 2011-12-31 are contiguous (W.end of one is W.start of the other).
- **Fixed offset** o minutes: c0 = julday(Y, M, D, 0h) − o/1440 and c1 = c0 + 1.
- **Local mean time:** c0 = jd0 and c1 = jd0 + 1 (§15.0.3). On this clock `sunriseClockDate` is always `'same'`, and
  only kind (a) can occur.

`sunriseClock.sunrise = sr0` bit for bit on every record of a civil date. (The two polar-edge records of §15.14 keep
the flag of their date, whose sunrise is not their sr0: the kind (b) clock sunrise that begins their Vedic day, or the
date's sunrise later than the instant.) The record meets the consumer
duty of astro-core §6.4.1 as follows:
- A sr0 on another clock date keeps every field of the Vedic day named for the date. Its vara is the date's weekday
  (G1). The display labels the sunrise from `sunriseClockDate`, for example "23:04, on the previous civil date".
- A NONE sr0 with a `clockSunrise` is not "no sunrise". The `SUNRISE_POLAR` message says why the date has no sunrise
  of its own (§15.0.2), and `data` carries the instant and the kind.

Vectors: E5-VD-12..16 (`test/fixtures/external/E5.json`, JPL Horizons airless Sun-centre crossings) checked on the
day record: Vorkuta 2020-07-07 (kind (a)), 2020-07-08 and 2020-07-09 (`'previous'`); Norilsk 2031-05-24 (kind (b));
the §15.14 records at Vorkuta 2020-07-07 23:00 MSK and Norilsk 2031-05-24 01:30 KRAT (E5-VD-16).

Cross-check of the clock branches (fix round 1): `clock_frame_cases` in `oracle/py/panchanga_periods.py` generates
312 cases (Vorkuta UTC+3, Norilsk UTC+7, Naryan-Mar UTC+3, Nuuk UTC−2; local noon on 2020, 2026 and 2031 May 18–31 and
July 3–14) that reach `'previous'`, kind (a) and kind (b) on the dump's fixed-offset clock: `python -I
oracle/tools/clock_cases.py OUT.json`, then the usual `dump-ts.mjs` / `dump.py` / `compare.py`. The
subset of the E5-VD dates and their neighbours (Vorkuta 2020-07-06…09, Norilsk 2031-05-23…25, the same command with
`--subset`) is committed as `test/panchanga-periods/clock-frame-cases.json`. `test_clock_frame_cross_check` (oracle
tests, in the gate) compares "panchanga2-ext" on it through both engines; `clock.test.ts` checks the branches.

### 15.1 Rahu kalam, Yamaganda, Gulika kalam

Daytime divided into 8 equal parts; part `p` (1-based) = `[sr0 + ((p − 1) * D) / 8, sr0 + (p * D) / 8)`. Requires DAY.

| Vara | Rahu kalam part | Yamaganda part | Gulika kalam part |
|---|---|---|---|
| Sunday | 8 | 5 | 7 |
| Monday | 2 | 4 | 6 |
| Tuesday | 7 | 3 | 5 |
| Wednesday | 5 | 2 | 4 |
| Thursday | 6 | 1 | 3 |
| Friday | 4 | 7 | 2 |
| Saturday | 3 | 6 | 1 |

Sources: no classical verse located (UNVERIFIED; the scheme is South-Indian practice). Every cell of this table
was verified against DRIK-DP (§17.8) and again against DRIK-DP2 (E6B-X `DAY-*`: New Delhi 34 days, 204 endpoints
within [−0.58, +0.46] min; Chennai 7 days, 42 endpoints; Trondheim 9 days, 24 endpoints, all within ±0.63 min).
Gulika *kalam* (this period) is unrelated to the upagraha Gulika/Mandi longitude (see the upagraha spec). Night
variants are out of scope.

### 15.2 Muhurtas

```
dayMuh(k)   = [sr0 + ((k − 1) * D) / 15, sr0 + (k * D) / 15)        k = 1..15     requires DAY
nightMuh(k) = [ss0 + ((k − 1) * N) / 15, ss0 + (k * N) / 15)        k = 1..15     requires NIGHT
muhurtas.day[k − 1] = dayMuh(k);  muhurtas.night[k − 1] = nightMuh(k)
```

The muhurta is 1/15 of the actual day or night, not a fixed 48 min. The deities of the muhurtas (NP, ch. 56) are
given for reference, because the durmuhurta and Brāhma muhūrta rules below name them. They are not displayed by
default.

| k | Day muhurta (NP) | Night muhurta (NP) |
|---|---|---|
| 1 | Rudra | Īśa (Śiva) |
| 2 | Ahi (Āśleṣā's deity, "Bhujaṅga") | Aja Ekapād |
| 3 | Mitra | Ahirbudhnya |
| 4 | Pitṛ | Pūṣan |
| 5 | Vasu | Aśvins |
| 6 | Varuṇa (Udaka) | Yama |
| 7 | Viśvedevas | Agni (Āgneya) |
| 8 | Vidhātṛ = **Abhijit** | Dhātṛ |
| 9 | Brahmā | Indra |
| 10 | Indra | Aditi |
| 11 | Indrāgnī | Ijya (Bṛhaspati) |
| 12 | Rākṣasa/Nirṛti (the translation's list is garbled here; the weekday verse calls it Rākṣasa) | Viṣṇu |
| 13 | Varuṇa (Toyapa) | Arka |
| 14 | Aryamā | Tvaṣṭṛ |
| 15 | Bhaga | Vāyu |

### 15.3 Abhijit muhurta

`abhijit = dayMuh(8) = [sr0 + (7 * D) / 15, sr0 + (8 * D) / 15)`. Requires DAY. It is the 8th of the 15 day muhurtas
(NP: Vidhātṛ), centred on apparent local noon. Its length is `D/15`, not a fixed 48 min: DRIK-DP 2025-01-14
12:09–12:51 (42 min) and 2026-06-05 11:52–12:48 (56 min) match `D/15` (§17.8); DRIK-DP2 58 Delhi endpoints within
[−0.56, +0.45] min.

Wednesday: Drik prints "None" on every Wednesday in E6B-X (New Delhi 2025-01-15, -22, -29, 02-05, 02-12; Chennai
2025-01-15), while it prints the same muhurta as Wednesday's durmuhurta (§15.6). DEFAULT
`panchanga.abhijit.wednesday = none` gives `abhijit = null` on Wednesday (not listed in `flags.unavailable`); `show`
gives `dayMuh(8)` with a note. Classical source for the Wednesday exclusion UNVERIFIED; NP ch. 56 names Abhijit as
Wednesday's muhurta to avoid, which is consistent with it.

### 15.4 Hora (planetary hours)

```
CHALDEAN = [Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon]     // SS 12.31 descending order
k0 = position in CHALDEAN of the vara lord
hora i (i = 0..23): lord = CHALDEAN[(k0 + i) mod 7]
unequal (DEFAULT): i < 12: [sr0 + (i * D) / 12, sr0 + ((i + 1) * D) / 12)
                   i ≥ 12: [ss0 + ((i − 12) * N) / 12, ss0 + ((i − 11) * N) / 12)
equal60:           [sr0 + i / 24, sr0 + (i + 1) / 24)    (hora 24 ends at sr0 + 24/24, before or after sr1; shown as is)
horaFollowing = {lord: CHALDEAN[(k0 + 24) mod 7], start: horas[23].end}
```

Availability (§15.0.2): under `unequal` the 12 day horas need DAY and the 12 night horas need NIGHT. Under
`equal60` all 24 need DAY. `horaFollowing` is the first hora of the next Hindu day. Its lord is always the next vara
lord, because 24 ≡ 3 (mod 7) steps down CHALDEAN is one weekday forward. It needs NIGHT (unequal) or DAY (equal60).
The current hora at t follows §15.0.3. Under `equal60`, t ≥ `horas[23].end` has no current hora; the panel then
shows `horaFollowing` as next.

Source: SS 12.79 "the regents of the Hours (hora) ... occur in downward order from Saturn"; first hora = vara
lord (BPHS-G ch. 27 quoted in astro-core §6.2). `unequal` reproduces DRIK-HO exactly (§17.9) and DRIK-HO2
(E6B-X `HORA-DEL-2025-01-14`, `-15`: 48 rows; 2025-01-14 ends with Venus 06:08–07:15, 2025-01-15 starts with
Mercury 07:15, the next vara lord). `equal60` is UNVERIFIED as a tradition and provided only as an option.

### 15.5 Choghadiya

Day and night each divided into 8 equal parts (`D/8`, `N/8`). Names, lords and quality:

| Planet | Choghadiya | Drik spelling | Drik label | `quality` |
|---|---|---|---|---|
| Sun | Udveg | Udvega | Bad | unfavourable |
| Moon | Amrit | Amrita | Best | favourable |
| Mars | Rog | Roga | Evil | unfavourable |
| Mercury | Labh | Labha | Gain | favourable |
| Jupiter | Shubh | Shubha | Good | favourable |
| Venus | Chal | Chara | Neutral | neutral |
| Saturn | Kaal | Kala | Loss | unfavourable |

```
WEEKDAY_LORD = [Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn]      // index = vara (0 = Sunday)
day part j (0..7):   lord = WEEKDAY_LORD[(vara + 5·j) mod 7],      [sr0 + (j * D) / 8, sr0 + ((j + 1) * D) / 8)
night part j (0..7): lord = WEEKDAY_LORD[(vara + 4 + 4·j) mod 7],  [ss0 + (j * N) / 8, ss0 + ((j + 1) * N) / 8)
choghadiyaFollowing = {lord: WEEKDAY_LORD[(vara + 1) mod 7], name, quality, start: night[7].end}
```

The day sequence is the CHALDEAN order starting at the vara lord. `choghadiyaFollowing` is the next day's first day
part. It equals night part j = 8 of the same formula, since (vara + 4 + 32) ≡ vara + 1 (mod 7). Resulting first
parts: day Sun Udveg, Mon Amrit, Tue Rog, Wed Labh, Thu Shubh, Fri Chal, Sat Kaal; night Sun Shubh, Mon Chal, Tue
Kaal, Wed Udveg, Thu Amrit, Fri Rog, Sat Labh.

Every weekday's day and night sequence, the quality labels and the times were verified against DRIK-CH2 (E6B-X
`CHOG-DEL-2025-01-12` … `-18`, with 2025-01-14 in §17.9). The Today panel's classes (DESIGN.md: Amṛta, Śubha,
Lābha favour; Cala neutral; Roga, Kāla, Udvega avoid) are the `quality` column. No classical source;
Gujarati/North-Indian practice (UNVERIFIED). `panchanga.choghadiya.enabled` (DEFAULT true) = false gives
`choghadiya = null` and `choghadiyaFollowing = null`. `choghadiya` is null too when neither half is computed (no DAY,
§15.0.2; §16.1).

Quality on every record (strings pass, 2026-12-08). Every choghadiya span of every day record carries `quality`:
E6a's `dayPanchanga`, the record the app's day view receives, as well as the full records of §16.1
(`ChoghadiyaSpan.quality`, src/shared/types/panchanga.ts). `quality` is a function of the lord alone, so both records
build their spans from one table (`CHOGHADIYA` and `choghadiyaSlot` in src/engine/panchangaPeriods.ts; the oracle's
one table is `panchanga_ext.CHOGHADIYA`, which `panchanga_periods.py` reuses). The table's source is DRIK-CH2, whose
pages label every part with its quality: Amrita "Best", Shubha "Good", Labha "Gain" are `favourable`; Chara "Neutral"
is `neutral`; Udvega "Bad", Roga "Evil", Kala "Loss" are `unfavourable`. The cross-check carries it in `panchanga-ext`
(`choghadiya` entries `{lord, quality, start_jd, end_jd}`, ARCHITECTURE "Extension: panchanga-ext") as well as in
`panchanga2-ext` (§16.4). Vectors: §17.9 hand-worked from the DRIK-CH names of 2025-01-14 and Drik's label of each
name (day: unfavourable, unfavourable, neutral, favourable, favourable, unfavourable, favourable, unfavourable; night:
unfavourable, favourable, unfavourable, favourable, favourable, neutral, unfavourable, unfavourable), and the six
DRIK-CH2 pages for the day record (test/panchanga/day.test.ts; oracle/tests/test_panchanga_ext.py).

### 15.6 Durmuhurta

| Vara | Spans (part, muhurta number) | NP ch. 56 (deity of the muhurta to avoid) |
|---|---|---|
| 0 Sunday | day 14 | Aryamā (day 14) |
| 1 Monday | day 9, day 12 | Brahmā (day 9), Rākṣasa (day 12) |
| 2 Tuesday | day 4, night 7 | Pitṛ (day 4), Āgneya (night 7) |
| 3 Wednesday | day 8 | Abhijit (day 8) |
| 4 Thursday | day 6, day 12 | Rākṣasa (day 12) only |
| 5 Friday | day 4, day 9 | Brahmā (day 9), Pitṛ (day 4) |
| 6 Saturday | day 1, day 2 | Āśleṣā/Bhujaṅga = Ahi (day 2) only |

```
periods.durmuhurta = [ {part, muhurta: k, start, end} for each (part, k) of the vara's row, in time order ]
   with [start, end) = dayMuh(k) for part "day", nightMuh(k) for part "night"
```

- A day span needs DAY, the night span needs NIGHT. A span that is not available is omitted, and `durmuhurta` is
  listed in `flags.unavailable`.
- Saturday gives two adjacent entries (day 1 and day 2), not merged, as Drik prints them.
- Wednesday's durmuhurta is `dayMuh(8)`, the Abhijit interval. It is listed whatever `panchanga.abhijit.wednesday`
  says; Drik prints both "Abhijit None" and the Dur Muhurtam on Wednesdays.
- Always computed, no setting. The plan's VERIFY gate is met by the external evidence below.

Sources and choice. DRIK-DP2 matches the table on every weekday (E6B-X `DAY-*`, `TAB-DUR`): 116 New Delhi
endpoints within [−0.58, +0.47] min, 24 Chennai endpoints within [−0.54, +0.38] min, 14 Trondheim endpoints within
±0.63 min. NP ch. 56 (vv. 227b–228) names the avoided muhurtas by deity; mapped through the §15.2 table they give
the same spans except that Thursday lacks day 6 and Saturday lacks day 1. The Drik table is often attributed to
Muhurta Chintamani, but the verse was not located (UNVERIFIED). JJ (secondary) gives an hours-after-sunrise
schedule that disagrees with both (its Tuesday night value is the 8th night muhurta). **Choice:** the Drik table,
because it is what users compare with every day, and NP's list is a subset of it. The two extra spans only add
caution.

### 15.7 Nishita muhurta

`periods.nishita = nightMuh(8) = [ss0 + (7 * N) / 15, ss0 + (8 * N) / 15)`. Requires NIGHT. It always contains the
night's midpoint `ss0 + N/2` (7/15 < 1/2 < 8/15). It is not the civil midnight.

Sources: DRIK-DP2 "Nishita Muhurta" (E6B-X `DAY-*`: 68 New Delhi endpoints within [−0.56, +0.42] min; Chennai 14
within [−0.53, +0.30]; Trondheim 8 within ±0.44). Classical definition of Nishita as the 8th night muhurta
UNVERIFIED (no verse located); the measured agreement fixes the convention.

### 15.8 Brāhma muhūrta

```
periods.brahmaMuhurta = [ssP + (13 * NP) / 15, ssP + (14 * NP) / 15)       requires PREV_NIGHT
```

This is the 14th muhurta of the night that ends at this day's sunrise. It ends one previous-night muhurta (`NP/15`)
before `sr0` and lies before `sr0`, in the early morning of the civil date. It is proportional to the night, not a
fixed 96 min before sunrise. It is bit-identical to `nightMuh(14)` of the previous day's record, because `srP` and
`ssP` are that record's `sr0` and `ss0` (§15.0.1).

Name: *Brāhma muhūrta* (ब्राह्म मुहूर्त), with the vṛddhi adjective *brāhma*, "of Brahman", as in Manusmṛti 4.92
*brāhme muhūrte budhyeta* (one should wake in the brāhma muhūrta). The display label, the `SUNRISE_POLAR` item name
(§15.0.2) and the engine's strings write it so (SCOPE ruling 14; strings pass, 2026-12-08: they wrote "Brahma
muhūrta", the almanac form ब्रह्म मुहूर्त). The key stays `brahmaMuhurta`.

Sources: the name, Manusmṛti 4.92 (G. Bühler tr., *The Laws of Manu*, Sacred Books of the East 25, Oxford 1886,
IV.92); the verse names the time, not its span. The span: WP-MUH lists it as muhurta 29 of 30 (the 14th of the
night). DRIK-DP2: 68 New Delhi endpoints within [−0.49, +0.47] min, Chennai 14 within [−0.56, +0.37],
Trondheim 2025-06-21 02:35–02:49 (a 3 h 20 min night).

### 15.9 Varjyam (tyajya) and Amrita kala

Each nakshatra has a fixed offset g in ghatis (1/60 of the nakshatra's own duration) for its varjyam window and
for its amrita-kala window; each window lasts 4 ghatis.

| idx | Nakshatra | Varjyam g | Amrita g | | idx | Nakshatra | Varjyam g | Amrita g |
|---|---|---|---|---|---|---|---|---|
| 0 | Ashwini | 50 | 42 | | 14 | Swati | 14 | 38 |
| 1 | Bharani | 24 | 48 | | 15 | Vishakha | 14 | 38 |
| 2 | Krittika | 30 | 54 | | 16 | Anuradha | 10 | 34 |
| 3 | Rohini | 40 | 52 | | 17 | Jyeshtha | 14 | 38 |
| 4 | Mrigashira | 14 | 38 | | 18 | Mula | **20 and 56** | 44 |
| 5 | Ardra | 21 | 35 | | 19 | Purva Ashadha | 24 | 48 |
| 6 | Punarvasu | 30 | 54 | | 20 | Uttara Ashadha | 20 | 44 |
| 7 | Pushya | 20 | 44 | | 21 | Shravana | 10 | 34 |
| 8 | Ashlesha | 32 | 56 | | 22 | Dhanishtha | 10 | 34 |
| 9 | Magha | 30 | 54 | | 23 | Shatabhisha | 18 | 42 |
| 10 | Purva Phalguni | 20 | 44 | | 24 | Purva Bhadrapada | 16 | 40 |
| 11 | Uttara Phalguni | 18 | 42 | | 25 | Uttara Bhadrapada | 24 | 48 |
| 12 | Hasta | 21 | 45 | | 26 | Revati | 30 | 54 |
| 13 | Chitra | 20 | 44 | | | | | |

```
for each entry e of the day's nakshatra list (§9.2 over W; e.start and e.end are the true instants, also for the
first and the last entry):
   L = e.end − e.start
   for g in VARJYAM_GHATI[e.idx]:   s = e.start + (g * L) / 60;  t = e.start + ((g + 4) * L) / 60
                                    emit {nakshatra: e.idx, ghati: g, start: s, end: t}  if W.start ≤ s < W.end
   the same with AMRITA_GHATI[e.idx] into periods.amritaKala
both lists ordered by start
```

- **Scaling.** The scale is a time fraction of the nakshatra's actual duration L. It is not a longitude fraction:
  against Drik the time fraction gives SE − Drik in [−0.24, +0.99] min over 136 window endpoints, the longitude
  fraction up to ±5.7 min. Since g + 4 ≤ 60, every window lies inside its nakshatra.
- **Assignment.** A window belongs to the day whose W contains its start. It is listed unclipped, even when it ends
  after W.end, and the next day does not repeat it (Drik: 2025-02-04 lists Bharani 06:55–08:26 Feb 05; 2025-02-05
  does not). Over consecutive days every window therefore appears exactly once, up to the §15.0.3 transition
  tolerance: a window whose start lies within 0.01 s of the sunrise between two records could be listed by both or
  by neither (INV-P7).
- Always computed (polar days use the fallback W). Basis: calendar, because the nakshatra list is (§2.5.3).
- The ghati offsets are 0-based. Drik's tutorial prints 1-based ranges ("51 to 54" for g = 50).

Sources and choice. Every cell, including Mula's second window, was re-derived from DRIK-DP2. Each printed window
was located inside the nakshatra bracketed by Drik's own printed nakshatra ends. The derived offsets lie within
0.035 ghati of the table, and the lengths within 0.1 ghati of 4 (E6B-X `TAB-VARJ-AMRITA`, with all evidence; worked
example New Delhi 2025-01-14: Pushya 10:17 Jan 14 → 10:28 Jan 15, L = 1451 min, varjyam 18:20–19:57, amrita
04:01–05:38 Jan 15). The text tables disagree with each other on a few rows:

| Row | Drik (chosen) | Other readings |
|---|---|---|
| Varjyam Ardra | 21 | 11 (Praśnamārga, PM-WL) |
| Varjyam Hasta | 21 | 22 (Kālaprakāśikā, Kumārasvāmīyam, Praśnamārga); 21 (Kāla Vidhāna Paddhati) — SAPT-KUM, PM-WL |
| Varjyam Mula | 20 and 56 (daily pages) | 20 only (Praśnamārga, Kālaprakāśikā, KVP); 56 only (DRIK-TY tutorial, ASH); 20 & 56 (Kumārasvāmīyam) |
| Amrita Anuradha | 34 | 28 (Praśnamārga as transcribed by PM-WL) |

The Mādhavīyam amrita column in PM-WL follows a different scheme and is not used. **Choice:** Drik's daily
values. They are the only table verified instant by instant, the text tables disagree among themselves, and for
Mula listing both windows shows a user of either tradition the window they expect. No setting.

### 15.10 Bhadra (Vishti karana)

```
karana entry e: bhadra = (1 ≤ e.idx ≤ 56 ∧ e.idx mod 7 == 0)            // the movable karana Vishti (§6)
periods.bhadra = [ [max(e.start, W.start), min(e.end, W.end)) for each Vishti entry e of the day's karana list,
                   if max(...) < min(...) ]                               // clipped to W, ordered by start
```

The same `bhadra` flag is set on `following.karana` entries. Always computed. DRIK-BV: "Bhadra is also known as
Vishti Karana." Drik clips to the Hindu day. 2025-01-12 prints 05:03–07:15 Jan 13 (the next sunrise), 2025-01-13
prints 07:15–16:26, and 2025-02-12 prints 07:02–07:05 (E6B-X `DAY-*`: Bhadra on 16 New Delhi, 2 Chennai and 6 Trondheim
pages, e.g. Trondheim 2025-06-21 03:02–03:48). Bhadra-vasa (the loka of Bhadra by Moon sign) is out of scope.

### 15.11 Moonrise and moonset

Definition (fixed; independent of `core.sunrise.definition`): the topocentric apparent **centre** of the Moon at
true altitude 0, **without refraction**. In SE terms this is
`rise_trans(t, SE_MOON, SE_CALC_RISE|SE_BIT_DISC_CENTER|SE_BIT_NO_REFRACTION|SE_BIT_FORCE_SLOW_METHOD, SEFLG_SWIEPH, [λ, φ, 0], 1013.25, 15)`
(set: `SE_CALC_SET`). Pressure and temperature have no effect. The geopos altitude is 0 whatever
`sunrise.useElevation` says. SE's Moon rise/set includes parallax and ecliptic latitude unless
`SE_BIT_GEOCTR_NO_ECL_LAT` is given, and it is not given here. SE's slow search runs at every latitude (astro-core
§6.2 and §6.5, Port-C ruling C51): SE's fast search, which `rise_trans` otherwise runs within 60° of the equator,
put a moonrise or moonset up to 7.0 s from the crossing at 60° (astro-core §6.2's table).

The search is E5's (astro-core §6.5), not a loop of its own: the canonical windows with chained 10-minute restarts,
so every event is query-independent and bit-identical for every caller. In astro-core §6.5 terms the fixed
definition is the `hinduGeometric` family (rsmi bits 768 = `SE_BIT_DISC_CENTER | SE_BIT_NO_REFRACTION`, with
`SE_BIT_FORCE_SLOW_METHOD` (32768) set as in every §6.5 search, Port-C ruling C51) with
`useElevation = false` (geopos altitude 0); P, T and the other settings do not matter.

```
M = the settings with core.sunrise.definition = hinduGeometric and core.sunrise.useElevation = false
events = moonEventsBetween(W.start, W.end, geo, M)       // astro-core §6.5: every event e with W.start ≤ e < W.end, sorted
record.moonEvents = {rises: [e.jdUt of kind rise], sets: [e.jdUt of kind set],
                     moonrise: rises[0] ?? null, moonset: sets[0] ?? null}
```

- **Window.** W, the same window Drik uses. 2025-01-12 New Delhi prints moonset "06:46 AM, Jan 13", before the next
  sunrise at 07:15. "No Moonrise" and "No Moonset" mean an empty list (2025-01-28; 2025-01-13, 2025-02-12).
  astro-core §6.5 "Consumers" defers this window to here (its "civil midnight" wording predates §15.0.3).
- **Several events.** At high latitude a list can hold two events of one kind. Trondheim: 2025-01-23 sets at 09:28
  and 08:53 Jan 24; 2025-02-06 rises at 08:54 and 08:12 Feb 7. Drik prints only the first; the record lists all.
- **Completeness.** A plain "stop at the first −2" loop misses almost every event at 63–70° N (it found 10 of 278
  rises at Trondheim in 2025). E5's windowed search was validated against a brute-force altitude scan (astro-core
  §6.5 "Validation"). The first text of this section specified its own loop (on flag −2 step the start by 0.25 d;
  restart 1e-4 d after an event), which matched a brute-force 2-min scan for the whole of 2025 at New Delhi,
  Trondheim and Tromsø (none missing, none spurious, max |Δ| 0.02 s). Change at implementation (E6b, 2026-12-07):
  the record consumes E5's search instead, so that one Moon search exists. Over 500 cross-check cases (1000 places,
  half at 64–72°) the two searches found the same 1718 events; all but one agree within 4.2e-6 d (0.4 s); one rise
  at φ = −58.6° (case R0134) differs by 1.28e-5 d (1.1 s), where the first text's loop lands closer to the horizon
  (true altitude 0.00001° against 0.0013°). Both are far inside the ±1 min of the external vectors.
- **Grazing events** are kept (no minimum-duration filter). Trondheim 2025-02-07 07:31 is a 41-min dip of the
  centre to −0.087°. Drik prints "No Moonset" there; the record lists the set (E6B-X `DAY-TRD-2025-02-06`
  `knownDifference`).

Sources and choice. Against DRIK-DP2 the definition above reproduces every first event and every "No …" except the
grazing case. That is 65 New Delhi events within [−0.46, +0.45] min, 14 Chennai within [−0.12, +0.43] and 9
Trondheim within [−0.42, +0.37], and 11 of 12 printed nulls. The other candidates fail: SE's default upper limb with
refraction is off by up to ±5 min, and `SE_BIT_HINDU_RISING` (geocentric, no ecliptic latitude) by up to 21.7 min at
Delhi and 105 min at Trondheim (E6B-X `MOON-DEF`). **Choice:** topocentric centre without refraction for every
sunrise definition. It is the definition the published almanac uses, and the Moon's 1° parallax makes any
geocentric variant wrong by tens of minutes. The plan's "same definition family as the Sun" holds only for
`hinduGeometric` (centre, no refraction), minus its geocentric simplification.

### 15.12 Tara bala and Chandra bala of the day (natal)

Present when the request names a natal chart. Inputs: the chart's janma nakshatra `nJ` and natal Moon sign `mJ`,
as the chart's planet table shows them: the chart ayanamsa, and the **topocentric** Moon when
`core.positions.topocentric` is on (§8.2: "the planet table, the daśā seed and the tārās" use it; the birth
pañcāṅga's geocentric nakshatra is not used here). The transit Moon's nakshatra and sign spans over W are computed with
`chartGeo` (chart ayanamsa, geocentric), not `calSettings`. This is an exception to §2.5.3 and settles §2.5.10 open
item 2: both sides of the comparison must use one zodiac. When `calA = chartA` (the default) the spans equal the day
record's lists. External vector for the natal input: E6A-X `TOPO-02` (New Delhi 2024-02-14 04:40 UT; geocentric
Revati / Mīna, topocentric Aśvinī / Meṣa, so every tārā count moves by one).

Clarified at reconciliation (E6b step 3, 2026-12-07): the first text said "as the chart shows them (**chart** basis)",
which the oracle read as `chartGeo`. With topocentric positions that took the geocentric Moon, and the variant sweep
found 5 of 100 cases whose natal nakshatra or sign, and with it every tārā and candra row, differed from the chart's.

```
natal.tara    = for each transit nakshatra span e over W:
                 {start: max(e.start, W.start), end: min(e.end, W.end), nakshatra: e.idx,
                  tara: {count: c, tara: r, name}, favourable: r ∈ {2, 4, 6, 8, 9}}
                 c = ((e.idx − nJ) mod 27) + 1,  r = ((c − 1) mod 9) + 1     // jaimini-misc §10.2
natal.chandra = for each transit Moon-sign span m over W:
                 {start, end (clipped as above), sign: m.idx, houseFromNatalMoon: h = ((m.idx − mJ) mod 12) + 1,
                  favourable: h ∈ {1, 3, 6, 7, 10, 11}, ashtama: h == 8}
```

The spans tile W: the first starts at `W.start`, the last ends at `W.end`, and they are contiguous. Janma (r = 1) is
not favourable. Sources: DRIK-DP2 "Tarabalam … Good" and "Chandrabalam" lists (E6B-X `BALA-DEL-2025-01-14`,
`-01-17`: every list equals the rule; `BALA-DEL-SHUKLA`: the candra houses are the same in Śukla pakṣa, so the
variant that also admits 2, 5, 9 in Śukla pakṣa is not used). Classical verse UNVERIFIED (muhurta tradition).

### 15.13 Today-panel data: lengths, following elements, current pada, tags

- `dinamana = D` if DAY else null; `ratrimana = N` if NIGHT else null (days; display `h:mm:ss`, floored). DRIK-DP2
  prints both to the second. Tolerance ±10 s for |φ| < 35°, ±60 s otherwise (observed SE − Drik: −3.7 … −2.3 s
  and +3.1 … +4.8 s at Delhi/Chennai, up to ∓32 s at Trondheim in June).
- `following.{tithi, nakshatra, yoga, karana}`: the two elements after the last entry of each day list, each
  `{index, start, end}`. Element 1 has `index = (last.idx + 1) mod n`, `start = last.end` and
  `end = transitionAfter(f, (index + 1)·S, start)` (§9.1). Element 2 follows from element 1 in the same way. Extra
  fields: tithi `paksha`, `numberInPaksha`; nakshatra `lord`; karana `name` (§6, under `karana.fixedOrder`) and
  `bhadra`. Basis: calendar (§2.5.3). "Next" for the item current at t is the list successor or `following[0]`
  (§15.0.3).
- The previous element's end is `list[0].start` (for example "the previous yoga ended at …"), so no field is needed.
- `moonRashi` entries gain `start`. The first entry's start is the true ingress
  (`transitionBefore(λM, idx·30, W.start)`); the others are the previous entry's end. The Today line "Moon since"
  reads it.
- Pada ends of nakshatra entry e (calendar basis): `padaEnds[p − 1] = transitionAfter(λM, ((4·e.idx + p)·10)/3,
  e.start)` for p = 1..3 (§9.1; pada boundaries at multiples of 10/3°, §2.2), and `padaEnds[3] = e.end`.
  Current pada at t: the p ∈ 1..4 with `[p == 1 ? e.start : e.padaEnds[p − 2], e.padaEnds[p − 1])` containing t.
  Example from E6B-X `TODAY-DEL-2025-01-15T14:00`: Ashlesha pada 1 runs 10:28–16:36; its pada ends 16:36, 22:47,
  05:00 and 11:16 Jan 16 (Drik).
- Kshaya/vriddhi tags (§9.3) are shown for tithi, nakshatra and yoga. **Karana entries carry `kshaya = false`.** The
  §9.3 position rule would mark a karana lying wholly inside the day almost every day: 2025-01-11 Delhi prints
  Kaulava and Taitila both inside the day, untagged. No almanac tags karana kshaya.
- Years, masa, paksha, ritu and ayana: §12–§14, unchanged.

### 15.14 The day containing an instant: `vedicDayPanchanga(t, place, settings)`

The Today panel and "Sky now" need the record of the Hindu day that contains "now", which before sunrise is the
previous civil date's record.

```
v    = vedicDayAt(t, geo, settings)                               // E5
k(x) = dateLineShift(offsetAt(x), λ)                              // astro-core §6.2 change 10, effective offset at x
if v.sunrise ≠ NONE and v.flags.ishta:
    sr0    = v.sunrise
    date   = gregorian(w(sr0) + k(sr0))                           // the clock in force at the Hindu day's sunrise
    record = the day record of §15–§16 of date with this sr0
else:
    date   = gregorian(floor(t + 0.5 + λ/360) + k(t))             // local-mean civil date of t
    record = the day record of date with sr0 treated as NONE: W = [jd0, jd0 + 1) of §15.0.3
gregorian(n) = the proleptic Gregorian date whose noon is JD n
```

Properties:
- W contains t.
- In the first branch `record.sun.sunrise == v.sunrise` bit for bit.
- For an ordinary date and any t in `[sr0, sr1)`, `vedicDayPanchanga(t)` deep-equals `dayPanchanga(date)`.
- They can differ only near the polar circles. There, a sunrise in the last 16.5 min before local-mean midnight
  (astro-core change 10) is not the `sunriseOnCivilDate` of any date, or a polar-night date still has a sunrise later
  than t. `vedicDayPanchanga` follows the sunrises and never skips a Hindu day.
- The record is built with its own date's clock: k from the civil offset at local noon (as `dayPanchanga`), and
  `clock` from the date's two midnights on the place's zone or the fixed offset (§15.0.5). `k` above only selects
  the date. It is read at the sunrise, not at t: a zone that changes its date-line shift inside a Hindu day would
  otherwise name the day after the clock's new date. Example (tzdb: Pacific/Apia went from −10 to +14 at
  2011-12-29 24:00, skipping 2011-12-30): at 2011-12-30 12:00 UTC (Saturday 02:00 by the clock) the Hindu day is the
  one that began at Thursday's sunrise on the −10 clock, k = 0 there, so the record is Thursday 2011-12-29's; k at t
  (+14, k = 1) would name 2011-12-30, which has no record. At 20:00 UTC, after Saturday's sunrise on the +14 clock,
  the record is Saturday 2011-12-31's.
- The record keeps its date's clock flag (§15.0.5) also where its sr0 is not the date's sunrise. The second branch
  names the date's later sunrise in the SUNRISE_POLAR data (`dateSunrise`, §15.0.2).
- The record of a Vedic day that began before the clock midnight is the record of the date it is named for. Example
  (E5-VD-13): at Vorkuta on Tuesday 2020-07-07 23:30 MSK the record is that of Wednesday 2020-07-08, with
  `sunriseClock.sunriseClockDate = 'previous'`.

Implementation (E6b fix round 1, 2026-12-07): `vedicDayPanchanga(t, place, settings)` and
`dayPanchangaFull(date, place, settings)` return a record on every date the clock has (§16.1, §16.2). On an ordinary
day (E6a's record has sr0 < ss0 < sr1 and its sun events are the divisions') `applyDayDivisions` overlays the §15
fields on `dayPanchanga(date)`. Every other record is assembled from the §15 divisions over W
(`dayRecordFromDivisions`): partly polar days, days without a sunrise, the record of a Hindu day whose sunrise is not
its date's `sunriseOnCivilDate` (Norilsk 2031-05-24 01:30 KRAT, E5-VD-16), and the second-branch record (Vorkuta
2020-07-07 23:00 MSK: the record of 2020-07-08 without a sunrise). On ordinary days the two assemblies are equal field
for field (test/panchanga-periods/record.test.ts). The first version threw `NotImplementedError` on the non-ordinary
cases while waiting for E6a (Request R1).

Change at fix round 1 (E6b, 2026-12-07): k was taken at t. That is the same on every clock without a date-line jump
inside a Hindu day; Pacific/Apia 2011-12-30 (above) is the case where it differs.

The `dayPanchanga` channel: a request with `instant` (JD UT) returns `vedicDayPanchanga(instant, place, settings)`,
the record whose W contains the instant, whatever date it is named for (`date` is not read then); a request without
it returns the record of `date` (§16.1 "Assembly"). A reader that asks for "now" sends the instant, since near the
polar circles the record of today's civil date need not contain it. Vector (the defaults, `hinduGeometric`): Tromsø
2027-01-18 has no sunrise and 2027-01-19's is at 11:44:43 CET (pyswisseph `rise_trans`, disc centre without
refraction: 11:45:21), so from 2027-01-18 23:44:10.8 CET (local mean midnight) to that sunrise no Hindu day contains
"now". The record of the date 2027-01-19 has W = [sunrise, next sunrise), which does not contain 03:00 CET; the
instant 2027-01-19 03:00 CET gets the second-branch record of 2027-01-19, sr0 treated as NONE, W = [2027-01-18
23:44:10.8, 2027-01-19 23:44:10.8) CET (jd0 = julday(2027, 1, 19, 0) − λ/360). From the sunrise on, the instant's
record deep-equals `dayPanchangaFull('2027-01-19')` (test/panchanga/window-instant.test.ts).
- Changed 2026-12-09 (Wave 2A close): the channel took only `date`, so the Today panel at Tromsø on 2027-01-19 before
  11:44 showed a record whose window did not contain "now".

### 15.15 Invariants (property tests; bit-exact unless stated)

- **INV-P1** Contiguity: `dayMuh(k).end == dayMuh(k + 1).start`; likewise night muhurtas, kalam parts, horas and
  choghadiya parts.
- **INV-P2** `abhijit`, when not null, equals `dayMuh(8)`.
- **INV-P3** Wednesday's durmuhurta equals `dayMuh(8)` under both `abhijit.wednesday` values.
- **INV-P4** `nishita.start ≤ ss0 + N/2 < nishita.end`.
- **INV-P5** `brahmaMuhurta` equals `nightMuh(14)` of the record with `sr0 = srP`, and `brahmaMuhurta.end < sr0`.
- **INV-P6** Every varjyam/amrita window lies in `[e.start, e.end]` of its nakshatra.
- **INV-P7** Over consecutive dates with defined sunrises, every window appears in exactly one record (matched to
  the §9.1 root tolerance, 0.01 s: consecutive records find shared transitions from different starts, §15.0.3).
- **INV-P8** Every `periods.bhadra` span lies within W and within one Vishti karana.
- **INV-P9** `horaFollowing.lord == WEEKDAY_LORD[(vara + 1) mod 7] ==` next record's `horas[0].lord`;
  `choghadiyaFollowing.lord ==` next record's `choghadiya.day[0].lord`.
- **INV-P10** `following[0].start == last.end`, `following[1].start == following[0].end`, and the indices are
  consecutive mod n.
- **INV-P11** `moonEvents.rises` and `.sets` are strictly increasing and inside W.
- **INV-P12** `flags.polarUndefined ⇔ flags.unavailable ≠ [] ⇔` a `SUNRISE_POLAR` warning is present.
- **INV-P13** `natal.tara` and `natal.chandra` each tile W.
- **INV-P14** `vedicDayPanchanga(t).window` contains t.

### 15.16 Sources, external vectors, open questions

Citation keys of §15 (in addition to §0):

| Key | Source |
|---|---|
| DRIK-DP2 | Drik Panchang day pages, `https://www.drikpanchang.com/panchang/day-panchang.html?geoname-id=<id>&date=DD/MM/YYYY`: New Delhi 1261481, 2025-01-10 … 2025-02-12 (34 days); Chennai 1264527, 2025-01-13 … 23 (11 days); Trondheim 3133880, 2025-01-22/23/24, 01-27/28, 02-05 … 08, 06-21, 06-23/24, 12-21 (13 days). Site default "Edge" sunrise (= `upperLimbRefracted`). Accessed 2026-12-07. Drik gives no page for polar latitudes (Tromsø: "High Latitudes are not entertained"). |
| DRIK-CH2 | Drik Panchang Choghadiya, `https://www.drikpanchang.com/muhurat/choghadiya.html?geoname-id=1261481&date=DD/MM/YYYY`, 2025-01-12, 13, 15, 16, 17, 18. Accessed 2026-12-07. |
| DRIK-HO2 | Drik Panchang Hora, `https://www.drikpanchang.com/muhurat/hora.html?geoname-id=1261481&date=DD/MM/YYYY`, 2025-01-14 and 15. Accessed 2026-12-07. |
| DRIK-TY | Drik Panchang tutorial "Nakshatra Thyajyam", `https://www.drikpanchang.com/tutorials/panchang-utilities/nakshatra-thyajyam.html` (1-based ghati ranges). |
| DRIK-BV | Drik Panchang "Bhadravasa", `https://www.drikpanchang.com/panchang/info/bhadravasa/bhadravasa.html`. |
| NP | Nārada Purāṇa, tr. G. V. Tagare, Pūrvabhāga ch. 56 "Description of the Muhūrtas", vv. 227b–228 and the muhurta lists, `https://www.wisdomlib.org/hinduism/book/narada-purana-english/d/doc1597817.html`. |
| SAPT-KUM | V. Padmanabhan, "Kumaraswamiyam – 4" (2023), visha-ghati tables of Kālaprakāśikā ch. 32, Kāla Vidhāna Paddhati and Kumārasvāmīyam II(5), `https://saptarishisastrology.com/?p=4080` (secondary). |
| PM-WL | Radhakrishnan (2017), "Significance of the Moon in ancient civilizations", §11, Table 5.6 (amrita ghatika per Mādhavīyam and Praśnamārga; visha ghatika), `https://www.wisdomlib.org/hinduism/essay/significance-of-the-moon-in-ancient-civilizations/d/doc1187665.html` (secondary). |
| ASH | astroshastra.com "Blemishes in Muhurta", `https://www.astroshastra.com/Muhurta/blemishesmuhurta.php` (secondary). |
| JJ | Jeevanjali, durmuhurta article (2026-09-28), `https://www.jeevanjali.com/dharm/dur-muhurat-kya-hota-hai-janiye-is-samay-kya-kare-kya-na-kare-2026-09-28` (secondary; not used). |
| TAD | timeanddate.com, Tromsø sunrise/sunset, `https://www.timeanddate.com/sun/norway/tromso?month=11&year=2025` and `?month=5&year=2025`. Accessed 2026-12-07. |
| WP-MUH | Wikipedia "Muhurta", `https://en.wikipedia.org/wiki/Muhurta` (secondary). |
| E6B-X | `test/fixtures/external/E6b.json`: the external vectors of §15–§16 (input, expected, tolerance, source, how obtained). |
| E5-VD | `test/fixtures/external/E5.json` vectors E5-VD-12..16 (E5's; JPL Horizons airless Sun-centre crossings at Vorkuta and Norilsk on their zone clocks). §15.0.5 checks the day record against them; they are not copied into E6B-X. |

E6B-X holds 77 vectors.
- 58 `DAY-*` day records (New Delhi 34, Chennai 11, Trondheim 13). Each checks the kalams, Abhijit, durmuhurta,
  Nishita, Brāhma muhūrta, varjyam, amrita kala, Bhadra, the first moonrise/moonset, the day/night lengths, the limb
  lists and the kshaya/vriddhi cases.
- 6 `CHOG-*` and 2 `HORA-*` vectors.
- 4 `POL-*` polar vectors.
- 3 `BALA-*` vectors.
- `TAB-VARJ-AMRITA`, `TAB-DUR`, `MOON-DEF` and the aggregate `TODAY-DEL-2025-01-15T14:00`.

Corrections at implementation (E6b, 2026-12-07), each recorded in the vector's `correction` field and derived from
the published text or from this spec's rules, never from engine output:
- `CHOG-*` night rows 5–8 and `HORA-*` rows 19–24 after civil midnight carried the page's base date. Drik prints the
  date suffix only at the end of a row ("12:30 AM to 01:38 AM, Jan 15"), so each start is the previous row's end.
- `DAY-TRD-2025-02-07` and `-02-08` Nishita start: Drik prints "12:00 PM to 01:04 AM, Feb 08" for a 64-minute span
  that ends after midnight. The start is 00:00 of the end's date, not noon.
- `POL-TRO-2025-05-17`: vara 6 (§15.0.2 change); `POL-TRO-2025-11-27` and `-05-17`: `unavailable` in table order.
- `HORA-DEL-2025-01-15`: the `horaFollowing` note had been copied from the 2025-01-14 vector.
- The DAY tolerance text named a non-existent vector id (now `DAY-TRD-2025-02-06`); the file comment now defines
  `kshayaVriddhiNearSunrise`, and "upto Full Night" limb ends are read as "past the next sunrise".

Additions at fix round 1 (E6b, 2026-12-07), from new captures of the same Drik pages:
- 8 `DAY-*` pages: Chennai 2025-01-13, 01-21, 01-22, 01-23; Trondheim 2025-01-27 (Monday), 01-28 (Tuesday), 06-23
  (Monday), 06-24 (Tuesday).
- `DAY-CHE-2025-01-23` is a boundary page, marked `karanaNearNextSunrise` (defined in the file comment). Drik prints
  Vanija "upto 06:36 AM, Jan 24", the next sunrise at 06:36, then Vishti with a Bhadra span "06:36 AM, Jan 24 to
  06:36 AM, Jan 24". Within the ±2 min karana tolerance, Vishti can begin on either side of the next sunrise. So the
  page asserts Vanija's end (±2 min of the printed end and of sr1) and the two consistent outcomes, not the Vishti
  entry or the Bhadra span.
- `MOON-DEF` covers the 58 pages. A second independent pyswisseph script reproduces its 50-page figures exactly and
  gives the new ones (its `correction` field).

Coverage against the plan's acceptance "Drik cross-check, 10 dates × 3 cities": New Delhi 34 dates, Chennai 11 (10
fully asserted plus the boundary page), Trondheim 13: 58 day pages, every weekday at each city. Drik refuses polar
latitudes, so the polar records are checked against timeanddate.com (POL-TRO-*); their values at sunrise are checked
against New Delhi's record of the same date, where no month, sankranti or paksha boundary lies between the two
sunrises (test/panchanga-periods/record.test.ts).

All use `core.sunrise.definition = upperLimbRefracted`. Tolerances:
- ±1 min for sunrise-anchored periods and moon events.
- ±2 min for varjyam/amrita and for tithi, karana and nakshatra ends; ±3 min for yoga ends (§17 intro).
- ±10 s / ±60 s for day lengths.
- ±3 min for the polar rows, where the Sun crosses the horizon at a grazing angle.

Open questions where the sources disagree, with the choice made:

| # | Question | Choice | Why |
|---|---|---|---|
| 1 | Durmuhurta on Thursday and Saturday: Drik (day 6 + 12; day 1 + 2) vs NP (day 12; day 2) | Drik table, no setting | Verified on every weekday; NP's spans are a subset; MC verse not located |
| 2 | Varjyam Ardra (21/11), Hasta (21/22), Mula (20/56/both); Amrita Anuradha (34/28) | Drik daily values, Mula both | Only table verified instant by instant; texts disagree among themselves |
| 3 | Moonrise definition: upper limb refracted / Hindu rising / topocentric centre unrefracted | Topocentric centre, no refraction, for every sunrise setting | Reproduces all Drik events (±0.46 min); the others err by 5–105 min |
| 4 | Several or grazing moon events in one day (Drik shows the first; misses a 41-min grazing set) | List all, keep grazing events; `moonrise`/`moonset` = first | Any filter threshold would be arbitrary; the first-event fields still match Drik |
| 5 | Karana kshaya tag (DESIGN shows one; Drik never does) | `kshaya = false` on karanas | The position rule fires almost daily; not an almanac fact |
| 6 | Basis of tara/chandra bala (calendar per §2.5.3 vs chart; §2.5.10 item 2) | Chart basis for both natal and transit | One zodiac per comparison; equals the record lists under default settings |
| 7 | Polar days: all-or-nothing (old §16 `polarUndefined`) vs per item | Per item (DAY, NIGHT, PREV_NIGHT) with `flags.unavailable` | A day without a night still has a vara, kalams and day horas (Tromsø 2025-11-26) |
| 8 | Chandra bala in Śukla pakṣa (some texts add houses 2, 5, 9) | Same six houses in both pakṣas | Drik Śukla-pakṣa pages show the same six houses |
| 9 | Nishita and Brāhma muhūrta: fixed clock spans (popular "midnight ± 24 min", "96 min before sunrise") vs muhurtas | 8th night muhurta; 14th muhurta of the previous night | Matches Drik to the minute at 13°–63° N; WP-MUH numbering |

---

## 16. Output record (per civil day)

### 16.1 Record

Fields marked ★ are added or changed by §15 (plan E6b). The others are unchanged.

```
DayPanchanga {
  date, place, civilOffset, sunriseDefinition, ayanamsaMode, calendarAyanamsa, ayanaSystem, rituSystem,
  ★ window {start, end},                                            // W, §15.0.3
  sun {sunrise, sunset, nextSunrise, definition},                  // sr0, ss0, sr1 (null = NONE)
  ★ clock {start, end},                                             // the date on the record's clock, §15.0.5
  ★ sunriseClock {sunrise, sunriseClockDate, clockSunrise {at, kind} | null},   // §15.0.5 (E5 CivilDaySunrise)
  ★ dinamana | null, ratrimana | null,                             // days, §15.13
  moonSignAtSunrise, sunSignAtSunrise,                             // ★ null iff sr0 = NONE (§15.0.2 `udaya`)
  vara {index, lord} | null,
  tithi[]     {index, paksha, numberInPaksha, start, end, pastNextSunrise, kshaya},  udayaTithi, tithiVriddhi
  nakshatra[] {index, lord, start, end, padaEnds[4], pastNextSunrise, kshaya},       udayaNakshatra, nakshatraVriddhi
  yoga[]      {index, start, end, pastNextSunrise, kshaya},                          udayaYoga
  karana[]    {index, name, start, end, pastNextSunrise, ★ kshaya = false, ★ bhadra},
  ★ following {tithi[2] {index, paksha, numberInPaksha, start, end}, nakshatra[2] {index, lord, start, end},
               yoga[2] {index, start, end}, karana[2] {index, name, bhadra, start, end}},
  moonRashi[] {index, ★ start, end}, sunRashi {index, sankrantiToday},
  masa {amanta, purnimanta}, paksha, year {...}, ayana, ritu,      // ★ at sr0; null iff sr0 = NONE (§15.0.2 `udaya`)
  rahuKalam, yamaganda, gulikaKalam, abhijit,                      // TimeSpan | null
  muhurtas {day[15], night[15]} | null,                            // ★ a list is [] when its half is unavailable
  horas[]  {lord, start, end},                                     // ★ 24, or 12 (DAY ∧ ¬NIGHT), or 0
  ★ horaFollowing {lord, start} | null,
  choghadiya {day[8], night[8]} {lord, name, ★ quality, start, end} | null,     // null when disabled or no half is computed
  ★ choghadiyaFollowing {lord, name, quality, start} | null,
  ★ periods {
      durmuhurta[]  {part: 'day' | 'night', muhurta: 1..15, start, end},
      nishita       {start, end} | null,
      brahmaMuhurta {start, end} | null,
      varjyam[]     {nakshatra, ghati, start, end},
      amritaKala[]  {nakshatra, ghati, start, end},
      bhadra[]      {start, end} },
  ★ moonEvents {rises[], sets[], moonrise | null, moonset | null},
  ★ natal {tara[] {start, end, nakshatra, tara {count, tara, name}, favourable},
           chandra[] {start, end, sign, houseFromNatalMoon, favourable, ashtama}} | null | absent,
  flags {nearBoundary[], polarUndefined, ★ unavailable[]},
  warnings[]
}
```

All instants are JD UT. `muhurtas` is null only when both halves are unavailable; `choghadiya` likewise (and when
`choghadiya.enabled` is false), so on a day without DAY both are null, never `{day: [], night: []}`. `periods` and
`moonEvents` are present on every record, polar days included; their lists are empty or their fields null as §15.0.2
says. Changed in the Wave 2A engine pass (2026-12-09): `choghadiya` was `{day: [], night: []}` on a day without DAY,
which a view that tests the field for null showed as an empty Choghaḍiyā panel (Tromsø 2026-12-20); it now follows
the `muhurtas` rule.

`moonRashi[].start` is on every record, including E6a's own record (`dayPanchanga`, the record the `dayPanchanga`
channel returns): the first entry's start is the true ingress before the window, `transitionBefore(λM, idx·30,
W.start)`, and each later entry's start is the previous entry's end (§15.13). `applyDayDivisions` requires E6a's list
and the §15 list to agree on every index, start and end. Vector: New Delhi 2025-01-14, Karka since 04:19 IST (DRIK-DP
2025-01-13 prints "Mithuna upto 04:19 AM, Jan 14"; ±2 min), in `test/panchanga/day.test.ts` and the oracle's
`test_panchanga_cal.py` `test_moon_rashi_start`.
- Changed 2026-12-09 (Wave 2A engine pass): E6a's record dropped `start` (it mapped the list to `{index, end}`), so
  the renderer could not say since when the Moon was in its sign on an ordinary day, while the §15 record had it.

`window` is on every record, including E6a's own: on an ordinary day it is W = [sr0, sr1) (§15.0.3), the span its
lists are computed over. Vectors (Tromsø 69.6489° N, 18.95508° E, Europe/Oslo, the defaults: `hinduGeometric`):
2025-11-22 has a sunrise (11:03:40 CET; pyswisseph `rise_trans`, disc centre without refraction: 11:03:57) and no
next sunrise, so W = [sunrise, sunrise + 1 d); 2026-12-20 has no sunrise, so W is local mean midnight to local mean
midnight, jd0 = julday(2026, 12, 20, 0) − λ/360, i.e. [2026-12-19 23:44:10.8, 2026-12-20 23:44:10.8) CET (λ/360 d =
1 h 15 min 49.2 s); an ordinary day's W equals [sun.sunrise, sun.nextSunrise) exactly
(`test/panchanga/window-instant.test.ts`).
- Changed 2026-12-09 (Wave 2A close): E6a's record had no `window`, so a reader of an ordinary day took W from the sun
  times while a polar day's record carried it; one field now says it on every record.
`natal` is absent when no chart was named, and null when the named chart has no usable Moon.

Assembly (E6b fix round 1). On an ordinary day (E6a's `dayPanchanga` has sr0 < ss0 < sr1, and its sun events are
those of the divisions) the record is E6a's with the ★ fields of the divisions overlaid (`applyDayDivisions`). Every
other record is assembled from the divisions (`dayRecordFromDivisions`). Element lists and their tags come from the
lists over W (§15.0.3), and `sun` and `sunRashi` (over W) from the divisions. The values at sunrise come from E6a's
calendar functions at sr0 (§9.3, §12, §13, §14). E6a's record supplies only what does not depend on the sunrise:
date, place, civil offset, sunrise definition, the setting echoes and its setting notes (`DayRecordBase`); nothing
else of it is copied. On ordinary days both assemblies give the same record.
- E6a's `dayPanchanga` returns that assembly itself for a day that is not ordinary (§7, §16.2): it builds the base
  (identity, echoes, the UNVERIFIED setting notes without the Wednesday Abhijit note, the calendar-ayanamsa note) and
  assembles it with the divisions of the date on its own clock (§15.0.5 `clockDay`). So the `dayPanchanga` channel
  serves the §15.0.2 record on polar and partly polar days, and it equals `dayPanchangaFull` of the date there
  (test/panchanga/polar-note.test.ts, test/panchanga-periods/record.test.ts). On an ordinary day the channel serves
  E6a's record (with `periods` and `moonEvents`).
- Changed 2026-12-09 (Wave 2A engine pass, fix round): E6a's record kept the all-or-nothing rule that §16.2 replaced,
  and the channel served it (§7 "Changed"). `dayRecordFromDivisions` spread E6a's whole record under its own fields;
  it now copies only the base, so a record passed again (an assembled record of a day that is not ordinary) lends
  nothing that hangs on its own sunrise.

### 16.2 Polar and partial days

There is one rule, §15.0.2. The old all-or-nothing behaviour is replaced: `polarUndefined = !(sr0 < ss0 < sr1)`,
with every sunrise-dependent field nulled. It is replaced in E6a's `dayPanchanga`, the record the `dayPanchanga`
channel serves, too (2026-12-09, §7 and §16.1 "Assembly"; before, that record still nulled the vāra and the day parts
of a day with its sunrise and sunset, Tromsø 2025-11-22 under the defaults). Element lists, `following`, `moonRashi`,
varjyam, amrita kala, Bhadra, moon events and natal bala are computed over W on every day. The values at sunrise are computed whenever sr0 exists,
so a sunrise without a sunset or without a next sunrise keeps its vara, masa, paksha, year, ayana and ritu. Every
date the clock has gets a record (§15.0.5; a date the clock skips has none). Vectors: E6B-X `POL-TRO-*`, at record
level in test/panchanga-periods/record.test.ts with the hinduGeometric dates of the same transitions (Tromsø
2025-05-21, 2025-11-22).

### 16.3 Warnings

`SUNRISE_POLAR` (astro-core §6.2, §6.4.3) with `data {missing, unavailable}`, each a comma-joined string (§15.0.2),
plus `clockSunrise` and `clockSunriseKind` when the Sun rises during a date that has no sunrise of its own
(§15.0.5), or `dateSunrise` on the second-branch record of §15.14, and only that; it replaces any `SUNRISE_POLAR` the
E6a record had. A sunrise on the previous civil date is not a warning: the record's
`sunriseClock.sunriseClockDate` carries it (§15.0.5). The Varjyam table and the karana-kshaya rule are not UNVERIFIED
warnings, because the external vectors verify them. `hora.system = equal60` keeps its UNVERIFIED warning (§15.4).

A record assembled from the divisions (§16.1) recomputes E6a's warnings that depend on the sunrise from its own sr0
and sr1, with E6a's texts. They are `MASA_NEAR_BOUNDARY` (with the masa, §12.2), `PANCHANGA_NEAR_BOUNDARY` (with the
element flags, §9.4) and the §15.3 UNVERIFIED note, which is emitted only when an Abhijit is shown on a Wednesday.
E6a's other warnings are kept. The order is E6a's: `SUNRISE_POLAR`, `MASA_NEAR_BOUNDARY`,
`PANCHANGA_NEAR_BOUNDARY`, the UNVERIFIED setting notes, then `PANCHANGA_CALENDAR_AYANAMSA`.

### 16.4 Oracle and dump

The periods dump is the cross-check section `"panchanga2-ext"` (`src/engine/dumpExt/panchangaPeriods.ts`
`panchanga2ExtDump`; oracle `oracle/py/panchanga_periods.py` `panchanga2_ext`). Per case, with the case's calc
settings and ΔT:

- **Civil date** (as `panchanga-ext`): `N = floor(jd_ut + tz_offset_hours/24 + 0.5)`; `date` = the Gregorian date of
  N. `k = dateLineShift(tz_offset_hours·60, λ)`.
- **Places** (as `sky-ext`, astro-core §6.6): P0 at the case latitude and altitude, and P1 at
  `φ1 = s·(64 + (|φ0| mod 8))` (s = +1 if φ0 ≥ 0, else −1) and a fixed elevation of 1000 m, both with the case's
  longitude and k. P1 makes polar and partial days frequent; its elevation matters only under
  `core.sunrise.useElevation` (Review log change 11's dip at the polar edge; the Moon of §15.11 always uses altitude 0).
- **Clock**: the case's fixed offset, `c0 = julday(Y, M, D, 0h) − tz_offset_hours/24`, `c1 = c0 + 1` (§15.0.5).
- **Natal**: the case chart's own Moon (`bodies.Mo.nakshatra.index`, `bodies.Mo.sign`: chart ayanamsa, topocentric
  at the case place when `core.positions.topocentric` is on; §15.12), for both places.
- **Vedic day**: §15.14 at `jd_ut` and P0 (date, sunrise, and W of that day).

```
"panchanga2-ext": {
  "date": "YYYY-MM-DD",
  "places": [ place(P0), place(P1) ],
  "vedic_day": { "date", "sunrise_jd" | null, "window": span }
}
place = {
  "lat",
  "sun": { "sunrise_jd", "sunset_jd", "next_sunrise_jd", "previous_sunrise_jd", "previous_sunset_jd" },  // or null
  "clock": span,                                                    // [c0, c1), §15.0.5
  "sunrise_clock_date": "previous" | "same" | "next" | null,        // sunriseClock.sunriseClockDate
  "clock_sunrise": { "at_jd", "kind" } | null,                      // sunriseClock.clockSunrise
  "window": span,                                                   // W
  "day", "night", "prev_night": bool,                               // DAY, NIGHT, PREV_NIGHT
  "vara": 0..6 | null,
  "dinamana", "ratrimana": days | null,
  "elements": { "tithi" | "nakshatra" | "yoga" | "karana" | "moon_rashi": [ { "index", "start_jd", "end_jd", "kshaya" } ] },
               // nakshatra entries add "pada_ends_jd": [4 × { "at_jd" }]; karana entries add "bhadra" and carry
               // kshaya = false; moon_rashi entries have no "kshaya"
  "udaya": { "tithi", "nakshatra", "yoga" } | null,
  "vriddhi": { "tithi", "nakshatra", "yoga" },                      // false when kshayaVriddhi is unavailable
  "following": { "tithi" | "nakshatra" | "yoga" | "karana": [ 2 × { "index", "start_jd", "end_jd" } ] },  // karana: + "bhadra"
  "rahu_kalam", "yamaganda", "gulika_kalam", "abhijit": span | null,
  "muhurtas": { "day": [ span ], "night": [ span ] } | null,
  "horas": [ { "lord", "start_jd", "end_jd" } ],
  "hora_following": { "lord", "start_jd" } | null,
  "choghadiya": { "day": [ { "lord", "quality", "start_jd", "end_jd" } ], "night": [ … ] } | null,
  "choghadiya_following": { "lord", "quality", "start_jd" } | null,
  "periods": { "durmuhurta": [ { "part", "muhurta", "start_jd", "end_jd" } ], "nishita": span | null,
               "brahma_muhurta": span | null, "varjyam": [ { "nakshatra", "ghati", "start_jd", "end_jd" } ],
               "amrita_kala": [ … ], "bhadra": [ span ] },
  "moon_events": { "rises": [ { "at_jd" } ], "sets": [ { "at_jd" } ], "moonrise_jd" | null, "moonset_jd" | null },
  "natal": { "moon_nakshatra", "moon_sign",
             "tara": [ { "nakshatra", "count", "tara", "favourable", "start_jd", "end_jd" } ],
             "chandra": [ { "sign", "house", "favourable", "ashtama", "start_jd", "end_jd" } ] },
  "unavailable": [ key ],                                           // §15.0.2, table order
  "missing": [ event ],                                             // §15.0.2 SUNRISE_POLAR data.missing
  "polar_undefined": bool
}
span = { "start_jd", "end_jd" }
```

Lords are the planet codes `Su Mo Ma Me Ju Ve Sa`; `quality` is `favourable | neutral | unfavourable`; `part` is
`day | night`. Every instant is a `*_jd` key, so `compare.py`'s generic rule applies (1e-5 d; no TOLERANCE hook); the
two lengths are compared at 1e-9 (they are differences of bit-identical sunrise searches); ints, bools, strings,
nulls and list lengths exactly. The E6B-X vectors are compared separately, with their stated tolerances.

Reconciliation (E6b step 3, 2026-12-07; 500 cases of `gen_cases.py 500 --seed 4242`, 112 of 1000 places partly or
wholly polar, plus the sweep `oracle/variants/panchangaPeriods.json`: 100 cases × 10 patches):
- Before: 1002 leaf differences, all on the oracle side, which had been written from the first text of §15: (a) no
  `missing` key (1000 places) and (b) the first text's own Moon loop (§15.11), one rise 1.28e-5 d off (case R0134,
  φ = −58.6°). The oracle also read §15.0.1's first text (two-window look-ahead and look-back, unbounded sunset); that
  changed no leaf. The sweep found two more oracle defects: (c) pada ends evaluated outside the calendar basis
  (§15.13), up to 0.12 d off under `calendarAyanamsa` RAMAN and USER (200 cases); (d) a geocentric natal Moon under
  `core.positions.topocentric` (§15.12, clarified above; 5 cases).
- After the oracle fixes: 0 mismatches in both runs, and every one of the 97 numeric key patterns is bit-identical
  (max |diff| 0), moon events included, because both sides now use astro-core §6.5's search.

Integration with E5's and E6a's final output (E6b step 3b, 2026-12-07):
- Unchanged values. With the final `vedicDayAt`, `sunriseOnCivilDate`, `moonEventsBetween` and E6a's element
  functions, the TypeScript dump of the 500 cases was byte-identical to the step-3 dump, and it still matched the oracle
  with 0 mismatches.
- New keys `clock`, `sunrise_clock_date` and `clock_sunrise` (§15.0.5), and P1 at 1000 m. The 500 cases give 0
  mismatches; every numeric key is bit-identical; apart from the new keys the default dump is unchanged.
- Clock frame. The 500 cases have clocks within 15 min of local mean time, so they show no clock-frame case. A
  dedicated run covers it: 312 cases at Vorkuta and Naryan-Mar (Moscow time), Norilsk (Krasnoyarsk time) and Nuuk
  (UTC−2), 2020, 2026 and 2031, in May and July. Its 624 places include 70 sunrises on the previous civil date, 12
  dates of kind (a) and 2 of kind (b). 0 mismatches.
- Sweep. `oracle/variants/panchangaPeriods.json` now has 12 patches: `discCentreRefracted` with `useElevation`, and
  `useElevation` under `hinduGeometric`, are added. 1200 cases, 0 mismatches.
  - P1's elevation moved every one of the 69 P1 sunrises under the `discCentreRefracted` dip patch, and none under
    `hinduGeometric`.
  - The batch is run in two halves. A single TypeScript dump of all sections for 1200 cases exceeds the JavaScript
    string limit (Request to INT).

---

## 17. Reference test vectors

Unless stated: New Delhi = 28.63576 N, 77.22445 E (GeoNames 1261481 coordinates in `cities15000.txt`), alt 0,
P = 1013.25 hPa, T = 15 °C, ayanamsa `LAHIRI`, times IST (UTC+5:30) to the second (COMPUTED, `vectors.py`).
COMPUTED seconds in §17.2–§17.6 are **rounded to the nearest second**, not truncated. Example: tithi end
2025-01-15 03:21:41.6 is listed as 03:21:42. Model times in §17.7 are rounded to the nearest minute. The
display rule in §9.1 (floor) is a UI rule. Tests must compare the raw instant with the ±1 s tolerance and must
not apply the display floor before comparing. The §17.9 hora/choghadiya lists are floored to hh:mm as stated.
Tolerances: COMPUTED instants ±1 s (regression); vs PAC ±1 min; vs DRIK: sunrise/sunset/periods ±1 min,
tithi/karana ±2 min (and DRIK expected 0–1.5 min earlier), nakshatra ±2 min, yoga ±3 min, sankranti: DRIK expected
+5 … +12 min later than SE (§1.4).

### 17.1 Pure index vectors (COMPUTED, `idxvec.py`; no ephemeris)

| λS | λM | E | tithi | karana k | nakshatra, pada | Y | yoga |
|---|---|---|---|---|---|---|---|
| 0 | 0 | 0 | 1 Shukla Pratipada | 0 Kimstughna | 1 Ashwini p1 | 0 | 1 Vishkambha |
| 0 | 11.999999 | 11.999999 | 1 Shukla Pratipada | 1 Bava | 1 Ashwini p4 | 11.999999 | 1 Vishkambha |
| 0 | 12 | 12 | 2 Shukla Dwitiya | 2 Balava | 1 Ashwini p4 | 12 | 1 Vishkambha |
| 0 | 6 | 6 | 1 Shukla Pratipada | 1 Bava | 1 Ashwini p2 | 6 | 1 Vishkambha |
| 100 | 280 | 180 | 16 Krishna Pratipada | 30 Balava | 22 Shravana p1 | 20 | 2 Priti |
| 350 | 349.9999 | 359.9999 | 30 Krishna Amavasya | 59 Naga | 27 Revati p1 | 339.9999 | 26 Indra |
| 359.5 | 0.5 | 1.0 | 1 Shukla Pratipada | 0 Kimstughna | 1 Ashwini p1 | 0.0 (wrap) | 1 Vishkambha |
| 200 | 374 | 174 | 15 Shukla Purnima | 29 Bava | 2 Bharani p1 | 214 | 17 Vyatipata |
| 10 | 352 | 342 | 29 Krishna Chaturdashi | 57 Shakuni (SS order: Shakuni) | 27 Revati p2 | 2 | 1 Vishkambha |
| 10 | 358 | 348 | 30 Krishna Amavasya | 58 Chatushpada (SS order: Naga) | 27 Revati p4 | 8 | 1 Vishkambha |
| 0 | 354 | 354 | 30 Krishna Amavasya | 59 Naga (SS order: Chatushpada) | 27 Revati p3 | 354 | 27 Vaidhriti |
| 0 | 336 | 336 | 29 Krishna Chaturdashi | 56 Vishti | 26 Uttara Bhadrapada p1 | 336 | 26 Indra |
| 0 | 40/3 (=13.333333333333334) | same | 2 Shukla Dwitiya | 2 Balava | 2 Bharani p1 | same | 2 Priti |
| 0 | 10/3 (=3.3333333333333335) | same | 1 Shukla Pratipada | 0 Kimstughna | 1 Ashwini p2 | same | 1 Vishkambha |
| 0 | 120 | 120 | 11 Shukla Ekadashi | 20 Vanija | 10 Magha p1 | 120 | 10 Ganda |
| 123.456 | 301.789 | 178.333 | 15 Shukla Purnima | 29 Bava | 23 Dhanishta p3 | 65.245 | 5 Shobhana |
| 0 | −1e-17 | 0 (norm folds IEEE 360) | 1 Shukla Pratipada | 0 Kimstughna | 1 Ashwini p1 | 0 | 1 Vishkambha |

### 17.2 Element transition instants (place-independent; COMPUTED) with DRIK-DP cross-check

Format `name → MM-DD hh:mm:ss` (IST; Trondheim rows in CEST). "Drik" column = PUBLISHED DRIK-DP value (minute).

| Date (place for DRIK) | Tithi ends (SE) | Drik | Nakshatra ends (SE) | Drik | Yoga ends (SE) | Drik | Karana ends (SE) | Drik |
|---|---|---|---|---|---|---|---|---|
| 2024-10-31 Delhi | 29 K.Chaturdashi → 10-31 15:53:23; 30 Amavasya → 11-01 18:17:09 | 15:52; — | Chitra → 11-01 00:44:41; Swati → 11-02 03:31:03 | 00:45 | Vishkambha → 10-31 09:50:29; Priti → 11-01 10:40:45 | 09:51 | 57 Shakuni → 15:53:23; 58 Chatushpada → 11-01 05:07:19; 59 Naga → 11-01 18:17:09 | 15:52; 05:06 |
| 2024-11-01 Delhi | 30 Amavasya → 11-01 18:17:09; 1 S.Pratipada → 11-02 20:22:23 | 18:16 | Swati → 11-02 03:31:03; Vishakha → 11-03 05:58:27 | 03:31 | Priti → 11-01 10:40:45; Ayushman → 11-02 11:17:58 | 10:41 | 59 Naga → 18:17:09; 0 Kimstughna → 11-02 07:22:19 | 18:16; "Full Night" |
| 2025-01-14 Delhi | 16 K.Pratipada → 01-15 03:21:42; 17 K.Dwitiya → 01-16 03:23:44 | 03:21; 03:23 | Punarvasu → 01-14 10:17:01; Pushya → 01-15 10:28:09 | 10:17; 10:28 | Vishkambha → 01-15 02:58:16; Priti → 01-16 01:46:29 | 02:59 | 30 Balava → 01-14 15:34:59; 31 Kaulava → 01-15 03:21:42; 32 Taitila → 01-15 15:17:45 | 15:34; 03:21 |
| 2025-02-27 Delhi | 29 K.Chaturdashi → 02-27 08:55:09; 30 Amavasya → 02-28 06:14:50; 1 S.Pratipada → 03-01 03:16:47 | 08:54; 06:14 | Dhanishta → 02-27 15:43:45; Shatabhisha → 02-28 13:40:30 (padas end 02-27 21:14:48, 02-28 02:44:30, 08:13:02, 13:40:30) | 15:43; padas 21:14, 02:44 | Shiva → 02-27 23:40:54; Siddha → 02-28 20:07:40 | 23:41 | 57 Shakuni → 08:55:09; 58 Chatushpada → 19:37:46; 59 Naga → 02-28 06:14:50; 0 Kimstughna → 02-28 16:47:28 | 08:54; 19:37; 06:14 |
| 2025-04-29 Delhi | 2 S.Dwitiya → 04-29 17:31:35; 3 S.Tritiya → 04-30 14:12:30 | 17:31 | Krittika → 04-29 18:47:07; Rohini → 04-30 16:18:04 | 18:47 | Saubhagya → 04-29 15:53:34; Shobhana → 04-30 12:01:28 | 15:54 | 2 Balava → 07:19:33; 3 Kaulava → 17:31:35; 4 Taitila → 04-30 03:48:49; 5 Gara → 04-30 14:12:30 | 07:19; 17:31; 03:48 |
| 2025-10-20 Delhi | 29 K.Chaturdashi → 10-20 15:45:27; 30 Amavasya → 10-21 17:55:11 | 15:44 | Hasta → 10-20 20:16:57; Chitra → 10-21 22:58:56 | 20:17 | Vaidhriti → 10-21 02:34:56; Vishkambha → 10-22 03:16:16 | 02:35 | 57 Shakuni → 15:45:27; 58 Chatushpada → 10-21 04:48:31; 59 Naga → 10-21 17:55:11 | 15:44; 04:47 |
| 2025-10-21 Delhi (Diwali Lakshmi-puja Amavasya per DRIK) | 30 Amavasya → 10-21 17:55:11; 1 S.Pratipada → 10-22 20:17:14 | 17:54 | Chitra → 10-21 22:58:56; Swati → 10-23 01:51:49 | 22:59 | Vishkambha → 10-22 03:16:16; Priti → 10-23 04:05:36 | 03:17 | 59 Naga → 17:55:11; 0 Kimstughna → 10-22 07:04:55 | 17:54; "Full Night" |
| 2025-12-19 Delhi | 30 Amavasya → 12-20 07:13:21 | "Full Night" | Jyeshtha → 12-19 22:51:25; Mula → 12-21 01:21:49 | 22:51 | Shula → 12-19 15:46:49; Ganda → 12-20 16:17:19 | 15:47 | 58 Chatushpada → 18:08:19; 59 Naga → 12-20 07:13:21 | 18:07; "Full Night" |
| 2026-04-20 Delhi | 3 S.Tritiya → 04-20 07:28:01; 4 S.Chaturthi → 04-21 04:15:21; 5 S.Panchami → 04-22 01:20:21 | 07:27 | Rohini → 04-21 02:08:33; Mrigashira → 04-21 23:58:41 | 02:08 | Saubhagya → 04-20 16:11:17; Shobhana → 04-21 12:31:17 | 16:11 | 5 Gara → 07:28:01; 6 Vanija → 17:49:59; 7 Vishti → 04-21 04:15:21; 8 Bava → 04-21 14:45:10 | 07:27; 17:49; 04:14 |
| 2026-05-10 Delhi | 23 K.Ashtami → 05-10 15:07:03; 24 K.Navami → 05-11 15:25:04 | 15:06 | Dhanishta → 05-11 00:50:16; Shatabhisha → 05-12 01:28:52 | 00:50 | Brahma → 05-11 02:09:02; Indra → 05-12 01:04:29 | 02:09 | 45 Kaulava → 15:07:03; 46 Taitila → 05-11 03:22:09; 47 Gara → 05-11 15:25:04 | 15:06; 03:21 |
| 2026-06-05 Delhi | 20 K.Panchami → 06-06 01:20:43; 21 K.Shashthi → 06-07 02:41:41 | 01:20 | Shravana → 06-06 06:03:34 | "Full Night" | Brahma → 06-05 09:42:40; Indra → 06-06 10:04:39 | 09:43 | 38 Kaulava → 12:28:51; 39 Taitila → 06-06 01:20:43; 40 Gara → 06-06 14:05:22 | 12:28; 01:20 |
| 2026-06-15 Delhi | 30 Amavasya → 06-15 08:24:10; 1 S.Pratipada → 06-16 04:31:22; 2 S.Dwitiya → 06-17 00:52:54 | 08:23; 04:30 | Mrigashira → 06-15 19:08:38; Ardra → 06-16 16:12:32 | 19:08 | Shula → 06-15 08:55:46; Ganda → 06-16 04:39:12; Vriddhi → 06-17 00:34:51 | 08:56; 04:39 | 59 Naga → 08:24:10; 0 Kimstughna → 18:26:40; 1 Bava → 06-16 04:31:22; 2 Balava → 06-16 14:39:40 | 08:23; 18:26; 04:30 |
| 2026-06-20 Delhi | 6 S.Shashthi → 06-20 15:47:10; 7 S.Saptami → 06-21 15:21:10 | 15:46 | Magha → 06-20 09:26:00; P.Phalguni → 06-21 09:31:36 | — | Vajra → 06-20 12:48:30; Siddhi → 06-21 11:21:34 | — | 11 Taitila → 15:47:10; 12 Gara → 06-21 03:28:18; 13 Vanija → 06-21 15:21:10 | — |
| 2026-07-05 Delhi | 20 K.Panchami → 07-05 13:31:18; 21 K.Shashthi → 07-06 13:47:44 | 13:30 | Shatabhisha → 07-05 15:12:57; P.Bhadrapada → 07-06 16:07:54 | — | Ayushman → 07-05 16:40:17; Saubhagya → 07-06 15:51:13 | — | 39 Taitila → 13:31:18; 40 Gara → 07-06 01:44:07; 41 Vanija → 07-06 13:47:44 | — |
| 2025-01-14 Chennai | (same instants as Delhi) 16 → 01-15 03:21:42 | 03:21 | Punarvasu → 10:17:01 | 10:17 | Vishkambha → 01-15 02:58:16 | 02:58 | Balava → 15:34:59; Kaulava → 03:21:42 | 15:34; 03:21 |
| 2025-06-21 Trondheim (CEST) | 25 K.Dashami → 06-21 03:49:17; 26 K.Ekadashi → 06-22 00:58:08; 27 K.Dwadashi → 06-22 21:52:34 | 03:48; 00:57 | Ashwini → 06-21 16:20:27; Bharani → 06-22 14:08:38 | 16:20 | Atiganda → 06-21 16:59:06; Sukarma → 06-22 13:27:22 | — | 49 Vishti → 03:49:17; 50 Bava → 14:25:56; 51 Balava → 06-22 00:58:08; 52 Kaulava → 06-22 11:26:42 | — |

Start-time vectors (COMPUTED; reference instant 2025-01-14 12:00 IST): tithi 16 K.Pratipada
[01-14 03:56:55, 01-15 03:21:42); nakshatra 8 Pushya [01-14 10:17:01, 01-15 10:28:09); yoga 1 Vishkambha
[01-14 04:38:56, 01-15 02:58:16); karana 30 Balava [01-14 03:56:55, 01-14 15:34:59).
Moon rashi: 2024-10-31 Kanya → 11:15:38 (DRIK "Kanya upto 11:15 AM"). Sun rashi: 2026-06-15 Vrishabha →
12:53:01 (DRIK "Vrishabha upto 12:59 PM", +6 min per §1.4).
JPL check (COMPUTED `t17.py`): 2024-11-01 18:17:09, 2025-01-15 03:21:42, 2025-10-21 17:55:11, 2026-04-21 04:15:21
reproduced by DE440s/skyfield to ≤ 0.01 s.

### 17.3 New/full moon vs PAC-PH (PUBLISHED IST, minute) and SE (COMPUTED)

| Phase | PAC | SE | SE−PAC (min) |
|---|---|---|---|
| Full | 2025-12-05 04:44 | 04:44:05 | +0.08 |
| New | 2025-12-20 07:13 | 07:13:21 | +0.35 |
| Full | 2026-01-03 15:33 | 15:32:55 | −0.09 |
| New | 2026-01-19 01:22 | 01:21:59 | −0.01 |
| Full | 2026-02-02 03:39 | 03:39:15 | +0.25 |
| New | 2026-02-17 17:31 | 17:31:09 | +0.16 |
| Full | 2026-03-03 17:08 | 17:07:54 | −0.10 |
| New | 2026-03-19 06:53 | 06:53:29 | +0.48 |
| Full | 2026-04-02 07:42 | 07:41:58 | −0.03 |
| New | 2026-04-17 17:22 | 17:21:49 | −0.19 |
| Full | 2026-05-01 22:53 | 22:53:11 | +0.18 |
| New | 2026-05-17 01:31 | 01:31:03 | +0.05 |
| Full | 2026-05-31 14:15 | 14:15:13 | +0.21 |
| New | 2026-06-15 08:24 | 08:24:10 | +0.17 |
| Full | 2026-06-30 05:27 | 05:26:42 | −0.31 |
| New | 2026-07-14 15:14 | 15:13:37 | −0.38 |
| Full | 2026-07-29 20:06 | 20:05:44 | −0.27 |
| New | 2026-08-12 23:07 | 23:06:45 | −0.24 |
| Full | 2026-08-28 09:48 | 09:48:32 | +0.54 |
| New | 2026-09-11 08:57 | 08:57:00 | 0.00 |
| Full | 2026-09-26 22:19 | 22:19:03 | +0.05 |
| New | 2026-10-10 21:20 | 21:20:05 | +0.09 |
| Full | 2026-10-26 09:42 | 09:41:49 | −0.18 |
| New | 2026-11-09 12:32 | 12:32:07 | +0.12 |
| Full | 2026-11-24 20:23 | 20:23:34 | +0.57 |
| New | 2026-12-09 06:22 | 06:21:51 | −0.14 |
| Full | 2026-12-24 06:58 | 06:58:14 | +0.24 |
| New | 2027-01-08 01:54 | 01:54:24 | +0.39 |
| First quarter (E = 90°) | 2026-01-26 10:17 | 10:17:24 | +0.40 |
| Last quarter (E = 270°) | 2026-01-10 21:18 | 21:18:24 | +0.40 |
| First quarter | 2026-07-21 16:36 | 16:35:36 | −0.39 |
| Last quarter | 2026-07-08 00:59 | 00:59:00 | 0.00 |

### 17.4 Sunrise-dependent day vectors (COMPUTED), both sunrise conventions

`U` = `upperLimbRefracted` (comparable with DRIK/PAC), `H` = `hinduGeometric` (app default). Udaya values are
identical under U and H for every row except where noted.

| Place, date, vara | U sunrise / sunset / next sunrise | H sunrise / sunset / next sunrise | DRIK sunrise / sunset | Udaya tithi; status | Amanta / Purnimanta |
|---|---|---|---|---|---|
| Delhi 2024-10-31 Thu | 06:32:34 / 17:36:28 / 06:33:17 | 06:36:29 / 17:32:33 / 06:37:13 | 06:32 / 17:36 | 29 K.Chaturdashi; normal | Ashwina / Kartika |
| Delhi 2024-11-01 Fri | 06:33:17 / 17:35:42 / 06:34:00 | 06:37:13 / 17:31:47 / 06:37:56 | 06:33 / 17:36 | 30 Amavasya; normal | Ashwina / Kartika |
| Delhi 2025-01-14 Tue | 07:15:04 / 17:45:27 / 07:14:58 | 07:19:12 / 17:41:19 / 07:19:06 | 07:15 / 17:46 | 16 K.Pratipada; normal | Pausha / Magha |
| Delhi 2025-01-15 Wed | 07:14:58 / 17:46:16 / — | — | 07:15 / 17:46 | 17 K.Dwitiya | Pausha / Magha |
| Delhi 2025-02-27 Thu | 06:48:17 / 18:19:38 / 06:47:16 | 06:52:06 / 18:15:49 / 06:51:05 | 06:48 / 18:20 | 29 K.Chaturdashi; **30 Amavasya kshaya** (both) | Magha / Phalguna |
| Delhi 2025-04-29 Tue | 05:42:08 / 18:55:08 / 05:41:16 | 05:46:03 / 18:51:13 / 05:45:11 | 05:42 / 18:55 | 2 S.Dwitiya; normal | Vaishakha / Vaishakha |
| Delhi 2025-10-20 Mon | 06:25:01 / 17:46:23 / 06:25:40 | 06:28:52 / 17:42:33 / 06:29:30 | 06:25 / 17:46 | 29 K.Chaturdashi | Ashwina / Kartika |
| Delhi 2025-10-21 Tue | 06:25:40 / 17:45:25 / 06:26:18 | 06:29:30 / 17:41:34 / 06:30:09 | 06:26 / 17:45 | 30 Amavasya | Ashwina / Kartika |
| Delhi 2025-12-19 Fri | 07:08:33 / 17:27:47 / 07:09:06 | 07:12:47 / 17:23:34 / 07:13:19 | 07:09 / 17:28 | 30 Amavasya; **vriddhi** (Amavasya also at 12-20 sunrise). Under H the margin is **1.7 s** (Amavasya ends JD_UT 2461029.5717711, H sunrise 2461029.5717513) → near-boundary flag | Margashirsha / Pausha |
| Delhi 2026-04-20 Mon | 05:50:50 / 18:49:40 / 05:49:50 | 05:54:41 / 18:45:49 / 05:53:42 | 05:51 / 18:50 | 3 S.Tritiya; **4 S.Chaturthi kshaya** | Vaishakha / Vaishakha |
| Delhi 2026-05-10 Sun | 05:33:41 / 19:01:40 / 05:33:01 | 05:37:41 / 18:57:40 / 05:37:01 | 05:34 / 19:02 | 23 K.Ashtami | Vaishakha / **Jyeshtha** (DRIK same) |
| Delhi 2026-06-05 Fri | 05:23:00 / 19:16:18 / 05:22:54 | 05:27:10 / 19:12:08 / 05:27:04 | 05:23 / 19:16 | 20 K.Panchami; nakshatra Shravana **vriddhi** | **Adhika Jyeshtha / Adhika Jyeshtha** (DRIK "Jyeshtha (Adhik)" both) |
| Delhi 2026-06-15 Mon | 05:22:54 / 19:20:17 / 05:23:01 | 05:27:06 / 19:16:05 / 05:27:12 | 05:23 / 19:20 | 30 Amavasya; **1 S.Pratipada kshaya**; yoga 9 Ganda kshaya | Adhika Jyeshtha / Adhika Jyeshtha |
| Delhi 2026-06-20 Sat | 05:23:38 / 19:21:41 / 05:23:50 | 05:27:50 / 19:17:29 / 05:28:02 | 05:24 / 19:22 | 6 S.Shashthi | Jyeshtha / Jyeshtha |
| Delhi 2026-07-05 Sun | 05:28:23 / 19:22:51 / 05:28:49 | 05:32:33 / 19:18:40 / 05:32:59 | 05:28 / 19:23 | 20 K.Panchami | Jyeshtha / **Ashadha** |
| Chennai 13.08778N 80.27833E 2025-01-14 Tue | 06:34:59 / 18:00:59 / 06:35:09 | 06:38:39 / 17:57:20 / 06:38:48 | 06:35 / 18:01 | 16 K.Pratipada | Pausha / Magha |
| Trondheim 63.43049N 10.39506E, CEST, 2025-06-21 Sat | 03:02:37 / 23:37:53 / 03:02:54 | 03:19:47 / 23:20:43 / 03:20:03 | 03:02 / 23:38 | 25 K.Dashami (ends 03:49:17, 46 min after U, 29 min after H sunrise) | Jyeshtha / Ashadha |
| Tromsø 69.6489N 18.95508E 2025-06-21 | NONE (`rise_trans` flag −2) | NONE | DRIK: "High Latitudes are not entertained" | UNDEFINED | (masa still defined at an instant) |

Trondheim's U column re-pinned 2026-12-15 (Port-C ruling C111): with SE's slow search at every latitude (ruling C51,
astro-core §6.2) both twins give 03:02:36.870 / 23:37:52.844 / 03:02:53.962 CEST, written here to the nearest second;
the row as first pinned, 03:02:38 / 23:37:53 / 03:02:55, predates C51 and missed the slow search's sunrise by 1.13 s.
The H column is unchanged (03:19:46.780 / 23:20:43.394 / 03:20:03.424 under both twins). The tests' ±1 s stands.

### 17.5 Sankranti instants (COMPUTED, `solcross_ut` = bisection within 0.001 s) with DRIK-SK

| Year | λS | SE IST | SE UT | DRIK IST | DRIK−SE (min) |
|---|---|---|---|---|---|
| 2024 | 270 Makara | 2024-01-15 02:43:44 | 2024-01-14 21:13:44 | 01-15 02:54 | +10.3 |
| 2024 | 300 Kumbha | 2024-02-13 15:43:52 | 2024-02-13 10:13:52 | 02-13 15:54 | +10.1 |
| 2024 | 330 Meena | 2024-03-14 12:36:19 | 2024-03-14 07:06:19 | 03-14 12:46 | +9.7 |
| 2024 | 0 Mesha | 2024-04-13 21:04:24 | 2024-04-13 15:34:24 | 04-13 21:15 | +10.6 |
| 2024 | 30 Vrishabha | 2024-05-14 17:53:43 | 2024-05-14 12:23:43 | 05-14 18:04 | +10.3 |
| 2024 | 60 Mithuna | 2024-06-15 00:27:22 | 2024-06-14 18:57:22 | 06-15 00:38 | +10.6 |
| 2024 | 90 Karka | 2024-07-16 11:18:59 | 2024-07-16 05:48:59 | 07-16 11:29 | +10.0 |
| 2024 | 120 Simha | 2024-08-16 19:44:24 | 2024-08-16 14:14:24 | 08-16 19:54 | +9.6 |
| 2024 | 150 Kanya | 2024-09-16 19:42:58 | 2024-09-16 14:12:58 | 09-16 19:53 | +10.0 |
| 2024 | 180 Tula | 2024-10-17 07:42:38 | 2024-10-17 02:12:38 | 10-17 07:52 | +9.4 |
| 2024 | 210 Vrishchika | 2024-11-16 07:32:02 | 2024-11-16 02:02:02 | 11-16 07:41 | +9.0 |
| 2024 | 240 Dhanu | 2024-12-15 22:11:11 | 2024-12-15 16:41:11 | 12-15 22:19 | +7.8 |
| 2025 | 270 Makara | 2025-01-14 08:55:42 | 2025-01-14 03:25:42 | 01-14 09:03 | +7.3 |
| 2025 | 300 Kumbha | 2025-02-12 21:56:12 | 2025-02-12 16:26:12 | 02-12 22:04 | +7.8 |
| 2025 | 330 Meena | 2025-03-14 18:50:41 | 2025-03-14 13:20:41 | 03-14 18:59 | +8.3 |
| 2025 | 0 Mesha | 2025-04-14 03:21:26 | 2025-04-13 21:51:26 | 04-14 03:30 | +8.6 |
| 2025 | 30 Vrishabha | 2025-05-15 00:12:02 | 2025-05-14 18:42:02 | 05-15 00:21 | +9.0 |
| 2025 | 60 Mithuna | 2025-06-15 06:44:27 | 2025-06-15 01:14:27 | 06-15 06:53 | +8.6 |
| 2025 | 90 Karka | 2025-07-16 17:32:23 | 2025-07-16 12:02:23 | 07-16 17:40 | +7.6 |
| 2025 | 120 Simha | 2025-08-17 01:52:55 | 2025-08-16 20:22:55 | 08-17 02:00 | +7.1 |
| 2025 | 150 Kanya | 2025-09-17 01:47:38 | 2025-09-16 20:17:38 | 09-17 01:55 | +7.4 |
| 2025 | 180 Tula | 2025-10-17 13:46:17 | 2025-10-17 08:16:17 | 10-17 13:54 | +7.7 |
| 2025 | 210 Vrishchika | 2025-11-16 13:37:37 | 2025-11-16 08:07:37 | 11-16 13:45 | +7.4 |
| 2025 | 240 Dhanu | 2025-12-16 04:20:06 | 2025-12-15 22:50:06 | 12-16 04:27 | +6.9 |
| 2026 | 270 Makara | 2026-01-14 15:07:20 | 2026-01-14 09:37:20 | — | |
| 2026 | 300 Kumbha | 2026-02-13 04:08:59 | 2026-02-12 22:38:59 | — | |
| 2026 | 330 Meena | 2026-03-15 01:03:04 | 2026-03-14 19:33:04 | — | |
| 2026 | 0 Mesha | 2026-04-14 09:32:39 | 2026-04-14 04:02:39 | — | |
| 2026 | 30 Vrishabha | 2026-05-15 06:22:02 | 2026-05-15 00:52:02 | — | |
| 2026 | 60 Mithuna | 2026-06-15 12:53:01 | 2026-06-15 07:23:01 | (DRIK-DP Sun "Vrishabha upto 12:59 PM") | +6 |
| 2026 | 90 Karka | 2026-07-16 23:39:23 | 2026-07-16 18:09:23 | — | |
| 2026 | 120 Simha | 2026-08-17 07:58:46 | 2026-08-17 02:28:46 | — | |
| 2026 | 150 Kanya | 2026-09-17 07:52:58 | 2026-09-17 02:22:58 | — | |
| 2026 | 180 Tula | 2026-10-17 19:51:42 | 2026-10-17 14:21:42 | — | |
| 2026 | 210 Vrishchika | 2026-11-16 19:43:13 | 2026-11-16 14:13:13 | — | |
| 2026 | 240 Dhanu | 2026-12-16 10:25:03 | 2026-12-16 04:55:03 | — | |

Makara Sankranti 2025: SE/PAC-consistent instant 2025-01-14 08:55:42 IST; Drik (and media quoting Drik) 09:03.
Both fall on 14 January after sunrise; the 7.3-min difference is the §1.4 ayanamsa discrepancy, not an engine
error. The 2026 values are the regression oracle because PAC-NL Sun agrees with SE to 0.01" in 2026 (§1.1).

### 17.6 Masa, adhika and kshaya masa (COMPUTED, `t11.py`, `t15.py`; DRIK-DP where marked)

| Case | New moon starting (IST) | Next new moon | Sankrantis inside (IST) | Result | Check |
|---|---|---|---|---|---|
| 2023 | 2023-07-18 00:01:50 | 2023-08-16 15:08:11 | none (Karka 07-17 05:07 before; Simha 08-17 13:32 after) | Adhika Shravana | widely published Adhik Shravan 2023 (DRIK not fetched) |
| 2026 | 2026-05-17 01:31:03 | 2026-06-15 08:24:10 | none (Vrishabha 05-15 06:22 before; Mithuna 06-15 12:53, 4 h 29 m after NM) | Adhika Jyeshtha | DRIK-DP 2026-06-05, 06-15 "Jyeshtha (Adhik)" ✓ |
| 2029 | 2029-03-15 09:49:16 | 2029-04-14 03:10:11 | none (Meena 03-14 19:23 before; Mesha 04-14 03:54, **44 min** after NM) | Adhika Chaitra | DRIK-DP 2029-03-20 "Chaitra (Adhik)" ✓; 2029-04-20 "Chaitra" ✓ |
| 1963 | 1963-11-16 12:20:16 | 1963-12-16 07:36:15 | Vrishchika 11-16 16:09 (3.8 h after NM1); Dhanu 12-16 06:46 (**50 min** before NM2) | month = Kartika, Margashirsha **kshaya** | 1963 is a commonly cited kshaya year (UNVERIFIED which name) |
| 1983 | 1983-01-14 10:37:47 | 1983-02-13 06:01:49 | Makara 01-14 14:20; Kumbha 02-13 03:20 | month = Pausha, Magha **kshaya** | commonly cited kshaya year (UNVERIFIED which name) |
| 1926 (edge) | 1926-03-14 08:50:00 (λS = 329.97695°) | 1926-04-12 18:26:14 (λS = 359.03934°) | Meena 1926-03-14 09:23:17 (**33 min** after NM1: closest sankranti–new-moon pair 1900–2100) | month = Phalguna (normal, 1 sankranti); next = Chaitra (normal) | COMPUTED by reviewer (`research/pr/v5.py`, `v6.py`); times expressed in UTC+5:30 for comparison only |

Purnimanta checks (DRIK-DP ✓): 2026-05-10 Krishna → Jyeshtha; 2026-06-05 → Adhika Jyeshtha; 2026-06-20 Shukla →
Jyeshtha; 2026-07-05 Krishna → Ashadha; 2029-03-10 Krishna Phalguna → Chaitra; 2025-01-14 Krishna Pausha → Magha;
2024-10-31 Krishna Ashwina → Kartika; 2025-12-19 Krishna Margashirsha → Pausha.

All adhika months 2000–2100 (COMPUTED, `t15.py`, amanta start date IST): 2001-09-17 Ashwina, 2004-07-17
Shravana, 2007-05-17 Jyeshtha, 2010-04-14 Vaishakha, 2012-08-17 Bhadrapada, 2015-06-16 Ashadha, 2018-05-15
Jyeshtha, 2020-09-17 Ashwina, 2023-07-18 Shravana, 2026-05-17 Jyeshtha, 2029-03-15 Chaitra, 2031-08-18
Bhadrapada, 2034-06-16 Ashadha, 2037-05-15 Jyeshtha, 2039-09-18 Ashwina, 2042-07-17 Shravana, 2045-05-16
Jyeshtha, 2048-03-14 Chaitra, 2050-08-17 Bhadrapada, 2053-06-16 Ashadha, 2056-04-15 Vaishakha, 2058-09-18
Ashwina, 2061-07-17 Shravana, 2064-05-16 Jyeshtha, 2067-03-15 Chaitra, 2069-07-18 Shravana, 2072-06-16 Ashadha,
2075-04-15 Vaishakha, 2077-09-17 Ashwina, 2080-07-17 Shravana, 2083-05-16 Jyeshtha, 2086-03-15 Chaitra,
2088-07-18 Shravana, 2091-06-17 Ashadha, 2094-04-15 Vaishakha, 2096-08-18 Bhadrapada, 2099-07-18 Shravana.
Kshaya-masa years 1900–2100: only 1963 and 1983 (above). Total adhika months 1900–2100: 76.

### 17.7 Years and samvatsara (COMPUTED `t19.py`; DRIK-DP ✓ where marked)

| G | Mesha Sankranti (IST) | Shaka | South name | VS | North name (Jovian at Mesha) | `(VS+9) mod 60` | Jovian year span (model, IST) | DRIK |
|---|---|---|---|---|---|---|---|---|
| 2018 | 2018-04-14 08:12:55 | 1940 | Vilambi | 2075 | Virodhikrit | Virodhikrit | 2017-05-29 10:36 → 2018-05-25 11:26 | |
| 2019 | 2019-04-14 14:09:04 | 1941 | Vikari | 2076 | Paridhavi | Paridhavi | → 2019-05-21 12:16 | |
| 2020 | 2020-04-13 20:23:02 | 1942 | Sharvari | 2077 | Pramadicha | Pramadicha | → 2020-05-16 13:06 | |
| 2021 | 2021-04-14 02:32:49 | 1943 | Plava | 2078 | Ananda | Ananda | → 2021-05-12 13:55 | |
| 2022 | 2022-04-14 08:41:25 | 1944 | Shubhakrit | 2079 | Rakshasa | Rakshasa | → 2022-05-08 14:45 | |
| 2023 | 2023-04-14 14:58:58 | 1945 | Shobhakrit | 2080 | Nala | Nala | → 2023-05-04 15:35 | Gujarati 2080 Rakshasa ✓ |
| 2024 | 2024-04-13 21:04:24 | 1946 | Krodhi | 2081 | Pingala | Pingala | 2023-05-04 15:35 → 2024-04-29 16:25 | ✓ (Pingala "upto 02:14 PM, Apr 29, 2024") |
| 2025 | 2025-04-14 03:21:26 | 1947 | Vishvavasu | 2082 | Kalayukta | Kalayukta | → 2025-04-25 17:15 | ✓ ("upto 03:07 PM, Apr 25, 2025") |
| 2026 | 2026-04-14 09:32:39 | 1948 | Parabhava | 2083 | Siddharthi | Siddharthi | → 2026-04-21 18:05 | ✓ ("upto 03:53 PM, Apr 21, 2026") |
| 2027 | 2027-04-14 15:28:23 | 1949 | Plavanga | 2084 | Raudra | Raudra | → 2027-04-17 18:55 | ✓ ("upto 04:25 PM, Apr 17, 2027") |
| 2028 | 2028-04-13 21:44:15 | 1950 | Kilaka | 2085 | **Dundubhi** (Durmati expunged) | Durmati ✗ | Durmati 2027-04-17 18:55 → 2028-04-12 19:45; Dundubhi → 2029-04-08 20:35 | ✓ VS 2085 Dundubhi; Durmati "upto 05:04 PM, Apr 12, 2028"; Dundubhi "upto 05:17 PM, Apr 08, 2029" |
| 2029 | 2029-04-14 03:54:11 | 1951 | Saumya | 2086 | Rudhirodgari | Dundubhi ✗ | → 2030-04-04 21:25 | ✓ ("upto 06:04 PM, Apr 04, 2030") |
| 2030 | 2030-04-14 09:57:35 | 1952 | Sadharana | 2087 | Raktakshi | Rudhirodgari | → 2031-03-31 22:14 | |
| 2031 | 2031-04-14 16:09:54 | 1953 | Virodhikrit | 2088 | Krodhana | Raktakshi | → 2032-03-26 23:04 | |
| 2032 | 2032-04-13 22:10:28 | 1954 | Paridhavi | 2089 | Akshaya | Krodhana | → 2033-03-22 23:54 | |
| 2033 | 2033-04-14 04:24:56 | 1955 | Pramadicha | 2090 | Prabhava | Akshaya | → 2034-03-19 00:44 | |
| 2034 | 2034-04-14 10:39:59 | 1956 | Ananda | 2091 | Vibhava | Prabhava | → 2035-03-15 01:34 | |
| 2035 | 2035-04-14 16:39:23 | 1957 | Rakshasa | 2092 | Shukla | Vibhava | → 2036-03-10 02:24 | |
| 2036 | 2036-04-13 22:59:08 | 1958 | Nala | 2093 | Pramoda | Shukla | → 2037-03-06 03:14 | |
| 2037 | 2037-04-14 05:11:18 | 1959 | Pingala | 2094 | Prajapati | Pramoda | → 2038-03-02 04:04 | |
| 2038 | 2038-04-14 11:14:05 | 1960 | Kalayukta | 2095 | Angirasa | Prajapati | → 2039-02-26 04:54 | |
| 2039 | 2039-04-14 17:27:36 | 1961 | Siddharthi | 2096 | Shrimukha | Angirasa | → 2040-02-22 05:44 | |
| 2040 | 2040-04-13 23:30:52 | 1962 | Raudra | 2097 | Bhava | Shrimukha | → 2041-02-17 06:33 | |

The North names after 2030 are model predictions (UNVERIFIED against any publication).
Kali year 5126 on 2025-04-29 (DRIK ✓).

### 17.8 Rahu kalam / Yamaganda / Gulika kalam / Abhijit (COMPUTED) vs DRIK-DP

U = upperLimbRefracted (compare with DRIK), H = hinduGeometric (app default).

| Place, date, vara | Rahu U | Yama U | Gulika U | Abhijit U | DRIK Rahu / Yama / Gulika / Abhijit | Rahu H | Yama H | Gulika H | Abhijit H |
|---|---|---|---|---|---|---|---|---|---|
| Delhi 2024-10-31 Thu | 13:27:30–14:50:30 | 06:32:34–07:55:33 | 09:18:33–10:41:32 | 11:42:23–12:26:39 | 13:27–14:50 / 06:32–07:55 / 09:18–10:41 / 11:42–12:27 | 13:26:32–14:48:32 | 06:36:29–07:58:30 | 09:20:30–10:42:31 | 11:42:39–12:26:23 |
| Delhi 2024-11-01 Fri | 10:41:41–12:04:30 | 14:50:06–16:12:54 | 07:56:05–09:18:53 | 11:42:25–12:26:34 | 10:42–12:04 / 14:50–16:13 / 07:56–09:19 / 11:42–12:27 | 10:42:40–12:04:30 | 14:48:08–16:09:57 | 07:59:02–09:20:51 | 11:42:40–12:26:19 |
| Delhi 2025-01-14 Tue | 15:07:51–16:26:39 | 09:52:40–11:11:28 | 12:30:15–13:49:03 | 12:09:15–12:51:16 | 15:08–16:27 / 09:53–11:12 / 12:30–13:49 / 12:09–12:51 | 15:05:47–16:23:33 | 09:54:44–11:12:30 | 12:30:15–13:48:01 | 12:09:31–12:51:00 |
| Delhi 2025-01-15 Wed | 12:30:37–13:49:32 | 08:33:53–09:52:47 | 11:11:42–12:30:37 | computed 12:09:34–12:51:40; DEFAULT output none | 12:31–13:50 / 08:34–09:53 / 11:12–12:31 / "None" | — | — | — | — |
| Delhi 2025-02-27 Thu | 14:00:23–15:26:48 | 06:48:17–08:14:42 | 09:41:08–11:07:33 | 12:10:55–12:57:01 | — | 13:59:26–15:24:54 | 06:52:06–08:17:34 | 09:43:02–11:08:30 | 12:11:10–12:56:45 |
| Delhi 2025-04-29 Tue | 15:36:53–17:16:01 | 09:00:23–10:39:31 | 12:18:38–13:57:46 | 11:52:12–12:45:04 | 15:37–17:16 / 09:00–10:39 / 12:19–13:58 / 11:52–12:45 | 15:34:55–17:13:04 | 09:02:20–10:40:29 | 12:18:38–13:56:47 | 11:52:28–12:44:48 |
| Delhi 2025-10-20 Mon | 07:50:11–09:15:22 | 10:40:32–12:05:42 | 13:30:52–14:56:02 | 11:42:59–12:28:25 | 07:50–09:15 / 10:40–12:06 / 13:31–14:56 / 11:43–12:28 | 07:53:04–09:17:17 | 10:41:30–12:05:42 | 13:29:55–14:54:07 | 11:43:15–12:28:09 |
| Delhi 2025-10-21 Tue | 14:55:29–16:20:27 | 09:15:36–10:40:34 | 12:05:32–13:30:30 | 11:42:53–12:28:12 | 14:55–16:20 / 09:16–10:40 / 12:05–13:30 / 11:43–12:28 | 14:53:33–16:17:34 | 09:17:31–10:41:32 | 12:05:32–13:29:33 | 11:43:08–12:27:56 |
| Delhi 2025-12-19 Fri | 11:00:46–12:18:10 | 14:52:59–16:10:23 | 08:25:58–09:43:22 | 11:57:32–12:38:49 | 11:01–12:18 / — / — / 11:58–12:39 | 11:01:50–12:18:10 | 14:50:52–16:07:13 | 08:29:08–09:45:29 | 11:57:49–12:38:32 |
| Delhi 2026-04-20 Mon | 07:28:11–09:05:33 | 10:42:54–12:20:15 | 13:57:36–15:34:58 | 11:54:17–12:46:13 | — | 07:31:05–09:07:28 | 10:43:51–12:20:15 | 13:56:38–15:33:02 | 11:54:33–12:45:57 |
| Delhi 2026-05-10 Sun | 17:20:40–19:01:40 | 12:17:40–13:58:40 | 15:39:40–17:20:40 | 11:50:44–12:44:36 | — | 17:17:40–18:57:40 | 12:17:40–13:57:40 | 15:37:40–17:17:40 | 11:51:00–12:44:20 |
| Delhi 2026-06-05 Fri | 10:35:29–12:19:39 | 15:47:58–17:32:08 | 07:07:10–08:51:20 | 11:51:52–12:47:26 | 10:36–12:20 / — / — / 11:52–12:48 | 10:36:32–12:19:39 | 15:45:53–17:29:00 | 07:10:17–08:53:25 | 11:52:09–12:47:09 |
| Delhi 2026-06-15 Mon | 07:07:35–08:52:15 | 10:36:55–12:21:36 | 14:06:16–15:50:56 | 11:53:41–12:49:30 | — | 07:10:43–08:54:21 | 10:37:58–12:21:36 | 14:05:13–15:48:50 | 11:53:58–12:49:14 |
| Delhi 2026-06-20 Sat | 08:53:09–10:37:54 | 14:07:25–15:52:10 | 05:23:38–07:08:23 | 11:54:43–12:50:36 | — / — / — / 11:55–12:51 | 08:55:15–10:38:57 | 14:06:22–15:50:04 | 05:27:50–07:11:33 | 11:55:00–12:50:19 |
| Delhi 2026-07-05 Sun | 17:38:32–19:22:51 | 12:25:37–14:09:55 | 15:54:14–17:38:32 | 11:57:48–12:53:26 | 17:39–19:23 / 12:26–14:10 / 15:54–17:39 / 11:58–12:53 | 17:35:24–19:18:40 | 12:25:37–14:08:53 | 15:52:09–17:35:24 | 11:58:05–12:53:09 |
| Chennai 2025-01-14 Tue | 15:09:29–16:35:14 | 09:26:29–10:52:14 | 12:17:59–13:43:44 | 11:55:07–12:40:51 | 15:10–16:35 / 09:27–10:52 / 12:18–13:44 / 11:55–12:41 | 15:07:39–16:32:29 | 09:28:19–10:53:09 | 12:17:59–13:42:49 | 11:55:22–12:40:36 |
| Trondheim 2025-06-21 Sat (CEST) | 08:11:26–10:45:50 | 15:54:39–18:29:04 | 03:02:37–05:37:01 | 12:39:04–14:01:25 | 08:11–10:46 / 15:55–18:29 / 03:02–05:37 / 12:39–14:01 | 08:20:01–10:50:08 | 15:50:22–18:20:29 | 03:19:47–05:49:54 | 12:40:13–14:00:17 |

Trondheim's U spans re-pinned 2026-12-15 (Port-C ruling C111), from §17.4's re-pinned sunrise and sunset: both twins
give 08:11:25.864–10:45:50.360, 15:54:39.354–18:29:03.851, 03:02:36.870–05:37:01.367 and 12:39:04.325–14:01:25.390
CEST (the oracle's last digit one lower in two ends), written here to the nearest second. Its H spans are unchanged.

### 17.9 Hora and Choghadiya — New Delhi 2025-01-14 (Tuesday), U convention (COMPUTED) vs DRIK-HO / DRIK-CH

Hora (lord, start–end, hh:mm floored): 1 Mars 07:15–08:07 · 2 Sun 08:07–09:00 · 3 Venus 09:00–09:52 ·
4 Mercury 09:52–10:45 · 5 Moon 10:45–11:37 · 6 Saturn 11:37–12:30 · 7 Jupiter 12:30–13:22 · 8 Mars 13:22–14:15 ·
9 Sun 14:15–15:07 · 10 Venus 15:07–16:00 · 11 Mercury 16:00–16:52 · 12 Moon 16:52–17:45 · 13 Saturn 17:45–18:52 ·
14 Jupiter 18:52–20:00 · 15 Mars 20:00–21:07 · 16 Sun 21:07–22:15 · 17 Venus 22:15–23:22 · 18 Mercury 23:22–00:30 ·
19 Moon 00:30–01:37 · 20 Saturn 01:37–02:45 · 21 Jupiter 02:45–03:52 · 22 Mars 03:52–05:00 · 23 Sun 05:00–06:07 ·
24 Venus 06:07–07:14.
DRIK-HO: identical lords in identical order; times agree within 1 min (Drik rounds; e.g. hora 2 "08:08 AM to
09:00 AM", hora 13 "05:46 PM to 06:53 PM").
Consistency: hora 25 would be Mercury (next after Venus in CHALDEAN) = lord of Wednesday ✓.

Choghadiya day: Rog 07:15–08:33, Udveg 08:33–09:52, Chal 09:52–11:11, Labh 11:11–12:30, Amrit 12:30–13:49,
Kaal 13:49–15:07, Shubh 15:07–16:26, Rog 16:26–17:45.
Night: Kaal 17:45–19:26, Labh 19:26–21:07, Udveg 21:07–22:49, Shubh 22:49–00:30, Amrit 00:30–02:11,
Chal 02:11–03:52, Rog 03:52–05:33, Kaal 05:33–07:14.
DRIK-CH: same names and order (Roga, Udvega, Chara, Labha, Amrita, Kala, Shubha, Roga / Kala, Labha, Udvega,
Shubha, Amrita, Chara, Roga, Kala); times within 1 min.
H convention, first hora: Mars 07:19–08:11, Sun 08:11–09:02, Venus 09:02–09:54.

### 17.10 Ayana / ritu (DRIK-DP PUBLISHED; engine must match)

| Date (at sunrise) | Sidereal ayana (DEFAULT) | Tropical ayana | Lunar ritu (DEFAULT) | Tropical solar ritu |
|---|---|---|---|---|
| 2025-01-14 | Dakshinayana (λS ≈ 269.9° < 270 at 07:15) | Uttarayana | Hemanta (Pausha) | Shishira |
| 2024-10-31 | Dakshinayana | Dakshinayana | Sharad (Ashwina) | Hemanta |
| 2025-04-29 | Uttarayana | Uttarayana | Vasanta (Vaishakha) | Grishma |

---

## 18. Provenance of COMPUTED values (scripts, research scratchpad `research/panchanga/`)

| Script | Purpose |
|---|---|
| `pe.py` | engine core: sidereal λ via `calc_ut(SWIEPH|SIDEREAL)`, element indices, bracket + bisection solver (0.01 s), sunrise via `rise_trans` (modes `upperlimb` = 0, `hindu` = `BIT_HINDU_RISING`) |
| `day.py`, `muh.py` | day listing, masa, Rahu/Yama/Gulika, Abhijit, hora, choghadiya |
| `vectors.py`, `idxvec.py`, `tables.py` | §17.1, §17.2, §17.4, §17.5, §17.8, §17.9 and the lookup tables |
| `fitt.py`, `fitm.py` (+ `ext.py` PDF text extraction) | §1.1 PAC-NL comparison |
| `t5.py` | §17.3 PAC-PH comparison |
| `t16.py` | §1.3 PAC-SR comparison |
| `t17.py` | JPL DE440s check |
| `t18.py`, `t4.py` | §1.4 Drik ayanamsa fit, sankranti comparison |
| `t11.py`, `t15.py` | §17.6 masa / adhika / kshaya |
| `t6.py`–`t9.py`, `t19.py` | §13.4 / §17.7 Jovian samvatsara model and fit |

Independent re-implementation (N-version check) must reproduce every COMPUTED value from the algorithms in this
spec alone.

## 19. Open items (UNVERIFIED)

1. Classical verse sources for: Rahu kalam/Yamaganda/Gulika tables; Abhijit muhurta position and Wednesday
   exclusion; Choghadiya; the 27 yoga names list; lunar-month ↔ ritu pairing; 60 samvatsara list order.
   (The solar ritu pairing is no longer open: SS 14.10 was re-read in review.)
2. SD / CC article and chapter numbers for the adhika/kshaya rule (rule itself verified empirically).
3. Kshaya masa naming conventions and Purnimanta naming around a kshaya masa.
4. The northern Barhaspatya algorithm: bija −8 for Jupiter (fitted), the Mesha-Sankranti naming rule (fitted to
   DRIK 2024–2030), SS 1.37 verse number for the Mahayuga civil-day count.
5. Drik Panchang's exact ayanamsa/ephemeris (§1.4 is an empirical fit); cause of Drik's 0.5–1 min early tithi ends.
6. Jagannatha Hora defaults for any panchanga convention (not consulted).
7. Mula deity in BS 98.4–5 Sanskrit (Nirriti vs Prajapati).

## Review log

Adversarial review on 2026-12-06. The reviewer used independent throwaway scripts under
`$SCRATCH/research/pr/` (`v1.py`–`v7.py`), written without reusing the
author's `research/panchanga/*.py`. They ran on pyswisseph with SE files in `resources/ephe`, `LAHIRI`.

### Re-verified, no change needed
- **§17.1 index vectors:** all 17 rows recomputed (`v7.py`), including the IEEE edge rows (40/3, 10/3, −1e-17)
  and the 359.5 + 0.5 yoga wrap.
- **Lookup tables:**
  - Tithi, nakshatra (lords, BPHS 46.12; deities BS 98.4–5; pada starts; rashi split), yoga names, and karana
    (60 rows). The `MOVABLE[(k−1) mod 7]` formula and fixed order match SS 2.67 as printed in Burgess
    (Shakuni, Naga, Chatushpada, Kimstughna).
  - Rahu, Yamaganda and Gulika parts (all 21 cells match the standard tables).
  - Hora Chaldean order; choghadiya day and night formulas (all 7 first parts, and the full Sunday and Tuesday
    sequences).
  - The 60 samvatsara list; Vijaya is idx 26.
- **Citations re-read at source:**
  - SS 2.64–2.69, SS 1.36, SS 1.55 ("counting from Vijaya"), SS 12.31, SS 12.78, SS 12.79, SS 14.2, SS 14.3 and
    SS 14.9.
  - BPHS 46.12 (Krittika start, sequence).
  - BS 98.4–5: the Iyer table does print Prajapati for Mula and "Puṣya" for Revati, as the spec says.
- **§17.2 transition instants:** reproduced to < 0.5 s for 2024-10-31, 2025-01-14 (all four elements),
  2025-02-27, 2025-12-19, 2026-04-20, 2026-06-05, 2026-06-15 and Trondheim 2025-06-21, plus karana 58 on
  2024-11-01.
- **§17.4 sunrises:** U and H reproduced for Delhi on 2024-10-31, 2025-01-14, 2025-12-19, 2025-12-20,
  2026-05-10 and 2026-06-15, and for Chennai and Trondheim.
- **2025-12-20 edge:** the 1.7 s margin is confirmed (H sunrise JD 2461029.5717513, Amavasya end 2461029.5717711).
- **2026-06-05 Shravana vriddhi:** confirmed. Shravana starts 06-05 03:41:50 IST, before sunrise.
- **§17.5 sankrantis:** reproduced (bisection = `solcross_ut`) for 2024 Mesha, 2025 Makara, 2025 Mesha,
  2026 Mesha, 2026 Mithuna, 2028 Mesha and 2029 Mesha.
- **§17.6:** the adhika list for 2000–2100, the count of 76 adhika months for 1900–2100, and kshaya 1963 and 1983
  were all reproduced exactly (`v3.py`).
- **§17.8 periods:** Rahu, Yama, Gulika and Abhijit for Delhi 2025-01-14 (U) were reproduced.
- **§13.4 / §17.7 Jovian model:**
  - `KALI_EPOCH` JD 588465.5 was checked with `swe.julday(−3101, 2, 18, 0, JUL_CAL)`.
  - Names 2018–2040 and the year-change instants were reproduced (`v4.py`).
  - Without the −8 bija, SS 364220 would give names one year ahead for 2019–2027, so the bija stays fitted and
    UNVERIFIED as stated.
- **Year numbers:** Shaka, VS (Chaitradi and Kartikadi), Kali and the south samvatsara formulas were re-derived
  for the listed dates.

### Changes made
1. **§2.2 monotonicity and §9.1 step table.** The "min element duration" column stated bounds derived from a
   loose 15.5 °/day rate: tithi 18.6 h, karana 9.3 h. These are not actual minima.
   - Replaced them with the COMPUTED minima from a 2000–2010 scan (`v5.py`): tithi 20.06 h (max 26.76 h),
     karana 10.04 h, nakshatra 20.83 h, yoga 19.53 h.
   - The actual dE/dt range is ≈ [10.7, 14.4] °/day. The step sizes are unchanged and still safe.
2. **§9.3 kshaya and vriddhi boundary.** The list-based definitions ("single entry ⇒ vriddhi"; "entries other than
   first and last ⇒ kshaya") contradicted the half-open rule and the integer test `(u1−u0) mod n` when an element
   ends exactly at `sr1`. Restated them:
   - kshaya iff `start > sr0 ∧ end ≤ sr1`;
   - vriddhi iff `list[0].end > sr1`.
3. **§12.2 near-boundary note.** Reviewer scan (`v5.py`): the closest sankranti to new moon pair 1900–2100 is
   33 min (1926-03-14, Meena Sankranti 33 min after the new moon). It was added as an edge vector in §17.6, and
   §12.2 now cites it.
4. **§13.4 count origin.** Added a MUST note: count from `KALI_EPOCH` only. With 364212 revolutions applied
   from creation, the result shifts by 36 names. With SS 364220 the two origins agree, since
   12 × 164 900 605 ≡ 0 (mod 60). Arithmetic in the note.
5. **§14.2 solar ritu pairing.** It was UNVERIFIED as "garbled". SS 14.10 (Burgess, at the SS URL, ch. 14) reads
   "Thence also are reckoned the seasons (rtu) by the cool season (sisira) and the rest, each prevailing through
   two signs", following 14.9 (Capricorn ingress). The pairing is now marked verified, and §19 item 1 was
   updated.
6. **§2.2 sources.** The 720′ tithi portion is stated in SS 2.64, not SS 2.66. The citation text was corrected
   to the Burgess wording.
7. **§17 intro rounding.** The COMPUTED vectors are rounded to the nearest second (e.g. 03:21:41.6 → 03:21:42),
   while §9.1 says display floors. Added a note that tests compare raw instants at ±1 s and never apply the
   display floor first.

### Implementation review (2026-12-06)
These entries override the sections they name.

- **R1. §7/§16 vara and the civil date of a day panchanga.** This follows astro-core §6.2 Review log 10.
  - The vara is `(w(sr0) + 1 + k) mod 7`, where `w` is the canonical sunrise window and `k` is the date-line
    shift. `sunriseOnCivilDate(D)` searches LMT date `D − k`.
  - For `dayPanchanga(D, place)`, `k` comes from the clock in use at the place at local noon of D. That is the
    zone's offset, or `lon × 4 min` in the LMT era under `lmtPolicy = birthplaceLongitude` (astro-core
    §4.4). `DayPanchanga.civilOffset = {minutes, birthplaceLmt}` reports that offset, and the UI shows the
    day's times on that clock.
  - A caller whose clock is a fixed UTC offset passes it explicitly as `dayPanchanga(D, place, settings,
    fixedOffsetMinutes)`. Examples are a fixed-offset chart and a cross-check case, whose synthetic place is
    in UTC.
  - Before the fix, Pacific/Kiritimati, Apia and Tongatapu got the vara and sunrise of the neighbouring
    civil day.
  - Implementation: `dayPanchanga` and `birthPanchanga` in `src/engine/panchanga.ts`, and
    `oracle/py/panchanga.py` / `panchanga_ext.py`. Tests: `test/regression/vara-civil-day.test.ts`.
- **R2. §13.1/§13.4 at the start of the supported range.** Every chart and day panchanga from 1800-02-01 to the
  1800 Chaitra start threw `DATE_OUT_OF_RANGE`. There were two causes:
  - `chaitraStarts(1800)` began its Meena-sankranti search at 1800-01-01 0h UT, which is before JD_UT_MIN
    (astro-core §1.3).
  - The year detail also evaluated the previous year's start and `MeshaSankranti(1799)`, which are outside
    the ephemeris.

  Rules:
  - The year-start search begins at `max(julday(G,1,1), JD_UT_MIN + 0.001)`. The Meena sankranti is in
    March, so the result is unchanged.
  - Only the year start of G is needed to decide between G and G − 1, so the previous year's start is not
    computed.
  - North samvatsara (`jovianAtMeshaSankranti`): if March 1 of G is before JD_UT_MIN, `MeshaSankranti(G)` is
    not computed. It lies in `[MS(G+1) − 379 d, MS(G+1) − 351 d]`: one sidereal year, 365.26 d, ± 14 d covers
    the true Sun's variation with margin. The name is used only if `jovianIdx` is the same over the whole
    bracket, clipped at March 1. If the bracket reaches before March 1, `jovianIdx(MS(G+1))` is also a
    candidate. Otherwise the result is `DATE_OUT_OF_RANGE`. For 1800 the bracket gives one name.
  - Implementation: `chaitraStarts`, `jovianAtMeshaSankranti` and `yearInfoAt` in `src/engine/panchanga.ts`.
    Test: `test/regression/year-info-range-start.test.ts`.
- **R3 (xcheck+perf fix round 6, 2026-12-08). `panchanga-ext` `solar_month` on the calendar basis (§2.5.3).** The dump
  read the saṃkrāntis with `elementSpanAt('sunRashi', sr0, r.settings)`. Since the element functions take the
  ayanāṃśa they are given (§2.5.3), that was the chart-basis Sun span, while `sun_sign` (the day record's `sunRashi`)
  is on `calSettings`. Under a calendar ayanāṃśa other than the chart's (`panchanga.json` patches 1–6), `sankranti_jd`
  and `next_sankranti_jd` were about 1.5 d early (RAMAN against Lahiri, every case), and a case whose Sun sign at
  sunrise differs between the two bases threw "Sun rashi at sunrise … != day record …" (the section became null:
  3 of the 20 edge cases of `gen_cases.py 100 --seed 4242` under RAMAN). Rule (already §2.5.3's): the dump passes
  `calendarSettings(s)`. The default settings (calendar LAHIRI = chart LAHIRI) are unaffected: the 500-case gate dump
  (seed 4242) is byte-identical before and after. Implementation: `panchangaExtDump` in `src/engine/dump.ts`. Tests:
  `test/integration/dump.test.ts` "panchanga-ext under a calendar ayanāṃśa other than the chart's" (three oracle
  vectors, and each saṃkrānti checked as a RAMAN-sidereal Sun crossing with Swiss Ephemeris).

### Not changed, still open
- Drik-derived values (Rahu, Abhijit, hora, choghadiya, samvatsara names, Adhika Chaitra year start) could not be
  re-fetched; they are accepted as the author's PUBLISHED transcriptions.
- Kshaya-masa naming. A web search found secondary claims that kshaya masa occurs only in Kartika, Margashirsha
  or Pausha; the computed 1983 "Magha kshaya" label conflicts with them. It stays UNVERIFIED (§12.2 already
  says so).
- SS 1.37 is still not located at the SS URL: the ch. 1 page lacks verses 1.30–1.33 and 1.37. The value
  1 577 917 828 is the well-known SS figure, but the verse number is still UNVERIFIED.
- The default sunrise convention (`hinduGeometric`, inherited from astro-core) differs from PAC and Drik. This is
  documented and exposed as a setting, so it was not changed here.
