# Spec: Astronomical Core (positions, ayanamsa, nodes, time, Lagna/houses, sunrise, motion)

Status: research output, authoritative for the engine module `engine/astro/*`.
Scope: everything that turns a civil date/time and a place into sidereal longitudes, speeds, Lagna, house
cusps, sunrise/sunset, retrogression, combustion and planetary-war flags. Varga, panchanga, dasha, strength
specs consume the outputs defined here.

Conventions used in this document

- All angles are in degrees unless stated. `"` = arcsecond, `'` = arcminute.
- `norm(x)` maps any real to `[0, 360)` (see §1.4). Signs are indexed `signIndex = 0..11` (Aries = 0) and
  numbered `signNo = signIndex + 1` (Aries = 1). "Odd sign" = `signNo` odd (Aries, Gemini, Leo, Libra,
  Sagittarius, Aquarius).
- JD = Julian Day. `jdUt` = JD in UT1, `jdTt` = JD in Terrestrial Time. SE = Swiss Ephemeris.
- Engine library: npm `sweph@2.10.4` reports `version() = "2.10.04"`, `get_denum() = 441`.
  The Python oracle uses `pyswisseph` `2.10.03` (C library 2.10.03) plus `skyfield` with JPL `oracle/de440s.bsp`.
- "COMPUTED" test vectors were produced by the author with the scripts named in §9 and are labelled with the
  library that produced them. "PUBLISHED" vectors cite the publication. "UNVERIFIED" marks anything not
  confirmed against a primary source or by experiment.

Citation keys

| Key | Source |
|---|---|
| SE-GEN | Swiss Ephemeris General Documentation, `https://www.astro.com/swisseph/swisseph.htm`, version 2.10.04 (page revision 28-nov-2026). Section numbers as in that page. |
| SE-PRG | Swiss Ephemeris Programmer's Documentation, `https://www.astro.com/swisseph/swephprg.htm` (2.10.04). Section numbers as in that page. |
| SS | Surya Siddhanta, tr. E. Burgess (1860), as hosted at `https://www.swaveda.com/texts/surya-siddhanta/<chapter>/`. Chapter.verse. |
| BPHS-S | Brihat Parasara Hora Sastra, tr. R. Santhanam, Vol. 1 (Ranjan, 1984), archive.org item `BPHSEnglish` ("BPHS - 1 RSanthanam"). Chapter.verse; "notes" = translator's notes. |
| BPHS-G | Brihat Parashara Hora Shastra, English (G.C. Sharma-style transliteration: "Lagn", "Grah"), archive.org item `ParasharaHoraSastra`. Chapter numbering of that edition. |
| CRC | Report of the Calendar Reform Committee (Saha & Lahiri, CSIR 1955), text in archive.org item `HistoryOfCalendarPanchangaCommittee`. |
| IANA | IANA tz database, file `asia`, `https://github.com/eggert/tz/blob/main/asia` (Zone Asia/Kolkata and comments). Local system copy is tzdata 2026f; Node 25.8.1 ICU 78.3 carries tz 2026a. |
| WP-TII | Wikipedia, "Time in India", `https://en.wikipedia.org/wiki/Time_in_India` (secondary). |
| DRIK-FAQ | Drik Panchang FAQ Q.2, `https://www.drikpanchang.com/faq/faq-ans2.html` |
| DRIK-SR | Drik Panchang "Panchang Sunrise" page, `https://www.drikpanchang.com/panchang/sunrise/panchang-sunrise.html` |
| MEEUS | J. Meeus, *Astronomical Algorithms*, 2nd ed. (1998), ch. 22 (mean longitude of the Moon's ascending node). |
| PYJH | PyJHora release notes, `https://pypi.org/project/PyJHora/` (third-party Python port of Jagannatha Hora; secondary evidence only). |
| PB | PanchangBodh, "Special lagna calculators compared", `https://panchangbodh.com/special-lagna-calculators-compared` (secondary evidence only). |

---

## 1. Ephemeris configuration (applies to every computation below)

### 1.1 Library initialisation

```
sweph.set_ephe_path(<app resources>/ephe)        // contains sepl_18.se1, semo_18.se1, seas_18.se1
sweph.set_sid_mode(SIDM[settings.ayanamsa.mode], t0, ayan_t0)   // before EVERY chart computation (global state)
```

- SE state (ephemeris path, sidereal mode, topocentric position) is process-global and not re-entrant
  (SE-PRG 11.1: "the parameters set by swe_set_sid_mode() survive calls of the function swe_close()").
  The engine MUST serialise all SE calls (single async queue in the Electron main process) and MUST call
  `set_sid_mode` at the start of each chart computation instead of relying on earlier state.
- NEVER set `SE_SIDBIT_PREC_ORIG` (8192). SE-GEN 10.5 states it exists only to test IAE values ("Important:
  In your software, you should not use the option -sidbit8192"). EXPERIMENT (COMPUTED, sweph 2.10.04 and
  pyswisseph 2.10.03): after one call with `set_sid_mode(1|8192)`, a later `set_sid_mode(1)` keeps returning
  the IAU1976-model value (1956-03-21 0h TT: 23°15'00.6580" instead of 23°15'00.7963") until `swe.close()` is
  called. The flag is therefore sticky and must not appear in production code. Test harnesses that use it must
  call `close()` + `set_ephe_path()` afterwards.

### 1.2 Calculation flags

| Purpose | Flags |
|---|---|
| Sidereal ecliptic longitude/latitude/speed of a body | `SEFLG_SWIEPH \| SEFLG_SPEED \| SEFLG_SIDEREAL` (= 2 \| 256 \| 65536) |
| Declination / right ascension (true equator & equinox of date) | `SEFLG_SWIEPH \| SEFLG_SPEED \| SEFLG_EQUATORIAL` — WITHOUT `SEFLG_SIDEREAL` (SE-PRG 2.3.4: with sidereal modes RA/Dec are referred to the mean equinox of date) |
| Houses / Lagna | `houses_ex2(jdUt, SEFLG_SIDEREAL, lat, lon, hsys)` |
| Ayanamsa for display | `get_ayanamsa_ex_ut(jdUt, SEFLG_SWIEPH)` (true, includes nutation) |

Not set by default: `SEFLG_TOPOCTR` (Jyotish uses geocentric positions: SE-PRG 2.3.5.1 "Astrology uses to work
with ... the positions we would see, if we stood at the center of the Earth"), `SEFLG_TRUEPOS`,
`SEFLG_NOABERR`, `SEFLG_NOGDEFL`, `SEFLG_NONUT` (they would change the result away from the apparent position).

### 1.3 Ephemeris-file failure detection (MANDATORY)

SE silently falls back to the Moshier analytical ephemeris when a file is missing or the date is outside the
file range. EXPERIMENT (COMPUTED, sweph 2.10.04): with a bad path, `calc_ut(..., SEFLG_SWIEPH|...)` returned
`flag = 65860` (contains `SEFLG_MOSEPH = 4`, not `SEFLG_SWIEPH = 2`) and only a warning text
`"SwissEph file 'sepl_18.se1' not found ... using Moshier eph."`.

```
r = sweph.calc_ut(jdUt, ipl, FLAGS)
if r.flag < 0                      -> throw EphemerisError(r.error)
if (r.flag & SEFLG_SWIEPH) == 0    -> throw EphemerisError("Swiss Ephemeris file not used: " + r.error)
```

Supported range with the shipped files (COMPUTED probe, `get_current_file_data`): `sepl_18.se1` header start
JD 2378496.5 (1800-01-01 0h) and header end JD 2597651.359 (= 2400-01-10, NOT 2400-01-01). The *usable* range is
narrower than the header: REVIEW (COMPUTED, sweph 2.10.04, bisection over Su, Mo, Me, Ve, Ma, Ju, Sa, true node,
script `rev_core/t4.cjs`) — all bodies return `SEFLG_SWIEPH` only for
**JD_UT 2378496.5473 (1800-01-01 01:08 UT) .. 2597641.4940 (2399-12-31 23:51 UT)**. `calc_ut` at 1800-01-01 0h UT
already returned the Moshier flag for the Sun (65860) while the Moon still used `semo_18`; at 2400-01-01 0h UT all
planets returned Moshier.

Two traps (REVIEW, COMPUTED sweph 2.10.04, `rev_core/t3.cjs`, `t5.cjs`):
- `SE_MEAN_NODE` is analytical and returns `SEFLG_SWIEPH` in the flag even outside the file range (1799-12-31,
  2400-01-15), so the flag check above cannot protect it; the date-range check is the real guard.
- `rise_trans` returns `flag = 0` when it silently falls back to Moshier; the only signal is a non-empty `error`
  string (observed: `"SwissEph file 'sepl_12.se1' not found in PATH ..."` for a search starting 1799-12-30).
  Rule: for `rise_trans` (and any SE function whose flag does not carry ephemeris bits) treat a non-empty
  `error` containing `"not found"` or `"Moshier"` as `EphemerisError`, AND assert the search start and result
  lie inside the usable range.

The engine accepts civil birth/event dates **1800-02-01 .. 2399-11-30** and rejects others with a clear message.
(REVIEW change from the original 1800-01-02 .. 2399-12-30: with that range the §6.2 `sunriseBefore` search,
which starts up to 2 days before the instant, and dependent searches such as previous/next lunation or
sankranti in the panchanga spec, would call SE outside the file range; the ≥30-day margin covers one lunation
plus time-zone and ΔT shifts.) Every internal SE call must additionally assert
`2378496.548 ≤ jdUt ≤ 2597641.493`.

Moshier must never be used silently: measured Moshier error vs. the SE files at identical TT
(COMPUTED, pyswisseph, 200 random instants 1900–2100): Sun 0.07", Mercury 0.12", Venus 0.46", Mars 0.61",
Jupiter 0.79", Saturn 0.46", Moon 2.67" (max |Δλ|). SE-GEN 2.1.1.3 says Moshier deviates "below 1 arc second
with the planets and a few arc seconds with the Moon".

### 1.4 Angle normalisation and sign boundaries

```
norm(x):                       // returns r in [0, 360)
  r = x mod 360                // JS: x % 360 keeps the sign of x
  if r < 0: r = r + 360
  if r >= 360: r = r - 360     // needed: (-1e-17 % 360) + 360 === 360 in IEEE double
  return r
signIndex(lon) = floor(norm(lon) / 30)            // 0..11; boundary belongs to the LATER sign
degInSign(lon) = norm(lon) - 30 * signIndex(lon)  // [0, 30)
isOddSign(lon) = (signIndex(lon) + 1) is odd      // Aries = 1 = odd
arc(a -> b)    = norm(b - a)                      // zodiacal (counter-clockwise) distance
signedDiff(a,b)= norm(a - b + 180) - 180          // in [-180, 180); equals ((a-b+540) mod 360)-180 for a,b in [0,360)
```

(REVIEW: the original form `((a − b + 540) mod 360) − 180` is only correct for normalised inputs, because JS `%`
keeps the sign of a negative dividend; the `norm`-based form is valid for any real inputs, e.g. oblique
ascensions in §7.2 that can be negative.)

Boundary rule: a longitude exactly equal to `30·k` belongs to sign `k` (inclusive start, exclusive end).
No epsilon is applied to the value used for computation. Display formatting MUST truncate (floor) to the
displayed precision, never round, so that 29°59'59.7" is shown as 29°59'59" and not 30°00'00".
The UI SHOULD warn when Lagna or Moon is within `settings.boundaryWarningArcmin` (default 2') of a sign or
nakshatra boundary (app convention; no classical source).

Test vectors (pure function; COMPUTED by hand and checked in Node 25):

| input | norm | signIndex | signNo | degInSign | odd? |
|---|---|---|---|---|---|
| 0 | 0 | 0 | 1 Aries | 0 | yes |
| 29.999999999 | 29.999999999 | 0 | 1 | 29.999999999 | yes |
| 30 | 30 | 1 | 2 Taurus | 0 | no |
| 359.99999999999994 | 359.99999999999994 | 11 | 12 Pisces | 29.99999999999994 | no |
| 360 | 0 | 0 | 1 | 0 | yes |
| -0.0000001 | 359.9999999 | 11 | 12 | 29.9999999 | no |
| -1e-17 | 0 (IEEE rounding; see code) | 0 | 1 | 0 | yes |
| 720.5 | 0.5 | 0 | 1 | 0.5 | yes |
| -390 | 330 | 11 | 12 | 0 | no |
| 180 | 180 | 6 | 7 Libra | 0 | yes |
| signedDiff(1, 359) | 2 | | | | |
| signedDiff(359, 1) | -2 | | | | |

---

## 2. Positions used in Jyotish and sidereal conversion

### 2.1 Which position

Jyotish (Parashari) uses the **geocentric apparent ecliptic longitude of date** (light-time, annual aberration,
gravitational deflection and nutation applied), converted to sidereal by subtracting the ayanamsa.
SE `calc_ut` with no special flags returns exactly this tropical quantity (SE-PRG 2.3.1: "an apparent body
position in geocentric ecliptic polar coordinates ... relative to the true equinox of the date").

Magnitude of the individual corrections (COMPUTED, pyswisseph, JD_UT 2451545.0, Lahiri):

| Body | TRUEPOS − apparent (light-time+aberration+deflection removed) | NOABERR − apparent | TOPOCTR(New Delhi) − geocentric |
|---|---|---|---|
| Sun | +20.84" | +20.84" | −7.92" |
| Moon | +0.67" | +11.36" | −1584.48" (26.4') |
| Mercury | +45.82" | +20.61" | −5.46" |
| Jupiter | +3.92" | −5.33" | +0.67" |

Nutation in longitude at J2000.0 = −13.9315"; true obliquity 23.437677° (COMPUTED, `SE_ECL_NUT`).

Setting `positions.topocentric` (default `false`). If `true`, call `set_topo(lon, lat, alt)` and add
`SEFLG_TOPOCTR`; the UI must label the chart "topocentric". (No classical source requires topocentric positions;
the Moon differs by up to ~1°.)

### 2.2 What `SEFLG_SIDEREAL` does in SE (true vs mean ayanamsa)

SE-PRG 2.3 (return-flag notes): "With ... sidereal calculations (SEFLG_SIDEREAL), the no-nutation flag
(SEFLG_NONUT) is added". SE-PRG 11.2: `swe_get_ayanamsa()/_ut()` return the ayanamsa **without** nutation;
`swe_get_ayanamsa_ex()/_ex_ut()` return it **with** nutation unless `SEFLG_NONUT` is passed; "it is recommended
to indicate the ayanamsha including nutation" when displaying it, and "It is not recommended to use the ayanamsha
functions for calculating sidereal planetary positions ... use ... SEFLG_SIDEREAL".

So internally: `sidereal = (tropical w.r.t. mean equinox of date) − (mean ayanamsa)`, which is algebraically
identical to `(tropical w.r.t. true equinox) − (true ayanamsa)` because nutation in longitude appears in both terms
and cancels. The sidereal longitude itself therefore contains no nutation term.

EXPERIMENT (COMPUTED, pyswisseph 2.10.03, `sid.py`): 2000 random instants 1900–2100 × 10 bodies:

- `max |(λ_trop,true − ayan_true) − λ_SEFLG_SIDEREAL| = 4.1e-10"`
- `max |(λ_trop,mean(NONUT) − ayan_mean) − λ_SEFLG_SIDEREAL| = 4.1e-10"`
- Sidereal Ascendant from `houses_ex(SEFLG_SIDEREAL)` equals tropical Ascendant − true ayanamsa to 0.0"
  (New Delhi 2000-01-01 06:00 UT).

Engine rule: obtain sidereal values only via `SEFLG_SIDEREAL` (planets) and `houses_ex2(..., SEFLG_SIDEREAL)`
(cusps). Display ayanamsa = `get_ayanamsa_ex_ut(jdUt, SEFLG_SWIEPH)` (true); setting
`ayanamsa.display = "true" | "mean"` (default `"true"`, per SE-PRG 11.2). The display choice never affects positions.

Speeds: the sidereal speed returned with `SEFLG_SIDEREAL|SEFLG_SPEED` is tropical speed minus the rate of the
(true) ayanamsa: at J2000 Sun tropical 1.0194340°/d, sidereal 1.0193938°/d, difference 4.02e-5 °/d
(≈52.9"/yr = precession 50.3"/yr + nutation rate at that date). True Lahiri ayanamsa changed by 46.97" over the
year centred on J2000, mean by 50.29" (COMPUTED, `sp.py`).

### 2.3 Lahiri / Chitrapaksha family in SE 2.10

Definitions (quoted from SE-GEN 2.8.5 unless stated):

| SE id | Constant | Definition in SE-GEN | Spica (2000) per SE-GEN |
|---|---|---|---|
| 1 | `SE_SIDM_LAHIRI` | "Lahiri ayanamsha (according to IAE 1985, our standard Lahiri ayanamsha): ayanamsha = 23°15' 00.658" 21 March 1956, 0:00 TDT". SE-GEN 2.8.11 table: corrected since 2.09 by −0.13036" for precession model IAU 1976 → Vondrák 2011. | 179°58'58" |
| 46 | `SE_SIDM_LAHIRI_ICRC` | "Lahiri ayanamsha (according to ICRC, and pre-1985 IAE and IENA): ayanamsha = 23°15' 00.0" 21 March 1956, 0:00 TDT" | 179°58'59" |
| 43 | `SE_SIDM_LAHIRI_1940` | "Lahiri (1940) ayanamsha: 22°26'45.50" J1900.0" (Lahiri, *Panchanga Darpan*, mean ayanamsa) | 179°59'52" |
| 44 | `SE_SIDM_LAHIRI_VP285` | "Lahiri (1972, vernal equinox 285): ayanamsha = 0° 22 March 285 17:54:02 TT" (Lahiri, *Tables of the Sun*; mean Sun's ingress) | 179°58'35" |
| 27 | `SE_SIDM_TRUE_CITRA` | "True Chitrapaksha ayanamsha: Spica is always exactly at 180° or 0° Libra in ecliptic longitude (not polar!)" | 180°00'00" |

The ICRC value is a **true** ayanamsa: SE-GEN 2.8.5 "Although not explicitly mentioned, this ayanamsha value is
true, not mean, as can be concluded from the values given in the 5-year calendar ... Report of the ICRC".
SE-GEN 10.5: IAE 1989 p. 556 footnote revised the initial value to 23°15'00.658" "with effect from 1985";
SE reproduces post-1985 IAE true ayanamsas by assuming 23°15'00.658" is true and precession IAU 1976 + nutation
Wahr 1980. "In editions of IAE/IENA before 1985 ... can be reproduced with an accuracy of 0.1" using ayanamsha
No. 46 (SE_SIDM_LAHIRI_ICRC)." "Nor should you aim at exact agreement of Swiss Ephemeris ayanamsha values with
IAE values ... because the latter are based on outdated precession and nutation models."

**Which matches IAE / Rashtriya Panchang:** `SE_SIDM_LAHIRI` (1) for IAE/Rashtriya Panchang editions from 1985
on; `SE_SIDM_LAHIRI_ICRC` (46) for the 1955 CRC report, IENA, and pre-1985 IAE (SE-GEN 10.5). Both put Spica
about 1' short of 180° (SE-GEN 2.8.5); only `TRUE_CITRA` keeps Spica at exactly 180°.

**DEFAULT: `ayanamsa.mode = "LAHIRI"` (SE id 1).** Reason: it is the Government of India standard used by IAE
and Rashtriya Panchang since 1985 (SE-GEN 2.8.5, 10.5), SE calls it "our standard Lahiri ayanamsha", and it is
the de-facto Parashari default (PyJHora 5.0.2 reset its default to `LAHIRI` "to align with regular calendars",
PYJH). Jagannatha Hora's factory default is UNVERIFIED (see §10).

### 2.4 Alternatives (settings)

`ayanamsa.mode` values and SE ids (all available in sweph 2.10.04 `constants`):

| Setting value | SE id | Definition summary (SE-GEN) | Notes |
|---|---|---|---|
| `LAHIRI` (default) | 1 | 23°15'00.658" at 1956-03-21 0h TT (true) | IAE ≥1985, Rashtriya Panchang |
| `LAHIRI_ICRC` | 46 | 23°15'00" at 1956-03-21 0h TT (true) | CRC 1955, IENA, IAE <1985 |
| `LAHIRI_1940` | 43 | 22°26'45.50" mean at J1900.0 | Lahiri's Panchanga Darpan |
| `LAHIRI_VP285` | 44 | zero at mean equinox 285-03-22 17:54:02 TT | Lahiri's *Tables of the Sun* (test ayanamsa in SE) |
| `TRUE_CITRA` | 27 | Spica fixed at 180° | "True Chitrapaksha" |
| `KRISHNAMURTI` | 5 | 22.363889° at 1900-01-01 (from KP Reader 1 table; via Solar Fire/Nova) | KP default |
| `KRISHNAMURTI_VP291` | 45 | zero at 291-03-21 6:10:29 TT (Senthilathiban) | "KP new" |
| `RAMAN` | 3 | B.V. Raman, *Hindu Predictive Astrology* pp. 378-379 (zero year 389 CE per Raman) | |
| `YUKTESHWAR` | 7 | Graham Dawson's definition of Sri Yukteshwar's ayanamsa | SE-GEN: Yukteshwar's own rate wrong by 4"/yr |
| `TRUE_PUSHYA` | 29 | δ Cancri (Pushya) fixed at 106° (P.V.R. Narasimha Rao 2013) | "Pushya-paksha" |
| `TRUE_REVATI` | 28 | ζ Piscium fixed at 359°50' | |
| `SURYASIDDHANTA` | 21 | zero at 499-03-21 7:30:31.57 UT, mean equinox | |
| `SS_CITRA` | 26 | Spica at polar longitude 180° in 499 CE | |
| `USER` | 255 | `t0` (JD TT), `ayan_t0` (deg) supplied by user | SE-PRG 11.1 |

The fixed-star ayanamsas (27, 28, 29) work with the shipped files without `sefstars.txt` (COMPUTED: both
libraries returned Spica via `fixstar2_ut('Spica')` and computed TRUE_CITRA/TRUE_PUSHYA without a star file).

### 2.5 Ayanamsa reference values (COMPUTED)

Produced with pyswisseph 2.10.03 (`aya.py`) and re-run in sweph 2.10.04 (`n2.cjs`); the two libraries agree to
≤1e-9° for every value below. Date = Jan 1, 0h UT (JD_UT in column header). "true" = `get_ayanamsa_ex_ut(jd,
SEFLG_SWIEPH)`; "mean" = same with `|SEFLG_NONUT` (= `get_ayanamsa_ut`).

True ayanamsa:

| Mode | 1900 (2415020.5) | 1950 (2433282.5) | 2000 (2451544.5) | 2025 (2460676.5) |
|---|---|---|---|---|
| 1 LAHIRI | 22.465373224 = 22°27'55.3436" | 23.157807576 = 23°09'28.1073" | 23.853203493 = 23°51'11.5326" | 24.206398135 = 24°12'23.0333" |
| 46 LAHIRI_ICRC | 22.465069886 = 22°27'54.2516" | 23.157504239 = 23°09'27.0153" | 23.852900156 = 23°51'10.4406" | 24.206094798 = 24°12'21.9413" |
| 43 LAHIRI_1940 | 22.450603977 = 22°27'02.1743" | 23.143038414 = 23°08'34.9383" | 23.838434400 = 23°50'18.3638" | 24.191629070 = 24°11'29.8647" |
| 44 LAHIRI_VP285 | 22.471767479 = 22°28'18.3629" | 23.164199399 = 23°09'51.1178" | 23.859592370 = 23°51'34.5325" | 24.212785347 = 24°12'46.0273" |
| 27 TRUE_CITRA | 22.449595139 = 22°26'58.5425" | 23.141359636 = 23°08'28.8947" | 23.836079859 = 23°50'09.8875" | 24.189037123 = 24°11'20.5336" |
| 5 KRISHNAMURTI | 22.368520757 = 22°22'06.6747" | 23.060955194 = 23°03'39.4387" | 23.756351180 = 23°45'22.8642" | 24.109545850 = 24°06'34.3651" |
| 45 KRISHNAMURTI_VP291 | 22.388651176 = 22°23'19.1442" | 23.081083124 = 23°04'51.8992" | 23.776476124 = 23°46'35.3140" | 24.129669117 = 24°07'46.8088" |
| 3 RAMAN | 21.019071757 = 21°01'08.6583" | 21.711506194 = 21°42'41.4223" | 22.406902180 = 22°24'24.8478" | 22.760096850 = 22°45'36.3487" |
| 7 YUKTESHWAR | 21.087083744 = 21°05'13.5015" | 21.779518182 = 21°46'46.2655" | 22.474914167 = 22°28'29.6910" | 22.828108837 = 22°49'41.1918" |
| 29 TRUE_PUSHYA | 21.334223489 = 21°20'03.2046" | 22.027220103 = 22°01'37.9924" | 22.723178405 = 22°43'23.4423" | 23.076704178 = 23°04'36.1350" |
| 28 TRUE_REVATI | 18.650140827 | 19.344248205 | 20.041322780 | 20.395254936 |
| 21 SURYASIDDHANTA | 19.503343233 | 20.195776054 | 20.891169992 | 21.244363477 |
| 26 SS_CITRA | 21.614047673 | 22.306480494 | 23.001874432 | 23.355067917 |

Mean ayanamsa (no nutation), Lahiri family:

| Mode | 1900 | 1950 | 2000 | 2025 |
|---|---|---|---|---|
| 1 LAHIRI | 22.460530592 = 22°27'37.9101" | 23.158725144 = 23°09'31.4105" | 23.857073231 = 23°51'25.4636" | 24.206343097 = 24°12'22.8351" |
| 46 LAHIRI_ICRC | 22.460227255 = 22°27'36.8181" | 23.158421806 = 23°09'30.3185" | 23.856769894 = 23°51'24.3716" | 24.206039759 = 24°12'21.7431" |
| 43 LAHIRI_1940 | 22.445761346 = 22°26'44.7408" | 23.143955982 = 23°08'38.2415" | 23.842304138 = 23°50'32.2949" | 24.191574031 = 24°11'29.6665" |
| 44 LAHIRI_VP285 | 22.466924848 = 22°28'00.9295" | 23.165116966 = 23°09'54.4211" | 23.863462108 = 23°51'48.4636" | 24.212730309 = 24°12'45.8291" |
| 27 TRUE_CITRA | 22.444752508 | 23.142277204 | 23.839949597 | 24.188982084 |

Differences from `LAHIRI` (true, 2000-01-01 0h UT): ICRC −1.092", 1940 −53.169", VP285 +22.999",
TRUE_CITRA −61.645", KRISHNAMURTI −348.668" (−5'48.67"), KRISHNAMURTI_VP291 −276.218" (−4'36.22"),
RAMAN −1°26'46.68".

Sidereal longitude of Spica (`fixstar2_ut('Spica', jd, SWIEPH|SIDEREAL)`), same dates:

| Mode | 1900 | 1950 | 2000 | 2025 |
|---|---|---|---|---|
| 1 LAHIRI | 179°59'03.1989" | 179°59'00.7874" | 179°58'58.3549" | 179°58'57.5004" |
| 46 LAHIRI_ICRC | 179°59'04.2909" | 179°59'01.8794" | 179°58'59.4469" | 179°58'58.5924" |
| 43 LAHIRI_1940 | 179°59'56.3682" | 179°59'53.9564" | 179°59'51.5237" | 179°59'50.6690" |
| 44 LAHIRI_VP285 | 179°58'40.1796" | 179°58'37.7769" | 179°58'35.3550" | 179°58'34.5064" |
| 27 TRUE_CITRA | 180°00'00.0000" | 180°00'00.0000" | 180°00'00.0000" | 180°00'00.0000" |
| 5 KRISHNAMURTI | 180°04'51.8678" | 180°04'49.4560" | 180°04'47.0232" | 180°04'46.1686" |
| 45 KRISHNAMURTI_VP291 | 180°03'39.3983" | 180°03'36.9954" | 180°03'34.5734" | 180°03'33.7248" |
| 3 RAMAN | 181°25'49.8842" | 181°25'47.4724" | 181°25'45.0396" | 181°25'44.1850" |
| 7 YUKTESHWAR | 181°21'45.0410" | 181°21'42.6292" | 181°21'40.1965" | 181°21'39.3418" |
| 29 TRUE_PUSHYA | 181°06'55.3379" | 181°06'50.9023" | 181°06'46.4452" | 181°06'44.3986" |

### 2.6 Published IAE / CRC / Rashtriya Panchang values vs SE

PUBLISHED values are as transcribed in SE-GEN 10.5 (the primary IAE/IENA volumes were not accessible to the
author; they are therefore second-hand citations). SE values COMPUTED in separate processes (`sid2.py`; each case
in a fresh process to avoid the §1.1 stickiness).

| Publication (per SE-GEN 10.5) | Instant | Kind | Published | SE mode+8192 (test only) | SE production mode, no 8192 |
|---|---|---|---|---|---|
| CRC Report, 1 Caitra 1956 | 1956-03-21 0h TT | true | 23°15'00" | 46: 23°15'00.0000" | 46: 23°14'59.7043"; 1: 23°15'00.7963" |
| CRC Report, 1 Phalguna 1959 | 1959-02-20 0h TT | true | 23°17'16" | 46: 23°17'15.9648" | 46: 23°17'15.6769" |
| Rashtriya Panchang 1961, 1 Caitra | 1961-03-22 0h TT | true | 23°18'47" | 46: 23°18'47.3511" | 46: 23°18'47.0368" |
| Rashtriya Panchang 2019, 1 Caitra | 2019-03-22 0h TT | true | value shown only as an image in SE-GEN (UNVERIFIED transcription) | 1: 24°07'16.2053" | 1: 24°07'16.1413" |
| IAE 2019 p. 427 true table | 2019-01-01 0h UT | true | "perfect agreement" at 0.1" with SE+8192 (SE-GEN) | 1: 24°07'05.9864" | 1: 24°07'05.9213" |
| IAE 2020 table | 2020-01-01 0h UT | true | differs by ~0.1" (SE-GEN) | 1: 24°07'54.8411" | 1: 24°07'54.7735" |
| IAE 2020 table | 2020-01-31 0h UT | true | — | 1: 24°07'59.5804" | 1: 24°07'59.5131" |
| IAE 1989 p. 512 | 1950-01-01 0h TT | mean | 23°09'30.79" | 1: 23°09'31.2618" | 1: 23°09'31.4105" |
| IAE 1989 p. 512 | 1989-01-01 0h TT | mean | 23°42'12.34" | 1: 23°42'12.3796" | 1: 23°42'12.4125" |
| IAE 1989 p. 512 | 1990-01-01 0h TT | mean | 23°43'02.62" | 1: 23°43'02.6338" | 1: 23°43'02.6638" |
| IAE 2019 p. 429 | 2000-01-01 12h TT | mean | 23°51'25.53" | 1: 23°51'25.5324" | 1: 23°51'25.5324" |
| IAE 2019 p. 429 | 2019-01-01 12h TT | mean | 24°07'21.20" | 1: 24°07'21.1353" | 1: 24°07'21.0781" |
| IAE 2019 p. 429 | 2020-01-01 12h TT | mean | 24°08'11.46" | 1: 24°08'11.3962" | 1: 24°08'11.3359" |

Acceptance test for "Lahiri matches IAE" (GOALS.md): production `SE_SIDM_LAHIRI` must reproduce the rows
that carry a published value and whose instant is ≥ 1985 (IAE 1989 p. 512 for 1989 and 1990; IAE 2019 p. 429 for
2000, 2019, 2020) to within **0.2"** (observed max 0.125", 2020-01-01 12h TT mean), and `SE_SIDM_LAHIRI_ICRC`
the CRC/RP-1961 rows to within **0.4"** (observed 0.296" at 1956, **0.323" at 1959** — the maximum — and 0.037"
at 1961; the residual is the difference between SE's Vondrák 2011 precession and the original model, cf. SE-GEN
2.8.11 and 10.5). Values in the "SE production" column are the exact regression values (tolerance 1e-6").

REVIEW: the **IAE 1989 p. 512 row for 1950-01-01 (23°09'30.79") is EXCLUDED** from the 0.2" test. Production
`LAHIRI` gives 23°09'31.4105" (Δ = 0.62") and production `LAHIRI_ICRC` 23°09'30.3185" (Δ = 0.47"), so the original
wording ("every post-1985 row") would fail. SE-GEN 10.5 explains the outlier: "exactly the same value is given in
'Indian Ephemeris and Nautical Almanac' (IENA) 1965, thus in a publication from a time before precession IAU
1976 existed" — i.e. it is a pre-1985-model value reprinted in a post-1985 volume. Keep it only as an informational
row with tolerance 0.7".

Note: SE-GEN 10.5 lists the 1950 value with SE 2.09 as 23°09'31.2539"; SE 2.10.03 gives 23°09'31.2618" (Δ 0.008").

---

## 3. Rahu / Ketu (lunar nodes)

### 3.1 Definitions

- Mean node: `SE_MEAN_NODE` (10). SE-GEN 2.2.1: computed from Moshier's adjustment of ELP2000-85; plus
  corrections to cover DE431 range; "Estimated precision is 1 arcsec".
- True (osculating) node: `SE_TRUE_NODE` (11). SE-GEN 2.2.2.
- Ketu: `λ_Ketu = norm(λ_Rahu + 180)`, latitude 0, speed = speed of Rahu (same sign), for whichever node type is
  selected. (Geometric definition: descending node is opposite the ascending node on the ecliptic.)

### 3.2 Default

**DEFAULT `nodes.type = "mean"`.** Reasons: (a) the Siddhantic Rahu is the mean node — SS ch. 1 lists only a mean
revolution count for the Moon's node with no equation (exact verse number UNVERIFIED; SS 1.44 refers back to the
node/apsis revolutions); (b) Drik Panchang uses Mean Rahu/Ketu by default, switchable to True (search-result
snippet of drikpanchang.com planetary-positions page; UNVERIFIED wording). Alternative `"true"` exists because
PyJHora (PYJH 4.7.0 notes) states that JHora was matched only after switching to true nodes — evidence that at
least some JHora configurations use true nodes (JHora factory default UNVERIFIED).

Setting `nodes.alwaysRetrograde` (default `true`): Rahu/Ketu are reported as retrograde (vakri) irrespective of
the sign of the speed. With mean nodes the speed is always negative (−0.052992°/day, COMPUTED); with true nodes
the speed changes sign (e.g. +0.015950°/day on 1990-01-01 0h UT), so this setting only matters for true nodes.
(App convention; classical citation UNVERIFIED.)

### 3.3 Magnitude and oracle checks (COMPUTED)

- `|true − mean|` over 20 000 random instants 1900–2100: max **1.9785°** (pyswisseph, `nodes_sun.py`).
- Mean node vs MEEUS ch. 22 polynomial `Ω = 125.04452 − 1934.136261 T + 0.0020708 T² + T³/450000`
  (T = (JD_TT − 2451545)/36525, mean equinox of date): max |Δ| = 0.326" when SE is called with `SEFLG_NONUT`;
  18.8" without `NONUT` (because the default SE mean node is referred to the true equinox, i.e. includes
  nutation). In sidereal mode SE adds `NONUT` and subtracts the mean ayanamsa, so the oracle formula is
  `λ_sid(mean node) = norm(Ω_Meeus − ayan_mean)`; tolerance 1.0".
- True node vs osculating node computed from DE440 geometric geocentric Moon state vector in the ecliptic of
  date (`h = r × v`, `Ω = atan2(h_x, −h_y)`, skyfield `ecliptic_frame`): max |Δ| = 0.04" (200 instants;
  `node_or.py`). Oracle tolerance 0.5".

### 3.4 Test vectors (COMPUTED, Lahiri, sidereal, pyswisseph = sweph to 1e-9°)

| JD_UT | Date 0h UT | Mean Rahu λ | Mean speed °/d | True Rahu λ | True speed °/d | Mean Ketu λ |
|---|---|---|---|---|---|---|
| 2415020.5 | 1900-01-01 | 236.695934 | −0.052992 | 237.802977 | −0.015244 | 56.695934 |
| 2433282.5 | 1950-01-01 | 348.954488 | −0.052992 | 349.403022 | −0.147276 | 168.954488 |
| 2440587.5 | 1970-01-01 | 321.847558 | −0.052992 | 320.620676 | −0.000796 | 141.847558 |
| 2447892.5 | 1990-01-01 | 294.740766 | −0.052992 | 293.139749 | +0.015950 | 114.740766 |
| 2451544.5 | 2000-01-01 | 101.213920 | −0.052992 | 100.126456 | −0.047573 | 281.213920 |
| 2460676.5 | 2025-01-01 | 337.290982 | −0.052992 | 336.670837 | −0.202314 | 157.290982 |
| 2451545.0 | 2000-01-01 12h | 101.187424 | −0.052992 | 100.100800 | −0.054779 | 281.187424 |

True-node station (speed sign change, COMPUTED bisection): 2023-02-27 07:54:53.9 UT, λ = 11.7027°, turning
retrograde.

---

## 4. Time: civil local time → UT1 / TT

### 4.1 Pipeline

```
input: civil date Y-M-D, time h:m:s (s integer 0..59), place {lat, lon, ianaZone}, timeMode
1. offset resolution (minutes east of UTC, may be fractional):
   timeMode = "zone" (default): candidates = resolveOffsets(ianaZone, wall)       // §4.2
        0 candidates  -> NONEXISTENT (DST/war-time gap): STOP, ask user (§4.3)
        2 candidates  -> AMBIGUOUS (overlap): STOP, ask user (§4.3)
        1 candidate   -> offset; if isLmtEra(zone, instant) -> §4.4
   timeMode = "fixedOffset": offset = user value (e.g. +5:53:20 Calcutta Time)
   timeMode = "lmt": offset = lon * 4 minutes (east positive)
2. utc = wall − offset  (as y,m,d,h,mi,sec in UTC; luxon/JS arithmetic in ms)
3. [jdTt, jdUt1] = sweph.utc_to_jd(y, m, d, h, mi, sec, SE_GREG_CAL)   // flag must be 0
4. planets: calc_ut(jdUt1, ...)  (equivalently calc(jdTt, ...));  houses/sunrise: jdUt1
5. store in chart file: input wall time, zone id, resolved offset, offset source, tzdata version
   (process.versions.tz), jdUt1, jdTt, deltaT = (jdTt − jdUt1)*86400
```

`swe_utc_to_jd` (SE-PRG 8.2) applies leap seconds (hard-coded) for UTC ≥ 1972 and returns UT1 via ΔT;
"For transformations between wall clock ... time and Julian Day numbers, these functions are more correct. The
difference is below 1 second." Before 1972 it treats the input as UT (COMPUTED: identical to `julday`).
Setting `time.jdConversion = "utcToJd" (default) | "julday"` (`julday` = legacy behaviour of most astrology
software: treats civil UTC as UT1; differs by |DUT1| < 0.9 s ⇒ Moon ≤ 0.5", Ascendant ≤ ~14").

ΔT is SE's internal model (SE-PRG 9; for 2.10.04: "Stephenson, Morrison and Hohenkerk 2016 with the addendum
2020; table ... predictions until 2033", SE-PRG 28.3). No user override in normal mode.

Gregorian calendar throughout (app range 1800–2399 is entirely Gregorian).

### 4.2 Offset resolution with luxon (IANA history)

luxon `IANAZone.offset(ts)` returns minutes (fractional for LMT/HMT/MMT). Algorithm (tested, `tz.cjs`):

```
resolveOffsets(zoneName, Y,M,D,h,mi,s):
  z    = IANAZone.create(zoneName)                 // must be valid, else error
  wall = Date.UTC(Y, M-1, D, h, mi, s)            // wall clock read as if it were UTC (ms)
  cands = { z.offset(wall + k*3600000) : k in -36..36 }       // all offsets in play near that date
  sols  = [ o in cands where z.offset(wall − o*60000) == o ]   // self-consistent offsets
  return sols sorted descending (earlier interpretation first)
```

Do NOT rely on `DateTime.fromObject({...},{zone})` alone: luxon silently shifts a gap time forward and picks one
side of an overlap (COMPUTED: America/New_York 2021-11-07 01:30 → luxon chose −300; Asia/Kolkata 1941-10-01
00:30 (gap) → luxon returned 1941-09-30T19:00Z).

tz data version: luxon uses the runtime's ICU (`Intl`). Node 25.8.1 reports tz 2026a; Electron ships its own ICU,
so the engine records `process.versions.tz` in every saved chart and the test-suite asserts the Asia/Kolkata
vectors below in BOTH Node (vitest) and Electron main process.

### 4.3 Nonexistent and ambiguous local times (must be surfaced)

- Nonexistent (gap): show "This local time did not occur in <zone> on <date> (clocks jumped from A to B)". Offer
  the two interpretations: `utc = wall − offsetBefore` and `utc = wall − offsetAfter`, plus "enter UTC offset".
  No default is applied silently.
- Ambiguous (overlap): show both candidate UTC instants with their offsets (e.g. "+06:30 (war time)" / "+05:30
  (IST)"). User must choose; the choice is stored in the chart file (`offsetChoice`).
- Setting `time.ambiguityResolution` is fixed to `"ask"`; batch/CLI tools may pass `"earlier" | "later"`
  explicitly.

### 4.4 LMT for pre-standard-time dates

IANA zones begin with an LMT line computed for the zone's reference city (Asia/Kolkata: 5:53:28 = Kolkata), not
for the birthplace. Rule:

```
isLmtEra(z, utcMs) = ( z.offset(utcMs) == z.offset(Date.UTC(1600,0,1)) )
```

(COMPUTED: true for Asia/Kolkata 1850 (353.4667 min) and Asia/Kathmandu 1900; false for Asia/Kolkata 1880 (MMT,
321.1667) and 1950.) If true and `time.lmtPolicy = "birthplaceLongitude"` (DEFAULT), replace the offset by
`lon × 4 min` (east positive) and show "Local Mean Time of birthplace used". Alternative `"zoneLmt"` keeps the IANA
city LMT. Default reason: before standard time, clocks showed local mean (or apparent) time of the place itself;
the zone's LMT belongs to another meridian. (Whether historical Indian records used mean or apparent solar time is
UNVERIFIED; the app offers `fixedOffset` for user correction.)

> **Superseded in part:** Review log changes 8 and 9 add a `hasLmtLine` condition to `isLmtEra` and define how gaps,
> overlaps and the panchanga's civil-day offset use the birthplace LMT.

### 4.5 India-specific history (Asia/Kolkata coverage)

IANA `Zone Asia/Kolkata` (verbatim, IANA):

| Offset | Abbrev | Until (local) | Note (IANA comments) |
|---|---|---|---|
| +5:53:28 | LMT | 1854-06-28 | Kolkata |
| +5:53:20 | HMT | 1870 | "Howrah Mean Time?" |
| +5:21:10 | MMT | 1906-01-01 | Madras local time (railway time used 1870–1941) |
| +5:30 | IST | 1941-10 | |
| +6:30 (5:30 + 1:00) | %z | 1942-05-15 | from Shanks, "our only (and dubious) source for the 1941-1945 data" |
| +5:30 | IST | 1942-09 | |
| +6:30 | %z | 1945-10-15 | war time |
| +5:30 | IST | — | |

Transitions observed in system tzdata 2026f (`zdump`) and reproduced by luxon/Node ICU tz 2026a:
1941-10-01 00:00 → 01:00 (gap), 1942-05-15 00:00 → 1942-05-14 23:00 (overlap), 1942-09-01 00:00 → 01:00 (gap),
1945-10-15 00:00 → 1945-10-14 23:00 (overlap).

Known gaps in IANA coverage (must trigger an informational warning for Indian places before 1956):

- Calcutta Time +5:53:20 "officially maintained as a separate time zone until 1948" and Bombay Time +4:51
  "until 1955" (WP-TII; secondary). IANA deliberately models railway time instead: "Railway time is more
  appropriate for our purposes ... So, use railway time for 1870-1941" (IANA). A birth recorded in Bombay civil
  time in 1950 would be off by 39 minutes if Asia/Kolkata were applied blindly.
- WP-TII gives war time only 1942-09-01 to 1945-10-15; IANA additionally has 1941-10-01 to 1942-05-15 (Shanks,
  marked dubious by IANA). UNVERIFIED which is correct.
- WP-TII mentions brief DST in 1962, 1965, 1971 "[citation needed]"; IANA has none. UNVERIFIED.
- Places now in Pakistan/Bangladesh use Asia/Karachi / Asia/Dhaka with different histories (e.g. Asia/Karachi
  has no 1941-42 war time; Asia/Dhaka uses +6:30 from 1941-10-01 to 1942-05-15 as standard time (`isdst=0`)).

Setting `time.indiaHistoricalWarning` (default `true`): for zones Asia/Kolkata, Asia/Karachi, Asia/Dhaka,
Asia/Colombo and dates < 1956-01-01, display the resolved offset and offer Calcutta (+5:53:20), Bombay (+4:51:00),
Madras (+5:21:10), IST (+5:30), war time (+6:30) and LMT as one-click `fixedOffset` alternatives.

### 4.6 Test vectors (COMPUTED, luxon 3.7.2 on Node 25.8.1 ICU tz 2026a; `tz.cjs`, `tz2.cjs`)

| Zone | Wall time | Result | UTC instant(s) | Note |
|---|---|---|---|---|
| America/New_York | 2021-03-14 02:30 | NONEXISTENT | — | luxon default would give 07:30Z (−4:00) |
| America/New_York | 2021-11-07 01:30 | AMBIGUOUS | 05:30Z (−4:00), 06:30Z (−5:00) | luxon default 06:30Z |
| Asia/Kolkata | 1941-10-01 00:30 | NONEXISTENT | — | luxon default 1941-09-30T19:00Z (+6:30) |
| Asia/Kolkata | 1942-05-14 23:30 | AMBIGUOUS | 1942-05-14T17:00Z (+6:30), 18:00Z (+5:30) | |
| Asia/Kolkata | 1942-09-01 00:15 | NONEXISTENT | — | luxon default 1942-08-31T18:45Z |
| Asia/Kolkata | 1945-10-14 23:30 | AMBIGUOUS | 1945-10-14T17:00Z (+6:30), 18:00Z (+5:30) | |
| Asia/Kolkata | 1900-01-01 12:00 | single (MMT +5:21:10, 321.1667 min) | 1900-01-01T06:38:50Z | not LMT era |
| Asia/Kolkata | 1850-01-01 12:00 | single, LMT era (+5:53:28) | 1850-01-01T06:06:32Z with `zoneLmt` | with default `birthplaceLongitude` the birthplace longitude is used instead |
| Asia/Kolkata | 1947-08-15 00:00 | single +5:30 | 1947-08-14T18:30Z | |
| Asia/Kolkata | 2000-01-01 00:00 | single +5:30 | 1999-12-31T18:30Z | |
| Europe/London | 1996-03-31 01:30 | NONEXISTENT | — | |
| Europe/London | 1996-10-27 01:30 | AMBIGUOUS | 00:30Z (+1:00), 01:30Z (0:00) | |
| LMT example: Pune lon 73.8567 E, 1850-01-01 12:00 LMT | | offset = 73.8567×4 = 295.4268 min = +4:55:25.6 | 1850-01-01T07:04:34.4Z | `timeMode="lmt"` |

`utc_to_jd` vectors (COMPUTED, sweph 2.10.04, `n7.cjs`; columns: jdTt, jdUt1, (jdUt1 − julday)·86400 s, ΔT s):

| UTC input | jdTt | jdUt1 | UT1 − julday (s) | ΔT (s) |
|---|---|---|---|---|
| 1950-01-01 00:00:00 | 2433282.500334865 | 2433282.5 | 0.000 | 28.932 |
| 1971-12-31 23:59:59 | 2441317.500477199 | 2441317.499988426 | 0.000 | 42.230 |
| 1972-01-01 00:00:00 | 2441317.5004882407 | 2441317.4999994677 | −0.046 | 42.230 |
| 2000-01-01 00:00:00 | 2451544.5007428704 | 2451544.5000041146 | +0.355 | 63.829 |
| 2016-12-31 23:59:60 (leap second) | 2457754.500789167 | 2457754.4999952596 | −0.410 | 68.594 |
| 2017-01-01 00:00:00 | 2457754.500800741 | 2457754.5000068336 | +0.590 | 68.594 |
| 2025-01-01 00:00:00 | 2460676.500800741 | 2460676.5000005383 | +0.047 | 69.138 |

ΔT model comparison (COMPUTED, `deltat(julday(Y,1,1,0))`, seconds):

| Year | sweph 2.10.04 | pyswisseph 2.10.03 | skyfield (builtin) |
|---|---|---|---|
| 1850 | 9.456 | 9.403 | 9.339 |
| 1900 | −1.944 | −1.953 | −1.975 |
| 1950 | 28.932 | 28.932 | 28.932 |
| 2000 | 63.828 | 63.828 | 63.829 |
| 2020 | 69.361 | 69.361 | 69.361 |
| 2025 | 69.137 | 69.000 | 69.138 |
| 2050 | 75.381 | 74.581 | 71.443 |
| 2100 | 93.477 | 93.182 | 95.927 |

Consequence for cross-checks: libraries disagree on ΔT by up to 3.9 s in the table above (2050: sweph 75.381 s
vs skyfield 71.443 s; REVIEW correction of the original "3.4 s (2100)", which the table itself contradicts;
re-COMPUTED `rev_core/v6.py`) ⇒ Moon up to ≈ 2.2". All position
oracle comparisons MUST be done at the same JD_TT exported by the TS engine (§8). ΔT itself is regression-tested
only against sweph 2.10.04 (tolerance 1e-6 s) and sanity-checked against skyfield (|Δ| < 0.2 s for 1900–2025).

---

## 5. Lagna (Ascendant) and houses

### 5.1 Lagna

```
r = sweph.houses_ex2(jdUt1, SEFLG_SIDEREAL, lat, lon, 'W')     // any hsys gives the same ascmc
lagna = r.data.points[0]   // SE_ASC, sidereal
mc    = r.data.points[1]   // SE_MC, sidereal
lagnaSign = signIndex(lagna)
```

East longitude positive, north latitude positive (SE-PRG 14.2). SE always places the Ascendant on the eastern
horizon, also beyond the polar circles (SE-GEN 6.4).

Independent oracle formula (used by the Python checker; matches SE to < 0.005" in all vectors below):
`ARMC = GAST·15 + lon`; `ε` = true obliquity; `asc_trop = atan2(cos ARMC, −(sin ARMC·cos ε + tan φ·sin ε))`;
`lagna = norm(asc_trop − ayan_true)`.

Sensitivity: the Lagna moves ~0.25°/min of time on average (up to ~2× at high latitude); a 1 s time error moves
it ≈ 15".

### 5.2 Rasi chart houses = whole sign (DEFAULT, fixed)

```
houseOf(body) = ((signIndex(body) − signIndex(lagna) + 12) mod 12) + 1
```

Reason: in Parashari practice every divisional chart (D1 included) is a chart of signs: BPHS assigns each
longitude to a sign in every varga (BPHS-G Ch. 6 "The Sixteen Divisions of a Rasi"), and bhavas of a varga are
counted sign by sign from its lagna sign. SE's `'W'` system returns cusp_k = 30·(signIndex(lagna)+k−1) and is
used only for display.

### 5.3 Bhava (house-division) systems — `houses.bhavaSystem`

| Value | Definition | SE call | Source |
|---|---|---|---|
| `sripati` (DEFAULT for Bhava/Chalit charts) | Madhya of bhava 1 = Lagna, bhava 10 = MC; quadrants trisected along the ecliptic to obtain the other madhyas (Porphyry); sandhi (start of bhava k) = midpoint of madhya(k−1) and madhya(k) | `hsys='S'` returns the SANDHIS | SE-GEN 6.2.6.2 ("Sripati Houses ... a traditional Indian house system. In a first step, Porphyry houses are calculated. The cusps of each new house will be the midpoint between the last and the current"); BPHS-S notes to Ch. 5 treat the Lagna degree as the centre of bhava 1 and the bhava sandhi as its end. A BPHS verse prescribing the trisection is UNVERIFIED (not found in BPHS-S/BPHS-G texts searched). |
| `equalMadhya` | madhya_k = norm(lagna + 30(k−1)); sandhi_k = norm(madhya_k − 15) | compute directly | BPHS-S notes Ch. 5 ("If a planet is ahead of the Bhava sphuta ... but within 15°") |
| `placidus` (KP) | Placidus cusps = START of house | `hsys='P'` | Krishnamurti Paddhati practice (KP Reader; page UNVERIFIED) |
| `porphyry` | Porphyry cusps = START of house | `hsys='O'` | SE-GEN 6.2.6.1 |

Sripati algorithm (normative; the engine must implement it directly AND assert equality with SE `'S'` to 1e-9°):

```
A = lagna, M = mc, I = norm(M+180), D = norm(A+180)
d1 = arc(M -> A);  madhya[10]=M; madhya[11]=norm(M+d1/3); madhya[12]=norm(M+2*d1/3)
d2 = arc(A -> I);  madhya[1]=A;  madhya[2]=norm(A+d2/3);  madhya[3]=norm(A+2*d2/3)
madhya[4]=I; madhya[5]=norm(madhya[11]+180); madhya[6]=norm(madhya[12]+180)
madhya[7]=D; madhya[8]=norm(madhya[2]+180);  madhya[9]=norm(madhya[3]+180)
sandhi[k] = norm(madhya[k-1] + arc(madhya[k-1] -> madhya[k]) / 2)     (k-1 taken cyclically, madhya[0]=madhya[12])
bhavaOf(lon) = k such that arc(sandhi[k] -> lon) < arc(sandhi[k] -> sandhi[k+1])   // start inclusive, end exclusive
```

For `placidus`/`porphyry` the same `bhavaOf` is used with `sandhi[k] = cusp[k]` (cusp = start).

Bhava Chalit chart: planets placed in the bhava returned by `bhavaOf` under `houses.bhavaSystem` (default
`sripati`), drawn in sign-chart form. Setting `houses.chalitSystem` (default = `houses.bhavaSystem`).
JHora's default Chalit construction is UNVERIFIED.

KP mode (`settings.kp.enabled`): ayanamsa `KRISHNAMURTI` (5) and `placidus` cusps; this is a preset, each value
remains individually overridable.

### 5.4 High-latitude behaviour

SE-PRG 14 / SE-GEN 6.4: "Placidus and Koch house cusps as well as Gauquelin sectors cannot be computed beyond the
polar circle. In such cases, swe_houses() switches to Porphyry houses ... and returns the error code ERR."
COMPUTED (sweph 2.10.04): Tromsø (69.6492 N, 18.9553 E) 2025-12-21 10:00 UT, `houses_ex2(..., 'P')` →
`flag = −1`, `error = "within polar circle, switched to Porphyry"`, cusps = Porphyry.

Engine rule: if `flag < 0` for any house call, set `houses.warning = r.error`; show the cusps only with the label
"Placidus undefined at this latitude — Porphyry shown". Whole-sign, Sripati and Lagna remain valid (Lagna always
defined by SE as the eastern ecliptic–horizon intersection). Beyond the polar circle the MC may lie below the
horizon and quadrant arcs can be very unequal (Tromsø: arc(MC→Asc) = 147.57°); no special handling beyond the
warning.

### 5.5 Test vectors (COMPUTED; Lahiri; pyswisseph `houses.py`, `asc.py`; identical in sweph 2.10.04)

Lagna and MC (sidereal) — independent formula agreed to < 0.005" in every row:

| # | Place | lat, lon | UT | jdUt | Lagna | sign | MC | true ayan |
|---|---|---|---|---|---|---|---|---|
| 1 | New Delhi | 28.6139, 77.2090 | 2000-01-01 06:00 | 2451544.75 | 332.464682 | 12 Pisces | 243.779090 | 23.853213 |
| 2 | Mumbai | 19.0760, 72.8777 | 1990-07-15 12:30 | 2448088.0208333 | 250.756783 | 9 Sagittarius | 170.913263 | 23.728760 |
| 3 | London | 51.5072, −0.1276 | 1985-03-21 00:00 | 2446145.5 | 218.550686 | 8 Scorpio | 154.529347 | 23.647005 |
| 4 | Sydney | −33.8688, 151.2093 | 2010-10-10 03:00 | 2455479.625 | 289.923934 | 10 Capricorn | 193.160205 | 24.012018 |
| 5 | Equator/Greenwich | 0, 0 | 2024-06-01 18:00 | 2460463.25 | 227.999371 | 8 Scorpio | 134.921478 | 24.196942 |
| 6 | Chennai | 13.0827, 80.2707 | 1947-08-14 18:30 | 2432412.2708333 | 33.997523 | 2 Taurus | 294.536607 | 23.121821 |
| 7 | Kolkata | 22.5726, 88.3639 | 1975-11-30 23:45 | — | 214.060093 | 8 Scorpio | 128.306787 | 23.524079 |
| 8 | New York | 40.7128, −74.0060 | 2001-09-11 12:45 | — | 170.273977 | 6 Virgo | 82.581030 | 23.876044 |
| 9 | Reykjavik | 64.1466, −21.9426 | 1960-06-21 00:00 | — | 250.410031 | 9 Sagittarius | 225.650894 | 23.304030 |
| 10 | Ujjain | 23.1765, 75.7683 | 1900-01-01 00:00 | 2415020.5 | 234.274610 | 8 Scorpio | 153.128525 | 22.465373 |
| 11 | Tromsø | 69.6492, 18.9553 | 2025-12-21 10:00 | 2461030.9166667 | 23.405377 | 1 Aries | 235.838386 | — |

Sripati sandhis (start of bhava 1..12), SE `'S'`:

| # | sandhi[1..12] |
|---|---|
| 1 | 317.6837, 347.6837, 18.1219, 48.5600, 78.5600, 108.1219, 137.6837, 167.6837, 198.1219, 228.5600, 258.5600, 288.1219 |
| 2 | 237.4495, 267.4495, 300.8350, 334.2205, 4.2205, 30.8350, 57.4495, 87.4495, 120.8350, 154.2205, 184.2205, 210.8350 |
| 3 | 207.8805, 237.8805, 276.5400, 315.1996, 345.1996, 6.5400, 27.8805, 57.8805, 96.5400, 135.1996, 165.1996, 186.5400 |
| 4 | 273.7966, 303.7966, 331.5421, 359.2875, 29.2875, 61.5421, 93.7966, 123.7966, 151.5421, 179.2875, 209.2875, 241.5421 |
| 5 | 212.4864, 242.4864, 271.4604, 300.4345, 330.4345, 1.4604, 32.4864, 62.4864, 91.4604, 120.4345, 150.4345, 181.4604 |
| 11 | 358.8109, 28.8109, 39.6219, 50.4329, 80.4329, 129.6219, 178.8109, 208.8109, 219.6219, 230.4329, 260.4329, 309.6219 |

Hand check of #1: d1 = arc(243.7791→332.4647) = 88.6856; madhya11 = 273.3410, madhya12 = 302.9028;
sandhi1 = 302.9028 + (332.4647 − 302.9028)/2 = 317.6837 ✓.

Placidus cusps (start of house) `'P'`:

| # | cusp[1..12] |
|---|---|
| 1 | 332.4647, 10.6664, 39.5853, 63.7791, 87.6471, 115.5427, 152.4647, 190.6664, 219.5853, 243.7791, 267.6471, 295.5427 |
| 3 | 218.5507, 252.2787, 295.6820, 334.5293, 2.2897, 22.4210, 38.5507, 72.2787, 115.6820, 154.5293, 182.2897, 202.4210 |
| 11 | ERROR flag −1 "within polar circle, switched to Porphyry"; returned Porphyry: 23.4054, 34.2164, 45.0274, 55.8384, 105.0274, 154.2164, 203.4054, 214.2164, 225.0274, 235.8384, 285.0274, 334.2164 |

Whole-sign cusps #1: 330, 0, 30, …, 300 (Lagna in Pisces ⇒ house 1 = Pisces).
Whole-sign house test: Lagna 332.464682 (Pisces); Sun 256.006011 (Sagittarius, 2000-01-01 0h) ⇒ house
((8 − 11 + 12) mod 12) + 1 = 10.

---

## 6. Sunrise, sunset and the Hindu day

### 6.1 Definitions and variants

| Setting value `sunrise.definition` | Meaning | SE `rsmi` bits | Source |
|---|---|---|---|
| `hinduGeometric` (DEFAULT) | centre of the Sun's disc on the horizon, no refraction, geocentric position, ecliptic latitude ignored | `SE_BIT_HINDU_RISING` (= 896 = `DISC_CENTER` 256 \| `NO_REFRACTION` 512 \| `GEOCTR_NO_ECL_LAT` 128) | SE-PRG 7.12.1: "Hindu astrology and Hindu calendars ... consider the Sun as rising or setting, when the center of the solar disk is exactly at the horizon. In addition, the Hindu method ignores atmospheric refraction. Moreover, the geocentric rather than topocentric position is used". DRIK-FAQ Q.2: "Hindu Sunrise and Sunset ignores refraction"; "centre of Earth and Sun should align to eastern horizon". |
| `discCentreRefracted` | centre of disc on the apparent horizon, with refraction | `SE_BIT_DISC_CENTER` | DRIK-SR "Middle Limb" option (verified numerically below). PB reports JHora uses disc-centre sunrise (refraction not stated). |
| `upperLimbRefracted` | upper limb on the apparent horizon, with refraction (astronomical sunrise) | 0 | SE-PRG 7.12.1 (astronomical definition, SE default); DRIK-SR: "Drik Panchang uses upper edge of sun along with refraction" (Drik's site default). |

Default reason: it is the only definition both SE and Drik Panchang explicitly call the *Hindu* sunrise, it agrees
with the Siddhantic geometric model (SS has no refraction correction; SS 1.36 reckons civil days "from rising to
rising of the sun"), and it depends on no atmospheric parameters, so the Python oracle reproduces it exactly.
JHora's default is UNVERIFIED and the secondary evidence conflicts: PYJH notes "`_rise_flags` changed to
`swe.BIT_HINDU_RISING`" (in a release that aimed to match JHora), while PB says JHora uses the disc-centre sunrise
and that upper-edge and disc-centre sunrises are "about 1.1 to 1.4 minutes apart across India" — a gap that
matches `discCentreRefracted` (1.10–1.38 min in the table below) rather than `hinduGeometric` (3.39–4.24 min).

Other parameters: `sunrise.pressureHPa = 1013.25`, `sunrise.temperatureC = 15` (used only by the refracted
variants), `sunrise.useElevation = false` (geopos altitude 0; Drik Panchang also excludes elevation by default,
DRIK-SR). The CRC report discusses sunrise vs refraction only historically (CRC p. 225–226: upper limb appears
"about 4½ minutes before the centre of the sun is due on the horizon" at latitude 32°); the definition used by
Rashtriya Panchang tables is UNVERIFIED.

> **Addition:** Review log change 11 defines what `sunrise.useElevation = true` does (horizon dip).

### 6.2 Algorithm

```
riseFlags = { hinduGeometric: SE_CALC_RISE|SE_BIT_HINDU_RISING, discCentreRefracted: SE_CALC_RISE|SE_BIT_DISC_CENTER,
              upperLimbRefracted: SE_CALC_RISE }    (set: replace SE_CALC_RISE by SE_CALC_SET)
nextRise(jdStartUt) = sweph.rise_trans(jdStartUt, SE_SUN, null, SEFLG_SWIEPH, riseFlags, [lon, lat, alt], P, T)
   r.flag == 0  -> if r.error non-empty ("not found"/"Moshier"): throw EphemerisError   // §1.3: silent Moshier
                   assert jdStartUt and r.data inside the usable range (§1.3)
                   r.data = JD_UT of event
   r.flag == -2 -> circumpolar (no rise/set: polar day or night) -> return NONE
   r.flag == -1 -> error -> throw
sunriseOnCivilDate(Y,M,D, place):
   jd0 = julday(Y,M,D,0,GREG) − lon/360           // local mean midnight (SE-PRG 7.12.1 example)
   return nextRise(jd0)
sunriseBefore(jdUt):                               // the sunrise that starts the Hindu day containing jdUt
   r = nextRise(jdUt − 1.0)
   if r is NONE: return NONE
   if r > jdUt: r = nextRise(jdUt − 2.0)           // birth before today's sunrise -> previous day's sunrise
   while (n = nextRise(r + 1e-4)) not NONE and n <= jdUt: r = n
   return r
```

> **Search starts superseded:** Review log change 7 replaces the search starts above (`jd0`, `jdUt − 1`,
> `jdUt − 2`, `r + 1e-4`) with one canonical start per local-mean day. The events selected are the same.

Vara (weekday) of an instant = weekday of the civil date (local mean time) of `sunriseBefore(jdUt)`:

```
weekday(jdUtSunrise, lon) = (floor(jdUtSunrise + 0.5 + lon/360) + 1) mod 7      // 0 = Sunday ... 6 = Saturday
```

(Check: JD 2451545.0 → (2451545 + 1) mod 7 = 6 = Saturday = 2000-01-01 ✓. Note SE `day_of_week` uses 0 = Monday;
do not mix conventions.) Sources: the day runs sunrise to sunrise (SS 1.36; BPHS-G Ch. 27 Hora Bala: "Each day
from sunrise to sunrise is divided into 24 ... Horas ... The first Hora of the day is ruled by the Lord of the week
day"). Consequently a birth between local midnight and sunrise belongs to the previous vara.

> **Superseded:** Review log change 10 replaces this formula with the window-based vara plus the date-line shift
> (also used by `sunriseOnCivilDate`).

Polar case: if `sunriseBefore` is NONE, vara/hora/ghati-based quantities are UNDEFINED; the UI must say so and the
dependent modules must not fall back silently. Setting `sunrise.polarFallback = "none"` (default; alternatives are
out of scope).

### 6.3 Test vectors (COMPUTED, pyswisseph `nodes_sun.py`, `vec.py`; P = 1013.25 hPa, T = 15 °C, alt 0)

Differences between definitions (minutes after upper-limb sunrise):

| Place | Date | upper+refr (UT) | centre+refr | hindu (centre, no refr) |
|---|---|---|---|---|
| Ujjain 23.1765N 75.7683E | 2025-01-01 | 01:38:17.44 | +1.30 | +3.98 |
| Ujjain | 2025-03-21 | 01:00:05.15 | +1.16 | +3.59 |
| Ujjain | 2025-06-21 | 00:11:55.72 | +1.27 | +3.96 |
| Ujjain | 2025-12-21 | 01:33:41.10 | +1.30 | +3.99 |
| New Delhi 28.6139N 77.2090E | 2025-01-01 | 01:43:58.22 | +1.37 | +4.21 |
| New Delhi | 2025-06-21 | 2025-06-20 23:53:59.39 | +1.35 | +4.20 |
| Chennai 13.0827N 80.2707E | 2025-03-21 | 00:42:29.52 | +1.10 | +3.39 |
| London 51.5072N 0.1276W | 2025-06-21 | 03:43:13.82 | +2.23 | +6.92 |
| Tromsø 69.6492N | 2025-03-21 | 04:38:21.38 | +3.07 | +9.46 |
| Tromsø | 2025-01-01, 2025-06-21, 2025-12-21 | NONE (flag −2, circumpolar) | NONE | NONE |

PUBLISHED cross-check (DRIK-SR, New Delhi, 2025-01-01, values in IST, rounded to the minute by Drik):

| Drik label | Drik sunrise | SE (this spec) | Drik sunset | SE |
|---|---|---|---|---|
| Edge (default) | 07:14 | upperLimbRefracted 07:13:58.2 | 17:36 | 17:35:36.5 |
| Middle Limb | 07:15 | discCentreRefracted 07:15:20.7 | 17:34 | 17:34:14.1 |
| — | — | hinduGeometric 07:18:10.6 | — | 17:31:24.2 |

This shows Drik's displayed "Middle Limb" includes refraction although DRIK-FAQ's prose definition excludes it.

Hindu sunrise/sunset (default definition), local = standard offset shown (no DST), weekday 0 = Sunday:

| Place | Date | Hindu sunrise UT | local | JD_UT | Hindu sunset local | Vara |
|---|---|---|---|---|---|---|
| Ujjain (+5:30) | 2025-01-01 | 01:42:16.0 | 07:12:16.0 | 2460676.571019 | 17:48:49.4 | 3 Wed |
| Ujjain | 2025-06-21 | 00:15:53.5 | 05:45:53.5 | 2460847.511036 | 19:11:35.0 | 6 Sat |
| New Delhi (+5:30) | 2025-01-01 | 01:48:10.6 | 07:18:10.6 | 2460676.575123 | 17:31:24.2 | 3 |
| New Delhi | 2025-06-21 | 2025-06-20 23:58:11.4 | 05:28:11.4 | 2460847.498743 | 19:17:45.5 | 6 |
| Chennai (+5:30) | 2025-01-01 | 01:05:01.1 | 06:35:01.1 | 2460676.545152 | 17:50:00.5 | 3 |
| Chennai | 2025-06-21 | 00:17:32.3 | 05:47:32.3 | 2460847.512180 | 18:33:54.8 | 6 |
| Kolkata (+5:30) | 2025-01-01 | 00:50:38.8 | 06:20:38.8 | 2460676.535171 | 16:59:38.6 | 3 |
| Kolkata | 2025-06-21 | 2025-06-20 23:26:45.4 | 04:56:45.4 | 2460847.476915 | 18:19:56.3 | 6 |
| London (+0) | 2025-01-01 | 08:12:56.5 | 08:12:56.5 | 2460676.842321 | 15:55:37.9 | 3 |
| London | 2025-06-21 | 03:50:09.0 | 03:50:09.0 (UT) | 2460847.659826 | 20:14:34.4 (UT) | 6 |
| New York (−5) | 2025-01-01 | 12:25:12.5 | 07:25:12.5 | 2460677.017505 | 16:34:32.3 | 3 |
| Sydney (+10) | 2025-01-01 | 2024-12-31 18:52:14.4 | 04:52:14.4 | 2460676.286278 | 19:04:53.0 | 3 |
| Sydney | 2025-06-21 | 2025-06-20 21:04:33.0 | 07:04:33.0 | 2460847.378160 | 16:49:18.4 | 6 |

Vara edge case (COMPUTED with the §6.2 algorithm): New Delhi, 2025-01-01 07:00 IST (01:30 UT, before the
07:18:10.6 Hindu sunrise) ⇒ `sunriseBefore` = JD_UT 2460675.574938 (2024-12-31 01:47:54.7 UT) ⇒ Vara = 2 Tuesday,
although the civil weekday is Wednesday.

Oracle agreement (COMPUTED `sr_or.py`, skyfield `almanac.risings_and_settings` with horizon 0°, radius 0 for
Hindu): max |SE − skyfield| = 1.30 s (Hindu; residual from geocentric/no-latitude vs topocentric), 3.46 s
(centre + fixed 34'), 5.73 s (upper limb + fixed 34' + 16'), over 4 places × 6 dates (1950–2099).

---

## 7. Motion, retrogression, combustion, declination, planetary war

### 7.1 Speed and retrogression

- Speed = `calc_ut(..., SEFLG_SWIEPH|SEFLG_SPEED|SEFLG_SIDEREAL).data[3]` (°/day, sidereal; differs from tropical
  speed by ~4.0e-5 °/day, §2.2). SE-GEN 2.1.3: "The precision of daily motion is now better than 0.002" for
  all planets".
- `retrograde = speed < 0` for Mercury, Venus, Mars, Jupiter, Saturn. Sun and Moon: never retrograde (speed always
  > 0; engine asserts this). Nodes: §3.2.
- Station instant: root of speed(t) = 0 by bisection on a bracket where the sign changes (tolerance 1 s).
- `stationary` label (app convention, no classical numeric source; BPHS-G Ch. 27 vv. 21-23 lists "Vikal (devoid of
  motion)" among eight motions without a threshold): `|speed| < motion.stationaryFraction × meanSpeed[planet]`,
  default fraction 0.05, meanSpeed (geocentric mean, °/day): Mercury 0.9856, Venus 0.9856, Mars 0.5240,
  Jupiter 0.0831, Saturn 0.0335 (UNVERIFIED as a classical rule; exposed as setting). The eight-fold chesta
  classification belongs to the strength spec.

Test vectors (COMPUTED, Lahiri sidereal, `motion.py`, `st2.py`):

| Body | Event | Instant (UT) | JD_UT | λ_sid |
|---|---|---|---|---|
| Mercury | station → R | 2024-04-01 22:13:42.2 | 2460402.42618 | 3.0242 |
| Mercury | station → D | 2024-04-25 12:54:52.8 | 2460426.03811 | 351.7860 |
| Venus | station → R | 2025-03-02 00:36:07.7 | 2460736.52509 | 346.6267 |
| Venus | station → D | 2025-04-13 01:02:40.9 | 2460778.54353 | 330.4146 |
| Mars | station → R | 2024-12-06 23:28:15.5 | 2460651.47796 | 101.9661 |
| Mars | station → D | 2025-02-24 02:07:17.1 | 2460730.58839 | 82.8064 |
| Jupiter | station → R | 2024-10-09 06:37:53.2 | 2460592.77631 | 57.1353 |
| Jupiter | station → D | 2025-02-04 09:53:53.3 | 2460710.91242 | 47.0703 |

J2000.0 (JD_UT 2451545.0) positions and speeds:

| Body | λ_sid | β | speed °/d | R? |
|---|---|---|---|---|
| Sun | 256.515696 | +0.000227 | +1.019394 | N |
| Moon | 199.470529 | +5.170741 | +12.021264 | N |
| Mercury | 248.036054 | −0.994829 | +1.556218 | N |
| Venus | 217.712566 | +2.066349 | +1.209003 | N |
| Mars | 304.110080 | −1.067785 | +0.775634 | N |
| Jupiter | 1.399865 | −1.262188 | +0.040721 | N |
| Saturn | 16.542441 | −2.444855 | −0.019985 | Y |
| Mean node | 101.187424 | 0 | −0.052992 | (Y) |
| True node | 100.100800 | 0 | −0.054779 | (Y) |

Full position vectors (Lahiri, sidereal, `R` = retrograde; COMPUTED `vec.py`):

| UT | Su | Mo | Ma | Me | Ju | Ve | Sa | Ra mean | Ra true |
|---|---|---|---|---|---|---|---|---|---|
| 1900-01-01 00:00 (2415020.5) | 257.687988 | 249.950959 | 261.402369 | 236.532397 | 218.670572 | 283.909067 | 245.251435 | 236.695934R | 237.802977R |
| 1947-08-14 18:30 (2432412.2708333) | 117.989017 | 93.983569 | 67.456238 | 103.674277 | 205.877686 | 112.561196 | 110.473051 | 35.069725R | 35.745807R |
| 1984-10-31 04:00 (2446004.6666667) | 194.272955 | 279.912321 | 264.812594 | 206.892310 | 255.056900 | 229.639595 | 204.101720 | 34.780875R | 33.976790 (direct) |
| 2000-01-01 00:00 (2451544.5) | 256.006011 | 193.440082 | 303.722266 | 247.258603 | 1.379926 | 217.108207 | 16.552661R | 101.213920R | 100.126456R |
| 2025-01-01 00:00 (2460676.5) | 256.607213 | 269.707182 | 97.711525R | 235.663580 | 49.009063R | 303.505711 | 320.317673 | 337.290982R | 336.670837R |
| 2099-12-31 12:00 (2488069.0) | 254.839828 | 125.161605 | 4.067605 | 261.940017 | 175.897675 | 294.214085 | 180.347284 | 325.708960R | 324.596232R |

### 7.2 Combustion (asta / moudhya)

Classical basis:

- SS 9.6–9.8 (heliacal setting distances): Jupiter 11, Saturn 15, Mars 17; Venus 8 ("setting in the west and the
  rising in the east", i.e. around inferior conjunction when retrograde) or 10 ("setting in the east and the
  rising in the west"); Mercury "twelve or fourteen degrees, according as he is retrograding or rapidly advancing".
  SS 10.1: Moon visible at 12° from the Sun. SS 9.9: planets are visible beyond these distances and invisible at
  less distances; Burgess: these are "degrees of time (kālāṃśas)", i.e. distances in oblique ascension, not
  ecliptic longitude; SS 9.16 converts them to ecliptic degrees.
- BPHS-S Ch. 7 vv. 28-29: a planet with "identical longitude in comparison to the Sun's will destroy the good
  effects" (rule of three toward the 7th from the Sun); Santhanam's notes give the table: Moon 12; Mars 17;
  Mercury 14 (direct) / 12 (R); Jupiter 11; Venus 10 / 8 (R); Saturn 15 or 16 (the OCR of the archive.org text is
  ambiguous for Saturn and Mars-R — UNVERIFIED reading); "Rahu and Ketu should not be treated as combust".

DEFAULT orbs (`combustion.orbs`), measured as `|signedDiff(λ_planet, λ_Sun)|` in sidereal ecliptic longitude:

| Planet | direct | retrograde |
|---|---|---|
| Moon | 12 | — |
| Mars | 17 | 17 |
| Mercury | 14 | 12 |
| Jupiter | 11 | 11 |
| Venus | 10 | 8 |
| Saturn | 15 | 15 |
| Rahu, Ketu, Sun | never combust | never combust |

Rule: `combust = d < orb` (strict; SS 9.9 "at less distances they become invisible", equality = visible).
`combustion.useRetrogradeOrbs` (default `true`) selects the R column by the current retrograde flag.

REVIEW note: the R column only matters for Mercury and Venus. Mars, Jupiter and Saturn are retrograde only
around opposition (elongation from the Sun far above 17°; e.g. Mars R on 2025-01-10 at d = 171.35°, §7.2 vectors),
so their R orbs can never trigger. This is why the uncertain Santhanam OCR reading for Mars-R (the archive.org
OCR shows "17° \ 8°" in the Mars row, re-read by the reviewer in `dl/s1.txt` around the Ch. 7 vv. 28-29 notes) has
no computational effect; the Saturn reading ("16 c 16°" in the OCR) does matter and stays a setting.
SS 9.6 (Burgess, re-checked at swaveda.com) gives Saturn **15**, Jupiter 11, Mars 17; SS 9.7 Venus 8 (west-setting /
east-rising, i.e. near inferior conjunction) and 10; SS 9.8 Mercury 12 or 14; SS 10.1 Moon 12 — confirmed.

Alternatives:
- `combustion.measure = "longitude"` (DEFAULT; mainstream software practice — that JHora uses longitude is
  UNVERIFIED) or `"kalamsha"` (SS/Burgess): distance in oblique ascension at the birthplace:
  `OA(x) = RA(x) − asin(tan φ · tan δ(x))` (rising side; use oblique descension `RA + asin(tan φ tan δ)` when both
  are on the western side), `d = |signedDiff(OA_planet, OA_sun)|`, compared with the same orbs. RA/δ from §1.2
  equatorial flags. Undefined when |tan φ tan δ| > 1 → fall back to `"longitude"` with a warning. This variant is
  provided for research; its exact Siddhantic procedure (SS 9.10–9.16, drkkarma) is UNVERIFIED in detail.
- `combustion.saturnOrb` 15 (default, SS 9.6) or 16 (possible Santhanam reading, UNVERIFIED).

Test vectors (COMPUTED, `motion.py`, `comb.py`; d = elongation in degrees):

| UT | Planet | d | R | combust? |
|---|---|---|---|---|
| 2024-04-11 00:00 | Mercury | 1.6558 | Y | yes (<12) |
| 2024-04-01 00:00 | Mercury | 15.4150 | N | no (≥14) |
| 2024-04-04 05:04:42.6 | Mercury | 12.000000 (boundary) | Y | no (not < 12); 1 s later yes |
| 2025-03-23 00:00 | Venus | 0.0760 | Y | yes |
| 2025-03-23 00:00 | Mercury | 3.3659 | Y | yes |
| 2025-03-23 00:00 | Saturn | 9.2082 | N | yes (<15) |
| 2025-03-18 01:45:42.5 | Venus | 8.000000 (boundary) | Y | no; later (closer) yes |
| 2025-01-10 00:00 | Mercury | 17.7506 | N | no |
| 2025-01-10 00:00 | Mars | 171.3471 | Y | no |
| 2000-01-01 12:00 | Mercury | 8.4796 | N | yes |
| 2000-01-01 12:00 | Moon | 57.0452 | N | no |
| 2026-01-09 00:00 | Mars | 0.1204 | N | yes |
| 2026-01-09 00:00 | Venus | 0.5519 | N | yes |
| 2026-01-09 00:00 | Mercury | 7.6710 | N | yes |
| 2025-01-28 14:06:33.1 | Moon | 12.000000 (boundary, approaching new moon 2025-01-29 12:36 UT) | N | no; afterwards yes |

### 7.3 Declination

`δ = calc_ut(jdUt, ipl, SEFLG_SWIEPH|SEFLG_SPEED|SEFLG_EQUATORIAL).data[1]` (true equator of date; independent of
ayanamsa). Setting `declination.mode = "true"` (default; includes the body's ecliptic latitude) or
`"eclipticPoint"` (`δ = asin(sin ε · sin λ_trop)`, latitude ignored — the classical kranti of the longitude
point; which one a given strength rule requires is decided in the strength spec). Test values (COMPUTED,
pyswisseph, conjunction instants of §7.4): Jupiter −20.5137 / Saturn −20.4143 (2020-12-21 18:20:37 UT); Venus
+4.2317 / Jupiter +3.7808 (2023-03-02 05:35:54 UT); Mars −7.1855 / Saturn −7.5912 (2024-04-10 20:36:05 UT); Venus
−8.1181 / Saturn −8.4147 (2024-03-21 23:09:30 UT).

### 7.4 Planetary war (graha yuddha)

Definition (SS 7.1, 7.18–7.23; BPHS-G Ch. 27 v. 20 uses the result in Shadbala):

- Participants: only the five star-planets Mars, Mercury, Jupiter, Venus, Saturn (SS 7.1 "the star-planets";
  BPHS-S notes Ch. 11: "The luminaries do not enter into war"). Nodes excluded.
- Condition: `|signedDiff(λ_a, λ_b)| < grahaYuddha.maxSeparationDeg` (default **1.0**, SS 7.19 "the interval is less
  than a degree"; > 1° is a mere samāgama, SS 7.20). Strict `<`.
- Victor (`grahaYuddha.victorRule`):
  - `northernLatitude` (DEFAULT): the planet with the greater (more northern, algebraic) geocentric ecliptic
    latitude wins. Sources: SS 7.21 "One situated to the north, having brilliancy, large, is victor"; BPHS-S notes
    Ch. 11 citing C.G. Rajan: "The one with higher latitude is declared winner".
  - `lesserLongitude`: BPHS-S notes Ch. 11: "Normally, we are taught that ... the one with lesser longitude is
    declared winner" (modern teaching; at exactly equal longitude fall back to `northernLatitude`).
    REVIEW (boundary rule added): "lesser" is evaluated zodiacally, not numerically, so that a pair straddling
    0° Aries is handled: planet `a` has the lesser longitude iff `signedDiff(λ_a, λ_b) < 0`
    (e.g. λ_a = 359.8, λ_b = 0.3 ⇒ signedDiff = −0.5 ⇒ `a` wins, although 359.8 > 0.3 numerically).
  - `venusAlwaysWins` modifier (default `false`): Burgess's commentary on SS 7.23 "Venus is generally victor,
    whether situated to the north or to the south".
  Measurement plane (ecliptic latitude vs declination vs Burgess's secondary to the prime vertical) is
  UNVERIFIED; default uses ecliptic latitude because both cited rules are phrased in latitude. Brightness-based
  rules are out of scope.

Test vectors (COMPUTED `yud.py`, Lahiri; all pairs among Ma, Me, Ju, Ve, Sa with |Δλ| < 1°):

| UT | Pair: λ (β) | \|Δλ\| | War? | Victor (northernLatitude) | Victor (lesserLongitude) |
|---|---|---|---|---|---|
| 2020-12-21 00:00 | Ju 276.1726 (−0.4796) / Sa 276.2581 (−0.3778) | 0.0855 | yes | Saturn | Jupiter |
| 2023-03-02 00:00 | Ve 347.6827 (−0.6284) / Ju 347.9153 (−1.1080) | 0.2326 | yes | Venus | Venus |
| 2023-03-02 00:00 | Me 304.2082 (−2.1430) / Sa 305.1622 (−1.2755) | 0.9540 | yes | Saturn | Mercury |
| 2024-04-10 00:00 | Ma 319.8172 (−1.2476) / Sa 320.3930 (−1.6874) | 0.5758 | yes | Mars | Mars |
| 2024-03-21 12:00 | Ve 317.6728 (−1.3182) / Sa 318.1932 (−1.6476) | 0.5203 | yes | Venus | Venus |
| 2026-01-09 00:00 | Ve 265.0490 (−0.7895) / Ma 264.6175 (−0.9387) | 0.4315 | yes | Venus | Mars |
| 2000-01-01 00:00 | — | — | no pair within 1° | — | — |

Exact sidereal-longitude conjunctions (COMPUTED bisection): Jupiter–Saturn 2020-12-21 18:20:37.1 UT (λ 276.3407,
β −0.4803/−0.3785); Venus–Jupiter 2023-03-02 05:35:54.3 UT (λ 347.9677); Mars–Saturn 2024-04-10 20:36:05.1 UT
(λ 320.4843); Venus–Saturn 2024-03-21 23:09:30.1 UT (λ 318.2479).

---

## 8. Precision expectations and verification protocol

| Quantity | Engine vs pyswisseph (same JD_TT) | Engine vs JPL DE440 (skyfield) | Notes |
|---|---|---|---|
| Sun, planets (sidereal λ) | measured 0.000000" (300 instants); tolerance 1e-6° | measured max 0.0020" (Venus 0.0113" with pyswisseph sample); tolerance **0.05"** | GOALS.md requires < 1"; SE-GEN 2.1: compressed files agree with DE441 to 0.3–1.2 mas (planets) |
| Moon (sidereal λ) | 0.000000"; tol 1e-6° | measured max 0.0079"; tolerance **0.05"** | GOALS.md requires < 2"; SE-GEN: 1.7 mas vs DE441 |
| Same at the same UT (different ΔT models) | — | Moon up to 2.05", Mercury 0.30", Sun 0.15" (200 instants 1900–2100) | why comparisons MUST use identical JD_TT |
| Mean node | 1e-6° | MEEUS polynomial, NONUT: 0.33"; tol 1" | |
| True node | 1e-6° | osculating node from DE440 Moon: 0.04"; tol 0.5" | |
| Ayanamsa | 1e-9° (2.10.03 vs 2.10.04) | n/a (definition) | IAE tolerances §2.6 |
| Lagna/MC | 1e-6° | independent GAST formula: < 0.005"; tol 0.5" | same jdUt1 must be used |
| Sunrise (Hindu) | 0.01 s | skyfield geometric: 1.3 s; tol 3 s | refracted variants compared only with pyswisseph |
| ΔT | tol 1e-6 s vs sweph 2.10.04 | skyfield ±0.2 s for 1900–2025 | pyswisseph 2.10.03 differs (model update in 2.10.04) |

Oracle procedure for positions (COMPUTED reference implementation `jpl.py`, `jpl3.py`):

```
for each test instant: engine exports jdTt, jdUt1, ayanTrue = get_ayanamsa_ex(jdTt, SWIEPH)  (mode as set)
oracle: t = ts.tt_jd(jdTt); λ_trop = earth.at(t).observe(body).apparent().frame_latlon(ecliptic_frame)[1]
        bodies: sun, moon, mercury, venus, 'mars barycenter', 'jupiter barycenter', 'saturn barycenter'
        λ_sid_oracle = norm(λ_trop − ayanTrue);  compare with engine λ_sid via signedDiff
```

(skyfield `ecliptic_frame` = true ecliptic and equinox of date. SE Mars/Jupiter/Saturn are system barycentres
unless `SEFLG_CENTER_BODY` is set — matched by using the barycentre segments of de440s.)

Measured on 300 random TT instants 1900–2100, engine = sweph 2.10.04 (`n4.cjs` + `jpl3.py`): Sun 0.0018",
Moon 0.0074", Mercury 0.0019", Venus 0.0018", Mars 0.0017", Jupiter 0.0018", Saturn 0.0019" (max |Δ|).

---

## 9. Experiment scripts (throwaway, under `/private/tmp/claude-502/s/678853720157/scratchpad/research/`)

Python run as `venv/bin/python -I <script>`; Node scripts require `jyotish/node_modules/sweph` and `luxon`
by absolute path. All set `set_ephe_path(jyotish/resources/ephe)`.

| Script | What it does |
|---|---|
| `aya.py` | ayanamsa true/mean and Spica sidereal λ for 13 modes × 4 dates |
| `n2.cjs` | same ayanamsas + ΔT in sweph 2.10.04 |
| `sid.py`, `sid2.py` | SEFLG_SIDEREAL identity test (2000×10 cases); IAE/CRC reproductions with/without SIDBIT 8192 |
| `n3.cjs` | demonstrates stickiness of SIDBIT_PREC_ORIG |
| `jpl.py`, `jpl2.py`, `n4.cjs`+`jpl3.py` | JPL DE440 comparison at TT and at UT; Moshier error; ΔT table |
| `node_or.py`, `node2.py` | mean node vs Meeus; true node vs osculating DE440 node |
| `nodes_sun.py`, `vec.py`, `drik.py`, `sr_or.py` | node vectors; sunrise variants; Drik comparison; skyfield sunrise oracle |
| `houses.py`, `asc.py`, `n5.cjs` | cusps for W/O/S/P/E; Lagna with independent formula; Node API shapes, polar error |
| `motion.py`, `st2.py`, `comb.py`, `yud.py`, `sp.py`, `app.py` | speeds, stations, elongations, combustion boundaries, yuddha pairs, sidereal speed, apparent-position effects |
| `tz.cjs`, `tz2.cjs`, `n6.cjs`, `n7.cjs` | luxon gap/overlap detection, LMT-era detection, file-range probe, utc_to_jd |

Node API shapes observed (sweph 2.10.04): `calc_ut → {flag, error, data:[lon,lat,dist,lonSpd,latSpd,distSpd]}`;
`houses_ex2(jdUt, iflag, lat, lon, hsys) → {flag, error, data:{houses[12], points[8], housesSpeed, pointsSpeed}}`
(note: `houses` is 0-based, 12 entries); `rise_trans(jd, ipl, starname|null, epheflag, rsmi, [lon,lat,alt],
press, temp) → {flag, error, data: jd}`; `utc_to_jd(y,m,d,h,mi,s,greg) → {flag, error, data:[jdTt, jdUt1]}`;
`get_ayanamsa_ex_ut(jd, iflag) → {flag, error, data}`.

---

## 10. Settings summary

| Key | Default | Alternatives |
|---|---|---|
| `ayanamsa.mode` | `LAHIRI` (1) | §2.4 list, `USER` |
| `ayanamsa.display` | `true` | `mean` |
| `nodes.type` | `mean` | `true` |
| `nodes.alwaysRetrograde` | `true` | `false` |
| `positions.topocentric` | `false` | `true` |
| `time.mode` | `zone` | `fixedOffset`, `lmt` |
| `time.lmtPolicy` | `birthplaceLongitude` | `zoneLmt` |
| `time.ambiguityResolution` | `ask` (UI) | `earlier`, `later` (batch only) |
| `time.jdConversion` | `utcToJd` | `julday` |
| `time.indiaHistoricalWarning` | `true` | `false` |
| `houses.rasiChart` | `wholeSign` (fixed) | — |
| `houses.bhavaSystem` | `sripati` | `equalMadhya`, `placidus`, `porphyry` |
| `houses.chalitSystem` | = `houses.bhavaSystem` | same list |
| `kp.enabled` | `false` | `true` (preset: KRISHNAMURTI + placidus) |
| `sunrise.definition` | `hinduGeometric` | `discCentreRefracted`, `upperLimbRefracted` |
| `sunrise.pressureHPa` / `sunrise.temperatureC` | 1013.25 / 15 | any |
| `sunrise.useElevation` | `false` | `true` |
| `sunrise.polarFallback` | `none` | — |
| `motion.stationaryFraction` | 0.05 | any ≥ 0 |
| `combustion.measure` | `longitude` | `kalamsha` |
| `combustion.useRetrogradeOrbs` | `true` | `false` |
| `combustion.saturnOrb` | 15 | 16 |
| `declination.mode` | `true` | `eclipticPoint` |
| `grahaYuddha.maxSeparationDeg` | 1.0 | any |
| `grahaYuddha.victorRule` | `northernLatitude` | `lesserLongitude` |
| `grahaYuddha.venusAlwaysWins` | `false` | `true` |
| `boundaryWarningArcmin` | 2 | any |

---

## 11. UNVERIFIED register (do not present as fact in UI/help text)

1. Jagannatha Hora factory defaults for ayanamsa, node type, sunrise definition, Chalit construction and
   combustion measure (only third-party evidence PYJH, PB found).
2. Exact SS verse numbering for the Moon's node revolutions (Burgess ch. 1 table not retrieved).
3. A BPHS verse prescribing Sripati trisection; BPHS-S/BPHS-G texts searched contain no bhava-spashta computation.
4. Santhanam combustion table OCR readings for Saturn (15 vs 16) and Mars retrograde.
5. Rashtriya Panchang's sunrise definition; the RP 2019 ayanamsa value (image in SE-GEN, not transcribed).
6. Indian civil-time history beyond IANA: Calcutta Time until 1948, Bombay Time until 1955, war-time start
   1941 vs 1942, DST 1962/1965/1971 (WP-TII secondary, partly "[citation needed]").
7. Measurement plane for graha-yuddha victory (latitude vs declination vs prime-vertical secondary).
8. KP use of Placidus (KP Reader page reference not retrieved).
9. Drik Panchang's Mean-node default (seen only in a search-result snippet).
10. Whether historic Indian LMT records used mean or apparent solar time.
11. "Stationary" numeric threshold (app convention).

---

## Review log

Adversarial review, 2026-12-06. Re-derivation scripts are in
`/private/tmp/claude-502/s/678853720157/scratchpad/research/rev_core/`:
`v1.py`–`v9.py` (pyswisseph 2.10.03 + skyfield/DE440s) and `t1.cjs`–`t5.cjs` (sweph 2.10.04 + luxon 3.7.2, Node ICU tz 2026a).

### Re-verified with no change needed (independent recomputation)

- §2.5: every true/mean ayanamsa (13 modes × 4 dates), every Spica sidereal longitude, and all 56 decimal↔DMS
  pairs. Differences from LAHIRI (ICRC −1.092", 1940 −53.169", VP285 +22.999", TRUE_CITRA −61.645",
  KP −348.668", KP_VP291 −276.218", RAMAN −1°26'46.68") all agree.
- §2.6: all 13 rows in all four columns, each mode in a fresh process (1, 46, 1|8192, 46|8192). SE-GEN 10.5
  quotes match the downloaded astro.com page (2.10.04 revision).
- §1.1: SIDBIT 8192 stickiness confirmed (1956-03-21 0h TT: 0.6580" stays after re-setting mode 1; `close()`
  restores 0.7963"). SE-PRG 11.1 "survive calls of the function swe_close()" quote confirmed.
- §2.2: SEFLG_SIDEREAL return flag includes SEFLG_NONUT (65858 = 65536|256|64|2). Sun speeds at J2000
  (1.0194340 / 1.0193938), year-centred ayanamsa change (46.97" true / 50.29" mean) and nutation −13.9315"
  confirmed.
- §3.4: all mean/true node longitudes and speeds. Mean node vs MEEUS: max 0.326". True-node station
  2023-02-27 07:54:53.9 UT confirmed (speed sign + → −).
- §4.6: all luxon gap/overlap/LMT vectors, including the luxon defaults. IANA Asia/Kolkata, Dhaka, Karachi and
  Colombo transitions checked with `zdump`. All `utc_to_jd` rows and the sweph, pyswisseph and skyfield ΔT
  values.
- §5.1/§5.5: all 11 Lagna/MC/ayanamsa rows, all Sripati sandhi rows and the Placidus rows; the independent
  `atan2` Ascendant formula gives Lagna #1 = 332.464682. SE-GEN 6.2.6.2 Sripati definition quote confirmed.
  The Sripati sandhis satisfy sandhi[2] = sandhi[1] + 30 exactly, because arc(MC→Asc) + arc(Asc→IC) = 180°.
- §6: every sunrise, sunset and vara row, the definition-difference table, the Drik comparison times and the
  vara edge case (2024-12-31 01:47:54.7 UT ⇒ Tuesday). `SE_BIT_HINDU_RISING` = 896 confirmed. The SE-PRG 7.12.1
  Hindu-sunrise quote and SS 1.36 ("From rising to rising of the sun are reckoned terrestrial civil days") confirmed.
- §7: all J2000 and full-position vectors, all 8 stations, all 15 combustion elongations and R flags, all 6
  yuddha pairs and the declinations. SS 7.19–7.21, SS 9.6–9.9 and SS 10.1 quotes re-checked on swaveda.com.
  BPHS-S Ch. 7 vv. 28-29 notes (combustion table) and Ch. 11 notes (war: "lesser longitude"; C.G. Rajan
  "higher latitude") confirmed in the archive.org OCR. BPHS-G Ch. 27 (Hora Bal "sunrise to sunrise"; v. 20 war;
  vv. 21-23 eight motions incl. "Vikal") confirmed.
- §8: an independent JPL check at the same TT (60 random instants 1900–2100, `v8.py`) gives max 0.0016" for the
  planets and 0.0060" for the Moon, consistent with the spec.

### Changes made

1. **§2.6 acceptance test (important).** "Every post-1985 row within 0.2"" would fail. The IAE 1989 p. 512
   value for 1950-01-01 (23°09'30.79") is 0.62" from production LAHIRI and 0.47" from production LAHIRI_ICRC.
   I excluded it from the 0.2" test and gave the reason from SE-GEN 10.5: the value is reprinted from
   IENA 1965 and predates IAU 1976. I also corrected the ICRC maximum from "0.32" at 1956" to 0.323" at 1959;
   1956 is 0.296". Source: `rev_core/v2.py` and SE-GEN 10.5.
2. **§1.3 ephemeris range (important).**
   - The header end JD 2597651.36 is 2400-01-10, not "≈2400-01-01". The bisected usable range for all bodies
     is JD_UT 2378496.5473..2597641.4940.
   - The mean node reports `SEFLG_SWIEPH` even out of range, so the flag check cannot catch it.
   - `rise_trans` returns `flag = 0` when it silently falls back to Moshier; the only signal is the warning in
     `error`. I added a mandatory error-string check and range assertion, and repeated it in §6.2.
   - The accepted civil range changes from 1800-01-02..2399-12-30 to **1800-02-01..2399-11-30**. The spec's own
     `sunriseBefore` searches start up to 2 days before the instant, and lunation and sankranti searches need
     about 30 days, so near the old edges they would call SE outside the file range.
   - Source: `rev_core/t3.cjs`, `t4.cjs`, `t5.cjs` and SE-PRG 2.5.
3. **§4.6 ΔT text.** "up to 3.4 s (2100)" contradicted the spec's own table: the largest gap is 3.94 s at 2050,
   sweph vs skyfield. Corrected; the Moon effect is about 2.2".
4. **§1.4 `signedDiff`.** The formula is now the `norm`-based form, which is valid for unnormalised inputs.
   JS `%` gives wrong results for negative dividends, and oblique ascensions in the kalamsha variant can be
   negative. Test vectors are unchanged.
5. **§7.4 `lesserLongitude`.** Added the 0°-Aries wrap rule: "lesser" is decided by `signedDiff < 0`. Without
   it the rule was undefined for pairs straddling 0°.
6. **§7.2 combustion.** Noted that the R orbs for Mars, Jupiter and Saturn can never apply, so the uncertain
   Mars-R OCR reading has no computational effect. Recorded the reviewer's reading of the OCR: Mars row
   "17° \ 8°", Saturn row "16 c 16°". The Saturn orb stays a setting, and the default of 15 follows SS 9.6.
7. **§6.2 canonical sunrise search (addition, 2026-12-06; overrides the search starts in the §6.2 pseudo-code).**
   This is a clarification of how the sunrise is searched for. It does not change which event is the sunrise.
   - **Problem (measured with sweph 2.10.04 and pyswisseph 2.10.03).**
     - `rise_trans` depends on where the search starts. The same sunrise searched from different starts differs
       by up to 0.17 s (|φ| ≤ 70°, all three §6.1 definitions). A start change of only 1e-9 d can change the
       result by 0.014 s.
     - With `SE_BIT_HINDU_RISING`, a search that starts less than about 10 min after a sunrise can return a wrong
       "next" sunrise: seconds off at 40°, ±37 s at 55.75°N, and 18 min at Trondheim 63.4°N.
     - The §6.2 starts (`jdUt − 1`, `jdUt − 2`, `r + 1e-4`) depend on the query instant. So the "same" sunrise
       changed with the birth time, and `nextRise(r + 1e-4)` hit the quirk.
     - Gulika/Mandi and the special lagnas move about 360°/day with the sunrise instant, so 0.01 s of sunrise
       noise is about 4e-5°.
   - **Rule.** Every sunrise comes from one search per local-mean day, and the start depends only on that day and
     the longitude (λ east positive, degrees):
     ```
     window index    w(t)       = floor(t + 0.75 + λ/360)
     search start    A(n)       = (n − 0.75) − λ/360        // 18:00 local mean time on the civil day before LMT day n
     sunrise(n)      r          = nextRise(A(n));  NONE if r is NONE or r ≥ A(n) + 1
     sunriseOnCivilDate(Y,M,D)  = the first of sunrise(n), sunrise(n+1) that is ≥ jd0,
                                  where jd0 = julday(Y,M,D,0) − λ/360 and n = julday(Y,M,D,0) + 0.5
     sunriseBefore(t)           = the latest sunrise(k) ≤ t for k = w(t), w(t)−1, w(t)−2, if it is > t − 2; else NONE
     nextSunriseAfter(r)        = the first sunrise(k) > r for k = w(r)+1, w(r)+2; else NONE
     sunset of the day          = nextSet(sunrise)          // searched from the canonical sunrise itself
     ```
     Evaluate `A(n)` and `w(t)` in exactly this order of operations. They are IEEE doubles that both
     implementations must reproduce bit for bit.
   - **Why it is safe.**
     - A sunrise happens at local apparent time 0–12 h, which is local mean time −16.5 min to 12 h 16.5 min
       (|equation of time| < 16.5 min). So `A(n)` is at least 5.7 h from every sunrise. It is never inside the
       quirk window, and a window can hold at most one sunrise.
     - Measured over 48 000 windows (|φ| ≤ 70°, 1900–2100, all three definitions): the smallest distance from a
       sunrise to its window edge was 5.98 h. Starts at r − 0.2, r − 0.3 and r − 0.45 agreed with the canonical
       start to within 0.05 s, except for up to 0.17 s at |φ| ≈ 64–65° with the refracted definitions. That is
       plain start noise, not the quirk.
     - Sunset searches started at the sunrise showed no quirk: 52 000 checks, max 0.06 s against later starts.
     - The look-back (2 days) and look-ahead (2 windows) keep the §6.2 search range, so the §1.3 civil-range
       margins still hold.
   - **Consequences.**
     - Every instant of a Hindu day gives the same `sunrise`, `sunset` and `nextSunrise`, bit for bit.
     - With the same ΔT, sweph 2.10.04 and pyswisseph 2.10.03 return bit-identical `rise_trans` results for
       identical arguments (300 random instants × 4 event types). So the TypeScript engine and the Python oracle
       agree exactly on every sunrise.
     - Polar behaviour is unchanged in kind: a window without a rise gives NONE, and a NONE `sunriseBefore` makes
       the vara, hora and ghati quantities undefined.
   - Implementations: `src/engine/ephemeris.ts` (`canonicalSunrise`, `sunriseBefore`, `sunriseOnCivilDate`,
     `nextSunriseAfter`) and `oracle/py/sunwin.py`. Measurement scripts: `rt1.cjs`–`rt5.cjs` and `rt3.py` in
     `/private/tmp/claude-502/s/678853720157/scratchpad/verify/`.

8. **§4.4 `isLmtEra` needs an LMT line (implementation review, 2026-12-06).** The bare test
   `z.offset(t) == z.offset(1600)` is also true for zones that never had an LMT line and never changed offset
   (`UTC`, `Etc/GMT-5`, fixed-offset zones). Under the default policy those charts were silently moved to
   `lon × 4 min`. Rule:
   ```
   hasLmtLine(z) = z's offset is not the same at every Jan 1 and Jul 1 00:00 UTC of 1600..2400
   isLmtEra(z, utcMs) = hasLmtLine(z) ∧ z.offset(utcMs) == z.offset(Date.UTC(1600,0,1))
   ```
   The scan is memoised per zone. Asia/Kolkata 1850 stays true; `UTC` and `Etc/GMT-5` are false for every date.
   Implementation: `src/engine/time.ts` (`hasLmtLine`, `isLmtEra`). Test: `test/regression/lmt-era-detection.test.ts`.
9. **§4.3/§4.4 effective offset function (implementation review).** Under `lmtPolicy = "birthplaceLongitude"`, the
   gap/overlap analysis of §4.3 used the IANA zone's offsets, so the gap or overlap was that of the zone city's
   clock, not of the birthplace clock the policy says was in use. Rule: all wall-time resolution uses
   ```
   offsetAt(u) = lon × 4 min   if policy = birthplaceLongitude and isLmtEra(z, u)
               = z.offset(u)   otherwise
   ```
   for the single-solution test, the gap test and the overlap candidates. At the end of the LMT era the jump is
   from the birthplace's `lon × 4` to the zone's next offset. Example: Dallas (−96.80°, LMT −6:27:12) on
   America/Chicago's 1883-11-18 12:09:24 change to CST: with the birthplace clock the local times 11:32:48–12:00
   did not occur (they used to resolve with the zone's Chicago LMT). A chosen candidate inside the LMT era reports
   `offsetSource = "birthplaceLmt"`. The same function gives the civil offset at local noon that `dayPanchanga`
   uses for change 10 (`civilNoonOffset`, also returned as `DayPanchanga.civilOffset` so the UI labels the
   times with the clock actually used). Implementation: `effectiveOffsetFn`, `civilNoonOffset` and `resolveTime`
   in `src/engine/time.ts`. Test: `test/regression/lmt-era-detection.test.ts`.
10. **§6.2 vara and civil date (implementation review; replaces the `weekday` formula in §6.2).**
    - **Problem.** `weekday(sunrise, lon)` names the LMT date of the sunrise. Where the civil calendar is a day
      ahead of or behind local mean time (date-line zones such as Pacific/Kiritimati UTC+14 at −157°,
      Pacific/Apia after 2011), the vara disagreed with the civil date of the same sunrise.
      `sunriseOnCivilDate(D)` searched LMT day D, so the panchanga for civil date D showed the sunrise of
      civil date D ± 1. It also used `floor(t + 0.5 …)` while the windows use `+ 0.75`, so the two could
      disagree for a sunrise close to a window edge.
    - **Rule.**
      ```
      k  = dateLineShift(offsetMinutes, λ) = round((offsetMinutes − 4λ) / 1440)   // days civil is ahead of LMT; 0 nearly everywhere
      vara(r)                   = (w(r) + 1 + k) mod 7, with w(r) = floor(r + 0.75 + λ/360)   // 0 = Sunday
      sunriseOnCivilDate(Y,M,D) = the §6.2 rule (change 7) applied to LMT date julday(Y,M,D) − k
      ```
      For a chart, `offsetMinutes` is the resolved birth offset. For `dayPanchanga(date)`, it is the effective
      offset (change 9) at local noon of that date. If the offset is unknown, k = 0. The polar fallback start is
      also moved by k.
    - **Consequences.** Consecutive windows give consecutive varas. Every instant of one Hindu day gives the
      same vara, and the vara of a day panchanga is the weekday of its civil date. For |offset − 4λ| < 12 h,
      which covers every Indian chart, k = 0. The vara then differs from the old formula only for a sunrise in
      the last 16.5 min before LMT midnight. That happens only near the polar circles, where a sunrise occurs just
      after local apparent midnight. Example: at 67°S, 0° the sunrises fall at 2025-12-10 00:13 LMT and
      23:56 LMT, and the old formula gave both days Wednesday. The Shadbala ahargana (strength B3.4) adds the
      same k to its local date.
    - Implementation: `dateLineShift` and `varaOfSunrise` in `src/engine/math.ts`, and `sunriseOnCivilDate` in
      `ephemeris.ts`. Oracle: `oracle/py/astro.py`, `panchanga.py` and `strength.py`. Test:
      `test/regression/vara-civil-day.test.ts`.
11. **§6.1 `sunrise.useElevation` (implementation review).** Passing the elevation only as `geopos[2]` changes a
    `rise_trans` result by about 0.3 ms at 2500 m, because SE applies no dip of the horizon for it. Rule: when
    `useElevation = true`, the elevation is > 0 and the definition is refracted (`discCentreRefracted`,
    `upperLimbRefracted`), use `swe_rise_trans_true_hor` with `horhgt = −100`. That is SE's documented request
    for the horizon dip computed from the elevation, pressure and temperature (`calc_dip`, after Thom 1973). At
    2500 m this moves sunrise 5–10 min earlier and sunset as much later at Delhi's latitude. `hinduGeometric`
    is geocentric by definition (`SE_BIT_HINDU_RISING`), so `useElevation` has no effect on it, and the
    settings help says so. Implementation: `nextSunEvent` in `src/engine/ephemeris.ts`. Test:
    `test/regression/sunrise-elevation.test.ts`.
12. **§5.3 KP preset is applied (implementation review).** `applyKpPreset` (KRISHNAMURTI ayanamsa + Placidus) was
    never called, so turning on `core.kp.enabled` changed nothing in the chart. Rule: the settings store applies
    the preset in the save that turns `kp.enabled` from false to true. Values given explicitly in the same patch
    win, and later individual changes stand: the preset is not re-applied while KP stays on, and the engine
    never applies it. Implementation: `SettingsStore.save` in `src/main/storage.ts`. Test:
    `test/regression/settings-store.test.ts`.

### Not changed, still open (see §11)

- The defaults for nodes (mean) and sunrise (hinduGeometric) are supported only by classical and SE/Drik
  arguments. The JHora defaults remain UNVERIFIED. The local PyJHora copy (`dl/pyjhora/const.py`,
  `jhora/utils.py`) defaults to true nodes and to `BIT_HINDU_RISING` without refraction. That is third-party
  evidence; it agrees with the sunrise default and disagrees with the node default.
