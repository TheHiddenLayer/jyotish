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
- Sidereal longitudes: `calc_ut(jdUt, body, SEFLG_SWIEPH|SEFLG_SIDEREAL|SEFLG_SPEED)` with the chart ayanamsa
  (default `LAHIRI`, astro-core §2.3). `λS` = sidereal Sun, `λM` = sidereal Moon.
- "COMPUTED" = produced by the author with pyswisseph 2.10.03 (same C core as sweph 2.10.04) using the scripts
  in §18; "PUBLISHED" = transcribed from the cited publication; "UNVERIFIED" = not confirmed against a primary
  source or by experiment.

## 0. Citation keys

| Key | Source |
|---|---|
| SS | Surya Siddhanta, tr. E. Burgess (1860), `https://www.swaveda.com/texts/surya-siddhanta/<ch>/`. Chapter.verse. |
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

Yoga depends on the ayanamsa twice (`Y = λM,trop + λS,trop − 2·ayanamsa`).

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
entertained" for Tromsø 2025-06-21). Element transition instants (§9) are still computed.

---

## 8. Panchanga at an instant (birth chart)

```
panchangaAt(jdUt, place):
  λS, λM = sidereal longitudes at jdUt
  E = norm(λM − λS); Y = norm(λM + λS)
  tithi = floor(E/12); karana = floor(E/6); nak = floor(λM*3/40); pada = floor(λM*3/10) mod 4 + 1
  yoga = floor(Y*3/40); vara = weekday(sunriseBefore(jdUt), lon)
  for each element: start = transitionBefore(f, idx*S, jdUt); end = transitionAfter(f, (idx+1)*S, jdUt)
  elapsedFraction = (f(jdUt) − idx*S) / S       // angular fraction, used by other modules (e.g. dasha balance)
```

The angular fraction (not the time fraction) is the classical measure; the time fraction `(jdUt−start)/(end−start)`
may be shown for information only.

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
  kshayaFollows = (sankrantis == 2)        // month name (r1 + 2) mod 12 is skipped (kshaya masa)
  return {name, adhika, kshayaFollows, start: nm1, end: nm2}
```

- Rule sources: the adhika rule "a lunar month in which no sankranti occurs is adhika and takes the name of the
  following month" (SD; CC; Wikipedia "Adhika masa" secondary) — chapter/verse references UNVERIFIED; the rule is
  confirmed empirically against DRIK-DP for Adhika Jyeshtha 2026 and Adhika Chaitra 2029 (§17.6). The month name
  via the Sun's sign at the preceding new moon is CC's formulation and is equivalent to "the month in which the
  Sun enters sign `name+1`..." for non-adhika months.
- Boundary: the rashi is evaluated at the exact new-moon instant with the half-open rule; a sankranti at exactly
  the new-moon instant counts as having occurred (`λS` already in the new sign). If `|sankranti − new moon| <
  60 s`, flag the month "near boundary" (no such case 1900–2100 in COMPUTED scan; the closest 1900–2100 is
  33 min, 1926-03-14, edge vector in §17.6; the 2029 Adhika Chaitra case in §17.6 is 44 min).
- Kshaya masa naming (which name is dropped and how the remaining month is labelled) differs among almanacs; the
  engine labels the two-sankranti month with `name` and marks `name+1` as kshaya. Traditional double-name labels
  (e.g. "Margashirsha–Pausha") are UNVERIFIED.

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

---

## 15. Day divisions (muhurta periods)

`D = ss0 − sr0` (day length), `N = sr1 − ss0` (night length), using the configured sunrise definition (§2.3).

### 15.1 Rahu kalam, Yamaganda, Gulika kalam

Daytime divided into 8 equal parts; part `p` (1-based) = `[sr0 + (p−1)·D/8, sr0 + p·D/8)`.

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
was verified against DRIK-DP (Sun 2026-07-05, Mon 2025-10-20, Tue 2025-01-14, Wed 2025-01-15, Thu 2024-10-31,
Fri 2024-11-01, Sat Trondheim 2025-06-21; §17.8). Gulika *kalam* (this period) is unrelated to the upagraha
Gulika/Mandi longitude (see the upagraha spec). Night variants are out of scope.

### 15.2 Muhurtas

15 day muhurtas of length `D/15` and 15 night muhurtas of length `N/15`. No other muhurta lists are required.

### 15.3 Abhijit muhurta

`Abhijit = [sr0 + 7·D/15, sr0 + 8·D/15)` — the 8th of the 15 day muhurtas, centred on apparent local noon.
Length is `D/15` (not a fixed 48 min): DRIK-DP 2025-01-14 12:09–12:51 (42 min) and 2026-06-05 11:52–12:48 (56 min)
match `D/15` (§17.8). Wednesday: DRIK-DP prints "None" (2025-01-15). DEFAULT `panchanga.abhijit.wednesday =
none` (follow mainstream almanac display); `show` gives the computed interval with a note. Classical source for
both the muhurta position and the Wednesday exclusion UNVERIFIED.

### 15.4 Hora (planetary hours)

```
CHALDEAN = [Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon]     // SS 12.31 descending order
k0 = position in CHALDEAN of the vara lord
hora i (i = 0..23): lord = CHALDEAN[(k0 + i) mod 7]
unequal (DEFAULT): i < 12: [sr0 + i·D/12, sr0 + (i+1)·D/12);  i >= 12: [ss0 + (i−12)·N/12, ss0 + (i−11)·N/12)
equal60:           [sr0 + i·1h, sr0 + (i+1)·1h)   (hora 24 is truncated at sr1 or extends past it; display as is)
```

Source: SS 12.79 "the regents of the Hours (hora) ... occur in downward order from Saturn"; first hora = vara
lord (BPHS-G ch. 27 quoted in astro-core §6.2). `unequal` reproduces DRIK-HO exactly (§17.9). `equal60` is
UNVERIFIED as a tradition and provided only as an option.

### 15.5 Choghadiya (optional)

Day and night each divided into 8 equal parts (`D/8`, `N/8`). Names by planet:

| Planet | Choghadiya | Drik spelling |
|---|---|---|
| Sun | Udveg | Udvega |
| Moon | Amrit | Amrita |
| Mars | Rog | Roga |
| Mercury | Labh | Labha |
| Jupiter | Shubh | Shubha |
| Venus | Chal | Chara |
| Saturn | Kaal | Kala |

```
WEEKDAY_LORD = [Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn]      // index = vara (0 = Sunday)
day part j (0..7):   lord = WEEKDAY_LORD[(vara + 5·j) mod 7]          // = CHALDEAN order starting at vara lord
night part j (0..7): lord = WEEKDAY_LORD[(vara + 4 + 4·j) mod 7]
```

Resulting first parts: day Sun Udveg, Mon Amrit, Tue Rog, Wed Labh, Thu Shubh, Fri Chal, Sat Kaal; night Sun
Shubh, Mon Chal, Tue Kaal, Wed Udveg, Thu Amrit, Fri Rog, Sat Labh. The day and night sequences for Tuesday were
verified against DRIK-CH (§17.9); other weekdays follow from the formula (UNVERIFIED individually). No classical
source; Gujarati/North-Indian practice (UNVERIFIED).

---

## 16. Output record (per civil day)

```
DayPanchanga {
  date, place, tz, sunriseDefinition, ayanamsaMode,
  sunrise, sunset, nextSunrise, moonSignAtSunrise, sunSignAtSunrise,
  vara {idx, name, lord},
  tithi[]     {idx, name, paksha, start, end, pastNextSunrise, kshaya},   udayaTithi, tithiVriddhi
  nakshatra[] {idx, name, lord, deity, start, end, padaEnds[4], kshaya}, udayaNakshatra, nakshatraVriddhi
  yoga[]      {idx, name, start, end, kshaya},                             udayaYoga
  karana[]    {k, name, start, end},
  moonRashi[] {idx, end}, sunRashi {idx, sankrantiInstantIfToday},
  masa {amanta {name, adhika, kshayaFollows}, purnimanta {name, adhika}}, paksha,
  year {shaka, vsChaitradi, vsKartikadi, kali, samvatsaraSouth, samvatsaraNorth, jovianRunning},
  ayana, ritu,
  rahuKalam, yamaganda, gulikaKalam, abhijit | null, horas[24], choghadiya {day[8], night[8]},
  flags {nearBoundary[], polarUndefined}
}
```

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
| Trondheim 63.43049N 10.39506E, CEST, 2025-06-21 Sat | 03:02:38 / 23:37:53 / 03:02:55 | 03:19:47 / 23:20:43 / 03:20:03 | 03:02 / 23:38 | 25 K.Dashami (ends 03:49:17, 46 min after U, 29 min after H sunrise) | Jyeshtha / Ashadha |
| Tromsø 69.6489N 18.95508E 2025-06-21 | NONE (`rise_trans` flag −2) | NONE | DRIK: "High Latitudes are not entertained" | UNDEFINED | (masa still defined at an instant) |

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
| Trondheim 2025-06-21 Sat (CEST) | 08:11:27–10:45:51 | 15:54:40–18:29:04 | 03:02:38–05:37:02 | 12:39:05–14:01:26 | 08:11–10:46 / 15:55–18:29 / 03:02–05:37 / 12:39–14:01 | 08:20:01–10:50:08 | 15:50:22–18:20:29 | 03:19:47–05:49:54 | 12:40:13–14:00:17 |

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
`/private/tmp/claude-502/s/678853720157/scratchpad/research/pr/` (`v1.py`–`v7.py`), written without reusing the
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
